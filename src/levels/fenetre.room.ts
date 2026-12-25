/**
 * LA FENÊTRE. Trois morceaux dans une seule image : la plaine nue, où une même bande d'herbe repasse sans fin ; ce qu'il y avait à la place du soleil ; et, loin derrière, ceux qui marchent.
 * Pays commun aux trois lieux de l'épisode : plaine.ts, à lire d'abord. Le peintre (tools/rooms/fenetre.ts) et le jeu lisent ces cotes.
 */
import type { Rect, RoomDef, Vec2, Vec3 } from '../core/types';
import { air, soleil } from './plaine';

export const LARGE = { w: 1570, h: 1120 };
/** La plaine ; l'axe de la seule ombre ; la bande qui se répète : au nord de `y`, on remarche dessus. */
export const PLAINE: Rect = { x: 0, y: 0, w: 1000, h: 1120 }, AXE = 500, BANDE = { y: 230, by: 420 };
/** L'autre endroit : le même, sans le soleil. `crete` : là où le sol s'arrête, à la même hauteur de l'image. */
export const SOIR = { x: 1010, y: 0, w: 560, h: 300, crete: 118 }, FOULE = { x: 1010, y: 320, w: 560, h: 290, crete: 104 };
/** Le cadre, dressé tout seul : son milieu, son pied, ses hauteurs. */
export const CADRE = { x: SOIR.x + 280, y: SOIR.y + 134, demi: 38, h: 98, appui: 23, haut: 58 };
/** La flamme, exactement là où était le milieu du soleil. */
export const FLAMME: Vec3 = { x: CADRE.x, y: CADRE.y + 3, z: CADRE.appui + 7 };
/** Là où quelqu'un est resté : l'herbe ne s'est jamais tout à fait relevée. */
export const PLACE: Vec2 = { x: CADRE.x - 62, y: CADRE.y + 46 };

// ───────────────────────── LE DESSIN ─────────────────────────
/**
 * Un enfant et son cerf-volant, en points de page (src/ui/page.ts, `ENFANT`) : u depuis l'axe du corps, v depuis les pieds.
 * Il sert deux fois, et c'est la même ombre : immense, sur toute la plaine, où l'on en marche les bords ; et petite, dans l'herbe, devant la feuille.
 */
const P = (x: number, y: number): Vec2 => ({ x: x - 122, y: 200 - y });
const TETE = P(122, 124), MANTEAU = [P(113, 145), P(131, 145), P(144.5, 186), P(99.5, 186)], CHEVEUX = [P(104, 118), P(103, 108), P(100, 100), P(107, 104), P(107, 96), P(114, 101), P(118.5, 92), P(122, 100), P(131, 93), P(131, 102), P(139, 104), P(140, 118)];
const BRAS: readonly (readonly [Vec2, Vec2, number])[] = [[P(111, 150), P(99, 145), 5], [P(99, 145), P(86, 121), 4.6], [P(133, 149), P(147, 172), 5.4], [P(108, 186), P(109, 198), 5], [P(135, 186), P(135, 198), 5]];
export const VOILE = [P(112, 9), P(133, 41), P(86, 83), P(65, 29)] as const, MAIN = P(86, 119);
const FIL = [P(86, 119), P(86.5, 106), P(89, 92), P(94, 70)], QUEUE = [P(86, 83), P(80, 78), P(66, 64), P(48, 61), P(34, 67), P(22, 62)], NOEUDS: readonly Vec2[] = [P(66, 64), P(41, 63), P(24, 63)];
const seg = (p: Vec2, a: Vec2, b: Vec2) => { const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l)); return Math.hypot(p.x - a.x - (b.x - a.x) * t, p.y - a.y - (b.y - a.y) * t); };
const dans = (p: Vec2, q: readonly Vec2[]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i]!, b = q[j]!; if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
const ligne = (p: Vec2, l: readonly Vec2[], w: number) => l.some((a, i) => i > 0 && seg(p, l[i - 1]!, a) < w);
/** `long` : de combien le fil est plus long que sur la page ; `fil` : son épaisseur ; `sans` : le corps n'a pas de fin. Rend ce qu'on touche : 1 le corps, 2 le cerf-volant, 3 le fil et la queue. */
export function enfant(u: number, v: number, o: { long?: number; fil?: number; sans?: boolean } = {}): 0 | 1 | 2 | 3 {
  const p = { x: u, y: v }, e = o.long ?? 0, f = o.fil ?? 1, k = { x: u, y: v - e };
  if (((u - TETE.x) / 18.5) ** 2 + ((v - TETE.y) / 19.5) ** 2 < 1 || dans(p, CHEVEUX) || dans(p, MANTEAU) || (Math.abs(u) < 4 && v > 50 && v < 62) || BRAS.some(([a, b, w]) => (o.sans && a.y < 20 ? false : seg(p, a, b) < w)) || Math.hypot(u - MAIN.x, v - MAIN.y) < 5.4) return 1;
  if (o.sans && v < 15 && Math.abs(u) < 22.5) return 1;
  if (dans(k, VOILE)) return 2;
  const etire = FIL.map(q => ({ x: q.x, y: MAIN.y + (q.y - MAIN.y) * (1 + e / 49) })); if (ligne(p, etire, f) || ligne(k, QUEUE, f) || NOEUDS.some(q => Math.abs(k.x - q.x) < 5 && Math.abs(k.y - q.y) < 1 + Math.abs(k.x - q.x) * .7)) return 3; return 0;
}

