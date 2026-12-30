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
  /** la porte d'où l'on sort, ouverte vers la maison contre son montant (la même que dans seuil.ts) : on la voit par la tranche */
  battant: { x0: 113, x1: 119, y0: 255, z1: 62 },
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
/** Affaires laissées contre le parapet, chacune avec sa lampe (docs/SPOILERS.md §1). `s` = quel assemblage (tools/rooms/dehors.restes.ts) ; `de`, `a` : jusqu'où il va, à gauche et à droite de x ; `g`, `h` : l'ombre qu'il jette. */
export const RESTES: readonly { x: number; y: number; s: number; de: number; a: number; g?: 'fichu' | 'homme' | 'enfant'; h?: number }[] = [
  { x: 184, y: 213, s: 0, de: -15, a: 38 }, { x: 330, y: 213, s: 1, de: -30, a: 20, g: 'fichu', h: 41 }, { x: 388, y: 213, s: 2, de: -30, a: 32, g: 'homme', h: 46 }, { x: 494, y: 213, s: 3, de: -26, a: 27 }, { x: 738, y: 213, s: 4, de: -29, a: 27 }, { x: 900, y: 214, s: 5, de: -34, a: 31, g: 'enfant', h: 28 },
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
    quad(P.arbre.x - 6, P.arbre.y - 8, P.arbre.x + 7, P.arbre.y + 2),
  ],
  voids: [],
  ambience: { ambient: [.62, .4, .5], ambientGround: [.5, .32, .46], sunDir: SOLEIL_DEHORS, sunColor: [ECLAT, .82, .38], fog: [.9, .5, .3], fogAmount: .12, shafts: [], echo: 0 },
  lights: [],
  spawn: {
    porte: { x: 96, y: 248 }, corbeau_arbre: { x: 820, y: 216 },
    // là où l'on s'arrête, face au soleil ; et, un peu avant, passé l'arbre, là où la scène nous prend
    breche: { x: 354, y: 230 }, belvedere: { x: 902, y: 230 }, halte: { x: 832, y: 230 },
    // d'où la mère et l'enfant partent, et où l'autre enfant attend
    adieu: { x: 142, y: 256 }, attente: { x: 150, y: 250 },
  },
  // une fenêtre ouverte et noire, à l'étage
  guet: { x: 627, y: 207, z: 106 },
  floors: [{ poly: quad(P.seuil.x0, P.sud - 12, P.seuil.x1, P.sud), mat: 'wood' }], motes: 60,
};
/** Hauteur de la branche où l'oiseau se pose. */
export const PERCHOIR = 89;
