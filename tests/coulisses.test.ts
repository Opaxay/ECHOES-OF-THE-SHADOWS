/** Les Coulisses jouées par de vraies entrées : le chemin entier, les erreurs qu'on peut y faire, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO as G, PLACES } from '../src/levels/coulisses.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const N = G.nord, X = G.crochets.x;
export function start(point = 'start', bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); } });
  w.enter(coulisses(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } });
  if (point === 'start') r.until(() => !w.player.frozen, 12); else r.wait(.4);
  const forme = () => w.puppets.get('acteur')!.forme ?? 0;
  /** le rond devant les crochets, la lanterne et la lampe de part et d'autre */
  const compose = (dl = 44, dr = 46, cran: 0 | 1 | 2 = 0) => {
    r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.putLantern(X - dl, N + 96); r.takeLamp('rampe'); r.putLamp(X + dr, N + 96); r.notch('rampe', cran);
  };
  const ouvert = () => w.checkpointId === 'ouvert';
  const sort = () => { r.walkTo(G.toile.x, N + 14); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => gone.length > 0, 5); input.injectMove({ x: 0, y: 0 }); return ok; };
  return { w, r, log, saves, gone, input, forme, compose, ouvert, sort };
}

describe('les coulisses', { timeout: 120_000 }, () => {
  it('le chemin entier', () => {
    const { w, r, gone, compose, ouvert, sort } = start(); expect(w.player.frozen).toBe(false); expect(w.checkpointId).toBe('start');
    compose(); expect(r.until(ouvert, 14)).toBe(true); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']); expect(w.player.bag.every(b => !b)).toBe(true);
  });
  it('chaque chose se prend et se rend', () => {
    const { w, r, forme } = start(); for (const p of PLACES) { expect(r.pick(p.id), p.id).toBe(true); r.wait(.5); expect(forme() & p.bit, p.id).toBe(p.bit); } expect(forme()).toBe(15); r.wait(12);
    for (const p of [...PLACES].reverse()) { expect(r.place(p.id, p.x, p.y), p.id).not.toBe(undefined); r.wait(.5); expect(forme() & p.bit, p.id).toBe(0); r.stow(); } expect(forme()).toBe(0); expect(w.objects.filter(o => PLACES.some(p => p.id === o.model)).every(o => !o.castsShadow)).toBe(true);
  });
});
