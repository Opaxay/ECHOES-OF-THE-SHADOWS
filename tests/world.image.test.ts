/** Ce que le rendu reçoit : choix des lumières et des blocs, cadrage par zones. Ce qui compte ici, c'est que rien ne saute. */
import { describe, expect, it } from 'vitest';
import type { FrameZone, Light, Occluder, RoomDef } from '../src/core/types';
import type { GameWorld } from '../src/world/index';
import { play, watcher } from './world.kit';

const long: Partial<RoomDef> = { art: { id: 'long', w: 1600, h: 400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [], screens: [{ id: 'mur', y: 100, x0: 0, x1: 1600, z0: 0, z1: 90 }], spawn: { start: { x: 260, y: 200 } } };
const lamp = (i: number, o: Partial<Light> = {}): Light => ({ id: 'l' + i, pos: { x: 60 + i * 120, y: 140, z: 30 }, radius: 120, color: [1, .7, .4], intensity: .8, flicker: 0, castsShadow: true, ...o });
const power = (w: GameWorld) => new Map(w.scene().lights.map(l => [l.id, l.intensity]));

describe('plus de six lumières', () => {
  it('six au plus, la lanterne toujours, et les plus utiles à l\'image', () => {
    const { world: w } = play({ room: { ...long, lights: Array.from({ length: 13 }, (_, i) => lamp(i)) } }), on = power(w); expect(on.size).toBe(6); expect(on.has('lanterne')).toBe(true); for (const id of ['l0', 'l1', 'l2', 'l3']) expect(on.get(id), id).toBeCloseTo(.8); expect(on.has('l12')).toBe(false); expect(w.allLights().length).toBe(14); // les énigmes, elles, les voient toutes
  });
  it('d\'un bout à l\'autre de la salle, jamais un saut : chaque relais passe par le noir', () => {
    const { world: w, robot: r, input } = play({ room: { ...long, lights: [...Array.from({ length: 13 }, (_, i) => lamp(i)), ...Array.from({ length: 6 }, (_, i) => lamp(i, { id: 'h' + i, pos: { x: 300 + i * 40, y: 160, z: 60 }, radius: 260, intensity: .5 }))] } }); let was = power(w), worst = 0, swaps = 0; input.injectMove({ x: 1, y: 0 }); r.press('sprint', true);
    const reach = (id: string) => { const l = w.room.lights.find(q => q.id === id); if (!l) return 0; const c = w.camera.pos, dx = Math.max(c.x - l.pos.x, 0, l.pos.x - c.x - 480), dy = Math.max(0, c.y - l.pos.y, l.pos.y - 270 - c.y); return Math.max(0, 1 - Math.hypot(dx, dy) / l.radius) ** 2; };
    for (let i = 0; i < 60 * 14; i++) { r.step(); const now = power(w); expect(now.size).toBeLessThanOrEqual(6); for (const id of new Set([...was.keys(), ...now.keys()])) { if (id === 'lanterne') continue; const d = Math.abs((now.get(id) ?? 0) - (was.get(id) ?? 0)) * reach(id); worst = Math.max(worst, d); if (was.has(id) !== now.has(id)) swaps++; } was = now; }
    expect(swaps).toBeGreaterThan(8); expect(worst).toBeLessThan(.06);
  });
  it('immobile, le choix ne bouge plus', () => { const { world: w, robot: r } = play({ room: { ...long, lights: Array.from({ length: 13 }, (_, i) => lamp(i, { pos: { x: 260 + (i % 4), y: 140, z: 30 } })) } }); r.wait(2); const a = [...power(w)].join(); for (let i = 0; i < 120; i++) { r.step(); expect([...power(w)].join()).toBe(a); } });
  it('une lumière qui s\'allume à portée se voit tout de suite quand il reste une place', () => { const { world: w, robot: r } = play({ room: { ...long, lights: [lamp(0), lamp(1)] } }); w.lights.push(lamp(2)); r.step(1); expect(power(w).get('l2')).toBeCloseTo(.8); });
  it('celle qu\'un geste fait naître a sa place à l\'instant, même quand elles sont déjà six ; les autres ne bougent pas', () => {
    const { world: w, robot: r } = play({ room: { ...long, lights: Array.from({ length: 13 }, (_, i) => lamp(i)) } }); r.wait(1); const avant = power(w); w.lights.push(lamp(2, { id: 'coup', vive: true, intensity: .5 })); r.step(1); const on = power(w); expect(on.size).toBe(6); expect(on.get('coup')).toBeCloseTo(.5); expect(on.has('lanterne')).toBe(true); expect([...avant].filter(([id, k]) => Math.abs((on.get(id) ?? 0) - k) > .01).length).toBe(1);
  });
});

describe('plus de seize blocs', () => {
  const crate = (i: number): Occluder => ({ kind: 'box', x0: 20 + i * 38, x1: 40 + i * 38, y0: 150, y1: 165, z0: 0, z1: 20 });
  it('ceux dont l\'ombre tombe dans l\'image, près des lampes ; seize au plus, géants compris', () => {
    const { world: w } = play({ room: { ...long, occluders: Array.from({ length: 40 }, (_, i) => crate(i)) }, init: q => { q.watchers.push(watcher({ pos: { x: 400, y: 220 }, path: [{ x: 400, y: 220 }] })); } }), o = w.scene().occluders; expect(o.length).toBeLessThanOrEqual(16); const l = w.lamp.at;
    for (const q of w.room.occluders) if (q.kind === 'box' && Math.abs((q.x0 + q.x1) / 2 - l.x) < 110) expect(o, `${q.x0}`).toContain(q);
  });
  it('en marchant, un bloc proche de la lampe ne perd jamais sa place', () => {
    const { world: w, robot: r, input } = play({ room: { ...long, occluders: Array.from({ length: 40 }, (_, i) => crate(i)) } }); input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 600; i++) { r.step(); const o = new Set(w.scene().occluders); for (const q of w.room.occluders) if (q.kind === 'box' && Math.abs((q.x0 + q.x1) / 2 - w.lamp.at.x) < 90) expect(o.has(q)).toBe(true); }
  });
});

