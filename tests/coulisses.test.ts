/** Les Coulisses jouées par de vraies entrées : le souvenir, le chemin entier, les erreurs qu'on peut y faire, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { ItemId, SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO as G, PLACES } from '../src/levels/coulisses.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const N = G.nord, X = G.crochets.x, VU = { echo_coulisses_attente: 1 };
export function start(point = 'start', bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); } });
  w.enter(coulisses(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } });
  if (point === 'start') r.until(() => !w.player.frozen, 12); else r.wait(.4);
  /** devant le petit, un coup de cloche, et l'on regarde jusqu'au bout ; rend ce que le souvenir a duré */
  const souvenir = () => { r.walkTo(200, 346); r.wait(.4); r.tap('bell'); if (!r.until(() => w.inEcho, 6)) return -1; const t0 = w.time; r.until(() => !w.inEcho, 60); const d = w.time - t0; r.wait(1.5); return d; };
  const geste = () => w.puppets.get('machiniste')!.anim, pantin = () => w.objects.find(o => o.model === 'mannequin');
  /** le rond devant les crochets, la lanterne et la lampe de part et d'autre */
  const compose = (dl = 44, dr = 46, cran: 0 | 1 | 2 = 0) => {
    r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.putLantern(X - dl, N + 96); r.takeLamp('rampe'); r.putLamp(X + dr, N + 96); r.notch('rampe', cran);
  };
  const ouvert = () => w.checkpointId === 'ouvert';
  const sort = () => { r.walkTo(G.toile.x, N + 14); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => gone.length > 0, 5); input.injectMove({ x: 0, y: 0 }); return ok; };
  return { w, r, log, saves, gone, input, souvenir, geste, pantin, compose, ouvert, sort };
}

