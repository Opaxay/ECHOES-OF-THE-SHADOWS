/** La Route jouée par de vraies entrées : le chemin entier, l'autre façon de passer, les erreurs, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import route from '../src/levels/route';
import { crete, PLIS, pli, type PliId, ROUTE, VIVANTS as V } from '../src/levels/route.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(point = 'start', flags: Record<string, number> = { route_vu: 1 }, grace = 0) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); } });
  const niveau = route(); let defaits = 0; niveau.onFaded = () => { defaits++; };
  w.enter(niveau, point, { bag: [], grace, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.4);
  /** va d'ombre en ombre, en coordonnées du pli, et se repose à chacune */
  const par = (id: PliId, pts: readonly (readonly [number, number])[], repos = 1.7) => { const p = pli(id); for (const [x, y] of pts) { r.walkTo(p.x + x, p.y + y, { near: 3, seconds: 12 }); if (repos) r.wait(repos); } };
  const geste = (a: 'raise' | 'veil' | 'bell', s = .9) => { r.press(a, true); r.wait(a === 'bell' ? .05 : s); r.press(a, false); r.wait(.1); };
  /** monte passer la crête */
  const monte = (id: PliId) => { const p = pli(id), x = p.x + p.passe; r.walkTo(x, crete(p, x) + 16, { near: 4, seconds: 12 }); input.injectMove({ x: 0, y: -1 }); const n = PLIS.findIndex(q => q.id === id) + 1, ok = r.until(() => gone.length > 0 || w.checkpointId === PLIS[n]?.id, 5); input.injectMove({ x: 0, y: 0 }); r.wait(2.2); return ok; };
  return { w, r, log, saves, gone, input, par, geste, monte, defaits: () => defaits };
}
type Jeu = ReturnType<typeof start>;
const suite = {
  start: ({ par, monte }: Jeu) => { par('start', [[118, 420], [258, 400], [406, 372], [572, 330], [700, 232], [656, 192]]); return monte('start'); },
  faille: ({ w, r, par, geste, monte }: Jeu, par1: 'lampe1' | 'banc1' = 'lampe1') => {
    par('faille', [[276, 300], ...(par1 === 'lampe1' ? [[362, 300] as const] : [])]); geste(par1 === 'lampe1' ? 'raise' : 'bell'); r.wait(4.6); par('faille', [[par1 === 'lampe1' ? 358 : 282, 192]], 1); return w.player.pos.y < 200 && monte('faille');
  },
  arbre: ({ w, r, par, geste, monte }: Jeu) => { par('arbre', [[186, 344], [350, 336]]); geste('bell'); r.wait(7); par('arbre', [[350, 180], [207, 170]], 1); return w.player.pos.y < 660 && monte('arbre'); },
  champ: ({ w, r, par, geste, input }: Jeu) => { par('champ', [[118, 290], [262, 240]]); geste('veil', 1.4); const ok = r.until(() => !w.player.frozen && w.player.helmet, 14); input.injectMove({ x: 1, y: 0 }); const fini = r.until(() => w.checkpointId === 'portes', 20); input.injectMove({ x: 0, y: 0 }); r.wait(1.2); return ok && fini; },
  portes: ({ r, gone, input }: Jeu, i = 1) => { r.walkTo(V.portes[i]!.x, V.portes[i]!.y + 14, { near: 2 }); r.tap('use'); r.wait(4.4); input.injectMove({ x: .12, y: -1 }); const ok = r.until(() => gone.length > 0, 5); input.injectMove({ x: 0, y: 0 }); return ok; },
};

