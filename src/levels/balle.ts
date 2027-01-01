/**
 * UNE BALLE DANS UN SOUVENIR. Une balle de chiffon, et une seule ombre du début à la fin : dans une main, en l'air, par terre.
 * Quand une main la tient, elle y est à l'image même où cette main bouge ; quand elle la lâche, elle garde son élan. Elle s'écrase un peu sur ce qu'elle touche,
 * rebondit de moins en moins, roule, et se balance un rien avant de s'arrêter. Chaque passage de l'un à l'autre se raccorde en place ET en vitesse : seul un vrai choc change sa route d'un coup.
 */
import type { FloorMat, Puppet } from '../core/types';
import { attache, CONTACT } from '../puppets/index';
import type { World } from './api';

const PAS = 1 / 60, R = CONTACT.balle;
export interface Matiere { /** pesanteur, px/s² */ g: number; /** part de vitesse rendue par le sol */ rebond: number; /** part d'élan gardée à chaque rebond */ garde: number; /** freinage en roulant : par seconde, puis px/s² pour finir par s'arrêter */ frein: number; sec: number;
  /** px/s : plus lente que ça, elle ne rebondit plus ; défaut MORTE */ morte?: number;
  /** px/s : si fort qu'on la jette par terre, elle n'en repart jamais plus vite */ bond?: number;
  /** part de pesanteur qu'elle oublie tout en haut de sa course : elle y reste un instant */ suspend?: number;
  /** de combien elle s'allonge dans le sens où elle file */ file?: number;
  /** rad/s : plus c'est petit, plus elle s'enfonce doucement dans la main qui la cueille ; défaut RACCORD */ raccord?: number;
  /** le bruit qu'elle fait en touchant le sol */ voix?: (choc: number) => { gain: number; rate: number };
}
export const SUR_TERRE: Matiere = { g: 190, rebond: .5, garde: .82, frein: 1.1, sec: 5 }, SUR_BOIS: Matiere = { g: 220, rebond: .48, garde: .88, frein: 1, sec: 9 };
/** légère, pleine d'air. Elle tape plus clair à mesure qu'elle tape moins fort */
export const BOIS_BONDIT: Matiere = { ...SUR_BOIS, g: 200, rebond: .76, garde: .72, morte: 13, bond: 160, suspend: .45, file: .0042, raccord: 13, voix: v => ({ gain: Math.min(.34, .05 + v * .003), rate: 1.9 - .4 * Math.min(1, v / 110) }) };

/** bouts de pas : un choc dure trois images, il lui en faut davantage pour rester rond */
const BOUTS = 4, H = PAS / BOUTS;
/** rad/s : le chiffon qui s'écrase et se détend contre le sol */
const MOU = 62;
/** px/s : plus lente que ça, elle ne rebondit plus */
const MORTE = 26;
/** Presque arrêtée (px/s), elle retombe dans son creux : rad/s, et amortissement. */
const BERCE = { v: 7, w: 5.4, z: .32 };
/** rad/s : de quoi effacer un écart de place ou de vitesse en un dixième de seconde */
const RACCORD = 24;
const amorti = (rebond: number) => { const l = -Math.log(rebond); return l / Math.hypot(Math.PI, l); };


export class Balle {
  x = 0; /** hauteur du bas de la balle ; sous 0, c'est elle qui s'écrase */ private haut = 0; vx = 0; vz = 0; readonly ombre: Puppet;
  /** ce qu'elle a tourné, rad ; et à quelle allure */
  private tour = 0; private spin = 0;
  /** un choc en cours contre le sol, et ce qu'il amortit */
  private choc = 0;
  /** son creux : où elle finira */
  private creux: number | null = null;
  /** ce qui reste à raccorder : écart de place, et sa vitesse */
  private e = { x: 0, z: 0, vx: 0, vz: 0 };
  /** où on l'a vue à la dernière image, et à quelle allure */
  private vu = { x: 0, z: 0, vx: 0, vz: 0 };
  private angle = 0;
  /** un corps couché sous elle : il monte jusqu'à `z` en `x`, et redescend au sol sur `l` px. Elle y tient, puis elle y roule. */
  relief: { x: number; z: number; l: number } | null = null;
  constructor(private w: World, readonly y: number, private sol: FloorMat, readonly m: Matiere) { this.ombre = w.puppet('echo_balle', { kind: 'balle', x: 0, screenId: 'mur', alpha: 0, fin: true, fil: 170 }); }
  get z() { return Math.max(0, this.haut); }
  get posee() { return !this.ombre?.dans && !this.haut && !this.vz && !this.vx; }
  /** elle ne fait plus que se balancer sur place, ou même plus */
  get calme() { return this.posee || this.creux !== null; }
  /** Quitte une main, ou se trouve là. */
  part(x: number, z: number, vx: number, vz: number) { this.libre(); Object.assign(this, { x, haut: z, vx, vz, spin: vx / R * .3 }); this.e = { x: 0, z: 0, vx: 0, vz: 0 }; this.ombre.alpha = 1; this.montre(0); this.vu.vx = vx; this.vu.vz = vz; }
  cache() { this.ombre.alpha = 0; }
  private libre() { this.ombre.dans = undefined; this.creux = null; this.choc = 0; }

