/** Le plein soleil, les abris qui avancent, ceux qu'on appelle, la route qui n'arrive pas. */
import { describe, expect, it } from 'vitest';
import type { AttelageDef, MarcheurDef } from '../src/levels/api';
import type { RoomDef } from '../src/core/types';
import type { GameWorld } from '../src/world/index';
import { bodies, play, room } from './world.kit';

const plaine: Partial<RoomDef> = { screens: [], solids: [], voids: [], occluders: [{ kind: 'box', x0: 100, x1: 140, y0: 100, y1: 110, z0: 0, z1: 40 }], ambience: { ...room().ambience, sunColor: [1, .8, .5], sunDir: { x: 0, y: -1, z: .4 } }, spawn: { start: { x: 120, y: 150 } } };
/** Le bloc du milieu couche son ombre de y = 110 à 200, sur x = 100..140. */
const dehors = (init: (g: GameWorld) => void = () => {}, level = {}) => play({ room: plaine, chars: bodies(), init: g => { g.sunHurts = 3.5; init(g); }, level });

describe('l\'ombre au sol', () => {
  it('se lit là où elle est dessinée', () => {
    const { world: w } = dehors(); expect(w.shade({ x: 120, y: 150 })).toBe(1); expect(w.shade({ x: 120, y: 190 })).toBe(1); expect(w.shade({ x: 120, y: 230 })).toBe(0); expect(w.shade({ x: 200, y: 150 })).toBe(0); expect(w.shade({ x: 120, y: 80 })).toBe(0);
    const bord = w.shade({ x: 140, y: 150 }); expect(bord).toBeGreaterThan(.2); expect(bord).toBeLessThan(.8);
  });
  it('sans soleil, tout est à l\'ombre ; et les ombres peintes comptent', () => {
    const { world: w } = dehors(); w.ambience.sunColor = [0, 0, 0]; expect(w.shade({ x: 300, y: 200 })).toBe(1); w.ambience.sunColor = [1, 1, 1]; w.room.shades = [[{ x: 280, y: 180 }, { x: 320, y: 180 }, { x: 320, y: 220 }, { x: 280, y: 220 }]]; expect(w.shade({ x: 300, y: 200 })).toBe(1); expect(w.shade({ x: 340, y: 200 })).toBe(0);
  });
  it('un objet et un bloc mobile abritent aussi, là où ils sont maintenant', () => {
    const { world: w } = dehors(); w.addObject('chaise', { x: 260, y: 150, z: 0 }); let n = 0; for (let y = 152; y < 200; y += 4) if (w.shade({ x: 260, y }) > .5) n++; expect(n).toBeGreaterThan(3);
    w.setBlock('b', { kind: 'cyl', x: 320, y: 100, r: 12, z0: 0, z1: 40 }); expect(w.shade({ x: 320, y: 150 })).toBe(1); w.setBlock('b', { kind: 'cyl', x: 360, y: 100, r: 12, z0: 0, z1: 40 }); expect(w.shade({ x: 320, y: 150 })).toBe(0); expect(w.shade({ x: 360, y: 150 })).toBe(1); w.setBlock('b', null); expect(w.shade({ x: 360, y: 150 })).toBe(0);
  });
});

