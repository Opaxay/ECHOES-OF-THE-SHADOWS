/**
 * MIXAGE DES EFFETS. Les fichiers sont livrés à niveau connu (tools/audio/livrer.py) ; ici on dose, on place, on varie.
 * Un son sans fichier dans manifest.ts est simplement muet : déposer `<id>_<n>.mp3` puis lancer `python3 tools/audio/livrer.py manifeste`.
 */
import type { FloorMat, ItemId, PropId, SfxId } from '../core/types';

/**
 *  monde : situé dans le lieu, réverbéré, étouffé quand un souvenir passe
 *  passe : pareil, mais appartient au souvenir pendant un écho (il reste alors clair)
 *  devant : signe ou choc qui porte déjà son espace ; rien ne l'étouffe
 *  contre : situé comme « monde », mais la peur le laisse passer devant tout le reste
 *  menu : interface, sec
 */
export type Bus = 'monde' | 'passe' | 'devant' | 'contre' | 'menu';
export interface Mix {
  bus: Bus;
  /** dB */
  gain: number;
  /** variation de hauteur, en demi-tons de part et d'autre */
  vary?: number;
  /** voix simultanées au plus ; au-delà, la plus ancienne cède */
  poly?: number;
  /** part envoyée dans la réverbération du lieu, 1 = autant que le son direct */
  wet?: number;
  /** distance (px) où le son a perdu la moitié de sa force */
  reach?: number;
  /** le reste s'efface : dB, tenue et retour en s */
  duck?: { db: number; hold: number; back: number };
  /** 0..1 : à chaque coup, tout ce qui n'est pas lui se creuse un instant */
  creuse?: number;
  /** 0..1 : l'impact fait trembler la musique et les fonds, et son grave passe à travers les murs */
  quake?: number;
  /** rang : 0 décor (cède sa place, ne sort pas s'il y a mieux à entendre), 1 gestes (d'office), 2 avant-plan (le décor s'incline devant lui) */
  rank?: 0 | 1 | 2;
  /** prises tirées au sort quand le jeu ne choisit pas (`SfxOpts.takes`) ; sans elles, toutes. `recalled` : celles d'un souvenir */
  usual?: readonly number[]; recalled?: readonly number[];
}
const m = (bus: Bus, gain: number, o: Omit<Mix, 'bus' | 'gain'> = {}): Mix => ({ bus, gain, ...o });

