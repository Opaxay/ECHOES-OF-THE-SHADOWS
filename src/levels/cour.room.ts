/**
 * LA COUR AUX FENÊTRES : définition de salle. Le peintre (tools/rooms/cour.ts) lit ces cotes, la logique aussi :
 * dessin, collisions, écrans et ombres ne peuvent pas diverger.
 * D'ouest en est : une ruelle noire, puis une cour en fer à cheval. Le fond s'ouvre entre deux maisons, plein nord, sur une cale sèche :
 * tout le soleil de la cour passe par cette brèche, et un seul drap la bouche.
 */
import type { BackLayer, RoomDef, Screen, Vec2, Vec3 } from '../core/types';
import { PIECES } from '../puppets/barricade';

export const PLAN = {
  w: 840, h: 310,
  /** bord sud praticable ; pied des maisons du fond */
  sud: 300, nord: 118,
  /** entre les deux maisons du fond : le seul endroit d'où vient le jour */
  breche: { x0: 385, x1: 612 },
  /** canal à sec ; il s'engouffre sous les deux ailes */
  canal: { x0: 340, x1: 704, y0: 186, y1: 222 },
  /** le grand drap, d'un mât à la maison de gauche */
  drap: { y: 176, x0: 376, x1: 604, z0: 3, z1: 114 },
  mat: { x: 628, y: 177, z: 115 },
  /** aile ouest : la ruelle la longe ; un porche profond où un géant n'entre pas */
  ouest: { y: 248, x1: 340, z: 150, porche: { x0: 138, x1: 186, z: 66, fond: 26 } },
  /** la loge en saillie : on y voit quelqu'un de profil, tourné vers le drap */
  loge: { x0: 272, x1: 340, y: 262, z0: 36, z1: 108, baie: { x0: 282, x1: 335, z0: 47, z1: 97 } },
  /** elle, le milieu de son appui ; la lampe est au bout, du côté du drap. `z` : la flamme. `portee` : sa lumière mange l'ombre du drap jusque vers x = 500 */
  /** `z` : d'où part sa lumière, un peu sous la flamme dessinée ; toutes les taches du drap sont réglées sur cette hauteur */
  vieille: { x: 309, scale: 1.15 }, lampe: { x: 328.5, y: 266, z: 61, pied: 47, portee: 330 },
  /** enseigne de tôle sur le flanc de la loge, sous son milieu : le vent la fait passer devant la flamme. Au repos son ombre s'arrête juste avant celle de l'homme */
  enseigne: { x: 348, y: 245, z: 55 },
  /** aile est : un grand mur nu à l'ombre, face à la loge */
  est: { x0: 704, y: 240, z: 134 },
  /** la cale : la barque glisse d'est en ouest, derrière le drap */
  rail: { y: 148, x0: 402, x1: 696 }, barque: { depart: 664, butee: 630, place: 470, /** la cale descend à partir de là : lâchée plus près de sa place, elle y roule toute seule */ pente: 560, /** sur ses rouleaux */ z: 5, pont: 14 },
  /** ce que la rue a dressé en travers de la cale, retenu par une corde passée sur le mât */
  panneaux: { x0: 534, x1: 598, y: 156, z: 80 },
  treuil: { x: 652, y: 234 }, taquet: { x: 641, y: 275 },
  /** la corde à linge à poulie, de la maison au poteau du quai */
  corde: { ax: 474, ay: 236, bx: 342, by: 188, z: 71 },
  /** passage voûté de la maison du fond, à l'est : on sort par là */
  voute: { x0: 641, x1: 681, z: 45, /** dessus des deux pierres d'où part l'arc */ imposte: 34 },
  /** portemanteau nu devant le grand mur, le chapeau dessus. `z` : son sommet, la hauteur du col du manteau */
  valet: { x: 748, y: 254, z: 40 },
  /** pierre basse au pied du mur de l'aile est */
  pierre: { x0: 772, x1: 806, y0: 266, y1: 284, z: 16 },
} as const;
const P = PLAN;
/** Où le corbeau se pose avec la lanterne : sur la pierre d'où part l'arc de la sortie (src/levels/oubli.corbeau.ts). */
export const PERCHE = { x: P.voute.x0 - 5, y: P.nord + 3, z: P.voute.imposte } as const;
/** La barricade, pièce par pièce (x, largeur, hauteur) : deux portes, une chaise, une perche. Au soleil, ce sont ces découpes qu'on voit sur le drap. */
export const BARRICADE: readonly { x0: number; x1: number; z0: number; z1: number }[] = PIECES.map(b => ({ ...b, x0: b.x0 + P.panneaux.x0, x1: b.x1 + P.panneaux.x0 }));
export type Fenetre = { id: string; mur: 'aile_ouest' | 'nord_ouest' | 'nord_est' | 'aile_est'; x0: number; x1: number; z0: number; z1: number };
/** Onze fenêtres d'or ; la douzième est celle de la loge. */
export const FENETRES: readonly Fenetre[] = [
  { id: 'f1', mur: 'aile_ouest', x0: 26, x1: 46, z0: 76, z1: 106 }, { id: 'f2', mur: 'aile_ouest', x0: 98, x1: 118, z0: 76, z1: 106 }, { id: 'f3', mur: 'aile_ouest', x0: 208, x1: 228, z0: 76, z1: 106 },
  { id: 'f4', mur: 'nord_ouest', x0: 352, x1: 369, z0: 44, z1: 70 }, { id: 'f5', mur: 'nord_ouest', x0: 352, x1: 369, z0: 86, z1: 112 },
  { id: 'f6', mur: 'nord_est', x0: 621, x1: 638, z0: 57, z1: 78 }, { id: 'f7', mur: 'nord_est', x0: 653, x1: 670, z0: 57, z1: 78 }, { id: 'f8', mur: 'nord_est', x0: 683, x1: 700, z0: 57, z1: 78 },
  { id: 'f9', mur: 'aile_est', x0: 718, x1: 740, z0: 86, z1: 116 }, { id: 'f10', mur: 'aile_est', x0: 762, x1: 784, z0: 86, z1: 116 }, { id: 'f11', mur: 'aile_est', x0: 806, x1: 828, z0: 86, z1: 116 },
];

