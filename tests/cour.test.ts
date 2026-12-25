/** La Cour jouée par de vraies entrées : les deux issues, dans un ordre et dans l'autre, et tout ce qui pourrait y enfermer quelqu'un. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const SAC: (ItemId | null)[] = [null, null, null, null];
function start(point: string, bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: l => { gone.push(l); } });
  w.enter(cour(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }), v = w.watchers[0]!; r.wait(.3);
  const loin = () => { v.state = 'script'; v.pos = { x: 60, y: 284 }; }, obj = (m: string) => w.objects.find(o => o.model === m)!, lampe = () => w.lights.find(l => l.id === 'vieille')!.intensity;
  const signe = () => { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } };
  /** tient la manivelle jusqu'à ce que la barque s'arrête ; rend sa place */
  const moudre = () => { r.use('treuil'); r.press('use', true); let x = -1; for (let i = 0; i < 20 && obj('barque').pos.x !== x; i++) { x = obj('barque').pos.x; r.wait(1); } r.press('use', false); r.wait(.2); return obj('barque').pos.x; };
  const avancer = () => { moudre(); r.use('taquet'); r.wait(2); return moudre(); };
  /** le manteau et le chapeau, debout devant le grand mur, la lanterne derrière */
  const dresser = () => { r.use('manteau'); r.wait(1); expect(r.pick('grand_manteau')).toBe(true); expect(r.pick('chapeau')).toBe(true); expect(r.place('grand_manteau', 744, 252)).not.toBeNull(); expect(r.place('chapeau', 744, 252)).not.toBeNull(); r.stow(); r.walkTo(742, 291); w.player.facing = 'n'; r.wait(.4); };
  const sortir = () => { r.walkTo(470, 236); r.walkTo(470, 180); r.walkTo(661, 128); r.wait(3); };
  return { w, r, v, log, saves, gone, input, signe, loin, obj, lampe, moudre, avancer, dresser, sortir };
}

