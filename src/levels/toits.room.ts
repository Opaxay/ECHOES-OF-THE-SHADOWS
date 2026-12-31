/**
 * LES TOITS : définition de salle. Le peintre (tools/rooms/toits.ts), les collisions et la logique lisent ces cotes.
 * D'ouest en est : une ruelle à l'ombre, un passage entre deux murs, puis un grand toit en terrasse que le soleil traverse par une seule trouée.
 * Tout ce qui compte est aligné sur le soleil : une ombre descend de `DROP` par pixel vers le sud et glisse de `SLIP` vers l'ouest.
 */
import type { BackLayer, RoomDef, Screen, Vec2 } from '../core/types';
import { SOLEIL_DEHORS as SOLEIL } from './dehors.room';

export const DROP = SOLEIL.z / -SOLEIL.y, SLIP = SOLEIL.x / -SOLEIL.y;

export const PLAN = {
  w: 800, h: 400,
  /** bord nord du toit, au-dessus de la rue ; bord sud de tout le lieu */
  nord: 168, sud: 394,
  /** les deux maisons de la ruelle : pied des façades, haut du mur, faîte */
  ruelle: { y: 300, x1: 340, z: 148, faite: { y: 282, z: 168 }, mitoyen: 170 },
  portes: [{ x0: 74, x1: 104, z1: 60 }, { x0: 232, x1: 262, z1: 60 }],
  /** fenêtre aux volets clos, à côté de chaque porte */
  volets: [{ x0: 120, x1: 144, z0: 30, z1: 60 }, { x0: 284, x1: 308, z0: 30, z1: 60 }],
  /** le passage, entre la dernière maison et un mât */
  passage: { x0: 340, x1: 412, mat: 413 },
  /** la rue qui manque : une passerelle y est tombée */
  trou: { x0: 418, x1: 492, y0: 300 },
  /** une venelle sépare les deux toits ; quelques planches l'enjambent encore */
  venelle: { x0: 468, x1: 488, pont: { y0: 214, y1: 246 } },
  /** maisons d'en face, plus basses, de l'autre côté de la rue. `vrai` : leur vraie profondeur, pour le soleil ; le jeu les lit à `nord` */
  enFace: { vrai: 128, a: { x0: 340, x1: 468, top: 122 }, b: { x0: 486, x1: 600, top: 88 } },
  /** l'échelle de couvreur, dressée sur sa passerelle dans la trouée */
  trouee: { x0: 600, x1: 692 },
  echelle: { x: 676, y: 142, z: 29, h: 62, demi: 11 },
  /** la cage d'escalier de la dernière maison, sa porte à hauteur de la coursive */
  tour: { x0: 692, x1: 762, y: 150, porte: { x0: 704, x1: 726, z1: 126 }, baie: { x0: 738, x1: 754, z0: 101, z1: 124 }, /** sa porte, ouverte vers nous : le bord libre, et le chant du dessus */ battant: { x0: 686, z: 121 } },
  /** la coursive : elle longe le toit du nord au sud, exactement au bord de l'ombre de la tour */
  coursive: { y0: 150, y1: 388, large: 30, z: 88 },
  /** le toit voisin, à la même hauteur ; sa façade sud */
  voisin: { y: 388, z: 88 },
  /** les trois cordes à linge. Au-dessus des deux dernières, un palier de la coursive : il y pend un bout d'échelle, scié à `scie` */
  cordes: [178, 252, 368], corde: { z: 71, mat: 86 }, paliers: [1, 2], palier: 13, scie: 63,
  /** un tapis mis à sécher, à plat */
  tapis: { x0: 516, x1: 560, y0: 206, y1: 234 },
  /** la corde du passage */
  corde0: { y: 300, x0: 341, x1: 411, z0: 4, z1: 70 },
  /** une potence, derrière elle : dessous du fer, et l'aplomb de ce qui y pend */
  potence: { x: 377, y: 285, z: 75 },
} as const;
const P = PLAN;

/** Où le corbeau se pose avec la lanterne : sur le chant du battant (src/levels/oubli.corbeau.ts). */
export const PERCHE = { x: P.tour.battant.x0 + 2, y: P.tour.y + 9, z: P.tour.battant.z } as const;
/** Bord ouest de la coursive : il suit le soleil. */
export const bord = (y: number) => P.tour.x0 - SLIP * (y - P.tour.y);
/** Une corde : son axe (celui de l'ombre et du bout d'échelle), le drap qu'on y tend, le pied de l'ombre. */
export interface Corde { y: number; axe: number; drap: { y: number; x0: number; x1: number; z0: number; z1: number }; pied: number; mat: number }
export const CORDES: readonly Corde[] = P.cordes.map(y => {
  const d = y - P.echelle.y, axe = P.echelle.x - SLIP * d, x1 = Math.round(axe) + 17;
  return { y, axe, drap: { y, x0: x1 - 70, x1, z0: 4, z1: 70 }, pied: P.echelle.z - DROP * d, mat: Math.round(axe) - P.corde.mat };
});

