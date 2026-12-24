/**
 * MIXAGE DES EFFETS. Les fichiers sont livrés à niveau connu (tools/audio/livrer.py) ; ici on dose, on place, on varie.
 * Un son sans fichier dans manifest.ts est simplement muet : déposer `<id>_<n>.mp3` puis lancer `python3 tools/audio/livrer.py manifeste`.
 */
import type { FloorMat, ItemId, PropId, SfxId } from '../core/types';

/**
 *  monde : situé dans le lieu, réverbéré, étouffé quand un souvenir passe
 *  passe : pareil, mais appartient au souvenir pendant un écho (il reste alors clair)
 *  devant : signe ou choc qui porte déjà son espace ; rien ne l'étouffe
 *  menu : interface, sec
 */
export type Bus = 'monde' | 'passe' | 'devant' | 'menu';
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
  /** 0..1 : l'impact fait trembler la musique et les fonds, et son grave passe à travers les murs */
  quake?: number;
  /** prises tirées au sort quand le jeu ne choisit pas (`SfxOpts.takes`) ; sans elles, toutes. `recalled` : celles d'un souvenir */
  usual?: readonly number[]; recalled?: readonly number[];
}
const m = (bus: Bus, gain: number, o: Omit<Mix, 'bus' | 'gain'> = {}): Mix => ({ bus, gain, ...o });

