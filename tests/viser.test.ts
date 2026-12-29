/** Ce qu'on montre est ce qu'on manie ; ce qu'on manie répond toujours. À la souris, sans elle, et à la manette. */
import { describe, expect, it } from 'vitest';
import type { Input, ItemId } from '../src/core/types';
import type { Level } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import cour from '../src/levels/cour';
import salle from '../src/levels/salle';
import { dist } from '../src/world/geom';
import { createWorld, type GameWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play } from './world.kit';

const lieu = (l: Level, point: string, bag: ItemId[] = []) => { const input = createInput(), log: string[] = [], w = createWorld({ audio: quietAudio(log), input, models: MODELS }); w.enter(l, point, { bag, grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3); return { w, r, log, input }; };
/** Une manette, dont on tient le stick droit. */
const manette = (w: GameWorld) => { const s = { x: 0, y: 0 }, vrai = w.input; Object.defineProperty(w, 'input', { configurable: true, value: Object.create(vrai, { device: { value: 'pad' }, aim: { value: null }, aimStick: { get: () => s } }) as Input }); return s; };
const lampe = (q: GameWorld, x: number, y: number) => { q.lamps.push({ id: 'rampe', pos: { x, y, z: 0 }, carried: false, lit: true, notch: 1 }); };
const pas = (r: Robot, input: ReturnType<typeof createInput>, x: number, y: number, s: number) => { input.injectMove({ x, y }); r.wait(s); input.injectMove({ x: 0, y: 0 }); r.wait(.25); };

describe('viser', () => {
  it('ce qui est sous le curseur passe avant la lumière posée aux pieds', () => {
    const { world: w, robot: r } = play({ init: q => { q.addObject('balle', { x: 168, y: 230, z: 0 }); lampe(q, 108, 196); } }); r.walkTo(100, 180); const lit = w.lamps[0]!;
    r.aim(168, 226); r.step(3); expect(w.hand.target).toBeNull(); r.tap('use'); r.wait(.7); expect(lit.carried).toBe(false); expect(w.hand.item).toBe('balle'); r.stow(); r.walkTo(100, 180); // un pas de plus, et c'est la balle qu'il a prise
    r.aim(108, 176); r.step(3); expect(w.hand.target).toEqual({ kind: 'lamp', id: 'rampe' }); r.tap('use'); r.wait(.5); expect(lit.carried).toBe(true);
  });
  it('sans rien montrer, ce qu\'il a devant lui répond comme avant', () => { const { world: w, robot: r } = play({ init: q => { lampe(q, 108, 196); } }); r.walkTo(100, 180); r.aim(300, 40); r.step(3); r.tap('use'); r.wait(.5); expect(w.lamps[0]!.carried).toBe(true); });
  it('main pleine, un clic pose et ne reprend jamais, où que l\'on montre', () => {
    const { world: w, robot: r, log } = play({ init: q => { q.player.bag[0] = 'chaise'; q.addObject('seau', { x: 140, y: 190, z: 0 }); lampe(q, 120, 214); } }); r.walkTo(112, 190); let poses = 0;
    for (let y = 150; y <= 226; y += 6) for (let x = 90; x <= 170; x += 6) {
      const seau = w.objects.find(o => o.model === 'seau')!.uid; if (!w.hand.item) { const i = w.player.bag.indexOf('chaise'); r.tap((['slot1', 'slot2', 'slot3', 'slot4'] as const)[i]!); } r.aim(x, y); r.step(2); expect(w.hand.target).toBeNull(); r.tap('use'); r.wait(.35);
      expect(w.object(seau)).not.toBeNull(); expect(w.lamps[0]!.carried).toBe(false); const c = w.objects.find(o => o.model === 'chaise'); expect(!!c).not.toBe(w.player.bag.includes('chaise')); if (c) { poses++; w.removeObject(c.uid); w.player.bag[0] = 'chaise'; }
    }
    expect(poses).toBeGreaterThan(100); expect(log).not.toContain('item_take');
  });
  it('le chapeau va sur le manteau sans viser au pixel, à la souris, sans elle et à la manette', () => {
    const { w, r, input } = lieu(cour(), 'cour'), v = w.watchers[0]!; v.state = 'script'; v.pos = { x: 60, y: 284 }; r.use('manteau'); r.wait(1); r.pick('grand_manteau'); r.pick('chapeau'); const o = r.place('grand_manteau', 744, 252)!, haut = w.tops(o)[0]!.z; expect(haut).toBeGreaterThan(30); w.hotspots = []; // seule compte la main, pas le lieu qui prend l'objet de lui-même
    const sort = () => { if (!w.hand.item) r.tap((['slot1', 'slot2', 'slot3', 'slot4'] as const)[w.player.bag.indexOf('chapeau')]!); };
    for (const [hx, hy] of [[-30, 20], [0, 34], [30, 0]] as const) { r.walkTo(744 + hx, 252 + hy); sort(); for (const [dx, dz] of [[0, 0], [-7, 0], [7, 0], [0, 7], [0, -12], [5, -9]] as const) { r.aim(744 + dx, 252, haut + dz); r.step(3); expect(w.hand.ghost, `${dx},${dz} depuis ${hx},${hy}`).toMatchObject({ ok: true, z: haut }); } }
    r.tap('use'); r.wait(.4); const chapeau = w.objects.find(q => q.model === 'chapeau')!; expect(chapeau.pos.z).toBe(haut);
    // sans souris : devant lui, à un ou deux pas près
    expect(r.pick('chapeau')).toBe(true); input.injectAim(null); const vus: number[] = [];
    for (const y of [278, 275, 272]) { r.walkTo(744, 326); sort(); input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.pos.y <= y, 2); input.injectMove({ x: 0, y: 0 }); r.wait(.2); vus.push(w.hand.ghost?.ok ? w.hand.ghost.z : -1); } expect(vus).toEqual([haut, haut, haut]);
    const s = manette(w); r.walkTo(744, 292); w.player.facing = 'n'; r.wait(.8); s.y = -.5; expect(r.until(() => w.hand.ghost?.z === haut, 2)).toBe(true); s.y = 0; r.wait(.3); r.tap('use'); r.wait(.4); expect(w.objects.find(q => q.model === 'chapeau')!.pos.z).toBe(haut);
  }, 120000);
  it('l\'aimant ne prend ni ce qui n\'y tient pas, ni la place qu\'on montre au sol', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'pot'; q.addObject('balle', { x: 140, y: 190, z: 0 }); q.addObject('chaise', { x: 100, y: 230, z: 0 }); } }); r.walkTo(118, 205); r.tap('slot1'); r.aim(140, 190, 8); r.step(3); expect(w.hand.ghost!.z).toBe(0);
    for (const [x, y] of [[100, 250], [78, 236], [126, 232]] as const) { r.aim(x, y); r.step(3); expect(w.hand.ghost).toMatchObject({ x, y, z: 0, ok: true }); }
  });
});

