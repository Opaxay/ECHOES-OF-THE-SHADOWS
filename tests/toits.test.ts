/** Les Toits joués par de vraies entrées : le chemin entier, ce qui ne doit pas marcher, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import toits from '../src/levels/toits';
import { CORDES, PLAN } from '../src/levels/toits.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { singe } from '../tools/singe';

const HAUT = PLAN.coursive.z;
function start(point = 'start', bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); } });
  w.enter(toits(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  const pousse = (x: number, y: number, s: number, f = () => false) => { input.injectMove({ x, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); return ok; };
  const croit = () => r.state().solids.includes('echelle');
  /** à découvert, lanterne levée deux fois : une fenêtre close se rouvre. `n` fois */
  const salue = (n = 2) => { r.walkTo(570, 268); r.wait(.4); for (let k = 0; k < 2 * n; k++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); if (k % 2) r.wait(1); } r.wait(6); };
  /** se tient derrière le drap tendu à la corde `i`, lanterne voilée ou non */
  const cache = (i: number, voile = true) => { const c = CORDES[i - 1]!; r.walkTo(c.axe - 6, c.y + 12, { near: 3 }); if (voile) r.press('veil', true); const ok = r.until(croit, 14); r.press('veil', false); return ok; };
  /** monte droit devant, et dit jusqu'où */
  const monte = (i: number) => { const c = CORDES[i - 1]!; r.walkTo(c.axe, c.y + 10, { near: 1 }); let z = 0; pousse(0, -1, 7, () => { z = Math.max(z, w.player.z); return z >= HAUT - .1; }); return z; };
  const sort = () => { pousse(.8, 0, .8); return r.until(() => { const x = w.player.pos.x; input.injectMove({ x: x < 709 ? .5 : x > 719 ? -.5 : 0, y: -1 }); return gone.length > 0; }, 9); };
  return { w, r, log, saves, gone, input, pousse, croit, salue, cache, monte, sort, vide: () => w.player.bag.every(b => !b) };
}

