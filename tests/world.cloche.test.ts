import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { SaveData } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Level, World } from '../src/levels/api';
import { createWorld, type GameWorld } from '../src/world/index';
import { resolveClip } from '../src/world/player';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { OREILLE, reachOf } from '../src/world/son';
import { bodies, play, room, watcher } from './world.kit';

/** Sans lanterne, la petite cloche avec lui : ce qu'un niveau écrit dans init(). */
const nu = (w: GameWorld) => { w.player.hasLantern = false; w.player.hasHelmet = true; };
const hall = { art: { id: 'salle', w: 480, h: 1600, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [], screens: [] };

describe('la petite cloche', () => {
  it('la touche de la lanterne la met et l\'ôte en 0,35 s ; l\'image et le son suivent', () => {
    const ks: number[] = [], input = createInput(), w = createWorld({ audio: { ...quietAudio(), helm: k => { ks.push(k); } }, input, models: MODELS });
    w.enter({ id: 'puits', room: room(), echoes: [], init: q => nu(q as GameWorld), update: () => {} }, 'start'); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(2); ks.length = 0; expect(w.scene().sonar).toBeUndefined();
    input.inject('lantern', true); r.step(1); input.inject('lantern', false); expect(w.player.helmet).toBe(true); expect(w.scene().sonar!.k).toBeLessThan(.1); r.step(20); expect(w.scene().sonar!.k).toBe(1); expect(ks.length).toBe(21); expect(ks.at(-1)).toBe(1); r.wait(1); expect(ks.length).toBe(21);
    r.tap('lantern'); expect(w.player.helmet).toBe(false); r.wait(.4); expect(w.scene().sonar).toBeUndefined(); expect(ks.at(-1)).toBe(0);
  });
  it('rien tant qu\'il a une lanterne en main ou à portée, ou qu\'il n\'a pas encore cette cloche ; la main libre, elle va sur sa tête', () => {
    const a = play(), p = a.world.player; p.hasHelmet = true; a.robot.tap('lantern'); a.robot.wait(.5); expect([a.world.lantern.carried, p.helmet]).toEqual([false, false]); a.robot.tap('lantern'); a.robot.wait(.5); expect([a.world.lantern.carried, p.helmet]).toEqual([true, false]);
    // elle se voit dans sa main : la touche doit la mettre, même si sa lanterne l\'attend plus loin ; et l\'ôter, même revenu près d\'elle
    a.robot.tap('lantern'); a.robot.wait(.5); const l = { ...a.world.lantern.pos }; a.robot.walkTo(200, 260); a.robot.tap('lantern'); a.robot.wait(.5); expect(p.helmet).toBe(true); a.robot.walkTo(l.x, l.y, { near: 8, seconds: 20 }); a.robot.tap('lantern'); a.robot.wait(.5); expect([a.world.lantern.carried, p.helmet]).toEqual([false, false]); a.robot.tap('lantern'); a.robot.wait(.5); expect([a.world.lantern.carried, p.helmet]).toEqual([true, false]);
    const b = play({ init: w => { w.player.hasLantern = false; } }); b.robot.tap('lantern'); b.robot.wait(.4); expect(b.world.player.helmet).toBe(false); expect(b.log).not.toContain('lantern_put');
  });
  it('un souvenir l\'ôte et la refuse ; une extinction l\'arrache', () => {
    const { world: w, robot: r } = play({ init: nu, echoes: [{ id: 'e', at: { x: 100, y: 180 }, r: 60, *play() { yield 3; } }] }); expect(r.helmet(true)).toBe(true); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(.6); expect(w.player.helmet).toBe(false); expect(w.scene().sonar).toBeUndefined(); expect(r.helmet(true)).toBe(false); r.until(() => !w.inEcho, 10); expect(r.helmet(true)).toBe(true);
    w.snuff(); r.step(1); expect(w.scene().sonar).toBeUndefined(); expect(w.player.helmet).toBe(false); expect(r.until(() => !w.inSnuff, 8)).toBe(true); expect(w.player.hasLantern).toBe(false); expect(w.lamp.power).toBe(0);
  });
  it('ses images : `_c` quand elle est en place, repli sur la tête nue tant qu\'elles manquent', () => {
    const set = { idle_s: 1, idle_l_s: 1, idle_c_s: 1, walk_s: 1, walk_l_s: 1 } as never; expect(resolveClip(set, 'idle', 's', false, true)).toBe('idle_c_s'); expect(resolveClip(set, 'walk', 's', false, true)).toBe('walk_s'); expect(resolveClip(set, 'idle', 's', false)).toBe('idle_s'); expect(resolveClip(set, 'idle', 's', true)).toBe('idle_l_s');
  });
  it('les corps du héros sont muets, et aucune aide en transparence ne passe', () => {
    const { world: w, robot: r } = play({ init: q => { nu(q); q.addObject('balle', { x: 130, y: 190, z: 0 }); } }); expect(w.scene().sprites.some(s => s.alpha !== undefined && s.alpha < 1)).toBe(true); r.helmet(true); expect(w.scene().sprites.every(s => (s.alpha ?? 1) === 1)).toBe(true);
    r.pick('balle'); const ghost = w.scene().sprites; expect(ghost.length).toBeGreaterThan(0); expect(ghost.every(s => (s.alpha ?? 1) === 1)).toBe(true);
  });
});

describe('les bruits dessinent', () => {
  const start = (o: Parameters<typeof play>[0] = {}) => { const g = play({ ...o, init: w => { nu(w); o.init?.(w); } }); g.world.sons.clear(); return g; };
  it('un pas fait un petit rond, un pas voilé un plus petit, la cloche toute la salle depuis sa tête', () => {
    const { world: w, robot: r } = start(); r.walkTo(150, 180); const step = Math.max(...w.sons.waves.map(q => q.power)); expect(w.sons.waves.length).toBeGreaterThan(1); expect(step).toBeGreaterThan(.12); expect(step).toBeLessThan(.25); expect(w.sons.waves.every(q => q.pos.z < 5)).toBe(true); r.wait(4); expect(w.sons.waves.length).toBe(0);
    r.walkTo(170, 180, { veiled: true }); expect(Math.max(...w.sons.waves.map(q => q.power))).toBeLessThan(step * .7); r.wait(4);
    r.ring(); r.wait(.3); const b = w.sons.bell!; expect(b.power).toBe(1); expect(b.pos.z).toBe(OREILLE); expect(b.reach).toBe(reachOf(1)); expect(w.sons.strikes).toBe(1);
  });
  it('un même choc entendu et dessiné ne fait qu\'une onde ; huit au plus, et la cloche reste', () => {
    const { world: w } = start(); w.noise({ x: 100, y: 200 }, 100); w.sfx('step_stone', { x: 100, y: 200 }); w.sfx('watcher_step', { x: 104, y: 200 }); expect(w.sons.waves.length).toBe(1); expect(w.sons.waves[0]!.power).toBeCloseTo(.38, 2);
    w.sfx('chain', { x: 200, y: 200 }); w.audio.sfx('door_open', { x: 300, y: 120 }); expect(w.sons.waves.length).toBe(3); w.sfx('ui_move'); w.sfx('cape', { x: 10, y: 10 }); expect(w.sons.waves.length).toBe(3);
    w.sons.ring({ x: 90, y: 190, z: 26 }); for (let i = 0; i < 20; i++) w.ping({ x: i * 18, y: 280, z: 1 }, .2); expect(w.sons.waves.length).toBe(8); expect(w.sons.waves).toContain(w.sons.bell);
  });
  it('un bruit plus grand que nature traverse une salle de 1400 px d\'un pas égal ; joué deux fois au même point, il n\'y en a qu\'un', () => {
    const { world: w, robot: r } = play({ init: nu, room: hall }), at = { x: 240, y: 100, z: 60 }; w.sfx('bell', at); w.ping(at, .9, { reach: 1900, speed: 1600 }); w.sfx('knock', at); expect(w.sons.waves.length).toBe(1); const q = w.sons.waves[0]!; expect(q.reach).toBe(1900);
    r.step(30); expect(q.r).toBeCloseTo(800, -1); r.step(30); expect(q.r).toBeGreaterThan(1500); r.wait(4); expect(w.sons.waves).not.toContain(q);
  });
  it('un son né dans un mur en sort', () => { const { world: w } = start(); w.sfx('knock', { x: 200, y: 96 }); expect(w.sons.waves[0]!.pos.y).toBeGreaterThanOrEqual(100); });
  it('les gouttes, un objet qui tombe, un géant qui frappe : tout dessine', () => {
    const { world: w, robot: r } = start({ room: { drips: [{ x: 120, y: 150, z: 60 }] } }); r.helmet(true); w.sons.clear(); let drops = 0; for (let i = 0; i < 60 * 30; i++) { r.step(); if (w.sons.waves.some(q => q.age === 0 && q.pos.x === 120)) drops++; } expect(drops).toBeGreaterThan(2);
    w.watcherAI.hear({ x: 0, y: 0 }, 1); w.sfx('watcher_slam', { x: 230, y: 240 }); expect(Math.max(...w.sons.waves.map(q => q.power))).toBeCloseTo(.8);
  });
  it('la chaleur : braises, lampes et géants, douze au plus, rien de ce qui est froid', () => {
    const { world: w, robot: r } = start({ init: q => { q.braziers.push({ id: 'b', pos: { x: 60, y: 150 }, lit: true, radius: 120 }, { id: 'c', pos: { x: 90, y: 150 }, lit: false, radius: 120 }); q.lights.push(lampe({ color: [.4, .6, 1] })); for (let i = 0; i < 14; i++) q.watchers.push(watcher({ id: 'v' + i, pos: { x: 100 + i * 15, y: 250 }, state: 'dort', standing: true })); } }); 
    r.helmet(true); const h = w.scene().sonar!.heat; expect(h.length).toBe(12); expect(h.filter(q => q.pos.x === 60).length + h.filter(q => q.pos.z === 40).length).toBe(h.length);
  });
});
const lampe = (o: object) => ({ id: 'froide', pos: { x: 200, y: 200, z: 30 }, radius: 100, color: [1, 1, 1] as [number, number, number], intensity: 1, flicker: 0, castsShadow: true, ...o });

describe('un bruit couvert', () => {
  const near = () => play({ init: w => { nu(w); w.watchers.push(watcher({ pos: { x: 160, y: 180 }, path: [{ x: 160, y: 180 }], state: 'dort', standing: true, cap: 0 })); } });
  it('personne n\'entend rien pendant ce temps, puis tout redevient dangereux', () => {
    const { world: w, robot: r } = near(), v = w.watchers[0]!; w.cover(1); w.noise({ x: 150, y: 180 }, 170); r.step(1); expect(v.anim).toBe('dort_debout'); r.wait(1.1); w.noise({ x: 150, y: 180 }, 170); r.step(1); expect(v.anim).toBe('reveil_debout');
  });
  it('demandé dans onBell, il couvre aussi ce coup de cloche', () => {
    for (const covered of [true, false]) { const g = play({ init: w => { nu(w); w.watchers.push(watcher({ pos: { x: 160, y: 180 }, path: [{ x: 160, y: 180 }], state: 'dort', standing: true })); }, level: { onBell: w => { if (covered) w.cover(1.7); } } }); g.robot.ring(); g.robot.wait(1); expect(g.world.watchers[0]!.anim).toBe(covered ? 'dort_debout' : 'reveil_debout'); }
  });
});

describe('jouer sans lanterne du tout', () => {
  it('aucune lumière, aucun son, aucune invite, aucun geste de lanterne', () => {
    const hints: string[] = [], keys: string[] = [], input = createInput(), log: string[] = [], w = createWorld({ audio: { ...quietAudio(log), loop: (k, _id, o) => { if (o) keys.push(k); } }, input, models: MODELS, chars: bodies(), onHint: id => { hints.push(id); } });
    w.enter({ id: 'puits', room: room(hall), echoes: [], init: q => { nu(q as GameWorld); q.watchers.push(watcher({ pos: { x: 420, y: 260 }, path: [{ x: 420, y: 260 }], hearing: 1 })); }, update: () => {} }, 'start'); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } });
    expect(w.allLights()).toEqual([]); for (let i = 0; i < 60; i++) { r.step(); expect(w.allLights()).toEqual([]); expect(w.scene().lights).toEqual([]); }
    r.press('veil', true); r.wait(.5); expect(w.player.veiled).toBe(true); expect(w.hero.clip).toMatch(/^veiled_[nsew]$/); r.press('veil', false); r.press('raise', true); r.wait(.5); expect(w.player.raised).toBe(false); r.press('raise', false); r.walkTo(200, 400); r.wait(1);
    expect(hints.filter(h => h !== 'move' && h !== 'sprint' && h !== 'helmet')).toEqual([]); expect(keys).toEqual([]); expect(log.filter(s => s.startsWith('lantern'))).toEqual([]); expect(w.watcherAI.sense(w.watchers[0]!)).toBeNull();
  });
  it('ce qu\'il tient se voit dans sa main', () => { const { world: w, robot: r } = play({ init: q => { nu(q); q.addObject('balle', { x: 130, y: 190, z: 0 }); } }); r.pick('balle'); expect(w.hand.carried()).not.toBeNull(); expect(w.held).not.toBeNull(); });
  it('la partie se garde et se reprend ; la cloche passe d\'un lieu à l\'autre, pas d\'une partie à l\'autre', () => {
    const { world: w, robot: r, saves } = play({ init: nu }); r.helmet(true); w.checkpoint('loin'); const kept = JSON.parse(JSON.stringify(saves[0])) as SaveData, next: Level = { id: 'lavoir', room: room(), echoes: [], init: q => nu(q as GameWorld), update: () => {} };
    w.enter(next, 'start', w.progress()); expect(w.player.helmet).toBe(true); expect(w.scene().sonar!.k).toBe(1); expect(w.lamp.power).toBe(0);
    const again = play({ init: nu, keep: { bag: kept.bag, grace: kept.grace, flags: kept.flags, journal: kept.journal, playSeconds: 0, traces: kept.traces }, checkpoint: kept.checkpoint }); expect(again.world.player.helmet).toBe(false); expect(again.world.player.hasLantern).toBe(false); expect(again.world.allLights()).toEqual([]);
    w.enter({ ...next, init: () => {} }, 'start', w.progress()); expect(w.player.helmet).toBe(false); expect(w.lamp.power).toBe(1); // un lieu où il a sa lanterne ne lui laisse pas la cloche sur les yeux
  });
  it('on lui rend sa lanterne : elle s\'allume dans sa main, et la touche redevient la sienne', () => {
    const { world: w, robot: r } = play({ init: nu }); Object.assign(w.lantern, { carried: false, lit: false, pos: { x: 130, y: 180, z: 0 } }); r.step(2); expect(w.bare).toBe(false); expect(r.takeLantern()).toBe(true); r.wait(.6); expect(w.lamp.power).toBeGreaterThan(.9); r.tap('lantern'); expect(w.player.helmet).toBe(false); expect(w.lantern.carried).toBe(false);
  });
  it('le niveau peut se charger de la capture', () => {
    let by = ''; const { world: w, robot: r } = play({ init: q => { nu(q); q.watchers.push(watcher({ pos: { x: 130, y: 180 }, path: [{ x: 130, y: 180 }] })); }, level: { onCaught: (q: World, v) => { by = v.id; q.player.frozen = true; return true; } } }); r.walkTo(128, 180, { seconds: 3 }); expect(by).toBe('v'); expect(w.inSnuff).toBe(false); expect(w.lantern.lit).toBe(true);
  });
});

