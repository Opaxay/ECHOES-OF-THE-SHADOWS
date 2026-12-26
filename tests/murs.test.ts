/** Le premier lieu du dernier épisode, joué par de vraies entrées : dans l'ordre, à l'envers, sans rien connaître, et avec tout ce qu'une partie a pu garder. On n'y reste jamais bloqué. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { ItemId, SfxOpts } from '../src/core/types';
import { createInput } from '../src/input/input';
import { STARTS } from '../src/levels/episodes';
import murs from '../src/levels/murs';
import { RIVES, TOUCHE, doigts } from '../src/levels/murs.mains';
import { CADRE, CROISEES, DESSINS, PLAN as P, nord, sud } from '../src/levels/murs.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const F = P.fosse, E = P.gradins.empreintes, milieu = (x: number) => (nord(x) + 14 + sud(x)) / 2;
type Flags = Record<string, number>;
function start(point = 'start', o: { bag?: ItemId[]; flags?: Flags; grace?: number } = {}) {
  const sons: string[] = [], boucles = new Map<string, SfxOpts>(), gone: string[] = [], points: string[] = [], silences: (number | null)[] = [], input = createInput();
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push(id); }, hush: (h: { depth?: number } | null) => { silences.push(h ? h.depth ?? 1 : null); }, loop: (k: string, _: string, q: SfxOpts | null) => { if (q) boucles.set(k, q); else boucles.delete(k); } };
  const w = createWorld({ audio, input, models: MODELS, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onSave: d => { points.push(d.checkpoint); }, neuf: () => murs() });
  const bag = [0, 1, 2, 3].map(i => o.bag?.[i] ?? null); w.enter(murs(), point, { bag, grace: o.grace ?? 0, flags: { ...o.flags }, journal: [], playSeconds: 0, traces: {} } as never);
  const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); audio.update(1 / 60); } }); r.step(2);
  /** le joystick, tout droit, en restant au milieu du chemin */
  const aller = (x: number): boolean => { for (let n = Math.abs(x - w.player.pos.x) * 3 + 300; n > 0 && Math.abs(x - w.player.pos.x) > 3; n--) { const q = w.player.pos; input.injectMove({ x: Math.sign(x - q.x), y: Math.max(-1, Math.min(1, (milieu(q.x) - q.y) / 12)) }); r.step(1); } input.injectMove({ x: 0, y: 0 }); r.step(1); return Math.abs(x - w.player.pos.x) < 8; }, va = (x: number, y: number) => r.walkTo(x, y, { near: 4 }) < 8;
  const poser = (x: number, y: number) => { expect(r.putLantern(x, y), 'la lampe est là').toBeLessThan(4); r.wait(.4); };
  const lever = (n = 2) => { for (let i = 0; i < n; i++) { r.press('raise', true); r.wait(.7); r.press('raise', false); r.wait(.5); } };
  const traverser = () => { poser(704, 268); r.wait(1); r.walkTo(740, 246, { near: 3 }); expect(va(880, 246), 'sur les mains').toBe(true); r.wait(.3); };
  const reprendre = () => { r.walkTo(740, 246, { near: 3 }); expect(r.takeLantern()).toBe(true); r.wait(.4); r.walkTo(740, 246, { near: 3 }); expect(va(890, 248)).toBe(true); };
  const repondre = () => { r.walkTo(E.x, E.y + 2, { near: 3 }); r.wait(1); lever(); expect(r.until(() => points.at(-1) === 'ouvert', 40), 'la ville répond').toBe(true); r.wait(1); }, sortir = () => { r.walkTo(E.x, 300, { near: 3 }); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => gone.length > 0, 8); input.injectMove({ x: 0, y: 0 }); return ok; };
  return { w, r, input, sons, boucles, gone, points, silences, aller, va, poser, lever, traverser, reprendre, repondre, sortir };
}
const PARTIES: Record<string, { flags: Flags; grace: number }> = {
  'rien joué': { flags: {}, grace: 0 }, 'tout le monde est là': { flags: { rue: 1, cour: 1, puits_chien: 1, seuil: 1, souffrant: 1, acteur: 1, salle: 1, vieil_eteigneur: 1, derniere: 2 }, grace: .9 },
  'personne n\'est venu': { flags: { rue: -1, cour: -1, puits_chien: -1, seuil: -1, seuil_fuite: 1, souffrant: -1, salle: -1, vieil_eteigneur: -1 }, grace: -.9 },
};

