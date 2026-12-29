/**
 * LA FONDERIE : définition de salle. Le peintre (tools/rooms/fonderie.ts) lit CETTE géométrie.
 * D'ouest en est : la porte du dortoir, le mur où l'on fait ses adieux, le bas-relief, puis la grande porte. Au sud de la porte, le moule.
 * Entre le four et le mur, une enclume, et quelqu'un qui bat le fer : on passe derrière lui.
 *
 * Deux règles de construction :
 *  - la grande porte EST le grand mur, et elle est exactement aussi large que le moule : ce qui en est sorti est passé par là ;
 *  - le moule est le contour du puits (PUITS_GEO), réduit, avec la tache de jour au même endroit.
 *
 * L'énigme tient dans une image de 480 x 270 : le mur est vu sur 150 px de haut, le sol devant lui sur 128.
 * Le son part de la tête du héros (OREILLE), donc plus bas que le sommet des choses et plus haut que leur pied.
 */
import type { Occluder, RoomDef, Screen, Vec2, Vec3 } from '../core/types';
import { FORGE, MAIN } from '../art/forge';
import { PUITS_GEO, southRim, wallFoot } from './puits.room';

/** d'où part le bruit que fait le héros */
export const OREILLE = 26;

const CX = 790, NORD = 286, K = .625;
export const FONDERIE_GEO = {
  w: 1080, h: 500,
  /** pied du mur nord ; bords praticables */
  wallY: 150, west: 26, east: 1054, south: 478,
  /** la porte du dortoir : lourde, elle s'est refermée derrière nous. On ne revient pas, et ça se voit : des battants clos, pas une arche ouverte */
  entree: { x0: 46, x1: 98, h: 92, depth: 7 },
  /** pilastres engagés : axes et demi-largeur */
  pilastres: [118, 402, 560, 1020], pilastreHalf: 11,
  /** mur nu et clair où joue la veillée */
  veillee: { x0: 132, x1: 388, z0: 0, z1: 92 },
  /** la place des adieux, au sol : un tas, et la marque de la lampe, deux pas à droite, trois devant */
  adieu: { tas: { x: 262, y: 172 }, lampe: { x: 286, y: 208 } },
  /** planches à trousser, de la plus grande à la plus petite : [x du bord droit, hauteur] */
  gabarits: [[166, 46], [202, 45], [238, 46], [274, 44], [310, 45], [342, 38], [366, 20]] as [number, number][],
  relief: { x0: 416, x1: 546, z0: 20, z1: 122 },
  /** les deux battants coulissent de `course` px chacun, derrière les jambages */
  porte: { cx: CX, x0: 575, x1: 1005, course: 42, anneaux: [CX - 128, CX + 128],
    /** le troisième, à hauteur d'enfant */ petit: { x: 756, z: 25 },
    /** une planche clouée sur le battant : la taille de quelqu'un, coupée au couteau chaque fois qu'il avait grandi. La dernière est la bonne hauteur. Elle touche la place, sur la marche : la main qui se tend au-dessus a les doigts sur le bois. */ encoches: { x0: 735, x1: 745, z1: 92, z: MAIN.encoches } },
  /** le moule : contour du puits x K */
  moule: { cx: CX, y0: NORD, k: K, x0: CX + (PUITS_GEO.rim.x0 - PUITS_GEO.cx) * K, x1: CX + (PUITS_GEO.rim.x1 - PUITS_GEO.cx) * K, yc: NORD + (PUITS_GEO.rim.y - PUITS_GEO.wallY) * K, y1: NORD + (PUITS_GEO.rim.south - PUITS_GEO.wallY) * K,
    /** tache de jour froid : la même que dans la première salle du jeu */
    jour: { x: CX + (PUITS_GEO.sun.x - PUITS_GEO.cx) * K, y: NORD + (PUITS_GEO.sun.y - PUITS_GEO.wallY) * K, rx: PUITS_GEO.sun.rx * K, ry: PUITS_GEO.sun.ry * K } },
  /** rails : la voie étroite porte le chariot, la large a porté la cloche */
  rails: { etroite: 15, large: 172, y0: 150, y1: 280 },
  /**
   * Le chariot de l'Ancien : une robe et une cloche sur un bâti, qu'on promène. Crans de la voie (y du centre), du plus près de la porte au plus loin.
   * Il attend au dernier : de là, son ombre de bruit déborde du mur et n'est plus que du noir. Il faut l'avancer pour qu'elle redevienne quelqu'un.
   */
  chariot: { x: CX, crans: [178, 202, 226, 248], depart: 3, demi: { x: 20, y: 11 } },
  /** une marche basse au pied de la porte, creusée au milieu : la place de quelqu'un de petit. Ce qu'on y pose se lit au mur à la hauteur de la dernière encoche ; posé au sol, il manque six pixels et le son en mange trois autres. On y monte aussi soi-même (fonderie.ts, `monter`) : la main répond. */
  marche: { x0: 711, x1: 749, y0: 160, y1: 180, h: 6, place: 730 },
  /** l'enclume sur son billot ; le forgeron se tient à l'ouest, de profil (src/art/forge.ts) */
  enclume: { x: 208 + FORGE.enclume.x, y: 267 + FORGE.enclume.y, h: FORGE.enclume.h }, forgeron: { x: 208, y: 267 },
  /** cloches retournées pleines de braises : x, y, rayon, hauteur du bord */
  braises: [{ x: 146, y: 176, r: 12, h: 24 }, { x: 384, y: 180, r: 12, h: 24 }, { x: 602, y: 178, r: 13, h: 26 }, { x: 980, y: 178, r: 13, h: 26 }, { x: 1041, y: 398, r: 12, h: 24 }, { x: 548, y: 446, r: 12, h: 24 }],
  /** four à coupole : la gueule regarde vers nous */
  four: { x0: 40, x1: 178, y0: 296, y1: 352, h: 104, gueule: { x: 109, half: 21, h: 40 } },
  soufflet: { x0: 186, x1: 262, y0: 322, y1: 350, h: 30 },
  /** rigole de coulée, à fleur de sol : du four au moule */
  rigole: [{ x: 109, y: 354 }, { x: 109, y: 386 }, { x: 540, y: 386 }, { x: 584, y: 368 }],
  /** chapes de terre enterrées à mi-corps le long de la rigole : x, y, rayon, hauteur */
  chapes: [{ x: 300, y: 362, r: 17, h: 30 }, { x: 356, y: 362, r: 17, h: 30 }, { x: 412, y: 362, r: 17, h: 30 }, { x: 468, y: 362, r: 17, h: 30 }],
  /** la goutte tombe du haut dans le seau ; entre elle et le bas-relief pend la poche de coulée */
  goutte: { x: 482, y: 262, z: 210 },
  /** une autre, juste après, tombe ailleurs, dans une flaque : le trou noir de la poche saute d'une place à l'autre */
  goutte2: { x: 436, y: 252, z: 210 }, poche: { x: 482, y: 196, z0: 40, z1: 58, r: 9 },
} as const;
const G = FONDERIE_GEO, M = G.moule;

