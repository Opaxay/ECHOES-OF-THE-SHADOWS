/**
 * UNE BALLE DANS UN SOUVENIR. Une seule ombre et une seule trajectoire, de la main qui la lâche jusqu'à l'arrêt :
 * elle tombe, rebondit de moins en moins, puis roule et ralentit. Personne d'autre ne la dessine en route.
 */
import type { FloorMat, Puppet } from '../core/types';
import { CONTACT } from '../puppets/index';
import type { World } from './api';

const PAS = 1 / 60;
export interface Matiere { /** pesanteur, px/s² */ g: number; /** part de vitesse rendue par le sol */ rebond: number; /** part d'élan gardée à chaque rebond */ garde: number; /** freinage en roulant : par seconde, puis px/s² pour finir par s'arrêter */ frein: number; sec: number }
export const SUR_TERRE: Matiere = { g: 190, rebond: .5, garde: .74, frein: 1.1, sec: 5 }, SUR_BOIS: Matiere = { g: 220, rebond: .5, garde: .8, frein: 1, sec: 9 };

export class Balle {
  x = 0; z = 0; vx = 0; vz = 0; readonly ombre: Puppet;
  /** un obstacle sur sa route : elle tape dedans et repart mollement */
  butoir: { x: number; cote: 1 | -1; tape(): void } | null = null;
  /** un corps couché sous elle : il monte jusqu'à `z` en `x`, et redescend au sol sur `l` px. Elle y tient, puis elle y roule. */
  relief: { x: number; z: number; l: number } | null = null;
  constructor(private w: World, readonly y: number, private sol: FloorMat, readonly m: Matiere) { this.ombre = w.puppet('echo_balle', { kind: 'balle', x: 0, screenId: 'mur', alpha: 0 }); }
  get posee() { return !this.z && !this.vz && Math.abs(this.vx) < .5; }
  /** Quitte une main. */
  part(x: number, z: number, vx: number, vz: number) { Object.assign(this, { x, z, vx, vz }); this.ombre.alpha = 1; this.montre(); }
  cache() { this.ombre.alpha = 0; }
  montre() { const o = this.ombre; o.tour = (o.tour ?? 0) + (this.x - o.x) / CONTACT.balle; o.x = this.x; o.z = this.z; }
  /** Une image de sa vie. */
  readonly vole = () => {
    const choc = this.avance(); if (choc > 26) this.w.audio.sfx('item_put', { x: this.x, y: this.y, of: 'balle', on: this.sol, gain: Math.min(.4, choc * .004), rate: 1.5 });
    const b = this.butoir; if (b && (this.x - b.x) * b.cote < 0) { this.x = b.x; this.vx *= -.28; this.butoir = null; b.tape(); } this.montre();
  };
  /** Rend la vitesse du choc au sol, 0 sinon. */
  private avance() {
    const { m, relief: r } = this; this.x += this.vx * PAS;
    if (r) { const k = Math.min(1, Math.abs(this.x - r.x) / r.l), h = r.z * (1 - k * k), p = 2 * r.z * k / r.l; if (k < 1 && this.vz <= 0 && this.z <= h + .5) { if (this.vx) this.vx += Math.sign(this.x - r.x) * m.g * p / (1 + p * p) * PAS; this.z = h; this.vz = 0; return 0; } }
    if (this.z > 0 || this.vz > 0) { this.vz -= m.g * PAS; this.z += this.vz * PAS; } if (this.z > 0) return 0;
    const v = -this.vz; this.z = 0; if (v > 26) { this.vz = v * m.rebond; this.vx *= m.garde; return v; }
    this.vz = 0; this.vx *= Math.exp(-m.frein * PAS); this.vx -= Math.sign(this.vx) * Math.min(Math.abs(this.vx), m.sec * PAS); return 0;
  }
  /** Vitesse à donner pour que, lâchée d'ici, elle finisse sa course exactement en `but` ; ou qu'elle y passe au bout de `images`. */
  elan(x: number, z: number, vz: number, but: number, images = 900) {
    const s = Object.create(this) as Balle; let a = 0, b = 260 * Math.sign(but - x);
    for (let i = 0; i < 24; i++) { const v = (a + b) / 2; Object.assign(s, { x, z, vx: v, vz }); for (let k = 0; k < images && !s.posee; k++) s.avance(); if ((s.x - but) * Math.sign(b) > 0) b = v; else a = v; } return (a + b) / 2;
  }
}
/** Instant et endroit où chaque geste la lâche (repère de la marionnette, regard vers +) : l'animation cesse de la dessiner là, la balle prend le relais. */
export const LACHER = { lance_balle: { t: 1.17, u: 16.8, v: 26.3 }, jette: { t: 1.8, u: 23.5, v: 47.2 } } as const;
