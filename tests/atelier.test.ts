/** L'atelier, joué par de vraies entrées : qui se presse, qui s'en va, qui reste dix minutes. On ne peut pas y rester bloqué, et rien n'y est compté contre personne. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { ItemId, SfxOpts } from '../src/core/types';
import { createInput } from '../src/input/input';
import atelier from '../src/levels/atelier';
import { ATELIER, PLAN as P } from '../src/levels/atelier.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point = 'start', o: { bag?: ItemId[]; flags?: Record<string, number> } = {}) {
  const sons: string[] = [], boucles = new Map<string, SfxOpts>(), gone: string[] = [], points: string[] = [], silences: (number | null)[] = [], input = createInput();
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push(id); }, hush: (h: { depth?: number } | null) => { silences.push(h ? h.depth ?? 1 : null); }, loop: (k: string, _: string, q: SfxOpts | null) => { if (q) boucles.set(k, q); else boucles.delete(k); } };
  const w = createWorld({ audio, input, models: MODELS, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onSave: d => { points.push(d.checkpoint); } });
  const bag = [0, 1, 2, 3].map(i => o.bag?.[i] ?? null); w.enter(atelier(), point, { bag, grace: .2, flags: { ...o.flags }, journal: [], playSeconds: 0, traces: {} } as never);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.step(2);
  const elle = () => w.puppets.get('petite'), lampe = () => w.allLights().find(l => l.id === 'ronde:lui'), but = (id: string) => w.hotspots.find(h => h.id === id)!;
  /** s'approche du lit et prend la main ; on la garde tant qu'on n'appelle pas `lacher` */
  const prendre = () => { r.stow(); r.walkTo(232, 200); r.approach(but('main').x, but('main').y, 20); r.aim(but('main').x, but('main').y); r.press('use', true); expect(r.until(() => !!w.holding, 2)).toBe(true); }, lacher = () => { r.press('use', false); r.step(2); };
  const sortir = () => { r.stow(); r.walkTo(P.porte.x, 172); expect(r.use('porte')).toBe(true); return r.until(() => gone.length > 0, 8); };
  return { w, r, input, sons, boucles, gone, points, silences, elle, lampe, but, prendre, lacher, sortir, sac: () => w.player.bag.filter(b => b) };
}

