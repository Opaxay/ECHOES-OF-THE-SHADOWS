/**
 * QUELQU'UN, DE DOS, À TOUTE TAILLE. Une silhouette dite par une fonction (dedans ou dehors) en rayons de tête, puis mise au pixel à la taille voulue :
 * deux pixels au dernier rang, trente au premier plan. Presque tout est noir ; ce qui compte est le liseré que la toile allume sur le bord d'en haut.
 */
import type { Frame, Pixels, RGB, Surface } from '../core/types';

export type Coiffe = 'chignon' | 'fichu' | 'bonnet' | 'melon' | 'haut' | 'capuche' | 'tresses' | 'nu';
export interface Allure { coiffe: Coiffe; manteau: RGB; tete: RGB; /** carrure, en rayons */ larg: number; petit?: boolean }
/** 0 à 5 du côté des fenêtres, 6 à 11 du côté des portes ; 4, 5, 10 et 11 sont des enfants. */
export const GENS: readonly Allure[] = [
  { manteau: [74, 44, 74], tete: [64, 40, 48], coiffe: 'chignon', larg: 2.3 }, { manteau: [44, 58, 92], tete: [96, 48, 62], coiffe: 'fichu', larg: 2.4 }, { manteau: [92, 58, 62], tete: [96, 88, 94], coiffe: 'chignon', larg: 2.15 },
  { manteau: [50, 44, 70], tete: [118, 84, 76], coiffe: 'bonnet', larg: 2.45 }, { manteau: [104, 72, 66], tete: [80, 46, 42], coiffe: 'tresses', larg: 1.8, petit: true }, { manteau: [46, 74, 82], tete: [128, 96, 74], coiffe: 'bonnet', larg: 1.75, petit: true },
  { manteau: [48, 40, 56], tete: [46, 38, 54], coiffe: 'melon', larg: 2.5 }, { manteau: [66, 52, 50], tete: [50, 42, 52], coiffe: 'haut', larg: 2.35 }, { manteau: [40, 54, 62], tete: [40, 54, 62], coiffe: 'capuche', larg: 2.4 },
  { manteau: [74, 42, 50], tete: [62, 50, 64], coiffe: 'melon', larg: 2.3 }, { manteau: [56, 52, 80], tete: [56, 52, 80], coiffe: 'capuche', larg: 1.8, petit: true }, { manteau: [86, 62, 52], tete: [58, 40, 40], coiffe: 'nu', larg: 1.75, petit: true },
];
/** Les bras : 0 le long du corps ; 1, 2 les mains qui battent, au-dessus de la tête ; 3, 4 une petite lampe tenue à bout de bras, qui se balance. */
export type Bras = 0 | 1 | 2 | 3 | 4;
type Ligne = readonly (readonly [number, number])[];
/** À moins de `r` de cette ligne brisée. `Math.hypot` et ses pareils coûtaient la moitié du temps : on compare des carrés. */
const pres = (u: number, v: number, l: Ligne, r: number) => { for (let i = 1; i < l.length; i++) { const a = l[i - 1]!, c = l[i]!, p = a[0], q = a[1], dx = c[0] - p, dy = c[1] - q, k = Math.max(0, Math.min(1, ((u - p) * dx + (v - q) * dy) / (dx * dx + dy * dy))), x = u - p - dx * k, y = v - q - dy * k; if (x * x + y * y < r * r) return true; } return false; };
/** Les mains qui battent, basses ou hautes, et la lampe d'un côté ou de l'autre : la main, puis le bras. */
const LEVE: readonly { x: number; y: number; l: Ligne }[] = [[.3, 1.95], [.95, 1.75], [1.15, 1.72], [1.45, 1.72]].map(([x, y], i) => ({ x: x!, y: y!, l: i < 2 ? [[1.5, -1.5], [1.75, .3], [x! + .1, y! - .3]] : [[1.45, -1.5], [1.8, .1], [x! + .1, 1.2]] }));
/** Même repère que `dedans` ; 5 : la flamme, 6 : sa cage */
function enlair(u: number, v: number, bras: Bras): 0 | 1 | 3 | 5 | 6 {
  if (!bras || v < -1.9 || v > 2.45 || Math.abs(u) > 2.2) return 0; const { x, y, l } = LEVE[bras - 1]!;
  if (bras < 3) { const a = Math.abs(u), i = a - x, j = v - y; return i * i + j * j < .36 * .36 ? 3 : pres(a, v, l, .32) ? 1 : 0; }
  const i = u - x, j = (v - y) * .85, d = i * i + j * j; return d < .36 * .36 ? 5 : d < .56 * .56 ? 6 : pres(u, v, l, .33) ? 1 : 0;
}
const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** La ligne des épaules, `l` loin de l'axe. */
const col = (a: Allure, l: number) => -1.12 - .34 * (l / 1.5) ** 2 - Math.max(0, l - a.larg + .75) ** 2 * 2.4;
/** Matière en (u, v), v vers le haut, tête centrée en (0, 0) : 0 rien, 1 manteau, 2 tête ou coiffe, 3 peau, 4 ruban */
function dedans(a: Allure, u: number, v: number, tour: number): 0 | 1 | 2 | 3 | 4 {
  // sous les tresses il n'y a plus que le manteau ; de part et d'autre de la tête, plus rien
  const l = Math.abs(u); if (l >= a.larg || v < -2.3) return l < a.larg && v < col(a, l) ? 1 : 0; if (v > -1.1 && l > 1.75) return 0;
  const x = u - tour * .22, c = a.coiffe, rond = (cx: number, cy: number, r: number) => (x - cx) * (x - cx) + (v - cy) * (v - cy) < r * r, ovale = (cy: number, rx: number, ry: number) => (x / rx) * (x / rx) + ((v - cy) / ry) * ((v - cy) / ry) < 1;
  if (c === 'haut') { if (Math.abs(x) < .8 + (v - 1) * .06 && v > .35 && v < 2) return v < .72 ? 4 : 2; if (ovale(.34, 1.45, .2)) return 2; }
  if (c === 'melon') { if (v > .3 && rond(0, .35, .98)) return v < .6 ? 4 : 2; if (ovale(.3, 1.5, .2)) return 2; }
  if (c === 'chignon' && rond(tour * -.35, 1.12, .5)) return 2; if (c === 'bonnet' && (rond(0, 1.28, .3) || v > -.1 && rond(0, .1, 1.08))) return v > -.1 && v < .22 ? 4 : 2;
  if (c === 'tresses' && v < -.2 && v > -2.3 && Math.abs(Math.abs(x) - .82 - Math.sin(v * 9) * .05) < .24) return Math.abs(v + 2) < .14 ? 4 : 2;
  if (c === 'capuche' && v > -1.6 && Math.abs(x) < 1.28 * Math.sqrt(Math.max(0, 1 - ((v - .02) / 1.42) ** 2)) + (v < -.6 ? .3 : 0)) return 2;
  if (c === 'fichu') { if (rond(0, .02, 1.1)) return 2; if (v < 0 && v > -2.1 && Math.abs(x) < (v + 2.1) * .56) return 2; }
  if (tour && rond(tour * .98, -.16, .2)) return 3; if (!tour && c !== 'chignon' && (Math.abs(x) - .96) ** 2 + (v + .05) ** 2 < .04) return 3;
  if (ovale(0, .9, 1)) return tour && x * tour > .45 && v < .35 ? 3 : v < -.42 && c !== 'tresses' ? 3 : 2;
  if (Math.abs(x) < .46 && v < -.6 && v > -1.4) return 3;
  return v < col(a, l) ? 1 : 0;
}
const CAGE: RGB = [150, 96, 50], PEAU: RGB = [112, 80, 74], RUBAN: RGB = [30, 24, 40];
/** `r` : rayon de la tête en px ; `tour` : -1 vers la gauche, 1 vers la droite ; `bas` : ce qu'on voit sous la tête, en rayons. Ancre au milieu, là où le dos sort de l'image. */
export function dos(a: Allure, r: number, tour = 0, bas = 4.4, seed = 1, /** vrai : c'est un corps debout dans le lieu, sa hauteur compte pour la lumière ; faux : une image plate */ debout = false, bras: Bras = 0): Frame {
  const R = a.petit ? r * .86 : r, b = a.petit ? bas - .5 : bas, w = Math.ceil(R * 5.4) + 2, h = Math.ceil(R * (b + 2.1)) + 2, cx = w / 2, cy = h - Math.round(R * b), s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  const ep = Math.max(1, Math.round(r / 7)), /* chaque point n'est demandé qu'une fois à la forme, puis relu par ses voisins : une colonne de plus de chaque côté, `ep` rangées de plus en haut */ W = w + 2, su = new Uint8Array(W * (h + ep));
  for (let y = -ep, n = 0; y < h; y++) { const v = (cy - y - .5) / R; for (let x = -1; x <= w; x++, n++) { const u = (x + .5 - cx) / R; su[n] = dedans(a, u, v, tour) || enlair(u, v, bras); } }
  const A = s.albedo.data, G = s.geo.data, M = s.mat.data;
  for (let y = 0; y < h; y++) {
    const v = (cy - y - .5) / R, onde = Math.sin(v * 5 + seed) * .9, z = debout ? h - 1 - y : 0, bas = Math.max(0, -v - 1.4) * .08;
    for (let x = 0, n = (y + ep) * W + 1; x < w; x++, n++) {
      const m = su[n]!; if (!m) continue; const i = (y * w + x) * 4; A[i + 3] = G[i + 3] = M[i + 3] = 255; if (m === 5) { A[i] = 255; A[i + 1] = 226; A[i + 2] = 140; G[i] = G[i + 1] = 128; M[i] = 235; continue; }
      const u = (x + .5 - cx) / R; let haut = 9; for (let k = 1; k <= ep; k++) if (!su[n - k * W]) { haut = k; break; }
      const cote = !su[n - 1] || !su[n + 1], etage = haut === 9 && su[n - W] !== m && m !== 4, c = m === 1 ? a.manteau : m === 6 ? CAGE : m === 3 ? PEAU : m === 4 ? RUBAN : a.tete, clair = haut < 9 || cote && v > -1.6 || etage;
      const grain = !clair && r > 3 ? Math.sin(u * (m === 1 ? 9 : 14) + seed + onde) * .09 + (r > 9 && m === 1 && Math.abs(u) < .06 ? -.24 : 0) : 0;
      const k = haut < 9 ? 2 - (haut - 1) * .24 : cote && v > -1.6 ? 1.35 : etage ? 1.3 : .82 + grain - bas;
      A[i] = c[0]! * k; A[i + 1] = c[1]! * k; A[i + 2] = c[2]! * k; G[i] = 128 + Math.max(-1, Math.min(1, u * .5)) * 100; G[i + 1] = haut < 9 ? 254 : cote && v > -1.6 ? 206 : etage ? 196 : 138; G[i + 2] = z;
    }
  }
  return { surface: s, ax: Math.round(cx), ay: h - 1 };
}
/** Plusieurs images côte à côte n'en font qu'une : un paquet de spectateurs lointains. */
export function paquet(l: readonly { f: Frame; x: number }[]): Frame {
  const x0 = Math.min(...l.map(q => Math.round(q.x) - q.f.ax)), x1 = Math.max(...l.map(q => Math.round(q.x) - q.f.ax + q.f.surface.albedo.w)), up = Math.max(...l.map(q => q.f.ay)), w = x1 - x0, h = up + 1, s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  const mots = (p: Pixels) => new Uint32Array(p.data.buffer, p.data.byteOffset, p.w * p.h); // un point, un mot
  for (const { f, x } of l) { const la = f.surface.albedo, X = Math.round(x) - f.ax - x0, Y = up - f.ay; for (const c of ['albedo', 'geo', 'mat'] as const) { const de = mots(f.surface[c]), vers = mots(s[c]); for (let j = 0, k = 0; j < la.h; j++) for (let i = 0, n = (j + Y) * w + X; i < la.w; i++, k++, n++) if (la.data[k * 4 + 3]) vers[n] = de[k]!; } }
  return { surface: s, ax: -x0, ay: h - 1 };
}
