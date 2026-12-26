/** LES DEUX BATTANTS. Ils glissent au pixel derrière les jambages, tirés par ceux qui les tiennent. Le décor montre ce qu'ils cachent. */
import type { DrawSprite, Frame, Pixels } from '../core/types';
import type { World } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';

const P = G.porte, C = P.course, L = P.cx - P.x0;
const colonnes = (f: Frame, x: number, w: number): Frame => {
  const coupe = (p: Pixels): Pixels => { const data = new Uint8ClampedArray(w * p.h * 4); for (let y = 0; y < p.h; y++) data.set(p.data.subarray((y * p.w + x) * 4, (y * p.w + x + w) * 4), y * w * 4); return { w, h: p.h, data }; }, { albedo, geo, mat } = f.surface;
  return { surface: { albedo: coupe(albedo), geo: coupe(geo), mat: coupe(mat) }, ax: 0, ay: f.ay };
};

export class Porte {
  private d = 0; private corps: [DrawSprite, DrawSprite]; private rives: [DrawSprite, DrawSprite]; /** ce qui reste à découvert du bord de chaque battant, par écart : le jambage mange le reste */ private bords = new Map<number, [Frame, Frame]>();
  constructor(w: World, private image: Frame) {
    const s = (x: number, l: number): DrawSprite => ({ frame: colonnes(image, x, l), x: P.x0 + x, y: G.wallY, mur: true });
    this.corps = [s(C, L - C), s(L, L - C)]; this.rives = [s(0, C), s(2 * L - C, C)]; w.extraSprites.push(...this.corps, ...this.rives);
  }
  /** `k` 0..1 : fermée .. grande ouverte. */
  ouvrir(k: number) {
    const d = Math.round(C * k); if (d === this.d) return; this.d = d; const l = Math.max(1, C - d); let b = this.bords.get(l); if (!b) this.bords.set(l, b = [colonnes(this.image, C - l, l), colonnes(this.image, 2 * L - C, l)]);
    this.corps[0].x = P.x0 + C - d; this.corps[1].x = P.cx + d; this.rives[1].x = P.x1 - l; this.rives[0].frame = b[0]; this.rives[1].frame = b[1];
  }
}
