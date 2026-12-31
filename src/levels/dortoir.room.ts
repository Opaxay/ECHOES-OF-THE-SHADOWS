/**
 * LE DORTOIR : une nef qu'on remonte du sud vers le nord, entre deux rangs.
 * Deux morceaux vivent dans la même image sans jamais se voir ensemble : `NEF` et `RAMPE` bornent la caméra.
 * Seule source de cotes : le peintre (tools/rooms/dortoir*.ts), les collisions et la logique lisent ce fichier.
 */
import type { Ambience, BackLayer, Light, Occluder, Rect, RoomDef, Vec2, Vec3 } from '../core/types';
import { SOLEIL_DEHORS } from './dehors.room';

const W = 1152, H = 1232;
/** Cadres de caméra. La nef fait juste la largeur de l'image : la vue n'y glisse que du sud au nord. */
export const NEF: Rect = { x: 0, y: 0, w: 480, h: H }, RAMPE: Rect = { x: 496, y: 0, w: 656, h: 270 };

export const PLAN = {
  w: W, h: H,
  /** murs ouest et est (vus par la tranche), pied du mur nord, bord sud */
  ouest: 22, est: 458, nord: 176, sud: 1212,
  axe: 240,
  /** filets de bronze scellés dans le sol : les orteils des deux rangs s'y alignent */
  filet: [170, 310],
  lit: { l: 90, p: 28, rail: 10, h: 24, chevet: 40, pied: 30 },
  /** poteau et crochet de chaque lit ; où le dormeur se tient */
  crochet: 54, poteauO: 30, poteauE: 449, placeO: 146, placeE: 334,
  /** arcs de pierre qui enjambent la nef : pied des piles, naissance et clé */
  arcs: [470, 654, 838], arc: { pile: 20, naissance: 74, cle: 152, ep: 13 },
  /** la chambre du petit, au sud : un mur la sépare de la nef, sans porte */
  cloison: { y: 1098, ep: 16, h: 110, x0: 262, x1: 382 },
  petitLit: { x0: 62, x1: 118, y0: 1103, y1: 1123, h: 13, chevet: 26, pied: 19 },
  petitCrochet: { x: 53, z: 45 },
  flaque: { x: 206, y: 1173, rx: 27, ry: 11 },
  /** le mur du fond : l'établi, la niche du sonneur, la porte */
  etabli: { x0: 38, x1: 148, y0: 182, y1: 208, h: 22 },
  niche: { x0: 176, x1: 304, h: 150, prof: 22 }, estrade: { x0: 184, x1: 296, y0: 176, y1: 220, h: 9 },
  /** la cloche de l'heure : axe, plan, bas et haut */
  bourdon: { x: 240, y: 190, z0: 92, z1: 138, r: 23 },
  /** la chambre : où dort debout celui d'à côté, entre son lit et le mur, où l'autre se cache derrière le mur, où il s'agenouille à la tête du petit lit */
  voisin: { x: 416, y: 1116 }, guette: { x: 206, y: 1068 }, chevet: { x: 40, y: 1126 },
  /** le traversin, plié sur le pied du grand lit */
  traversin: { x: 386, y: 1158, z: 25 },
  porte: { x0: 344, x1: 420, h: 106, prof: 34 },
  poele: { x: 240, y: 566, r: 20, h: 46 },
} as const;
const P = PLAN;

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ring = (x: number, y: number, rx: number, ry = rx, n = 10): Vec2[] => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return { x: x + rx * Math.cos(a), y: y + ry * Math.sin(a) }; });

/** Un grand lit. `rang` : 0 au fond (nord) .. 12 contre la cloison (caché derrière elle). `dort` : son homme est là, debout ; sinon il n'est pas rentré. */
export interface Lit { id: string; cote: -1 | 1; rang: number; x0: number; x1: number; y0: number; y1: number; place: Vec2; dort: boolean; chapeau: number; souliers: number }
const BASES = [338, 392, 446, 522, 576, 630, 706, 760, 814, 890, 944, 998, 1052];
//              fond          poêle          les rangs pleins   le jour          cloison
const DORT_O = '11.' + '.11' + '111' + '1..' + '.', DORT_E = '.11' + '11.' + '111' + '1..' + '.';
export const LITS: readonly Lit[] = [
  ...BASES.flatMap((y1, rang) => ([-1, 1] as const).map((cote): Lit => ({
    id: `${cote < 0 ? 'o' : 'e'}${rang}`, cote, rang, x0: cote < 0 ? 34 : 356, x1: cote < 0 ? 34 + P.lit.l : 356 + P.lit.l, y0: y1 - P.lit.p, y1,
    place: { x: cote < 0 ? P.placeO : P.placeE, y: y1 - 14 }, dort: (cote < 0 ? DORT_O : DORT_E)[rang] === '1', chapeau: (rang * 5 + (cote < 0 ? 0 : 9)) % 14, souliers: (rang * 3 + (cote < 0 ? 1 : 5)) % 8,
  }))),
  // le dernier lit, dans la chambre : celui qu'on a mis là pour que le petit ne dorme pas seul
  { id: 'voisin', cote: 1, rang: 13, x0: 356, x1: 356 + P.lit.l, y0: 1132, y1: 1160, place: { ...P.voisin }, dort: false, chapeau: 6, souliers: 2 },
];

