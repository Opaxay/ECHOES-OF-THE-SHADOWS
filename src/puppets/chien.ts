/**
 * LE CHIEN. Bâtard maigre, côtes à jour, une oreille cassée. Il n'a qu'une idée : attendre.
 * Ses oreilles et sa queue parlent avant lui.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, plus, TAU, type Anim } from './pose';
import { enveloppe, type Plume } from './plume';
import type { Instant, Personnage } from './personnage';
import { dans, deuxOs, dir, entre, p, RAD, va, type P } from './squelette';

/**
 * px,py garrot · hx,hy croupe · arc dos rond · cou, tete angles · gueule 0..1 · o1 oreille droite, o2 cassée (-1 couchée, 1 dressée)
 * qa direction de la queue (-90 = derrière, 0 = en l'air), qc enroulement · a1/a2 pattes avant, p1/p2 arrière · j1/j2 canon couché au sol (90)
 */
const base: PuppetPose = {
  px: 6.2, py: 12.2, hx: -6.4, hy: 12, arc: 0.3, cou: 46, tete: 10, tf: 1, gueule: 0, o1: 0.4, o2: 0.2, qa: -118, qc: -4, poil: 0,
  a1x: 7, a1y: 0, a2x: 5, a2y: 0, p1x: -6.4, p1y: 0, p2x: -8.6, p2y: 0, j1: 14, j2: 14, rf: 0.42, ra: 1, trem: 0, ech: 1, x: 0, dz: 0, cap: 1,
};
const { cles } = atelier(base);

// ───────────────────────── JEU ─────────────────────────
const sphinx: PuppetPose = { px: 5.4, py: 6.4, hx: -6, hy: 5, arc: 0.6, cou: 38, tete: 6, a1x: 13, a2x: 11, p1x: -1.4, p2x: -3.4, j1: 84, j2: 84, qa: -108, qc: 3, rf: 0.3, ra: 1.2 };
const roule: PuppetPose = { ...sphinx, py: 5.4, hy: 5, px: 3.4, hx: -4.8, arc: 3.4, cou: 104, tete: 14, o1: -0.2, o2: -0.3, a1x: 11.6, a2x: 10, p1x: 0.6, p2x: -1, qa: -104, qc: -9, rf: 0.2, ra: 1.8 };
const assis: PuppetPose = { px: 2.8, py: 12.8, hx: -5, hy: 4.4, arc: 1.2, cou: 26, tete: 4, a1x: 5, a2x: 3.4, p1x: -0.6, p2x: -2.4, j1: 82, j2: 82, qa: -100, qc: 0 };

