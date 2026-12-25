/**
 * LA ROUTE. Quatre plis de la même plaine, rangés côte à côte dans une seule image ; on passe de l'un à l'autre en franchissant la crête. Le peintre (tools/rooms/route.ts) et le jeu lisent ces cotes.
 * Pays commun aux trois lieux de l'épisode (soleil, éventail des ombres, sol, gens) : plaine.ts, à lire d'abord.
 */
import type { PuppetKind, Rect, RoomDef, Vec2 } from '../core/types';
import type { Charge } from './plaine.corps';
import { air, couche, type Foyer, ombre, soleil, versSoleil } from './plaine';

/** Un pli : son cadre dans l'image, l'axe de ses ombres, l'endroit où l'on passe la crête, la grosseur du soleil. */
export interface Pli extends Rect { id: string; axe: number; loin: number; passe: number; /** demi-largeur du passage dans la crête */ large: number; k: number; graine: number }
const CRETE = 126;
export const PLIS = [
  { id: 'start', x: 0, y: 0, w: 760, h: 452, axe: 380, loin: 420, passe: 608, large: 24, k: .16, graine: 1 },
  { id: 'faille', x: 780, y: 0, w: 640, h: 330, axe: 320, loin: 420, passe: 398, large: 24, k: .26, graine: 2 },
  { id: 'arbre', x: 0, y: 470, w: 700, h: 356, axe: 350, loin: 420, passe: 252, large: 24, k: .34, graine: 3 },
  { id: 'champ', x: 720, y: 480, w: 1000, h: 316, axe: 762, loin: 800, passe: 762, large: 50, k: .43, graine: 4 },
] as const satisfies readonly Pli[];
export type PliId = typeof PLIS[number]['id'];
export const pli = (id: PliId) => PLIS.find(p => p.id === id)!;
/** La ligne où le sol s'arrête, au pixel, en coordonnées du monde. */
export const crete = (p: Pli, x: number) => { const u = x - p.x; return Math.round(p.y + CRETE + 4.5 * Math.sin(u * .0105 + p.graine * 1.7) + 2.4 * Math.sin(u * .031 + p.graine)); };
export const foyer = (p: Pli): Foyer => ({ x: p.x + p.axe, y: p.y + CRETE - p.loin });
export const LARGE = { w: 1720, h: 826 };

// ───────────────────────── CE QUI FAIT DE L'OMBRE ─────────────────────────
/** Demi-largeurs d'une silhouette, du pied à la tête (voir `ombre`) ; `n` : combien de fois sa hauteur de référence. */
type Profil = readonly (readonly [number, number, number])[];
const boite = (g: number, d = g): Profil => [[0, g, d], [1, g, d]], HOMME: Profil = [[0, 6, 6], [.45, 7, 7], [.52, 10, 10], [.78, 10, 10], [.84, 5, 5], [1, 5, 5]], ROBE: Profil = [[0, 9, 9], [.4, 8, 8], [.8, 9, 9], [1, 6, 6]], GROS: Profil = [[0, 8, 8], [.45, 12, 12], [.6, 17, 17], [.8, 12, 12], [1, 6, 6]], PETIT: Profil = [[0, 5, 5], [.6, 8, 8], [1, 5, 5]];

