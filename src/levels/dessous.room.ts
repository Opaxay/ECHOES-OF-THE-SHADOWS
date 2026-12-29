/**
 * LE DESSOUS : définition de salle. Le peintre (tools/rooms/dessous.ts), les collisions et la logique lisent CETTE géométrie.
 * Deux images de 480 px :
 *  - à l'ouest, les machines : l'échelle de la trappe, le tambour, l'affiche, le géant de bois et ses ailes pendues à part, puis la fosse ;
 *  - à l'est, la loge : le miroir, le perchoir, l'établi et la petite maison, la porte, le soupirail.
 * Le compte des ombres : une chose à d1 du mur, une flamme à d2, l'ombre est d2 / (d2 - d1) fois plus grande.
 */
import type { Ambience, Light, Occluder, Rect, RGB, RoomDef, Vec2, Vec3 } from '../core/types';

/** pied du mur du fond ; bord sud du plancher */
const N = 152, S = 258;

export const DESSOUS_GEO = {
  w: 880, h: 270, nord: N, sud: S, ouest: 30, est: 858,
  /** l'échelle descend du plancher de la scène, contre le mur */
  echelle: { x: 66, l: 18 },
  /** le trou par où l'on descend, dans le plancher de la scène */
  trappe: { x0: 45, x1: 87 },
  /** le grand tambour des machines, éteint depuis longtemps */
  tambour: { x0: 90, x1: 142, y1: N + 26, z: 40, r: 25 },
  /** le mur de planches où tombent les ombres du géant */
  planches: { x0: 146, x1: 336 },
  affiche: { x0: 154, x1: 210, z0: 40, z1: 122 },
  /** le géant ; ses ailes, pendues plus près de nous et décalées : d'un seul endroit les deux ombres se rejoignent */
  geant: { x: 250, y: N + 30 }, ailes: { x: 224, y: N + 52, z: 28 },
  fosse: { x0: 338, x1: 418, fond: 74 },
  /** le mur de la loge ; la porte est à droite de l'image, et l'ombre de qui longe l'établi passe dessus */
  loge: { x0: 430, x1: 858 },
  miroir: { x0: 442, x1: 494, z0: 8, z1: 116 },
  perchoir: { x: 524, y: N + 15, z: 62 },
  etabli: { x0: 594, x1: 666, y0: N + 50, y1: N + 61, z: 19 },
  maison: { x: 640, y: N + 56, z: 19 },
  /** les ronds brûlés du plancher : la lampe s'est posée là tous les soirs */
  rond: { x: 640, y: N + 80 },
  porte: { x: 744, l: 38, h: 80 },
  malle: { x0: 806, x1: 854, y1: N + 17, h: 15 },
  soupirail: { x0: 794, x1: 832, z0: 92, z1: 120 },
} as const;
const G = DESSOUS_GEO;
/** Les fentes entre les lames de la scène, vues d'en dessous : le peintre les creuse, la lumière de là-haut y passe (dessous.dessus.ts). */
export const FENTES: readonly number[] = (() => { const l: number[] = []; for (let x = 7, i = 0; x < G.w; x += 9 + (i * 7 + (i >> 1)) % 5, i++) l.push(x); return l; })();

/** Le soleil arrêté vient du nord, bas. Sa tache sous le soupirail est peinte : tant que `sunColor` vaut 0, notre ombre reste entière au mur ; il ne s'allume qu'avec la porte. */
export const JOUR: Vec3 = { x: .3, y: -.5, z: .8 };
export const AMBIANCE: Ambience = {
  ambient: [.15, .15, .3], ambientGround: [.12, .115, .24],
  sunDir: JOUR, sunColor: [0, 0, 0], sunChannel: 'r',
  fog: [.09, .08, .19], fogAmount: .16, shafts: [], echo: 0,
};
/** La ruelle, par la porte grande ouverte. */
export const RUELLE: RGB = [1.25, .8, .4];
export const LUMIERES: readonly Light[] = [
  { id: 'soupirail', pos: { x: (G.soupirail.x0 + G.soupirail.x1) / 2 - 12, y: N + 34, z: 60 }, radius: 170, color: [1, .64, .38], intensity: .42, flicker: .03, castsShadow: false },
  // la nuit des caves : assez pour lire les bois, pas assez pour jouer. Sa source reste hors de l'image : plus haut, son halo faisait une bille bleue au bas du plancher
  { id: 'cave', pos: { x: 250, y: N + 300, z: 150 }, radius: 620, color: [.42, .5, 1], intensity: .4, flicker: 0, castsShadow: false },
  // ce que la trappe laisse tomber de là-haut
  { id: 'trappe', pos: { x: G.echelle.x + 6, y: N + 26, z: 120 }, radius: 130, color: [.7, .66, .9], intensity: .3, flicker: 0, castsShadow: false },
];

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const occ = (x0: number, y0: number, x1: number, y1: number, z1: number, z0 = 0): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0, z1, noSupport: true });
const E = G.etabli;
/** Ce que l'aile couvre de la fosse. */
export const PONT: Rect = { x: G.fosse.x0 - 14, y: N + 18, w: G.fosse.x1 - G.fosse.x0 + 28, h: 42 };

export const DESSOUS: RoomDef = {
  id: 'dessous',
  art: { id: 'dessous', w: G.w, h: G.h, albedo: 'art/rooms/dessous.albedo.png', geo: 'art/rooms/dessous.geo.png', mat: 'art/rooms/dessous.mat.png', sun: 'art/rooms/dessous.sun.png' },
  screens: [
    { id: 'planches', y: N, x0: G.planches.x0, x1: G.loge.x0, z0: 0, z1: 151 },
    { id: 'loge', y: N, x0: G.loge.x0, x1: G.loge.x1, z0: 0, z1: 151 },
  ],
  // le plateau de l'établi seul : ses pieds sont trop minces pour compter
  occluders: [occ(E.x0, E.y0, E.x1, E.y1, E.z, E.z - 3), occ(G.tambour.x0, N, G.tambour.x1, G.tambour.y1 - 6, 58)],
  solids: [
    box(-20, 0, G.w + 20, N + 4),
    box(G.tambour.x0, N, G.tambour.x1, G.tambour.y1), box(G.geant.x - 15, N, G.geant.x + 15, G.geant.y + 7), box(G.miroir.x0, N, G.miroir.x1, N + 14),
    box(E.x0, E.y0, E.x1, E.y1), box(G.malle.x0, N, G.malle.x1, G.malle.y1), box(-20, 0, G.ouest, G.h), box(G.est, 0, G.w + 20, G.h), box(-20, S, G.w + 20, G.h),
  ],
  voids: [box(G.fosse.x0, N, G.fosse.x1, S)],
  ambience: AMBIANCE, lights: LUMIERES.map(l => ({ ...l })),
  spawn: {
    start: { x: G.echelle.x, y: N + 20 }, pont: { x: G.fosse.x0 - 30, y: N + 40 }, loge: { x: G.fosse.x1 + 22, y: N + 44 }, porte: { x: 704, y: N + 46 },
    /** les deux places justes (voir docs/SOLUTIONS.md) */
    ailes: { x: 166, y: N + 96 }, maison: { x: G.rond.x, y: G.rond.y },
  },
  guet: { x: 122, y: N + 12, z: 92 },
  floors: [{ poly: box(0, 0, G.w, G.h), mat: 'wood' }],
  reach: 250, drips: [], motes: 50,
};
