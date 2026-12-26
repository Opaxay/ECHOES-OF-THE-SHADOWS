/**
 * L'ARCHE : une rue qui monte vers une porte barrée, et la place qui est derrière.
 * Les deux morceaux vivent dans la même image, côte à côte, sans jamais se voir ensemble : `RUE` et `PLACE` bornent la caméra.
 * Seule source de cotes : le peintre (tools/rooms/arche*.ts), les collisions et la logique lisent ce fichier.
 */
import type { BackLayer, Rect, RoomDef, Vec2, Vec3 } from '../core/types';
import { SOLEIL_DEHORS } from './dehors.room';

/** Une maison de la rue. `n` : pied de sa façade. Les hauteurs partent de ce pied. */
export interface Maison {
  id: string; x0: number; x1: number; n: number; h: number;
  porte: { x0: number; x1: number; z1: number };
  /** fenêtre où une famille regarde, traversée par le soleil */
  baie: { x0: number; x1: number; z0: number; z1: number } | null;
  /** fenêtre aux volets clos */
  volets: { x0: number; x1: number; z0: number; z1: number } | null;
}
export const MAISONS: readonly Maison[] = [
  { id: 'm1', x0: 34, x1: 184, n: 344, h: 146, porte: { x0: 60, x1: 96, z1: 64 }, baie: { x0: 116, x1: 158, z0: 84, z1: 116 }, volets: { x0: 52, x1: 74, z0: 94, z1: 122 } },
  { id: 'm2', x0: 228, x1: 372, n: 324, h: 172, porte: { x0: 316, x1: 352, z1: 64 }, baie: { x0: 244, x1: 288, z0: 82, z1: 114 }, volets: { x0: 320, x1: 342, z0: 116, z1: 144 } },
  { id: 'm3', x0: 416, x1: 512, n: 304, h: 138, porte: { x0: 446, x1: 480, z1: 62 }, baie: null, volets: null },
  { id: 'm4', x0: 556, x1: 704, n: 284, h: 142, porte: { x0: 582, x1: 618, z1: 64 }, baie: { x0: 640, x1: 684, z0: 80, z1: 112 }, volets: { x0: 574, x1: 596, z0: 92, z1: 120 } },
  { id: 'm5', x0: 748, x1: 880, n: 264, h: 184, porte: { x0: 826, x1: 862, z1: 64 }, baie: { x0: 764, x1: 806, z0: 82, z1: 114 }, volets: { x0: 832, x1: 854, z0: 118, z1: 146 } },
  { id: 'm6', x0: 1072, x1: 1184, n: 244, h: 104, porte: { x0: 1104, x1: 1140, z1: 60 }, baie: null, volets: { x0: 1152, x1: 1174, z0: 42, z1: 68 } },
];
export const PLAN = {
  w: 1760, h: 400,
  /** volée de marches entre deux paliers : giron, contremarche */
  giron: 11, marche: 5,
  /** profondeur de la chaussée, et de la placette devant l'arche */
  prof: 52, placette: 66,
  ouest: 34,
  arche: { x0: 924, x1: 1072, n: 244, h: 148, axe: 972, r: 41, naissance: 52, poutre: { z0: 32, z1: 42 } },
  /** le passage voûté, à côté */
  passage: { x0: 1030, x1: 1058, z1: 72 },
  /** ce qu'on a laissé dehors pour quelqu'un, près de la dernière porte */
  offrande: { crochet: { x: 1092, z: 34 }, marche: { x: 1093, y: 251 } },
  /** la place : pied du mur, bord sud ; le mur peint et ses deux souches de cheminée */
  place: { x0: 1200, x1: 1760, n: 232, s: 392, mur: { x0: 1292, x1: 1668, h: 206 } },
  /** le grand jour rond du mur : centre et rayon */
  oculus: { x: 1562, z: 144, r: 40 },
  /** axe du personnage peint */
  geant: 1436,
} as const;
const P = PLAN, PALIERS = [{ x0: 0, x1: 184, n: 344 }, ...MAISONS.slice(1, 5).map(m => ({ x0: m.x0, x1: m.x1, n: m.n })), { x0: P.arche.x0, x1: 1200, n: P.arche.n }];
/** Pied des façades à cette abscisse : la rue monte de `marche` en `marche`. */
export function nord(x: number): number {
  for (let i = 0; i < PALIERS.length; i++) { const p = PALIERS[i]!, q = PALIERS[i + 1]; if (x < p.x1 || !q) return p.n; if (x < q.x0) return p.n - (Math.min(3, Math.floor((x - p.x1) / P.giron)) + 1) * P.marche; }
  return P.arche.n;
}
/** Bord sud de la chaussée. */
export const sud = (x: number) => nord(x) + P.prof + Math.round(Math.max(0, Math.min(1, (x - 930) / 40)) * (P.placette - P.prof));

/** Cadres de caméra. La rue : le bas de l'image suit la chaussée qui monte, voir `bordCamera`. */
export const RUE: Rect = { x: 0, y: 0, w: 1184, h: P.h }, PLACE: Rect = { x: P.place.x0, y: 0, w: P.place.x1 - P.place.x0, h: P.h };
/** Bas de l'image quand le héros est à cette abscisse. */
export const bordCamera = (x: number) => { const k = Math.max(0, Math.min(1, (x - 120) / 860)); return P.h - 80 * k; };
/** L'image finale : tout le mur, le héros à son pied, le soleil au centre de l'oculus. */
export const CADRE: Vec2 = { x: 1240, y: 0 };

