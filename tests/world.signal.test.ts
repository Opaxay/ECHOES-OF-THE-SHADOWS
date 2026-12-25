import { describe, expect, it } from 'vitest';
import { FLAME } from '../src/world/lantern';
import { play } from './world.kit';

const start = (o: Parameters<typeof play>[0] = {}) => { const signs: { x: number; y: number }[] = [], g = play({ ...o, level: { onSignal: (_, at) => { signs.push(at); }, ...o.level } }); return { ...g, w: g.world, r: g.robot, signs }; };

describe('lever deux fois', () => {
  it('deux appuis brefs suffisent, et la flamme monte pour de bon deux fois', () => {
    const { w, r, signs } = start(), z: number[] = []; const tap = () => { r.press('raise', true); for (let i = 0; i < 3; i++) { r.step(); z.push(w.lamp.at.z); } r.press('raise', false); for (let i = 0; i < 6; i++) { r.step(); z.push(w.lamp.at.z); } };
    tap(); tap(); for (let i = 0; i < 60; i++) { r.step(); z.push(w.lamp.at.z); }
    const tops = z.filter((v, i) => i > 0 && i < z.length - 1 && v > z[i - 1]! && v >= z[i + 1]!); expect(tops.length).toBe(2); for (const t of tops) expect(t).toBeGreaterThan(FLAME.carried + .8 * (FLAME.raised - FLAME.carried));
    expect(signs).toEqual([w.player.pos]); expect(z.at(-1)).toBeCloseTo(FLAME.carried, 0);
  });
  it('deux longues montées aussi, si la deuxième vient à temps', () => { const { r, signs } = start(); r.hold('raise', 50); r.step(20); r.hold('raise', 50); expect(signs.length).toBe(1); });
  it('une seule, une trop lente, ou une lanterne gardée levée ne disent rien', () => {
    const { r, signs } = start(); r.hold('raise', 200); r.wait(3); expect(signs.length).toBe(0); r.tap('raise'); r.wait(2.6); r.tap('raise'); r.wait(3); expect(signs.length).toBe(0);
  });
  it('trois montées ne font pas deux signes', () => { const { r, signs } = start(); for (let i = 0; i < 3; i++) { r.tap('raise'); r.step(24); } r.wait(1); expect(signs.length).toBe(1); });
  it('rien si la lanterne est posée, éteinte ou voilée, ni pendant un souvenir', () => {
    const twice = (r: ReturnType<typeof start>['r']) => { r.tap('raise'); r.step(24); r.tap('raise'); r.step(40); };
    const a = start(); a.r.tap('lantern'); a.r.step(30); twice(a.r); expect(a.signs.length).toBe(0); a.r.tap('lantern'); a.r.step(30); twice(a.r); expect(a.signs.length).toBe(1);
    const b = start(); b.w.lantern.lit = false; twice(b.r); expect(b.signs.length).toBe(0);
    const c = start(); c.r.press('veil', true); twice(c.r); expect(c.signs.length).toBe(0);
    const scene = { id: 'e', at: { x: 100, y: 180 }, r: 200, *play() { yield 6; } } as never, d = start({ echoes: [scene] }); d.r.ring(); d.r.until(() => d.w.inEcho, 2); twice(d.r); expect(d.signs.length).toBe(0);
  });
  it('en marchant aussi, sans un son de plus que ceux du geste', () => {
    const { r, log, signs, input } = start(); input.injectMove({ x: -.4, y: 0 }); r.step(20); log.length = 0; r.tap('raise'); r.step(20); r.tap('raise'); r.step(40); expect(signs.length).toBe(1);
    expect(log.filter(s => !s.startsWith('step_') && s !== 'lantern_swing')).toEqual(['lantern_raise', 'lantern_lower', 'lantern_raise', 'lantern_lower']);
  });
});