describe('pendant un souvenir', () => {
  it('rien ne désigne ce qu\'on a sous la main : ni étincelle sur une porte, ni liseré sur un objet ; ensuite, si', () => {
    for (const quoi of ['porte', 'objet'] as const) {
      const { world: w, robot: r } = play({ init: q => { if (quoi === 'porte') q.hotspots.push({ id: 'porte', x: 100, y: 170, r: 30, enabled: true }); else q.addObject('balle', { x: 104, y: 172, z: 0 }); }, echoes: [{ id: 'e', at: { x: 100, y: 180 }, r: 90, *play() { yield 3; } }] });
      // ce qui est peint en plus autour de la cible, héros mis à part
      const signes = () => w.scene().sprites.filter(s => s.corps === undefined && !s.mute && (quoi === 'porte' ? s.x === 100 && s.y === 171 : Math.hypot(s.x - 104, s.y - 172) < 3)).length;
      r.wait(.5); expect(w.hand.target?.kind, quoi).toBe(quoi === 'porte' ? 'hotspot' : 'object'); const avant = signes(); expect(avant, quoi).toBeGreaterThan(0);
      r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); r.wait(1); let vus = 0; while (w.inEcho) { vus = Math.max(vus, signes()); r.step(); } expect(vus, quoi).toBe(0);
      r.wait(1); expect(signes(), quoi).toBe(avant);
    }
  });
});

describe('zones de cadrage', () => {
  const frames: FrameZone[] = [{ id: 'mur', rect: { x: 600, y: 100, w: 200, h: 300 }, focus: { x: 900, y: 135 }, ambience: { ambient: [.8, .1, .1], fogAmount: 1 }, seconds: 1 }, { id: 'bas', rect: { x: 1000, y: 100, w: 300, h: 300 }, bounds: { x: 1100, y: 0, w: 480, h: 270 }, focus: { y: 200 } }];
  const go = () => play({ room: { ...long, frames } });
  it('la caméra glisse vers le point, l\'air avec elle, puis tout revient ; pas un saut', () => {
    const { world: w, robot: r, input } = go(), base = structuredClone(w.ambience); let was = w.camera.pos, step = 0, seen = 0; input.injectMove({ x: 1, y: 0 });
    for (let i = 0; i < 60 * 16; i++) { r.step(); const c = w.camera.pos; step = Math.max(step, Math.hypot(c.x - was.x, c.y - was.y)); was = c; if (w.player.pos.x > 760 && w.player.pos.x < 790) { seen++; expect(Math.abs(c.x - 660)).toBeLessThan(25); expect(w.ambience.ambient[0]).toBeCloseTo(.8, 1); expect(w.ambience.fogAmount).toBeCloseTo(1, 1); } if (w.player.pos.x > 930 && w.player.pos.x < 990) expect(w.ambience.ambient).toEqual(base.ambient); }
    expect(seen).toBeGreaterThan(10); expect(step).toBeLessThan(9); expect(w.player.pos.x).toBeGreaterThan(1290);
  });
  it('de nouvelles bornes s\'appliquent en glissant, et l\'image dessinée suit au pixel', () => {
    const { world: w, robot: r } = go(); w.hero.teleport({ x: 985, y: 200 }); w.camera.snap(); r.step(2); let was = w.scene().cam, step = 0; w.player.pos.x = 1010; for (let i = 0; i < 120; i++) { r.step(); const c = w.scene().cam; step = Math.max(step, Math.abs(c.x - was.x)); was = c; } expect(was).toEqual({ x: 1100, y: 0 }); expect(step).toBeLessThan(12); expect(step).toBeGreaterThan(1);
  });
  it('un souvenir ou le niveau passe avant ; arrivé dans la zone ou téléporté avec snap(), tout est en place', () => {
    const { world: w, robot: r } = go(); w.hero.teleport({ x: 700, y: 200 }); w.camera.snap(); r.step(1); expect(w.camera.pos.x).toBe(660); expect(w.ambience.fogAmount).toBe(1); w.camera.focus = { x: 300, y: 135 }; r.wait(4); expect(w.camera.pos.x).toBeCloseTo(60, 0); w.camera.focus = null; r.wait(4); expect(w.camera.pos.x).toBeCloseTo(660, 0);
    const b = play({ room: { ...long, frames, spawn: { start: { x: 700, y: 200 } } } }); expect(b.world.camera.pos.x).toBe(660); expect(b.world.ambience.fogAmount).toBe(1);
  });
  it('longer le bord ne fait pas balancer l\'image', () => { const { world: w, robot: r } = go(); w.hero.teleport({ x: 604, y: 200 }); w.camera.snap(); r.step(2); for (let i = 0; i < 60; i++) { w.player.pos.x = i % 2 ? 596 : 604; r.step(1); expect(w.cadres.zone?.id).toBe('mur'); } });
});
