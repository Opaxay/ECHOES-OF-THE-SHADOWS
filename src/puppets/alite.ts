/**
 * L'ALITÉ. Un de ceux des draps (gisant.ts : même corps, même tête nue, mêmes mains trop grandes), quand il fait assez clair pour qu'il tienne debout.
 * Une chemise, les jambes nues, et le drap qu'il n'a pas lâché, jeté sur ses épaules : il traîne derrière lui.
 * `forme` : 0 le premier, 1 un vieil homme à barbe.
 *
 * Il répond aux noms de geste du gisant (`respire`, `tourne_tete`, `tend_main`, `se_detend`, `cherche`, `se_tend`, `terreur`) : ce qui mène l'un mène l'autre.
 * À lui : `assis`, `assis_regarde`, `se_leve`, `se_rassoit`, `marche`, `marche_suit` (la main sur l'épaule de celui qui va devant, à SUIT px), `tate` (le pied vers l'eau), `renonce`, `appelle` (la main vers qui reste en arrière).
 */
import type { PuppetPose } from '../core/types';
import { barbe, tete } from './gisant';
import { buste, humain, pas, vitesse } from './humain';
import { robe, type Plume } from './plume';
import { atelier, bruit, lisse, plus, TAU, type Anim } from './pose';
import type { Instant } from './personnage';
import { dans, entre, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';

const gabarit: Gabarit = { cuisse: 10.8, tibia: 10.6, reins: 6, buste: 9.8, cou: 2, crane: 3.9, bras: 8.8, avant: 8.4, carrure: 0.9 };
/** `las` : ce que le drap a glissé de ses épaules ; `sol` : il est assis dedans */
const base: PuppetPose = { ...REPOS, by: 22.6, bust: 5, dos: 14, cou: 12, tete: 12, m1x: 2, m1y: -16, m2x: 4.6, m2y: -4.4, f1x: 2.4, f2x: -2.4, k1: 0.9, k2: 1, o1: 0.3, o2: 0.05, bouche: 0.1, rf: 0.22, ra: 1.5, sol: 0 };
const { cles } = atelier(base);

/** Assis par terre dans son drap, les genoux remontés, les bras autour, le front presque dessus. */
const ASSIS: PuppetPose = { by: 3.6, bx: -6, bust: 14, dos: 34, cou: 20, tete: 58, f1x: 8, f2x: 6.4, m1x: 7.6, m1y: -9.4, m2x: 7, m2y: -10, k1: 0.8, k2: 0.8, a1: 30, a2: 30, o1: 0.2, o2: 0.2, sol: 1, rf: 0.17, ra: 1.9 };
const DEBOUT: PuppetPose = { by: 22.6, bx: 0, bust: 5, dos: 14, cou: 12, tete: 12, f1x: 2.4, f2x: -2.4, m1x: 2, m1y: -16, m2x: 4.6, m2y: -4.4, k1: 0.9, k2: 1, a1: 0, a2: 0, o1: 0.3, o2: 0.05, sol: 0 };
/** Le bras tendu vers l'autre rive, le corps derrière lui, les orteils au bord. */
const TENDU: PuppetPose = { by: 22, bx: 2.4, bust: 15, dos: 10, cou: 4, tete: -4, m1x: 15, m1y: 1, a1: -4, k1: 0.15, o1: 1, m2x: 4.4, m2y: -4.4, k2: 1, o2: 0.05, f1x: 5, f2x: -5, bouche: 0.3 };
/** À petits pas, les genoux qui ne montent plus. */
const T = 1.3, DEMI = 4.6;
const marche = (t: number, q: PuppetPose) => { const f = t / T, s = Math.sin(f * TAU); Object.assign(q, { by: 22.4, bust: 9, dos: 14, cou: 12, tete: 8 + 2 * Math.cos(f * TAU * 2), m1x: 2.4 - 2.6 * s, m1y: -15.8, m2x: 4.8 + 0.4 * s, m2y: -4.6 }); pas(f, q, DEMI, 1.2, { bob: 0.9 }); };

const anims: Record<string, Anim> = {
  // Il attend. Le poids va d'une jambe sur l'autre ; il n'a jamais été debout si longtemps.
  respire: cles(8, true, [[0, {}], [2, { bx: 0.8, bust: 6, tete: 14 }], [3.6, { bx: 0.6, tete: 10, m2y: -4 }], [5.2, { bx: -0.8, bust: 4, m2y: -5 }], [6.6, { tete: 16, bx: -0.6 }]]),
  assis: cles(9, true, [[0, ASSIS], [3.4, { tete: 62, dos: 35.4 }], [5, { tete: 55 }], [6.6, { tete: 60, dos: 33.4 }]]),
  assis_regarde: cles(4, true, [[0, { ...ASSIS, tete: 12, cou: 8, dos: 24 }], [2, { tete: 10, bust: 15 }]], { fondu: 0.5 }),
  // Une main par terre, un genou, puis l'autre ; le drap vient avec lui. En haut, il vacille.
  se_leve: cles(2.7, false, [
    [0, ASSIS], [0.35, { tete: 8, cou: 10, dos: 22 }], [0.7, { m2x: -1, m2y: -15, o2: 0.9, k2: 0.3, bust: 24 }, 'choc'], [0.8, { f1x: 9.6 }], [1.05, { f1x: 5, f2x: 7.6, by: 5.4 }], [1.3, { f2x: 7.6 }], [1.5, { f2x: -2, bust: 34, dos: 22, by: 11, bx: -1, sol: 0.8 }], [0.8, { m1x: 9, m1y: -7 }], [1.5, { m1x: 6, m1y: -12 }],
    [2.05, { by: 21.4, bx: 1.6, bust: 14, dos: 18, cou: 12, m2x: 4, m2y: -7, k2: 1, sol: 0.1 }], [2.3, { bx: 1.8, tete: 2 }], [2.7, DEBOUT],
  ], { fondu: 0.3, evts: [{ t: 0.7, nom: 'main' }, { t: 2.05, nom: 'debout' }] }),
  // Les jambes cèdent d'abord. Il ne s'assoit pas : il descend le long de lui-même.
  se_rassoit: cles(2.2, false, [[0, DEBOUT], [0.4, { tete: 30, bust: 8, dos: 20 }], [0.9, { by: 14, bx: -1.6, bust: 24, dos: 26, f1x: 5, m1x: 8, m1y: -12 }], [1.35, { by: 4.6, bx: -6, sol: 0.9, f1x: 9 }, 'choc'], [1.5, { by: 5 }], [2.2, ASSIS]], { fondu: 0.35, evts: [{ t: 1.35, nom: 'assis' }] }),
  tourne_tete: cles(2.4, false, [[0, {}], [0.4, { tete: 2, bust: 4 }], [0.9, { tete: -4, cou: 6, dos: 10, bouche: 0.2 }], [2.4, { tete: -3, cou: 6, dos: 10, bouche: 0.2 }]], { fondu: 0.35 }),
  marche: { duree: T, boucle: true, vitesse: vitesse(DEMI, 0.6, T), fondu: 0.35, jeu: marche },
  // Celui qui va derrière ne regarde pas le chemin : il a une épaule.
  marche_suit: { duree: T, boucle: true, vitesse: vitesse(DEMI, 0.6, T), fondu: 0.35, jeu: (t, q) => { marche((t + 0.31 * T) % T, q); Object.assign(q, { bust: 7, tete: 26, m1x: 11.6, m1y: -0.6, a1: 16, k1: 0.5, o1: 0.4 }); } },
  suit: cles(7, true, [[0, { bust: 6, tete: 22, m1x: 11.6, m1y: -0.6, a1: 16, k1: 0.5, o1: 0.4 }], [3, { tete: 14, bust: 8 }], [5, { tete: 18 }]]),
  // Le pied nu cherche une marche, trouve le froid, et revient sous lui d'un coup.
  tate: cles(3.4, false, [
    [0, {}], [0.5, { bust: -2, dos: 18, tete: 26, bx: -1, m2x: 5, m2y: -4.6, m1x: 5, m1y: -12.6, o1: 0.8 }], [1.1, { f1x: 8.6, f1y: 1.4, f1a: -14, by: 21.6 }], [1.5, { f1x: 9.8, f1y: -1.6, f1a: -26, by: 20.8, bx: 0.4 }], [1.62, { f1x: 9.6, f1y: -1.8 }],
    [1.8, { f1x: 1, f1y: 2.6, f1a: 0, by: 22.8, bx: -2.6, bust: -8, tete: 18, m1x: 8, m1y: -5, o1: 1 }, 'choc'], [2.1, { f1x: 0.6, f1y: 0 }], [2.7, { bust: 2, bx: -1.6, tete: 28, m1x: 2.6, m1y: -15.6, o1: 0.3, m2x: 4.6, m2y: -4.4, o2: 0.05 }], [3.4, { bust: 6, tete: 30, bx: -1.4 }],
  ], { fondu: 0.35, evts: [{ t: 1.52, nom: 'eau' }], plus: (t, q) => { q.trem = 0.5 * lisse(1.7, 1.9, t) * (1 - lisse(2.6, 3.4, t)); } }),
  // Il se penche jusqu'où ses orteils le tiennent. La main ne touche rien : c'est de l'autre côté.
  se_tend: cles(4.6, false, [[0, {}], [0.5, { bust: 2, tete: 4, f1x: 5 }], [1.3, TENDU], [2.6, { bust: 18, m1x: 15.6, m1y: 2.4, bx: 3 }], [3.4, { bust: 15, m1y: 0.6 }], [4.6, { bust: 17, m1x: 15.4, m1y: 2 }]], { reprise: 1.3, fondu: 0.45, plus: (t, q) => { const k = lisse(1, 1.6, t); plus(q, 'm1x', bruit(t * 6, 3) * 0.7 * k); plus(q, 'm1y', bruit(t * 7, 8) * 0.8 * k); } }),
  // Un geste vers ce qu'on lui montre.
  tend_main: cles(6, false, [[0, {}], [0.7, { bust: 3, tete: 2 }], [1.4, { bust: 9, m1x: 13, m1y: 1, a1: 0, k1: 0.3, o1: 1, tete: -2, bouche: 0.3 }], [2.6, { m1x: 14, m1y: 2.4 }], [4, { m1x: 12.6, m1y: 0 }], [6, { m1x: 13.8, m1y: 2 }]], { reprise: 2, fondu: 0.4 }),
  // Rien. Le bras se souvient avant la tête qu'il est lourd.
  se_detend: cles(3.6, false, [[0, { m1x: 13, m1y: 1, o1: 0.8, k1: 0.3, bust: 9, tete: 0 }], [0.7, { m1x: 11, m1y: -5, o1: 0.4 }], [1.15, { m1x: 1.6, m1y: -16.2 }, 'choc'], [1.3, { m1x: 2.8, m1y: -15.6 }], [1.5, { tete: 18 }], [2.4, { tete: 32, bust: 8, dos: 20 }], [3.6, { tete: 30, bust: 8, dos: 20, m1x: 2.4, m1y: -15.8 }]], { fondu: 0.5 }),
  renonce: cles(3, false, [[0, { ...TENDU, m1y: 0 }], [0.5, { m1x: 13, m1y: -4, o1: 0.5 }], [0.95, { m1x: 1.8, m1y: -16.2, bust: 9 }, 'choc'], [1.2, { tete: 26 }], [1.9, { bx: 0, bust: 7, dos: 20, tete: 34, f1x: 3, f2x: -3 }], [3, { tete: 32, bust: 7, dos: 20 }]], { fondu: 0.4 }),
  // Il est passé. Il se retourne vers celui qui est encore de l'autre côté, et sa main dit : viens.
  appelle: cles(3.4, true, [
    [0, { bust: 6, dos: 10, cou: 6, tete: 4, m1x: 13.4, m1y: 0.4, a1: 10, k1: 0.3, o1: 1, f1x: 4, f2x: -4 }], [0.7, { m1x: 11, m1y: 4, a1: -40, o1: 0.5, k1: 0.7 }], [1.2, { m1x: 13.6, m1y: 0.8, a1: 10, o1: 1, k1: 0.3 }], [1.8, { m1x: 11, m1y: 4, a1: -40, o1: 0.5, k1: 0.7 }], [2.3, { m1x: 13.8, m1y: 0.6, a1: 10, o1: 1, k1: 0.3, bust: 8 }], [3, { bust: 7 }],
  ], { fondu: 0.5 }),
  /**
   * L'ombre va jusqu'en face, et il fait trop noir pour tenir debout : assis, il la sent. La main va vers l'eau, puis vers le feu éteint, et retombe. Mêmes instants que gisant.cherche.
   */
  cherche: cles(6, false, [
    [0, ASSIS], [0.5, { tete: 20, cou: 10, dos: 24 }], [1.3, { bust: 26, dos: 12, cou: 4, tete: -6, m1x: 14.4, m1y: 3, a1: -6, o1: 1, k1: 0.2, by: 5.4, bx: -4, m2x: -2, m2y: -13, k2: 0.3, o2: 0.9, bouche: 0.35 }], [2, { m1x: 15.6, m1y: 1.6, bust: 29, by: 6.4 }], [2.6, { m1x: 14, m1y: 4, by: 7 }], [3.2, { m1x: 15.6, m1y: 2.6, bust: 30, by: 7.4 }], [3.6, { m1x: 14, m1y: 1, o1: 0.7 }],
    [4.05, { by: 4, bx: -6, bust: 18, dos: 28, m1x: 9, m1y: -9, k1: 0.7, o1: 0.35, tete: 30 }, 'choc'], [4.9, ASSIS], [6, ASSIS],
  ], { fondu: 0.4, plus: (t, q) => { const k = lisse(1, 1.6, t) * (1 - lisse(3.4, 3.8, t)); plus(q, 'm1x', bruit(t * 7, 3) * 1.2 * k); plus(q, 'm1y', bruit(t * 6, 8) * 1.2 * k); } }),
  // Les bras par-dessus la tête, le corps qui voudrait n'avoir jamais été debout.
  terreur: cles(3, false, [
    [0, {}], [0.1, { tete: -10 }], [0.32, { by: 13, bx: -4, bust: 26, dos: 34, cou: 20, tete: 60, m1x: 9.4, m1y: 3.4, m2x: 7, m2y: 5, k1: 1, k2: 1, o1: 1, o2: 1, a1: -60, a2: -60, f1x: 4, f2x: -5, bouche: 0.9, sol: 0.5, ra: 0 }, 'choc'], [1.4, { by: 12, ra: 0 }], [3, { by: 12.6, m1y: 2.6, ra: 0.8 }],
  ], { fondu: 0.12, plus: (t, q) => { q.trem = 1.1 * lisse(0.25, 0.4, t) * (1 - 0.4 * lisse(1.6, 3, t)); q.rf = 1.3; } }),
};

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, d = i.c.drap!.pts, lag = d[1]!.u - d[0]!.u, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x * c.tb, y), assis = q.sol!;
  bras(pl, c, 2, 0);
  for (const [g, h, s] of [[c.ge2, c.ch2, c.pi2], [c.ge1, c.ch1, c.pi1]] as const) { pl.membre(g, 1.5, h, 0.95, s === c.pi1 ? 70 : 0); const x = (u: number, v: number) => dans(h, -s, u, v); pl.plein([x(-1.2, 0.8), x(-1.5, -2), x(3.9, -2), x(3.6, -1), x(1.1, 0.8)]); }
  robe(pl, c, { hanche: 4, genou: 2.9, ourlet: 4.6, sol: 3, tombe: 0.5 }, lag * 0.3);
  buste(pl, c, { hanche: 3.8, taille: 3.1, poitrine: 3.7, dos: 3.2, epaule: 2.8 });
  pl.membre(n(0, -1), 1.4, entre(c.nuque, c.crane, 0.7), 1.15);
  // le drap : des épaules aux talons quand il est debout, en tas autour de lui quand il est assis ; il laisse voir la chemise devant
  const bas = Math.max(0, d[3]!.v), pied = p(d[3]!.u, Math.min(bas, 1.6)), h = c.bassin;
  pl.doux([n(1.6, 0.6), n(2.6, -2.6), dans(c.taille, c.aBuste, 1.2 * c.tb, 0), p(h.u - 0.6 + 4 * assis, h.v - 3 * (1 - assis)), p((h.u + pied.u) / 2 + 2.4 + 7 * assis, 6 * (1 - assis) + 1.2), p(pied.u + 3.4 + 9 * assis, 0), p(pied.u - 4.6 - 2 * assis, 0), p(pied.u - 3.4, 3), va(d[2]!, p(-2.4, 0)), va(d[1]!, p(-2.6, 0)), n(-3.6, -4), n(-2.9, 0)], 40, 5);
  if (assis < 0.5) { pl.galon(p(pied.u - 3.6, 1.8), p(pied.u + 3, 1.8)); pl.trait(va(d[1]!, p(-0.6, 0)), va(pied, p(-1, 3))); }
  tete(pl, c, q.bouche!); if (i.forme === 1) barbe(pl, c, n, q.bouche!);
  bras(pl, c, 1, 90);
}
function bras(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2;
  pl.membre(e, 1.7, k, 1.35, l); pl.membre(k, 1.15, m, 0.8, l); pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 1.08, l);
}

export const alite = humain({
  hauteur: 47, base, anims, gabarit, encre: 0.35,
  liens: { drap: { n: 3, l: 10.6, a: 196, suit: 0, courbe: -4, hz: 1.5, z: 0.5, poids: 0.4 } },
  attaches: c => ({ drap: { o: dans(c.nuque, c.aBuste, -2.6 * c.tb, -1.4) } }),
  volte: { crane: 3.9 },
  viser(q, cible, k) {
    const u = cible.u, v = cible.v - 34, d = Math.hypot(u, v) || 1, l = Math.min(d, 15.6), g = k * 0.7 * Math.max(0, Math.min(1, (q.o1! - 0.75) / 0.2)); if (g <= 0) return;
    q.m1x = q.m1x! + (u / d * l - q.m1x!) * g; q.m1y = q.m1y! + (v / d * l - q.m1y!) * g;
  },
  oeil: c => [dans(c.crane, c.aTete, 2.4, 0.9, c.tf)],
  dessiner,
});
/** à combien de px derrière le premier marche le second, sa main sur l'épaule */
export const SUIT = 15;