export const BANK: Record<SfxId, Mix> = {
  step_stone: m('monde', -4, { vary: .7, poly: 4, wet: .34 }), step_wood: m('monde', -4, { vary: .6, poly: 4, wet: .3 }), step_dirt: m('monde', -4, { vary: .8, poly: 4, wet: .25 }),
  step_water: m('monde', -5, { vary: .8, poly: 4, wet: .4 }), step_cloth: m('monde', -4, { vary: .8, poly: 4, wet: .2 }), step_shadow: m('monde', -3, { poly: 5, wet: .7 }),
  lantern_light: m('monde', -2, { vary: .4, poly: 2, wet: .3 }), lantern_put: m('monde', -2, { vary: .5, poly: 2, wet: .4 }), lantern_take: m('monde', -4, { vary: .5, poly: 2, wet: .3 }), lantern_veil: m('monde', -4, { vary: .5, poly: 2, wet: .2 }),
  lantern_snuff: m('devant', 0, { poly: 1 }),
  bell: m('devant', -1, { poly: 3, duck: { db: -7, hold: 1.6, back: 4 } }), echo_in: m('devant', 0, { poly: 1, duck: { db: -9, hold: 2.5, back: 3 } }), echo_out: m('devant', -2, { poly: 1 }),
  item_take: m('monde', -3, { vary: .6, poly: 3, wet: .25 }), item_put: m('monde', -1, { vary: .6, poly: 4, wet: .4 }), item_rotate: m('monde', -3, { vary: .9, poly: 3, wet: .25 }), item_flip: m('monde', -2, { vary: .6, poly: 3, wet: .35 }), bag_full: m('monde', -2, { vary: .5, poly: 1, wet: .2 }),
  journal_open: m('menu', -3, { vary: .3, poly: 1 }), journal_page: m('menu', -3, { vary: .5, poly: 2 }), journal_sketch: m('menu', -3, { vary: .6, poly: 2 }),
  belief_rise: m('devant', -5, { poly: 1 }), belief_lock: m('devant', -1, { poly: 1, duck: { db: -8, hold: 2, back: 3 } }), belief_break: m('devant', -5, { vary: .3, poly: 2 }), shadow_solid: m('devant', -4, { poly: 1, duck: { db: -4, hold: .8, back: 1.5 } }),
  dog_whine: m('passe', -3, { vary: .4, poly: 2, wet: .5 }), dog_bark: m('passe', 0, { vary: .5, poly: 2, wet: .7, reach: 260 }), dog_happy: m('passe', -2, { vary: .4, poly: 2, wet: .5 }), dog_growl: m('passe', -2, { vary: .4, poly: 1, wet: .4 }),
  child_laugh: m('passe', -2, { vary: .2, poly: 2, wet: .8 }), child_cough: m('passe', -2, { vary: .3, poly: 2, wet: .7 }), child_call: m('passe', -2, { usual: [3], vary: .3, poly: 1, wet: .9, reach: 280 }),
  /* 1-2 tendres, comme on s'en souvient ; 3-4 inquiètes, comme elle est devenue ; 5-6 suppliantes, seulement si le jeu les demande */ mother_voice: m('passe', -2, { recalled: [1, 2], usual: [3, 4], vary: .2, poly: 1, wet: .7 }), mother_sob: m('passe', -2, { vary: .2, poly: 1, wet: .6 }), mother_breath: m('passe', -5, { vary: .3, poly: 1, wet: .4 }), mother_scream: m('passe', 3, { usual: [1], poly: 1, wet: .9, reach: 600, duck: { db: -14, hold: 1.8, back: 4 } }),
  dying_murmur: m('passe', -6, { usual: [2, 3, 4], vary: .6, poly: 3, wet: .8 }), dying_terror: m('passe', 0, { vary: .3, poly: 2, wet: 1, reach: 380 }), dying_relief: m('passe', -3, { vary: .3, poly: 2, wet: .8 }),
  knock: m('passe', 1, { vary: .35, poly: 4, wet: .55, reach: 260 }),
  watcher_step: m('monde', -5, { vary: .3, poly: 4, wet: .7, reach: 320, quake: .55 }), watcher_toll: m('monde', -3, { vary: .15, poly: 2, wet: 1, reach: 420 }), watcher_alert: m('monde', -2, { vary: .3, poly: 2, wet: .8, reach: 420 }), watcher_slam: m('monde', 3, { vary: .3, poly: 2, wet: .1, reach: 420, quake: .85 }),
  crow: m('monde', -4, { vary: .5, poly: 2, wet: 1, reach: 420 }), crow_wings: m('monde', -4, { vary: .8, poly: 3, wet: .5, reach: 260 }),
  splash: m('monde', 0, { vary: .4, poly: 2, wet: .7, reach: 300 }), drip: m('monde', -3, { vary: 2.2, poly: 5, wet: 1.2 }),
  wheel: m('passe', 1, { poly: 1, wet: .6, reach: 420 }), chain: m('passe', 0, { vary: .4, poly: 2, wet: .6, reach: 320 }), gate: m('passe', 1, { poly: 1, wet: .7, reach: 520 }), shutter: m('passe', 0, { vary: .3, poly: 2, wet: .5, reach: 300 }), door_open: m('passe', 0, { poly: 1, wet: .5, reach: 420 }),
  brazier_light: m('monde', -1, { vary: .5, poly: 3, wet: .5, reach: 220 }), brazier_out: m('monde', 0, { vary: .4, poly: 3, wet: .6, reach: 260 }),
  choice_low: m('devant', 0, { poly: 1, duck: { db: -10, hold: 2.5, back: 4 } }), title_hit: m('devant', 1, { poly: 1, duck: { db: -24, hold: 3.5, back: 5 } }),
  // gestes du héros : dosages de départ
  lantern_raise: m('monde', -5, { vary: .5, poly: 2, wet: .3 }), lantern_lower: m('monde', -7, { vary: .5, poly: 2, wet: .3 }), bag_open: m('monde', -6, { vary: .5, poly: 1, wet: .15 }), bag_close: m('monde', -7, { vary: .5, poly: 1, wet: .15 }), journal_close: m('menu', -4, { vary: .4, poly: 1 }),
  touch: m('monde', -8, { vary: .8, poly: 2, wet: .25 }), grip: m('monde', -5, { vary: .8, poly: 3, wet: .3 }), kneel: m('monde', -6, { vary: .5, poly: 1, wet: .25 }), rise: m('monde', -7, { vary: .5, poly: 1, wet: .25 }), land: m('monde', -1, { vary: .4, poly: 2, wet: .5 }),
  item_refuse: m('monde', -6, { vary: .5, poly: 1, wet: .2 }), item_drop: m('monde', 0, { vary: .5, poly: 3, wet: .5 }),
  cape: m('monde', -7, { vary: 1.2, poly: 3, wet: .15 }), lantern_swing: m('monde', -8, { vary: .8, poly: 2, wet: .2 }),
  ui_move: m('menu', -5, { vary: .8, poly: 3 }), ui_ok: m('menu', -5, { vary: .4, poly: 2 }), ui_back: m('menu', -5, { vary: .5, poly: 2 }),
};

/** Le corps du héros : ce que `keep: ['corps']` laisse entendre pendant un silence voulu. */
export const BODY: ReadonlySet<string> = new Set<SfxId | ExtraId>(['step_stone', 'step_water', 'step_wood', 'step_cloth', 'step_dirt', 'step_shadow', 'cape', 'lantern_swing', 'lantern_raise', 'lantern_lower', 'lantern_take', 'lantern_put', 'lantern_veil',
  'touch', 'grip', 'kneel', 'rise', 'land', 'item_take', 'item_put', 'item_rotate', 'item_flip', 'item_refuse', 'item_drop', 'bag_open', 'bag_close', 'bag_full', 'sur_bois', 'sur_tissu', 'sur_terre', 'sur_eau', 'pas_mouille']);

