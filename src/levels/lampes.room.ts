/**
 * LA CHAMBRE DES LAMPES : définition de salle. Le peintre (tools/rooms/lampes*.ts), les collisions et la logique lisent CETTE géométrie.
 * Trois morceaux dans la même image. `NEF` et `LOGE` se touchent : trois allées entre des râteliers de lampes, au pied du grand mur, puis, au nord d'une grille, le logis de celui qui tenait les lampes.
 * `RUELLE` est dehors, à part, à l'est, et ne se voit jamais avec eux.
 *
 * Règles de construction :
 *  - le grand mur tient sur une image : des voussures en plein cintre autour d'une seule niche, la plus petite (`rose`) ;
 *  - la loge est un théâtre : le mur clair au fond, le sol éclairé devant, la grille en bas de l'image, et ceux qui attendent derrière elle vus de dos ;
 *  - la lampe de la loge est à la place juste de son tas : 24 px à droite, 36 devant ;
 *  - les râteliers cachent : un géant est toujours plus haut qu'eux, nous jamais ; leurs trous ne se font pas face d'une allée à l'autre ;
 *  - la seule baie sur le dehors est au bout, barrée ; c'est par là que le jour entre, et par là qu'on sort.
 */
import type { Ambience, Light, Occluder, Rect, RoomDef, Screen, Vec2, Vec3 } from '../core/types';
import { JOUR } from './dortoir.room';

/** Plan de la grille et du grand mur ; bord sud de la dernière allée. */
const N = 316, S = 524;
/** Le lit, dans la loge : milieu de l'ombre couchée au mur. Tout le reste s'en déduit. */
/** bord ouest de la ruelle, et pied de son mur */
const RX = 1240, RY = 132;
const LIT_X = 805, MUR = 170, TAS: Vec2 = { x: LIT_X + 15, y: MUR + 22 };