/** Quelqu'un de la foule, peint une fois pour toutes. `f` : forme de `voisin` debout, ou un autre personnage. */
export interface Passant { pli: PliId; x: number; y: number; kind: PuppetKind; f: number; anim: string; t: number; s: number; face: 1 | -1; /** hauteur et largeur, pour l'abri */ h: number; profil: Profil; charge?: Charge }
const FORMES: Record<number, { h: number; p: Profil }> = { 10: { h: 60, p: ROBE }, 11: { h: 64, p: HOMME }, 12: { h: 38, p: PETIT }, 13: { h: 65, p: HOMME }, 14: { h: 57, p: ROBE }, 15: { h: 44, p: [[0, 10, 9], [.6, 14, 12], [1, 3, 9]] }, 16: { h: 62, p: GROS }, 17: { h: 66, p: ROBE }, 18: { h: 59, p: HOMME }, 19: { h: 61, p: HOMME } };
const un = (pli: PliId, x: number, y: number, f: number, face: 1 | -1 = 1, charge?: Charge, s = 1): Passant => ({ pli, x, y, kind: 'voisin', f, anim: 'ecoute', t: 0, s: 1.25 * s, face, ...(charge && { charge }), h: FORMES[f]!.h * s, profil: FORMES[f]!.p.map(([k, g, d]) => [k, (face > 0 ? g : d) * s, (face > 0 ? d : g) * s] as const) });
export const PASSANTS: readonly Passant[] = [
  // premier pli : deux qui s'attendent, puis un groupe serré près de la crête ; les autres s'en vont déjà
  un('start', 262, 330, 16, 1, 'matelas'), un('start', 289, 337, 10, -1),
  un('start', 640, 164, 13, 1, 'ballot'), un('start', 663, 170, 17), un('start', 684, 163, 11, -1, 'valise'), un('start', 702, 174, 12), un('start', 724, 166, 14, 1),
  un('start', 74, 152, 18), un('start', 112, 160, 10, 1, 'cage'), un('start', 206, 148, 15), un('start', 332, 146, 19, 1, 'baton'), un('start', 470, 150, 11, -1, 'chaise'), un('start', 498, 156, 12, 1),
  // la faille : ceux qui l'ont passée
  un('faille', 434, 152, 13, 1, 'ballot'), un('faille', 462, 160, 14, -1), un('faille', 560, 166, 16, 1), un('faille', 590, 156, 10, 1, 'valise'), un('faille', 96, 152, 17, -1), un('faille', 58, 160, 12, 1, 'cage'),
  // l'arbre : deux qui n'ont pas pu passer, et les autres, de l'autre côté
  un('arbre', 194, 324, 13, 1, 'chaise'), un('arbre', 220, 331, 10, -1), un('arbre', 170, 146, 17, 1), un('arbre', 214, 148, 10, 1), un('arbre', 566, 146, 11, -1, 'baton'), un('arbre', 592, 152, 15), un('arbre', 648, 148, 18, -1),
  // le champ nu : trois retardataires, plus personne, et ceux qui se serrent au passage
  un('champ', 118, 240, 10, 1, 'ballot'), un('champ', 147, 250, 17, 1), un('champ', 80, 247, 12),
  un('champ', 698, 144, 10, -1, 'cage'), un('champ', 676, 149, 11, 1), un('champ', 826, 145, 13, 1, 'ballot'), un('champ', 850, 150, 17, -1), un('champ', 874, 144, 16, 1), un('champ', 898, 152, 12, 1), un('champ', 918, 145, 14, 1),
];
/** Les grandes choses, peintes elles aussi. */
export const CHOSES_AU_SOL = [
  { id: 'charrette', pli: 'start', x: 150, y: 338, h: 62, g: 44, d: 44 },
  { id: 'borne', pli: 'start', x: 404, y: 302, h: 46, g: 15, d: 15 },
  { id: 'tente', pli: 'start', x: 556, y: 262, h: 66, g: 42, d: 42 },
  { id: 'malles', pli: 'faille', x: 96, y: 281, h: 52, g: 28, d: 28 },
  { id: 'roue', pli: 'arbre', x: 82, y: 322, h: 56, g: 27, d: 27 },
  { id: 'tronc', pli: 'arbre', x: 350, y: 170, h: 118, g: 9, d: 9 },
] as const satisfies readonly { id: string; pli: PliId; x: number; y: number; h: number; g: number; d: number }[];
export const chose = (id: typeof CHOSES_AU_SOL[number]['id']) => { const c = CHOSES_AU_SOL.find(q => q.id === id)!, p = pli(c.pli); return { ...c, x: c.x + p.x, y: c.y + p.y }; };

// ───────────────────────── CEUX QU'ON APPELLE ─────────────────────────
const la = (id: PliId, x: number, y: number): Vec2 => { const p = pli(id); return { x: p.x + x, y: p.y + y }; };
export const VIVANTS = {
  lampe1: { ...la('faille', 356, 178), f: 11 }, banc1: { ...la('faille', 284, 174), f: 13 },
  lampe2: { ...la('arbre', 462, 150), f: 19 },
  bancs: [{ ...la('arbre', 304, 150), f: 14 }, { ...la('arbre', 327, 146), f: 13 }, { ...la('arbre', 351, 149), f: 16 }, { ...la('arbre', 375, 145), f: 10 }, { ...la('arbre', 399, 150), f: 18 }],
  geant: la('champ', 276, 216),
  portes: [-34, 0, 34].map((u, i) => ({ ...la('champ', 762 + u, 141), f: [13, 16, 11][i]! })),
} as const;
/** Au troisième pli, tout le monde est un peu plus petit : leurs ombres s'arrêtent avant l'autre rive. */
export const TAILLE = .86;
/** Les battants portés sur le dos : largeur, hauteur, et à combien du sol ils pendent. Entre deux, un doigt de lumière. */
export const BATTANT = [{ w: 31, h: 51, z: 5 }, { w: 33, h: 54, z: 3 }, { w: 30, h: 49, z: 7 }] as const;

