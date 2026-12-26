/**
 * LE JEUNE GARÇON. La tête ronde, tondue, un cou trop mince, une petite robe droite cousue pour un plus grand, et les pieds nus.
 * Il a l'âge et les gestes de l'enfant (mêmes noms, mêmes durées) ; il n'en a pas la mèche, ni le manteau : on ne doit pas les prendre l'un pour l'autre.
 *
 * `forme` : l'âge à l'unité, sa petite cloche à la dizaine ; `petit(age, cloche)` rend la forme et l'échelle.
 *   1 : sept ans, la robe traîne et la manche avale une main ; 2 : dix ans ; 3 : douze ans, la robe est devenue courte. Toujours un clou au poing. 0 : sans âge et sans clou (croquis).
 *   0 rien, 10 sur la tête, 20 à deux mains, 30 la cloche seule, posée par terre, sans personne.
 * La cloche, elle, ne grandit pas : elle garde ses pixels à toutes les échelles.
 */
import type { PuppetPose } from '../core/types';
import { enfant, GABARIT_ENFANT } from './enfant';
import { buste, humain } from './humain';
import { borne, mel, type Anim } from './pose';
import type { Plume } from './plume';
import { enveloppe } from './plume';
import { dans, dir, entre, p, RAD, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { JEU, SOL } from './garcon.jeu';

export type Cloche = 'tete' | 'mains';
const ECHELLES = { 1: 0.86, 2: 1, 3: 1.12 } as const, OU = { tete: 10, mains: 20 } as const;
/** À étaler dans la marionnette : `{ kind: 'garcon', ...petit(2, 'tete') }`. */
export const petit = (age: 1 | 2 | 3, cloche?: Cloche) => ({ forme: age + (cloche ? OU[cloche] : 0), scale: ECHELLES[age] });
/** Sa cloche posée, sans lui. */
export const CLOCHE_POSEE = { forme: 30, scale: 1 } as const;
/** La même au bout de la corde qui la descend ; puis la corde seule, qui remonte. */
export const CLOCHE_PENDUE = { forme: 31, scale: 1 } as const, CORDE = { forme: 32, scale: 1 } as const;

/** Ce que l'âge change : le bas de la robe (hauteur, évasement, ce qui en traîne), la manche de chaque bras (part de l'avant-bras), et la jambe qui a poussé. */
interface Taille { sol: number; evase: number; traine: number; m1: number; m2: number; jambe: number; col: number }
const TAILLES: Record<number, Taille> = {
  0: { sol: 3, evase: 1.6, traine: 0, m1: 0.86, m2: 0.86, jambe: 0, col: 0 }, 1: { sol: 0.4, evase: 3, traine: 3.4, m1: 0.8, m2: 1.34, jambe: 0, col: 0.9 },
  2: { sol: 2.4, evase: 2, traine: 0, m1: 0.8, m2: 0.98, jambe: 0, col: 0.4 }, 3: { sol: 8.4, evase: 1.1, traine: 0, m1: 0.34, m2: 0.4, jambe: 0.9, col: 0 },
};
const age = (i: Instant) => (i.forme ?? 0) % 10, taille = (i: Instant) => TAILLES[age(i)] ?? TAILLES[0]!, GRAND: Gabarit = { ...GABARIT_ENFANT, cuisse: GABARIT_ENFANT.cuisse + 0.9, tibia: GABARIT_ENFANT.tibia + 0.9, crane: 4, bras: 6.4, avant: 6 };

/** la manche est droite, un peu longue, roulée au poignet : on voit la main */
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number, long = 0.86) {
  const [e, k, m, a, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2], large = long > 1 ? 1.75 : 1.5;
  if (long <= 1) pl.main(m, a, o < 0.3 ? 0 : o, 0.75); if (long < 0.7) pl.membre(k, 0.85, m, 0.75, l);
  pl.membre(e, 1.5, k, large - 0.1, l); pl.membre(k, large - 0.1, entre(k, m, long), large, l);
}

