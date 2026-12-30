/**
 * LE LAVOIR : définition de salle. Le générateur du décor (tools/rooms/lavoir.ts) lit CETTE géométrie :
 * dessin, collisions, écrans et ombres portées ne peuvent donc pas diverger.
 * D'ouest en est, le lieu dit ce qu'on y lavait : le linge, puis les malades, puis les morts.
 */
import type { Occluder, RoomDef, Screen, Vec2 } from '../core/types';

interface Box { id: string; x0: number; x1: number; y0: number; y1: number; h: number }
interface Cloth { id: string; y: number; x0: number; x1: number; z0: number; z1: number }

const H_DRAP = { z0: 18, z1: 84 };

export const LAVOIR_GEO = {
  w: 1040, h: 440,
  /** plan du mur nord ; bords praticables ouest, est et sud */
  wallY: 156, west: 24, east: 1016, south: 424,
  /** pilastres engagés dans le mur : axes et demi-largeur */
  pilasters: [178, 328, 478, 574, 724], pilasterHalf: 10,
  /** baies du mur nord : galerie du puits, alcôve du veilleur, escalier */
  gallery: { x0: 38, x1: 86, h: 82, depth: 26 },
  alcove: { x0: 612, x1: 686, h: 104, depth: 34 },
  stairs: { x0: 916, x1: 984, h: 108, depth: 22 },
  chain: { x: 897, z0: 30, z1: 112 },
  canal: { x0: 498, x1: 554 },
  /** le pont noyé, qui remonte à plat entre quatre poteaux : les hauts à l'est, où court la chaîne de la roue, les bas à l'ouest */
  bridge: { y0: 278, y1: 316, postX: 563, postN: 273, postS: 321, postH: 36, stubX: 490 },
  /** pierres noyées où seul le veilleur a pied */
  ford: { y0: 366, y1: 408 },
  pillars: [
    { x: 178, y: 231 }, { x: 328, y: 231 }, { x: 478, y: 231 }, { x: 724, y: 231 },
    { x: 178, y: 364 }, { x: 328, y: 364 }, { x: 724, y: 362 }, { x: 874, y: 362 },
  ], pillarR: 15, pillarH: 96,
  basins: [
    { id: 'linge', x0: 24, x1: 132, y0: 266, y1: 308, h: 17 },
    { id: 'malades', x0: 222, x1: 284, y0: 266, y1: 304, h: 17 },
    { id: 'morts', x0: 622, x1: 704, y0: 298, y1: 338, h: 17 },
  ] as Box[],
  /** dalles inclinées, tête (haute) à l'ouest */
  slabs: [
    { id: 'd1', x0: 218, x1: 288, y0: 396, y1: 424, h: 18 }, { id: 'd2', x0: 370, x1: 440, y0: 396, y1: 424, h: 18 },
    { id: 'd3', x0: 606, x1: 676, y0: 396, y1: 424, h: 18 }, { id: 'd4', x0: 764, x1: 834, y0: 396, y1: 424, h: 18 },
    { id: 'd5', x0: 936, x1: 1002, y0: 300, y1: 328, h: 18 },
  ] as Box[],
  /**
   * Pierres à battre le linge, seules tables du lieu. Une flamme est toujours plus haute que le pied d'un objet posé au sol :
   * sans elles, l'ombre du seau passe sous l'ourlet des draps et sous le bas du mur, et personne ne peut la reconnaître.
   */
  blocks: [
    { id: 'pierre_drap', x0: 370, x1: 414, y0: 258, y1: 276, h: 16 },
    { id: 'pierre_chaine', x0: 812, x1: 862, y0: 222, y1: 240, h: 16 },
  ] as Box[],
  /** meubles bas collés aux murs ou aux bassins */
  shelf: { x0: 120, x1: 166, y1: 168, h: 76 },
  buckets: { x0: 90, x1: 132, y0: 308, y1: 324 },
  /** affaires des morts, triées puis jetées en tas */
  clothes: { x0: 984, x1: 1016, y0: 196, y1: 244 },
  jarN: { x: 32, y: 172 }, jarsW: { x0: 24, x1: 52, y0: 398, y1: 424 }, jarsE: { x0: 966, x1: 1016, y0: 388, y1: 424 },
  cloths: [
    { id: 'drap_nord', y: 200, x0: 200, x1: 306, ...H_DRAP },
    { id: 'drap_canal', y: 231, x0: 348, x1: 458, ...H_DRAP },
    { id: 'drap_sud', y: 364, x0: 198, x1: 308, ...H_DRAP },
    { id: 'drap_est', y: 362, x0: 744, x1: 854, ...H_DRAP },
  ] as Cloth[],
  poles: [{ x: 194, y: 200 }, { x: 312, y: 200 }],
  braziers: { B1: { x: 82, y: 372 }, B2: { x: 380, y: 324 }, B3: { x: 826, y: 276 } },
  wheel: { x: 604, y: 236 },
  /** le lit bas contre le mur, au bord de l'eau : où s'agenouille celui qui le veille, tourné vers l'ouest ; le lit et sa caisse s'en déduisent (tools/chars/veilleur_veille.ts, GRABAT et MECHE) */
  chevet: { x: 620, y: 166, lit: { x0: 563, x1: 607, y1: 181 }, caisse: { x0: 601, x1: 607, y1: 189 }, meche: { x: 606, y: 186, z: 12 } },
  /** dessin d'enfant sur le mur nord : centre x et hauteur */
  kite: { x: 398, z: 31 },
} as const;
const G = LAVOIR_GEO;

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ring = (x: number, y: number, rx: number, ry = rx, n = 8): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });

