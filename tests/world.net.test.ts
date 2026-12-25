import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { AudioEngine, SfxOpts, Silence, Vec2 } from '../src/core/types';
import { createInput } from '../src/input/input';
import type { Level, World } from '../src/levels/api';
import { rectPoly } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play, room } from './world.kit';

/** Un son que l'on peut réécouter : à chaque pas, ce que chaque boucle a reçu, le silence en cours, la musique. */
function tape() {
  const live = new Map<string, SfxOpts>(), stops: string[] = [], music: string[] = []; let hush: Silence | null = null, ear: Vec2 = { x: 0, y: 0 };
  const audio: AudioEngine = { ...quietAudio(), loop: (k, _id, o) => { if (o) live.set(k, { ...o }); else { live.delete(k); stops.push(k); } }, music: id => { music.push(id); }, hush: s => { hush = s; }, place: () => { hush = null; }, listener: (x, y) => { ear = { x, y }; } };
  return { audio, live, stops, music, get hush() { return hush; }, get ear() { return ear; } };
}
const wide = (id: string, w: number) => room({ id, art: { id, w, h: 270, albedo: '', geo: '', mat: '' }, solids: [rectPoly(0, 0, w, 100)], voids: [], occluders: [], screens: [{ id: 'mur', y: 100, x0: 0, x1: w, z0: 0, z1: 90 }], motes: 30, spawn: { start: { x: 300, y: 180 }, suite: { x: 500, y: 180 } } });

/** Deux salles qui se raccordent : x = 700 dans la première est x = 500 dans la seconde. */
function pair(o: { late?: number; first?: (w: World) => void; then?: (w: World) => void } = {}) {
  const sound = tape(), input = createInput(), asked: string[] = [], gone: string[] = []; let wait = Infinity;
  const loops = (w: World) => { w.audio.loop('coeur', 'hum', { gain: .6 }); };
  const a: Level = { id: 'puits', room: wide('a', 1200), echoes: [], init: w => { w.audio.music('puits', 1); w.audio.loop('vent', 'wind', { gain: .5 }); w.audio.loop('eau', 'water', { x: 720, y: 150, gain: .4 }); w.puppet('ombre', { kind: 'enfant', x: 700, screenId: 'mur', anim: 'marche' }); w.prepare('lavoir'); o.first?.(w); }, update: loops };
  const b: Level = { id: 'lavoir', room: wide('b', 1600), echoes: [], init: w => { const was = w.arrival!.puppets.get('ombre')!; w.puppet('ombre', { ...was, x: was.x - 200 }); w.camera.focus = { x: w.arrival!.camera.x - 200 + 240, y: 135 }; w.camera.snap(); o.then?.(w); }, update: loops };
  const world = createWorld({ audio: sound.audio, input, models: MODELS, onGoto: (l, c) => { gone.push(l + ':' + c); }, onPrepare: l => { asked.push(l); wait = o.late ?? 0; }, ready: () => (wait-- <= 0 ? b : null) });
  world.enter(a, 'start'); const robot = new Robot({ world, input, step: () => { input.update(); world.step(); } }); robot.wait(1.5);
  return { world, robot, input, sound, asked, gone };
}

