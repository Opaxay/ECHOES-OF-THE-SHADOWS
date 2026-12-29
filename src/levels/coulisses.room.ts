/**
 * LES COULISSES : définition de salle. Le peintre (tools/rooms/coulisses.ts), les collisions et la logique lisent CETTE géométrie.
 * Deux images de 480 px qui se recouvrent sur le magasin des décors :
 *  - à l'ouest, le mur de lattes, deux croix de craie, un pantin de bois sur la petite, et la lampe à pied qui fait son ombre ;
 *  - à l'est, le mur du treuil, ses deux crochets, et la toile de nuit qui bouche le passage vers la scène.
 * Au-dessus du cadre ordinaire (z > 142), les cintres : on ne les voit qu'en entrant, et quand la toile monte.
 */
import type { Ambience, ItemId, Light, Occluder, Rect, RoomDef, Vec2, Vec3 } from '../core/types';

/** pied du mur du fond ; bord sud du plancher */
const N = 264, S = 376;
/** milieu des deux crochets : tout le compte du treuil s'en déduit */
const X0 = 640;
/** la petite croix de craie, où quelqu'un attend ; la grande est à côté, vide */
const PETITE: Vec2 = { x: 232, y: N + 32 };

export const COULISSES_GEO = {
  w: 960, h: 392, nord: N, sud: S, ouest: 14, est: 926,
  /** haut du cadre ordinaire, en px de l'image du décor */
  cadre: 122,
  velours: { x0: 0, x1: 46 },
  lattes: { x0: 92, x1: 352, h: 146 },
  croix: { petite: PETITE, grande: { x: PETITE.x - 48, y: N + 44 } as Vec2 }, lampe: { x: PETITE.x - 14, y: PETITE.y + 44 } as Vec2,
  /** au mur, à la craie, deux chapeaux, le même : `e`, sa taille ; `k`, ce qu'une ombre a grandi quand il lui va. Une flamme basse là où est la lampe, et chaque croix a le sien (src/levels/coulisses.craie.ts) */
  chapeaux: { grand: { x: PETITE.x - 91, z: 100, e: 1.04, k: 2.27 }, petit: { x: PETITE.x + 10, z: 77, e: .78, k: 1.69 } },
  /** le signe creusé dans le mur, entre les deux */
  signe: { x: PETITE.x - 36, z: 100 },
  /** châssis rangés debout, vus de dos ; la malle aux étoffes ; le tableau où chaque chose avait sa place */
  chassis: { x0: 366, x1: 468, y1: N + 24, h: 132 },
  malle: { x0: 488, x1: 548, y1: N + 20, h: 26 },
  tableau: { x0: 474, x1: 562, z0: 44, z1: 134 },
  /** le mur du treuil. `crochets` : la marque pâle de deux poids ronds, même taille, même hauteur */
  treuil: { x0: 572, x1: 764, h: 146 },
  crochets: { x: X0, ecart: 22, z: 70, r: 13.5 },
  /** la poutre des poulies : les cordes vont d'elle aux crochets et à la toile */
  poutre: { x0: 566, x1: 926, z0: 127, z1: 137 },
  tambour: { x: 742, y: N + 19, z: 27, r: 17, x0: 720, x1: 764, y1: N + 18 },
  /** le passage, et la toile peinte qui le bouche */
  passage: { x0: 784, x1: 888, h: 116, fond: N - 44 },
  toile: { x: 836, y: N + 4, w: 108, h: 120, monte: 104 },
} as const;
const G = COULISSES_GEO;

/** Ce qui se prend ici, à sa place, de face. Le cerceau attend au pied du tableau des accessoires ; le petit pantin, sur sa croix. */
export const PLACES: readonly { id: ItemId; x: number; y: number }[] = [{ id: 'cerceau', x: 560, y: N + 24 }, { id: 'mannequin', x: PETITE.x, y: PETITE.y }];