describe('la cour', { timeout: 120_000 }, () => {
  it('se traverse de la ruelle à l\'arche, souvenirs compris', () => {
    const c = start('start'), { w, r, v } = c; expect(v.pos.x).toBeGreaterThan(200);
    r.walkTo(162, 232, { veiled: true }); r.press('veil', true); expect(r.until(() => v.pos.x < 110, 60)).toBe(true); r.press('veil', false); r.walkTo(424, 262); expect(w.inSnuff).toBe(false); expect(w.checkpointId).toBe('cour');
    c.loin(); expect(r.echo(60)).toBe(true); expect(w.flags.cour_E1).toBe(1); c.loin(); r.walkTo(226, 264); expect(r.echo(60)).toBe(true); expect(w.flags.cour_E2).toBe(1); r.wait(2); expect(c.lampe()).toBeGreaterThan(.8); expect(w.puppets.get('vieille')!.alpha).toBe(1); expect(w.ambience.sunColor).toEqual(w.room.ambience.sunColor);
    c.loin(); expect(c.moudre()).toBe(630); expect(c.moudre()).toBe(630); expect(r.use('taquet')).toBe(true); r.wait(2); expect(c.moudre()).toBe(470); expect(w.checkpointId).toBe('barque');
    r.walkTo(488, 246); c.signe(); expect(w.player.frozen).toBe(false); // on ne répond pas à quelqu'un qu'elle ne voit pas
    expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); c.signe(); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 70)).toBe(true);
    expect(w.flags.cour).toBe(1); expect(w.grace).toBeCloseTo(.3); expect(c.lampe()).toBeLessThan(.02); expect(w.room.screens.some(s => s.id === 'grand_drap')).toBe(false); expect(w.puppets.has('lui')).toBe(false); expect(w.checkpointId).toBe('quai');
    c.sortir(); expect(c.gone).toEqual(['arche']); expect(w.player.bag).toEqual(SAC);
  });

  it('se laisse tromper, la barque en place ou non', () => {
    const a = start('cour'); a.loin(); a.dresser(); a.signe(); expect(a.w.player.frozen).toBe(true); expect(a.r.until(() => !a.w.player.frozen, 60)).toBe(true);
    expect(a.w.flags.cour).toBeUndefined(); expect(a.w.flags.cour_lampe).toBe(-1); expect(a.w.puppets.has('vieille')).toBe(false); expect(a.w.grace).toBeCloseTo(-.3); expect(a.w.checkpointId).toBe('cour');
    expect(a.avancer()).toBe(470); expect(a.r.until(() => a.w.flags.cour === -1, 60)).toBe(true); expect(a.r.until(() => !a.w.player.frozen, 30)).toBe(true); expect(a.w.grace).toBeCloseTo(-.3); a.sortir(); expect(a.gone).toEqual(['arche']);
    const b = start('barque'); b.loin(); b.dresser(); b.signe(); expect(b.r.until(() => b.w.flags.cour === -1, 90)).toBe(true); expect(b.r.until(() => !b.w.player.frozen, 30)).toBe(true); b.sortir(); expect(b.gone).toEqual(['arche']); expect(b.w.player.bag).toEqual(SAC);
  });

  it('ne se contente pas d\'un manteau', () => {
    const c = start('barque'), { r } = c; c.loin(); r.use('manteau'); r.wait(1); r.pick('grand_manteau'); r.pick('chapeau'); r.place('grand_manteau', 744, 252); r.stow(); r.walkTo(742, 291); r.wait(.4); c.signe(); expect(c.w.player.frozen).toBe(false);
    r.pick('grand_manteau'); expect(r.use('corde')).toBe(true); r.wait(.5); expect(c.w.player.bag).not.toContain('grand_manteau'); // on peut toujours le rependre
    expect(r.use('corde')).toBe(true); r.walkTo(572, 262); r.wait(.6); c.signe(); expect(c.w.player.frozen).toBe(true);
  });

  it('frappe trois fois derrière nous pendant qu\'on tient la corde', () => {
    const { w, r, log, loin } = start('barque'); loin(); r.use('corde'); r.walkTo(572, 262); r.wait(9); expect(w.flags.dos_cour).toBeDefined(); expect(log.filter(l => l.includes('knock')).length).toBeGreaterThan(0);
  });

  it('rend tout ce qu\'un souvenir a pris, même quitté en route', () => {
    const c = start('cour', [], { cour_E1: 1 }), { w, r } = c; c.loin(); r.walkTo(226, 264); r.ring(); r.wait(6); expect(w.inEcho).toBe(true); w.cancelEcho(); r.wait(3);
    expect(w.puppets.has('echo_enfant')).toBe(false); expect(w.puppets.get('vieille')!.alpha).toBe(1); expect(w.ambience.sunColor).toEqual(w.room.ambience.sunColor); expect(w.flags.cour_E2).toBeUndefined(); expect(w.camera.focus).toBeNull();
  });

  it('ne laisse rien prendre ni casser pendant un souvenir', () => {
    for (const [x, y, id] of [[424, 262, 'E1'], [226, 264, 'E2']] as const) {
      const c = start('cour', [], { cour_vue: 1, cour_E1: 1 }), { w, r } = c; c.loin(); r.walkTo(x, y); r.wait(9); const avant = [w.extraSprites.length, w.objects.length, w.lights.length, c.obj('barque').pos.x]; r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(2);
      for (const [a, b] of [[641, 284], [652, 248], [490, 246], [462, 246]] as const) { r.walkTo(a, b, { seconds: 8 }); w.player.facing = 'n'; for (let i = 0; i < 4; i++) { r.tap('use'); r.wait(.4); } expect(w.hotspots.some(h => h.enabled), id).toBe(false); expect(w.inEcho).toBe(true); if (id === 'E2') break; }
      expect(r.until(() => !w.inEcho, 70)).toBe(true); r.wait(8); expect(w.flags.cour_barricade).toBeUndefined(); expect([w.extraSprites.length, w.objects.length, w.lights.length, c.obj('barque').pos.x], id).toEqual(avant); expect(w.player.frozen).toBe(false); expect(w.hotspots.every(h => h.enabled || h.id === 'valet')).toBe(true); expect(c.obj('manteau_linge')).toBeDefined();
    }
  });

  it('répond au moindre tour de manivelle, et tremble chaque fois que la barque bute', () => {
    const c = start('cour'), { w, r, log } = c; c.loin(); const x = () => c.obj('barque').pos.x, x0 = x(); r.use('treuil'); r.wait(1); expect(x0 - x()).toBeGreaterThan(2); expect(x0 - x()).toBeLessThan(9); expect(w.player.anim).toBeNull();
    expect(c.moudre()).toBe(630); for (let i = 0; i < 2; i++) { r.wait(2.5); const n = log.filter(l => l.includes('beam')).length; r.use('treuil'); r.wait(.6); expect(log.filter(l => l.includes('beam')).length).toBe(n + 1); expect(x()).toBe(630); }
  });

  it('voit la vieille dame réagir à mesure que ça ressemble, sans jamais prendre un à-peu-près pour lui', () => {
    const essai = (pose: (c: ReturnType<typeof start>) => void) => { const c = start('cour', ['grand_manteau', 'chapeau']); c.loin(); pose(c); const e = c.w.puppets.get('vieille')!, x0 = 309, vu = new Set<string>(); let pres = 0, retour = 9; for (let i = 0; i < 40; i++) { c.r.wait(.25); vu.add(e.anim); pres = Math.max(pres, e.x - x0); if (pres > 3) retour = Math.min(retour, e.x - x0); } c.signe(); expect(c.w.player.frozen).toBe(false); expect(vu).not.toContain('leve_lampe_deux'); return { vu, pres, retour }; };
    const poser = (l: [ItemId, number, number][], lx: number, ly: number) => (c: ReturnType<typeof start>) => { for (const [m, x, y] of l) c.r.place(m, x, y); c.r.stow(); c.r.putLantern(lx, ly); c.r.walkTo(lx - 40, ly - 2, { near: 4 }); };
    const manteau = essai(poser([['grand_manteau', 566, 234]], 566, 276)); expect(manteau.vu).toContain('se_redresse'); expect(manteau.vu).not.toContain('main_en_visiere');
    const deux = essai(poser([['grand_manteau', 566, 234], ['chapeau', 566, 236]], 566, 276)); expect(deux.vu).toContain('main_en_visiere'); expect(deux.pres).toBeGreaterThan(3); expect(manteau.pres).toBeLessThan(2.5); expect(deux.retour).toBeLessThan(2.5);
  });

  it('reprend à chaque point, dans l\'état où on l\'a laissé', () => {
    for (const cour of [1, -1]) { const c = start('quai', [], { cour }); expect(c.r.state().solids).toEqual(['coque']); expect(c.w.puppets.has('vieille')).toBe(cour === 1); expect(c.w.hotspots.some(h => h.enabled)).toBe(false); c.sortir(); expect(c.gone).toEqual(['arche']); }
    const s = start('cour', ['grand_manteau', 'chapeau']); expect(s.w.objects.some(o => o.model === 'grand_manteau')).toBe(false); expect(s.r.use('corde')).toBe(true); s.r.wait(.4); expect(s.obj('manteau_linge').pos.z).toBeGreaterThan(20);
    const t = start('barque', [], { cour_lampe: -1 }); expect(t.r.until(() => t.w.flags.cour === -1, 60)).toBe(true); // elle était déjà partie quand on a quitté le jeu
    const neuf = start('start', [], { cour: 1, cour_barque: 1, cour_barricade: 1, cour_lampe: -1, cour_vue: 1 }); expect(neuf.obj('barque').pos.x).toBe(664); expect(neuf.lampe()).toBeGreaterThan(.8);
  });
});