describe('les murs', { timeout: 90_000 }, () => {
  it('ouvre le septième chapitre', () => { expect(STARTS[6]).toEqual({ level: 'murs', checkpoint: 'start' }); });
  for (const [nom, o] of Object.entries(PARTIES)) it(`d'un bout à l'autre : ${nom}`, () => {
    const p = start('start', { ...o, bag: ['pierre' as ItemId] }), { w, r } = p; expect(w.player.bag.every(b => !b)).toBe(true); expect(w.carriedSun).toBeTruthy(); r.wait(1);
    p.aller(690); expect(p.points).toEqual(['fosse']); p.traverser(); expect(w.flags.murs_pont).toBe(1); p.reprendre(); expect(p.points).toEqual(['fosse', 'arche']);
    expect(p.aller(1300)).toBe(true); expect(p.aller(1900)).toBe(true); expect(p.aller(2540)).toBe(true); expect(p.points).toEqual(['fosse', 'arche', 'rue', 'cour', 'gradins']); expect(p.aller(2760)).toBe(true); r.wait(3); expect(w.camera.bounds).toEqual(CADRE);
    p.repondre(); expect(p.silences).toContain(1); expect(p.silences.at(-1)).toBeNull(); expect(p.gone).toEqual([]); expect(p.sortir()).toBe(true); expect(p.gone).toEqual(['foyer:start']); expect(w.grace).toBeCloseTo(o.grace);
  });
  it('les deux ombres ne se touchent que pour certaines places de la lampe, et il y en a une large bande', () => {
    let bon = 0; const n = nord(700); for (let x = 620; x < F.x0 - 2; x += 2) for (let y = n + 16; y < sud(700) - 4; y += 2) { const [a, b] = doigts({ x, y: y + 6 }); if (b - a < TOUCHE.vide && a - b < TOUCHE.plein) bon++; } expect(bon).toBeGreaterThan(60); expect(bon).toBeLessThan(420);
    // vues de l'autre rive, ou d'une lampe au milieu de la place, non
    for (const x of [640, 670]) { const [a, b] = doigts({ x, y: n + 30 }); expect(Math.abs(b - a)).toBeGreaterThan(TOUCHE.plein); } expect(RIVES[0].x).toBeLessThan(F.x0);
  });
  it('lampe mal posée, rien ne tient ; reprise avant d\'avoir traversé, tout se défait ; après, plus jamais', () => {
    const p = start('fosse'), { w, r } = p; p.poser(660, 254); r.wait(1.5); r.walkTo(F.x0 - 8, 246, { near: 3 }); r.walkTo(F.x0 + 40, 246, { seconds: 3 }); r.wait(1); expect(w.player.pos.x).toBeLessThan(F.x0 + 4); expect(w.flags.murs_pont).toBeUndefined();
    expect(r.takeLantern()).toBe(true); p.poser(704, 268); r.wait(1); expect(p.sons).toContain('belief_lock'); r.tap('lantern'); r.wait(.8); expect(w.lantern.carried).toBe(true); expect(p.sons).toContain('belief_break');
    p.traverser(); expect(w.flags.murs_pont).toBe(1); const n = p.sons.filter(s => s === 'belief_break').length; p.reprendre(); expect(p.sons.filter(s => s === 'belief_break')).toHaveLength(n); expect(p.va(700, 250)).toBe(true); expect(p.va(900, 248)).toBe(true);
  });
  it('sans la lampe, il ne va pas dans le noir : il s\'arrête, se retourne, et peut toujours revenir', () => {
    const p = start('fosse'), { w, r } = p; p.traverser(); r.walkTo(1040, 250, { seconds: 5 }); expect(w.player.pos.x).toBeLessThan(968); r.wait(2); expect(w.player.frozen).toBe(false); expect(p.points).not.toContain('arche'); p.reprendre(); expect(p.points).toContain('arche');
  });
  it('qui leur a fait peur : les bras ne se tendent que si l\'on s\'éloigne de la lampe', () => {
    const p = start('fosse', PARTIES['personne n\'est venu']), { w, r } = p; p.poser(704, 268); r.wait(3); expect(p.sons).not.toContain('belief_lock'); r.walkTo(740, 246, { near: 3 }); expect(r.until(() => p.sons.includes('belief_lock'), 4)).toBe(true); expect(p.va(880, 246)).toBe(true); expect(w.flags.murs_pont).toBe(1);
  });
  it('chaque dessin : on s\'y tient un instant, et l\'on repart', () => {
    const p = start('arche'), { w, r } = p; for (const i of [2, 3, 4, 5, 6, 7, 8, 9]) { const q = DESSINS[i]!; p.aller(q.x + 1); expect(r.use(`pied${i}`), `dessin ${i}`).toBe(true); expect(r.until(() => w.player.anim === 'kneel', 4)).toBe(true); expect(r.until(() => !w.player.frozen, 4)).toBe(true); expect(w.player.anim).toBeNull(); }
  });
  it('les fenêtres claquent devant nous, une fois chacune ; si la rue nous a ouvert, elles se rouvrent un peu derrière', () => {
    const p = start('arche', { flags: { rue: 1 } }), a = start('arche'); for (const q of [p, a]) q.aller(2480); const n = (s: string[], id: string) => s.filter(x => x === id).length;
    expect(n(p.sons, 'shutter')).toBe(CROISEES.length); expect(n(a.sons, 'shutter')).toBe(CROISEES.length); expect(n(p.sons, 'shutter_open')).toBeGreaterThan(5); expect(n(a.sons, 'shutter_open')).toBe(0);
  });
  it('la grille : fermée tant que personne n\'a répondu ; lever une fois, lever ailleurs, ou lampe voilée ne suffit pas', () => {
    const p = start('gradins'), { w, r } = p; p.aller(2760); r.wait(3); p.lever(3); expect(p.sons.filter(s => s === 'ombres_plongent')).toHaveLength(6); r.wait(6); expect(p.points).not.toContain('ouvert'); r.walkTo(E.x, E.y + 2, { near: 3 }); r.wait(1); expect(Math.abs(w.player.pos.x - E.x)).toBeLessThan(1.5); p.lever(1); r.wait(6); expect(w.player.frozen).toBe(false);
    r.press('veil', true); r.wait(.4); p.lever(); r.press('veil', false); r.wait(5); expect(p.points).not.toContain('ouvert'); expect(p.sortir()).toBe(false); expect(w.player.pos.y).toBeGreaterThan(P.gradins.n + 4); p.repondre(); expect(p.sortir()).toBe(true);
  });
  it('celle qui suit reste derrière, puis passe devant au dernier mur et ne revient pas ; si on ne l\'a pas laissée entrer, elle n\'est pas là', () => {
    const p = start('cour', { flags: { seuil: 1 } }), { w } = p, m = () => w.puppets.get('mere'); p.aller(2200); expect(m()!.x).toBeLessThan(2200 - 60); p.aller(2590); expect(!m() || m()!.x > w.player.pos.x).toBe(true); p.aller(2700); p.r.wait(2); expect(m()).toBeUndefined();
    const a = start('cour', { flags: { seuil: -1, seuil_fuite: 1 } }); a.aller(2200); expect(a.w.puppets.has('mere')).toBe(false);
  });
  it('dans l\'autre sens : on peut revenir jusqu\'au premier mur, puis repartir', () => {
    const p = start('cour'), { w } = p; expect(p.aller(1200)).toBe(true); expect(p.aller(900)).toBe(true); expect(p.aller(560)).toBe(true); expect(p.aller(40)).toBe(true); expect(p.points).toEqual([]); expect(p.aller(2700)).toBe(true); expect(p.points).toEqual(['gradins']); expect(w.player.pos.x).toBeGreaterThan(2690);
  });
  for (const point of ['start', 'fosse', 'arche', 'rue', 'cour', 'gradins', 'ouvert']) for (const [nom, o] of Object.entries(PARTIES).filter((_, i) => i === 0 || point === 'fosse' || point === 'gradins' || point === 'ouvert')) it(`reprise ${point}, ${nom} : on finit`, () => {
    const p = start(point, o), { w, r } = p; r.wait(1); expect(w.player.frozen).toBe(false); if (point === 'start' || point === 'fosse') { p.aller(690); p.traverser(); p.reprendre(); } if (point !== 'ouvert') { p.aller(2760); r.wait(3); p.repondre(); } expect(p.sortir()).toBe(true);
  });
});
