/** LE CHAPEAU À PLUME. Un seul patron pour tous : le grand, son petit, et les figures de carton. C'est à lui qu'on les reconnaît. */
import type { Plume } from './plume';
import type { P } from './squelette';

const BORD = [[-9.8, -1.6], [-9.8, 0.2], [-4, 1.4], [4.4, 1.6], [9.6, 2.6], [10.6, 1.6], [9.6, 0.4], [4.4, -0.7], [-4, -0.9]] as const, CALOTTE = [[-4.4, 0], [-3.8, 5.6], [-1.4, 7.6], [2.6, 6.8], [3.4, 4.8], [4.4, 0]] as const, LARGEUR = [1, 2.1, 2.7, 2.3, 1.2];
/** `h` : son repère, l'origine au milieu du bord. `plume` : ses points, du pied à la pointe ; `k` sa grandeur */
export function feutre(pl: Plume, h: (x: number, y: number) => P, plume: readonly P[], k = 1) {
  const l = (n: number) => LARGEUR[Math.round(n * 4 / (plume.length - 1))]! * k;
  for (let n = 1; n < plume.length; n++) pl.membre(plume[n - 1]!, l(n - 1), plume[n]!, l(n));
  pl.plein(BORD.map(([x, y]) => h(x * k, y * k))); pl.plein(CALOTTE.map(([x, y]) => h(x * k, y * k)));
}
