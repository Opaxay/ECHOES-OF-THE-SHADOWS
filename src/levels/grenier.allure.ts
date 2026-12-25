/** L'ALLURE DE LA LAMPE DE L'ÉPISODE 5. C'est le même homme dans les trois lieux : même pas, même main, même flamme. Chaque lieu n'ajoute que son chemin et sa portée. */
import type { Ronde, RondeDef, Script, World } from './api';
import { pendant } from './seuil.echos';

/** Il marche moins vite que le héros (70 px/s) : on peut le suivre, jamais le presser. `height` : la main d'un homme, bras le long du corps. */
export const ALLURE = { speed: 40, height: 20, intensity: .95 } as const satisfies Partial<RondeDef>;
/** Combien de temps il se penche sur quelqu'un, s. */
export const PENCHE = 2.4;
/** Ce que dure la réponse quand on touche sa flamme, s. */
export const FLAMME = 1.5;
const doux = (v: number) => v * v * (3 - 2 * v);
/** On a mis la main dans la flamme. Il n'y a personne : elle s'arrête quand même et se penche sur nous, puis reprend son chemin si `repart` le veut bien. */
export function* pencher(w: World, r: Ronde, d: RondeDef, repart: () => boolean): Script {
  const h = d.height ?? ALLURE.height, l = d.radius ?? 250, plie = (k: number) => { d.height = h * (1 - .55 * k); d.radius = l * (1 - .3 * k); };
  r.halted = true; w.audio.hush?.({ depth: .7, fade: .3 }); yield* pendant(.5, k => { plie(doux(k)); }); yield FLAMME - .8;
  w.audio.hush?.(null, 1.4); yield* pendant(.5, k => { plie(1 - doux(k)); }); if (repart()) r.halted = false; yield 1;
}