describe('le plein soleil', () => {
  const pale = (w: GameWorld) => Math.max(0, ...w.scene(1).sprites.map(s => s.pale ?? 0));
  it('il pâlit, se repose à l\'ombre, et rien ne se voit au premier pas dehors', () => {
    const { world: w, robot: r } = dehors(); r.wait(2); expect(w.jour.k).toBe(0); w.hero.teleport({ x: 220, y: 150 }); r.wait(.25); expect(pale(w)).toBe(0); r.wait(1.75); expect(w.jour.k).toBeCloseTo(2 / 3.5, 1); expect(pale(w)).toBeGreaterThan(.2); r.wait(1); expect(pale(w)).toBeGreaterThan(.42); expect(w.player.frozen).toBe(false);
    w.hero.teleport({ x: 120, y: 150 }); r.wait(1.7); expect(w.jour.k).toBe(0); expect(pale(w)).toBe(0);
  });
  it('au ras de l\'ombre, le doute est au joueur', () => {
    const { world: w, robot: r } = dehors(); r.wait(.6); w.hero.teleport({ x: 146, y: 150 }); expect(w.shade(w.player.pos)).toBeLessThan(.5); r.wait(9); expect(w.jour.k).toBe(0); expect(w.player.frozen).toBe(false);
    w.hero.teleport({ x: 220, y: 150 }); r.wait(2); const k = w.jour.k; expect(k).toBeGreaterThan(.4); w.hero.teleport({ x: 146, y: 150 }); r.wait(4); expect(w.jour.k).toBeCloseTo(k, 2); w.hero.teleport({ x: 158, y: 150 }); r.wait(3); expect(w.jour.active).toBe(true);
  });
  it('au bout de trois secondes et demie il se défait, et se retrouve à la dernière ombre', () => {
    let fois = 0; const { world: w, robot: r } = dehors(() => {}, { onFaded: () => { fois++; } }); r.wait(.6); r.walkTo(120, 185); r.wait(.5); const la = { ...w.player.pos }; r.walkTo(240, 185); let t = 0; while (!w.jour.active && t < 5) { r.step(); t += 1 / 60; } expect(w.player.frozen).toBe(true);
    let voile = 0; const total = 5; for (let i = 0; i < total * 60 && w.player.frozen; i++) { r.step(); voile = Math.max(voile, w.scene(1).post.fade); } expect(voile).toBe(1); expect(fois).toBe(1); expect(w.player.frozen).toBe(false); expect(w.shade(w.player.pos)).toBeGreaterThan(.9); expect(Math.hypot(w.player.pos.x - la.x, w.player.pos.y - la.y)).toBeLessThan(30);
    expect(w.heroFade).toBe(0); expect(w.post.fadeColor).toEqual([0, 0, 0]); expect(pale(w)).toBe(0); expect(w.player.visible).toBe(true); expect(w.lantern.lit).toBe(true); r.wait(5); expect(fois).toBe(1);
  });
  it('si l\'abri est parti entre-temps, la dernière ombre est la précédente', () => {
    const { world: w, robot: r } = dehors(g => { g.setBlock('b', { kind: 'cyl', x: 300, y: 100, r: 14, z0: 0, z1: 40 }); }); r.wait(.6); w.hero.teleport({ x: 300, y: 150 }); r.wait(1); w.setBlock('b', null); r.wait(3.6); expect(w.jour.active).toBe(true); r.wait(4); expect(w.player.pos.x).toBeCloseTo(120, 0);
  });
  it('une scène arrête le soleil ; sans `sunHurts`, il ne fait rien', () => {
    const { world: w, robot: r } = dehors(); w.hero.teleport({ x: 220, y: 150 }); r.wait(1); const k = w.jour.k; w.player.frozen = true; r.wait(6); expect(w.jour.k).toBe(k); w.player.frozen = false; w.sunHurts = 0; r.wait(8); expect(w.jour.k).toBe(0); expect(w.player.frozen).toBe(false);
    const q = play({ room: plaine }); q.world.hero.teleport({ x: 220, y: 150 }); q.robot.wait(8); expect(q.world.jour.k).toBe(0);
  });
});

describe('ceux qui voyagent dans son ombre', () => {
  const vus = (w: GameWorld) => w.scene(1).heroShadow.crew ?? [];
  it('montent et s\'en vont doucement, chacun à sa place, et ne restent pas d\'un lieu à l\'autre', () => {
    const { world: w, robot: r } = dehors(); expect(w.scene(1).heroShadow.crew).toBeUndefined(); w.crew = [1, .6]; r.wait(.3); expect(vus(w)[0]).toBeGreaterThan(.1); expect(vus(w)[0]).toBeLessThan(.5); r.wait(2); expect(vus(w)).toEqual([1, .6]);
    w.crew = [1]; r.wait(.3); expect(vus(w)).toHaveLength(2); expect(vus(w)[1]).toBeLessThan(.6); r.wait(1); expect(vus(w)).toEqual([1]); w.enter(w.level, 'start'); expect(w.scene(1).heroShadow.crew).toBeUndefined();
  });
  it('ceux que init() y met sont déjà là, huit au plus', () => { const { world: w } = dehors(g => { g.crew = Array.from({ length: 11 }, () => .6); }); expect(vus(w)).toEqual(Array.from({ length: 8 }, () => .6)); });
});

