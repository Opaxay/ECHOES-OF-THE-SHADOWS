/**
 * L'ÉTEIGNEUR. Un officiant sans visage : capuche haute, manches pendantes, étole ajourée. Au bout de sa hampe, une petite cloche de bronze.
 * Il ne fait rien vite. Ce qui épouvante les autres est, pour lui, un égard.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, lisse, mel, TAU, type Anim, type Cle } from './pose';
import { enveloppe, robe, type Plume } from './plume';
import { buste, humain, pas, vitesse, type DefHumain } from './humain';
import { dans, dir, entre, p, RAD, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';
import { Moule, tourner } from './volte';

const gabarit: Gabarit = { cuisse: 16.8, tibia: 16.2, reins: 7, buste: 13.4, cou: 2.4, crane: 4.6, bras: 12, avant: 11, carrure: 1.2 };
/** civiere : il est deux, et rien entre eux. hampe : (hx, hy) milieu de prise, ha inclinaison, hb écart des deux mains ; sac : corps porté dans les bras ; cierge, flamme */
const base: PuppetPose = { ...REPOS, by: 34.6, bust: 1, dos: 9, cou: 17, tete: 24, f1x: 2, f2x: -2.4, m1x: 3, m1y: -21, m2x: 5, m2y: -20, hampe: 1, hx: 12, hy: 40, ha: 2, hb: 5, sac: 0, civiere: 0, cierge: 0, flamme: 0, rf: 0.18, ra: 0.8,
  // il tourne (volte.ts) : angle de la tête, du buste, de l'ourlet, de la traîne, de la hampe à la prise et à la cloche, de chaque pied ; l1 l2 pied levé, sx le poids sur un côté, ev la robe qui s'évase
  yt: 0, yb: 0, yr: 0, yq: 0, yh: 0, yc: 0, y1: 0, y2: 0, l1: 0, l2: 0, sx: 0, ev: 0,
  // pare : une main quitte la hampe et lève sa manche entre la capuche et la lumière ; +1 d'un bord de l'image, -1 de l'autre
  pare: 0 };
const { cles } = atelier(base), F = CONTACT.flamme, FH = CONTACT.flammeHaut, HAUT = 26, BAS = 34;
const porteur: PuppetPose = { hampe: 0, sac: 1, bust: -5, dos: 6, cou: 18, tete: 30, m1x: 15, m1y: -10.6, m2x: 10, m2y: -13, a1: -30, a2: -30, o1: 0.4, o2: 0.4 };

/** La cloche descend sur une flamme qui n'est pas à lui. */
const VOILE: Cle[] = [
  [1.8, { hx: 13, hy: 41, ha: 42, hb: 6, bust: 4, tete: 26, cou: 17 }], [2.6, { hx: 11.6, hy: 34, ha: 68, bust: 9, tete: 32, hb: 7, dos: 9, by: 34.2 }], [3.4, { hx: 11.6, hy: 34, ha: 68.6, bust: 9, tete: 33, dos: 9 }],
  [4.3, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38 }], [5.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, cou: 17, dos: 9 }], [6, { tete: 50, cou: 24, dos: 14 }], [7.2, { tete: 51, cou: 24, dos: 14, hx: 10.6, hy: 30.7, ha: 79.6, hb: 7, by: 34.2 }],
];
/** De l'autre côté : tout ce qui tourne part de là, et finit à 0. */
const AUTRE: PuppetPose = { yt: 180, yb: 180, yr: 180, yq: 180, yh: 180, yc: 180, y1: 180, y2: 180 };

/**
 * CE QU'UNE LUMIÈRE LUI FAIT. Pas un geste : une balance, que l'on parcourt à la main dans les deux sens (`allure` 0). 0 : elle l'éblouit, il se détourne et lève sa manche ; 1 : il ne se passe rien ; 2 : il fait presque noir, il est penché sur nous.
 * `a` : jusqu'où la capuche tourne vers nous ; `s` : de quel bord de l'image nous sommes.
 */
const balance = (a: number, s: 1 | -1): Anim => cles(2, false, [
  [0, { yt: -44 * s, yb: -26 * s, yh: -10, yc: -6, yr: -8 * s, pare: s, bust: 13 * s, tete: 24 + 34 * s, cou: 17 + 12 * s, dos: 9 + 6 * s, hx: 14, hy: 38.6, ha: 2 + 9 * s, by: 33.4 }],
  [0.52, { yt: -33 * s, yb: -18 * s, pare: 0.96 * s, bust: 7.5 * s }], [0.82, { pare: 0, yt: -8 * s, yb: -4 * s }],
  [1, { yt: 0, yb: 0, yh: 0, yc: 0, yr: 0, yq: 0, y1: 0, y2: 0, pare: 0, bust: 1, tete: 24, cou: 17, dos: 9, hx: 12, hy: 40, ha: 2, by: 34.6 }],
  [1.3, { yt: 0.62 * a, yb: 0.2 * a, yr: 0.04 * a, yh: 0.1 * a, yc: 0.12 * a, tete: 30, bust: 2 }],
  [1.6, { yt: 0.9 * a, yb: 0.62 * a, yr: 0.2 * a, y1: 0.3 * a, y2: 0.1 * a, yh: 0.24 * a, yc: 0.26 * a, yq: 0.06 * a, bust: 10, tete: 42, cou: 21, dos: 13, hy: 40.4, ha: 16 }],
  // la cloche descend d'abord le long de lui, puis passe devant et vient au-dessus de nous : jamais devant ses yeux
  [1.82, { yh: 0.46 * a, yc: 0.44 * a, ha: 46, hx: 13 }],
  [2, { yt: a, yb: 0.92 * a, yr: 0.42 * a, y1: 0.6 * a, y2: 0.3 * a, yh: 0.8 * a, yc: 0.86 * a, yq: 0.18 * a, bust: 19, tete: 52, cou: 25, dos: 16, hx: 14, hy: 37.6, ha: 68, by: 33.4 }],
], { fondu: 0.3 });