/** Ce qui traîne dans l'allée. On ne le voit presque pas ; le dessin du son le montre. `trace` : axe de la chaîne ; toucher à moins de `r`, c'est faire du bruit. */
export interface Piege { id: string; genre: 'gamelle' | 'chaine'; r: number; at?: Vec2; trace?: Vec2[] }
export const PIEGES: readonly Piege[] = [
  { id: 'g1', genre: 'gamelle', r: 9, at: { x: 214, y: 750 } }, { id: 'g2', genre: 'gamelle', r: 9, at: { x: 270, y: 722 } },
  // tombée de l'arc, en travers ; passage : tout à droite
  { id: 'c1', genre: 'chaine', r: 6, trace: [{ x: 44, y: 478 }, { x: 122, y: 472 }, { x: 168, y: 432 }, { x: 196, y: 418 }, { x: 232, y: 424 }, { x: 262, y: 408 }, { x: 286, y: 414 }] },
];

/** La rampe, dehors : le bout du grand mur, une brèche pleine de soleil, puis la bouche noire où l'on descend. */
export const RAMPE_GEO = {
  x0: 496, x1: 1152,
  /** pied des murs au nord et bord sud de la chaussée, en haut (à l'ouest) et en bas (à l'est) */
  haut: { n: 178, s: 238 }, bas: { n: 206, s: 262 },
  pente: { x0: 706, x1: 960 },
  mur: { x0: 496, x1: 690, h: 178 }, breche: { x0: 690, x1: 936 },
  portail: { x0: 936, x1: 1152, h: 206, axe: 1046, r: 42, h1: 112, prof: 30 },
} as const;
const R = RAMPE_GEO;
/** Pied nord et bord sud de la rampe à cette abscisse. */
export const penteK = (x: number) => { const t = Math.max(0, Math.min(1, (x - R.pente.x0) / (R.pente.x1 - R.pente.x0))); return t; };
export const rampeNord = (x: number) => Math.round(R.haut.n + (R.bas.n - R.haut.n) * penteK(x));
export const rampeSud = (x: number) => Math.round(R.haut.s + (R.bas.s - R.haut.s) * penteK(x));

// ───────────── LUMIÈRE ─────────────
/** D'où vient le jour de la nef : des soupiraux percés dans la voûte, au sud-est. Il touche donc les faces que l'on voit. */
export const JOUR: Vec3 = { x: .262, y: .342, z: .902 };
/** Taches de jour au sol (centre, taille), découpées par des barreaux. Le peintre les projette sur tout ce qu'elles touchent. */
export const TACHES: readonly { x: number; y: number; w: number; h: number; force: number; barres: number }[] = [
  { x: 104, y: 1109, w: 92, h: 60, force: .9, barres: 3 }, { x: 236, y: 924, w: 104, h: 92, force: .8, barres: 4 }, { x: 306, y: 698, w: 58, h: 60, force: .55, barres: 2 },
  { x: 240, y: 232, w: 104, h: 112, force: 1, barres: 4 }, { x: 398, y: 470, w: 54, h: 44, force: .4, barres: 2 },
];
const FAISCEAU = 330, faisceau = (t: { x: number; y: number; w: number; h: number; force: number }) => {
  const dz = 1 + -JOUR.y / JOUR.z, dx = JOUR.x / JOUR.z, haut = t.y - t.h * .3 - FAISCEAU * dz, bas = t.y + t.h * .4, l = t.w * .42, pente = -dx / dz;
  const x = t.x - pente * (t.y - haut); return { x0: x - l, x1: x + l, top: haut, bottom: bas, slant: pente, strength: .42 * t.force };
};
export const AMBIANCE_NEF: Ambience = {
  ambient: [.092, .118, .19], ambientGround: [.046, .06, .114], sunDir: JOUR, sunColor: [.44, .68, 1.12],
  fog: [.05, .08, .16], fogAmount: .2, shafts: TACHES.map(faisceau), echo: 0,
};
/** Dehors, encore un instant : la même lumière qu'à la rue. */
const ECLAT = 1.5;
export const AMBIANCE_RAMPE: Ambience = { ambient: [.5, .33, .47], ambientGround: [.4, .27, .43], sunDir: SOLEIL_DEHORS, sunColor: [ECLAT, .82, .38], fog: [.9, .5, .3], fogAmount: .1, shafts: [], echo: 0 };