/** Bord du moule au nord et au sud pour une colonne x (contour du puits, réduit). */
export const mouleNord = (x: number) => M.y0 + (wallFoot(PUITS_GEO.cx + (x - M.cx) / M.k) - PUITS_GEO.wallY) * M.k;
export const mouleSud = (x: number) => M.y0 + (southRim(PUITS_GEO.cx + (x - M.cx) / M.k) - PUITS_GEO.wallY) * M.k;
export const dansMoule = (x: number, y: number) => x > M.x0 && x < M.x1 && y > mouleNord(x) && y < mouleSud(x);

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ring = (x: number, y: number, rx: number, ry = rx, n = 10): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });
/** Contour du moule en polygone, dans le sens des aiguilles. */
function mouleBord(): Vec2[] {
  const n = 24, xs = Array.from({ length: n + 1 }, (_, i) => M.cx - Math.cos(i / n * Math.PI) * (M.x1 - M.x0) / 2 * .9995);
  return [...xs.map(x => ({ x, y: Math.min(mouleNord(x), M.yc) })), ...xs.reverse().slice(1, -1).map(x => ({ x, y: Math.max(mouleSud(x), M.yc) }))];
}
/** La grande porte fermée : à retirer de `solids` quand elle s'ouvre. */
export const PORTE_FERMEE: Vec2[] = box(G.porte.cx - G.porte.course, 0, G.porte.cx + G.porte.course, G.wallY + 2);
function murNord(): Vec2[] {
  const y = G.wallY, e = G.entree, c = G.porte.course;
  return [{ x: 0, y: 0 }, { x: 0, y }, { x: e.x0, y }, { x: e.x0, y: y - e.depth }, { x: e.x1, y: y - e.depth }, { x: e.x1, y }, { x: G.porte.cx - c, y }, { x: G.porte.cx - c, y: y - 40 }, { x: G.porte.cx + c, y: y - 40 }, { x: G.porte.cx + c, y }, { x: G.w, y }, { x: G.w, y: 0 }];
}
const mur = (id: string, x0: number, x1: number, z0: number, z1: number): Screen => ({ id, y: G.wallY, x0, x1, z0, z1 });

