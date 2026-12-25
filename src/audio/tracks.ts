/**
 * QUELLE MUSIQUE POUR QUEL MOMENT. Seul fichier à modifier pour changer les musiques du jeu.
 *
 * Tous les morceaux sont composés pour le jeu (tools/music/) et réglés dans PROPOSITIONS ; TRACKS dit lequel joue où.
 * Pour changer, une ligne suffit, par exemple `puits: PROPOSITIONS.puits_court`. `labs/audio.html` permet de l'écouter en situation.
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
  /** coup grave du morceau : baissé de `rest` dB sous `below` Hz, et presque effacé dès qu'un veilleur est éveillé, pour que ses pas et son battement soient les seuls coups sourds */
  thump?: { below: number; rest: number };
  /**
   * morceau à couplets : les phrases rangées bout à bout dans le fichier. Chacune commence à `at`, dure `len`, et sa résonance se prolonge dans le fichier jusqu'au `at` de la suivante :
   * on lance la phrase d'après pile à `len` sans couper la première. Un couplet répète ses phrases en rond tant qu'on ne demande pas le suivant.
   * `later` : accompagnement seul. Oubliée pendant les deux premiers tours du couplet, elle se glisse ensuite avant chaque phrase, pour ne pas lasser qui reste longtemps. À ranger en dernier.
   */
  phrases?: readonly { part: number; at: number; len: number; later?: boolean }[];
  /** ne se joue qu'une fois : part toujours de sa première seconde, même rappelée peu après, et ne tourne pas */
  once?: boolean;
  /** cette musique appartient au souvenir : l'écho ne l'étouffe pas */
  past?: boolean;
}

/** en ligne, mp3 pour tous : il boucle aussi bien et se lit partout */
const music = (name: string) => `audio/music/${name}.${import.meta.env?.VITE_PAQUETS ? 'mp3' : 'ogg'}`;

