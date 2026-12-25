/** La Cour jouée par de vraies entrées : les deux issues, dans un ordre et dans l'autre, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point: string, bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } });
  w.enter(cour(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  const signe = () => { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } }, loin = () => { v.state = 'script'; v.pos = { x: 60, y: 284 }; }, obj = (m: string) => w.objects.find(o => o.model === m)!;
  /** tient la manivelle jusqu'à ce que la barque s'arrête */
  const moudre = (s = 20) => { r.use('treuil'); r.press('use', true); let x = 0; for (let i = 0; i < s; i++) { x = obj('barque').pos.x; r.wait(1); if (obj('barque').pos.x === x) break; } r.press('use', false); r.wait(.2); return obj('barque').pos.x; };
  return { w, r, v, log, saves, gone, input, signe, loin, obj, moudre };
}

describe('la cour', { timeout: 120_000 }, () => {
  it('essai', () => {
    const { w, r, loin, obj, moudre, signe, gone, log } = start('cour'); loin(); expect(moudre()).toBe(630); expect(r.use('taquet')).toBe(true); r.wait(2); expect(moudre()).toBe(470);
    r.wait(2); expect(r.use('corde')).toBe(true); const t = [];
    for (let x = 500; x < 640; x += 8) { r.walkTo(x, 262); r.wait(.8); t.push(`${x}:${obj('grand_manteau').pos.x.toFixed(0)}:${(w.level as any).vu?.() ?? ''}`); } console.log(t.join(' '));
  });
});
