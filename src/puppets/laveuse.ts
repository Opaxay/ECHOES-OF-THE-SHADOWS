/**
 * LA LAVEUSE. Fichu noué, avant-bras nus, sabots. Elle a lavé les malades, puis les morts, avec les mêmes gestes.
 */
import type { PuppetPose } from '../core/types';
import { atelier, bruit, lisse, plus, TAU, type Anim } from './pose';
import { robe, type Plume } from './plume';
import { buste, humain, pas, vitesse } from './humain';
import { dans, entre, p, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';

const gabarit: Gabarit = { cuisse: 12.2, tibia: 11.6, reins: 5.5, buste: 10.6, cou: 1.6, crane: 4.1, bras: 9.2, avant: 8.6, carrure: 1.2 };
const base: PuppetPose = { ...REPOS, by: 25.2, bust: 3, dos: 9, cou: 8, tete: 6, m1x: 2.6, m1y: -16.4, m2x: 5, m2y: -15.6, f1x: 2, f2x: -2.4, bouche: 0, planche: 0, linge: 0, seau: 0, coupe: 0, bol: 0, cuil: 0,
  // le seau : pendu à ses mains (0) ou au sol (1), à `ou` px devant elle
  sol: 0, ou: 12 };
const { cles } = atelier(base), M = CONTACT.malade + 5;
/** où ses sabots se posent quand `porte_eau` s'arrête sur un talon (phase 0) */
const ARRIVEE: PuppetPose = { f1x: 5.4, f2x: -3.3 };
const genoux: PuppetPose = { by: 10, bx: -6, bust: 34, dos: 18, cou: 4, tete: 40, f1x: -9, f2x: -11, f1a: -60, f2a: -60, planche: 1, linge: 1, c1: 1, c2: 1, a1: 130, a2: 130, o1: 0.2, o2: 0.2 };

const anims: Record<string, Anim> = {
  debout: cles(6, true, [[0, {}], [3, { bust: 5, tete: 10 }]]),
  // Pousser, ramener, pousser, ramener ; s'essuyer le front du poignet ; reprendre.
  lave: cles(7.2, true, [
    [0, { ...genoux, t1x: 10, t1y: 9, t2x: 11.4, t2y: 9.4 }], [0.55, { bust: 46, bx: -4, t1x: 16.4, t1y: 5, t2x: 17.8, t2y: 5.2, tete: 48 }, 'choc'], [1.15, { bust: 33, bx: -6.4, t1x: 10, t1y: 9, t2x: 11.4, t2y: 9.4, tete: 40 }], [1.7, { bust: 47, bx: -4, t1x: 16.6, t1y: 5, t2x: 18, t2y: 5.2, tete: 48 }, 'choc'], [2.3, { bust: 33, bx: -6.4, t1x: 10, t1y: 9, t2x: 11.4, t2y: 9.4, tete: 40 }],
    [2.85, { bust: 47, bx: -4, t1x: 16.6, t1y: 5, t2x: 18, t2y: 5.2, tete: 49 }, 'choc'], [3.5, { bust: 34, t1x: 10, t1y: 9, t2x: 11.4, t2y: 9.4, c1: 1, tete: 40 }], [4.3, { c1: 0, m1x: 7, m1y: 8.4, k1: 0.6, a1: -60, bust: 16, dos: 10, tete: 10, bx: -7 }], [4.7, { m1x: 5, m1y: 9 }], [5.3, { m1x: 5.4, m1y: 9, bust: 14, tete: 8, c1: 0, dos: 10 }], [6.1, { bust: 22, tete: 30 }], [6.6, { c1: 1, t1x: 10, t1y: 9, k1: 1 }],
  ], { evts: [{ t: 0.5, nom: 'frotte' }, { t: 1.65, nom: 'frotte' }, { t: 2.8, nom: 'frotte' }] }),
  // Le seau tire devant, tout le corps tire derrière.
  porte_eau: { duree: 1.16, boucle: true, vitesse: vitesse(5.4, 0.62, 1.16), jeu: (t, q) => { const f = t / 1.16, s = Math.sin(f * TAU); Object.assign(q, { by: 24.8, bust: -10, dos: 8, cou: 12, tete: 12, seau: 1, m1x: 11.4, m1y: -13 + 0.5 * s, a1: 30, k1: 0.5, o1: 0, m2x: 10.6, m2y: -12.6 + 0.5 * s, a2: 30, k2: 0.5, o2: 0, rf: 0.7, ra: 1.2 }); pas(f, q, 5.4, 2, { bob: 1.1, appui: 0.62 }); } },
  // Le seau touche la pierre, elle y plonge la coupe, la remonte pleine. Elle arrive de `porte_eau`, le pied droit devant (ARRIVEE) : ses sabots ne bougent plus.
  pose_seau: cles(1.5, false, [
    [0, { ...ARRIVEE, by: 24.8, bust: -10, dos: 8, cou: 12, tete: 12, seau: 1, sol: 0, m1x: 11.4, m1y: -13, a1: 30, k1: 0.5, o1: 0, m2x: 10.6, m2y: -12.6, a2: 30, k2: 0.5, o2: 0 }], [0.1, { bust: -12 }],
    [0.12, { c1: 0, c2: 0, t1x: 11, t1y: 26, t2x: 10, t2y: 26.4 }], [0.26, { c1: 1, c2: 1 }], [0.52, { by: 17, bx: -3.4, bust: 42, dos: 18, cou: 4, tete: 40, t1x: 11.6, t1y: 13.4, t2x: 10.4, t2y: 13.8, k1: 1, k2: 1, a1: 160, a2: 160 }, 'choc'], [0.52, { sol: 0 }], [0.54, { sol: 1 }],
    [0.6, { o1: 0.3, o2: 0.5 }], [0.84, { t1x: 11, t1y: 5, by: 15.8, bust: 46, a1: 176, t2x: 6, t2y: 14, a2: 150, o2: 0.2 }], [0.84, { coupe: 0 }], [0.86, { coupe: 1 }], [0.95, { t1y: 4.8 }], [1.16, { t1x: 11, t1y: 15, a1: 120, by: 17.6, bust: 38 }], [1.5, { t1x: 11, t1y: 25.4, t2x: 8.6, t2y: 23, a1: 80, a2: 80, by: 23, bx: -1, bust: 12, dos: 12, cou: 8, tete: 26, o1: 0.4 }],
  ], { fondu: 0.2, evts: [{ t: 0.52, nom: 'seau' }, { t: 0.86, nom: 'puise' }] }),
  // À genoux, la coupe tenue à deux mains jusqu'aux lèvres. Elle relève un instant la tête pour ne pas voir. Le seau est resté derrière elle : elle s'est retournée.
  donne_boire: cles(6, false, [
    [0, { coupe: 1, seau: 1, sol: 1, ou: -12, m1x: 8, m1y: -10, a1: -20, o1: 0.4, m2x: 7, m2y: -11, bust: 8, tete: 20, by: 24 }], [0.5, { by: 23.4, bust: 14, bx: 0 }], [1.2, { by: 13.4, bx: -2, bust: 36, dos: 14, cou: 4, tete: 34, m1x: 11, m1y: -8, c1: 0, c2: 1, t2x: M - 6, t2y: 12, a2: 60, o2: 0.5 }, 'choc'], [0, { f1x: 7, f2x: -2.4 }], [0.6, { f2x: -2.4, f2y: 0 }], [0.86, { f2x: -7, f2y: 1.6 }], [1.12, { f2x: -10, f2y: 0, f2a: -56 }], [2.1, { c1: 1, t1x: M - 4, t1y: 19.4, a1: 30, bust: 36, tete: 30, t2x: M - 3.4, t2y: 16 }],
    [2.6, { t1x: M - 2.4, t1y: 20.2, a1: 62, t2x: M - 2.6, t2y: 17 }], [3.2, { a1: 46, t1x: M - 3, t1y: 19.2, tete: 31 }],
    // elle verse, elle attend qu'il respire, elle verse encore (ses gorgées : gisant.boit_aide, 1 s plus tôt)
    [3.9, { a1: 78, t1x: M - 1.8, t1y: 21.2, tete: 21, bust: 38, t2y: 18 }], [4.4, { a1: 38, t1x: M - 3.8, t1y: 18.6, tete: 33, bust: 34, t2y: 16 }], [5.1, { a1: 76, t1x: M - 1.8, t1y: 21.2, tete: 22, bust: 38, t2y: 18 }], [5.6, { a1: 44, t1x: M - 3.4, t1y: 19, tete: 32, bust: 35, t2y: 16.4 }], [6, { a1: 62, t1x: M - 2.4, t1y: 20.2, tete: 30, t2x: M - 2.6, t2y: 17, bust: 36 }],
  ], { reprise: 2.6 }),
  // Elle lui reprend la coupe et se relève : la jambe avant pousse, l'autre pied revient.
  se_releve: cles(1.1, false, [
    [0, { coupe: 1, seau: 1, sol: 1, ou: -12, by: 13.4, bx: -2, bust: 36, dos: 14, cou: 4, tete: 30, f1x: 7, f2x: -10, f2a: -56, c1: 1, c2: 1, t1x: M - 2.4, t1y: 20.2, a1: 62, t2x: M - 2.6, t2y: 17, a2: 60, o1: 0.4, o2: 0.5 }], [0.3, { t1x: 15, t1y: 19, a1: 20, t2x: 14, t2y: 17, bust: 40, bx: 1 }],
    [0.45, { f2x: -10, f2y: 0 }], [0.62, { f2x: -5, f2y: 2, f2a: -20 }], [0.8, { f2x: -0.6, f2y: 0, f2a: 0 }, 'choc'], [0.86, { by: 23.6, bust: 14 }], [1.1, { by: 24.6, bx: 2.6, bust: 8, dos: 10, cou: 8, tete: 22, t1x: 13.6, t1y: 27, a1: 0, t2x: 12, t2y: 25 }],
  ], { fondu: 0.25 }),
  // La coupe vers l'autre. Elle se penche, elle attend une main qui ne vient pas.
  offre: cles(3, false, [
    [0, { coupe: 1, seau: 1, sol: 1, ou: 12, by: 24.8, bust: 6, tete: 20, m1x: 8, m1y: -10, a1: 0, o1: 0.4, m2x: 7, m2y: -11, f1x: 4.6, f2x: -2.4 }], [1, { bust: 22, dos: 14, tete: 34, by: 23, bx: 1, m1x: 14, m1y: -10, k1: 0.4, m2x: 12, m2y: -12.4 }], [1.8, { bust: 25, m1x: 14.6, m1y: -10.6, tete: 36 }], [2.5, { bust: 23, tete: 40 }], [3, { bust: 20, m1x: 13, m1y: -11.6, m2x: 10.6, m2y: -13, tete: 42 }],
  ], { fondu: 0.4 }),
  // Au chevet, tournée vers le malade (CONTACT.malade). La cuillère prend, monte, attend qu'on avale. Elle avale en même temps que lui.
  cuillere: cles(4.6, true, [
    [0, { by: 13.4, bx: -3, bust: 14, dos: 14, cou: 6, tete: 36, f1x: 6, f2x: -10, f2a: -56, bol: 1, cuil: 1, c2: 1, t2x: 13, t2y: 19.4, a2: 70, o2: 0.5, c1: 1, t1x: 11.4, t1y: 27, a1: 152, o1: 0 }], [0.22, { t1y: 25.8, t1x: 12.4 }, 'choc'], [0.42, { t1y: 27, t1x: 11 }], [0.62, { t1y: 25.8, t1x: 11.8 }, 'choc'], [0.9, { t1y: 28, tete: 33 }],
    [1.7, { t1x: M - 8.4, t1y: 25, a1: 100, bust: 26, tete: 26, t2x: 14, t2y: 18.4 }], [2.1, { t1x: M - 7, t1y: 23.4, a1: 106, bust: 29 }], [2.5, { t1x: M - 7, t1y: 23.8, a1: 92, tete: 20 }], [2.75, { t1x: M - 8.2, t1y: 24.8, a1: 82 }], [3.1, { tete: 26, bust: 26 }], [3.7, { t1x: 12.4, t1y: 29, a1: 142, bust: 15, tete: 36, t2x: 13, t2y: 19.4 }], [4.25, { t1x: 11.4, t1y: 27.4, a1: 152 }],
  ], { fondu: 0.6, evts: [{ t: 0.21, nom: 'cuillere' }, { t: 0.61, nom: 'cuillere' }, { t: 4.36, nom: 'cuillere' }] }),
  // Le bras accuse avant que la bouche n'ose. L'autre main ferme le châle sur la gorge.
  montre_du_doigt: cles(4, false, [
    [0, { tete: 6 }], [0.2, { bust: -6, tete: 0, ep: 1.6, m2x: 6, m2y: -6 }], [0.5, { bust: 9, by: 24.8, m1x: 15, m1y: -8, a1: 0, k1: 0.3, o1: 0.13, doigt: 1, tete: 16, m2x: 3.4, m2y: -6, a2: -70, o2: 0.1, ep: 1, f1x: 5, f2x: -4.6 }, 'choc'], [1.4, { bust: 7, m1x: 14.2, m1y: -8.8 }], [1.7, { bust: 13, m1x: 15.6, m1y: -7.6 }, 'choc'], [2.4, { bust: 5, m1x: 14 }], [2.62, { bust: 14, m1x: 15.8, m1y: -7.4 }, 'choc'], [4, { bust: 1, m1x: 14, m1y: -9, tete: 16, bx: -1.4 }],
  ], { fondu: 0.2, evts: [{ t: 0.45, nom: 'crie' }] }),
  // L'enfant n'est plus là. Le bras reste levé un instant pour personne, puis le doigt se referme et la main revient au ventre.
  bras_retombe: cles(3, false, [
    [0, { bust: 1, dos: 9, tete: 16, bx: -1.4, by: 24.8, m1x: 14, m1y: -9, a1: 0, k1: 0.3, o1: 0.13, doigt: 1, m2x: 3.4, m2y: -6, a2: -70, o2: 0.1, ep: 1, f1x: 5, f2x: -4.6 }], [0.5, { m1x: 13.6, m1y: -9.8, tete: 18, ep: 0.6 }], [1.1, { m1x: 10.4, m1y: -14, doigt: 0.7, k1: 0.6 }], [1.25, { doigt: 0.2, o1: 0.3 }], [1.7, { m1x: 5, m1y: -14.4, k1: 1, a1: -30, ep: 0, doigt: 0 }], [2.1, { m2x: 4, m2y: -9, a2: -40 }], [2.4, { tete: 34, cou: 12, dos: 13, bust: 5 }], [3, { m1x: 4.4, m1y: -13.4, m2x: 4.4, m2y: -10, tete: 38, dos: 14, bust: 6, by: 24.4 }],
  ], { fondu: 0.3 }),
  // Elle ne chasse personne : elle dit « derrière toi ». La main à la bouche, puis le bras par-dessus lui, et la tête qui va de l'un à l'autre ; l'autre main l'appelle, paume ouverte. Il ne se tourne pas : le bras retombe.
  previent: cles(7.6, false, [
    [0, { tete: 10 }], [0.3, { bust: -7, dos: 4, cou: 2, tete: -4, ep: 2, m2x: 4.4, m2y: 3.4, a2: -150, o2: 0.5, k2: 1, by: 25.2 }, 'choc'], [0.95, { bust: -5, tete: -3, ep: 1.4, m2x: 4.4, m2y: 3.4, m1x: 2.6, m1y: -16.4 }],
    [1.35, { m2x: 12, m2y: -10, a2: 20, o2: 1, k2: 0.4, bust: 9, dos: 8, tete: 20, ep: 0, f1x: 2, f1y: 1.6 }], [1.5, { f1x: 7, f1y: 0, bx: 3, by: 25 }], [1.55, { m1x: 8, m1y: -6, a1: -10, k1: 0.6, o1: 0.13 }], [1.85, { m1x: 17.6, m1y: 2.6, a1: 2, k1: 0.1, o1: 0.13, doigt: 1, tete: 0, bust: 3, dos: 5, cou: -4, bx: 4, by: 25.6 }, 'choc'],
    [2.5, { m1x: 17.2, m1y: 2.2, tete: 1, cou: -4 }], [2.75, { tete: 26, cou: 8, m2x: 11, m2y: -10 }], [2.95, { m2x: 12, m2y: -13 }, 'choc'], [3.15, { m2y: -10 }], [3.35, { m2x: 12, m2y: -13, tete: 27 }, 'choc'], [3.5, { m1x: 16.4, m1y: 1.8, cou: 8 }],
    [3.75, { tete: 0, cou: -4, m1x: 18, m1y: 3, bust: 6, bx: 5.4 }, 'choc'], [4.6, { tete: 0, cou: -4, m1x: 17.6, m1y: 2.6, bust: 5, dos: 5, k1: 0.1 }], [4.9, { tete: 26, cou: 8, doigt: 1 }], [5.2, { m1x: 15.6, m1y: 1, a1: 10, m2x: 12, m2y: -12, o2: 1 }],
    [6.3, { m1x: 5, m1y: -15.4, a1: 20, k1: 1, o1: 0.4, doigt: 0, m2x: 5, m2y: -15, a2: 10, o2: 0.3, k2: 1, bust: 8, bx: 1, tete: 26 }], [7.6, { bust: 6, dos: 12, tete: 31, cou: 11, bx: 1, by: 24.8, f1x: 6.4 }],
  ], { fondu: 0.25, evts: [{ t: 0.28, nom: 'voit' }, { t: 1.8, nom: 'montre' }] }),
  // Trop tard. Elle ramène la coupe contre elle ; l'autre main monte à la bouche. Le seau reste où elle l'a posé.
  recule: cles(2.6, false, [
    [0, { tete: 10, coupe: 1, seau: 1, sol: 1, ou: 12, f1x: 4.6, f2x: -2.4 }], [0.12, { bust: 8, by: 24.6 }], [0.36, { bust: -14, dos: -2, tete: 12, ep: 2, m1x: 9, m1y: -6, a1: -10, o1: 0.4, k1: 0.8, m2x: 8, m2y: -1, a2: -50, o2: 0.8, by: 24.6 }], [0.3, { f2x: -5, f2y: 1.6 }], [0.44, { f2x: -9, f2y: 0 }, 'choc'], [0.56, { f1x: 2, f1y: 0 }], [0.7, { f1x: -1.4, f1y: 1.6 }], [0.84, { f1x: -4.4, f1y: 0 }, 'choc'], [0.9, { bx: -6 }],
    [1, { m2x: 4.4, m2y: 1.4, a2: -30, o2: 0.2, tete: 26, ep: 1 }], [1.6, { bust: -10, m1x: 7.6, m1y: -8, tete: 26 }], [2.6, { bust: -8, m1x: 7, m1y: -9.4, a1: 0, o1: 0.4, m2x: 4.4, m2y: 1.4, tete: 28, bx: -6.4 }],
  ], { fondu: 0.15, plus: (t, q) => { q.trem = 0.3 * lisse(0.3, 0.7, t); q.rf = 0.8; } }),
  marche: { duree: 1.06, boucle: true, vitesse: vitesse(6.4, 0.6, 1.06), jeu: (t, q) => { const f = t / 1.06, s = Math.sin(f * TAU); Object.assign(q, { bust: 6, by: 25, m1x: 1 - 5 * s, m2x: 3 + 5 * s, m1y: -16.2, m2y: -16.2 }); pas(f, q, 6.4, 2.2, { bob: 1.1 }); } },
};

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, lag = ch.ourlet!.pts[1]!.u - c.bassin.u;
  if (q.planche! > 0.5) { pl.plein([p(8.4, 10.4), p(9.6, 11.2), p(23, 1.6), p(23, 0), p(21, 0)]); pl.membre(p(10.4, 8.6), 0.8, p(9.6, 0.4), 0.8); }
  bras(pl, c, 2, 0, 0);
  sabot(pl, c.ch2, c.pi2, c.s2); sabot(pl, c.ch1, c.pi1, c.s1);
  const [ar, av] = robe(pl, c, { hanche: 5.2, genou: 3.8, ourlet: 7, sol: 3, tombe: 0.82 }, lag);
  // tablier rayé : deux montants de jours, pas de dentelle ici
  if (c.bassin.v > 18) for (const k of [0.56, 0.84]) pl.galon(entre(p(ar.u, ar.v + 2.4), p(av.u, av.v + 2.4), 0.5 + (k - 0.5) * c.tb), va(dans(c.bassin, c.aBassin, (-1.4 + k * 4.4) * c.tb, 0), p(0, -4)), 3);
  buste(pl, c, { hanche: 4.8, taille: 3.8, poitrine: 4.4, dos: 3.6, epaule: 3.2 });
  pl.membre(dans(c.nuque, c.aBuste, 0, -1), 1.9, entre(c.nuque, c.crane, 0.7), 1.6);
  const ta = ch.tablier!.pts; pl.membre(ta[0]!, 0.9, ta[1]!, 0.7); pl.trait(ta[1]!, ta[2]!);
  tete(pl, c, q.bouche!, ch);
  if (q.seau! > 0.5) { const anse = va(c.po1, p(0.8, -1.6)), o = ch.seau!.pts[1]!, k = q.sol!; pl.raide(() => seau(pl, entre(anse, p(q.ou! + 3, 10.6), k), entre(o, p(q.ou!, 4.7), k), 1 - k)); }
  bras(pl, c, 1, 90, q.doigt ?? 0);
  if (q.linge! > 0.5) { const o = p((q.t1x! + q.t2x!) / 2 + 1.6, (q.t1y! + q.t2y!) / 2 - 1.6); pl.doux([va(o, p(-3, 1.4)), va(o, p(0, 2 + bruit(i.t * 5, 1) * 0.5)), va(o, p(3.4, 0.4)), va(o, p(4.4, -2)), va(o, p(0, -1.4)), va(o, p(-3.6, 0.2))], 60); }
  if (q.bol! > 0.5) { const o = va(c.po2, p(1.8, 1.4)); pl.plein([va(o, p(-3.8, 1.4)), va(o, p(3.8, 1.4)), va(o, p(1.8, -2)), va(o, p(-1.8, -2))], 90); }
  if (q.cuil! > 0.5) { const o = c.po1, f = dans(o, q.a1!, 0, 6.2); pl.trait(dans(o, q.a1!, 0, -1.4), f); pl.membre(f, 0.9, dans(f, q.a1!, 0, 0.9), 0.8); }
  if (q.coupe! > 0.5) { const o = va(c.po1, p(2.2, 1.8)), a = q.c1! > 0.5 ? q.a1! * 0.6 : 0, k = (x: number, y: number) => dans(o, a, x, y); pl.plein([k(-2.6, 1.6), k(2.6, 1.6), k(1.4, -1.5), k(-1.4, -1.5)]); }
}
function bras(pl: Plume, c: Corps, n: 1 | 2, l: number, doigt: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2, a = n === 1 ? c.am1 : c.am2;
  pl.membre(e, 2.3, k, 2.1); pl.membre(k, 1.7, m, 1.15, l); pl.main(m, a, n === 1 ? c.o1 : c.o2, 1.05, l);
  if (doigt > 0.3) pl.membre(m, 0.8, dans(m, a, 0, 6.4), 0.55);
}
function sabot(pl: Plume, ch: P, a: number, s: number) { const x = (u: number, v: number) => dans(ch, -a * s, u * s, v); if (Math.abs(s) < 1) pl.rond(p(ch.u, ch.v - 0.4), 1.7); pl.plein([x(-1.8, 0.8), x(-2, -2), x(4, -2), x(5.6, -0.2), x(3, 0.4), x(1.4, 1.2)]); }
function tete(pl: Plume, c: Corps, m: number, ch: Instant['c']) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), f = surTete(c, ch.fichu!.pts);
  pl.plein([h(2, 3.6), h(3.5, 2), h(3.3, 0.8), h(4.9, -0.8), h(3.8, -1.2), h(3.9, -2 + m * 0.4), h(2.6 - m, -2.1 - m * 0.4), h(3.6, -2.7 - m * 1.8), h(2.8, -3.9 - m * 1.6), h(0, -3.6 - m), h(-2, -2)]);
  // fichu noué sur la nuque
  pl.plein([h(3, 2.6), h(2.2, 4.2), h(0, 4.9), h(-2.6, 4.4), h(-4.6, 2.2), h(-4.9, -0.6), h(-3.8, -2.8), h(-0.6, -2.8), h(0.4, 0.4)]);
  pl.membre(f[0]!, 1.2, f[1]!, 0.9); pl.membre(f[1]!, 0.8, f[2]!, 0.5);
}
/** `pend` : 1 il suit l'aplomb de son anse, 0 il est d'aplomb sur le sol et l'anse retombe */
function seau(pl: Plume, anse: P, o: P, pend: number) {
  const a = Math.atan2(o.u - anse.u, anse.v - o.v) * -180 / Math.PI * pend, h = (x: number, y: number) => dans(o, a, x, y);
  pl.trait(anse, h(-4, 3)); pl.trait(anse, h(4, 3)); pl.plein([h(-4.4, 3.2), h(4.4, 3.2), h(3.2, -4.6), h(-3.2, -4.6)]); pl.galon(h(-3, 1), h(3.4, 1), 2);
}

export const laveuse = humain({
  hauteur: 52, base, anims, gabarit, encre: 0.9,
  liens: {
    ourlet: { n: 1, l: 18, a: 180, suit: 0, hz: 1.8, z: 0.42 }, fichu: { n: 2, l: 1.9, a: 0, suit: 0.5, hz: 3, z: 0.3, poids: 0.2 }, tablier: { n: 2, l: 3.2, a: -160, suit: 0.4, hz: 2.4, z: 0.35 },
    seau: { n: 1, l: 7.4, a: 180, suit: 0, hz: 1.1, z: 0.16 },
  },
  attaches: c => ({ ourlet: { o: c.bassin }, fichu: { o: dans(c.crane, c.hoche, -4, -2), parent: c.hoche, a: -168 }, tablier: { o: dans(c.taille, c.aBuste, -4, 0, c.tb), parent: c.aBassin }, seau: { o: va(c.po1, p(0.8, -1.6)) } }),
  volte: { cotes: ['ou'], tete: ['fichu'], crane: 4.2 },
  oeil: c => [dans(c.crane, c.aTete, 2.2, 0.8, c.tf)],
  dessiner,
});