describe('vingt-quatre dormeurs debout', () => {
  const rows = (o: object = {}) => Array.from({ length: 24 }, (_, i) => watcher({ id: 'd' + i, pos: { x: i % 2 ? 334 : 146, y: 300 + (i >> 1) * 54 }, path: [{ x: i % 2 ? 334 : 146, y: 300 + (i >> 1) * 54 }], state: 'dort', standing: true, cap: i % 2 ? Math.PI : 0, anim: 'dort_debout', animTime: i * .37, hearing: 60, ...o }));
  const hallOf = () => play({ chars: bodies(), room: hall, init: w => { nu(w); w.player.pos = { x: 240, y: 700 }; w.watchers.push(...rows()); } });
  it('ils respirent chacun leur tour, gardent leur phase, et on bute contre eux', () => {
    const { world: w, robot: r } = hallOf(), who = new Set<number>(); let n = 0; for (let i = 0; i < 60 * 30; i++) { r.step(); for (const q of w.sons.waves) if (q.age === 0 && q.pos.z === 44) { n++; who.add(q.pos.y * 1000 + q.pos.x); } } expect(n).toBeGreaterThan(9); expect(n).toBeLessThan(25); expect(who.size).toBeGreaterThan(3);
    const v = w.watchers; expect(v[1]!.animTime - v[0]!.animTime).toBeCloseTo(.37); expect(v.every(q => q.state === 'dort' && q.anim === 'dort_debout')).toBe(true); r.walkTo(146, 678, { seconds: 4 }); expect(Math.hypot(w.player.pos.x - 146, w.player.pos.y - 678)).toBeGreaterThan(14);
  });
  it('une pose donnée par le niveau tient ; déplacé par un script, il reste un dormeur : ni menace, ni saut de son ombre', () => {
    const { world: w, robot: r } = hallOf(), v = w.watchers[0]!; v.anim = 'tord'; v.animTime = 0; r.wait(4); expect(v.anim).toBe('tord'); expect(v.animTime).toBeGreaterThan(3.9); w.player.pos = { x: v.pos.x + 60, y: v.pos.y }; v.state = 'script'; v.anim = 'walk';
    const block = () => w.scene().occluders.filter(o => o.kind === 'cyl' && Math.hypot(o.x - v.pos.x, o.y - v.pos.y) < 1.5).length; for (let i = 0; i < 90; i++) { v.pos = { x: v.pos.x, y: v.pos.y + .4 }; r.step(); expect(block()).toBe(1); } expect(w.watcherAI.tension).toBeLessThan(.06); expect(w.bodies().some(b => b.r === 9 && b.y === v.pos.y)).toBe(true); expect(w.inSnuff).toBe(false);
    v.state = 'dort'; r.step(2); expect(v.anim).toBe('dort_debout');
  });
  it('un bruit n\'éveille que les plus proches ; ils cherchent, reviennent et se rendorment à leur place', () => {
    const { world: w, robot: r } = hallOf(); w.noise({ x: 146, y: 700 }, 100); r.step(2); const up = w.watchers.filter(v => v.anim === 'reveil_debout'); expect(up.length).toBeGreaterThan(0); expect(up.length).toBeLessThan(4); w.player.pos = { x: 240, y: 1500 };
    expect(r.until(() => up.every(v => v.state === 'cherche'), 6)).toBe(true); expect(r.until(() => up.every(v => v.state === 'dort'), 40)).toBe(true); r.wait(2); for (const v of up) { expect(v.anim).toBe('dort_debout'); expect(Math.hypot(v.pos.x - v.path[0]!.x, v.pos.y - v.path[0]!.y)).toBeLessThan(6); }
  });
  it('seize blocs au plus pour le rendu, les plus proches d\'abord', () => { const { world: w } = hallOf(), o = w.scene().occluders; expect(o.length).toBeLessThanOrEqual(16); expect(o.length).toBeGreaterThan(9); });
  it('une image de jeu entière reste loin de son budget', () => {
    const { world: w, robot: r } = hallOf(); r.helmet(true); r.press('sprint', true); r.wait(1); const t = performance.now(); for (let i = 0; i < 600; i++) { r.step(); w.scene(); } const each = (performance.now() - t) / 600; expect(each, `${each.toFixed(3)} ms`).toBeLessThan(4);
  });
});