/** Mur nord d'une seule pièce, creusé des trois baies ; les pilastres dépassent de 6 px. */
function northWall(): Vec2[] {
  const y = G.wallY, p: Vec2[] = [{ x: 0, y: 0 }, { x: 0, y }];
  const bay = (b: { x0: number; x1: number; depth: number }) => p.push({ x: b.x0, y }, { x: b.x0, y: y - b.depth }, { x: b.x1, y: y - b.depth }, { x: b.x1, y });
  bay(G.gallery); bay(G.alcove); bay(G.stairs);
  p.push({ x: G.w, y }, { x: G.w, y: 0 });
  return p;
}

const wall = (id: string, x0: number, x1: number, z0: number, z1: number): Screen => ({ id, y: G.wallY, x0, x1, z0, z1 });

export const LAVOIR: RoomDef = {
  id: 'lavoir',
  art: {
    id: 'lavoir', w: G.w, h: G.h,
    albedo: 'art/rooms/lavoir.albedo.png', geo: 'art/rooms/lavoir.geo.png', mat: 'art/rooms/lavoir.mat.png', sun: 'art/rooms/lavoir.sun.png',
  },
  screens: [
    // le mur clair où des mains retiennent la chaîne
    wall('mur_chaine', 738, 904, 10, 126),
    wall('mur_cerfvolant', 340, 466, 10, 118),
    wall('mur_bougies', 190, 316, 74, 118),
    // l'ourlet ondule de deux pixels autour de la ligne nominale : l'écran l'englobe
    ...G.cloths.map(c => ({ id: c.id, y: c.y, x0: c.x0 - 1, x1: c.x1 + 1, z0: c.z0 - 2, z1: c.z1 + 1, cloth: true, devant: true })),
  ],
  occluders: [
    ...G.pillars.map((p): Occluder => ({ kind: 'cyl', x: p.x, y: p.y, r: G.pillarR, z0: 0, z1: G.pillarH })),
    // boîtes arrêtées sous le niveau de l'eau (et sous le pied des dalles) : le dessus dessiné ne se fait jamais d'ombre à lui-même
    ...G.basins.map((b): Occluder => ({ kind: 'box', x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: 0, z1: b.h - 7, noSupport: true })),
    // la dalle de l'escalier est isolée au milieu du passage ; les autres touchent le bord sud, leur ombre sort de l'image
    ...G.slabs.filter(s => s.id === 'd5').map((s): Occluder => ({ kind: 'box', x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1, z0: 0, z1: 10, noSupport: true })),
    ...G.blocks.map((b): Occluder => ({ kind: 'box', x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: 0, z1: b.h, aimant: true })),
  ],
  solids: [
    northWall(),
    box(0, 0, G.west, G.h), box(G.east, 0, G.w, G.h), box(0, G.south, G.canal.x0, G.h), box(G.canal.x1, G.south, G.w, G.h),
    ...G.pilasters.map(x => box(x - G.pilasterHalf, G.wallY - 4, x + G.pilasterHalf, G.wallY + 2)),
    ...G.pillars.map(p => ring(p.x, p.y, 18, 13)),
    ...G.basins.map(b => box(b.x0, b.y0, b.x1, b.y1)), ...[...G.slabs, ...G.blocks].map(b => box(b.x0, b.y0, b.x1, b.y1)),
    box(G.shelf.x0, G.wallY, G.shelf.x1, G.shelf.y1), box(G.clothes.x0, G.clothes.y0, G.clothes.x1, G.clothes.y1),
    box(G.chevet.lit.x0, G.wallY, G.chevet.lit.x1, G.chevet.lit.y1), box(G.chevet.caisse.x0, G.chevet.lit.y1 - 1, G.chevet.caisse.x1, G.chevet.caisse.y1),
    box(G.jarsW.x0, G.jarsW.y0, G.jarsW.x1, G.jarsW.y1), box(G.jarsE.x0, G.jarsE.y0, G.jarsE.x1, G.jarsE.y1),
    // seaux de bois, perches, bornes du pont et cruche du coin se traversent : on ne bute que sur ce qui est gros
  ],
  // le gué fait partie du vide : le héros n'y a pas pied, le veilleur si
  voids: [box(G.canal.x0, G.wallY, G.canal.x1, G.h)],
  ambience: {
    ambient: [.155, .205, .365], ambientGround: [.112, .155, .295],
    sunDir: { x: -.12, y: -.88, z: .38 }, sunColor: [1, .6, .3],
    fog: [.09, .16, .26], fogAmount: .34,
    shafts: [{ x0: 937, x1: 961, top: 62, bottom: 304, slant: .075, strength: .42 }],
    echo: 0,
  },
  lights: [
    // lueur du dehors au sommet de l'escalier : ne porte pas d'ombre, pour laisser le mur de la chaîne au joueur
    { id: 'escalier', pos: { x: 950, y: 132, z: 66 }, radius: 128, color: [1, .56, .26], intensity: .8, flicker: .04, castsShadow: false },
  ],
  spawn: {
    start: { x: 62, y: 178 }, puits: { x: 62, y: 178 },
    /** reprises : berge ouest, berge est, pied de l'escalier */
    draps: { x: 150, y: 226 }, berge_ouest: { x: 446, y: 300 }, berge_est: { x: 586, y: 298 }, passerelle: { x: 586, y: 298 }, herse: { x: 950, y: 178 },
    ...G.braziers, roue: G.wheel, veilleur: { x: 649, y: 148 },
    /** rangé au coin du bassin des morts : il ne sert que de ce côté-ci */
    seau: { x: 716, y: 318 }, chaise: { x: 206, y: 408 },
    /** feu de la rive est : il éclaire les chaînes du pont et le géant endormi, vus de loin */
    feu_rive: { x: 648, y: 262 },
    chaine: { x: G.chain.x, y: 170 }, escalier: { x: 950, y: 140 }, cerfvolant_dessin: { x: G.kite.x, y: 168 },
    chaise_ideale: { x: 484, y: 298 }, gue_ouest: { x: 470, y: 387 }, gue_est: { x: 584, y: 387 },
    // boucle fermée : tour de la rive est, gué, tour de la rive ouest entre bassins et draps, gué, retour
    ronde0: { x: 649, y: 182 }, ronde1: { x: 790, y: 190 }, ronde2: { x: 904, y: 200 }, ronde3: { x: 914, y: 372 }, ronde4: { x: 886, y: 400 }, ronde5: { x: 850, y: 384 },
    ronde6: { x: 748, y: 384 }, ronde7: { x: 716, y: 400 }, ronde8: { x: 682, y: 372 }, ronde9: { x: 584, y: 372 }, ronde10: { x: 466, y: 380 }, ronde11: { x: 360, y: 384 },
    ronde12: { x: 328, y: 401 }, ronde13: { x: 298, y: 384 }, ronde14: { x: 210, y: 384 }, ronde15: { x: 180, y: 401 }, ronde16: { x: 138, y: 372 }, ronde17: { x: 176, y: 300 },
    ronde18: { x: 209, y: 252 }, ronde19: { x: 253, y: 234 }, ronde20: { x: 299, y: 254 }, ronde21: { x: 336, y: 292 }, ronde22: { x: 440, y: 298 }, ronde23: { x: 466, y: 384 },
    ronde24: { x: 584, y: 384 }, ronde25: { x: 588, y: 288 },
  },
  floors: [
    { poly: ring(178, 300, 40, 15, 12), mat: 'water' }, { poly: ring(446, 392, 38, 17, 12), mat: 'water' },
    { poly: ring(604, 378, 40, 14, 12), mat: 'water' },
  ],
  drips: [{ x: 254, y: 200, z: 18 }, { x: 402, y: 231, z: 18 }, { x: 526, y: 220, z: 140 }, { x: 526, y: 340, z: 150 }, { x: 178, y: 300, z: 140 }, { x: 798, y: 362, z: 18 }, { x: 446, y: 392, z: 140 }, { x: 664, y: 318, z: 130 }],
  motes: 26,
};

