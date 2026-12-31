/**
 * LE GISANT. Personne, n'importe qui : un drap, une tête nue, des mains trop grandes.
 * Même squelette que les vivants, couché : 0 degré est debout, -90 est sur le dos.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, plus, type Anim } from './pose';
import type { Plume } from './plume';
import { humain } from './humain';
import { dans, entre, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';

const gabarit: Gabarit = { cuisse: 10.6, tibia: 10.4, reins: 6, buste: 9.5, cou: 2, crane: 3.9, bras: 8.6, avant: 8.2, carrure: 0.6 };
/** b1, b2 : part du bras sortie du drap */
const base: PuppetPose = {
  ...REPOS, by: 3.4, bx: 1, bust: -88, dos: 1, cou: -2, tete: -84, m1x: 5, m1y: -1.6, m2x: 4, m2y: -1.4, f1x: 20.6, f2x: 19.4, f1y: 0.6, f2y: 1.4, g1: 0.7, g2: 1, k1: 0.4, k2: 0.4,
  rf: 0.17, ra: 1.9, bouche: 0.12, b1: 0, b2: 0, coupe: 0, chaine: 0,
  // vide : il n'y a plus personne sous le drap (1) ; pli : ce que l'étoffe se soulève quand on l'en tire
  vide: 0, pli: 0,
  // 1 : la main sait où elle va, le regard ne la mène plus
  seule: 0,
};
const { cles } = atelier(base), C = CONTACT.chaine;

const accroche: PuppetPose = { bust: -12, dos: 16, cou: 6, tete: -32, by: 4.6, bx: 1, b1: 1, b2: 1, c1: 1, c2: 1, t1x: C - 1, t1y: 28, t2x: C - 0.6, t2y: 33, a1: 8, a2: 8, o1: 0, o2: 0, k1: 0.5, k2: 0.5, chaine: 1, trem: 0.28, rf: 0.55, ra: 1.3, f1x: 19, f2x: 16.5, bouche: 0.2 };

/** Au plus bas, assis, tassé sur lui-même. */
const TASSE: PuppetPose = { by: 3.8, bx: 1, bust: -20, dos: 56, cou: 20, tete: 70, b1: 1, b2: 1, c1: 1, c2: 1, t1x: 8, t1y: 14, t2x: 7, t2y: 14, o1: 0, o2: 0, a1: 0, a2: 0, k1: 0.5, k2: 0.5, f1x: 16, f2x: 14, chaine: 0, trem: 0.8, bouche: 0.2, rf: 0.9, ra: 1.6 };