describe('les coulisses', { timeout: 120_000 }, () => {
  it('le chemin entier : on sonne, on regarde, on emporte le petit, on pend les deux poids, on passe', () => {
    const { w, r, gone, souvenir, compose, ouvert, sort, geste } = start(); expect(w.player.frozen).toBe(false); expect(w.checkpointId).toBe('start');
    const d = souvenir(); expect(d).toBeGreaterThan(15); expect(d).toBeLessThanOrEqual(28); expect(w.flags.echo_coulisses_attente).toBeTruthy(); expect(r.pick('mannequin')).toBe(true); r.stow();
    compose(); expect(r.until(() => geste() === 'treuille', 8)).toBe(true); expect(r.until(ouvert, 14)).toBe(true); expect(r.until(() => geste() === 'casquette_leve', 3)).toBe(true); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']);
    expect(w.player.bag.filter(b => !!b)).toEqual(['mannequin']); expect(w.flags.acteur).toBeUndefined();
  });
  it('tant qu\'on n\'a pas vu ce que le petit attend, la roue ne tourne pas : la vue va le montrer, et rien ne se perd', () => {
    const { w, r, log, compose, ouvert, geste, souvenir } = start(); compose(); r.stow(); let loin = 0, casquette = false; const x = w.player.pos.x;
    const grelots = () => log.filter(l => l === 'grelot').length, n = grelots(); r.until(() => { const f = w.camera.focus; if (f) loin = Math.min(loin || f.x, f.x); casquette ||= geste() === 'casquette_basse'; return !!loin && !w.camera.focus && !w.player.frozen; }, 12);
    expect(casquette).toBe(true); expect(loin).toBeLessThan(260); expect(grelots()).toBeGreaterThan(n); expect(w.player.pos.x).toBeCloseTo(x, 0); expect(ouvert()).toBe(false); expect(geste()).not.toBe('treuille');
    // on garde la main ; la vue ne repart pas aussitôt
    r.wait(6); expect(w.camera.focus).toBe(null); expect(w.player.frozen).toBe(false);
    expect(souvenir()).toBeGreaterThan(0); expect(r.until(ouvert, 16)).toBe(true);
  });
  it('un souvenir quitté en route ne compte pas : la roue attend toujours, et il se rejoue', () => {
    const { w, r, geste } = start(); r.walkTo(200, 346); r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); r.wait(3); r.tap('cancel'); expect(r.until(() => !w.inEcho, 5)).toBe(true); r.wait(2); expect(!!w.flags.echo_coulisses_attente).toBe(false); expect(geste()).toBe('treuil');
    r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true);
  });
  it('le petit se prend, se rend, et peut s\'oublier', () => {
    { const { w, r, pantin } = start('start', [], VU), p = PLACES.find(q => q.id === 'mannequin')!; expect(r.pick('mannequin')).toBe(true); r.wait(.4); expect(pantin()?.pos.z ?? 0).toBeGreaterThanOrEqual(0); r.place('mannequin', p.x + 3, p.y); r.stow(); r.wait(.5); expect(pantin()!.pos).toMatchObject({ x: p.x, y: p.y }); expect(r.pick('mannequin')).toBe(true); expect(w.flags.acteur).toBeUndefined(); }
    { const { w, r, compose, ouvert, sort, gone } = start('start', [], VU); compose(); expect(r.until(ouvert, 14)).toBe(true); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']); expect(w.player.bag.every(b => !b)).toBe(true);
      // on revient le chercher : il n'a pas bougé
      const b = start('retour', [], w.flags); expect(b.pantin()!.pos).toMatchObject(PLACES.find(q => q.id === 'mannequin')!.x === 232 ? { x: 232 } : {}); expect(b.r.pick('mannequin')).toBe(true); expect(b.sort()).toBe(true); expect(b.gone).toEqual(['salle:retour']); expect(b.w.player.bag).toContain('mannequin'); }
  });
  it('une partie d\'avant la nouvelle salle reprend le lieu à son début, les mains vides', () => {
    for (const point of ['ouvert', 'retour']) { const { w, r, ouvert, pantin } = start(point, ['perche', 'cape_theatre'] as ItemId[], { cl_vu: 1, cl_perche: 1, acteur: 1, salle: 1 }); r.until(() => !w.player.frozen, 12); expect(ouvert()).toBe(false); expect(w.player.bag.every(b => !b)).toBe(true); expect(pantin()).toBeTruthy(); expect(w.flags.acteur).toBeUndefined(); expect(w.flags.salle).toBeUndefined(); expect(w.flags.sl_v).toBe(2); }
  });
  it('un seul rond bien pendu soulève un peu la toile, sans rien ouvrir ni montrer l\'autre ; repris, elle retombe', () => {
    const { w, r, ouvert } = start('start', [], VU), toile = () => w.extraSprites.find(s => s.x === G.toile.x)!.z!, noirs = () => w.extraSprites.slice(-2).map(s => s.alpha); expect(toile()).toBe(0);
    r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.walkTo(X, 356); r.wait(1); expect(toile()).toBe(0);
    r.putLantern(X - 44, N + 96); expect(r.until(() => toile() > 6, 4)).toBe(true); r.wait(3); expect(toile()).toBeLessThan(12); expect(noirs()).toEqual([0, 0]); expect(ouvert()).toBe(false);
    r.takeLantern(); r.walkTo(X - 90, 356); expect(r.until(() => toile() === 0, 4)).toBe(true);
  });
  it('le souvenir quitté pendant qu\'on regarde la toile monter rend l\'image, le héros et les choses d\'aujourd\'hui', () => {
    const { w, r } = start(); r.walkTo(200, 346); r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); expect(r.until(() => !!w.puppets.get('echo_ami'), 20)).toBe(true); r.wait(1.8); expect(w.player.frozen).toBe(true); expect(w.screen('passage')).toBeTruthy();
    r.tap('cancel'); expect(r.until(() => !w.inEcho, 5)).toBe(true); r.wait(2.5); expect(w.player.frozen).toBe(false); expect(w.room.frames ?? []).toEqual([]); expect(w.screen('passage')).toBe(null); expect(w.extraSprites.find(s => s.x === G.toile.x)!.z).toBe(0);
    const x = w.player.pos.x; r.walkTo(x + 40, 346); expect(Math.abs(w.player.pos.x - x)).toBeGreaterThan(20); expect(w.puppets.has('echo_ami')).toBe(false);
  });
  it('ce qui ne va pas ne fait rien, et se corrige', () => {
    const { w, r, ouvert } = start('start', [], VU), geste = () => w.puppets.get('machiniste')!.anim, attend = (g: string) => { r.stow(); expect(r.until(() => geste() === g, 5), g).toBe(true); r.wait(2); expect(ouvert()).toBe(false); };
    expect(geste()).toBe('treuil'); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.walkTo(X, 356); r.putLantern(X - 44, N + 96); attend('compte');
    // trop près, un rond trop gros
    r.takeLamp('rampe'); r.putLamp(X + 26, N + 66); r.notch('rampe', 0); attend('pese');
    r.takeLamp('rampe'); r.putLamp(X + 46, N + 96); expect(r.until(() => geste() === 'treuille', 6)).toBe(true); expect(r.until(ouvert, 14)).toBe(true);
  });
  it('la hauteur de la flamme compte', () => {
    for (const cran of [1, 2] as const) {
      const { w, r, ouvert } = start('start', [], VU); r.putLantern(X - 44, N + 96); r.takeLamp('rampe'); r.putLamp(X + 46, N + 96); r.notch('rampe', cran); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.wait(4);
      expect(w.puppets.get('machiniste')!.anim, `${cran}`).not.toBe('treuille'); r.notch('rampe', 0); expect(r.until(ouvert, 14)).toBe(true);
    }
  });
  it('la hauteur s\'apprend ici : la lampe se trouve au plus haut, et sans la descendre rien ne s\'ouvre', () => {
    for (const enMain of [false, true]) {
      const { w, r, log, ouvert } = start('start', [], VU), vus: string[] = [], hint = w.hint.bind(w); w.hint = (id, at) => { vus.push(id); hint(id, at); };
      expect(w.lamps[0]!.notch).toBe(2); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.putLantern(X - 44, N + 96); vus.length = 0; r.takeLamp('rampe'); r.wait(1); expect(vus).toContain('notch');
      const crans = () => log.filter(l => l === 'item_rotate').length, bruit = (f: () => void) => { const n = crans(); f(); expect(crans()).toBeGreaterThan(n); };
      const tourne = () => { for (let i = 0; i < 2; i++) bruit(() => { r.tap('rotL'); r.wait(.5); }); };
      if (!enMain) { r.putLamp(X + 46, N + 96); expect(r.until(() => w.puppets.get('machiniste')!.anim === 'regle', 5)).toBe(true); bruit(() => r.wait(4)); r.wait(6); expect(ouvert()).toBe(false); expect(w.puppets.get('machiniste')!.anim).toBe('regle'); r.notch('rampe', 0); }
      else { tourne(); r.putLamp(X + 46, N + 96); }
      expect(w.lamps[0]!.notch).toBe(0); expect(r.until(ouvert, 14)).toBe(true);
    }
  });
  it('des places un peu fausses passent, des places fausses non', () => {
    for (const [dl, dr] of [[40, 50], [50, 40], [38, 40], [52, 52]] as const) { const { r, compose, ouvert } = start('start', [], VU); compose(dl, dr); r.stow(); expect(r.until(ouvert, 14), `${dl} ${dr}`).toBe(true); }
    for (const [dl, dr] of [[14, 16], [80, 82], [44, 90]] as const) { const { r, compose, ouvert } = start('start', [], VU); compose(dl, dr); r.stow(); expect(r.until(ouvert, 6), `${dl} ${dr}`).toBe(false); }
  });
  it('chaque reprise rend le lieu comme on l\'avait laissé', () => {
    const a = start('start', [], VU); a.r.pick('mannequin'); a.r.stow(); a.r.place('mannequin', 420, 340, 4); a.r.stow(); a.compose(); expect(a.r.until(a.ouvert, 14)).toBe(true); const s = a.saves.at(-1)!; expect(s.checkpoint).toBe('ouvert');
    const b = start('ouvert', s.bag as ItemId[], s.flags), pos = (q: typeof a, id: ItemId) => q.w.objects.filter(o => o.model === id).map(o => [Math.round(o.pos.x), Math.round(o.pos.y), o.yaw]); for (const p of PLACES) { expect(pos(b, p.id), p.id).toEqual(pos(a, p.id)); expect(pos(b, p.id).length).toBe(1); }
    expect(b.w.lamps[0]!.pos.x).toBeCloseTo(a.w.lamps[0]!.pos.x, 0); expect(b.w.lamps[0]!.notch).toBe(0); expect(b.sort()).toBe(true);
    // ce qui est resté de l'autre côté n'est pas ici ; ce qui est dans le sac n'est pas en double
    const c = start('retour', ['mannequin'], { ...VU, sl_v: 2, cl_vu: 1, cl_cerceau: 1, cl_mannequin: 1 }); expect(c.w.objects.some(o => o.model === 'mannequin' || o.model === 'cerceau')).toBe(false); expect(c.w.player.bag).toContain('mannequin');
  });
  it('sortir les mains pleines', () => {
    const { w, r, gone, compose, ouvert, sort } = start('start', [], VU); compose(); expect(r.until(ouvert, 14)).toBe(true); r.pick('cerceau'); r.stow(); r.takeLamp('rampe'); expect(w.lantern.carried).toBe(false); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']);
    expect(w.player.bag).not.toContain('cerceau'); expect(w.lamps[0]!.carried).toBe(false); const o = w.objects.find(q => q.model === 'cerceau')!; expect(o.pos.x).toBeGreaterThan(G.passage.x1);
    const b = start('retour', w.player.bag.filter(q => !!q) as ItemId[], w.flags); expect(b.r.pick('cerceau')).toBe(true); b.r.stow(); b.r.putLantern(760, 330); expect(b.r.takeLamp('rampe')).toBe(true);
  });
  it('un souvenir coupé n\'importe quand rend tout', () => {
    for (const s of [.2, 1.1, 3, 6.5, 9, 13, 16, 18, 20, 22, 24, 26]) {
      const { w, r, pantin } = start(); r.walkTo(200, 346); r.wait(1); const n = w.puppets.size, l = w.lights.length, d = w.extraSprites.length; r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); r.wait(s); if (w.inEcho) r.tap('cancel'); r.until(() => !w.inEcho, 30); r.wait(3);
      expect([w.puppets.size, w.lights.length, w.extraSprites.length], `${s}`).toEqual([n, l, d]); expect(w.puppets.get('machiniste')!.alpha).toBe(1); expect(w.camera.focus).toBe(null); const p = pantin()!; expect([p.visible, p.castsShadow, !!p.auSol], `${s}`).toEqual([true, true, false]); expect(w.checkpointId).toBe('start');
    }
  });
  it('l\'homme n\'est plus là : personne d\'autre que le machiniste ne vit au mur', () => { const { w } = start(); expect([...w.puppets.keys()]).toEqual(['machiniste']); });
  it('tout prendre à la file, à tous les rythmes', () => {
    for (const pause of [0, 1, 4, 9, 17, 30]) { const { w, r } = start('start', [], VU); for (const p of PLACES) { r.pick(p.id); r.step(pause); } expect(w.player.bag.filter(b => !!b).length, `${pause}`).toBe(PLACES.length); r.wait(1); expect(w.player.frozen).toBe(false); }
  });
  it('la roue et la porte de la rue répondent à chaque appui, et ne cèdent pas', () => {
    for (const id of ['roue', 'rue']) for (let n = 14; n <= 44; n += 6) {
      const { w, r, input, log, gone } = start(); let gestes = 0, av: string | null = null; const pas = (k: number) => { for (let i = 0; i < k; i++) { r.step(1); const a = w.player.anim; if (a === 'push_rotate' && a !== av) gestes++; av = a; } };
      expect(r.use(id)).toBe(true); for (let i = 0; i < 3; i++) { pas(n - 3); input.inject('use', true); pas(3); input.inject('use', false); } pas(240); expect(gestes, `${id}, ${n} images`).toBeGreaterThanOrEqual(4); expect(gestes).toBeLessThanOrEqual(5); expect(w.player.frozen).toBe(false); expect(gone).toEqual([]); expect(w.checkpointId).toBe('start'); expect(log.filter(l => /\b(chain|door_push)\b/.test(l)).length).toBeLessThanOrEqual(2);
    }
  });
});