// ───────────────────────── LES FAILLES ─────────────────────────
/** Le bord nord et le bord sud d'une rivière de brume, à cet x local. null : il n'y en a pas. */
export function rives(p: Pli, x: number): { n: number; s: number } | null {
  const u = x - p.x, r = (a: number, b: number) => 3 * Math.sin(u * .043 + p.graine) + 2 * Math.sin(u * .11 + p.graine * 2) * a + b;
  if (p.id === 'faille') return { n: Math.round(p.y + r(1, 200)), s: Math.round(p.y + r(-1, 262)) };
  // bien plus large : l'ombre d'un homme n'y suffit pas. À l'est, la rive sud s'est effondrée
  if (p.id === 'arbre') { const e = Math.max(0, u - 404); return { n: Math.round(p.y + r(1, 184)), s: Math.round(p.y + r(-1, 308) + e * e * .05) }; }
  return null;
}

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** Une bande sous une courbe, en polygone. */
const bande = (p: Pli, x0: number, x1: number, haut: (x: number) => number, bas: (x: number) => number): Vec2[] => { const l: number[] = []; for (let x = x0; x < x1; x += 10) l.push(x); l.push(x1); return [...l.map(x => ({ x, y: haut(x) })), ...l.reverse().map(x => ({ x, y: bas(x) }))]; };
const solides: Vec2[][] = [], vides: Vec2[][] = [];
for (const p of PLIS) {
  const x0 = p.x, x1 = p.x + p.w, a = p.x + p.passe, l = p.large, haut = () => p.y - 30, bas = (x: number) => crete(p, x) + 7;
  solides.push(bande(p, x0, a - l, haut, bas), bande(p, a + l, x1, haut, bas), quad(a - l, p.y - 30, a + l, crete(p, a) - 8), quad(x0 - 14, p.y - 30, x0 + 12, p.y + p.h + 14), quad(x1 - 12, p.y - 30, x1 + 14, p.y + p.h + 14), quad(x0 - 14, p.y + p.h - 5, x1 + 14, p.y + p.h + 14));
  if (rives(p, x0)) vides.push(bande(p, x0, x1, x => rives(p, x)!.n, x => Math.min(p.y + p.h, rives(p, x)!.s)));
}
// ce qui bloque est grand : les grandes choses et les gens, chacun par ses pieds
for (const { id } of CHOSES_AU_SOL) { const c = chose(id), e = id === 'tronc' ? 9 : 14; solides.push(quad(c.x - c.g + 3, c.y - e, c.x + c.d - 3, c.y + 1)); }
for (const q of PASSANTS) { const p = la(q.pli, q.x, q.y), r = q.f === 16 ? 9 : 7; solides.push(quad(p.x - r, p.y - 6, p.x + r, p.y + 1)); }

/** Les ombres peintes : ce que le peintre pose dans le masque, ce que le jeu lit comme abri. */
export const OMBRES: Vec2[][] = [
  ...CHOSES_AU_SOL.map(({ id }) => { const c = chose(id), f = foyer(pli(c.pli)); return ombre(f, c.x, c.y, c.h, id === 'tronc' ? [[0, 9, 9], [.12, 7, 7], [.6, 7, 7], [1, 1, 1]] : boite(c.g, c.d)); }),
  ...PASSANTS.map(q => { const p = la(q.pli, q.x, q.y); return ombre(foyer(pli(q.pli)), p.x, p.y, q.h, q.profil); }),
];
export { HOMME, ROBE, GROS, boite };

const P0 = PLIS[0];
export const ROUTE: RoomDef = {
  id: 'route',
  art: { id: 'route', ...LARGE, albedo: 'art/rooms/route.albedo.png', geo: 'art/rooms/route.geo.png', mat: 'art/rooms/route.mat.png', sun: 'art/rooms/route.sun.png', layers: [
    // un ciel et un lointain par pli, côte à côte ; `route.ts` fait glisser les images pour montrer les bons
    { image: 'art/rooms/route.ciel.png', vitesse: 0, x: 0, y: 0 }, { image: 'art/rooms/route.loin.png', vitesse: .08, x: 0, y: 0 }, { image: 'art/rooms/route.pres.png', vitesse: .3, x: 0, y: 0 },
  ] },
  screens: [], occluders: [], solids: solides, voids: vides, shades: OMBRES,
  ambience: { ...air(P0.k), sunDir: versSoleil(foyer(P0), { x: 118, y: 420 }), shafts: [], disc: soleil(P0.k), echo: 0 },
  lights: [],
  spawn: { start: la('start', 118, 424), faille: la('faille', 86, 306), arbre: la('arbre', 74, 338), champ: la('champ', 81, 292), portes: la('champ', 762, 214) },
  guet: { ...la('arbre', 380, 171), z: 98 }, motes: 70, floors: [{ poly: quad(0, 0, LARGE.w, LARGE.h), mat: 'dirt' }],
};
export { couche };
