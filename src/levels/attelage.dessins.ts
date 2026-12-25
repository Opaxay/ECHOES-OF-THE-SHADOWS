/** Petites choses du Grand Éteignoir : le levier et l'aiguille, les sangles vides, ce que la masse écrase, et l'image de secours du vieil homme. */
import type { CharSet } from '../art/chars';
import type { Frame, RGB } from '../core/types';
import { met, rampe, ton, vide } from './attelage.masse';

const FER = rampe('120c1c 282234 4a3e50 7c6a6c c0a48c'), CUIR = rampe('1c1020 3c2028 6c3c34 a4684a d8a878'), NEUF = rampe('3a1c24 7c4430 b87848 e4b478 fce0b0'), BOIS = rampe('1a1020 3a2430 64403c 966448 c89868'), OR: RGB = [250, 188, 104];
const segment = (s: ReturnType<typeof vide>, x0: number, y0: number, x1: number, y1: number, r: number, c: readonly RGB[], z: (y: number) => number, t = .55) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6) + 1; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + .4) met(s, x + a, y + b, ton(c, t - (a + b) * .12, Math.round(x + a), Math.round(y + b)), a * .4, .3 - b * .3, z(y + b)); } };

/** Le levier : 0 = penché vers la voie morte, 4 = basculé. Un contrepoids rond, une poignée usée. */
export const LEVIER: readonly Frame[] = Array.from({ length: 5 }, (_, k) => {
  const w = 60, h = 50, s = vide(w, h), a = (-.72 + 1.44 * k / 4), x = 30, y = 44, z = (v: number) => h - 1 - v; for (let i = -12; i <= 12; i++) for (let j = 0; j < 6; j++) met(s, x + i, h - 1 - j, ton(BOIS, .4 + (j === 5 ? .4 : 0) + ((i * 7) % 5) * .03, x + i, j), 0, j === 5 ? .9 : .1, j);
  for (let i = -5; i <= 5; i++) for (let j = 5; j < 12; j++) if (Math.abs(i) < 6 - (j - 5) * .4) met(s, x + i, h - 1 - j, ton(FER, .5 - i * .05, x + i, j), i / 6, .2, j);
  const bx = x + Math.sin(a) * 38, by = y - 6 - Math.cos(a) * 38; segment(s, x, y - 6, bx, by, 1, FER, z, .7); segment(s, x - Math.sin(a) * 4, y - 4, x - Math.sin(a) * 9 + 0, y - 6 + Math.cos(a) * 3, 3, FER, z, .5); segment(s, bx, by, bx + Math.sin(a) * 5, by - Math.cos(a) * 5, 2, BOIS, z, .9);
  return { surface: s, ax: x, ay: h - 1 };
});
/** Les lames de l'aiguille, à plat : 0 = vers la voie morte, 1 = tout droit. `ax, ay` : la pointe, sur le rail sud. */
export const LAMES: readonly Frame[] = [0, 1].map(droit => { const w = 56, h = 34, s = vide(w, h); for (const [oy, pas] of [[4, 0], [22, 1]] as const) for (let x = 0; x < 52; x++) { const y = oy + (droit ? 0 : x * x * .0036); for (let k = 0; k < 3; k++) met(s, x, y + k, k === 0 ? OR : ton(FER, .8 - k * .3, x, k), 0, k ? .3 : 1, 3 - k, k ? 0 : .12); void pas; } return { surface: s, ax: 0, ay: 22 }; });