describe('l\'attelage', () => {
  const def = (o: Partial<AttelageDef> = {}): AttelageDef => ({ id: 'a', stops: [{ x: 250, y: 120 }, { x: 250, y: 100 }, { x: 250, y: 80 }], blocks: [{ kind: 'cyl', x: 0, y: 0, r: 20, z0: 0, z1: 50 }], ...o });
  it('un coup, un pas : la masse et son ombre avancent', () => {
    const faits: string[] = []; const { world: w, robot: r } = dehors(); const a = w.attelage(def({ onStrain: i => { faits.push('tend' + i); }, onMove: i => { faits.push('part' + i); }, onStop: i => { faits.push('la' + i); }, onHeld: i => { faits.push('retenu' + i); } }));
    expect(w.shade({ x: 250, y: 255 })).toBe(1); r.tap('bell'); r.wait(2.5); expect(a.index).toBe(1); expect(a.at).toEqual({ x: 250, y: 100 }); expect(faits).toEqual(['tend0', 'part1', 'la1']); expect(w.shade({ x: 250, y: 255 })).toBe(0); expect(w.shade({ x: 250, y: 200 })).toBe(1);
    a.held = true; r.tap('bell'); r.wait(2.5); expect(a.index).toBe(1); a.held = false; a.pull(); r.wait(2); expect(a.index).toBe(2); a.pull(); r.wait(2); expect(a.index).toBe(2); expect(faits.filter(f => f.startsWith('retenu'))).toEqual(['retenu1', 'retenu2']);
  });
  it('deux coups de suite, deux pas, pas trois ; hors de portée, rien', () => {
    const { world: w, robot: r } = dehors(); const a = w.attelage(def()); a.pull(); a.pull(); a.pull(); r.wait(6); expect(a.index).toBe(2);
    const b = w.attelage(def({ id: 'b', reach: 40 })); r.tap('bell'); r.wait(3); expect(b.index).toBe(0);
  });
  it('on bute contre elle, et elle s\'en va avec le lieu', () => {
    const { world: w, robot: r } = dehors(); const n = w.room.solids.length, a = w.attelage(def()); expect(w.room.solids.length).toBe(n + 1); w.hero.teleport({ x: 250, y: 160 }); r.walkTo(250, 130, { seconds: 2 }); expect(w.player.pos.y).toBeGreaterThan(120 + 20); a.pull(); r.wait(2.2); expect(w.room.solids.length).toBe(n + 1);
    const sols = w.room.solids; w.enter(w.level, 'start'); expect(sols.length).toBe(n); expect(w.occluders.length).toBe(1);
  });
});

