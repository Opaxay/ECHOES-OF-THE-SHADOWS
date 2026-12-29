/** Les lampes à pied : jouées par les vraies touches. */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/types';
import { FIXED } from '../src/input/bindings';
import type { Lamp } from '../src/levels/api';
import type { GameWorld } from '../src/world/index';
import { bodies, play, watcher } from './world.kit';

const ramp = (o: Partial<Lamp> = {}): Lamp => ({ id: 'a', pos: { x: 160, y: 190, z: 0 }, carried: false, lit: true, notch: 0, ...o });
const light = (w: GameWorld, id = 'lampe:a') => w.collectLights(false).find(l => l.id === id);
const model = (w: GameWorld) => w.objects.find(o => o.model.startsWith('lampe_rampe'));
const LARGE = { x: 24, y: 0, w: 220, h: 90 };

describe('prendre et poser', () => {
  it('la main pleine pose, la main vide prend celle qu\'il a devant lui', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); } });
    expect(light(w)!.pos).toMatchObject({ x: 160, y: 190, z: 14 }); r.walkTo(150, 196); r.tap('lantern'); r.wait(.4);
    expect(w.lantern.carried).toBe(false); expect(w.lampes.held).toBeNull(); expect(w.bare).toBe(false);
    // les deux au sol : il se tourne vers l'une, puis vers l'autre
    expect(r.takeLamp('a')).toBe(true); expect(w.player.hasLantern).toBe(false); expect(w.lamps[0]!.carried).toBe(true); expect(model(w)).toBeUndefined();
    r.walkTo(120, 240); expect(light(w)!.pos.x).toBeCloseTo(w.player.pos.x + w.hero.hand.x, 0); expect(w.canKindle).toBe(true);
    r.tap('lantern'); r.wait(.4); expect(w.lampes.held).toBeNull(); expect(model(w)?.pos.x).toBeCloseTo(w.lamps[0]!.pos.x, 0);
    expect(r.takeLantern()).toBe(true); expect(w.lamps[0]!.carried).toBe(false); expect(w.player.hasLantern).toBe(true);
  });
  it('jamais deux flammes dans la main, quoi qu\'on presse', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp(), ramp({ id: 'b', pos: { x: 130, y: 200, z: 0 } })); } }); r.walkTo(146, 206);
    for (const k of ['lantern', 'use', 'use', 'lantern', 'lantern', 'use', 'raise', 'lantern', 'use', 'lantern', 'lantern'] as const) { r.tap(k); r.wait(.5); expect(+(w.player.hasLantern && w.lantern.carried) + w.lamps.filter(l => l.carried).length).toBeLessThan(2); }
    const spots = [w.lantern, ...w.lamps].filter(l => !l.carried).map(l => l.pos); for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(6);
  });
  it('la hauteur se règle aux touches qui tournent, sans tourner l\'objet qu\'il montre', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); q.addObject('chaise', { x: 120, y: 220, z: 0 }); } });
    expect(r.notch('a', 2)).toBe(true); expect(light(w)!.pos.z).toBeCloseTo(62, 0); expect(model(w)!.model).toBe('lampe_rampe_haut'); expect(r.notch('a', 1)).toBe(true); expect(light(w)!.pos.z).toBeCloseTo(38, 0);
    expect(r.orient('chaise', 3)).toBe(true); expect(w.lamps[0]!.notch).toBe(1);
    r.putLantern(150, 220); expect(r.takeLamp('a')).toBe(true); r.wait(.5); expect(light(w)!.pos.z).toBeCloseTo(42, 0); r.putLamp(200, 230); r.wait(.5); expect(light(w)!.pos.z).toBeCloseTo(38, 0);
  });
  it('en main, la molette la règle aussi, et chaque cran s\'entend ; il n\'en appelle personne', () => {
    let calls = 0; const { world: w, robot: r, log } = play({ init: q => { q.lamps.push(ramp({ notch: 1 })); }, level: { onSignal: () => { calls++; } } }); r.putLantern(230, 230); r.takeLamp('a'); r.walkTo(120, 240); log.length = 0;
    for (const [k, n, son] of [['rotL', 2, 'item_rotate'], ['rotL', 2, 'item_refuse'], ['rotR', 1, 'item_rotate'], ['rotR', 0, 'item_rotate'], ['rotR', 0, 'item_refuse']] as const) { log.length = 0; r.tap(k); r.wait(.4); expect(w.lamps[0]!.notch).toBe(n); expect(log, `${k} vers ${n}`).toContain(son); expect(w.lamps[0]!.carried).toBe(true); }
    expect(light(w)!.pos.z).toBeCloseTo(18, 0); r.cran(true); r.cran(true); r.wait(.2); r.cran(false); r.cran(false); r.wait(.8); expect(calls).toBe(0);
  });
  it('la molette vers le haut monte la flamme, vers le bas la descend, posée ou en main ; à la manette, RB monte et LB descend', () => {
    for (const main of [false, true]) for (const pad of [false, true]) {
      const { world: w, robot: r, input } = play({ init: q => { q.lamps.push(ramp({ notch: 1 })); } }), haut = pad ? 'Pad5' : 'WheelUp', bas = pad ? 'Pad4' : 'WheelDown', geste = (c: string) => (Object.keys(input.bindings) as Action[]).find(a => [...input.bindings[a], ...(FIXED[a] ?? [])].includes(c))!;
      if (main) { r.putLantern(230, 230); r.takeLamp('a'); } else { r.walkTo(150, 196); r.aim(160, 190, 20); r.step(3); expect(w.hand.target).toEqual({ kind: 'lamp', id: 'a' }); } if (pad) w.input.device = 'pad'; const z = light(w)!.pos.z;
      r.tap(geste(haut)); r.wait(.5); expect(light(w)!.pos.z, `${haut}, main ${main}`).toBeGreaterThan(z + 10); r.tap(geste(bas)); r.tap(geste(bas)); r.wait(.6); expect(light(w)!.pos.z, `${bas}, main ${main}`).toBeLessThan(z - 10);
    }
  });
  it('côte à côte et rien de montré, la touche et le clic prennent la nôtre ; montrée du doigt, ou nous dans le dos, c\'est l\'autre', { timeout: 30_000 }, () => {
    // (joueur 5353, coup 53 ; 5352, coups 10 à 16)
    for (const geste of ['lantern', 'use'] as const) for (const [dx, dy] of [[16, 0], [-16, 0], [6, 18], [12, -12]] as const) {
      const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ pos: { x: 160, y: 220, z: 0 } })); } }); r.putLantern(160 + dx, 220 + dy); r.walkTo(160 - dx * .6, 230); r.walkTo(162 - dx * .6, 229); expect(w.lamp.near && w.lampes.all[0]!.near).toBe(true); r.tap(geste); r.wait(.5); expect([w.lantern.carried, w.lamps[0]!.carried], `${geste} ${dx},${dy}`).toEqual([true, false]);
    }
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ pos: { x: 160, y: 220, z: 0 } })); } }); r.putLantern(180, 222); r.walkTo(168, 236); r.aim(160, 220, 8); r.step(3); r.tap('lantern'); r.wait(.5); expect(w.lamps[0]!.carried).toBe(true);
    const b = play({ init: q => { q.lamps.push(ramp({ pos: { x: 160, y: 220, z: 0 } })); } }); b.robot.putLantern(140, 220); b.robot.walkTo(148, 220); b.robot.walkTo(152, 221); expect(b.world.player.facing).toBe('e'); b.robot.tap('lantern'); b.robot.wait(.5); expect(b.world.lamps[0]!.carried, 'dans le dos').toBe(true);
  });
  it('notre lanterne ne se perd jamais derrière une lampe à pied', () => {
    const cachee = (w: GameWorld) => { const l = w.lantern.pos, a = w.lamps[0]!.pos; return Math.abs(l.x - a.x) < 7 && a.y >= l.y && a.y < l.y + 20; };
    for (const dy of [-4, -9, -14]) { const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ pos: { x: 160, y: 220, z: 0 } })); } }); r.walkTo(156, 220 + dy); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried).toBe(false); expect(cachee(w), `${dy}`).toBe(false); }
    for (const clic of [false, true]) { const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ pos: { x: 220, y: 230, z: 0 } })); } }); r.putLantern(160, 210); r.takeLamp('a'); r.walkTo(156, 226); if (clic) { r.aim(160, 222); r.step(3); } r.tap(clic ? 'use' : 'lantern'); r.wait(.5); expect(w.lamps[0]!.carried).toBe(false); expect(cachee(w), clic ? 'au clic' : 'à la touche').toBe(false); }
  });
  it('en main, un clic la pose là où l\'on montre, un fantôme le dit avant ; ce qu\'on touche en plein passe d\'abord', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ notch: 2 })); q.addObject('mannequin', { x: 150, y: 250, z: 0 }); } }), l = w.lamps[0]!; r.putLantern(230, 230); r.takeLamp('a'); r.walkTo(120, 230);
    r.aim(90, 210); r.step(3); expect(w.hand.ghost).toMatchObject({ x: 90, y: 210, z: 0, ok: true }); expect(w.hand.target).toBeNull(); expect(w.hand.held()).toBeNull(); expect(w.objects.filter(o => o.model !== 'mannequin')).toEqual([]);
    r.tap('use'); r.wait(.5); expect(l.carried).toBe(false); expect(l.pos).toMatchObject({ x: 90, y: 210, z: 0 }); expect(l.notch).toBe(2); expect(light(w)!.pos).toMatchObject({ x: 90, y: 210 });
    // reprise du même clic, reposée tout contre le pantin sans qu'il parte dans le sac
    r.tap('use'); r.wait(.5); expect(l.carried).toBe(true); r.aim(150, 268); r.step(3); expect(w.hand.ghost?.ok).toBe(true); r.tap('use'); r.wait(.5); expect(l.carried).toBe(false); expect(w.objects.some(o => o.model === 'mannequin')).toBe(true);
    // le pantin montré en plein : la lisière est sur lui, le fantôme se tait
    r.takeLamp('a'); r.walkTo(130, 236); r.aim(150, 250, 40); r.step(3); expect(w.hand.ghost).toBeNull(); expect(w.hand.target?.kind).toBe('object');
  });
  it('en main et sans rien montrer, « use » la pose sous la main : au clavier et à la manette aussi', () => { const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); } }); r.putLantern(230, 230); r.takeLamp('a'); r.walkTo(110, 240); w.input.injectAim(null); r.wait(5); r.tap('use'); r.wait(.5); expect(w.lamps[0]!.carried).toBe(false); expect(Math.hypot(w.lamps[0]!.pos.x - w.player.pos.x, w.lamps[0]!.pos.y - w.player.pos.y)).toBeLessThan(58); });
  it('posée où l\'on veut, à une main près', () => { const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); } }); r.putLantern(230, 230); r.takeLamp('a'); expect(r.putLamp(120, 240)).toBeLessThan(4); expect(w.lamps[0]!.pos.z).toBe(0); });
  it('un objet se pose quand la main est libre, pas dans la main qui tient', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); q.player.bag[0] = 'chaise'; } }); r.putLantern(230, 230); r.tap('slot1'); expect(w.hand.ghost).not.toBeNull(); expect(w.hand.item).toBe('chaise'); r.stow(); r.takeLamp('a'); r.tap('slot1'); r.step(3); expect(w.hand.held()).toBeNull();
  });
  it('pas de lampe : rien ne change', () => { const { world: w } = play(); expect(w.flames).toEqual([w.lamp]); expect(w.inHand).toBe(w.lamp); expect(w.objects).toEqual([]); });
  it('les vrais corps : jamais la lanterne peinte dans la main qui porte la lampe', () => {
    const { world: w, robot: r } = play({ chars: bodies(), init: q => { q.lamps.push(ramp()); } }); r.putLantern(230, 230); r.takeLamp('a'); const seen = new Set<string>(), step = () => { r.step(); seen.add(w.hero.clip); };
    r.press('raise', true); for (let i = 0; i < 40; i++) step(); r.press('raise', false); r.press('veil', true); for (let i = 0; i < 40; i++) step(); r.press('veil', false); r.press('bell', true); step(); r.press('bell', false); for (let i = 0; i < 60; i++) step(); r.press('lantern', true); step(); r.press('lantern', false); for (let i = 0; i < 40; i++) step();
    expect([...seen].filter(c => /_l_/.test(c))).toEqual([]);
  });
});

