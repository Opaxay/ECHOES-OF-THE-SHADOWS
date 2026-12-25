/**
 * LE JEUNE GARÇON. La tête ronde, tondue, un cou trop mince, une petite robe droite cousue pour un plus grand, et les pieds nus.
 * Il a l'âge et les gestes de l'enfant (mêmes noms, mêmes durées) ; il n'en a pas la mèche, ni le manteau : on ne doit pas les prendre l'un pour l'autre.
 */
import { enfant, GABARIT_ENFANT } from './enfant';
import { buste, humain } from './humain';
import type { Plume } from './plume';
import { enveloppe } from './plume';
import { dans, entre, p, va, type Corps, type P } from './squelette';
import type { Instant } from './personnage';

const { debout, marche, leve_bras_deux, tend_main, baisse_tete } = enfant.anims;

/** la manche est droite, un peu longue, roulée au poignet : on voit la main */
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const [e, k, m, a, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2];
  pl.main(m, a, o < 0.3 ? 0 : o, 0.75); pl.membre(e, 1.5, k, 1.4, l); pl.membre(k, 1.4, entre(k, m, 0.86), 1.5, l);
}
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const lag = (i.c.ourlet!.pts[1]!.u - c.bassin.u) * 0.5, h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  manche(pl, c, 2, 0);
  for (const [g, o, s] of [[c.ge2, c.ch2, c.s2], [c.ge1, c.ch1, c.s1]] as const) { pl.membre(g, 1, o, 0.8); pl.membre(va(o, p(-0.6 * s, -1)), 0.9, va(o, p(2.6 * s, -1.3)), 0.7); }
  // toute droite, des épaules aux chevilles ; elle suit le pas sans le montrer, et son ourlet est ajouré, comme celui des grands
  const pas: P[] = [c.ch1, c.ch2], u0 = Math.min(...pas.map(o => o.u)), u1 = Math.max(...pas.map(o => o.u)), sol = Math.max(3, Math.min(c.ch1.v, c.ch2.v) + 1.6), g = p(Math.min(u0 - 1.6, c.bassin.u - 3.8) + lag, sol), d = p(Math.max(u1 + 1.6, c.bassin.u + 3.8) + lag, sol);
  pl.plein(enveloppe([[dans(c.bassin, c.aBassin, 0, 1), 3], [c.ge1, 2.4], [c.ge2, 2.4], [g, 0], [d, 0]]));
  buste(pl, c, { hanche: 3, taille: 2.8, poitrine: 2.6, dos: 2.5, epaule: 2.1 });
  pl.galon(va(g, p(1, 1.4)), va(d, p(-0.6, 1.4)), 2, 200);
  pl.membre(c.nuque, 1.1, va(c.crane, p(-0.3, -2)), 1); pl.membre(dans(c.nuque, c.aBuste, -1.7, -0.7), 1, dans(c.nuque, c.aBuste, 1.9, -1), 1);
  pl.doux([h(0, 4.3), h(2.8, 3.5), h(4, 1.4), h(4, -0.2), h(4.9, -1), h(3.9, -1.9), h(3, -3.6), h(0.4, -4), h(-2.4, -2.9), h(-3.9, -0.6), h(-3.8, 2), h(-2.2, 3.8)], 0, 2);
  pl.membre(h(-0.6, -0.2), 0.5, h(-0.5, -1), 0.5, 70); // une oreille
  manche(pl, c, 1, 60);
}

export const garcon = humain({
  hauteur: 31, base: enfant.base, gabarit: GABARIT_ENFANT, anims: { debout: debout!, marche: marche!, leve_bras_deux: leve_bras_deux!, tend_main: tend_main!, baisse_tete: baisse_tete! },
  liens: { ourlet: { n: 1, l: 12, a: 180, suit: 0, hz: 2, z: 0.36 } }, attaches: c => ({ ourlet: { o: c.bassin } }), volte: { crane: 3.9 },
  points: c => ({ main: c.po1, tete: c.crane }), oeil: c => [dans(c.crane, c.aTete, 2.2, 0, c.tf)], dessiner,
});