describe('appeler quelqu\'un', () => {
  const un = (o: Partial<MarcheurDef>) => { const faux: string[] = [], p = dehors(g => { g.sunHurts = 0; }), m = p.world.marcheur({ id: 'm', at: { x: 160, y: 130 }, call: 'raise', onMiss: h => { faux.push(h); }, ...o }); return { ...p, m, faux }; };
  const geste = { raise: (p: ReturnType<typeof un>) => p.robot.press('raise', true), veil: (p: ReturnType<typeof un>) => p.robot.press('veil', true), bell: (p: ReturnType<typeof un>) => p.robot.tap('bell'), knock: (p: ReturnType<typeof un>) => p.world.call('knock') } as const;
  it('chacun ne répond qu\'au geste de chez lui', () => {
    for (const call of ['raise', 'veil', 'bell', 'knock'] as const) for (const fait of ['raise', 'veil', 'bell', 'knock'] as const) { const p = un({ call }); geste[fait](p); p.robot.wait(2.4); expect(p.m.facing, `${call} / ${fait}`).toBe(call === fait); expect(p.faux).toEqual(call === fait ? [] : [fait]); }
  });
  it('il regarde un moment, voit ce qui est devant lui, puis reprend sa route', () => {
    let retour = 0; const p = un({ call: 'bell', hold: 3, onBack: () => { retour++; } }), sol = { x: 150, y: 200, w: 40, h: 20 }; expect(p.m.sees(sol)).toBe(false); p.robot.tap('bell'); p.robot.wait(2); expect(p.m.sees(sol)).toBe(true); expect(p.m.sees({ x: 150, y: 60, w: 40, h: 20 })).toBe(false); expect(p.m.sees({ x: 150, y: 900, w: 40, h: 20 })).toBe(false);
    p.m.stay(5); p.robot.wait(4); expect(p.m.facing).toBe(true); p.robot.wait(3); expect(p.m.turned).toBe(0); expect(retour).toBe(1);
  });
  it('deux fois quand il en faut deux, et pas de trop loin', () => {
    const p = un({ call: 'raise', times: 2 }); for (const n of [1, 2]) { p.robot.press('raise', true); p.robot.wait(.6); p.robot.press('raise', false); p.robot.wait(.6); expect(p.m.turned > 0).toBe(n === 2); }
    const q = un({ call: 'bell', at: { x: 380, y: 290 } }); q.robot.tap('bell'); q.robot.wait(2); expect(q.m.turned).toBe(0);
  });
});

describe('la route qui n\'arrive pas', () => {
  const route = () => play({ room: { ...plaine, art: { ...room().art, h: 900 }, occluders: [], spawn: { start: { x: 200, y: 700 } } }, chars: bodies(), init: g => { g.endless = { y: 400, by: 120 }; } });
  it('il marche, l\'image ne saute pas d\'un pixel, et il n\'avance plus', () => {
    const { world: w, input, robot: r } = route(); input.injectMove({ x: 0, y: -1 }); let saut = 0, avant = w.scene(1), y = w.player.pos.y; const corps = (s: typeof avant) => s.sprites.find(q => q.through)!;
    for (let i = 0; i < 60 * 14; i++) { r.step(); const s = w.scene(1), d = corps(s).y - s.cam.y - (corps(avant).y - avant.cam.y); saut = Math.max(saut, Math.abs(d)); avant = s; y = Math.min(y, w.player.pos.y); }
    expect(w.laps).toBeGreaterThan(2); expect(y).toBeGreaterThan(396); expect(saut).toBeLessThanOrEqual(2);
  });
  it('la lanterne laissée derrière est retrouvée en revenant sur ses pas', () => {
    const { world: w, input, robot: r } = route(); r.walkTo(200, 420); r.tap('lantern'); r.wait(.6); const d0 = w.lantern.pos.y - w.player.pos.y; input.injectMove({ x: 0, y: -1 }); r.wait(6); const loin = w.lantern.pos.y - w.player.pos.y; expect(w.laps).toBeGreaterThan(1); expect(loin).toBeGreaterThan(200);
    input.injectMove({ x: 0, y: 1 }); for (let i = 0; i < 900 && w.lantern.pos.y - w.player.pos.y > d0; i++) r.step(); input.injectMove({ x: 0, y: 0 }); r.wait(.3); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried).toBe(true);
  });
  it('sous la cloche, le point tiède est toujours là, même entouré de feux', () => {
    const { world: w, robot: r } = play({ chars: bodies(), init: g => { g.player.hasHelmet = true; g.player.hasLantern = false; g.warm = { pos: { x: 200, y: 20, z: 12 }, r: 4, k: .6 }; for (let i = 0; i < 14; i++) g.braziers.push({ id: 'b' + i, pos: { x: 60 + i * 20, y: 200 }, lit: true, radius: 40 }); } }); r.tap('lantern'); r.wait(1.5); expect(w.player.helmet).toBe(true); const h = w.scene(1).sonar!.heat; expect(h.length).toBe(12); expect(h.some(q => q.r === 4 && q.pos.y === 20)).toBe(true);
  });
  it('la route redevient droite', () => { const { world: w, input, robot: r } = route(); input.injectMove({ x: 0, y: -1 }); r.wait(6); w.endless = null; r.wait(5); expect(w.player.pos.y).toBeLessThan(300); });
});
