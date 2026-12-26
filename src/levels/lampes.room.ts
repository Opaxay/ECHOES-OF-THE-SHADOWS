/**
 * LA CHAMBRE DES LAMPES : définition de salle. Le peintre (tools/rooms/lampes*.ts), les collisions et la logique lisent CETTE géométrie.
 * Trois morceaux dans la même image. `NEF` et `LOGE` se touchent : une allée au pied du grand mur, puis, au nord d'une grille, le logis de celui qui tenait les lampes.
 * `COIN` est à part, à l'est, et ne se voit jamais avec eux.
 *
 * Règles de construction :
 *  - le grand mur tient sur une image : des voussures en plein cintre autour d'une seule niche, la plus petite (`rose`) ;
 *  - la loge est un théâtre : le mur clair au fond, le sol éclairé devant, la grille en bas de l'image, et ceux qui attendent derrière elle vus de dos ;
 *  - la lampe de la loge est à la place juste de son tas : 24 px à droite, 36 devant.
 */
import type { Ambience, Light, Occluder, Rect, RoomDef, Screen, Vec2, Vec3 } from '../core/types';
import { AMBIANCE_NEF, JOUR, PLAN as DORTOIR } from './dortoir.room';

/** Plan de la grille et du grand mur ; bord sud de l'allée. */
const N = 316, S = 372;
/** Le lit, dans la loge : milieu de l'ombre couchée au mur. Tout le reste s'en déduit. */
/** du dortoir au coin */
const DX = 1120, DY = -1271, CL = DORTOIR.cloison;
const LIT_X = 805, MUR = 170, TAS: Vec2 = { x: LIT_X + 15, y: MUR + 22 };

export const LAMPES_GEO = {
  w: 1600, h: 388,
  nord: N, sud: S, ouest: 40, est: 1064,
  /** le grand mur : du jambage de l'entrée au pilier de la grille. `murH` : tout ce que la hauteur codée permet */
  mur: { x0: 44, x1: 640, h: 255 },
  entree: { x0: 0, x1: 44 },
  /** centre des voussures, au-dessus de la banquette ; rayon de la niche du milieu */
  rose: { x: 322, z: 24, r: 25 },
  /** banquette de pierre au pied du mur : on y pose */
  banquette: { x0: 58, x1: 586, y1: N + 9, h: 22 },
  /** ce qu'on a ajouté après, quand il n'y avait plus de place : des planches */
  planches: { x0: 588, x1: 640 },
  pilierO: { x0: 640, x1: 668 }, pilierE: { x0: 1052, x1: 1080 },

  /** la loge : pied du mur du fond, profondeur jusqu'à la grille */
  loge: { x0: 668, x1: 1052, n: MUR, h: 170 },
  /**
   * Barreaux en x0 + k * pas. Celui de `manque` n'est plus là : c'est par ce trou qu'on passe. Les deux de `tordus` sont une pièce mobile (LAMPES_SPRITES.barreaux).
   * Le décor peint la grille ; son ombre vient de trois objets invisibles de 128 px, posés à `panneaux` : grille_trou, grille, grille (puis grille_tordue au milieu).
   */
  grille: { y: N, x0: 676, pas: 16, n: 24, h: 124, traverses: [60, 118], manque: 724, tordus: [852, 868], panneaux: [730, 858, 986], trou: { x0: 710, x1: 738 }, ouverte: { x0: 842, x1: 878 } },
  tas: TAS, lampe: { x: TAS.x + 24, y: TAS.y + 36 } as Vec2,
  /** milieu et visage de l'ombre couchée ; la tête est à l'est */
  couche: { x: LIT_X, visage: LIT_X + 21, z: 12 },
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

  /** le coin : la chambre du petit, aux cotes du dortoir. x = x du dortoir + `dx`, y = y du dortoir + `dy` */
  coin: { x0: DX, y0: 60, w: 480, h: 270, dx: DX, dy: DY },
  /** le petit lit, basculé vers le sud autour de son bord ; dessous, là où il était, une dalle manque */
  litRenverse: { x0: DX + 56, x1: DX + 120, y0: DY + 1494, y1: DY + 1522, h: 9 },
  passage: { x0: DX + 72, x1: DX + 106, y0: DY + 1471, y1: DY + 1489 },
  flaque: { x: DX + DORTOIR.flaque.x, y: DY + DORTOIR.flaque.y, rx: DORTOIR.flaque.rx, ry: DORTOIR.flaque.ry },
} as const;
const G = LAMPES_GEO;
/** Tache de jour du coin (au sol : centre, taille). Le masque `sun` la porte ; ailleurs dans l'image, il est vide. */
export const SOLEIL_COIN = { x: DX + 146, y: DY + 1511, w: 208, h: 86, /** montants de la fenêtre, x au sol : aucun ne barre les planches */ barres: [DX + 129, DX + 188] } as const;
/** À donner à `w.ambience` quand on passe dans le coin. */
export const AMBIANCE_COIN: Ambience = { ...AMBIANCE_NEF, ambient: [.15, .19, .34], ambientGround: [.1, .135, .26], shafts: [faisceau()] };
function faisceau() { const t = SOLEIL_COIN, dz = 1 - JOUR.y / JOUR.z, dx = JOUR.x / JOUR.z, top = t.y - t.h * .3 - 176 * dz, bottom = t.y + t.h * .4, slant = -dx / dz, x = t.x - slant * (t.y - top); return { x0: x - t.w * .42, x1: x + t.w * .42, top, bottom, slant, strength: .3 }; }