/**
 * Bandes d'images animées par le niveau : <file>.albedo/geo/mat.png, `frames` images côte à côte de w x h.
 * `at` = où poser l'ancre (ax, ay) dans la salle.
 */
export const LAVOIR_SPRITES = {
  /** 0 = au fond de l'eau, dernière = à fleur des deux rives ; un pixel par image. Ancre : bord nord (donc derrière qui le traverse). */
  pont: { file: 'art/rooms/lavoir.pont', frames: 19, w: 76, h: 106, ax: 10, ay: 48, at: { x: G.canal.x0, y: G.bridge.y0 + 2 } },
  /** ses deux chaînes du sud, devant qui le traverse */
  pont_chaines: { file: 'art/rooms/lavoir.pont_chaines', frames: 19, w: 76, h: 48, ax: 10, ay: 38, at: { x: G.canal.x0, y: G.bridge.postS + 2 } },
  /** 0 = baissée, dernière = remontée dans son logement, pointes encore visibles */
  herse: { file: 'art/rooms/lavoir.herse', frames: 9, w: 72, h: 112, ax: 36, ay: 110, at: { x: (G.stairs.x0 + G.stairs.x1) / 2, y: G.wallY - 1 } },
  /** un tour complet, dans le sens des aiguilles ; la première image est celle de l'objet posé là */
  roue: { file: 'art/rooms/lavoir.roue', frames: 32, w: 32, h: 44, ax: 16, ay: 37, at: G.wheel },
} as const;
