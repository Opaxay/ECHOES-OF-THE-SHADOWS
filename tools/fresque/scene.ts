import type { Toile } from './toile';
/** Un morceau qui bouge : ses poses, et combien il en passe par seconde. `pose` : 0..1 le long de la boucle, ou du geste. */
export interface Partie { nom: string; poses: number; ips: number; /** ne se joue qu'au départ : 'geste' ; sinon en boucle */ geste?: boolean; dessine: (t: Toile, pose: number) => void }
export interface ScenePeinte { nom: string; fond: (t: Toile) => void; parties: Partie[]; /** où la boucle peut laisser la place au geste du départ : sa durée, s, puis à quels instants, et où le geste commence alors */ raccords?: { tour: number; a: [number, number][] }; /** ce que le geste du départ fait entendre : instant, s, et force */ chocs?: [number, number][] }
