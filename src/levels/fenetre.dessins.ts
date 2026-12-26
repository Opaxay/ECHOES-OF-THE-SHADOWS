/** Petites images de la fenêtre, faites ici : la feuille devant sa flamme, le chiffon, l'ombre du dessin dans l'herbe. */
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
/** Son dos : du papier, sans rien dessus ; il laisse passer un peu de la flamme. `plis` : où il a été plié, en colonne et en ligne. */
const DOS = (x: number, y: number, w: number, h: number, plis: readonly [number, number] = [-1, -1]): Point => { const v = .84 + .16 * (1 - y / h) + (bruit(x, y, 6) - .5) * .07 - (x === plis[0] || y === plis[1] ? .13 : 0) - (y === h - 1 ? .14 : 0); return { c: [250 * v, 218 * v, 166 * v], e: .3, nx: (x / w - .5) * .7 }; };
/** Pliée en quatre, en deux, puis ouverte : l'instant d'après, c'est `FEUILLE`. */
export const PLIEE: readonly Frame[] = ([[7, 10], [11, 10], [15, 10], [15, 13], [15, 17]] as const).map(([w, h]) => image(w, h, (x, y) => DOS(x, y, w, h, [w > 7 ? 7 : -1, h > 10 ? h - 10 : -1])));
/** Dans ses mains, elle penche vers lui et se courbe : de face on n'en voit que le dos, où l'encre transparaît ; de côté, presque que la tranche (tourné vers l'ouest). */
export const PORTEE = {
  face: image(13, 11, (x, y) => { const Y = y - Math.round(1.7 * ((x - 6) / 6) ** 2); if (Y < 0 || Y > 8 || (Y === 0 && x === 0)) return null; const q = DOS(x, Y, 13, 9), encre = DESSIN[Math.floor(Y / 9 * 20)]![14 - Math.floor((x + .5) / 13 * 15)] !== '.'; return encre ? { ...q, c: [q.c[0] * .8, q.c[1] * .74, q.c[2] * .74] } : q; }),
  cote: image(9, 10, (x, y) => { const u = x - Math.round((9 - y) * .42); return u < 0 || u > 4 ? null : DOS(u, y, 5, 10); }),
};
/** La flamme nue, quand la feuille n'est plus devant. */
export const NUE: readonly Frame[] = [0, 1, 2].map(k => image(7, 9, (x, y) => { const u = Math.abs(x - 3 + (k - 1) * (y < 4 ? .7 : .2)), l = y < 2 ? .8 : y < 4 ? 1.6 : y < 7 ? 2.6 : 1.8; return u > l ? null : { c: u < l * .5 && y > 2 ? [255, 250, 226] : [255, 198, 96], e: 1 }; }));

// ───────────────────────── LE CHIFFON ─────────────────────────
/** Noué à la traverse. `N` images, de pendu à presque couché dans le vent ; il passe devant la flamme à la moitié. Porté, il est replié sur lui-même : `COURT`. */
export const LONG_CHIFFON = 32, COURT = 14;
const CHIFFONS = new Map<string, Frame>(), N = 16;
/** `vent` 0..1 ; `long` : ce qui en est déroulé, px. */
export function chiffon(vent: number, long = LONG_CHIFFON): Frame {
  const n = Math.round(Math.max(0, Math.min(1, vent)) * (N - 1)), L = Math.round(long), cle = `${n}|${L}`, vu = CHIFFONS.get(cle); if (vu) return vu;
  const a = n / (N - 1), w = 40, h = L + 6, t = new Map<number, Point>(); let x = 4, y = 0;
  for (let i = 0; i < L * 2; i++) {
    const k = i / (L * 2), an = a * (.35 + 1.05 * k) + Math.sin(k * 7 + a * 5) * .16 * (.3 + a), g = 1.6 + 2.6 * Math.sin(Math.min(1, k * 2.4) * Math.PI / 2) + (k > .8 ? Math.sin(k * 60) * .7 : 0); x += Math.sin(an) * .5; y += Math.cos(an) * .5;
    for (let j = -g; j <= g; j += .5) { const X = Math.round(x + Math.cos(an) * j), Y = Math.round(y - Math.sin(an) * j), pli = Math.sin(j * 1.3 + k * 9 + a * 6); if (X >= 0 && Y >= 0 && X < w && Y < h) t.set(Y * w + X, { c: pli > .45 ? [206, 60, 50] : pli < -.4 ? [92, 18, 38] : [156, 34, 44], nx: pli * .4 }); }
  }
  const f = image(w, h, (X, Y) => t.get(Y * w + X) ?? null, 'haut', 4); CHIFFONS.set(cle, f); return f;
}

// ───────────────────────── DANS L'HERBE ─────────────────────────
/** L'ombre du dessin, tant que la feuille est là. Dessous, l'herbe est verte. */
const OMBRES: Frame[] = [], PALIERS = 14;
/** `leve` 0..1 : la feuille descend de devant la flamme, et la lumière passe par-dessus. L'ombre se retire vers le cadre, du bout du pré à son pied. */
export const ombre = (leve: number): Frame => { const n = Math.round(leve * PALIERS), k = n / PALIERS; return OMBRES[n] ??= image(150, 124, (x, y) => (petite(CADRE.x + x - 75, CADRE.y + 5 + y) && y < 126 * (1 - k) + 5 * (bruit(x, 0, 5) - .5) * Math.min(1, n, PALIERS - n) ? { c: bruit(x, y) > .8 ? [16, 50, 62] : [9, 30, 46] } : null), 'sol', 75); };
