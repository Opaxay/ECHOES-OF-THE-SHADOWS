/**
 * LES APPUIS. Un pied posé porte le corps : il ne se traîne pas. Quand un raccord, une dérive ou un geste le veut ailleurs, il se lève et fait un pas.
 * À brancher dans `preparer`. Les marches et les gestes qui écrivent leurs pas (`enRoute`) n'y voient pas de différence : leurs pieds tiennent déjà en place.
 */
import type { PuppetPose } from '../core/types';
import type { Instant } from './personnage';
import { borne, lisse, mel, plus } from './pose';

/** `u` : où il est posé, depuis l'origine du corps. Un pas en cours : d'où il part, combien il en a fait (0..1), combien il dure, combien il se lève. */
interface Pied { u: number; de: number; k: number; dure: number; leve: number }
/** écart toléré avant de refaire un pas */
const JEU = 1.3;
/** à partir de là on n'attend plus l'autre pied : le corps est déjà parti */
const LOIN = 9;
const suivis = new WeakMap<object, readonly [Pied, Pied]>(); // clé : les ressorts de la marionnette, propres à chacune

export function tenir(q: PuppetPose, i: Instant) {
  const X = ['f1x', 'f2x'] as const, Y = ['f1y', 'f2y'] as const, A = ['f1a', 'f2a'] as const, neuf = (u: number): Pied => ({ u, de: u, k: 1, dure: 1, leve: 0 });
  let s = suivis.get(i.c); if (!s) suivis.set(i.c, s = [neuf(q.f1x!), neuf(q.f2x!)]);
  if (i.dt > 0) {
    const ecart = s.map((a, n) => { a.u -= i.du; a.de -= i.du; return Math.abs(q[X[n]!]! - a.u); }), premier = ecart[0]! > ecart[1]! ? 0 : 1;
    for (const n of [premier, 1 - premier]) {
      const a = s[n]!, autre = s[1 - n]!, but = q[X[n]!]!, e = ecart[n]!;
      if (q[Y[n]!]! > 0.35) { a.k = 1; a.u = but + (a.u - but) * Math.exp(-i.dt * 16); continue; } // le geste le lève lui-même : ce qui manque se rattrape en l'air
      if (a.k >= 1 && e > JEU && (autre.k > 0.7 || e > LOIN)) { a.de = a.u; a.k = 0; a.dure = borne(0.15 + e * 0.009, 0.17, 0.3); a.leve = borne(0.7 + e * 0.2, 1, 3); }
      if (a.k < 1) { a.k = Math.min(1, a.k + i.dt / a.dure); a.u = mel(a.de, but, lisse(0, 1, a.k)); }
    }
  }
  s.forEach((a, n) => { q[X[n]!] = a.u; if (a.k < 1) { const h = Math.sin(a.k * Math.PI); plus(q, Y[n]!, h * a.leve); plus(q, A[n]!, -14 * h * (1 - a.k)); } });
}
/** Il se retourne : les mêmes pieds, au même endroit, vus de l'autre bord. */
export function retourner(c: object) { for (const a of suivis.get(c) ?? []) { a.u = -a.u; a.de = -a.de; } }
/** Ses pieds ne portent plus : le geste les mène, et on reprendra d'où il les aura laissés. */
export function lacher(c: object) { suivis.delete(c); }
