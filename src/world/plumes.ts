/**
 * LA PLUME. Là où un mur se souvient, le corbeau a laissé une plume, fichée dans la pierre par son tuyau. Elle frémit de temps en temps, un peu plus souvent quand on est près.
 * Au coup de cloche qui réveille le souvenir, elle se décroche et descend en se balançant. Souvenir vu jusqu'au bout : elle s'efface, et ce mur n'en a plus jamais.
 * Quitté avant la fin : elle reste par terre, il y a encore quelque chose à voir. Rien d'autre ne le dit.
 */
import type { DrawSprite, Frame, RGB } from '../core/types';
import type { EchoScene, PlumeAt } from '../levels/api';
import type { GameWorld } from './index';

/** longueur, px ; et demi-largeur de ses barbes, d'un côté et de l'autre du rachis */
const L = 23, LARGE = [2.1, 3.7] as const;
const NUIT: RGB = [24, 22, 40], CORPS: RGB = [44, 44, 74], REFLET: RGB = [66, 84, 132], RACHIS: RGB = [158, 162, 182], TUYAU: RGB = [214, 204, 184];
const TOURS = 48, PLIS = 4, TAILLE = 29, C = TAILLE >> 1, images = new Map<number, [Frame, Frame]>();

/** La plume et son ombre, tournées de `a` (0 : la pointe en haut, un quart de tour : couchée vers la droite), vues à plat (`pli` 1) ou presque par la tranche (.3). */
export function image(a: number, pli: number): [Frame, Frame] {
  const i = ((Math.round(a / (2 * Math.PI) * TOURS) % TOURS) + TOURS) % TOURS, j = Math.max(1, Math.min(PLIS, Math.round(pli * PLIS))), cle = i * 8 + j, deja = images.get(cle); if (deja) return deja;
  const r = i / TOURS * 2 * Math.PI, s = Math.sin(r), c = Math.cos(r), px = () => ({ w: TAILLE, h: TAILLE, data: new Uint8ClampedArray(TAILLE * TAILLE * 4) }), f = { albedo: px(), geo: px(), mat: px() }, o = { albedo: px(), geo: px(), mat: px() };
  for (let y = 0; y < TAILLE; y++) for (let x = 0; x < TAILLE; x++) {
    const dx = x - C, dz = C - y, u = (dx * s + dz * c) / L + .5; if (u < 0 || u > 1) continue;
    // elle est cambrée ; du duvet au bas, puis les barbes s'ouvrent, et finissent en pointe ronde ; trois fentes les séparent du côté large, en biais, comme le vent les laisse
    const v = dx * c - dz * s + 5.5 * (u - .5) ** 2 - .7, k = (u - .2) / .8, cote = v < 0 ? 0 : 1, d = Math.abs(v), g = j / PLIS, l = k <= 0 ? 0 : LARGE[cote] * g * Math.min(1, .35 + k * 3) * Math.sqrt(Math.max(0, 1 - k ** 3.2));
    const axe = d <= .5, biais = k - d * .035, fente = cote === 1 && d > 1.5 && [.2, .44, .69].some(q => Math.abs(biais - q) < .028); if (!axe && (d > l + .2 || fente)) continue;
    const t = axe ? k <= .04 ? TUYAU : k < .8 ? RACHIS : CORPS : cote === 0 ? k > .25 && k < .85 ? REFLET : CORPS : d > l - .9 || k > .86 ? NUIT : k > .3 && d < 1.6 ? REFLET : CORPS, q = (y * TAILLE + x) * 4;
    f.albedo.data.set([...t, 255], q); f.geo.data.set([128, 220, 2, 255], q); f.mat.data.set([axe ? 26 : 8, 0, 0, 255], q); o.albedo.data.set([10, 8, 18, 255], q); o.geo.data.set([128, 220, 1, 255], q); o.mat.data.set([0, 0, 0, 255], q);
  }
  const paire: [Frame, Frame] = [{ surface: f, ax: C, ay: C }, { surface: o, ax: C, ay: C }]; images.set(cle, paire); return paire;
}

/** La petite fente où son tuyau est pris. */
const FENTE: Frame = (() => {
  const l = ['..x..', '.xx..', '.xXx.', '..Xx.', '..x..', '...x.'], w = 5, h = l.length, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), f = { albedo: px(), geo: px(), mat: px() };
  l.forEach((r, y) => { for (let x = 0; x < w; x++) if (r[x] !== '.') { const q = (y * w + x) * 4; f.albedo.data.set(r[x] === 'X' ? [12, 9, 18, 255] : [34, 25, 38, 255], q); f.geo.data.set([128, 220, 1, 255], q); f.mat.data.set([0, 0, 0, 255], q); } }); return { surface: f, ax: 2, ay: 3 };
})();

type Etat = 'fichee' | 'tombe' | 'terre' | 'partie';
interface Une { e: EchoScene; at: PlumeAt; etat: Etat; t: number; a0: number; a: number; pli: number; x: number; y: number; z: number; phi: number; axe: number; alpha: number; dort: number; bas: number }
const lisse = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); }, graine = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) / 997;
/** Fichée : le milieu de la plume, son tuyau tenant au mur. */
const milieu = (at: PlumeAt, a: number) => ({ x: at.x + Math.sin(a) * L * .46, z: at.z + Math.cos(a) * L * .46 });

