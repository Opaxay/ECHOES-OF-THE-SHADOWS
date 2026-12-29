/**
 * LE PAPA DU CONTE : tout ce que l'Acteur fait pour son petit, avec lui, ou à cause de lui. Avant son dernier salut il ne se plie jamais en deux : droit, le chapeau, la canne, deux jambes ; on doit dire « un monsieur » en une seconde.
 * Rien de tout cela ne se déplace, sauf `marche` et `epaules_marche` (`vitesse`). Les secondes utiles à qui cale un lieu sont en tête de chaque geste.
 */
import type { PuppetPose } from '../core/types';
import { lisse, mel, plus, TAU, type Anim, type Cle, type Jeu } from './pose';
import { pas, vitesse } from './humain';
import { RAD, type P } from './squelette';

type Cles = (duree: number, boucle: boolean, cles: Cle[], o?: Partial<Anim> & { plus?: Jeu }) => Anim;
/** px entre le bout de la canne et la main qui la tient */
const PRISE = 29.07;
/** Le bassin ne monte jamais plus haut que ses jambes : les pieds restent par terre, et la canne sous la main. */
const porter = (a: Anim): Anim => ({ ...a, jeu: (t, q) => {
  a.jeu(t, q); const l = 26.3;
  for (const f of ['f1', 'f2']) { const d = q[f + 'x']! - q.bx!; q.by = Math.min(q.by!, q[f + 'y']! + 2 + Math.max(0, -Math.sin(q[f + 'a']! * RAD)) * 3.4 + Math.sqrt(Math.max(60, l * l - d * d))); }
} });

/** Un geste qui dure repasse par sa `reprise` : ses dernières images y mènent, sans couture. */
export const refermer = (a: Anim): Anim => { if (!a.reprise) return a; let r: PuppetPose | null = null; return { ...a, jeu: (t, q) => {
  if (t > a.duree - 0.8) { r ??= (() => { const o = { ...q }; a.jeu(a.reprise!, o); return o; })(); a.jeu(t, q); const k = lisse(a.duree - 0.8, a.duree, t); for (const n in r) q[n] = mel(q[n]!, r[n]!, k); } else a.jeu(t, q);
} }; };

/** Un genou à terre, le pied de devant n'a pas bougé. */
const GENOU: PuppetPose = { by: 16.4, bx: -5, bust: 0, dos: 2, cou: 6, tete: -4, f1x: 6.6, f1y: 0, f1a: 0, f2x: -17, f2y: 0, f2a: -58, g1: 1, g2: 1, vol: 38 };
/** le pied de derrière recule, le corps se pose dessus */
const descendre = (t: number): Cle[] => [
  [t, { by: 27, bx: -1.4, f2x: -3.4, f2y: 0, f2a: 0, g1: 0.4, g2: 0.4, vol: 0 }], [t + 0.3, { vol: 0 }], [t + 1.05, { vol: 46 }], [t + 1.5, { vol: 38 }], [t + 0.16, { by: 27.6, bx: -0.9 }], [t + 0.18, { f2y: 0, f2x: -3.4 }], [t + 0.36, { f2y: 3 }], [t + 0.56, { f2x: -17, f2y: 0, f2a: -50 }], [t + 0.6, { g1: 1, g2: 1 }],
  [t + 0.8, { by: 15.5, bx: -5, f2a: -58 }, 'choc'], [t + 1, { by: 16.8 }], [t + 1.25, { by: 16.4 }],
];
/** et il se relève : le poids passe devant, la jambe de derrière revient la dernière */
const monter = (t: number): Cle[] => [
  [t, { by: 16.4, bx: -5, f2x: -17, f2y: 0, f2a: -58, g1: 1, g2: 1, vol: 38 }], [t + 1.5, { vol: 0 }], [t + 0.22, { by: 15.6, bx: -4.2 }], [t + 0.75, { by: 22, bx: 0.4 }], [t + 0.7, { f2x: -17, f2y: 0, f2a: -40 }], [t + 0.92, { f2y: 2.6 }], [t + 1.14, { f2x: -3.4, f2y: 0, f2a: 0 }], [t + 1.1, { g1: 0.7, g2: 0.7 }], [t + 1.4, { by: 27.4, bx: -0.8, g1: 0.4, g2: 0.4 }], [t + 1.7, { by: 27, bx: -1.4 }],
];
/** Les bras ouverts, à hauteur d'enfant : l'un vers lui, l'autre grand derrière, les coudes souples, les mains ouvertes. */
const OUVERTS: PuppetPose = { ...GENOU, bust: -5, dos: -3, cou: 6, tete: -6, c1: 0, c2: 0, m1x: 17.8, m1y: 1.6, k1: 0.8, o1: 1, m2x: -17.4, m2y: 1.4, k2: -0.8, o2: 1, kt: 1, ep: 0, trem: 0 };
/** à bout de bras au-dessus de lui */
const PERCHE: PuppetPose = { perche: 1, plu: 1, cou: 42, tete: 5, pench: 10 };
/** la canne plantée plus loin : devant lui, la petite jambe pend toute seule */
const LOIN: PuppetPose = { kx: 20.4, ky: 0, t2x: 15.8, t2y: 28.9 };

/** la main en cornet, loin derrière l'oreille : on la compte, elle n'est pas dans les cheveux */
const CORNET: PuppetPose = { tmx: -11.4, tmy: -2.6, tma: -14 };

/** Le chemin du bout de la canne : le carré d'abord, puis les deux barres. Un coin se passe sans hâte. */
const COINS: readonly (readonly [t: number, u: number, v: number, pose: 0 | 1])[] = [[0.7, 30, 50, 1], [1.12, 47, 50, 1], [1.2, 47, 49.6, 1], [1.6, 47, 31, 1], [1.68, 46.6, 31, 1], [2.06, 30, 31, 1], [2.14, 30, 31.4, 1], [2.5, 30, 50, 1], [2.72, 38.5, 50, 0], [3.14, 38.5, 31, 1], [3.34, 30, 40.5, 0], [3.74, 47, 40.5, 1]];
const tracer = (t: number): P => { let i = 0; while (i < COINS.length - 2 && COINS[i + 1]![0] <= t) i++; const a = COINS[i]!, b = COINS[i + 1]!, k = lisse(0, 1, (t - a[0]) / (b[0] - a[0])); return { u: mel(a[1], b[1], k), v: mel(a[2], b[2], k) }; };
/** L'encre laissée en l'air à la seconde `t` de `cadre_fenetre` : ses traits, bout à bout. Elle sèche dans l'ordre où elle est venue. */
export function encreDeFenetre(t: number): readonly (readonly [P, P])[] {
  if (t <= 0.7 || t > 5.65) return []; const l: [P, P][] = [], de = 0.7 + 3.1 * lisse(4.7, 5.65, t);
  for (let i = 1; i < COINS.length; i++) { const a = COINS[i - 1]!, b = COINS[i]!, x = Math.max(a[0], de), y = Math.min(b[0], t); if (b[3] && y > x) l.push([tracer(x), tracer(Math.min(y, b[0] - 1e-4))]); }
  return l;
}

