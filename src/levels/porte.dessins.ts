/** Petits dessins que seule la porte emploie : le pan d'ombre qui la ferme, ce qui passe dessus, le fil rouge, les roues du chariot, la toile qui tombe. */
import type { Frame, RGB, Surface } from '../core/types';
import { VOL } from '../art/models/grenier';
import { PLAN as P } from './porte.room';
import { image } from './puits.dessins';

const { plaine: A } = P, NOIR: RGB = [9, 7, 21], VEINE: RGB = [17, 12, 34], OR: RGB = [255, 190, 96], ROUGE: RGB[] = [[122, 22, 40], [196, 40, 50], [238, 82, 66]];
const LARGE = A.demi * 2, BAS = P.mur + 5 - A.seuil;

/** Un cerf-volant sur le mur : les quatre coins de sa voile, puis sa queue ; (x, z) du monde. */
export type Points = readonly { x: number; z: number }[];
/** Écart signé à cette silhouette, négatif dedans ; `g` : sa taille, 1 au naturel. */
function ecart(p: Points, g: number, x: number, z: number): number {
  let aire = 0, d = -1e9, q = 1e9; for (let i = 0; i < 4; i++) { const a = p[i]!, b = p[(i + 1) % 4]!; aire += a.x * b.z - b.x * a.z; }
  for (let i = 0; i < 4; i++) { const a = p[i]!, b = p[(i + 1) % 4]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1; d = Math.max(d, ((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / l * Math.sign(aire || 1)); }
  for (let i = 4; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, u = b.x - a.x, v = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v || 1))); q = Math.min(q, Math.hypot(x - a.x - u * k, z - a.z - v * k) - Math.max(.55, .9 * g), i > 5 ? Math.hypot(x - a.x, z - a.z) - 2.7 * g : 1e9); }
  return Math.min(d, q);
}

/**
 * Une porte qui n'est plus là, et dont l'ombre est restée : deux vantaux noirs ; le soleil passe au joint et sous le seuil. `k` : 1 fermée .. 0 rabattue.
 * `corps` : ce qui passe devant. Noir sur noir, on ne le voit que par le fil de jour qui le borde, le même que celui du joint.
 */
export function pan(k: number, corps?: { p: Points; g: number }): Frame {
  const l = A.demi * k; return image(LARGE + 2, A.clef + BAS, (X, Z) => {
    const x = X - 1, z = Z, u = x + .5 - A.demi, d = Math.min(x, LARGE - 1 - x); if (d < 0 || d >= l) return null;
    const h = z - BAS, dedans = h <= A.z ? A.demi - Math.abs(u) : A.demi - Math.hypot(u, h - A.z), bord = l - d; if (dedans < 0) return null;
    const c = corps ? ecart(corps.p, corps.g, A.x + u, z - 4.5) : 9; if (c < 0) return { c: [3, 2, 9] }; if (c < 1.15) return { c: OR, e: .8 };
    const v = d / Math.max(.05, k); // la vantail tourne sur ses gonds : ses planches se serrent
    if (bord <= 1 && z > 1) return { c: OR, e: k > .98 ? (z % 7 === 3 ? .5 : .85) : .6 }; if (z < 1 || dedans < 1) return { c: OR, e: z < 1 ? .7 : .26 };
    return { c: Math.floor(v) % 13 === 0 || (h > 30 && h < 38) || (h > 92 && h < 100) ? VEINE : NOIR };
  });
}
/** Lui, passé de l'autre côté : la même silhouette contre le ciel. `g` : ce qu'il en reste, de plus en plus petit. L'ancre est l'origine de `p`. */
export function silhouette(p: Points, g: number): Frame {
  const xs = p.map(q => q.x), zs = p.map(q => q.z), x0 = Math.floor(Math.min(...xs)) - 3, z0 = Math.floor(Math.min(...zs)) - 3, w = Math.ceil(Math.max(...xs)) + 4 - x0, h = Math.ceil(Math.max(...zs)) + 4 - z0;
  const f = image(w, h, (x, z) => (ecart(p, g, x0 + x + .5, z0 + z + .5) < .35 ? { c: [40, 16, 32] } : null)); f.ax = -x0; f.ay = h - 1 + z0; return f;
}