export const LAMPES_GEO = {
  w: 1720, h: 540,
  nord: N, sud: S, ouest: 26, est: 1212,
  /** le grand mur : du jambage de l'entrée au pilier de la grille. `murH` : tout ce que la hauteur codée permet */
  mur: { x0: 44, x1: 640, h: 255 },
  /** le jambage au bout du mur ; on entre plus bas, par l'ouest */
  entree: { x0: 0, x1: 44 },
  /** centre des voussures, au-dessus de la banquette ; rayon de la niche du milieu */
  rose: { x: 322, z: 24, r: 25 },
  /** banquette de pierre au pied du mur : on y pose */
  banquette: { x0: 58, x1: 586, y1: N + 9, h: 22 },
  /** les quatre travées de la banquette, sept lampes chacune ; rien devant la niche du milieu. Notre lampe est à l'une des trois `caches` : le peintre laisse ces places vides, le lieu les remplit */
  travees: [66, 176, 384, 494], parTravee: 7, ecart: 14, caches: [122, 412, 536],
  /** les râteliers : deux rangs, du bois, des lampes sur deux étages */
  rateliers: [
    ...([[96, 216], [268, 380], [432, 552], [604, 716], [768, 888], [940, 1060]] as const).map(([x0, x1]) => ({ x0, x1, y0: 388, y1: 398 })),
    ...([[40, 150], [204, 324], [378, 498], [552, 672], [726, 846], [900, 1020], [1074, 1140]] as const).map(([x0, x1]) => ({ x0, x1, y0: 456, y1: 466 })),
  ], ratelierH: 30,
  /** la seule ouverture sur le dehors, barrée ; les deux barreaux de `tordus` sont une pièce mobile (LAMPES_SPRITES.barreaux) */
  baie: { x0: 1096, x1: 1192, cx: 1144, h: 124, barreaux: [1104, 1120, 1136, 1152, 1168, 1184], tordus: [1136, 1152], passe: { x0: 1126, x1: 1162 } },
  /** ce qu'on a ajouté après, quand il n'y avait plus de place : des planches */
  planches: { x0: 588, x1: 640 },
  pilierO: { x0: 640, x1: 668 }, pilierE: { x0: 1052, x1: 1080 },

  /** la loge : pied du mur du fond, profondeur jusqu'à la grille */
  loge: { x0: 668, x1: 1052, n: MUR, h: 170 },
  /**
   * Barreaux en x0 + k * pas. Celui de `manque` n'est plus là : c'est par ce trou qu'on passe.
   * Le décor peint la grille ; son ombre vient de trois objets invisibles de 128 px, posés à `panneaux` : grille_trou, grille, grille.
   */
  grille: { y: N, x0: 676, pas: 16, n: 24, h: 124, traverses: [60, 118], manque: 724, panneaux: [730, 858, 986], trou: { x0: 710, x1: 738 } },
  tas: TAS, lampe: { x: TAS.x + 24, y: TAS.y + 36 } as Vec2,
  /** milieu et visage de l'ombre couchée ; la tête est à l'est */
  /** `scale` : plus grand que nature, comme toute ombre jetée de près ; son geste doit se lire de l'autre bout de la pièce ; `ombre` : où poser la marionnette pour que son visage reste à `visage` */
  couche: { x: LIT_X, ombre: LIT_X - 7, visage: LIT_X + 21, z: 12, scale: 1.3 },
  chaise: { x: 898, y: 222, yaw: 4 },
  /**
   * Le râtelier où séchaient les éteignoirs : fixe, parallèle au mur. Calculé avec la trappe (shadowcast + findShape 'echelle') :
   *  - la veilleuse suffit : son ombre d'échelle arrive déjà à la trappe (1,00), pâle, sous les yeux de qui voudrait regarder ;
   *  - lanterne posée à l'ouest du visage, de 40 px, entre 54 et 94 px du mur : l'ombre reste à la trappe ;
   *  - lanterne à l'est du visage : l'ombre y est aussi, plus belle encore, mais c'est de ce côté-là qu'il détourne les yeux.
   */
  ratelier: { x: LIT_X + 58, y: MUR + 18, h: 58, half: 12 },
  /** la trappe à huile, seule sortie du fond : axe, demi-largeur, bas et haut */
  trappe: { x: LIT_X + 70, half: 17, z0: 80, z1: 114 },
  /** les deux crochets qui tenaient les montants, sous la trappe ; `fit` : ce qu'on demande à l'ombre */
  crochets: { half: 19, z: 74 }, fit: { half: 21, tol: 21 },
  etabli: { x0: 678, x1: 762, y0: MUR, y1: MUR + 18, h: 22 },
  jarres: [{ x: 1000, y: 192, r: 17, h: 40 }, { x: 1033, y: 206, r: 15, h: 34 }],
  /** jusqu'où portent les bras passés entre les barreaux : le sol en est raclé, en éventails, un par homme du premier rang */
  portee: 50, bras: [684, 732, 780, 828, 876, 924, 972, 1020],

  /** la ruelle, derrière la maison des cloches : un mur de maison, puis un parapet, et au bout la ville */
  ruelle: { x0: RX, y0: 0, w: 480, h: 270, mur: RY, sud: 258, /** où le mur s'arrête */ coin: RX + 292, parapet: 24 },
  /** ses dessins, à hauteur d'enfant : au mur, de x0 à x1 ; le clou est au-dessus */
  dessins: { x0: RX + 62, x1: RX + 236, z0: 12, z1: 40, clou: { x: RX + 149, z: 47 } },
  /** au bout de la ville */
  theatre: { x: RX + 396, z: 26 },
  flaque: { x: RX + 196, y: 212, rx: 31, ry: 12 },
} as const;
const G = LAMPES_GEO;
/** Le crépuscule : à donner à `w.ambience` quand on passe dehors. */
export const AMBIANCE_RUELLE: Ambience = { ambient: [.2, .19, .36], ambientGround: [.15, .14, .29], sunDir: JOUR, sunColor: [0, 0, 0], fog: [.34, .2, .3], fogAmount: .24, shafts: [], echo: 0 };

/** Cadres de caméra. */
export const NEF: Rect = { x: 0, y: 0, w: 1230, h: G.h }, LOGE: Rect = { x: 0, y: 0, w: 1080, h: 318 }, RUELLE: Rect = { x: G.ruelle.x0, y: G.ruelle.y0, w: G.ruelle.w, h: G.ruelle.h };
/** Où regarder quand la flamme monte : tout le mur, la niche au tiers bas. */
export const GRAND_MUR: Vec2 = { x: G.rose.x, y: 212 };

/**
 * Taches de nuit au sol (milieu, taille), découpées par des barreaux : le peintre les projette sur ce qu'elles touchent (tools/rooms/lampes.lune.ts). On y voit venir ceux qui marchent.
 * La plus petite tombe sur la petite place vide du grand mur, et sur rien d'autre.
 */