/** Sons semés par le moteur, sans identifiant de jeu. */
export const EXTRA = {
  // le battement du danger porte loin et traverse les murs : on doit pouvoir dire de quel côté il est
  battant: m('monde', -6, { vary: .1, poly: 3, wet: .3, reach: 300 }), battant_fort: m('monde', -4, { vary: .1, poly: 3, wet: .3, reach: 340 }),
  sur_bois: m('monde', -5, { vary: .8, poly: 2, wet: .4 }), sur_tissu: m('monde', -5, { vary: .8, poly: 2, wet: .2 }), sur_terre: m('monde', -5, { vary: .8, poly: 2, wet: .25 }), sur_eau: m('monde', -4, { vary: .8, poly: 2, wet: .5 }),
  // évènements des lieux (places.ts) : ils doivent se découvrir, pas s'annoncer
  fond_craque: m('monde', -5, { vary: 1.5, poly: 2, wet: .7 }), fond_gravats: m('monde', -4, { vary: 1.5, poly: 2, wet: 1.2, reach: 220 }), fond_goutte: m('monde', -9, { vary: 3, poly: 3, wet: 2.4, reach: 220 }),
  chainon: m('monde', -5, { vary: 1.2, poly: 2, wet: 1.1, reach: 220 }), poulie: m('monde', 1, { vary: 1, poly: 1, wet: .5, reach: 420 }), cuve: m('monde', 0, { vary: 1.5, poly: 2, wet: .9, reach: 200 }), vase: m('monde', 0, { vary: 2, poly: 2, wet: .6 }), balancier: m('monde', -3, { vary: .2, poly: 1, wet: .8, reach: 260 }),
  linge_lourd: m('monde', -2, { vary: 1.5, poly: 2, wet: .7, reach: 200 }), linge_goutte: m('monde', -3, { vary: 2.5, poly: 3, wet: 1.3, reach: 190 }), roue_bois: m('monde', -1, { vary: 1.2, poly: 1, wet: .7, reach: 200 }), bonde: m('monde', 0, { vary: 1.5, poly: 1, wet: .7, reach: 160 }), bronze_loin: m('monde', -2, { vary: .4, poly: 2, wet: .5, reach: 300 }), clapot_pierre: m('monde', -1, { vary: 1.5, poly: 2, wet: .8, reach: 170 }),
  poutre: m('monde', -1, { vary: 1.2, poly: 2, wet: .5, reach: 230 }), volet: m('monde', -2, { vary: .8, poly: 1, wet: .5, reach: 240 }), vrillette: m('monde', 0, { vary: .5, poly: 1, wet: .3, reach: 110 }), vaisselle: m('monde', 4, { vary: 1.5, poly: 1, wet: .4, reach: 130 }), suie: m('monde', 2, { vary: 1.2, poly: 1, wet: .4, reach: 150 }), papier_mobile: m('monde', 5, { vary: 1, poly: 1, wet: .3, reach: 110 }),
  planches: m('monde', 3, { vary: 1.2, poly: 1, wet: .4, reach: 260 }), lampions: m('monde', 2, { vary: 1.5, poly: 2, wet: .4, reach: 240 }), ruban: m('monde', 4, { vary: 1.5, poly: 2, wet: .2, reach: 150 }), pierre_travaille: m('monde', 2, { vary: 1, poly: 1, wet: .8, reach: 280 }), au_loin: m('monde', 2, { vary: .8, poly: 1, wet: .3, reach: 900 }),
  pas_mouille: m('monde', -6, { vary: 1, poly: 3, wet: .3 }),
} satisfies Record<string, Mix>;

export type ExtraId = keyof typeof EXTRA;

export type Matter = 'cuir' | 'bois' | 'metal' | 'terre' | 'tissu';
export const MATTER: Record<ItemId | PropId, Matter> = {
  balle: 'cuir', chaise: 'bois', cerfvolant: 'tissu', manteau: 'tissu', seau: 'metal', pot: 'terre', bois_cerf: 'bois', cage: 'metal', chandelier: 'metal', branche: 'bois',
  poupee: 'tissu', panier: 'bois', patere: 'bois', tas_puits: 'bois', brasero: 'metal', roue: 'bois', cruche: 'terre', bougie: 'cuir',
};
/** gestes déclinés par matière, et matière supposée quand le jeu ne la dit pas */
export const BY_MATTER: Partial<Record<SfxId, Matter>> = { item_take: 'cuir', item_put: 'bois', item_rotate: 'bois', item_flip: 'bois', item_drop: 'metal' };
/** Ce que la surface change à un choc : une seconde couche, et l'aigu qu'elle absorbe (Hz). Les sons sont enregistrés sur la pierre, qui n'ajoute donc rien. */
export const SURFACE: Partial<Record<FloorMat, { layer: ExtraId; gain: number; cutoff?: number }>> = {
  wood: { layer: 'sur_bois', gain: .9 }, cloth: { layer: 'sur_tissu', gain: 1, cutoff: 1500 }, dirt: { layer: 'sur_terre', gain: .9, cutoff: 2600 }, water: { layer: 'sur_eau', gain: 1, cutoff: 1900 }, shadow: { layer: 'sur_tissu', gain: .7, cutoff: 1100 },
};
export const LANDS: ReadonlySet<string> = new Set<SfxId>(['item_put', 'item_drop', 'item_flip', 'lantern_put', 'land', 'kneel']);
