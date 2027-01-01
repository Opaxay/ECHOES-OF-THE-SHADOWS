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
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, neuf: () => route() });
  w.enter(route(), point, { bag: [], grace, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.4);
  /** va d'ombre en ombre, en coordonnées du pli, et se repose à chacune */
  const par = (id: PliId, pts: readonly (readonly [number, number])[], repos = 1.7) => { const p = pli(id); for (const [x, y] of pts) { r.walkTo(p.x + x, p.y + y, { near: 3, seconds: 12 }); if (repos) r.wait(repos); } };
  const geste = (a: 'raise' | 'veil' | 'bell', s = .9) => { r.press(a, true); r.wait(a === 'bell' ? .05 : s); r.press(a, false); r.wait(.1); };
  /** monte passer la crête */
  const monte = (id: PliId) => { const p = pli(id), x = p.x + p.passe; r.walkTo(x, crete(p, x) + 16, { near: 4, seconds: 12 }); input.injectMove({ x: 0, y: -1 }); const n = PLIS.findIndex(q => q.id === id) + 1, ok = r.until(() => gone.length > 0 || w.checkpointId === PLIS[n]?.id, 5); input.injectMove({ x: 0, y: 0 }); r.wait(2.2); return ok; };
  return { w, r, log, saves, gone, input, par, geste, monte, defaits: () => log.filter(l => l.includes('sun_wake')).length };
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
    const j = start(); for (const k of ['start', 'faille', 'arbre', 'champ', 'portes'] as const) { expect(suite[k](j), k).toBe(true); expect(j.defaits(), k).toBe(0); }
    expect(j.gone).toEqual(['attelage:start']); expect([...new Set(j.saves.map(s => s.checkpoint))].filter(c => c !== 'start')).toEqual(['faille', 'arbre', 'champ', 'portes']);
  });
  it('l’autre façon de passer, et les autres portes', () => {
    const j = start('faille'); expect(suite.faille(j, 'banc1')).toBe(true); expect(j.w.checkpointId).toBe('arbre'); for (const i of [0, 2]) { const q = start('portes'); expect(suite.portes(q, i), 'porte ' + i).toBe(true); }
  });
  it('le début se regarde, puis rend la main', () => { const { w, r } = start('start', {}); expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 12)).toBe(true); r.wait(6); expect(w.shade(w.player.pos)).toBe(1); });
  it('chaque reprise est à l’abri, et tout y est encore à faire', () => {
    for (const [id, at] of Object.entries(ROUTE.spawn)) { const { w } = start(id); expect(w.shade(at), id).toBeGreaterThan(.95); expect(w.player.frozen, id).toBe(false); }
    for (const k of ['faille', 'arbre', 'champ', 'portes'] as const) { const j = start(k); expect(suite[k](j), k).toBe(true); expect(j.defaits(), k).toBe(0); }
  });
  it('on ne passe pas un pli sans la lanterne ; reprise, le suivant nous est ouvert', () => {
    const { w, r, par, geste, monte } = start(), p = pli('start'); r.putLantern(136, 420); expect(w.lantern.carried).toBe(false); w.player.pos = { x: p.x + 656, y: p.y + 192 }; expect(monte('start')).toBe(false); expect(w.rappel).toBeGreaterThan(0); r.until(() => !w.player.frozen, 5); expect(r.takeLantern()).toBe(true); w.player.pos = { x: p.x + 656, y: p.y + 192 }; expect(monte('start')).toBe(true); expect(w.player.hasLantern && w.lantern.carried).toBe(true);
    par('faille', [[276, 300], [362, 300]]); geste('raise'); r.wait(4.6); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).not.toBe(null);
  });
  it('les mauvais gestes ne font rien', () => {
    { const { w, r, par, geste } = start('faille'); par('faille', [[276, 300], [362, 300]]); geste('veil'); r.wait(4); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).toBe(null); geste('bell'); r.wait(4); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).toBe(null); }
    // l'ombre d'un seul s'arrête trop tôt
    { const { w, r, par, geste } = start('arbre'), p = pli('arbre'); par('arbre', [[186, 344], [350, 336]]); geste('raise'); r.wait(4.6); expect(w.beliefs.corridor(p.x + 350, p.y + 250)).toBe(null); expect(w.beliefs.corridor(p.x + 470, p.y + 260)).not.toBe(null); expect(w.beliefs.corridor(p.x + 478, p.y + 300)).toBe(null); }
    { const { w, r, par, geste } = start('champ'); par('champ', [[118, 290], [262, 240]]); geste('bell'); geste('raise'); r.wait(4); expect(w.player.helmet).toBe(false); }
  });
  /** Le champ, à l'abri près de lui. `penche` : 0 ébloui, 1 rien, 2 penché sur nous. */
  const aupres = () => { const j = start('champ'), g = j.w.puppets.get('geant')!; j.par('champ', [[118, 290], [262, 240]], 0); return { ...j, penche: () => (g.anim.startsWith('balance') ? g.animTime : 1), /** le plus loin qu'il aille en `s` secondes */ course: (s: number) => { let bas = 9, haut = -9; for (let i = 0; i < s * 60; i++) { j.r.step(1); const v = g.anim.startsWith('balance') ? g.animTime : 1; bas = Math.min(bas, v); haut = Math.max(haut, v); } return { bas, haut }; } }; };
  it('le géant répond : il se penche dès qu’on approche, et notre lumière l’arrête', () => {
    const j = aupres(), a = j.course(6); expect(a.haut).toBeGreaterThan(1.45); expect(a.bas).toBeLessThan(.6); j.r.wait(1.5); expect(Math.abs(j.penche() - 1)).toBeLessThan(.25);
    j.r.press('raise', true); j.r.wait(.8); expect(j.penche()).toBeLessThan(.15); j.r.press('raise', false); j.r.wait(1.2); expect(j.penche()).toBeGreaterThan(.9); expect(j.w.player.helmet).toBe(false);
  });
  it('à chaque geste sa réponse, et moins il y a de lumière plus il se penche', () => {
    { const j = aupres(); j.r.wait(5); j.geste('bell'); expect(j.course(1.9).haut).toBeGreaterThan(1.5); }
    { const j = aupres(); j.r.wait(5); j.w.level.onBook!(j.w); j.r.step(2); expect(j.penche()).toBeGreaterThan(1.6); }
    const j = aupres(), g = V.geant, n = [1.15]; j.r.wait(1);
    // posée à ses pieds, puis posée loin de lui : il n'en vient pas pour autant
    for (const [x, y] of [[g.x - 22, g.y + 44], [g.x - 52, g.y + 96]] as const) { if (!j.w.lantern.carried) { j.r.walkTo(j.w.lantern.pos.x, j.w.lantern.pos.y, { near: 8 }); j.r.tap('lantern'); j.r.wait(.4); } j.r.putLantern(x, y); j.r.walkTo(g.x - 14, g.y + 24, { near: 3 }); j.r.wait(3); n.push(j.penche()); }
    expect(n[1]).toBeGreaterThan(n[0]! + .2); expect(n[2]).toBeGreaterThan(n[1]! + .05); expect(n[2]).toBeLessThan(1.85); expect(j.w.player.helmet).toBe(false); expect(j.defaits()).toBe(0);
  });
  it('quoi qu’il réponde, son ombre nous garde', () => {
    const j = aupres(); let pire = 1; for (const a of ['raise', null, 'bell', null] as const) { if (a) j.r.press(a, true); for (let i = 0; i < 260; i++) { j.r.step(1); pire = Math.min(pire, j.w.shade(j.w.player.pos)); } if (a) j.r.press(a, false); } expect(pire).toBeGreaterThan(.6); expect(j.defaits()).toBe(0);
  });
  it('dans le noir avant d’être près de lui : il vient dès qu’on l’est', () => {
    const j = start('champ'); j.r.press('veil', true); expect(j.r.until(() => j.w.player.frozen, 2)).toBe(false); j.r.walkTo(V.geant.x - 40, V.geant.y + 70, { near: 4, seconds: 14 }); expect(j.r.until(() => j.w.player.helmet, 12)).toBe(true); j.r.press('veil', false);
  });
  it('lanterne posée, la touche lève la petite cloche, et la rend à son bras', () => {
    const j = aupres(), p = j.w.player, g = V.geant; j.r.putLantern(g.x - 50, g.y + 92); expect(p.anim).toBe(null); j.r.walkTo(g.x - 16, g.y + 26, { near: 3 });
    j.r.tap('helmet'); expect(p.anim).toBe('helm_prend'); j.r.wait(.7); expect([p.anim, p.facing]).toEqual(['helm_tient', 'n']); expect(p.frozen).toBe(false); expect(j.course(1).haut).toBeGreaterThan(1.8); j.r.wait(1.4); expect([p.anim, p.helmet, j.w.lantern.carried]).toEqual([null, false, false]);
    // un pas l'interrompt, et de nombreux appuis ne la laissent jamais sur sa tête
    j.r.tap('helmet'); j.input.injectMove({ x: 0, y: 1 }); j.r.wait(.2); j.input.injectMove({ x: 0, y: 0 }); expect(p.anim).toBe(null); for (let i = 0; i < 9; i++) { j.r.tap('helmet'); j.r.wait(.3); } j.r.wait(3); expect([p.anim, p.helmet, p.frozen]).toEqual([null, false, false]);
    // reprise en main, c'est de nouveau la lanterne que la touche pose
    j.r.walkTo(j.w.lantern.pos.x, j.w.lantern.pos.y, { near: 8 }); j.r.tap('lantern'); j.r.wait(.4); expect(p.hasLantern).toBe(true); expect(p.anim).toBe(null);
  });
  it('en courant, le champ nu ne se traverse pas', () => {
    for (const dy of [0, .22, .4]) { const { r, par, input, defaits, w } = start('champ'); par('champ', [[118, 290], [262, 240]], 2.5); r.press('sprint', true); input.injectMove({ x: 1, y: dy }); r.wait(7); r.press('sprint', false); input.injectMove({ x: 0, y: 0 }); expect(defaits(), 'pente ' + dy).toBe(1); expect(w.player.pos.x - pli('champ').x).toBeLessThan(330); }
  });
  it('resté au soleil, on recommence le pli où l’on est, et lui seul', () => {
    const j = start(), { w, r } = j; expect(suite.start(j)).toBe(true); expect(w.checkpointId).toBe('faille'); j.par('faille', [[276, 300], [362, 300]]); j.geste('raise'); r.wait(4.6); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).not.toBe(null);
    // le nu le plus proche, sans une ombre à portée de botte
    const p = { ...w.player.pos }, tour = (c: { x: number; y: number }, d: number) => [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: c.x + d * Math.cos(k * Math.PI / 4), y: c.y + d * Math.sin(k * Math.PI / 4) })), nu = [30, 45, 60, 80, 100].flatMap(d => tour(p, d)).find(q => [q, ...tour(q, 12), ...tour(q, 20)].every(c => w.shade(c) < .05))!; expect(nu).toBeDefined(); r.walkTo(nu.x, nu.y, { near: 6, seconds: 3 }); r.until(() => j.defaits() > 0, 8); r.wait(2); expect(j.defaits()).toBe(1);
    const at = ROUTE.spawn.faille!; expect(Math.hypot(w.player.pos.x - at.x, w.player.pos.y - at.y)).toBeLessThan(2); expect([w.checkpointId, w.player.frozen]).toEqual(['faille', false]); expect(w.shade(w.player.pos)).toBeGreaterThan(.95); expect(w.beliefs.corridor(pli('faille').x + 358, 232)).toBe(null);
    expect(suite.faille(j)).toBe(true); expect(w.checkpointId).toBe('arbre');
  });
  it('tous les rythmes d’appui', () => {
    for (const n of [1, 3, 7]) { const { w, r, par } = start('faille'); par('faille', [[276, 300], [362, 300]]); for (let i = 0; i < n; i++) { r.press('raise', true); r.wait(n > 3 ? .42 : .6); r.press('raise', false); r.wait(.1); } r.wait(4.4); expect(w.beliefs.corridor(pli('faille').x + 358, 232), n + ' appuis').not.toBe(null); }
    for (const n of [1, 6]) { const { w, r } = start('portes'); r.walkTo(V.portes[1].x, V.portes[1].y + 14, { near: 2 }); for (let i = 0; i < n; i++) r.tap('use'); r.wait(3); expect(w.player.frozen).toBe(false); expect(w.player.anim).toBe(null); }
  });
});