export class Plumes {
  readonly sprites: DrawSprite[] = []; private toutes = new Map<string, Une>(); private sans = new Set<string>(); private temps = 0;
  constructor(private w: GameWorld) {}
  /** Le lieu n'est pas encore prêt : elles sont semées au premier pas. */
  enter() { this.toutes.clear(); this.sans.clear(); this.temps = 0; this.sprites.length = 0; }
  /** Pour les essais : ce que montre la plume de ce souvenir, ou null si ce mur n'en a plus. */
  etat(id: string): Etat | null { return this.toutes.get(id)?.etat ?? null; }
  /** Une par souvenir encore à voir. Un lieu peut en découvrir un en route : sa plume est alors déjà là quand on regarde. */
  private semer() {
    for (const e of this.w.level.echoes) {
      if (!e.plume || !(e.r > 0) || this.toutes.has(e.id) || this.sans.has(e.id) || this.w.flags['echo_' + e.id]) continue; const g = graine(e.id), a0 = e.plume.a ?? (g < .5 ? .62 : -.62);
      this.toutes.set(e.id, { e, at: e.plume, etat: 'fichee', t: 0, a0, a: a0, pli: 1, ...milieu(e.plume, a0), y: e.plume.y + 1, phi: 0, axe: 0, alpha: this.temps ? 0 : 1, dort: 2 + g * 4, bas: e.plume.sol ?? 0 });
    }
    for (const [id, q] of this.toutes) if (!(q.e.r > 0 && this.w.level.echoes.includes(q.e)) && !this.w.inEcho && q.etat !== 'partie') { if (q.etat === 'fichee') this.toutes.delete(id); else this.finir(q); }
  }
  /** Le souvenir commence. Déjà appelé avant qu'une plume ait eu le temps d'être là : il n'y en a pas. */
  tombe(e: EchoScene) { const q = this.toutes.get(e.id); if (!q) this.sans.add(e.id); else if (q.etat === 'fichee') { q.etat = 'tombe'; q.t = 0; q.phi = 0; q.axe = q.x; q.alpha = 1; } else if (q.etat === 'terre') q.t = 0; }
  /** Vu jusqu'au bout. */
  vu(e: EchoScene) { const q = this.toutes.get(e.id); if (q) this.finir(q); }
  private finir(q: Une) { if (q.etat !== 'partie') { q.etat = 'partie'; q.t = 0; } }
  update(dt: number) {
    this.semer(); this.temps += dt; const p = this.w.player.pos;
    for (const [id, q] of this.toutes) {
      q.t += dt;
      if (q.etat === 'fichee') {
        // un souffle passe : elle vibre et se calme
        if (q.alpha < 1) q.alpha = Math.min(1, q.alpha + dt / 1.6); const pres = Math.hypot(p.x - q.at.x, p.y - q.at.y) < 110; q.dort -= dt * (pres ? 2 : 1); if (q.dort < -1.3) q.dort = 5 + 3 * graine(id + Math.floor(q.t));
        const s = q.dort < 0 ? Math.sin(-q.dort / 1.3 * Math.PI) ** 2 : 0; q.a = q.a0 + .05 * Math.sin(q.t * 1.7) + .3 * s * Math.sin(q.t * 19); Object.assign(q, milieu(q.at, q.a));
      } else if (q.etat === 'tombe') {
        // elle bascule, puis se balance comme un berceau, vite au milieu, presque immobile aux deux bouts
        const k = lisse(q.t / .55), sens = q.a0 < 0 ? -1 : 1; q.phi += dt * 4.1 * lisse(q.t / .5); const b = Math.sin(q.phi); q.x = q.axe + sens * 8.5 * lisse(q.t / 1.1) * b; q.a = q.a0 + (sens * Math.PI / 2 - q.a0) * k - .62 * k * b; q.pli = 1 - .45 * k * Math.abs(Math.cos(q.phi * .8));
        q.z -= dt * k * (14 + 34 * Math.cos(q.phi) ** 2); q.y = q.at.y + 1 + 4 * lisse(1 - (q.z - q.bas) / Math.max(1, q.at.z - q.bas)); if (q.z <= q.bas + 1) { q.z = q.bas + 1; q.etat = 'terre'; q.t = 9; q.phi = q.a; }
      } else { const plat = (q.a0 < 0 ? -1 : 1) * Math.PI / 2; q.a += (plat - q.a) * Math.min(1, dt * 7); q.pli += (.5 - q.pli) * Math.min(1, dt * 7); if (q.etat === 'terre') { if (q.t < .9) q.a = plat + .16 * (1 - q.t / .9) * Math.sin(q.t * 24); } else { q.alpha -= dt / 1.8; if (q.alpha <= 0) this.toutes.delete(id); } }
    }
    this.peindre();
  }
  private peindre() {
    this.sprites.length = 0;
    for (const q of this.toutes.values()) {
      const [f, o] = image(q.a, q.pli), x = Math.round(q.x), z = Math.round(q.z);
      this.sprites.push({ frame: FENTE, x: q.at.x, y: q.at.y + .4, z: q.at.z, alpha: .8 * q.alpha });
      if (q.etat === 'fichee') this.sprites.push({ frame: o, x: x + 1, y: q.at.y + .5, z: z - 1, alpha: .42 * q.alpha }); this.sprites.push({ frame: f, x, y: q.y, z, alpha: q.alpha });
    }
  }
}
