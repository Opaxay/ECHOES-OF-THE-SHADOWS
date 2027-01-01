/** Les Coulisses jouées par de vraies entrées : le souvenir, le chemin entier, les erreurs qu'on peut y faire, et chaque reprise. */
import { describe, expect, it } from 'vitest';
import type { ItemId, Puppet, SaveData, Scene } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import coulisses from '../src/levels/coulisses';
import { COULISSES_GEO as G, PLACES } from '../src/levels/coulisses.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { ASSIS } from '../src/art/models/theatre';
import { flamme, peindre, updatePuppet } from '../src/puppets/index';

const N = G.nord, X = G.crochets.x, VU = { echo_coulisses_attente: 1 };
export function start(point = 'start', bag: ItemId[] = [], flags: Record<string, number> = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(structuredClone(d)); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); } });
  w.enter(coulisses(), point, { bag, grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } });
  if (point === 'start') r.until(() => !w.player.frozen, 12); else r.wait(.4);
  /** devant le petit, un coup de cloche, et l'on regarde jusqu'au bout ; rend ce que le souvenir a duré */
  const souvenir = () => { r.walkTo(200, 346); r.wait(.4); r.tap('bell'); if (!r.until(() => w.inEcho, 6)) return -1; const t0 = w.time; r.until(() => !w.inEcho, 60); const d = w.time - t0; r.wait(1.5); return d; };
  const geste = () => w.puppets.get('machiniste')!.anim, pantin = () => w.objects.find(o => o.model === 'mannequin' || o.model === 'mannequin_assis');
  /** le rond devant les crochets, la lanterne et la lampe de part et d'autre */
  const compose = (dl = 44, dr = 46, cran: 0 | 1 | 2 = 0) => {
    r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.putLantern(X - dl, N + 96); r.takeLamp('rampe'); r.putLamp(X + dr, N + 96); r.notch('rampe', cran);
  };
  const ouvert = () => w.checkpointId === 'ouvert';
  /** on ne passe pas sans sa lanterne (world/seuils.ts) : il la reprend d'abord, sauf `sans` */
  const sort = (sans = false) => { if (!sans && !w.lantern.carried) { if (w.lamps[0]?.carried) r.putLamp(700, 340); r.takeLantern(); } r.walkTo(G.toile.x, N + 14); input.injectMove({ x: 0, y: -1 }); const ok = r.until(() => gone.length > 0, 9); input.injectMove({ x: 0, y: 0 }); return ok; };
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
  it('le petit de bois assis a la découpe exacte du petit du souvenir, quand il a fini de s\'asseoir', () => {
    const W = 480, H = 270, X = 200, Y = 200, out = new Uint8ClampedArray(W * H * 4), p: Puppet = { kind: 'enfant', forme: 1, x: X, z: 0, screenId: 's', scale: 1.42, facing: 1, anim: 's_assoit_seul', animTime: 0, alpha: 1, eyes: 0, dread: 0, echo: true };
    for (let i = 0; i < 60 * 5; i++) updatePuppet(p, 1 / 60); peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: 's', y: Y, x0: 0, x1: W, z0: 0, z1: Y }], time: 5 } as unknown as Scene, out);
    let faux = 0; for (let z = 0; z < 60; z++) for (let x = -40; x < 40; x++) { const bois = (ASSIS.vu[ASSIS.vu.length - 1 - z]?.[x - ASSIS.x] ?? '.') !== '.', ombre = out[((Y - 1 - z) * W + X + x) * 4]! > 110; if (bois !== ombre) faux++; } expect(faux).toBeLessThan(12);
  });
  it('on le trouve assis ; pris, il est debout, et remis sur sa croix il y reste ; le souvenir le rassoit', () => {
    const { w, r, pantin, souvenir, saves } = start(), P = G.croix.petite; expect(pantin()!.model).toBe('mannequin_assis'); expect(r.pick('mannequin')).toBe(true); expect(w.player.bag).toContain('mannequin'); expect(w.flags.cl_mannequin).toBe(1); r.place('mannequin', P.x + 3, P.y); r.stow(); r.wait(.5); expect(pantin()!.model).toBe('mannequin');
    // debout sur sa croix, il l'est encore à la reprise
    const b = start('retour', [], { ...w.flags, sl_v: 2, cl_vu: 1 }); expect(b.pantin()!.model).toBe('mannequin'); expect(saves.length).toBeGreaterThan(0);
    souvenir(); r.wait(3); expect(pantin()!.model).toBe('mannequin_assis'); expect(pantin()!.pos).toMatchObject(P); expect(!!pantin()!.auSol).toBe(false); expect(r.pick('mannequin')).toBe(true); expect(w.player.bag).toContain('mannequin');
  });
  it('le souvenir : la lampe est tenue plus haut que lui, elle s\'en va ; il reste trois secondes assis dans le noir, et c\'est là qu\'est le petit de bois', () => {
    const { w, r, pantin } = start(), l0 = w.lamps[0]!, force = l0.intensity ?? 1, gris = [...w.ambience.ambient]; r.walkTo(200, 346); r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); const t0 = w.time;
    let bas = 999, seule = 0, assis = 0, fin = 0, sombre = 1; const gestes = new Set<string>(); r.until(() => {
      const l = w.puppets.get('echo_lampe'), e = w.puppets.get('echo_petit'), f = l && l.alpha > .5 ? flamme(l) : null; if (f) { bas = Math.min(bas, f.z); gestes.add(e!.anim); } if (w.lamps.length) seule = w.time - t0;
      if (e?.anim === 's_assoit_seul' && e.animTime > 1.3) { assis ||= w.time; sombre = Math.min(sombre, w.ambience.ambient[0] + .1); if (pantin()!.visible) { fin ||= w.time; expect([pantin()!.pos.x, pantin()!.pos.y, pantin()!.model]).toEqual([e.x, w.screen('ici')!.y, 'mannequin_assis']); } } return !w.inEcho;
    }, 40);
    expect(bas).toBeGreaterThan(36); expect([...gestes].sort()).toEqual(['chapeau_tombe', 'debout', 'recoiffe']); /* le sort vole d'abord de la cloche au mur */ expect(seule).toBeLessThan(2.1); expect(fin - assis).toBeGreaterThan(2.8); expect(sombre).toBeLessThan(.1); expect(w.time - t0).toBeLessThanOrEqual(28);
    // la même nuit au retour, puis la lampe d'aujourd'hui se rallume, et tout est comme avant
    r.wait(.5); expect(w.lamps.length).toBe(0); r.wait(3.5); expect(w.lamps).toEqual([l0]); expect(l0.intensity).toBeCloseTo(force, 2); expect(w.ambience.ambient).toEqual(gris); expect(w.post.vignette).toBeCloseTo(.35); expect(w.room.reach).toBe(215); expect(w.lights.find(l => l.id === 'fente')!.radius).toBe(100);
  });
  it('le petit descend des épaules, et ne recule jamais avant d\'aller à sa croix', () => {
    const { w, r } = start(), e = () => w.puppets.get('echo_petit'); r.walkTo(200, 346); r.tap('bell'); expect(r.until(() => e()?.anim === 'descend_juche', 12)).toBe(true); r.until(() => e()!.animTime > .6, 2);
    let x = e()!.x, recul = 0, saut = 0; r.until(() => { const n = e()!.x; recul = Math.max(recul, n - x); saut = Math.max(saut, Math.abs(n - x)); x = n; return w.puppets.get('echo_papa')!.anim === 'attends_ici'; }, 4);
    expect(recul).toBe(0); expect(saut).toBeLessThan(1); expect(x).toBe(G.croix.petite.x);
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
    const { w, r, ouvert } = start('start', [], VU), toile = () => w.extraSprites.find(s => s.x === G.toile.x)!.z!, noirs = () => w.extraSprites.slice(-4, -2).map(s => s.alpha); expect(toile()).toBe(0);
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
    r.takeLamp('rampe'); r.putLamp(X + 26, N + 66); r.notch('rampe', 0); attend('trop_grand');
    // trop loin, un rond trop petit
    r.takeLamp('rampe'); r.putLamp(X + 100, 370); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 12); r.stow(); attend('trop_petit'); r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow();
    r.takeLamp('rampe'); r.putLamp(X + 46, N + 96); expect(r.until(() => geste() === 'treuille', 6)).toBe(true); expect(r.until(ouvert, 14)).toBe(true);
  });
  it('ce que l\'oeil voit couvert est accepté : les places de deux joueurs, l\'une ou l\'autre lampe de chaque côté, posée ou en main', () => {
    // rond, lampe à pied, lanterne ; relevés sur leurs images : refusés, les deux ombres sur les deux ronds
    for (const [nom, o, a, l] of [['5352, coup 41', [652, 292], [636, 344], [724, 354]], ['5353, coup 49', [632, 296], [587, 353], [653, 351]], ['5353, coup 56', [633, 293], [671, 366], [565, 357]]] as const) for (const main of [false, true]) {
      const { w, r, ouvert, geste } = start('start', [], VU); r.pick('cerceau'); r.stow(); r.place('cerceau', o[0], o[1]); r.stow(); r.putLantern(560, 350); r.takeLamp('rampe'); r.putLamp(a[0], a[1]); r.notch('rampe', 0); r.wait(1); expect(geste()).not.toBe('treuille');
      r.walkTo(574, 356); expect(r.takeLantern()).toBe(true); if (main) { for (let i = 0; i < 4; i++) r.walkTo(l[0] - w.hero.hand.x, l[1]); } else r.putLantern(l[0], l[1]); expect(r.until(ouvert, 14), `${nom} ${main ? 'en main' : 'posée'}`).toBe(true); expect(w.player.frozen).toBe(false);
    }
  });
  it('il brûle : à chaque pas vers le rond l\'ombre s\'emplit et une note monte ; bonne, elle glisse et s\'y emboîte', () => {
    const { w, r, log } = start('start', [], VU), sc = () => w.scene().belief.filter(b => !b.onFloor), M = X + G.crochets.ecart; r.pick('cerceau'); r.stow(); r.place('cerceau', X, N + 32); r.stow(); r.walkTo(X - 130, N + 96); r.wait(2); expect(sc().length).toBe(0); const n0 = log.filter(q => q.startsWith('belief_rise')).length;
    const pleins: number[] = []; for (const d of [112, 100, 88, 76]) { r.walkTo(X - d, N + 96); r.wait(1.2); pleins.push(Math.max(0, ...sc().map(b => b.amount))); } expect(pleins).toEqual([...pleins].sort((a, b) => a - b)); expect(pleins[3]).toBeGreaterThan(pleins[0]! + .2); expect(log.filter(q => q.startsWith('belief_rise')).length).toBeGreaterThan(n0);
    const rond = w.extraSprites.at(-7)!; /* puis crochets, poids, craies */ expect(rond.alpha).toBe(0); r.walkTo(X - 46, N + 96); r.wait(1.5); expect(rond.alpha).toBe(1); expect(rond.x).toBe(M); expect(Math.abs(rond.z! + 14.5 - 2 - G.crochets.z)).toBeLessThan(2); expect(sc().length).toBe(0); r.walkTo(X - 130, N + 96); r.wait(1.5); expect(rond.alpha).toBe(0);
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
      const tourne = () => { for (let i = 0; i < 2; i++) bruit(() => { r.cran(false); r.wait(.5); }); };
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
    const { w, r, gone, compose, ouvert, sort } = start('start', [], VU); compose(); expect(r.until(ouvert, 14)).toBe(true); r.pick('cerceau'); r.stow(); r.takeLamp('rampe'); expect(w.lantern.carried).toBe(false); expect(sort(true)).toBe(false); expect(w.rappel).toBeGreaterThan(0); r.until(() => !w.player.frozen, 5); expect(sort()).toBe(true); expect(gone).toEqual(['salle:start']);
    expect(w.player.bag).not.toContain('cerceau'); expect(w.lamps[0]!.carried).toBe(false); const o = w.objects.find(q => q.model === 'cerceau')!; expect(o.pos.x).toBeGreaterThan(G.passage.x1);
    const b = start('retour', w.player.bag.filter(q => !!q) as ItemId[], w.flags); expect(b.r.pick('cerceau')).toBe(true); b.r.stow(); b.r.putLantern(760, 330); expect(b.r.takeLamp('rampe')).toBe(true);
  });
  it('un souvenir coupé n\'importe quand rend tout', () => {
    for (const s of [.2, 1.1, 3, 6.5, 9, 13, 16, 18, 20, 22, 24, 25.6, 26, 26.3]) {
      const { w, r, pantin } = start(); r.walkTo(200, 346); r.wait(4); /* le signe a fini de luire */ const n = w.puppets.size, l = w.lights.length, d = w.extraSprites.length; r.tap('bell'); expect(r.until(() => w.inEcho, 6)).toBe(true); r.wait(s); if (w.inEcho) r.tap('cancel'); r.until(() => !w.inEcho, 30); r.wait(3);
      expect([w.puppets.size, w.lights.length, w.extraSprites.length], `${s}`).toEqual([n, l, d]); expect(w.puppets.get('machiniste')!.alpha).toBe(1); expect(w.camera.focus).toBe(null); const p = pantin()!; expect([p.visible, p.castsShadow, !!p.auSol], `${s}`).toEqual([true, true, false]); expect(w.checkpointId).toBe('start');
    }
  });
  it('les deux chapeaux de craie : la flamme baissée, le petit se coiffe du petit ; sur la grande croix il a grandi, et c\'est le grand', () => {
    const { w, r, log, pantin } = start('start', [], VU), n = (q: string) => log.filter(l => l === q).length, g0 = n('grelot'); r.walkTo(110, 350); r.wait(2); expect(w.flags.cl_craie0).toBeUndefined(); // la lampe est trop haute : l'ombre passe dessous
    r.notch('rampe', 0); r.walkTo(110, 350); r.wait(2); expect(w.flags.cl_craie0).toBeUndefined(); // assis, il est trop bas
    r.pick('mannequin'); r.place('mannequin', G.croix.petite.x + 2, G.croix.petite.y); r.stow(); r.walkTo(110, 350); expect(r.until(() => w.flags.cl_craie0 === 1, 3)).toBe(true); expect(n('grelot')).toBeGreaterThan(g0); expect(n('belief_lock')).toBe(1); r.wait(4); expect(w.flags.cl_craie0).toBe(1); expect(w.puppets.has('grandi')).toBe(false);
    const c = G.croix.grande; r.pick('mannequin'); r.place('mannequin', c.x + 6, c.y - 4); r.stow(); expect(pantin()!.pos).toMatchObject(c); r.walkTo(110, 350); expect(r.until(() => w.puppets.has('grandi') || w.flags.cl_craie1 === 1, 3)).toBe(true); expect(r.until(() => log.includes('child_laugh'), 3)).toBe(true); expect(w.player.frozen).toBe(false);
    expect(r.until(() => !w.puppets.has('grandi'), 8)).toBe(true); r.wait(1); expect(pantin()!.auSol).toBeFalsy(); r.wait(6); expect(w.flags.cl_craie1).toBe(1); expect(w.checkpointId).toBe('start');
  });
  it('la lampe partie, notre lanterne sur le rond, ou à la main, coiffe aussi bien', () => {
    const c = G.croix.grande, sansLampe = () => { const p = start('start', [], { ...VU, sl_v: 2 }); p.r.pick('mannequin'); p.r.place('mannequin', G.croix.petite.x, G.croix.petite.y); p.r.stow(); p.r.putLantern(320, 340); p.r.takeLamp('rampe'); p.r.putLamp(560, 344); p.r.takeLantern(); p.r.wait(.5); return p; };
    for (const [dx, dy] of [[0, 0], [-5, 2], [4, -3]] as const) { const { w, r } = sansLampe(); r.putLantern(G.lampe.x + dx, G.lampe.y + dy); expect(r.until(() => w.flags.cl_craie0 === 1, 3), `petit ${dx},${dy}`).toBe(true); r.pick('mannequin'); r.place('mannequin', c.x, c.y); r.stow(); r.walkTo(110, 352); expect(r.until(() => w.flags.cl_craie1 === 1, 3), `grand ${dx},${dy}`).toBe(true); }
    const { w, r } = sansLampe(); r.walkTo(318, 330); expect(w.flags.cl_craie1).toBeUndefined(); let ok = false; for (let y = 344; y > 306 && !ok; y -= 3) for (let x = 286; x < 316 && !ok; x += 4) { r.walkTo(x, y); r.wait(.7); ok = w.flags.cl_craie1 === 1; } expect(ok).toBe(true);
  });
  it('repris, ou un souvenir sonné, pendant qu\'il joue au grand : rien ne reste au mur, et son ombre lui revient', () => {
    for (const quoi of ['pris', 'souvenir'] as const) for (const s of [.1, .8, 2]) {
      const { w, r, pantin } = start(), c = G.croix.grande; r.notch('rampe', 0); r.pick('mannequin'); r.place('mannequin', c.x, c.y); r.stow(); expect(r.until(() => w.puppets.has('grandi'), 4)).toBe(true); r.wait(s);
      if (quoi === 'pris') { expect(r.pick('mannequin')).toBe(true); r.wait(.6); } else { r.tap('bell'); r.until(() => w.inEcho, 6); r.wait(1); expect(w.puppets.has('grandi')).toBe(false); r.tap('cancel'); r.until(() => !w.inEcho, 30); r.wait(3); expect(pantin()!.auSol).toBeFalsy(); expect(pantin()!.visible).toBe(true); }
      expect(w.puppets.has('grandi'), `${quoi} ${s}`).toBe(false); expect(w.player.frozen).toBe(false);
    }
  });
  it('partir sans lui : un grelot, la vue va le voir, une seule fois ; et l\'on part quand même, ou l\'on va le chercher', () => {
    const { w, r, log, compose, ouvert, pantin, gone, input } = start('start', [], VU); compose(); expect(r.until(ouvert, 14)).toBe(true); r.wait(4); r.takeLantern(); r.walkTo(G.toile.x, N + 14); const n = log.filter(l => l === 'grelot').length, f = w.lights.find(l => l.id === 'fente')!, av = { ...f, pos: { ...f.pos } }; let loin = 999, clair = 0;
    input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.player.frozen, 2)).toBe(true); input.injectMove({ x: 0, y: 0 }); r.until(() => { loin = Math.min(loin, w.camera.focus?.x ?? 999); clair = Math.max(clair, f.intensity); return !w.player.frozen; }, 8);
    expect(loin).toBeLessThan(260); expect(clair).toBeGreaterThan(av.intensity * 2); expect(f.intensity).toBeCloseTo(av.intensity); expect(f.pos).toEqual(av.pos); expect(log.filter(l => l === 'grelot').length).toBe(n + 2); expect(pantin()!.yaw).toBe(15); expect(gone).toEqual([]); expect(w.camera.focus).toBe(null); expect(w.player.frozen).toBe(false); r.wait(1); expect(gone).toEqual([]);
    input.injectMove({ x: 0, y: -1 }); expect(r.until(() => gone.length > 0, 2)).toBe(true); expect(gone).toEqual(['salle:start']);
    const b = start('start', [], VU); expect(b.r.pick('mannequin')).toBe(true); b.r.stow(); b.compose(); expect(b.r.until(b.ouvert, 14)).toBe(true); b.r.takeLantern(); b.r.walkTo(G.toile.x, N + 14); b.input.injectMove({ x: 0, y: -1 }); expect(b.r.until(() => b.gone.length > 0, 2)).toBe(true); expect(b.w.flags.cl_regarde).toBeUndefined();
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
