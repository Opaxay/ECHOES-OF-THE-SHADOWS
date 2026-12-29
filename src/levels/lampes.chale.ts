/**
 * LE CHÂLE. Elle le lui met sur les épaules ; il l'ouvre devant la flamme, à bout de bras, et l'homme couché cesse d'avoir mal aux yeux. C'est LE geste du souvenir (lampes.echos.ts) : il doit se lire d'un coup d'oeil, à l'autre bout de la pièce.
 * L'étoffe suit les deux mains de la marionnette : fermées contre lui, c'est un châle ; ouvertes, c'est un mur.
 */
import type { DrawSprite, Frame, Puppet, RGB } from '../core/types';
import { attache } from '../puppets/index';
import { image } from './seuil.dessins';

const ENCRE: RGB = [8, 6, 20], PLI: RGB = [44, 37, 66], OR: RGB = [232, 206, 150];
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mel = (a: number, b: number, k: number) => a + (b - a) * k;
/** L'étoffe entre deux mains et des épaules (x, z sur le mur) ; `t` : l'heure, pour l'ourlet qui bouge à peine. Rend l'image et le x de son bord gauche. */
function etoffe(a: { x: number; z: number }, b: { x: number; z: number }, e: { x: number; z: number }, t: number): { f: Frame; x: number } {
  const [g, d] = a.x < b.x ? [a, b] : [b, a], x0 = Math.floor(Math.min(g.x, e.x - 6)) - 7, x1 = Math.ceil(Math.max(d.x, e.x + 6)) + 7, w = x1 - x0 + 1, h = Math.ceil(Math.max(a.z, b.z, e.z)) + 3, large = (d.x - g.x) / 26, G = { x: g.x, z: g.z + 1.6 }, D = { x: d.x, z: d.z + 1.6 };
  // le bord du haut va d'une main à l'autre en passant par les épaules, et pend un peu entre deux ; l'ourlet est en dents, comme celui des grands
  const haut = (x: number) => { const [p, q] = x < e.x ? [G, e] : [e, D], u = borne((x - p.x) / Math.max(1, q.x - p.x), 0, 1); return mel(p.z, q.z, u) - 2.2 * large * Math.sin(u * Math.PI); };
  const bas = (x: number) => 2.4 + 1.1 * Math.sin(x * .9 + t * 1.6) + .8 * Math.sin(x * .37 - t), bord = (z: number) => -4.5 * large * (1 - borne(z / h, 0, 1)) ** 1.4, min = Math.min(g.x, e.x - 5.4), max = Math.max(d.x, e.x + 5.4);
  const dans = (x: number, z: number) => x >= min + bord(z) && x <= max - bord(z) && z >= bas(x) && z <= haut(x);
  return { x: x0, f: (() => { const f = image(w, h, (i, z) => {
    const x = x0 + i; if (!dans(x, z)) return dans(x - 1, z) || dans(x + 1, z) || dans(x, z - 1) || dans(x, z + 1) ? { c: OR, e: .3 } : null;
    // les plis partent des mains et des épaules, et s'ouvrent vers le bas
    const u = (x - e.x) / (mel(.62, 1, 1 - z / h) * Math.max(6, x < e.x ? e.x - g.x : d.x - e.x)); return large > .5 && z < haut(x) - 3 && Math.abs((u * 3.2 + 9) % 1 - .5) < .07 ? { c: PLI, e: .05 } : { c: ENCRE };
  }); return { ...f, ax: 0 }; })() };
}
export class Chale {
  readonly s: DrawSprite; private t = 0; private clef = '';
  constructor(private lui: Puppet, private mur: number) { this.s = { frame: image(1, 1, () => null), x: lui.x, y: mur + .7, z: 0, alpha: 0 }; }
  /** À chaque image. */
  suivre(dt: number) {
    this.t += dt; const p = this.lui, a = attache(p, 'main'), b = attache(p, 'main2'), tete = attache(p, 'tete'); if (!a || !b || !tete) return;
    const e = { x: tete.x - 1.4 * p.facing, z: tete.z - 5.4 }, r = (q: { x: number; z: number }) => ({ x: Math.round(q.x * 2) / 2, z: Math.round(q.z * 2) / 2 }), t = Math.floor(this.t * 6) / 6, A = r(a), B = r(b), E = r(e), clef = [A.x, A.z, B.x, B.z, E.x, E.z, t].join();
    if (clef === this.clef) return; this.clef = clef; const q = etoffe(A, B, E, t); this.s.frame = q.f; this.s.x = q.x;
  }
}

/** CE QUE LA FLAMME ENVOIE. Des traits d'or courts, en éventail, qui avancent sans fin ; ceux du côté de l'homme s'arrêtent à ses yeux. `phase` 0..1 : où ils en sont. */
const TRAITS = [[168, 15], [148, 21], [127, 30], [106, 22], [85, 30], [64, 22], [43, 27], [22, 19]] as const, CADENCE = 6, RAYON = 32;
export const RAYONS: readonly Frame[] = Array.from({ length: CADENCE }, (_, n) => {
  const f = image(RAYON * 2 + 1, RAYON + 1, (x, z) => {
    const u = x - RAYON, r = Math.hypot(u, z), a = Math.atan2(z, u) * 180 / Math.PI, q = TRAITS.find(([b]) => Math.abs(Math.sin((a - b) * Math.PI / 180) * r) < .55 && Math.abs(a - b) < 90); if (!q || r < 8) return null;
    return r < q[1] && ((r - n * 9 / CADENCE + 90) % 9) < 5.5 ? { c: [255, 214, 130], e: .9 } : null;
  }); return { ...f, ax: RAYON };
});
/** la cadence des traits, images par seconde */
export const rayon = (t: number) => RAYONS[Math.floor(t * 9) % CADENCE]!;
