/** L'adieu du puits : le chien court à l'échelle, se dresse, appelle, en un seul mouvement et de tous les départs ; et le chemin ne change pas. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData, SfxOpts } from '../src/core/types';
import type { Level } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import puits from '../src/levels/puits';
import { PUITS_GEO as G } from '../src/levels/puits.room';
import { PUPPET_ANIMS } from '../src/puppets/index';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(level: Level, point: string, bag?: ItemId[]) {
  const sons: { id: string; o: SfxOpts }[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), audio = { ...quietAudio(), sfx: (id: string, o: SfxOpts = {}) => { sons.push({ id, o }); } };
  const w = createWorld({ audio, input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); } }); if (bag) w.enter(level, point, { bag, grace: 0, flags: {}, journal: [], playSeconds: 0 }); else w.enter(level, point);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1); return { w, r, input, sons, saves, gone };
}
const monte = ({ w, r, input }: ReturnType<typeof start>) => { r.walkTo(G.ladder.x, G.wallY + 10); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.z >= G.gallery.z - .1, 12); input.injectMove({ x: 0, y: 0 }); r.wait(.2); };
/** les façons d'arriver au départ : balle en poche, balle jamais prise, il joue avec elle, et la partie ordinaire, balle laissée par terre, où il se rasseyait */
const DEPARTS: Record<string, (attente: number) => ReturnType<typeof start>> = {
  poche: a => { const p = start(puits(), 'remonte'); p.r.pick('balle'); monte(p); p.r.wait(a); return p; },
  laissee: a => { const p = start(puits(), 'remonte'); monte(p); p.r.wait(a); return p; },
  joue: a => { const p = start(puits(), 'remonte'); p.r.pick('balle'); p.r.place('balle', 236, 222); p.r.kindle('bougie'); p.r.wait(3 + a); monte(p); return p; },
  partie: a => { const p = start(puits(), 'ami'), { w, r, input } = p; r.pick('balle'); r.pick('chaise'); r.putLantern(572, 298); r.place('chaise', 572, 262, 8); r.place('balle', 542, 224); r.walkTo(600, 300); r.wait(7); monte(p); r.use('crochet'); r.wait(4); input.injectMove({ x: 0, y: 1 }); r.until(() => w.player.z < .1, 12); input.injectMove({ x: 0, y: 0 }); r.takeLantern(); r.wait(a); monte(p); return p; },
};
/** ce que chaque départ coûte ou rend : [grace, puits_chien] */
const COMPTE: Record<string, [number, number]> = { poche: [-.3, -1], laissee: [-.1, 0], joue: [.35, 1], partie: [-.1, 0] };

describe('l\'adieu du chien', { timeout: 60_000 }, () => {
  for (const d of Object.keys(DEPARTS)) it(`${d} : un seul mouvement, l'appel après nous, et l'on sort`, () => {
    const fin = d === 'joue' ? 'joue' : 'appelle'; // celui qui joue avec sa balle ne nous attend pas : il joue encore quand on s'en va
    for (const a of [0, 2]) {
      const { w, r, input, gone, sons } = DEPARTS[d]!(a), c = () => w.puppets.get('chien')!; input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.player.frozen, 4)).toBe(true); input.injectMove({ x: 0, y: 0 });
      const suite: string[] = [], n = sons.length; let x = c().x, saut = 0; for (let i = 0; i < 60 * 18 && !gone.length; i++) { r.step(1); if (c().anim !== suite.at(-1)) suite.push(c().anim); saut = Math.max(saut, Math.abs(c().x - x)); x = c().x; }
      expect(gone, suite.join(' ')).toEqual(['lavoir']); expect(suite.at(-1), suite.join(' ')).toBe(fin); expect(w.grace).toBeCloseTo(COMPTE[d]![0]); expect(w.flags.puits_chien).toBe(COMPTE[d]![1]); expect(saut).toBeLessThan(4);
      // il ne s'assoit qu'une fois, et ne se relève pas pour se rasseoir
      expect(suite.filter(s => s === 'assied').length, suite.join(' ')).toBeLessThan(2); expect(suite.filter(s => s === fin).length).toBe(1); if (d !== 'joue') expect(sons.slice(n).some(s => s.id.startsWith('dog_'))).toBe(true);
      for (const s of suite) expect(PUPPET_ANIMS.chien[s], s).toBeDefined();
    }
  });
});
