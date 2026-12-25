/** L'ALLURE DE LA LAMPE DE L'ÉPISODE 5. C'est le même homme dans les trois lieux : même pas, même main, même flamme. Chaque lieu n'ajoute que son chemin et sa portée. */
import type { RondeDef } from './api';

/** Il marche moins vite que le héros (70 px/s) : on peut le suivre, jamais le presser. `height` : la main d'un homme, bras le long du corps. */
export const ALLURE = { speed: 40, height: 20, intensity: .95 } as const satisfies Partial<RondeDef>;
/** Combien de temps il se penche sur quelqu'un, s. */
export const PENCHE = 2.4;
