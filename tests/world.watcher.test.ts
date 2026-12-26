import { describe, expect, it } from 'vitest';
import { dist } from '../src/world/geom';
import { BLOW } from '../src/world/watcher';
import { play, watcher } from './world.kit';

const big = { w: 900, h: 300 };
const hall = { art: { id: 'x', w: big.w, h: big.h, albedo: '', geo: '', mat: '' }, solids: [], voids: [], occluders: [] };
describe('veilleurs', () => {
  it('fait sa ronde en boucle', () => { const { world: w, robot: r } = play({ room: hall, init: q => { q.player.pos = { x: 60, y: 260 }; q.watchers.push(watcher({ pos: { x: 600, y: 100 }, path: [{ x: 600, y: 100 }, { x: 700, y: 100 }, { x: 700, y: 180 }] })); } }); const seen = new Set<string>(); for (let i = 0; i < 1500; i++) { r.step(); const p = w.watchers[0]!.pos; if (dist(p, { x: 700, y: 100 }) < 6) seen.add('b'); if (dist(p, { x: 700, y: 180 }) < 6) seen.add('c'); } expect([...seen].sort()).toEqual(['b', 'c']); expect(w.watchers[0]!.state).toBe('ronde'); });
  it('sent la lanterne, s\'arrête pour écouter AVANT d\'agir, charge, éteint', () => {
    const { world: w, robot: r, log } = play({ room: hall, init: q => { q.player.pos = { x: 400, y: 200 }; q.watchers.push(watcher({ pos: { x: 500, y: 200 }, path: [{ x: 500, y: 200 }] })); } }); const v = w.watchers[0]!, states: string[] = [];
    for (let i = 0; i < 900 && !w.inSnuff; i++) { if (states[states.length - 1] !== v.state) states.push(v.state); r.step(); } expect(states.slice(0, 2)).toEqual(['ronde', 'ecoute']); expect(states).toContain('charge'); expect(w.inSnuff).toBe(true); expect(log).toContain('watcher_alert');
  });
  it('repéré : aucun cri, les couleurs s\'en vont tant qu\'il court, et reviennent quand il lâche', () => {
    const { world: w, robot: r, log, input } = play({ room: { ...hall, art: { ...hall.art, w: 2600 } }, init: q => { q.player.pos = { x: 300, y: 200 }; q.watchers.push(watcher({ pos: { x: 215, y: 200 }, path: [{ x: 215, y: 200 }], speed: 30 })); } }), v = w.watchers[0]!, gris = () => w.scene(1).post.peur ?? 0;
    r.step(2); expect(gris()).toBeLessThan(.05); log.length = 0;
    r.press('sprint', true); input.injectMove({ x: 1, y: 0 }); for (let i = 0; i < 300; i++) { w.hero.breath = 1; r.step(); }
    expect(w.watcherAI.chasse).toBe(true); expect(log.filter(x => !/^(step_|watcher_(alert|step|toll)|(coeur|souffle)_bronze|cape|lantern_swing|music:)/.test(x))).toEqual([]); expect(gris()).toBeGreaterThan(.95); expect(w.watcherAI.tension).toBeGreaterThan(.8);
    input.injectMove({ x: 0, y: 0 }); r.press('sprint', false); r.press('veil', true); expect(r.until(() => v.state === 'retour', 20)).toBe(true); r.step(400); expect(gris()).toBeLessThan(.3); /* il rentre, et passe encore près de nous */ expect(w.inSnuff).toBe(false);
  });
  it('lanterne voilée et immobile : il passe à deux pas sans trouver', () => {
    const { world: w, robot: r } = play({ room: hall, init: q => { q.player.pos = { x: 400, y: 200 }; q.watchers.push(watcher({ pos: { x: 520, y: 180 }, path: [{ x: 280, y: 180 }, { x: 520, y: 180 }] })); } }); r.press('veil', true); r.step(1500); expect(w.inSnuff).toBe(false); expect(w.watchers[0]!.state).toBe('ronde');
  });
  it('dans le noir, bouger à moins de 26 px le condamne', () => {
    const { world: w, robot: r, input } = play({ room: hall, init: q => { q.player.pos = { x: 400, y: 200 }; q.lantern.lit = false; q.watchers.push(watcher({ pos: { x: 420, y: 200 }, path: [{ x: 420, y: 200 }] })); } }); r.step(120); expect(w.inSnuff).toBe(false); input.injectMove({ x: 0, y: 1 }); r.step(10); expect(w.inSnuff).toBe(true);
  });
  it('courir ne le sème pas : il garde l\'écart ; se cacher sous la cape, si', () => {
    for (const lit of [true, false]) {
      const { world: w, robot: r, input } = play({ room: { ...hall, art: { ...hall.art, w: 2600 } }, init: q => { q.player.pos = { x: 300, y: 200 }; q.lantern.lit = lit; q.watchers.push(watcher({ pos: { x: 215, y: 200 }, path: [{ x: 215, y: 200 }], speed: 30 })); } }); const v = w.watchers[0]!, ecart = () => dist(v.pos, w.player.pos);
      const court = (t: number) => { for (let i = 0; i < t * 60; i++) { w.hero.breath = 1; r.step(); } }; // le souffle a son propre essai
      r.press('sprint', true); input.injectMove({ x: 1, y: 0 }); court(4); const a = ecart(); court(8); expect(w.inSnuff).toBe(false); expect(Math.abs(ecart() - a), `lampe ${lit}`).toBeLessThan(16); expect(a).toBeLessThan(260);
      input.injectMove({ x: 0, y: 0 }); r.press('sprint', false); r.press('veil', true); expect(r.until(() => v.state === 'retour', 20)).toBe(true); expect(w.inSnuff).toBe(false);
    }
  });
  it('le bruit passe avant la lumière', () => {
    const { world: w, robot: r } = play({ room: hall, init: q => { q.player.pos = { x: 60, y: 260 }; q.braziers.push({ id: 'b', pos: { x: 640, y: 150 }, lit: true, radius: 150 }); q.watchers.push(watcher({ pos: { x: 540, y: 150 }, path: [{ x: 540, y: 150 }] })); } }); r.step(3); w.noise({ x: 440, y: 150 }, 200); r.step(130); expect(w.watchers[0]!.pos.x).toBeLessThan(530); expect(w.braziers[0]!.lit).toBe(true);
  });
  it('va éteindre un brasero, puis s\'incline une seconde', () => {
    const { world: w, robot: r, log } = play({ room: hall, init: q => { q.player.pos = { x: 60, y: 260 }; q.braziers.push({ id: 'b', pos: { x: 640, y: 150 }, lit: true, radius: 150 }); q.watchers.push(watcher({ pos: { x: 540, y: 150 }, path: [{ x: 540, y: 150 }] })); } }); expect(r.until(() => !w.braziers[0]!.lit, 12)).toBe(true); expect(log).toContain('brazier_out'); let bow = 0; for (let i = 0; i < 120; i++) { if (w.watchers[0]!.anim === 'bow') bow++; r.step(); } expect(bow).toBeGreaterThan(50); expect(r.until(() => w.watchers[0]!.state === 'ronde', 20)).toBe(true);
  });
  it('éteint une lanterne posée, qu\'on peut reprendre et rallumer', () => {
    const { world: w, robot: r } = play({ room: hall, init: q => { q.player.pos = { x: 400, y: 200 }; q.watchers.push(watcher({ pos: { x: 515, y: 200 }, path: [{ x: 515, y: 200 }] })); } }); r.tap('lantern'); r.press('veil', true); r.walkTo(250, 260, { veiled: true }); expect(r.until(() => !w.lantern.lit, 20)).toBe(true); expect(w.inSnuff).toBe(false); r.until(() => w.watchers[0]!.state === 'ronde', 20); expect(r.takeLantern()).toBe(true); expect(w.lantern.lit).toBe(true);
  });
  it('un bruit derrière un mur : il contourne et ne traverse rien', () => {
    const { world: w, robot: r } = play({ room: { ...hall, solids: [[{ x: 460, y: 0 }, { x: 480, y: 0 }, { x: 480, y: 220 }, { x: 460, y: 220 }]] }, init: q => { q.player.pos = { x: 60, y: 260 }; q.watchers.push(watcher({ pos: { x: 540, y: 80 }, path: [{ x: 540, y: 80 }] })); } }); w.noise({ x: 400, y: 80 }, 300); let min = 999, hit = false; for (let i = 0; i < 700; i++) { r.step(); const p = w.watchers[0]!.pos; min = Math.min(min, dist(p, { x: 400, y: 80 })); if (p.x > 462 && p.x < 478 && p.y < 218) hit = true; } expect(hit).toBe(false); expect(min).toBeLessThan(12);
  });
});

