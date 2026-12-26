/**
 * Pinceaux de la chambre des lampes, au-dessus de ceux du dortoir : même pierre, même bronze.
 * MÉTAL POLI : sur une surface qui n'est pas un sol (nz <= .48), un canal « mouillé » >= .8 dit au moteur « bronze poli » : il y pose l'éclat de chaque lampe,
 * d'après la normale du pixel (src/render/shaders/air.ts). La normale compte donc plus que la couleur : chaque éteignoir est peint bosselé et un peu de travers,
 * pour que deux voisins ne s'allument jamais ensemble quand la flamme bouge.
 */
import { LAMPE_H } from '../../src/levels/lampes.room';
import { ramp, type Mat, type Rng } from '../paint/kit';
import { M as D, Pinceau, clamp01, fbm, noise, rng, smooth } from './dortoir.pinceaux';

export { Pinceau, clamp01, fbm, noise, rng, smooth };
const BRONZE = ramp('140f1e 2b1e2a 4a3434 6e5038 94724a b8985c d8c07c f4e4a8');
export const M = {
  ...D,
  /** 1 = miroir, .8 = terni */
  poli: { ramp: BRONZE, dither: .2, wet: .93 }, terni: { ramp: ramp('10151f 1e2a32 324244 4c5c54 6e7a62 94946e b8b080 dcd4a0'), dither: .25, wet: .84 },
  /** l'intérieur d'une niche : rien n'y brille */
  creux: { ramp: ramp('0a0918 12102a 1c1a38 2a2848 3e3c5c 585670'), dither: .3 },
  suie: { ramp: ramp('07061a 0e0c22 17142c 221e38 302a46'), dither: .3 },
  terreCuite: { ramp: ramp('22141f 3e2430 643a3c 8c5444 b0745a cc9674 e4ba94 f6dcb8'), dither: .3 },
  sol: { ramp: ramp('1c1a33 2e2a4a 443e60 5e5676 7c7288 9c9098 bcb0a8 dacdb8'), dither: .35 },
  huile: { ramp: ramp('120c1a 2a1a26 4c2e30 74483a 9c6c4c c49a6c e8c898'), dither: .3, wet: .4 },
} satisfies Record<string, Mat>;

/** Hauteur totale (lampe, éteignoir, anneau) pour un rayon : la niche se taille dessus. */
export const LAMPE = { h: LAMPE_H, socle: [0, 0, 1, 2, 3, 3], corps: [0, 0, 5, 7, 9, 11] } as const;

