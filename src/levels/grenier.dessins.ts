/** Petites images du grenier faites ici, à la main : la flamme d'une veilleuse, et l'ombre qu'une personne étend au sol jusqu'au pied de la cloison. */
import type { Frame, Pixels, RGB } from '../core/types';

const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
interface Point { c: RGB; /** émissif */ e?: number; z?: number }
/** `sol` : l'image est couchée par terre, son ancre est son bord nord. */
function image(w: number, h: number, f: (x: number, y: number) => Point | null, sol = false): Frame {
  const s = { albedo: px(w, h), geo: px(w, h), mat: px(w, h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = f(x, y); if (!p) continue; const i = (y * w + x) * 4; s.albedo.data.set([...p.c, 255], i); s.geo.data.set(sol ? [128, 255, 0, 255] : [128, 128, p.z ?? h - 1 - y, 255], i); s.mat.data.set([(p.e ?? 0) * 255, 0, 0, 255], i); }
  return { surface: s, ax: w >> 1, ay: sol ? 0 : h - 1 };
}
const TEINTES: Record<string, Point> = { r: { c: [214, 96, 44], e: .8 }, o: { c: [255, 172, 74], e: 1 }, j: { c: [255, 226, 142], e: 1 }, b: { c: [255, 250, 226], e: 1 } };
const FLAMMES = [['..o..', '..o..', '.ojo.', '.ojo.', 'ojbjo', 'ojbjo', '.ojo.'], ['.....', '.o...', '.oo..', '.ojo.', 'ojbo.', 'ojbjo', '.ojo.'], ['.....', '...o.', '..oo.', '.ojo.', '.objo', 'ojbjo', '.ojo.'], ['.....', '.....', '.....', '.....', '..r..', '.ojo.', '..o..']];
/** Trois instants d'une petite flamme, puis celle qui prend ou qui meurt. */
export const FLAMME = FLAMMES.map(r => image(5, 7, (x, y) => TEINTES[r[y]![x]!] ?? null));
const NUIT: RGB = [11, 8, 26];
/** De la cloison vers le tas : l'ombre au sol, un manteau qui s'étale. Debout, elle touche celle du voisin : c'est ce qui fait d'une rangée de gens un chemin. Elle s'arrête où commencent les affaires, qui sont devant. */
export const TRAINE = [[5, 9], [10, 14], [15, 19], [20, 23], [20, 23.6]].map(([l, demi], k) => image(48, 20, (x, y) => {
  const v = y / 20, u = Math.abs(x - 23.5); if (y < 20 - l!) return null;
  return u < demi! * (.6 + .4 * Math.sin(Math.min(1, v * 1.5) * Math.PI / 2)) + Math.sin(y * .9 + x * .15 + k) * 1.1 ? { c: NUIT } : null;
}, true));

// ───── le registre géant : une double page, 46 × 32 ─────
export const PAGE = { w: 46, h: 32 } as const;
/**
 * Ce qui est dessiné sur la page, vue de face : `l` une ligne d'écriture, `t` un tas, `g` ce qu'on a gratté, `b` le bord, `p` le papier, `c` le creux du milieu.
 * `h` : l'homme, là où l'on a gratté. On ne le voit que par transparence. Le dessin est à l'échelle : sa place y est celle d'une lampe devant le tas.
 */
const HOMME = ['..hh...', '.hhhh..', '.hhhh..', '..hh...', '.hhhhh.', 'hhhhhhh', 'hhhhhhh', 'hhhhh.h', 'hhhhh.h', 'hhhhh.h', '.hhhh.h', '.hhhh..', '.hhhh..', '.hh.hh.', '.hh.hh.', '.hh.hh.', 'hhh.hhh'];
const TAS = ['....tt......', '...tttt.....', '..ttttttt...', '.ttttttttt..', 'tttttttttttt', 'tttttttttttt'];
const dans = (r: readonly string[], x: number, y: number) => (r[y]?.[x] ?? '.') !== '.';
export function page(x: number, y: number): 'l' | 't' | 'g' | 'h' | 'b' | 'p' | 'c' {
  if (x === 0 || x === PAGE.w - 1 || y === 0 || y === PAGE.h - 1) return 'b'; if (x === 15 || x === 16) return 'c';
  // à gauche, une colonne de noms qu'on ne lit pas ; à droite, le dessin
  if (x < 15) return x > 2 && x < 13 - ((y * 7) % 4) && y > 3 && y < 28 && y % 3 === 0 && (x * 5 + y) % 7 !== 0 ? 'l' : 'p';
  if (dans(TAS, x - 19, y - 6)) return 't'; if (dans(HOMME, x - 33, y - 11)) return 'h';
  return Math.hypot((x - 36) / 1.1, (y - 19) / 2) < 5.2 + ((x * 3 + y * 5) % 3) * .8 ? 'g' : (y === 13 && x > 18 && x < 31) ? 'l' : 'p';
}
/** La page traversée par une lampe, en quatre forces. L'encre et le tas restent noirs ; ce qu'on a gratté laisse passer plus de jour que tout le reste. */
export const PAGE_LUEUR = [.25, .5, .75, 1].map(k => image(PAGE.w, PAGE.h, (x, y) => {
  const q = page(x, y), r = Math.hypot((x - 26) / 24, (y - 20) / 17), f = k * Math.max(.3, 1.1 - r * .55), t = (c: RGB): RGB => [c[0] * (.45 + .55 * f), c[1] * (.34 + .66 * f), c[2] * (.4 + .6 * f)] as RGB;
  if (q === 'b' || q === 'c') return { c: t([122, 62, 38]), e: f * .3 }; if (q === 'l') return { c: t([126, 58, 36]), e: f * .35 }; if (q === 't') return { c: [46, 18, 28], e: .05 };
  if (q === 'h') return { c: k > .5 ? [255, 250, 222] : t([255, 206, 128]), e: k > .5 ? 1 : f * .8 }; return { c: t(q === 'g' ? [236, 142, 66] : [240, 158, 78]), e: f * (q === 'g' ? .72 : .6) };
}));
