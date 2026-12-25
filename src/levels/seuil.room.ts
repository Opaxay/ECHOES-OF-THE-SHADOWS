/**
 * LE SEUIL : plan de la maison. Une seule source de cotes, partagée par le peintre (tools/rooms/seuil.ts),
 * les collisions, les occulteurs et la logique du niveau : le décor et le jeu ne peuvent pas se décaler.
 */
import type { Occluder, RoomDef, Vec2, Vec3 } from '../core/types';

type Box = { x0: number; x1: number; y0: number; y1: number; z: number };
const box = (x0: number, x1: number, y0: number, y1: number, z: number): Box => ({ x0, x1, y0, y1, z });

export const PLAN = {
  w: 880, h: 344,
  /** plan du mur nord (l'écran) */
  mur: 150,
  /** intérieur praticable */
  x0: 20, x1: 860, y1: 318,
  /** dessous de la sablière : au-dessus, le mur n'est plus visible */
  murHaut: 108,
  lit: box(30, 94, 154, 190, 17),
  bassine: { x: 107, y: 190, r: 9 },
  coffre: box(34, 80, 240, 268, 16),
  theatre: box(184, 232, 152, 173, 14),
  montantA: { x0: 256, x1: 270 }, montantB: { x0: 574, x1: 588 },
  /** dernier trait de taille gravé sur le montant A : la taille de l'enfant */
  derniereTaille: 33,
  /** au-dessus de cette hauteur au mur, une cloche ou une bête la domine : elle, debout, fait 56 */
  terreur: 72,
  vaisselier: box(284, 338, 150, 171, 33),
  /** case basse ouverte du vaisselier */
  caseBasse: box(312, 335, 156, 171, 3),
  table: box(346, 450, 206, 246, 22),
  chaiseNord: box(386, 411, 189, 204, 14), chaiseTombee: box(462, 504, 212, 234, 18),
  place: { x: 398, y: 257 },
  atre: { x0: 470, x1: 562, avant: 160, fond: 144, bouche: { x0: 485, x1: 547, z1: 50 }, tablier: box(464, 568, 142, 177, 3), manteau: box(464, 568, 150, 167, 61) },
  niche: { x: 398, r: 14, z0: 48, z1: 88, fond: 143 },
  porte: { x0: 692, x1: 738, z1: 70 },
  volets: { x0: 804, x1: 832, z0: 46, z1: 92 },
  /** à hauteur d'homme, à côté du petit manteau : un crochet vide */
  crochet: { x: 757, z: 60 },
  tabouret: { x: 658, y: 206, r: 9, z: 15 },
  trappe: box(290, 328, 262, 286, 0),
  banc: box(498, 560, 284, 306, 14),
  tonneau: { x: 836, y: 288, r: 15 }, sacs: box(786, 818, 288, 312, 14), panierLaine: { x: 610, y: 302, r: 12 },
} as const;

/** Vers le soleil, à travers la fenêtre. La lame tombe en oblique et barre l'espace au sud de la porte. */
export const SOLEIL: Vec3 = { x: .66, y: -.56, z: .5 };
/** Vers le soleil quand la porte s'ouvre : il est au ras du sol, sa lumière traverse toute la maison. */
export const SOLEIL_PORTE: Vec3 = { x: .3, y: -.92, z: .25 };

/** Décalage du faisceau à l'écran, en px par ligne descendue (même droite que les rayons du masque). */
const PENTE = -SOLEIL.x / (SOLEIL.z - SOLEIL.y);

const P = PLAN;
const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const meuble = (b: Box): Vec2[] => quad(b.x0, b.y0, b.x1, b.y1);
const rond = (c: { x: number; y: number; r: number }, k = .55, n = 8): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: Math.round(c.x + Math.cos(a) * c.r), y: Math.round(c.y + Math.sin(a) * c.r * k) }; });
const bloc = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, noSupport = true): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0, z1, ...(noSupport ? { noSupport } : {}) });
const tube = (x: number, y: number, r: number, z0: number, z1: number, noSupport = true): Occluder => ({ kind: 'cyl', x, y, r, z0, z1, ...(noSupport ? { noSupport } : {}) });
const T = P.table, A = P.atre, S = P.tabouret, V = P.vaisselier, C = P.chaiseNord, K = P.chaiseTombee;

