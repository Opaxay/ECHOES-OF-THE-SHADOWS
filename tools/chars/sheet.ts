/** Planches de contrôle : à plat, en silhouette, et éclairées par une lanterne ambre dans l'ombre indigo. */
import type { Frame, Pixels } from '../../src/core/types';
import { Painter, RAMPS, preview, rng, type Col } from '../paint/kit';

const box = (l: Frame[]) => l.reduce((b, f) => ({ l: Math.max(b.l, f.ax), t: Math.max(b.t, f.ay), r: Math.max(b.r, f.surface.albedo.w - f.ax), b: Math.max(b.b, f.surface.albedo.h - f.ay) }), { l: 0, t: 0, r: 0, b: 0 });
/** Une ligne par clip, ancres alignées. */
export function sheet(rows: Frame[][], o: { bg?: Col; black?: boolean; pad?: number } = {}): Pixels {
  const pad = o.pad ?? 2, bs = rows.map(box), W = Math.max(...rows.map((r, i) => r.length * (bs[i]!.l + bs[i]!.r + pad))), H = bs.reduce((a, b) => a + b.t + b.b + pad, 0), out: Pixels = { w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }, bg = o.bg ?? [70, 64, 92];
  for (let i = 0; i < W * H; i++) { out.data.set(o.black ? [200, 196, 210] : bg, i * 4); out.data[i * 4 + 3] = 255; }
  let y = 0; rows.forEach((r, k) => { const b = bs[k]!; r.forEach((f, i) => { const X = i * (b.l + b.r + pad) + b.l - f.ax, Y = y + b.t - f.ay, a = f.surface.albedo; for (let v = 0; v < a.h; v++) for (let u = 0; u < a.w; u++) { const s = (v * a.w + u) * 4; if (!a.data[s + 3]) continue; const d = ((Y + v) * W + X + u) * 4; if (o.black) out.data.set([10, 8, 20], d); else out.data.set(a.data.subarray(s, s + 3), d); } }); y += b.t + b.b + pad; });
  return out;
}
/** Scène éclairée : sol dallé + mur, personnages posés, lumières libres. */
export function lit(w: number, h: number, wall: number, put: { f: Frame; x: number; y: number }[], lights: { x: number; y: number; z: number; r: number; k?: number }[], ambient: Col = [58, 50, 104]): Pixels {
  const p = new Painter(w, h), R = rng(9); p.slabs({ x: 0, y: wall, w, h: h - wall }, { ramp: RAMPS.pierre, dither: .5 }, R); if (wall) { p.masonry(0, w, wall, wall, { ramp: RAMPS.brique, dither: .5 }, R); p.contact(0, w, wall, 6); }
  for (const q of [...put].sort((a, b) => a.y - b.y)) { const ry = 3, rx = q.f.surface.albedo.w * .22; for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i / rx) ** 2 + (j / ry) ** 2 < 1) p.shade(q.x + i, q.y + j, .55); p.stamp(q.f.surface, q.x - q.f.ax, q.y - q.f.ay); }
  return preview(p.s, lights.map(l => ({ ...l, c: [255, 170, 90] as Col })), { ambient });
}
