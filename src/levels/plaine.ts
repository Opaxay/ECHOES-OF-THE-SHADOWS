/**
 * LA PLAINE : ce que les trois lieux de l'épisode ont en commun, pour qu'ils soient un seul pays. À lire avant de peindre `route`, `attelage` ou `fenetre`.
 *
 * LE SOLEIL. `soleil(k)` le pose dans `ambience.disc` : fixe à l'ÉCRAN, jamais dans le décor. k monte tout le long : route .16 -> .43, attelage .46 -> .70, fenetre .72 -> 1.
 *   La crête (là où le sol s'arrête et où le ciel commence) se tient vers sy = 100 à 126 : le bas du disque est toujours mordu par une crête ou un lointain, sinon il flotte.
 * SES OMBRES. Un vrai soleil ferait des ombres parallèles ; celles-ci S'OUVRENT EN ÉVENTAIL, parce que c'est une petite lampe tout près. `foyer` : le point du sol d'où elles partent, bien au nord de la crête.
 *   `couche(f, x, y, h)` dit où va l'ombre d'une chose haute de h ; `versSoleil(f, at)` donne le `sunDir` à écrire à chaque image, pour que la nôtre suive le même éventail.
 *   Ce que le peintre pose dans le masque `sun` et ce que `World.shade` lit viennent du même polygone (`RoomDef.shades`).
 * LE SOL. Mille ans de la même lumière : au soleil l'herbe est morte, blanche, couchée loin de la lampe ; dans chaque ombre elle est restée verte, avec des fleurs. Le contraste est dans l'ALBÉDO autant que dans la lumière :
 *   on doit lire abri / danger en une seconde, sans couleur aussi. Quand une ombre s'en va, le vert reste à nu au soleil : cela se voit, et c'est voulu.
 * LES GENS. Des silhouettes noires, sans dos ni visage. Celui qu'on peut appeler porte UNE chose en couleur ; personne d'autre n'en porte. Retourné, il a des yeux. (Corps : plaine.corps.ts)
 */
import type { Ambience, RGB, Vec2, Vec3 } from '../core/types';
import type { Script, World } from './api';

/** Largeur de l'ombre pour une hauteur de 1 : sin / cos de la hauteur du soleil (sunDir.z = .36). */
export const HAUT = .36, ALLONGE = 2.58;
export const soleil = (k: number): NonNullable<Ambience['disc']> => ({ x: 240, y: 92 - 10 * k, r: 40 + 240 * k * k, spot: k, horizon: 270 });
/** L'air de l'épisode ; `k` comme pour le soleil : tout blanchit, l'ombre reste froide. */
export const air = (k: number): Pick<Ambience, 'ambient' | 'ambientGround' | 'sunColor' | 'fog' | 'fogAmount'> => ({ ambient: [.44, .36, .60], ambientGround: [.34, .28, .52], sunColor: [1.5 + .3 * k, .92 + .34 * k, .46 + .42 * k] as RGB, fog: [.96, .62, .36], fogAmount: .10 + .06 * k });

export interface Foyer { x: number; y: number }
/** De combien l'ombre d'une chose haute de `h`, posée en (x, y), s'étend : (dx, dy) depuis son pied. */
export const couche = (f: Foyer, x: number, y: number, h: number): Vec2 => ({ x: h * ALLONGE * (x - f.x) / (y - f.y), y: h * ALLONGE });
export const versSoleil = (f: Foyer, at: Vec2): Vec3 => ({ x: -.93 * (at.x - f.x) / (at.y - f.y), y: -.93, z: HAUT });
/** Ombre d'une chose debout : `profil` = demi-largeurs [hauteur 0..1, gauche, droite] du pied à la tête. */
export function ombre(f: Foyer, x: number, y: number, h: number, profil: readonly (readonly [number, number, number])[]): Vec2[] {
  const d = couche(f, x, y, h), a = (k: number, u: number): Vec2 => ({ x: x + d.x * k + u, y: y + d.y * k });
  return [...profil.map(([k, g]) => a(k, -g)), ...[...profil].reverse().map(([k, , r]) => a(k, r))];
}

/**
 * Il passe la crête et continue, pendant que la lumière prend l'image : jamais un pas sur place contre le bord. Le lieu s'arrête là, ses murs aussi ; le héros marche de ce qu'il avance (Hero).
 * `s` : durée, s ; `x` : vers où il s'aligne ; `v` : px/s dans la montée ; il ne la dépasse que de quelques pixels, quand on ne voit déjà presque plus rien : au-delà il n'a plus de sol sous les pieds.
 */
export function* parDessus(w: World, s: number, x: number, v = 14): Script {
  const p = w.player, murs = w.room.solids.splice(0), v0 = Math.max(v, Math.min(70, -p.vel.y)); p.facing = 'n'; p.vel = { x: 0, y: 0 }; yield 0;
  for (let t = 0; t < s; t += 1 / 60) { p.pos.y -= (v + (v0 - v) * Math.exp(-t / .12)) / 60; p.pos.x += Math.max(-.2, Math.min(.2, (x - p.pos.x) * .04)); yield 0; }
  w.room.solids.push(...murs);
}
/** Ceux qu'on a aidés, et qui voyagent dans notre ombre : une taille par personne. Craint, on marche seul. */
export function equipage(w: World): number[] {
  const f = w.flags, l: number[] = []; if (w.grace < -.15) return l;
  if (f.toits_haut) l.push(.9); if ((f.rue ?? 0) > 0) l.push(1.05); if ((f.fonderie ?? 0) > 0) l.push(.62); if ((f.souffrant ?? 0) > 0) l.push(.85); if ((f.acteur ?? 0) > 0) l.push(1); if ((f.salle ?? 0) > 0) l.push(.7);
  return l;
}
