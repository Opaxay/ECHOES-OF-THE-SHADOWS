/** Chaque geste a son bruit, à l'image où la main, le pied ou le genou touche, avec sa matière et son sol. */
import { describe, expect, it } from 'vitest';
import type { SfxId, SfxOpts } from '../src/core/types';
import { bodies, play, watcher } from './world.kit';

type Heard = { t: number; id: SfxId; o: SfxOpts };
const CHARS = bodies(), HAND = new Set<SfxId>(['item_take', 'item_put', 'item_drop', 'item_refuse', 'item_rotate', 'item_flip', 'bag_open', 'bag_close', 'touch', 'lantern_take', 'lantern_put', 'lantern_raise', 'lantern_lower', 'lantern_veil', 'kneel', 'rise', 'land', 'grip', 'cape', 'lantern_swing']);
function start(o: Parameters<typeof play>[0] = {}) {
  const g = play({ chars: CHARS, ...o }), heard: Heard[] = []; let n = 0;
  const { world, robot } = g, sfx = world.audio.sfx, step = world.step.bind(world); world.audio.sfx = (id, q = {}) => { heard.push({ t: n, id, o: q }); sfx(id, q); }; world.step = () => { n++; step(); };
  return { ...g, heard, now: () => n, ids: () => heard.filter(h => HAND.has(h.id)).map(h => h.id), only: (id: SfxId) => heard.filter(h => h.id === id), clear: () => { heard.length = 0; }, w: world, r: robot };
}
const cloth = { mat: 'cloth' as const, poly: [{ x: 120, y: 170 }, { x: 170, y: 170 }, { x: 170, y: 210 }, { x: 120, y: 210 }] };

describe('mains et sac', () => {
  it('sortir, refuser, ranger : trois bruits, jamais celui d\'un autre geste', () => {
    const { r, w, ids, only } = start({ init: q => { q.player.bag[0] = 'chaise'; } }); r.tap('slot1'); expect(ids()).toEqual(['bag_open']); expect(only('bag_open')[0]!.o.of).toBe('chaise');
    w.hand.ghost!.ok = false; r.aim(100, 60); r.step(2); if (!w.hand.ghost!.ok) { r.tap('use'); expect(ids().at(-1)).toBe('item_refuse'); expect(w.player.bag[0]).toBe('chaise'); }
    r.tap('cancel'); expect(ids().at(-1)).toBe('bag_close'); expect(ids()).not.toContain('item_take'); expect(ids()).not.toContain('bag_full');
  });
  it('prendre et poser sonnent selon l\'objet et ce qui le porte', () => {
    const { r, w, only } = start({ room: { floors: [cloth] }, init: q => { q.addObject('seau', { x: 140, y: 190, z: 0 }); } });
    r.pick('seau'); r.step(20); expect(only('item_take')).toHaveLength(1); expect(only('item_take')[0]!.o).toMatchObject({ of: 'seau', on: 'cloth' });
    r.place('seau', 100, 160); r.step(20); expect(only('item_put')).toHaveLength(1); expect(only('item_put')[0]!.o).toMatchObject({ of: 'seau', on: 'stone' });
    w.removeObject(w.objects[0]!.uid); w.player.bag[0] = 'pot'; r.walkTo(96, 216); r.place('pot', 66, 212); r.step(20); expect(w.objects[0]!.pos.z).toBe(22); expect(only('item_put').at(-1)!.o).toMatchObject({ of: 'pot', on: 'stone' });
  });
  it('un objet privé d\'appui tombe : on l\'entend tomber, pas être posé', () => {
    const { r, w, only } = start({ init: q => { q.addObject('chaise', { x: 140, y: 190, z: 0 }); q.addObject('balle', { x: 140, y: 190, z: q.supportAt(140, 190) }); } });
    const high = w.objects.find(o => o.model === 'balle')!.pos.z; expect(high).toBeGreaterThan(8); r.pick('chaise'); r.step(40); expect(only('item_drop')).toHaveLength(1); expect(only('item_drop')[0]!.o).toMatchObject({ of: 'balle', on: 'stone' }); expect(only('item_put')).toHaveLength(0);
  });
  it('la main se pose sur un point d\'usage, puis seulement il répond', () => {
    const used: number[] = []; let g: ReturnType<typeof start>; // eslint-disable-line prefer-const
    g = start({ init: q => { q.hotspots.push({ id: 'h', x: 120, y: 170, r: 26, enabled: true }); }, level: { onUse: () => { used.push(g.now()); } } });
    g.r.use('h'); g.r.step(20); expect(g.only('touch')).toHaveLength(1); expect(used).toEqual([g.only('touch')[0]!.t]);
  });
});