describe('ce qu\'une flamme fait, celle-ci le fait', () => {
  it('levée deux fois, elle appelle', () => { let calls = 0; const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); }, level: { onSignal: () => { calls++; } } }); r.putLantern(230, 230); r.takeLamp('a'); r.wait(.5); r.tap('raise'); r.wait(.9); r.tap('raise'); r.wait(1); expect(calls).toBe(1); expect(w.lampes.held!.raise).toBeLessThan(.2); });
  it('voilée elle baisse, et elle allume un feu', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); q.braziers.push({ id: 'f', pos: { x: 120, y: 240 }, lit: false, radius: 90 }); } }); r.putLantern(230, 230); r.takeLamp('a'); r.press('veil', true); r.wait(.8); expect(light(w)!.intensity).toBeLessThan(.2); r.press('veil', false); r.wait(.8); expect(r.kindle('f')).toBe(true);
  });
  it('un veilleur la vise et l\'éteint', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp({ pos: { x: 236, y: 200, z: 0 } })); q.watchers.push(watcher({ pos: { x: 236, y: 262 }, path: [{ x: 236, y: 262 }] })); } }); r.press('veil', true); r.until(() => !w.lamps[0]!.lit, 14); r.press('veil', false); r.wait(.5); expect(w.lamps[0]!.lit).toBe(false); expect(light(w)).toBeUndefined();
  });
  it('capturé, tout est revenu à sa place : la lampe au sol, la lanterne à la main, allumées', () => {
    const { world: w, robot: r } = play({ init: q => { q.lamps.push(ramp()); } }); r.putLantern(230, 230); r.takeLamp('a'); w.watchers.push(watcher({ pos: { x: w.player.pos.x + 60, y: w.player.pos.y }, path: [{ x: w.player.pos.x + 60, y: w.player.pos.y }] })); expect(r.until(() => w.inSnuff, 14)).toBe(true); w.watchers.length = 0; r.until(() => !w.inSnuff, 14); r.wait(.5);
    expect(w.lampes.held).toBeNull(); expect(w.lampes.get('a')!.state).toMatchObject({ lit: true, carried: false, pos: { x: 160, y: 190, z: 0 } }); expect(w.player.hasLantern).toBe(true); expect(w.lamp.power).toBeGreaterThan(.5);
  });
});

