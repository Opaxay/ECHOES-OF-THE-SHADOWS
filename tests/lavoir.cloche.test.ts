/** La cloche du lavoir : ceux de la chaîne la voient, lâchent, et vivent ; le chemin et les règles ne changent pas. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData, SfxOpts } from '../src/core/types';
import type { Level } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(level: Level, point: string, bag?: ItemId[]) {
  const sons: { id: string; o: SfxOpts }[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), audio = { ...quietAudio(), sfx: (id: string, o: SfxOpts = {}) => { sons.push({ id, o }); } };
  const w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } }); if (bag) w.enter(level, point, { bag, grace: 0, flags: {}, journal: [], playSeconds: 0 }); else w.enter(level, point);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1); return { w, r, input, sons, saves, gone };
}
describe('la cloche, devant ceux qui tiennent la chaîne', { timeout: 60_000 }, () => {
  const joue = () => {
    const p = start(lavoir(), 'passerelle', ['seau']), g = p.w.watchers[0]!; g.state = 'script'; g.pos = { x: 200, y: 300 };
    p.r.walkTo(800, 268); expect(p.r.place('seau', 836, 231, 0, 1)).not.toBeNull(); p.r.putLantern(836, 262); expect(p.r.until(() => !!p.w.flags.lavoir_herse, 12)).toBe(true); return p;
  };
  it('on voit qui la porte, ils lâchent, la grille s\'ouvre, et ils sont vivants', () => {
    const { w, r, gone, saves, sons } = joue(), g = w.watchers[0]!; expect(w.flags.lavoir_herse).toBe(2); expect(w.grace).toBeCloseTo(-.3); expect(r.until(() => (w.puppets.get('porteur')?.alpha ?? 0) > .9, 3)).toBe(true); g.state = 'ronde';
    expect(r.until(() => saves.at(-1)?.checkpoint === 'herse', 5)).toBe(true); expect(r.until(() => ['ecoute', 'cherche', 'charge'].includes(g.state), 3)).toBe(true); g.state = 'script'; g.pos = { x: 200, y: 300 }; r.wait(9);
    for (const id of ['mains_a', 'mains_b']) { const p = w.puppets.get(id)!; expect(p.alpha, id).toBe(1); expect(p.eyes, id).toBeGreaterThan(.5); expect(p.lookAt?.x, id).toBeCloseTo(w.player.pos.x, 0); }
    expect(w.puppets.has('porteur')).toBe(false); expect(sons.filter(s => s.id === 'dying_terror').length).toBe(1); expect(sons.some(s => s.id === 'dying_relief')).toBe(true);
    r.takeLantern(); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']);
  });
  it('partir pendant qu\'ils ont encore peur ne casse rien ; on peut aussi emporter la lampe', () => { const { w, r, gone } = joue(); r.until(() => w.checkpointId === 'herse', 5); r.takeLantern(); r.walkTo(950, 142, { seconds: 12 }); r.wait(3); expect(gone).toEqual(['seuil']); });
});
