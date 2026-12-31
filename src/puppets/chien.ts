/**
 * LE CHIEN. Bâtard maigre, côtes à jour, une oreille cassée. Il n'a qu'une idée : attendre.
 * Ses oreilles et sa queue parlent avant lui.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, enRoute, lisse, mel, plus, TAU, type Anim, type Pas } from './pose';
import { enveloppe, type Plume } from './plume';
import type { Instant, Personnage } from './personnage';
import { CONTACT } from './contacts';
import { dans, deuxOs, dir, entre, p, RAD, va, type P } from './squelette';

/**
 * px,py garrot · hx,hy croupe · arc dos rond · cou, tete angles · gueule 0..1 · o1 oreille droite, o2 cassée (-1 couchée, 1 dressée)
 * qa direction de la queue (-90 = derrière, 0 = en l'air), qc enroulement · a1/a2 pattes avant, p1/p2 arrière · j1/j2 canon couché au sol (90)
 * ab de combien le corps se détourne : 0 de profil, 90 face à nous, 180 de l'autre côté. Les pattes, elles, restent où elles sont posées.
 */
const base: PuppetPose = {
  px: 6.2, py: 12.2, hx: -6.4, hy: 12, arc: 0.3, cou: 46, tete: 10, tf: 1, gueule: 0, o1: 0.4, o2: 0.2, qa: -118, qc: -4, poil: 0,
  a1x: 7, a1y: 0, a2x: 5, a2y: 0, p1x: -6.4, p1y: 0, p2x: -8.6, p2y: 0, j1: 14, j2: 14, rf: 0.42, ra: 1, trem: 0, ech: 1, x: 0, dz: 0, cap: 1, ab: 0,
};
const { cles } = atelier(base);

// ───────────────────────── JEU ─────────────────────────
const sphinx: PuppetPose = { px: 5.4, py: 6.4, hx: -6, hy: 5, arc: 0.6, cou: 38, tete: 6, a1x: 13, a2x: 11, p1x: -1.4, p2x: -3.4, j1: 84, j2: 84, qa: -108, qc: 3, rf: 0.3, ra: 1.2 };
const roule: PuppetPose = { ...sphinx, py: 5.4, hy: 5, px: 3.4, hx: -4.8, arc: 3.4, cou: 104, tete: 14, o1: -0.2, o2: -0.3, a1x: 11.6, a2x: 10, p1x: 0.6, p2x: -1, qa: -104, qc: -9, rf: 0.2, ra: 1.8 };
const assis: PuppetPose = { px: 2.8, py: 12.8, hx: -5, hy: 4.4, arc: 1.2, cou: 26, tete: 4, a1x: 5, a2x: 3.4, p1x: -0.6, p2x: -2.4, j1: 82, j2: 82, qa: -100, qc: 0 };

/** la révérence du jeu, et sa version prête à bondir */
const REVERENCE: PuppetPose = { py: 5.6, px: 5, hy: 12.8, hx: -6, arc: -1.2, cou: 52, tete: -16, o1: 0.9, o2: 0.5, qa: -30, qc: 8, gueule: 0.35, rf: 1.4 };
const GUETTE: PuppetPose = { ...REVERENCE, py: 8.2, px: 5.4, hy: 12.2, hx: -6.2, arc: -0.4, cou: 34, tete: -26, a1x: 13, a2x: 11, p1x: -6.4, p2x: -8.6, qa: -44, gueule: 0.2 };

/** Allure : chaque patte a sa phase. */
function allure(f: number, q: PuppetPose, ph: [number, number, number, number], demi: number, leve: number, appui: number) {
  const n = ['a1', 'a2', 'p1', 'p2'], c = [6.2, 5, -7, -8];
  n.forEach((k, i) => {
    const u = (f + ph[i]!) % 1; let x: number, y = 0, plie = 0;
    if (u < appui) x = demi * (1 - 2 * u / appui); else { const w = (u - appui) / (1 - appui); x = demi * (-1 + 2 * lisse(0, 1, w)); y = Math.sin(w * Math.PI) * leve; plie = Math.sin(w * Math.PI); }
    q[k + 'x'] = c[i]! + x; q[k + 'y'] = y; if (i > 1) q['j' + (i - 1)] = 14 + 26 * plie - x * 2.2;
  });
}

/** `tourne_en_rond` : une piste de `l` px, aller, demi-tour, retour, demi-tour. À `TOUR`, il est au bout et regarde de l'autre côté ; à `PIVOT`, il commence à se retourner. */
export const TOUR = 2.2, PIVOT = 1.45, PISTE = 16;
function piste(l: number) {
  // l'ordre d'un chien qui marche : arrière, avant, l'autre arrière, l'autre avant
  const rang: Record<string, number> = { p2: 0, a2: 0.25, p1: 0.5, a1: 0.75 }, pied: Record<string, number> = { a1: 7, a2: 5, p1: -6.4, p2: -8.6 };
  const tour: Record<string, [number, number, number][]> = { a2: [[0.03, 0.17, 0], [0.26, 0.4, -5]], a1: [[0.12, 0.27, -2.4], [0.36, 0.5, -7]], p1: [[0.18, 0.33, 0], [0.45, 0.6, 6.4]], p2: [[0.24, 0.4, 4], [0.54, 0.68, 8.6]] };
  const out: Record<string, [number, ...Pas[]]> = {};
  for (const n in pied) {
    const c = pied[n]!, l0: Pas[] = [];
    for (const sens of [1, -1]) { // le retour est l'aller, vu dans une glace posée au bout de la piste
      const t0 = sens > 0 ? 0 : TOUR, x = (v: number) => sens > 0 ? v : l - v;
      for (const j of [0, 1]) l0.push([t0 + (j + rang[n]!) * 0.62, t0 + (j + rang[n]! + 0.42) * 0.62, x(c + l * (j + 1) / 2), 1.6]);
      for (const [a, b, v] of tour[n]!) l0.push([t0 + PIVOT + a, t0 + PIVOT + b, x(l + v), 1.4]);
    }
    out[n] = [c, ...l0];
  }
  return out;
}
/** Il se jette et il revient sans quitter sa place : le chemin est dans le geste, et il grandit avec lui (`ech`). */
function surPlace(a: Anim): Anim { const r = a.avance!, { avance: _, ...reste } = a; return { ...reste, jeu: (t, q) => { a.jeu(t, q); q.x = r(t); } }; }

/** Dressé : où ses pattes tiennent l'échelle, px devant lui et au-dessus du sol ; et comment il s'y tient. */
const PRISE = { x1: 12.4, z1: 21, x2: 11.4, z2: 20.4 } as const;
const DRESSE: PuppetPose = { py: 21.6, px: 4, hx: -2.2, hy: 11.2, arc: -0.4, cou: 20, tete: -42, o1: 1, o2: 0.6, qa: -134, qc: 2, a1x: PRISE.x1, a1y: PRISE.z1, a2x: PRISE.x2, a2y: PRISE.z2, p1x: -1.6, p1y: 0, p2x: -4.4, p2y: 0, j1: 16, j2: 16, rf: 0.9, ra: 1.2 };