describe('l\'objet va où l\'on voit son fantôme', () => {
  const tenir = (o: Parameters<typeof play>[0] = {}) => { const p = play({ ...o, init: q => { q.player.bag[0] = 'seau'; o?.init?.(q); } }); p.robot.walkTo(120, 200); p.robot.aim(140, 200); p.robot.tap('slot1'); return p; }, seau = (w: GameWorld) => w.objects.find(o => o.model === 'seau');
  it('montré un peu plus loin que son bras, il s\'avance et le pose exactement là', () => {
    for (const [dx, dy] of [[70, 0], [-50, 45], [0, 74], [80, 0]] as const) { const { world: w, robot: r } = tenir(), x = 120 + dx, y = 200 + dy; r.aim(x, y); r.step(3); const g = { ...w.hand.ghost! }; expect(Math.hypot(g.x - x, g.y - y), `${dx},${dy}`).toBeLessThan(2); expect(g.ok).toBe(true); r.tap('use'); r.wait(1); expect(seau(w)?.pos, `${dx},${dy}`).toMatchObject({ x: g.x, y: g.y }); expect(w.hand.item).toBeNull(); expect(dist(w.player.pos, { x: 120, y: 200 })).toBeLessThan(34); }
  });
  it('montré bien plus loin, le fantôme reste au bout de son bras, et c\'est là qu\'il se pose, sans un pas', () => {
    const { world: w, robot: r } = tenir(); r.aim(240, 200); r.step(3); const g = { ...w.hand.ghost! }, p = { ...w.player.pos }; expect(dist(g, p)).toBeLessThan(58); r.tap('use'); r.wait(.8); expect(seau(w)?.pos).toMatchObject({ x: g.x, y: g.y }); expect(dist(w.player.pos, p)).toBeLessThan(2);
  });
  it('un vide ou un mur entre les deux : il ne s\'avance pas, et le fantôme le montre', () => {
    const boite = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    for (const quoi of ['voids', 'solids'] as const) { const { world: w, robot: r } = tenir({ room: { [quoi]: [boite(134, 180, 150, 220)] } }); r.aim(196, 200); r.step(3); expect(dist(w.hand.ghost!, w.player.pos), quoi).toBeLessThan(73); const p = { ...w.player.pos }; expect(w.hand.ghost!.pas).toBeFalsy(); r.tap('use'); r.wait(.8); expect(dist(w.player.pos, p)).toBeLessThan(2); }
  });
  it('en route, une touche de marche l\'arrête, l\'objet toujours en main', () => { const { world: w, robot: r, input } = tenir(); r.aim(196, 200); r.step(3); r.tap('use'); r.step(4); input.injectMove({ x: 0, y: 1 }); r.wait(.3); input.injectMove({ x: 0, y: 0 }); r.wait(.8); expect(w.hand.item).toBe('seau'); expect(seau(w)).toBeUndefined(); });
  it('une lampe à pied fait pareil', () => { const { world: w, robot: r } = play({ init: q => { lampe(q, 120, 214); } }); r.putLantern(60, 160); r.takeLamp('rampe'); r.walkTo(120, 200); r.aim(192, 204); r.step(3); const g = { ...w.hand.ghost! }; expect(g).toMatchObject({ x: 192, y: 204, pas: true }); r.tap('use'); r.wait(1); expect(w.lamps[0]!.carried).toBe(false); expect(dist(w.lamps[0]!.pos, g)).toBeLessThan(2); });
});

