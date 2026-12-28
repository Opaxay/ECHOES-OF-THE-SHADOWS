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
  puits: {
    etape: w => w.flags.echo_balle ? 'suite' : 'debut', arrets: { suite: [['va', 566, 262], ['sonne'], ['attend', .5]] },
    note: 'Obligatoire : aucun (« balle » est dans la suite, le mur est gravé juste à côté de l’arrivée). « echelle » est sur le chemin : dans la suite aussi.',
  },
  lavoir: {
    balade: [['attend', 1]], ecart: [[['va', 380, 246], ['sonne']]],
    note: '« lavoir_soif » est sur le chemin : dans la suite. « lavoir_eteigneur » : à l’écart, sous la ronde.',
  },
  seuil: {
    balade: [['reprend'], ['va', 398, 262], ['sonne'], ['va', 700, 200], ['sonne']], ecart: [[['reprend'], ['va', 130, 190], ['sonne']], [['va', 480, 196], ['sonne']]],
    note: 'Aucun n’est obligatoire. La table et la porte (E1, E4) : dans la suite. Le lit et l’âtre (E2, E3) : à l’écart, seulement pour tenir le rappel court ; un joueur curieux les voit tous les quatre.',
  },
  toits: { balade: [['va', 172, 342], ['leve', 1.4], ['sonne']], note: 'Aucun souvenir obligatoire. « toits_rue » est à deux pas de l’arrivée : dans la suite.' },
  cour: { note: 'Aucun souvenir obligatoire. Les deux de la cour se sonnent près du géant : pas filmés (le robot s’y fait prendre, ou le mur ne répond pas depuis le porche).' },
  arche: { balade: [['va', 838, 300], ['sonne']], note: 'Aucun souvenir obligatoire. « arche_dernier » est au pied des maisons du chemin : dans la suite.' },
  dortoir: { etape: w => w.checkpointId === 'casque' ? 'casque' : '', arrets: { casque: [['va', 134, 1122], ['sonne']] }, note: '« voeu » n’est pas obligatoire, mais il est au pied du lit où l’on se réveille : dans la suite.' },
  fonderie: { ecart: [[['va', 262, 194], ['sonne']]], note: '« encoche » : sur le chemin, dans la suite. « veillee » : près de l’arrivée mais dans la ronde, pas obligatoire : à l’écart.' },
  lampes: { ecart: [], note: '« refus » se sonne dans la petite chambre de l’est, facultatif : pas filmé.' },
  coulisses: {
    note: 'Aucun des deux n’est obligatoire, mais les deux murs gravés bordent le chemin : les deux sont dans la suite.',
    balade: [['va', 150, 332], ['attend', 1.2], ['va', 214, 334], ['leve', 2], ['attend', 1], ['sonne'], ['va', 420, 326], ['leve', 1.6], ['va', 640, 332], ['leve', 2], ['attend', 1], ['va', 706, 322], ['sonne'], ['va', 836, 296], ['leve', 1.6], ['attend', .8]],
  },
  salle: {
    note: '« dernier_soir » et « signe » : obligatoires, l’histoire attend qu’on sonne.',
    balade: [['va', 130, 316], ['attend', 1], ['va', 300, 300], ['leve', 1.8], ['attend', 1], ['va', 420, 270], ['leve', 1.6]],
    etape: w => String(w.flags.sl_etape ?? 0), arrets: { '*': [['va', 240, 306], ['attend', 6]], 0: [], 4: [['va', 240, 306], ['attend', 3], ['ramasse'], ['va', 214, 300], ['attend', 1]], 9: [['va', 122, 330], ['attend', 1.5]] },
  },
  dessous: {
    note: 'Pas de souvenir gravé ici. Obligatoire : la traversée, puis la petite maison. La fin filmée est la première des deux issues.',
    pause: 2, serre: 1.7, balade: [['va', 110, 214], ['leve', 1.8], ['va', 262, 222], ['leve', 1.8], ['attend', .8]],
    etape: w => w.checkpointId, arrets: { pont: [['reprend'], ['va', 340, 214], ['attend', 1], ['va', 500, 212], ['leve', 1.8], ['va', 790, 214], ['leve', 1.8], ['attend', 1]], porte: [['attend', 1.5]] },
  },
};
