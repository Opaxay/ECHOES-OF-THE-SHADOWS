/** L'arche jouée par de vraies entrées : les deux issues, le raccourci, les erreurs, et la dernière image. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import arche from '../src/levels/arche';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { singe } from '../tools/singe';

function start(point = 'start', bag: ItemId[] = [], flags: Record<string, number> = {}, grace = 0) {
  const log: string[] = [], saves: SaveData[] = [], ends: unknown[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(d); }, onEnd: n => { ends.push(n ?? null); } });
  w.enter(arche(), point, { bag, grace, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  /** `gaps` : temps entre deux appuis */
  const coups = (id: string, gaps: number[]) => { expect(r.use(id), id).toBe(true); for (const g of gaps) { r.wait(g - 3 / 60); r.tap('use'); } r.wait(3); };
  const caches = () => [...w.puppets].filter(([, p]) => p.anim === 'cache_yeux').length;
  return { w, r, log, saves, ends, input, coups, caches, libre: () => !!w.flags.arche_porte };
}
type Partie = ReturnType<typeof start>;
const N = { m2: [.55, .55], m4: [.55, .55], m1: [.55], m5: [] } as const, ORDRE = ['m2', 'm4', 'm1', 'm5'] as const;
const passer = ({ w, r, input }: Partie) => { r.walkTo(1044, 253, { near: 3 }); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => w.checkpointId === 'place', 8); input.injectMove({ x: 0, y: 0 }); r.wait(1.2); return ok; };
const finir = ({ w, r, ends }: Partie) => { r.walkTo(1462, 262, { seconds: 40 }); return r.until(() => ends.length > 0, 60) && w.level.id === 'arche'; };