/** Lumières liées aux volets : à éteindre en les fermant, avec `ambience.sunColor` et `ambience.shafts`. */
export const LUMIERES_VOLETS = ['rebond', 'baie'] as const;

export const SEUIL: RoomDef = {
  id: 'seuil',
  art: { id: 'seuil', w: P.w, h: P.h, albedo: 'art/rooms/seuil.albedo.png', geo: 'art/rooms/seuil.geo.png', mat: 'art/rooms/seuil.mat.png', sun: 'art/rooms/seuil.sun.png' },
  // un seul grand écran : les montants et la hotte ne sont pas « écran » dans le décor, une ombre qui fuit passe donc derrière eux
  screens: [
    { id: 'mur', y: P.mur, x0: P.x0 + 8, x1: P.x1 - 8, z0: 0, z1: P.murHaut }, { id: 'niche', y: P.niche.fond, x0: P.niche.x - P.niche.r, x1: P.niche.x + P.niche.r, z0: P.niche.z0, z1: 97 },
  ],
  occluders: [
    // appuis
    bloc(T.x0, T.x1, T.y0, T.y1, T.z - 4, T.z, false), tube(S.x, S.y, S.r, S.z - 3, S.z, false),
    bloc(P.banc.x0, P.banc.x1, P.banc.y0, P.banc.y1, 0, P.banc.z, false), bloc(P.lit.x0 + 4, P.lit.x1 - 4, P.lit.y0, P.lit.y1, 5, P.lit.z, false),
    // le reste ne fait que de l'ombre
    ...[-6, 6].map(dx => tube(S.x + dx * 1.2, S.y + 3, 1.4, 0, S.z - 3)), tube(S.x, S.y - 3, 1.4, 0, S.z - 3),
    bloc(T.x0 + 9, T.x0 + 14, T.y0 + 5, T.y1 - 5, 0, T.z - 4), bloc(T.x1 - 14, T.x1 - 9, T.y0 + 5, T.y1 - 5, 0, T.z - 4),
    bloc(C.x0, C.x1, C.y0, C.y1, 11, C.z), bloc(C.x0, C.x1, C.y0, C.y0 + 2, 21, 38), bloc(K.x0 + 13, K.x0 + 16, K.y0, K.y1, 0, K.z),
    bloc(A.x0, A.bouche.x0, P.mur, A.avant, 0, 56), bloc(A.bouche.x1, A.x1, P.mur, A.avant, 0, 56), bloc(A.manteau.x0, A.manteau.x1, P.mur, A.manteau.y1, 50, A.manteau.z),
    bloc(V.x0, 311, V.y0, V.y1, 0, V.z), bloc(V.x0, V.x1, V.y0, V.y0 + 10, V.z, 90),
    bloc(P.lit.x0, P.lit.x0 + 4, P.lit.y0, P.lit.y1, 0, 36), bloc(P.theatre.x0, P.theatre.x1, P.theatre.y0, P.theatre.y1, 0, P.theatre.z), bloc(186, 231, 157, 167, P.theatre.z, 62),
    bloc(P.coffre.x0, P.coffre.x1, P.coffre.y0 - 4, P.coffre.y0, 0, 41), bloc(P.coffre.x0, P.coffre.x1, P.coffre.y0, P.coffre.y1, 0, P.coffre.z, false),
    bloc(P.caseBasse.x0, P.caseBasse.x1, P.caseBasse.y0, P.caseBasse.y1, 0, P.caseBasse.z, false),
    tube(P.tonneau.x, P.tonneau.y, P.tonneau.r - 1, 0, 21), bloc(P.niche.x - 18, P.niche.x + 19, 150, 157, P.niche.z0 - 3, P.niche.z0),
  ],
  solids: [
    quad(0, 0, P.w, P.mur + 2), quad(0, 0, P.x0, P.h), quad(P.x1, 0, P.w, P.h), quad(0, P.y1, P.w, P.h),
    quad(P.montantA.x0 - 2, P.mur, P.montantA.x1 + 2, P.mur + 3), quad(P.montantB.x0 - 2, P.mur, P.montantB.x1 + 2, P.mur + 3),
    // la porte ouverte du vaisselier, la bassine, le balai : du détail, on passe. Laine et cruches : juste de quoi ne pas marcher dedans
    meuble(P.lit), quad(P.coffre.x0, P.coffre.y0 - 4, P.coffre.x1, P.coffre.y1), meuble(P.theatre),
    meuble(V), meuble(T), quad(C.x0 + 3, C.y0 + 6, C.x1 - 3, C.y1), quad(K.x0 + 4, K.y0 + 4, K.x1 - 5, K.y1 - 3),
    quad(449, P.mur, 466, 160), quad(A.x0, P.mur, A.x1, A.avant + 4),
    meuble(P.trappe), meuble(P.banc), rond(S, .62), rond(P.tonneau), rond({ ...P.panierLaine, r: 6 }), rond({ x: 803, y: 301, r: 8 }),
  ],
  voids: [],
  ambience: {
    ambient: [.32, .23, .36], ambientGround: [.25, .17, .27],
    sunDir: SOLEIL, sunColor: [1.5, .8, .36],
    fog: [.42, .22, .2], fogAmount: .1,
    // la lame, de la baie jusqu'au plancher : exactement la droite du masque ; le meneau la coupe en deux
    shafts: [
      { x0: P.volets.x0, x1: P.volets.x1 + 1, top: P.mur - P.volets.z1, bottom: P.mur + 103, slant: PENTE, strength: .5 },
      { x0: P.volets.x1 - 1 + (P.volets.z1 - P.volets.z0) * PENTE, x1: P.volets.x1, top: P.mur - P.volets.z0, bottom: P.mur + 84, slant: PENTE, strength: .5 },
    ],
    echo: 0,
  },
  lights: [
    { id: 'rebond', pos: { x: 728, y: 226, z: 7 }, radius: 150, color: [1.1, .56, .26], intensity: .75, flicker: .04, castsShadow: false },
    { id: 'baie', pos: { x: 818, y: 160, z: 66 }, radius: 62, color: [1.1, .55, .24], intensity: .3, flicker: .04, castsShadow: false },
    { id: 'sous_porte', pos: { x: 715, y: 156, z: 2 }, radius: 46, color: [1.1, .5, .2], intensity: .5, flicker: .08, castsShadow: false },
  ],
  spawn: {
    trappe: { x: 309, y: 297 },
    // objets : la hauteur de l'appui est dans HAUTEURS
    pot: { x: 323, y: 166 }, bois_cerf: { x: 516, y: 163 }, patere: { x: 768, y: 163 }, panier: { x: 787, y: 168 },
    ouverte: { x: 715, y: 214 }, fuite: { x: 715, y: 214 }, coffre: { x: 57, y: 256 },
    tas_niche: { x: 403, y: 153 }, volets: { x: 818, y: 163 }, porte: { x: 715, y: 163 }, verrou: { x: 700, y: 163 },
    mere: { x: 715, y: P.mur }, mere_atre: { x: 516, y: A.fond }, corbeau: { x: 812, y: 154 },
    E1: { x: 398, y: 262 }, E2: { x: 118, y: 182 }, E3: { x: 500, y: 188 }, E4: { x: 715, y: 192 },
  },
  floors: [
    { poly: rond({ x: 138, y: 222, r: 43 }, .52, 12), mat: 'cloth' }, { poly: quad(336, 196, 464, 272), mat: 'cloth' },
    { poly: quad(A.tablier.x0, P.mur, A.tablier.x1, A.tablier.y1), mat: 'stone' }, { poly: quad(P.porte.x0 - 10, P.mur, P.porte.x1 + 10, P.mur + 11), mat: 'stone' },
    { poly: quad(P.x0, P.mur, P.x1, P.y1), mat: 'wood' },
  ],
  motes: 70,
};

/** Hauteur (z) à laquelle poser chaque objet du lieu. */
export const HAUTEURS = { pot: P.caseBasse.z, bois_cerf: A.manteau.z, patere: 0, panier: 0, corbeau: P.volets.z0 } as const;
/** Pièces mobiles, peintes par tools/rooms/seuil.ts : à poser par `extraSprites`, ancre au pied du mur. */
export const PIECES = {
  volets_fermes: { base: 'art/rooms/seuil.volets_fermes', x: 777, y: P.mur, ax: 0, ay: P.mur - 58 },
  porte_ouverte: { base: 'art/rooms/seuil.porte_ouverte', x: 685, y: P.mur, ax: 0, ay: P.mur - 80 },
} as const;
