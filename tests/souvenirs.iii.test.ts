/** Les souvenirs du chapitre III, joués en entier dans une salle nue : personne ne saute, les pieds ne glissent pas, tout s'efface, et on peut en sortir n'importe quand. */
import { describe, expect, it } from 'vitest';
import type { Puppet } from '../src/core/types';
import type { EchoScene } from '../src/levels/api';
import { voeu } from '../src/levels/dortoir.echos';
import { encoche, veillee } from '../src/levels/fonderie.echos';
import { refus } from '../src/levels/lampes.echos';
import { peindre, visibles } from '../src/puppets/index';
import { play } from './world.kit';

const rien = () => {}, r = { feux: rien, musique: rien, silence: rien, couche: rien };
/** le souvenir, et ce qu'il dure en secondes */
const LISTE: [() => EchoScene, number, number][] = [[() => voeu(() => 90, rien), 60, 80], [() => veillee(r), 45, 60], [() => encoche(r), 8, 12], [() => refus(r), 25, 40]];
/** les pieds dans la liste des articulations, et la hauteur sous laquelle ils portent ; `NEZ` change de bord quand une tête passe de face */
const PIEDS = [10, 12], POSE = 2.2, NEZ = 4;

function ouvre(fait: () => EchoScene) {
  const s = fait(), k = play({ echoes: [{ ...s, at: { x: 100, y: 180 }, r: 90, plume: undefined, play: w => s.play(w) }] }); k.robot.ring(); expect(k.robot.until(() => k.world.inEcho, 2)).toBe(true); return k;
}

describe('les souvenirs du chapitre III', { timeout: 120_000 }, () => {
  for (const [fait, court, long] of LISTE) {
    const nom = fait().id;
    it(`${nom} : d'un bout à l'autre sans un saut, et il n'en reste rien`, () => {
      const { world: w, robot } = ouvre(fait), avant = new Map<string, { x: number; z: number; alpha: number; o: { x: number; z: number }[] }>(); let n = 0;
      for (; n < 100 * 60 && w.inEcho; n++) {
        robot.step(1); for (const [id, p] of w.puppets) {
          const o = visibles(p), a = avant.get(id), ici = `${id} ${p.anim} à ${(n / 60).toFixed(2)} s`;
          if (a && (p.alpha ?? 1) > .05 && a.alpha > .05 && p.kind !== 'lampe') {
            expect(Math.hypot(p.x - a.x, p.z - a.z), ici).toBeLessThan(2); o.forEach((q, i) => { if (i !== NEZ) expect(Math.hypot(q.x - a.o[i]!.x, q.z - a.o[i]!.z), `${ici}, articulation ${i}`).toBeLessThan(7); });
            if (p.kind === 'garcon' && p.anim.startsWith('marche')) expect(Math.min(...PIEDS.map(i => (o[i]!.z - p.z < POSE ? Math.abs(o[i]!.x - a.o[i]!.x) : 9))), `${ici}, pieds`).toBeLessThan(.6);
          }
          avant.set(id, { x: p.x, z: p.z, alpha: p.alpha ?? 1, o });
        }
      }
      expect(n / 60).toBeGreaterThan(court); expect(n / 60).toBeLessThan(long); robot.wait(3); expect(w.puppets.size).toBe(0); expect(w.extraSprites).toEqual([]); expect(w.camera.focus).toBeNull(); expect(w.player.frozen).toBe(false);
    });
    it(`${nom} : quitté en route, tout est rendu`, () => {
      const { world: w, robot } = ouvre(fait);
      for (const t of [.5, 3, 7, 14, 22, 31, 43, 58]) { if (!w.inEcho) { robot.ring(); robot.until(() => w.inEcho, 2); } robot.wait(t); if (!w.inEcho) break; robot.tap('cancel'); robot.wait(3.5); const ici = `quitté à ${t} s`; expect(w.puppets.size, ici).toBe(0); expect(w.extraSprites, ici).toEqual([]); expect(w.lights.filter(l => l.id !== 'fixe'), ici).toEqual([]); expect(w.camera.focus, ici).toBeNull(); }
    });
  }

  it('l\'encoche : la main se pose sur lui, et sa petite cloche arrive juste où la porte est marquée', () => {
    const { world: w, robot } = ouvre(() => encoche(r)), lui = () => w.puppets.get('encoche_petit') as Puppet; robot.wait(9);
    const buf = new Uint8ClampedArray(480 * 270 * 4), sol = 200; peindre({ cam: { x: 600, y: 0 }, puppets: [{ ...lui(), alpha: 1 }], screens: [{ id: 'porte', y: sol, x0: 0, x1: 1200, z0: 0, z1: 150 }], time: 0 }, buf);
    let haut = 0; for (let y = 0; y < sol && !haut; y++) for (let x = 0; x < 480; x++) if (buf[(y * 480 + x) * 4]! > 0) { haut = sol - y; break; }
    expect(haut).toBeGreaterThanOrEqual(46); expect(haut).toBeLessThanOrEqual(50);
  });
});
