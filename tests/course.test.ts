/** La course : un peu plus vite, bien plus bruyant, et jamais au même temps que la lanterne voilée ou levée. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SOUFFLE, SPEED } from '../src/world/player';
import { bodies, play, watcher } from './world.kit';

const salle = { art: { id: 'x', w: 1400, h: 1400, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
const seul = () => { const q = play({ chars: bodies(), room: salle, init: w => { w.player.pos = { x: 300, y: 700 }; } }); return { ...q, w: q.world, r: q.robot }; };

describe('la course', () => {
  it('Maj tenu : il accélère, change de foulée, et reprend sa marche dès qu\'on lâche', () => {
    const { w, r, input } = seul(); input.injectMove({ x: 1, y: 0 }); r.wait(.5); expect(w.hero.speed).toBeCloseTo(SPEED.walk, 0); expect(w.hero.clip).toBe('walk_l_e');
    r.press('sprint', true); r.wait(.5); expect(w.hero.running).toBe(true); expect(w.hero.speed).toBeCloseTo(SPEED.run, 0); expect(w.hero.clip).toBe('run_l_e'); expect(SPEED.run / SPEED.walk).toBeLessThan(1.4);
    r.press('sprint', false); r.wait(.5); expect(w.hero.speed).toBeCloseTo(SPEED.walk, 0); expect(w.hero.clip).toBe('walk_l_e');
  });
  it('à l\'arrêt, Maj ne fait rien ; voilée ou levée, la lanterne passe avant', () => {
    const { w, r, input } = seul(); r.press('sprint', true); r.wait(.5); expect(w.hero.running).toBe(false); expect(w.hero.clip).toBe('idle_l_s'); input.injectMove({ x: 0, y: 1 });
    r.press('veil', true); r.wait(.5); expect(w.hero.running).toBe(false); expect(w.hero.speed).toBeLessThan(SPEED.veil + 1); r.press('veil', false); r.press('raise', true); r.wait(.5); expect(w.hero.running).toBe(false); r.press('raise', false); r.wait(.5); expect(w.hero.running).toBe(true);
  });
  it('à la manette, un clic du stick suffit ; il court jusqu\'à ce qu\'on lâche le stick', () => {
    const { w, r, input } = seul(); input.device = 'pad'; input.injectMove({ x: 1, y: 0 }); r.wait(.3); r.tap('sprint'); r.wait(.5); expect(w.hero.running).toBe(true); input.injectMove({ x: 0, y: 0 }); r.wait(.2); input.injectMove({ x: 1, y: 0 }); r.wait(.4); expect(w.hero.running).toBe(false);
    r.tap('sprint'); r.wait(.2); expect(w.hero.running).toBe(true); r.tap('sprint'); r.wait(.2); expect(w.hero.running).toBe(false);
  });
  it('le souffle : quelques secondes, puis il marche ; tenir la touche ne suffit pas, il faut la lâcher et reprendre haleine', () => {
    const { w, r, input } = seul(), vite = () => w.hero.speed > SPEED.walk + 6; input.injectMove({ x: 1, y: 0 }); r.press('sprint', true); r.wait(SOUFFLE.run - .4); expect(vite()).toBe(true); r.wait(.8); expect(w.hero.running).toBe(false); expect(w.hero.speed).toBeCloseTo(SPEED.walk, 0);
    let court = 0; for (let i = 0; i < 600; i++) { r.step(); if (w.hero.running) court++; } expect(court).toBe(0); r.press('sprint', false); r.step(2); r.press('sprint', true); r.wait(.4); expect(vite()).toBe(true);
  });
  it('courir dès qu\'on peut ne fait presque rien gagner sur un long trajet', () => {
    const trajet = (malin: boolean) => { const { w, r, input } = seul(); w.player.pos = { x: 60, y: 700 }; const x = w.player.pos.x; input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 900; i++) { if (malin) r.press('sprint', w.hero.running || w.hero.breath > .95); r.step(); } return w.player.pos.x - x; };
    const g = trajet(true) / trajet(false); expect(g).toBeGreaterThan(1.02); expect(g).toBeLessThan(1.12);
  });
  it('un veilleur que la marche ne réveille pas entend la course', () => {
    const passe = (court: boolean) => { const { world: w, robot: r, input } = play({ room: salle, init: q => { q.player.pos = { x: 400, y: 700 }; q.lantern.lit = false; q.watchers.push(watcher({ pos: { x: 500, y: 560 }, path: [{ x: 500, y: 560 }], heat: 1 })); } }); if (court) r.press('sprint', true); input.injectMove({ x: 1, y: 0 }); r.wait(2); return w.watchers[0]!.state; };
    expect(passe(false)).toBe('ronde'); expect(passe(true)).not.toBe('ronde');
  });
  it('la touche se montre après une longue marche, deux fois au plus, et plus jamais une fois qu\'il a couru', () => {
    const vus = (court: boolean) => { const l: string[] = [], { world: w, robot: r, input } = play({ room: salle, init: q => { q.player.pos = { x: 700, y: 700 }; }, onHint: id => { l.push(id); } }); let n = 0, avant = false;
      for (let i = 0; i < 60 * 70; i++) { input.injectMove({ x: Math.floor(i / 300) % 2 ? 1 : -1, y: 0 }); if (court) r.press('sprint', i < 60); l.length = 0; r.step(); const la = l.includes('sprint'); if (la && !avant) n++; avant = la; } return { n, f: w.flags.vu_course }; };
    expect(vus(false)).toEqual({ n: 2, f: 2 }); expect(vus(true)).toEqual({ n: 0, f: undefined });
  });
  it('la foulée de course s\'allonge, elle ne s\'accélère pas', () => {
    const c = (JSON.parse(readFileSync(`${import.meta.dirname}/../public/art/chars/hero.json`, 'utf8')) as { clips: Record<string, { stride?: number }> }).clips;
    for (const d of ['n', 's', 'e', 'w']) { const pas = SPEED.walk / c['walk_l_' + d]!.stride!, course = SPEED.run / c['run_l_' + d]!.stride!; expect(course).toBeLessThanOrEqual(pas); expect(c['run_' + d]!.stride).toBe(c['run_l_' + d]!.stride); }
  });
});
