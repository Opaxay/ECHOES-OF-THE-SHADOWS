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
  it('ce qui ne va pas ne fait rien, et se corrige', () => {
    const { w, r, ouvert } = start(), geste = () => w.puppets.get('machiniste')!.anim, attend = (g: string) => { r.stow(); expect(r.until(() => geste() === g, 5), g).toBe(true); r.wait(2); expect(ouvert()).toBe(false); };
    expect(geste()).toBe('treuil'); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.walkTo(X, 356); r.putLantern(X - 44, N + 96); attend('compte');
    // trop près, un rond trop gros
    r.takeLamp('rampe'); r.putLamp(X + 26, N + 66); r.notch('rampe', 0); attend('pese');
    r.takeLamp('rampe'); r.putLamp(X + 46, N + 96); expect(r.until(() => geste() === 'treuille', 6)).toBe(true); expect(r.until(ouvert, 14)).toBe(true);
  });
  it('la hauteur de la flamme compte', () => {
    for (const cran of [1, 2] as const) {
      const { w, r, ouvert } = start(); r.putLantern(X - 44, N + 96); r.takeLamp('rampe'); r.putLamp(X + 46, N + 96); r.notch('rampe', cran); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.wait(4);
      expect(w.puppets.get('machiniste')!.anim, `${cran}`).not.toBe('treuille'); r.notch('rampe', 0); expect(r.until(ouvert, 14)).toBe(true);
    }
  });
  it('la hauteur s\'apprend ici : la lampe se trouve au plus haut, et sans la descendre rien ne s\'ouvre', () => {
    for (const enMain of [false, true]) {
      const { w, r, log, ouvert } = start(), vus: string[] = [], hint = w.hint.bind(w); w.hint = (id, at) => { vus.push(id); hint(id, at); };
      expect(w.lamps[0]!.notch).toBe(2); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.putLantern(X - 44, N + 96); expect(vus).not.toContain('notch'); r.takeLamp('rampe'); r.wait(1); expect(vus).toContain('notch');
      const crans = () => log.filter(l => l === 'item_rotate').length, bruit = (f: () => void) => { const n = crans(); f(); expect(crans()).toBeGreaterThan(n); };
      const tourne = () => { for (let i = 0; i < 2; i++) bruit(() => { r.tap('rotL'); r.wait(.5); }); };
      if (!enMain) { r.putLamp(X + 46, N + 96); expect(r.until(() => w.puppets.get('machiniste')!.anim === 'regle', 5)).toBe(true); bruit(() => r.wait(4)); r.wait(6); expect(ouvert()).toBe(false); expect(w.puppets.get('machiniste')!.anim).toBe('regle'); r.notch('rampe', 0); }
      else { tourne(); r.putLamp(X + 46, N + 96); }
      expect(w.lamps[0]!.notch).toBe(0); expect(r.until(ouvert, 14)).toBe(true);
    }
  });
  it('des places un peu fausses passent, des places fausses non', () => {
    for (const [dl, dr] of [[40, 50], [50, 40], [38, 40], [52, 52]] as const) { const { r, compose, ouvert } = start(); compose(dl, dr); r.stow(); expect(r.until(ouvert, 14), `${dl} ${dr}`).toBe(true); }
    for (const [dl, dr] of [[14, 16], [80, 82], [44, 90]] as const) { const { r, compose, ouvert } = start(); compose(dl, dr); r.stow(); expect(r.until(ouvert, 6), `${dl} ${dr}`).toBe(false); }
  });
  it('les deux issues', () => {
    const tout = PLACES.map(p => p.id), sale = { cl_vu: 1, ...Object.fromEntries(tout.map(i => ['cl_' + i, 1])) };
    for (const salle of [1, -1]) {
      const { w, r, forme, sort, gone } = start('retour', tout, { ...sale, salle }); expect(forme()).toBe(15); for (const p of [...PLACES].reverse()) { r.place(p.id, p.x, p.y); r.stow(); } expect(r.until(() => w.flags.acteur === 1, 3)).toBe(true); r.wait(12);
      expect(w.grace).toBeGreaterThan(0); expect(PLACES.some(p => !!r.find(p.id))).toBe(false); expect(sort()).toBe(true); expect(gone).toEqual(['salle:retour']);
    }
    // il manque une chose, ou la lampe : rien ne compte
    { const { w, r } = start('retour', tout, { ...sale, salle: 1 }); for (const p of [...PLACES].reverse().slice(1)) { r.place(p.id, p.x, p.y); r.stow(); } r.wait(3); expect(w.flags.acteur).toBeUndefined(); expect(w.grace).toBe(0); }
    { const { w, r } = start('retour', tout, { ...sale, salle: 1 }); r.putLantern(180, 340); r.takeLamp('rampe'); r.putLamp(330, 340); r.takeLantern(); for (const p of [...PLACES].reverse()) { r.place(p.id, p.x, p.y); r.stow(); } r.wait(3); expect(w.flags.acteur).toBeUndefined(); r.putLantern(180, 340); r.takeLamp('rampe'); r.putLamp(G.lampe.x, G.lampe.y); expect(r.until(() => w.flags.acteur === 1, 3)).toBe(true); }
    // avant la représentation, on peut rendre et reprendre
    { const { w, r } = start(); r.pick('mannequin'); r.wait(.4); r.place('mannequin', PLACES[1]!.x, PLACES[1]!.y); r.stow(); r.wait(1); expect(w.flags.acteur).toBeUndefined(); expect(r.pick('mannequin')).toBe(true); }
  });
  it('chaque reprise rend le lieu comme on l\'avait laissé', () => {
    const a = start(); a.r.pick('mannequin'); a.r.stow(); a.r.place('mannequin', 420, 340, 4); a.r.stow(); a.compose(); expect(a.r.until(a.ouvert, 14)).toBe(true); const s = a.saves.at(-1)!; expect(s.checkpoint).toBe('ouvert');
    const b = start('ouvert', s.bag as ItemId[], s.flags), pos = (q: typeof a, id: ItemId) => q.w.objects.filter(o => o.model === id).map(o => [Math.round(o.pos.x), Math.round(o.pos.y), o.yaw]); for (const p of PLACES) { expect(pos(b, p.id), p.id).toEqual(pos(a, p.id)); expect(pos(b, p.id).length).toBe(1); }
    expect(b.w.lamps[0]!.pos.x).toBeCloseTo(a.w.lamps[0]!.pos.x, 0); expect(b.w.lamps[0]!.notch).toBe(0); expect(b.forme()).toBe(a.forme()); expect(b.sort()).toBe(true);
    // ce qui est resté de l'autre côté n'est pas ici ; ce qui est dans le sac n'est pas en double
    const c = start('retour', ['perche'], { cl_vu: 1, cl_perche: 1, cl_mannequin: 1 }); expect(c.w.objects.some(o => o.model === 'mannequin' || o.model === 'perche')).toBe(false); expect(c.forme()).toBe(10); expect(c.w.player.bag).toContain('perche');
  });
  it('sortir les mains pleines', () => {
    const { w, r, gone, compose, ouvert, sort } = start(); compose(); expect(r.until(ouvert, 14)).toBe(true); r.pick('cerceau'); r.stow(); r.takeLamp('rampe'); expect(w.lantern.carried).toBe(false); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']);
    expect(w.player.bag).not.toContain('cerceau'); expect(w.lamps[0]!.carried).toBe(false); const o = w.objects.find(q => q.model === 'cerceau')!; expect(o.pos.x).toBeGreaterThan(G.passage.x1);
    const b = start('retour', w.player.bag.filter(q => !!q) as ItemId[], w.flags); expect(b.r.pick('cerceau')).toBe(true); b.r.stow(); b.r.putLantern(760, 330); expect(b.r.takeLamp('rampe')).toBe(true);
  });
  it('un souvenir coupé n\'importe quand rend tout', () => {
    for (const [x, y] of [[170, 350], [660, 350]] as const) for (const s of [.2, 1.1, 3, 6.5, 9, 13, 18, 24]) {
      const { w, r } = start(); r.walkTo(x, y); r.wait(1); const n = w.puppets.size, l = w.lights.length, d = w.extraSprites.length; r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); r.wait(s); if (w.inEcho) r.tap('cancel'); r.until(() => !w.inEcho, 30); r.wait(2.5);
      expect([w.puppets.size, w.lights.length, w.extraSprites.length], `${x} ${s}`).toEqual([n, l, d]); expect(w.puppets.get('acteur')!.alpha).toBeGreaterThan(.4); expect(w.puppets.get('machiniste')!.alpha).toBe(1); expect(w.camera.focus).toBe(null);
    }
  });
  it('tout prendre à la file, à tous les rythmes', () => {
    for (const pause of [0, 1, 4, 9, 17, 30]) { const { w, r, forme } = start(); for (const p of PLACES) { r.pick(p.id); r.step(pause); } expect(w.player.bag.filter(b => !!b).length, `${pause}`).toBe(4); expect(forme()).toBe(15); r.wait(1); expect(w.player.frozen).toBe(false); }
  });
  it('la roue et la porte de la rue répondent à chaque appui, et ne cèdent pas', () => {
    for (const id of ['roue', 'rue']) for (let n = 14; n <= 44; n += 6) {
      const { w, r, input, log, gone } = start(); let gestes = 0, av: string | null = null; const pas = (k: number) => { for (let i = 0; i < k; i++) { r.step(1); const a = w.player.anim; if (a === 'push_rotate' && a !== av) gestes++; av = a; } };
      expect(r.use(id)).toBe(true); for (let i = 0; i < 3; i++) { pas(n - 3); input.inject('use', true); pas(3); input.inject('use', false); } pas(240); expect(gestes, `${id}, ${n} images`).toBeGreaterThanOrEqual(4); expect(gestes).toBeLessThanOrEqual(5); expect(w.player.frozen).toBe(false); expect(gone).toEqual([]); expect(w.checkpointId).toBe('start'); expect(log.filter(l => /\b(chain|door_push)\b/.test(l)).length).toBeLessThanOrEqual(2);
    }
  });
  it('salué, il salue, puis il montre le passage', () => {
    const { w, r } = start(), a = w.puppets.get('acteur')!; r.walkTo(250, N + 60); r.until(() => a.anim === 'pose', 20); r.hold('raise', 14); r.step(16); r.hold('raise', 14); expect(r.until(() => a.anim === 'salue', 2)).toBe(true); expect(r.until(() => a.anim === 'montre', 9)).toBe(true); expect(a.facing).toBe(1); expect(r.until(() => a.anim === 'pose', 8)).toBe(true); expect(a.facing).toBe(-1);
  });
  it('dépouillé, son chapeau tombe, et salue encore', () => {
    const { w, r } = start(), a = w.puppets.get('acteur')!; for (const p of PLACES) expect(r.pick(p.id as ItemId)).toBe(true); expect(a.forme).toBe(15); expect(r.until(() => a.anim === 'salue', 6)).toBe(true);
  });
});
