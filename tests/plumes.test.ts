/** La plume du corbeau : là tant que le souvenir reste à voir, elle tombe au coup de cloche, et s'efface une fois le souvenir vu. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import puits from '../src/levels/puits';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

function dans(level: Level, point: string, flags: Record<string, number> = {}) {
  const input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS }); w.enter(level, point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 });
  return { w, r: new Robot({ world: w, input, step: () => { input.update(); w.step(); } }) };
}

describe('la plume', { timeout: 60_000 }, () => {
  it('fichée, elle tombe à la cloche, puis disparaît avec le souvenir vu', () => {
    const { w, r } = dans(puits(), 'ami'); r.wait(1); expect(w.plumes.etat('balle')).toBe('fichee'); expect(w.plumes.etat('echelle')).toBe('fichee'); w.player.hasBell = true;
    r.tap('bell'); expect(r.until(() => w.plumes.etat('balle') === 'tombe', 2)).toBe(true); expect(w.plumes.etat('echelle')).toBe('fichee'); expect(r.until(() => w.plumes.etat('balle') === 'terre', 4)).toBe(true); expect(w.inEcho).toBe(true);
    expect(r.until(() => !w.inEcho, 60)).toBe(true); expect(w.flags.echo_balle).toBe(1); expect(r.until(() => w.plumes.etat('balle') === null, 4)).toBe(true); r.wait(2); expect(w.plumes.etat('balle')).toBeNull();
  });
  it('un souvenir quitté avant la fin la laisse par terre : il reste à voir', () => {
    const { w, r } = dans(puits(), 'ami'); r.wait(1); w.player.hasBell = true; r.tap('bell'); expect(r.until(() => w.plumes.etat('balle') === 'terre', 5)).toBe(true); w.leaveEcho(); r.wait(3); expect(w.plumes.etat('balle')).toBe('terre'); expect(w.flags.echo_balle).toBeUndefined();
    r.tap('bell'); expect(r.until(() => w.inEcho, 3)).toBe(true); expect(r.until(() => !w.inEcho, 60)).toBe(true); expect(r.until(() => w.plumes.etat('balle') === null, 4)).toBe(true);
  });
  it('déjà vu : ce mur n\'en a plus', () => { const { w, r } = dans(puits(), 'ami', { echo_balle: 1 }); r.wait(1); expect(w.plumes.etat('balle')).toBeNull(); expect(w.plumes.etat('echelle')).toBe('fichee'); });
});
