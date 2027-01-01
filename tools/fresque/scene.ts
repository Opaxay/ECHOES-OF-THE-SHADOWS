import type { Toile } from './toile';
/** Un morceau qui bouge : ses poses, et combien il en passe par seconde. `pose` : 0..1 le long de la boucle, ou du geste. */
export interface Partie { nom: string; poses: number; ips: number; /** ne se joue qu'au départ : 'geste' ; sinon en boucle */ geste?: boolean; dessine: (t: Toile, pose: number) => void }
export interface ScenePeinte { nom: string; fond: (t: Toile) => void; parties: Partie[] }
