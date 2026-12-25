/** Petites images de la fenêtre, faites ici : la feuille devant sa flamme, le chiffon, l'ombre du dessin dans l'herbe, l'herbe qui se couche et les pas qui s'en vont. */
import type { Frame, Pixels, RGB } from '../core/types';
import { CADRE, petite } from './fenetre.room';

const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
interface Point { c: RGB; /** émissif */ e?: number; nx?: number }
/** `sol` : couchée par terre, ancrée à son milieu en haut ; `haut` : pendue par le haut. */
function image(w: number, h: number, f: (x: number, y: number) => Point | null, pose: 'debout' | 'sol' | 'haut' = 'debout', ax = w >> 1): Frame {
  const s = { albedo: px(w, h), geo: px(w, h), mat: px(w, h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = f(x, y); if (!p) continue; const i = (y * w + x) * 4; s.albedo.data.set([...p.c, 255], i); s.geo.data.set(pose === 'sol' ? [128, 255, 0, 255] : [128 + (p.nx ?? 0) * 127, 128, pose === 'haut' ? 0 : h - 1 - y, 255], i); s.mat.data.set([(p.e ?? 0) * 255, 0, 0, 255], i); }
  return { surface: s, ax, ay: pose === 'debout' ? h : 0 };
}
const bruit = (x: number, y: number, s = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.7) * 43758.5453; return v - Math.floor(v); };

// ───────────────────────── LA FEUILLE ─────────────────────────
/** Un enfant, son cerf-volant. De près, tout le dessin est dans src/ui/page.ts. */
const DESSIN = ['...............', '...k...........', '..kkk..........', '.kkkk..........', '..kkkk.........', '...kk..........', 't..k...........', '.tt.s..........', '....s....h.h...', '.....s..hhhhh..', '.....s..hoho...', '.....bb.hhhh...', '......bbbhh....', '.......cccc....', '........ccc....', '.......cccccb..', '.......ccccc...', '......cccccc...', '.......b..b....', '...............'];
const PAPIER = (x: number, y: number, f: number): Point => { const d = Math.hypot((x - 7) / 9, (y - 11) / 11), v = Math.max(0, 1 - d * .62) * f; return { c: [150 + 105 * v, 92 + 128 * v, 50 + 96 * v], e: .25 + .75 * v }; };
/** `f` 0..1 : ce que la flamme donne derrière elle, en huit paliers. */
export const FEUILLE: readonly Frame[] = Array.from({ length: 8 }, (_, n) => { const f = n / 7; return image(15, 20, (x, y) => { const c = DESSIN[y]![x]!; if ((x === 0 && y === 0) || (x === 14 && y === 19) || (x === 14 && y < 2)) return null; if (c === '.') return PAPIER(x, y, f); if (c === 'o') return { c: [255, 236, 190], e: .4 + .6 * f }; return { c: c === 's' || c === 't' ? [104, 44, 40] : [44, 18, 34], e: .04 }; }); });
/** La flamme nue, quand la feuille n'est plus devant. */
export const NUE: readonly Frame[] = [0, 1, 2].map(k => image(7, 9, (x, y) => { const u = Math.abs(x - 3 + (k - 1) * (y < 4 ? .7 : .2)), l = y < 2 ? .8 : y < 4 ? 1.6 : y < 7 ? 2.6 : 1.8; return u > l ? null : { c: u < l * .5 && y > 2 ? [255, 250, 226] : [255, 198, 96], e: 1 }; }));

// ───────────────────────── LE CHIFFON ─────────────────────────
/** Noué à la traverse. `n` images, de pendu à presque couché dans le vent ; il passe devant la flamme à la moitié. */
export const LONG_CHIFFON = 32;
export const CHIFFON: readonly Frame[] = Array.from({ length: 16 }, (_, n) => {
  const a = n / 15, w = 40, h = LONG_CHIFFON + 6, t = new Map<number, Point>(); let x = 4, y = 0;
  for (let i = 0; i < LONG_CHIFFON * 2; i++) {
    const k = i / (LONG_CHIFFON * 2), an = a * (.35 + 1.05 * k) + Math.sin(k * 7 + a * 5) * .16 * (.3 + a), g = 1.6 + 2.6 * Math.sin(Math.min(1, k * 2.4) * Math.PI / 2) + (k > .8 ? Math.sin(k * 60) * .7 : 0); x += Math.sin(an) * .5; y += Math.cos(an) * .5;
    for (let j = -g; j <= g; j += .5) { const X = Math.round(x + Math.cos(an) * j), Y = Math.round(y - Math.sin(an) * j), pli = Math.sin(j * 1.3 + k * 9 + a * 6); if (X >= 0 && Y >= 0 && X < w && Y < h) t.set(Y * w + X, { c: pli > .45 ? [206, 60, 50] : pli < -.4 ? [92, 18, 38] : [156, 34, 44], nx: pli * .4 }); }
  }
  return image(w, h, (X, Y) => t.get(Y * w + X) ?? null, 'haut', 4);
});

// ───────────────────────── DANS L'HERBE ─────────────────────────
/** L'ombre du dessin, tant que la feuille est là. Dessous, l'herbe est verte. */
export const OMBRE: Frame = image(150, 124, (x, y) => (petite(CADRE.x - 75 + x, CADRE.y + 5 + y) ? { c: bruit(x, y) > .8 ? [16, 50, 62] : [9, 30, 46] } : null), 'sol', 75);
/** Un souvenir garde leur couleur aux figures et la retire au décor : ces verts gris, sous une lampe chaude, redeviennent l'herbe d'autour. L'herbe sous quelqu'un, de l'instant où il s'assoit à celui où il est resté trop longtemps ; les brins s'y couchent tous du même côté. */
export const COUCHEE: readonly Frame[] = Array.from({ length: 7 }, (_, n) => { const k = (n + 1) / 7; return image(58, 26, (x, y) => {
  const d = Math.hypot((x - 29) / (17 + 11 * k), (y - 13) / (6 + 6 * k)) + (bruit(x >> 2, y >> 1, 3) - .5) * .28; if (d > 1 || bruit(x, y, 9) > .45 + .75 * k - d * .4) return null;
  const l = Math.floor(x + y * 2.2) % 5; return { c: d > .84 ? [190, 240, 216] : l === 0 ? [74, 94, 98] : l < 3 ? [118, 146, 130] : [150, 188, 168] }; }, 'sol', 29); });
/** Un pied, puis l'autre : ils ne pèsent presque rien. */
export const PAS: Frame = image(6, 4, (x, y) => (Math.hypot((x - 2.5) / 3, (y - 1.5) / 2) < 1 ? { c: y < 2 ? [48, 60, 66] : [92, 114, 110] } : null), 'sol', 3);
