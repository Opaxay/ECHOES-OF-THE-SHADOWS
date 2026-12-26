/**
 * L'ATELIER : définition de salle. Une seule image, petite, sous la pente du toit. Le peintre (tools/rooms/atelier.ts), la logique et les essais lisent ces cotes.
 * Tout tient à un écart de profondeur : le cerf-volant pend entre le chemin de la lampe et le mur. Quand elle s'en va vers l'ouest, son ombre à lui file vers l'est,
 * grandit, et passe au-dessus du lit.
 */
import type { Occluder, RoomDef, Vec2, Vec3 } from '../core/types';

const MUR = 146, X0 = 22, X1 = 458, BAS = 256;
export const PLAN = {
  w: 480, h: 270, mur: MUR, x0: X0, x1: X1, bas: BAS,
  /** hauteur du mur sous la pente, à chaque x */
  toit: (x: number) => Math.min(112, 72 + Math.min(x - X0, X1 - x) * .65),
  poteaux: [106, 296] as readonly number[], /** l'entrait : la poutre où tout pend */ entrait: { z0: 99, z1: 108 },
  /** par où l'on arrive, et par où il rentre chez lui */
  entree: { x0: 30, x1: 74 },
  /** la porte du fond, celle qu'on prendra */
  porte: { x: 150, demi: 17, z: 62 },
  /** le grand cerf-volant, pendu devant elle ; `haut` : de combien le fil le tient au-dessus du sol, `cede` : ce qu'il en descend avant qu'elle ouvre la main */
  cerf: { x: 150, y: 174, haut: 20, cede: 15 }, /** rendu, il se couche contre la porte, la tête à droite */ rendu: { x: 137, y: 166 }, /** où passe le fil, sous la poutre */ crochets: [{ x: 152, z: 97 }, { x: 251, z: 97 }] as readonly { x: number; z: number }[],
  lit: { x0: 222, x1: 278, y0: 156, y1: 172, z: 12 }, /** elle, sur le mur */ couche: { x: 250, scale: 1.2 },
  /** le tapis usé par deux genoux, tout contre le lit à hauteur de l'oreiller, et le rond que la lampe a laissé à leur gauche : quand elle part, elle ne traverse personne */
  genoux: { x: 274, y: 180 }, rond: { x: 252, y: 190 }, tapis: { x: 260, y: 188, rx: 35, ry: 13 },
  caisse: { x0: 285, x1: 301, y0: 157, y1: 168, z: 12 },
  etabli: { x0: 314, x1: 440, y0: 148, y1: 167, z: 24 }, patron: { x: 372, z: 66 }, jour: { x0: 414, x1: 432, z0: 52, z1: 74 },
  /** ses pas, un soir : du chevet à la porte, un arrêt, et dehors */
  chemin: [{ x: 247, y: 190 }, { x: 212, y: 200 }, { x: 74, y: 202 }, { x: 54, y: 205 }, { x: 50, y: 292 }] as readonly Vec2[], /** rang du seuil où il se retourne */ seuil: 3,
  /** où roule la bobine */ roule: { x: 188, y: 197 },
  /** où l'on frappe, une fois */ dos: { x: 108, y: 222 },
} as const;
const P = PLAN;

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const bloc = (o: { x0: number; x1: number; y0: number; y1: number; z: number }): Occluder => ({ kind: 'box', x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, z0: 0, z1: o.z });
const solide = (o: { x0: number; x1: number; y0: number; y1: number }) => quad(o.x0, o.y0 - 12, o.x1, o.y1 + 2);

export const ATELIER: RoomDef = {
  id: 'atelier',
  art: { id: 'atelier', w: P.w, h: P.h, albedo: 'art/rooms/atelier.albedo.png', geo: 'art/rooms/atelier.geo.png', mat: 'art/rooms/atelier.mat.png' },
  screens: [{ id: 'chevet', y: MUR, x0: X0, x1: X1, z0: 0, z1: 112 }],
  occluders: [bloc(P.lit), bloc(P.caisse), bloc(P.etabli)],
  solids: [
    quad(-20, 0, P.w + 20, MUR + 5), quad(-20, 0, X0 + 4, P.h + 20), quad(X1 - 4, 0, P.w + 20, P.h + 20), quad(-20, BAS - 2, P.entree.x0, P.h + 30), quad(P.entree.x1, BAS - 2, P.w + 20, P.h + 30), quad(P.entree.x0 - 4, 265, P.entree.x1 + 4, P.h + 40), // on ne redescend pas : c'est par là qu'il rentre, lui
    solide(P.lit), solide(P.caisse), solide(P.etabli), quad(26, MUR, 96, MUR + 13),
  ],
  voids: [],
  ambience: {
    ambient: [.2, .155, .235], ambientGround: [.16, .125, .2], sunDir: { x: .1, y: -.965, z: .24 }, sunColor: [.5, .32, .16], fog: [.16, .1, .16], fogAmount: .1,
    shafts: [{ x0: P.jour.x0 - 2, x1: P.jour.x1 - 2, top: MUR - P.jour.z1, bottom: 226, slant: -.34, strength: .2 }], echo: 0,
  },
  lights: [
    { id: 'jour', pos: { x: 416, y: 176, z: 34 }, radius: 92, color: [1, .62, .3], intensity: .34, flicker: 0, castsShadow: false },
    { id: 'couloir', pos: { x: 52, y: 280, z: 16 }, radius: 96, color: [.42, .5, .82], intensity: .5, flicker: 0, castsShadow: false },
  ],
  spawn: { start: { x: 52, y: 246 }, main: { x: 214, y: 200 }, sommeil: { x: 214, y: 200 } },
  floors: [{ poly: quad(0, 0, P.w, P.h + 30), mat: 'wood' }],
  guet: { x: 326, y: MUR + 6, z: 108 } satisfies Vec3, motes: 34, reach: 170,
};