/** Le jour de la scène vient du nord, bas : par la toile (r : un trait dessous, les trous des étoiles), puis à flots (g). */
export const JOUR: Vec3 = { x: -.16, y: -.82, z: .55 };
export const AMBIANCE: Ambience = {
  ambient: [.15, .15, .29], ambientGround: [.115, .11, .22],
  sunDir: JOUR, sunColor: [1.05, .66, .3], sunChannel: 'r',
  fog: [.1, .09, .2], fogAmount: .16,
  // le toit a des fentes : la poussière des cintres y prend le soir
  shafts: [/* celle-ci tombe sur la petite croix : même sans lampe, on voit qu'il attend */ { x0: PETITE.x - 72, x1: PETITE.x - 52, top: 0, bottom: PETITE.y - 60, slant: .3, strength: .2 }, { x0: 402, x1: 424, top: 0, bottom: 262, slant: .3, strength: .24 }, { x0: 588, x1: 598, top: 0, bottom: 220, slant: .3, strength: .16 }], echo: 0,
};
export const LUMIERES: readonly Light[] = [
  // le jour de la fente, sur le petit qui attend
  { id: 'fente', pos: { x: PETITE.x - 12, y: PETITE.y + 34, z: 96 }, radius: 100, color: [.56, .66, 1.1], intensity: .42, flicker: 0, castsShadow: false, lointaine: true },
  // ce que la toile laisse passer de la scène
  { id: 'toile', pos: { x: G.toile.x, y: N + 16, z: 34 }, radius: 150, color: [1.05, .62, .34], intensity: .34, flicker: .06, castsShadow: false },
  // la nuit des cintres : assez pour lire les bois, pas assez pour jouer
  { id: 'lucarne', pos: { x: 470, y: N + 330, z: 200 }, radius: 760, color: [.42, .5, 1], intensity: .42, flicker: 0, castsShadow: false },
];
/** Le cadre où l'on joue ; à l'entrée, la vue descend des cintres jusqu'à lui. */
export const CADRE: Rect = { x: 0, y: G.cadre, w: G.w, h: G.h - G.cadre };

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const occ = (x0: number, y0: number, x1: number, y1: number, z1: number, z0 = 0): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0, z1, noSupport: true });
/** Ce qui ferme le passage tant que la toile est basse. */
export const FERME: Vec2[] = box(G.passage.x0 - 4, N - 40, G.passage.x1 + 4, N + 6);

export const COULISSES: RoomDef = {
  id: 'coulisses',
  art: { id: 'coulisses', w: G.w, h: G.h, albedo: 'art/rooms/coulisses.albedo.png', geo: 'art/rooms/coulisses.geo.png', mat: 'art/rooms/coulisses.mat.png', sun: 'art/rooms/coulisses.sun.png' },
  screens: [
    { id: 'lattes', y: N, x0: G.lattes.x0, x1: G.lattes.x1, z0: 0, z1: G.lattes.h },
    { id: 'treuil', y: N, x0: G.treuil.x0, x1: G.treuil.x1, z0: 0, z1: G.poutre.z0 },
  ],
  occluders: [
    occ(G.chassis.x0, N, G.chassis.x1, G.chassis.y1, G.chassis.h), occ(G.malle.x0, N, G.malle.x1, G.malle.y1, G.malle.h),
    occ(G.tambour.x0, N, G.tambour.x1, G.tambour.y1 - 4, 24),
  ],
  solids: [
    box(-20, 0, G.passage.x0, N + 4), box(G.passage.x1, 0, G.w + 20, N + 4), box(G.passage.x0, 0, G.passage.x1, N - 34),
    box(G.chassis.x0 - 4, N, G.chassis.x1 + 3, G.chassis.y1 + 3), box(G.malle.x0 - 2, N, G.malle.x1 + 2, G.malle.y1 + 2), box(G.tambour.x0, N, G.tambour.x1, G.tambour.y1 + 2),
    box(-20, 0, G.ouest, G.h), box(G.est, 0, G.w + 20, G.h), box(-20, S, G.w + 20, G.h),
  ],
  voids: [],
  ambience: AMBIANCE, lights: LUMIERES.map(l => ({ ...l })),
  spawn: {
    start: { x: 74, y: 338 }, ouvert: { x: 760, y: 312 }, retour: { x: G.toile.x, y: N + 16 },
    /** une place juste pour chaque chose (voir docs/SOLUTIONS.md) */
    rond: { x: X0, y: N + 30 }, gauche: { x: X0 - 46, y: N + 90 }, droite: { x: X0 + 46, y: N + 96 },
  },
  guet: { x: 452, y: N + 8, z: G.chassis.h + 1 },
  floors: [{ poly: box(0, 0, G.w, G.h), mat: 'wood' }],
  // les deux lampes doivent porter jusqu'au mur quand on recule pour comparer leurs ombres
  reach: 215, drips: [], motes: 60,
};
