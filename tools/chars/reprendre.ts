/**
 * Reprend les clips d'un atlas déjà livré comme s'ils venaient d'être cuits : on retouche un geste sans recuire les huit cents autres.  npx tsx tools/chars/reprendre.ts hero hero2
 * Ne touche pas aux clips déjà dans le cache. À n'employer que si leur recette n'a pas changé depuis la livraison.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serialize } from 'node:v8';
import { PNG } from 'pngjs';
import type { AtlasJson } from '../../src/art/chars';
import type { Baked, Shot } from './types';
import { CACHE } from './cache';

const base = fileURLToPath(new URL('../../public/art/chars', import.meta.url));
for (const k of process.argv.slice(2)) {
  const json = JSON.parse(readFileSync(`${base}/${k}.json`, 'utf8')) as AtlasJson, im = (c: string) => PNG.sync.read(readFileSync(`${base}/${k}.${c}.png`)), a = { albedo: im('albedo'), geo: im('geo'), mat: im('mat') }; let n = 0; mkdirSync(`${CACHE}/${k}`, { recursive: true });
  for (const [nom, c] of Object.entries(json.clips)) {
    const f = `${CACHE}/${k}/${nom}.bin`; if (existsSync(f)) continue; n++;
    const coupe = (p: PNG, x: number, y: number, w: number, h: number) => { const data = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) data.set(p.data.subarray(((y + j) * p.width + x) * 4, ((y + j) * p.width + x + w) * 4), j * w * 4); return { w, h, data }; };
    const shots = c.frames.map(([x, y, w, h, ax, ay], i): Shot => { const s: Shot = { frame: { surface: { albedo: coupe(a.albedo, x, y, w, h), geo: coupe(a.geo, x, y, w, h), mat: coupe(a.mat, x, y, w, h) }, ax, ay } }; for (const p of ['flame', 'hand', 'bell'] as const) { const q = c.pts[p]?.[i]; if (q) s[p] = [...q] as [number, number, number]; } return s; });
    const b: Baked = { fps: c.fps, loop: c.loop, shots, ...(c.events ? { events: c.events } : {}), ...(c.stride ? { stride: c.stride } : {}), ...(c.over ? { over: c.over } : {}) }; writeFileSync(f, serialize(b));
  }
  console.log(`${k} : ${n} clips repris`);
}