/** Centre du disque à l'écran quand la caméra est au bout ouest de la rampe. Les couches sont celles de la terrasse. */
export const SOLEIL_ECRAN = { x: 296, y: 84, r: 53 };
const cale = (vitesse: number, x: number) => Math.round(x + RAMPE.x * vitesse);
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/dehors.sky.png', vitesse: .02, x: cale(.02, -10), y: 0 },
  { image: 'art/rooms/dehors.sun_disc.png', vitesse: .02, x: cale(.02, SOLEIL_ECRAN.x - 80), y: SOLEIL_ECRAN.y - 80, sun: ECLAT },
  { image: 'art/rooms/dehors.far.png', vitesse: .08, x: cale(.08, -10), y: 0 },
  { image: 'art/rooms/dehors.mid.png', vitesse: .25, x: cale(.25, -10), y: 0 },
];

/** Le jour froid des soupiraux, puis les braises : le poêle, le trait rouge sous la porte et ce qui brûle au-delà. */
const LUMIERES: Light[] = [
  // ce que chaque tache de jour renvoie autour d'elle : assez pour deviner qui se tient au bord
  ...TACHES.map((t, i): Light => ({ id: `jour${i}`, pos: { x: t.x, y: t.y + 14, z: 46 }, radius: 170 + t.w * .9, color: [.42, .68, 1], intensity: .62 * t.force, flicker: 0, castsShadow: false })),
  { id: 'poele', pos: { x: P.poele.x, y: P.poele.y + 24, z: 10 }, radius: 132, color: [1, .42, .16], intensity: .8, flicker: .28, castsShadow: true },
  { id: 'sous_porte', pos: { x: (P.porte.x0 + P.porte.x1) / 2, y: P.nord + 9, z: 3 }, radius: 62, color: [1, .36, .13], intensity: .62, flicker: .3, castsShadow: false },
];

/** Occulteurs. Les lits sont bas (z1 : dessous du sommier) et n'acceptent aucun objet ; le moteur garde les seize plus proches du héros. */
const plein = (x0: number, y0: number, x1: number, y1: number, z1: number, z0 = 0): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0, z1, noSupport: true });
const OCCULTEURS: Occluder[] = [
  plein(0, P.cloison.y - P.cloison.ep, P.cloison.x0, P.cloison.y, P.cloison.h), plein(P.cloison.x1, P.cloison.y - P.cloison.ep, 480, P.cloison.y, P.cloison.h),
  { kind: 'cyl', x: P.poele.x, y: P.poele.y, r: P.poele.r - 2, z0: 0, z1: P.poele.h, noSupport: true },
  plein(P.etabli.x0, P.etabli.y0, P.etabli.x1, P.etabli.y1, P.etabli.h - 2),
  // les piles s'arrêtent à hauteur de tête : assez pour le son, pas assez pour barrer d'ombre l'oreiller voisin
  ...P.arcs.flatMap(y => [plein(P.ouest, y - 18, P.ouest + P.arc.pile, y, 32), plein(P.est - P.arc.pile, y - 18, P.est, y, 32)]),
  ...LITS.filter(l => l.rang !== 12).map(l => plein(l.x0, l.y0, l.x1, l.y1, P.lit.h - 4)),
];