// ───────────────────────── LA MÊME, IMMENSE ─────────────────────────
/** points de page -> px ; où tombent ses épaules ; de combien le fil s'allonge */
export const GRAND = { s: 1.5, y: 800, long: 45, demi: 33 };
const sol = (q: Vec2, long = 0): Vec2 => ({ x: AXE + q.x * GRAND.s, y: GRAND.y + (q.y + long - 55) * GRAND.s });
/** le bord du corps : à peine irrégulier, et le même à chaque passage de la bande */
export const bord = (y: number, d: 1 | -1) => GRAND.demi + 1.5 * Math.sin((y / BANDE.by) * Math.PI * 6 + d) + .9 * Math.sin((y / BANDE.by) * Math.PI * 14 + 2 * d);
/** Est-on dans la grande ombre ? */
export const abrite = (x: number, y: number): 0 | 1 | 2 | 3 => (y < GRAND.y ? (x > AXE - bord(y, -1) && x < AXE + bord(y, 1) ? 1 : 0) : enfant((x - AXE) / GRAND.s, 55 + (y - GRAND.y) / GRAND.s, { long: GRAND.long, fil: 1.5, sans: true }));

const quad = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const ys = Array.from({ length: 41 }, (_, i) => i * 20), corps: Vec2[] = [...ys.map(y => ({ x: AXE - bord(y, -1), y })), ...[...ys].reverse().map(y => ({ x: AXE + bord(y, 1), y }))];
const rond = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return sol({ x: TETE.x + 18.5 * Math.cos(a), y: TETE.y + 19.5 * Math.sin(a) }); });
export const OMBRES: Vec2[][] = [corps, rond, VOILE.map(q => sol(q, GRAND.long)), [P(113, 152), P(95, 148), P(80, 122), P(91, 117), P(103, 140), P(113, 143)].map(q => sol(q)), quad(AXE - 14, GRAND.y - 2, AXE + 14, GRAND.y + 14)];
/** Le milieu du cerf-volant : c'est là qu'on arrive. */
export const ARRIVEE: Vec2 = sol(P(99, 42), GRAND.long);

// ───────────────────────── OÙ L'ON MARCHE ─────────────────────────
/** Tête nue, on ne sort pas de l'image ; le soleil arrête bien avant. Sous la cloche, il n'y a plus de bords (fenetre.ts les retire). */
export const BORDS: Vec2[][] = [quad(-20, -40, 246, LARGE.h), quad(754, -40, 1004, LARGE.h), quad(0, LARGE.h - 26, 1000, LARGE.h + 20)];
const S = SOIR, x0 = S.x + 58, x1 = S.x + S.w - 58;
export const FENETRE: RoomDef = {
  id: 'fenetre',
  art: { id: 'fenetre', ...LARGE, albedo: 'art/rooms/fenetre.albedo.png', geo: 'art/rooms/fenetre.geo.png', mat: 'art/rooms/fenetre.mat.png', sun: 'art/rooms/fenetre.sun.png', layers: [
    { image: 'art/rooms/fenetre.ciel.png', vitesse: 0, x: 0, y: 0 }, { image: 'art/rooms/fenetre.soir.png', vitesse: 0, x: 600, y: 0 },
  ] },
  screens: [], occluders: [], voids: [], shades: OMBRES,
  solids: [
    // autour du cadre : la crête, les côtés, le bas ; lui-même est grand et évident
    quad(S.x, -40, S.x + S.w, S.crete + 12), quad(S.x - 6, -40, x0, S.h + 6), quad(x1, -40, S.x + S.w, S.h + 6), quad(S.x, S.h - 30, S.x + S.w, S.h + 10), quad(CADRE.x - CADRE.demi - 4, CADRE.y - 12, CADRE.x + CADRE.demi + 4, CADRE.y + 5),
  ],
  ambience: { ...air(.74), sunDir: { x: 0, y: -.93, z: .36 }, shafts: [], disc: soleil(.74), echo: 0 },
  lights: [],
  spawn: { start: { ...ARRIVEE }, plaine: { x: AXE, y: 560 }, fenetre: { x: CADRE.x + 36, y: CADRE.y + 30 }, page: { x: CADRE.x + 36, y: CADRE.y + 30 }, echo: { x: CADRE.x + 36, y: CADRE.y + 30 } },
  motes: 60, floors: [{ poly: quad(-2e4, -2e4, LARGE.w, 2e4), mat: 'dirt' }],
};

// ───────────────────────── LA MÊME, PETITE ─────────────────────────
/** La feuille devant la flamme, dans l'herbe : l'ombre s'élargit en s'éloignant. Rend ce qui est dessiné au-dessus de ce pixel du sol. */
export const petite = (x: number, y: number): 0 | 1 | 2 | 3 => { const v = (y - CADRE.y - 5) / .54; return v < 0 ? 0 : enfant((x - CADRE.x) / (.44 + v * .0013), v, { fil: 1.1 }); };

// ───────────────────────── CEUX QUI MARCHENT, ET LEUR LAMPE ─────────────────────────
/** D'où vient la lumière sur la foule, tant qu'elle n'a pas bougé. */
export const LAMPE_FOULE: Vec3 = { x: FOULE.x + 280, y: FOULE.y - 90, z: 190 };
/** Où va, au sol, l'ombre d'un point haut de `z` au-dessus de (x, y), pour une lampe en `l`. */
export const porte = (l: Vec3, x: number, y: number, z: number): Vec2 => ({ x: x + (x - l.x) * z / (l.z - z), y: y + (y - l.y) * z / (l.z - z) });