// ───── sa cloche ─────
/** demi-largeur à chaque pixel de hauteur, de la lèvre à l'anse : la même que celle qu'on lui pose dans le premier souvenir */
const PROFIL = [8, 7.6, 6.9, 6.3, 5.9, 5.7, 5.5, 5.4, 5.3, 5.1, 4.8, 4.1, 2.8, 1.4, 1.7, 1.7, 0.9], ANSE = 14, HAUT = 16;
/** `o` : le milieu de sa bouche ; `r` : un pixel, dans le repère de la marionnette */
function bronze(pl: Plume, o: P, a: number, r: number, lisere = 0) {
  const h = (x: number, y: number) => dans(o, a, x * r, y * r); pl.plein([...PROFIL.map((w, z) => h(w, z)), ...PROFIL.map((w, z) => h(-w, z)).reverse()], lisere);
  pl.galon(h(-6.4, 2.6), h(6.4, 2.6), 2, 210); pl.ajour(h(0, ANSE + 0.4), 235);
}
/** Où elle est : ses places possibles se mêlent, pour qu'elle passe de l'une à l'autre sans sauter. ct tête, cm entre les deux mains, cp au bout du bras par l'anse, cg dans la main gauche, cs par terre à `csx`. */
const PLACES = ['ct', 'cm', 'cp', 'cg', 'cs'] as const, PAR_FORME = ['', 'ct', 'cm'];
function place(c: Corps, i: Instant): { o: P; a: number; tete: number; mains: number } | null {
  const q = i.q, r = 1 / (i.echelle ?? 1), dizaine = Math.floor((i.forme ?? 0) / 10), w: Record<string, number> = {}; let somme = 0;
  for (const k of PLACES) somme += w[k] = Math.max(0, q[k]!); const de = PAR_FORME[dizaine]; if (de && somme < 1) { w[de]! += 1 - somme; somme = 1; } if (somme < 0.02) return null;
  const b = i.c.cloche!.pts, pend = Math.atan2(b[0]!.u - b[1]!.u, b[0]!.v - b[1]!.v) / RAD, m = entre(c.po1, c.po2, 0.5), ou: Record<string, [P, number]> = {
    ct: [dans(c.crane, c.aTete * 0.7, -0.2, -5.4 * r), c.aTete * 0.7], cm: [va(m, dir(q.ca!), -7 * r), q.ca!], cp: [va(c.po1, dir(pend), -(ANSE + 1) * r), pend], cg: [va(c.po2, dir(q.ca!), -7 * r), q.ca!], cs: [p(q.csx!, 0), 0],
  };
  let u = 0, v = 0, a = 0; for (const k of PLACES) { const x = w[k]! / somme; u += ou[k]![0].u * x; v += ou[k]![0].v * x; a += ou[k]![1] * x; } return { o: p(u, Math.max(0, v)), a, tete: w.ct! / somme, mains: (w.cm! + w.cp! + w.cg!) / somme };
}

function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, k = place(c, i), r = 1 / (i.echelle ?? 1); if ((i.forme ?? 0) >= 30) { if (i.forme !== 32) bronze(pl, p(0, 0), 0, r); if (i.forme !== 30) pl.plein([p(-0.6, 15 * r), p(0.6, 15 * r), p(0.6, 150), p(-0.6, 150)]); return; }
  const T = taille(i), lag = (i.c.ourlet!.pts[1]!.u - c.bassin.u) * 0.5, h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  manche(pl, c, 2, 0, T.m2);
  for (const [g, o, s] of [[c.ge2, c.ch2, c.s2], [c.ge1, c.ch1, c.s1]] as const) { pl.membre(g, 1, o, 0.8); pl.membre(va(o, p(-0.6 * s, -1)), 0.9, va(o, p(2.6 * s, -1.3)), 0.7); }
  // toute droite, des épaules aux chevilles ; elle suit le pas sans le montrer, et son ourlet est ajouré, comme celui des grands
  const pas: P[] = [c.ch1, c.ch2], u0 = Math.min(...pas.map(o => o.u)), u1 = Math.max(...pas.map(o => o.u)), bas = Math.min(c.ch1.v, c.ch2.v) - 1.4, court = borne((T.sol - 3) / 6), sol = Math.max(T.sol, bas + T.sol), g0 = Math.min(c.ge1.u, c.ge2.u), g1 = Math.max(c.ge1.u, c.ge2.u);
  const g = p(Math.min(mel(u0, g0, court) - T.evase, c.bassin.u - 3.8) + lag, Math.min(sol, c.bassin.v - 1)), d = p(Math.max(mel(u1, g1, court) + T.evase, c.bassin.u + 3.8) + lag, Math.min(sol, c.bassin.v - 1));
  pl.plein(enveloppe([[dans(c.bassin, c.aBassin, 0, 1), 3], [c.ge1, 2.4], [c.ge2, 2.4], [g, 0], [d, 0]]));
  if (T.traine) pl.plein([va(g, p(1, 5)), va(g, p(-T.traine - lag * 0.6, 0)), va(g, p(2, 0))]);
  buste(pl, c, { hanche: 3 + T.col * 0.5, taille: 2.8 + T.col * 0.6, poitrine: 2.6, dos: 2.5, epaule: 2.1 });
  pl.galon(va(g, p(1, 1.4)), va(d, p(-0.6, 1.4)), 2, 200);
  // le col bâille d'autant plus qu'il est petit
  pl.membre(c.nuque, 1.1, va(c.crane, p(-0.3, -2)), 1); pl.membre(dans(c.nuque, c.aBuste, -1.7 - T.col, -0.7), 1, dans(c.nuque, c.aBuste, 1.9 + T.col, -1), 1);
  pl.doux([h(0.2, 4.1), h(2.6, 3.4), h(3.7, 1.7), h(4, 0.2), h(5.5, -0.9), h(4, -2), h(2.8, -3.6), h(0.4, -3.9), h(-1.9, -3), h(-3.1, -1.3), h(-3.4, 0.7), h(-2.7, 2.6), h(-1.3, 3.8)], 0, 2);
  pl.membre(h(-0.6, -0.2), 0.5, h(-0.5, -1), 0.5, 70); // une oreille
  if (k && k.mains <= 0.5) pl.raide(() => bronze(pl, k.o, k.a, r, k.tete > 0.5 ? 0 : 90));
  if (k && k.mains > 0.5) pl.raide(() => bronze(pl, k.o, k.a, r, 90));
  manche(pl, c, 1, 60, T.m1);
  // la couverture : une bosse douce des pieds jusqu'au bord que `dbord` donne, posée sur lui
  if (q.drap! > 0.5) { const b = q.dbord!, t = Math.max(c.ge1.v, c.ge2.v) + 1.6; pl.doux([p(b, 0), p(b - 0.6, 3), p(b + 0.6, 5.4), p(mel(b, 8, 0.5), mel(5.6, t, 0.5)), p(8, t), p(13, 4.6), p(15.4, 2.4), p(15.6, 0)], 90); pl.galon(p(b + 1.6, 1.2), p(b + 1.6, 5), 2, 150); }
  // le clou dépasse du poing, en travers
  if (age(i) && q.clou! > 0.5) { const a = c.am1 - q.ac!; pl.trait(va(c.po1, dir(a), -0.6), va(c.po1, dir(a), 5.4 * r)); }
}

