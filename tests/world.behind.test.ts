import { describe, expect, it } from 'vitest';
import { dist } from '../src/world/geom';
import { GESTES, OBJETS, PLEIN } from '../src/world/traces';
import { play, watcher } from './world.kit';

/** Une salle assez profonde pour qu'il y ait un « derrière ». */
const deep = (o: Parameters<typeof play>[0] = {}) => {
  const g = play({ ...o, room: { art: { id: 'essai', w: 480, h: 400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [], spawn: { start: { x: 240, y: 150 } }, ...o.room } }), w = g.world;
  w.player.facing = 'n'; return { ...g, w, r: g.robot, kid: () => w.puppets.get('dos') ?? null, knocks: () => g.log.filter(s => s === 'knock').length };
};
const place = (e: { x: number; floor?: { y: number } }) => ({ x: e.x, y: e.floor!.y });

describe('derrière lui', () => {
  it('trois coups dans son dos, une ombre au bas de l\'image, puis plus personne ; une seule fois par partie', () => {
    const { w, r, kid, knocks } = deep(); w.behind('essai', { knocks: 3 }); r.wait(.5); const e = kid()!, at = place(e); expect(knocks()).toBe(0);
    expect(at.y).toBeGreaterThan(w.player.pos.y + 40); expect(dist(at, w.player.pos)).toBeGreaterThan(60); expect(at.y + e.floor!.dy).toBeLessThan(w.cameraPos.y + 270); expect(e.floor!.dy).toBeGreaterThan(20);
    const times: number[] = []; let n = 0; for (let i = 0; i < 180; i++) { r.step(); if (knocks() > n) { n = knocks(); times.push(i / 60); } }
    expect(times.length).toBe(3); expect(times[1]! - times[0]!).toBeCloseTo(.38, 1); expect(times[2]! - times[1]!).toBeCloseTo(.38, 1);
    expect(w.flags.dos_essai).toBe(-1); r.wait(5); expect(kid()).not.toBeNull(); r.wait(6); expect(kid()).toBeNull(); expect(knocks()).toBe(3);
    w.behind('essai', { knocks: 3 }); r.wait(3); expect(kid()).toBeNull();
  });
  it('si on vient vers lui il reste, s\'assoit et regarde, puis s\'en va quand on s\'éloigne', () => {
    const { w, r, kid } = deep(); w.behind('essai', { knocks: 2 }); r.wait(1); const at = place(kid()!); r.walkTo(at.x, at.y, { near: 48 }); expect(w.flags.dos_essai).toBe(1);
    r.wait(14); expect(kid()!.anim).toBe('assis'); expect(kid()!.lookAt).toBeDefined(); expect(kid()!.eyes).toBeGreaterThan(.3);
    r.walkTo(at.x > 240 ? 60 : 420, 60); r.wait(5); expect(kid()).toBeNull();
  });
  it('assis, il finit par s\'en aller même si on reste', () => { const { w, r, kid } = deep(); w.behind('essai', { knocks: 1 }); r.wait(1); const at = place(kid()!); r.walkTo(at.x, at.y, { near: 40 }); r.wait(36); expect(kid()).not.toBeNull(); r.wait(8); expect(kid()).toBeNull(); });
  it('jamais pendant un souvenir, une alerte ou une cinématique : il attend', () => {
    const scene = { id: 'e', at: { x: 240, y: 150 }, r: 200, *play() { yield 6; } } as never;
    const { w, r, kid } = deep({ echoes: [scene] }); r.ring(); r.until(() => w.inEcho, 2); w.behind('essai', { knocks: 3 }); r.wait(4); expect(w.inEcho).toBe(true); expect(kid()).toBeNull(); expect(w.flags.dos_essai).toBeUndefined();
    r.until(() => !w.inEcho, 9); w.player.frozen = true; r.wait(2); expect(kid()).toBeNull(); w.player.frozen = false;
    const v = watcher({ pos: { x: 440, y: 60 }, path: [], state: 'script' }); w.watchers.push(v); for (let i = 0; i < 40; i++) { v.state = 'ecoute'; r.step(1); expect(kid()).toBeNull(); } w.watchers.pop(); r.wait(.5); expect(kid()).not.toBeNull();
  });
  it('un souvenir ou une extinction l\'emporte sans un geste', () => { const { w, r, kid } = deep(); w.behind('essai', { knocks: 3 }); r.wait(1.5); expect(kid()).not.toBeNull(); w.snuff(); r.wait(2.2); expect(kid()).toBeNull(); r.wait(6); expect(kid()).toBeNull(); expect(w.flags.dos_essai).toBeUndefined(); /* la salle a recommencé, ceci avec */ });
  it('la place demandée par le niveau, et aucun son de niveau déclenché par ses coups', () => {
    const heard: string[] = [], { w, r, kid } = deep({ level: { onPuppetEvent: (_, id, ev) => { heard.push(id + ev); } } }); w.behind('essai', { knocks: 3, at: { x: 300, y: 230 } }); r.wait(4); expect(place(kid()!)).toEqual({ x: 300, y: 230 }); expect(heard).toEqual([]);
  });
  it('jamais là où un drap ou un meuble le cacherait, ni sur l\'eau', () => {
    const { w, r, kid } = deep({ room: { screens: [{ id: 'drap', y: 330, x0: 0, x1: 235, z0: 0, z1: 120, cloth: true }], floors: [{ poly: [{ x: 235, y: 180 }, { x: 300, y: 180 }, { x: 300, y: 400 }, { x: 235, y: 400 }], mat: 'water' }] } });
    w.behind('essai', { knocks: 3 }); r.wait(1); expect(kid()!.x).toBeGreaterThan(300);
  });
  it('dix secondes de gestes partent dans les traces, lanterne et objet en main compris', () => {
    const { w, r } = deep({ init: q => { q.player.bag[0] = 'manteau'; } }); r.tap('slot1'); r.step(20); w.behind('essai', { knocks: 3 }); r.wait(3); r.tap('rotR'); r.tap('lantern'); r.wait(9);
    const t = w.traces.data.dos_essai!, head = t.slice(0, 7), rows = t.slice(7); expect(head.slice(3, 5)).toEqual([1, 1]); expect(rows.length).toBe(4 * 40);
    expect(rows.slice(0, 3)).toEqual([240, 150, 4]); const hand = (i: number) => rows[i * 4 + 3]!; expect(Math.floor(hand(0) / 48)).toBe(OBJETS.indexOf('manteau') + 1); expect(hand(39) % 16).toBe((hand(0) + 1) % 16); expect(rows[39 * 4 + 2]! & 4).toBe(0);
    const g = w.traces.data.dos_essai_gestes!; expect(g.length).toBe(3); expect(GESTES[g[1]! - 1]).toBe('put'); expect(g[0]).toBeGreaterThan(200); expect(t.length).toBeLessThan(PLEIN); expect(t.every(Number.isInteger)).toBe(true);
  });
});