const anims: Record<string, Anim> = {
  debout: cles(8, true, [[0, {}], [4, { ha: 3, tete: 27 }]]),
  // Un pas, un arrêt. Un pas, un arrêt. La cloche marque le temps mort.
  marche: { duree: 2.1, boucle: true, vitesse: vitesse(6.6, 0.68, 2.1), jeu: (t, q) => {
    const f = t / 2.1, g = f - 0.06 * Math.sin(f * TAU * 2), c = Math.cos(f * TAU * 2); Object.assign(q, { bust: 2, tete: 25 + 2 * c, hy: 40 - 1.2 * (0.5 + 0.5 * c), ha: 2 + 1.4 * Math.sin(f * TAU) }); pas((g + 1) % 1, q, 6.6, 2, { bob: 1.2, appui: 0.68 });
  } },
  // La cloche descend, s'arrête au-dessus de la flamme le temps d'un regard, et la couvre comme on ferme des yeux.
  couvre_flamme: cles(7.6, false, [
    [0, { cierge: 1, flamme: 1 }], [1.6, { hx: 13, hy: 41, ha: 42, hb: 6, bust: 4, tete: 26, cou: 17 }], [2.4, { hx: 11.6, hy: 34, ha: 68, bust: 9, tete: 32, hb: 7, dos: 9, by: 34.2 }], [3.3, { hx: 11.6, hy: 34, ha: 68.6, bust: 9, tete: 33, dos: 9, flamme: 1 }],
    [4.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, flamme: 1 }], [4.26, { flamme: 0 }], [5.2, { hx: 10.6, hy: 30.6, ha: 80, bust: 13, tete: 38, cou: 17, dos: 9 }], [5.8, { tete: 50, cou: 24, dos: 14 }], [6.8, { tete: 51, cou: 24, dos: 14, hx: 10.6, hy: 30.8, ha: 79 }], [7.6, { hx: 12, hy: 37, ha: 58, tete: 34, cou: 17, bust: 6 }],
  ], { evts: [{ t: 4.22, nom: 'eteint' }] }),
  // Le même geste, sur une flamme qu'il n'a pas apportée : elle est dans le lieu, sous la cloche. Il ne la relève pas.
  voile: cles(7.2, false, [[0, {}], [0.5, { ha: 0.6, hy: 40.4 }], ...VOILE], { evts: [{ t: 4.22, nom: 'eteint' }], fondu: 0.6 }),
  // DEMI-TOUR (retourner `facing` en le lançant). Il s'enfonce d'abord, du côté qu'il va quitter. La capuche part, l'épaule l'arrache à sa place, un pied s'ouvre, l'autre fait le tour ; la hampe suit le corps, la cloche suit la hampe, et la traîne arrive quand tout est fini.
  volte: cles(2.3, false, [
    [0, AUTRE], [0.12, { yt: 180 }], [0.42, { yt: 128 }], [0.7, { yt: 66 }], [1.02, { yt: 18 }], [1.3, { yt: 0 }],
    [0.2, { yb: 180 }], [0.6, { yb: 126 }], [0.95, { yb: 52 }], [1.24, { yb: 10 }], [1.46, { yb: 0 }],
    [0.32, { yr: 180, yh: 180 }], [0.74, { yr: 122, yh: 132 }], [1.12, { yr: 40, yh: 54 }], [1.4, { yr: 6, yh: 10 }], [1.62, { yr: 0, yh: 0 }],
    [0.4, { yc: 180 }], [0.8, { yc: 146 }], [1.14, { yc: 78 }], [1.42, { yc: 20 }], [1.72, { yc: 0 }],
    [0.5, { yq: 180 }], [1, { yq: 148 }], [1.4, { yq: 70 }], [1.75, { yq: 16 }], [2.1, { yq: 0 }],
    [0.3, { y1: 180, l1: 0 }], [0.46, { l1: 2.6 }], [0.62, { y1: 74, l1: 0 }, 'choc'], [0.7, { y2: 180, l2: 0 }], [0.92, { l2: 3.2 }], [1.12, { y2: 8, l2: 0 }, 'choc'], [1.24, { y1: 74, l1: 0 }], [1.38, { l1: 2 }], [1.52, { y1: 0, l1: 0 }, 'choc'], [1.6, { y2: 0 }],
    [0.24, { sx: 2, by: 33 }], [0.46, { by: 34.9 }], [0.64, { sx: -1.8, by: 32.7 }, 'choc'], [0.92, { by: 35 }], [1.14, { sx: 2.2, by: 32.6 }, 'choc'], [1.36, { by: 34.6 }], [1.54, { sx: -0.6, by: 33.5 }, 'choc'], [1.95, { sx: 0, by: 34.8 }], [2.3, { by: 34.6 }],
    [0.24, { bust: -1.5, ev: 0 }], [0.8, { bust: 4 }], [1.1, { ev: 2.2 }], [1.3, { bust: 5 }], [1.7, { bust: 0, ev: 0.6 }], [2.1, { bust: 1, ev: 0 }], [0.3, { tete: 30 }], [0.8, { tete: 18 }], [1.6, { tete: 27 }], [2.3, { tete: 24 }],
    [0.3, { hy: 40, ha: 2 }], [0.76, { hy: 41.6, ha: 5 }], [1.2, { hy: 41, ha: 6 }], [1.6, { hy: 39.4, ha: 0.6 }], [2.1, { hy: 40, ha: 2 }],
  ], { fondu: 0.3, volte: true, evts: [{ t: 0.62, nom: 'pas' }, { t: 1.12, nom: 'pas' }, { t: 1.52, nom: 'pas' }] }),
  // Nous sommes déjà du côté où il regardait : il n'a qu'à nous trouver.
  fait_face: cles(2.3, false, [
    [0, {}], [0.12, { yt: 0 }], [0.6, { yt: 46 }], [1.05, { yt: 70 }], [1.5, { yt: 66 }], [0.3, { yb: 0 }], [0.8, { yb: 24 }], [1.35, { yb: 42 }], [0.5, { yr: 0, yh: 0 }], [1, { yr: 12, yh: 14 }], [1.6, { yr: 27, yh: 31 }], [0.6, { yc: 0 }], [1.15, { yc: 12 }], [1.8, { yc: 30 }], [0.9, { yq: 0 }], [2.1, { yq: 16 }],
    [0.5, { l1: 0, y1: 0 }], [0.72, { l1: 2.4 }], [0.94, { l1: 0, y1: 40 }, 'choc'], [1.1, { l2: 0, y2: 0 }], [1.3, { l2: 2 }], [1.5, { l2: 0, y2: 22 }, 'choc'],
    [0.3, { sx: -1.4, by: 33.2 }], [0.72, { by: 34.9 }], [0.96, { sx: 1.6, by: 33 }, 'choc'], [1.3, { by: 34.6 }], [1.52, { sx: 0, by: 33.7 }, 'choc'], [2, { by: 34.6 }], [0.3, { bust: -0.5 }], [1, { bust: 4 }], [1.8, { bust: 2.4, tete: 28 }],
  ], { fondu: 0.3, evts: [{ t: 0.94, nom: 'pas' }, { t: 1.5, nom: 'pas' }] }),
  // Nous sommes derrière lui ; nous sommes devant lui.
  balance_dos: balance(146, 1), balance_face: balance(40, -1),
  // `voile`, quand il arrive du mauvais côté : la hampe se lève, tout le corps passe dessous, et la cloche fait le tour de nous avant de descendre.
  volte_voile: cles(7.2, false, [
    [0, AUTRE], [0.1, { yt: 180 }], [0.5, { yt: 96 }], [0.9, { yt: 24 }], [1.2, { yt: 0 }], [0.14, { yb: 180 }], [0.5, { yb: 134 }], [0.92, { yb: 48 }], [1.24, { yb: 8 }], [1.5, { yb: 0 }],
    [0.26, { yr: 180, yh: 180 }], [0.66, { yr: 124, yh: 130 }], [1.08, { yr: 40, yh: 48 }], [1.4, { yr: 6, yh: 8 }], [1.65, { yr: 0, yh: 0 }], [0.34, { yc: 180 }], [0.76, { yc: 140 }], [1.16, { yc: 62 }], [1.52, { yc: 12 }], [1.8, { yc: 0 }], [0.45, { yq: 180 }], [0.95, { yq: 146 }], [1.4, { yq: 66 }], [1.8, { yq: 14 }], [2.2, { yq: 0 }],
    [0.24, { y1: 180, l1: 0 }], [0.4, { l1: 2.6 }], [0.56, { y1: 74, l1: 0 }, 'choc'], [0.64, { y2: 180, l2: 0 }], [0.86, { l2: 3.2 }], [1.06, { y2: 8, l2: 0 }, 'choc'], [1.2, { y1: 74, l1: 0 }], [1.36, { l1: 2 }], [1.52, { y1: 0, l1: 0 }, 'choc'], [1.6, { y2: 0 }],
    [0.2, { sx: 1.6, by: 33.2 }], [0.4, { by: 34.9 }], [0.58, { sx: -1.8, by: 32.8 }, 'choc'], [0.86, { by: 35 }], [1.08, { sx: 2, by: 32.7 }, 'choc'], [1.34, { by: 34.6 }], [1.54, { sx: -0.4, by: 33.6 }, 'choc'], [1.95, { sx: 0, by: 34.5 }], [0.5, { ev: 0 }], [1.06, { ev: 2.2 }], [1.7, { ev: 0.4 }], [2.1, { ev: 0 }],
    [0.2, { hy: 40, ha: 1 }], [0.7, { hy: 43, ha: 6 }], [1.2, { hy: 42.6, ha: 20 }], ...VOILE,
  ], { fondu: 0.3, volte: true, evts: [{ t: 0.56, nom: 'pas' }, { t: 1.06, nom: 'pas' }, { t: 1.52, nom: 'pas' }, { t: 4.22, nom: 'eteint' }] }),
  // Aux vivants il parle avec sa hampe : elle s'écarte, le corps descend derrière elle, et reste en bas le temps d'un souffle.
  saluer: cles(5, false, [
    [0, {}], [0.5, { hy: 41, ha: -1, bust: -1 }], [1.3, { hx: 17, hy: 37.6, ha: 6 }], [1.7, { bust: 17, by: 33.4, bx: -2.6 }], [1.9, { dos: 17, cou: 25 }], [2.2, { tete: 58 }], [3, { hx: 17, hy: 37.2, ha: 6.6, bust: 17.6, tete: 59, cou: 25, dos: 17, by: 33.3, bx: -2.6 }], [4, { bust: 1, by: 34.6, bx: 0 }], [4.4, { dos: 9, hx: 12, hy: 40, ha: 2 }], [4.8, { cou: 17 }], [5, { tete: 26 }],
  ], { fondu: 0.6, evts: [{ t: 2.2, nom: 'salue' }] }),
  // `fondu` long : s'il vient de couvrir une flamme, la hampe se relève pendant que la tête descend
  incline_tete: cles(4, false, [[0, {}], [1.2, { tete: 54, cou: 28, dos: 15, bust: 5, hx: 14.4, hy: 37, ha: 17 }], [2.6, { tete: 56, cou: 29, dos: 15, bust: 5, hx: 14.4, hy: 37, ha: 17.6 }], [4, { tete: 24, cou: 17, dos: 9, bust: 1, hx: 12, hy: 40, ha: 2 }]], { fondu: 1.8 }),
  // Non. Une seule fois, et sans hâte. Il ne refuse rien, il constate.
  non_de_la_tete: cles(4.4, false, [
    [0, {}], [0.7, { tete: 14, cou: 13, tf: 1 }], [1.4, { tf: 0.26, tete: 10, hx: 12.6 }], [2.15, { tf: 1, tete: 12 }], [2.8, { tf: 0.26, tete: 10 }], [3.4, { tf: 1, tete: 16, hx: 12 }], [4.4, { tete: 30, cou: 18, dos: 10 }],
  ], { fondu: 0.5 }),
  // La cloche s'écarte, la capuche s'approche. Il écoute s'il reste un souffle, comme on écoute à une porte.
  penche_ecoute: cles(6, true, [
    [0, { hx: 17.4, hy: 37, ha: 13, hb: 5, bust: 21, dos: 18, cou: 24, tete: 48, bx: -6.4, by: 32.6, f1x: 4.4, f2x: -6 }], [1.8, { bust: 23, tete: 52 }], [2.6, { tete: 52, bust: 23 }], [3.1, { tete: 38, cou: 20 }], [4, { tete: 37, cou: 20, bust: 22 }], [4.8, { tete: 47, cou: 24 }],
  ], { fondu: 1.1 }),
  // Deux officiants au même pas, une toile tendue entre eux, vide. Les sangles pendent.
  civiere: { duree: 2, boucle: true, vitesse: vitesse(6, 0.66, 2), jeu: (t, q) => { const f = t / 2, c = Math.cos(f * TAU * 2); Object.assign(q, { hampe: 0, civiere: 1, bust: 1, tete: 26 + 2 * c, m1x: 2.6, m1y: -21.4 + 0.5 * c, m2x: 3.4, m2y: -21 + 0.5 * c, o1: 0, o2: 0 }); pas(f, q, 6, 1.8, { bob: 1.4, appui: 0.66 }); } },
  // Il le porte comme on porte un enfant endormi. Un bras a glissé du linceul.
  emporte: { duree: 2, boucle: true, vitesse: vitesse(6, 0.66, 2), jeu: (t, q) => { const f = t / 2, c = Math.cos(f * TAU * 2); Object.assign(q, porteur); q.tete = 30 + 2 * c; q.m1y! += 0.5 * c; q.m2y! += 0.5 * c; pas(f, q, 6, 1.8, { bob: 1.4, appui: 0.66 }); } },
};

