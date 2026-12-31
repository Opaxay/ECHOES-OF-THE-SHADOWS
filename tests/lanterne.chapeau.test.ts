/** Aux Toits et dans la Cour : parti sans sa lanterne, il l'a quand même avec lui, qu'elle soit posée loin, tout près ou gardée en main ; et l'ombre du chapeau coiffe les voisins. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import toits from '../src/levels/toits';
import { CORDES, PLAN } from '../src/levels/toits.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const HAUT = PLAN.coursive.z;
function start(lieu: 'toits' | 'cour', point: string, bag: ItemId[] = []) {
  const gone: { ou: string; lampe: boolean }[] = [], input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, onGoto: l => { gone.push({ ou: l, lampe: w.lantern.carried }); } });
  w.enter(lieu === 'toits' ? toits() : cour(), point, { bag, grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  return { w, r, input, gone, pousse: (x: number, y: number, s: number, f = () => false) => { input.injectMove({ x, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); return ok; } };
}

describe('l\'échelle et la lanterne', { timeout: 120_000 }, () => {
  function toit(lampe: 'loin' | 'pres' | 'main') {
    const c = start('toits', 'toit', ['drap']), { w, r, input, pousse, gone } = c, k = CORDES[1]!; r.use('corde2'); r.wait(1); r.walkTo(570, 268); r.wait(.4); for (let i = 0; i < 4; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); if (i % 2) r.wait(1); } r.wait(6);
    if (lampe !== 'main') { if (lampe === 'loin') r.putLantern(470, 262); else r.putLantern(590, 276); } const cru = () => r.state().solids.includes('echelle'), cache = () => { r.walkTo(k.axe - 6, k.y + 12, { near: 3 }); if (lampe === 'main') r.press('veil', true); const ok = r.until(cru, 16); r.press('veil', false); return ok; };
    const monte = () => { r.walkTo(k.axe, k.y + 10, { near: 1 }); let z = 0; pousse(0, -1, 7, () => { z = Math.max(z, w.player.z); return z >= HAUT - .1; }); return z; };
    /** jusqu'à la porte ; de combien on l'a ramené en arrière, au pire, une fois devant */
    const sort = () => { pousse(.8, 0, .8); let haut = 999, recul = 0; r.until(() => { const p = w.player; input.injectMove(p.frozen ? { x: 0, y: 0 } : { x: p.pos.x < 709 ? .5 : p.pos.x > 719 ? -.5 : 0, y: -1 }); haut = Math.min(haut, p.pos.y); recul = Math.max(recul, p.pos.y - haut); return gone.length > 0; }, 24); return recul; };
    return { ...c, cache, monte, sort };
  }
  for (const lampe of ['loin', 'pres', 'main'] as const) it(`lanterne ${lampe} : il monte, il sort, et il l'a vraiment avec lui`, () => {
    const c = toit(lampe), { w } = c; expect(c.cache()).toBe(true); expect(c.monte()).toBeCloseTo(HAUT, 0); expect(c.sort()).toBeLessThan(8); expect(c.gone).toEqual([{ ou: 'cour', lampe: true }]); expect(w.lantern.carried).toBe(true);
  });
  it('la cour suit la même règle', () => {
    const { w, r, gone, pousse } = start('cour', 'quai'); r.until(() => !w.player.frozen, 5); r.putLantern(510, 262); expect(w.lantern.carried).toBe(false); r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(661, 134); pousse(0, -1, 14, () => gone.length > 0);
    expect(gone).toEqual([{ ou: 'arche', lampe: true }]);
  });
});

describe('le chapeau', { timeout: 120_000 }, () => {
  function dans(point = 'cour') { const c = start('cour', point), { w, r } = c; w.watchers[0]!.state = 'script'; w.watchers[0]!.pos = { x: 60, y: 284 }; return { ...c }; }
  it('son ombre coiffe les trois voisins, ils saluent ; on le retire, les leurs s\'en vont', () => {
    const { w, r } = dans(), gens = [...w.puppets.values()].filter(p => p.screenId === 'aile_est'), coiffes = () => gens.filter(p => (p.chapeau ?? 0) > .9).length; expect(gens).toHaveLength(3); let salue = 0;
    for (const x of [775, 762, 750, 738, 726, 714, 702]) { r.walkTo(x, 268); for (let i = 0; i < 20; i++) { r.wait(.02); salue = Math.max(salue, gens.filter(p => p.anim === 'salue').length); } } for (let i = 0; i < 200; i++) { r.wait(.02); salue = Math.max(salue, gens.filter(p => p.anim === 'salue').length); }
    expect(coiffes()).toBe(3); expect(salue).toBe(3); expect(r.pick('chapeau')).toBe(true); r.wait(3); expect(coiffes()).toBe(0); expect(gens.every(p => !p.chapeau)).toBe(true);
  });
  it('les deux façons de finir restent là', () => {
    const c = dans('barque'), { w, r } = c, signe = () => { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } };
    expect(r.pick('chapeau')).toBe(true); r.wait(3); expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); signe(); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 70)).toBe(true); expect(w.flags.cour).toBe(1);
    const d = dans('barque'); d.r.use('manteau'); d.r.wait(1); expect(d.r.pick('grand_manteau')).toBe(true); expect(d.r.pick('chapeau')).toBe(true); d.r.wait(3); expect(d.r.place('grand_manteau', 744, 252)).not.toBeNull(); expect(d.r.place('chapeau', 744, 252)).not.toBeNull(); d.r.stow(); d.r.walkTo(742, 291); d.w.player.facing = 'n'; d.r.wait(.4);
    for (let i = 0; i < 2; i++) { d.r.press('raise', true); d.r.wait(.45); d.r.press('raise', false); d.r.wait(.4); } expect(d.r.until(() => d.w.flags.cour === -1, 90)).toBe(true);
  });
});