const base: PuppetPose = { ...enfant.base, ct: 0, cm: 0, cp: 0, cg: 0, cs: 0, csx: SOL, ca: 0, clou: 1, ac: 78, vise: 0, gratte: 0, drap: 0, dbord: 0 }, { debout, marche, leve_bras_deux, tend_main, baisse_tete, tient_la_main, debout_main, marche_main } = enfant.anims;
const anims: Record<string, Anim> = { debout: debout!, marche: marche!, leve_bras_deux: leve_bras_deux!, tend_main: tend_main!, baisse_tete: baisse_tete!, tient_la_main: tient_la_main!, debout_main: debout_main!, marche_main: marche_main!, ...JEU(base, enfant.anims.descend_echelle!) };
/** À deux mains, il attend et il marche autrement. */
const DEUX: Record<string, string> = { debout: 'tient_cloche', marche: 'marche_cloche' };

export const garcon = {
  ...humain({
    hauteur: 31, base, gabarit: GABARIT_ENFANT, anims, encre: 0.7, carrure: i => (age(i) === 3 ? GRAND : GABARIT_ENFANT),
    liens: { ourlet: { n: 1, l: 12, a: 180, suit: 0, hz: 2, z: 0.36 }, cloche: { n: 1, l: 9, a: 180, suit: 0, hz: 1.5, z: 0.16 } },
    attaches: (c, i) => ({ ourlet: { o: c.bassin }, cloche: { o: c.po1 } }),
    // la jambe a poussé : le bassin monte d'autant
    preparer(q, i) { const j = taille(i).jambe; if (j) q.by = q.by! + 2 * j * borne((q.by! - 5) / 6);
      if (i.cible && q.vise! > 0) { q.t1x = mel(q.t1x!, i.cible.u - 5.4 / (i.echelle ?? 1), q.vise!); q.t1y = mel(q.t1y!, i.cible.v + q.gratte!, q.vise!); } },
    volte: { crane: 3.9, cotes: ['csx', 'ca'] },
    points: (c, i) => { const k = place(c, i); return { main: c.po1, main2: c.po2, tete: c.crane, sommet: dans(c.crane, c.aTete, 0, 4.4), ...(k ? { cloche: k.o } : {}) }; }, oeil: c => [dans(c.crane, c.aTete, 2.2, 0, c.tf)], dessiner,
  }),
  objet: (forme: number) => forme >= 30,
  variante: (nom: string, forme: number) => (forme >= 20 && forme < 30 ? DEUX[nom] ?? nom : nom),
};
