/**
 * L'OMBRE D'UNE BARRICADE : deux portes, une chaise, une perche, dressées en travers et retenues par une corde. Origine : le pied de la première porte.
 * Elle n'a qu'un geste : tomber. Avant, ce sont les vraies pièces qui font l'ombre, et elle part exactement de leurs découpes ; lâchée, chaque pièce bascule autour de son pied, la perche d'abord, et pousse la suivante.
 */
import { atelier, borne, lisse } from './pose';
import type { Personnage } from './personnage';
import { dans, p, type P } from './squelette';

/** Rectangles debout, en px depuis l'origine ; `piece` : ceux qui tombent ensemble. */
export const PIECES = [
  { piece: 3, x0: 0, x1: 17, z0: 0, z1: 78 }, { piece: 2, x0: 19, x1: 36, z0: 0, z1: 63 },
  { piece: 1, x0: 40, x1: 43, z0: 0, z1: 47 }, { piece: 1, x0: 50, x1: 53, z0: 0, z1: 24 }, { piece: 1, x0: 40, x1: 53, z0: 21, z1: 25 }, { piece: 1, x0: 40, x1: 53, z0: 38, z1: 41 },
  { piece: 0, x0: 58, x1: 60, z0: 0, z1: 80 },
] as const;
/** Par pièce, de la perche à la grande porte : son pied, quand elle part, le temps qu'elle met, où elle se couche (degrés). */
const CHUTE = [[58, 0, .8, 74], [40, .12, .66, 66], [19, .18, .72, 70], [0, .28, .8, 72]] as const;
/** s, depuis que la corde lâche : la grande porte touche terre. */
export const FRACAS = 1.08;

const { cles } = atelier({});
export const barricade: Personnage<P[][]> = {
  base: {}, liens: {}, tremble: {}, hauteur: 80,
  anims: {
    // Le poids l'emporte, de plus en plus vite. Au sol, chacune rebondit une fois sur les autres avant de s'aplatir.
    tombe: cles(1.6, false, [[0, {}]], { plus: (t, q) => CHUTE.forEach(([, de, s, a], n) => { const u = borne((t - de) / s), apres = borne((t - de - s) / .3); q['a' + n] = a * u * u; q['h' + n] = .92 * lisse(.35, 1, u) - .36 * Math.sin(apres * Math.PI); }) }),
  },
  regarder() { /* du bois */ },
  poser: ({ q }) => PIECES.map(({ piece: n, x0, x1, z0, z1 }) => { const x = CHUTE[n][0], h = 1 - (q['h' + n] ?? 0); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([u, v]) => { const o = dans(p(x, 0), -(q['a' + n] ?? 0), u! - x, v!); return p(o.u, o.v * h); }); }),
  tete: s => s[0]![2]!, oeil: () => [], articulations: s => s.map(l => l[2]!),
  dessiner(pl, s) { for (const l of s) pl.plein(l); },
};
