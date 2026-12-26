/** Le gardien du lavoir : son travail au chevet du lit vide, et ce qu'il fait de celui qu'il a pris (src/levels/lavoir.ts, src/world/veille.ts). */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import lavoir from '../src/levels/lavoir';
import { createWorld, type GameWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { play, watcher } from './world.kit';

function start(flags: Record<string, number> = {}) {
  const saves: SaveData[] = [], input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: () => {}, neuf: () => lavoir() }) as GameWorld;
  w.enter(lavoir(), 'start', { bag: ['balle'], grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } });
  expect(r.until(() => !w.player.frozen, 14)).toBe(true); return { w, r, saves, v: () => w.watchers[0]!, flamme: () => w.lights.some(l => l.id === 'chevet') };
}
/** De la prise à la main rendue, s ; et tous les gestes qu'on a vus, de lui et du héros. */
function prise(w: GameWorld, r: Robot) { const lui = new Set<string>(), nous = new Set<string>(); let n = 0; w.snuff(w.watchers[0]); do { r.step(1); n++; lui.add(w.watchers[0]!.anim); nous.add(w.player.anim ?? ''); } while (w.player.frozen && n < 1200); return { s: n / 60, lui, nous }; }

describe('le gardien au chevet', { timeout: 120_000 }, () => {
  it('on le voit de loin, sans rien nous prendre ; il couvre la flamme, retourne à genoux dans sa niche, et ne recommence jamais', () => {
    const { w, r, v, flamme } = start(), lit = { ...v().pos }; expect(flamme()).toBe(true); expect(v().occupe).toBe(true); r.walkTo(372, 290); expect(r.until(() => v().anim === 'chevet', 3)).toBe(true); expect(w.player.frozen).toBe(false);
    expect(r.until(() => !flamme(), 6)).toBe(true); expect(w.flags.vu_chevet).toBe(1); expect(w.watcherAI.tension).toBeLessThan(.02); expect(v().pos).toEqual(lit);
    expect(r.until(() => v().state === 'dort', 16)).toBe(true); expect(v().anim).toBe('sleep'); expect([v().pos.x, v().pos.y].map(Math.round)).toEqual([649, 148]); expect(w.camera.focus).toBeNull(); expect(v().occupe).toBe(false);
    w.snuff(); expect(r.until(() => !w.inSnuff && !w.player.frozen, 12)).toBe(true); expect(v().state).toBe('dort'); expect(flamme()).toBe(false); r.walkTo(372, 290); r.wait(3); expect(v().anim).toBe('sleep');
  });
  it('une seule fois par partie : ni après une mort en pleine scène, ni pour qui quitte le jeu et revient', () => {
    const { w, r, v, flamme, saves } = start(); r.walkTo(372, 290); expect(r.until(() => v().anim === 'chevet', 3)).toBe(true); r.wait(2); expect(flamme()).toBe(true); w.snuff(); expect(r.until(() => !w.inSnuff && !w.player.frozen, 12)).toBe(true);
    expect(flamme()).toBe(false); expect(v().state).toBe('dort'); r.walkTo(372, 290); r.wait(3); expect(v().anim).toBe('sleep');
    const b = start(); b.r.walkTo(372, 290); expect(b.r.until(() => !b.flamme(), 9)).toBe(true); const d = b.saves.at(-1)!; expect(d.flags.vu_chevet).toBe(1); b.w.enter(lavoir(), d.checkpoint, d); b.r.until(() => !b.w.player.frozen, 14); expect(b.flamme()).toBe(false); expect(b.v().state).toBe('dort');
  });
  it('la cloche le détourne : il finit de couvrir la flamme, puis c\'est nous qu\'il cherche', () => {
    const { r, v, flamme } = start(); r.walkTo(372, 290); expect(r.until(() => v().anim === 'chevet', 3)).toBe(true); r.wait(1); r.ring(); const vus: string[] = []; expect(r.until(() => { if (vus.at(-1) !== v().anim) vus.push(v().anim); return v().state === 'ronde'; }, 60)).toBe(true);
    expect(vus.slice(0, 2)).toEqual(['chevet', 'quitte']); expect(flamme()).toBe(false);
  });
  it('la cloche sonnée dès l\'entrée : on ne perd pas son geste', () => {
    const { r, v, flamme } = start(); r.ring(); let vu = 0; expect(r.until(() => { if (v().anim === 'chevet') vu++; return v().state === 'ronde'; }, 60)).toBe(true); expect(vu).toBeGreaterThan(200); expect(flamme()).toBe(false);
  });
});

describe('celui qu\'il a pris', { timeout: 120_000 }, () => {
  it('la première fois il revient sur nous, dix secondes en tout ; ensuite cinq et demie ; et l\'on se réveille couché', () => {
    const { w, r } = start({ vu_chevet: 1 }), la = { ...w.player.pos }; r.walkTo(420, 290);
    const un = prise(w, r); expect(un.lui.has('apres')).toBe(true); expect(un.nous.has('revient')).toBe(true); expect(un.s).toBeLessThanOrEqual(10); expect(w.lantern.lit).toBe(true); expect(Math.hypot(w.player.pos.x - la.x, w.player.pos.y - la.y)).toBeLessThan(60);
    r.walkTo(420, 290); const deux = prise(w, r); expect(deux.lui.has('court')).toBe(true); expect(deux.lui.has('apres')).toBe(false); expect(deux.nous.has('revient')).toBe(true); expect(deux.s).toBeLessThanOrEqual(5.5);
  });
  it('un autre gardien ne revient pas, et le noir ne dure pas plus qu\'avant', () => {
    const { world: w, robot: r } = play({ init: g => { g.watchers.push(watcher({ pos: { x: 230, y: 250 }, path: [{ x: 230, y: 250 }] })); } }); r.wait(.5); const q = prise(w, r); expect(q.lui.has('apres') || q.lui.has('court')).toBe(false); expect(q.nous.has('revient')).toBe(true); expect(q.s).toBeLessThanOrEqual(4.6);
  });
});