const anims: Record<string, Anim> = {
  debout: cles(5, true, [[0, {}], [1.6, { tete: 4, o1: 0.7 }], [2.8, { tete: 14, o1: 0.3 }], [3.4, { qa: -108 }]]),

  // Il garde. La tête se pose, se relève au moindre rien.
  couche: cles(9, true, [
    [0, sphinx], [2.2, { tete: 8 }], [3, { cou: 78, tete: 14, o1: 0 }], [3.8, { cou: 94, tete: 8, py: 5.8 }], [5.6, { cou: 95, tete: 8, py: 5.8, o1: 0 }], [5.8, { o1: 1 }], [6, { cou: 95, tete: 8 }], [6.35, { cou: 34, tete: 0, py: 6.6, o1: 1, o2: 0.6 }], [7.4, { cou: 32, tete: 0, o1: 1, o2: 0.6 }], [8.4, { o1: 0.4, o2: 0.2 }],
  ]),
  // Une patte court encore dans son rêve.
  dort: cles(8, true, [[0, roule], [3.4, { a1x: 11.6, a1y: 0, o1: -0.2 }], [3.52, { a1x: 13, a1y: 0.8 }], [3.64, { a1x: 11.6, a1y: 0 }], [3.8, { a1x: 12.8, a1y: 0.6 }], [3.95, { a1x: 11.6, a1y: 0 }], [4.6, { o1: -0.2 }], [4.7, { o1: 0.7 }], [4.9, { o1: -0.2 }]]),

  dresse_oreilles: cles(2.6, false, [
    [0, { ...sphinx, cou: 60, tete: 12, o1: 0, o2: 0 }], [0.14, { o1: 1.2 }], [0.2, { o2: 0.9 }], [0.42, { cou: 20, tete: -4, py: 7.6, ra: 0.2 }, 'choc'], [1.2, { cou: 20, tete: -4, py: 7.6, ra: 0.2 }], [1.45, { cou: 26, tete: 8 }], [2.6, { cou: 25, tete: 7, ra: 0.6 }],
  ], { fondu: 0.18 }),

  // L'avant d'abord, puis la croupe, puis il s'étire parce qu'il est vieux.
  leve: cles(2.4, false, [
    [0, sphinx], [0.3, { py: 5.8, tete: 14 }], [0.7, { py: 11.4, px: 4.4, a1x: 7.5, a2x: 5.6, cou: 34, tete: 2 }], [0.62, { hy: 5, p1x: -1.4, p2x: -3.4 }], [0.8, { p1x: -5, p1y: 0.8, j1: 50 }], [0.95, { p1x: -6.4, p1y: 0, j1: 14 }], [0.9, { p2x: -5, p2y: 0.8, j2: 50 }], [1.05, { p2x: -8.6, p2y: 0, j2: 14 }],
    [1.15, { hy: 12.4, hx: -6.4, py: 11.6, px: 6 }], [1.55, { py: 9.6, px: 5.4, hy: 13, arc: -1.4, a1x: 10.6, a2x: 9, cou: 56, tete: -8, qa: -70 }], [1.75, { py: 9.6 }], [2.4, { py: 12.2, px: 6.2, hy: 12, arc: 0.3, a1x: 7, a2x: 5, cou: 42, tete: 6, qa: -112, o1: 0.7 }],
  ]),

  // Assis droit, comme on le lui a appris. Il soulève une patte, la repose. Personne.
  // On lui a demandé. Il comprend, il hésite, il s'assoit. La queue dit le reste.
  assis_ordre: cles(4.2, false, [
    [0, {}], [0.16, { cou: 34, tete: -8, o1: 1, o2: 0.9, qa: -96 }], [0.7, { cou: 32, tete: -10 }], [0.9, { hy: 12.6, py: 12, hx: -6.4 }], [1.35, { ...assis, hy: 4, cou: 24, tete: -10, o1: 1, o2: 0.9 }, 'choc'], [1.6, { hy: 4.4 }], [2, { a1x: 5.6, a1y: 1 }], [2.2, { a1x: 5, a1y: 0 }], [2.8, { cou: 22, tete: -12, o1: 0.9, o2: 0.7 }], [4.2, { cou: 22, tete: -11, o1: 0.9, o2: 0.7 }],
  ], { fondu: 0.15, evts: [{ t: 1.32, nom: 'assis' }], plus: (t, q) => { q.qc = q.qc! + 9 * Math.sin(t * 15) * lisse(1.5, 1.9, t) * (1 - lisse(3, 4, t)); } }),
  attend_assis: cles(9, true, [
    [0, { ...assis, o1: 0.8, o2: 0.4 }], [1.4, { tete: 2 }], [2.2, { cou: 22, tete: -8 }], [3.4, { cou: 22, tete: -8 }], [3.8, { cou: 30, tete: 12, o1: 0.2 }], [4.6, { a1y: 0, a1x: 5, px: 2.8 }], [4.95, { a1y: 2.6, a1x: 6.6, px: 2.4 }], [5.3, { a1y: 2, a1x: 6.2 }], [5.6, { a1y: 0, a1x: 5, px: 2.8 }], [6.6, { cou: 32, tete: 14, o1: 0.1 }], [7.4, { cou: 26, tete: 4, o1: 0.8 }],
  ], { plus: (t, q) => { plus(q, 'qa', 7 * Math.sin(t * TAU / 9 * 14) * lisse(1.8, 2.4, t) * (1 - lisse(3.4, 4, t))); } }),
  regarde_haut: cles(6, true, [
    [0, { ...assis, cou: 14, tete: -42, o1: 0.6, o2: 0.3, px: 2.4, py: 13 }], [2.4, { tete: -44, cou: 12 }], [2.8, { tete: -34, cou: 20, o1: 1 }], [4.2, { tete: -35, cou: 20 }], [4.7, { tete: -44, cou: 13, o1: 0.4 }],
  ], { plus: (t, q) => { plus(q, 'qa', 9 * Math.sin(t * TAU / 6 * 9) * lisse(2.4, 3, t) * (1 - lisse(4, 5, t))); } }),

  marche: { duree: 0.86, boucle: true, vitesse: 2 * 3.8 / (0.62 * 0.86), jeu: (t, q) => { const f = t / 0.86; allure(f, q, [0, 0.5, 0.75, 0.25], 3.8, 1.8, 0.62); const c = Math.cos(f * TAU * 2); q.py = 12 + 0.4 * c; q.hy = 12 - 0.4 * c; q.tete = 12 + 3 * c; q.cou = 54 + 3 * c; } },
  // Arrivé au bout de `marche` (phase 0), il ne se fige pas une patte en l'air : elle se pose, les autres se rangent une à une.
  s_arrete: enRoute(cles(0.8, false, [[0, { py: 12.4, hy: 11.6, cou: 57, tete: 15 }], [0.22, { py: 11.6, hy: 12.2 }], [0.5, { tete: 6, cou: 48, o1: 0.7 }], [0.8, { py: 12.2, hy: 12, cou: 46, tete: 10, o1: 0.4 }]], { fondu: 0.15 }), [[0, 0], [0.8, 0]], {
    p1: [-9.8, [-0.1, 0.17, -6.4, 1.6]], a2: [2.7, [0.12, 0.34, 5, 1.4]], p2: [-7.3, [0.34, 0.54, -8.6, 1]], a1: [10, [0.5, 0.74, 7, 1.2]],
  }),
  trotte: { duree: 0.46, boucle: true, vitesse: 2 * 4.6 / (0.5 * 0.46), jeu: (t, q) => { const f = t / 0.46; allure(f, q, [0, 0.5, 0.5, 0], 4.6, 2.8, 0.5); const c = Math.cos(f * TAU * 2 - 0.6); q.py = 12.2 - 0.7 * c; q.hy = 12 - 0.5 * c; q.cou = 38 + 3 * c; q.tete = 4 - 2 * c; q.o1 = 0.6; q.qa = -84 + 6 * Math.sin(f * TAU); q.rf = 1.2; } },
  // Galop : le dos se tend, puis tout se ramasse sous le ventre.
  court: { duree: 0.42, boucle: true, vitesse: 2 * 7 / (0.3 * 0.42), fondu: 0.16, jeu: (t, q) => {
    const f = t / 0.42, s = Math.sin(f * TAU), c = Math.cos(f * TAU); allure(f, q, [0.02, 0.14, 0.52, 0.64], 7, 3.6, 0.3);
    Object.assign(q, { px: 6.6 + 1.2 * s, hx: -6.6 - 1.2 * s, py: 11.6 + 1.4 * c, hy: 11.6 - 1.4 * c, arc: 0.6 - 2 * s, cou: 56 - 5 * c, tete: 2 + 6 * c, o1: -0.6, o2: -0.5, qa: -88 + 10 * c, qc: 2, gueule: 0.3, rf: 2, dz: 1.2 + 1.2 * Math.sin(f * TAU + 1.2) });
  } },

  // Vers le disque : tout le corps se tasse, puis il n'est plus qu'une ligne.
  saute_vers: cles(1.7, false, [
    [0, { cou: 34, tete: -14, o1: 1, o2: 0.6 }], [0.4, { py: 9, hy: 7.4, hx: -7, px: 4.6, cou: 26, tete: -30, qa: -80, arc: 1.6, j1: 34, j2: 34 }], [0.5, { py: 8.8, hy: 7.2, dz: 0 }],
    [0.6, { a1x: 7, a1y: 0, a2x: 5, a2y: 0, p1x: -6.4, p1y: 0, p2x: -8.6, p2y: 0, dz: 1 }], [0.74, { py: 15.6, px: 5.4, hy: 10.6, hx: -5, cou: 26, tete: -34, arc: -0.8, a1x: 10, a1y: 10.4, a2x: 8.6, a2y: 8.4, p1x: -9.4, p1y: 1.4, p2x: -11.4, p2y: 0.6, j1: 60, j2: 64, gueule: 0.6, qa: -120, dz: 11 }],
    [0.9, { gueule: 0.7, dz: 14.5, tete: -30 }], [0.96, { gueule: 0 }, 'choc'], [1.05, { dz: 12, py: 13, hy: 12.4, a1x: 10, a1y: 4, a2x: 8, a2y: 5.4, p1x: -6, p1y: 3, p2x: -8, p2y: 4, j1: 30, j2: 30, tete: -4, qa: -50, o1: -0.4, o2: -0.4 }],
    [1.24, { dz: 0, a1x: 8.4, a1y: 0, a2x: 6.6, a2y: 0 }, 'choc'], [1.32, { py: 8.4, hy: 11.6, p1x: -5, p1y: 0, p2x: -7, p2y: 0, cou: 58, tete: 16, j1: 20, j2: 20 }], [1.7, { py: 12, hy: 12, cou: 40, tete: 0, o1: 1, o2: 0.5, qa: -70, arc: 0.3, j1: 14, j2: 14, px: 6.2, hx: -6.4 }],
  ], { fondu: 0.2, evts: [{ t: 0.52, nom: 'saut' }, { t: 0.95, nom: 'croc' }, { t: 1.24, nom: 'pose' }] }),

  // La révérence du jeu : l'avant par terre, la croupe au ciel, et on recommence.
  joue: cles(2.6, true, [
    [0, { ...REVERENCE, a1x: 13, a2x: 11 }], [0.75, { py: 5.2, tete: -20 }], [0.95, { py: 5.2, a1x: 13, a2x: 11, p1x: -6.4, p2x: -8.6, dz: 0, hy: 12.8 }],
    [1.15, { py: 13.4, hy: 11.4, a1x: 9.5, a1y: 4, a2x: 7, a2y: 5, dz: 2.4, cou: 32, tete: -10 }], [1.35, { a1x: 6, a1y: 0, a2x: 9.4, a2y: 0, dz: 0, py: 9.4 }, 'choc'], [1.55, { py: 6, a1x: 6.4, cou: 50 }], [1.72, { gueule: 0.1 }], [1.8, { gueule: 0.8, tete: -28, py: 6.6 }], [1.95, { gueule: 0.2, tete: -16 }],
    [2.1, { a1x: 6.4, a1y: 0, a2x: 9.4, a2y: 0 }], [2.3, { a1x: 11, a1y: 2.4, a2x: 10, a2y: 1.6 }], [2.5, { a1x: 13, a1y: 0, a2x: 11, a2y: 0 }],
  ], { evts: [{ t: 1.78, nom: 'aboie' }], plus: (t, q) => { plus(q, 'qa', 26 * Math.sin(t / 2.6 * TAU * 12)); } }),

  // Ce n'est plus un chien, c'est ce que voit celui qui a peur du chien.
  grogne: cles(5, false, [
    [0, { px: 5.6, py: 9.6, hy: 10, cou: 78, tete: 6, o1: -1, o2: -1, qa: -84, qc: 0, gueule: 0.12, poil: 0.2, ech: 1, arc: 1 }], [0.45, { py: 9, ech: 1.02 }],
    [1.15, { px: 6.6, py: 14, hx: -6.4, hy: 11.4, arc: 2.8, cou: 74, tete: 16, a1x: 9.4, a2x: 5.8, p1x: -7, p2x: -10.4, poil: 1, gueule: 0.45, ech: 1.95, qa: -66, trem: 0.35, rf: 1.1, ra: 2 }],
    [1.8, { px: 7.6, py: 13.2, cou: 82, tete: 12, gueule: 0.32, ech: 1.9 }], [2.6, { px: 7.8, tete: 18, gueule: 0.36, ech: 1.92 }], [3.1, { px: 8.8, cou: 80, tete: 4, gueule: 0.85, ech: 2 }, 'choc'], [3.35, { px: 8.2, gueule: 0.4, tete: 14, ech: 1.94 }], [4.2, { px: 7.4, cou: 84, tete: 16, gueule: 0.3 }], [5, { px: 7.6, py: 13.2, cou: 82, tete: 12, gueule: 0.32, ech: 1.9 }],
  ], { reprise: 1.8, evts: [{ t: 0.6, nom: 'grogne' }, { t: 3.08, nom: 'claque' }, { t: 4.98, nom: 'grogne' }] }),

  // Il ne grogne plus. Tout descend : le ventre au sol, les oreilles à plat, l'arrière chargé. C'est le moment de reculer.
  tapi: cles(0.44, false, [
    [0, { px: 6, py: 11, hx: -6.4, hy: 11, cou: 78, tete: 10, o1: -1, o2: -1, qa: -84, gueule: 0.3, poil: 0.8, arc: 1.6, ech: 1.4, trem: 0.2 }],
    [0.3, { px: 3.8, py: 6.6, hx: -7.6, hy: 8.4, cou: 84, tete: -4, a1x: 9.6, a2x: 7.4, p1x: -6.4, p2x: -9.4, j1: 40, j2: 40, arc: 1.2, gueule: 0.1, qa: -104, ech: 1.36, poil: 1, trem: 0.5 }], [0.44, { px: 3.2, py: 6.2, hx: -8, hy: 8, ech: 1.34, trem: 0.7 }],
  ], { fondu: 0.16 }),
  // Et il se détend d'un coup, la gueule devant. Il retombe, il tient, puis il revient sur ce qu'il garde, sans tourner le dos.
  bondit: surPlace(enRoute(cles(2.7, false, [
    [0, { px: 3.2, py: 6.2, hx: -8, hy: 8, cou: 84, tete: -4, o1: -1, o2: -1, arc: 1.2, j1: 40, j2: 40, gueule: 0.2, qa: -104, ech: 1.34, poil: 1 }],
    [0.1, { px: 7.4, py: 14.4, hx: -6.4, hy: 11.4, arc: -0.6, cou: 60, tete: -10, gueule: 0.9, ech: 1.8, qa: -96, dz: 1 }], [0.2, { px: 7.6, py: 14, hy: 13, cou: 66, tete: -2, gueule: 1, ech: 2, dz: 3.4 }], [0.3, { gueule: 0.1, tete: 10, cou: 78 }, 'choc'], [0.34, { dz: 0, py: 11.4, px: 6.4, hy: 13.4 }, 'choc'],
    [0.5, { py: 9.4, hy: 12.4, arc: 1.4, cou: 80, tete: 6, gueule: 0.5, ech: 2 }], [0.95, { px: 7, py: 11.6, hy: 11.4, hx: -6.4, arc: 2.4, cou: 82, tete: 12, gueule: 0.34, qa: -72, ech: 1.94, trem: 0.3, rf: 1.1, ra: 2 }],
    [1.8, { py: 11.4, gueule: 0.22, ech: 1.6, poil: 0.8, cou: 82 }], [2.7, { px: 6, py: 11.6, hy: 11.4, arc: 1, cou: 74, tete: 12, gueule: 0, ech: 1, poil: 0.1, o1: -0.4, o2: -0.4, qa: -100, trem: 0, rf: 0.7, ra: 1.2 }],
  ], { fondu: 0.06, evts: [{ t: 0.26, nom: 'claque' }, { t: 0.34, nom: 'retombe' }, { t: 0.8, nom: 'grogne' }] }), [[0, 0], [0.04, 0], [0.34, 12], [0.44, 13], [1, 13], [2.35, 0], [2.7, 0]], {
    a1: [9.6, [0.04, 0.34, 20, 4], [1.45, 1.7, 13.5, 1.6], [2.15, 2.4, 7, 1.6]], a2: [7.4, [0.02, 0.32, 18, 3.4], [1.2, 1.45, 11.5, 1.6], [1.9, 2.15, 5, 1.6]],
    p1: [-6.4, [0.12, 0.4, 6.6, 3], [1.06, 1.3, 0.1, 1.6], [1.78, 2.02, -6.4, 1.6]], p2: [-9.4, [0.1, 0.38, 4.4, 3], [1.34, 1.58, -2.1, 1.6], [2.04, 2.28, -8.6, 1.6]],
  })),
  // On s'est éloigné : il ravale son grognement. Le poil retombe, il piétine, et il n'est plus grand à mesure qu'il se tasse.
  apaise: enRoute(cles(1.6, false, [
    [0, { px: 7.6, py: 13.2, hx: -6.4, hy: 11.4, arc: 2.8, cou: 82, tete: 12, o1: -1, o2: -1, qa: -66, gueule: 0.3, poil: 1, ech: 1.9, trem: 0.3, rf: 1.1, ra: 2 }], [0.2, { gueule: 0.1, tete: 18, ech: 1.86 }],
    [0.9, { px: 6.8, py: 11.8, arc: 1.8, cou: 84, tete: 18, gueule: 0, poil: 0.5, ech: 1.36, qa: -90, trem: 0 }], [1.6, { px: 6, py: 11.6, hy: 11.4, arc: 1, cou: 74, tete: 12, poil: 0.1, ech: 1, o1: -0.4, o2: -0.4, qa: -100, rf: 0.7, ra: 1.2 }],
  ], { fondu: 0.2 }), [[0, 0], [1.6, 0]], {
    a2: [5.8, [0.16, 0.36, 4.6, 1.4], [0.84, 1.04, 5, 1.2]], p1: [-7, [0.32, 0.52, -5.6, 1.4], [1, 1.2, -6.4, 1.2]], a1: [9.4, [0.5, 0.7, 7.6, 1.4], [1.16, 1.36, 7, 1.2]], p2: [-10.4, [0.66, 0.86, -8.8, 1.4], [1.3, 1.5, -8.6, 1.2]],
  }),

  // Il était assis : l'avant glisse, le ventre suit.
  s_allonge: enRoute(cles(0.95, false, [
    [0, { ...assis, o1: 0.4, o2: 0.2 }], [0.3, { py: 11.4, px: 3.6, cou: 46, tete: 12 }], [0.7, { py: 6.8, px: 5.2, hy: 4.8, hx: -5.6, arc: 0.8, cou: 48, tete: 12 }], [0.95, { ...sphinx }],
  ], { fondu: 0.25, evts: [{ t: 0.68, nom: 'couche' }] }), [[0, 0], [0.95, 0]], { a1: [5, [0.1, 0.32, 9, 1.4], [0.46, 0.64, 13, 1]], a2: [3.4, [0.26, 0.5, 11, 1.4]], p1: [-0.6, [0.6, 0.72, -1.4, 0.4]], p2: [-2.4, [0.66, 0.78, -3.4, 0.4]] }),

  // Tout rentre : la queue, les oreilles, le cou. Il voudrait suivre et n'ose pas.
  gemit: cles(5, true, [
    [0, { py: 10.6, hy: 9.6, hx: -5.6, px: 5.2, arc: 2.2, cou: 70, tete: 14, o1: -0.8, o2: -0.7, qa: -160, qc: -17, p1x: -4.6, p2x: -6.6, trem: 0.3, rf: 0.8 }], [0.9, { a1x: 7, a1y: 0 }], [1.2, { a1x: 9, a1y: 3 }], [1.9, { a1x: 9, a1y: 2.4, tete: 4, cou: 58 }], [2.15, { a1x: 7, a1y: 0 }],
    [2.5, { cou: 50, tete: -14, gueule: 0 }], [2.7, { gueule: 0.22 }], [3.2, { gueule: 0.18, tete: -18, cou: 48 }], [3.4, { gueule: 0 }], [4, { cou: 74, tete: 20, py: 10.2 }],
  ], { evts: [{ t: 2.68, nom: 'gemit' }] }),

  // Le nez au sol, il suit l'odeur, il pivote, il revient dessus. Lancé depuis un demi-tour, il en est à la moitié (`TOUR`).
  tourne_en_rond: enRoute(cles(4.4, true, [
    [0, { py: 11, hy: 11.6, cou: 100, tete: 34, o1: 0.1, o2: 0, qa: -96, arc: 1, ab: 0, tf: 1 }], [0.7, { cou: 104, tete: 42 }], [1.4, { cou: 98, tete: 34 }], [1.45, { ab: 0, tf: 1 }], [1.7, { cou: 76, tete: 16, tf: -1 }], [2.06, { ab: 180 }], [2.2, { cou: 100, tete: 34, ab: 180, tf: -1 }],
    [2.9, { cou: 104, tete: 42 }], [3.6, { cou: 98, tete: 34 }], [3.65, { ab: 180, tf: -1 }], [3.9, { cou: 76, tete: 16, tf: 1 }], [4.26, { ab: 0 }],
  ], { volte: true, fondu: 0.3, plus: (t, q) => { plus(q, 'tete', 5 * Math.sin(t * TAU / 4.4 * 6)); plus(q, 'qa', 8 * Math.sin(t * TAU / 4.4 * 4)); } }), [[0, 0], [0.14, 0], [1.34, 16], [1.5, 16], [2.34, 16], [3.54, 0], [4.4, 0]], piste(16)),

  // ───── LA BALLE ─────
  // Tassé, prêt à partir. Il ne quitte pas la main des yeux, et l'arrière-train n'en peut plus.
  guette: cles(1.2, true, [
    [0, GUETTE], [0.3, { hx: -7, hy: 12.8, py: 7.6 }], [0.6, { hx: -5.6, hy: 12, py: 8.2, cou: 32, tete: -28 }], [0.9, { hx: -6.8, hy: 12.9, py: 7.7 }],
  ], { fondu: 0.3, plus: (t, q) => { plus(q, 'qa', 24 * Math.sin(t / 1.2 * TAU * 5)); } }),
  // Elle est passée au-dessus de lui. La tête d'abord, puis l'avant, l'arrière dérape dessous, et tout se détend d'un coup.
  volte_part: enRoute(cles(0.66, false, [
    [0, { ...GUETTE, ab: 180, tf: -1 }], [0.13, { tf: 1, cou: 44, tete: -16 }], [0.05, { ab: 180, px: 5.4, hx: -6.2 }], [0.32, { ab: 0 }], [0.2, { py: 9, hy: 10 }], [0.38, { py: 8.6, hy: 7, px: 4.6, hx: -5, arc: 2, cou: 50, tete: -4, o1: -0.2, qa: -70, qc: 2 }], [0.5, { j1: 40, j2: 40 }],
    [0.54, { py: 12.6, hy: 9.4, px: 6.6, hx: -6, arc: -0.6, gueule: 0.3 }], [0.66, { py: 12.4, hy: 11.2, px: 5.6, hx: -5.6, arc: 2.2, cou: 54, tete: 4, dz: 1.2, o1: -0.6, o2: -0.5, qa: -85 }], [0.48, { dz: 0 }],
  ], { fondu: 0.12, volte: true, evts: [{ t: 0.5, nom: 'part' }] }), [[0, 0], [0.16, 0], [0.4, 3.4], [0.52, 12], [0.66, 27.5, 'lin']], {
    a2: [-11, [0.03, 0.14, 0, 2.6], [0.2, 0.31, 9, 2.6], [0.44, 0.74, 41, 4]], a1: [-13, [0.09, 0.2, 2, 2.6], [0.25, 0.36, 12, 2.6], [0.47, 0.78, 40, 4]], p1: [6.4, [0.13, 0.25, -4, 2], [0.33, 0.43, 6, 1.6], [0.6, 0.9, 44, 3]], p2: [8.6, [0.08, 0.2, -7, 2], [0.29, 0.4, 4, 1.6], [0.57, 0.86, 41, 3]],
  }),
  // Trop vite. Les pattes de devant se plantent, l'arrière monte par-dessus, il dépasse ; elle roule dessous. Il recule, et il plonge.
  freine_happe: enRoute(cles(1.2, false, [
    [0, { px: 5.5, hx: -5.5, py: 12, hy: 11.2, arc: 2.4, cou: 54, tete: 4, o1: -0.6, o2: -0.5, qa: -85, gueule: 0.3, dz: 1.1 }], [0.08, { dz: 0, py: 10.8, arc: 0.6 }], [0.22, { py: 8.6, hy: 13.6, px: 4.4, hx: -5.4, arc: -0.6, cou: 42, tete: -8, qa: -46, o1: 0.2 }], [0.36, { py: 9.6, hy: 12.4, px: 5.6, hx: -6, cou: 58, tete: 14, o1: 1, qa: -80 }],
    [0.46, { cou: 86, tete: 40, py: 11.6, hy: 11.4 }], [0.56, { py: 12.6, hy: 10.8, cou: 74, tete: 30, gueule: 0.6, arc: 1.4 }], [0.68, { py: 7.8, hy: 12.6, px: 6.2, hx: -6.2, cou: 105, tete: 42, gueule: 0.7, arc: 0.2, qa: -40 }, 'choc'], [0.74, { gueule: 0.42 }], [0.8, { py: 7.8, cou: 104, tete: 40 }],
    [1.0, { py: 12.6, hy: 12, cou: 34, tete: -4, qa: -62, o2: 0.6 }], [1.2, { py: 12.2, px: 6.2, hx: -6.4, hy: 12, arc: 0.3, cou: 36, tete: 2, gueule: 0.42, qa: -66 }],
  ], { fondu: 0.1, evts: [{ t: 0.07, nom: 'freine' }, { t: 0.68, nom: 'croc' }], plus: (t, q) => { plus(q, 'tete', 15 * Math.sin((t - 0.86) * 30) * lisse(0.86, 0.94, t) * (1 - lisse(1.06, 1.2, t))); } }), [[0, 0], [0.05, 5.4, 'lin'], [0.14, 13.4], [0.24, 18.6], [0.36, 20.4], [0.48, 19], [0.66, 15.6], [1.2, 15.6]], {
    a2: [-6, [-0.1, 0.05, 18, 1.4]], a1: [-3, [-0.1, 0.08, 21, 2.8], [0.52, 0.67, 24.4, 3.4]], p1: [-13.6, [-0.02, 0.2, 8, 3.4]], p2: [-13.6, [0, 0.24, 6, 3]],
  }),
  // Le demi-tour ordinaire : la tête, les épaules, puis les hanches, une patte après l'autre.
  volte: enRoute(cles(0.74, false, [
    [0, { ab: 180, tf: -1, cou: 38, tete: 2, qa: -70, py: 12.2, hy: 12 }], [0.2, { tf: 1 }], [0.08, { ab: 180 }], [0.52, { ab: 0 }], [0.3, { py: 11.4, hy: 11.6 }], [0.74, { py: 12.2, hy: 12, qa: -70, cou: 36, tete: 2 }],
  ], { fondu: 0.18, volte: true }), [[0, 0], [0.74, 0]], {
    a2: [-5, [0.03, 0.17, 0], [0.26, 0.4, 5]], a1: [-7, [0.12, 0.27, 2.4], [0.36, 0.5, 7]], p1: [6.4, [0.18, 0.33, 0], [0.45, 0.6, -6.4]], p2: [8.6, [0.24, 0.4, -4], [0.54, 0.68, -8.6]],
  }),
  // Il la rapporte. Tête haute, queue haute, un temps en l'air à chaque foulée.
  trotte_vif: { duree: 0.42, boucle: true, vitesse: 2 * 6.57 / (0.42 * 0.42), fondu: 0.2, jeu: (t, q) => { const f = t / 0.42; allure(f, q, [0, 0.5, 0.5, 0], 6.57, 3.6, 0.42); const c = Math.cos(f * TAU * 2 - 0.9); q.py = 12.6 - 0.9 * c; q.hy = 12.2 - 0.7 * c; q.cou = 32 + 4 * c; q.tete = -2 - 3 * c; q.o1 = 0.5; q.o2 = 0.3; q.qa = -56 + 12 * Math.sin(f * TAU); q.rf = 1.6; } },
  // Il freine à petits pas, il la pose, et il recule aussitôt dans sa révérence : encore.
  pose_balle: enRoute(cles(1.36, false, [
    [0, { py: 12.2, hy: 12, cou: 34, tete: 0, qa: -58, o1: 0.5 }], [0.3, { py: 11.4, hy: 12.2, cou: 48, tete: 12 }], [0.62, { py: 8.6, hy: 12.6, cou: 102, tete: 38, gueule: 0.42, qa: -46 }], [0.7, { gueule: 0.42 }], [0.76, { gueule: 0.9 }], [0.86, { py: 8.8, cou: 98, tete: 34, gueule: 0.7 }],
    [1.06, { py: 9.6, hy: 12.4, cou: 60, tete: 0, gueule: 0.3 }], [1.36, { ...REVERENCE }],
  ], { fondu: 0.2, evts: [{ t: 0.74, nom: 'lache' }] }), [[0, 0], [0.1, 5, 'lin'], [0.3, 11.4], [0.46, 13], [0.84, 13], [1.24, 4]], {
    a1: [12.8, [0.24, 0.38, 20]], a2: [-0.9, [-0.06, 0.14, 17], [0.9, 1.04, 13.4], [1.12, 1.24, 15]], p1: [-13, [-0.06, 0.16, 5.4], [0.92, 1.08, -2.4]], p2: [-1.4, [0.18, 0.34, 4], [1.02, 1.18, -4.6]],
  }),
  // On ne joue plus. Il s'assoit, une patte après l'autre, les oreilles hautes, et il cherche ce qui a changé.
  assied: enRoute(cles(1.1, false, [
    [0, { py: 10.4, hy: 12, cou: 40, tete: 0, o1: 1, o2: 0.8, qa: -80 }], [0.3, { py: 12, hy: 11, cou: 34, tete: -4 }], [0.74, { ...assis, o1: 1, o2: 0.8, hy: 4, cou: 24, tete: 2 }, 'choc'], [0.94, { hy: 4.4 }], [1.1, { ...assis, o1: 0.8, o2: 0.4 }],
  ], { fondu: 0.2, evts: [{ t: 0.72, nom: 'assis' }] }), [[0, 0], [1.1, 0]], { a1: [6.2, [0.02, 0.18, 5, 1.4]], a2: [9.4, [0.14, 0.32, 3.4, 1.8]], p1: [-6.4, [0.28, 0.46, -0.6, 1.6]], p2: [-8.6, [0.42, 0.6, -2.4, 1.6]] }),
  // Il s'était assis. Il se lève, il fait les deux pas, il la reprend.
  reprend_balle: enRoute(cles(1.5, false, [
    [0, { ...assis, o1: 0.8, o2: 0.4 }], [0.18, { px: 4.4, py: 12.2, cou: 40, tete: 10 }], [0.44, { hy: 11.6, hx: -6, j1: 20, j2: 20, arc: 0.6, qa: -112 }], [0.62, { hy: 12, hx: -6.4, py: 12, px: 6.2, cou: 62, tete: 20, arc: 0.3, j1: 14, j2: 14 }], [0.96, { py: 7.8, cou: 104, tete: 40, gueule: 0.7, hy: 12.4 }], [1.0, { gueule: 0.7 }], [1.06, { gueule: 0.42 }], [1.5, { py: 12.2, hy: 12, cou: 44, tete: 6, o1: 0.3, o2: 0.1, qa: -110 }],
  ], { fondu: 0.25, evts: [{ t: 1.02, nom: 'croc' }] }), [[0, 0], [0.2, 0], [0.9, 12], [1.5, 12]], {
    a1: [5, [0.2, 0.42, 14], [0.72, 0.9, 19]], a2: [3.4, [0.46, 0.68, 17]], p1: [-0.6, [0.34, 0.54, 0], [0.8, 1, 5.6]], p2: [-2.4, [0.58, 0.78, 3.4]],
  }),
  // Il la lui tend. Il la pose sur lui, tout doucement. Il attend.
  offre_balle: enRoute(cles(2.2, false, [
    [0, { py: 12.2, hy: 12, cou: 38, tete: 4, qa: -100 }], [0.34, { py: 12, cou: 50, tete: 14 }], [0.8, { py: 10.4, hy: 12.2, cou: 84, tete: 26, gueule: 0.42, o1: 0.2 }], [0.96, { gueule: 0.42 }], [1.06, { gueule: 0.8, py: 10.4, cou: 84, tete: 26 }], [1.42, { py: 11.8, cou: 44, tete: 22, gueule: 0.1, o1: 0.9, o2: 0.6 }], [2.2, { py: 11.4, cou: 58, tete: 14, o1: 0.7, o2: 0.4, qa: -112 }],
  ], { fondu: 0.25, evts: [{ t: 1.02, nom: 'lache' }] }), [[0, 0], [0.12, 1], [0.6, 8], [0.8, 8.9], [2.2, 8.9]], {
    a1: [7, [0.08, 0.34, 15.9, 1.8]], a2: [5, [0.44, 0.68, 13.9, 1.6]], p1: [-6.4, [0.24, 0.5, 2.5, 1.6]], p2: [-8.6, [0.56, 0.8, 0.3, 1.6]],
  }),
  // Il passe par-dessus lui sans le toucher, une patte après l'autre, très haut.
  enjambe: enRoute(cles(1.95, false, [
    [0, { py: 11.6, hy: 11.2, cou: 60, tete: 14, o1: 0.4, o2: 0.1, qa: -120, arc: 0.8 }], [0.5, { py: 12.8, hy: 11.8, cou: 66, tete: 20 }], [0.95, { py: 12, hy: 12.4 }], [1.4, { py: 12.8, hy: 12, cou: 62, tete: 18 }], [1.95, { py: 12.2, hy: 12, cou: 60, tete: 16, arc: 0.4, qa: -112 }],
  ], { fondu: 0.36 }), [[0, 0], [0.2, 1.8], [0.9, 14.6], [1.6, 28.4], [1.95, 31.5]], {
    p2: [-6.6, [0.08, 0.36, 3, 4], [0.86, 1.16, 18, 5], [1.62, 1.88, 22.9, 3]], a2: [5, [0.18, 0.48, 18, 6], [1.06, 1.36, 33.6, 5], [1.72, 1.93, 36.5, 2]], p1: [-4.6, [0.42, 0.72, 9.6, 5], [1.24, 1.54, 25.1, 4]], a1: [7, [0.62, 0.92, 26, 6], [1.44, 1.74, 38.5, 4]],
  }),
  // Il était assis, le nez en l'air. Tout tombe : il bondit en arrière, ramassé.
  bondit_arriere: enRoute(cles(1, false, [
    [0, { ...assis, cou: 20, tete: -20, o1: 1, o2: 0.9 }], [0.12, { hy: 6.4, py: 11, cou: 40, tete: -4 }], [0.26, { py: 11.6, hy: 9.6, px: 5.4, hx: -6, j1: 34, j2: 34, dz: 0 }], [0.46, { py: 9.4, hy: 8.6, px: 4.6, hx: -7, cou: 46, tete: -4, o1: -0.6, o2: -0.6, arc: 1.4, qa: -150, qc: -12, j1: 24, j2: 24 }, 'choc'], [1, { py: 10.4, hy: 10, px: 5.4, cou: 52, tete: 4, o1: 0.2, o2: 0, arc: 1, qa: -140 }],
  ], { fondu: 0.12 }), [[0, 0], [0.1, 0], [0.24, -6], [0.44, -12], [1, -12]], { a1: [5, [0.08, 0.3, -5, 3]], a2: [3.4, [0.06, 0.26, -7, 3]], p1: [-0.6, [0.16, 0.4, -18.4, 2.6]], p2: [-2.4, [0.12, 0.34, -20.6, 2.6]] }),
  // Il revient, à pas comptés, le cou tendu. Un coup de nez dans le dos.
  approche_renifle: enRoute(cles(2.4, false, [
    [0, { py: 10.4, hy: 10, cou: 60, tete: 6, o1: 0.2, o2: 0, arc: 1, qa: -140 }], [0.7, { py: 10.8, cou: 74, tete: 8, o1: 0.6 }], [1.3, { py: 11, hy: 11.4, cou: 78, tete: -6, px: 7, qa: -120 }], [1.6, { px: 8, cou: 74, tete: -10 }], [1.72, { px: 7.4, tete: -2 }], [1.86, { px: 8.2, tete: -12 }], [2.4, { px: 6.4, py: 12, hy: 12, cou: 50, tete: 0, arc: 0.3, o1: 0.9, qa: -96 }],
  ], { fondu: 0.3, plus: (t, q) => { plus(q, 'qa', 16 * Math.sin(t * 22) * lisse(1.5, 1.8, t)); } }), [[0, 0], [0.2, 1.4], [1.1, 14.6], [1.35, 16], [2.4, 16]], {
    p2: [-8.6, [0, 0.26, -3, 1.6], [0.74, 0.98, 7.4, 1.6]], a1: [7, [0.12, 0.38, 15.6, 2], [0.88, 1.12, 23, 1.6]], p1: [-6.4, [0.36, 0.62, 3.6, 1.6], [1.04, 1.26, 9.6, 1.4]], a2: [5, [0.5, 0.76, 21, 2]],
  }),
  // Il se relève, sans se presser.
  se_dresse: enRoute(cles(0.8, false, [[0, { ...assis, o1: 0.6, o2: 0.3 }], [0.2, { px: 4.6, py: 12.4, cou: 40, tete: 8 }], [0.5, { hy: 11.6, hx: -6, j1: 20, j2: 20, arc: 0.6 }], [0.8, { py: 12.2, px: 6.2, hy: 12, hx: -6.4, arc: 0.3, j1: 14, j2: 14, cou: 48, tete: 12, qa: -116 }]], { fondu: 0.25 }), [[0, 0], [0.8, 0]], { p1: [-0.6, [0.22, 0.42, -6.4, 1.4]], p2: [-2.4, [0.34, 0.54, -8.6, 1.4]], a1: [5, [0.5, 0.66, 7, 1.2]], a2: [3.4, [0.6, 0.74, 5, 1.2]] }),
  // Il cherche sa place contre lui, il plie l'avant, puis l'arrière. Il restera.
  se_couche: enRoute(cles(1.7, false, [
    [0, { cou: 70, tete: 22, o1: 0.1, o2: 0 }], [0.3, { cou: 86, tete: 30, py: 11.6 }], [0.72, { py: 7, px: 5.4, hy: 11.6, arc: 0.8, cou: 62, tete: 16 }], [0.8, { j1: 20, j2: 20 }], [1.24, { hy: 5, hx: -6, j1: 84, j2: 84, py: 6.2, arc: 0.9 }], [1.36, { ...sphinx, hy: 4.8, cou: 46, tete: 12 }], [1.7, { ...sphinx }],
  ], { fondu: 0.25, evts: [{ t: 1.22, nom: 'couche' }] }), [[0, 0], [1.7, 0]], {
    a1: [7, [0.34, 0.52, 13, 1.6]], a2: [5, [0.5, 0.68, 11, 1.4]], p1: [-6.4, [0.84, 1.06, -1.4, 1]], p2: [-8.6, [0.92, 1.14, -3.4, 1]],
  }),
  // ───── fin de la balle ─────

  // ───── L'ADIEU DU PUITS (puits.adieu.ts) ─────
  // Au pied de l'échelle : la croupe se tasse, l'avant s'envole, et les deux pattes se posent sur un barreau. Il ne monte pas plus haut.
  se_hisse: enRoute(cles(1.15, false, [
    [0, { cou: 36, tete: -10, o1: 1, o2: 0.6 }], [0.3, { py: 11, hy: 9.6, hx: -5, px: 5.4, cou: 28, tete: -26, arc: 1, j1: 34, j2: 34 }], [0.62, { py: 19.6, px: 2.6, hx: -3.6, hy: 10.6, arc: 0, cou: 20, tete: -30, qa: -128 }], [0.8, { py: 22, px: 4.2, hx: -2.2, hy: 11.6, j1: 12, j2: 12 }, 'choc'], [1.15, { py: 21.6, px: 4, hx: -2.2, hy: 11.2, cou: 20, tete: -42, arc: -0.4, qa: -134, qc: 2, j1: 16, j2: 16 }],
    [0.3, { a1x: 7, a1y: 0 }], [0.36, { a2x: 5, a2y: 0 }], [0.52, { a1x: 10, a1y: 12 }], [0.72, { a1x: PRISE.x1, a1y: PRISE.z1 }, 'choc'], [0.58, { a2x: 8.6, a2y: 12 }], [0.8, { a2x: PRISE.x2, a2y: PRISE.z2 }, 'choc'],
  ], { fondu: 0.2, evts: [{ t: 0.7, nom: 'barreau' }] }), [[0, 0], [1.15, 0]], { p1: [-6.4, [0.06, 0.24, -1.6, 1.4]], p2: [-8.6, [0.16, 0.34, -4.4, 1.4]] }),
  // Debout contre l'échelle. Il cherche plus haut, la patte glisse ; il appelle deux fois ; puis son front se pose sur le bois.
  // (six secondes de geste ; ensuite il reste ainsi, le front sur le bois)
  appelle: cles(12.8, false, [
    [0, { ...DRESSE }], [0.5, { a1x: PRISE.x1, a1y: PRISE.z1 }], [0.85, { a1x: PRISE.x1 - 0.6, a1y: PRISE.z1 + 6.4, py: 22.8, px: 4.6, cou: 14, tete: -50 }], [1.05, { a1x: PRISE.x1 + 0.2, a1y: PRISE.z1 + 6 }], [1.35, { a1x: PRISE.x1, a1y: PRISE.z1, py: 21.4, px: 4, cou: 20, tete: -42 }, 'choc'],
    [1.7, { o1: 0.2, o2: 0 }], [2, { cou: 8, tete: -58, gueule: 0.06, o1: -0.7, o2: -0.7, py: 22.2 }], [2.1, { gueule: 0.42 }], [2.9, { gueule: 0.36, tete: -62 }], [3.1, { gueule: 0.04, tete: -52, cou: 14 }], [3.35, { cou: 6, tete: -62 }], [3.45, { gueule: 0.46 }], [4.3, { gueule: 0.34, tete: -66, py: 22.4 }], [4.6, { gueule: 0.02 }],
    [5.7, { cou: 34, tete: 40, py: 20.4, px: 3.2, o1: -0.6, o2: -0.6, qa: -152, qc: -8 }], [6.4, { cou: 36, tete: 44, py: 20.2 }],
  ], { fondu: 0.3, evts: [{ t: 0.8, nom: 'griffe' }, { t: 1.34, nom: 'barreau' }, { t: 1.92, nom: 'appelle' }, { t: 3.25, nom: 'appelle_bas' }], plus: (t, q) => { const k = lisse(2.1, 2.3, t) * (1 - lisse(2.8, 3, t)) + lisse(3.45, 3.7, t) * (1 - lisse(4.3, 4.6, t)); plus(q, 'gueule', 0.06 * Math.sin(t * 28) * k); plus(q, 'tete', 1.6 * Math.sin(t * 31) * k); } }),
};

