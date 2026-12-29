/**
 * LES GESTES À DEUX. `duo(homme, enfant, 'prend_main')` les place, les tourne l'un vers l'autre et lance leurs deux gestes ensemble.
 * Ensuite on ne bouge plus que l'homme : l'enfant le suit, et les points de contact (mains, tête, épaules) sont recalculés à l'image même où on les peint.
 * `seul(enfant)` défait le lien : il reste où il est.
 */
import type { Puppet } from '../core/types';
import type { P } from './squelette';

export interface Accord {
  /** geste de chacun */
  a: string; b: string;
  /** place de l'enfant devant l'homme, px, selon leurs deux échelles */
  ecart: (ea: number, eb: number) => number;
  /** -1 : face à face, 1 : dans le même sens */
  sens: 1 | -1;
  /** les pas de l'enfant se règlent sur ceux de l'homme */
  pas?: boolean;
  /** s'il n'y est pas déjà, l'enfant prend son geste à cet instant-là */
  depuis?: number;
  /** l'enfant se peint derrière l'homme */
  derriere?: boolean;
  /** ... mais seulement à partir de cet instant de son geste : avant, on le hisse, et il est devant */
  devant?: number;
  /** jour laissé entre eux, 0..255 */
  fil?: number;
  /** durée du rattrapage quand il n'était pas exactement à sa place */
  glisse?: number;
  /** l'homme se retourne : l'enfant lui passe devant en trottant et reprend sa main de l'autre côté */
  passe?: boolean;
}
const cote = (a: number, b: number) => (ea: number, eb: number) => a * ea + b * eb;

export const DUOS = {
  // il ne tend rien, il ne bouge plus ; c'est l'enfant qui vient
  prend_main: { a: 'recoit_main', b: 'prend_main', ecart: cote(10, 11), sens: -1 },
  // il se relève sans lâcher la main, et l'enfant se met à côté de lui
  se_releve_main: { a: 'se_releve_main', b: 'debout_main', ecart: cote(5.6, 9.8), sens: 1, glisse: 1.3 },
  debout_main: { a: 'debout_main', b: 'debout_main', ecart: cote(5.6, 9.8), sens: 1, glisse: 0.9, passe: true },
  marche_main: { a: 'marche_main', b: 'marche_papa', ecart: cote(5.6, 9.8), sens: 1, pas: true, glisse: 0.9, passe: true },
  // au matin, un homme et un enfant, à bout de bras
  matin: { a: 'tient_la_main', b: 'tient_la_main', ecart: cote(10, 9.4), sens: -1, glisse: 0.6 },
  saute_au_cou: { a: 'recoit_saut', b: 'saute_au_cou', ecart: cote(4, 6), sens: -1, glisse: 0.5 },
  // un genou à terre : le petit court, et il lui saute au cou sans quitter le sol de beaucoup
  saut_genou: { a: 'recoit_genou', b: 'saute_au_cou', ecart: cote(4, 6), sens: -1, glisse: 0.4 },
  // le petit nous montre, l'homme ôte son chapeau (`acteur`)
  merci_bras: { a: 'merci_bras', b: 'etreinte_signe', ecart: cote(4, 7), sens: -1, glisse: 0.5 },
  // il se penche jusqu'à ce que les petites chaussures touchent, et seulement là, il ouvre les bras
  repose_saut: { a: 'repose_saut', b: 'retombe_saut', ecart: cote(6, 9), sens: -1, glisse: 0.9 },
  // à bout de bras au-dessus de la capuche, puis derrière elle : on ne le perd jamais de vue. `hisse` part des bras, `epaules` part du sol
  hisse: { a: 'hisse', b: 'sur_epaules', ecart: cote(0, 0), sens: 1, derriere: true, devant: 1.2, fil: 235 },
  epaules: { a: 'epaules', b: 'sur_epaules', ecart: cote(0, 0), sens: 1, derriere: true, devant: 1.2, fil: 235 },
  epaules_marche: { a: 'epaules_marche', b: 'sur_epaules', ecart: cote(0, 0), sens: 1, depuis: 2.4, derriere: true, fil: 235 },
  epaules_court: { a: 'epaules_court', b: 'sur_epaules', ecart: cote(0, 0), sens: 1, depuis: 2.4, derriere: true, fil: 235 },
  pose_a_terre: { a: 'pose_a_terre', b: 'descend_epaules', ecart: cote(10, 0), sens: 1, derriere: true, fil: 235 },
  // toujours là-haut : un merci de la tête, un signe de la main (`acteur`)
  merci_epaules: { a: 'epaules_merci', b: 'juche_signe', ecart: cote(0, 0), sens: 1, derriere: true, fil: 235 },
  // le petit salue avec lui, à côté de lui, avec son chapeau à lui (`enfant.salue`)
  salut_deux: { a: 'salut_deux', b: 'salue', ecart: cote(13, 6), sens: 1, glisse: 0.6 },
  tourne_autour: { a: 'debout', b: 'tourne_autour', ecart: cote(0, 0), sens: 1 },
  // par terre, l'un devant l'autre : la tête n'a plus qu'à tomber
  assis: { a: 'assis', b: 's_assoit_contre', ecart: cote(4, 13), sens: -1, glisse: 0.9 },
  paupieres: { a: 'assis', b: 'paupieres', ecart: cote(4, 13), sens: -1 },
  dort: { a: 'assis_enfant', b: 'dort_genoux', ecart: cote(4, 13), sens: -1 },
  regard: { a: 'leve_les_yeux', b: 'dort_genoux', ecart: cote(4, 13), sens: -1, depuis: 8.6 },
  reveil: { a: 'assis', b: 'reveil_sourit', ecart: cote(4, 13), sens: -1 },
} satisfies Record<string, Accord>;
export type Duo = keyof typeof DUOS;
/** Les mêmes noms quand l'homme est l'Acteur : il est plus grand, son petit a un chapeau, et il ne l'a pas hissé du sol, il se lève avec lui. */
export const DUOS_ACTEUR: Partial<Record<Duo, Accord>> = {
  epaules: { a: 'epaules', b: 'juche', ecart: cote(0, 0), sens: 1, derriere: true, fil: 235 },
  epaules_marche: { a: 'epaules_marche', b: 'juche', ecart: cote(0, 0), sens: 1, depuis: 2.4, derriere: true, fil: 235 },
  pose_a_terre: { a: 'pose_a_terre', b: 'descend_juche', ecart: cote(18.4, 0), sens: 1, derriere: true, devant: 99, fil: 235 },
  saute_au_cou: { a: 'recoit_saut', b: 'etreinte', ecart: cote(4, 7), sens: -1, glisse: 0.5 },
  repose_saut: { a: 'repose_saut', b: 'retombe_etreinte', ecart: cote(10, 7), sens: -1, glisse: 0.9 },
};

/** celui qu'on suit, et ce qui reste de l'écart au départ */
export interface Lien2 { autre: Puppet; accord: Accord; mene: boolean; reste: number; t: number; /** le jour qu'il y avait entre eux au geste d'avant : il change en douceur */ fil: number; /** de quel côté regardait celui qui mène */ face: 1 | -1 }
export type Points = Record<string, P>;
