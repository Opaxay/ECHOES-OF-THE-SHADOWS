import type { Toile } from './toile';
/** Poses par seconde : toujours un diviseur de 60, sinon l'écran en montre certaines plus longtemps que d'autres, et l'oeil le voit. */
export type Cadence = 15 | 30 | 60;
/** Un morceau qui bouge. `duree` : secondes, un nombre entier de poses ; nulle : il ne bouge pas. `dessine` le peint à l'instant `s`. */
export interface Partie { nom: string; duree: number; /** 60 par défaut */ ips?: Cadence; /** ne se joue qu'au départ : 'geste' ; sinon en boucle */ geste?: boolean; /** le geste du départ prend sa place */ cede?: boolean; dessine: (t: Toile, s: number) => void }
export interface ScenePeinte { nom: string; fond: (t: Toile) => void; parties: Partie[]; /** où la boucle peut laisser la place au geste du départ : sa durée, s, puis à quels instants, et où le geste commence alors */ raccords?: { tour: number; a: [number, number][]; /** en combien de temps elle y va, au plus, s (.4 par défaut) */ en?: number }; /** ce que le geste du départ fait entendre : instant, s, et force */ chocs?: [number, number][] }
