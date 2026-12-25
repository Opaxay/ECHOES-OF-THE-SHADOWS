/** CEUX QU'ON NE COMPTE PLUS. Les vrais gardiens (atlas cuits), réduits à la taille d'un lointain : la même bosse, la même cloche penchée, à 56 px comme à 5. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { loadPng } from '../paint/kit';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/chars');
interface Atlas { px: Pixels; clips: Record<string, { fps: number; frames: [number, number, number, number, number, number][] }> }
const ouvert = new Map<string, Atlas | null>();
const atlas = (id: string) => { if (!ouvert.has(id)) { const j = join(DIR, id + '.json'); ouvert.set(id, existsSync(j) ? { px: loadPng(join(DIR, id + '.albedo.png')), clips: JSON.parse(readFileSync(j, 'utf8')).clips } : null); } return ouvert.get(id)!; };
/** Un homme, entier, à sa taille : couleur nue, alpha 0 ou 255. */
export interface Homme extends Pixels { ax: number; ay: number }
const image = (id: string, clip: string, i: number): Homme | null => {
  const a = atlas(id), c = a?.clips[clip]; if (!a || !c) return null; const [x, y, w, h, ax, ay] = c.frames[Math.max(0, Math.min(c.frames.length - 1, i))]!, data = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) data.set(a.px.data.subarray(((y + j) * a.px.w + x) * 4, ((y + j) * a.px.w + x + w) * 4), j * w * 4); return { w, h, data, ax, ay };
};
const poser = (l: (readonly [Homme | null, number])[]): Homme => { const o: Homme = { w: 120, h: 130, ax: 60, ay: 112, data: new Uint8ClampedArray(120 * 130 * 4) }; for (const [f, dx] of l) if (f) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = (y * f.w + x) * 4; if (!f.data[i + 3]) continue; const X = o.ax - f.ax + x + dx, Y = o.ay - f.ay + y; if (X >= 0 && Y >= 0 && X < o.w && Y < o.h) o.data.set(f.data.subarray(i, i + 4), (Y * o.w + X) * 4); } return o; };
/** Les poses de la foule : au repos, et les temps de la traction. `k` 0..1 dans le clip. */
/** De face, tourné vers nous : debout (`k` 0) ou penché, la main sur le coeur (1). */
export const deFace = (k: number): Homme => { const g = image('veilleur', 'leg_walk_4', 4), m = g && { ...g, ax: g.w - 1 - g.ax, data: g.data.slice() }; if (g && m) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) m.data.set(g.data.subarray((y * g.w + x) * 4, (y * g.w + x + 1) * 4), (y * g.w + g.w - 1 - x) * 4); return poser([[g, -6], [m, 6], [image('veilleur2', 'salue_s', Math.round(k * 23)), 0]]); };
export function haleur(clip: 'attele_e' | 'tire_e' | 'incline_e', k = 0): Homme {
  const c = atlas('veilleur3')?.clips[clip]; if (c) return poser([[image('veilleur3', clip, Math.floor(k * (c.frames.length - .01))), 0]]);
  return poser([[image('veilleur', 'leg_walk_0', 12), 4], [clip === 'incline_e' ? image('veilleur2', 'salue_e', 22) : clip === 'tire_e' ? image('veilleur', 'charge_e', Math.floor(k * 11)) : image('veilleur2', 'dort_debout_e', Math.floor(k * 15)), 0], [image('veilleur', 'leg_walk_0', 4), 0]]);
}
/** La même image à l'échelle `e` : couverture, et couleur moyenne. `sens` -1 : tourné vers l'ouest. */
export function reduire(f: Homme, e: number, sens: 1 | -1 = 1): { w: number; h: number; ax: number; ay: number; c: Float32Array; rgb: Float32Array } {
  const w = Math.ceil(f.w * e) + 2, h = Math.ceil(f.h * e) + 2, ax = w >> 1, ay = Math.round(f.ay * e), c = new Float32Array(w * h), rgb = new Float32Array(w * h * 3), n = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; const m = [0, 0, 0]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = Math.floor(f.ax + (x - ax + (i + .5) / n) / e * sens), Y = Math.floor(f.ay + (y - ay + (j + .5) / n) / e); if (X < 0 || Y < 0 || X >= f.w || Y >= f.h) continue; const q = (Y * f.w + X) * 4; if (!f.data[q + 3]) continue; s++; for (let b = 0; b < 3; b++) m[b]! += f.data[q + b]!; } const o = y * w + x; c[o] = s / (n * n); if (s) for (let b = 0; b < 3; b++) rgb[o * 3 + b] = m[b]! / s; }
  return { w, h, ax, ay, c, rgb };
}
