/** La cloche qui s'abat sur un brasero : mesuré sur les pixels livrés, rien de ce qu'elle couvre ne doit la crever. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sliceAtlas, type AtlasJson, type CharSet } from '../src/art/chars';
import { MODELS } from '../src/art/models/index';
import { voxelFrame } from '../src/art/voxsprite';
import type { DrawSprite } from '../src/core/types';
import { loadPng } from '../tools/paint/kit';
import { bodies, play, watcher } from './world.kit';

const file = (id: string, ext: string) => `${import.meta.dirname}/../public/art/chars/${id}.${ext}`;
const body = (id: string): CharSet => sliceAtlas({ albedo: loadPng(file(id, 'albedo.png')), geo: loadPng(file(id, 'geo.png')), mat: loadPng(file(id, 'mat.png')) }, JSON.parse(readFileSync(file(id, 'json'), 'utf8')) as AtlasJson);
const chars = { ...bodies(), veilleur: { ...body('veilleur'), ...body('veilleur2'), ...body('course') } }, hall = { art: { id: 'x', w: 900, h: 300, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
/** place à l'écran -> profondeur (y vrai) de chaque pixel, comme le rendu la calcule (gbuffer.ts) */
function plans(s: DrawSprite): Map<string, number> {
  const { albedo: a, geo: g } = s.frame.surface, out = new Map<string, number>(), x0 = Math.round(s.x) - s.frame.ax, y0 = Math.round(s.y) - Math.round(s.z ?? 0) - s.frame.ay;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (a.data[i + 3]! > 127) { const v = y0 + y + .5 + Math.round(s.z ?? 0) + g.data[i + 2]! + 1; out.set(`${x0 + x},${y0 + y}`, Math.max(v, s.devant ?? v)); } }
  return out;
}

describe('la cloche avale le feu', () => {
  for (const cote of [1, -1] as const) it(`${cote === 1 ? 'de droite' : 'de gauche'} : aucun pixel du brasero devant le bronze`, () => {
    const feu = { x: 640, y: 150 }, { world: w, robot: r } = play({ chars, room: hall, init: q => { q.player.pos = { x: 60, y: 260 }; q.braziers.push({ id: 'b', pos: feu, lit: true, radius: 150 }); q.addObject('brasero', { ...feu, z: 0 }); q.watchers.push(watcher({ pos: { x: 640 + cote * 100, y: 150 }, path: [{ x: 640 + cote * 100, y: 150 }] })); } }), v = w.watchers[0]!;
    expect(r.until(() => v.anim === 'slam', 12)).toBe(true); let couvert = 0, montre = 0, cache = 0;
    for (; v.anim === 'slam'; r.step()) {
      const s = w.scene(1), o = s.objects.find(q => q.model === 'brasero')!, cloche = s.sprites.find(q => q.devant); if (v.animTime < .45) continue; // l'élan : elle est encore en l'air
      expect(cloche, `${v.animTime}`).toBeDefined(); if (o.visible) montre++; else { cache++; continue; }
      const f = plans({ frame: voxelFrame(MODELS.brasero, o.yaw, o.flip), ...o.pos }); for (const [k, y] of plans(cloche!)) { const b = f.get(k); if (b === undefined) continue; couvert++; expect(b, `${v.animTime.toFixed(2)} en ${k}`).toBeLessThanOrEqual(y); }
    }
    expect(couvert).toBeGreaterThan(500); expect(cache).toBeGreaterThan(20); expect(montre).toBeGreaterThan(20); expect(w.scene(1).objects.find(q => q.model === 'brasero')!.visible).toBe(true);
  });
});