  /** Une main la prend : elle y vient de là où elle est, sans saut. `vole` l'y tient ensuite, image par image. */
  prend(qui: Puppet, point = 'bout') {
    const a = attache(qui, point)!, v = this.ombre.alpha ? this.vu : { x: a.x, z: a.z - R, vx: 0, vz: 0 }; this.libre(); this.ombre.alpha = 1; this.vx = this.vz = 0; this.angle = this.incline(qui);
    this.e = { x: v.x - a.x, z: v.z - a.z + R, vx: v.vx, vz: v.vz }; this.ombre.dans = { qui, point, dx: this.e.x, dz: this.e.z - R }; this.spin = 0;
  }
  private incline(q: Puppet) { const a = attache(q, 'main'), b = attache(q, 'bout'); return a && b ? Math.atan2(b.x - a.x, b.z - a.z) : 0; }
  /** La main s'ouvre. L'élan voulu prend le relais de celui de la main, sans à-coup. */
  lache(vx: number, vz: number) {
    const { x, z } = this.ou(), v = this.vu; this.libre(); Object.assign(this, { x, haut: z, vx, vz, spin: this.depart(z, vx) }); this.e = { x: 0, z: 0, vx: (x - v.x) / PAS - vx, vz: (z - v.z) / PAS - vz }; v.x = x; v.z = z;
  }
  /** rad/s : ce qu'elle tourne déjà quand on la lâche */
  private depart(z: number, vx: number) { return vx / R * .3; }
  /** Où on la voit : c'est de là qu'elle partira. */
  ou() { return { x: this.ombre.x, z: this.ombre.z }; }