const cloche = (o: P, a: number, k = 1) => { const h = (x: number, y: number) => dans(o, a, x * k, y * k); return [h(0, 0.6), h(1.6, 0), h(2.5, -1.6), h(2.9, -4), h(4.4, -6.4), h(4.4, -7.2), h(-4.4, -7.2), h(-4.4, -6.4), h(-2.9, -4), h(-2.5, -1.6), h(-1.6, 0)]; };

/** demi-écart des deux porteurs */
const CIVIERE = 24;

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  if (i.q.civiere! < 0.5) { if (ANGLES.some(k => Math.abs(i.q[k]!) > 0.4)) tournant(pl, c, i); else officiant(pl, c, i, capuche); return; }
  const m = c.po1.v + 0.4, s = i.c.ourlet!.pts[1]!.u - c.bassin.u;
  pl.decaler(-CIVIERE, () => officiant(pl, c, i, capuche));
  const g = p(c.po1.u - CIVIERE - 5, m), d = p(c.po1.u + CIVIERE + 6, m), l = (k: number, v = 0) => p(g.u + (d.u - g.u) * k, m - v);
  pl.doux([l(0.2, -0.4), l(0.8, -0.4), l(0.77, 2), l(0.5, 3.2), l(0.23, 2)]); pl.membre(g, 0.85, d, 0.85);
  for (const k of [0.4, 0.6]) pl.ligne([l(k, 2.6), p(l(k).u + s * 0.4, m - 6), p(l(k).u + s, m - 9)]);
  pl.decaler(CIVIERE, () => officiant(pl, c, i, capuche));
}
/** la robe, l'étole, la hampe ; `tete` : ce qu'il a sur les épaules (l'ancien, lui, a rejeté son capuchon) */
export function officiant(pl: Plume, c: Corps, i: Instant, tete: (pl: Plume, c: Corps, i: Instant) => void) {
  const q = i.q, ch = i.c, lag = ch.ourlet!.pts[1]!.u - c.bassin.u, haut = va(p(q.hx!, q.hy!), dir(q.ha!), HAUT);
  if (q.cierge! > 0.5) cierge(pl, q.flamme!, i.t);
  if (q.hampe! > 0.5) {
    const bas = va(p(q.hx!, q.hy!), dir(q.ha!), -BAS), b = ch.cloche!.pts;
    pl.membre(bas, 0.8, haut, 0.7); pl.membre(haut, 0.8, b[0]!, 0.7);
    const a = Math.atan2(b[1]!.u - b[0]!.u, b[0]!.v - b[1]!.v) * -180 / Math.PI; pl.trait(b[0]!, dans(b[0]!, a, 0, -1.6)); pl.plein(cloche(dans(b[0]!, a, 0, -1.4), a)); pl.galon(dans(b[0]!, a, -2.4, -6), dans(b[0]!, a, 2.8, -6), 2);
  }
  manche(pl, c, 2, 0, ch.manche2!.pts);
  // robe à traîne : l'ourlet balaie, les pieds ne se voient pas
  const tr = ch.traine!.pts, [ar, av] = robe(pl, c, { hanche: 5, genou: 4.6, ourlet: 8.4, sol: 0, tombe: 1 }, lag);
  pl.plein(enveloppe([[c.ge1, 2], [c.ge2, 2], [tr[1]!, 0.8], [tr[2]!, 0.5], [p(ar.u + 3, 0), 0]]));
  pl.galon(p(ar.u + 1, 3.4), p(av.u - 1.4, 3.4)); pl.galon(p(ar.u + 2, 5.4), p(av.u - 2, 5.4), 4);
  buste(pl, c, { hanche: 4.6, taille: 3.8, poitrine: 4, dos: 3.6, epaule: 3.4 });
  // étole : deux pans de jours en croix, de la gorge aux genoux
  for (let k = 0; k < 5; k++) { const o = entre(dans(c.nuque, c.aBuste, 1.6, -6), dans(c.bassin, c.aBassin, 2, -12), k / 4); pl.ajour(o); pl.ajour(va(o, p(0, 1))); }
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y); // une pèlerine évasée
  pl.plein([n(1.8, 1.4), n(-2.6, 1.4), n(-4.8, -1.4), n(-5.6, -4.6), n(-6.2, -9), n(5, -8.4), n(4.8, -3.6), n(3.8, -0.6)], 60); pl.galon(n(-5.4, -7.4), n(4.6, -6.8), 2);
  tete(pl, c, i);
  if (q.sac! > 0.5) { if (i.forme === 1) fillePortee(pl, c, ch.brasMort!.pts, ch.cheveux!.pts); else corpsPorte(pl, c, ch.brasMort!.pts, ch.jambes!.pts); }
  manche(pl, c, 1, 80, ch.manche1!.pts);
}
/** ce qui tourne ; de l'autre bord, le même angle se compte à l'envers */
const ANGLES = ['yt', 'yb', 'yr', 'yq', 'yh', 'yc', 'y1', 'y2'] as const;
/** De combien pend la cloche hors de l'aplomb, en degrés, vers l'avant. Lourde : passé un certain élan, elle ne monte plus. */
const penche = (ch: Instant['c']) => { const [o, b] = ch.cloche!.pts as [P, P]; return 27 * Math.tanh(Math.atan2(b.u - o.u, o.v - b.v) / RAD / 27); };
const moule = new Moule(), sin = (y: number) => Math.sin(y * RAD);
/** Le même officiant, entre deux profils. */
function tournant(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, m = moule, lag = ch.ourlet!.pts[1]!.u - c.bassin.u, { yt, yb, yr, yq, yh, yc } = q as Record<(typeof ANGLES)[number], number>, cote = (v: number) => q.sx! * borne(v / 46), en = (a: P, y: number, r = 0) => { const o = tourner(a, y, r); return p(o.u + cote(o.v), o.v); };
  const hampe = () => {
    const bas = en(va(p(q.hx!, q.hy!), dir(q.ha!), -BAS), yh), haut = en(va(p(q.hx!, q.hy!), dir(q.ha!), HAUT), yc), b = ch.cloche!.pts, a = -penche(ch);
    pl.membre(bas, 0.8, haut, 0.7); pl.membre(haut, 0.8, b[0]!, 0.7); pl.trait(b[0]!, dans(b[0]!, a, 0, -1.6)); pl.plein(cloche(dans(b[0]!, a, 0, -1.4), a), 110); pl.galon(dans(b[0]!, a, -2.4, -6), dans(b[0]!, a, 2.8, -6), 2);
  };
  const devant = sin(yh) > 0.3; if (!devant) hampe();
  // les pieds : un seul se soulève à la fois, et la robe avec lui
  const leve: [number, number] = [0, 0]; for (const [l, y, u, r] of [[q.l1!, q.y1!, q.f1x!, 3.2], [q.l2!, q.y2!, q.f2x!, -3.2]] as const) if (l > 0.2) { const o = tourner(p(u, l * 0.6), y, r), k = Math.cos(y * RAD); leve[o.u < 0 ? 0 : 1] = l; pl.plein([p(o.u - 1.7 + Math.min(0, k * 3), o.v), p(o.u + 1.7 + Math.max(0, k * 3), o.v), p(o.u + 1.5 + Math.max(0, k * 2), o.v + 2), p(o.u - 1.5 + Math.min(0, k * 2), o.v + 3)]); }
  const R = m.vider(), [ar] = robe(R, c, { hanche: 5, genou: 4.6, ourlet: 8.4, sol: 0, tombe: 1 }, lag); buste(R, c, { hanche: 4.6, taille: 3.8, poitrine: 4, dos: 3.6, epaule: 3.4 });
  const vrille = (v: number) => mel(yr, yb, lisse(12, 48, v)), ample = (v: number) => q.ev! * borne(1 - v / 24) ** 1.5;
  m.peindre(pl, { angle: vrille, large: v => v < 34 ? mel(9.8, 6.4, (v / 34) ** 0.8) : mel(6.4, 5.4, lisse(34, 42, v)) + 1.4 * lisse(42, 52, v), ample, cote, leve });
  // étole : de face, ses deux pans s'écartent
  const pans: P[] = []; for (let k = 0; k < 5; k++) { const o = entre(dans(c.nuque, c.aBuste, 1.6, -6), dans(c.bassin, c.aBassin, 2, -12), k / 4), y = vrille(o.v), s = Math.max(0, sin(y)); for (const r of s > 0.25 ? [-1.9, 1.9] : [0]) pans.push(en(p(mel(o.u, m.avant(o.v) - 1, s), o.v), y, r)); }
  const [g3, d3] = m.bords(3.5), [g5, d5] = m.bords(5.5);
  const tr = ch.traine!.pts, T = m.vider(), g = c.ge1.u < c.ge2.u ? c.ge1 : c.ge2; T.plein(enveloppe([[p(Math.min(0, g.u), g.v), 2], [tr[1]!, 0.8], [tr[2]!, 0.5], [p(ar.u + 3, 0), 0]])); m.peindre(pl, { angle: () => yq, large: v => 6.8 * borne(1 - v / 17) ** 0.7, leve });
  pl.galon(p(g3 + 1, 3.4), p(d3 - 1.4, 3.4)); pl.galon(p(g5 + 2, 5.4), p(d5 - 2, 5.4), 4);
  for (const o of pans) { pl.ajour(o); pl.ajour(va(o, p(0, 1))); }
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  m.vider().plein([n(1.8, 1.4), n(-2.6, 1.4), n(-4.8, -1.4), n(-5.6, -4.6), n(-6.2, -9), n(5, -8.4), n(4.8, -3.6), n(3.8, -0.6)]); m.peindre(pl, { angle: () => yb, large: v => 2.6 + 6.6 * Math.sqrt(borne((c.nuque.v + 1.6 - v) / 11)), cote }, 60);
  const [gp, dp] = m.bords(c.nuque.v - 7); pl.galon(p(gp + 1, c.nuque.v - 7), p(dp - 1, c.nuque.v - 7), 2);
  capuche(m.vider(), c, i); m.peindre(pl, { angle: () => yt, large: v => v > c.crane.v ? 4.5 * Math.sqrt(borne(1 - ((v - c.crane.v) / 6.2) ** 2, 0.04)) : mel(4.5, 5.2, borne((c.crane.v - v) / 7)), cote });
  // l'ouverture de la capuche : un creux. Le bord reste discret, sans quoi il lui fait une bouche
  const s = sin(yt); if (s > 0.3) { const o = en(h(2.6, 0.2), yt), l = 2.9 * s; pl.plein(Array.from({ length: 12 }, (_, k) => p(o.u + l * Math.cos(k / 12 * TAU), o.v - 0.4 + 3.6 * Math.sin(k / 12 * TAU))), 100 * s); }
  if (devant) hampe();
  const bras = (k: 1 | 2) => { const r = k === 1 ? 1 : -1, y = mel(yb, yh, 0.5), C = { ...c } as Corps, e = k === 1 ? 'ep1' : 'ep2', d = k === 1 ? 'co1' : 'co2', o = k === 1 ? 'po1' : 'po2'; C[e] = en(c[e], yb, 5 * r); C[d] = en(c[d], y, 6.2 * r); C[o] = en(c[o], yh, 0.6 * r); const a = c[k === 1 ? 'am1' : 'am2']; C[k === 1 ? 'am1' : 'am2'] = Math.atan2(sin(a) * Math.cos(yh * RAD), Math.cos(a * RAD)) / RAD; let pend = ch[k === 1 ? 'manche1' : 'manche2']!.pts.map(a => en(a, yh, 2.2 * r));
    // la manche levée : elle se dresse dans l'image, du côté d'où vient la lumière, et l'étoffe pend du poignet au coude
    const g = borne((q.pare ?? 0) * r); if (g > 0) { const t = en(c.crane, yt), m0 = C[o], vers = (a: P, u: number, v: number) => p(mel(a.u, t.u - r * u, g), mel(a.v, t.v + v, g)); C[o] = vers(m0, 9.6, 4.4); C[d] = vers(C[d], 13.6, -6.6); pend = pend.map((a, n) => { const b = va(C[o], p(-r * 4.2 * n, 2 - 7.5 * n)); return p(mel(a.u, b.u, g), mel(a.v, b.v, g)); }); }
    manche(pl, C, k, 80 + 30 * Math.max(0, sin(y)), pend); };
  bras(2); bras(1);
}
/** une capuche à pointe : dessous, un creux, pas de visage */
function capuche(pl: Plume, c: Corps, i: Instant) {
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y), h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), pt = surTete(c, i.c.pointe!.pts);
  pl.plein([h(3.9, 1), h(3.6, 2.8), h(2.2, 4.4), h(0, 5.2), h(-2.4, 4.8), pt[1]!, h(-4.4, 1.2), n(-4.6, 0), n(-5, -2.6), n(3.8, -2), h(3.2, -4), h(2.2, -2), h(2.4, -0.4)]);
}
/** manche large : elle pend du poignet comme un drapeau sans vent */
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number, pend: P[]) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2;
  pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 1); pl.membre(e, 2.5, k, 2.4); pl.membre(k, 2.2, entre(k, m, 0.95), 1.7, l);
  pl.plein([entre(k, m, 0.3), entre(k, m, 1), pend[1]!, pend[2]!], l);
}
function cierge(pl: Plume, f: number, t: number) {
  pl.plein([p(F - 3, 0), p(F + 3, 0), p(F + 1, 1.6), p(F - 1, 1.6)]); pl.membre(p(F, 1), 0.7, p(F, FH - 9), 0.7); pl.plein([p(F - 2.4, FH - 8.4), p(F + 2.4, FH - 8.4), p(F + 1, FH - 9.8), p(F - 1, FH - 9.8)]); pl.membre(p(F, FH - 9), 1, p(F, FH - 3), 1);
  if (f > 0.4) { const s = Math.sin(t * 13) * 0.5; pl.trait(p(F, FH - 1.6), p(F + s, FH + 0.6)); for (const v of [-1.4, -0.4, 0.6]) pl.oeil(p(F + (v > 0 ? s : 0), FH + v), f); }
}
/** Le corps d'un petit : la tête contre l'épaule de l'officiant, les genoux sur son bras, les pieds qui se balancent. */
function corpsPorte(pl: Plume, c: Corps, bras: P[], jambes: P[]) {
  const t = dans(c.nuque, c.aBuste, 7.6, -2.4), f = va(entre(c.po2, c.po1, 0.4), p(0, 2.4)), g = jambes[0]!;
  pl.membre(bras[0]!, 1, bras[1]!, 0.8); pl.membre(bras[1]!, 0.8, bras[2]!, 0.7);
  pl.plein(enveloppe([[p(t.u + 0.6, t.v - 5.4), 2.4], [f, 3]]), 80); pl.membre(f, 2.6, g, 1.8, 80);
  for (const d of [0, 1.8]) { const a = va(jambes[1]!, p(d, d * 0.3)), b = va(jambes[2]!, p(d, d * 0.3)); pl.membre(va(g, p(d * 0.5, 0)), 1.2, a, 0.9); pl.membre(a, 0.9, b, 0.7); pl.membre(b, 0.8, va(b, p(2.4, -0.6)), 0.6); }
  pl.rond(t, 3.7, 80);
}