const anims: Record<string, Anim> = {
  // La poitrine se soulève, s'arrête trop longtemps, repart.
  respire: cles(11, true, [[0, {}], [3.2, { bouche: 0.12 }], [4.4, { bouche: 0.4, tete: -89 }], [5.4, { bouche: 0.1, tete: -84 }], [8, { tete: -83 }], [9.4, { b1: 0, m1x: 5 }]]),
  // Vers la lumière. Le cou n'a plus la force : il s'y prend à deux fois.
  tourne_tete: cles(3.2, false, [[0, {}], [0.6, { tete: -66, cou: 6 }], [0.95, { tete: -72, cou: 3 }], [1.9, { tete: -24, cou: 24, bust: -82, dos: 6 }], [3.2, { tete: -20, cou: 26, bouche: 0.25 }]]),
  // La main sort du drap, monte, retombe avant d'y être.
  tend_main: cles(7, false, [
    [0, { m1x: 5, m1y: -1.6 }], [0.7, { b1: 0.4, tete: -60, cou: 8 }], [1.7, { b1: 1, m1x: 8, m1y: 9, a1: -10, o1: 0.7, k1: 0.6, bust: -78, dos: 8, cou: 22, tete: -22, bouche: 0.35 }],
    [2.5, { m1x: 11, m1y: 11.6, o1: 1, a1: 0, bust: -74, k1: 0.2 }], [3.4, { m1x: 11.4, m1y: 11.8, o1: 1, bust: -73, b1: 1, tete: -20 }], [4.4, { m1x: 9.4, m1y: 6, o1: 0.5, a1: 50, k1: 0.8, bust: -79, tete: -28 }], [5, { m1x: 9, m1y: 5.4 }], [5.9, { m1x: 11, m1y: 11, o1: 1, a1: 0, k1: 0.2 }], [7, { m1x: 11, m1y: 11.6, o1: 1, a1: 0, k1: 0.2, bust: -74, tete: -22 }],
  ], { reprise: 2.5, plus: (t, q) => { const k = lisse(1.2, 2.2, t); plus(q, 'm1x', bruit(t * 9, 3) * 1 * k); plus(q, 'm1y', bruit(t * 8, 8) * 1 * k); } }),
  // Il se hisse sur un coude et tâtonne devant lui ; rien ne vient dans sa main : elle s'abat, et lui avec. Les yeux sont menés par le lieu (`lookAt`).
  cherche: cles(6, false, [
    [0, {}], [0.5, { b1: 0.5, tete: -56, cou: 8, m1x: 6, m1y: 4 }], [1.3, { by: 4.4, bust: -48, dos: 18, cou: 16, tete: -16, b1: 1, m1x: 12, m1y: 11, a1: -6, o1: 1, k1: 0.2, bouche: 0.45, b2: 0.8, m2x: 3, m2y: -7 }],
    [2, { bust: -42, m1x: 13.6, m1y: 9 }], [2.6, { bust: -45, m1x: 11.6, m1y: 13 }], [3.2, { bust: -41, m1x: 13.8, m1y: 10.4 }], [3.6, { bust: -46, m1x: 12, m1y: 8, o1: 0.7, bouche: 0.2 }],
    [4.05, { bust: -62, dos: 10, cou: 8, tete: -44, m1x: 11, m1y: -5, a1: 60, o1: 0.35, k1: 0.7, b2: 0.3 }, 'choc'], [4.9, { by: 3.4, bust: -86, dos: 2, cou: 0, tete: -78, m1x: 9, m1y: -2.4, a1: 10, b2: 0, bouche: 0.3 }], [6, { tete: -66, cou: -6, b1: 0.35 }],
  ], { fondu: 0.4, plus: (t, q) => { const k = lisse(1, 1.6, t) * (1 - lisse(3.4, 3.8, t)); plus(q, 'm1x', bruit(t * 7, 3) * 1.4 * k); plus(q, 'm1y', bruit(t * 6, 8) * 1.4 * k); q.rf = 0.7; } }),
  // Il y croit : dressé sur son coude, la main ouverte, il ne lâche plus ce qu'il regarde.
  se_tend: cles(5, false, [
    [0, {}], [0.5, { b1: 0.5, tete: -56, cou: 8, m1x: 6, m1y: 4 }], [1.4, { by: 4.4, bust: -46, dos: 18, cou: 16, tete: -16, b1: 1, m1x: 13, m1y: 10, a1: -6, o1: 1, k1: 0.2, bouche: 0.3, b2: 0.8, m2x: 3, m2y: -7 }], [3.2, { bust: -43, m1y: 11 }], [5, { bust: -46, m1y: 10 }],
  ], { reprise: 1.4, fondu: 0.5 }),
  // Les deux mains sur la coupe, comme un enfant.
  boit: cles(5, false, [
    [0, { m1x: 5, m1y: -1.6 }], [0.9, { bust: -46, dos: 18, cou: 10, tete: -20, b1: 1, b2: 1, m1x: 8, m1y: 3, m2x: 8.6, m2y: 4, a1: -30, a2: -30, o1: 0.4, o2: 0.4, coupe: 1, bouche: 0.4 }], [1.6, { tete: -34, m1x: 5, m1y: 4, m2x: 5.6, m2y: 5, bouche: 0.3 }],
    // par gorgées : la nuque part, la coupe suit ; puis il la baisse et reprend son souffle
    [2.4, { tete: -44, cou: 6, m1x: 5, m1y: 5, m2x: 5.6, m2y: 5.6, bust: -46, bouche: 0.3 }], [2.9, { tete: -54, cou: 3, m1x: 4, m1y: 6, m2x: 4.6, m2y: 6.6, bust: -42 }], [3.4, { tete: -28, cou: 12, m1x: 7, m1y: 1.4, m2x: 7.6, m2y: 2, bust: -50, bouche: 0.6 }],
    [3.9, { tete: -25, m1y: 0.8, m2y: 1.4, bust: -47 }], [4.5, { tete: -53, cou: 3, m1x: 4, m1y: 6, m2x: 4.6, m2y: 6.6, bust: -42, bouche: 0.3 }], [5, { tete: -44, cou: 6, m1x: 5, m1y: 5, m2x: 5.6, m2y: 5.6, bust: -46 }],
  ], { reprise: 2.4, plus: (t, q) => { q.ra = 0.6; q.rf = 0.5; } }),
  // On lui tient la coupe ; sa main monte quand même et s'arrête en route. À jouer avec laveuse.donne_boire, face à lui, 1 s après elle.
  boit_aide: cles(5, false, [
    [0, { m1x: 5, m1y: -1.6, bust: -81, tete: -58, cou: 12 }], [0.5, { bust: -78, tete: -52, cou: 10 }], [1.2, { bust: -46, dos: 18, cou: 10, tete: -20, bouche: 0.6 }], [1.6, { tete: -34, bouche: 0.4, b1: 1, m1x: 8, m1y: -5, a1: 10, o1: 0.5 }], [2.2, { m1x: 7, m1y: -2, k1: 0.7, o1: 0.3, cou: 7, tete: -40, bust: -46 }],
    [2.9, { tete: -51, cou: 4, m1y: -1, bust: -42, bouche: 0.3 }], [3.4, { tete: -29, cou: 12, m1y: -4.4, bust: -48, bouche: 0.6 }], [4.1, { tete: -50, cou: 4, m1y: -1, bust: -42, bouche: 0.3 }], [4.6, { tete: -31, cou: 11, m1y: -4, bust: -48, bouche: 0.5 }], [5, { tete: -40, cou: 7, m1x: 7, m1y: -2, bust: -46, bouche: 0.4 }],
  ], { reprise: 2.2, fondu: 0.7, plus: (t, q) => { q.ra = 0.6; q.rf = 0.5; } }),
  // Le corps entier se tend comme une corde. La bouche s'ouvre, rien n'en sort.
  terreur: cles(3, false, [
    [0, {}], [0.1, { tete: -80 }], [0.3, { by: 7, bust: -82, dos: -16, cou: -22, tete: -122, bouche: 1, b1: 1, b2: 1, m1x: 5, m1y: 12, m2x: 9.6, m2y: 10, a1: 60, a2: 60, o1: 1, o2: 1, k1: 0.9, k2: 0.9, f1x: 21.4, f2x: 20.6, g1: 0.2, g2: 0.2, ra: 0 }, 'choc'],
    [1.4, { by: 7.4, tete: -124, ra: 0 }], [3, { by: 6.6, m1y: 11, m2y: 9, dos: -14, bouche: 0.9, ra: 0.8 }],
  ], { fondu: 0.12, plus: (t, q) => { q.trem = 1.1 * lisse(0.25, 0.4, t) * (1 - 0.4 * lisse(1.6, 3, t)); q.rf = 1.3; } }),
  // Ils se sont accrochés à ce qui restait. Ils glissent, ils reprennent.
  retient_chaine: cles(5.4, true, [
    [0, accroche], [1.6, { bust: -16, tete: -38 }], [2.2, { t1y: 28, t2y: 33, bust: -17, by: 4.6 }], [2.5, { t1y: 24.6, t2y: 29.8, bust: -23, tete: -22, by: 3.8 }, 'choc'], [3, { t1x: C - 1, t1y: 24.6, o1: 0 }], [3.2, { t1x: C - 3.6, t1y: 30, o1: 0.8 }], [3.4, { t1x: C - 1, t1y: 34, o1: 0 }, 'choc'],
    [3.8, { t2x: C - 0.6, t2y: 29.8 }], [4, { t2x: C - 3, t2y: 33 }], [4.2, { t2x: C - 0.6, t2y: 33 }, 'choc'], [4.4, { t1y: 33.4, bust: -10, tete: -42, by: 4.8 }],
  ]),
  // Une goutte se forme derrière lui, là-haut. Une main lâche la chaîne et va la chercher, paume ouverte ; elle se referme trop tard, sur rien, et revient au fer. Les mêmes instants que la goutte (lavoir.ts, `GOUTTE`) : elle passe à hauteur de sa main à 2,1 s.
  soif: cles(3.5, false, [
    [0, accroche], [0, { seule: 1 }], [0.3, { bouche: 0.6, cou: 14 }], [0.34, { o1: 0.9, c1: 1 }], [0.6, { c1: 0, m1x: 1, m1y: -12, k1: -0.6 }], [1.05, { m1x: -14.6, m1y: -6, k1: -0.3, a1: -30, o1: 1, bust: -25, dos: 4, bouche: 1, by: 4.2 }], [2.04, { m1x: -16, m1y: -4.6, k1: -0.1, o1: 1, bust: -28 }],
    [2.16, { m1x: -15.4, m1y: -7, o1: 0 }, 'choc'], [2.5, { m1x: -15, m1y: -7.6, bouche: 0.9 }], [2.8, { bouche: 0.3, bust: -16, dos: 14, m1x: -6, m1y: -12, k1: -0.6 }], [3.15, { c1: 1, o1: 0.7, m1x: 5, m1y: 4, k1: 0.5 }], [3.3, { o1: 0 }, 'choc'], [3.5, accroche],
  ], { fondu: 0.25 }),
  // Les doigts s'ouvrent un par un, puis tout le poids s'en va.
  lache: cles(3.4, false, [
    [0, accroche], [0.5, { o1: 0.3, o2: 0.2, tete: -6 }], [0.9, { o1: 1, o2: 0.8, trem: 0.1, c1: 1, c2: 1, bust: -12, dos: 16 }], [1.3, { c1: 0, c2: 0, m1x: 9.6, m1y: 6, m2x: 10.6, m2y: 8, chaine: 1, a1: 20, a2: 20 }], [2.7, { chaine: 0 }], [2, { bust: -52, tete: -30, m1x: 10, m1y: -2, m2x: 11, m2y: 0 }],
    [3.4, { bust: -86, dos: 2, cou: 2, tete: -70, by: 3.4, bx: 1, m1x: 8, m1y: -3, m2x: 7, m2y: -2, a1: 0, a2: 0, o1: 0.4, o2: 0.3, f1x: 20.6, f2x: 19.4, rf: 0.2, ra: 1.8 }],
  ]),
  // ───── LA CLOCHE DU LAVOIR (lavoir.cloche.ts) ─────
  // Il l'a vue. Le corps se raidit, la chaîne lui file d'un cran entre les doigts, il se retient encore. La tête est menée par le lieu (`lookAt`).
  sursaute: cles(1.2, false, [
    [0, accroche], [0.1, { t1y: 31, t2y: 35.4, bust: -4, by: 5.6, o1: 0.6, o2: 0.5 }, 'choc'], [0.22, { t1y: 33.6, t2y: 38, bust: 1, by: 6.2, o1: 0, o2: 0, bouche: 0.9 }, 'choc'], [0.6, { bust: 0, by: 6 }], [1.2, { t1y: 33, t2y: 37.4, bust: -1, by: 6 }],
  ], { fondu: 0.3, plus: (t, q) => { q.trem = 0.9; q.rf = 1.2; } }),

  // Au-dessus de lui, la petite cloche descend. Il lâche, il se tasse loin d'elle, les deux bras sur le crâne.
  se_protege: cles(2.4, false, [
    [0, { ...accroche, t1y: 33, t2y: 37.4, bust: -1, by: 6 }], [0.1, { o1: 1, o2: 1 }], [0.16, { chaine: 1 }], [0.6, { chaine: 0.45 }], [1.2, { chaine: 0 }], [0.36, { t1x: 14, t1y: 25, t2x: 16, t2y: 26, bust: 10, dos: 26, cou: 14, tete: 40, by: 5 }], [0.62, { bust: 16, dos: 34, cou: 20, tete: 62, by: 4, t1x: 13.6, t1y: 20.4, t2x: 18.6, t2y: 20.2, k1: -0.4, k2: 1, a1: 70, a2: -40, o1: 0.2, o2: 0.2, bouche: 0.8 }, 'choc'], [2.4, { bust: 18, dos: 35, tete: 64 }],
  ], { fondu: 0.3, plus: (t, q) => { q.trem = 1 * lisse(0.4, 0.6, t); q.rf = 1.3; } }),
  // Il n'y a plus rien au-dessus d'eux. Les bras redescendent, la tête se relève, la poitrine se vide.
  respire_encore: cles(4, false, [
    [0, { ...TASSE, bust: 18, dos: 35, cou: 20, tete: 64, t1x: 13.6, t1y: 20.4, t2x: 18.6, t2y: 20.2, k1: -0.4, k2: 1, a1: 70, a2: -40, o1: 0.2, o2: 0.2 }], [0.8, { t1x: 14, t1y: 19, t2x: 16, t2y: 19, tete: 44, bust: 14, a1: 50, a2: 60 }], [1.5, { t1x: 12, t1y: 13, t2x: 10, t2y: 12, bust: 8, dos: 22, cou: 10, tete: 4, o1: 0.4, o2: 0.4 }], [2.3, { bust: 0, dos: 14, tete: -8, bouche: 0.6, ra: 2.6 }], [3.1, { bust: 10, dos: 24, tete: 22, bouche: 0.2 }], [4, { bust: 9, dos: 22, tete: 16, ra: 1.6, t1x: 12, t1y: 12, t2x: 10, t2y: 11 }],
  ], { fondu: 0.4, plus: (t, q) => { q.trem = 0.5 * (1 - lisse(0.8, 2, t)); q.rf = 0.45; } }),
  // L'expiration n'en finit pas. La tête roule. La main redescend, puis tombe.
  se_detend: cles(5, false, [
    [0, { b1: 1, m1x: 8, m1y: 9, o1: 0.5, a1: 20, bust: -84, tete: -80, bouche: 0.4, ra: 1.8 }], [1.5, { bouche: 0.55, tete: -90, m1x: 9, m1y: 7.4, a1: 40, o1: 0.4 }], [2.3, { m1x: 11, m1y: 5, a1: 60, o1: 0.3 }], [2.72, { m1x: 13, m1y: 0.4, a1: 10, o1: 0.35 }, 'choc'], [2.86, { m1y: 1.4 }], [3.02, { m1y: 0.4 }], [2.9, { tete: -86, cou: -2 }], [4.2, { tete: -52, cou: -8, bouche: 0.2 }], [5, { tete: -50, ra: 0.5, bouche: 0.14, bust: -88 }],
  ], { fondu: 0.8 }),
  // On l'emporte : quelqu'un d'autre le tient déjà (eteigneur.souleve, au même instant). Le drap vient un peu avec lui, retombe, et garde sa place.
  on_l_emporte: cles(3.6, false, [
    [0, { bust: -88, tete: -50, cou: -8 }], [2.3, { vide: 0, pli: 0 }], [2.4, { vide: 0.6 }], [2.62, { pli: 1 }], [2.95, { vide: 0.8, pli: 0.7 }], [3.3, { vide: 1, pli: 0 }, 'choc'],
  ], { fondu: 0.5 }),
};

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, a = c.air * q.ra! * 0.9, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), t = (x: number, y: number) => dans(c.taille, (c.aBuste + c.aBassin) / 2, x, y);
  const la = q.vide! < 0.5;
  if (la && q.b2! > 0.05) bras(pl, c, 2, q.b2!, 0);
  if (la) { pl.membre(c.taille, 3, c.nuque, 2.3); pl.membre(n(0, -1), 1.3, entre(c.nuque, c.crane, 0.7), 1.1); tete(pl, c, q.bouche!); if (i.forme === 1) barbe(pl, c, n, q.bouche!); if (i.forme === 2) natte(pl, c); }
  // le drap : un seul relief, de la poitrine aux orteils ; sans personne dessous, il ne reste que ses plis
  const pied = p(Math.max(c.ch1.u, c.ch2.u) + 0.6, 0), g = c.ge1.v > c.ge2.v ? c.ge1 : c.ge2;
  const etoffe = (a: P) => p(a.u, a.v <= 0 ? a.v : a.v * (1 - q.vide! * (0.62 + 0.14 * Math.sin(a.u * 0.9))) + q.pli! * 5 * Math.exp(-(((a.u + 4) / 9) ** 2)));
  pl.doux([n(2.6 + a * 0.4, -0.6), n(3.5 + a, -4), t(3 + a * 0.7, 1), dans(c.bassin, c.aBassin, 3, -1), p(g.u, g.v + 2.4), p((g.u + pied.u) / 2, (g.v + 7) / 2 + 0.6), p(pied.u - 1.4, 7), p(pied.u + 1.6, 6.2), p(pied.u + 2.2, 2.4), p(pied.u + 3.4, 0), p(g.u, -0.6), p(c.bassin.u, -0.6), p(Math.min(c.bassin.u - 3, n(-2, -3).u), Math.max(0, n(-2, -3).v - 1)), n(-1.8, -1)].map(etoffe), 0, 5);
  // l'ourlet brodé et deux grands plis
  pl.galon(p(c.bassin.u - 6, 1.5), p(pied.u + 1, 1.5));
  if (la) { pl.galon(p(g.u - 1, g.v + 0.4), p(g.u - 6, 2.6), 1, 90); pl.galon(p(pied.u - 1.4, 5.4), p(pied.u - 6, 2.8), 1, 90); }
  if (la && q.b1! > 0.05) bras(pl, c, 1, q.b1!, 90);
  if (q.coupe! > 0.5) { const m = va(entre(c.po1, c.po2, 0.5), p(0.6, 2.4)), k = (x: number, y: number) => dans(m, c.aTete * 0.7 - 4, x, y); pl.plein([k(-2.8, 1.6), k(2.8, 1.6), k(1.5, -1.6), k(-1.5, -1.6)]); }
}
/** le billot sous la nuque, resté là quand il se redresse, et la chaîne : du bois et du fer, ils ne fondent pas avec lui */
function meuble(pl: Plume, _: Corps, { q, t }: Instant) {
  pl.plein([p(-25, 0), p(-24.4, 1.9), p(-19.6, 1.9), p(-19, 0)]);
  if (q.chaine! > 0.02) chaine(pl, t, 14 + (1 - q.chaine!) * 60);
}
function bras(pl: Plume, c: Corps, n: 1 | 2, k: number, l: number) {
  const e = n === 1 ? c.ep1 : c.ep2, d = entre(e, n === 1 ? c.co1 : c.co2, k), m = entre(d, n === 1 ? c.po1 : c.po2, k);
  pl.membre(e, 1.4, d, 1.05, l); pl.membre(d, 1.05, m, 0.75, l); pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 1.05 * k, l);
}
/** crâne nu, joues creuses, la bouche qui tombe */
export function tete(pl: Plume, c: Corps, m: number) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  pl.plein([h(0.6, 4), h(2.4, 3.2), h(3.3, 1.7), h(3, 0.7), h(4.5, -0.6), h(3.4, -1.1), h(3.5, -1.7 + m * 0.6), h(2 - m * 1.4, -1.9 - m * 0.4), h(3 - m * 0.4, -2.5 - m * 2.4), h(2.5 - m * 0.6, -3.7 - m * 2), h(0.8 - m * 0.4, -3 - m * 1.4), h(-1.2, -2.2), h(-3, -0.8), h(-3.7, 1), h(-2.9, 3), h(-1.1, 4)]);
}
/** `forme` 1 : un vieil homme. La barbe part des joues et s'étale sur la poitrine. */
export function barbe(pl: Plume, c: Corps, n: (x: number, y: number) => P, m: number) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf); pl.plein([h(3.6 - m * 0.4, -2.4 - m * 2), h(4.2, -5.2 - m * 2), n(7.4, -4), n(6.8, -9.4), n(5.4, -12.4), n(4, -9), n(2.8, -4), h(-1.6, -2.6)], 40);
}
/** `forme` 2 : une grande fille, la tête lisse ; sa natte passe le billot et pend jusqu'au sol. La même que porte ensuite l'éteigneur. */
function natte(pl: Plume, c: Corps) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), o = h(-3, 2.4), b = p(Math.min(-25.6, o.u - 1.4), 3.4); pl.plein([h(2.6, 3), h(1, 4.8), h(-2, 4.7), h(-4.4, 2.4), h(-4.4, -0.6), h(-2.6, -2.4), h(-0.4, 1)]);
  pl.membre(o, 1.5, b, 1.2); pl.membre(b, 1.2, p(b.u - 0.8, 0.8), 0.7, 110);
}
/** `bas` : la chaîne lâchée remonte d'elle-même hors de vue */
function chaine(pl: Plume, t: number, bas: number) {
  for (let v = bas; v < 74; v += 4) { const x = C + 0.8 + Math.sin(t * 1.3 + v * 0.1) * 0.4; pl.trait(p(x, v), p(x, v + 1)); pl.trait(p(x - 1, v + 2), p(x - 1, v + 3)); pl.trait(p(x + 1, v + 2), p(x + 1, v + 3)); pl.point(p(x, v + 4)); }
}

export const gisant = humain({
  hauteur: 46, base, anims, gabarit, encre: 0.6, liens: {}, attaches: () => ({}),
  viser(q, cible, k) {
    // la main libre va vers la cible, à bout de bras ; elle se laisse prendre ou lâcher peu à peu, sinon elle saute quand le geste change
    const u = cible.u + 14, v = cible.v - 6, d = Math.hypot(u, v) || 1, l = Math.min(d, 16), g = k * 0.8 * (1 - q.seule!) * borne((q.b1! - 0.3) / 0.5) * (1 - borne(q.c1!)) * (1 - borne(2 * q.coupe!)); if (g <= 0) return;
    q.m1x = q.m1x! + (u / d * l - q.m1x!) * g; q.m1y = q.m1y! + (v / d * l - q.m1y!) * g;
  },
  oeil: c => [dans(c.crane, c.aTete, 1.9, 0.5, c.tf)],
  dessiner, meuble,
});