export const LUNES: readonly { x: number; y: number; w: number; h: number; force: number; barres: number }[] = [
  { x: 316, y: 318, w: 54, h: 58, force: .9, barres: 1 }, { x: 96, y: 440, w: 78, h: 72, force: .6, barres: 3 }, { x: 356, y: 474, w: 96, h: 66, force: .8, barres: 4 },
  { x: 584, y: 372, w: 74, h: 66, force: .6, barres: 3 }, { x: 690, y: 490, w: 92, h: 60, force: .7, barres: 4 }, { x: 962, y: 440, w: 84, h: 62, force: .55, barres: 3 },
];
const rayon = (t: (typeof LUNES)[number]) => { const dx = JOUR.x / JOUR.z, dz = 1 - JOUR.y / JOUR.z, L = 300, pente = -dx / dz, haut = t.y - t.h * .3 - L * dz, l = t.w * .4, x = t.x - pente * (t.y - haut); return { x0: x - l, x1: x + l, top: haut, bottom: t.y + t.h * .4, slant: pente, strength: .3 * t.force }; };

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ring = (x: number, y: number, rx: number, ry = rx, n = 10): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });

/** La grille, en deux morceaux de part et d'autre du barreau manquant. La baie : `BAIE` fermée, à remplacer par `BAIE_OUVERTE` quand on l'a tordue. */
const barreaux = (x0: number, x1: number) => box(x0, N - 3, x1, N + 3);
export const GRILLE: Vec2[][] = [barreaux(G.loge.x0, G.grille.trou.x0), barreaux(G.grille.trou.x1, G.loge.x1)];
export const BAIE: Vec2[] = box(G.baie.passe.x0, N - 40, G.baie.passe.x1, N + 3);
/** Hauteur totale (lampe, éteignoir, anneau) pour un rayon de 2 à 5 : la niche se taille dessus. */
export const LAMPE_H = [0, 0, 8, 12, 15, 18] as const;
/** Les voussures. Rayon du rang (milieu des niches), taille de lampe, combien (0 : autant qu'il en tient). */
export const RANGS_MUR: readonly (readonly [number, number, number])[] = [
  [44, 5, 5], [64, 5, 9], [84, 5, 11], [104, 5, 15],
  [125, 4, 0], [142, 4, 0], [159, 4, 0],
  [175, 3, 0], [189, 3, 0], [203, 3, 0],
  [216, 2, 0], [226, 2, 0], [236, 2, 0],
];
export function anglesMur(rad: number, r: number, n: number) {
  const w = 2 * r + (r > 2 ? 6 : 4), h = LAMPE_H[r]! + (r > 2 ? 4 : 2.6), low = Math.asin(Math.min(.95, (h * .5 + 1) / rad)), step = .002, pas = (a: number) => Math.min(w / Math.abs(Math.sin(a)), h / Math.max(1e-3, Math.abs(Math.cos(a))));
  // les quarante premières : un pas d'angle égal, au compas
  if (n) return Array.from({ length: n }, (_, i) => low + (Math.PI - 2 * low) * i / (n - 1));
  let total = 0; for (let a = low; a < Math.PI - low; a += step) total += rad * step / pas(a);
  const N = Math.floor(total) + 1, out: number[] = []; let f = 0, k = 0;
  for (let a = low; a <= Math.PI - low + step && k < N; a += step) { if (f >= k * total / (N - 1) - 1e-3) { out.push(a); k++; } f += rad * step / pas(a); }
  if (out.length < N) out.push(Math.PI - low); return out;
}
/** Milieu de chaque lampe des sept premiers rangs du mur : (x, z). Celles d'au-dessus sont trop petites pour qu'on voie leur éclat. */
export const LAMPES_MUR: readonly { x: number; z: number }[] = RANGS_MUR.slice(0, 7).flatMap(([rad, r, n]) => anglesMur(rad, r, n).map(a => ({ x: Math.round(G.rose.x + Math.cos(a) * rad), z: Math.round(G.rose.z + Math.sin(a) * rad) })));
/** Toutes les petites lampes de la banquette : x, et sa travée. Le lieu les fait répondre, le peintre les pose. */
export const LAMPES_BANC: readonly { x: number; travee: number }[] = G.travees.flatMap((x0, travee) => Array.from({ length: G.parTravee }, (_, i) => ({ x: x0 + i * G.ecart, travee })));
/** Celles du haut des râteliers. */
export const LAMPES_RATELIER: readonly Vec2[] = G.rateliers.flatMap(q => Array.from({ length: Math.floor((q.x1 - q.x0 - 8) / 13) }, (_, i) => ({ x: q.x0 + 10 + i * 13, y: q.y1 - 3 })));

/**
 * Où se tiennent ceux qui attendent : trois rangs, vus de dos. Le premier touche les barreaux ; derrière le dernier, un râtelier.
 * Qui pousse vers la sortie sort, d'où qu'il parte et même de travers : les rangs du bord sont plus près du mur que nous ne pouvons l'être, on longe leur manteau (`corps` 0) ;
 * on ne bute que sur celui du milieu, et de chaque côté de lui il reste un couloir. Il n'est pas sur un pixel rond : on ne le prend jamais pile en face.
 */