/** Les arcs et leurs piles tels qu'ils barrent l'image, tranche par tranche : une demi-ellipse posée sur ses naissances (dessin : tools/rooms/dortoir.nef.ts). */
const ARCS = P.arcs.flatMap(y => {
  const { pile, naissance, cle, ep } = P.arc, a = P.est - pile - P.axe, z = (x: number) => naissance + (cle - naissance) * Math.sqrt(Math.max(0, 1 - ((x - P.axe) / a) ** 2)), n = 16;
  const tranches = Array.from({ length: n }, (_, i) => { const x0 = P.axe - a + 2 * a * i / n, x1 = x0 + 2 * a / n; return { y, x0, x1, z0: Math.min(z(x0), z(x1)), z1: Math.max(z(x0), z(x1)) + ep + 10 }; }); // la pierre, et le dessus de l'arc
  return [...tranches, { y, x0: P.ouest, x1: P.ouest + pile, z0: 0, z1: cle }, { y, x0: P.est - pile, x1: P.est, z0: 0, z1: cle }];
});

/** La porte de bronze barre son passage tant que le niveau garde ce polygone dans `solids`. */
export const PORTE_CLOSE: Vec2[] = box(P.porte.x0 - 2, P.nord - 8, P.porte.x1 + 2, P.nord + 5);
/** Deux bouts de chaîne pendent encore des arcs, à hauteur de main (leur image : dortoir.dessins.ts). */
export const CHAINES: readonly Vec2[] = [{ x: P.ouest + P.arc.pile + 5, y: 841 }, { x: P.est - P.arc.pile - 3, y: 657 }];

const solides = (): Vec2[][] => {
  const N = P.nord + 4, p = P.porte, c = P.cloison, out: Vec2[][] = [
    // la nef : le passage de la porte reste ouvert derrière elle
    box(0, 0, p.x0 + 5, N), box(p.x1 - 5, 0, 480, N), box(0, 0, 480, P.nord - p.prof + 6), box(0, 0, P.ouest, H), box(P.est, 0, 496, H), box(0, P.sud - 3, 480, H),
    box(0, c.y - c.ep, c.x0, c.y + 3), box(c.x1, c.y - c.ep, 480, c.y + 3),
    box(P.estrade.x0, N, P.estrade.x1, P.estrade.y1), box(P.etabli.x0, N, P.etabli.x1, P.etabli.y1), ring(P.poele.x, P.poele.y, P.poele.r + 1, P.poele.r - 4),
    box(P.petitLit.x0 - 2, c.y, P.petitLit.x1 + 2, P.petitLit.y1),
    ...LITS.map(l => box(l.cote < 0 ? P.ouest : l.x0, l.y0, l.cote < 0 ? l.x1 : P.est, l.y1)),
    ...P.arcs.flatMap(y => [box(P.ouest, y - 18, P.ouest + P.arc.pile + 2, y), box(P.est - P.arc.pile - 2, y - 18, P.est, y)]),
  ];
  // la rampe
  const m = 4; for (const [x0, x1] of [[R.x0, R.pente.x0], [R.pente.x0, R.pente.x1], [R.pente.x1, R.x1]] as const) {
    out.push([{ x: x0, y: rampeSud(x0) - 2 }, { x: x1, y: rampeSud(x1) - 2 }, { x: x1, y: 280 }, { x: x0, y: 280 }]);
    if (x0 < R.pente.x1) out.push([{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: rampeNord(x1) + m }, { x: x0, y: rampeNord(x0) + m }]);
  }
  const q = R.portail; out.push(box(R.x0 - 16, 0, R.x0 + 12, 280), box(R.x1 - 12, 0, R.x1 + 8, 280), box(q.x0 + 24, 0, q.axe - q.r + 6, R.bas.n + m), box(q.axe + q.r - 6, 0, R.x1, R.bas.n + m), box(q.x0, 0, R.x1, R.bas.n - q.prof + 6));
  return out;
};