export function papa(cles: Cles, POSE: PuppetPose): Record<string, Anim> {
  const DEBOUT: PuppetPose = { ...POSE, joue: 1, plante: 1, ap: 1, c1: 0, a1: 0, o1: 0, c2: 1, t2x: 11.6, t2y: 29, a2: 60, o2: 0, k2: 1, ch: 0, plat: 0, doigt: 0, tm: 0, pench: 0, tf: 1, cap: 1, kt: 0, cal: 0, kx: 13.6, ky: 0 };
  /** debout, le petit dans ses bras */
  const PORTE: PuppetPose = { ...DEBOUT, kt: 1, c2: 0, k2: 1, o1: 0, o2: 0, ldos: 1, ldos2: 1, bust: -8, dos: 6, cou: 10, tete: 11, bx: -1.8, pench: -13 };
  /** la canne passe derrière lui : devant, la main qui parle est toute seule. Puis elle revient */
  const DERRIERE: PuppetPose = { kx: -17, ky: 0, t2x: -13.4, t2y: 28.8, k2: -1, c2: 1 };
  const derriere = (t: number): Cle[] => [[t, { kx: 13.6, ky: 0, t2x: 11.6, t2y: 29, k2: 1 }], [t + 0.24, { kx: 0, ky: 5, t2x: 1, t2y: 33.6, k2: 0 }], [t + 0.48, { ...DERRIERE }]];
  const devant = (t: number): Cle[] => [[t, { ...DERRIERE }], [t + 0.24, { kx: 0, ky: 5, t2x: 1, t2y: 33.6, k2: 0 }], [t + 0.48, { kx: 13.6, ky: 0, t2x: 11.6, t2y: 29, k2: 1 }]];
  /** la foulée d'un homme qui se sait regardé : la jambe loin, la canne qui se plante juste après elle, et le corps qui passe par-dessus */
  const T = 1.06, DEMI = 9.6, V = vitesse(DEMI, 0.6, T);
  const foulee: Jeu = (t, q) => {
    const f = t / T, s = Math.sin(f * TAU), u = (f + 1 - 0.07) % 1, APPUI = 0.56, long = V * T * APPUI; pas(f, q, DEMI, 3.4, { bob: 1.6, centre: -0.8 });
    Object.assign(q, { by: q.by! + 0.4, bx: 0, bust: -5 + 1.6 * Math.cos(f * TAU * 2), dos: 1, cou: 6, tete: -8 + 2 * Math.cos(f * TAU * 2 - 1), g1: 0.9, g2: 0.9, joue: 1, plante: 1 });
    if (u < APPUI) { q.kx = 19 - long * u / APPUI; q.ky = 0; } else { const k = (u - APPUI) / (1 - APPUI); q.kx = mel(19 - long, 19, lisse(0, 1, k)); q.ky = 5 * Math.sin(k * Math.PI); }
    q.t2x = mel(q.kx, 9.4, 0.62); q.t2y = q.ky + Math.sqrt(PRISE * PRISE - (q.t2x - q.kx) ** 2); q.m1x = -0.6 - 7 * s; q.m1y = -15.4 + 1.6 * s * s; q.k1 = 0.8; q.o1 = 0.2;
  };
  const PAS = [{ t: 0.02, nom: 'pas' }, { t: 0.55, nom: 'pas' }, { t: 0.09, nom: 'canne' }];

  const g: Record<string, Anim> = {
    marche: { duree: T, boucle: true, vitesse: V, fondu: 0.35, evts: PAS, jeu: foulee },
    epaules_marche: { duree: T, boucle: true, vitesse: V, fondu: 0.35, evts: PAS, jeu: (t, q) => { foulee(t, q); Object.assign(q, PERCHE); q.bust = q.bust! + 3; q.by = q.by! - 1.8; } },

    // Un genou à terre, appuyé sur sa canne. La main tape l'épaule, deux fois : « monte ». Puis il attend, la tête penchée. (à terre : 0,8 s)
    genou: cles(8.6, false, [
      [0, DEBOUT], ...descendre(0), [0.3, { bust: -7, tete: -12 }], [0.75, { bust: 6, dos: 4, tete: 4 }], [1.1, { bust: 0, dos: 2, tete: -6 }], [0.9, { t2x: 12, t2y: 28, a2: 60 }], [0.35, { m1x: -1, m1y: -14 }], [0.95, { m1x: 11, m1y: -12, k1: 1 }], [1.4, { m1x: 11.4, m1y: -13.4 }],
      [2, { m1x: 11.4, m1y: -13.4, o1: 0, ep: 0, tete: -4 }], [2.5, { m1x: 7, m1y: -2, o1: 0.2, tete: 6 }], [2.8, { m1x: 3.6, m1y: 6 }], [2.95, { m1x: 1.4, m1y: 2.6 }, 'choc'], [3.2, { m1x: 3.4, m1y: 6 }], [3.36, { m1x: 1.4, m1y: 2.6 }, 'choc'], [3.8, { m1x: 5, m1y: 1, tete: -8 }], [4.4, { m1x: 11, m1y: -11, tete: -6 }], [4.8, { m1x: 11.4, m1y: -13.4 }],
      [5.6, { bust: 2, tete: 4, dos: 4 }], [7, { bust: 0, tete: 2, dos: 2 }], [8.6, { ...DEBOUT, ...GENOU, t2x: 12, t2y: 28, m1x: 11.4, m1y: -13.4, tete: -4 }],
    ], { reprise: 2, fondu: 0.4, evts: [{ t: 0.78, nom: 'genou' }, { t: 2.95, nom: 'tapote' }, { t: 3.36, nom: 'tapote' }] }),

    // Il lâche sa canne, un genou à terre, et il ouvre les bras. Puis il attend. Les bras descendent sans qu'il le veuille : il les remonte, l'un, puis l'autre. (bras ouverts : 1,7 s ; il tient tant qu'on veut)
    bras_ouverts: cles(17, false, [
      [0, DEBOUT], ...descendre(0.12), [0.24, { bust: -9, dos: -1, ep: 1.6, tete: -14 }], [0.5, { ep: 0 }], [0.9, { bust: 7, dos: 5, tete: 4 }], [1.3, { bust: -3, dos: 0 }], [1.6, { bust: -7, dos: -4, tete: 0 }], [1.95, { bust: -5, dos: -3, cou: 6, tete: -8 }],
      // la canne : elle n'a plus d'importance
      [0.2, { o2: 0, c2: 1 }], [0.34, { o2: 1 }], [0.3, { kt: 0 }], [0.86, { kt: 0.98 }, 'choc'], [0.94, { kt: 0.95 }], [1.04, { kt: 1 }, 'choc'], [0.34, { c2: 1 }], [0.6, { c2: 0, m2x: 6, m2y: -13, k2: 1 }], [0.95, { m2x: -3, m2y: -17, k2: 0 }], [1.3, { m2x: -14.4, m2y: -10, k2: -0.7 }], [1.76, { m2x: -17, m2y: 3 }], [2.15, { m2x: -17.4, m2y: 1.4, k2: -0.8, o2: 1 }],
      [0.4, { m1x: -4, m1y: -13 }], [0.8, { m1x: 5, m1y: -15, o1: 0.4 }], [1.15, { m1x: 15, m1y: -8, k1: 0.7 }], [1.48, { m1x: 17.4, m1y: 3, o1: 1 }], [1.8, { m1x: 17.8, m1y: 1.6, k1: 0.8 }],
      [2.4, OUVERTS],
      // ça pèse : la main de devant descend, descend, tremble
      [4.4, { m2y: 1, tete: -8 }], [5.4, { m1y: 0.4, tete: -5, trem: 0 }], [7.6, { m1y: -6, m1x: 17, bust: -1, dos: 1, tete: 0, trem: 0.18, m2y: -0.6 }], [8.3, { m1y: -7, trem: 0.32 }], [8.5, { ep: 0, by: 16.1 }], [8.85, { m1x: 17, m1y: 3.6, bust: -8, dos: -4, ep: 1.8, by: 17.2 }], [9.3, { m1x: 17.8, m1y: 1.8, ep: 0.2, by: 16.4, trem: 0.05, bust: -5, tete: -8 }],
      // l'autre aussi
      [10.4, { m2y: -3, bust: -4 }], [11.6, { m2y: -7.4, m2x: -17, trem: 0.28, tete: -3 }], [12.1, { m2y: 3.4, m2x: -16.6, trem: 0.05, bust: -7, by: 16.9 }], [12.6, { m2y: 1.6, m2x: -17.4, by: 16.4 }],
      // un coup d'oeil par terre ; et il relève le menton
      [13.4, { m1y: 0, tete: -4 }], [14.2, { tete: 20, cou: 12, dos: 3 }], [15, { tete: 18, ep: 1 }], [15.8, { tete: -10, cou: 6, dos: -4, ep: 0, m1y: 2 }], [17, OUVERTS],
    ], { reprise: 2.4, fondu: 0.35, evts: [{ t: 0.86, nom: 'canne' }, { t: 0.92, nom: 'genou' }] }),

    // Les bras tombent, tout raides. Il reprend sa canne, et il se déplie dessus. (debout : 2,6 s)
    se_releve: cles(3.4, false, [
      [0, OUVERTS], [0.3, { m1y: 5.4, m2y: 5, ep: 1 }], [0.75, { m1x: 13, m1y: -9, ep: 0, o1: 0.3 }], [0.95, { m2x: -13, m2y: -9, o2: 0.3 }], [1.1, { m1x: 9, m1y: -13, tete: 6, dos: 6, bust: 2 }], [1.25, { m2x: -4, m2y: -16, k2: 0 }], [0.9, { kt: 1 }],
      // la canne revient dans la main
      [1.2, { c2: 0 }], [1.55, { c2: 1, k2: 1, t2x: 11, t2y: 20, bust: 9, tete: 16 }], [1.3, { kt: 1 }], [1.72, { kt: 0 }], [1.6, { o2: 0.6 }], [1.75, { o2: 0, t2y: 21 }], [2.2, { t2x: 11.6, t2y: 29 }], ...monter(1.5), [2.3, { bust: 6 }], [2.7, { bust: -7, m1x: 2, m1y: -12 }], [2.8, { tete: -4 }], [3.4, DEBOUT],
    ], { fondu: 0.4, evts: [{ t: 0.8, nom: 'craque' }, { t: 1.72, nom: 'canne' }] }),

    // Le chapeau, tout droit, très haut, le torse avec. Un petit signe du menton : c'est bien moi. (en l'air : 1,1 à 2,7 s)
    chapeau_leve: cles(4.4, false, [
      [0, DEBOUT], [0.2, { by: 26, bust: -2, m1x: 1, m1y: -11 }], [0.6, { m1x: 8, m1y: 11.4, k1: 0.75, o1: 0.4, tete: -12, by: 27 }], [0.66, { ch: 0, cha: -9, o1: 0 }], [0.78, { ch: 1 }],
      [1.12, { m1x: 14.4, m1y: 13.4, k1: 0.4, cha: 22, by: 28, bust: -9, dos: -3 }], [1.3, { m1x: 14.8, m1y: 12.2, cha: 38, tete: -14 }], [1.75, { cha: 32, m1x: 14.4, m1y: 13 }], [1.9, { tete: -14 }], [2.1, { tete: 9, cou: 11 }], [2.42, { tete: -14, cou: 6 }], [2.75, { m1x: 14.6, m1y: 12.8, cha: 34, bust: -10, dos: -3, by: 27.8 }],
      [3.1, { m1x: 8, m1y: 12.4, k1: 0.75, cha: -8 }], [3.14, { ch: 1 }], [3.28, { ch: 0 }], [3.36, { m1x: 7, m1y: 15.6, bust: -6 }], [3.5, { m1y: 13.6, tete: -8, by: 26.6 }, 'choc'], [3.66, { m1y: 15 }], [4, { m1x: 4, m1y: -7, by: 27.2, dos: 1 }], [4.4, DEBOUT],
    ], { fondu: 0.35, evts: [{ t: 0.74, nom: 'chapeau' }, { t: 3.2, nom: 'chapeau' }, { t: 3.5, nom: 'tapote' }] }),

    // « Un petit... haut comme ça. » La main à plat, loin de lui, sur une tête qui n'est pas là ; et les yeux descendent jusqu'à elle. (la main y est : 0,95 s ; elle reste)
    haut_comme_ca: cles(7, false, [
      [0, DEBOUT], ...derriere(0.1), [0.3, { by: 27.6, bust: -7, m1x: 3, m1y: -6, o1: 0.4 }], [0.6, { c1: 0, t1x: 17, t1y: 37, a1: 88 }], [0.62, { bust: 5, by: 26.2 }], [0.72, { plat: 1 }], [0.95, { c1: 1, t1x: 19.6, t1y: 30, bust: 12, dos: 6, bx: 0, by: 25.6, cou: 14, tete: 24, k1: 0.9 }],
      [1.15, { t1y: 32.4 }], [1.32, { t1y: 30 }, 'choc'], [1.55, { t1y: 32.4 }], [1.72, { t1y: 30, tete: 28 }, 'choc'], [2.1, { tete: 27, bust: 11, dos: 6 }], [2.3, { t1x: 19.6, t1y: 30, ep: 0 }], [2.7, { tete: -12, cou: 6, bust: 8, ep: 1.8 }], [3.5, { ep: 0.2, tete: -10 }],
      [3.9, { tete: 27, cou: 14, bust: 12, dos: 6, t1y: 30 }], [4.45, { t1y: 32.4 }], [4.62, { t1y: 30 }, 'choc'], [4.85, { t1y: 32.4 }], [5.02, { t1y: 30 }, 'choc'], [6, { tete: 25 }], [7, { ...DEBOUT, ...DERRIERE, c1: 1, plat: 1, t1x: 19.6, t1y: 30, a1: 88, k1: 0.9, bust: 11, dos: 6, bx: 0, by: 25.6, cou: 14, tete: 26 }],
    ], { reprise: 2.3, fondu: 0.35, evts: [{ t: 1.32, nom: 'tapote' }, { t: 1.72, nom: 'tapote' }] }),

    // « Vous n'auriez pas vu un petit ? Haut comme ça ? » Un grand pas, la main à plat, très loin, tout en bas ; ses yeux descendent le long du bras, et il n'y a personne dessous. Puis la visière, d'un côté, de l'autre. Et la main revient. (la main : 1,2 s ; un côté : 3,9 s ; l'autre : 5,5 s ; la main encore : 7,6 s)
    demande: cles(9.6, false, [
      [0, DEBOUT], ...derriere(0.1), [0.3, { by: 27.6, bust: -7, m1x: 3, m1y: -6, o1: 0.4 }], [0.34, { f1x: 6.6, f1y: 0 }], [0.54, { f1y: 2.4 }], [0.76, { f1x: 13, f1y: 0 }], [0.72, { c1: 0, t1x: 22, t1y: 44, a1: 88 }], [0.76, { plat: 1, by: 26.4, bust: 4 }],
      [1.2, { c1: 1, t1x: 25.6, t1y: 26, bust: 22, dos: 9, bx: 3.6, by: 24, cou: 15, tete: 27, k1: 0.9 }], [1.5, { t1y: 30 }], [1.7, { t1y: 26 }, 'choc'], [1.95, { t1y: 30 }], [2.15, { t1y: 26, tete: 31 }, 'choc'], [2.3, { t1x: 25.6, tete: 30, ep: 0 }], [3.2, { t1x: 25.6, t1y: 26, c1: 1, tete: 30, cou: 15, bust: 22, dos: 9, bx: 3.6, by: 24, f1x: 13, f1y: 0 }],
      // et lui, où est-il ?
      [3.4, { f1y: 1.6 }], [3.6, { f1x: 6.6, f1y: 0, by: 26.4, bx: 0 }], [3.5, { c1: 0, m1x: 12, m1y: 0, tm: 0, tete: 0 }], [3.9, { tm: 1, tmx: 9.6, tmy: 1.2, tma: 86, bust: 5, dos: 5, cou: 13, tete: 2, by: 27.4 }], [4.3, { bust: 10, dos: 7, bx: 1.2, cou: 17 }], [4.96, { tm: 1 }], [5.06, { bust: 11, tete: -2, bx: 1.4, cap: 1, ky: 0, t2y: 28.8 }],
      [5.24, { tm: 0, m1x: 4, m1y: -5, cap: 1 }], [5.46, { cap: -1, bust: 1, bx: 0 }], [5.36, { ky: 4, t2y: 32, by: 26 }], [5.5, { tm: 0 }], [5.7, { ky: 0, t2y: 28.8, by: 27.4 }], [5.84, { tm: 1 }], [5.9, { bust: 10, dos: 7, bx: 1.2, tete: 2 }], [6.7, { tm: 1, m1x: 4, m1y: -5 }], [6.8, { bust: 11, tete: -2, bx: 1.4, ky: 0, t2y: 28.8 }], [6.96, { tm: 0, cap: -1 }], [7.18, { cap: 1, bust: 2, bx: 0 }], [7.08, { ky: 4, t2y: 32, by: 26 }], [7.26, { c1: 0, m1x: 8, m1y: -2, f1x: 6.6, f1y: 0 }], [7.4, { ky: 0, t2y: 28.8, f1y: 2 }], [7.6, { f1x: 13, f1y: 0 }],
      [7.9, { c1: 1, t1x: 25.6, t1y: 26, bust: 22, dos: 9, bx: 3.6, by: 24, cou: 15, tete: 27 }], [8.2, { t1y: 30 }], [8.4, { t1y: 26, tete: 31 }, 'choc'], [9.6, { ...DEBOUT, ...DERRIERE, c1: 1, plat: 1, t1x: 25.6, t1y: 26, a1: 88, k1: 0.9, bust: 22, dos: 9, bx: 3.6, by: 24, cou: 15, tete: 30, f1x: 13 }],
    ], { reprise: 2.3, fondu: 0.35, evts: [{ t: 1.7, nom: 'tapote' }, { t: 2.15, nom: 'tapote' }, { t: 8.4, nom: 'tapote' }] }),

    // « C'est vous. » Le chapeau, haut ; puis le chapeau sur le coeur, le menton qui descend, et il reste ainsi. (en l'air : 0,9 s ; le coeur : 1,8 à 3,2 s ; coiffé : 3,8 s)
    merci: cles(4.4, false, [
      [0, DEBOUT], ...derriere(0.05), [0.2, { by: 26, bust: -2, m1x: 1, m1y: -11 }], [0.5, { m1x: 8, m1y: 11.4, k1: 0.75, o1: 0.4, tete: -12, by: 27 }], [0.56, { ch: 0, cha: -9, o1: 0 }], [0.68, { ch: 1 }], [0.95, { m1x: 14.4, m1y: 13.4, k1: 0.4, cha: 22, by: 28, bust: -9, dos: -3, tete: -14 }], [1.35, { m1x: 14.8, m1y: 12.6, cha: 34, tete: -12 }],
      [1.6, { m1x: 15, m1y: -2, cha: 60, bust: -2 }], [1.86, { m1x: 10, m1y: -11.4, k1: 1, cha: 84, bust: 5, dos: 4, tete: 8, cou: 9, by: 26.6 }], [2.2, { bust: 12, dos: 7, tete: 27, cou: 14, by: 26 }], [3, { bust: 12.6, tete: 28, m1x: 10, m1y: -11.4, cha: 84, dos: 7 }], [3.3, { m1x: 15, m1y: 0, k1: 0.75, cha: 40, bust: 0, dos: 1, tete: 0, cou: 7, by: 27 }],
      [3.6, { m1x: 8, m1y: 12.4, cha: -8, tete: -8 }], [3.64, { ch: 1 }], [3.78, { ch: 0 }], [3.86, { m1x: 7, m1y: 15, bust: -6 }], ...devant(3.86), [4, { m1x: 3, m1y: -4 }], [4.4, DEBOUT],
    ], { fondu: 0.35, evts: [{ t: 0.62, nom: 'chapeau' }, { t: 3.7, nom: 'chapeau' }] }),
    // On a bousculé ses affaires : il penche avec elles, il rattrape son chapeau, il se redresse, vexé. (0,3 s ; droit : 1,3 s)
    vacille: cles(2, false, [
      [0, DEBOUT], [0.28, { bust: 16, dos: 6, bx: 2.6, by: 26, tete: 14, m1x: 9, m1y: 9, k1: 0.8, o1: 0.6 }], [0.5, { bust: -15, dos: -5, bx: -3.4, tete: -16, m1x: 7, m1y: 15, o1: 0 }], [0.78, { bust: 7, bx: 0.4, tete: 4, m1x: 7, m1y: 14.4 }], [1.02, { bust: -8, bx: -1.6, tete: -8, m1x: 7, m1y: 14.6 }], [1.4, { bust: -5, tete: -12, m1x: 6, m1y: 6 }], [2, DEBOUT],
    ], { fondu: 0.2, evts: [{ t: 0.5, nom: 'cape' }] }),

    // La main en visière, il se hausse pour voir par-dessus le monde. Il cherche loin, plus loin. (0,8 s ; il cherche tant qu'on veut)
    visiere: cles(8, false, [
      [0, DEBOUT], ...derriere(0.05), [0.2, { by: 26, m1x: 2, m1y: -9 }], [0.5, { tm: 0, m1x: 9, m1y: 4 }], [0.62, { plat: 1 }], [0.8, { tm: 1, tmx: 9.6, tmy: 1.2, tma: 86, bust: 3, dos: 4, cou: 12, tete: 2, by: 27, bx: 0 }],
      [1.6, { bust: 8, dos: 7, bx: 1.4, cou: 16 }], [2.2, { f1a: 0, f2a: 0, by: 26.8 }], [2.7, { by: 28.6, bust: 4, dos: 3, f1a: -18, f2a: -24, tete: -5 }], [4, { by: 28.4, tete: 3, bust: 6 }], [4.6, { by: 26.6, f1a: 0, f2a: 0, bust: 9, tete: 4 }], [6, { tete: -3, bust: 5, cou: 13 }], [6.8, { ep: 0 }], [7.2, { ep: 1.2 }],
      [8, { bust: 8, dos: 7, bx: 1.4, cou: 16, tete: 2, by: 27, ep: 0, tm: 1 }],
    ], { reprise: 1.6, fondu: 0.35 }),

    // La main en cornet derrière l'oreille, bien décollée. Rien. Plus près, sur une seule jambe. Rien. (0,7 s ; il écoute tant qu'on veut)
    oreille_vers: cles(6.6, false, [
      [0, DEBOUT], [0.2, { by: 26.2, m1x: -4, m1y: -8, k1: 1 }], [0.45, { m1x: -11, m1y: 1, k1: -0.4, o1: 0.6 }], [0.72, { tm: 1, ...CORNET, o1: 1, k1: -0.9, bust: 13, dos: 7, bx: 1, by: 26, tete: 12, cou: 20 }], [1, { bust: 16, bx: 1.8 }],
      [1.9, { tete: 15, f2x: -3.4, f2y: 0, f2a: 0 }], [2.4, { bust: 22, dos: 10, bx: 4, by: 25.6, cou: 24, tete: 10, f2x: -11, f2y: 3.4, f2a: -44 }], [4, { bust: 23, tete: 15, f2x: -11.6, f2y: 4, f2a: -48 }], [4.5, { ep: 0, bust: 16, bx: 2, f2x: -4, f2y: 1, f2a: -10 }], [4.65, { f2x: -3.4, f2y: 0, f2a: 0 }], [5.2, { ep: 1.6, bust: 12, dos: 7, tete: 2 }], [6, { ep: 0 }], [6.6, { ...DEBOUT, tm: 1, ...CORNET, o1: 1, k1: -0.9, bust: 16, dos: 7, bx: 1.8, by: 26, tete: 12, cou: 20 }],
    ], { reprise: 1, fondu: 0.35 }),

    // Du bout de la canne, dans l'air : un carré, puis la croisée. L'encre suit, et reste un instant. « Une fenêtre. » (le carré : 0,7 à 2,5 s ; la croisée : 2,7 à 3,7 s ; il la montre ; effacée : 5,6 s)
    cadre_fenetre: cles(6.2, false, [
      [0, { ...DEBOUT, haut: 14 }], [0.2, { ky: 0 }], [0.3, { by: 26, bust: -7, ka: 180, kl: 0 }], [0.42, { ky: 5 }], [0.55, { kl: 1, by: 27 }], [0.7, { bust: -4, tete: -10 }], [1.15, { bust: 5, dos: 3, bx: 0.4 }], [1.65, { bust: 8, dos: 5, tete: 4 }], [2.1, { bust: -2, dos: 2 }], [2.5, { bust: -5, tete: -8, bx: -1.4 }], [2.7, { bust: 0 }], [3.15, { bust: 4, tete: 4 }], [3.3, { bust: -2 }], [3.75, { bust: 6, tete: -4 }],
      // et voilà
      [4, { kl: 1, ky: 5, m1x: -1.6, m1y: -13.6, o1: 0 }], [4.3, { kl: 0, ky: 4, by: 26.6 }], [4.46, { ky: 0 }, 'choc'], [4.5, { m1x: 15.6, m1y: 1, k1: 0.5, o1: 0.8, bust: -7, tete: -12 }], [5.2, { m1x: 16, m1y: 1.8 }], [5.6, { m1x: 8, m1y: -9, o1: 0.2 }], [6.2, { ...DEBOUT, kl: 0 }],
    ], { fondu: 0.35, plus: (t, q) => { const k = lisse(0.28, 0.66, t) * (1 - lisse(3.78, 4.3, t)); q.tr = t; if (k > 0) { const o = tracer(t), hy = 37 + (o.v - 40) * 0.45, hx = o.u - Math.sqrt(961 - (o.v - hy) ** 2); q.t2x = mel(q.t2x!, hx, k); q.t2y = mel(q.t2y!, hy, k); q.a2 = 90; q.ka = Math.atan2(o.u - hx, o.v - hy) / RAD; } } }),

    // « Toi, tu ne bouges pas d'ici. Un instant. Et je te prends dans mes bras. » (la main : 0,9 s ; le doigt : 2,5 s ; les bras : 4,1 à 5,6 s)
    attends_ici: cles(7, false, [
      [0, DEBOUT], ...derriere(0.1), [0.3, { by: 27.4, m1x: 4, m1y: -5 }], [0.6, { c1: 0, t1x: 13, t1y: 45, a1: 78 }], [0.66, { plat: 1 }], [0.86, { c1: 1, t1x: 15.4, t1y: 45, a1: 84, bust: 5, dos: 4, tete: 14, by: 26, cou: 9 }], [1.15, { t1y: 39 }, 'choc'], [1.4, { t1y: 43.6 }], [1.68, { t1x: 16, t1y: 38.8 }, 'choc'], [2, { t1y: 39.2, tete: 17 }],
      [2.1, { plat: 1, doigt: 0, a1: 84 }], [2.26, { plat: 0, doigt: 1 }], [2.5, { t1x: 16.6, t1y: 50, a1: 4, bust: -3, dos: 1, tete: 4, by: 27, k1: 1 }], [2.75, { t1y: 48 }], [3.1, { t1y: 50.4, tete: 12 }], [3.4, { t1x: 16.6, t1y: 49.4, a1: -2, doigt: 1 }],
      // les bras : la canne suit, au bout de la main
      [3.6, { doigt: 0, c1: 1 }], [3.72, { m1x: 9, m1y: 1, k1: 0.9, o1: 0.4, bust: 0, by: 26 }], [3.86, { c1: 0 }], [4.14, { m1x: 17.4, m1y: 0.6, o1: 1 }], [3.8, { ...DERRIERE }], [4.3, { t2x: -17.8, t2y: 41, kx: -20, ky: 12, bust: -9, dos: -3, tete: -2, by: 27.4, k2: -0.8 }], [4.6, { m1x: 17, m1y: 3 }], [4.75, { t2x: -18.4, t2y: 42.4, kx: -21, ky: 13.4 }], [5.3, { m1x: 17.4, m1y: 1.8, t2x: -18, t2y: 41.6, kx: -20.4, ky: 12.6, tete: 6, bust: -8 }],
      [5.75, { ...DERRIERE }, 'choc'], ...devant(5.9), [5.9, { m1x: 12, m1y: -8, o1: 0.4 }], [6.4, { m1x: 1, m1y: -14, o1: 0 }], [7, DEBOUT],
    ], { fondu: 0.35, evts: [{ t: 1.15, nom: 'tapote' }, { t: 1.68, nom: 'tapote' }, { t: 5.75, nom: 'canne' }] }),

    // Tourné vers nous, très digne. Et tout en bas, près de la hanche, une main dit au petit : viens. Viens ! (les doigts : 0,6 et 1,1 s)
    appelle: cles(2.2, false, [
      [0, DEBOUT], [0.2, { by: 27.4, bust: -7, tete: -14, m1x: -2, m1y: -12 }], [0.42, { m1x: -11, m1y: -12.6, k1: 0.6, o1: 1, a1: 30 }], [0.6, { o1: 0, a1: -50, m1x: -9.4 }], [0.8, { o1: 1, a1: 30, m1x: -11.6, tete: -15 }], [1, { ep: 0.8 }], [1.1, { o1: 0, a1: -50, m1x: -9 }], [1.3, { o1: 1, a1: 24, m1x: -11.6 }], [1.45, { tete: -10 }], [1.55, { o1: 0.2, a1: -20, m1x: -8, ep: 0 }], [2.2, DEBOUT],
    ], { fondu: 0.3 }),

    // Il répète. Une main vers le ciel, tout le corps à la renverse : ô malheur ! Puis tout s'écroule, le bras balance. Un oeil : le petit regarde ? Alors encore, en pire. Et voilà : pas mal, non ? (l'oeil : 3,1 s ; fin de la comédie : 5,3 s)
    mine_triste: cles(7, false, [
      [0, DEBOUT], [0.3, { by: 25.6, bust: 6, m1x: 6, m1y: -11, tete: 10 }], [0.6, { m1x: 14, m1y: 4, o1: 0.6 }], [0.92, { m1x: 13, m1y: 13.4, o1: 1, k1: 0.5, bust: -17, dos: -11, cou: -4, tete: -26, by: 25, bx: 1.6 }], [1.4, { m1x: 14, m1y: 12.6, bust: -20, tete: -31 }], [1.62, { ep: 1.4 }],
      // tout s'écroule : le bras pend loin devant, il se balance
      [1.9, { ep: -1, m1x: 12, m1y: -13, o1: 0.2, k1: 0.6, bust: 12, dos: 18, by: 23.6, bx: -1.6 }], [2.05, { cou: 15, tete: 40 }], [2.2, { by: 22.6, dos: 23, m1x: 9, m1y: -16 }], [2.5, { m1x: 12, m1y: -14.6 }], [2.8, { m1x: 9, m1y: -16 }], [2.9, { tete: 41, dos: 23, bust: 13, cou: 15, by: 22.8 }],
      // un oeil
      [3.12, { tete: 0, cou: 12 }], [3.62, { tete: -2, dos: 19, m1x: 10, m1y: -15.4 }],
      [3.85, { tete: 14, m1x: 13, m1y: -4, o1: 0.6 }], [4.05, { bust: 0, dos: 4 }], [4.3, { m1x: 11, m1y: 15, o1: 1, k1: 0.5, bust: -22, dos: -13, cou: -6, tete: -34, by: 24, bx: 2.4 }], [4.65, { m1x: 13, m1y: 13 }], [4.95, { m1x: 10.4, m1y: 15.4, bust: -25, tete: -38 }], [5.2, { m1x: 12, m1y: 14, bust: -23 }],
      // et d'un coup, plus rien : le menton, la hanche
      [5.45, { m1x: 13, m1y: 1, o1: 0.4, bust: -4, dos: 0, cou: 6, tete: -14, by: 27.4, bx: -1.4 }], [5.9, { m1x: -2, m1y: -13, o1: 0, k1: 1, tete: -18, bust: -8 }], [7, DEBOUT],
    ], { fondu: 0.4, plus: (t, q) => { const k = lisse(2.15, 2.3, t) * (1 - lisse(2.75, 2.95, t)), s = Math.sin(t * 26); plus(q, 'ep', 1.3 * k * s); plus(q, 'dos', 2 * k * s); plus(q, 'by', 0.5 * k * s); } }),

    // Le chapeau aux uns ; il se tourne ; le chapeau aux autres. (1 s, puis 3 s ; coiffé : 4,9 s)
    salut_deux: cles(5.8, false, [
      [0, DEBOUT], [0.2, { by: 26, bust: -2, m1x: 1, m1y: -11 }], [0.56, { m1x: 8, m1y: 11.4, k1: 0.75, by: 27 }], [0.62, { ch: 0, cha: -9 }], [0.74, { ch: 1 }], [1.05, { m1x: 11, m1y: 16.4, k1: 0.4, cha: 22, by: 28, bust: -8, dos: -2, tete: -12 }], [1.35, { tete: 6, cou: 10 }], [1.65, { tete: -12, cou: 6 }],
      [1.9, { cap: 1, m1x: 11, m1y: 16.4, cha: 24, ky: 0, t2y: 29 }], [2.02, { cap: -1 }], [2.1, { ky: 4, t2y: 32, by: 26, m1x: 8, m1y: 8, cha: 50, bust: -3 }], [2.55, { ky: 0, t2y: 29 }, 'choc'], [3, { m1x: 11, m1y: 16.6, cha: 22, by: 28, bust: -9, tete: -14 }], [3.3, { tete: 6, cou: 10 }], [3.65, { tete: -12, cou: 6, m1x: 11, m1y: 16.2 }],
      [3.8, { cap: -1, ky: 0, t2y: 29 }], [3.92, { cap: 1 }], [4, { ky: 4, t2y: 32, by: 26.2, m1x: 8, m1y: 9, cha: 20 }], [4.42, { ky: 0, t2y: 29 }, 'choc'], [4.6, { m1x: 7.6, m1y: 11.8, k1: 0.75, cha: -8, by: 27 }], [4.68, { ch: 1 }], [4.82, { ch: 0 }], [4.9, { m1x: 7, m1y: 15 }], [5.02, { m1y: 13.4 }, 'choc'], [5.4, { m1x: 3, m1y: -9 }], [5.8, DEBOUT],
    ], { fondu: 0.35, evts: [{ t: 0.7, nom: 'chapeau' }, { t: 2.1, nom: 'cape' }, { t: 2.55, nom: 'canne' }, { t: 4.42, nom: 'canne' }, { t: 4.76, nom: 'chapeau' }] }),

    // ───── avec lui ─────
    // Le petit est là-haut. Il pèse. L'homme tâte sa cheville, prend sa canne, et se lève en deux fois : comme il est fier ! (debout : 2,1 s)
    epaules: cles(9, false, [
      [0, { ...DEBOUT, ...GENOU, ...PERCHE, t2x: 12, t2y: 28 }], [0.22, { by: 15.2, ep: -1.4, tete: 12 }, 'choc'], [0.5, { by: 16.6, ep: 0, tete: -2 }], [0.6, { t2x: 12, t2y: 28 }], ...monter(0.7), [1, { bust: 11, dos: 5 }], [1.5, { bust: 4, t2x: 11.8, t2y: 28.6, kx: 13.6, ky: 0 }], [1.72, { ky: 3, t2y: 31 }], [1.95, { ...LOIN }, 'choc'], [2.05, { bust: -5, dos: 1, tete: -6 }], [2.4, { bust: -2, by: 24 }], [2.7, { by: 24.8, bust: -4, bx: -1.4, tete: 2, ...PERCHE, ...LOIN }],
      [4.4, { bx: 0.2, by: 24.4, tete: -4 }], [6, { bx: -1.8, by: 25, tete: 8 }], [7.6, { bx: -0.4, tete: 0 }], [9, { ...DEBOUT, ...PERCHE, ...LOIN, by: 24.8, bust: -4, tete: 5 }],
    ], { reprise: 2.7, fondu: 0.4, evts: [{ t: 0.2, nom: 'perche' }] }),
    // Avec lui là-haut, un signe de tête, bien bas, vers nous : merci. (0,45 à 1 s)
    epaules_merci: cles(1.8, false, [
      [0, { ...DEBOUT, ...PERCHE, ...LOIN, by: 24.8, bust: -4, tete: 5 }], [0.45, { bust: 10, dos: 7, tete: 24, by: 24 }], [1, { bust: 10.6, dos: 7, tete: 26, by: 24 }], [1.4, { bust: -7, dos: 0, tete: -3, by: 25 }], [1.8, { ...DEBOUT, ...PERCHE, ...LOIN, by: 24.8, bust: -4, tete: 5 }],
    ], { fondu: 0.3 }),
    // Il le prend sous les bras, il le fait passer par-dessus le chapeau, et il descend avec lui jusqu'à ce que les petits souliers touchent. (à terre : 1,5 s)
    pose_a_terre: cles(3.2, false, [
      [0, { ...DEBOUT, ...PERCHE, ...LOIN, by: 24.8, ldos: 0, ldos2: 0, sx: 0, sy: 46, cal: 0, bust: -4, tete: 5 }], [0.2, { perche: 1, cal: 0, c2: 1 }], [0.34, { ldos: 1, cal: 1, by: 26.4 }], [0.42, { ldos2: 1 }], [0.44, { perche: 0, sx: 2, sy: 50 }], [0.7, { sx: 13, sy: 49, bust: -7, tete: 8, plu: 0.6 }], [0.8, { cou: 12, plu: 0 }],
      ...descendre(0.62), [1.05, { sx: 17.6, sy: 32, bust: 0 }], [1.5, { sx: 18.4, sy: 9.4, bust: 17, dos: 10, tete: 22 }, 'choc'], [1.6, { ldos: 1, ldos2: 1 }], [1.9, { ldos: 0, m1x: 13, m1y: -5, o1: 0.5, bust: 12, dos: 8, tete: 18, sx: 18.4, sy: 9.4 }], [2, { ldos2: 0, m2x: 8, m2y: -10, c2: 1, cal: 1, t2x: 11.8, t2y: 28 }], ...monter(1.86), [2.3, { cal: 0, m1x: 9, m1y: -9, o1: 0.2 }], [2.8, { bust: -3, dos: 2, tete: 8, cou: 8 }], [3.2, { ...DEBOUT, tete: 6, plu: 0, perche: 0 }],
    ], { fondu: 0.3, evts: [{ t: 1.48, nom: 'sol' }, { t: 1.44, nom: 'genou' }] }),
    // Il attendait, les bras ouverts. Le choc le renverse un peu. Les bras se referment, l'un, puis l'autre, puis la tête, puis le chapeau. Bien après, il se relève, et les petits pieds ne touchent plus terre. (le choc : 0,5 s ; refermé : 1,1 s ; debout : 4,6 s)
    recoit_saut: cles(10.4, false, [
      [0, { ...OUVERTS, ldos: 0, ldos2: 0 }], [0.28, { bust: 3, m1x: 16.6, m1y: 0, m2x: -14, m2y: -2, tete: -6, by: 16.8 }], [0.46, { bust: 4, m1y: -1.4 }], [0.56, { bust: -13, bx: -7.4, by: 15.4, dos: -2, tete: -18, pench: -7 }, 'choc'], [0.44, { ldos: 0, o1: 1 }], [0.78, { ldos: 1, o1: 0 }], [0.52, { ldos2: 0, o2: 1 }], [0.7, { m2x: -4, m2y: -15, k2: 0 }], [1.06, { ldos2: 1, k2: 1, o2: 0 }],
      [0.95, { bust: -3, dos: 5, bx: -5.6, by: 16.6 }], [1.25, { cou: 10, tete: 4, pench: -12 }], [1.55, { bust: -2, dos: 6, bx: -5, tete: 11, pench: -13 }], [2, { ep: 0 }], [2.4, { ep: 1.6, bust: -4, tete: 8 }], [2.9, { ep: -0.4, bust: -1, dos: 7, tete: 13 }],
      ...monter(3), [3.5, { bust: 6, ep: 0 }], [4.4, { bust: -9, dos: 5, tete: 9 }], [4.8, { ldos: 1, ldos2: 1, bust: -8, dos: 6, cou: 10, tete: 11, by: 27, bx: -1.8, pench: -13, ep: 0 }], [6.2, { bx: -0.2, tete: 13, by: 26.7 }], [7.8, { bx: -2.6, tete: 8, by: 27, ep: 1 }], [9, { bx: -1, ep: 0, tete: 13 }], [10.4, { bx: -1.8, bust: -8, dos: 6, cou: 10, tete: 11, pench: -13, by: 27, ldos: 1, ldos2: 1, kt: 1, o1: 0, o2: 0 }],
    ], { reprise: 4.8, fondu: 0.2, evts: [{ t: 0.55, nom: 'serre' }] }),
    // Lui sur un bras. De l'autre il ôte son chapeau, le lève par-dessus eux deux, et baisse la tête vers nous : merci. (en l'air : 0,95 s ; la tête baissée : 1,5 à 2,5 s ; coiffé : 3 s)
    merci_bras: cles(3.4, false, [
      [0, PORTE], [0.3, { ldos: 1, tete: -2, cou: 6 }], [0.46, { ldos: 0, m1x: 8, m1y: 8, k1: 0.75, o1: 0.3 }], [0.62, { m1x: 7.6, m1y: 11.6, ch: 0, cha: -9, o1: 0, pench: 0 }], [0.74, { ch: 1 }], [1, { m1x: 7, m1y: 17.6, k1: 0.4, cha: 6, bust: -11, dos: 0, tete: -10 }], [1.25, { tete: -10, cou: 6 }],
      [1.55, { tete: 26, cou: 14, dos: 6, bust: -5 }], [2.45, { tete: 27, cou: 14, m1x: 7, m1y: 17.2, cha: 8 }], [2.7, { tete: -4, cou: 6, m1x: 7.6, m1y: 12, cha: -9 }], [2.74, { ch: 1 }], [2.88, { ch: 0 }], [2.98, { m1x: 7, m1y: 15 }], [3.05, { ldos: 0 }], [3.4, PORTE],
    ], { fondu: 0.3, evts: [{ t: 0.68, nom: 'chapeau' }, { t: 2.8, nom: 'chapeau' }] }),
    // Il redescend avec lui ; ses bras s'ouvrent les derniers, et il reste à sa hauteur, un genou à terre. (à terre : 0,95 s)
    repose_saut: cles(3.4, false, [
      [0, { ...DEBOUT, kt: 1, c2: 0, k2: 1, o1: 0, o2: 0, ldos: 1, ldos2: 1, bust: -8, dos: 6, cou: 10, tete: 11, bx: -1.8, pench: -13 }], ...descendre(0.08), [0.95, { bust: 11, dos: 12, tete: 24, ldos: 1, ldos2: 1 }, 'choc'], [1.2, { ldos: 1 }], [1.3, { ldos2: 1, m1x: 12, m1y: -8, m2x: 9, m2y: -11 }], [1.55, { ldos: 0, o1: 0.4 }], [1.75, { ldos2: 0, bust: 6, dos: 6, pench: 0 }],
      [2, { m1x: 9, m1y: -13 }], [2.2, { kt: 1, c2: 0, tete: 12 }], [2.6, { kt: 0 }], [2.5, { c2: 1, t2x: 11.4, t2y: 26 }], ...monter(2), [2.8, { t2x: 11.6, t2y: 29, bust: 2 }], [3.4, { ...DEBOUT, tete: 6 }],
    ], { fondu: 0.3, evts: [{ t: 0.9, nom: 'genou' }, { t: 0.95, nom: 'sol' }, { t: 2.6, nom: 'canne' }] }),
  };
  // les deux oreilles : c'est la salle qui a une gauche et une droite, pas lui (voir `variante`)
  g.oreille_dos = { ...g.oreille_vers!, jeu: (t, q) => { g.oreille_vers!.jeu(t, q); q.cap = -1; } };
  for (const k in g) if (!g[k]!.vitesse) g[k] = porter(refermer(g[k]!));
  g.oreille_gauche = g.oreille_droite = g.oreille_vers!; g.serre = g.recoit_saut!;
  return g;
}