describe('la route', { timeout: 120_000 }, () => {
  it('le chemin entier', () => {
    const j = start(), t0 = j.w.time; for (const k of ['start', 'faille', 'arbre', 'champ', 'portes'] as const) { expect(suite[k](j), k).toBe(true); expect(j.defaits(), k).toBe(0); }
    expect(j.gone).toEqual(['attelage:start']); expect([...new Set(j.saves.map(s => s.checkpoint))].filter(c => c !== 'start')).toEqual(['faille', 'arbre', 'champ', 'portes']); console.log('durée du robot', Math.round(j.w.time - t0), 's');
  });
  it('l’autre façon de passer, et les autres portes', () => {
    const j = start('faille'); expect(suite.faille(j, 'banc1')).toBe(true); expect(j.w.checkpointId).toBe('arbre'); for (const i of [0, 2]) { const q = start('portes'); expect(suite.portes(q, i), 'porte ' + i).toBe(true); }
  });
  it('le début se regarde, puis rend la main', () => { const { w, r } = start('start', {}); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 12)).toBe(true); r.wait(6); expect(w.shade(w.player.pos)).toBe(1); });
  it('chaque reprise est à l’abri, et tout y est encore à faire', () => {
    for (const [id, at] of Object.entries(ROUTE.spawn)) { const { w } = start(id); expect(w.shade(at), id).toBeGreaterThan(.95); expect(w.player.frozen, id).toBe(false); }
    for (const k of ['faille', 'arbre', 'champ', 'portes'] as const) { const j = start(k); expect(suite[k](j), k).toBe(true); expect(j.defaits(), k).toBe(0); }
  });
  it('la lanterne oubliée à un pli nous attend au suivant', () => {
    const { w, r, par, geste, monte } = start(), p = pli('start'); r.putLantern(136, 420); expect(w.lantern.carried).toBe(false); w.player.pos = { x: p.x + 656, y: p.y + 192 }; expect(monte('start')).toBe(true); expect(w.player.hasLantern && w.lantern.carried).toBe(true);
    par('faille', [[276, 300], [362, 300]]); geste('raise'); r.wait(4.6); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).not.toBe(null);
  });
  it('les mauvais gestes ne font rien', () => {
    { const { w, r, par, geste } = start('faille'); par('faille', [[276, 300], [362, 300]]); geste('veil'); r.wait(4); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).toBe(null); geste('bell'); r.wait(4); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).toBe(null); }
    // l'ombre d'un seul s'arrête trop tôt
    { const { w, r, par, geste } = start('arbre'), p = pli('arbre'); par('arbre', [[186, 344], [350, 336]]); geste('raise'); r.wait(4.6); expect(w.beliefs.corridor(p.x + 350, p.y + 250)).toBe(null); expect(w.beliefs.corridor(p.x + 470, p.y + 260)).not.toBe(null); expect(w.beliefs.corridor(p.x + 478, p.y + 300)).toBe(null); }
    { const { w, r, par, geste } = start('champ'); par('champ', [[118, 290], [262, 240]]); geste('bell'); geste('raise'); r.wait(4); expect(w.player.helmet).toBe(false); }
  });
  it('en courant, le champ nu ne se traverse pas', () => {
    for (const dy of [0, .22, .4]) { const { r, par, input, defaits, w } = start('champ'); par('champ', [[118, 290], [262, 240]], 2.5); r.press('sprint', true); input.injectMove({ x: 1, y: dy }); r.wait(7); r.press('sprint', false); input.injectMove({ x: 0, y: 0 }); expect(defaits(), 'pente ' + dy).toBe(1); expect(w.player.pos.x - pli('champ').x).toBeLessThan(330); }
  });
  it('resté au soleil, on revient à la dernière ombre', () => { const { w, r, par, defaits } = start(); par('start', [[190, 420]], 0); r.wait(6.5); expect(defaits()).toBe(1); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); expect(w.player.frozen).toBe(false); });
  it('tous les rythmes d’appui', () => {
    for (const n of [1, 3, 7]) { const { w, r, par } = start('faille'); par('faille', [[276, 300], [362, 300]]); for (let i = 0; i < n; i++) { r.press('raise', true); r.wait(n > 3 ? .42 : .6); r.press('raise', false); r.wait(.1); } r.wait(4.4); expect(w.beliefs.corridor(pli('faille').x + 358, 232), n + ' appuis').not.toBe(null); }
    for (const n of [1, 6]) { const { w, r } = start('portes'); r.walkTo(V.portes[1].x, V.portes[1].y + 14, { near: 2 }); for (let i = 0; i < n; i++) r.tap('use'); r.wait(3); expect(w.player.frozen).toBe(false); expect(w.player.anim).toBe(null); }
  });
});
