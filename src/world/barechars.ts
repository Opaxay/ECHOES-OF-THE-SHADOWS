/** Bouchon : silhouettes minimales tant que l'équipe persos n'a pas livré `src/art/chars.ts`. À retirer dès qu'il existe. */
import type { Clip, Frame, SpriteSet } from '../core/types';
import type { Chars } from './index';

type Put = (x: number, y: number, c: [number, number, number], nx?: number) => void;
function frame(w: number, h: number, ax: number, paint: (put: Put) => void): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: p(), geo: p(), mat: p() };
  paint((x, y, c, nx = 0) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 100, 140, h - 1 - y, 255], i); s.mat.data.set([0, 40, 0, 255], i); });
  return { surface: s, ax, ay: h - 1 };
}
const cape = (put: Put, cx: number, h: number, half: number, lean: number, c: [number, number, number], step = 0) => {
  for (let y = 0; y < h; y++) { const t = y / h, k = y < 5 ? 2.2 + y * .5 : y < 10 ? 4.4 : 4 + (half - 4) * t, ox = lean * (1 - t) + (t > .8 ? Math.sin(step) * 1.4 : 0); for (let x = -k; x <= k; x++) put(cx + x + ox, y, y > 3 && y < 8 && Math.abs(x) < 2.4 ? [10, 8, 20] : [c[0] + x * -3, c[1] + x * -3, c[2] + x * -3], x / k); }
};
const clip = (n: number, fps: number, loop: boolean, f: (i: number) => Frame): Clip => ({ frames: Array.from({ length: n }, (_, i) => f(i)), fps, loop });
export function bareChars(): Chars {
  const hero: SpriteSet = {}, veilleur: SpriteSet = {}, corbeau: SpriteSet = {};
  for (const [d, l] of [['e', 1], ['w', -1], ['s', 0], ['n', 0]] as const) {
    const h = (bob: number, step: number, tall = 34) => frame(24, 36, 12, put => { cape(put, 12, tall - bob, 8, l * 1.5, [74, 64, 104], step); });
    hero[`idle_${d}`] = clip(4, 3, true, i => h(i >> 1, 0)); hero[`walk_${d}`] = clip(8, 12, true, i => h(i % 4 > 1 ? 1 : 0, i * .8));
    for (const k of ['veiled', 'veilwalk']) hero[`${k}_l_${d}`] = clip(4, 5, true, i => h(5, i));
  }
  const lantern = (lit: boolean) => frame(9, 13, 4, put => { for (let y = 3; y < 13; y++) for (let x = 1; x < 8; x++) if (y < 5 || y > 11 || x === 1 || x === 7) put(x, y, [70, 56, 60]); else if (lit) put(x, y, [255, 190, 90]); for (let x = 3; x < 6; x++) put(x, 0, [70, 56, 60]); });
  hero['lantern_lit'] = clip(1, 6, true, () => lantern(true)); hero['lantern_out'] = clip(1, 6, true, () => lantern(false));
  const giant = (lean: number, step: number, low = 0) => frame(56, 78, 28, put => { for (let y = low; y < 78; y++) { const k = 6 + (y - low) * .12, cx = 28 + lean * (1 - y / 78) + (y > 66 ? Math.sin(step) * 2 : 0); for (let x = -k; x <= k; x++) put(cx + x, y, [58, 50, 80], x / k); } for (let i = 0; i < 30; i++) put(28 + 14 + lean, 20 + low + i, [60, 50, 50]); });
  for (const [n, count, lean, low] of [['idle', 4, 0, 0], ['listen', 4, 4, 0], ['search', 4, 6, 4], ['walk', 8, 3, 0], ['charge', 6, 12, 6], ['slam', 8, 14, 12], ['bow', 6, 10, 22]] as const) veilleur[`${n}_e`] = clip(count, 6, n !== 'slam' && n !== 'bow', i => giant(lean, i, low + (i % 2)));
  const bird = (wing: number) => frame(15, 11, 7, put => { for (let x = 3; x < 12; x++) for (let y = 5; y < 9; y++) put(x, y, [22, 20, 36]); put(12, 6, [120, 100, 60]); for (let i = 0; i < 5; i++) put(6, 6 + wing * i, [30, 28, 50]); });
  corbeau['idle'] = clip(2, 1, true, () => bird(0)); corbeau['fly'] = clip(4, 10, true, i => bird(i < 2 ? -1 : 1));
  return { hero, veilleur, corbeau };
}