/** Une autre que lui, au premier regard : grande, maigre, couchée en travers des bras, les genoux hauts, et une longue chevelure qui pend. (`forme` 1) */
const epaules = (c: Corps) => va(c.po1, p(6, 5)), visage = (c: Corps) => va(epaules(c), p(6.2, 0.6));
function fillePortee(pl: Plume, c: Corps, bras: P[], cheveux: P[]) {
  const s = epaules(c), t = visage(c), h = va(c.po1, p(-2.4, 2.4)), g = va(c.po1, p(-7.4, 9.4));
  for (const d of [0, 1.8]) { const b = va(g, p(d - 1.6, -10.4 + d)); pl.membre(va(g, p(d, -0.4 * d)), 1.7, b, 1, 90); pl.membre(b, 0.9, va(b, p(2.4, -1.2)), 0.6, 90); }
  pl.membre(va(s, p(-1, -0.6)), 1.1, bras[1]!, 0.85); pl.membre(bras[1]!, 0.85, bras[2]!, 0.65);
  pl.plein(enveloppe([[g, 1.9], [h, 2.9]]), 80); pl.plein(enveloppe([[h, 2.9], [va(entre(h, s, 0.6), p(0, 0.6)), 2.7], [s, 2.1]]), 60); pl.membre(s, 1.2, t, 1.1);
  // trois mèches : une seule masse se lisait comme une encolure
  for (const [k, d] of [[1, 0], [0.86, 2.2], [0.7, -1.9]] as const) { const m = cheveux.map((q, i) => va(entre(cheveux[0]!, q, k), p(d * (1 - i * 0.16), 0))); pl.membre(m[0]!, 1.7, m[1]!, 1.25); pl.membre(m[1]!, 1.2, m[2]!, 0.8); pl.membre(m[2]!, 0.8, m[3]!, 0.4); }
  // le visage vers le plafond : le front, le nez, la bouche, le menton
  pl.plein([va(t, p(-3.4, -0.4)), va(t, p(-3.2, 1.8)), va(t, p(-2, 2.8)), va(t, p(-1, 2.4)), va(t, p(-0.2, 3.9)), va(t, p(0.9, 2.9)), va(t, p(2.8, 2.6)), va(t, p(4, 0.6)), va(t, p(3.7, -1.8)), va(t, p(1.8, -3.4)), va(t, p(-1, -3)), va(t, p(-2.4, -1.8))]);
}