/** Centre du disque en px écran quand cam.x = 0 : réglé pour tomber au milieu de l'oculus dans le cadre final. */
export const SOLEIL_ECRAN = { x: P.oculus.x - CADRE.x + Math.round(CADRE.x * .02), y: P.place.n - P.oculus.z, r: 53 };
export const HORIZON = 134;
const ECLAT = 1.5;
// la ville suit le soleil comme le disque : quand il baisse, elle baisse avec lui
const COUCHES: BackLayer[] = [
  { image: 'art/rooms/arche.sky.png', vitesse: .02, x: 0, y: 0 },
  { image: 'art/rooms/arche.sun_disc.png', vitesse: .02, x: SOLEIL_ECRAN.x - 80, y: SOLEIL_ECRAN.y - 80, sun: ECLAT },
  { image: 'art/rooms/arche.far.png', vitesse: .08, x: 0, y: 0, sun: ECLAT },
  { image: 'art/rooms/arche.mid.png', vitesse: .25, x: 0, y: 0, sun: ECLAT },
];
export const SOLEIL: Vec3 = SOLEIL_DEHORS;

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Bande au nord ou au sud de la chaussée ; sous une volée, le bord suit la pente et non les marches : on glisse sans accrocher. */
const bandes = (): Vec2[][] => {
  const out: Vec2[][] = [], marge = 4, pas = (x0: number, n0: number, x1: number, n1: number, s0: number, s1: number) => { out.push([{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: n1 + marge }, { x: x0, y: n0 + marge }], [{ x: x0, y: s0 - 2 }, { x: x1, y: s1 - 2 }, { x: x1, y: P.h }, { x: x0, y: P.h }]); };
  PALIERS.forEach((p, i) => {
    const q = PALIERS[i + 1]; if (q) { pas(p.x0, p.n, p.x1, p.n, p.n + P.prof, p.n + P.prof); pas(p.x1, p.n, q.x0, q.n, p.n + P.prof, q.n + P.prof); return; }
    // devant l'arche : la chaussée s'élargit, et le mur laisse le passage
    const v = P.passage, a = p.n + P.prof, b = p.n + P.placette; out.push(quad(p.x0, 0, v.x0, p.n + marge), quad(v.x1, 0, p.x1, p.n + marge), quad(v.x0 - 2, 0, v.x1 + 2, p.n - 12), [{ x: p.x0, y: a - 2 }, { x: 970, y: b - 2 }, { x: 970, y: P.h }, { x: p.x0, y: P.h }], quad(970, b - 2, p.x1, P.h));
  });
  return out;
};
const L = P.place;

export const ARCHE: RoomDef = {
  id: 'arche',
  art: { id: 'arche', w: P.w, h: P.h, albedo: 'art/rooms/arche.albedo.png', geo: 'art/rooms/arche.geo.png', mat: 'art/rooms/arche.mat.png', sun: 'art/rooms/arche.sun.png', layers: COUCHES },
  screens: [
    ...MAISONS.map(m => ({ id: m.id, y: m.n, x0: m.x0, x1: m.x1, z0: 0, z1: m.h })),
    // la dernière porte : rien de ce qui entre ne dépasse le montant
    { id: 'm6_seuil', y: P.arche.n, x0: 1104, x1: 1184, z0: 0, z1: 104 },
    { id: 'arche', y: P.arche.n, x0: P.arche.x0, x1: P.arche.x1, z0: 0, z1: P.arche.h },
    { id: 'fresque', y: L.n, x0: L.mur.x0, x1: L.mur.x1, z0: 0, z1: L.mur.h },
  ],
  // les ombres longues sont dans le masque du soleil : aucun occulteur, sinon elles compteraient double
  occluders: [],
  solids: [
    ...bandes(), quad(0, 0, P.ouest, P.h), quad(1184, 0, 1200 + 14, P.h), quad(L.x1 - 14, 0, L.x1, P.h),
    // la place : le mur et les pierres au pied ; deux grands bancs de pierres laissent une allée en entonnoir
    quad(L.x0, 0, L.x1, L.n + 16), quad(L.x0, L.s, L.x1, P.h),
    [{ x: L.x0, y: L.n }, { x: 1330, y: L.n + 16 }, { x: 1372, y: 276 }, { x: 1392, y: 330 }, { x: 1398, y: P.h }, { x: L.x0, y: P.h }],
    [{ x: 1620, y: L.n + 16 }, { x: L.x1, y: L.n }, { x: L.x1, y: P.h }, { x: 1520, y: P.h }, { x: 1530, y: 330 }, { x: 1560, y: 278 }],
  ],
  voids: [],
  ambience: { ambient: [.5, .33, .47], ambientGround: [.4, .27, .43], sunDir: SOLEIL, sunColor: [ECLAT, .82, .38], fog: [.9, .5, .3], fogAmount: .1, shafts: [], echo: 0 },
  // ce que le grand jour rond renvoie sur la chaux, autour de lui
  lights: [{ id: 'lueur', pos: { x: P.oculus.x, y: L.n + 16, z: P.oculus.z }, radius: 210, color: [1, .62, .3], intensity: .62, flicker: .06, castsShadow: false }],
  spawn: { start: { x: 52, y: 374 }, placette: { x: 1000, y: 284 }, passage: { x: 1044, y: 254 }, place: { x: 1458, y: 384 }, fin: { x: 1462, y: 262 } },
  floors: [{ poly: quad(L.x0, L.n, L.x1, P.h), mat: 'dirt' }], motes: 50,
};
