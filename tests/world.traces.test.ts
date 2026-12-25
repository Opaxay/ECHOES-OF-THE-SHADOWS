import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chapitre, garder, loadGame, reach, reached, saveGame } from '../src/world/save';
import { completer, livreDe } from '../src/levels/livre.depart';
import { PLEIN } from '../src/world/traces';
import { play } from './world.kit';

/** Une grande salle vide, qui a la longueur du puits. */
const long = (o: Parameters<typeof play>[0] = {}) => { const g = play({ ...o, room: { art: { id: 'essai', w: 720, h: 400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [], spawn: { start: { x: 352, y: 238 }, reveil: { x: 352, y: 238 }, ami: { x: 268, y: 272 } }, ...o.room } }); return { ...g, w: g.world, r: g.robot }; };

describe('traces', () => {
  beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); });
  it('le trajet : une position toutes les 4 s, seulement s\'il a bougé', () => {
    const { w, r } = long({ checkpoint: 'ami' }), l = () => w.traces.data.pas_puits!; expect(l()).toEqual([268, 272]); r.wait(30); expect(l().length).toBe(2);
    r.walkTo(500, 272); r.wait(5); r.walkTo(300, 200); r.wait(5); expect(l().length / 2).toBeGreaterThanOrEqual(4); expect(l().length / 2).toBeLessThanOrEqual(7); expect(l().slice(-2)).toEqual([Math.round(w.player.pos.x), Math.round(w.player.pos.y)]);
  });
  it('un trajet plein s\'allège sans perdre ni le début ni la suite', () => {
    const { w } = long({ checkpoint: 'ami' }); for (let i = 0; i < 4000; i++) { w.player.pos = { x: 100 + (i % 2) * 40, y: 100 + (i % 200) }; w.traces.mark(); }
    const l = w.traces.data.pas_puits!; expect(l.length).toBeLessThanOrEqual(PLEIN); expect(l.length % 2).toBe(0); expect(l.slice(0, 2)).toEqual([268, 272]); expect(l.slice(-2)).toEqual([140, 299]);
  });
  it('la première marche : quatre relevés par seconde, du réveil jusqu\'à la ligne, une seule fois', () => {
    const { w, r } = long({ checkpoint: 'reveil' }); r.wait(3); const e = () => w.traces.data.eveil!; expect(e()[0]).toBe(250); const still = (e().length - 1) / 3; expect(still).toBeGreaterThanOrEqual(12); expect(still).toBeLessThanOrEqual(13); expect(e().slice(1, 3)).toEqual([352, 238]);
    r.walkTo(200, 238); const n = e().length; expect(e()[n - 3]).toBeLessThan(254); expect((n - 1) % 3).toBe(0); r.walkTo(400, 238); r.wait(4); expect(e().length).toBe(n);
    const { w: b, r: q } = long({ checkpoint: 'ami', keep: w.progress() }); q.wait(3); expect(b.traces.data.eveil).toEqual(e());
  });
  it('gelé pendant l\'ouverture, il n\'a pas encore commencé à marcher', () => { const { w, r } = long({ init: q => { q.player.frozen = true; } }); r.wait(3); expect(w.traces.data.eveil).toBeUndefined(); w.player.frozen = false; r.wait(1); expect(w.traces.data.eveil!.length).toBeGreaterThan(9); });
  it('une très longue errance garde sa durée : relevés deux fois plus espacés', () => { const { w, r } = long(); r.wait(300); const e = w.traces.data.eveil!; expect(e.length).toBeLessThanOrEqual(PLEIN); expect((e.length - 1) % 3).toBe(0); expect(e[0]! * (e.length - 1) / 3 / 1000).toBeCloseTo(300, -1); });
  it('World.trace : des entiers à la suite, jamais un relevé coupé en deux', () => { const { w } = long(); w.trace('note', [1.6, 2, NaN]); w.trace('note', [4]); expect(w.traces.data.note).toEqual([2, 2, 0, 4]); for (let i = 0; i < 900; i++) w.trace('plein', [i, i, i, i, i, i, i]); expect(w.traces.data.plein!.length % 7).toBe(0); expect(w.traces.data.plein!.length).toBeLessThanOrEqual(PLEIN); });
  it('suivent la partie : sauvegarde, reprise, lieu suivant ; une nouvelle partie n\'en a plus', () => {
    const { w, saves, r } = long(); w.trace('note', [7]); r.wait(1); w.checkpoint('ami'); saveGame(saves[0]!); const d = loadGame()!; expect(d.traces!.note).toEqual([7]);
    w.trace('note', [8]); expect(saves[0]!.traces!.note).toEqual([7]);
    const { w: b } = long({ checkpoint: 'ami', keep: d }); expect(b.traces.data.note).toEqual([7]); expect(b.traces.data.eveil).toEqual(d.traces!.eveil);
    const { w: c } = long({ keep: { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 } }); expect(c.traces.data.note).toBeUndefined();
  });
  it('une vieille partie sans traces, ou avec des traces abîmées, se lit quand même', () => {
    const old = { version: 1, level: 'lavoir', checkpoint: 'start', bag: ['balle'], grace: .2, flags: { a: 1 }, journal: [], playSeconds: 3 }; localStorage.setItem('echoes.partie', JSON.stringify(old)); expect(loadGame()).toEqual({ ...old, traces: {} });
    localStorage.setItem('echoes.partie', JSON.stringify({ ...old, traces: { bon: [1, 2], faux: 'x', pire: [1, null] } })); expect(loadGame()!.traces).toEqual({ bon: [1, 2] });
  });
  it('le dernier épisode atteint se garde à part et ne recule jamais', () => { expect(reached()).toBe(0); reach(1); reach(0); expect(reached()).toBe(1); localStorage.setItem('echoes.chapitres', 'oups'); expect(reached()).toBe(0); });
  it('chaque chapitre garde son départ et sa route, sans toucher aux autres ; un livre vide se complète sans perdre ses pages', () => {
    const d = (level: 'puits' | 'toits', checkpoint: string, journal: string[]) => ({ version: 1 as const, level, checkpoint, bag: [], grace: 0, flags: {}, journal, playSeconds: 1 });
    garder(0, 'ici', d('puits', 'ami', ['chien_balle'])); garder(1, 'depart', d('toits', 'start', ['chien_balle', 'corbeau'])); garder(1, 'ici', d('toits', 'haut', [])); garder(1, 'ici', null);
    expect(chapitre(0, 'ici')!.checkpoint).toBe('ami'); expect(chapitre(1, 'depart')!.journal).toEqual(['chien_balle', 'corbeau']); expect(chapitre(1, 'ici')).toBeNull(); expect(chapitre(2, 'depart')).toBeNull();
    expect(livreDe(0)).toEqual([]); expect(livreDe(1)).toContain('corbeau'); expect(completer(1, ['temoin', 'corbeau'])).toEqual([...livreDe(1), 'temoin']);
  });
});