/** Une sangle vide, qui pend à la chaîne : `petite` = neuve, à la taille d'un garçon. */
export function bricole(petite: boolean): Frame {
  const w = 40, h = 46, s = vide(w, h), c = petite ? NEUF : CUIR, r = petite ? 6.5 : 10, H = petite ? 19 : 25, z = (v: number) => h - 1 - v, x = 24, y = h - 1 - H;
  for (let a = 0; a < 7; a += .08) { const px = x + Math.cos(a) * r * .62, py = y + Math.sin(a) * r * 1.15 + 3; segment(s, px, py, px, py + .1, 1, c, z, .56 + .2 * Math.sin(a * 3)); }
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 4; j++) met(s, x + i, y - r * 1.15 + 1 + j, ton(c, j === 0 ? 1 : .7, i + 8, j), 0, j === 0 ? .9 : .2, h - 1 - (y - r * 1.15 + j)); // l'épaulière
  segment(s, x - r * .5, y - 1, 0, h - 1 - 33, 1, c, z, .4); met(s, x + r * .55, y + 5, OR, 0, .5, 14, .3); met(s, x + r * .55, y + 6, OR, 0, .5, 13, .3);
  return { surface: s, ax: x, ay: h - 1 };
}
const dessin = (l: readonly string[], T: Record<string, readonly number[]>, plat = false): Frame => { const w = l[0]!.length, h = l.length, s = vide(w, h); l.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = T[r[x]!]; if (c) met(s, x, y, c, 0, plat ? .9 : .2, plat ? 2 : h - y, c[3] ?? 0); } }); return { surface: s, ax: w >> 1, ay: h - 1 }; };
const B = { b: [40, 24, 36], m: [92, 56, 52], M: [140, 92, 66], o: [255, 190, 100, .5] };
/** Ce que quelqu'un avait posé là, et ce qu'il en reste. */
export const ECRASES: readonly { x: number; cran: number; debout: Frame; plat: Frame }[] = [
  { x: 452, cran: 1, debout: dessin(['oooooooo....', 'mbbbbbbm....', 'mbmmmmbm....', 'mb....bm....', 'mbbbbbbm....', 'mbmmmmbm....', 'mb....bm....', 'mb....bm....', 'oooooooooooo', 'mMMMMMMMMMMb', 'mbbbbbbbbbbb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb........mb', 'mb........mb'], B), plat: dessin(['..o.....oo......o...', 'mMMb.mMMMMMb..mMb.mb', '.bmMMMb.bmMMMMb.bMMb', 'bb..bbbb....bbbbb...'], B, true) },
  { x: 792, cran: 7, debout: dessin(['....oo....', '...m..m...', '..ommmmo..', '.o.m.m.mo.', 'm..m.m..m.', 'm.m.m.m.mb', 'm.m.m.m.mb', 'm.m.m.m.mb', 'm.m.m.m.mb', 'm.m.m.m.mb', 'ommmmmmmmo', 'mMMMMMMMMb', 'bbbbbbbbbb'], B), plat: dessin(['.o..m.oo..m...o', 'mMmMMmMMMmMMmMb', '.bb.mbbb.bbbmb.'], B, true) },
];
/** En attendant l'atlas : un veilleur couché, la tête à l'est. */
export function gisant(set: CharSet | null): { corps: readonly Frame[]; roule: readonly Frame[]; debout: Frame } | null {
  if (!set) return null; const pris = (c: string) => set[c]?.frames, g = pris('vieux_gisant'), part = pris('vieux_part'), r = pris('vieux_cloche_roule'), d = pris('vieux_cloche_debout');
  const couche = (f: Frame): Frame => { const a = f.surface.albedo, s = vide(a.h, a.w); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (!a.data[i + 3] || y < 34) continue; met(s, a.h - 1 - y, x, [a.data[i]!, a.data[i + 1]!, a.data[i + 2]!], 0, .6, Math.max(1, a.w - x)); } return { surface: s, ax: a.h >> 1, ay: a.w - 8 }; };
  const tete = (rot: number): Frame => { const f = set.idle_e!.frames[0]!, a = f.surface.albedo, R = 18, s = vide(R * 2, R * 2); for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) { const u = x - R, v = y - R, X = Math.round(24 + u * Math.cos(rot) - v * Math.sin(rot)), Y = Math.round(16 + u * Math.sin(rot) + v * Math.cos(rot)); if (X < 10 || Y < 0 || X >= a.w || Y >= 32) continue; const i = (Y * a.w + X) * 4; if (a.data[i + 3]) met(s, x, y, [a.data[i]!, a.data[i + 1]!, a.data[i + 2]!], u / R, -v / R, R * 2 - y); } return { surface: s, ax: R, ay: R * 2 - 4 }; };
  return { corps: g ? [...g, ...(part ?? [])] : [couche(set.idle_e!.frames[0]!)], roule: r ?? Array.from({ length: 8 }, (_, i) => tete(i * Math.PI / 4)), debout: d?.[0] ?? tete(0) };
}
