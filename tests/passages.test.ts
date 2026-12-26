/** Prendre, poser, tourner : ce que l'image montre entre deux états du jeu. Un objet n'est jamais à deux endroits, ne saute jamais, et le jeu n'attend jamais l'image. */
import { describe, expect, it } from 'vitest';
import { voxelFrame } from '../src/art/voxsprite';
import type { Flip, ItemId, Vec3 } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import type { GameWorld } from '../src/world/index';
import { facingVec } from '../src/world/player';
import { bodies, play } from './world.kit';

const chars = bodies(), cache = new Map<object, { yaw: number; flip: Flip }>();
/** L'objet reconnu à son image : quelle orientation, au quart de cran. */
const pose = (m: ItemId) => { for (let y = 0; y < 16; y += .25) for (const f of [0, 1, 2] as Flip[]) cache.set(voxelFrame(MODELS[m]!, y, f), { yaw: y, flip: f }); };
/** Partout où l'image montre ce modèle en plein (le fantôme, lui, est tramé). */
const corps = (w: GameWorld, m: ItemId): (Vec3 & { yaw: number })[] => { const s = w.scene(1); return [...s.objects.filter(o => o.model === m && o.visible).map(o => ({ ...o.pos, yaw: o.yaw })), ...s.sprites.filter(q => cache.has(q.frame) && (q.alpha ?? 1) > .75 && !(q.alpha === .8)).map(q => ({ x: q.x, y: q.y, z: q.z ?? 0, yaw: cache.get(q.frame)!.yaw }))]; };
const ombres = (w: GameWorld, m: ItemId) => w.scene(1).objects.filter(o => o.model === m && o.castsShadow).map(o => o.pos);
const ecart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Lanterne posée au loin : il porte à deux mains, et l'ombre compte. */
const scene = (x = 128, y = 190, nue = true) => { const p = play({ chars, init: q => { q.addObject('chaise', { x, y, z: 0 }); } }); p.robot.walkTo(100, 190); if (nue) p.robot.tap('lantern'); p.world.player.facing = 'e'; p.robot.wait(.7); return p; };
pose('chaise');

describe('de sa place à la main', () => {
  it('le jeu l\'a pris à l\'appui ; l\'image le laisse à sa place jusqu\'au contact, puis il suit la main, d\'un seul tenant', () => {
    const { world: w, robot: r } = scene(), la = { x: 128, y: 190, z: 0 }; r.aim(128, 190, 8); r.step(2); r.press('use', true); r.step(1); r.press('use', false); expect(w.hand.item).toBe('chaise'); expect(w.objects).toHaveLength(0); expect(w.held).not.toBeNull();
    const at = w.hero.gesture!.at; expect(at).toBeGreaterThan(.1); expect(at).toBeLessThan(.15); let avant: Vec3 = la, parti = 0;
    for (let i = 1; i < 60; i++) {
      const c = corps(w, 'chaise'); expect(c, `image ${i}`).toHaveLength(1); expect(ecart(c[0]!, avant), `image ${i}`).toBeLessThan(4.5); if (i / 60 <= at) { expect(c[0]).toMatchObject(la); expect(ombres(w, 'chaise')).toEqual([la]); } else if (!parti && ecart(c[0]!, la) > 1) parti = i / 60; avant = c[0]!; r.step(1);
    }
    expect(parti).toBeLessThan(at + .06); expect(ecart(avant, w.hand.carried()!.pos)).toBeLessThan(1.5); expect(ombres(w, 'chaise')).toHaveLength(1);
  });
  it('dans son dos, il se tourne d\'abord ; un peu de biais, il ne pivote pas', () => {
    for (const [x, y, regard, attendu] of [[128, 190, 'w', 'e'], [72, 190, 'e', 'w'], [100, 222, 'n', 's'], [120, 206, 'e', 'e'], [120, 206, 's', 's']] as const) {
      const { world: w, robot: r } = scene(x, y, false); w.player.facing = regard; r.step(2); r.aim(x, y, 8); r.step(2); r.press('use', true); r.step(1); r.press('use', false); expect(w.hand.item).toBe('chaise'); expect(w.player.facing, `${x},${y} depuis ${regard}`).toBe(attendu); r.step(1); expect(w.hero.clip).toBe(`pick_l_${attendu}`);
    }
  });
  it('deux prises coup sur coup : la seconde n\'attend pas la première', () => {
    const { world: w, robot: r } = play({ chars, init: q => { q.addObject('balle', { x: 122, y: 184, z: 0 }); q.addObject('seau', { x: 126, y: 206, z: 0 }); } }); r.walkTo(100, 190); r.tap('lantern'); r.wait(.5);
    r.aim(122, 184, 4); r.step(1); r.tap('use'); expect(w.hand.item).toBe('balle'); r.tap('cancel'); r.aim(126, 206, 5); r.step(1); r.tap('use'); expect(w.hand.item).toBe('seau'); expect(w.player.bag.filter(Boolean)).toHaveLength(2); r.wait(.6); expect(w.hand.flights).toHaveLength(0);
  });
});