export const BANK: Record<SfxId, Mix> = {
  // les pas sont le son le plus fréquent du jeu : assez bas pour qu'on les oublie
  step_stone: m('monde', -10, { vary: .7, poly: 2, wet: .2 }), step_wood: m('monde', -10, { vary: .6, poly: 2, wet: .2 }), step_dirt: m('monde', -9, { vary: .8, poly: 2, wet: .15 }),
  step_water: m('monde', -10, { vary: .8, poly: 2, wet: .25 }), step_cloth: m('monde', -8, { vary: .8, poly: 2, wet: .15 }), step_shadow: m('monde', -4, { poly: 3, wet: .6 }),
  lantern_light: m('monde', -3, { vary: .4, poly: 1, wet: .25 }), lantern_put: m('monde', -4, { vary: .5, poly: 1, wet: .3 }), lantern_take: m('monde', -6, { vary: .5, poly: 1, wet: .2 }), lantern_veil: m('monde', -7, { vary: .5, poly: 2, wet: .2 }),
  lantern_snuff: m('devant', 0, { poly: 1, rank: 2 }),
  bell: m('devant', -3, { poly: 2, rank: 2, duck: { db: -7, hold: 1.6, back: 4 } }), echo_in: m('devant', -4, { poly: 1, rank: 2, duck: { db: -9, hold: 2.5, back: 3 } }), echo_out: m('devant', -7, { poly: 1, rank: 2 }),
  item_take: m('monde', -4, { vary: .6, poly: 2, wet: .2 }), item_put: m('monde', -3, { vary: .6, poly: 2, wet: .3 }), item_rotate: m('monde', -8, { vary: .9, poly: 2, wet: .15 }), item_flip: m('monde', -5, { vary: .6, poly: 2, wet: .25 }), bag_full: m('monde', -4, { vary: .5, poly: 1, wet: .2 }),
  journal_open: m('menu', -3, { vary: .3, poly: 1 }), journal_page: m('menu', -3, { vary: .5, poly: 2 }), journal_sketch: m('menu', -3, { vary: .6, poly: 2 }),
  // l'ombre qui prend : ce que le joueur attend d'entendre, donc au-dessus de tout
  belief_rise: m('devant', -4, { poly: 1, rank: 2 }), belief_lock: m('devant', 0, { poly: 1, rank: 2, duck: { db: -8, hold: 2, back: 3 } }), belief_break: m('devant', -5, { vary: .3, poly: 1, rank: 2 }), shadow_solid: m('devant', -3, { poly: 1, rank: 2, duck: { db: -4, hold: .8, back: 1.5 } }),
  dog_whine: m('passe', 0, { vary: .4, poly: 1, wet: .35, reach: 200, rank: 2 }), dog_bark: m('passe', -1, { vary: .5, poly: 1, wet: .45, reach: 260, rank: 2 }), dog_happy: m('passe', -2, { vary: .4, poly: 1, wet: .3, rank: 2 }), dog_growl: m('passe', -1, { vary: .4, poly: 1, wet: .3, rank: 2 }),
  child_laugh: m('passe', 2, { vary: .2, poly: 1, wet: .5, reach: 240, rank: 2 }), child_cough: m('passe', 1, { vary: .3, poly: 1, wet: .45, reach: 220, rank: 2 }), /* la musique se penche pour l'écouter, et reste baissée d'un sanglot à l'autre */ child_sob: m('passe', 3, { vary: .2, poly: 1, wet: .6, reach: 240, rank: 2, duck: { db: -6, hold: 2.4, back: 2 } }), child_call: m('passe', 2, { usual: [3], vary: .3, poly: 1, wet: .6, reach: 300, rank: 2 }),
  /* 1-2 tendres, comme on s'en souvient ; 3-4 inquiètes, comme elle est devenue ; 5-6 suppliantes, seulement si le jeu les demande */ mother_voice: m('passe', 3, { recalled: [1, 2], usual: [3, 4], vary: .2, poly: 1, wet: .5, reach: 240, rank: 2 }), /* sous la musique du souvenir, dans son ton : ni hasard de hauteur, ni force */ mother_hum: m('passe', -15, { poly: 1, wet: .5, reach: 240 }), mother_sob: m('passe', 0, { vary: .2, poly: 1, wet: .45, reach: 240, rank: 2 }), mother_breath: m('passe', -2, { vary: .3, poly: 1, wet: .3, reach: 220, rank: 2 }), mother_scream: m('passe', 2, { usual: [1], poly: 1, rank: 2, wet: .7, reach: 600, duck: { db: -14, hold: 1.8, back: 4 } }),
  dying_murmur: m('passe', 1, { usual: [2, 3, 4], vary: .6, poly: 1, wet: .5, reach: 200, rank: 2 }), dying_terror: m('passe', 0, { vary: .3, poly: 2, wet: .6, reach: 380, rank: 2 }), dying_relief: m('passe', 0, { vary: .3, poly: 2, wet: .5, reach: 240, rank: 2 }),
  knock: m('passe', -2, { vary: .35, poly: 3, wet: .35, reach: 260, rank: 2 }),
  // loin, on le devine ; à vingt pas, on ne doit plus entendre que lui
  watcher_step: m('monde', -5, { vary: .3, poly: 2, wet: .25, reach: 130, quake: .3 }), watcher_toll: m('monde', -1, { vary: .15, poly: 1, wet: .6, reach: 420, rank: 2 }), watcher_alert: m('monde', 0, { vary: .3, poly: 1, wet: .45, reach: 420, rank: 2 }), watcher_slam: m('monde', -3, { vary: .3, poly: 1, wet: .1, reach: 420, quake: .85, rank: 2 }),
  // quelqu'un sous la cloche. Tel quel, sans hasard : il porte sa pièce et son plafond, et il est seul (voir `Voices.start`)
  capture_ecrase: m('devant', 1.5, { poly: 1, rank: 2 }),
  crow: m('monde', -3, { vary: .5, poly: 1, wet: .7, reach: 420, rank: 2 }), crow_wings: m('monde', -7, { vary: .8, poly: 1, wet: .3, reach: 220 }),
  splash: m('monde', -2, { vary: .4, poly: 1, wet: .45, reach: 300 }), drip: m('monde', -8, { vary: 2.2, poly: 2, wet: .9 }),
  // la peur (src/world/peur.ts) : le coeur de celui qui cherche, et son souffle
  coeur_bronze: m('contre', 6.5, { poly: 2, reach: 320, rank: 1, creuse: .62 }), souffle_bronze: m('contre', 2, { vary: .5, poly: 2, reach: 260, rank: 1 }),
  wheel: m('passe', -3, { poly: 1, wet: .35, reach: 420, rank: 2 }), chain: m('passe', -3, { vary: .4, poly: 1, wet: .35, reach: 320, rank: 2 }), gate: m('passe', -3, { poly: 1, wet: .4, reach: 520, rank: 2 }), shutter: m('passe', -3, { vary: .3, poly: 1, wet: .3, reach: 300, rank: 2 }), door_open: m('passe', -3, { poly: 1, wet: .35, reach: 420, rank: 2 }),
  brazier_light: m('monde', -3, { vary: .5, poly: 2, wet: .3, reach: 220 }), brazier_out: m('monde', -2, { vary: .4, poly: 2, wet: .35, reach: 260 }),
  choice_low: m('devant', -5, { poly: 1, rank: 2, duck: { db: -4, hold: 1.5, back: 5 } }), title_hit: m('devant', 0, { poly: 1, rank: 2, duck: { db: -24, hold: 3.5, back: 5 } }),
  // gestes du héros : dosages de départ
  lantern_raise: m('monde', -8, { vary: .5, poly: 1, wet: .2 }), lantern_lower: m('monde', -10, { vary: .5, poly: 1, wet: .2 }), bag_open: m('monde', -6, { vary: .5, poly: 1, wet: .15 }), bag_close: m('monde', -7, { vary: .5, poly: 1, wet: .15 }), journal_close: m('menu', -4, { vary: .4, poly: 1 }),
  touch: m('monde', -8, { vary: .8, poly: 2, wet: .25 }), grip: m('monde', -9, { vary: .8, poly: 2, wet: .2 }), kneel: m('monde', -6, { vary: .5, poly: 1, wet: .25 }), rise: m('monde', -7, { vary: .5, poly: 1, wet: .25 }), land: m('monde', -1, { vary: .4, poly: 2, wet: .5 }),
  item_refuse: m('monde', -6, { vary: .5, poly: 1, wet: .2 }), item_drop: m('monde', 0, { vary: .5, poly: 3, wet: .5 }),
  cape: m('monde', -10, { vary: 1.2, poly: 1, wet: .1, rank: 0 }), lantern_swing: m('monde', -12, { vary: .8, poly: 1, wet: .15, rank: 0 }),
  // épisode 2
  spoon: m('passe', -1, { vary: .2, poly: 1, wet: .4, reach: 200, rank: 2 }), bell_cracked: m('passe', -1, { poly: 1, wet: .6, reach: 380, rank: 2 }), knock_loud: m('passe', 0, { vary: .2, poly: 2, wet: .4, reach: 300, rank: 2 }),
  sheet_on: m('monde', -4, { vary: .5, poly: 1, wet: .2 }), sheet_off: m('monde', -5, { vary: .5, poly: 1, wet: .2 }), rope: m('monde', -6, { vary: .6, poly: 1, wet: .2, reach: 240 }), shutters: m('monde', -2, { vary: .2, poly: 1, wet: .45, reach: 520, rank: 2 }),
  shutter_open: m('monde', -4, { vary: .4, poly: 2, wet: .4, reach: 320 }), blow_out: m('passe', -2, { vary: .3, poly: 1, wet: .35, reach: 300, rank: 2 }), beam: m('monde', -2, { vary: .3, poly: 1, wet: .4, reach: 340 }), vane: m('monde', -8, { vary: .8, poly: 1, wet: .3, reach: 200 }),
  pebbles: m('monde', -8, { vary: 1, poly: 1, wet: .2, rank: 0 }), gasp: m('passe', -3, { vary: .3, poly: 1, wet: .5, reach: 420, rank: 2 }),
  // old_voice : 1-2 attente, 3 surprise, 4 inquiète ; man_call : 1-2 appel, 3 content
  old_voice: m('passe', 2, { usual: [1, 2], vary: .2, poly: 1, wet: .45, reach: 260, rank: 2 }), old_joy: m('passe', 2, { vary: .2, poly: 1, wet: .45, reach: 300, rank: 2 }), man_call: m('passe', 1, { usual: [1, 2], vary: .2, poly: 1, wet: .5, reach: 420, rank: 2 }), washer_scream: m('passe', -3, { vary: .2, poly: 1, wet: .5, reach: 340, rank: 2 }),
  // sans variation de hauteur : c'est à ses deux notes qu'on le reconnaît. 1-2 joyeux, 3-4 derrière une porte, 5-6 tout bas, 7-8 dehors, tout près
  child_two: m('passe', 1, { usual: [1, 2], poly: 1, wet: .35, reach: 300, rank: 2 }),
  // l'étage (dosages de départ). boy_breath 1-3 retenu, 4 lâché ; sufferer_breath 1-2 qui coûte, 3-4 apaisé
  boy_breath: m('passe', 0, { usual: [1, 2, 3], vary: .3, poly: 1, wet: .25, reach: 200, rank: 2 }), boy_laugh: m('passe', 0, { vary: .2, poly: 1, wet: .3, reach: 240, rank: 2 }), boy_cry: m('passe', 0, { vary: .2, poly: 1, wet: .5, reach: 360, rank: 2 }),
  sufferer_breath: m('passe', 0, { usual: [1, 2], vary: .3, poly: 1, wet: .3, reach: 220, rank: 1 }), sufferer_moan: m('passe', 0, { vary: .3, poly: 1, wet: .4, reach: 280, rank: 2 }), sufferer_relief: m('passe', 0, { vary: .2, poly: 1, wet: .4, reach: 260, rank: 2 }),
  elder_cough: m('passe', -1, { vary: .3, poly: 1, wet: .35, reach: 300, rank: 2 }), elder_grunt: m('passe', 0, { vary: .2, poly: 1, wet: .3, reach: 240, rank: 2 }),
  breath_giant: m('monde', -1, { vary: .4, poly: 3, wet: .35, reach: 200 }),
  // le bronze. La cloche de l'heure porte d'un bout à l'autre de la nef sans jamais écraser qui est à côté
  helm_on: m('devant', -5, { vary: .3, poly: 1 }), helm_off: m('devant', -6, { vary: .3, poly: 1 }), ping: m('devant', -7, { vary: 1, poly: 2 }), hour: m('monde', -3, { poly: 2, wet: .3, reach: 1100 }), coals: m('monde', -8, { reach: 80 }),
  /* rien n'y varie : deux coups de même force, puis le lourd, toujours d'autant au-dessus */ forge: m('monde', -2, { usual: [1, 2, 3], poly: 2, wet: .45, reach: 760, rank: 2 }), bronze_push: m('passe', -2, { poly: 1, wet: .4, reach: 420, rank: 2 }), iron_bend: m('monde', -2, { usual: [3], vary: .3, poly: 1, wet: .4, reach: 320, rank: 2 }), lamp_tick: m('monde', -3, { usual: [1, 2, 3, 4, 5, 6], vary: 1.5, poly: 4, wet: .5, reach: 220 }),
  // le rond : ces sons sont seuls, rien ne les couvre. great_bell : 1 la plus cloche, 2 la plus ouverte, 3 du dedans ; une seule est chargée
  heart: m('devant', -1), sleep_breath: m('devant', 6, { reach: 160 }), bronze_slide: m('devant', 2, { poly: 1 }), great_bell: m('devant', 0, { usual: [3], poly: 1, rank: 2 }), breaths_out: m('devant', 0, { poly: 1 }), bells_down: m('devant', -1, { poly: 1 }), dawn_bird: m('devant', 0, { poly: 1 }),
  crumple: m('monde', 1, { poly: 1, wet: .25, reach: 260, rank: 2 }),
  ui_move: m('menu', -5, { vary: .8, poly: 3 }), ui_ok: m('menu', -5, { vary: .4, poly: 2 }), ui_back: m('menu', -5, { vary: .5, poly: 2 }),
  // des dizaines de traits à la suite, tout contre l'oreille : plus bas que tout le reste du carnet
  plume_trait: m('menu', -5, { vary: .9, poly: 2 }), plume_gratte: m('menu', -4, { vary: .8, poly: 2 }), plume_trempe: m('menu', -6, { vary: .8, poly: 1 }), plume_goutte: m('menu', -3, { vary: 1, poly: 1 }), plume_tombe: m('menu', -4, { vary: .4, poly: 1 }),
  page_dechire: m('menu', -2, { vary: .2, poly: 2 }), page_tourne: m('menu', -4, { vary: .5, poly: 2 }), livre_leve: m('menu', -4, { vary: .4, poly: 1 }),
  // une salle pleine n'est jamais plus forte que ce qui se joue devant elle
  applause: m('monde', -12, { reach: 420 }), applause_end: m('monde', -12, { vary: .3, poly: 1, wet: .25, reach: 420 }), clap: m('monde', -10, { vary: 1.4, poly: 4, rank: 0, wet: .4, reach: 260 }), audience: m('monde', -6, { reach: 420 }), audience_cough: m('monde', -4, { vary: .8, poly: 1, wet: .5, reach: 320 }),
  seat_up: m('monde', -2, { vary: 1.6, poly: 6, wet: .5, reach: 420 }), curtain_fall: m('monde', -2, { vary: .3, poly: 1, wet: .4, reach: 320 }), curtain_rise: m('monde', -4, { vary: .3, poly: 1, wet: .35, reach: 320 }), prompter_breath: m('monde', 3, { vary: .3, poly: 1, wet: .25, reach: 260, rank: 2 }),
  grelot: m('passe', -2, { usual: [1, 2, 3, 4], vary: .15, poly: 2, wet: .35, reach: 260, rank: 2 }), chapeau_roule: m('monde', 0, { poly: 1, wet: .3, reach: 300, rank: 2 }), souffle_manches: m('monde', 2, { vary: .3, poly: 1, wet: .3, reach: 280, rank: 2 }),
  air_conte: m('passe', -4, { usual: [1], recalled: [2], poly: 1, wet: .35, reach: 420, rank: 2 }), note_finale: m('devant', 2, { poly: 1, rank: 2 }),
  marteau: m('monde', -1, { vary: .3, poly: 4, wet: .4, reach: 300, rank: 2 }), plank_fall: m('monde', -1, { vary: 1, poly: 4, wet: .5, reach: 300, rank: 2 }), applause_below: m('monde', -1, { reach: 420 }),
  // l'autre côté des murs : aucune musique pour couvrir, tout y est posé bas
  rails_loin: m('monde', -2, { vary: .5, poly: 1, wet: .3, reach: 900, rank: 0 }), mille_volets: m('devant', -3, { poly: 1, rank: 2 }), grille_claque: m('monde', -1, { poly: 1, wet: .5, reach: 420, rank: 2 }), craie: m('devant', -2, { vary: 1, poly: 1, wet: .12 }), ombres_plongent: m('devant', -1, { vary: .4, poly: 2, rank: 2 }), mains_prises: m('monde', 0, { poly: 1, wet: .12, reach: 200, rank: 2 }), door_push: m('monde', 0, { vary: .4, poly: 1, wet: .2, reach: 220, rank: 2 }),
  // un pas de la masse : entendu de toute la plaine, jamais net
  chaines_tendues: m('monde', 1, { vary: .3, poly: 1, wet: .3, reach: 460, rank: 2 }), masse_glisse: m('monde', -1, { vary: .2, poly: 1, wet: .3, reach: 620, rank: 2 }), masse_arrete: m('monde', 2, { vary: .2, poly: 1, wet: .4, reach: 720, rank: 2 }), masse_retenue: m('monde', 0, { vary: .2, poly: 1, wet: .3, reach: 560, rank: 2 }), foule_pas: m('monde', 0, { vary: .3, poly: 1, wet: .25, reach: 420, rank: 1 }), foule_souffle: m('monde', 1, { vary: .2, poly: 1, wet: .3, reach: 460, rank: 2 }),
  // le soleil prévient sans couvrir les pas, qui disent où l'on est
  sun_pale: m('devant', -1), sun_fade: m('devant', -2, { vary: .4, poly: 1, rank: 2 }), sun_wake: m('devant', -5, { vary: .4, poly: 1 }),
  chiffon: m('monde', 0, { vary: 1, poly: 1, wet: .1, reach: 190 }), foule_ombres: m('devant', 0, { poly: 1, rank: 2 }),
};

