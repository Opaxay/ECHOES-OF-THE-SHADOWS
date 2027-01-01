/** La chambre des lampes jouée par de vraies entrées : la vague qui répond, la lampe retrouvée entre les rondes, les deux issues, les erreurs, la mort, chaque reprise, et la dernière image. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lampes from '../src/levels/lampes';
import { COUCHE, ETEIGNOIR, LAMBEAUX, MECHE } from '../src/levels/lampes.dessins';
import { BAIE, LAMPES, LAMPES_GEO as G } from '../src/levels/lampes.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const S = LAMPES.spawn, N = G.nord;
/** `ou` : laquelle des trois places tient la nôtre. */
function start(point = 'start', flags: Record<string, number> = {}, ou = 1, grace = 0) {
  vi.spyOn(Math, 'random').mockReturnValue((ou + .5) / G.caches.length); const log: string[] = [], saves: SaveData[] = [], ends: unknown[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), neuf: () => lampes(), onSave: d => { saves.push(d); }, onEnd: n => { ends.push(n ?? null); } });
  w.enter(lampes(), point, { bag: [], grace, flags, journal: [], playSeconds: 0 }); vi.restoreAllMocks(); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  const lui = () => w.puppets.get('lui'), veilleuse = () => w.lights.find(l => l.id === 'veilleuse')!.intensity, libre = (s = 30) => r.until(() => !w.player.frozen, s), rondes = () => w.watchers.filter(v => v.id.startsWith('ronde'));
  /** quand c'est fini, plus aucun d'eux ne nous cherche. Avant : il écoute contre la pierre, et un pas tout près l'en tire ; ou il est à nos côtés, le doigt sur la petite cloche : on ne bouge pas */
  const pres = (d: number) => w.checkpointId !== 'nuit' && rondes().some(v => Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y) < (v.state === 'dort' ? 70 : v.state === 'script' ? 68 : d));
  /** Comme un joueur prudent : quand l'un d'eux approche, la cape et plus un geste ; puis on repart. */
  const prudent = (x: number, y: number, s = 120, near = 6) => {
    for (let t0 = w.time; w.time - t0 < s && Math.hypot(w.player.pos.x - x, w.player.pos.y - y) > near + 2;) { if (w.player.frozen) { if (!libre(12)) return false; if (w.revenu) return false; } const d = w.player.hasLantern ? 136 : 96; if (w.player.pos.y > N && pres(d)) { r.press('veil', true); r.until(() => !pres(d + 16) || w.player.frozen, 20); r.press('veil', false); r.step(4); continue; } r.walkTo(x, y, { near, seconds: .3 }); }
    return Math.hypot(w.player.pos.x - x, w.player.pos.y - y) <= near + 3;
  };
  const va = (x: number, y: number, seconds = 12) => r.walkTo(x, y, { near: 6, seconds }) < 9;
  const loge = () => prudent(724, N + 34) && va(724, 286);
  /** se tenir contre sa lampe, le manteau devant */
  const voiler = (s: number) => { r.walkTo(S.chevet!.x + 6, S.chevet!.y + 12, { near: 6 }); r.press('veil', true); r.wait(.1); return r.until(() => w.flags.souffrant === 1, s); };
  /** les notes entendues depuis `de` */
  const notes = (de = 0) => log.slice(de).filter(l => l === 'spoon').length;
  return { w, r, log, saves, ends, input, lui, veilleuse, libre, rondes, pres, prudent, loge, voiler, va, notes, x: G.caches[ou]! };
}
type Partie = ReturnType<typeof start>;
/** la première image passée, la main rendue */
const debout = (p: Partie) => { expect(p.libre(24)).toBe(true); return p; };
/** aller à la nôtre, la prendre, et laisser la lumière monter */
const reprendre = (p: Partie, touche: 'lantern' | 'use' = 'lantern') => { const { w, r } = p; for (let k = 0; k < 4 && !w.player.frozen; k++) { expect(p.prudent(p.x, N + 32, 120, 3)).toBe(true); r.until(() => !p.pres(70), 20); r.tap(touche); r.wait(.1); } expect(w.player.frozen).toBe(true); expect(p.libre()).toBe(true); return w.player.hasLantern && w.lantern.lit; };
/** la ruelle, jusqu'au bout */
const finir = ({ w, r, ends, libre }: Partie) => {
  expect(r.until(() => w.checkpointId === 'coin', 40)).toBe(true); expect(w.player.hasLantern || w.player.hasHelmet).toBe(false); expect(libre(40)).toBe(true); expect(w.player.hasLantern || w.player.hasHelmet).toBe(false); expect(r.use('flaque')).toBe(false);
  expect(r.takeLantern()).toBe(true); r.wait(.4); expect(w.lantern.lit).toBe(true); expect(r.use('casque')).toBe(true); expect(r.until(() => w.player.hasHelmet && !w.player.frozen, 8)).toBe(true);
  expect(r.use('flaque')).toBe(true); expect(r.until(() => ends.length > 0, 40)).toBe(true); expect(ends[0]).toEqual({ level: 'coulisses', checkpoint: 'start' }); expect(w.lantern.lit).toBe(true); return true;
};
/** la petite place : notre lampe, puis la petite cloche ; et la baie */
const donner = (p: Partie) => {
  const { w, r } = p; r.walkTo(S.niche!.x, S.niche!.y + 6, { near: 4, seconds: 40 }); r.tap('lantern'); expect(w.player.frozen).toBe(true); expect(p.libre(12)).toBe(true); expect(w.player.hasLantern).toBe(false); expect(w.lantern.lit).toBe(true); r.wait(.3); r.tap('helmet'); expect(w.player.frozen).toBe(true); expect(p.libre(30)).toBe(true); expect(w.player.hasHelmet || w.player.helmet).toBe(false); expect(w.lantern.lit).toBe(false);
  // la baie ne s'ouvre qu'une fois qu'on l'a suivi
  expect(p.va(900, 420, 30)).toBe(true); r.walkTo(S.baie!.x - 40, N + 40, { near: 5, seconds: 20 }); expect(r.until(() => !w.room.solids.includes(BAIE), 30)).toBe(true); r.wait(3); r.walkTo(S.baie!.x, N + 10, { near: 4, seconds: 12 }); p.input.injectMove({ x: 0, y: -1 }); r.until(() => w.player.frozen, 6); p.input.injectMove({ x: 0, y: 0 });
};

