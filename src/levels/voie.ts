/**
 * LA VOIE LIBRE. Quand une scène déplace quelqu'un à la place du joueur ou du coeur, plus rien ne l'arrête : un trait tout droit traverse un mur. Donc aucun lieu n'écrit une position au jugé, il la demande ici.
 * Une seule règle, pour le héros, les géants, leurs bras et leur prise : entre deux points, il n'y a pas de mur, ou bien on en fait le tour, ou bien on s'arrête devant.
 * Les murs sont les `solids` du lieu tels qu'ils sont à cet instant : une porte qui s'ouvre ou un chariot qui roule compte tout de suite.
 */
import type { Vec2 } from '../core/types';
import { inPoly, polyDist, segCrossesPoly } from '../world/geom';
import { Nav } from '../world/nav';
import type { Script, World } from './api';

/** Rayons, px : ce qu'il faut de place à chacun. Celui des géants est celui que leur donne le coeur (K.body, src/world/watcher.ts). */
export const CORPS = { heros: 6, geant: 11 } as const;
const PAS = 1 / 60, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Y a-t-il la place de s'y tenir ? */
export const libre = (w: World, at: Vec2, r: number) => at.x > 0 && at.y > 0 && at.x < w.room.art.w && at.y < w.room.art.h && w.room.solids.every(s => polyDist(s, at.x, at.y) >= r) && !w.room.voids.some(s => inPoly(s, at.x, at.y));
/**
 * Un trait de `a` à `b` ne coupe aucun mur : l'un peut toucher l'autre. Avec `r`, un corps de ce rayon y passe entier.
 * Le meuble où se trouve déjà `a` ne compte pas : on sort d'un lit.
 */
export function droite(w: World, a: Vec2, b: Vec2, r = 0): boolean {
  const murs = w.room.solids.filter(s => !inPoly(s, a.x, a.y)); if (murs.some(s => segCrossesPoly(a, b, s))) return false; if (!r) return true;
  // au départ on frôle peut-être déjà un mur, et c'est permis : on ne doit pas s'en approcher plus
  const n = Math.max(1, Math.ceil(loin(a, b) / 3)), pres = murs.map(s => Math.min(r, polyDist(s, a.x, a.y)) - .01); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; if (murs.some((s, j) => polyDist(s, x, y) < pres[j]!)) return false; } return true;
}
/** Jusqu'où l'on va de `a` vers `b` avant de buter : `b`, ou le dernier point où il y a la place. */
export function jusque(w: World, a: Vec2, b: Vec2, r: number): Vec2 { const d = loin(a, b), n = Math.max(1, Math.ceil(d / 2)), en = (i: number) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }); for (let i = n; i > 0; i--) if (droite(w, a, en(i), r)) return en(i); return { ...a }; }

const ecartTrait = (q: Vec2, a: Vec2, b: Vec2) => { const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return loin(q, { x: a.x + dx * k, y: a.y + dy * k }); };
/** Les murs bougent : la carte se refait quand ils ont changé, pas à chaque question. */
const cartes = new WeakMap<object, Map<number, { quand: number; nav: Nav }>>();
function carte(w: World, r: number): Nav {
  const { solids, voids, art } = w.room; let quand = solids.length; for (const s of solids) for (const q of s) quand = (quand * 31 + q.x * 7 + q.y * 13) % 1e9; let l = cartes.get(w.room); if (!l) cartes.set(w.room, l = new Map()); const c = l.get(r); if (c?.quand === quand) return c.nav;
  const nav = new Nav({ w: art.w, h: art.h, solids, voids, r, voidCost: Infinity }); l.set(r, { quand, nav }); return nav;
}
/** Le chemin de `a` à `b`, coins contournés, arrivée comprise ; null s'il n'y en a pas, ou s'il est plus long que `max` px. */
export function chemin(w: World, a: Vec2, b: Vec2, r: number, max = Infinity, /** ce qu'il faut contourner en plus des murs */ autour: readonly { x: number; y: number; r: number }[] = [], /** refaire la carte autour d'eux coûte deux images : `false`, on s'en passe */ detour = true): Vec2[] | null {
  if (!libre(w, b, r)) return null; const { solids, voids, art } = w.room, net = droite(w, a, b, r) && autour.every(o => ecartTrait(o, a, b) > o.r), clair = (l: Vec2[] | null) => { let de = a; return !!l?.length && l.every(q => { const k = autour.every(o => ecartTrait(o, de, q) > o.r); de = q; return k; }); };
  let l = net ? [{ ...b }] : carte(w, r).path(a, b); if (!net && !clair(l)) { if (!l?.length || !detour) return null; l = new Nav({ w: art.w, h: art.h, solids, voids, r, voidCost: Infinity, circles: autour }).path(a, b); } if (!l?.length) return null; l[l.length - 1] = { ...b };
  let d = 0, de = a; for (const q of l) { if (l.length > 1 && !droite(w, de, q)) return null; d += loin(de, q); de = q; } return d <= max ? l : null;
}
export const longueur = (a: Vec2, l: readonly Vec2[]) => { let d = 0, de = a; for (const q of l) { d += loin(de, q); de = q; } return d; };
/** s : le coeur repousse des murs celui qu'on mène ; passé ce temps sans gagner un pixel, ce point-là est à lui, on vise le suivant. */
const BUTE = .2;
/**
 * Mène quelqu'un (le héros, un géant) le long de ce chemin, à `allure` px/s ; `f` : à chaque pas, le cap (rad). Sa position est relue à chaque pas : le coeur la remplace.
 * Un point trop près d'un coin ne s'atteint jamais : il marchait sur place, sans fin, tenu par la scène. Il renonce à ce point et continue : un chemin suivi finit toujours.
 */
export function* suivre(o: { pos: Vec2 }, l: readonly Vec2[], allure: number, f?: (cap: number) => void): Script {
  for (const q of l) { let pres = Infinity, bute = 0; for (let d = loin(o.pos, q); d > .01 && bute < BUTE; d = loin(o.pos, q)) { if (d < pres - .05) { pres = d; bute = 0; } else bute += PAS; const { pos } = o, k = Math.min(1, allure * PAS / d); f?.(Math.atan2(q.y - pos.y, q.x - pos.x)); pos.x += (q.x - pos.x) * k; pos.y += (q.y - pos.y) * k; yield 0; } }
}