/** Le corps du héros : ce que `keep: ['corps']` laisse entendre pendant un silence voulu. */
export const BODY: ReadonlySet<string> = new Set<SfxId | ExtraId>(['step_stone', 'step_water', 'step_wood', 'step_cloth', 'step_dirt', 'step_shadow', 'cape', 'lantern_swing', 'lantern_raise', 'lantern_lower', 'lantern_take', 'lantern_put', 'lantern_veil',
  'touch', 'grip', 'kneel', 'rise', 'land', 'item_take', 'item_put', 'item_rotate', 'item_flip', 'item_refuse', 'item_drop', 'bag_open', 'bag_close', 'bag_full', 'helm_on', 'helm_off', 'sur_bois', 'sur_tissu', 'sur_terre', 'sur_eau', 'pas_mouille']);

/** Ce qu'aucun silence voulu n'éteint, qu'il le nomme ou non : sa cloche est une touche, et une touche qui ne répond pas paraît cassée. */
export const TOUJOURS: ReadonlySet<string> = new Set<SfxId>(['bell']);

/** Sons semés par le moteur, sans identifiant de jeu. */
export const EXTRA = {
  // le battement du danger porte loin et traverse les murs : on doit pouvoir dire de quel côté il est
  battant: m('monde', -6, { vary: .1, poly: 3, wet: .3, reach: 300 }), battant_fort: m('monde', -4, { vary: .1, poly: 3, wet: .3, reach: 340 }),
  sur_bois: m('monde', -5, { vary: .8, poly: 2, wet: .4 }), sur_tissu: m('monde', -5, { vary: .8, poly: 2, wet: .2 }), sur_terre: m('monde', -5, { vary: .8, poly: 2, wet: .25 }), sur_eau: m('monde', -4, { vary: .8, poly: 2, wet: .5 }),
  // évènements des lieux (places.ts) : ils doivent se découvrir, pas s'annoncer
  fond_craque: m('monde', -5, { vary: 1.5, poly: 1, rank: 0, wet: .42 }), fond_gravats: m('monde', -4, { vary: 1.5, poly: 1, rank: 0, wet: .72, reach: 220 }),
  chainon: m('monde', -5, { vary: 1.2, poly: 1, rank: 0, wet: .66, reach: 220 }), poulie: m('monde', 1, { vary: 1, poly: 1, rank: 0, wet: .3, reach: 420 }), cuve: m('monde', 0, { vary: 1.5, poly: 1, rank: 0, wet: .54, reach: 200 }), vase: m('monde', 0, { vary: 2, poly: 1, rank: 0, wet: .36 }), balancier: m('monde', -3, { vary: .2, poly: 1, rank: 0, wet: .48, reach: 260 }),
  linge_lourd: m('monde', -2, { vary: 1.5, poly: 1, rank: 0, wet: .42, reach: 200 }), roue_bois: m('monde', -1, { vary: 1.2, poly: 1, rank: 0, wet: .42, reach: 200 }), bonde: m('monde', 0, { vary: 1.5, poly: 1, rank: 0, wet: .42, reach: 160 }), bronze_loin: m('monde', -2, { vary: .4, poly: 1, rank: 0, wet: .3, reach: 300 }), clapot_pierre: m('monde', -1, { vary: 1.5, poly: 1, rank: 0, wet: .48, reach: 170 }),
  poutre: m('monde', -1, { vary: 1.2, poly: 1, rank: 0, wet: .3, reach: 230 }), volet: m('monde', -2, { vary: .8, poly: 1, rank: 0, wet: .3, reach: 240 }), vrillette: m('monde', 0, { vary: .5, poly: 1, rank: 0, wet: .18, reach: 110 }), vaisselle: m('monde', 4, { vary: 1.5, poly: 1, rank: 0, wet: .24, reach: 130 }), suie: m('monde', 2, { vary: 1.2, poly: 1, rank: 0, wet: .24, reach: 150 }), papier_mobile: m('monde', 5, { vary: 1, poly: 1, rank: 0, wet: .18, reach: 110 }),
  planches: m('monde', 3, { vary: 1.2, poly: 1, rank: 0, wet: .24, reach: 260 }), lampions: m('monde', 2, { vary: 1.5, poly: 1, rank: 0, wet: .24, reach: 240 }), ruban: m('monde', 4, { vary: 1.5, poly: 1, rank: 0, wet: .12, reach: 150 }), pierre_travaille: m('monde', 2, { vary: 1, poly: 1, rank: 0, wet: .48, reach: 280 }), au_loin: m('monde', 2, { vary: .8, poly: 1, rank: 0, wet: .18, reach: 900 }),
  drap_claque: m('monde', 0, { vary: 1.5, poly: 1, rank: 0, wet: .24, reach: 220 }), corde_tendue: m('monde', -2, { vary: 1.2, poly: 1, rank: 0, wet: .24, reach: 170 }), tuile: m('monde', -2, { vary: 1.5, poly: 1, rank: 0, wet: .36, reach: 220 }), coque: m('monde', -1, { vary: 1, poly: 1, rank: 0, wet: .3, reach: 220 }),
  braise_tombe: m('monde', -3, { vary: 1.5, poly: 1, rank: 0, wet: .3, reach: 170 }), bronze_froid: m('monde', -1, { vary: .3, poly: 1, rank: 0, wet: .48, reach: 420 }), eteignoir: m('monde', -7, { vary: 2, poly: 1, rank: 0, wet: .42, reach: 170 }), poele_tic: m('monde', -5, { vary: 1.5, poly: 1, rank: 0, wet: .3, reach: 190 }),
  pas_mouille: m('monde', -11, { vary: 1, poly: 1, wet: .2, rank: 0 }),
} satisfies Record<string, Mix>;