describe('de la main au sol', () => {
  for (const nue of [true, false]) it(nue ? 'à deux mains' : 'de sous la cape, lanterne en main', () => {
    const { world: w, robot: r, log } = scene(128, 190, nue); expect(r.pick('chaise')).toBe(true); r.wait(.8); r.aim(76, 200); r.wait(.4); log.length = 0; const g = { ...w.hand.ghost! };
    r.press('use', true); r.step(1); r.press('use', false); const but = { x: g.x, y: g.y, z: g.z }; expect(w.objects[0]!.pos).toEqual(but); { const f = facingVec(w.player.facing), dx = but.x - w.player.pos.x, dy = but.y - w.player.pos.y; expect((dx * f.x + dy * f.y) / Math.hypot(dx, dy)).toBeGreaterThan(.63); } expect(ombres(w, 'chaise')).toEqual([but]); // l'ombre était déjà là : elle n'attend pas la main
    const at = Math.round(w.hero.gesture!.at * 60); let avant: Vec3 | null = null, d = Infinity, face = 0, dit = -1;
    for (let i = 0; i < 30; i++) {
      const c = corps(w, 'chaise'); expect(c.length, `image ${i}`).toBeLessThanOrEqual(1); if (nue) expect(c, `image ${i}`).toHaveLength(1); if (c[0]) { const e = ecart(c[0], but); expect(e).toBeLessThanOrEqual(d + .01); d = e; avant = c[0]; }
      if (w.hero.image.clip.startsWith('volte')) face = i; if (dit < 0 && log.some(l => l.includes('item_put'))) dit = i; if (dit >= 0 && i > dit) expect(c[0]).toMatchObject(but); expect(ombres(w, 'chaise')).toEqual([but]); r.step(1);
    }
    // dans son dos : il se tourne d'abord, et la pose attend qu'il lui fasse face
    expect(avant).toMatchObject(but); expect(face).toBeGreaterThan(0); expect(Math.abs(dit - face - at)).toBeLessThanOrEqual(1);
  });
  it('reposé avant que la main ne l\'ait levé, il ne part de nulle part ailleurs', () => {
    const { world: w, robot: r } = scene(); r.aim(128, 190, 8); r.step(2); r.tap('use'); r.step(3); r.aim(120, 214); r.step(2); r.tap('use'); expect(w.objects).toHaveLength(1); for (let i = 0; i < 30; i++) { expect(corps(w, 'chaise').length).toBe(1); r.step(1); } expect(corps(w, 'chaise')[0]).toMatchObject(w.objects[0]!.pos);
  });
});

describe('d\'un cran à l\'autre', () => {
  const crans = (w: GameWorld, r: { step(n?: number): void }, lit: () => number) => { const vus: number[] = []; for (let i = 0; i < 14; i++) { const y = lit(); if (vus.at(-1) !== y) vus.push(y); r.step(1); } return vus; };
  it('au sol : le jeu y est déjà, l\'image et son ombre passent par les quarts de cran', () => {
    const { world: w, robot: r } = scene(), o = w.objects[0]!; r.aim(128, 190, 8); r.step(2); r.press('rotR', true); r.step(1); r.press('rotR', false); expect(o.yaw).toBe(1); const vus = crans(w, r, () => w.scene(1).objects.find(q => q.uid === o.uid)!.yaw);
    expect(vus.at(-1)).toBe(1); expect(vus.length).toBeGreaterThanOrEqual(4); expect(vus.length).toBeLessThanOrEqual(5); expect([...vus].sort((a, b) => a - b)).toEqual(vus); expect(vus[0]).toBeGreaterThanOrEqual(0);
  });
  it('en main aussi, et une molette qui file ne laisse rien traîner', () => {
    const { world: w, robot: r } = scene(); r.pick('chaise'); r.wait(.6); for (let i = 0; i < 6; i++) { r.press('rotL', true); r.step(1); r.press('rotL', false); r.step(1); } const y = w.hand.pose[w.player.slot]!.yaw; expect(y).toBe(10); r.step(12); expect(corps(w, 'chaise')[0]!.yaw).toBe(y); expect(w.held!.yaw).toBe(y);
  });
  it('ce qu\'il porte tourne avec lui, autour de lui', () => {
    const { world: w, robot: r } = play({ chars, init: q => { q.addObject('chaise', { x: 128, y: 190, z: 0 }); } }); r.walkTo(100, 200); const o = w.objects[0]!, t = w.tops(o)[0]!, b = w.addObject('balle', { x: Math.round(t.x) + 3, y: Math.round(t.y), z: t.z }, 0, 0, { pickable: true }), loin = () => { const q = w.scene(1).objects.find(k => k.uid === b.uid)!.pos; return Math.hypot(q.x - o.pos.x, q.y - o.pos.y); }, d0 = loin();
    r.aim(128, 190, 4); r.step(2); r.press('rotR', true); r.step(1); r.press('rotR', false); for (let i = 0; i < 10; i++) { expect(loin()).toBeCloseTo(d0, 0); r.step(1); }
  });
});