export const DEF_ETEIGNEUR: DefHumain = {
  hauteur: 70, base, anims, gabarit,
  liens: {
    ourlet: { n: 1, l: 24, a: 180, suit: 0, hz: 1.2, z: 0.5 }, traine: { n: 2, l: 6.6, a: -118, suit: 0, courbe: -8, hz: 1.4, z: 0.55 }, cloche: { n: 1, l: 7, a: 180, suit: 0, hz: 1, z: 0.09 },
    manche1: { n: 2, l: 4.6, a: 180, suit: 0, hz: 1.4, z: 0.3 }, manche2: { n: 2, l: 4.6, a: 180, suit: 0, hz: 1.4, z: 0.3 }, pointe: { n: 1, l: 4.6, a: 0, suit: 0.7, hz: 1.8, z: 0.4 }, brasMort: { n: 2, l: 5.4, a: 180, suit: 0, hz: 1.2, z: 0.14 }, jambes: { n: 2, l: 4.2, a: 172, suit: 0, hz: 1.3, z: 0.16 }, cheveux: { n: 3, l: 5.4, a: 180, suit: 0, hz: 1, z: 0.12 },
  },
  preparer(q) {
    // les deux mains sont sur la hampe : c'est elle qui mène
    if (q.hampe! < 0.01) return; const o = p(q.hx!, q.hy!), d = dir(q.ha!), a = va(o, d, -q.hb!), b = va(o, d, q.hb!);
    q.c1 = q.c2 = Math.min(1, q.hampe!); q.t1x = a.u; q.t1y = a.v; q.t2x = b.u; q.t2y = b.v; if (q.hampe! > 0.5) { q.a1 = q.a2 = q.ha! + 70; q.o1 = q.o2 = 0; }
  },
  attaches: (c, i) => {
    const q = i.q, haut = va(p(q.hx!, q.hy!), dir(q.ha!), HAUT), bout = tourner(va(haut, dir(q.ha! + 70), 4), q.yc ?? 0); bout.u += q.sx ?? 0; // la cloche pend dans l'image, pas dans son profil : quand il tourne, elle sent tout le chemin
    return {
      ourlet: { o: c.bassin }, pointe: { o: dans(c.crane, c.hoche, -2.6, 3), parent: c.hoche, a: -96 }, traine: { o: p(Math.min(c.ch1.u, c.ch2.u) - 3, 5) }, cloche: { o: bout }, manche1: { o: c.po1 }, manche2: { o: c.po2 },
      brasMort: { o: i.forme === 1 ? epaules(c) : dans(c.nuque, c.aBuste, 8.6, -8) }, jambes: { o: va(c.po1, p(2, 3.8)) }, cheveux: { o: va(visage(c), p(1.6, -1.8)) },
    };
  },
  volte: { angles: ANGLES, cotes: ['sx'], chaines: ['cloche'] },
  points: (c, i) => { const o = i.c.cloche!.pts[0]!; return { cloche: o, battant: dans(o, -penche(i.c), 0, -8), tete: tourner(c.crane, i.q.yt ?? 0), porte: visage(c) }; },
  oeil: (c, i) => { const o = dans(c.crane, c.aTete, 2.2, 0.4, c.tf), y = i.q.yt ?? 0; if (y > 12) return [-1.5, 1.5].map(r => va(tourner(o, y, r), p(i.q.sx!, 0))); return i.q.civiere! < 0.5 ? [o] : [va(o, p(-CIVIERE, 0)), va(o, p(CIVIERE, 0))]; },
  dessiner,
};
export const eteigneur = humain(DEF_ETEIGNEUR);
