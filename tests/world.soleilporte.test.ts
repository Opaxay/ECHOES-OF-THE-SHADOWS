/** Le soleil au bout du bras : la lanterne de toujours, à l'échelle d'une ville. */
import { describe, expect, it } from 'vitest';
import type { PlacedObject } from '../src/core/types';
import type { GameWorld } from '../src/world/index';
import { bodies, play, room } from './world.kit';

const ville = (init: (g: GameWorld) => void = () => {}, level = {}) => play({ chars: bodies(), room: { art: { ...room().art, w: 900, h: 700 }, screens: [{ id: 'loin', y: 100, x0: 20, x1: 880, z0: 0, z1: 200 }], solids: [], voids: [], occluders: [{ kind: 'box', x0: 600, x1: 640, y0: 380, y1: 396, z0: 0, z1: 40 }], spawn: { start: { x: 400, y: 640 } } }, init: g => { g.carriedSun = { radius: 900, color: [1, .85, .55], intensity: 1.4, heights: [10, 18, 60] }; init(g); }, level });
const pied = (w: GameWorld, o: PlacedObject) => w.shadowRect(o, 'lanterne', 'loin');

describe('le soleil porté', () => {
  it('éclaire jusqu\'au bout de la ville, et la lanterne ordinaire non', () => {
    const { world: w, robot: r } = ville(); r.wait(1); const l = w.allLights().find(q => q.id === 'lanterne')!; expect(l.radius).toBeGreaterThan(880); expect(l.intensity).toBeCloseTo(1.4, 1); expect(l.flicker).toBeLessThan(.2); expect(w.mainLight({ x: 500, y: 110, z: 20 })?.id).toBe('lanterne');
    const q = play({ chars: bodies() }); q.robot.wait(1); expect(q.world.allLights().find(k => k.id === 'lanterne')!.radius).toBeLessThan(160); expect(q.world.raise).toBe(0);
  });
  it('levé deux fois : à l\'autre bout, l\'ombre plonge et se relève, deux fois, et c\'est un seul signe', () => {
    let signes = 0; const { world: w, robot: r } = ville(() => {}, { onSignal: () => { signes++; } }), o = w.addObject('chaise', { x: 420, y: 480, z: 0 }); r.wait(.5); const haut: number[] = [], top = () => { const b = pied(w, o); return b ? b.y + b.h : 0; }, repos = top(); expect(repos).toBeGreaterThan(40);
    for (let i = 0; i < 2; i++) { r.press('raise', true); for (let k = 0; k < 36; k++) { r.step(); haut.push(top()); } r.press('raise', false); for (let k = 0; k < 36; k++) { r.step(); haut.push(top()); } }
    const bas = (a: number, b: number) => Math.min(...haut.slice(a, b)); expect(bas(0, 60)).toBeLessThan(repos - 40); expect(haut[71]!).toBeGreaterThan(repos - 8); expect(bas(72, 132)).toBeLessThan(repos - 40); expect(haut[143]!).toBeGreaterThan(repos - 8); expect(signes).toBe(1);
    let saut = 0; for (let i = 1; i < haut.length; i++) saut = Math.max(saut, Math.abs(haut[i]! - haut[i - 1]!)); expect(saut).toBeLessThan(16); // elle glisse, elle ne saute pas
  });
  it('posé, il reste là où il est ; repris, il repart avec lui', () => {
    const { world: w, robot: r } = ville(); r.wait(.5); r.tap('lantern'); r.wait(.5); const l = () => w.allLights().find(q => q.id === 'lanterne')!; expect(w.lantern.carried).toBe(false); expect(l().radius).toBeGreaterThan(880); expect(l().pos.z).toBe(10); const la = { ...l().pos }; r.walkTo(620, 420); expect(l().pos).toEqual(la); r.walkTo(w.lantern.pos.x, w.lantern.pos.y + 14, { near: 6 }); r.tap('lantern'); r.wait(.6); expect(w.lantern.carried).toBe(true); expect(l().pos.z).toBeCloseTo(18, 0);
  });
  it('le décor peint lui fait de l\'ombre, sauf si le lieu ne veut pas ; la lanterne ordinaire, jamais', () => {
    const { world: w, robot: r } = ville(), l = () => { r.step(); return w.allLights().find(q => q.id === 'lanterne')!; }; expect(l().relief).toBe(true); w.carriedSun!.relief = false; expect(l().relief).toBeUndefined(); w.carriedSun = null; expect(l().relief).toBeUndefined();
    for (const relief of [undefined, true]) { const q = play({ init: g => { g.ronde({ id: 'p', path: [{ x: 100, y: 200 }, { x: 160, y: 200 }], from: 0, ...(relief ? { relief } : {}) }); } }); expect(q.world.allLights().find(k => k.id === 'ronde:p')!.relief).toBe(relief); }
  });
  it('un autre lieu rend la lanterne de toujours', () => { let premier = true; const { world: w, robot: r } = ville(g => { if (!premier) g.carriedSun = null; premier = false; }); w.enter(w.level, 'start'); r.wait(.5); expect(w.carriedSun).toBeNull(); expect(w.allLights()[0]!.radius).toBeLessThan(160); });
});