describe('la touche d\'une poche', () => {
  it('à peine pris, la première pression le garde en main et le montre ; la suivante le range, comme quand on l\'a sorti soi-même', () => {
    const { world: w, robot: r, log } = play({ init: q => { q.addObject('seau', { x: 130, y: 200, z: 0 }); } }); r.walkTo(110, 200); expect(r.pick('seau')).toBe(true); r.wait(.6); log.length = 0; expect(w.hand.carried()).toBeNull(); // la lanterne occupe la main : il est sous la cape
    r.tap('slot1'); expect(w.hand.item).toBe('seau'); r.step(8); expect(w.hand.carried()).not.toBeNull(); expect(log.filter(l => l === 'bag_open').length).toBe(1); expect(log).not.toContain('bag_close'); r.wait(1); expect(w.hand.ghost?.ok).toBe(true);
    r.tap('slot1'); expect(w.hand.item).toBeNull(); expect(log).toContain('bag_close'); r.wait(.5); r.tap('slot1'); expect(w.hand.item).toBe('seau'); r.wait(.5); r.tap('slot1'); expect(w.hand.item).toBeNull();
  });
});

describe('ce que la molette règle', () => {
  /** une lampe à pied, et derrière elle, tout contre, une chaise */
  const colles = (quoi: ItemId = 'chaise', notch: 0 | 1 | 2 = 2) => { const p = play({ init: q => { q.addObject(quoi, { x: 124, y: 206, z: 0 }); q.lamps.push({ id: 'rampe', pos: { x: 118, y: 218, z: 0 }, carried: false, lit: true, notch }); } }); p.robot.walkTo(96, 222); return { ...p, l: p.world.lamps[0]!, o: p.world.objects.find(q => q.model === quoi)! }; };
  it('la lampe descend sous le curseur : c\'est elle qu\'on règle encore, pas ce qui est derrière', () => {
    const { world: w, robot: r, l, o } = colles('mannequin'); r.aim(120, 218, 58); r.step(3); expect(w.hand.target).toEqual({ kind: 'lamp', id: 'rampe' });
    for (const n of [1, 0]) { r.tap('rotL'); r.wait(.5); expect(l.notch).toBe(n); expect(o.yaw).toBe(0); expect(w.hand.target).toEqual({ kind: 'lamp', id: 'rampe' }); }
    // la souris repart : on manie de nouveau ce qu'elle montre
    r.aim(125, 206, 40); r.step(3); expect(w.hand.target).toEqual({ kind: 'object', uid: o.uid }); r.tap('rotL'); r.wait(.4); expect(o.yaw).toBe(15); expect(l.notch).toBe(0);
  });
  it('à deux doigts du mât, c\'est le mât, même devant un objet large ; plus loin, c\'est l\'objet', () => {
    const { world: w, robot: r, o } = colles(); for (const dx of [-3, -2, 0, 2, 3]) for (const z of [12, 26, 52]) { r.aim(200, 120); r.step(2); r.aim(118 + dx, 218, z); r.step(3); expect(w.hand.target, `${dx}, ${z}`).toEqual({ kind: 'lamp', id: 'rampe' }); }
    r.aim(200, 120); r.step(2); r.aim(131, 206, 10); r.step(3); expect(w.hand.target).toEqual({ kind: 'object', uid: o.uid });
  });
  it('dès qu\'on montre l\'objet d\'à côté, la touche quitte la lampe', () => {
    const dits: string[] = [], { world: w, robot: r } = play({ onHint: id => { dits.push(id); }, onHintEnd: id => { dits.push('fin ' + id); }, init: q => { q.addObject('mannequin', { x: 124, y: 206, z: 0 }); lampe(q, 118, 218); } }); r.walkTo(96, 222);
    r.aim(118, 218, 20); r.step(3); expect(dits.at(-1)).not.toBe('fin notch'); expect(dits).toContain('notch'); r.aim(126, 206, 48); r.step(3); expect(w.hand.target?.kind).toBe('object'); const i = dits.indexOf('fin notch'); expect(i).toBeGreaterThan(0); expect(dits.slice(i)).not.toContain('notch'); expect(dits.filter(d => d === 'fin notch').length).toBe(1);
  });
  it('basculé, l\'objet n\'est plus sous le curseur : c\'est encore lui qu\'on tourne', () => {
    const { world: w, robot: r } = play({ init: q => { q.addObject('chaise', { x: 120, y: 200, z: 0 }); q.addObject('seau', { x: 120, y: 186, z: 0 }); } }), o = w.objects.find(q => q.model === 'chaise')!, s = w.objects.find(q => q.model === 'seau')!; r.walkTo(100, 212);
    const haut = 200 - 26; r.aim(120, haut); r.step(3); if (w.hand.target?.kind !== 'object' || w.hand.target.uid !== o.uid) { r.aim(120, 200, 12); r.step(3); } expect(w.hand.target).toEqual({ kind: 'object', uid: o.uid });
    for (let i = 1; i <= 3; i++) { r.tap('flip'); r.wait(.4); expect(o.flip).toBe(i % 3); expect(s.flip).toBe(0); }
  });
});