export const DORTOIR: RoomDef = {
  id: 'dortoir',
  art: { id: 'dortoir', w: W, h: H, albedo: 'art/rooms/dortoir.albedo.png', geo: 'art/rooms/dortoir.geo.png', mat: 'art/rooms/dortoir.mat.png', sun: 'art/rooms/dortoir.sun.png', layers: COUCHES },
  screens: [
    // le mur au-dessus du petit lit, enduit de chaux
    { id: 'chevet', y: P.cloison.y, x0: 40, x1: 258, z0: 6, z1: 104 },
    // et au-dessus du lit d'à côté
    { id: 'voisin', y: P.cloison.y, x0: 397, x1: P.est, z0: 6, z1: 104 },
    { id: 'fond', y: P.nord, x0: 40, x1: 172, z0: 24, z1: 150 },
  ],
  occluders: OCCULTEURS, devant: [...ARCS, { y: 1090, x0: 360, x1: 382, z0: 52, z1: 97 /* le rideau du petit lit, noué au-dessus de sa tête */ }], solids: solides(), voids: [],
  ambience: AMBIANCE_NEF, lights: LUMIERES,
  // du bois sous les pieds partout ; de la pierre au seuil, au pied du mur du fond et devant le poêle (les mêmes endroits que l'image)
  floors: [
    { poly: box(P.ouest, P.nord, P.est, P.sud), mat: 'wood' }, { poly: box(P.ouest, P.nord, P.est, P.nord + 12), mat: 'stone' },
    { poly: box(P.poele.x - 42, P.poele.y - 24, P.poele.x + 42, P.poele.y + 27), mat: 'stone' }, { poly: box(P.cloison.x0, P.cloison.y - P.cloison.ep - 2, P.cloison.x1, P.cloison.y + 3), mat: 'stone' },
  ],
  spawn: {
    // la rampe
    start: { x: 530, y: 208 }, rampe: { x: 530, y: 208 }, barrage: { x: 884, y: 222 }, prise: { x: 960, y: 236 }, bouche: { x: 1046, y: 198 },
    // la chambre (`lit` : couché, dans le meuble ; il en descend à `leve`)
    lit: { x: 90, y: 1114 }, leve: { x: 92, y: 1130 }, reveil: { x: 128, y: 1132 }, casque: { x: 134, y: 1120 }, chambre: { x: 296, y: 1132 }, veille: { x: 214, y: 1132 },
    // la nef, du sud au nord
    nef: { x: 300, y: 1062 }, seuil: { x: 290, y: 1062 }, jour: { x: 240, y: 932 }, rangs: { x: 240, y: 818 }, poele: { x: 240, y: 606 }, chaines: { x: 240, y: 470 }, parvis: { x: 240, y: 300 }, sonneur: { x: P.axe, y: 234 }, porte: { x: 382, y: 194 }, passage: { x: 382, y: 160 },
  },
  frames: [
    { id: 'rampe', rect: RAMPE, bounds: RAMPE, ambience: AMBIANCE_RAMPE }, { id: 'nef', rect: NEF, bounds: NEF, ambience: AMBIANCE_NEF },
  ],
  // un poteau d'arc, tout en haut, dans le coin le plus noir
  guet: { x: 453, y: 654, z: 88 },
  drips: [{ x: 262, y: 1022, z: 150 }, { x: 206, y: 1173, z: 120 }, { x: 212, y: 500, z: 160 }, { x: 300, y: 330, z: 150 }], motes: 34,
};

/** Bandes d'images animées par le niveau : <file>.albedo/geo/mat.png, `frames` images côte à côte de w x h. `at` : où poser l'ancre (ax, ay). */
export const DORTOIR_SPRITES = {
  /** 0 = close ; chaque poussée avance de quatre images ; la dernière laisse passer. Ancre : milieu du seuil. */
  porte: { file: 'art/rooms/dortoir.porte', frames: 13, w: 92, h: 150, ax: 46, ay: 146, at: { x: (P.porte.x0 + P.porte.x1) / 2, y: P.nord } },
  /** 4 = au repos, 0 et 8 = au bout du balancement. Ancre : au sol, sous l'axe de la cloche. */
  bourdon: { file: 'art/rooms/dortoir.bourdon', frames: 9, w: 72, h: 78, ax: 36, ay: 160, at: { x: P.bourdon.x, y: P.bourdon.y } },
  /** 0 = tirée jusqu'au menton sur ce qui est couché là ; 1 = rejetée ; 2..7 = celui qui borde la remonte (src/art/chevet.ts, `drapImage`), 2 au plus bas. */
  couverture: { file: 'art/rooms/dortoir.couverture', frames: 8, w: 64, h: 40, ax: 32, ay: 34, at: { x: (P.petitLit.x0 + P.petitLit.x1) / 2, y: P.petitLit.y1 } },
  /** la même, sur un grand lit de l'ouest (tête à gauche) : là où l'on se réveille quand on a été repris */
  grande_couverture: { file: 'art/rooms/dortoir.grande_couverture', frames: 1, w: 94, h: 64, ax: 47, ay: 58, at: { x: 79, y: 0 } },
  /** 0 = droite, 1..3 = elle bascule et roule. Ancre : son pied. */
  gamelle: { file: 'art/rooms/dortoir.gamelle', frames: 4, w: 18, h: 16, ax: 9, ay: 12, at: { x: 0, y: 0 } },
} as const;
