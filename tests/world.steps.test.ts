/** Les pas, mesurés sur les pixels livrés : ce que la scène dessine d'un pied posé ne doit pas bouger au sol tant qu'il porte. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sliceAtlas, type AtlasJson, type CharId, type CharSet } from '../src/art/chars';
import type { Frame, Pixels, Vec2 } from '../src/core/types';
import type { Watcher } from '../src/levels/api';
import { dist } from '../src/world/geom';
import type { GameWorld } from '../src/world/index';
import { buildScene } from '../src/world/scene';
import { loadPng } from '../tools/paint/kit';
import { play, watcher } from './world.kit';

const file = (id: CharId | 'course', ext: string) => `${import.meta.dirname}/../public/art/chars/${id}.${ext}`, none: Pixels = { w: 0, h: 0, data: new Uint8ClampedArray() };
const body = (id: CharId | 'course'): CharSet => sliceAtlas({ albedo: loadPng(file(id, 'albedo.png')), geo: loadPng(file(id, 'geo.png')), mat: none }, JSON.parse(readFileSync(file(id, 'json'), 'utf8')) as AtlasJson);
const chars = { hero: body('hero'), veilleur: { ...body('veilleur'), ...body('course') }, corbeau: {} }, name = new Map<Frame, string>(); for (const set of [chars.hero, chars.veilleur]) for (const [k, c] of Object.entries(set)) c.frames.forEach((f, i) => name.set(f, `${k}#${i}`));
const hall = { art: { id: 'x', w: 1400, h: 1400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
const vec = (deg: number): Vec2 => ({ x: Math.cos(deg * Math.PI / 180), y: Math.sin(deg * Math.PI / 180) }), CAPS = Array.from({ length: 24 }, (_, i) => i * 15);

/** Semelle à plat : milieu et bas des pixels de pierre ou de cuir qui touchent le sol, en px du monde. */
function sole(f: Frame, x: number, y: number, flip: boolean): Vec2 {
  const { albedo: a, geo: g } = f.surface; let low = -1, x0 = Infinity, x1 = -Infinity;
  for (let j = a.h - 1; j >= 0; j--) for (let i = 0; i < a.w; i++) { const k = (j * a.w + i) * 4; if (!a.data[k + 3] || g.data[k + 2]! > 2) continue; if (low < 0) low = j; if (low - j < 2) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); } }
  const mid = (x0 + x1) / 2; return { x: Math.round(x) + (flip ? f.ax - mid : mid - f.ax), y: Math.round(y) - f.ay + low };
}
/** Suit les pieds dessinés pendant `n` pas de jeu. Rend le plus grand déplacement au sol d'un pied pendant un appui, et le nombre d'appuis. `flat` : images où la semelle est à plat, seules où ses pixels se comparent. */
function slip(w: GameWorld, step: () => void, n: number, last: number, flat: [number, number]) {
  const on: Record<number, { at: Vec2[]; sole: Vec2[] } | null> = {}; let worst = 0, count = 0;
  const span = (l: Vec2[]) => l.reduce((m, p) => Math.max(m, dist(p, l[0]!)), 0), end = (k: number) => { const q = on[k]; if (q) { worst = Math.max(worst, span(q.at), span(q.sole)); count++; } on[k] = null; };
  for (let t = 0; t < n; t++) {
    step(); for (const s of buildScene(w, .5).sprites) { const m = /^leg_.*#(\d+)$/.exec(name.get(s.frame) ?? ''); if (!m) continue; const k = s.flipX ? 1 : 0, i = +m[1]!; if (i > last || (s.z ?? 0) > 0) { end(k); continue; } const q = (on[k] ??= { at: [], sole: [] }), at = { x: Math.round(s.x), y: Math.round(s.y) }; q.at.push(at); if (i >= flat[0] && i <= flat[1]) q.sole.push(sole(s.frame, s.x, s.y, !!s.flipX)); }
  } return { worst, count };
}
const driven = (deg: number, anim: string, speed: number) => {
  const u = vec(deg), { world: w, robot: r } = play({ chars, room: hall, init: q => { q.player.pos = { x: 40, y: 1360 }; q.watchers.push(watcher({ pos: { x: 700, y: 700 }, state: 'script', anim })); } }), v = w.watchers[0]!;
  return { w, v, step: () => { v.pos = { x: v.pos.x + u.x * speed / 60, y: v.pos.y + u.y * speed / 60 }; r.step(); } };
};
const ronde = (path: Vec2[], o: Partial<Watcher> = {}) => { const { world: w, robot: r } = play({ chars, room: hall, init: q => { q.player.pos = { x: 40, y: 1360 }; q.watchers.push(watcher({ pos: { ...path[0]! }, path, speed: 30, ...o })); } }); return { w, r, v: w.watchers[0]!, clip: () => w.watcherAI.look(w.watchers[0]!).clip }; };

describe('un pied posé ne glisse pas', () => {
  for (const [anim, speed, last, flat] of [['walk', 30, 10, [1, 6]], ['grope', 24, 10, [1, 6]], ['wade', 18, 10, [1, 6]]] as const) it(`veilleur, ${anim}, dans toutes les directions`, () => {
    for (const deg of CAPS) { const d = driven(deg, anim, speed); d.step(); const s = slip(d.w, d.step, 420, last, [...flat]); expect(s.count, `${deg}°`).toBeGreaterThan(5); expect(s.worst, `${deg}°`).toBeLessThanOrEqual(1); }
  });
  it('veilleur, en ronde : virages, arrêts, demi-tours et remises en route compris', () => {
    const { w, r } = ronde([{ x: 600, y: 600 }, { x: 690, y: 604 }, { x: 700, y: 690 }, { x: 640, y: 650 }]), s = slip(w, () => r.step(), 60 * 40, 10, [1, 6]); expect(s.count).toBeGreaterThan(30); expect(s.worst).toBeLessThanOrEqual(1);
  });
  it('héros, dans toutes les directions et à toutes les allures', () => {
    for (const mode of [null, 'sprint', 'veil', 'raise'] as const) for (const deg of CAPS) {
      const { world: w, robot: r, input } = play({ chars, room: hall, init: q => { q.player.pos = { x: 700, y: 700 }; } }); if (mode) r.press(mode, true); input.injectMove(vec(deg)); r.step(4);
      const s = slip(w, () => r.step(), 240, 5, [1, 3]); expect(s.count, `${deg}°`).toBeGreaterThan(5); expect(s.worst, `${deg}°`).toBeLessThanOrEqual(1);
    }
  });
});

describe('à pas de loup', () => {
  const sneak = (dir: Vec2, down: boolean) => {
    const { world: w, robot: r, input } = play({ chars, room: hall, init: q => { q.player.pos = { x: 700, y: 700 }; } }); if (down) r.putLantern(700, 740); r.wait(1); const lamp = () => w.allLights().find(l => l.id === 'lanterne')!.intensity, before = lamp();
    r.press('veil', true); r.wait(1); const still = w.hero.clip; input.injectMove(dir); r.wait(.5); return { still, going: w.hero.clip, before, after: lamp() };
  };
  it('sans la lanterne, il ne cache aucune lueur sous sa cape, et la lanterne posée ne baisse pas', () => {
    for (let i = 0; i < 4; i++) { const q = sneak(vec(i * 90), true); expect(q.still).toMatch(/^veiled_[nsew]$/); expect(q.going).toMatch(/^veilwalk(go)?_[nsew]$/); expect(q.after).toBeCloseTo(q.before, 2); }
  });
  it('avec elle, il la couvre', () => { const q = sneak(vec(0), false); expect(q.still).toMatch(/^veiled_l_/); expect(q.going).toBe('veilwalk_l_e'); expect(q.after).toBeLessThan(q.before * .2); });
});

describe('la marche du veilleur', () => {
  it('montre le côté vers lequel il va', () => {
    const NAMES = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']; NAMES.forEach((d, i) => { const q = driven(i * 45, 'walk', 30); for (let t = 0; t < 120; t++) q.step(); expect(q.w.watcherAI.look(q.v).clip).toBe(`walk_${d}`); });
  });
  it('pèse : il tombe sur sa jambe plus vite qu\'il ne s\'en relève, sans changer de vitesse moyenne', () => {
    const { v, r } = ronde([{ x: 100, y: 700 }, { x: 1300, y: 700 }]); r.until(() => v.pos.x > 300, 30); const x = v.pos.x, step: number[] = []; for (let i = 0; i < 60 * 22; i++) { const a = v.pos.x; r.step(); step.push((v.pos.x - a) * 60); }
    expect((v.pos.x - x) / 22).toBeCloseTo(30, 0); expect(Math.max(...step)).toBeGreaterThan(50); expect(Math.min(...step)).toBeLessThan(22);
  });
  it('finit son pas, se tasse, écoute ou pivote, puis repart', () => {
    const { w, v, r, clip } = ronde([{ x: 600, y: 700 }, { x: 760, y: 700 }]), seen: string[] = []; r.until(() => v.anim === 'walk', 10); for (let i = 0; i < 60 * 9; i++) { r.step(); if (seen[seen.length - 1] !== clip()) seen.push(clip()); }
    expect(seen.slice(0, 5)).toEqual(['part_e', 'walk_e', 'halt_e', 'spin_cw', 'idle_w']); expect(seen).toContain('go_w'); const l = w.watcherAI.look(v); expect(l.legs).toHaveLength(2);
  });
  it('surpris, il se tourne et écoute, sans jamais refaire un geste d\'arrêt', () => {
    const { w, v, r, clip } = ronde([{ x: 400, y: 700 }, { x: 900, y: 700 }]), seen: string[] = []; r.until(() => v.pos.x > 500, 20); w.noise({ x: 505, y: 580 }, 260); r.until(() => { if (seen[seen.length - 1] !== clip()) seen.push(clip()); return v.state === 'cherche' && v.anim === 'walk' && clip() === 'walk_n'; }, 8);
    expect(seen.filter(c => c.startsWith('halt'))).toEqual([]); expect(seen).toContain('listen_n'); expect(seen).toContain('go_n');
  });
  it('de l\'alerte au coup, chaque geste finit dans le suivant : il plonge, court, se cabre, et ses bras tombent', () => {
    for (const cote of [1, -1] as const) {
      const { w, v, r, clip } = ronde([{ x: 700, y: 700 }], { facing: cote }), d = cote === 1 ? 'e' : 'w', vus: string[] = [], chute: number[] = []; w.player.pos = { x: 700 + cote * 90, y: 700 };
      r.until(() => v.anim === 'alert', 10); r.until(() => { const c = clip(), l = w.watcherAI.look(v); if (vus[vus.length - 1] !== c) vus.push(c); if (c.startsWith('chute')) chute.push(v.animTime); else if (v.anim === 'slam' && v.animTime > .4999) expect(Math.floor(l.time * 20)).toBeGreaterThanOrEqual(10); return v.anim === 'slam' && v.animTime > 1; }, 10);
      expect(vus).toEqual(['alert', 'fond', 'charge', 'elan', 'slam', 'chute', 'slam'].map(q => `${q}_${d}`)); expect(chute.map(t => Math.round(t * 60))).toEqual([28, 29]);
    }
  });
  it('un lieu change sa pose : aucune image de l\'ancienne ne revient, il s\'arrête et se tourne avant de prendre la nouvelle, puis rattrape son instant', () => {
    const { w, v, r, clip } = ronde([{ x: 700, y: 700 }], { state: 'script', anim: 'salue', cap: 0 }), vu = () => w.watcherAI.look(v); r.wait(2); const avant = vu(); v.anim = 'dort_debout'; v.animTime = .3; expect(vu().clip).toBe(avant.clip); expect(vu().time).toBeCloseTo(avant.time, 5);
    const suite: string[] = []; for (let i = 0; i < 180; i++) { r.step(); if (suite[suite.length - 1] !== clip()) suite.push(clip()); } expect(suite).toEqual(['reveil_debout_e', 'sursaut_e', 'reveil_debout_e', 'dort_debout_e']);
    v.anim = 'idle'; r.wait(1); v.cap = Math.PI; v.anim = 'penche_ecoute'; v.animTime = 0; suite.length = 0; for (let i = 0; i < 180; i++) { r.step(); if (suite[suite.length - 1] !== clip()) suite.push(clip()); } expect(suite[0]).toMatch(/^spin_/); expect(suite[suite.length - 1]).toBe('penche_ecoute_w'); expect(suite).toHaveLength(2); expect(vu().time).toBeCloseTo(v.animTime, 1);
  });
  it('à l\'arrêt, ses deux pieds reviennent sous lui, chacun avec un appui', () => {
    const { w, v, r } = ronde([{ x: 600, y: 700 }, { x: 760, y: 700 }, { x: 900, y: 700 }]); r.until(() => v.anim === 'walk', 10); r.until(() => v.anim !== 'walk', 20); r.wait(1.2); for (const l of w.watcherAI.look(v).legs) { expect(dist(l.at, v.pos)).toBeLessThan(13); expect(l.sole).not.toBeNull(); }
  });
});