describe('un geste n\'est jamais sourd', () => {
  const devant = (d: number) => { const p = play({ init: q => { lampe(q, 230, 220); } }); p.robot.walkTo(230 - d, 220); return { ...p, l: p.world.lamps[0]! }; };
  it('un peu trop loin, il fait le pas qui manque et prend', () => {
    for (const d of [36, 44, 58]) { const { world: w, robot: r, l } = devant(d); r.aim(230, 200); r.step(3); expect(w.hand.target).toBeNull(); r.tap('use'); r.wait(1); expect(l.carried, `à ${d} px`).toBe(true); expect(d - dist(w.player.pos, l.pos)).toBeLessThan(32); }
  });
  it('bien trop loin, un seul pas et la main tendue ; un clic de plus, un pas de plus', () => {
    const { world: w, robot: r, l } = devant(120), x = w.player.pos.x; r.aim(230, 200); r.step(3); r.tap('use'); r.until(() => w.hero.gesture?.name === 'use', 1); expect(w.hero.gesture?.name).toBe('use'); r.wait(.5); const un = w.player.pos.x - x; expect(un).toBeGreaterThan(8); expect(un).toBeLessThan(24); expect(l.carried).toBe(false);
    for (let i = 0; i < 7 && !l.carried; i++) { r.aim(230, 200); r.tap('use'); r.wait(.8); } expect(l.carried).toBe(true);
  });
  it('un obstacle entre eux : il tend la main, et on l\'entend', () => {
    const { world: w, robot: r, log } = play({ init: q => { q.addObject('balle', { x: 192, y: 146, z: 0 }); } }); r.walkTo(192, 191); const o = w.objects[0]!; o.pos.y = 122; r.aim(192, 118); r.step(2); log.length = 0; r.tap('use'); r.wait(1); expect(w.hero.gesture?.name === 'use' || log.includes('item_refuse')).toBe(true); expect(log).toContain('item_refuse'); expect(w.objects).toHaveLength(1);
  });
  it('la molette aussi : chaque cran donné en route compte', () => {
    const a = devant(48); a.robot.aim(230, 200); a.robot.step(3); a.robot.tap('rotR'); a.robot.wait(1); expect(a.l.notch).toBe(2); expect(a.l.carried).toBe(false);
    const { world: w, robot: r } = play({ init: q => { q.addObject('chaise', { x: 250, y: 220, z: 0 }); } }), o = w.objects[0]!; r.walkTo(172, 220); r.aim(250, 210); r.step(3); expect(w.hand.target).toBeNull(); r.tap('rotR'); r.tap('rotR'); r.wait(1); expect(o.yaw).toBe(2); expect(w.objects).toHaveLength(1);
  });
  it('au clavier et à la manette, ce qu\'il a juste devant lui', () => {
    for (const pad of [false, true]) { const { world: w, robot: r, l, input } = devant(70); if (pad) manette(w); pas(r, input, 1, 0, .25); expect(dist(w.player.pos, l.pos)).toBeGreaterThan(35); r.tap('use'); r.wait(1); expect(l.carried).toBe(true); const q = devant(70); if (pad) manette(q.world); pas(q.robot, q.input, 1, 0, .25); q.robot.tap('rotL'); q.robot.wait(1); expect(q.l.notch).toBe(0); }
    // il lui tourne le dos : rien ne l'entraîne
    const { world: w, robot: r, l, input } = devant(50); pas(r, input, -1, 0, .1); const x = w.player.pos.x; r.tap('use'); r.wait(.6); expect(l.carried).toBe(false); expect(Math.abs(w.player.pos.x - x)).toBeLessThan(1);
    // le stick montre une lampe à deux pas
    const b = devant(50), s = manette(b.world); b.world.player.facing = 's'; s.x = 1; b.robot.wait(.5); s.x = 0; b.robot.step(2); b.robot.tap('use'); b.robot.wait(1); expect(b.l.carried).toBe(true);
  });
  it('le joueur garde la main : marcher, sonner ou un script arrêtent son élan', () => {
    const a = devant(56); a.robot.aim(230, 200); a.robot.step(3); a.robot.tap('use'); pas(a.robot, a.input, -1, 0, .3); a.robot.wait(1); expect(a.l.carried).toBe(false);
    const b = devant(56); b.robot.aim(230, 200); b.robot.step(3); b.robot.tap('use'); b.world.player.frozen = true; b.robot.wait(.2); const x = b.world.player.pos.x; b.robot.wait(.5); b.world.player.frozen = false; b.robot.wait(1); expect(b.world.player.pos.x).toBeCloseTo(x, 1); expect(b.l.carried).toBe(false);
  });
  it('un clic sur la lanterne posée la reprend ; à côté, rien', () => { const { world: w, robot: r } = play(); r.walkTo(130, 200); r.tap('lantern'); r.wait(.4); const l = w.lantern.pos; r.aim(l.x + 30, l.y + 20); r.step(3); r.tap('use'); r.wait(.4); expect(w.lantern.carried).toBe(false); r.aim(l.x, l.y - 6); r.step(3); expect(w.hand.target?.kind).toBe('lantern'); r.tap('use'); r.wait(.4); expect(w.lantern.carried).toBe(true); });
  it('la salle : la lampe à pied répond à 39 px, là où elle se taisait', () => {
    const { w, r } = lieu(salle(), 'epaules', ['mannequin']), l = w.lamps[0]!; for (const [dx, dy] of [[-24, -31], [-39, 0], [39, 0], [24, -31]] as const) if (r.walkTo(l.pos.x + dx, l.pos.y + dy, { near: .6, seconds: 6 }) < 1.5) break; const d = dist(w.player.pos, l.pos); expect(d).toBeGreaterThan(36); expect(d).toBeLessThan(42); r.aim(l.pos.x, l.pos.y - 8); r.step(3); r.tap('use'); r.wait(1); expect(l.carried).toBe(true);
  }, 120000);
});