describe('l\'arche', { timeout: 120_000 }, () => {
  it('le chemin entier, puis on passe', () => {
    const p = start(), { w, r, coups, caches, libre } = p; for (const [i, id] of ORDRE.entries()) { coups(id, [...N[id]]); if (i < 3) expect(caches(), id).toBeGreaterThanOrEqual((i + 1) * 2); }
    expect(r.until(libre, 6)).toBe(true); r.wait(5); expect(w.checkpointId).toBe('placette'); expect(passer(p)).toBe(true); expect(w.flags.rue).toBe(-1); expect(w.grace).toBeCloseTo(-.1); expect(w.player.bag.every(b => !b)).toBe(true); expect(finir(p)).toBe(true);
  });
  it('l\'autre issue', () => {
    const p = start('placette'), { w, r } = p; r.walkTo(1060, 282); expect(r.pick('manteau') && r.pick('pot')).toBe(true); expect(r.place('manteau', 1128, 260)).not.toBeNull(); expect(r.place('pot', 1128, 260, 4)).not.toBeNull(); expect(r.putLantern(1128, 302)).toBeLessThan(8);
    expect(r.until(() => w.flags.rue === 1, 6)).toBe(true); expect(r.until(() => !w.player.frozen, 40)).toBe(true); expect(w.grace).toBeCloseTo(.3); expect(w.objects.some(o => o.model === 'manteau' || o.model === 'pot')).toBe(false); r.wait(2); expect(p.caches()).toBe(0);
    // reprise : les lampes brûlent toujours, plus rien à prendre
    const q = start('placette', [], { ...w.flags }, w.grace); expect(q.w.objects.length).toBe(0); expect(q.w.lights.filter(l => l.id.startsWith('clair_')).length).toBe(2);
    expect(r.takeLantern()).toBe(true); expect(passer(p)).toBe(true); expect(w.flags.rue).toBe(1); expect(w.grace).toBeCloseTo(.3); expect(finir(p)).toBe(true);
  });
  it('aucun appui ne se perd, à n\'importe quel rythme', () => {
    const rate: string[] = []; for (let g = 14; g <= 40; g += 1) { const { r, log } = start(); expect(r.use('m2')).toBe(true); for (let k = 0; k < 2; k++) { r.step(g - 3); r.tap('use'); } r.wait(3); const n = log.filter(l => l.startsWith('knock') && !l.startsWith('knock_loud')).length; if (n !== 3) rate.push(`${g} images : ${n}`); }
    expect(rate).toEqual([]);
  });
  it('deux, deux : à la première porte venue', () => { for (const id of ['m1', 'm3', 'm6']) { const p = start(); p.coups(id, [.5, 1.2, .5]); expect(p.r.until(p.libre, 5), id).toBe(true); p.r.wait(5); expect(p.w.checkpointId).toBe('placette'); } });
  it('une erreur ne reprend que la dernière maison', () => {
    const { coups, caches, libre } = start(); coups('m2', [.55, .55]); coups('m4', [.55, .55]); expect(caches()).toBe(4); coups('m5', []); expect(caches()).toBe(2); coups('m4', [.55]); expect(caches()).toBeLessThanOrEqual(1); expect(libre()).toBe(false);
  });
  it('la porte d\'ombre arrête tant qu\'on la regarde', () => { const { w, r, input } = start('start'); r.walkTo(1044, 254, { near: 3 }); input.injectMove({ x: 0, y: -1 }); r.wait(3); expect(w.player.pos.y).toBeGreaterThan(250); expect(w.checkpointId).toBe('start'); });
  it('chaque reprise, avec n\'importe quel sac', () => {
    for (const point of ['start', 'placette', 'place']) for (const bag of [[], ['chaise', 'balle'], ['manteau', 'pot', 'seau', 'cerfvolant']] as ItemId[][]) { const p = start(point, bag, { rue: point === 'place' ? 1 : 0 }); expect(p.w.player.bag.every(b => !b)).toBe(true); if (point === 'place') expect(finir(p)).toBe(true); }
  });
  it('la dernière place : la scène part en quelques secondes, rend la main, attend notre réponse, et finit sans elle s\'il le faut', () => {
    for (const repond of [true, false]) {
      const p = start('place', [], { rue: 1 }), { w, r, ends } = p; let t = 0; const jusqua = (f: () => boolean, s: number) => { const n0 = t; while (!f() && t - n0 < s) { r.step(1); t += 1 / 60; } return f(); };
      expect(jusqua(() => w.player.frozen, 5)).toBe(true); expect(jusqua(() => !w.player.frozen, 14)).toBe(true); expect(t).toBeLessThan(16); expect(w.player.pos.y).toBeLessThan(268);
      const jour = () => w.ambience.sunColor[0]!, clair = jour(); if (repond) { for (let i = 0; i < 2; i++) { r.press('raise', true); r.wait(.45); r.press('raise', false); r.wait(.4); } } else { r.walkTo(1300, 380, { seconds: 2 }); expect(Math.hypot(w.player.pos.x - 1462, w.player.pos.y - 262)).toBeLessThan(36); }
      expect(jusqua(() => jour() < clair * .5, 7)).toBe(true); expect(jusqua(() => ends.length > 0, 16)).toBe(true);
    }
  });
  it('un souvenir quitté en route rend tout ce qu\'il a emprunté', () => {
    for (const s of [2, 9, 15, null]) { const { w, r } = start(); const jour = w.ambience.sunColor[0]; r.walkTo(838, 300); r.ring(); expect(r.until(() => w.inEcho, 2)).toBe(true); if (s) { r.wait(s); r.tap('cancel'); } expect(r.until(() => !w.inEcho, 40)).toBe(true); r.wait(3); expect(w.ambience.sunColor[0]).toBeCloseTo(jour); expect(w.puppets.has('echo_petit')).toBe(false); expect(w.extraSprites.filter(q => (q.alpha ?? 1) > 0).length).toBe(1); }
  });
  it('une minute de n\'importe quoi, de chaque reprise', () => {
    for (const point of ['start', 'placette', 'place']) { const { trouve } = singe('arche', 5, 1, { version: 1, level: 'arche', checkpoint: point, bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); expect([...trouve].map(([genre, v]) => `${genre} (${v.quand})`)).toEqual([]); }
  });
});