export const RANGS: readonly Vec2[] = [
  ...G.bras.slice(2).map(x => ({ x, y: N + 8 })),
  ...G.bras.slice(1).map(x => ({ x: x + 24, y: N + 30.3 })),
  ...G.bras.slice(2).map(x => ({ x, y: N + 52 })),
];

const LUMIERES: Light[] = [
  // la dernière qui brûle : petite, mais ses rayons passent la grille et se couchent dans l'allée
  { id: 'veilleuse', pos: { x: G.lampe.x, y: G.lampe.y, z: 21 }, radius: 140, color: [1, .62, .27], intensity: .82, flicker: .5, castsShadow: true },
  // la nuit d'en face, par un soupirail qu'on ne voit pas : juste de quoi poser un point froid sur un bronze ici ou là
  { id: 'soupirail', pos: { x: 200, y: N + 310, z: 74 }, radius: 560, color: [.36, .56, .95], intensity: .3, flicker: 0, castsShadow: false },
  // le soir, par la baie du bout : froid et rose, le seul endroit de la salle où l'on voie loin
  { id: 'baie', pos: { x: G.baie.cx, y: N + 26, z: 74 }, radius: 190, color: [.8, .62, .95], intensity: .95, flicker: 0, castsShadow: false },
  { id: 'theatre', pos: { x: G.theatre.x, y: RY + 6, z: 60 }, radius: 210, color: [1, .72, .42], intensity: .62, flicker: .12, castsShadow: false },
  { id: 'trappe', pos: { x: G.trappe.x, y: MUR + 6, z: 90 }, radius: 74, color: [.42, .62, 1], intensity: .3, flicker: 0, castsShadow: false },
];