/** ce qui reste d'une chose posée sous sa propre flamme : px */
const SOCLE = { r: 5, z0: 0, z1: 6 };

export const FONDERIE: RoomDef = {
  id: 'fonderie',
  art: { id: 'fonderie', w: G.w, h: G.h, albedo: 'art/rooms/fonderie.albedo.png', geo: 'art/rooms/fonderie.geo.png', mat: 'art/rooms/fonderie.mat.png', sun: 'art/rooms/fonderie.sun.png' },
  screens: [
    mur('mur_veillee', G.veillee.x0, G.veillee.x1, G.veillee.z0, G.veillee.z1),
    mur('relief', G.relief.x0, G.relief.x1, G.relief.z0, G.relief.z1),
    // toute la porte, du sol au linteau : c'est là que le bruit dessine
    mur('porte', G.porte.x0, G.porte.x1, 0, 148),
  ],
  occluders: [
    { kind: 'box', x0: G.marche.x0, x1: G.marche.x1, y0: G.marche.y0, y1: G.marche.y1, z0: 0, z1: G.marche.h },
    // l'enclume et les braises brûlent juste au-dessus d'elles-mêmes : à leur vraie taille, elles se jetaient aux pieds un grand rond noir. Ce qui arrête la lumière tient donc sous leur socle, et leur ombre avec
    { kind: 'cyl', x: G.enclume.x + 1, y: G.enclume.y + 1, ...SOCLE, noSupport: true },
    ...G.braises.map((b): Occluder => ({ kind: 'cyl', x: b.x, y: b.y, ...SOCLE, noSupport: true })),
    { kind: 'box', x0: G.four.x0 + 6, x1: G.four.x1 - 6, y0: G.four.y0 + 8, y1: G.four.y1 - 10, z0: 0, z1: G.four.h - 30 },
    { kind: 'box', x0: G.soufflet.x0, x1: G.soufflet.x1, y0: G.soufflet.y0 + 4, y1: G.soufflet.y1 - 3, z0: 4, z1: G.soufflet.h - 6 },
    ...G.chapes.slice(0, 4).map((c): Occluder => ({ kind: 'cyl', x: c.x, y: c.y, r: c.r - 3, z0: 0, z1: c.h - 12 })),
  ],
  solids: [
    murNord(), PORTE_FERMEE,
    box(0, 0, G.west, G.h), box(G.east, 0, G.w, G.h), box(0, G.south, G.w, G.h),
    ...G.pilastres.map(x => box(x - G.pilastreHalf, G.wallY - 4, x + G.pilastreHalf, G.wallY + 7)),
    ...G.braises.map(b => ring(b.x, b.y, b.r, b.r * .62)),
    // entre un brasero et le mur il n'y a pas de place : ce qu'on y posait disparaissait derrière lui
    ...G.braises.filter(b => b.y < G.wallY + 40).map(b => box(b.x - b.r, G.wallY - 4, b.x + b.r, b.y)),
    box(G.enclume.x - 13, G.enclume.y - 7, G.enclume.x + 15, G.enclume.y + 7),
    // le four est haut : l'obstacle monte derrière lui, sinon on y disparaîtrait tout entier
    [{ x: 66, y: 222 }, { x: 152, y: 222 }, { x: 163, y: 240 }, { x: 170, y: 275 }, { x: 174, y: G.four.y0 + 1 }, { x: 44, y: G.four.y0 + 1 }, { x: 48, y: 275 }, { x: 55, y: 240 }],
    box(G.four.x0, G.four.y0, G.four.x1, G.four.y1), box(G.four.gueule.x - 13, G.four.y1, G.four.gueule.x + 13, G.four.y1 + 18), box(G.soufflet.x0, G.soufflet.y0, G.soufflet.x1, G.soufflet.y1),
    // son manche est à hauteur de visage : on le contourne
    box(G.soufflet.x1, 333, G.soufflet.x1 + 22, 341),
    // sous ce manche, entre le soufflet et la première chape, un creux sans issue : sous la cloche on y butait sans voir contre quoi
    box(G.soufflet.x1, 341, G.chapes[0].x, G.chapes[0].y),
    ...G.chapes.slice(0, 4).map(c => ring(c.x, c.y, c.r, c.r * .6)),
  ],
  voids: [mouleBord()],
  ambience: {
    ambient: [.085, .1, .2], ambientGround: [.06, .07, .155],
    // le « soleil » d'ici est un jour froid tombé de deux trous de la voûte : franc au fond du moule et sous la goutte, traînant autour
    sunDir: { x: -.06, y: .1, z: .993 }, sunColor: [.46, .72, 1.15],
    fog: [.16, .1, .14], fogAmount: .3,
    shafts: [{ x0: M.jour.x - 6, x1: M.jour.x + 50, top: -20, bottom: 372, slant: -.06, strength: .17 }],
    echo: 0,
  },
  // huit feux : le monde garde les six plus utiles à l'image. Le froid vient du masque de soleil
  lights: [
    ...G.braises.map((b, i) => ({ id: `braise${i}`, pos: { x: b.x, y: b.y, z: b.h + 8 }, radius: [168, 178, 196, 196, 190, 190][i]!, color: [1, .53, .21] as [number, number, number], intensity: [.95, 1, 1.05, 1.05, .85, .85][i]!, flicker: .5, castsShadow: true })),
    // devant la gueule et un peu bas dans l'aire : la rangée des chapes est prise de biais, aucune ne cache la suivante
    // la barre sur l'enclume : elle éclate à chaque coup (fonderie.forge.ts)
    { id: 'enclume', pos: { x: G.enclume.x + 1, y: G.enclume.y + 3, z: G.enclume.h + 7 }, radius: 150, color: [1, .6, .26], intensity: .42, flicker: .2, castsShadow: true },
    // les deux géants font écran aux braises : sans ce rappel, la marche, les encoches et la main qui les suit restaient dans leur ombre
    { id: 'seuil', pos: { x: G.marche.place + 4, y: 226, z: 62 }, radius: 150, color: [1, .64, .36], intensity: .5, flicker: .3, castsShadow: false, lointaine: true },
    // la cloche qu'on sonne devant la porte : un bruit est une lampe, et l'ombre qu'il laisse au mur se voit (fonderie.ts, `luire`)
    { id: 'seuil_e', pos: { x: 858, y: 232, z: 66 }, radius: 205, color: [1, .62, .38], intensity: .62, flicker: .3, castsShadow: false, lointaine: true },
    { id: 'bruit', pos: { x: G.marche.place, y: 250, z: OREILLE }, radius: 210, color: [.7, .9, 1], intensity: 0, flicker: 0, castsShadow: true, vive: true }, // la couleur d'un bruit, la même qu'au dortoir : ni braise ni lampe
    { id: 'four', pos: { x: G.four.gueule.x + 6, y: G.four.y1 + 40, z: 40 }, radius: 300, color: [1, .5, .18], intensity: 1.15, flicker: .45, castsShadow: true },
  ],
  spawn: {
    start: { x: 72, y: 168 }, dortoir: { x: 72, y: 168 },
    goutte: { x: 506, y: 268 }, adieu: { ...G.adieu.lampe }, porte: { x: 700, y: 244 }, bord: { x: CX, y: 452 },
    seau: { x: G.goutte.x, y: G.goutte.y }, chariot: { x: G.chariot.x, y: G.chariot.crans[G.chariot.depart] },
    /** la petite robe attend sur la marche, là où il se tenait : celui qui dort à côté est tourné vers elle */
    robe: { x: G.marche.place, y: G.marche.y0 + 10 },
    /** les deux qui tiennent la porte : l'un devant son anneau, l'autre à côté de la marche, tourné vers elle */
    geant_o: { x: G.marche.place - MAIN.x, y: 166 }, geant_e: { x: G.porte.anneaux[1], y: 166 }, forgeron: { ...G.forgeron },
    /** reprises, la porte une fois ouverte */
    ouverte: { x: 756, y: 232 }, chasse: { x: 506, y: 268 },
  },
  floors: [
    { poly: box(26, 270, 560, 478), mat: 'dirt' }, { poly: ring(M.jour.x, 452, 300, 24, 16), mat: 'dirt' },
  ],
  frames: [
    // dès l'entrée, celui qui frappe est dans l'image : c'est lui qu'il faut avoir compris avant le premier pas
    { id: 'forge', rect: { x: 26, y: 130, w: 190, h: 128 }, focus: { y: 214 } },
    // toute la porte à la fois, tant qu'on est devant ; puis le bas-relief et ce qui goutte devant lui
    { id: 'porte', rect: { x: 632, y: 130, w: 330, h: 158 }, focus: { x: CX, y: 146 }, seconds: 1.8 },
    { id: 'relief', rect: { x: 408, y: 130, w: 160, h: 146 }, focus: { y: 156 } },
  ],
  drips: [{ x: 700, y: 420, z: 220 }, { x: 206, y: 440, z: 200 }, { x: 1036, y: 260, z: 200 }],
  motes: 30,
};
/** Bandes d'images des pièces mobiles : frames cases de w x h, ancre (ax, ay), place au sol `at`. */
export const FONDERIE_SPRITES = {
  /** les deux battants fermés ; le décor, lui, montre ce qu'ils cachent. Voir fonderie.porte.ts. */
  porte: { file: 'art/rooms/fonderie.porte', frames: 1, w: 430, h: 150, ax: 0, ay: 150 },
  /** la poche au bout de sa chaîne ; image i : écart de (i - 10) * `pas` px. Déplacer ses occulteurs avec elle (voir pocheOmbre). */
  poche: { file: 'art/rooms/fonderie.poche', frames: 21, pas: 1, w: 48, h: 200, ax: 24, ay: 200, at: { x: 482, y: 196 } },
  /** le soufflet, de vidé à plein ; voir fonderie.souffle.ts */
  soufflet: { file: 'art/rooms/fonderie.soufflet', frames: 8, w: 124, h: 80, ax: 18, ay: 77, at: { x: G.soufflet.x0, y: G.soufflet.y1 + 1 } },
  /** le marteau et la barre couchés sur l'enclume, tant que le forgeron est loin ; ancrés à ses pieds à lui */
  outils: { file: 'art/rooms/fonderie.outils', frames: 1, w: 90, h: 70, ax: 30, ay: 50, at: { x: G.forgeron.x, y: G.forgeron.y } },
} as const;
/** Ce que la poche arrête, pour un écart donné. */
export const pocheOmbre = (dx: number): Occluder[] => { const p = G.poche; return [
  { kind: 'cyl', x: p.x + dx, y: p.y, r: p.r, z0: p.z0, z1: p.z1, noSupport: true }, { kind: 'cyl', x: p.x + dx * .85, y: p.y, r: 2, z0: p.z1, z1: 96, noSupport: true }]; };
/** Ce qui chauffe, pour la vue cloche : points tièdes et flous. */
export const CHALEURS: { pos: Vec3; r: number; k: number }[] = [
  ...G.braises.map(b => ({ pos: { x: b.x, y: b.y, z: b.h }, r: b.r + 6, k: .8 })),
  { pos: { x: G.four.gueule.x, y: G.four.y1, z: 14 }, r: 30, k: 1 },
];