describe('l\'image que deux lampes composent', () => {
  // mur en y = 100 : le pantin à 36 px, la rampe haute derrière lui, la lanterne plus loin
  const scene = (w: GameWorld) => w.findScene('sur_les_epaules', 'mur', LARGE);
  it('jouée au sol, de ses mains ; une seule lampe ne suffit pas', () => {
    const { world: w, robot: r } = play({ init: q => { q.addObject('mannequin', { x: 130, y: 136, z: 0 }); q.lamps.push(ramp({ pos: { x: 130, y: 166, z: 0 }, radius: 240 })); q.room.reach = 240; } });
    const see = () => { let m = scene(w); r.until(() => { m = scene(w); return m !== null; }, .5); return m; };
    // un peu loin : ce mur-ci n'a que 90 px, et sa plume ne doit pas toucher le bord
    r.walkTo(150, 243); r.putLantern(130, 222); expect(see()).toBeNull(); expect(r.notch('a', 2)).toBe(true); const m = see(); expect(m?.a.lamp).toBe('lampe:a'); expect(m?.b.lamp).toBe('lanterne'); expect(m!.a.h).toBeGreaterThan(m!.b.h);
    expect(r.notch('a', 1)).toBe(true); expect(see()).toBeNull();
  });
});

// l'interface tait un geste déjà fait : elle l'apprend par onDid
it('les touches se montrent à leur première utilité, et s\'apprennent sous leur propre nom', () => {
  const asked: string[] = [], did: string[] = [], { world: w, robot: r } = play({ onHint: id => { asked.push(id); }, onDid: id => { did.push(id); }, init: q => { q.lamps.push(ramp()); } });
  r.putLantern(230, 230); r.takeLamp('a'); r.walkTo(120, 240); asked.length = 0; r.wait(1); expect(asked, 'en main aussi').toContain('notch'); expect(did).not.toContain('notch'); r.putLamp(160, 190); r.takeLantern(); asked.length = 0;
  r.walkTo(150, 196); r.wait(2); expect(asked).toContain('notch'); expect(did).not.toContain('notch'); r.notch('a', 1); expect(did).toContain('notch'); expect(asked).not.toContain('helmet');
  w.lamps.length = 0; w.player.hasLantern = false; w.lantern.carried = true; w.player.hasHelmet = true; r.wait(2); expect(asked).toContain('helmet'); expect(did).not.toContain('helmet'); r.helmet(true); expect(did).toContain('helmet'); asked.length = 0; r.wait(2); expect(asked).not.toContain('helmet');
});