/** Cadres de caméra. L'allée et la loge partagent leur largeur ; seule la hauteur change. */
export const NEF: Rect = { x: 0, y: 0, w: 1080, h: 376 }, LOGE: Rect = { x: 0, y: 0, w: 1080, h: 318 }, COIN: Rect = { x: G.coin.x0, y: G.coin.y0, w: G.coin.w, h: G.coin.h };
/** Où regarder quand la flamme monte : tout le mur, la niche au tiers bas. */
export const GRAND_MUR: Vec2 = { x: G.rose.x, y: 212 };

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ring = (x: number, y: number, rx: number, ry = rx, n = 10): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });

/** La grille, en deux morceaux de part et d'autre du barreau manquant ; `BOUCHEE` remplace le premier quand quelqu'un se tient au trou. Ouverte par le milieu, elle devient `GRILLE_TORDUE`. */
const barreaux = (x0: number, x1: number) => box(x0, N - 3, x1, N + 3);
export const GRILLE: Vec2[][] = [barreaux(G.loge.x0, G.grille.trou.x0), barreaux(G.grille.trou.x1, G.loge.x1)];
export const BOUCHEE: Vec2[] = barreaux(G.loge.x0, G.grille.trou.x1);
export const GRILLE_TORDUE: Vec2[][] = [BOUCHEE, barreaux(G.grille.trou.x1, G.grille.ouverte.x0), barreaux(G.grille.ouverte.x1, G.loge.x1)];

