/**
 * LES DEUX RONDS du treuil. Ce que l'oeil voit, et rien d'autre : une ombre ronde par lampe, et la part de chaque marque qu'elle couvre.
 * Un calcul, pas une lecture d'image : deux ombres se pâlissent l'une l'autre sans cesser de se voir, et l'on ne doit pas perdre pour ça.
 */
import { LUNE } from '../art/models/theatre';
import type { Light, PlacedObject, Vec2 } from '../core/types';
import { COULISSES_GEO as G } from './coulisses.room';

const C = G.crochets;
/** Milieu et rayon, px sur le mur. `id` : la lampe qui la fait. */
export interface Ombre { x: number; z: number; r: number; id: string }
/** Ce qui cloche : trop loin de la taille, une flamme trop haute, ou seulement à côté. */
export type Tort = 'grand' | 'petit' | 'bas' | 'cote';
/**
 * `couvre` : la part du rond couverte à partir de laquelle un oeil dit oui, et celle où il ne le dit plus ; `large` : plus grosse que lui de tant, c'est une autre ombre.
 * `taille` : ce qui se remarque comme trop grand ou trop petit ; `haut` : px, ce qui pend trop bas. `loin` : px au-delà de quoi on n'en sent plus rien.
 */
export const OEIL = { couvre: .64, garde: .5, large: 1.42, taille: 1.16, haut: 6, loin: 46 } as const;
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** L'ombre de la lune de papier par cette lampe ; null : aucune. De trois quarts elle s'amincit, et couvre moins. */
export function ombreRonde(o: PlacedObject, l: Pick<Light, 'id' | 'pos' | 'radius'>, mur: number = G.nord): Ombre | null {
  const a = l.pos.y - o.pos.y, face = Math.abs(Math.cos(o.yaw * Math.PI / 8)); if (o.flip !== 0 || a < 8 || o.pos.y <= mur || face < .3) return null;
  const k = (l.pos.y - mur) / a, x = l.pos.x + (o.pos.x - l.pos.x) * k; if (Math.hypot(l.pos.y - mur, l.pos.x - x) > l.radius * .95) return null;
  return { x, z: l.pos.z + (o.pos.z + LUNE.z - l.pos.z) * k, r: LUNE.r * k * Math.sqrt(face), id: l.id };
}
/** 0..1 : la part du rond `m` que cette ombre couvre. */
export function couvre(o: Ombre, m: Vec2, R: number = C.r): number {
  const d = Math.hypot(o.x - m.x, o.z - m.y), r = o.r; if (d >= R + r) return 0; const p = Math.min(R, r); if (d <= Math.abs(R - r)) return (p / R) ** 2;
  const a = Math.acos(borne((d * d + r * r - R * R) / (2 * d * r), -1)), b = Math.acos(borne((d * d + R * R - r * r) / (2 * d * R), -1));
  return (r * r * (a - Math.sin(2 * a) / 2) + R * R * (b - Math.sin(2 * b) / 2)) / (Math.PI * R * R);
}
/** L'état d'un rond : l'ombre qui lui revient, 0..1 ce qu'il en sent, s'il est couvert, et sinon pourquoi. */
export interface Rond { o: Ombre | null; pres: number; juste: boolean; tort: Tort | null }
/** `etait` : déjà couvert, il s'accroche. `monte` : cette lampe-là peut encore descendre. */
function juger(o: Ombre | null, m: Vec2, etait: boolean, monte: (id: string) => boolean): Rond {
  if (!o) return { o, pres: 0, juste: false, tort: null }; const R = C.r, t = o.r / R, juste = couvre(o, m) >= (etait ? OEIL.garde : OEIL.couvre) && t <= OEIL.large; if (juste) return { o, pres: 1, juste, tort: null };
  const pres = borne(1 - (Math.hypot(o.x - m.x, o.z - m.y) - 6) / OEIL.loin) * borne(1.25 - Math.abs(Math.log(t)) * 1.3);
  return { o, pres, juste, tort: monte(o.id) && m.y - o.z > OEIL.haut ? 'bas' : t > OEIL.taille ? 'grand' : t < 1 / OEIL.taille ? 'petit' : 'cote' };
}
/** À chaque rond son ombre, jamais la même aux deux : l'une ou l'autre lampe, comme cela tombe le mieux. */
export function lireRonds(l: readonly Ombre[], marques: readonly Vec2[], etait: readonly boolean[], monte: (id: string) => boolean): [Rond, Rond] {
  const j = (o: Ombre | undefined, i: number) => juger(o ?? null, marques[i]!, etait[i]!, monte), [a, b] = l, droit: [Rond, Rond] = [j(a, 0), j(b, 1)], croise: [Rond, Rond] = [j(b, 0), j(a, 1)], n = (q: [Rond, Rond]) => q[0].pres + q[1].pres + (q[0].juste ? 1 : 0) + (q[1].juste ? 1 : 0);
  return n(croise) > n(droit) ? croise : droit;
}
