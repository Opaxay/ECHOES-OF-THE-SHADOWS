/**
 * LE GRAND ÉTEIGNOIR. Une seule crête, tout en long ; au sud-ouest, un couloir d'herbe où l'ombre de la masse descend vers nous. Le peintre (tools/rooms/attelage.ts) et le jeu lisent ces cotes.
 * Pays commun à l'épisode (soleil, éventail des ombres, sol) : plaine.ts, à lire d'abord.
 *
 * TOUT SE COMPTE DEPUIS LA MASSE, en tirées de PAS px : 0 au départ, CRANS au bout. Elle ne se repose qu'aux ARRETS ; la file est attachée devant elle et avance du même pas : `masse(cran)`, `homme(cran, i)`.
 * Le soleil est le seul mur : rien d'autre ne barre la plaine.
 */
import type { Occluder, RoomDef, Vec2 } from '../core/types';
import { air, type Foyer, ombre, soleil, versSoleil } from './plaine';

export const LARGE = { w: 2100, h: 800 };
/** La bande où tout se joue, et le couloir par où l'on arrive ; `HAUT_VUE` : la première ligne qu'on voit une fois en haut. */
export const BANDE = { y1: 332, bas: 314, vue: 44 }, COULOIR = { w: 660 };
export const FOYER: Foyer = { x: 1080, y: -1900 };
/** Là où les rails passent la crête, et où l'on sort : une tranchée, deux talus et le ciel entre eux. `l` : demi-largeur où l'on passe ; `creux`, `bord` : le fond et le haut du talus ; `loin` : là où il finit. */
export const PASSAGE = { x: 1896, l: 34, creux: 15, bord: 25, loin: 74 };
const talus = (d: number) => { const p = PASSAGE, u = (a: number, b: number) => { const k = Math.max(0, Math.min(1, (d - a) / (b - a))); return k * k * (3 - 2 * k); }; return 11 - 25 * u(p.creux, p.bord) + 14 * u(p.bord + 6, p.loin); };
/** La ligne où le sol s'arrête, au pixel. */
export const crete = (x: number) => Math.round(170 + 3.6 * Math.sin(x * .0086 + 2.1) + 2.2 * Math.sin(x * .027 + .6) + 1.1 * Math.sin(x * .071) + (Math.abs(x - PASSAGE.x) < PASSAGE.loin ? talus(Math.abs(x - PASSAGE.x)) : 0));
/** La grosseur du soleil, le long de la marche (voir plaine.ts). */
export const grosseur = (x: number) => .46 + .24 * Math.max(0, Math.min(1, (x - 240) / 1600));

// ───────────────────────── LA MASSE ─────────────────────────
/** px par tirée ; la dernière ; celle où l'aiguille l'arrête tant qu'elle est de travers. */
export const PAS = 56, CRANS = 7, BUTE = 3;
/** Où un coup de cloche la mène : 1, 2, 1 puis 3 tirées d'affilée. Chaque arrêt demande autre chose (attelage.gardes.ts), et le dernier pas est le plus grand. */
export const ARRETS: readonly number[] = [0, 1, BUTE, 4, CRANS];
export const suivant = (cran: number) => ARRETS.find(a => a > cran) ?? CRANS;
/** Une partie gardée quand elle s'arrêtait partout, ou abîmée : l'arrêt juste avant ; jamais au-delà de l'aiguille si elle est de travers. */
export const arret = (cran: number, droite: boolean) => { const c = Math.min(Number.isFinite(cran) ? cran : 0, droite ? CRANS : BUTE); return [...ARRETS].reverse().find(a => a <= c) ?? 0; };
export const RAIL = { nord: 188, sud: 206 };
/** Le bord avant de sa lèvre touche presque le sol, juste devant le rail sud. */
export const masse = (cran: number): Vec2 => ({ x: 330 + PAS * cran, y: 209 });
/** Demi-largeur du bronze à la hauteur z (0 = le chariot, 15 = la lèvre), et de quoi la dessiner. */
export const MASSE = { h: 226, levre: 15, dome: 203, r: 100, creux: 23 };
const COURBE = [[15, 100], [20, 99], [27, 92], [40, 83], [60, 76], [90, 71], [125, 66], [150, 60], [168, 52], [182, 41], [193, 28], [200, 16], [203, 9]] as const;
export function galbe(z: number): number {
  if (z < 0 || z > MASSE.h) return 0; if (z < MASSE.levre) return 86; if (z > MASSE.dome) return Math.abs(z - 213) < 10 ? 15 : 9;
  for (let i = 1; i < COURBE.length; i++) { const a = COURBE[i - 1]!, b = COURBE[i]!; if (z <= b[0]) return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); } return 9;
}
/** Ce qui fait son ombre : des tranches, plus fines là où elle tourne. Autour de (0, 0) = `masse(cran)`. */
export const TRANCHES: readonly Occluder[] = [0, 15, 20, 24, 28, 33, 39, 47, 58, 74, 98, 126, 148, 163, 174, 183, 190, 196, 203].map((z0, i, l) => { const z1 = l[i + 1] ?? MASSE.h, r = i ? Math.round(galbe((z0 + z1) / 2)) : MASSE.r; return { kind: 'box', x0: -r, x1: r, y0: -4, y1: -1, z0, z1 }; });
/** Demi-largeur sûre de son ombre, là où l'on marche (0 à 130 px au sud). */
export const ABRI = 70;