  /** Une image de sa vie, tenue ou lâchée. */
  readonly vole = () => {
    const o = this.ombre, d = o.dans; this.raccorde();
    if (d) { // la main l'a menée là à l'image d'avant ; on en retient l'allure, et elle tourne avec le poing
      const { x, z } = this.ou(), v = this.vu; v.vx = (x - v.x) / PAS; v.vz = (z - v.z) / PAS; v.x = x; v.z = z; this.x = x; this.haut = z; d.dx = this.e.x; d.dz = this.e.z - R;
      const a = this.incline(d.qui); let t = a - this.angle; t -= Math.round(t / (2 * Math.PI)) * 2 * Math.PI; this.angle = a; this.tour += t; o.tour = this.tour; o.ecrase = 0; if (o.etire) o.etire *= .7; return;
    }
    const choc = this.avance(); if (choc > (this.m.morte ?? MORTE)) this.w.audio.sfx('item_put', { x: this.x, y: this.y, of: 'balle', on: this.sol, ...this.m.voix?.(choc) ?? { gain: Math.min(.4, choc * .004), rate: 1.5 } });
    this.montre(PAS);
  };
  /** Ce qui reste d'un écart s'éteint, place et vitesse ensemble. */
  private raccorde() { const e = this.e, w = this.m.raccord ?? RACCORD, k = Math.exp(-w * PAS); for (const [a, b] of [['x', 'vx'], ['z', 'vz']] as const) { const c = e[b] + w * e[a]; e[a] = (e[a] + c * PAS) * k; e[b] = c * k - w * e[a]; } }
  montre(dt = 0) {
    const o = this.ombre, v = this.vu, x = this.x + this.e.x, z = Math.max(0, this.z + this.e.z); if (dt) { v.vx = (x - v.x) / dt; v.vz = (z - v.z) / dt; } v.x = o.x = x; v.z = o.z = z; o.tour = this.tour;
    if (this.m.file) { const s = this.haut <= 0 ? 0 : Math.hypot(v.vx, v.vz), k = Math.min(.6, s * this.m.file); o.etire = dt ? (o.etire ?? 0) + (k - (o.etire ?? 0)) * .45 : 0; if (s > 12) o.vers = Math.atan2(v.vx, v.vz); }
    o.ecrase = this.haut < 0 ? Math.min(2, -this.haut) : 0;
  }
  /** Rend la vitesse du choc au sol, 0 sinon. */
  private avance() { let c = 0; if (this.posee) return 0; if (this.glisse()) return 0; for (let i = 0; i < BOUTS; i++) c = Math.max(c, this.bout(BOUTS - i)); return c; }
  /** Sur un corps couché : elle en suit le dos. */
  private glisse() {
    const { m, relief: r } = this; if (!r) return false; const x = this.x + this.vx * PAS, k = Math.min(1, Math.abs(x - r.x) / r.l), h = r.z * (1 - k * k), p = 2 * r.z * k / r.l; if (k >= 1 || this.vz > 0 || this.haut > h + .5) return false;
    this.x = x; if (this.vx) this.vx += Math.sign(x - r.x) * m.g * p / (1 + p * p) * PAS; this.haut = h; this.vz = 0; this.spin = this.vx / R; this.tour += this.spin * PAS; return true;
  }
  /** `reste` : bouts de pas d'ici à la fin de l'image, celui-ci compris */
  private bout(reste: number) {
    const { m } = this, morte = m.morte ?? MORTE, berce = BERCE; let g = m.g, tape = 0; if (m.suspend) g *= 1 - m.suspend * Math.exp(-((this.vz / 26) ** 2));
    this.x += this.vx * H;
    if (this.haut <= 0 && (this.haut < 0 || this.vz <= 0)) {
      if (!this.choc) { const v = -this.vz; this.choc = v > morte ? amorti(m.bond ? Math.min(m.rebond, m.bond / v) : m.rebond) : 1; tape = v; }
      const T = Math.PI / MOU, glisse = this.vx - R * this.spin, s = glisse * (1 - Math.exp(-70 * H)); this.vx -= s * 2 / 7; this.spin += s * 5 / 7 / R; // le sol la fait rouler, et elle y laisse un peu d'élan
      if (this.choc < 1) { this.vx *= m.garde ** (H / T); this.vz += (-MOU * MOU * this.haut - 2 * this.choc * MOU * this.vz - g) * H; this.haut += this.vz * H; }
      else {
        this.vz += (-MOU * MOU * this.haut - 2 * MOU * this.vz) * H; this.haut = Math.min(0, this.haut + this.vz * H); if (this.haut > -.05 && Math.abs(this.vz) < 2) this.haut = this.vz = 0;
        if (this.creux === null) { if (Math.abs(this.vx) < berce.v) this.creux = this.x; else { this.vx *= Math.exp(-m.frein * H); this.vx -= Math.sign(this.vx) * m.sec * H; } }
        else { const { w, z } = berce; this.vx += (-w * w * (this.x - this.creux) - 2 * z * w * this.vx) * H; if (!this.vz && Math.abs(this.vx) < .3 && Math.abs(this.x - this.creux) < .05) { this.x = this.creux; this.vx = this.spin = 0; } }
      }
    } else { this.choc = 0; this.vz -= g * H; this.haut += this.vz * H; }
    this.tour += this.spin * H; return tape;
  }
  /** Vitesse à donner pour que, lâchée d'ici, elle finisse sa course exactement en `but` ; ou qu'elle y passe au bout de `images`. */
  elan(x: number, z: number, vz: number, but: number, images = 900) {
    const s = Object.create(this) as Balle; let a = 0, b = 260 * Math.sign(but - x);
    for (let i = 0; i < 24; i++) { const v = (a + b) / 2; Object.assign(s, { x, haut: z, vx: v, vz, spin: this.depart(z, v), choc: 0, creux: null, relief: this.relief }); for (let k = 0; k < images && !s.arretee; k++) s.avance(); if ((s.x - but) * Math.sign(b) > 0) b = v; else a = v; } return (a + b) / 2;
  }
  private get arretee() { return !this.haut && !this.vz && !this.vx; }
}
/** Instant où chaque geste la lâche : la main est alors lancée à l'allure qu'aura la balle. */
