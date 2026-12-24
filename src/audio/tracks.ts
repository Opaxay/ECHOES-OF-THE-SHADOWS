/**
 * QUELLE MUSIQUE POUR QUEL MOMENT. Seul fichier à modifier pour changer les musiques du jeu.
 *
 * Tous les morceaux sont composés pour le jeu (tools/music/) et réglés dans PROPOSITIONS ; TRACKS dit lequel joue où.
 * Pour changer, une ligne suffit, par exemple `menu: PROPOSITIONS.ciel`. `labs/audio.html` permet de l'écouter en situation.
 * `null` = pas de morceau propre : la musique du lieu continue (l'écho l'étouffe et la désaccorde tout seul).
 */
import type { MusicId } from '../core/types';

export interface Track {
  /** chemin depuis public/ */
  file: string;
  /** correction de niveau en dB, pour que tous les morceaux arrivent autour de -25 LUFS sous les effets */
  gain: number;
  /** tonique en demi-tons au-dessus de Do (-5..6) : accorde le grave et les cordes du danger */
  root?: number;
  /** le battement du danger se cale dessus. Tempo régulier : durée d'une mesure et instant de la première (s). Tempo qui respire : quelques repères [temps, seconde], le reste s'en déduit */
  pulse?: { every: number; at: number; /** en combien la mesure se partage sans boiter */ split: readonly number[] } | { beats: readonly (readonly [number, number])[] };
  /**
   * boucle parfaite, au sample près : durée exacte de la boucle en secondes (morceau décodé en mémoire, 21 Mo la minute : rester sous 4 min). Sans elle, le fichier boucle d'un bout à l'autre.
   * Un navigateur qui ne sait pas décoder l'ogg prend le mp3 du même nom : `tools/audio/livrer.py replis` le fabrique.
   */
  exact?: number;
  /** part de l'écart entre passages forts et presque-vides à retirer au mixage (0..1), pour qu'une poussée n'écrase pas les gestes */
  even?: number;
  /** cette musique appartient au souvenir : l'écho ne l'étouffe pas */
  past?: boolean;
}

const music = (name: string) => `audio/music/${name}.ogg`;

/** Morceaux composés pour le jeu (tools/music/), niveaux ramenés vers -25 LUFS, prêts à passer dans TRACKS. */
export const PROPOSITIONS = {
  menu_v2: { file: music('menu'), gain: -9.2, root: 2, exact: 147.692308, pulse: { every: 3.076923, at: 0, split: [1, 2, 4] } },
  /** mesures de six croches ; une grande poussée de 101 à 133 s, puis presque rien */
  puits_v2: { file: music('puits'), gain: -9.1, even: 1 / 3, root: -1, exact: 225.882353, pulse: { every: 2.352941, at: 0, split: [1, 2, 3, 6] } },
  puits: { file: music('le_puits'), gain: -8.4, root: 2, exact: 59.694785, pulse: { beats: [[0, 0], [1, 1.124], [3, 3.275], [5, 5.479], [7, 7.63], [9, 9.888], [11, 12.113], [13, 14.429], [15, 16.654], [17, 18.911], [19, 21.046], [21, 23.218], [23, 25.322], [25, 27.515], [27, 29.661], [29, 31.878], [33, 36.127], [35, 38.143], [38, 41.23], [40, 43.393], [43, 46.784], [45, 49.158], [47, 51.469], [49, 53.845], [51, 56.137], [54, 59.695]] } },
  maison: { file: music('la_ville_figee'), gain: -9.5, root: 2, exact: 64.839819, pulse: { beats: [[0, 0], [1, .941], [5, 4.582], [8, 7.262], [11, 9.958], [13, 11.789], [17, 15.373], [23, 20.624], [27, 24.184], [29, 25.995], [33, 29.526], [37, 32.937], [40, 35.461], [43, 38.018], [46, 40.629], [50, 44.083], [55, 48.39], [59, 51.973], [63, 55.712], [67, 59.535], [68, 60.538], [70, 62.615], [71, 63.697], [72, 64.84]] } },
  theatre: { file: music('theatre_d_ombres'), gain: -9, root: 4, exact: 63.152018, pulse: { beats: [[0, 0], [7, 4.713], [17, 11.402], [28, 18.673], [34, 22.634], [44, 29.188], [50, 33.115], [59, 38.971], [66, 43.55], [75, 49.406], [81, 53.389], [85, 56.079], [88, 58.129], [91, 60.224], [94, 62.408], [95, 63.152]] } },
  /** à -25 LUFS comme les autres ; en poursuite, TRACKS le remonte à -19 LUFS */
  veilleur: { file: music('les_veilleurs'), gain: -9.1, root: 5, exact: 58.565442 },
  echo: { file: music('echo_du_passe'), gain: -9, root: 5, exact: 64.516553, past: true },
  ciel: { file: music('premier_ciel'), gain: -9.9, root: 2, exact: 64.439025 },
} satisfies Record<string, Track>;

/** Provisoire. menu et puits sont les nouveaux morceaux, en cours d'écoute ; ceux du lavoir, de la maison et de la poursuite arrivent et prendront leur place. */
export const TRACKS: Record<Exclude<MusicId, 'silence'>, Track | null> = {
  menu: PROPOSITIONS.menu_v2,
  puits: PROPOSITIONS.puits_v2,
  lavoir: PROPOSITIONS.maison,
  maison: PROPOSITIONS.maison,
  theatre: PROPOSITIONS.theatre,
  /** jouée aussi, d'elle-même, en couche de poursuite quand la tension culmine : plus forte que les autres */
  veilleur: { ...PROPOSITIONS.veilleur, gain: -3.5 },
  echo: PROPOSITIONS.echo,
  ciel: PROPOSITIONS.ciel,
};