// ───────────────────────── LA FILE ─────────────────────────
/** Deux de front, en quinconce : 0, 2, 4... au sud du rail, 1, 3, 5... au nord. Le dernier rang est le 0. Le tout premier rang (après `sures`) n'est là que si on ne les a pas trompés. */
export const FILE = { n: 34, sures: 32, corde: 366, ecart: 44, sud: 214, nord: 190, h: 64, demi: 15 };
export const homme = (cran: number, i: number): Vec2 => ({ x: masse(cran).x + FILE.corde + (i >> 1) * FILE.ecart + (i & 1 ? FILE.ecart / 2 : 0), y: i & 1 ? FILE.nord : FILE.sud });
export const queue = (cran: number) => homme(cran, 0).x;
/** La place vide, au premier rang, à la hauteur d'un garçon. */
export const petit = (cran: number): Vec2 => ({ x: homme(cran, FILE.n - 2).x + 38, y: 204 });
/** L'ombre de la file, d'un seul tenant ; `dx` : ce que la masse a parcouru, `n` : combien ils sont. */
export const ombreFile = (dx = 0, n = FILE.sures): Occluder & { kind: 'box' } => ({ kind: 'box', x0: queue(0) - FILE.demi + dx, x1: homme(0, n - 1).x + FILE.demi - 2 + dx, y0: FILE.nord - 4, y1: FILE.sud, z0: 0, z1: FILE.h - 6 });

// ───────────────────────── CE QUI NE BOUGE PAS ─────────────────────────
/** L'aiguille, la tringle qui la commande, le levier, et la voie qui ne mène nulle part. */
export const AIGUILLE = { x: masse(BUTE).x + 118, levier: { x: 884, y: 246 }, tringle: 238 };
/** La voie morte : elle descend vers nous et s'arrête contre un butoir. */
export const voieMorte = (x: number): number | null => { const u = (x - AIGUILLE.x) / 200; return u < 0 || u > 1 ? null : RAIL.sud + 112 * u * u * (1.45 - .45 * u); };
export const BUTOIR: Vec2 = { x: AIGUILLE.x + 206, y: 322 };
/** Un grand mât de voie, derrière la file : quelqu'un aime s'y percher. */
export const MAT = { x: 1002, y: 181, h: 112 };
/** Au dernier arrêt, l'un d'eux va et vient en travers du chemin, bien avant celui qui est tombé : quand il est d'un côté, on passe de l'autre. */
export const POSTE = { x: 1560, haut: 236, bas: 292 };
/** Les ombres des deux talus, de part et d'autre du passage : deux langues d'herbe verte, là où tout est mort, et entre elles un chemin de lumière. */
export const TALUS: Vec2[][] = [ombre(FOYER, PASSAGE.x - 46, 182, 23, [[0, 25, 25], [.55, 22, 24], [1, 3, 20]]), ombre(FOYER, PASSAGE.x + 46, 182, 23, [[0, 25, 25], [.55, 24, 22], [1, 20, 3]])];
/** Les rails : tout droit jusqu'à `TOURNE`, puis ils tournent le dos à la file et s'en vont par la tranchée. `u` 0..1 : le long du virage ; rend le rail nord et le rail sud. */
export const TOURNE = PASSAGE.x - 92;
export const virage = (u: number): readonly [Vec2, Vec2] => { const q = (a: Vec2, b: Vec2, c: Vec2): Vec2 => { const v = 1 - u; return { x: v * v * a.x + 2 * u * v * b.x + u * u * c.x, y: v * v * a.y + 2 * u * v * b.y + u * u * c.y }; }, x = PASSAGE.x; return [q({ x: TOURNE, y: RAIL.nord }, { x: x - 14, y: RAIL.nord }, { x: x - 5, y: 172 }), q({ x: TOURNE, y: RAIL.sud }, { x: x + 4, y: RAIL.sud }, { x: x + 6, y: 172 })]; };
/** Celui qui est tombé, sous l'ombre du dernier arrêt : la tête à l'est, la main tendue. La traverse où l'on frappe ; sa cloche, là où elle a roulé, et là où elle revient ; sa longe, du rail à son dos : on marche dessus pour passer. */
export const VIEUX = { x: 1722, y: 288 }, TRAVERSE = { x: 1782, y: 271, l: 26 }, CLOCHE = { de: { x: 1848, y: 309 }, a: { x: 1794, y: 307 }, tour: 81 };
export const LONGE: readonly Vec2[] = [{ x: 1690, y: 214 }, { x: 1692, y: 224 }, { x: 1700, y: 235 }, { x: 1713, y: 244 }, { x: 1721, y: 254 }, { x: 1722, y: 262 }, { x: 1729, y: 268 }, { x: 1730, y: 272 }];
/** Où l'on se tient à son chevet. */
export const CHEVET = { x: 1776, y: 292, r: 50 };

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const bandeau = (x0: number, x1: number, bas: (x: number) => number): Vec2[] => { const l: Vec2[] = [{ x: x1, y: -30 }, { x: x0, y: -30 }]; for (let x = x0; x < x1; x += 12) l.push({ x, y: bas(x) }); l.push({ x: x1, y: bas(x1) }); return l; };
/** On ne monte pas sur la voie : le bronze, les chaînes et la file y sont. Au bout, on peut. */
const lisiere = (x: number) => x > PASSAGE.x - 88 ? Math.max(crete(x) + 7, 214 - (x - PASSAGE.x + 88) * .9) : 217;
/** Celui qui est tombé, au sol : un fuseau sans angle. On passe au-dessus de sa tête comme sous lui ; sa main tendue s'enjambe, et le bois aussi. */
export const CORPS = { x0: VIEUX.x - 40, x1: VIEUX.x + 32, y: VIEUX.y - 5, h: 4 };
const couche = (x0: number, x1: number, y: number, h: number): Vec2[] => { const c = (x1 - x0) / 4; return [{ x: x0, y }, { x: x0 + c, y: y - h }, { x: x1 - c, y: y - h }, { x: x1, y }, { x: x1 - c, y: y + h }, { x: x0 + c, y: y + h }]; };