export type ExtraId = keyof typeof EXTRA;

export type Matter = 'cuir' | 'bois' | 'metal' | 'terre' | 'tissu';
export const MATTER: Record<ItemId | PropId, Matter> = {
  balle: 'cuir', chaise: 'bois', cerfvolant: 'tissu', manteau: 'tissu', seau: 'metal', pot: 'terre', bois_cerf: 'bois', cage: 'metal', chandelier: 'metal', branche: 'bois',
  poupee: 'tissu', panier: 'bois', patere: 'bois', tas_puits: 'bois', tas_puits_avant: 'bois', brasero: 'metal', roue: 'bois', cruche: 'terre', bougie: 'cuir',
  drap: 'tissu', grand_manteau: 'tissu', manteau_linge: 'tissu', poisson_tole: 'metal', valet: 'bois', chapeau: 'tissu', echelle_toit: 'bois', barque: 'bois', tas_barque: 'bois', lampe_fenetre: 'metal', tas_niche: 'tissu',
  habit: 'tissu', cloche_petite: 'metal', chale: 'tissu', chariot: 'bois', ratelier: 'bois', grille: 'metal', grille_trou: 'metal', grille_tordue: 'metal', tas_lampiste: 'cuir', tas_fondeur: 'cuir',
  chapeau_plume: 'tissu', porte_habit: 'bois', porte_habit_tete_nue: 'bois', porte_habit_nu: 'bois', habits_tombes: 'tissu', souliers: 'cuir',
  mannequin: 'bois', mannequin_assis: 'bois', cerceau: 'bois', cape_theatre: 'tissu', perche: 'bois', lampe_rampe: 'metal', lampe_rampe_mi: 'metal', lampe_rampe_haut: 'metal', grand_cerfvolant: 'tissu', bobine: 'bois', veilleuse: 'metal', geant_bois: 'bois', ailes_bois: 'bois', maison_poupee: 'bois', maison_sans_enfant: 'bois', maison_ombre: 'bois', maison_murs: 'bois',
  manteau_1: 'tissu', manteau_2: 'tissu', manteau_3: 'tissu', manteau_4: 'tissu', manteau_5: 'tissu', manteau_6: 'tissu', pot_penche: 'terre', pot_1: 'terre', pot_2: 'terre', pot_3: 'terre', pot_4: 'terre', pot_5: 'terre', pot_6: 'terre', pot_7: 'terre',
};
/** gestes déclinés par matière, et matière supposée quand le jeu ne la dit pas */
export const BY_MATTER: Partial<Record<SfxId, Matter>> = { item_take: 'cuir', item_put: 'bois', item_rotate: 'bois', item_flip: 'bois', item_drop: 'metal' };
/** Ce que la surface change à un choc : une seconde couche, et l'aigu qu'elle absorbe (Hz). Les sons sont enregistrés sur la pierre, qui n'ajoute donc rien. */
export const SURFACE: Partial<Record<FloorMat, { layer: ExtraId; gain: number; cutoff?: number }>> = {
  wood: { layer: 'sur_bois', gain: .9 }, cloth: { layer: 'sur_tissu', gain: 1, cutoff: 1500 }, dirt: { layer: 'sur_terre', gain: .9, cutoff: 2600 }, water: { layer: 'sur_eau', gain: 1, cutoff: 1900 }, shadow: { layer: 'sur_tissu', gain: .7, cutoff: 1100 },
};
export const LANDS: ReadonlySet<string> = new Set<SfxId>(['item_put', 'item_drop', 'item_flip', 'lantern_put', 'land', 'kneel']);