describe('les toits', { timeout: 120_000 }, () => {
  it('le chemin entier', () => {
    const { w, r, saves, gone, salue, cache, monte, sort, vide } = start(); expect(w.player.bag).not.toContain('drap'); expect(r.use('drap')).toBe(true); r.wait(5); expect(w.player.bag).toContain('drap'); expect(w.player.frozen).toBe(false);
    r.walkTo(392, 250); r.walkTo(520, 250); expect(w.checkpointId).toBe('toit'); expect(r.use('corde2')).toBe(true); r.wait(1); expect(vide()).toBe(true); salue();
    expect(cache(2)).toBe(true); expect(monte(2)).toBeCloseTo(HAUT, 0); r.wait(.3); expect(w.checkpointId).toBe('coursive'); expect(sort()).toBe(true); expect(gone).toEqual(['cour:start']); expect(vide()).toBe(true); expect(saves.map(s => s.checkpoint)).toEqual(['start', 'toit', 'coursive']);
  });
  it('un clic sur une corde nue, de haut en bas et d\'un bout à l\'autre, y tend le drap', () => {
    for (const i of [1, 2, 3]) for (const [dx, z] of [[0, 68], [-26, 66], [26, 60], [0, 30], [-18, 4]] as const) { const { w, r, vide } = start('toit', ['drap']), c = CORDES[i - 1]!, mi = (c.drap.x0 + c.drap.x1) / 2; r.walkTo(mi - 18, c.y - 22 < 170 ? c.y + 22 : c.y - 22, { near: 4 }); r.aim(mi + dx, c.y, z); r.step(3); r.tap('use'); r.wait(2.5); expect(vide(), `corde ${i}, ${dx}, ${z}`).toBe(true); expect(w.flags.toits_drap).toBe(i + 1); }
  });
  it('les deux autres cordes ne mènent pas en haut', () => {
    for (const i of [1, 3]) { const { r, w, cache, monte } = start('toit', ['drap']); expect(r.use('corde' + i)).toBe(true); r.wait(1); expect(cache(i), `corde ${i}`).toBe(false); expect(monte(i), `corde ${i}`).toBeLessThan(4); r.wait(1); expect(w.checkpointId).toBe('toit'); expect(w.player.z).toBeLessThan(HAUT - 20); }
  });
  it('sous la corde du haut l\'ombre pend en l\'air : elle tombe et se défait, et on le voit chaque fois', () => {
    const { r, w, log, croit, pousse } = start('toit', ['drap']); r.use('corde1'); r.wait(1); const c = CORDES[0]!, o = w.extraSprites.find(s => s.x === Math.round(c.axe) && s.y === c.y + 2)!, z0 = o.z!, n = () => log.filter(l => l.includes('beam')).length;
    r.walkTo(c.axe - 6, c.y + 11, { near: 2 }); r.press('veil', true); for (let k = 0; k < 2; k++) { const a = n(); expect(r.until(() => n() > a, 12)).toBe(true); expect(o.z).toBe(0); expect(o.alpha).toBe(1); expect(croit()).toBe(false); r.wait(1); expect(o.alpha).toBe(0); expect(n()).toBe(a + 1); }
    r.press('veil', false); r.wait(4); expect(o.z).toBe(z0); pousse(0, -1, 2); expect(w.player.z).toBe(0);
  });
  it('sous la corde du bas l\'ombre s\'arrête trop court : elle bascule, sans jamais se laisser grimper', () => {
    const { r, w, log, croit } = start('toit', ['drap']); r.use('corde3'); r.wait(1); const c = CORDES[2]!, o = w.extraSprites.find(s => s.y === c.y + 2 && s.x === Math.round(c.axe))!, debout = o.frame, n = () => log.filter(l => l.includes('beam')).length;
    r.walkTo(c.axe - 6, c.y + 11, { near: 2 }); r.press('veil', true); for (let k = 0; k < 2; k++) { const a = n(); expect(r.until(() => n() > a, 12)).toBe(true); expect(o.frame).not.toBe(debout); expect(o.frame.surface.albedo.w).toBeGreaterThan(debout.surface.albedo.w); expect(croit()).toBe(false); r.wait(1); expect(o.alpha).toBe(0); expect(o.frame).toBe(debout); }
  });
  it('l\'ombre répond à la main dès qu\'il la touche, et sa lanterne trop près la fait pâlir', () => {
    const { r, w, log, croit, salue } = start('toit', ['drap']); r.use('corde2'); r.wait(1); salue(); const c = CORDES[1]!, o = w.extraSprites.find(s => s.y === c.y + 2 && s.x === Math.round(c.axe))!, n = () => log.filter(l => l.includes('belief_break')).length, bord = () => w.beliefs.scene().find(b => b.pale);
    r.walkTo(c.axe, c.y + 13, { near: 2 }); expect(n()).toBe(1); r.wait(1.5); expect(o.alpha).toBe(0); expect(bord()?.pale?.k).toBeGreaterThan(.4); expect(w.flags.toits_drap).toBe(3);
    for (let i = 0; i < 8; i++) { r.wait(.4); r.tap('use'); expect(r.until(() => o.alpha! > .5, .4)).toBe(true); } expect(w.flags.toits_drap).toBe(3); expect(n()).toBeLessThanOrEqual(3); expect(croit()).toBe(false); // au pied de l'échelle, on ne décroche jamais le drap par mégarde
    r.press('veil', true); expect(r.until(croit, 9)).toBe(true); r.press('veil', false); expect(bord()).toBeUndefined();
    r.tap('use'); r.wait(.8); expect(w.hero.mode).toBe('climb'); expect(w.flags.toits_drap).toBe(3); expect(w.player.frozen).toBe(false); // devenue bois, la main la prend
  });
  it('montrer les bûches ne touche pas au drap, montrer le drap d\'en haut non plus', () => {
    const { r, w, salue, cache, monte } = start('toit', ['drap']), c = CORDES[2]!, h = () => w.hotspots.find(q => q.id === 'buches')!; r.walkTo(650, 382);
    for (const drap of [0, 4]) { if (drap) { r.use('corde3'); r.wait(1); r.walkTo(c.axe, 383); } for (const [x, y, z] of [[676, 385, 6], [688, 385, 4], [668, 385, 14]] as const) { r.aim(x, y, z); r.step(2); expect(w.hand.target).toEqual({ kind: 'hotspot', id: 'buches' }); const n = w.particles.length; r.tap('use'); r.wait(.4); expect(w.particles.length).toBeGreaterThan(n - 40); expect(w.flags.toits_drap).toBe(drap); expect(h().enabled).toBe(true); } }
    expect(r.use('drap')).toBe(true); r.wait(2); r.use('corde2'); r.wait(1); salue(); expect(cache(2)).toBe(true); expect(monte(2)).toBeCloseTo(HAUT, 0); for (let i = 0; i < 4; i++) { r.aim(CORDES[1]!.drap.x0 + 30, CORDES[1]!.y, 30); r.tap('use'); r.wait(.4); } expect(w.flags.toits_drap).toBe(3); expect(r.state().solids).toContain('echelle'); expect(w.player.frozen).toBe(false);
  });
  it('parti sans sa lanterne, il se retourne et va la chercher', () => {
    const { r, w, log, gone, croit, salue, monte, sort } = start('toit', ['drap']); r.use('corde2'); r.wait(1); salue(); const c = CORDES[1]!; r.putLantern(560, 260); expect(w.lantern.carried).toBe(false); r.walkTo(c.axe - 4, c.y + 12); expect(r.until(croit, 9)).toBe(true); // posée assez loin, elle ne gêne plus
    expect(monte(2)).toBeCloseTo(HAUT, 0); expect(sort()).toBe(true); expect(gone).toEqual(['cour:start']); expect(log.some(l => l.includes('lantern_take'))).toBe(true); expect(w.player.facing).toBe('s');
  });
  it('rien ne se prend, ne se tend ni ne se frappe pendant le souvenir', () => {
    for (const prend of [false, true]) { const { r, w, log } = start(); if (prend) { expect(r.use('drap')).toBe(true); r.wait(5); } r.walkTo(160, 335); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(1);
      for (const [x, y] of [[247, 314], [376, 314]] as const) { r.walkTo(x, y, { seconds: 6 }); for (let k = 0; k < 4; k++) { r.tap('use'); r.wait(.4); expect(w.hotspots.some(h => h.enabled)).toBe(false); } } expect(w.inEcho).toBe(true); if (!prend) expect(log.some(l => l.includes('sheet_off'))).toBe(false); expect(w.flags.toits_drap).toBe(prend ? 0 : 1); }
  });
  it('on redescend et on remonte, et le dernier pas ne rate jamais', () => {
    const { w, pousse } = start('coursive', [], { toits_vu: 2, toits_drap: 3, toits_haut: 1 }); pousse(-1, 0, 1); const rate: number[] = [];
    // une image avance d'environ un pixel : on essaie toutes les fractions, dont celles où il s'arrête juste sous le bord
    for (let k = 0; k < 40; k++) { pousse(0, 1, 4, () => w.player.z < 84); expect(w.hero.mode).toBe('climb'); const z = w.player.z = 84 + k * .05; if (!pousse(0, -1, 2, () => w.hero.mode === 'walk' && w.player.z === HAUT)) rate.push(z); } expect(rate).toEqual([]);
  });
  it('vu, ou trahi par sa flamme, il ne se passe rien', () => {
    const { r, croit, salue, cache } = start('toit', ['drap']); r.use('corde2'); r.wait(1); salue(); const x = CORDES[1]!.axe;
    r.walkTo(x - 100, CORDES[1]!.y + 14); r.press('veil', true); expect(r.until(croit, 12)).toBe(false); r.press('veil', false); expect(cache(2, false)).toBe(false); expect(cache(2)).toBe(true);
    r.walkTo(x - 110, CORDES[1]!.y + 14); r.wait(1); expect(croit()).toBe(false); expect(cache(2)).toBe(true);
  });
  it('un bruit vide la rue, puis elle revient', () => {
    const { r, w, log, croit, salue, cache } = start('toit', ['drap']); expect(r.use('corde0')).toBe(true); r.wait(1); expect(r.use('drap')).toBe(true); r.wait(2); r.use('corde2'); r.wait(1); salue(); expect(cache(2)).toBe(true);
    r.walkTo(392, 250); r.walkTo(376, 312); r.walkTo(250, 316); expect(r.use('porte1')).toBe(true); r.wait(3); expect(log.filter(l => l.startsWith('knock')).length).toBe(2); expect(w.player.frozen).toBe(false); expect(croit()).toBe(false); r.wait(4); r.walkTo(376, 312); r.walkTo(392, 250); expect(cache(2)).toBe(true);
  });
  it('posé au pied d\'une corde, le drap s\'y tend ; ailleurs, il se reprend', () => {
    const { r, w } = start('toit', ['drap']), c = CORDES[2]!; r.walkTo(c.axe - 40, c.y + 16); r.place('drap', c.axe - 20, c.y + 10); r.wait(1); expect(w.flags.toits_drap).toBe(4); expect(w.objects.some(o => o.model === 'drap')).toBe(false);
    expect(r.use('drap')).toBe(true); r.wait(2); r.walkTo(530, 300); r.place('drap', 530, 322); r.wait(1); expect(w.objects.some(o => o.model === 'drap')).toBe(true); expect(w.flags.toits_drap).toBe(0); r.walkTo(560, 240); expect(r.pick('drap')).toBe(true);
  });
  it('chaque regard porte un morceau : quatre fenêtres ne suffisent pas, on en rouvre deux d\'un geste, et l\'échelle tient', () => {
    const { r, w, croit, salue, cache, log } = start('toit', ['drap']); r.use('corde2'); r.wait(1); const c = CORDES[1]!, vrai = () => w.beliefs.scene().filter(b => b.trouble === 0).reduce((h, b) => Math.max(h, b.rect.h), 0), n = () => log.filter(l => l.includes('belief_rise')).length;
    expect(cache(2)).toBe(false); r.press('veil', true); r.wait(8); expect(n()).toBeGreaterThanOrEqual(4); const h = vrai(); expect(h).toBeGreaterThan(38); expect(h).toBeLessThan(46); r.press('veil', false); expect(croit()).toBe(false); // les deux tiers, pas plus
    salue(1); expect(cache(2)).toBe(false); salue(1); expect(cache(2)).toBe(true); r.walkTo(c.axe - 110, c.y + 14); r.wait(1); expect(croit()).toBe(false); expect(vrai()).toBe(0);
  });
  it('la lanterne levée une seule fois entrouvre ; une voisine montre le geste à qui ne l\'a pas trouvé', () => {
    const { r, w } = start('toit', ['drap']); r.walkTo(530, 250); r.wait(.5); const battants = () => w.extraSprites.filter(s => s.mur).map(s => s.frame.surface.albedo.w), clos = battants(); r.press('raise', true); r.wait(.9); r.press('raise', false); expect(battants()).not.toEqual(clos); r.wait(3); expect(battants()).toEqual(clos);
    const leve = () => [...w.puppets.values()].some(p => p.anim === 'leve_lampe'); expect(r.until(leve, 12)).toBe(true); expect(r.until(() => battants().join() !== clos.join(), 4)).toBe(true);
  });
  it('on salue, on nous répond', () => {
    const { r, w } = start('toit', ['drap']); r.walkTo(530, 250); r.wait(1); const lampe = () => [...w.puppets.values()].filter(p => p.anim === 'leve_lampe').length; expect(lampe()).toBe(0);
    for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } expect(r.until(() => lampe() === 1, 6)).toBe(true); expect(r.until(() => lampe() === 0, 8)).toBe(true);
  });
  it('chaque reprise, avec n\'importe quel sac, laisse de quoi finir', () => {
    for (const bag of [[], ['drap'], ['chaise', 'balle', 'seau', 'pot'], ['pot', 'drap', 'seau']] as ItemId[][]) for (const drap of [0, 1, 2, 3, 4]) {
      const p = start('toit', [...bag], { toits_vu: 2, toits_drap: drap }), pris = p.w.player.bag.filter(Boolean); expect(pris.length + (p.w.flags.toits_drap ? 1 : 0), `${bag} ${drap}`).toBe(1); expect(pris.every(b => b === 'drap')).toBe(true);
    }
    const p = start('toit', [], { toits_vu: 2, toits_drap: 4 }); expect(p.r.use('drap')).toBe(true); p.r.wait(2); p.r.use('corde2'); p.r.wait(1); p.salue(); expect(p.cache(2)).toBe(true); expect(p.monte(2)).toBeCloseTo(HAUT, 0);
    for (const bag of [[], ['chaise', 'drap']] as ItemId[][]) { const q = start('coursive', bag, { toits_vu: 2, toits_drap: 3, toits_haut: 1 }); expect(q.vide()).toBe(true); expect(q.w.player.z).toBe(HAUT); expect(q.sort()).toBe(true); }
  });
  it('un souvenir quitté en route rend tout ce qu\'il a emprunté', () => {
    for (const s of [3, 14, 27, null]) {
      const { w, r } = start(), jour = w.ambience.sunColor[0], lampes = () => w.lights.filter(l => l.id.startsWith('volet')).map(l => l.intensity > .3); r.walkTo(160, 335); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); if (s) { r.wait(s); r.tap('cancel'); }
      expect(r.until(() => !w.inEcho, 70)).toBe(true); r.wait(6); expect(w.ambience.sunColor[0], `${s} s`).toBeCloseTo(jour); expect(lampes(), `${s} s`).toEqual([true, true]); expect(w.player.frozen).toBe(false); expect([...w.puppets.keys()].filter(k => k.startsWith('echo'))).toEqual([]);
    }
  });
  it('n\'importe quoi, de chaque reprise, puis on finit', () => {
    process.env.FINIR = '1'; try { for (const [point, bag, flags] of [['start', [], {}], ['toit', ['drap'], { toits_vu: 2, toits_drap: 0 }], ['coursive', [], { toits_vu: 2, toits_drap: 3, toits_haut: 1 }]] as [string, ItemId[], Record<string, number>][]) {
      const q = singe('toits', 7, 1, { version: 1, level: 'toits', checkpoint: point, bag, grace: 0, flags, journal: [], playSeconds: 0 }); expect([...q.trouve].map(([genre, v]) => `${genre} (${v.quand})`)).toEqual([]); expect(q.fini).toBe(true);
    } } finally { delete process.env.FINIR; }
  });
});