export const ATTELAGE: RoomDef = {
  id: 'attelage',
  art: { id: 'attelage', ...LARGE, albedo: 'art/rooms/attelage.albedo.png', geo: 'art/rooms/attelage.geo.png', mat: 'art/rooms/attelage.mat.png', sun: 'art/rooms/attelage.sun.png', layers: [
    { image: 'art/rooms/attelage.ciel.png', vitesse: 0, x: 0, y: 0 }, { image: 'art/rooms/attelage.loin.png', vitesse: .05, x: 0, y: 0 }, { image: 'art/rooms/attelage.rang.png', vitesse: .5, x: 0, y: 0 },
  ] },
  screens: [], occluders: [], voids: [],
  solids: [
    bandeau(0, PASSAGE.x - PASSAGE.l, lisiere), bandeau(PASSAGE.x + PASSAGE.l, LARGE.w, x => crete(x) + 7), quad(PASSAGE.x - PASSAGE.l, -30, PASSAGE.x + PASSAGE.l, crete(PASSAGE.x) - 10),
    quad(-14, -30, 10, LARGE.h + 14), quad(LARGE.w - 10, -30, LARGE.w + 14, BANDE.y1), quad(COULOIR.w - 16, BANDE.bas, LARGE.w + 14, BANDE.y1 + 14), quad(COULOIR.w - 16, BANDE.bas, COULOIR.w + 4, LARGE.h), quad(-14, LARGE.h - 8, COULOIR.w, LARGE.h + 14),
    couche(CORPS.x0, CORPS.x1, CORPS.y, CORPS.h),
  ],
  shades: TALUS,
  ambience: { ...air(.46), sunDir: versSoleil(FOYER, { x: 150, y: 690 }), shafts: [], disc: soleil(.46), echo: 0 },
  lights: [],
  spawn: { start: { x: 154, y: 676 }, masse: { x: 310, y: 266 }, file: { x: 890, y: 276 }, tete: { x: 1650, y: 292 } }, // les trois derniers suivent la masse : attelage.ts
  frames: [
    { id: 'bande', rect: { x: 0, y: 0, w: LARGE.w, h: 330 }, bounds: { x: 0, y: BANDE.vue, w: LARGE.w, h: 280 }, seconds: 2.6 },
    { id: 'couloir', rect: { x: 0, y: 330, w: COULOIR.w, h: LARGE.h - 330 }, bounds: { x: 0, y: BANDE.vue, w: COULOIR.w, h: LARGE.h - BANDE.vue }, seconds: 2.6 },
  ],
  guet: { x: MAT.x + 10, y: MAT.y, z: MAT.h - 6 }, motes: 70, floors: [{ poly: quad(0, 0, LARGE.w, LARGE.h), mat: 'dirt' }, { poly: quad(TRAVERSE.x - TRAVERSE.l, TRAVERSE.y - 12, TRAVERSE.x + TRAVERSE.l, TRAVERSE.y), mat: 'wood' }],
};
