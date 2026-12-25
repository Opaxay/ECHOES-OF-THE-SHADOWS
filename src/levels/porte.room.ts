/**
 * LA PORTE DE LA PLAINE : définition de salle. Le peintre (tools/rooms/porte.ts) lit ces cotes, la logique aussi.
 * Une seule grande image : à l'ouest la porte de la plaine, à l'est celle de la ville, entre les deux un mur nu. Devant le mur, cinq crochets pendus à la charpente ;
 * devant les crochets, le chemin d'une lampe qui va de l'un à l'autre. Tout se joue sur l'écart entre ces trois plans.
 */
import type { BackLayer, RoomDef, Vec2, Vec3 } from '../core/types';
import { SOLEIL_ECRAN } from './dehors.room';

const MUR = 262;
export const PLAN = {
  w: 720, h: 432, mur: MUR, /** hauteur du mur nu */ haut: 250,
  /** porte de la plaine, au nord-ouest : son arche, et jusqu'où le sable est entré */
  plaine: { x: 92, demi: 52, z: 92, /** clef */ clef: 144, seuil: MUR - 26 }, sable: { x0: 18, x1: 262, y1: MUR + 104 },
  /** porte de la ville, à l'est : fermée, des deux côtés */
  ville: { x: 634, demi: 48, z: 118, /** le jour grillagé au-dessus */ jour: { z0: 126, z1: 152 } },
  /** la seule place où l'on regarde : entre les deux portes, rien */
  nu: { x0: 166, x1: 566 },
  /** cinq crochets au bout de leur corde, tous à la même distance du mur, et celui où il reste un bout de fil */
  crocs: { y: MUR + 40, z: 114, x: [250, 310, 370, 430, 490] as readonly number[], fil: 3 },
  /** hauteurs du pied du cerf-volant, cran par cran ; la bobine sur son piquet, d'où le fil monte en biais */
  crans: [0, 12, 24, 36, 48] as readonly number[], bobine: { x: 548, y: MUR + 30, z: 9 },
  pupitre: { x: 190, y: MUR + 128 },
  /** le chemin de sa lampe : du pupitre, tout droit le long du mur, puis il se décide et va vers la porte ; il passe devant la cloche */
  chemin: [{ x: 214, y: MUR + 130 }, { x: 345, y: MUR + 130 }, { x: 449, y: MUR + 80 }, { x: 608, y: MUR + 80 }, { x: 632, y: MUR + 22 }] as readonly Vec2[],
  /** la grande cloche et sa robe, amenées là pour lui, sur leurs rails : entre sa lampe et les crochets. Crans d'est en ouest, chacun entre deux crochets ; au départ, elle mange l'ombre du crochet au fil rouge */
  cloche: { y: MUR + 60, crans: [586, 526, 466, 406, 346] as readonly number[], depart: 3, demi: { x: 20, y: 11 } }, rails: { x0: 318, x1: 614, ecart: 9.6 },
  /** ses pas dans le sable, du plus proche au dernier : pied gauche ou droit, et leur cap */
  pas: [{ x: 214, y: MUR + 82 }, { x: 190, y: MUR + 66 }, { x: 171, y: MUR + 46 }, { x: 148, y: MUR + 30 }, { x: 130, y: MUR + 10 }, { x: 112, y: MUR - 6 }] as readonly Vec2[],
} as const;
const P = PLAN;

/** Le ciel de la terrasse, glissé pour que la route et le soleil soient au milieu de l'arche. */
const CIEL = { dx: P.plaine.x - SOLEIL_ECRAN.x, dy: -26 };
/** Bas, plein nord : il entre par la porte de la plaine et nulle part ailleurs. */
export const SOLEIL: Vec3 = { x: -.22, y: -.93, z: .3 }, ECLAT = 1.5;
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/dehors.sky.png', vitesse: .02, x: CIEL.dx, y: CIEL.dy },
  { image: 'art/rooms/dehors.sun_disc.png', vitesse: .02, x: P.plaine.x - 80, y: SOLEIL_ECRAN.y + CIEL.dy - 80, sun: ECLAT },
];
/** Ce que tient la cloche au sol, à cette place. */
export const caisse = (x: number): Vec2[] => { const { y, demi: d } = P.cloche; return quad(x - d.x, y - d.y, x + d.x, y + d.y); };
const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** ce que l'ombre de la porte ferme, et que la logique ouvre */
export const PASSAGE = quad(P.plaine.x - P.plaine.demi, P.plaine.seuil, P.plaine.x + P.plaine.demi, MUR + 5);

export const PORTE: RoomDef = {
  id: 'porte',
  art: { id: 'porte', w: P.w, h: P.h, albedo: 'art/rooms/porte.albedo.png', geo: 'art/rooms/porte.geo.png', mat: 'art/rooms/porte.mat.png', sun: 'art/rooms/porte.sun.png', layers: COUCHES },
  screens: [{ id: 'mur', y: MUR, x0: P.plaine.x + P.plaine.demi + 8, x1: P.w - 8, z0: 0, z1: P.haut }, { id: 'jour', y: MUR + 1, x0: P.ville.x - 40, x1: P.ville.x + 40, z0: P.ville.jour.z0, z1: P.ville.jour.z1 }],
  occluders: [],
  solids: [
    quad(0, 0, P.plaine.x - P.plaine.demi, MUR + 4), quad(P.plaine.x + P.plaine.demi, 0, P.w, MUR + 5), quad(0, 0, P.w, P.plaine.seuil),
    quad(P.bobine.x - 6, P.bobine.y - 4, P.bobine.x + 6, P.bobine.y + 4), quad(P.pupitre.x - 17, P.pupitre.y - 8, P.pupitre.x + 15, P.pupitre.y + 5),
    quad(-20, 0, 12, P.h), quad(P.w - 12, 0, P.w + 20, P.h), quad(0, P.h - 8, P.w, P.h + 20),
  ],
  voids: [],
  ambience: { ambient: [.17, .145, .27], ambientGround: [.135, .115, .235], sunDir: SOLEIL, sunColor: [0, 0, 0], fog: [.3, .22, .34], fogAmount: .12, shafts: [], echo: 0 },
  lights: [],
  spawn: {
    start: { x: 330, y: P.h - 16 }, page: { x: 226, y: MUR + 150 }, pendu: { x: 420, y: MUR + 104 }, vol: { x: 330, y: MUR + 150 }, ouverte: { x: 250, y: MUR + 118 }, sable: { x: 230, y: MUR + 92 },
    pas0: { ...P.pas[1]! }, croc: { x: P.crocs.x[P.crocs.fil]!, y: P.crocs.y + 8 }, bobine: { x: P.bobine.x + 12, y: P.bobine.y + 20 }, cloche: { x: P.cloche.crans[P.cloche.depart]! + 40, y: P.cloche.y + 40 },
  },
  floors: [{ poly: [{ x: P.sable.x0, y: MUR - 30 }, { x: 160, y: MUR - 30 }, { x: 240, y: MUR + 74 }, { x: 180, y: MUR + 98 }, { x: 40, y: MUR + 60 }], mat: 'dirt' }],
  guet: { x: 566, y: MUR + 1, z: 176 }, motes: 40, reach: 170,
};
