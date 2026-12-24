/** Contrôle visuel : planches x4 (à plat, silhouette, éclairée) et GIF. Usage : npx tsx tools/chars/review.ts <perso> <motif> <dossier> */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { savePng } from '../paint/kit';
import type { Baked } from './types';
import { lit, sheet } from './sheet';
import { CACHE } from './cache';

const [who = 'hero', pat = '.', out = '/tmp/persos', mode = 'all'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const names = readdirSync(`${CACHE}/${who}`).map(f => f.replace('.bin', '')).filter(n => new RegExp(pat).test(n));
const clips = names.map(n => [n, deserialize(readFileSync(`${CACHE}/${who}/${n}.bin`)) as Baked] as const);
const WRAP = 17, lines = clips.flatMap(([, c]) => Array.from({ length: Math.ceil(c.shots.length / WRAP) }, (_, k) => c.shots.slice(k * WRAP, (k + 1) * WRAP))), max = Math.max(...lines.map(l => l.length));
if (mode !== 'gif') {
  const rows = lines.map(l => l.map(s => s.frame)); savePng(sheet(rows), `${out}/planche.png`, 4); savePng(sheet(rows, { black: true }), `${out}/noir.png`, 2);
  const big = Math.max(...rows.flat().map(f => f.surface.albedo.w)) + 6, tall = Math.max(...rows.flat().map(f => f.surface.albedo.h)) + 10; const put = lines.flatMap((l, r) => l.map((s, i) => ({ f: s.frame, x: 30 + i * big, y: (r + 1) * tall + 6, s })));
  // sans lanterne dans l'image, une lampe au sol devant un personnage sur deux
  const own = put.filter(p => p.s.flame).map(p => ({ x: p.x + p.s.flame![0], y: p.y + p.s.flame![1] + 5, z: p.s.flame![2], r: big * 1.15, k: .9 })), lamps = own.length ? own : put.filter((_p, i) => i % 2 === 0).map(p => ({ x: p.x + big * .5, y: p.y + 8, z: 14, r: big * 1.6, k: 1 }));
  savePng(lit(max * big + 24, lines.length * tall + 26, 0, put, lamps), `${out}/lumiere.png`, 4);
}
if (mode !== 'planche') for (const [n, c] of clips) {
  const tmp = `${out}/_f`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp); const fs = c.shots.map(s => s.frame), sh = sheet([fs]), w = sh.w / fs.length;
  fs.forEach((_f, i) => savePng({ w, h: sh.h, data: new Uint8ClampedArray(Array.from({ length: sh.h }, (_, y) => [...sh.data.subarray((y * sh.w + i * w) * 4, (y * sh.w + (i + 1) * w) * 4)]).flat()) }, `${tmp}/${String(i).padStart(3, '0')}.png`, 5));
  execFileSync('convert', ['-delay', String(Math.round(100 / c.fps)), '-loop', '0', ...fs.map((_f, i) => `${tmp}/${String(i).padStart(3, '0')}.png`), `${out}/${n}.gif`]); rmSync(tmp, { recursive: true });
}
console.log(clips.map(([n, c]) => `${n}:${c.shots.length}@${c.fps}`).join(' '));