/**
 * Où se tiennent ceux qui attendent : trois rangs, vus de dos. Le premier touche les barreaux, le dernier le mur sud.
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
  { id: 'soupirail', pos: { x: 200, y: N + 250, z: 190 }, radius: 520, color: [.36, .56, .95], intensity: .3, flicker: 0, castsShadow: false },
  { id: 'trappe', pos: { x: G.trappe.x, y: MUR + 6, z: 90 }, radius: 74, color: [.42, .62, 1], intensity: .3, flicker: 0, castsShadow: false },
];

const occ = (x0: number, y0: number, x1: number, y1: number, z1: number, noSupport = true): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0: 0, z1, ...(noSupport ? { noSupport } : {}) });
export const LAMPES: RoomDef = {
  id: 'lampes',
  // devant la lanterne la touche change de geste, mais la cloche ne quitte pas son dos
  ceinture: true,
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
    ...G.jarres.map((j): Occluder => ({ kind: 'cyl', x: j.x, y: j.y, r: j.r - 1, z0: 0, z1: j.h, noSupport: true })),
  ],
  solids: [
    // le grand mur est épais : tout ce qui est au nord de lui, hors de la loge, n'existe pas
    box(0, 0, G.loge.x0, N + 2), box(G.loge.x1, 0, 1120, N + 2), box(G.loge.x0, 0, G.loge.x1, MUR + 4),
    box(G.banquette.x0, N, G.banquette.x1, G.banquette.y1 + 2), box(G.planches.x0, N, G.planches.x1, N + 12),
    box(G.pilierO.x0 - 3, N - 14, G.pilierO.x1, N + 9), box(G.pilierE.x0, N - 14, G.pilierE.x1 + 3, N + 9),
    // des barreaux au pilier puis aux planches, le mur avance en pente douce : qui le longe n'est arrêté par aucun angle
    [{ x: 704, y: N + 3 }, { x: G.pilierO.x1, y: N + 9 }, { x: G.pilierO.x0, y: N + 12 }, { x: G.pilierO.x0, y: N }],
    ...GRILLE,
    box(G.etabli.x0, G.etabli.y0, G.etabli.x1, G.etabli.y1 + 2), ...G.jarres.map(j => ring(j.x, j.y, j.r + 2, j.r * .6)),
    box(0, S, 1120, G.h), box(-20, 0, 10, G.h), box(G.est, N, 1120, G.h),
    // le coin : la baie vers la nef est fermée, on ne la voit que de loin
    box(DX, 0, DX + 480, DY + CL.y + 3), box(DX, 0, DX + DORTOIR.ouest, G.h), box(DX + DORTOIR.est, 0, DX + 500, G.h), box(DX, DY + DORTOIR.sud - 3, DX + 480, G.h),
    box(G.litRenverse.x0 - 2, G.passage.y0 - 4, G.litRenverse.x1 + 2, G.litRenverse.y1 + 1), box(DX + 356, DY + 1500, DX + 460, DY + 1528),
  ],
  voids: [],
  ambience: {
    ambient: [.085, .1, .2], ambientGround: [.06, .072, .155],
    sunDir: JOUR, sunColor: [0, 0, 0],
    fog: [.08, .1, .2], fogAmount: .2, shafts: [], echo: 0,
  },
  lights: LUMIERES,
  spawn: {
    start: { x: 30, y: 346 }, fonderie: { x: 30, y: 346 },
    /** la seule encore tiède : posée sur la banquette, dans l'axe */
    lanterne: { x: G.rose.x, y: N + 7 }, devant: { x: G.rose.x, y: N + 22 },
    /** reprises : la lanterne en main, au pied du mur ; de l'autre côté de la grille */
    lueur: { x: G.rose.x, y: N + 22 }, loge: { x: 724, y: 286 }, nuit: { x: 812, y: 262 },
    passage: { x: 724, y: N + 10 }, ouverture: { x: 860, y: N - 12 }, tas: TAS, veilleuse: G.lampe, chevet: { x: G.lampe.x + 14, y: G.lampe.y + 4 },
    chaise: { x: G.chaise.x, y: G.chaise.y }, ratelier: { x: G.ratelier.x, y: G.ratelier.y },
    /** une place juste pour la lanterne, au milieu de la bonne zone (voir docs/SOLUTIONS.md) */
    juste: { x: LIT_X - 3, y: MUR + 68 }, trappe: { x: G.trappe.x, y: MUR + 12 },
    /** par où ils nous raccompagnent */
    retour: { x: 60, y: 346 },
    /** le coin : on sort de dessous le lit ; devant la flaque, à la distance où l'on s'y voit la tête */
    coin: { x: DX + 150, y: DY + 1500 }, miroir: { x: G.flaque.x, y: G.flaque.y - 36 },
  },
  /** L'allée regarde le mur ; dans la loge, l'image remonte et la grille passe au premier plan. */
  frames: [
    { id: 'loge', rect: { x: G.loge.x0, y: MUR - 4, w: G.loge.x1 - G.loge.x0, h: N - MUR + 2 }, bounds: LOGE },
    { id: 'nef', rect: { x: 0, y: N - 2, w: NEF.w, h: S + 4 - N }, bounds: NEF },
    { id: 'coin', rect: COIN, bounds: COIN, ambience: AMBIANCE_COIN },
  ],
  guet: { x: 604, y: N + 12, z: 196 } satisfies Vec3,
  floors: [{ poly: box(G.loge.x0, MUR, G.loge.x1, N), mat: 'dirt' }],
  drips: [], motes: 34,
};

/** Bandes d'images animées par le niveau : <file>.albedo/geo/mat.png, `frames` images côte à côte de w x h. `at` : où poser l'ancre (ax, ay). */
export const LAMPES_SPRITES = {
  /** 0 = droits ; 6 = écartés, quelqu'un de grand peut passer un bras, et nous tout entiers. Ancre : au seuil, entre les deux. */
  barreaux: { file: 'art/rooms/lampes.barreaux', frames: 7, w: 64, h: 130, ax: 32, ay: 127, at: { x: 860, y: N } },
  /** une latte du petit lit, au sol, à poser où l'on veut dans le coin ; quelqu'un l'emporte. Ancre : milieu du bas. */
  latte: { file: 'art/rooms/lampes.latte', frames: 1, w: 20, h: 10, ax: 10, ay: 8, at: { x: DX + 176, y: DY + 1520 } },
} as const;