/** Fenêtres d'en face, traversées par le soleil : la rue y vit. Hauteurs comptées depuis le bord du toit (`nord`), ou le pied de la tour. */
export interface Baie { id: string; mur: 'en_face' | 'tour'; x0: number; x1: number; z0: number; z1: number }
export const BAIES: readonly Baie[] = [
  { id: 'b1', mur: 'en_face', x0: 350, x1: 374, z0: 10, z1: 36 }, { id: 'b2', mur: 'en_face', x0: 394, x1: 418, z0: 10, z1: 36 }, { id: 'b3', mur: 'en_face', x0: 436, x1: 460, z0: 10, z1: 36 },
  { id: 'b4', mur: 'en_face', x0: 494, x1: 516, z0: 10, z1: 34 }, { id: 'b5', mur: 'en_face', x0: 532, x1: 554, z0: 10, z1: 34 }, { id: 'b6', mur: 'en_face', x0: 570, x1: 592, z0: 10, z1: 34 },
  { id: 'b7', mur: 'en_face', x0: 502, x1: 526, z0: 46, z1: 70 }, { id: 'b8', mur: 'en_face', x0: 558, x1: 582, z0: 46, z1: 70 },
  { id: 'b9', mur: 'tour', x0: P.tour.baie.x0, x1: P.tour.baie.x1, z0: P.tour.baie.z0, z1: P.tour.baie.z1 },
];

/** Celles, dans l'ordre de BAIES, dont les volets battent : le peintre les laisse à toits.volets.ts. Pas les deux où un linge pend sur l'appui. */
export const VOLETS: readonly number[] = [0, 2, 4, 6];

/** Centre du disque et horizon, en px écran quand cam.x = 0. Le disque tient dans la trouée quand on est sous les cordes. */
export const SOLEIL_ECRAN = { x: 338, y: 70, r: 53 }, HORIZON = 112;
/** Éclat du soleil au repos : la couche du disque est peinte pour cette valeur. */
const ECLAT = 1.5;
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/toits.sky.png', vitesse: .02, x: 0, y: 0 },
  { image: 'art/rooms/toits.sun_disc.png', vitesse: .02, x: SOLEIL_ECRAN.x - 80, y: SOLEIL_ECRAN.y - 80, sun: ECLAT },
  { image: 'art/rooms/toits.far.png', vitesse: .08, x: 0, y: 0 },
  { image: 'art/rooms/toits.mid.png', vitesse: .25, x: 0, y: 0 },
  { image: 'art/rooms/toits.near.png', vitesse: .5, x: 0, y: 0 },
];

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const mur = (id: string, y: number, x0: number, x1: number, z0: number, z1: number): Screen => ({ id, y, x0, x1, z0, z1 });

/** Bas de l'image selon la profondeur du héros : sur le toit on regarde vers le nord, le héros reste au bas de l'image. */
export const basCamera = (y: number) => Math.max(270, Math.min(P.h, y + 38));

export const TOITS: RoomDef = {
  id: 'toits',
  art: { id: 'toits', w: P.w, h: P.h, albedo: 'art/rooms/toits.albedo.png', geo: 'art/rooms/toits.geo.png', mat: 'art/rooms/toits.mat.png', sun: 'art/rooms/toits.sun.png', layers: COUCHES },
  // les draps qu'on tend n'y sont pas : le niveau les pose lui-même
  screens: [
    mur('ruelle', P.ruelle.y, 0, P.ruelle.x1, 0, P.ruelle.z), mur('en_face', P.nord, P.enFace.a.x0, P.enFace.b.x1, 0, 80), mur('tour', P.tour.y, P.tour.x0, P.tour.x1, P.coursive.z, 150),
    ...P.paliers.map(i => { const c = CORDES[i]!; return mur(`bout${i}`, c.y, c.axe - 12, c.axe + 12, P.scie, P.coursive.z); }),
  ],
  // les ombres du décor sont dans le masque du soleil : aucun occulteur, sinon elles compteraient double
  occluders: [],
  solids: [
    quad(0, 0, P.w, P.nord + 5), quad(-20, 0, 7, P.h), quad(0, P.nord, P.ruelle.x1, P.ruelle.y + 3), quad(0, P.sud, P.w, P.h),
    quad(P.passage.x1, P.trou.y0 - 3, P.trou.x1, P.h), quad(P.venelle.x0, P.nord, P.venelle.x1, P.venelle.pont.y0), quad(P.venelle.x0, P.venelle.pont.y1, P.venelle.x1, P.trou.y0),
    [{ x: bord(P.nord) - 3, y: P.nord }, { x: P.w, y: P.nord }, { x: P.w, y: P.h }, { x: bord(P.h) - 3, y: P.h }],
  ],
  voids: [],
  ambience: { ambient: [.52, .345, .47], ambientGround: [.42, .28, .43], sunDir: SOLEIL, sunColor: [ECLAT, .82, .38], sunWash: .27, fog: [.9, .5, .3], fogAmount: .12, shafts: [], echo: 0 },
  lights: [],
  spawn: {
    start: { x: 24, y: 344 }, porte0: { x: 89, y: 312 }, porte1: { x: 247, y: 312 }, passage: { x: 376, y: 312 },
    toit: { x: 392, y: 246 }, cordes: { x: 596, y: 276 }, coursive: { x: 696, y: 246 }, sortie: { x: 715, y: 158 },
  },
  guet: { x: 156, y: P.ruelle.y + 2, z: 112 },
  floors: [{ poly: quad(P.venelle.x0, P.venelle.pont.y0, P.venelle.x1, P.venelle.pont.y1), mat: 'wood' }, { poly: quad(P.tapis.x0, P.tapis.y0, P.tapis.x1, P.tapis.y1), mat: 'cloth' }],
  motes: 60,
};