/** Morceaux composés pour le jeu (tools/music/), niveaux ramenés vers -25 LUFS, prêts à passer dans TRACKS. */
export const PROPOSITIONS = {
  menu: { file: music('menu'), gain: -9.2, root: 2, exact: 147.692308, pulse: { every: 3.076923, at: 0, split: [1, 2, 4] } },
  /** mesures de six croches ; une grande poussée de 101 à 133 s, puis presque rien */
  puits: { file: music('puits'), gain: -8.5, even: 1 / 3, root: -1, exact: 225.882353, pulse: { every: 2.352941, at: 0, split: [1, 2, 3, 6] } },
  /** un coup grave à chaque mesure, trop proche d'un pas de veilleur pour rester quand il y en a un */
  lavoir: { file: music('lavoir'), gain: -8.6, root: 1, exact: 131.5068, thump: { below: 210, rest: -5 }, pulse: { every: 3.28767, at: 0, split: [1, 2, 4] } },
  /** tempo souple : le danger y bat pour lui-même */
  maison: { file: music('maison'), gain: -9.3, root: 6, exact: 139.6602 },
  theatre: { file: music('theatre_d_ombres'), gain: -9, root: 4, exact: 63.152018, pulse: { beats: [[0, 0], [7, 4.713], [17, 11.402], [28, 18.673], [34, 22.634], [44, 29.188], [50, 33.115], [59, 38.971], [66, 43.55], [75, 49.406], [81, 53.389], [85, 56.079], [88, 58.129], [91, 60.224], [94, 62.408], [95, 63.152]] } },
  /** à -25 LUFS comme les autres ; TRACKS le remonte pour la poursuite */
  poursuite: { file: music('poursuite'), gain: -9.6, root: -3, exact: 84, pulse: { every: 2, at: 0, split: [1, 2, 4] } },
  echo: { file: music('echo_du_passe'), gain: -9, root: 5, exact: 64.516553, past: true },
  /** danse à trois temps qui s'interrompt ; deux passages larges, de 43 à 65 s et de 106 à 118 s */
  toits: { file: music('toits'), gain: -8.9, even: 1 / 4, root: 2, exact: 140.869565, pulse: { every: 1.956522, at: 0, split: [1, 3] } },
  /** on y reste longtemps : peu de notes, aucun coup */
  cour: { file: music('cour'), gain: -8.2, root: 5, exact: 194.285714, pulse: { every: 2.857143, at: 0, split: [1, 2, 6] } },
  /** le tambour s'allège dès qu'un veilleur est éveillé, pour ne pas passer pour ses pas */
  arche: { file: music('arche'), gain: -7, root: -3, exact: 145.454545, thump: { below: 210, rest: 0 }, pulse: { every: 3.636364, at: 0, split: [1, 2, 4] } },
  /** sans mesure, exprès : la cloche du lieu (mi3) sonne à son pas, la musique n'en suggère aucun. Plus basse que les autres, vers -28 LUFS */
  dortoir: { file: music('dortoir'), gain: -8.3, root: -3, exact: 211.3 },
  /** tempo à peine souple, aucun coup */
  fonderie: { file: music('fonderie'), gain: -8.3, root: -3, exact: 203.080172 },
  /** ralentit et se vide peu à peu ; vers -28 LUFS. Peut être coupée n'importe quand */
  lampes: { file: music('lampes'), gain: -7.5, root: 0, exact: 210.534498 },
  /** une boîte à musique qui ralentit et s'arrête, qu'on remonte ; tempo libre, trois courts silences voulus */
  coulisses: { file: music('coulisses'), gain: -5.7, root: 4, exact: 155.386009 },
  /** quatre couplets (0 à 3) de phrases d'une dizaine de secondes : `musicPart(n)` demande le suivant, qui entre à la fin de la phrase en cours. Le dernier s'interrompt exprès */
  salle: { file: music('salle'), gain: -5.8, root: 4, exact: 237.4, phrases: [{ part: 0, at: 0, len: 11 }, { part: 0, at: 12.8, len: 11 }, { part: 0, at: 25.6, len: 11 }, { part: 0, at: 38.4, len: 11 }, { part: 0, at: 51.2, len: 11 }, { part: 1, at: 64, len: 13 }, { part: 1, at: 78.8, len: 13 }, { part: 1, at: 93.6, len: 13 }, { part: 1, at: 108.4, len: 13 }, { part: 2, at: 123.2, len: 10.4 }, { part: 2, at: 135.4, len: 10.4 }, { part: 2, at: 147.6, len: 10.4 }, { part: 2, at: 159.8, len: 10.4 }, { part: 2, at: 172, len: 10.4 }, { part: 3, at: 184.2, len: 13.5 }, { part: 3, at: 199.5, len: 13.5 }, { part: 0, at: 214.8, len: 5.5, later: true }, { part: 1, at: 222.1, len: 6.5, later: true }, { part: 2, at: 230.4, len: 5.2, later: true }] },
  /** le troisième temps du bercement reste vide, exprès */
  dessous: { file: music('dessous'), gain: -5.8, root: 4, exact: 146.796757 },
  /** ronde à sept croches, un pas long et un pas court ; des voix passent d'une oreille à l'autre */
  grenier: { file: music('grenier'), gain: -5.8, root: 2, exact: 153.738118 },
  /** presque rien : vers -28 LUFS */
  atelier: { file: music('atelier'), gain: -5.6, root: 5, exact: 154.89678 },
  /** couplet 0 : l'élan, plein dès la première seconde, à couper net n'importe où. Couplet 1 (`musicPart(1)`) : le même air, patient, 5 dB plus bas, qui peut tourner longtemps */
  porte: { file: music('porte'), gain: -5, root: -3, exact: 124.4, phrases: [{ part: 0, at: 0, len: 8 }, { part: 0, at: 11.6, len: 8 }, { part: 0, at: 23.2, len: 8 }, { part: 0, at: 34.8, len: 8 }, { part: 1, at: 46.4, len: 12 }, { part: 1, at: 62, len: 12 }, { part: 1, at: 77.6, len: 12 }, { part: 1, at: 93.2, len: 12 }, { part: 1, at: 108.8, len: 12 }] },
  /** deux balancements d'archets, à gauche puis à droite, sans aucune attaque ; un choeur au loin. Trois vrais silences ; la dernière mesure est vide, exprès */
  route: { file: music('route'), gain: -5.5, root: 5, exact: 162.051474 },
  /** une mesure vaut deux pas de la masse (2,05 s chacun) : on tire, puis on souffle. Ni cloche, ni chaîne, ni tambour */
  attelage: { file: music('attelage'), gain: -5.6, root: -3, exact: 163.999977, pulse: { every: 4.1, at: 0, split: [1, 2, 4] } },
  /** 26 s, puis du silence. Tout y est réglé sur la seconde 11,5 */
  matin: { file: music('matin'), gain: -7, root: 2, exact: 38.743333, once: true },
  /** 95 s, puis du silence. L'image se cale sur la seconde 72,73 */
  generique: { file: music('generique'), gain: -5, root: 2, exact: 121.102426, once: true },
  ciel: { file: music('premier_ciel'), gain: -9.9, root: 2, exact: 64.439025 },
  // premières versions, gardées tant que le choix n'est pas fait
  puits_court: { file: music('le_puits'), gain: -8.4, root: 2, exact: 59.694785, pulse: { beats: [[0, 0], [1, 1.124], [3, 3.275], [5, 5.479], [7, 7.63], [9, 9.888], [11, 12.113], [13, 14.429], [15, 16.654], [17, 18.911], [19, 21.046], [21, 23.218], [23, 25.322], [25, 27.515], [27, 29.661], [29, 31.878], [33, 36.127], [35, 38.143], [38, 41.23], [40, 43.393], [43, 46.784], [45, 49.158], [47, 51.469], [49, 53.845], [51, 56.137], [54, 59.695]] } },
  ville: { file: music('la_ville_figee'), gain: -9.5, root: 2, exact: 64.839819, pulse: { beats: [[0, 0], [1, .941], [5, 4.582], [8, 7.262], [11, 9.958], [13, 11.789], [17, 15.373], [23, 20.624], [27, 24.184], [29, 25.995], [33, 29.526], [37, 32.937], [40, 35.461], [43, 38.018], [46, 40.629], [50, 44.083], [55, 48.39], [59, 51.973], [63, 55.712], [67, 59.535], [68, 60.538], [70, 62.615], [71, 63.697], [72, 64.84]] } },
  veilleurs: { file: music('les_veilleurs'), gain: -9.1, root: 5, exact: 58.565442 },
} satisfies Record<string, Track>;