// ───────────────────────── OS ─────────────────────────
interface Patte { h: P; m: P; b: P; /** jarret (arrière) */ j: P | null }
interface Chien { /** garrot et croupe de profil, avant que le corps se détourne ; `face` : ce qu'on voit de son poitrail */ G: P; H: P; vu(a: P, cote?: number): P; face: number; g: P; h: P; crane: P; aTete: number; hoche: number; tf: number; nuque: P; pattes: Patte[]; air: number; pente: number }

function poser(i: Instant): Chien {
  const q = i.q, v = (k: string) => q[k] ?? 0, air = (i.air - 0.5) * v('ra'), g = p(v('px'), v('py') + air * 0.5), h = p(v('hx'), v('hy') + air * 0.2), pente = Math.atan2(g.v - h.v, g.u - h.u) / RAD;
  const c0 = Math.cos(v('ab') * RAD), face = Math.sin(v('ab') * RAD), droit = c0 === 1, vu = (a: P, cote = 0): P => droit ? a : p(a.u * c0 + cote * face, a.v);
  const avant = (n: string, cote: number): Patte => { const s = vu(dans(g, -pente * 0.6, 0.2, -1.6), cote), c = p(v(n + 'x') - 0.4 * c0, v(n + 'y') + 0.9), r = deuxOs(s, c, 5.5, 5.6, c0); return { h: s, m: p(r.coude.u, Math.max(1, r.coude.v)), b: r.bout, j: null }; };
  const arriere = (n: string, k: string, cote: number): Patte => { const s = vu(dans(h, -pente * 0.6, -0.3, -0.8), cote), c = p(v(n + 'x') - 0.6 * c0, v(n + 'y') + 0.8), j = va(c, dir(-v(k) * c0), 4.2), r = deuxOs(s, j, 6, 5.6, -c0); return { h: s, m: r.coude, b: c, j: r.bout }; };
  // la tête mène le demi-tour : `tf` dit seul où elle regarde, le cou la suit
  const tf = v('tf'), o = vu(p(g.u + 0.8, g.v + 0.8)), b = dir(v('cou')), nuque = p(o.u + b.u * 6.4 * (droit ? 1 : mel(c0, tf, 0.45)), o.v + b.v * 6.4), a = v('qa') * RAD;
  const s: Chien = { G: g, H: h, vu, face: Math.abs(face), g: vu(g), h: vu(h), nuque, crane: nuque, aTete: v('tete') * tf, hoche: v('tete'), tf, pattes: [avant('a1', 1.6), avant('a2', -1.6), arriere('p1', 'j1', 1.6), arriere('p2', 'j2', -1.6)], air, pente };
  i.c.queue!.suivre(vu(dans(h, -pente, -2.2, 1.2)), -pente * c0, i.dt, i.du, i.dv, { a: droit ? v('qa') : Math.atan2(Math.sin(a) * c0, Math.cos(a)) / RAD, courbe: v('qc') * c0 });
  i.c.oreille!.suivre(dans(s.crane, v('tete'), -1.2, 2), v('tete'), i.dt, i.du, i.dv, { a: mel(-88, -12, borne(v('o1') * 0.5 + 0.5, 0, 1.2)) });
  i.c.cassee!.suivre(dans(s.crane, v('tete'), -0.2, 2.2), v('tete'), i.dt, i.du, i.dv, { a: mel(-84, 4, borne(v('o2') * 0.5 + 0.5, 0, 1.2)), courbe: 118 });
  return s;
}

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, s: Chien, i: Instant) {
  const q = i.q, { G: g, H: h, crane, aTete, tf, nuque } = s, r = s.air * 0.5, dq = i.c.queue!.pts;
  patte(pl, s.pattes[1]!, 0); patte(pl, s.pattes[3]!, 0);
  for (let k = 1; k < dq.length; k++) pl.membre(dq[k - 1]!, 1.2 - k * 0.1, dq[k]!, 1.1 - k * 0.1);
  // cage profonde, ventre creusé
  const x = (o: P, a: number, b: number) => s.vu(dans(o, -s.pente, a, b)), m = entre(h, g, 0.45), arc = q.arc!;
  if (s.face > 0.02) for (const o of [h, g]) pl.membre(s.vu(p(o.u, o.v + 0.4)), 3 * s.face, s.vu(p(o.u, o.v - 2.6)), 2.6 * s.face); // vu de face, il a une largeur
  pl.doux([x(g, 2.8, 1.4), x(g, 0, 3.1), x(m, 1, 2.7 + arc), x(h, 0.6, 2.7 + arc * 0.4), x(h, -2.7, 1.3), x(h, -2.6, -1.6), x(h, 0.4, -2.2), x(m, -0.6, -1.4 + arc * 0.6), x(g, -3.4, -3.4 - r), x(g, 0, -4 - r), x(g, 2.7, -2)]);
  // côtes : deux fentes, assez écartées pour ne jamais se rejoindre
  for (const k of [-1.4, -4.6]) for (const b of [0.6, -0.4, -1.4]) pl.ajour(x(g, k, b), 200);
  if (q.poil! > 0.05) poils(pl, s, q.poil!, i.t, arc);
  pl.membre(s.vu(p(g.u + 0.6, g.v + 0.3)), 2.9, nuque, 1.9);
  if (Math.abs(tf) < 0.8) pl.rond(crane, 2.3); // de face, il reste un crâne
  tete(pl, crane, aTete, tf, i.forme === 1 ? Math.max(0.42, q.gueule!) : q.gueule!, i, s);
  if (i.forme === 1) { const b = bouche(s); pl.rond(b, CONTACT.balle, 90); pl.ajour(b); }
  patte(pl, s.pattes[0]!, 50); patte(pl, s.pattes[2]!, 50);
}
/** où il tient ce qu'il porte (`Puppet.forme` 1 : la balle) */
const bouche = (s: Chien) => dans(s.crane, s.aTete, 5.6, -1.5, s.tf);
function patte(pl: Plume, t: Patte, l: number) {
  if (t.j) { pl.membre(t.h, 2.5, t.m, 1.35, l); pl.membre(t.m, 1.3, t.j, 0.8, l); pl.membre(t.j, 0.8, t.b, 0.8, l); } else { pl.membre(t.h, 1.7, t.m, 1.1, l); pl.membre(t.m, 1.05, t.b, 0.8, l); }
  pl.membre(p(t.b.u - 0.2, t.b.v - 0.1), 0.85, p(t.b.u + 1.5, t.b.v - 0.2), 0.7, l);
}
function tete(pl: Plume, o: P, a: number, tf: number, m: number, i: Instant, s: Chien) {
  const h = (x: number, y: number) => dans(o, a, x, y, tf), mach = (x: number, y: number) => { const c = m * 34 * RAD, X = x - 0.4, Y = y + 1.2; return h(0.4 + X * Math.cos(c) + Y * Math.sin(c), -1.2 - X * Math.sin(c) + Y * Math.cos(c)); };
  // simulées tête droite, posées sur la tête tournée
  const tour = (l: P[]) => { const k = Math.cos(s.hoche * RAD), n = Math.sin(s.hoche * RAD); return l.map(e => { const u = e.u - o.u, v = e.v - o.v; return h(u * k - v * n, u * n + v * k); }); };
  const e = tour(i.c.oreille!.pts), b = tour(i.c.cassee!.pts);
  pl.plein(enveloppe([[e[0]!, 1.3], [e[1]!, 1], [e[2]!, 0.4]]));
  pl.plein([h(-2.6, -0.8), h(-2.3, 1.6), h(-0.6, 2.6), h(1.2, 2.2), h(2.3, 1), h(4.4, 0.7), h(6.4, 0.6), h(7, -0.2), h(6.4, -1), h(2, -1.3), h(-1, -2.4)]);
  pl.plein([mach(-1.6, -0.6), mach(0.4, -0.9), mach(5.6, -1.1), mach(5.4, -1.9), mach(1.4, -2.6), mach(-1.4, -2.4)]);
  if (m > 0.25) { pl.trait(h(5.6, -1), h(5.5, -2)); pl.trait(h(3.6, -1.2), h(3.6, -1.9)); }
  pl.membre(b[0]!, 1.3, b[1]!, 0.9, 40); pl.membre(b[1]!, 0.9, b[2]!, 0.5);
}
/** échine hérissée */
function poils(pl: Plume, s: Chien, k: number, t: number, arc: number) {
  const x = (o: P, a: number, b: number) => dans(o, -s.pente, a, b);
  for (let n = 0; n < 11; n++) {
    const f = n / 10, b = f < 0.75 ? x(entre(s.h, s.g, f / 0.75), 0, 1.8 + arc * Math.sin(Math.min(1, f / 0.75) * 2.6) * 0.9) : entre(p(s.g.u + 0.4, s.g.v + 2.4), p(s.nuque.u - 1, s.nuque.v + 1), (f - 0.75) / 0.25);
    const l = k * (2.2 + 1.4 * Math.sin(n * 2.3) + 0.7 * bruit(t * 9, n)), c = x(b, -1.4 * k - 0.8, l + 0.6); pl.plein([x(b, -1, -0.6), c, x(b, 1.1, -0.4)]);
  }
}

