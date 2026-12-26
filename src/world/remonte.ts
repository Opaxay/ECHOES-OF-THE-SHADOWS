/** L'ombre d'une chose avait quitté le mur (`auSol`) : elle y remonte comme de l'encre, du pied vers le haut, et ne compte à nouveau pour le jeu qu'une fois arrivée. */
import type { PlacedObject } from '../core/types';
import type { Script } from '../levels/api';

/** px : plus haut qu'aucun mur, coulures comprises */
const HAUT = 170, PAS = 1 / 60;
/** `de`, `a` : entre quelles hauteurs il y a quelque chose à voir, px ; `s` : ce qu'elle y met. Une chose qu'on rend, ou qu'on reprend, entre-temps, n'y est plus. */
export function* remonter(choses: readonly PlacedObject[], s = .8, de = 1, a = HAUT): Script {
  let l = choses.filter(o => o.auSol), h: number | null = null;
  for (let t = 0; t < s && l.length; t += PAS) { l = l.filter(o => h === null || o.auSol === h); h = Math.max(1, de + (a - de) * t / s); for (const o of l) o.auSol = h; yield 0; }
  for (const o of l) if (h === null || o.auSol === h) o.auSol = false;
}