describe('extinction', () => {
  it('quatre secondes, réveil à l\'entrée de la salle, lanterne rallumée, l\'énigme repart de zéro', () => {
    const { world: w, robot: r, log } = play({ room: hall, init: q => { q.player.pos = { x: 100, y: 200 }; q.addObject('chaise', { x: 480, y: 220, z: 0 }, 3); } }); r.walkTo(200, 200); r.wait(8); r.walkTo(420, 200); w.objects[0]!.yaw = 7; const t = w.tick; w.snuff(); r.step(60); expect(w.lantern.lit).toBe(false); expect(r.until(() => !w.inSnuff, 8)).toBe(true); const s = (w.tick - t) / 60; expect(s).toBeGreaterThan(2.8); expect(s).toBeLessThan(5);
    expect(w.player.pos).toEqual({ x: 100, y: 200 }); expect(w.lantern.lit).toBe(true); expect(w.player.frozen).toBe(false); expect(w.objects[0]).toMatchObject({ model: 'chaise', yaw: 3 }); expect(w.post.snuff).toBe(0); expect(log).toEqual(expect.arrayContaining(['capture_ecrase', 'watcher_toll', 'music:silence']));
  });
  it('coupe un écho en cours et ne se déclenche qu\'une fois', () => { let n = -1; const { world: w, robot: r } = play({ init: () => { n++; }, echoes: [{ id: 'e', at: { x: 100, y: 180 }, r: 90, *play(q) { q.puppet('p', { kind: 'chien', x: 100, screenId: 'mur' }); yield 60; } }] }); r.ring(); r.wait(2); expect(w.inEcho).toBe(true); w.snuff(); w.snuff(); r.wait(6); expect(w.inEcho).toBe(false); expect(w.puppets.size).toBe(0); expect(n).toBe(1); expect(w.ambience.echo).toBe(0); });
  it('éteint une lanterne posée en laissant tomber la cloche exactement dessus', () => {
    const { world: w, robot: r } = play({ room: hall, init: q => { q.player.pos = { x: 400, y: 200 }; q.watchers.push(watcher({ pos: { x: 500, y: 180 }, path: [{ x: 500, y: 180 }] })); } }); const v = w.watchers[0]!;
    w.lamp.put(); w.hero.teleport({ x: 60, y: 260 }, 0); let hit: { x: number; y: number } | null = null; const sfx = w.sfx.bind(w); w.sfx = (id, at, o) => { if (id === 'watcher_slam') hit = { ...at! }; sfx(id, at, o); };
    r.until(() => hit !== null, 20); expect(dist(hit!, w.lamp.at)).toBeLessThan(1); expect(dist(hit!, { x: v.pos.x + v.facing * BLOW.x, y: v.pos.y + BLOW.y })).toBeLessThan(.01); r.step(3); expect(w.lantern.lit).toBe(false);
  });
  it('le battement du danger vient du plus proche qui ne dort pas', () => {
    const { world: w, robot: r } = play({ init: q => { q.watchers.push(watcher({ id: 'a', pos: { x: 130, y: 250 }, state: 'dort' }), watcher({ id: 'b', state: 'script' }), watcher({ id: 'c', pos: { x: 370, y: 120 }, state: 'script' })); } });
    let from: unknown; w.audio.tension = (_, f) => { from = f; }; r.step(2); expect(from).toEqual({ x: 230, y: 250 }); w.watchers.splice(1, 2); r.step(2); expect(from).toBeNull();
  });
});
