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
const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** Matière en (u, v), v vers le haut, tête centrée en (0, 0) : 0 rien, 1 manteau, 2 tête ou coiffe, 3 peau, 4 ruban */
function dedans(a: Allure, u: number, v: number, tour: number): 0 | 1 | 2 | 3 | 4 {
  const x = u - tour * .22, c = a.coiffe, rond = (cx: number, cy: number, r: number, k = 1) => Math.hypot(x - cx, (v - cy) * k) < r;
  if (c === 'haut') { if (Math.abs(x) < .8 + (v - 1) * .06 && v > .35 && v < 2) return v < .72 ? 4 : 2; if (Math.hypot(x / 1.45, (v - .34) / .2) < 1) return 2; }
  if (c === 'melon') { if (v > .3 && rond(0, .35, .98)) return v < .6 ? 4 : 2; if (Math.hypot(x / 1.5, (v - .3) / .2) < 1) return 2; }
  if (c === 'chignon' && rond(tour * -.35, 1.12, .5)) return 2; if (c === 'bonnet' && (rond(0, 1.28, .3) || v > -.1 && rond(0, .1, 1.08))) return v > -.1 && v < .22 ? 4 : 2;
  if (c === 'tresses' && v < -.2 && v > -2.3 && Math.abs(Math.abs(x) - .82 - Math.sin(v * 9) * .05) < .24) return Math.abs(v + 2) < .14 ? 4 : 2;
  if (c === 'capuche' && v > -1.6 && Math.abs(x) < 1.28 * Math.sqrt(Math.max(0, 1 - ((v - .02) / 1.42) ** 2)) + (v < -.6 ? .3 : 0)) return 2;
  if (c === 'fichu') { if (rond(0, .02, 1.1)) return 2; if (v < 0 && v > -2.1 && Math.abs(x) < (v + 2.1) * .56) return 2; }
  if (tour && Math.hypot(x - tour * .98, v + .16) < .2) return 3; if (!tour && c !== 'chignon' && Math.hypot(Math.abs(x) - .96, v + .05) < .2) return 3;
  if (Math.hypot(x / .9, v) < 1) return tour && x * tour > .45 && v < .35 ? 3 : v < -.42 && c !== 'tresses' ? 3 : 2;
  if (Math.abs(x) < .46 && v < -.6 && v > -1.7) return 3;
  const col = -1.38 - .34 * (Math.abs(u) / 1.5) ** 2 - Math.max(0, Math.abs(u) - a.larg + .75) ** 2 * 2.4; return v < col && Math.abs(u) < a.larg ? 1 : 0;
}
/** `r` : rayon de la tête en px ; `tour` : -1 vers la gauche, 1 vers la droite ; `bas` : ce qu'on voit sous la tête, en rayons. Ancre au milieu, là où le dos sort de l'image. */
export function dos(a: Allure, r: number, tour = 0, bas = 4.4, seed = 1, /** vrai : c'est un corps debout dans le lieu, sa hauteur compte pour la lumière ; faux : une image plate */ debout = false): Frame {
  const R = a.petit ? r * .86 : r, b = a.petit ? bas - .5 : bas, w = Math.ceil(R * 5.4) + 2, h = Math.ceil(R * (b + 2.1)) + 2, cx = w / 2, cy = h - Math.round(R * b), s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  const en = (x: number, y: number) => (y >= h ? 1 : dedans(a, (x + .5 - cx) / R, (cy - y - .5) / R, tour)), ep = Math.max(1, Math.round(r / 7));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = en(x, y); if (!m) continue; const i = (y * w + x) * 4, u = (x + .5 - cx) / R, v = (cy - y - .5) / R; let haut = 9; for (let k = 1; k <= ep; k++) if (!en(x, y - k)) { haut = k; break; }
    const cote = !en(x - 1, y) || !en(x + 1, y), etage = haut === 9 && en(x, y - 1) !== m && m !== 4, c = m === 1 ? a.manteau : m === 3 ? [112, 80, 74] : m === 4 ? [30, 24, 40] : a.tete;
    const grain = r > 3 ? Math.sin(u * (m === 1 ? 9 : 14) + seed + Math.sin(v * 5 + seed) * .9) * .09 + (r > 9 && m === 1 && Math.abs(u) < .06 ? -.24 : 0) : 0;
    const k = haut < 9 ? 2 - (haut - 1) * .24 : cote && v > -1.6 ? 1.35 : etage ? 1.3 : .82 + grain - Math.max(0, -v - 1.4) * .08;
    s.albedo.data.set([c[0]! * k, c[1]! * k, c[2]! * k, 255], i); s.geo.data.set([128 + Math.max(-1, Math.min(1, u * .5)) * 100, haut < 9 ? 254 : cote && v > -1.6 ? 206 : etage ? 196 : 138, debout ? h - 1 - y : 0, 255], i); s.mat.data.set([0, 0, 0, 255], i);
  }
  return { surface: s, ax: Math.round(cx), ay: h - 1 };
}
/** Plusieurs images côte à côte n'en font qu'une : un paquet de spectateurs lointains. */
export function paquet(l: readonly { f: Frame; x: number }[]): Frame {
  const x0 = Math.min(...l.map(q => Math.round(q.x) - q.f.ax)), x1 = Math.max(...l.map(q => Math.round(q.x) - q.f.ax + q.f.surface.albedo.w)), up = Math.max(...l.map(q => q.f.ay)), w = x1 - x0, h = up + 1, s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  for (const { f, x } of l) for (const c of ['albedo', 'geo', 'mat'] as const) { const a = f.surface[c], X = Math.round(x) - f.ax - x0, Y = up - f.ay; for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) { const k = (j * a.w + i) * 4; if (f.surface.albedo.data[k + 3]) s[c].data.set(a.data.subarray(k, k + 4), ((j + Y) * w + i + X) * 4); } }
  return { surface: s, ax: -x0, ay: h - 1 };
}
