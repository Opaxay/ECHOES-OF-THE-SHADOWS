/** Le souvenir du lit : l'homme à la cloche s'arrête, tend sa cloche vers la chambre et sonne ; le son traverse le mur, passe sur eux, revient. Il va au bout des deux endroits d'où l'on sonne (de profil, de dos), et rend la main au joueur. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import seuil from '../src/levels/seuil';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const corps = bodies();
describe('l\'homme à la cloche, au mur du lit', { timeout: 60_000 }, () => {
  for (const [x, y] of [[226, 200], [241, 192]] as const) it(`depuis ${x},${y} : il tend sa cloche, le son passe, il fait non`, () => {
    const log: string[] = [], input = createInput(), w = createWorld({ chars: corps, audio: quietAudio(log), input, models: MODELS });
    w.enter(seuil(), 'start', { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.wait(1); r.walkTo(x, y, { near: 5 }); r.wait(.4);
    const vus: string[] = []; let onde = 0; const note = () => { for (const q of w.puppets.values()) if (!vus.includes(q.anim)) vus.push(q.anim); onde = Math.max(onde, w.ondes.points().length); };
    r.ring(); expect(r.until(() => { note(); return w.inEcho; }, 3)).toBe(true); const de = { ...w.player.pos };
    expect(r.until(() => { note(); return !w.inEcho; }, 60)).toBe(true); expect(w.flags.echo_E2).toBe(1); expect(r.until(() => !w.player.frozen, 4)).toBe(true);
    expect(Math.hypot(w.player.pos.x - de.x, w.player.pos.y - de.y)).toBeLessThan(1); expect(vus).toContain('tend_cloche'); expect(vus.indexOf('non_de_la_tete')).toBeGreaterThan(vus.indexOf('tend_cloche')); expect(log.join(' ')).toContain('child_cough');
    // on a vu le son partir ; il n'en reste rien
    expect(onde).toBeGreaterThan(200); expect(w.ondes.points().length).toBe(0);
    // la seconde fois, le joueur reste libre
    r.wait(2); r.ring(); r.wait(.2); expect(w.player.frozen).toBe(false); expect(r.walkTo(x + 60, y + 14, { near: 6, seconds: 4 })).toBeLessThan(8);
  });
});