describe('passage sans noir', () => {
  it('un lieu qui reprend le décor d\'un autre le demande sous son vrai nom, sinon le mur devient noir quand on en charge un troisième', () => {
    const { world: w } = play({ room: { id: 'fond', art: { ...room().art, id: 'puits' } } }); expect(w.room.id).toBe('fond'); expect(w.scene().roomId).toBe('puits');
  });
  it('pas une image perdue : la première image du nouveau lieu suit la dernière de l\'ancien, au pixel près', () => {
    const { world: w, robot: r, input, asked } = pair({ late: 0, first: q => { q.camera.focus = { x: 700, y: 135 }; q.camera.snap(); } }); expect(asked).toEqual(['lavoir']); input.injectMove({ x: 1, y: 0 });
    const shots: { room: string; x: number; kid: number; anim: number; fade: number; flash: number; vig: number; motes: number[]; time: number }[] = [];
    const shoot = () => { const s = w.scene(), k = w.puppets.get('ombre')!; shots.push({ room: s.roomId, x: s.cam.x, kid: k.x - s.cam.x, anim: k.animTime, fade: s.post.fade, flash: s.post.flash, vig: s.post.vignette, motes: s.particles.map(p => p.x - s.cam.x), time: s.time }); };
    for (let i = 0; i < 20; i++) { r.step(); shoot(); } w.goto('lavoir', 'suite', { net: true }); for (let i = 0; i < 20; i++) { r.step(); shoot(); }
    const cut = shots.findIndex(s => s.room === 'b'); expect(cut).toBe(20); expect(shots.slice(cut).every(s => s.room === 'b')).toBe(true);
    for (const [i, s] of shots.entries()) { expect(s.fade).toBe(0); expect(s.flash).toBe(0); expect(s.vig).toBe(shots[0]!.vig); if (i) expect(s.time - shots[i - 1]!.time).toBeCloseTo(1 / 60, 5); }
    const p = shots[cut - 1]!, n = shots[cut]!; expect(n.x).toBe(p.x - 200); expect(Math.abs(n.kid - p.kid)).toBeLessThan(1.1); expect(n.anim).toBeGreaterThanOrEqual(p.anim); expect(n.motes.length).toBeGreaterThan(20);
    const same = n.motes.filter(m => p.motes.some(q => Math.abs(q - m) < .2)).length; expect(same / n.motes.length).toBeGreaterThan(.9);
  });
  it('pas un son perdu : la musique, le silence voulu et les boucles reprises continuent ; les autres s\'éloignent sans sauter', () => {
    const { world: w, robot: r, sound } = pair(); r.walkTo(700, 180); w.audio.hush!({ depth: .9, fade: 1 }); r.wait(1); const songs = sound.music.length, before = { ...sound.live.get('eau')! }, far = before.x! - sound.ear.x; sound.stops.length = 0;
    w.goto('lavoir', 'suite', { net: true }); const wind: number[] = [], heart: (number | undefined)[] = [];
    for (let i = 0; i < 120; i++) { r.step(); heart.push(sound.live.get('coeur')?.gain); if (sound.live.has('vent')) wind.push(sound.live.get('vent')!.gain!); if (i === 2) { expect(w.level.id).toBe('lavoir'); expect(Math.abs(sound.live.get('eau')!.x! - sound.ear.x - far)).toBeLessThan(2); } expect(sound.hush?.depth).toBe(.9); }
    expect(heart.every(g => g === .6)).toBe(true); expect(sound.stops).not.toContain('coeur'); expect(sound.music.length).toBe(songs);
    expect(wind.length).toBeGreaterThan(70); wind.forEach((g, i) => { if (i) { expect(g).toBeLessThanOrEqual(wind[i - 1]!); expect(wind[i - 1]! - g).toBeLessThan(.01); } }); expect(wind.at(-1)).toBeLessThan(.02); expect(sound.live.has('vent')).toBe(false); expect(sound.live.has('eau')).toBe(false);
  });
  it('si le lieu n\'est pas encore prêt, on continue de jouer ici, puis on passe ; s\'il ne vient jamais, un noir', () => {
    const { world: w, robot: r, input } = pair({ late: 90 }); w.goto('lavoir', 'suite', { net: true }); w.goto('seuil', 'start'); input.injectMove({ x: 1, y: 0 }); const x = w.player.pos.x; r.step(30); expect(w.level.id).toBe('puits'); expect(w.player.pos.x).toBeGreaterThan(x + 15); r.step(70); expect(w.level.id).toBe('lavoir'); expect(w.player.pos.x).toBeGreaterThan(499);
    const q = pair({ late: 1e9 }); q.world.goto('lavoir', 'suite', { net: true }); q.robot.wait(8); expect(q.gone).toEqual(['lavoir:suite']); expect(q.world.scene().post.fade).toBe(1);
  });
  it('`arrival` ne vaut que pendant l\'arrivée, et un passage ordinaire remet tout à neuf', () => {
    let seen: World['arrival'] = null; const { world: w, robot: r, sound } = pair({ then: q => { seen = q.arrival; } }); w.goto('lavoir', 'suite', { net: true }); r.step(2); expect(seen!.level).toBe('puits'); expect(seen!.puppets.has('ombre')).toBe(true); expect(w.arrival).toBeNull();
    w.enter({ id: 'seuil', room: wide('c', 480), echoes: [], init: () => {}, update: () => {} }, 'start'); expect([...sound.live.keys()]).toEqual([]); expect(w.post.fade).toBeGreaterThan(.9);
  });
  it('le générique reçoit les traces de la partie', () => { const got: Record<string, number[]>[] = [], w = createWorld({ audio: quietAudio(), input: createInput(), models: MODELS, onCredits: t => { got.push(t); } }); w.enter({ id: 'puits', room: room(), echoes: [], init: () => {}, update: () => {} }, 'start'); w.trace('note', [3]); w.credits(); expect(got[0]!.note).toEqual([3]); expect(w.player.frozen).toBe(true); });
});
