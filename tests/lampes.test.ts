/** La chambre des lampes jouée par de vraies entrées : la lampe retrouvée, les deux issues, les erreurs, chaque reprise, et la dernière image. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lampes from '../src/levels/lampes';
import { LAMPES, LAMPES_GEO as G } from '../src/levels/lampes.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const S = LAMPES.spawn, N = G.nord;
function start(point = 'start', flags: Record<string, number> = {}, grace = 0, helmet = false) {
  const log: string[] = [], saves: SaveData[] = [], ends: unknown[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(d); }, onEnd: n => { ends.push(n ?? null); } });
  w.enter(lampes(), point, { bag: [], grace, flags, journal: [], playSeconds: 0 }); if (helmet) w.player.helmet = true; const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(.3);
  const lui = () => w.puppets.get('lui'), veilleuse = () => w.lights.find(l => l.id === 'veilleuse')!.intensity, libre = (s = 30) => r.until(() => !w.player.frozen, s);
  /** y est-il arrivé ? */
  const va = (x: number, y: number, seconds = 12) => r.walkTo(x, y, { near: 6, seconds }) < 9;
  const loge = () => va(724, 342, 16) && va(724, 286);
  /** se tenir contre sa lampe, le manteau devant */
  const voiler = (s: number) => { r.walkTo(S.chevet!.x + 6, S.chevet!.y + 12, { near: 6 }); r.press('veil', true); r.wait(.1); return r.until(() => w.flags.souffrant === 1, s); };
  return { w, r, log, saves, ends, input, lui, veilleuse, libre, loge, voiler, va };
}
type Partie = ReturnType<typeof start>;
/** prendre la nôtre, et laisser la lumière monter */
const reprendre = ({ w, r, libre }: Partie, touche: 'lantern' | 'use' = 'lantern') => { r.walkTo(S.devant!.x - 20, S.devant!.y + 14, { near: 6, seconds: 20 }); r.wait(.2); r.tap(touche); expect(w.player.frozen).toBe(true); expect(libre()).toBe(true); return w.player.hasLantern && w.lantern.lit; };
const finir = ({ w, r, ends, libre }: Partie) => { expect(r.until(() => w.checkpointId === 'coin', 30)).toBe(true); expect(libre()).toBe(true); if (!w.player.hasLantern) { r.tap('lantern'); expect(r.until(() => w.player.hasLantern && w.lantern.lit, 2)).toBe(true); } r.wait(.5); expect(r.use('flaque')).toBe(true); return r.until(() => ends.length > 0, 60); };