describe('l\'atelier', { timeout: 60_000 }, () => {
  it('qui se presse : la porte est prise, tirer n\'y change rien ; quelques secondes de main suffisent', () => {
    const p = start('start', { bag: ['pierre' as ItemId] }), { w, r } = p; expect(p.sac()).toEqual([]); r.wait(1); expect(p.but('porte').enabled).toBe(false); expect(r.pick('grand_cerfvolant')).toBe(false);
    r.walkTo(150, 192); for (let i = 0; i < 3; i++) { expect(r.use('cerf')).toBe(true); r.wait(.5); } expect(p.sons.filter(s => s === 'rope')).toHaveLength(3); expect(w.flags.derniere).toBeUndefined(); expect(p.but('porte').enabled).toBe(false);
    p.prendre(); r.wait(5.5); expect(w.flags.derniere).toBe(1); expect(p.elle()!.anim).toBe('tient'); p.lacher(); expect(p.elle()!.anim).toBe('lachee'); r.wait(1);
    expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(2); expect(p.sac().sort()).toEqual(['bobine', 'grand_cerfvolant']); expect(p.sortir()).toBe(true); expect(p.gone).toEqual(['porte:start']); expect(w.flags.derniere).toBe(1); expect(w.grace).toBeCloseTo(.2);
  });
  it('un appui bref ne casse rien et n\'enlève rien : sa main cherche, puis on revient', () => {
    const p = start(), { w, r } = p; r.walkTo(232, 200); for (let i = 0; i < 4; i++) { expect(r.use('main')).toBe(true); r.wait(2); expect(['cede', 'fait_semblant']).toContain(p.elle()!.anim); expect(w.player.frozen).toBe(false); }
    expect(w.flags.derniere).toBeUndefined(); p.prendre(); r.wait(5); expect(w.flags.derniere).toBe(1); p.lacher(); p.prendre(); r.wait(4); expect(p.elle()!.anim).toBe('tient');
  });
  it('un appui bref : sa main ne se retire pas aussitôt, elle s\'avance encore vers nous, puis renonce', () => {
    const p = start(), { w, r } = p, geste = () => p.elle()!.animTime; r.walkTo(270, 184); expect(r.use('main')).toBe(true); expect(r.until(() => w.player.anim === 'chevet', 3)).toBe(true); expect(r.until(() => w.player.anim !== 'chevet', 3)).toBe(true); const a = geste(); expect(a).toBeGreaterThan(.9);
    r.wait(.3); expect(geste()).toBeCloseTo(a, 1); r.wait(1); expect(geste()).toBeGreaterThan(a + .3); expect(w.flags.derniere).toBeUndefined(); r.wait(1); expect(geste()).toBeGreaterThan(a + .3); r.wait(3.5); expect(p.elle()!.anim).toBe('fait_semblant'); expect(w.flags.derniere).toBeUndefined();
  });
  it('la main tenue : le cerf-volant descend cran après cran, le souffle change ; lâchée trop tôt, tout remonte ; reprise en route, on repart de là', () => {
    const p = start(), { w, r } = p, z = () => w.objects.find(o => o.model === 'grand_cerfvolant')!.pos.z, haut = z(); p.prendre(); r.until(() => p.elle()!.anim === 'cede', 2); const vus = [z()], air = [p.boucles.get('souffle')!.rate!]; for (let i = 0; i < 3; i++) { r.wait(.9); vus.push(z()); air.push(p.boucles.get('souffle')!.rate!); }
    for (let i = 1; i < 4; i++) { expect(vus[i]!).toBeLessThan(vus[i - 1]! - 2); expect(air[i]!).toBeLessThan(air[i - 1]!); } expect(p.sons.filter(x => x === 'rope')).toHaveLength(3); expect(w.flags.derniere).toBeUndefined();
    p.lacher(); r.wait(1); const milieu = z(); expect(milieu).toBeGreaterThan(vus[3]! + 3); expect(milieu).toBeLessThan(haut - 2); r.wait(3); expect(z()).toBeCloseTo(haut, 0); expect(p.elle()!.anim).toBe('fait_semblant'); expect(p.sons.filter(x => x === 'rope')).toHaveLength(6);
    p.prendre(); r.wait(2.2); p.lacher(); r.wait(.4); r.press('use', true); r.wait(2.3); expect(w.flags.derniere).toBe(1); r.wait(1); expect(z()).toBe(0);
  });
  it('son ombre bien nette sur le mur, et rien d\'autre : il se met de profil et elle se referme ; ailleurs, il ne bouge pas', () => {
    const p = start(), { w, r } = p, yaw = () => w.objects.find(o => o.model === 'grand_cerfvolant')!.yaw; r.walkTo(230, 214); expect(r.until(() => yaw() !== 0, 6)).toBe(false); r.walkTo(150, 210, { near: 2 }); expect(r.until(() => yaw() === 4, 6)).toBe(true); expect(w.findShape('cerf_volant', 'chevet', { x: 90, y: 0, w: 120, h: 112 })).toBeNull();
    expect(r.until(() => yaw() === 0, 6)).toBe(true); expect(w.flags.derniere).toBeUndefined(); r.walkTo(232, 214); p.prendre(); r.wait(5); expect(w.flags.derniere).toBe(1);
  });
  it('la bobine ramassée rentre toute seule au sac : rien ne semble encore traîner', () => { const p = start('main'), { w, r } = p; expect(r.pick('bobine')).toBe(true); r.wait(1); expect(w.hand.item).toBeNull(); expect(p.sac()).toEqual(['bobine']); expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(2); expect(p.sac()).toHaveLength(2); expect(p.sortir()).toBe(true); });
  it('d\'où que l\'on vienne au bord du lit, un même appui : on vient s\'agenouiller ; bouger en chemin suffit à renoncer', () => {
    for (const [x, y] of [[214, 200], [223, 200], [250, 204], [262, 184], [292, 192]] as const) {
      const p = start(), { w, r, input } = p; r.walkTo(x, y, { near: 2 }); input.injectAim(null); r.wait(.5); r.tap('use'); expect(r.until(() => p.elle()!.anim === 'cede', 1.6), `${x},${y}`).toBe(true); expect(Math.hypot(w.player.pos.x - P.genoux.x, w.player.pos.y - P.genoux.y)).toBeLessThan(3.1); r.wait(2.4); expect(w.player.anim).toBeNull();
    }
    const p = start(), { w, r, input } = p; r.walkTo(222, 204, { near: 2 }); expect(r.use('main')).toBe(true); r.wait(.4); input.injectMove({ x: -1, y: 0 }); r.wait(.8); input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.x).toBeLessThan(222); expect(w.player.anim).toBeNull(); expect(p.elle()!.anim).toBe('fait_semblant');
  });
  it('sa lampe s\'en va, la nôtre se cache : elle ouvre les yeux. On revient : elle dort', () => {
    const p = start(), { w, r } = p; r.walkTo(420, 226); r.press('veil', true); expect(r.until(() => p.elle()!.anim === 'ouvre_yeux', 30)).toBe(true); expect(r.until(() => p.elle()!.anim === 'ferme_yeux', 30)).toBe(true);
    expect(r.until(() => p.elle()!.anim === 'regarde', 30)).toBe(true); r.press('veil', false); r.walkTo(290, 196); r.wait(1); expect(['ferme_yeux', 'fait_semblant']).toContain(p.elle()!.anim); expect(w.flags.derniere).toBeUndefined();
  });
  it('on frappe une fois, qu\'on tienne sa main ou qu\'on l\'ait lâchée', () => {
    const a = start(); a.prendre(); a.r.wait(16); expect(a.sons.filter(s => s === 'knock')).toHaveLength(1); expect(a.w.flags.dos_camp).toBeTruthy();
    const b = start(); b.prendre(); b.r.wait(4.2); b.lacher(); expect(b.r.pick('grand_cerfvolant')).toBe(true); b.r.walkTo(200, 180); b.r.wait(16); expect(b.sons.filter(s => s === 'knock')).toHaveLength(1);
  });
  it('qui reste : elle s\'endort, tout se tait, il peut rentrer ; elle appelle, il revient s\'asseoir', () => {
    const p = start(), { w, r } = p; p.prendre(); expect(r.until(() => w.flags.derniere === 2, 90)).toBe(true); expect(p.points).toEqual(['main', 'sommeil']); expect(p.elle()!.anim).toBe('dort'); r.step(2); expect(p.silences.at(-1)).toBe(1); expect(p.boucles.has('souffle')).toBe(false);
    const n = p.sons.length; r.wait(6); expect(p.sons.slice(n).filter(s => s === 'spoon' || s === 'child_two')).toEqual([]); r.wait(3); expect(p.silences.at(-1)).toBeNull();
    expect(r.until(() => p.sons.includes('child_two'), 20)).toBe(true); expect(p.lampe()!.pos.x).toBeLessThan(70); expect(r.until(() => p.lampe()!.pos.x > 240, 20)).toBe(true); p.lacher(); expect(p.elle()!.anim).toBe('dort_lachee'); r.wait(20); expect(p.lampe()!.pos.x).toBeGreaterThan(240); expect(w.grace).toBeCloseTo(.2);
    expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(2); expect(p.sortir()).toBe(true);
  });
  it('on lâche au milieu, longtemps, puis on reprend : ce qui était gagné l\'est resté', () => {
    const p = start(), { w, r } = p; p.prendre(); r.wait(34); expect(p.elle()!.anim).toBe('s_endort'); p.lacher(); r.walkTo(400, 226); r.wait(40); expect(w.flags.derniere).toBe(1); p.prendre(); expect(r.until(() => w.flags.derniere === 2, 45)).toBe(true);
  });
  it('dix minutes : il ne reste personne, et la porte s\'ouvre toujours', () => {
    const p = start('sommeil'), { r } = p; r.walkTo(330, 210); r.wait(600); expect(p.elle()).toBeUndefined(); expect(p.lampe()?.intensity ?? 0).toBeLessThan(.05); expect(p.boucles.has('souffle')).toBe(false); expect(p.but('main').enabled).toBe(false);
    expect(r.pick('bobine')).toBe(true); expect(r.pick('grand_cerfvolant')).toBe(true); expect(p.sac()).toHaveLength(2); expect(p.sortir()).toBe(true);
  });
  it('chaque reprise mène dehors, avec ou sans ce qu\'on portait', () => {
    for (const cp of ['main', 'sommeil']) for (const bag of [[], ['bobine'], ['grand_cerfvolant'], ['grand_cerfvolant', 'bobine']] as ItemId[][]) {
      const p = start(cp, { bag, flags: { derniere: cp === 'main' ? 1 : 2 } }); expect(p.w.player.pos).toEqual(ATELIER.spawn[cp]); p.r.wait(.5); if (!bag.includes('grand_cerfvolant')) expect(p.r.pick('grand_cerfvolant')).toBe(true); else if (!bag.includes('bobine')) expect(p.r.pick('bobine')).toBe(true); p.r.wait(2); expect(p.sac().sort()).toEqual(['bobine', 'grand_cerfvolant']); expect(p.sortir()).toBe(true);
    }
  });
  it('le cerf-volant reposé devant la porte la bouche ; on le reprend', () => {
    const p = start('main'), { r } = p; expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(2); r.walkTo(150, 196); expect(r.place('grand_cerfvolant', 150, 172)).not.toBeNull(); r.wait(.2); expect(p.but('porte').enabled).toBe(false); expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(.3); expect(p.sortir()).toBe(true);
  });
  it('le cerf-volant pris, sans rien ranger ni viser : face à la porte, on l\'ouvre', () => {
    const p = start('main'), { w, r, input } = p; expect(r.pick('grand_cerfvolant')).toBe(true); r.wait(2); expect(w.hand.item).toBeNull(); r.walkTo(150, 176, { near: 1 }); input.injectAim(null); input.injectMove({ x: 0, y: -1 }); r.wait(.6); input.injectMove({ x: 0, y: 0 }); r.wait(.4); r.tap('use'); expect(r.until(() => p.gone.length > 0, 8)).toBe(true);
  });
  it('la cloche, le signe, la lanterne posée, n\'importe quand', () => {
    const p = start(), { w, r } = p; r.ring(); r.wait(2); expect(p.elle()!.anim).toMatch(/ferme_yeux|fait_semblant/); r.walkTo(420, 226); r.press('veil', true); expect(r.until(() => p.elle()!.anim === 'regarde', 60)).toBe(true); r.press('veil', false);
    w.level.onSignal?.(w, w.player.pos); expect(['cligne_tient', 'regarde']).toContain(p.elle()!.anim); r.wait(2); expect(r.putLantern(300, 200)).toBeLessThan(12); p.prendre(); r.wait(6); expect(w.flags.derniere).toBe(1); p.lacher(); r.ring(); r.wait(3); expect(w.player.frozen).toBe(false);
  });
  it('« un appui » : il tient sans qu\'on garde la touche, et l\'appui suivant lâche', () => {
    const p = start(), { w, r, input } = p; input.latch = true; r.walkTo(232, 200); expect(r.use('main')).toBe(true); r.wait(8); expect(w.holding?.id).toBe('main'); expect(w.flags.derniere).toBe(1); r.tap('use'); expect(w.holding).toBeNull(); r.wait(1); expect(w.holding).toBeNull(); expect(w.player.anim).toBeNull();
    expect(r.use('main')).toBe(true); r.wait(2); input.injectMove({ x: -1, y: 0 }); r.wait(1); input.injectMove({ x: 0, y: 0 }); expect(w.holding).toBeNull(); expect(w.player.pos.x).toBeLessThan(P.genoux.x - 12);
  });
  it('toucher sa lampe quand il passe : elle s\'arrête, se penche, puis reprend', () => {
    const p = start(), { w, r } = p, q = () => w.rondes[0]!; r.walkTo(130, 214); expect(r.until(() => Math.abs(q().at.x - 130) < 6 && q().power > .9, 60)).toBe(true); const h = q().pos.z; r.aim(q().at.x, q().at.y - 4, 4); r.step(1); r.tap('use'); r.wait(1);
    expect(q().halted).toBe(true); expect(q().pos.z).toBeLessThan(h - 6); expect(w.player.frozen).toBe(false); const x = q().at.x; r.wait(3); expect(q().halted).toBe(false); expect(Math.abs(q().at.x - x)).toBeGreaterThan(20); expect(q().pos.z).toBeCloseTo(h, 0); expect(w.flags.derniere).toBeUndefined();
  });
});
