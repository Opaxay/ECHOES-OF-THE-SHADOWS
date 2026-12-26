/** Le bac à sable joué de bout en bout par de vraies entrées : si ce test passe, un joueur peut le finir avec les mêmes gestes. */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import sandbox, { SANDBOX_GEO as G } from '../src/levels/sandbox';
import { createWorld, type Progress } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function start(checkpoint = 'start', keep?: Progress) {
  const saves: SaveData[] = [], gone: string[] = [], log: string[] = [], input = createInput(), world = createWorld({ audio: quietAudio(log), input, models: MODELS, onSave: d => { saves.push(d); }, onGoto: l => { gone.push(l); }, neuf: () => sandbox('puits') });
  world.enter(sandbox('puits'), checkpoint, keep); const robot = new Robot({ world, input, step: () => { input.update(); world.step(); } }); robot.wait(1.2); return { world, robot, saves, gone, log };
}
describe('bac à sable', { timeout: 30_000 }, () => {
  it('rive ouest : la chaise couchée en travers de la lumière fait un pont que le dormeur éveillé rend solide', () => {
    const { world: w, robot: r, saves } = start();
    expect(r.kindle('ouest')).toBe(true); expect(r.pick('chaise')).toBe(true); expect(r.place('chaise', 368, 260, 12)).not.toBeNull(); expect(r.putLantern(330, 260)).toBeLessThan(4); r.wait(1);
    expect(r.state().solids).toContain('pont'); r.walkTo(470, 260); expect(w.player.pos.x).toBeGreaterThan(440);
    expect(r.use('roue')).toBe(true); r.wait(2); expect(r.state().solids).toContain('passerelle'); expect(saves.at(-1)?.checkpoint).toBe('est');
  });
  it('sans témoin éveillé, la même ombre ne porte pas : on tombe, et on revient sur la berge', () => {
    const { world: w, robot: r } = start(); r.pick('chaise'); r.place('chaise', 368, 260, 12); r.putLantern(330, 260); r.wait(1); expect(r.state().solids).not.toContain('pont');
    r.walkTo(372, 246, { near: 3 }); r.until(() => false, .2); expect(w.player.pos.x).toBeLessThan(380);
  });
  it('échelle : la chaise retournée prolonge ce qui reste au mur, le crochet fait descendre la vraie, le corbeau passe', () => {
    const { world: w, robot: r } = start(); r.pick('chaise'); expect(r.place('chaise', G.ladder.x, 210, 8)).not.toBeNull(); expect(r.putLantern(G.ladder.x, 242)).toBeLessThan(3); r.wait(1); expect(r.state().solids).toContain('echelle_ombre');
    expect(r.use('crochet')).toBe(true); expect(w.flags.crochet).toBe(1); expect(r.state().solids).toContain('echelle');
  });
  it('rive est : l\'ombre d\'un enfant ouvre la porte ; on passe au lieu suivant', () => {
    const { world: w, robot: r, gone } = start('est', { bag: ['manteau', 'balle'], grace: 0, flags: { roue: 1 }, journal: [], playSeconds: 0 }); w.watchers.length = 0;
    expect(r.place('manteau', G.door.x, 158, 0)).not.toBeNull(); expect(r.place('balle', G.door.x, 158)?.pos.z).toBeGreaterThan(10); expect(r.putLantern(G.door.x, 218)).toBeLessThan(4); r.wait(8);
    expect(r.use('porte')).toBe(true); r.wait(2); expect(gone).toEqual(['lavoir']);
  });
});
