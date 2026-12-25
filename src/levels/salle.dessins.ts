/** Petites images de la salle : le public vu de dos, l'étoile, la cloison, la trappe ouverte. */
import type { Frame, Pixels, RGB, Surface } from '../core/types';
import { GENS, dos } from './salle.dos';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });
const met = (s: Surface, x: number, y: number, c: RGB, nx: number, nz: number, z: number, lueur = 0, mouille = 0) => {
  const { w, h } = s.albedo; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4;
  s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 127, 128 + nz * 127, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, mouille * 255, 0, 255], i);
};
const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

export type Pose = 'droit' | 'penche' | 'gauche' | 'droite' | 'leve' | 'mains' | 'debout' | 'siege';
const PEAU: RGB = [156, 108, 90], TETE = 4.6, fois = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** Quelqu'un d'assis, de dos, dans une des poses. `n` : son rang parmi les douze ; les six premiers lèvent une lampe, les autres un poing. */
function personne(n: number, pose: Pose): Frame {
  const a = GENS[n]!, bas = pose === 'debout' ? 5.6 : pose === 'penche' ? 3.8 : 4.3, f = dos(a, TETE, pose === 'gauche' ? -1 : pose === 'droite' ? 1 : 0, bas, n, true); if (pose !== 'leve' && pose !== 'mains') return f;
  const o = f.surface, plus = 9, w = o.albedo.w, h = o.albedo.h + plus, s = vide(w, h), ep = Math.round(TETE * (a.petit ? .86 * (bas - .5) : bas) - TETE * 1.7), cx = f.ax, L = Math.round(a.larg * TETE * (a.petit ? .86 : 1));
  for (const c of ['albedo', 'geo', 'mat'] as const) s[c].data.set(o[c].data, plus * w * 4); const pixel = (x: number, z: number, c: RGB, nx: number, nz: number, lueur = 0) => { met(s, Math.round(cx + x), h - 1 - Math.round(z), c, nx, nz, z, lueur); };
  if (pose === 'mains') { for (const c of [-1, 1]) for (let k = 0; k < 8; k++) for (let i = 0; i < 2; i++) pixel(c * (L - 1 - k * .4 - i), ep - 2 + k, k > 5 ? PEAU : fois(a.manteau, 1.1), c * .5, k === 7 ? .98 : .4); return { surface: s, ax: cx, ay: h - 1 }; }
  const c = n < 6 ? -1 : 1, bx = c * (L - 2), top = ep + (a.petit ? 13 : 15); for (let z = ep - 4; z < top; z++) for (let i = -1; i <= 1; i++) pixel(bx + i + c * (z - ep) * .08, z, z > top - 4 ? PEAU : fois(a.manteau, 1.1 - i * .16), i * .6, i === c ? .8 : .1);
  if (n < 6) for (const [i, k, q] of [[0, 0, .5], [-1, 1, .8], [0, 1, 1], [1, 1, .8], [0, 2, 1], [0, 3, .9]] as const) pixel(bx + i + c * 1.4, top + k, [255, 196 * q, 96 * q], 0, .4, .9 * q); else for (let k = 0; k < 4; k++) for (let i = -2; i <= 2; i++) if (k || Math.abs(i) < 2) pixel(bx + i + c * 1.2, top + k - 1, fois(PEAU, k === 3 ? 1.2 : .9), i * .3, k === 3 ? .98 : 0);
  return { surface: s, ax: cx, ay: h - 1 };
}
const L = 26, H = 40;
/** Le strapontin qui se relève : l'assise, de baissée à droite. Le dossier est peint avec le décor. */
const STRAPONTIN: readonly Frame[] = [0, 1, 2, 3].map(n => { const s = vide(L, H); for (let z = 0; z < 2 + n * 1.6; z++) for (let i = -8; i <= 8; i++) if (Math.abs(i) < 8 || z < 1 + n) met(s, 13 + i, H - 1 - 17 - z, z >= 1 + n * 1.6 ? [190, 132, 84] : [104, 36, 54], i / 9, z >= 1 + n * 1.6 ? .9 : .1, 18 + z); return { surface: s, ax: 13, ay: H - 1 }; });
export type Public = Record<Pose, readonly Frame[]>;
export const PUBLIC: Public = { ...Object.fromEntries((['droit', 'penche', 'gauche', 'droite', 'leve', 'mains', 'debout'] as const).map(p => [p, GENS.map((_, i) => personne(i, p))])), siege: STRAPONTIN } as unknown as Public;

/** Un trou d'épingle derrière lequel il y a de la lumière. Trois tailles. */
export const ETOILE: readonly Frame[] = [0, 1, 2].map(n => { const s = vide(9, 9); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j), croix = !i || !j; const k = d < .5 ? 1 : n > 0 && croix && d < 1.5 ? .7 : n > 1 && croix && d < 3.5 ? .4 : 0; if (k) met(s, 4 + i, 4 + j, [255 * (.5 + k * .5), 236 * (.5 + k * .5), 196 * (.55 + k * .45)], 0, 0, 0, k); } return { surface: s, ax: 4, ay: 4 }; });
export { bruit };

/** Un pan de la cloison, vu de bout : des portes et des volets cloués ensemble. Long de 21 px dans la profondeur, haut de 34. */
export const CLOISON: { long: number; haut: number; pans: readonly Frame[] } = { long: 21, haut: 34, pans: [0, 1, 2].map(n => {
  const w = 7, s = vide(w, 21 + 34), bois: RGB = ([[96, 62, 54], [58, 74, 78], [84, 56, 72]] as RGB[])[n]!;
  for (let x = 0; x < w; x++) for (let j = 0; j < 55; j++) { const dessus = j < 21, z = dessus ? 34 : 55 - j, u = (x - 3) / 3.5, bord = x === 0 || x === w - 1, nœud = bruit(j * 7 + x * 3 + n) > .86; const k = dessus ? (j === 0 || j === 20 ? .7 : 1.5) - (bord ? .3 : 0) - (nœud ? .3 : 0) : .62 + (x === 2 || x === 5 ? -.18 : 0) - (z % 11 === 0 ? .2 : 0); met(s, x, j, fois(bois, k), u * .4, dessus ? .98 : .1, z); }
  return { surface: s, ax: 3, ay: 54 };
}) };
