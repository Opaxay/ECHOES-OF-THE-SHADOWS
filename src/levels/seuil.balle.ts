/**
 * LA BALLE, PRÈS DE L'ÂTRE. Légère, elle rebondit de main en main (seuil.echos.ts en fait la scène).
 * Elle la lui envoie sans le regarder, il croit qu'elle joue, il la lui rend, et la deuxième fois c'est trop fort.
 */
import type { Puppet, SfxId } from '../core/types';
import { CONTACT } from '../puppets/index';
import type { Script, World } from './api';
import type { Balle } from './balle';
import { jusqua } from './puits.echos';
import { joue } from './seuil.echos';

const PAS = 1 / 60;
interface Outils { w: World; m: Puppet; e: Puppet; b: Balle; son(id: SfxId, x: number, gain?: number, rate?: number, delay?: number): void; ramasse(p: Puppet): Script }
export interface Partie { /** d'elle à lui */ va(): Script; /** de lui à elle */ revient(): Script; /** la fois de trop : rend la main quand elle a disparu */ trop(): Script }

/** jusqu'à la dernière image avant `t` : ce qui suit se verra à l'instant `t` du geste */
const avant = function* (p: Puppet, t: number): Script { while (p.animTime + PAS <= t) yield 0; };
/** il ne la quitte pas des yeux tant que `tant` */
const oeil = function* (p: Puppet, b: Balle, tant: () => boolean): Script { while (tant()) { p.lookAt = { x: b.x, z: b.z + 3 }; yield 0; } p.lookAt = undefined; };

/** Elle est légère, et tout le monde la regarde en l'air. */
export function partie({ w, m, e, b, son, ramasse }: Outils): Partie {
  const SAUTE = .64, VOL = 95, LANCE = .62, CLAQUE = .69;
  let guette = true;
  return {
    *va() {
      w.run((function* (): Script { yield 1.7; e.lookAt = undefined; joue(e, 'suit_balle'); })()); yield* ramasse(m); joue(m, 'fait_sauter'); w.run((function* (): Script { yield* jusqua(m); joue(m, 'debout'); })());
      yield* jusqua(m, 'elan'); son('step_cloth', m.x, .7, 1.4); yield* avant(m, SAUTE); { const { x, z } = b.ou(); b.lache(b.elan(x, z, 62, e.x + 12.8, VOL), 62); }
      w.run(oeil(e, b, () => guette)); w.run(oeil(m, b, () => guette)); joue(e, 'guette_rebond'); yield VOL * PAS; guette = false; b.prend(e); joue(e, 'cueille_balle'); son('step_cloth', e.x, .6, 1.4);
    },
    *revient() {
      yield* jusqua(e, 'rit'); son('child_laugh', e.x, .9); m.lookAt = { x: e.x, z: 26 }; yield* jusqua(e); joue(e, 'lance_haut'); yield .4; son('step_cloth', e.x, .6, 1.5); yield* avant(e, LANCE); const { x, z } = b.ou(); b.lache(b.elan(x, z, 78, m.x - CONTACT.ramasseMere), 78);
      guette = true; w.run(oeil(e, b, () => guette)); w.run((function* (): Script { yield* jusqua(e, 'rit'); son('child_laugh', e.x, .7, 1.05); yield* jusqua(e); joue(e, 'suit_balle'); })());
    },
    *trop() {
      joue(m, 'claque_balle'); yield* jusqua(m, 'elan'); son('step_cloth', m.x, 1.1, 1.15); yield* avant(m, CLAQUE); b.lache(-116, -156); son('mother_breath', m.x, .8, 1.15);
      yield () => b.x < 396; joue(e, 'saute_balle'); yield () => b.x < 326 || b.posee; guette = false; b.cache(); son('splash', 309, .16, .8, 1);
    },
  };
}