/** Presque à l'horizontale, plein nord : la même lumière que sur la terrasse. */
export const SOLEIL: Vec3 = { x: .1, y: -.965, z: .24 };
/** Éclat du soleil au repos ; la couche du disque est peinte pour cette valeur. */
const ECLAT = 1.5;
/** Centre du disque et horizon, en px écran quand cam.x = 0 (les lointains ne suivent pas la caméra en hauteur). */
export const SOLEIL_ECRAN = { x: 236, y: 50, r: 47 }, HORIZON = 88;
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/cour.sky.png', vitesse: .02, x: 0, y: 0 },
  { image: 'art/rooms/cour.sun_disc.png', vitesse: .02, x: SOLEIL_ECRAN.x - 80, y: SOLEIL_ECRAN.y - 80, sun: ECLAT },
  { image: 'art/rooms/cour.far.png', vitesse: .08, x: 0, y: 0 },
  { image: 'art/rooms/cour.mid.png', vitesse: .3, x: 0, y: 0 },
];
const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const mur = (id: string, y: number, x0: number, x1: number, z1: number): Screen => ({ id, y, x0, x1, z0: 0, z1 });
const po = P.ouest.porche;

export const COUR: RoomDef = {
  id: 'cour',
  art: { id: 'cour', w: P.w, h: P.h, albedo: 'art/rooms/cour.albedo.png', geo: 'art/rooms/cour.geo.png', mat: 'art/rooms/cour.mat.png', sun: 'art/rooms/cour.sun.png', layers: COUCHES },
  // le grand drap n'est pas ici : il tombe un jour, le niveau le pose lui-même
  screens: [
    mur('aile_ouest', P.ouest.y, 0, P.loge.x0, P.ouest.z), { id: 'loge', y: P.loge.y, x0: P.loge.x0, x1: P.loge.x1, z0: P.loge.z0, z1: P.loge.z1 },
    mur('nord_ouest', P.nord, P.ouest.x1, P.breche.x0, 118), mur('nord_est', P.nord, P.breche.x1, P.est.x0, 118), mur('aile_est', P.est.y, P.est.x0, P.w, P.est.z),
  ],
  occluders: [{ kind: 'box', x0: P.pierre.x0, x1: P.pierre.x1, y0: P.pierre.y0, y1: P.pierre.y1, z0: 0, z1: P.pierre.z }],
  solids: [
    // aile ouest, creusée de son porche
    [{ x: 0, y: 0 }, { x: 0, y: P.ouest.y }, { x: po.x0, y: P.ouest.y }, { x: po.x0, y: P.ouest.y - po.fond }, { x: po.x1, y: P.ouest.y - po.fond }, { x: po.x1, y: P.ouest.y }, { x: P.ouest.x1, y: P.ouest.y }, { x: P.ouest.x1, y: 0 }],
    quad(P.est.x0, P.nord + 40, P.w, P.est.y), quad(P.ouest.x1, 0, P.breche.x0, P.nord + 2), quad(P.breche.x0, 0, P.breche.x1, P.nord + 6),
    [{ x: P.breche.x1, y: 0 }, { x: P.breche.x1, y: P.nord + 2 }, { x: P.voute.x0, y: P.nord + 2 }, { x: P.voute.x0, y: P.nord - 14 }, { x: P.voute.x1, y: P.nord - 14 }, { x: P.voute.x1, y: P.nord + 2 }, { x: P.w, y: P.nord + 2 }, { x: P.w, y: 0 }],
    // sous la loge on ne tient pas debout : son rebord lui mangeait la tête. On passe devant
    quad(P.loge.x0 - 8, P.ouest.y, P.loge.x1 + 8, P.loge.y - 5),
    // le poteau du linge : entre l'eau et lui, il barrait le visage. Ses deux pans mènent devant, sans accrocher celui qui longe le quai
    [{ x: P.corde.ax - 14, y: P.canal.y1 }, { x: P.corde.ax + 14, y: P.canal.y1 }, { x: P.corde.ax + 4, y: P.corde.ay + 2 }, { x: P.corde.ax - 4, y: P.corde.ay + 2 }],
    quad(P.est.x0 - 4, P.nord, P.w, P.canal.y1), quad(0, P.sud, P.w, P.h), quad(-20, 0, 6, P.h), quad(P.w - 6, 0, P.w + 20, P.h),
    quad(P.pierre.x0, P.pierre.y0, P.pierre.x1, P.pierre.y1), quad(P.treuil.x - 9, P.treuil.y - 5, P.treuil.x + 9, P.treuil.y + 4),
  ],
  voids: [quad(P.canal.x0, P.canal.y0, P.canal.x1, P.canal.y1)],
  ambience: {
    ambient: [.3, .235, .39], ambientGround: [.235, .185, .34], sunDir: SOLEIL, sunColor: [ECLAT, .82, .38], sunChannel: 'r', lampShade: .62,
    fog: [.62, .34, .3], fogAmount: .16, shafts: [], echo: 0,
  },
  lights: [],
  spawn: {
    start: { x: 40, y: 278 }, porche: { x: 162, y: 240 }, cour: { x: 420, y: 262 }, treuil: { x: P.treuil.x, y: P.treuil.y + 12 }, /** la barque arrivée, on se réveille près du treuil */ barque: { x: P.treuil.x, y: P.treuil.y + 12 }, corde: { x: P.corde.ax + 14, y: P.corde.ay + 10 },
    mur_est: { x: 760, y: 276 }, quai: { x: 470, y: 180 }, sortie: { x: 661, y: 124 }, loge: { x: 360, y: 276 },
    ronde0: { x: 96, y: 284 }, ronde1: { x: 236, y: 284 }, pont: { x: 560, y: 262 },
  },
  floors: [
    { poly: quad(P.rail.x0 - 8, P.rail.y - 14, P.rail.x1 + 6, P.rail.y + 14), mat: 'wood' },
    { poly: quad(392, 238, 452, 252), mat: 'water' }, { poly: quad(556, 262, 620, 276), mat: 'water' }, { poly: quad(196, 270, 244, 282), mat: 'water' },
  ],
  guet: { x: 14, y: P.ouest.y + 1, z: 62 }, motes: 44,
};
