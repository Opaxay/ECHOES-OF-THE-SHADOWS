/** L'ACCUEIL : un mur, une lanterne. Le décor (tools/rooms/accueil.ts) et la scène (src/ui/accueil.ts) lisent CETTE géométrie. */
import type { RoomDef } from '../core/types';

export const ACCUEIL_GEO = {
  w: 560, h: 340,
  /** pied du mur ; il monte jusqu'à la crête, plus haute que tout ce qui s'y projette */
  wallY: 268,
  /** cadrage au repos : le haut de l'image est du ciel, le bas du dallage */
  cam: { x: 40, y: 64 }, camHaut: 0,
  /** où se tient celui qui porte la lanterne, et l'axe des grandes ombres */
  hero: { x: 384, y: 313 }, axe: 384,
  /** le soleil arrêté, dans la couche du ciel : au repos, il dépasse à peine de la brèche */
  lueur: { x: 418, y: 87, r: 27, horizon: 106 }, perchoir: { x: 352 },
} as const;
const G = ACCUEIL_GEO;

/** Hauteur du mur en x : une ruine, des assises mangées par le haut, plus basses là où le soleil brûle derrière. [x, hauteur] */
const CRETE = [[0, 196], [34, 186], [58, 178], [96, 184], [118, 196], [206, 190], [232, 180], [262, 186], [330, 180], [368, 172], [392, 160], [412, 146], [430, 124], [464, 130], [478, 146], [498, 162], [516, 174], [536, 190]] as const;
export function crete(x: number): number { let h: number = CRETE[0]![1]; for (const [a, z] of CRETE) if (x >= a) h = z; return h; }

export const ACCUEIL: RoomDef = {
  id: 'accueil',
  art: { id: 'accueil', w: G.w, h: G.h, albedo: 'art/rooms/accueil.albedo.png', geo: 'art/rooms/accueil.geo.png', mat: 'art/rooms/accueil.mat.png', layers: [{ image: 'art/rooms/accueil.ciel.png', vitesse: .2, x: 0, y: 0 }] },
  screens: [{ id: 'mur', y: G.wallY, x0: 0, x1: G.w, z0: 0, z1: 196 }],
  occluders: [], solids: [], voids: [], lights: [], spawn: { start: { ...G.hero } },
  ambience: { ambient: [.21, .16, .36], ambientGround: [.13, .1, .27], sunDir: { x: 0, y: 0, z: 1 }, sunColor: [0, 0, 0], fog: [.16, .1, .24], fogAmount: .3, shafts: [], echo: 0 },
};

/** Le même mur, de l'autre côté : la crête s'y lit à l'envers. */
export const creteDos = (x: number) => crete(G.w - 1 - x);
export const ACCUEIL_DOS = { enfant: { x: 372, z: 14 }, cerfvolant: { x: 420, z: 124 }, lanterne: { x: 330, y: 303 }, perchoir: { x: G.w - 1 - G.perchoir.x } } as const;
export const DOS: RoomDef = {
  id: 'accueil_dos',
  art: { id: 'accueil_dos', w: G.w, h: G.h, albedo: 'art/rooms/accueil_dos.albedo.png', geo: 'art/rooms/accueil_dos.geo.png', mat: 'art/rooms/accueil_dos.mat.png', sun: 'art/rooms/accueil_dos.sun.png', layers: [{ image: 'art/rooms/accueil_dos.ciel.png', vitesse: .2, x: 0, y: 0 }] },
  screens: [], occluders: [], solids: [], voids: [], lights: [], spawn: { start: { ...ACCUEIL_DOS.lanterne } },
  ambience: { ambient: [.52, .52, .72], ambientGround: [.46, .47, .64], sunDir: { x: .38, y: .62, z: .68 }, sunColor: [.5, .54, .52], fog: [.8, .76, .8], fogAmount: .05, shafts: [], echo: 0 },
};