describe('main pleine', () => {
  it('là où rien ne se pose, il avance ce qu\'il tient et le ramène ; aucune touche ne s\'affiche', () => {
    for (const lampe of [false, true]) {
      const { world: w, robot: r, log } = play({ init: q => { q.player.bag[0] = 'chaise'; for (let x = 100; x <= 180; x += 12) for (let y = 150; y <= 230; y += 12) q.addObject('balle', { x, y, z: 0 }); } }), vus: string[] = [], hint = w.hint.bind(w); w.hint = (id, at) => { vus.push(id); hint(id, at); }; r.walkTo(84, 190); if (!lampe) { r.tap('lantern'); r.wait(.4); } vus.length = 0; r.tap('slot1'); r.aim(124, 190); r.step(3);
      expect(w.hand.ghost?.ok).toBe(false); r.wait(.5); expect(w.hand.carried() === null).toBe(lampe); const repos = w.player.pos.x + 10; log.length = 0; r.tap('use'); let loin = 0; for (let i = 0; i < 20; i++) { r.step(); loin = Math.max(loin, w.hand.carried()?.pos.x ?? 0); if (lampe) expect(w.hand.held()).toBeNull(); }
      expect(loin).toBeGreaterThan(repos + 5); expect(log).toContain('item_refuse'); r.wait(.6); if (lampe) expect(w.hand.carried()).toBeNull(); else expect(w.hand.carried()!.pos.x).toBeCloseTo(repos, 1); expect(w.player.bag[0]).toBe('chaise'); expect(vus).not.toContain('cancel');
    }
  });
  it('deux choses se tiennent tout contre, dans les deux ordres, là où on les vise', () => {
    for (const [un, deux, dy] of [['perche', 'cape_theatre', -4], ['cape_theatre', 'perche', 4]] as const) {
      const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = deux; q.addObject(un, { x: 110, y: 190, z: 0 }); } }); r.walkTo(110, 226); r.tap('slot1'); for (const d of [4, 6, 9, 14]) for (const dx of [-8, 0, 8]) { r.aim(110 + dx, 190 + Math.sign(dy) * d); r.step(3); expect(w.hand.ghost, `${deux} à ${dx},${d}`).toMatchObject({ x: 110 + dx, y: 190 + Math.sign(dy) * d, z: 0, ok: true }); }
    }
  });
  it('rien ne se pose à travers autre chose ; ce qui est prévu pour porter porte encore', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'veilleuse'; q.addObject('veilleuse', { x: 140, y: 190, z: 0 }); q.addObject('veilleuse', { x: 190, y: 190, z: 0 }, 5, 1); } }); r.walkTo(165, 206); r.tap('slot1'); r.step(2);
    for (const [x, l] of [[140, 6.1], [190, 4]] as const) for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (Math.hypot(dx, dy) <= l) expect(w.hand.fits(x + dx, 190 + dy, 'veilleuse', 0), `${dx},${dy}`).toBeNull(); expect(w.hand.fits(140, 201, 'veilleuse', 0)).toBe(0);
    for (const [bas, haut] of [['manteau', 'balle'], ['grand_manteau', 'chapeau'], ['grand_manteau', 'balle'], ['chaise', 'balle'], ['chaise', 'pot']] as const) { const o = w.addObject(bas, { x: 165, y: 222, z: 0 }), t = w.tops(o); expect(t.length, bas).toBeGreaterThan(0); expect(t.some(q => w.hand.fits(q.x, q.y, haut, 0) === q.z), `${haut} sur ${bas}`).toBe(true); w.removeObject(o.uid); }
  });
});

