/** Après une capture, il se relève sous nos yeux : jamais derrière un drap, une pile ou un arc. Ce que le monde en sait est comparé au relief que l'image montre vraiment. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import attelage from '../src/levels/attelage';
import cour from '../src/levels/cour';
import dortoir from '../src/levels/dortoir';
import fonderie from '../src/levels/fonderie';
import lampes from '../src/levels/lampes';
import lavoir from '../src/levels/lavoir';
import { couvert } from '../src/world/couvert';
import { inPoly } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { loadPng } from '../tools/paint/kit';
import { play } from './world.kit';

function entre(l: Level, point = 'start') {
  const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }); w.enter(l, point);
  return { w, input, r: new Robot({ world: w, input, step: () => { input.update(); w.step(); } }) };
}
/** Part du corps que le décor peint couvre, au sens du rendu (hiddenAt) : ce qui est peint là a son pied plus bas que les siens. */
function peint(l: Level) {
  const g = loadPng(`public/${l.room.art.geo}`), hauts = [6, 13, 20, 27, 34], bords = [-5, 0, 5];
  return (at: Vec2) => { let n = 0; for (const up of hauts) for (const dx of bords) { const x = Math.round(at.x + dx), y = Math.round(at.y - up); if (x >= 0 && y >= 0 && x < g.w && y < g.h && y + g.data[(y * g.w + x) * 4 + 2]! > at.y + 3) n++; } return n / 15; };
}

describe('se relever après une capture', () => {
  it.each(Object.entries({ attelage, cour, dortoir, fonderie, lampes, lavoir }))('%s : là où il se croit visible, le décor peint ne le cache pas', (_, lieu) => {
    const { w } = entre(lieu()), l = w.level, cache = peint(l), vus = new Set<string>(), file = Object.values(l.room.spawn).map(q => ({ x: Math.round(q.x / 8) * 8, y: Math.round(q.y / 8) * 8 }));
    let libres = 0; const rates: string[] = [];
    while (file.length) {
      const q = file.pop()!, k = `${q.x},${q.y}`; if (vus.has(k) || q.x < 0 || q.y < 0 || q.x > l.room.art.w || q.y > l.room.art.h || w.room.solids.some(s => inPoly(s, q.x, q.y))) continue; vus.add(k);
      for (const [x, y] of [[8, 0], [-8, 0], [0, 8], [0, -8]] as const) file.push({ x: q.x + x, y: q.y + y });
      if (w.overVoid(q.x, q.y)) continue; libres++; if (couvert(w, q) < .25 && cache(q) > .55) rates.push(k);
    }
    expect(libres).toBeGreaterThan(200); expect(rates.length / libres, rates.join(' ')).toBeLessThan(.003); // un angle de meuble, ici ou là
  }, 60000);
  it('passé derrière un drap, il se relève avant ou après, pas dessous', () => {
    const drap = { id: 'drap', y: 210, x0: 60, x1: 200, z0: 6, z1: 60, cloth: true }, salle = { art: { id: 'x', w: 900, h: 300, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [], screens: [drap] };
    const { world: w, robot: r } = play({ room: salle, init: q => { q.player.pos = { x: 30, y: 195 }; } });
    r.wait(1); r.walkTo(130, 195); expect(couvert(w, w.player.pos)).toBe(1); r.wait(8); r.walkTo(260, 195); w.snuff(); expect(r.until(() => !w.inSnuff, 8)).toBe(true); expect(couvert(w, w.player.pos)).toBeLessThan(.1); expect(w.player.pos.x).toBeLessThan(60);
  });
  it('au lavoir, sorti de derrière les draps, il se relève en vue', () => {
    const l = lavoir(), { w, r } = entre(l, 'draps'), cache = peint(l); r.wait(.5); const drap = l.room.screens.find(s => s.id === 'drap_sud')!;
    r.walkTo((drap.x0 + drap.x1) / 2, drap.y - 14, { near: 4 }); expect(couvert(w, w.player.pos)).toBeGreaterThan(.55); r.wait(7); r.walkTo(drap.x1 + 60, drap.y + 16, { near: 4 }); w.snuff(); expect(r.until(() => !w.inSnuff, 8)).toBe(true); expect(cache(w.player.pos)).toBeLessThan(.25);
  }, 30000);
});