/** Allure : chaque patte a sa phase. */
function allure(f: number, q: PuppetPose, ph: [number, number, number, number], demi: number, leve: number, appui: number) {
  const n = ['a1', 'a2', 'p1', 'p2'], c = [6.2, 5, -7, -8];
  n.forEach((k, i) => {
    const u = (f + ph[i]!) % 1; let x: number, y = 0, plie = 0;
    if (u < appui) x = demi * (1 - 2 * u / appui); else { const w = (u - appui) / (1 - appui); x = demi * (-1 + 2 * lisse(0, 1, w)); y = Math.sin(w * Math.PI) * leve; plie = Math.sin(w * Math.PI); }
    q[k + 'x'] = c[i]! + x; q[k + 'y'] = y; if (i > 1) q['j' + (i - 1)] = 14 + 26 * plie - x * 2.2;
  });
}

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
    [0, { py: 5.6, px: 5, hy: 12.8, hx: -6, arc: -1.2, cou: 52, tete: -16, a1x: 13, a2x: 11, o1: 0.9, o2: 0.5, qa: -30, qc: 8, gueule: 0.35, rf: 1.4 }], [0.75, { py: 5.2, tete: -20 }], [0.95, { py: 5.2, a1x: 13, a2x: 11, p1x: -6.4, p2x: -8.6, dz: 0, hy: 12.8 }],
    [1.15, { py: 13.4, hy: 11.4, a1x: 9.5, a1y: 4, a2x: 7, a2y: 5, dz: 2.4, cou: 32, tete: -10 }], [1.35, { a1x: 6, a1y: 0, a2x: 9.4, a2y: 0, dz: 0, py: 9.4 }, 'choc'], [1.55, { py: 6, a1x: 6.4, cou: 50 }], [1.72, { gueule: 0.1 }], [1.8, { gueule: 0.8, tete: -28, py: 6.6 }], [1.95, { gueule: 0.2, tete: -16 }],
    [2.1, { a1x: 6.4, a1y: 0, a2x: 9.4, a2y: 0 }], [2.3, { a1x: 11, a1y: 2.4, a2x: 10, a2y: 1.6 }], [2.5, { a1x: 13, a1y: 0, a2x: 11, a2y: 0 }],
  ], { evts: [{ t: 1.78, nom: 'aboie' }], plus: (t, q) => { plus(q, 'qa', 26 * Math.sin(t / 2.6 * TAU * 12)); } }),

  // Ce n'est plus un chien, c'est ce que voit celui qui a peur du chien.
  grogne: cles(5, false, [
    [0, { px: 5.6, py: 9.6, hy: 10, cou: 78, tete: 6, o1: -1, o2: -1, qa: -84, qc: 0, gueule: 0.12, poil: 0.2, ech: 1, arc: 1 }], [0.45, { py: 9, ech: 1.02 }],
    [1.15, { px: 6.6, py: 14, hx: -6.4, hy: 11.4, arc: 2.8, cou: 74, tete: 16, a1x: 9.4, a2x: 5.8, p1x: -7, p2x: -10.4, poil: 1, gueule: 0.45, ech: 1.95, qa: -66, trem: 0.35, rf: 1.1, ra: 2 }],
    [1.8, { px: 7.6, py: 13.2, cou: 82, tete: 12, gueule: 0.32, ech: 1.9 }], [2.6, { px: 7.8, tete: 18, gueule: 0.36, ech: 1.92 }], [3.1, { px: 8.8, cou: 80, tete: 4, gueule: 0.85, ech: 2 }, 'choc'], [3.35, { px: 8.2, gueule: 0.4, tete: 14, ech: 1.94 }], [4.2, { px: 7.4, cou: 84, tete: 16, gueule: 0.3 }], [5, { px: 7.6, py: 13.2, cou: 82, tete: 12, gueule: 0.32, ech: 1.9 }],
  ], { reprise: 1.8, evts: [{ t: 0.6, nom: 'grogne' }, { t: 3.08, nom: 'claque' }, { t: 4.98, nom: 'grogne' }] }),

  // Tout rentre : la queue, les oreilles, le cou. Il voudrait suivre et n'ose pas.
  gemit: cles(5, true, [
    [0, { py: 10.6, hy: 9.6, hx: -5.6, px: 5.2, arc: 2.2, cou: 70, tete: 14, o1: -0.8, o2: -0.7, qa: -160, qc: -17, p1x: -4.6, p2x: -6.6, trem: 0.3, rf: 0.8 }], [0.9, { a1x: 7, a1y: 0 }], [1.2, { a1x: 9, a1y: 3 }], [1.9, { a1x: 9, a1y: 2.4, tete: 4, cou: 58 }], [2.15, { a1x: 7, a1y: 0 }],
    [2.5, { cou: 50, tete: -14, gueule: 0 }], [2.7, { gueule: 0.22 }], [3.2, { gueule: 0.18, tete: -18, cou: 48 }], [3.4, { gueule: 0 }], [4, { cou: 74, tete: 20, py: 10.2 }],
  ], { evts: [{ t: 2.68, nom: 'gemit' }] }),

  // Le nez au sol, un tour, un autre : il cherche la place où l'odeur est encore là.
  tourne_en_rond: { duree: 4.4, boucle: true, jeu: (t, q) => {
    const f = t / 4.4 * 2, tour = f % 1, vers = f < 1 ? 1 : -1; allure(t / 0.55 % 1, q, [0, 0.5, 0.75, 0.25], 3, 1.6, 0.6);
    q.x = vers * mel(-9, 9, lisse(0.02, 0.9, tour)); q.cap = vers * (1 - 2 * lisse(0.9, 1, tour)); // il pivote au bout de sa piste
    Object.assign(q, { py: 11, hy: 11.6, cou: 104, tete: 40 + 5 * Math.sin(t * TAU / 4.4 * 6), o1: 0.1, o2: 0, qa: -96 + 8 * Math.sin(t * TAU / 4.4 * 4), arc: 1 });
  } },

  // Une seule note, tenue jusqu'au bout du souffle.
  hurle: cles(6, false, [
    [0, { ...assis, o1: 0.2, o2: 0.1, tete: 6 }], [0.7, { cou: 40, tete: 22, py: 12.2, px: 3 }], [1.6, { cou: 2, tete: -66, py: 13.6, px: 2, o1: -0.9, o2: -0.9, gueule: 0.1, ra: 0 }], [1.8, { gueule: 0.5 }], [3.9, { cou: -4, tete: -74, gueule: 0.42, py: 13.8 }], [4.4, { gueule: 0.05, cou: 6, tete: -56 }], [5.2, { cou: 34, tete: 16, py: 12.4, o1: -0.3, ra: 1 }], [6, { cou: 36, tete: 18, o1: 0, o2: 0 }],
  ], { evts: [{ t: 1.75, nom: 'hurle' }], plus: (t, q) => { const k = lisse(1.8, 2.4, t) * (1 - lisse(3.9, 4.3, t)); plus(q, 'tete', 2 * Math.sin(t * 30) * k); plus(q, 'gueule', 0.06 * Math.sin(t * 26) * k); } }),
};

