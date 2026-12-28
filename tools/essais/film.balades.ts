/**
 * Ce que le robot des solutions sauterait et qu'un joueur fait : flâner en arrivant, réveiller les souvenirs qu'il croise, regarder ce qu'on lui montre.
 * Ne sert qu'au film (film.page.ts). `ecart` : les souvenirs qu'on ne trouve pas sur son chemin, filmés à part.
 */
import type { ItemId } from '../../src/core/types';

/** va x y | attend s | leve s (la lanterne) | sonne (et regarde jusqu'au bout) | reprend (la lanterne) | ramasse (tout ce qui se prend, et range) */
export type Pas = readonly ['va' | 'attend' | 'leve' | 'sonne' | 'reprend' | 'ramasse', number?, number?];
export interface Tour {
  sac?: ItemId[]; flags?: Record<string, number>; balade?: readonly Pas[]; ecart?: readonly (readonly Pas[])[];
  /** le moment où l'on en est ; à chaque moment neuf, on s'arrête : `arrets[moment]`, sinon `arrets['*']` */
  etape?(w: any): string; arrets?: Record<string, readonly Pas[]>; // eslint-disable-line -- le monde du jeu construit
  /** s d'arrêt après chaque prise ou pose (0,6) ; 0 là où la solution est à la seconde */ pause?: number;
  /** combien de fois plus d'images qu'ailleurs, là où tout se joue en peu de temps */ serre?: number;
  /** pour LISEZMOI : ce qui est obligatoire, et ce qui ne l'est pas */ note?: string;
}

export const BALADES: Record<string, Tour> = {
  coulisses: {
    balade: [['va', 150, 332], ['attend', 1.2], ['va', 214, 334], ['leve', 2], ['attend', 1], ['sonne'], ['va', 420, 326], ['leve', 1.6], ['va', 640, 332], ['leve', 2], ['attend', 1], ['va', 706, 322], ['sonne'], ['va', 836, 296], ['leve', 1.6], ['attend', .8]],
  },
  salle: {
    balade: [['va', 130, 316], ['attend', 1], ['va', 300, 300], ['leve', 1.8], ['attend', 1], ['va', 420, 270], ['leve', 1.6]],
    etape: w => String(w.flags.sl_etape ?? 0), arrets: { '*': [['va', 240, 306], ['attend', 6]], 0: [], 4: [['va', 240, 306], ['attend', 3], ['ramasse'], ['va', 214, 300], ['attend', 1]], 9: [['va', 122, 330], ['attend', 1.5]] },
  },
  dessous: {
    pause: 2, serre: 1.7, balade: [['va', 110, 214], ['leve', 1.8], ['va', 262, 222], ['leve', 1.8], ['attend', .8]],
    etape: w => w.checkpointId, arrets: { pont: [['reprend'], ['va', 340, 214], ['attend', 1], ['va', 500, 212], ['leve', 1.8], ['va', 790, 214], ['leve', 1.8], ['attend', 1]], porte: [['attend', 1.5]] },
  },
};
