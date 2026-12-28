/** UN CHAPITRE CHOISI AU TITRE. Pris au début, son passage se joue d'abord, comme quand on y arrive par le chapitre d'avant ; repris en route, on retrouve sa place sans détour. */
import type { SaveData } from '../core/types';
import type { Progress } from '../world/index';
import { chapitre } from '../world/save';
import { livreDe } from './livre.depart';

/** `reprise` : là où on l'avait laissé ; null, c'est le passage puis le premier lieu, avec ce qu'on portait en y arrivant. */
export function ouverture(n: number, enRoute = false): { reprise: SaveData } | { reprise: null; avec: Progress } {
  const ici = enRoute ? chapitre(n, 'ici') : null; if (ici) return { reprise: ici };
  return { reprise: null, avec: chapitre(n, 'depart') ?? { bag: [], grace: 0, flags: {}, journal: livreDe(n), playSeconds: 0 } };
}
