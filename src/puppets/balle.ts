/** L'OMBRE D'UNE BALLE DE CHIFFON. Un rond et sa couture : c'est la couture qui tourne qui dit qu'elle roule au lieu de glisser. Elle s'aplatit sur ce qu'elle touche, sans changer de grosseur. */
import { atelier, TAU } from './pose';
import { CONTACT } from './contacts';
import type { Personnage } from './personnage';
import { p, va, type P } from './squelette';

const R = CONTACT.balle, { cles } = atelier({ tour: 0, ecrase: 0, etire: 0, vers: 0 });
interface Forme { o: P; rx: number; ry: number; vers?: number; couture: P }

export const balle: Personnage<Forme> = {
  base: { tour: 0, ecrase: 0, etire: 0, vers: 0 }, anims: { roule: cles(1, true, [[0, {}]]) }, liens: {}, hauteur: 2 * R, tremble: {},
  regarder() { /* elle ne regarde rien */ },
  poser(i) {
    const f = i.q.etire ?? 0; if (f > 0.02 && !((i.q.ecrase ?? 0) > 0)) { const a = i.q.tour ?? 0; return { o: p(0, R), rx: R - f * 0.55, ry: R + f, vers: i.q.vers ?? 0, couture: p(Math.sin(a) * 1.4, Math.cos(a) * 1.4) }; } // elle file : un peu plus longue, un peu plus mince
    const e = i.q.ecrase ?? 0, k = Math.abs(e) / 2, plat = R - k, large = R + k * 0.8, a = i.q.tour ?? 0, rx = e > 0 ? large : plat, ry = e > 0 ? plat : large;
    return { o: p(0, e > 0 ? plat : R), rx, ry, couture: p(Math.sin(a) * 1.4 * rx / R, Math.cos(a) * 1.4 * ry / R) };
  },
  tete: s => s.o, oeil: (): P[] => [], articulations: s => [s.o],
  perle: s => ({ ...s, jour: 1 }),
  dessiner(pl, s) { pl.plein(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return p(s.o.u + Math.cos(a) * s.rx, s.o.v + Math.sin(a) * s.ry); })); pl.ajour(va(s.o, s.couture)); },
};
