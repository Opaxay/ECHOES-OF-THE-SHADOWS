/**
 * LE FOYER : la même maison que `seuil`, par ses deux côtés. En haut de l'image, la salle, aux coordonnées exactes de seuil.room.ts ;
 * dessous, la façade et la terrasse, vues de dehors. Un seul lieu, deux vues : on passe de l'une à l'autre par la porte.
 * Le peintre (tools/rooms/foyer.ts) lit ces cotes.
 */
import type { RoomDef, Vec2 } from '../core/types';
import { PLAN as S, SEUIL } from './seuil.room';

export const PLAN = {
  w: S.w, h: 700,
  /** la façade : pied du mur, milieu de la porte, angle ouest de la maison, dessous de l'avant-toit */
  nord: 560, porte: 408, angle: 248, toit: 122,
  /** même écart qu'à l'intérieur entre la porte et la fenêtre, à l'envers */
  fenetre: { x0: 408 - 103 - 18, z0: 46, w: 37, h: 46 },
  parapet: { y: 634, z: 17 },
  /** le mur du voisin, de dos, qui ferme la vue à l'est */
  voisin: 508,
  /** l'image s'arrête là */
  fin: 566,
  /** les poings : à hauteur d'homme, de part et d'autre du joint */
  coups: [[-13, 37], [-7, 39], [2, 40], [8, 42]] as readonly (readonly [number, number])[],
  /** par où regarder la ville, une fois les volets rouverts : une image placée loin de tout, voir `foyer.ville.ts` */
  ville: { x: 0, y: 2000 },
} as const;
const P = PLAN;
const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** La trappe fermée se franchit à pied : elle n'est un trou qu'une fois ouverte. */
export const TROU = quad(S.trappe.x0, S.trappe.y0, S.trappe.x1, S.trappe.y1);
const estTrappe = (p: Vec2[]) => p[0]!.x === S.trappe.x0 && p[0]!.y === S.trappe.y0;

/** Les deux vues, pour la caméra. */
export const VUES = { dehors: { x: 0, y: P.nord - 178, w: P.fin, h: 270 }, dedans: { x: 0, y: 0, w: S.w, h: S.h } } as const;

export const FOYER: RoomDef = {
  id: 'foyer',
  art: { id: 'foyer', w: P.w, h: P.h, albedo: 'art/rooms/foyer.albedo.png', geo: 'art/rooms/foyer.geo.png', mat: 'art/rooms/foyer.mat.png' },
  screens: [...SEUIL.screens, { id: 'facade', y: P.nord, x0: P.angle, x1: P.voisin, z0: 0, z1: P.toit }],
  occluders: SEUIL.occluders,
  solids: [
    ...SEUIL.solids.filter(p => !estTrappe(p)),
    quad(0, S.h, P.w, P.nord + 4), quad(P.voisin - 20, P.nord, P.w, P.h), quad(0, P.parapet.y - 9, P.w, P.h), quad(-20, P.nord, 8, P.h),
  ],
  voids: [],
  ambience: { ambient: [.1, .09, .22], ambientGround: [.07, .06, .16], sunDir: { x: 0, y: 1, z: 1 }, sunColor: [0, 0, 0], fog: [.03, .02, .08], fogAmount: 0, shafts: [], echo: 0 },
  // en bas, derrière nous, la ville a rallumé ses fenêtres : elle dore le dos du parapet
  lights: [
    { id: 'ville_a', pos: { x: 150, y: P.parapet.y + 62, z: 4 }, radius: 190, color: [1, .62, .26], intensity: .5, flicker: .05, castsShadow: false },
    { id: 'ville_b', pos: { x: 400, y: P.parapet.y + 66, z: 0 }, radius: 210, color: [1, .6, .26], intensity: .5, flicker: .05, castsShadow: false },
  ],
  spawn: {
    ...SEUIL.spawn, start: { x: 40, y: P.nord + 40 }, porte: { x: P.porte, y: P.nord + 24 },
    dedans: { x: S.porte.x0 + 23, y: S.mur + 34 },
  },
  floors: [{ poly: quad(0, P.nord, P.w, P.h), mat: 'stone' }, ...(SEUIL.floors ?? [])],
  motes: 24, reach: 900,
};