export const chien: Personnage<Chien> = {
  hauteur: 18, base, anims, encre: 0.5,
  liens: { queue: { n: 5, l: 2.5, a: -90, suit: 0.3, hz: 2.6, z: 0.3, poids: 0.12 }, oreille: { n: 2, l: 1.9, a: 0, suit: 1, courbe: -6, hz: 5.5, z: 0.3 }, cassee: { n: 2, l: 1.8, a: 0, suit: 1, courbe: 110, hz: 5, z: 0.26 } },
  tremble: { px: 0.35, py: 0.4, hy: 0.4, cou: 3, tete: 3, a1x: 0.2 },
  regarder(q, cible, tete, k, dos) {
    const vers = borne(-Math.atan2(cible.v - tete.v, Math.max(4, Math.abs(cible.u - tete.u))) / RAD, dos < 0 ? -24 : -62, 50); // par-dessus l'épaule, il ne lève pas le nez
    q.tete = mel(q.tete!, vers, k * 0.9); q.tf = mel(q.tf!, dos, k); q.cou = mel(q.cou!, borne(q.cou! + vers * 0.35, 4, 104), k); q.o1 = mel(q.o1!, Math.max(q.o1!, 0.8), k);
    if (q.dz! > 0) q.dz = q.dz! * mel(1, borne((cible.v - 23) / 14.5, 0.25, 2.4), k); // la gueule arrive à hauteur du disque
  },
  poser, dessiner, tete: s => s.crane, points: s => ({ bouche: bouche(s), tete: s.crane }),
  volte: { angles: ['ab'], cotes: ['a1x', 'a2x', 'p1x', 'p2x', 'tf'], chaines: ['queue'] },
  oeil: s => [dans(s.crane, s.aTete, 1.6, 0.7, s.tf)],
  articulations: s => [s.g, s.h, s.crane, dans(s.crane, s.aTete, 6, 0, s.tf), ...s.pattes.flatMap(t => [t.m, t.b])],
};
