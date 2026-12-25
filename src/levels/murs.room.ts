/**
 * LES MURS : les lieux des deux premiers épisodes, vus par l'autre face, dans l'ordre inverse. Seule source de cotes pour le peintre (tools/rooms/murs*.ts), les collisions et la logique.
 * D'ouest en est : la place et son grand mur rond, la dernière maison, le rempart et son fossé, l'arche, la rue qui descend, la cour rose, la maison à pans de bois, la tour, puis le pied des gradins,
 * où la vue s'arrête : au-delà d'un muret, toute la ville (murs.ville.ts). La seule lumière est au bout du bras. Tout ce qui avance vers nous (contreforts, tour) jette l'ombre qui referme la nuit derrière.
 */
import type { Rect, RoomDef, Screen, Vec2 } from '../core/types';

/** Un pan de décor : son pied `n`, sa hauteur. */
export interface Pan { id: 'place' | 'm6' | 'rempart' | 'arche' | 'm5' | 'm4' | 'm3' | 'm2' | 'cour' | 'pans' | 'tour' | 'fin'; x0: number; x1: number; n: number; h: number }
export const PANS: readonly Pan[] = [
  { id: 'place', x0: 70, x1: 446, n: 226, h: 206 }, { id: 'm6', x0: 500, x1: 612, n: 226, h: 112 }, { id: 'rempart', x0: 612, x1: 1000, n: 226, h: 128 }, { id: 'arche', x0: 1000, x1: 1148, n: 226, h: 152 },
  { id: 'm5', x0: 1180, x1: 1312, n: 226, h: 184 }, { id: 'm4', x0: 1348, x1: 1496, n: 236, h: 142 }, { id: 'm3', x0: 1526, x1: 1622, n: 246, h: 138 }, { id: 'm2', x0: 1652, x1: 1796, n: 256, h: 172 },
  { id: 'cour', x0: 1840, x1: 2180, n: 266, h: 156 }, { id: 'pans', x0: 2214, x1: 2384, n: 276, h: 150 }, { id: 'tour', x0: 2398, x1: 2470, n: 276, h: 232 }, { id: 'fin', x0: 2480, x1: 2604, n: 286, h: 128 },
];
export const pan = (id: Pan['id']): Pan => PANS.find(p => p.id === id)!;
export const PLAN = {
  w: 3080, h: 340,
  /** profondeur où l'on marche ; hauteur d'une marche, giron */
  prof: 46, marche: 5, giron: 11,
  /** le grand mur, à l'envers : une abscisse d'ici donne celle de l'épisode 2 (arche.room.ts) par `envers - x` */
  envers: 1738, oculus: { x: 176, z: 144, r: 40 },
  /** ce qui avance vers nous : un contrefort entre deux pans. `y` : de combien il avance */
  contreforts: [{ x0: 466, x1: 484, y: 15, h: 150 }, { x0: 1154, x1: 1174, y: 16, h: 172 }, { x0: 1806, x1: 1826, y: 15, h: 150 }, { x0: 2186, x1: 2204, y: 15, h: 146 }],
  /** le fossé coupe le chemin d'un bord à l'autre ; il manque les deux moitiés du pont, relevées chacune de son côté */
  fosse: { x0: 744, x1: 852, /** l'eau, sous le chemin */ fond: 34 },
  /** où l'ombre peut faire un chemin, au pied du mur */
  pont: { y0: 7, y1: 28 },
  /** l'arche : axe, rayon, naissance ; sa deuxième poutre ; le petit passage par où l'on était venu */
  arche: { axe: 1100, r: 41, naissance: 52, poutre: { z0: 33, z1: 44 }, passage: { x0: 1014, x1: 1042, z1: 72 } },
  porche: { x0: 1994, x1: 2042, z: 66 },
  /** le bout du chemin : le muret, la grille, les deux empreintes. `ville` : coin haut-gauche de l'image de la ville */
  gradins: { x0: 2600, n: 286, muret: 16, grille: { x: 2840, demi: 25, pilier: 15, h: 46 }, empreintes: { x: 2840, y: 306 }, ville: { x: 2600, y: 64 } },
} as const;
const P = PLAN, G = P.gradins;

/** Pied des murs à cette abscisse : le chemin descend de `marche` en `marche` dans les passages entre deux maisons. */
const PALIERS = [{ x0: 0, x1: 1312, n: 226 }, { x0: 1348, x1: 1496, n: 236 }, { x0: 1526, x1: 1622, n: 246 }, { x0: 1652, x1: 1796, n: 256 }, { x0: 1826, x1: 2180, n: 266 }, { x0: 2204, x1: 2472, n: 276 }, { x0: 2494, x1: P.w, n: 286 }] as const;
export function nord(x: number): number {
  for (let i = 0; i < PALIERS.length; i++) { const p = PALIERS[i]!, q = PALIERS[i + 1]; if (x < p.x1 || !q) return p.n; if (x < q.x0) return p.n + (x - p.x1 < P.giron ? 0 : P.marche); }
  return G.n;
}
/** `n` d'un point entre deux marches, pour les pentes lisses des bords et de la caméra. */
export function pente(x: number): number { for (let i = 0; i < PALIERS.length; i++) { const p = PALIERS[i]!, q = PALIERS[i + 1]; if (x < p.x1 || !q) return p.n; if (x < q.x0) return p.n + (q.n - p.n) * (x - p.x1) / (q.x0 - p.x1); } return G.n; }
export const sud = (x: number) => nord(x) + P.prof;
/** Haut de l'image quand le héros est à cette abscisse. */
export const hautCamera = (x: number) => Math.round(pente(x)) - 222;
/** Le cadre de la fin du lieu : il ne bouge plus. */
export const CADRE: Rect = { x: G.x0, y: G.ville.y, w: 480, h: 270 };

