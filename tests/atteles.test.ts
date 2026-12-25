/** Les attelés : on relit l'atlas livré. Un homme n'y est qu'une image, corps et jambes : si un pied glisse ou si une étoffe saute entre deux gestes, c'est ici que cela se voit. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sliceAtlas, type AtlasJson, type CharFrame } from '../src/art/chars';
import { HALAGE, HALAGE_BONDS } from '../src/art/stride';
import { loadPng } from '../tools/paint/kit';

const base = new URL('../public/art/chars/veilleur3', import.meta.url).pathname, png = (c: string) => loadPng(`${base}.${c}.png`);
const set = sliceAtlas({ albedo: png('albedo'), geo: png('geo'), mat: png('mat') }, JSON.parse(readFileSync(`${base}.json`, 'utf8')) as AtlasJson);
const image = (clip: string, i: number): CharFrame => set[clip]!.frames.at(i)!, vue = (f: CharFrame) => [f.ax, f.ay, Buffer.from(f.surface.albedo.data).toString('base64')];
/** au ras du sol (la semelle et son ombre), les colonnes du monde où quelque chose est peint */
const sol = (i: number): Set<number> => { const f = image('tire_e', i), a = f.surface.albedo, s = new Set<number>(); for (let x = 0; x < a.w; x++) for (let y = f.ay + 1; y < Math.min(a.h, f.ay + 5); y++) if (a.data[(y * a.w + x) * 4 + 3]) s.add(x - f.ax + HALAGE_BONDS[i]!); return s; };

describe('les attelés', () => {
  it('enchaînent leurs gestes sans qu\'un pixel ne saute', () => {
    for (const [a, i, b] of [['tire_e', 0, 'attele_e'], ['tire_e', -1, 'attele_e'], ['force_e', -1, 'attele_e'], ['detele_e', 0, 'attele_e'], ['detele_e', -1, 'libre_e'], ['rattele_e', 0, 'libre_e'], ['rattele_e', -1, 'attele_e'], ['incline_e', 0, 'attele_e'], ['vieux_part', 0, 'vieux_gisant']] as const) expect(vue(image(a, i)), `${a}[${i}]`).toEqual(vue(image(b, 0)));
  });
  it('tirent d\'un pas sans qu\'une semelle glisse', () => {
    expect(set.tire_e!.frames.length).toBe(HALAGE.images); expect((HALAGE.images - 1) / set.tire_e!.fps).toBeCloseTo(HALAGE.duree); expect(HALAGE_BONDS.at(-1)).toBe(HALAGE.pas);
    // le pied avant porte jusqu'à ce que l'autre se soit posé devant lui, puis celui-ci, puis le premier à sa nouvelle place
    for (const [de, a, x0, x1] of [[0, 10, 6, 16], [13, 18, 24, 34], [19, 24, 62, 72]] as const) for (let i = de; i <= a; i++) for (let x = x0; x <= x1; x++) expect(sol(i).has(x), `image ${i}, colonne ${x}`).toBe(true);
  });
  it('gardent dans le dos l\'anneau de leur corde, et il ne saute jamais', () => {
    for (const c of ['attele_e', 'attele2_e', 'tire_e', 'force_e', 'incline_e']) set[c]!.frames.forEach((f, i, l) => { const h = f.hand!, q = l[Math.max(0, i - 1)]!.hand!; expect(h.z, `${c}[${i}]`).toBeGreaterThan(30); expect(Math.hypot(h.x - q.x, h.z - q.z), `${c}[${i}]`).toBeLessThan(12); });
  });
});