describe('main pleine, un lieu d\'action ou un feu hors de portée', () => {
  const treuil = (d: number, fait?: (w: GameWorld) => void) => {
    const faits: string[] = [], p = play({ init: q => { q.player.bag[0] = 'balle'; q.hotspots.push({ id: 'treuil', x: 230, y: 220, r: 24, enabled: true, hint: true }); fait?.(q); }, level: { onUse: (_, id) => { faits.push(id); } } });
    p.robot.walkTo(230 - d, 220); p.robot.tap('slot1'); expect(p.world.hand.item).toBe('balle'); return { ...p, faits };
  };
  const tient = (w: GameWorld) => { expect(w.objects.filter(o => o.model === 'balle')).toHaveLength(0); expect(w.hand.item).toBe('balle'); };
  it('montré en plein, il s\'en approche et agit, l\'objet toujours en main', () => {
    for (const d of [30, 38, 45]) for (const z of [8, 20, 32]) { const { world: w, robot: r, faits } = treuil(d); r.aim(230, 220, z); r.step(3); expect(w.hand.ghost).toBeNull(); r.tap('use'); r.wait(1.2); expect(faits, `${d} px, ${z}`).toEqual(['treuil']); tient(w); }
  });
  it('de très loin, autant de clics qu\'il faut sans bouger la souris ; arrivé, un clic de plus agit encore', () => {
    for (const d of [70, 130]) { const { world: w, robot: r, faits } = treuil(d); r.aim(230, 220, 18); let n = 0; while (!faits.length && n++ < 12) { r.tap('use'); r.wait(.8); tient(w); } expect(faits).toEqual(['treuil']); r.tap('use'); r.wait(.8); expect(faits).toEqual(['treuil', 'treuil']); tient(w); }
  });
  it('dans un vrai lieu : une main occupée ne se vide plus en visant un peu trop loin', () => {
    let vus = 0;
    for (const [dx, dy] of [[45, 0], [-45, 0], [0, 45], [32, 32]] as const) for (const z of [6, 14, 24]) {
      const { w, r } = lieu(cour(), 'cour', ['chapeau']), v = w.watchers[0]!; v.state = 'script'; v.pos = { x: 60, y: 284 }; r.wait(.3); const h = w.hotspots.find(q => q.id === 'treuil')!, faits: string[] = [], use = w.level.onUse!; w.level.onUse = (q, id) => { faits.push(id); use(q, id); };
      if (!r.walkTo(h.x + dx, h.y + dy)) continue; vus++; r.tap('slot1'); expect(w.hand.item).toBe('chapeau'); const n = w.objects.length; r.aim(h.x, h.y, z); r.step(3); r.tap('use'); r.wait(1.2); expect([faits, w.hand.item, w.objects.length], `${dx},${dy} à ${z}`).toEqual([['treuil'], 'chapeau', n]);
    }
    expect(vus).toBeGreaterThan(5);
  }, 60000);
  it('bouger la souris ou marcher rend la pose', () => {
    { const { world: w, robot: r, faits } = treuil(90); r.aim(230, 220, 18); r.tap('use'); r.wait(.8); const x = w.player.pos.x; r.aim(x + 24, 250); r.step(3); expect(w.hand.ghost?.ok).toBe(true); r.tap('use'); r.wait(.4); expect(w.objects).toHaveLength(1); expect(w.objects[0]!.pos).toMatchObject({ y: 250 }); expect(faits).toEqual([]); }
    { const { world: w, robot: r, input, faits } = treuil(90); r.aim(230, 220, 18); r.tap('use'); r.wait(.8); pas(r, input, -1, 0, .5); input.injectAim({ x: 6, y: 6 }); r.wait(.2); r.step(3); expect(w.hand.ghost?.ok).toBe(true); r.tap('use'); r.wait(.4); expect(w.objects).toHaveLength(1); expect(faits).toEqual([]); }
  });
  it('le sol devant lui, et ce qui est posé à portée, se visent comme avant', () => {
    const { world: w, robot: r, faits } = treuil(45);
    for (const [x, y] of [[230, 230], [230, 220], [228, 218], [210, 210], [200, 200]] as const) { r.aim(x, y); r.step(3); expect(w.hand.ghost, `${x},${y}`).toMatchObject({ ok: true }); expect(dist(w.hand.ghost!, { x, y })).toBeLessThan(14); }
    const haut = w.tops(w.addObject('chaise', { x: 224, y: 224, z: 0 }))[0]!; r.aim(haut.x, haut.y, haut.z); r.step(3); expect(w.hand.ghost).toMatchObject({ ok: true, z: haut.z }); expect(faits).toEqual([]);
  });
  it('un feu aussi ; et la manette pose devant elle tant qu\'elle ne montre rien', () => {
    const { world: w, robot: r } = play({ init: q => { q.player.bag[0] = 'balle'; q.braziers.push({ id: 'feu', pos: { x: 230, y: 220 }, lit: false } as GameWorld['braziers'][number]); } }); r.walkTo(180, 220); r.tap('slot1');
    r.aim(230, 212); r.step(3); expect(w.hand.ghost).toBeNull(); r.tap('use'); r.wait(1.2); expect(w.braziers[0]!.lit).toBe(true); tient(w);
    const q = treuil(58); q.input.injectAim(null); manette(q.world); pas(q.robot, q.input, 1, 0, .2); q.robot.wait(.8); expect(q.world.hand.ghost?.ok).toBe(true); q.robot.tap('use'); q.robot.wait(.5); expect(q.world.objects).toHaveLength(1); expect(q.faits).toEqual([]);
  });
});