describe('la chambre des lampes', { timeout: 120_000 }, () => {
  it('la lampe : une seule touche, sous la cloche ou non', () => {
    for (const [helmet, touche] of [[false, 'lantern'], [true, 'lantern'], [false, 'use']] as const) {
      const p = start('start', {}, 0, helmet), { w, r } = p; expect(w.player.hasLantern).toBe(false); expect(w.player.helmet).toBe(helmet); expect(reprendre(p, touche)).toBe(true); expect(w.player.helmet).toBe(false); expect(w.checkpointId).toBe('lueur');
      // ensuite, la touche ne fait plus qu'une chose
      r.walkTo(460, 346); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried).toBe(false); expect(w.player.helmet).toBe(false); expect(r.takeLantern()).toBe(true);
    }
  });
  it('la sienne reprise : il a toujours sa petite cloche, la touche la met dès qu\'il a la main libre, et celle qu\'il sonne s\'entend', () => {
    const p = start(), { w, r, log } = p; expect(w.player.hasHelmet).toBe(true); expect(reprendre(p)).toBe(true); expect(w.player.hasHelmet).toBe(true);
    // tout de suite, puis dans le silence qui reste : chaque appui sonne (que ce silence l'épargne : tests/world.silence.test.ts)
    for (let i = 0; i < 4; i++) { log.length = 0; r.tap('bell'); r.wait(.3); expect(log.some(l => /^bell\b/.test(l)), `coup ${i} : ${log.join()}`).toBe(true); r.wait(2.5); }
    r.walkTo(460, 346); r.tap('lantern'); r.wait(.6); expect(w.lantern.carried).toBe(false); r.walkTo(340, 346); r.tap('lantern'); r.wait(.6); expect(w.player.helmet).toBe(true); r.tap('lantern'); r.wait(.6); expect(w.player.helmet).toBe(false); expect(w.player.hasHelmet).toBe(true);
  });
  it('loin de la lampe, la touche ne fait que la cloche', () => { const { w, r } = start(); r.walkTo(180, 346); r.tap('lantern'); r.wait(.5); expect(w.player.helmet).toBe(true); r.tap('lantern'); r.wait(.5); expect(w.player.helmet).toBe(false); expect(w.player.hasLantern).toBe(false); });
  it('à tous les rythmes, aucun appui ne se perd', () => {
    for (let n = 14; n <= 40; n += 2) {
      const { w, r, input } = start(); let mis = false, compte = 0; r.walkTo(150, 346, { near: 5 });
      // loin d'elle : chaque appui met ou ôte la cloche
      for (let i = 0; i < 6; i++) { r.hold('lantern', 2); r.step(n - 3); if (w.player.helmet !== mis) { compte++; mis = w.player.helmet; } } expect(compte, `cloche, ${n} images`).toBe(6);
      // en marchant sans regarder ce qu'on fait : on finit la lanterne en main
      input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 40 && !w.player.hasLantern; i++) { r.hold('lantern', 2); r.step(n - 3); } input.injectMove({ x: 0, y: 0 }); expect(w.player.hasLantern, `lanterne, ${n} images`).toBe(true);
      expect(r.until(() => !w.player.frozen, 30)).toBe(true); r.wait(.5); expect(w.player.helmet).toBe(false);
      // puis elle se pose et se reprend au même rythme
      let tenue = w.player.hasLantern; compte = 0; for (let i = 0; i < 6; i++) { r.hold('lantern', 2); r.step(n - 3); if (w.lantern.carried !== tenue) { compte++; tenue = w.lantern.carried; } } expect(compte, `poser et reprendre, ${n} images`).toBe(6);
    }
  });
  it('par le haut', () => {
    const p = start(), { w, r, lui } = p; reprendre(p); expect(p.loge()).toBe(true); r.putLantern(S.juste!.x, S.juste!.y); expect(w.lantern.carried).toBe(false); r.wait(2.5); expect(lui()!.eyes).toBeGreaterThan(.2);
    r.walkTo(S.trappe!.x, S.trappe!.y + 4, { near: 3 }); p.input.injectMove({ x: 0, y: -1 }); expect(r.until(() => w.flags.souffrant === -1, 12)).toBe(true); p.input.injectMove({ x: 0, y: 0 }); r.wait(2.4); /* le poids du choix tombe quand il passe de l'autre côté */ expect(w.grace).toBeCloseTo(-.3); expect(p.veilleuse()).toBeGreaterThan(.5);
    expect(finir(p)).toBe(true); expect(w.flags.souffrant).toBe(-1);
  });
  it('par la grille', () => {
    const p = start(), { w, r } = p; reprendre(p); expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); r.press('veil', false); expect(w.flags.souffrant).toBe(1); expect(r.until(() => w.checkpointId === 'nuit', 20)).toBe(true); expect(w.grace).toBeCloseTo(.3); expect(p.lui()).toBeUndefined(); expect(p.veilleuse()).toBe(0);
    // enfermé : le trou est bouché, la trappe ne tient plus
    r.walkTo(724, 300, { seconds: 4 }); r.walkTo(724, 340, { seconds: 2 }); expect(w.player.pos.y).toBeLessThan(N); expect(r.until(() => w.room.solids.length > LAMPES.solids.length, 40)).toBe(true); r.wait(3);
    expect(p.va(860, 344)).toBe(true); expect(p.va(640, 360)).toBe(true); r.walkTo(66, 350, { seconds: 20 }); expect(finir(p)).toBe(true); expect(w.flags.souffrant).toBe(1);
  });
  it('sans avoir repris la lanterne : on la prend en repartant', () => {
    const p = start(), { w, r } = p; expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); r.press('veil', false); expect(r.until(() => w.room.solids.length > LAMPES.solids.length, 60)).toBe(true); r.wait(8);
    r.walkTo(860, 344, { near: 6, seconds: 12 }); r.walkTo(60, 350, { seconds: 24 }); r.wait(1); expect(w.checkpointId).toBe('nuit'); expect(reprendre(p)).toBe(true); r.walkTo(66, 350, { seconds: 14 }); expect(finir(p)).toBe(true);
  });
  it('parmi ceux de la grille, qui pousse droit vers la sortie sort', () => {
    // tout droit, puis de travers vers la grille ou vers le mur ; `large` : ce qu'on accorde à qui pousse à moitié contre un mur
    const { w, r, input } = start('lueur');
    for (const [angle, large] of [[1, 6], [1.125, 6.5], [.875, 6.5]] as const) for (const x of [762, 804, 852, 924, 990, 1040]) for (const y of [325, 334, 343, 346, 350, 358, 366]) {
      (w as unknown as { hero: { teleport(at: { x: number; y: number }): void } }).hero.teleport({ x, y }); r.step(2); const de = w.player.pos.x;
      input.injectMove({ x: Math.cos(angle * Math.PI), y: Math.sin(angle * Math.PI) }); expect(r.until(() => w.player.pos.x < 735, large), `${x},${y}, cap ${angle}`).toBe(true); input.injectMove({ x: 0, y: 0 }); expect(de).toBeGreaterThan(745);
    }
  });
  it('la grille ouverte, on repart de même, sans qu\'aucun angle arrête', () => {
    const { w, r, input } = start('nuit', { souffrant: 1, lampes_notre: 1 }); expect(r.until(() => w.room.solids.length > LAMPES.solids.length, 40)).toBe(true); r.wait(9);
    for (const y of [325, 336, 346, 356, 366]) { (w as unknown as { hero: { teleport(at: { x: number; y: number }): void } }).hero.teleport({ x: 840, y }); input.injectMove({ x: -1, y: 0 }); expect(r.until(() => w.player.pos.x < 640, 6), `y ${y}`).toBe(true); expect(r.until(() => w.player.pos.x < 430, 6), `y ${y}, le long du mur`).toBe(true); input.injectMove({ x: 0, y: 0 }); }
  });
  it('la vague : cinq claquements, jamais deux vagues à la fois', () => {
    const p = start(), { w, r, log } = p, tics = () => log.filter(l => l.includes('lamp_tick')).length; r.walkTo(180, 346); r.wait(1); const avant = tics(); r.ring(); r.wait(.6); r.ring(); r.wait(2.4); expect(tics() - avant).toBeGreaterThanOrEqual(4); expect(tics() - avant).toBeLessThanOrEqual(6);
    r.wait(3); const la = tics(); expect(reprendre(p)).toBe(true); expect(tics() - la).toBeLessThanOrEqual(8);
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
  it('chaque reprise mène à la fin', () => {
    for (const point of ['lueur', 'loge']) { const p = start(point); expect(p.w.player.hasLantern && p.w.lantern.lit).toBe(true); expect(p.loge()).toBe(true); expect(p.voiler(36)).toBe(true); p.r.press('veil', false); expect(p.r.until(() => p.w.checkpointId === 'nuit', 20)).toBe(true); }
    const n = start('nuit', { souffrant: 1 }, .3); expect(n.lui()).toBeUndefined(); expect(n.r.until(() => n.w.room.solids.length > LAMPES.solids.length, 40)).toBe(true); n.r.wait(7); n.r.walkTo(860, 344, { near: 6, seconds: 12 }); n.r.walkTo(66, 354, { seconds: 24 }); expect(finir(n)).toBe(true); expect(n.w.grace).toBeCloseTo(.3);
    for (const s of [1, -1]) { const c = start('coin', { souffrant: s }); expect(finir(c)).toBe(true); expect(c.w.flags.souffrant).toBe(s); }
  });
});
