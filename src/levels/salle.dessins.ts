/** Petites images de la salle : l'étoile, la cloison, le rideau de l'ouest, la trappe ouverte. */
import type { Frame, Pixels, RGB, Surface } from '../core/types';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });
const met = (s: Surface, x: number, y: number, c: RGB, nx: number, nz: number, z: number, lueur = 0, mouille = 0) => {
  const { w, h } = s.albedo; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4;
  s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 127, 128 + nz * 127, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, mouille * 255, 0, 255], i);
};
const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); }, fois = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Un trou d'épingle derrière lequel il y a de la lumière. Trois tailles. */
export const ETOILE: readonly Frame[] = [0, 1, 2].map(n => { const s = vide(9, 9); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j), croix = !i || !j; const k = d < .5 ? 1 : n > 0 && croix && d < 1.5 ? .7 : n > 1 && croix && d < 3.5 ? .4 : 0; if (k) met(s, 4 + i, 4 + j, [255 * (.5 + k * .5), 236 * (.5 + k * .5), 196 * (.55 + k * .45)], 0, 0, 0, k); } return { surface: s, ax: 4, ay: 4 }; });

/** Un pan de la cloison, vu de bout : des portes et des volets cloués ensemble. Long de 21 px dans la profondeur, haut de 34. */
export const CLOISON: { long: number; haut: number; pans: readonly Frame[] } = { long: 21, haut: 34, pans: [0, 1, 2].map(n => {
  const w = 7, s = vide(w, 21 + 34), bois: RGB = ([[96, 62, 54], [58, 74, 78], [84, 56, 72]] as RGB[])[n]!;
  for (let x = 0; x < w; x++) for (let j = 0; j < 55; j++) { const dessus = j < 21, z = dessus ? 34 : 55 - j, u = (x - 3) / 3.5, bord = x === 0 || x === w - 1, nœud = bruit(j * 7 + x * 3 + n) > .86; const k = dessus ? (j === 0 || j === 20 ? .7 : 1.5) - (bord ? .3 : 0) - (nœud ? .3 : 0) : .62 + (x === 2 || x === 5 ? -.18 : 0) - (z % 11 === 0 ? .2 : 0); met(s, x, j, fois(bois, k), u * .4, dessus ? .98 : .1, z); }
  return { surface: s, ax: 3, ay: 54 };
}) };

/** Le rideau de l'ouest, vu de bout : il tombe quand le conte commence. */
export const RIDEAU: Frame = (() => {
  const w = 13, h = 230, s = vide(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const z = h - 1 - y, pli = Math.sin(y * .5 + Math.sin(y * .11) * 2), bord = x > w - 3 + pli * .8; if (x > w - 1 + pli) continue; met(s, x, y, bord ? [190, 134, 66] : fois([112, 34, 54], .8 + pli * .22 + (x / w) * .3), .5 + pli * .2, z < 80 ? .1 : .5, Math.min(150, z)); }
  return { surface: s, ax: 0, ay: h - 1 };
})();
/** La trappe, ouverte depuis toujours : un puits de noir, une échelle, et mille ans de toiles d'araignées. À plat sur le plancher. */
export const TRAPPE_OUVERTE: Frame = (() => {
  const w = 56, h = 36, s = vide(w, h), fil = (x: number, y: number, k: number) => { if (x >= 3 && x < w - 3 && y >= 3 && y < h - 2) met(s, x, y, fois([176, 170, 190], k), 0, .9, 0); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const b = Math.min(x, w - 1 - x, y, h - 1 - y), prof = y - 3; if (b < 3) { met(s, x, y, fois([150, 96, 62], b === 1 ? 1.2 : .7), 0, .95, 0); continue; }
    const paroi = prof < 9, k = paroi ? .5 - prof * .045 : 0; met(s, x, y, paroi ? fois([104, 68, 60], Math.max(.08, k) * (x % 9 === 0 ? .6 : 1)) : [9, 6, 16], 0, paroi ? .3 : 1, 0);
  }
  for (const x of [w - 17, w - 9]) for (let y = 1; y < h - 6; y++) met(s, x, y, fois([150, 100, 70], 1.1 - y * .032), 0, .5, 0); for (let y = 4; y < h - 6; y += 6) for (let x = w - 16; x < w - 9; x++) met(s, x, y, fois([176, 120, 80], 1.1 - y * .032), 0, .8, 0);
  // les toiles : trois rayons par coin, et des arcs qui pendent
  for (const [cx, cy, dx, dy, n] of [[3, 3, 1, 1, 20], [3, h - 3, 1, -1, 15], [w - 22, 3, -1, 1, 11]] as const) { for (const a of [.1, .6, 1.1, 1.45]) for (let r = 0; r < n * (1.1 - Math.abs(a - .7) * .3); r++) fil(Math.round(cx + dx * Math.cos(a) * r), Math.round(cy + dy * Math.sin(a) * r), .8 - r * .018); for (let r = 4; r < n; r += 4) for (let a = .1; a < 1.45; a += .06) { const q = r - 1.3 * Math.sin(((a - .1) % .48) / .48 * Math.PI); fil(Math.round(cx + dx * Math.cos(a) * q), Math.round(cy + dy * Math.sin(a) * q), .62 - r * .012); } }
  return { surface: s, ax: 0, ay: 0 };
})();
