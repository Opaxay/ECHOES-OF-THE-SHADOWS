import { describe, expect, it } from 'vitest';
import type { PlacedObject, RoomDef } from '../src/core/types';
import { castMask } from '../src/world/shadowmask';
import { audible, drawn, letsOut, madeBy, OREILLE, reachOf, soundLight, soundWave } from '../src/world/son';
import { play } from './world.kit';

const obj = (model: PlacedObject['model'], x: number, y: number, z = 0): PlacedObject => ({ uid: 1, model, pos: { x, y, z }, yaw: 0, flip: 0, castsShadow: true, visible: true });
const bare: Partial<RoomDef> = { occluders: [], solids: [], voids: [] };

describe('un bruit', () => {
  it('avance, dessine là où il est passé, puis s\'efface', () => {
    const at = { x: 0, y: 0, z: 0 }, far = 200; let t = 0, first = 0, last = 0; for (; t < 5; t += 1 / 60) if (drawn(soundWave(at, 1, t), far, 0, 0)) { first ||= t; last = t; }
    expect(first).toBeGreaterThan(.2); expect(last - first).toBeGreaterThan(1); expect(last - first).toBeLessThan(2.5); expect(audible(soundWave(at, 1, last))).toBe(true); expect(audible(soundWave(at, 1, 5))).toBe(false);
  });
  it('un pas ne porte pas loin, la cloche traverse une salle', () => { expect(reachOf(.2)).toBeLessThan(130); expect(reachOf(1)).toBeGreaterThan(500); expect(drawn(soundWave({ x: 0, y: 0, z: 0 }, .2, 1), 200, 0, 0)).toBe(false); });
  it('ce qui fait le bruit ne l\'arrête pas', () => {
    const p = { x: 50, y: 50, z: 20 }; expect(letsOut({ kind: 'box', x0: 40, x1: 60, y0: 40, y1: 60, z0: 0, z1: 40 }, p)).toBe(true); expect(letsOut({ kind: 'cyl', x: 50, y: 80, r: 10, z0: 0, z1: 40 }, p)).toBe(false);
    expect(madeBy(obj('chaise', 51, 50), p)).toBe(true); expect(madeBy(obj('chaise', 60, 50), p)).toBe(false);
  });
  it('son trou grandit comme une ombre : deux fois plus près, deux fois plus haut', () => {
    const rect = { x: 0, y: 0, w: 200, h: 120 }, tall = (y: number) => { const m = castMask({ light: soundLight(soundWave({ x: 100, y: 180, z: OREILLE }, 1)), objects: [obj('balle', 100, y, 20)], occluders: [], target: { kind: 'wall', y: 80, rect }, cell: .5 }); let a = 1e9, b = 0; for (let i = 0; i < m.bits.length; i++) if (m.bits[i]) { const r = Math.floor(i / m.w); a = Math.min(a, r); b = Math.max(b, r); } return (b - a + 1) / 2; };
    expect(tall(155) / tall(130)).toBeCloseTo(2, 0);
  });
});

describe('lire dans le dessin du dernier coup', () => {
  // une chaise dressée entre le héros et le mur, sans aucune lumière
  const start = (o: Parameters<typeof play>[0] = {}) => { const g = play({ ...o, room: { ...bare, ...o.room }, init: w => { w.player.hasLantern = false; w.addObject('echelle_toit', { x: 100, y: 140, z: 0 }); o.init?.(w); } }); g.world.lamp.power = 0; g.robot.step(30); return g; };
  const rect = { x: 0, y: 0, w: 200, h: 90 };
  it('rien avant le coup, rien tant que le front n\'est pas au mur, puis la forme, puis rien', () => {
    let hit = false; const seen: number[] = [], { world: w, robot: r } = start({ level: { update: q => { hit = !!q.findShape('echelle', 'mur', rect, { sound: true }); } } });
    r.step(30); expect(hit).toBe(false); w.sons.ring({ x: 100, y: 200, z: OREILLE });
    for (let i = 0; i < 240; i++) { r.step(); if (hit) seen.push(i / 60); }
    expect(seen[0]).toBeGreaterThan(.1); expect(seen[0]).toBeLessThan(.6); expect(seen.at(-1)! - seen[0]!).toBeGreaterThan(.9); expect(seen.at(-1)).toBeLessThan(2.4); expect(seen.length).toBeCloseTo((seen.at(-1)! - seen[0]!) * 60 + 1, 0);
  });
  it('un nouveau coup relit : l\'objet a bougé, ou le héros', () => {
    let x = 0; const { world: w, robot: r } = start({ level: { update: q => { x = q.findShape('echelle', 'mur', rect, { sound: true })?.x ?? 0; } } });
    const strike = (at: number) => { w.sons.ring({ x: at, y: 200, z: OREILLE }); r.wait(.7); return x; }; const a = strike(100), b = strike(110), c = strike(110); expect(a).toBeGreaterThan(0); expect(b).toBeLessThan(a - 2); expect(c).toBe(b); r.wait(3); expect(x).toBe(0);
  });
  it('l\'ombre d\'une lampe n\'est pas une ombre de son, et l\'inverse', () => {
    const { world: w, robot: r } = start({ init: q => { q.lights.push({ id: 'l', pos: { x: 100, y: 200, z: 26 }, radius: 300, color: [1, .7, .4], intensity: 1, flicker: 0, castsShadow: true }); } });
    expect(w.findShape('echelle', 'mur', rect)).not.toBeNull(); expect(w.findShape('echelle', 'mur', rect, { sound: true })).toBeNull(); w.lights.length = 0; w.sons.ring({ x: 100, y: 200, z: OREILLE }); r.wait(.7); expect(w.findShape('echelle', 'mur', rect, { sound: true })).not.toBeNull(); expect(w.findShape('echelle', 'mur', rect)).toBeNull();
  });
});
