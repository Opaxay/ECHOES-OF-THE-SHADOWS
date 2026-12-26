/**
 * L'ENVOL. L'ombre du grand cerf-volant quitte son objet : au premier pixel elle est exactement là où la lampe la projetait, puis elle n'obéit plus à personne.
 * Ici, sa route sur le mur et ce que la vue en suit ; le geste lui-même est dans src/puppets/cerfvolant.ts.
 */
import type { PlacedObject, Puppet, Vec2, Vec3 } from '../core/types';
import { VOL } from '../art/models/grenier';
import { PLAN } from './porte.room';

/** points du modèle : (est, sud, hauteur), dans l'ordre de `Puppet.patron` ; le premier est le noeud du fil */
const POINTS: readonly (readonly [number, number, number])[] = (() => {
  const axe = (u: number, w: number) => 1.2 + (w - VOL.z) * .2 - u * u * .012;
  return [[0, axe(0, VOL.z), VOL.z], [0, axe(0, VOL.tete), VOL.tete], [18, axe(18, VOL.z), VOL.z], [0, axe(0, VOL.bas), VOL.bas], [-18, axe(18, VOL.z), VOL.z], [0, -2.2, 28], [-1.4, -3.6, 23], [-4.6, -6, 19], [-5, -8.6, 15], [-1.6, -11.4, 12], [2.4, -14, 9], [3, -16.4, 5], [0, -18.4, 2]];
})();

/** L'ombre de ce cerf-volant sous cette flamme, prête pour une marionnette : le noeud sur le mur, l'échelle, les points. */
export function patron(o: PlacedObject, l: Vec3, mur: number): { x: number; z: number; scale: number; patron: number[] } | null {
  const pts = POINTS.map(([u, v, w]) => { const y = o.pos.y + v, k = (l.y - mur) / (l.y - y); return l.y - y > 2 ? { x: l.x + (o.pos.x + u - l.x) * k, z: l.z + (o.pos.z + w - l.z) * k, k } : null; }); if (pts.some(p => !p)) return null;
  const [n, ...reste] = pts as { x: number; z: number; k: number }[], s = n!.k; return { x: n!.x, z: n!.z, scale: s, patron: reste.flatMap(p => [(p.x - n!.x) / s, (p.z - n!.z) / s, p.k / s]) };
}

/** s : elle se décroche, elle monte, elle est au bout de son fil, il casse, elle est dehors */
export const TEMPS = { pris: .5, haut: 6.4, casse: 15, dehors: 18.6 };
const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mel = (a: number, b: number, k: number) => a + (b - a) * k;

/** Où elle est à l'instant `t` de son vol : une montée qui s'y reprend à deux fois, puis de grands huit au bout du fil. */
export function route(t: number, de: { x: number; z: number; scale: number }): { x: number; z: number; scale: number } {
  const k = doux(TEMPS.pris, TEMPS.haut, t), creux = 7 * Math.sin(Math.PI * doux(.1, 1.5, t)) * (1 - doux(1.5, 2.4, t)), vif = doux(3, 7.5, t), u = t - 3;
  return { x: mel(de.x, 322, k * .9 + .1 * k * k) + vif * (36 * Math.sin(u * .74) + 6 * Math.sin(u * 1.9)), z: mel(de.z, 170, k) - creux + vif * (12 * Math.sin(u * 1.48) + 2.4 * Math.sin(u * 3.1)), scale: mel(de.scale, 1.75, doux(.8, 8, t)) };
}
/** Le noeud du fil, quand le nez touche le joint de la porte ; ce qu'elle met au moins à y venir, s. */
export const TOUCHE = { x: PLAN.plaine.x + 20, z: 84, temps: 2.7 };
/** Le fil a cassé : elle pique vers la porte de la plaine, et plus elle approche plus elle va vite. `u` 0..1 : 1, elle la touche. */
export function fuite(u: number, de: { x: number; z: number; scale: number }): { x: number; z: number; scale: number } {
  const v = u * u * (1.75 - .75 * u); return { x: mel(de.x, TOUCHE.x, v), z: mel(de.z, TOUCHE.z, doux(.05, 1.12, u) / doux(.05, 1.12, 1)) + 16 * Math.sin(Math.PI * doux(0, .5, u)), scale: mel(de.scale, 1, doux(0, .96, u)) };
}
/** De l'autre côté, contre le ciel : il file au ras de la route, puis remonte jusque dans le soleil. (x, z) sur le mur, comme avant la porte. `g` : ce qu'il en reste ; `tour` : de combien il a redressé le nez, degrés. */
export function auLoin(k: number): { x: number; z: number; g: number; tour: number } {
  const e = k * (1.5 - .5 * k), x = mel(TOUCHE.x, PLAN.plaine.x - 10, doux(.12, 1, e)), g = 1 / (1 + 13 * e ** 1.3);
  return { x: x + 9 * Math.sin(e * 7) * (1 - e) * doux(0, .2, e), z: mel(TOUCHE.z, 112, doux(.2, 1, e)) - 17 * Math.sin(Math.PI * doux(0, .62, e)) + 3 * Math.sin(e * 15) * (1 - e) * doux(0, .2, e), g, tour: -34 * doux(.05, .5, e) + 9 * Math.sin(e * 16) * (1 - e) * doux(0, .15, e) };
}
/** La vraie toile, quand plus rien ne la tient. À l'instant (s) : l'écart de côté, px ; la part de la chute déjà faite ; ce qu'elle penche, degrés. Elle hésite au bout de chaque glissade, comme du papier. */
const FEUILLE: readonly (readonly [number, number, number, number])[] = [[0, 0, 0, 0], [.14, 0, .03, -6], [.5, -11, .36, -26], [.88, 9, .7, 28], [1.12, 12, .97, 66], [1.26, 13.5, 1, 96], [1.36, 13.5, 1, 90]];
export const CHUTE = FEUILLE[FEUILLE.length - 1]![0];
export function feuille(t: number): { dx: number; tombe: number; penche: number } {
  const i = Math.max(1, FEUILLE.findIndex(q => q[0] >= t)), b = FEUILLE[i] ?? FEUILLE[FEUILLE.length - 1]!, a = FEUILLE[i - 1]!, k = doux(a[0], b[0], t); return { dx: mel(a[1], b[1], k), tombe: mel(a[2], b[2], k), penche: mel(a[3], b[3], k) };
}
/** La vue : elle lève les yeux avec un peu de retard, jamais plus haut que le mur. */
export const vue = (p: Pick<Puppet, 'x' | 'z'>): Vec2 => ({ x: p.x, y: Math.max(135, PLAN.mur - p.z + 62) });