const occ = (x0: number, y0: number, x1: number, y1: number, z1: number, noSupport = true): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0: 0, z1, ...(noSupport ? { noSupport } : {}) });
export const LAMPES: RoomDef = {
  id: 'lampes',
  art: { id: 'lampes', w: G.w, h: G.h, albedo: 'art/rooms/lampes.albedo.png', geo: 'art/rooms/lampes.geo.png', mat: 'art/rooms/lampes.mat.png', sun: 'art/rooms/lampes.sun.png' },
  screens: [
    // le mur clair de la loge : la couche, puis la place d'une échelle
    { id: 'chevet', y: MUR, x0: 764, x1: 984, z0: 0, z1: 132 } satisfies Screen,
  ],
  occluders: [
    occ(G.banquette.x0, N, G.banquette.x1, G.banquette.y1, G.banquette.h, false),
    occ(G.etabli.x0, G.etabli.y0, G.etabli.x1, G.etabli.y1, G.etabli.h, false),
    // les piliers séparent les deux mondes : la lanterne de l'allée n'éclaire la loge qu'à travers la grille
    occ(G.pilierO.x0, N - 14, G.pilierO.x1, N + 6, 200), occ(G.pilierE.x0, N - 14, G.pilierE.x1, N + 6, 200),
    ...G.rateliers.map((q): Occluder => occ(q.x0, q.y0, q.x1, q.y1, G.ratelierH)),
    ...G.jarres.map((j): Occluder => ({ kind: 'cyl', x: j.x, y: j.y, r: j.r - 1, z0: 0, z1: j.h, noSupport: true })),
  ],
  solids: [
    // le grand mur est épais : tout ce qui est au nord de lui, hors de la loge, n'existe pas
    box(0, 0, G.loge.x0, N + 2), box(G.loge.x1, 0, G.baie.passe.x0, N + 2), box(G.baie.passe.x1, 0, RX, N + 2), BAIE, box(G.loge.x0, 0, G.loge.x1, MUR + 4),
    box(G.banquette.x0, N, G.banquette.x1, G.banquette.y1 + 2), box(G.planches.x0, N, G.planches.x1, N + 12),
    box(G.pilierO.x0 - 3, N - 14, G.pilierO.x1, N + 9), box(G.pilierE.x0, N - 14, G.pilierE.x1 + 3, N + 9),
    // des barreaux au pilier puis aux planches, le mur avance en pente douce : qui le longe n'est arrêté par aucun angle
    [{ x: 704, y: N + 3 }, { x: G.pilierO.x1, y: N + 9 }, { x: G.pilierO.x0, y: N + 12 }, { x: G.pilierO.x0, y: N }],
    ...GRILLE,
    box(G.etabli.x0, G.etabli.y0, G.etabli.x1, G.etabli.y1 + 2), ...G.jarres.map(j => ring(j.x, j.y, j.r + 2, j.r * .6)),
    ...G.rateliers.map(q => box(q.x0, q.y0, q.x1, q.y1)),
    box(0, S, RX, G.h), box(-20, 0, G.ouest - 6, G.h), box(G.est, N, RX, G.h),
    // la ruelle
    box(RX, 0, G.w, RY + 4), // puis le muret, qui vient vers nous avec la rue
    [{ x: RX + 360, y: RY + 4 }, { x: G.w, y: RY + 4 }, { x: G.w, y: RY + 17 }, { x: RX + 430, y: RY + 12 }], box(RX, 0, RX + 10, 300), box(RX + 470, 0, G.w + 20, 300), box(RX, G.ruelle.sud, G.w, 300),
  ],
  voids: [],
  ambience: {
    ambient: [.085, .1, .2], ambientGround: [.06, .072, .155],
    sunDir: JOUR, sunColor: [.36, .56, .98],
    fog: [.08, .1, .2], fogAmount: .2, shafts: LUNES.map(rayon), echo: 0,
  },
  lights: LUMIERES,
  spawn: {
    start: { x: 44, y: 500 }, fonderie: { x: 44, y: 500 },
    /** devant la niche du milieu ; notre lampe, elle, est devant l'une des `caches` */
    niche: { x: G.rose.x, y: N + 22 },
    /** reprises : la lanterne en main, au pied du mur ; de l'autre côté de la grille */
    lueur: { x: 200, y: N + 40 }, loge: { x: 724, y: 286 }, nuit: { x: 812, y: 262 },
    passage: { x: 724, y: N + 10 }, tas: TAS, veilleuse: G.lampe, chevet: { x: G.lampe.x + 14, y: G.lampe.y + 4 },
    chaise: { x: G.chaise.x, y: G.chaise.y }, ratelier: { x: G.ratelier.x, y: G.ratelier.y },
    /** une place juste pour la lanterne, au milieu de la bonne zone (voir docs/SOLUTIONS.md) */
    juste: { x: LIT_X - 3, y: MUR + 68 }, trappe: { x: G.trappe.x, y: MUR + 12 },
    baie: { x: G.baie.cx, y: N + 14 },
    /** dehors : on arrive par le bas ; ce qu'on nous rend ; devant la flaque, à la distance où l'on s'y voit la tête */
    coin: { x: RX + 118, y: 222 }, rendue: { x: RX + 92, y: 240 }, miroir: { x: G.flaque.x, y: G.flaque.y - 36 },
  },
  /** Les allées regardent vers le nord ; dans la loge, l'image remonte et la grille passe au premier plan. */
  frames: [
    { id: 'loge', rect: { x: G.loge.x0, y: MUR - 4, w: G.loge.x1 - G.loge.x0, h: N - MUR + 2 }, bounds: LOGE },
    { id: 'nef', rect: { x: 0, y: N - 2, w: NEF.w, h: G.h + 2 - N }, bounds: NEF },
    { id: 'ruelle', rect: RUELLE, bounds: RUELLE, ambience: AMBIANCE_RUELLE },
  ],
  guet: { x: 604, y: N + 12, z: 196 } satisfies Vec3,
  floors: [{ poly: box(G.loge.x0, MUR, G.loge.x1, N), mat: 'dirt' }],
  drips: [], motes: 34,
};

/** Bandes d'images animées par le niveau : <file>.albedo/geo/mat.png, `frames` images côte à côte de w x h. `at` : où poser l'ancre (ax, ay). */
export const LAMPES_SPRITES = {
  /** 0 = droits ; 6 = écartés, quelqu'un de grand peut passer un bras, et nous tout entiers. Ancre : au seuil, entre les deux. */
  barreaux: { file: 'art/rooms/lampes.barreaux', frames: 7, w: 64, h: 130, ax: 32, ay: 127, at: { x: G.baie.cx, y: N } },
  /** les trois places de la banquette où pourrait être la nôtre : une lampe comme les autres. Ancre : milieu du pied. */
  petite: { file: 'art/rooms/lampes.petite', frames: 3, w: 14, h: 22, ax: 7, ay: 20, at: { x: 0, y: 0 } },
  /** une latte gravée, laissée au milieu de la ruelle, au bord de notre lumière ; quelqu'un l'emporte. Ancre : milieu du bas. */
  latte: { file: 'art/rooms/lampes.latte', frames: 1, w: 20, h: 10, ax: 10, ay: 8, at: { x: RX + 250, y: RY + 42 } },
} as const;