/** Une petite lampe sous son éteignoir. (cx, z0) : milieu du pied. `r` : 2 à 5. `nu` : lampe sans éteignoir ; `vide` : la place est libre. */
export function lampe(d: Pinceau, cx: number, y: number, z0: number, r: number, R: Rng, o: { t?: number; nu?: boolean; poli?: number } = {}) {
  const socle = LAMPE.socle[r]!, H = LAMPE.corps[r]!, g = R.int(0, 9999), dx = R.range(-.34, .34), dz = R.range(-.14, .1), vieux = o.poli ?? R(), t0 = (o.t ?? .5) + R.range(-.06, .06);
  const terre: Mat = R.chance(.8) ? M.terreCuite : M.taille;
  for (let k = 0; k < socle; k++) { const q = k === 0 ? r - 2 : k === socle - 1 ? r : r - 1; for (let i = -q; i <= q; i++) d.put(cx + i, y - z0 - k - 1, terre, (k === socle - 1 ? .56 : .36) - i / (r + 1) * .2, i / (r + 1), k === socle - 1 ? .3 : -.2, z0 + k + 1); }
  if (o.nu) { d.put(cx, y - z0 - socle - 1, M.suie, .7, 0, .3, z0 + socle + 1); if (r > 3) d.put(cx + 1, y - z0 - socle, M.suie, .4, 0, .3, z0 + socle); return; }
  const m: Mat = vieux < .22 ? { ...M.terni, wet: .82 } : { ...M.poli, wet: .86 + .14 * vieux };
  for (let k = 0; k < H; k++) {
    const v = k / (H - 1), lèvre = k < (r > 3 ? 2 : 1), q = lèvre ? r : Math.max(r > 3 ? 1.4 : .6, (r - .55) * (v < .45 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - .45) / .6) ** 2)))), Q = Math.round(q);
    for (let i = -Q; i <= Q; i++) {
      const u = i / (q + .55), bosse = (noise(i * .7 + g, k * .7, g) - .5) * .5, nx = u * .92 + dx + bosse * .4;
      let nz = lèvre ? (k === 0 ? -.52 : .1) : -.06 + smooth(.3, 1, v) * .62; nz = Math.max(-.7, Math.min(.48, nz + dz + bosse * .5));
      const t = t0 - u * .24 - u * u * .16 + (lèvre ? (k === 0 ? -.05 : .16) : 0) + (Math.abs(u + .4) < .16 && !lèvre ? .2 : 0) + bosse * .3 - (k === (r > 3 ? 2 : 1) ? .2 : 0);
      d.put(cx + i, y - z0 - socle - k - 1, m, t, Math.max(-.95, Math.min(.95, nx)), nz, z0 + socle + k + 1);
    }
  }
  const z = z0 + socle + H; // l'anneau, par où on la soulève
  if (r > 4) for (const [i, k] of [[-1, 1], [1, 1], [-2, 2], [2, 2], [-1, 3], [0, 3], [1, 3]] as const) d.put(cx + i, y - z - k, m, .56 - i * .07, i * .35, .2, z + k);
  else if (r > 3) for (const [i, k] of [[-1, 1], [1, 1], [0, 2]] as const) d.put(cx + i, y - z - k, m, .6 - i * .08, i * .4, .2, z + k);
  else d.put(cx, y - z - 1, m, .62, 0, .3, z + 1);
}
/** Niche cintrée taillée dans le mur : fond noir, voûte dans l'ombre, appui clair. Rend la hauteur de l'appui. */
export function niche(d: Pinceau, cx: number, y: number, z0: number, r: number, R: Rng, clair = .5) {
  const half = r + (r > 2 ? 2 : 1), h = LAMPE.h[r]! + (r > 2 ? 2 : 1), spring = h - half, g = R.int(0, 9999);
  for (let k = -1; k <= h + 1; k++) for (let i = -half - 1; i <= half + 1; i++) {
    const q = k <= spring ? Math.abs(i) : Math.hypot(i, k - spring), Z = z0 + k; if (q > half + 1.3) continue;
    if (k < 0) { if (Math.abs(i) <= half) d.put(cx + i, y - Z, M.taille, clair + .2, 0, .62, Z); continue; }
    if (q > half + .3) { if (k > spring - 1) d.put(cx + i, y - Z, M.taille, clair + (k > spring ? .06 : -.06) - i / half * .06, i / (half + 1) * .5, k > spring ? -.3 : 0, Z); continue; }
    d.put(cx + i, y - Z, M.creux, .34 - k / h * .3 + (i > half * .4 ? .12 : i < -half * .4 ? -.12 : 0) + (noise(i, k, g) - .5) * .14, -i / half * .5, .05, Z);
  }
  return z0;
}
/** Filet de bronze qui suit une courbe : deux rangs de pixels, un vers le centre et un vers l'extérieur. Son éclat glisse le long du trait quand la lampe marche. */
export function filetArc(d: Pinceau, cx: number, cz: number, rad: number, y: number, a0: number, a1: number, m: Mat, ok: (x: number, z: number) => boolean) {
  const n = Math.ceil(rad * (a1 - a0) * 1.6); for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), g = (noise(a * rad * .22, rad, 5) - .5) * .3;
    for (const [e, k] of [[0, -.62], [1, .5]] as const) { const x = Math.round(cx + c * (rad + e)), z = Math.round(cz + s * (rad + e)); if (!ok(x, z)) continue; d.put(x, y - z, m, (e ? .62 : .42) + g * .5 - c * .08, c * k + g, Math.min(.48, s * k + g * .5), z); }
  }
}
/** Suie grasse qui monte au-dessus d'une flamme disparue. */
export function fumée(d: Pinceau, x: number, y: number, z: number, h: number, w: number, k: number, seed: number) {
  for (let j = 0; j < h; j++) for (let i = -w * 2; i <= w * 2; i++) { const v = j / h, l = w * (.5 + v), q = Math.abs(i + (noise(j * .12, 3, seed) - .5) * 6 * v) / l; if (q < 1 && noise(i * .4, j * .18, seed) > .2 + v * .5) d.shade(x + i, y - z - j, 1 - k * (1 - q) * (1 - v * .8)); }
}
