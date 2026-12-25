/** Pinceaux du grenier : bois nu, enduit au blanc de chaux, étain. Tout est gris et tiède ; la seule couleur franche est celle des affaires des gens. */
import type { Frame } from '../../src/core/types';
import { ramp, type Mat } from '../paint/kit';
import { M as D, Pinceau, clamp01, fbm, noise, rng, smooth } from './dortoir.pinceaux';
import { grain } from './seuil.brushes';

export { clamp01, fbm, grain, noise, rng, smooth };
export const M = {
  ...D,
  /** plancher usé, un peu violet dans le creux */
  lame: { ramp: ramp('17132a 28203a 40304a 5c465a 7c6068 9c7e78 bc9e8a dcc4a4'), dither: .3 },
  /** charpente : plus sombre que le sol, elle encadre */
  poutre: { ramp: ramp('0e0c20 1a162e 2a2240 3e3250 584662 74606e 948080 bcaa9a'), dither: .3 },
  /** les cloisons : claires, pour que les ombres s'y lisent */
  chaux: { ramp: ramp('38365a 54506e 726c84 908a98 aea8ac c8c2b8 ded8c4 f2ecd4'), dither: .45, screen: 1 },
  toile: { ramp: ramp('3a3858 5a5672 7c7488 9c9298 bab0a8 d2c8b4 e6dcc4 f8f0d8'), dither: .4, screen: 1 },
  /** le plafond d'en dessous, vu par-dessus : plâtre et lattes */
  platre: { ramp: ramp('2c2a4c 444262 605c78 7e788c 9c949c b8b0a8 d0c8b4 e8e0c8'), dither: .45 },
  papier: { ramp: ramp('4a3c50 6e5a62 947c74 b8a088 d4bf9c e8d8b4 f6ecce fffae4'), dither: .3 },
} satisfies Record<string, Mat>;

/** Pose dans le décor une image déjà faite (un modèle en voxels vu d'un angle) : le peint et le vrai objet sont alors identiques au pixel près. */
export function calquer(d: Pinceau, f: Frame, x: number, y: number, z0: number) {
  const { albedo: a, geo: g, mat: m } = f.surface; for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) {
    const n = (j * a.w + i) * 4; if (!a.data[n + 3]) continue; const X = Math.round(x) - f.ax + i, sy = y - z0 - f.ay + j, z = z0 + g.data[n + 2]!;
    d.put(X, sy, { ramp: [[a.data[n]!, a.data[n + 1]!, a.data[n + 2]!]], emit: m.data[n]! / 255 }, 0, (g.data[n]! - 128) / 127, (g.data[n + 1]! - 128) / 127, z);
  }
}
export { Pinceau };
