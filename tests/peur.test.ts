/** La peur : quand elle monte, où elle s'arrête, qui la chasse ; ce qu'on entend battre et où ; et l'image des silences qui comptent. */
import { describe, expect, it } from 'vitest';
import type { AudioEngine } from '../src/core/types';
import type { EchoScene, PeurDuLieu } from '../src/levels/api';
import { dist } from '../src/world/geom';
import { play, watcher } from './world.kit';

const hall = { art: { id: 'x', w: 2600, h: 300, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
/** Une grande salle nue, un veilleur à `d` px, et ce que le moteur sonore entendrait. */
function jeu(d: number, o: { peur?: PeurDuLieu; echoes?: EchoScene[]; ronde?: number; seul?: boolean } = {}) {
  const sons: { id: string; x?: number; y?: number; gain?: number }[] = [], dit: number[] = [], g = play({ room: hall, echoes: o.echoes, level: o.peur ? { peur: o.peur } : {}, init: q => { q.player.pos = { x: 900, y: 200 }; if (!o.seul) q.watchers.push(watcher({ pos: { x: 900 - d, y: 200 }, path: [{ x: 900 - d, y: 200 }], speed: 30 })); } }), w = g.world;
  const sfx = w.sfx.bind(w); w.sfx = (id, at, q) => { if (/_bronze$/.test(id)) sons.push({ id, x: at?.x, y: at?.y, gain: q?.gain }); sfx(id, at, q); };
  (w as unknown as { deps: { audio: AudioEngine } }).deps.audio.peur = k => { dit.push(k); };
  const post = () => w.scene(1).post, fuit = (s: number) => { g.robot.press('sprint', true); g.input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < s * 60; i++) { w.hero.breath = 1; g.robot.step(); } g.input.injectMove({ x: 0, y: 0 }); g.robot.press('sprint', false); };
  return { ...g, w, r: g.robot, v: w.watchers[0]!, sons, dit, post, fuit, k: () => post().peur ?? 0 };
}

describe('la peur', () => {
  it('loin de lui, rien : ni gris, ni battement, et le moteur sonore n\'en sait rien', () => {
    const p = jeu(600); p.r.press('veil', true); p.r.step(240); expect(p.k()).toBe(0); expect(p.post().battement).toBeLessThan(.001); expect(p.sons).toEqual([]); expect(p.dit.every(k => k === 0)).toBe(true);
  });
  it('il passe près de nous sans rien savoir : elle vient déjà, d\'autant plus qu\'il est près, sans jamais aller loin', () => {
    const force = (d: number) => { const p = jeu(d); p.r.press('veil', true); p.r.step(20); p.v.pos = { x: 900 - d, y: 200 }; let m = 0; for (let i = 0; i < 90 && p.v.state === 'ronde'; i++) { p.r.step(); m = Math.max(m, p.k()); } return m; };
    const loin = force(170), pres = force(90); expect(loin).toBeGreaterThan(0); expect(pres).toBeGreaterThan(loin + .1); expect(pres).toBeLessThan(.4);
  });
  it('elle monte quand il écoute puis cherche, elle est entière quand il court, et revient lentement', () => {
    const p = jeu(85), au: Partial<Record<string, number>> = {}; for (let i = 0; i < 600 && p.v.state !== 'charge'; i++) { p.r.step(); au[p.v.state] = Math.max(au[p.v.state] ?? 0, p.k()); }
    expect(p.v.state).toBe('charge'); expect(au.ecoute!).toBeGreaterThan(au.ronde ?? 0); expect(au.ecoute!).toBeLessThan(.7); p.fuit(4); expect(p.w.inSnuff).toBe(false); expect(p.k()).toBeGreaterThan(.97); expect(p.dit.at(-1)).toBeGreaterThan(.97);
    p.r.press('veil', true); expect(p.r.until(() => p.v.state === 'retour', 20)).toBe(true); const a = p.k(); p.r.step(30); const b = p.k(); expect(b).toBeGreaterThan(a * .4); p.w.watchers.length = 0; p.r.step(600); expect(p.k()).toBeLessThan(.02);
  });
  it('ce qui bat est dans sa poitrine : là où il est, plus vite et plus fort quand il court, jamais le coeur du dernier chapitre', () => {
    const p = jeu(85); p.r.until(() => p.v.state === 'charge', 10); p.fuit(1); const n = p.sons.length; p.sons.length = 0; let ecart = 0, bat = 0; const vus: number[] = [];
    for (let i = 0; i < 240; i++) { const m = p.sons.length; p.input.injectMove({ x: 1, y: 0 }); p.w.hero.breath = 1; p.r.press('sprint', true); p.r.step(); bat = Math.max(bat, p.post().battement ?? 0); if (p.sons.length > m) { const s = p.sons.at(-1)!; ecart = Math.max(ecart, dist({ x: s.x!, y: s.y! }, p.v.pos)); if (s.id === 'coeur_bronze') vus.push(i); } }
    expect(n).toBeGreaterThan(0); expect(ecart).toBeLessThan(8); expect(vus.length).toBeGreaterThanOrEqual(7); expect(vus.length).toBeLessThanOrEqual(10); expect(bat).toBeGreaterThan(.9); expect(p.sons.some(s => s.id === 'souffle_bronze')).toBe(true); expect(p.log).not.toContain('heart');
  });
  it('la capture : elle tient jusqu\'au choc, le noir l\'emporte, plus rien ne bat, et la salle recommence sans elle', () => {
    const p = jeu(60); expect(p.r.until(() => p.w.inSnuff, 15)).toBe(true); const n = p.sons.length; p.r.step(6); expect(p.k()).toBeGreaterThan(.9);
    expect(p.r.until(() => p.w.post.snuff > .4, 3)).toBe(true); expect(p.dit.at(-1)).toBe(0); expect(p.r.until(() => p.w.post.snuff > .6 || p.w.snuffing.dark > 0, 5)).toBe(true); expect(p.k()).toBe(0); expect(p.sons.length).toBe(n);
  });
  it('un souvenir la chasse, tout de suite', () => {
    const scene: EchoScene = { id: 'e', at: { x: 900, y: 200 }, r: 200, play: function* () { yield 20; } }, p = jeu(85, { echoes: [scene] }); p.r.until(() => p.v.state === 'charge', 10); p.fuit(1); expect(p.k()).toBeGreaterThan(.9); const n = p.sons.length;
    p.w.playEcho(scene); p.r.step(90); expect(p.w.inEcho).toBe(true); expect(p.k()).toBeLessThan(.02); expect(p.dit.at(-1)).toBeLessThan(.02); expect(p.sons.length).toBe(n);
  });
  it('un lieu où l\'on se cache : une peur de fond, plus forte quand on nous cherche, et rien quand il n\'y a plus rien à craindre', () => {
    let danger: number | null = null; const p = jeu(0, { seul: true, peur: { fond: .5, danger: () => danger } }); p.r.step(200); expect(p.k()).toBe(0);
    danger = 0; p.r.step(30); const tot = p.k(); expect(tot).toBeGreaterThan(.05); expect(tot).toBeLessThan(.35); p.r.step(400); expect(p.k()).toBeCloseTo(.5, 1); expect(p.sons).toEqual([]);
    danger = 1; p.r.step(120); expect(p.k()).toBeGreaterThan(.85); expect(p.k()).toBeLessThan(.95); danger = 0; p.r.step(400); expect(p.k()).toBeCloseTo(.5, 1); danger = null; p.r.step(600); expect(p.k()).toBe(0);
    const q = jeu(0, { seul: true, peur: { fond: .4 } }); q.r.step(400); expect(q.k()).toBeCloseTo(.4, 1);
  });
});

describe('un silence qui sature', () => {
  const brule = (p: ReturnType<typeof jeu>) => p.post().brule ?? 0;
  it('seulement si on le demande ; il monte lentement, et le retour du son rend l\'image d\'un coup', () => {
    const p = jeu(0, { seul: true }); p.w.audio.hush?.({ depth: 1, fade: .5 }); p.r.step(300); expect(brule(p)).toBe(0); p.w.audio.hush?.({ depth: 1, fade: .5, brule: 4 }); p.r.step(60); expect(brule(p)).toBeLessThan(.12); p.r.step(200); expect(brule(p)).toBe(1); p.w.audio.hush?.(null, 3); p.r.step(12); expect(brule(p)).toBe(0);
  });
  it('un silence qui continue sans saturer rend l\'image aussi ; un souvenir, un changement de salle ne la gardent jamais', () => {
    const p = jeu(0, { seul: true }), plein = () => { p.w.audio.hush?.({ depth: 1, fade: 0, brule: 1 }); p.r.step(80); expect(brule(p)).toBe(1); }; plein(); p.w.audio.hush?.({ depth: 1, fade: 0 }); p.r.step(12); expect(brule(p)).toBe(0); expect(p.w.hushes.depth).toBe(1);
    plein(); p.w.enter(p.w.level, 'start'); expect(brule(p)).toBe(0);
  });
});