/** Provisoire : le créateur n'a pas encore choisi. Après un changement, `python3 tools/audio/livrer.py replis` refait les mp3 de ceux qui jouent. */
export const TRACKS: Record<Exclude<MusicId, 'silence'>, Track | null> = {
  menu: PROPOSITIONS.menu,
  puits: PROPOSITIONS.puits,
  lavoir: PROPOSITIONS.lavoir,
  maison: PROPOSITIONS.maison,
  theatre: PROPOSITIONS.theatre,
  /** jouée aussi, d'elle-même, en couche de poursuite quand la tension culmine : 3 dB au-dessus des autres */
  veilleur: { ...PROPOSITIONS.poursuite, gain: -6.6 },
  echo: PROPOSITIONS.echo,
  ciel: PROPOSITIONS.ville,
  matin: PROPOSITIONS.matin,
  toits: PROPOSITIONS.toits,
  cour: PROPOSITIONS.cour,
  arche: PROPOSITIONS.arche,
  dortoir: PROPOSITIONS.dortoir,
  fonderie: PROPOSITIONS.fonderie,
  lampes: PROPOSITIONS.lampes,
  generique: PROPOSITIONS.generique,
  coulisses: PROPOSITIONS.coulisses,
  salle: PROPOSITIONS.salle,
  dessous: PROPOSITIONS.dessous,
  grenier: PROPOSITIONS.grenier,
  atelier: PROPOSITIONS.atelier,
  porte: PROPOSITIONS.porte,
  route: PROPOSITIONS.route,
  attelage: PROPOSITIONS.attelage,
};