describe('lanterne et corps', () => {
  it('lever, baisser, voiler : un bruit par geste', () => {
    const { r, w, ids, input } = start(); input.inject('raise', true); r.step(30); expect(ids()).toEqual(['lantern_raise']); input.inject('raise', false); r.step(30); expect(ids()).toEqual(['lantern_raise', 'lantern_lower']);
    input.inject('veil', true); r.step(30); input.inject('veil', false); r.step(30); expect(ids().slice(2)).toEqual(['lantern_veil', 'lantern_veil']); expect(w.player.veiled).toBe(false);
  });
  it('l\'anse tinte au départ et à l\'arrêt, jamais pendant la marche ; le manteau claque au demi-tour', () => {
    const { r, w, only } = start(); w.hero.teleport({ x: 60, y: 250 }, 0); r.step(30); r.hold('right', 90); r.step(30); expect(only('lantern_swing')).toHaveLength(2); expect(only('cape')).toHaveLength(0);
    // à petits pas, elle se tait : sinon elle tinterait sans arrêt
    r.hold('left', 20); r.step(20); r.hold('left', 20); r.step(20); expect(only('lantern_swing')).toHaveLength(2);
    const n = only('cape').length; r.hold('left', 30); r.hold('right', 20); expect(only('cape')).toHaveLength(n + 1);
  });
  it('s\'agenouiller et se relever : à l\'image du genou, une seule fois', () => {
    const { r, w, only, now } = start(); const t = now(); w.player.frozen = true; w.player.anim = 'kneel'; r.step(90); expect(only('kneel')).toHaveLength(1); expect((only('kneel')[0]!.t - t) / 60).toBeCloseTo(6 / 12, 1);
    w.player.anim = 'rise'; r.step(90); expect(only('rise')).toHaveLength(1);
  });
  it('la montée a ses prises, régulières et jamais en rafale, et l\'arrivée en haut son pas', () => {
    const { r, w, only, input } = start({ init: q => { q.setLadder('l', true, { x: 90, y: 0, w: 16, h: 90 }); q.setPlatform('galerie', true, { x: 70, y: 94, w: 60, h: 6 }, 90); } });
    r.walkTo(98, 112); input.inject('up', true); r.step(200); input.inject('up', false); r.step(2); expect(w.player.z).toBe(90); const n = only('grip').length; expect(n).toBeGreaterThan(3);
    const gaps = only('grip').slice(1).map((h, i) => h.t - only('grip')[i]!.t); expect(Math.max(...gaps.slice(1)) - Math.min(...gaps.slice(1))).toBeLessThan(4); expect(Math.min(...gaps.slice(1))).toBeGreaterThan(14);
  });
});

describe('l\'extinction', () => {
  it('le bronze touche à 0,63 s ; on n\'entend qu\'un corps qu\'on écrase, aucun métal, et rien d\'autre avant le réveil', () => {
    const { r, w, heard, only, now, clear } = start({ room: { floors: [cloth] }, init: q => { q.watchers.push(watcher({ pos: { x: 160, y: 190 }, state: 'script' })); } });
    w.hero.teleport({ x: 140, y: 190 }, 0); r.step(5); clear(); const t = now(); w.snuff(w.watchers[0]); while (w.post.snuff < .341) r.step(1); const choc = now(); r.step(110 - (choc - t));
    expect((choc - t) / 60).toBeCloseTo(.63, 1); expect(w.watchers[0]!.anim).toBe('slam'); const cri = only('capture_ecrase'); expect(cri).toHaveLength(1);
    // demandé avant le choc, pour que le vide se fasse ; il frappe à l'image où le bronze touche
    const vide = cri[0]!.o.delay!; expect(vide).toBeGreaterThan(.1); expect(vide).toBeLessThan(.4); expect(cri[0]!.t + vide * 60).toBeCloseTo(choc, 5); expect([...new Set(heard.map(h => h.id))].sort()).toEqual(['cape', 'capture_ecrase']); expect(heard.filter(h => h.t > cri[0]!.t)).toEqual([]);
  });
});
