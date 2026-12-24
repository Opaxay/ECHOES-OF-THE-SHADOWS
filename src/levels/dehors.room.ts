/**
 * DEHORS : la terrasse, dernier plan de l'épisode. Le nord est ouvert : la ville et le soleil sont des couches de parallaxe.
 * Même principe que seuil.room.ts : le peintre (tools/rooms/dehors.ts) lit ces cotes.
 */
import type { BackLayer, RoomDef, Vec2, Vec3 } from '../core/types';

export const PLAN = {
  w: 1060, h: 270,
  /** pied du parapet et des façades ; bord sud (la maison qu'on quitte est derrière la caméra) */
  nord: 206, sud: 258,
  x0: 46, x1: 1012,
  parapet: { z: 17, ep: 5 },
  /** le pilier du voisin qui ferme la vue à l'ouest */
  pilier: { x0: 0, x1: 46 },
  /** la maison d'en face : personne n'a ouvert */
  facade: { x0: 548, x1: 700, porte: { x0: 602, x1: 640, z1: 66 } },
  /** pans de parapet écroulés : le soleil passe à flots */
  breches: [{ x0: 306, x1: 404 }, { x0: 866, x1: 936 }],
  seuil: { x0: 73, x1: 119 },
  arbre: { x: 786, y: 216 },
  escalier: { x0: 1000, x1: 1060 },
} as const;

/** Centre du disque en px écran quand cam.x = 0. */
export const SOLEIL_ECRAN = { x: 306, y: 84, r: 53 };
export const HORIZON = 134;
/** Éclat du soleil au repos : la couche du disque est peinte pour cette valeur et suit ses battements. */
const ECLAT = 1.5;
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/dehors.sky.png', vitesse: .02, x: 0, y: 0 },
  { image: 'art/rooms/dehors.sun_disc.png', vitesse: .02, x: SOLEIL_ECRAN.x - 80, y: SOLEIL_ECRAN.y - 80, sun: ECLAT },
  { image: 'art/rooms/dehors.far.png', vitesse: .08, x: 0, y: 0 },
  { image: 'art/rooms/dehors.mid.png', vitesse: .25, x: 0, y: 0 },
];
/** Presque à l'horizontale : les ombres traversent toute la terrasse. */
export const SOLEIL_DEHORS: Vec3 = { x: .1, y: -.965, z: .24 };

const P = PLAN;
/** Affaires laissées contre le parapet, chacune avec sa lampe (docs/SPOILERS.md §1). `s` = quel assemblage. */
export const RESTES: readonly { x: number; y: number; s: number; g?: 'fichu' | 'homme' | 'enfant'; h?: number }[] = [
  { x: 176, y: 212, s: 4 }, { x: 262, y: 211, s: 1 }, { x: 332, y: 213, g: 'fichu', h: 41, s: 2 }, { x: 376, y: 212, g: 'homme', h: 44, s: 0 }, { x: 488, y: 212, s: 5 }, { x: 728, y: 212, s: 3 }, { x: 838, y: 212, s: 1 }, { x: 902, y: 213, g: 'enfant', h: 28, s: 6 }, { x: 962, y: 211, s: 4 },
];
const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

export const DEHORS: RoomDef = {
  id: 'dehors',
  art: { id: 'dehors', w: P.w, h: P.h, albedo: 'art/rooms/dehors.albedo.png', geo: 'art/rooms/dehors.geo.png', mat: 'art/rooms/dehors.mat.png', sun: 'art/rooms/dehors.sun.png', layers: COUCHES },
  screens: [
    { id: 'pilier', y: P.nord, x0: P.pilier.x0, x1: P.pilier.x1, z0: 0, z1: P.nord },
    { id: 'facade', y: P.nord, x0: P.facade.x0, x1: P.facade.x1, z0: 0, z1: 150 },
  ],
  // les ombres longues sont dans le masque du soleil : aucun occulteur, sinon elles compteraient double
  occluders: [], solids: [
    quad(0, 0, P.w, P.nord + 4), quad(0, 0, 8, P.h), quad(0, P.sud - 2, P.w, P.h), quad(P.escalier.x0 + 14, 0, P.w, P.h),
    ...RESTES.map(r => quad(r.x - 10, P.nord, r.x + 19, r.y + 2)), quad(P.arbre.x - 9, P.arbre.y - 8, P.arbre.x + 10, P.arbre.y + 3), quad(449, P.nord, 454, P.nord + 6),
  ],
  voids: [],
  ambience: { ambient: [.62, .4, .5], ambientGround: [.5, .32, .46], sunDir: SOLEIL_DEHORS, sunColor: [ECLAT, .82, .38], fog: [.9, .5, .3], fogAmount: .12, shafts: [], echo: 0 },
  lights: [],
  spawn: {
    porte: { x: 96, y: 248 }, fin: { x: 956, y: 234 }, escalier: { x: 996, y: 232 },
    // le corbeau passe d'ouest en est ; il peut se poser sur l'arbre ou sur la brèche
    corbeau_entree: { x: 60, y: 214 }, corbeau_arbre: { x: 806, y: 216 }, corbeau_breche: { x: 398, y: 206 }, corbeau_sortie: { x: 1056, y: 212 },
    // là où l'on s'arrête, face au soleil
    breche: { x: 354, y: 230 }, voisins: { x: 621, y: 224 }, belvedere: { x: 902, y: 230 },
    // d'où la mère et l'enfant partent, et où l'autre enfant attend
    adieu: { x: 126, y: 253 }, attente: { x: 148, y: 222 },
  },
  floors: [{ poly: quad(P.seuil.x0, P.sud - 12, P.seuil.x1, P.sud), mat: 'wood' }], motes: 60,
};
/** Hauteur des perchoirs. */
export const PERCHOIRS = { corbeau_arbre: 92, corbeau_breche: 6 } as const;
