/**
 * QUELLE MUSIQUE POUR QUEL MOMENT. Seul fichier à modifier pour changer les musiques du jeu.
 *
 * Pour essayer un morceau : déposer le mp3 dans public/audio/music/, changer `file`, recharger. `labs/audio.html` permet de l'écouter en situation.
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
  /** temps fort régulier : période et instant du premier (s). Le coeur du danger se cale dessus. À omettre si le tempo flotte */
  pulse?: { every: number; at: number };
  /** lecture en flux (fichiers longs) : arrivé à `to`, on repart de `from` en fondu sur `fade` secondes ; le fichier doit durer au moins to + fade */
  from?: number; to?: number; fade?: number;
  /** boucle parfaite, au sample près : durée exacte de la boucle en secondes (morceau chargé en mémoire, moins de 2 min) */
  exact?: number;
  /** cette musique appartient au souvenir : l'écho ne l'étouffe pas */
  past?: boolean;
}

const legacy = (name: string) => `audio/legacy/${name}.mp3`;

export const TRACKS: Record<Exclude<MusicId, 'silence'>, Track | null> = {
  menu: { file: legacy('menu'), gain: -11, root: 0, from: 3.073, to: 130.573, fade: 5 },
  puits: { file: legacy('in_game'), gain: -10, root: 0, from: 1.2, to: 652, fade: 8 },
  lavoir: { file: legacy('dongeon'), gain: -9.5, root: 4, pulse: { every: 1.5788, at: .37 }, from: 1.949, to: 117.2, fade: 4 },
  maison: { file: legacy('mort'), gain: -11, root: -1, from: .4, to: 140, fade: 6 },
  theatre: null,
  /** jouée aussi, d'elle-même, en couche de poursuite quand la tension culmine */
  veilleur: { file: legacy('boss'), gain: -7.5, root: -5, from: 4.61, to: 68.78, fade: 2 },
  echo: null,
  ciel: { file: legacy('menu'), gain: -11, root: 0, from: 3.073, to: 130.573, fade: 5 },
};
