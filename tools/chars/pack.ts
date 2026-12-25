/** Range les images cuites dans un atlas à trois canaux + un JSON d'images et de points d'attache. */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deserialize } from 'node:v8';
import type { Frame } from '../../src/core/types';
import type { AtlasJson } from '../../src/art/chars';
import { makeSurface, savePng } from '../paint/kit';
import type { Baked } from './types';
import type { V } from './math';

export function pack(clips: Record<string, Baked>, base: string) {
  const uniq = new Map<string, { f: Frame; x: number; y: number }>(), keyOf = (f: Frame) => createHash('md5').update(f.surface.albedo.data).update(f.surface.geo.data).update(f.surface.mat.data).update(`${f.surface.albedo.w}`).digest('hex');
  const refs = Object.entries(clips).map(([n, c]) => ({ n, c, keys: c.shots.map(s => { const k = keyOf(s.frame); if (!uniq.has(k)) uniq.set(k, { f: s.frame, x: 0, y: 0 }); return k; }) }));
  // étagères triées par hauteur, un pixel de marge
  const list = [...uniq.values()].sort((a, b) => b.f.surface.albedo.h - a.f.surface.albedo.h || b.f.surface.albedo.w - a.f.surface.albedo.w), area = list.reduce((s, u) => s + (u.f.surface.albedo.w + 1) * (u.f.surface.albedo.h + 1), 0), W = Math.max(64, Math.ceil(Math.sqrt(area * 1.04) / 16) * 16);
  let x = 0, y = 0, row = 0; for (const u of list) { const { w, h } = u.f.surface.albedo; if (x + w > W) { x = 0; y += row + 1; row = 0; } u.x = x; u.y = y; x += w + 1; row = Math.max(row, h); }
  const H = y + row, s = makeSurface(W, H);
  for (const u of list) for (const c of ['albedo', 'geo', 'mat'] as const) { const p = u.f.surface[c]; for (let j = 0; j < p.h; j++) s[c].data.set(p.data.subarray(j * p.w * 4, (j + 1) * p.w * 4), ((u.y + j) * W + u.x) * 4); }
  const r1 = (v?: V) => (v ? (v.map(q => Math.round(q * 10) / 10) as V) : 0), json: AtlasJson = { clips: {} };
  for (const { n, c, keys } of refs) {
    const pts: AtlasJson['clips'][string]['pts'] = {}; for (const k of ['flame', 'hand', 'bell'] as const) if (c.shots.some(q => q[k])) pts[k] = c.shots.map(q => r1(q[k]));
    json.clips[n] = { fps: c.fps, loop: c.loop, ...(c.over ? { over: c.over } : {}), ...(c.stride ? { stride: Math.round(c.stride * 10) / 10 } : {}), ...(c.events ? { events: c.events } : {}), frames: keys.map((k, i) => { const u = uniq.get(k)!, f = c.shots[i]!.frame; return [u.x, u.y, f.surface.albedo.w, f.surface.albedo.h, f.ax, f.ay]; }), pts };
  }
  // aplats : sans filtre, les répétitions se compressent deux à trois fois mieux ; les reliefs, eux, varient d'une ligne à l'autre
  mkdirSync(base.replace(/\/[^/]*$/, ''), { recursive: true }); for (const [c, filterType] of [['albedo', 0], ['geo', 2], ['mat', 0]] as const) savePng(s[c], `${base}.${c}.png`, 1, { filterType, deflateLevel: 9, deflateStrategy: 0 }); writeFileSync(`${base}.json`, JSON.stringify(json));
  return `${W}x${H}, ${list.length} images`;
}
export const readClips = (dir: string): Record<string, Baked> => Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.bin')).sort().map(f => [f.slice(0, -4), deserialize(readFileSync(`${dir}/${f}`)) as Baked]));