/**
 * LA SÉRIE. Un seul dessin, refait de mur en mur par la même main. `h` : sa taille, celle de qui le regarde au début. `kx`, `kz` : le cerf-volant, qui, lui, ne change jamais.
 * `age` 0..1 : ce qui change (cheveux, barbe, dos) ; `craie` 0..1 : ce qu'il reste du bâton.
 */
export interface Dessin { x: number; n: number; h: number; age: number; kx: number; kz: number; craie: number }
export const DESSINS: readonly Dessin[] = ([
  [292, 226, 36, 0, 236, 124, 1], [570, 226, 36, 0, 532, 84, .92], [1254, 226, 36, 0, 1218, 104, .84], [1436, 236, 37, .02, 1392, 104, .76], [1734, 256, 42, .22, 1692, 116, .66],
  [1946, 266, 49, .4, 1908, 122, .55], [2116, 266, 56, .55, 2074, 126, .45], [2312, 276, 61, .72, 2268, 122, .34], [2440, 276, 65, .84, 2416, 142, .24], [2556, 286, 57, 1, 2530, 26, .1],
] as const).map(([x, n, h, age, kx, kz, craie]) => ({ x, n, h, age, kx, kz, craie }));

/** Fenêtres encore ouvertes quand on arrive : les volets claquent quand notre lumière les touche. */
export interface Croisee { id: string; x0: number; x1: number; z0: number; z1: number; n: number; bois: 'bleu' | 'rouge' | 'brun' | 'vert' }
export const CROISEES: readonly Croisee[] = ([
  ['a1', 1188, 1210, 142, 170, 226, 'bleu'], ['a2', 1274, 1296, 84, 112, 226, 'bleu'], ['b1', 1366, 1388, 58, 86, 236, 'rouge'], ['b2', 1464, 1486, 92, 120, 236, 'rouge'], ['d1', 1666, 1688, 58, 86, 256, 'brun'], ['d2', 1760, 1782, 100, 128, 256, 'brun'],
  ['e1', 1862, 1882, 78, 108, 266, 'vert'], ['e2', 1998, 2018, 90, 120, 266, 'vert'], ['e3', 2148, 2168, 78, 108, 266, 'vert'], ['f1', 2230, 2252, 86, 112, 276, 'brun'], ['f2', 2346, 2368, 86, 112, 276, 'brun'],
] as const).map(([id, x0, x1, z0, z1, n, bois]) => ({ id, x0, x1, z0, z1, n, bois }));

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Bandes au nord et au sud du chemin ; dans les marches, le bord suit la pente : on glisse sans accrocher. */
const bandes = (): Vec2[][] => { const out: Vec2[][] = [], v: Vec2[] = PALIERS.flatMap(p => [{ x: p.x0, y: p.n }, { x: p.x1, y: p.n }]); for (let i = 1; i < v.length; i++) { const a = v[i - 1]!, b = v[i]!; out.push([{ x: a.x, y: 0 }, { x: b.x, y: 0 }, { x: b.x, y: b.y + 4 }, { x: a.x, y: a.y + 4 }], [{ x: a.x, y: a.y + P.prof - 2 }, { x: b.x, y: b.y + P.prof - 2 }, { x: b.x, y: P.h }, { x: a.x, y: P.h }]); } return out; };
const ecran = (p: Pan): Screen => ({ id: p.id, y: p.n, x0: p.x0, x1: p.x1, z0: 0, z1: p.h });

export const MURS: RoomDef = {
  id: 'murs',
  art: { id: 'murs', w: P.w, h: P.h, albedo: 'art/rooms/murs.albedo.png', geo: 'art/rooms/murs.geo.png', mat: 'art/rooms/murs.mat.png' },
  screens: PANS.map(ecran),
  occluders: [],
  solids: [...bandes(), quad(-20, 0, 6, P.h), quad(P.w - 60, 0, P.w + 20, P.h), ...P.contreforts.map(c => quad(c.x0 - 2, 0, c.x1 + 2, nord(c.x0) + c.y + 3)), quad(G.grille.x - G.grille.demi - G.grille.pilier, 0, G.grille.x + G.grille.demi + G.grille.pilier, G.n + 8)],
  voids: [quad(P.fosse.x0, 0, P.fosse.x1, P.h)], profond: true,
  ambience: { ambient: [.10, .09, .22], ambientGround: [.07, .06, .16], sunDir: { x: 0, y: -.9, z: .4 }, sunColor: [0, 0, 0], fog: [.03, .02, .08], fogAmount: 0, shafts: [], echo: 0 },
  lights: [],
  spawn: { start: { x: 30, y: 252 }, fosse: { x: 690, y: 252 }, arche: { x: 900, y: 252 }, rue: { x: 1196, y: 254 }, cour: { x: 1846, y: 296 }, gradins: { x: 2500, y: 312 }, ouvert: { x: 2790, y: 312 } },
  frames: [{ id: 'gradins', rect: { x: G.x0 + 60, y: 0, w: P.w, h: P.h }, focus: { x: CADRE.x + 240, y: CADRE.y + 135 }, bounds: CADRE, seconds: 2.6 }],
  guet: { x: 176, y: 228, z: 104 }, motes: 40, reach: 900,
};
