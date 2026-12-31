/** Celui à l'oiseau, dans la chambre : ses gestes vont au bout, lit vide et lit plein, sans saut, et ce qui compte pour nous arrive au même instant qu'avant. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

/** Il compte les lits, et on note chacun de ses gestes : combien de temps il dure, et de combien il bouge d'un pas à l'autre. */
function visite(plein: boolean, x = 290) {
  const input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, neuf: () => dortoir() }); w.enter(dortoir(), 'chambre', { bag: [], grace: 0, flags: { dortoir_cloche: 1, vu_cape: 1 }, journal: [], playSeconds: 0 });
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers.find(q => q.id === 'oiseau')!, duree: Record<string, number> = {}, suite: string[] = []; r.wait(.3);
  if (plein) { w.player.pos = { x: 370, y: 1170 }; r.wait(.2); expect(r.use('traversin')).toBe(true); r.until(() => !w.player.frozen, 6); expect(r.use('petit_lit')).toBe(true); r.until(() => !w.player.frozen, 9); expect(r.use('petit_lit')).toBe(true); r.until(() => !w.player.frozen, 9); expect(w.player.hasHelmet).toBe(false); }
  w.player.pos = { x, y: 1100 }; r.wait(.1); r.press('up', true); expect(r.until(() => w.player.frozen, 3)).toBe(true); r.press('up', false); let bond = 0, pres = 99, avant = { ...v.pos };
  const fin = r.until(() => { if (suite.at(-1) !== v.anim) suite.push(v.anim); duree[v.anim] = (duree[v.anim] ?? 0) + 1 / 60; if (v.state === 'script') bond = Math.max(bond, Math.hypot(v.pos.x - avant.x, v.pos.y - avant.y)); avant = { ...v.pos }; if (v.anim === 'walk' && !suite.includes('chevet_vient')) pres = Math.min(pres, Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y)); return plein ? !!w.flags.dortoir_lit : v.anim === 'effleure'; }, 60); return { fin, duree, suite, bond, pres, w, r, v };
}
describe('ses gestes, dans la chambre', () => {
  it('le lit vide, il s\'incline, il tâte, il se relève et vient nous chercher', () => {
    const { fin, duree, suite, r, w, v } = visite(false); expect(fin).toBe(true); for (const g of ['chevet_salut_v', 'chevet_tourne', 'chevet_salut', 'chevet_vient', 'chevet_tate', 'chevet_part']) expect(suite, g).toContain(g);
    expect(Math.abs(duree.chevet_tate! - 3.5)).toBeLessThan(.1); expect(Math.abs(duree.chevet_salut! + duree.chevet_vient! - 4.3)).toBeLessThan(.25); expect(r.until(() => !w.player.frozen && v.state === 'dort', 30)).toBe(true); expect(v.vue).toBeNull();
  });
  it('le lit plein, il borde et s\'endort', () => {
    const { fin, duree, suite, w, v, r } = visite(true); expect(fin).toBe(true); expect(Math.abs(duree.chevet_borde! - 3.5)).toBeLessThan(.1); expect(Math.abs(duree.chevet_endort! - 2.1)).toBeLessThan(.1); expect(suite).not.toContain('chevet_part'); r.wait(1); expect(v.anim).toMatch(/^chevet_(veille|salue)$/); expect(v.vue).toBeNull(); expect(r.until(() => !w.player.frozen, 4)).toBe(true);
  });
  it('où qu\'on se soit arrêté au seuil, il ne passe jamais à travers nous', () => { for (const x of [268, 276, 290, 306, 324, 345, 368]) { const { fin, pres, bond } = visite(false, x); expect(fin, `${x}`).toBe(true); expect(pres, `${x}`).toBeGreaterThan(46); expect(bond, `${x}`).toBeLessThan(40); } });
});