// ───────────────────────── OS ─────────────────────────
interface Patte { h: P; m: P; b: P; /** jarret (arrière) */ j: P | null }
interface Chien { g: P; h: P; crane: P; aTete: number; hoche: number; tf: number; nuque: P; pattes: Patte[]; air: number; pente: number }

function poser(i: Instant): Chien {
  const q = i.q, v = (k: string) => q[k] ?? 0, a = (i.air - 0.5) * v('ra'), g = p(v('px'), v('py') + a * 0.5), h = p(v('hx'), v('hy') + a * 0.2), pente = Math.atan2(g.v - h.v, g.u - h.u) / RAD;
  const avant = (n: string): Patte => { const s = dans(g, -pente * 0.6, 0.2, -1.6), c = p(v(n + 'x') - 0.4, v(n + 'y') + 0.9), r = deuxOs(s, c, 5.5, 5.6, 1); return { h: s, m: p(r.coude.u, Math.max(1, r.coude.v)), b: r.bout, j: null }; };
  const arriere = (n: string, k: string): Patte => { const s = dans(h, -pente * 0.6, -0.3, -0.8), c = p(v(n + 'x') - 0.6, v(n + 'y') + 0.8), j = va(c, dir(-v(k)), 4.2), r = deuxOs(s, j, 6, 5.6, -1); return { h: s, m: r.coude, b: c, j: r.bout }; };
  const nuque = va(p(g.u + 0.8, g.v + 0.8), dir(v('cou')), 6.4), t = v('tf'), tf = (t < 0 ? -1 : 1) * Math.max(0.5, Math.abs(t));
  const s: Chien = { g, h, nuque, crane: nuque, aTete: v('tete') * tf, hoche: v('tete'), tf, pattes: [avant('a1'), avant('a2'), arriere('p1', 'j1'), arriere('p2', 'j2')], air: a, pente };
  i.c.queue!.suivre(dans(h, -pente, -2.2, 1.2), -pente, i.dt, i.du, i.dv, { a: v('qa'), courbe: v('qc') });
  i.c.oreille!.suivre(dans(s.crane, v('tete'), -1.2, 2), v('tete'), i.dt, i.du, i.dv, { a: mel(-88, -12, borne(v('o1') * 0.5 + 0.5, 0, 1.2)) });
  i.c.cassee!.suivre(dans(s.crane, v('tete'), -0.2, 2.2), v('tete'), i.dt, i.du, i.dv, { a: mel(-84, 4, borne(v('o2') * 0.5 + 0.5, 0, 1.2)), courbe: 118 });
  return s;
}

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, s: Chien, i: Instant) {
  const q = i.q, { g, h, crane, aTete, tf, nuque } = s, r = s.air * 0.5, dq = i.c.queue!.pts;
  patte(pl, s.pattes[1]!, 0); patte(pl, s.pattes[3]!, 0);
  for (let k = 1; k < dq.length; k++) pl.membre(dq[k - 1]!, 1.2 - k * 0.1, dq[k]!, 1.1 - k * 0.1);
  // cage profonde, ventre creusé
  const x = (o: P, a: number, b: number) => dans(o, -s.pente, a, b), m = entre(h, g, 0.45), arc = q.arc!;
  pl.doux([x(g, 2.8, 1.4), x(g, 0, 3.1), x(m, 1, 2.7 + arc), x(h, 0.6, 2.7 + arc * 0.4), x(h, -2.7, 1.3), x(h, -2.6, -1.6), x(h, 0.4, -2.2), x(m, -0.6, -1.4 + arc * 0.6), x(g, -3.4, -3.4 - r), x(g, 0, -4 - r), x(g, 2.7, -2)]);
  // côtes : deux fentes, assez écartées pour ne jamais se rejoindre
  for (const k of [-1.4, -4.6]) for (const b of [0.6, -0.4, -1.4]) pl.ajour(x(g, k, b), 200);
  if (q.poil! > 0.05) poils(pl, s, q.poil!, i.t, arc);
  pl.membre(p(g.u + 0.6, g.v + 0.3), 2.9, nuque, 1.9);
  tete(pl, crane, aTete, tf, q.gueule!, i, s);
  patte(pl, s.pattes[0]!, 50); patte(pl, s.pattes[2]!, 50);
}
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
  hauteur: 18, base, anims,
  liens: { queue: { n: 5, l: 2.5, a: -90, suit: 0.3, hz: 2.6, z: 0.3, poids: 0.12 }, oreille: { n: 2, l: 1.9, a: 0, suit: 1, courbe: -6, hz: 5.5, z: 0.3 }, cassee: { n: 2, l: 1.8, a: 0, suit: 1, courbe: 110, hz: 5, z: 0.26 } },
  tremble: { px: 0.35, py: 0.4, hy: 0.4, cou: 3, tete: 3, a1x: 0.2 },
  regarder(q, cible, tete, k, dos) {
    const vers = borne(-Math.atan2(cible.v - tete.v, Math.max(4, Math.abs(cible.u - tete.u))) / RAD, dos < 0 ? -24 : -62, 50); // par-dessus l'épaule, il ne lève pas le nez
    q.tete = mel(q.tete!, vers, k * 0.9); q.tf = mel(q.tf!, dos, k); q.cou = mel(q.cou!, borne(q.cou! + vers * 0.35, 4, 104), k); q.o1 = mel(q.o1!, Math.max(q.o1!, 0.8), k);
    if (q.dz! > 0) q.dz = q.dz! * mel(1, borne((cible.v - 23) / 14.5, 0.25, 2.4), k); // la gueule arrive à hauteur du disque
  },
  poser, dessiner, tete: s => s.crane,
  oeil: s => [dans(s.crane, s.aTete, 1.6, 0.7, s.tf)],
  articulations: s => [s.g, s.h, s.crane, dans(s.crane, s.aTete, 6, 0, s.tf), ...s.pattes.flatMap(t => [t.m, t.b])],
};
