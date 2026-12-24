/** L'OMBRE D'UNE BALLE. Un rond et sa couture : c'est la couture qui tourne qui dit qu'elle roule au lieu de glisser. */
import { atelier } from './pose';
import { CONTACT } from './contacts';
import type { Personnage } from './personnage';
import { p, type P } from './squelette';

const R = CONTACT.balle, { cles } = atelier({ tour: 0 });

export const balle: Personnage<{ tour: number }> = {
  base: { tour: 0 }, anims: { roule: cles(1, true, [[0, {}]]) }, liens: {}, hauteur: 2 * R, tremble: {},
  regarder() { /* elle ne regarde rien */ }, poser: i => ({ tour: i.q.tour ?? 0 }), tete: () => p(0, R), oeil: (): P[] => [], articulations: () => [p(0, R)],
  dessiner(pl, s) { pl.rond(p(0, R), R); pl.ajour(p(Math.sin(s.tour) * 1.25, R + Math.cos(s.tour) * 1.25)); },
};