describe('la chambre des lampes', { timeout: 240_000 }, () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('la première image : la baie, puis la salle, puis la vague, montrée avant d\'être demandée ; après une mort, rien de tout cela', () => {
    const p = start(), { w, r, log } = p; expect(w.player.frozen).toBe(true); expect(w.camera.pos.x).toBeGreaterThan(700); expect(r.until(() => log.includes('watcher_toll'), 12)).toBe(true); const de = log.length; debout(p); expect(p.notes(de)).toBe(4); expect(w.player.hasLantern).toBe(false); expect(w.player.hasHelmet).toBe(true);
    // il reste planté dans l'allée : on le prend, et la salle recommence à son entrée, sans attendre
    for (let i = 0; i < 4 && !w.revenu; i++) { r.ring(); r.until(() => w.player.frozen, 14); r.until(() => w.revenu, 9); } expect(w.revenu).toBe(true); expect(r.until(() => !w.player.frozen, 4)).toBe(true); expect(w.checkpointId).toBe('start'); expect(w.player.hasHelmet).toBe(false); expect(r.use('casque')).toBe(true); expect(r.until(() => w.player.hasHelmet && !w.player.frozen, 8)).toBe(true);
  });
  it('la vague : de loin, une travée se tait ; de près, une seule lampe ; où qu\'elle soit', () => {
    for (let ou = 0; ou < 3; ou++) {
      const p = debout(start('start', {}, ou)), { w, r, log } = p, travee = G.travees.findIndex(x => p.x >= x && p.x <= x + 84); expect(travee).toBeGreaterThanOrEqual(0);
      const eclats = () => w.extraSprites.filter(s => s.frame.surface?.albedo && s.frame.surface.albedo.w <= 7 && s.frame.surface.albedo.h <= 7 && (s.alpha ?? 1) > .1).map(s => s.x), sonne = () => { const de = log.length, xs = new Set<number>(); r.ring(); for (let i = 0; i < 200; i++) { r.step(); for (const x of eclats()) xs.add(x); } return { n: p.notes(de), xs: [...xs] }; };
      w.hero.teleport({ x: 60, y: 500 }); for (const v of p.rondes()) v.hearing = 1; const loin = sonne(); expect(loin.n).toBe(4); expect(loin.xs.filter(x => Math.abs(x + 1 - p.x) < 30)).toEqual([]); G.travees.forEach((x, i) => { if (i !== travee) expect(loin.xs.some(q => q > x && q < x + 84), `travée ${i}`).toBe(true); });
      r.wait(2.5); w.hero.teleport({ x: G.travees[travee]! + 42, y: N + 34 }); const pres = sonne(); expect(pres.n).toBe(6); expect(pres.xs.some(x => Math.abs(x + 1 - p.x) < 5)).toBe(false); expect(pres.xs.length).toBe(6);
    }
  });
  it('un coup de cloche attire ceux qui passent, et la cape les laisse repartir', () => {
    const p = debout(start()), { w, r } = p; r.walkTo(150, 496, { near: 6 }); r.ring(); expect(r.until(() => p.rondes().some(v => v.state === 'cherche'), 4)).toBe(true); r.press('veil', true); r.wait(26); expect(w.revenu).toBe(false); expect(w.player.frozen).toBe(false); r.press('veil', false); expect(p.rondes().every(v => v.state !== 'charge')).toBe(true);
  });
  it('la lampe : la touche ou la main, sous la cloche ou non ; loin d\'elle, la touche ne fait que la cloche', () => {
    for (const [helmet, touche, ou] of [[false, 'lantern', 0], [true, 'lantern', 1], [false, 'use', 2]] as const) {
      const p = debout(start('start', {}, ou)), { w, r } = p; r.tap('helmet'); r.wait(.5); expect(w.player.helmet).toBe(true); if (!helmet) { r.tap('helmet'); r.wait(.5); } expect(w.player.helmet).toBe(helmet); expect(w.player.hasLantern).toBe(false);
      expect(reprendre(p, touche)).toBe(true); expect(w.player.helmet).toBe(false); expect(w.player.hasHelmet).toBe(true); expect(w.checkpointId).toBe('lueur');
      // tout de suite, puis dans le silence qui reste : chaque coup s'entend
      for (let i = 0; i < 3; i++) { p.log.length = 0; for (const v of p.rondes()) v.hearing = 1; r.tap('bell'); r.wait(.3); expect(p.log.some(l => /^bell\b/.test(l)), `coup ${i}`).toBe(true); r.wait(1.5); }
    }
  });
  it('la nôtre reprise, on s\'en va par où l\'on veut : l\'image ne le perd jamais', () => {
    for (const [ou, dx, dy] of [[1, 0, 1], [2, 1, 1], [0, 1, 0], [1, -1, 1]] as const) {
      const p = debout(start('start', {}, ou)), { w, r, input } = p; expect(reprendre(p)).toBe(true); for (const v of p.rondes()) { v.state = 'script'; v.pos = { x: 1150, y: 505 }; }
      const c = () => ({ x: w.player.pos.x - w.cameraPos.x, y: w.player.pos.y - w.cameraPos.y }); let bord = 999; input.injectMove({ x: dx, y: dy }); for (let i = 0; i < 180; i++) { r.step(); const q = c(); bord = Math.min(bord, q.x, 480 - q.x, q.y - 30, 272 - q.y); } input.injectMove({ x: 0, y: 0 }); expect(bord, `place ${ou}, cap ${dx},${dy}`).toBeGreaterThanOrEqual(0);
    }
  });
  it('la nôtre se reconnaît : sa mèche fume ; son éteignoir finit couché par terre, et ne passe pas pour un signe', () => {
    const p = debout(start()), { w, r, log } = p, fume = () => w.extraSprites.some(s => MECHE.includes(s.frame)); expect(fume()).toBe(true); expect(reprendre(p)).toBe(true); expect(fume()).toBe(false);
    expect(w.extraSprites.some(s => s.frame === ETEIGNOIR), 'debout, on dirait une petite cloche').toBe(false); const bas = w.extraSprites.find(s => s.frame === COUCHE)!; expect(bas).toBeDefined(); expect(bas.y).toBeGreaterThan(N + 20);
    for (const v of p.rondes()) { v.state = 'script'; v.pos = { x: 1150, y: 505 }; } r.wait(1); r.aim(bas.x, bas.y, 4); log.length = 0; r.tap('use'); r.wait(1.2); expect(log).toContain('spoon');
  });
  it('l\'étoffe au barreau tordu répond, des deux côtés de la grille', () => {
    for (const y of [N + 22, N - 24]) { const p = start('lueur'), { w, r, log } = p; for (const v of p.rondes()) { v.state = 'script'; v.pos = { x: 1150, y: 505 }; } w.hero.teleport({ x: 726, y }); r.wait(.3); const s = w.extraSprites.find(q => q.frame === LAMBEAUX[0])!; r.aim(s.x + 5, s.y, s.z! + 6); log.length = 0; r.tap('use'); expect(w.player.frozen).toBe(true); expect(r.until(() => s.frame === LAMBEAUX.at(-1), 4), `y ${y}`).toBe(true); expect(log).toContain('cape'); r.wait(2); expect(s.frame).toBe(LAMBEAUX[0]); expect(w.player.frozen).toBe(false); }
  });
  it('l\'ombre se fait désirer : en marchant elle s\'offre sans tenir, le bois craque ; à l\'arrêt elle prend', () => {
    const p = start('loge'), { w, r, log } = p; r.walkTo(792, 250, { near: 4 }); log.length = 0; for (let i = 0; i < 6; i++) r.walkTo(i % 2 ? 792 : 812, 250, { near: 4 });
    expect(log).not.toContain('shadow_solid'); expect(log.filter(l => l === 'step_wood').length).toBeGreaterThanOrEqual(1); const t0 = w.time; r.walkTo(800, 250, { near: 3 }); expect(r.until(() => log.includes('shadow_solid'), 4)).toBe(true); expect(w.time - t0).toBeLessThan(3); expect(w.time - t0).toBeGreaterThan(.4);
    // d'un coup à la bonne place, sans bouger : deux craquements, puis elle prend ; on a eu le temps de voir
    const q = start('loge'); q.w.hero.teleport({ x: 800, y: 250 }); q.log.length = 0; const t1 = q.w.time; expect(q.r.until(() => q.log.includes('shadow_solid'), 6)).toBe(true); expect(q.w.time - t1).toBeGreaterThan(1.8); expect(q.w.time - t1).toBeLessThan(3); expect(q.log.filter(l => l === 'step_wood').length).toBe(2);
  });
  it('par le haut, d\'un bout à l\'autre', () => {
    const p = debout(start()), { w, r, lui } = p; expect(reprendre(p)).toBe(true); expect(p.loge()).toBe(true); r.putLantern(S.juste!.x, S.juste!.y); expect(w.lantern.carried).toBe(false); r.wait(2.5); expect(lui()!.eyes).toBeGreaterThan(.2);
    r.walkTo(S.trappe!.x, S.trappe!.y + 4, { near: 3 }); p.input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.flags.souffrant === -1, 12)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); r.wait(2.4); /* le poids du choix tombe quand il passe de l'autre côté */ expect(w.grace).toBeCloseTo(-.3);
    expect(finir(p)).toBe(true); expect(w.flags.souffrant).toBe(-1);
  });
  it('par la petite place, d\'un bout à l\'autre', () => {
    const p = debout(start('start', {}, 2)), { w, r } = p; expect(reprendre(p)).toBe(true); expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); r.press('veil', false); expect(r.until(() => w.checkpointId === 'nuit', 20)).toBe(true); expect(w.grace).toBeCloseTo(.3); expect(p.lui()).toBeUndefined(); expect(p.libre()).toBe(true);
    // rien ne nous enferme, et plus personne ne nous cherche
    expect(p.va(724, N + 34)).toBe(true); r.ring(); r.wait(2); expect(p.rondes().every(v => v.state === 'script')).toBe(true); donner(p); expect(finir(p)).toBe(true); expect(w.flags.souffrant).toBe(1);
  });
  it('sans avoir repris la nôtre : on peut entrer, il peut dormir, et on la trouve en repartant', () => {
    const p = debout(start('start', {}, 0)), { w, r } = p; expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); r.press('veil', false); expect(r.until(() => w.checkpointId === 'nuit', 20)).toBe(true); p.libre();
    // rien à poser encore : la petite place ne prend rien
    expect(p.va(S.niche!.x, N + 30, 40)).toBe(true); expect(w.player.hasLantern).toBe(false); expect(reprendre(p)).toBe(true); r.wait(10); donner(p); expect(finir(p)).toBe(true);
  });
  it('parmi ceux de la grille, qui pousse droit vers la sortie sort', () => {
    // tout droit, puis de travers vers la grille ou vers le mur ; `large` : ce qu'on accorde à qui pousse à moitié contre un mur
    const { w, r, input, rondes } = start('lueur'); for (const v of rondes()) { v.state = 'script'; v.pos = { x: 90, y: 500 }; }
    for (const [angle, large] of [[1, 6], [1.125, 6.5], [.875, 6.5]] as const) for (const x of [762, 804, 852, 924, 990, 1040]) for (const y of [325, 334, 343, 346, 350, 358, 366]) {
      w.hero.teleport({ x, y }); r.step(2); const de = w.player.pos.x; input.injectMove({ x: Math.cos(angle * Math.PI), y: Math.sin(angle * Math.PI) }); expect(r.until(() => w.player.pos.x < 735, large), `${x},${y}, cap ${angle}`).toBe(true); input.injectMove({ x: 0, y: 0 }); expect(de).toBeGreaterThan(745);
    }
  });
  it('lâcher trop tôt le réveille, et on peut recommencer', () => {
    const p = start('loge'), { w, r } = p; p.voiler(12); r.press('veil', false); r.wait(.6); expect(w.flags.souffrant).toBeUndefined(); r.wait(3); expect(p.veilleuse()).toBeGreaterThan(.7); expect(p.lui()!.alpha).toBe(1); expect(p.voiler(30)).toBe(true); expect(w.flags.souffrant).toBe(1);
  });
  it('voiler ne sert à rien si notre lanterne brûle à côté de lui, et pousser l\'échelle non plus sans ses yeux', () => {
    const p = start('loge'), { w, r } = p; r.putLantern(S.juste!.x, S.juste!.y); r.walkTo(S.chevet!.x + 6, S.chevet!.y + 12, { near: 6 }); r.press('veil', true); r.wait(34); r.press('veil', false); expect(w.flags.souffrant).toBeUndefined();
    // la lanterne à l'est : il tourne la tête, rien ne tient
    r.takeLantern(); r.putLantern(870, 244); r.wait(3); r.walkTo(S.trappe!.x, S.trappe!.y + 4, { near: 3 }); p.input.injectMove({ x: 0, y: -1 }); r.wait(3); p.input.injectMove({ x: 0, y: 0 }); expect(w.player.z).toBe(0); expect(w.flags.souffrant).toBeUndefined();
  });
  it('reprendre la lanterne pendant qu\'on regarde : l\'échelle s\'en va avec elle', () => {
    const p = start('loge'), { w, r } = p; r.putLantern(S.juste!.x, S.juste!.y); r.wait(2.5); r.walkTo(S.trappe!.x, S.trappe!.y + 4, { near: 3 }); p.input.injectMove({ x: 0, y: -1 }); r.wait(.8); p.input.injectMove({ x: 0, y: 0 }); expect(w.player.z).toBeGreaterThan(4);
    p.input.injectMove({ x: 0, y: 1 }); r.until(() => w.player.z === 0, 6); p.input.injectMove({ x: 0, y: 0 }); r.takeLantern(); r.wait(1); expect(w.flags.souffrant).toBeUndefined(); expect(w.player.frozen).toBe(false);
  });
  it('la peur : légère quand rien ne bouge, elle monte quand l\'un d\'eux nous cherche, et ne retombe jamais tant qu\'il est à moins de 90 px', () => {
    const p = debout(start()), { w, r } = p, lieu = w.level.peur!, danger = () => lieu.danger!(w), pres90 = () => p.rondes().some(v => Math.hypot(v.pos.x - w.player.pos.x, v.pos.y - w.player.pos.y) < 90); r.walkTo(150, 496, { near: 6 }); r.until(() => !pres90(), 30); r.wait(4); expect(lieu.fond).toBeLessThan(.4); expect(w.peur.force).toBeLessThan(.45);
    r.ring(); expect(r.until(() => p.rondes().some(v => v.state === 'cherche'), 4)).toBe(true); r.step(1); expect(danger()).toBeGreaterThan(.7); r.press('veil', true); let max = 0, avant = 0, dedans = 0, recul = 0;
    r.until(() => { const d = danger() ?? 0; max = Math.max(max, w.peur.force); if (pres90()) { dedans++; if (d < avant - 1e-6) recul++; } avant = d; return false; }, 26); r.press('veil', false); expect(dedans).toBeGreaterThan(60); expect(recul).toBe(0); expect(max).toBeGreaterThan(.6);
  });
  it('pris : c\'est écrit dès le premier instant, et la mort ne compte qu\'une fois', () => {
    const p = start('lueur'), { w, r } = p, n = p.saves.length; r.ring(); let pris = false; for (let i = 0; i < 6 && !pris; i++) { r.ring(); pris = r.until(() => p.saves.length > n, 14); } expect(pris).toBe(true); expect(w.player.frozen).toBe(true); expect(w.revenu).toBe(false); expect(p.saves.at(-1)!).toMatchObject({ level: 'lampes', checkpoint: 'lueur', salle: { morts: 1 } }); expect(w.level.peur!.danger!(w)).toBe(1);
    expect(r.until(() => w.revenu, 12)).toBe(true); expect(p.saves.at(-1)!.salle!.morts).toBe(1);
  });
  it('le grand silence sature l\'image, et elle se rouvre avec lui', () => {
    const p = start('loge'), { w, r } = p; expect(p.voiler(30)).toBe(true); r.press('veil', false); expect(w.hushes.brule).toBeLessThan(.05); let max = 0; expect(r.until(() => { max = Math.max(max, w.hushes.brule); return w.checkpointId === 'nuit'; }, 20)).toBe(true); expect(max).toBeGreaterThan(.8); r.wait(.4); expect(w.hushes.brule).toBe(0);
  });
  it('pris avec la flamme : on repart du pied du mur, la nôtre en main, la petite cloche par terre ; on ne quitte pas l\'allée sans elle', () => {
    const p = start('lueur'), { w, r } = p; for (let i = 0; i < 5 && !w.revenu; i++) { r.ring(); r.until(() => w.player.frozen, 14); r.until(() => w.revenu, 9); } expect(w.revenu).toBe(true); expect(r.until(() => !w.player.frozen, 4)).toBe(true); expect(w.checkpointId).toBe('lueur'); expect(w.player.hasLantern && w.lantern.lit).toBe(true); expect(w.player.hasHelmet).toBe(false);
    w.hero.teleport({ x: 724, y: N + 16 }); p.input.injectMove({ x: 0, y: -1 }); r.wait(5); p.input.injectMove({ x: 0, y: 0 }); expect(w.player.pos.y).toBeGreaterThan(N);
  });
  it('la petite place, notre lampe posée : s\'en aller rend la vue, revenir la reprend, et rester sans rien faire mène quand même à la fin', () => {
    const p = start('nuit', { souffrant: 1 }), { w, r } = p; expect(p.libre(12)).toBe(true); const poser = () => { r.walkTo(S.niche!.x, S.niche!.y + 6, { near: 4, seconds: 40 }); expect(p.libre(8)).toBe(true); r.tap('lantern'); r.wait(.1); expect(w.player.frozen).toBe(true); expect(p.libre(14)).toBe(true); }; poser();
    expect(w.lantern.carried).toBe(false); expect(w.camera.focus).not.toBeNull(); r.walkTo(480, 366, { near: 6, seconds: 14 }); r.wait(.2); expect(w.camera.focus).toBeNull(); r.wait(30); expect(w.lantern.lit).toBe(true); expect(w.player.hasHelmet).toBe(true);
    r.walkTo(S.niche!.x, S.niche!.y + 6, { near: 4, seconds: 14 }); r.wait(.2); expect(w.camera.focus).not.toBeNull(); let leve = 0, tenait = true; expect(r.until(() => { if (tenait && !w.player.hasHelmet) leve++; tenait = w.player.hasHelmet; return !w.lantern.lit; }, 50)).toBe(true); expect(leve).toBeGreaterThanOrEqual(3); expect(p.libre(30)).toBe(true); expect(w.player.hasHelmet).toBe(false);
    expect(p.va(900, 420, 30)).toBe(true); r.walkTo(S.baie!.x - 40, N + 40, { near: 5, seconds: 20 }); expect(r.until(() => !w.room.solids.includes(BAIE), 30)).toBe(true);
  });
  it('dans la loge, tout ce qui a l\'air de servir répond à la main, et la rend ; devant la flamme, le dormeur bronche', () => {
    const p = start('loge'), { w, r, log, input } = p; w.hero.teleport({ x: 890, y: 250 }); r.wait(.5);
    const touche = (x: number, y: number) => { const c = w.cameraPos; input.injectAim({ x: x - c.x, y: y - c.y }); r.step(3); r.tap('use'); r.step(2); };
    for (const [nom, x, y] of [['la trappe', 875, 80], ['le râtelier', 863, 150], ['la chaise', 898, 205], ['les mesures', 1022, 88], ['la jarre', 1000, 175], ['lui', 800, 160], ['la bobine', 728, 165], ['les mains', 880, 290], ['la flamme', 844, 212]] as const) {
      const de = log.length, plein = p.veilleuse(); touche(x, y); expect(w.player.frozen, nom).toBe(true); let bas = 1, geste = ''; expect(r.until(() => { bas = Math.min(bas, p.veilleuse() / plein); if (p.lui()!.anim === 'se_detend') geste = 'se_detend'; return !w.player.frozen; }, 14), nom).toBe(true); expect(w.player.anim, nom).toBeNull(); expect(log.length, nom).toBeGreaterThan(de + 1);
      if (nom === 'la flamme') { expect(bas).toBeLessThan(.85); expect(geste).toBe('se_detend'); r.wait(1); expect(p.lui()!.anim).not.toBe('se_detend'); expect(p.veilleuse()).toBeGreaterThan(.75); } r.wait(.6);
    }
    expect(w.objects.find(o => o.model === 'ratelier')!.pos.x).toBe(G.ratelier.x); expect(w.flags.souffrant).toBeUndefined();
  });
  it('le dormeur dit tout de suite qu\'on fait bien : à moitié de loin, puis le bras quitte ses yeux ; et vingt secondes suffisent', () => {
    const p = start('loge'), { w, r } = p; r.putLantern(724, 300); expect(p.lui()!.anim).toBe('bras_sur_yeux'); w.hero.teleport({ x: 785, y: 250 }); r.press('veil', true); r.wait(1.5); expect(p.lui()!.anim).toBe('se_detend'); const demi = p.lui()!.animTime; expect(demi).toBeGreaterThan(3.4); r.wait(30); expect(p.lui()!.animTime).toBeLessThan(6.7); expect(w.flags.souffrant).toBeUndefined();
    r.press('veil', false); r.wait(1); expect(p.lui()!.anim).toBe('bras_sur_yeux'); r.takeLantern(); r.walkTo(S.chevet!.x + 6, S.chevet!.y + 12, { near: 6 }); r.press('veil', true); r.wait(2); expect(p.lui()!.animTime).toBeGreaterThan(6); const t0 = w.time; expect(r.until(() => w.flags.souffrant === 1, 30)).toBe(true); expect(w.time - t0).toBeLessThan(20);
  });
  it('le souvenir : l\'étoffe ouverte, la flamme baisse et il dort ; elle se referme, il se cache de nouveau ; la page est écrite aussitôt', () => {
    const p = start('loge'), { w, r } = p; w.hero.teleport({ x: S.chaise!.x, y: 246 }); r.wait(.3); r.ring(); expect(r.until(() => w.inEcho, 3)).toBe(true); let ouvre = 0, dort = 0; const q = (id: string) => w.puppets.get('refus_' + id), t0 = w.time;
    expect(r.until(() => { if (q('petit')?.anim === 'ouvre' && p.veilleuse() < .2) { ouvre++; if (q('homme')!.anim === 'se_detend' && q('homme')!.animTime > 27) dort++; } return !w.inEcho; }, 60)).toBe(true); expect(ouvre).toBeGreaterThan(6 * 60); expect(dort).toBeGreaterThan(2 * 60); expect(w.time - t0).toBeLessThan(36);
    r.wait(1); expect(w.journal).toContain('chaise_vide'); expect(p.veilleuse()).toBeGreaterThan(.75); expect(p.lui()!.alpha).toBe(1); expect(w.extraSprites.every(s => s.y !== G.loge.n + .7)).toBe(true);
  });
  it('quand tout dort, la vue glisse vers la nôtre si elle attend encore, sinon vers la petite place, et quelque chose y luit', () => {
    const p = debout(start('start', {}, 0)), { w, r } = p; expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); r.press('veil', false); expect(r.until(() => w.checkpointId === 'nuit', 20)).toBe(true); r.wait(1); expect(w.camera.focus!.x).toBe(p.x); expect(p.libre(6)).toBe(true); r.wait(.2); expect(w.camera.focus).toBeNull(); const l = () => w.lights.find(q => q.id === 'appel'); expect(l()!.pos.x).toBe(p.x); expect(l()!.intensity).toBeGreaterThan(.1);
    const n = start('nuit', { souffrant: 1 }); r.wait(.1); n.r.wait(1.6); expect(n.w.camera.focus!.x).toBe(G.rose.x); expect(n.libre(6)).toBe(true); expect(n.w.lights.find(q => q.id === 'appel')!.pos.x).toBe(G.rose.x);
  });
  it('dans la ruelle, on voit qui nous rend la lanterne, et il repart', () => {
    const { w, r } = start('coin', { souffrant: 1 }), lui = () => w.watchers.find(v => v.id === 'rend'); expect(lui()).toBeUndefined(); expect(r.until(() => !!lui(), 12)).toBe(true); expect(lui()!.oiseau).toBe(true);
    // sa cloche, à une centaine de pixels de ses pieds, est dans l'image quand la lampe touche le sol ; et il ne passe jamais devant elle
    let haut = 999; expect(r.until(() => { haut = Math.min(haut, lui()?.pos.y ?? 999); return w.lantern.pos.y < 250 && w.lantern.pos.z === 0; }, 20)).toBe(true); expect(haut).toBeLessThan(330); expect(w.lantern.pos.x - lui()!.pos.x).toBeGreaterThan(20);
    expect(w.player.frozen).toBe(true); expect(r.until(() => !w.player.frozen, 25)).toBe(true); expect(lui()).toBeUndefined(); expect(w.lights.some(l => l.id === 'rend')).toBe(false);
  });
  it('chaque reprise mène à la fin, et un nom inconnu ramène à l\'entrée', () => {
    for (const point of ['lueur', 'loge']) { const p = start(point); expect(p.w.player.hasLantern && p.w.lantern.lit).toBe(true); expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); p.r.press('veil', false); expect(p.r.until(() => p.w.checkpointId === 'nuit', 20)).toBe(true); }
    const n = start('nuit', { souffrant: 1 }, 1, .3); expect(n.lui()).toBeUndefined(); n.r.wait(1); expect(n.va(724, N + 34)).toBe(true); donner(n); expect(finir(n)).toBe(true); expect(n.w.grace).toBeCloseTo(.3);
    for (const s of [1, -1]) { const c = start('coin', { souffrant: s }); expect(finir(c)).toBe(true); expect(c.w.flags.souffrant).toBe(s); }
    const m = start('miroir', { souffrant: 1 }); expect(m.w.player.hasLantern && m.w.player.hasHelmet).toBe(true); expect(m.r.use('flaque')).toBe(true); expect(m.r.until(() => m.ends.length > 0, 40)).toBe(true);
    const i = start('garde'); expect(i.w.checkpointId).toBe('start'); expect(i.w.player.hasLantern).toBe(false);
  });
});