describe('un feu éteint, montré du doigt', () => {
  const feu = (lit = false) => ({ id: 'feu', pos: { x: 150, y: 220 }, lit, radius: 120 }), scene = () => play({ init: q => { q.braziers.push(feu()); q.addObject('chaise', { x: 163, y: 222, z: 0 }); } });
  it('un objet voisin ne se met plus devant lui : le clic l\'allume, et l\'objet reste où il est', () => {
    const { world: w, robot: r } = scene(); r.walkTo(150, 250); for (const [dx, dz] of [[0, 20], [4, 18], [-4, 14], [0, 8]] as const) { r.aim(150 + dx, 220, dz); r.step(3); expect(w.hand.target, `${dx},${dz}`).toEqual({ kind: 'brazier', id: 'feu' }); }
    r.tap('use'); r.wait(.8); expect(w.braziers[0]!.lit).toBe(true); expect(w.hand.item).toBeNull(); r.aim(165, 222, 14); r.step(3); expect(w.hand.target?.kind).toBe('object');
  });
  it('sans flamme en main : il ne prend rien d\'autre, sa main revient vide, et la lanterne posée se redresse', () => {
    const { world: w, robot: r, log } = scene(); r.putLantern(110, 250); r.walkTo(150, 250); r.aim(150, 220, 18); r.step(3); const n = log.length; r.tap('use'); let fort = 0; for (let i = 0; i < 70; i++) { r.step(1); fort = Math.max(fort, w.lamp.power); }
    expect(w.braziers[0]!.lit).toBe(false); expect(w.hand.item).toBeNull(); expect(w.objects.some(o => o.model === 'chaise')).toBe(true); expect(log.slice(n)).toContain('item_refuse'); expect(fort).toBeGreaterThan(1.4); r.wait(1); expect(w.lamp.power).toBeLessThan(1.05); expect(w.hero.canAct).toBe(true);
    // aucune touche ne s'affiche au-dessus de lui : il ne promet pas ce qu'il ne peut pas faire
    const vues: string[] = [], hint = w.hint.bind(w); w.hint = (id, at) => { vues.push(id); hint(id, at); }; r.aim(150, 220, 18); r.wait(1); expect(w.hand.target).toEqual({ kind: 'brazier', id: 'feu' }); expect(vues).not.toContain('use');
    r.takeLantern(); r.walkTo(150, 250); r.aim(150, 220, 18); r.wait(1); expect(vues).toContain('use'); expect(w.canKindle).toBe(true);
  });
});