/** Le vrai fil : du haut du cerf-volant au crochet, puis en biais jusqu'à la bobine, comme on tient un cerf-volant. `jeu` px : il pend un peu. */
export function fil(clou: number, pied: number, jeu: number): Frame {
  const { x: xs, z: haut } = P.crocs, B = P.bobine, x0 = xs[clou]!, w = B.x - x0 + 2, bas = B.z + 7, pts = new Set<number>(), pose = (x: number, z: number) => { pts.add(Math.round(z) * w + Math.round(x)); };
  for (let z = pied + VOL.tete - 1; z < haut; z++) pose(0, z); const n = Math.max(w, haut) * 2; for (let i = 0; i <= n; i++) { const u = i / n; pose(u * (w - 2), haut + (bas - haut) * u - Math.sin(Math.PI * u) * jeu); }
  const f = image(w, haut + 2, (x, z) => (pts.has(z * w + x) ? { c: ROUGE[(x + z) % 5 === 0 ? 2 : 1]! } : null)); f.ax = 0; return f;
}
/** Le même fil pendant qu'on le lance, qu'il hisse et qu'il se déroule : des brins d'un point à l'autre, (x, z) dans le plan des crochets. `x`, `z` : où poser l'image. */
export function brins(l: readonly (readonly [Points[number], Points[number], number])[]): { frame: Frame; x: number; z: number } {
  const t = l.flatMap(([a, b]) => [a, b]), x0 = Math.floor(Math.min(...t.map(q => q.x))), z0 = Math.floor(Math.min(...t.map(q => q.z)) - Math.max(...l.map(q => q[2]))), w = Math.ceil(Math.max(...t.map(q => q.x))) - x0 + 2, h = Math.ceil(Math.max(...t.map(q => q.z))) - z0 + 2, pts = new Set<number>();
  for (const [a, b, mou] of l) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 1.5) + 1; for (let i = 0; i <= n; i++) { const u = i / n; pts.add(Math.round(a.z + (b.z - a.z) * u - Math.sin(Math.PI * u) * mou - z0) * w + Math.round(a.x + (b.x - a.x) * u - x0)); } }
  const f = image(w, h, (x, z) => (pts.has(z * w + x) ? { c: ROUGE[(x + z) % 5 === 0 ? 2 : 1]! } : null)); f.ax = 0; return { frame: f, x: x0, z: z0 };
}

const FER: RGB[] = [[10, 10, 22], [28, 28, 44], [42, 41, 54], [66, 65, 78], [94, 94, 100]];
/** Les roues du chariot, de face : quatre images d'un quart de tour, à la mesure de celles du modèle. */
export const ROUES: Frame[] = [0, 1, 2, 3].map(n => image(9, 9, (x, z) => { const u = x - 4, v = z - 4, d = Math.hypot(u, v), a = Math.atan2(v, u) + n * Math.PI / 8; if (d > 4.5) return null; return { c: FER[d < 1.2 ? 4 : d > 3.3 ? (v > 1 ? 3 : 2) : Math.abs(Math.sin(2 * a)) * d < 1.1 ? 3 : 0]!, nx: u * .1 }; }));
/** De combien elle roule entre deux de ces images, px. */
export const TOUR = 1.7;

const feuilles = new Map<number, Frame>();
/** La toile qu'on ne tient plus, penchée de `deg` autour de la croix de ses baguettes, l'ancre dessus. 90 : couchée, comme `flip` 2. */
export function penchee(f: Frame, deg: number): Frame {
  const q = Math.round(deg / 6) * 6, deja = feuilles.get(q); if (deja) return deja; const { albedo: A0, geo: G, mat: M } = f.surface, R = 50, w = R * 2 + 1, a = q * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), p = () => ({ w, h: w, data: new Uint8ClampedArray(w * w * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const u = x - R, v = y - R, X = Math.round(u * c + v * n) + f.ax, Y = Math.round(v * c - u * n) + f.ay - VOL.z; if (X < 0 || Y < 0 || X >= A0.w || Y >= A0.h) continue; const i = (y * w + x) * 4, j = (Y * A0.w + X) * 4; if (!A0.data[j + 3]) continue;
    for (let k = 0; k < 4; k++) { s.albedo.data[i + k] = A0.data[j + k]!; s.mat.data[i + k] = M.data[j + k]!; }
    const nx = G.data[j]! - 128, nz = G.data[j + 1]! - 128; s.geo.data.set([128 + nx * c + nz * n, 128 + nz * c - nx * n, Math.max(0, R - y), G.data[j + 3]!], i); // la lumière la prend comme elle est tournée
  }
  const r = { surface: s, ax: R, ay: R }; feuilles.set(q, r); return r;
}
/** un bout de fil de deux points, pour ce qui pend et ce qui flotte */
export const BRIN: Frame = image(1, 2, (_, z) => ({ c: ROUGE[z ? 2 : 1]! }));

/** La page de droite du registre, du dos au bord, px ; où en est le bas, sur l'image, depuis le pied du pupitre. */
const FEUILLET = { l: 14, h: 23, monte: 16 };
export const PAGE = { dx: 1, z: 23, images: 6 };
/** Elle se soulève par le bord, le dos ne bouge pas : de 0, presque couchée, à la dernière, dressée. Dessous, la suivante prend son ombre. */
export const FEUILLETS: Frame[] = Array.from({ length: PAGE.images }, (_, n) => {
  const { l, h, monte } = FEUILLET, a = (n + 1) / PAGE.images * 1.2, col: { s: number; z: number; p: number }[] = []; let X = 0, Z = 0;
  // le papier plie : il part à plat du dos, et se redresse vers le bord
  for (let s = 0; s < l; s += .25) { const p = a * Math.min(1, .25 + s / l * 1.1); const x = Math.floor(X); if (!col[x]) col[x] = { s, z: Math.round(Z), p }; X += Math.cos(p) * .25; Z += Math.sin(p) * .25; }
  const f = image(l, h + monte, (x, z) => {
    const c = col[x]; if (c) { const q = z - c.z; if (q >= 0 && q < h) { const bord = x === col.length - 1, t = bord ? 1.06 : .97 - .3 * Math.sin(c.p); return { c: [220 * t, 216 * t, 204 * t], nx: -.7 * Math.sin(c.p) }; } }
    return x < col.length + 3 && x >= col.length - 1 && z < h ? { c: [150, 144, 158] } : null;
  }); f.ax = 0; return f;
});
