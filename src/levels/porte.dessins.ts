/** Petits dessins que seule la porte emploie : le pan d'ombre qui la ferme, le fil rouge et sa bobine. */
import type { Frame, RGB } from '../core/types';
import { VOL } from '../art/models/grenier';
import { PLAN as P } from './porte.room';
import { image } from './puits.dessins';

const { plaine: A } = P, NOIR: RGB = [9, 7, 21], VEINE: RGB = [17, 12, 34], OR: RGB = [255, 190, 96], ROUGE: RGB[] = [[122, 22, 40], [196, 40, 50], [238, 82, 66]];
const LARGE = A.demi * 2, BAS = P.mur + 5 - A.seuil;

/** Une porte qui n'est plus là, et dont l'ombre est restée : deux vantaux noirs ; le soleil passe au joint et sous le seuil. `k` : 1 fermée .. 0 rabattue. */
export function pan(k: number): Frame {
  const l = A.demi * k; return image(LARGE + 2, A.clef + BAS, (X, Z) => {
    const x = X - 1, z = Z, u = x + .5 - A.demi, d = Math.min(x, LARGE - 1 - x); if (d < 0 || d >= l) return null;
    const h = z - BAS, dedans = h <= A.z ? A.demi - Math.abs(u) : A.demi - Math.hypot(u, h - A.z), bord = l - d; if (dedans < 0) return null;
    const v = d / Math.max(.05, k); // la vantail tourne sur ses gonds : ses planches se serrent
    if (bord <= 1 && z > 1) return { c: OR, e: k > .98 ? (z % 7 === 3 ? .5 : .85) : .6 }; if (z < 1 || dedans < 1) return { c: OR, e: z < 1 ? .7 : .26 };
    return { c: Math.floor(v) % 13 === 0 || (h > 30 && h < 38) || (h > 92 && h < 100) ? VEINE : NOIR };
  });
}

/** Le vrai fil : du haut du cerf-volant au crochet, puis en biais jusqu'à la bobine, comme on tient un cerf-volant. `jeu` px : il pend un peu. */
export function fil(clou: number, pied: number, jeu: number): Frame {
  const { x: xs, z: haut } = P.crocs, B = P.bobine, x0 = xs[clou]!, w = B.x - x0 + 2, bas = B.z + 7, pts = new Set<number>(), pose = (x: number, z: number) => { pts.add(Math.round(z) * w + Math.round(x)); };
  for (let z = pied + VOL.tete - 1; z < haut; z++) pose(0, z); const n = Math.max(w, haut) * 2; for (let i = 0; i <= n; i++) { const u = i / n; pose(u * (w - 2), haut + (bas - haut) * u - Math.sin(Math.PI * u) * jeu); }
  const f = image(w, haut + 2, (x, z) => (pts.has(z * w + x) ? { c: ROUGE[(x + z) % 5 === 0 ? 2 : 1]! } : null)); f.ax = 0; return f;
}
/** Tout là-bas, devant le soleil : ce qu'on voit encore de lui, de plus en plus petit. */
export const LOIN: Frame[] = [[7, 9], [5, 7], [3, 5], [2, 3]].map(([l, h]) => image(l! + 4, h! + 5, (x, z) => { const u = Math.abs(x - l! / 2 - .5) / (l! / 2), v = Math.abs(z - 5 - h! / 2) / (h! / 2); return u + v < 1.1 || (z < 5 && x === (l! >> 1) + [1, 2, 2, 1, 0][z]! && l! > 2) ? { c: [40, 16, 32] } : null; }));
/** un bout de fil de deux points, pour ce qui pend et ce qui flotte */
export const BRIN: Frame = image(1, 2, (_, z) => ({ c: ROUGE[z ? 2 : 1]! }));
