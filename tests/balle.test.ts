/** La balle des souvenirs : une vraie chute, un vrai arrêt, et une seule balle à la fois d'une main à l'autre. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import type { Puppet } from '../src/core/types';
import { createInput } from '../src/input/input';
import { Balle, LACHER, SUR_BOIS } from '../src/levels/balle';
import seuil from '../src/levels/seuil';
import { attache } from '../src/puppets/index';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

describe('la balle des souvenirs', { timeout: 60_000 }, () => {
  it('rebondit de moins en moins haut, puis roule et s\'arrête là où on l\'a visée', () => {
    const w = { puppet: (_: string, i: Partial<Puppet>) => ({ x: 0, z: 0, ...i }) as Puppet, audio: { sfx() { /* muet */ } } } as never, b = new Balle(w, 150, 'wood', SUR_BOIS); b.part(375, 23, b.elan(375, 23, 46, 422), 46);
    const sommets: number[] = []; let haut = b.z, monte = true, n = 0;
    for (; n < 900 && !b.posee; n++) { const { x, z } = b; b.vole(); expect(b.x).toBeGreaterThanOrEqual(x); if (b.z > z) { monte = true; haut = b.z; } else if (monte && b.z < z) { sommets.push(haut); monte = false; } }
    expect(n).toBeLessThan(600); expect(Math.abs(b.x - 422)).toBeLessThan(1); expect(sommets.length).toBeGreaterThan(2); for (let i = 1; i < sommets.length; i++) expect(sommets[i]!).toBeLessThan(sommets[i - 1]! * .8);
  });

  it('dans la maison : jamais deux balles, jamais de saut, et personne ne la prend sans se baisser dessus', () => {
    const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS }); w.enter(seuil(), 'start', { bag: ['manteau'], grace: 0, flags: {}, journal: [], playSeconds: 0 });
    const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.until(() => !w.player.frozen, 20); r.walkTo(430, 212, { near: 5 }); r.ring(); expect(r.until(() => w.inEcho, 3)).toBe(true);
    const tient = (p?: Puppet) => !!p && (p.anim === 'ramasse' ? p.animTime > (p.kind === 'mere' ? 1.1 : .5) : p.anim in LACHER && p.animTime <= LACHER[p.anim as keyof typeof LACHER]);
    let vue = 0, avant: { x: number; z: number } | null = null, pire = 0, prises = 0;
    for (let i = 0; i < 40 * 60 && w.inEcho; i++) {
      r.step(1); const b = w.puppets.get('echo_balle'), m = w.puppets.get('echo_mere'), e = w.puppets.get('echo_enfant'), sol = !!b && b.alpha > .5, mains = [m, e].filter(tient).length;
      expect(mains + (sol ? 1 : 0), `image ${i}`).toBeLessThanOrEqual(1); if (sol) { vue++; if (avant) pire = Math.max(pire, Math.hypot(b.x - avant.x, b.z - avant.z)); avant = { x: b.x, z: b.z }; } else { if (avant && mains) { prises++; const p = tient(m) ? m! : e!; expect(Math.abs(attache(p, 'bout')!.x - avant.x), 'la main dessinée est sur la balle').toBeLessThan(1.5); expect(avant.z).toBe(0); } avant = null; }
    }
    expect(vue).toBeGreaterThan(200); expect(prises).toBe(3); expect(pire).toBeLessThan(4);
  });
});
