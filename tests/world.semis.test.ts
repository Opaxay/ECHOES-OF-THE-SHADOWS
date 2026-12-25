import { describe, expect, it } from 'vitest';
import type { GameWorld } from '../src/world/index';
import { play } from './world.kit';

const dips = (w: GameWorld, step: () => void, seconds: number) => { const at: number[] = []; let low = false, min = 1; for (let i = 0; i < seconds * 60; i++) { step(); const d = w.semis.day; min = Math.min(min, d); if (d < .9 && !low) { low = true; at.push(i / 60); } if (d > .99) low = false; } return { at, min }; };

describe('le jour', () => {
  it('baisse deux fois de suite, à peine, toutes les 38 à 44 s ; l\'image le montre et le lieu n\'en garde rien', () => {
    const { world: w, robot: r } = play(); w.ambience.sunColor = [1, .5, .25]; const { at, min } = dips(w, () => { r.step(); }, 260); expect(min).toBeCloseTo(.86); expect(at.length % 2).toBe(0); expect(at.length).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < at.length; i += 2) { expect(at[i + 1]! - at[i]!).toBeGreaterThan(.5); expect(at[i + 1]! - at[i]!).toBeLessThan(.8); if (i) { expect(at[i]! - at[i - 2]!).toBeGreaterThan(37.9); expect(at[i]! - at[i - 2]!).toBeLessThan(44.1); } }
    r.until(() => w.semis.day < .87, 60); expect(w.scene().ambience.sunColor[0]).toBeCloseTo(.86, 1); expect(w.ambience.sunColor).toEqual([1, .5, .25]);
  });
  it('attend la fin d\'une cinématique', () => { const { world: w, robot: r } = play(); w.player.frozen = true; expect(dips(w, () => { r.step(); }, 60).at).toEqual([]); w.player.frozen = false; expect(dips(w, () => { r.step(); }, 2).at.length).toBe(2); });
});

describe('dans un coin', () => {
  const eyes = (w: GameWorld) => w.scene().particles.filter(p => p.x > 340 && p.y < 110 && p.z > 40 && p.size === 1 && p.glow > .7).length;
  it('deux points s\'allument une demi-seconde quand la flamme levée vient dans l\'axe, puis plus rien pendant 40 s', () => {
    const { world: w, robot: r } = play({ room: { guet: { x: 360, y: 101, z: 60 }, voids: [] } }); r.walkTo(355, 140); w.player.facing = 'n'; r.step(5); expect(eyes(w)).toBe(0);
    r.press('raise', true); r.until(() => w.semis.eyes > .9, 2); expect(eyes(w)).toBe(2); r.wait(.6); expect(eyes(w)).toBe(0); r.press('raise', false); r.wait(1); r.press('raise', true); r.wait(10); expect(w.semis.eyes).toBe(0); r.press('raise', false); r.wait(31); r.press('raise', true); r.until(() => w.semis.eyes > .9, 1.5); expect(eyes(w)).toBe(2);
  });
  it('rien de loin, ni le dos tourné, ni quand il est ailleurs dans le lieu', () => {
    const { world: w, robot: r } = play({ room: { guet: { x: 360, y: 101, z: 60 }, voids: [] } }); r.press('raise', true); r.wait(2); expect(w.semis.eyes).toBe(0); r.press('raise', false); r.walkTo(355, 140); w.player.facing = 's'; r.press('raise', true); r.wait(1.5); expect(w.semis.eyes).toBe(0);
    w.crow({ x: 200, y: 200 }, { perched: true, seconds: 60 }); w.player.facing = 'n'; r.wait(1); expect(w.semis.eyes).toBe(0);
  });
  it('sans coin donné, le lieu en a quand même un, sur un mur', () => { const { world: w } = play(); expect(w.semis.perch).not.toBeNull(); expect(w.semis.perch!.y).toBe(101); });
});

describe('ses pas', () => {
  const wet = (dir: { x: number; y: number }) => { const { world: w, robot: r, input } = play({ room: { solids: [], voids: [], occluders: [], floors: [{ poly: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }], mat: 'water' }], spawn: { start: { x: 200, y: 200 } } } }); input.injectMove(dir); r.step(40); w.room.floors = []; r.step(70); return w; };
  it('le pied gauche laisse une trace entamée, un pas sur deux, du bon côté', () => {
    for (const [dir, side] of [[{ x: 0, y: -1 }, -1], [{ x: 0, y: 1 }, 1]] as const) { const l = wet(dir).hero.prints; expect(l.length).toBeGreaterThan(3); l.forEach((p, i) => { if (i) expect(p.left).toBe(!l[i - 1]!.left); }); const x = (left: boolean) => l.find(p => p.left === left)!.x; expect(Math.sign(x(true) - x(false))).toBe(side); }
    const w = wet({ x: 1, y: 0 }), frames = new Set(w.scene().sprites.filter(s => w.hero.prints.some(p => p.x === s.x && p.y === s.y)).map(s => s.frame)); expect(frames.size).toBe(2);
    const px = [...frames].map(f => { let n = 0; for (let i = 3; i < f.surface.albedo.data.length; i += 4) if (f.surface.albedo.data[i]) n++; return n; }).sort(); expect(px[1]! - px[0]!).toBe(1);
  });
});
