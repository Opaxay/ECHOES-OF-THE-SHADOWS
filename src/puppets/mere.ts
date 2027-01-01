/**
 * LA MÈRE. Belle et usée : chignon défait, châle à franges, tablier noué dans le dos.
 * Tout son jeu tient dans une ambiguïté : le même corps contre la même porte attend, puis retient.
 */
import type { PuppetPose } from '../core/types';
import { tenir } from './appuis';
import { atelier, bruit, enRoute, lisse, plus, sanglot, TAU, type Anim, type Cle, type Pas } from './pose';
import { cercle, chaussure, enveloppe, robe, type Plume } from './plume';
import { buste, humain, pas, tabouret, vitesse } from './humain';
import { corps, dans, dir, entre, p, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';
import { lampeHuile } from './lampe';

const gabarit: Gabarit = { cuisse: 13.6, tibia: 13, reins: 6, buste: 11.5, cou: 2.6, crane: 4.2, bras: 10, avant: 9.2, carrure: 1 };
const base: PuppetPose = {
  ...REPOS, by: 28.1, bust: 1, dos: 7, cou: 10, tete: 6, m1x: 5.6, m1y: -15.2, m2x: 6.8, m2y: -14.8, a1: 30, a2: 14, o1: 0.1, o2: 0.1, f1x: 1.5, f2x: -1.6,
  bouche: 0,
  // accessoires : 0 = absent. (jx, jy) et jl décrochent l'objet de la main.
  bol: 0, balle: 0, jx: 0, jy: 0, jl: 0, drap: 0, enfant: 0, tabouret: 0, lampe: 0,
  // la robe tenue à la main, 0..1 : l'ourlet découvre les chevilles
  releve: 0,
  // tabouret 2 : elle n'est plus dessus, il reste à sa place, en tabx
  tabx: -3.5,
  // touche : le fil de jour qui la détache de celui qu'elle touche, quand rien d'autre ne les lie
  touche: 0,
};
const { cles } = atelier(base);
const D = CONTACT.porteMere;

// ───────────────────────── JEU ─────────────────────────
/** Le poids du corps passe par le front et les paumes ; les deux pieds sont loin derrière. */
const porte: PuppetPose = {
  by: 26, bust: 23, dos: 8, cou: 14, tete: 20, front: 1, frontx: D, c1: 1, c2: 1, t1x: D - 1.2, t1y: 30, t2x: D - 1.2, t2y: 41, a1: 4, a2: -4, o1: 0.7, o2: 0.7,
  f1x: -8, f2x: -14, f1a: -8, f2a: -30,
};
/** la même pose, mais le bassin tient seul : pour décoller le front sans que le corps glisse */
const decolle: PuppetPose = { ...porte, front: 0, frontx: 0, bx: corps({ ...base, ...porte }, gabarit, 0.5).bassin.u };
/** ce que devient `porte` au bout d'`etreinte` : une main a passé le bois et tient une nuque */
const tendre: PuppetPose = {
  ...porte, by: 26.9, bust: 14, dos: 10, cou: -13, tete: 28, ep: 0.2, frontx: D + 1.2, t1x: D + 9.4, t1y: 43.2, a1: 120, o1: 0.26, t2y: 36.4, a2: 6, o2: 0.45,
  f1x: -2.4, f2x: -7, f1a: 0, f2a: -8, touche: 1.5,
};
/** Elle se redresse, trouve le loquet, l'arrache, recule en ouvrant. `d` : s'il s'est passé autre chose avant. */
const loquet = (d: number): Cle[] => ([
  [2.1, { bust: 7, bx: -7, by: 27.8, f1x: -6, f2x: -10, f1a: 0, f2a: -8, c2: 0, m2x: 5.6, m2y: -5, a2: 20, o2: 0.3, tete: 18 }],
  [2.6, { c1: 1, t1x: D - 3, t1y: 26, a1: 70, o1: 0.4, tete: 26 }], [3.3, { t1x: D - 3, t1y: 26, a1: 70, bust: 9, o1: 0.05, tete: 26 }], [3.5, { a1: 96, t1y: 24.6 }, 'choc'], [3.7, { t1x: D - 3, bust: 11, bx: -7 }],
  [4.5, { t1x: D - 17, t1y: 25, bust: -6, bx: -12, f1x: -11, f2x: -17, tete: 6 }], [3.9, { f2y: 0, f1y: 0 }], [4.15, { f2y: 1.4 }], [4.35, { f2y: 0, f1y: 1.4 }], [4.6, { f1y: 0, c1: 1 }],
  [5.3, { c1: 0, m1x: 9, m1y: -11, a1: 20, o1: 0.8, m2x: 11, m2y: -9, a2: 10, o2: 0.8, bust: 6, by: 28, tete: 20 }], [6, { bust: 13, m1x: 10.5, m2x: 12, tete: 24, by: 27.8 }],
] as Cle[]).map(([t, q, m]) => [t + d, q, m]);
/** Arc-boutée : du talon à la paume, une seule ligne. */
const PESE: PuppetPose = { front: 0, frontx: 0, c1: 1, c2: 1, bx: -14.4, by: 23.6, bust: 36, dos: 8, cou: -6, tete: 19, ep: 0.4, t1x: D - 1.4, t2x: D - 1.4, t1y: 31, t2y: 37, a1: 30, a2: 24, o1: 0.9, o2: 0.9, rf: 0.9, ra: 1.3, trem: 0.4, f1x: -18, f1y: 0, f1a: -18, f2x: -28, f2y: 0, f2a: -40 };
/** Elle y revient de tout son poids à l'instant `t`, puis elle pousse par vagues ; de 1.2 à 5.2 cela se redit sans fin. */
const pese = (t: number): Cle[] => [
  [t, PESE, 'choc'], [1.2, { bx: -13.4, by: 23.2, bust: 38, tete: 22, ep: 1.4 }], [2, { bx: -14.6, by: 23.8, bust: 35, tete: 17, ep: 0.6 }], [2.6, { bx: -12.8, by: 22.8, bust: 40, tete: 25, ep: 1.8 }],
  // elle ne lâche pas : elle va chercher plus loin
  [2.9, { f2x: -28, f2y: 0 }], [3.02, { f2y: 1.8 }], [3.15, { f2x: -31, f2y: 0, f2a: -44 }, 'choc'], [3.4, { bx: -15, by: 22.9, bust: 38, tete: 20, ep: 1 }], [4.1, { bx: -13.6, by: 22.6, bust: 40, tete: 25, ep: 1.8 }],
  [4.5, { f2x: -31, f2y: 0 }], [4.62, { f2y: 1.6 }], [4.75, { f2x: -28, f2y: 0, f2a: -40 }], [5.2, { bx: -13.4, by: 23.2, bust: 38, tete: 22, ep: 1.4 }],
];
/** Tassée à genoux, une main à l'épaule d'en face, l'autre ouverte devant son visage, à plat sur la brique : sans ce bras, on voyait un oiseau perché. Rien d'elle au-dessus de 32, où le linteau coupe. */
const BOULE: PuppetPose = { by: 8.5, bx: -8, bust: 35, dos: 20, cou: 6, tete: 32, c1: 1, t1x: 17.6, t1y: 23.4, a1: 12, o1: 0.7, k1: 1, c2: 0, m1x: 5, m1y: 1, m2x: 4.4, m2y: 2.4, a2: -130, o2: 0.2, k2: 1, f1x: 5, f2x: -9, f1y: 0, f2y: 0, f1a: -30, f2a: -62, ep: 2.4, rf: 0.8, ra: 1.2, trem: 0.5, bouche: 0 };
const COURT: PuppetPose = { by: 24.8, bust: 24, dos: 12, cou: 2, tete: 4, bouche: 0.8, m1x: -14, m1y: -9, k1: 0.7, a1: 10, o1: 1, m2x: 14, m2y: 2, o2: 1, a2: -10, rf: 1.4 };
const assise: PuppetPose = { tabouret: 1, by: 16.4, bx: -3, bust: 10, dos: 14, cou: 12, tete: 20, f1x: 11.5, f2x: 8.5, m1x: 8, m1y: -13.5, a1: 20 };
/** Au bord d'un lit (le matelas à 17 px du sol, son bord à 14 px du tabouret), le lit devant elle. Tout s'écrit depuis le tabouret : route, appuis, mains posées. `r0` : où commence le geste. */
const auLit = (r0: number, a: Anim, route: readonly (readonly [t: number, x: number])[], pieds: Record<string, readonly [number, ...Pas[]]>): Anim => {
  const g = enRoute(a, route.map(([t, x]) => [t, x - r0] as const), Object.fromEntries(Object.entries(pieds).map(([k, [d, ...pas]]) => [k, [d - r0, ...pas.map(([l, s, x, h]) => [l, s, x - r0, h] as const)] as const])));
  return { ...g, jeu: (t, q) => { g.jeu(t, q); const r = r0 + g.avance!(t); q.tabouret = 2; q.tabx = -3.5 - r; q.t1x! -= r; q.t2x! -= r; if (!pieds.f2) q.f2x! -= r; } };
};
const LOIN: PuppetPose = { by: 28.2, bust: 0, dos: 6, cou: 1, tete: 18, tf: -1, m1x: 2.8, m1y: -4, a1: 100, o1: 0.05, k1: 1, m2x: 3.6, m2y: -7.4, a2: 60, o2: 0.05, k2: 1 };
const arrete = (av: string, ar: string): Anim => enRoute(cles(0.8, false, [
  [0, { bust: 4, dos: 9, tete: 14, by: 27.4, m1y: -15.6 }], [0.3, { by: 28, bust: 2 }], [0.8, LOIN],
], { fondu: 0.15 }), [[0, 0, 'lin'], [0.1, 1.9, 'lin'], [0.24, 4.2], [0.46, 6.5], [0.8, 7.2]], { [av]: [7.6, [0.52, 0.72, 8.7, 0.9]], [ar]: [-5.1, [0.06, 0.42, 5.6, 2.2]] });
const BARRE: PuppetPose = { by: 27.2, bx: 0, bust: -4, dos: 0, cou: 4, tete: -2, tf: -1, c1: 0, c2: 0, m1x: -11.5, m1y: -10, k1: -0.5, a1: -10, o1: 0.9, m2x: 12, m2y: -7, a2: -30, o2: 0.8, ep: 1.4, rf: 0.7, trem: 0.18 };
/** où elle est sur le lit, depuis son tabouret : tout contre lui */
const LIT = 25;
/** Un genou sur le matelas, son corps refermé sur lui : sa tête au-dessus de la sienne, un bras qui fait le tour de son dos. Les deux têtes ne se touchent pas : c'est là qu'on les compte. */
const VOUTE: PuppetPose = { by: 26.6, bx: 0, bust: 13, dos: 19, cou: 18, tete: 58, tf: 1, c1: 1, t1x: 43, t1y: 28.5, a1: 200, o1: 0.4, k1: 1, c2: 1, t2x: 42.5, t2y: 26.5, a2: 200, o2: 0.4, k2: 1, f1a: -36, f2x: 16, f2y: 14, f2a: -62, ep: 1, rf: 0.7, trem: 0.18 };
const BOUCHE: PuppetPose = { ...VOUTE, by: 25.8, bust: 16, dos: 21, tete: 62, ep: 1.6, ra: 0.1, trem: 0.3 };
const SERRE: PuppetPose = { ...VOUTE, by: 29.4, bust: 9, dos: 15, cou: 14, tete: 46, t1x: 43, t1y: 32.5, t2x: 42.5, t2y: 30.5, ep: 0.6, rf: 0.5, ra: 1, trem: 0 };
/** les paumes ouvertes sous ses yeux */
const MAINS: PuppetPose = { c1: 0, c2: 0, t1x: 30, t1y: 30, t2x: 32, t2y: 32, m1x: 9.4, m1y: -1.4, a1: -70, o1: 1, k1: 1, m2x: 11, m2y: 0.4, a2: -60, o2: 1, k2: 1, dos: 6, cou: 12, tete: 30, ep: 0.6 };
/** la lampe devant elle, l'autre main serre le châle */
const lampe: PuppetPose = { lampe: 1, m1x: 13.4, m1y: -4.6, a1: 0, o1: 0, m2x: 4.6, m2y: -4.6, a2: -40, o2: 0, k1: 1, k2: 1, bust: 0, dos: 6, tete: 10, cou: 10 };
// ───── poses de la table, de l'âtre et de la porte
/** à sa hauteur : un genou en terre, la lampe posée sur l'autre, une main libre */
const GENOU: PuppetPose = { ...lampe, by: 15.4, bx: -5, bust: 9, dos: 8, cou: 12, tete: 14, f2a: -58, m1x: 8, m1y: -9, touche: 1 };
/** il lui échappe : la lampe derrière elle, l'autre main sur sa bouche */
const RECUL: PuppetPose = { ...lampe, by: 27.5, bx: 0, bust: -5, dos: 2, cou: 8, tete: 16, m1x: -8, m1y: -7, k1: -0.5, m2x: 5.4, m2y: 4.4, a2: -150, o2: 0.3, k2: 1, ep: 1.6 };
/** debout, les bras le long d'elle, plus rien à faire de ses mains */
const VIDE: PuppetPose = { by: 28, bx: 0, bust: 4, dos: 14, cou: 12, tete: 24, c1: 0, c2: 0, m1x: 2.4, m1y: -17.4, a1: 0, o1: 0.2, k1: 1, m2x: 3.4, m2y: -17, a2: 0, o2: 0.1, k2: 1, ep: 0, f1a: 0, f2a: 0, balle: 0 };
/** la balle contre elle, à deux mains */
const TIENT_BALLE: PuppetPose = { balle: 1, by: 28.1, bx: 0, bust: 4, dos: 12, cou: 16, tete: 32, c1: 0, c2: 0, m1x: 8.4, m1y: -7.5, a1: -20, o1: 0.4, k1: 1, m2x: 9.4, m2y: -8, a2: -20, o2: 0.4, k2: 1, f1a: 0, f2a: 0 };
/** à terre contre la porte, le front sur le bois ; une paume levée à la hauteur d'une main plus petite */
const A_TERRE: PuppetPose = { ...porte, by: 7, bust: 33, dos: 17, cou: 14, tete: 40, t1y: 19, a1: 2, o1: 1, t2y: 11, a2: 6, o2: 0.3, f1x: -5.5, f2x: -7.5, f1a: -60, f2a: -60 };
/** Le bras qui fauche l'air d'un seul élan, de l'angle `a0` à `a1` (0 = droit en haut, 90 = devant) : il part de rien, file au milieu, s'éteint. */
const fauche = (t0: number, t1: number, a0: number, a1: number, r0: number, r1: number): Cle[] => Array.from({ length: 9 }, (_, i) => { const u = i / 8, s = lisse(0, 1, u), a = (a0 + (a1 - a0) * s) * Math.PI / 180, r = r0 + (r1 - r0) * s; return [t0 + (t1 - t0) * u, { m1x: r * Math.sin(a), m1y: r * Math.cos(a) }] as Cle; });
// ───── fin des poses
/** sanglots posés par-dessus n'importe quel geste */
const pleure = (k: number, periode = 2.6) => (t: number, q: PuppetPose) => { const s = sanglot(t, periode) * k; plus(q, 'ep', 2 * s); plus(q, 'dos', -5 * s); plus(q, 'tete', -7 * s); plus(q, 'by', 0.5 * s); };

/** Debout devant une lumière trop forte. L'autre main pend derrière elle, ouverte, à la hauteur où quelqu'un la tenait. */
const eblouie: PuppetPose = { by: 28, bust: 2, dos: 4, cou: 6, tete: -3, m1x: 15.4, m1y: 8.2, a1: -52, o1: 0.9, k1: 1, m2x: -8.6, m2y: -16.4, k2: -0.4, a2: 24, o2: 0.6, f1x: 3.4, f2x: -3 };

const anims: Record<string, Anim> = {
  debout: cles(8, true, [[0, {}], [3.5, { bust: 2.5, tete: 10, bx: 0.7 }], [5, { tete: 3 }]]),

  // De loin, elle les regarde se trouver. Ses deux mains montent à son coeur, et y restent.
  les_regarde: cles(10, false, [
    [0, {}], [1, { bust: 0, tete: 0, m1x: 6, m1y: -9, m2x: 6, m2y: -11, k1: 1, k2: 1 }], [2.4, { m1x: 5.6, m1y: -3.2, a1: -100, o1: 0.2, k1: 1, m2x: 6.6, m2y: -4.6, a2: -90, o2: 0.2, k2: 1, bust: -1, dos: 4, cou: 6, tete: 2 }], [4, { ep: 1.2, tete: 6 }], [5.4, { ep: 0, cou: 10, tete: 16, bust: 1 }], [8, { tete: 12, bx: 0.5 }], [10, { cou: 10, tete: 16, bust: 1, bx: 0 }],
  ], { reprise: 5.4, fondu: 0.6 }),
  // On croit qu'elle attend. Les indices du contraire : le pied qui se recale, la main qui remonte sans jamais quitter le bois.
  tient_porte: cles(12, true, [
    [0, porte], [2.6, { by: 25.5, dos: 10, tete: 23 }], [4.6, { by: 26, dos: 8, tete: 21, t1y: 30 }],
    [6.2, { t1y: 25.5, a1: 14 }], [6.7, { t1y: 25.5, t1x: D - 1.2 }], [6.95, { t1x: D - 3.4, t1y: 30, a1: 30 }], [7.25, { t1x: D - 1.2, t1y: 32, a1: 2 }, 'choc'],
    [7.6, { bust: 23, f2x: -14, by: 26, f2y: 0 }], [7.85, { f2x: -15.2, f2y: 1.2 }], [8.1, { f2x: -16.5, f2y: 0 }, 'choc'], [8.6, { bust: 26.5, by: 25.1, tete: 27, cou: 11 }], [10, { bust: 26, by: 25.2, tete: 26, cou: 11 }],
    [11, { f2x: -16.5, f2y: 0 }], [11.3, { f2y: 0.8, f2x: -15 }],
  ], { fondu: 0.36, plus: (t, q) => { if (t > 3 && t < 5.6) pleure(0.8)(t - 3, q); } }),

  // On a frappé. Elle est debout, une femme entière, et elle n'ose plus respirer. Puis un pas, et les deux paumes à plat sur le bois : elle le retient, et elle pleure.
  accourt_retient: cles(8.6, false, [
    [0, { bx: -10, by: 28.1, bust: -1, dos: 4, cou: 5, tete: -2, f1x: -8.4, f2x: -11.8, m1x: 5, m1y: -4.6, a1: -70, o1: 0.2, m2x: 4.2, m2y: -3, a2: -80, o2: 0.2, c1: 0, c2: 0, ra: 0.1 }], [1.15, { bust: -1, bx: -10, tete: -2, m1x: 5, m1y: -4.6, m2x: 4.2, m2y: -3 }], [1.3, { f1x: -8.4, f1y: 0 }], [1.45, { bust: 6, m1x: 11, m1y: -1, a1: 0, m2x: 11, m2y: 3, a2: 0, o1: 0.7, o2: 0.7, f1y: 2.4, f1x: -3 }],
    [1.62, { c1: 0, c2: 0 }], [1.7, { f1x: 1, f1y: 0, bx: -3.4, by: 27.4 }], [1.84, { c1: 1, c2: 1, t1x: D - 1.2, t1y: 35, t2x: D - 1.2, t2y: 41.5, a1: 4, a2: -4, bust: 12, tete: 4 }, 'choc'], [2.2, { f2x: -11.8, f2y: 0 }], [2.5, { tete: 24, cou: 12, dos: 9, bust: 13, ra: 1.2, f2x: -10.6 }], [3, { t1x: D - 1.2, t1y: 35, tete: 28, cou: 14, bust: 13, dos: 10, bx: -3.4, by: 27.2 }],
    [5.1, { c1: 1, t1x: D - 1.2, t1y: 35, m1x: 11, m1y: -1 }], [5.6, { c1: 0, m1x: 4.6, m1y: 4.2, a1: -150, o1: 0.4, tete: 34, bust: 11 }], [6.7, { c1: 0, m1x: 4.8, m1y: 3.6, a1: -150, tete: 35 }], [7.1, { c1: 1, a1: 4, o1: 0.7, t1y: 35, tete: 27, bust: 14 }, 'choc'], [8.6, { tete: 28, bust: 13, m1x: 11, m1y: -1, t1x: D - 1.2, t1y: 35 }],
  ], { reprise: 3, fondu: 0.3, evts: [{ t: 1.82, nom: 'paumes' }], plus: (t, q) => { if (t > 2.4) pleure(0.9 * lisse(2.4, 3, t))(t, q); } }),
  // On frappe encore : le bois la repousse. Elle y remet tout son poids, l'épaule d'abord, debout, sans regarder.
  resiste: cles(5.6, false, [
    [0, { bx: -3.4, by: 27.2, bust: 13, dos: 10, cou: 14, tete: 28, c1: 1, c2: 1, t1x: D - 1.2, t1y: 35, t2x: D - 1.2, t2y: 41.5, a1: 4, a2: -4, o1: 0.7, o2: 0.7, f1x: 1, f2x: -10.6, ra: 0.3 }], [0.1, { t1x: D - 3.6, t2x: D - 3.6, bust: 5, tete: -4, bx: -5 }, 'choc'], [0.42, { t1x: D - 3.2, t2x: D - 3.2, bust: 5, tete: 0, f2x: -10.6, f2y: 0 }],
    [0.6, { f2x: -14, f2y: 2 }], [0.78, { f2x: -16.6, f2y: 0, f2a: -14 }], [0.95, { t1x: D - 1.2, t2x: D - 1.2, bust: 20, bx: -4.6, by: 26.2, tete: 34, cou: 18, ep: 1.6 }, 'choc'], [2.2, { bust: 21.5, tete: 38, by: 26, ra: 1.3 }], [3.4, { bust: 19, tete: 34, by: 26.3, ep: 1 }], [5.6, { bust: 20, tete: 34, cou: 18, by: 26.2, bx: -4.6, ep: 1.6 }],
  ], { reprise: 1.2, fondu: 0.18, evts: [{ t: 0.95, nom: 'repousse' }], plus: (t, q) => { if (t > 1) { pleure(1.1 * lisse(1, 1.5, t))(t, q); q.trem = 0.25; } } }),
  // Elle ne pousse plus. Le bois n'est plus là pour tenir quelqu'un dehors : la main monte, hésite, et passe.
  etreinte: cles(16, false, [
    [0, porte], [0.7, { ep: 0.8, tete: 18 }], [1.5, { ep: -0.6, bust: 20, tete: 22 }], [2.3, { ep: -2.2, bust: 13, dos: 10, cou: 14, tete: 27, by: 27.4 }], [2.9, { tete: 28, by: 27.2 }],
    // les pieds reviennent sous elle, l'un puis l'autre
    [0.9, { f2x: -14, f2y: 0, f2a: -30 }], [1.2, { f2y: 1.8, f2x: -10.5, f2a: -12 }], [1.5, { f2x: -7, f2y: 0, f2a: -8 }], [1.7, { f1x: -8, f1y: 0, f1a: -8 }], [1.95, { f1y: 1.4 }], [2.2, { f1x: -2.4, f1y: 0, f1a: 0 }],
    // l'autre main reste au bois, elle ne fait plus que s'y poser
    [1, { t2y: 41, o2: 0.7 }], [2.6, { t2y: 36.4, o2: 0.45, a2: 6 }],
    [3, { t1x: D - 1.2, t1y: 30, a1: 4, o1: 0.7 }], [4.5, { t1y: 43.6, o1: 0.6, a1: 6 }], [5.2, { t1x: D - 1.2, t1y: 44, a1: 10, o1: 0.5 }],
    // le bras se tend, l'épaule le suit, et leurs deux fronts n'ont plus rien entre eux
    [5.9, { t1x: D + 1.6, t1y: 45, a1: 66, o1: 0.35 }], [7.2, { t1x: D + 8.6, t1y: 46, a1: 98, o1: 0.4 }], [7.7, { t1x: D + 9.4, t1y: 44.4, a1: 112, o1: 0.4 }], [8.5, { t1x: D + 9.4, t1y: 43.4, a1: 118, o1: 0.28 }],
    [5.3, { touche: 0 }], [5.8, { touche: 1.5 }],
    [5.4, { frontx: D, ep: -2, cou: 14, dos: 10, bust: 13 }], [7.3, { frontx: D + 1.2, ep: 0.9, cou: -12, dos: 9, bust: 13 }], [8.4, { ep: 0.3, tete: 27 }], [9, tendre],
    [12.4, { bust: 15, tete: 29.4, t1y: 42.8, o1: 0.4 }], [16, tendre],
  ], { reprise: 9, evts: [{ t: 2.3, nom: 'front' }, { t: 5.4, nom: 'passe' }, { t: 7.7, nom: 'nuque' }], plus: (t, q) => { q.rf = 0.26 - 0.08 * lisse(1.5, 3, t); q.ra = 1 + 0.2 * lisse(2, 3, t); const k = 0.28 * lisse(9.6, 10.4, t) * (1 - lisse(14.6, 15.6, t)); if (k > 0) pleure(k, 3.4)(t, q); } }),

  // Le coup lui revient dans le front ; un pied part loin derrière, l'autre le suit, et tout son poids redescend dans ses paumes. La tête reste haute : elle surveille le bois.
  pousse_fort: cles(5.2, false, [
    [0, { ...decolle, trem: 0.2 }], [0.12, { bust: 15, tete: 6, ep: 2, bx: -7 }, 'choc'], [0.12, { f2x: -14, f2y: 0, f2a: -30 }], [0.24, { f2y: 2.6 }], [0.37, { f2x: -28, f2y: 0, f2a: -40 }, 'choc'], [0.36, { bx: -11, bust: 24, by: 25 }],
    [0.4, { f1x: -8, f1y: 0, f1a: -8 }], [0.5, { f1y: 1.8 }], [0.62, { f1x: -18, f1y: 0, f1a: -18 }, 'choc'], ...pese(0.74),
  ], { reprise: 1.2, fondu: 0.2 }),
  // La poussée est finie : elle remonte contre le bois, un pied après l'autre. Sans ces deux pas, elle y glissait.
  revient_porte: cles(1.1, false, [
    [0, { ...PESE, frontx: D, trem: 0.3 }], [0.12, { f1x: -18, f1y: 0, bust: 34 }], [0.25, { f1y: 2 }], [0.4, { f1x: -8, f1y: 0, f1a: -8, bx: -11, by: 24.8, bust: 30, cou: 2 }, 'choc'],
    [0.48, { f2x: -28, f2y: 0 }], [0.64, { f2y: 2.2 }], [0.82, { f2x: -14, f2y: 0, f2a: -30, bx: decolle.bx! - 1, bust: 24, by: 25.8, cou: 12, tete: 20, a1: 4, a2: -4 }, 'choc'], [1.1, { ...porte, bx: 0 }],
  ], { fondu: 0.2, evts: [{ t: 0.4, nom: 'pas' }, { t: 0.82, nom: 'pas' }] }),
  // On frappe encore, elle est déjà arc-boutée : le bois la soulève, elle retombe dessus.
  pousse_encore: cles(5.2, false, [
    [0, { ...PESE, t1x: D - 1.4, t2x: D - 1.4 }], [0.09, { t1x: D - 3.6, t2x: D - 3.6, bx: -15.4, by: 24.6, bust: 25, dos: 4, cou: 0, tete: 6, ep: 2.4 }, 'choc'], [0.3, { t1x: D - 3, t2x: D - 3, bust: 25, bx: -15.2, tete: 8 }], ...pese(0.52),
  ], { reprise: 1.2, fondu: 0.2 }),

  // Le soir, la lampe à la main. Elle marche doucement pour la flamme, pas pour le bruit.
  va_aux_volets: { duree: 1.24, boucle: true, vitesse: vitesse(6.4, 0.62, 1.24), jeu: (t, q) => { const f = t / 1.24, c = Math.cos(f * TAU * 2 - 0.5), s = Math.sin(f * TAU); Object.assign(q, lampe, { m1y: lampe.m1y! + 0.6 * c, m1x: lampe.m1x! + 0.3 * s, tete: 10 + 2 * c }); pas(f, q, 6.4, 2, { bob: 0.8, appui: 0.62 }); } },
  // Une fois. Deux fois. Puis elle se penche et elle attend : elle sait exactement où regarder, et combien de temps.
  leve_lampe_deux: cles(9, false, [
    [0, lampe], [0.3, { by: 27.4, m1y: -9, bust: 3 }], [0.85, { by: 28.4, bust: -3, m1x: 10.6, m1y: 14.4, k1: 0.5, tete: -12, cou: 4 }], [1.15, { m1x: 10.8, m1y: 13.8 }], [1.62, { m1x: 13.4, m1y: 3, bust: 1, tete: -4 }], [1.74, { m1x: 13.2, m1y: 3 }],
    [2.25, { m1x: 10.4, m1y: 15, bust: -4, tete: -12, by: 28.6 }], [3, { m1x: 10.8, m1y: 14, by: 28.3 }], [3.9, { m1x: 13, m1y: -2, bust: 7, bx: 1.4, tete: 4, cou: 14 }], [4.6, { bust: 10, tete: 2 }], [6.4, { m1x: 13, m1y: -3, bust: 11, tete: 4 }], [7.2, { tete: -2, bust: 9 }], [9, { m1x: 13, m1y: -2.4, bust: 10, tete: 3, bx: 1.4 }],
  ], { reprise: 4.6, fondu: 0.4, evts: [{ t: 0.75, nom: 'leve' }, { t: 2.15, nom: 'leve' }] }),
  // On l'a vue d'en bas : elle répond d'un trait, le même geste que lui, puis se penche au carreau, la lampe à mi-hauteur. Encore ?
  repond_lampe: cles(7, false, [
    [0, lampe], [0.1, { by: 27.6, m1y: -7, bust: 2 }], [0.42, { by: 28.5, bust: -4, m1x: 10.4, m1y: 15, k1: 0.5, tete: -10, cou: 4 }, 'choc'], [1.05, { m1x: 10.8, m1y: 14.2, tete: -6 }], [1.7, { m1x: 13, m1y: -1, bust: 7, tete: 8, cou: 12, by: 28.2 }], [3.4, { bust: 9, tete: 10, m1x: 13, m1y: -2 }], [4.6, { bust: 6, tete: 6 }], [7, { bust: 7, tete: 8, cou: 12, m1x: 13, m1y: -1 }],
  ], { reprise: 1.7, fondu: 0.14, evts: [{ t: 0.36, nom: 'leve' }] }),
  // À la porte. Un signal qu'elle connaît. Tout s'arrête, le souffle aussi ; elle ne se retourne pas tout de suite, parce qu'elle sait que ce n'est pas possible.
  sursaute_regarde: cles(4.4, false, [
    [0, decolle], [0.1, { by: 25.2, ep: 2.6, tete: 6, bust: 19 }, 'choc'], [0.5, { ep: 1.6, tete: 4, by: 26.4, bust: 17, dos: 5 }], [1.15, { tf: 1, tete: 6, ra: 0, c1: 1, t1x: D - 1.2, t1y: 30, m1x: 4, m1y: -3 }], [1.45, { tf: -1, tete: 4, bust: 12, dos: 2, cou: 0 }], [1.7, { c1: 0.6 }],
    [2.1, { c1: 0, m1x: 4.2, m1y: -3.4, a1: -50, o1: 0.4, ep: 1 }], [2.8, { tete: 0, bust: 11 }], [4.4, { tete: 1, bust: 11.5, ra: 0.3 }],
  ], { reprise: 2.8, fondu: 0.2, evts: [{ t: 0.08, nom: 'sursaut' }] }),

  sert_table: cles(5.2, false, [
    [0, { bol: 1, m1x: 9.5, m1y: -10, m2x: 10.5, m2y: -9.4, a1: -4, a2: -4, o1: 0.4, o2: 0.4, tete: 22, bust: -1, t1x: 17, t1y: 24.6, t2x: 18, t2y: 25, jx: 19.6, jy: 25 }],
    [0.55, { bust: -3, by: 28.1 }], [1.55, { bust: 21, by: 26.6, bx: 1.5, c1: 1, c2: 1, tete: 30, jl: 0 }], [1.6, { jl: 1 }], [2, { bust: 21, tete: 30, by: 26.6, c1: 1, c2: 1, o1: 0.4, o2: 0.4 }],
    [2.35, { jx: 19.6, t1x: 17, c2: 0.4, o1: 0.7 }], [2.75, { jx: 21.6, t1x: 19, c2: 0 }], [3.1, { c1: 1, bust: 20, o2: 0.1, a2: 14, bx: 1.5 }],
    [3.8, { c1: 0, bust: 3, by: 28, bx: 0, m1x: 5.6, m1y: -14.6, m2x: 6.6, m2y: -14.2, a1: 30, o1: 0.1, tete: 18 }], [4.4, { tete: 15, cou: 14 }], [5.2, { bust: 5, tete: 13, cou: 15 }],
  ], { plus: (t, q) => { const k = lisse(3.5, 3.8, t) * (1 - lisse(4.5, 4.9, t)); plus(q, 'm1y', Math.sin(t * 15) * 1.5 * k); plus(q, 'm2y', -Math.sin(t * 15) * 1.2 * k); } }),

  // Elle a vu les mains. Le corps recule avant qu'elle ne décide, puis se penche encore vers lui, puis renonce.
  recule: cles(3.4, false, [
    [0, { bust: 8, tete: 16, by: 28 }], [0.12, { bust: 11, tete: 20, by: 27.4 }],
    [0.36, { bust: -10, dos: -3, tete: 10, by: 27.2, m1x: 4.5, m1y: 3.5, a1: 30, o1: 0.8, m2x: 12, m2y: 0, a2: -50, o2: 1, ep: 2.4 }],
    [0.3, { f2x: -5, f2y: 1.5 }], [0.42, { f2x: -9, f2y: 0 }, 'choc'], [0.5, { f1x: 1.5, f1y: 0 }], [0.64, { f1x: -2, f1y: 1.4 }], [0.78, { f1x: -4, f1y: 0 }, 'choc'], [0.8, { bx: -5.5, bust: -8 }],
    [1.2, { bust: -7, tete: 12, m2x: 12, m2y: 0, o2: 1, a2: -50 }], [1.9, { bust: 3, bx: -4, m2x: 14, m2y: -5, a2: -14, o2: 0.7, tete: 20, ep: 1 }], [2.15, { bust: 3, m2x: 14, m2y: -5, o2: 0.7 }],
    [2.7, { bust: -8, bx: -6, m2x: 6.5, m2y: -3, a2: -20, o2: 0, k2: 1, tete: 26, ep: 2, dos: 4 }], [3.4, { tete: 30, bust: -7 }],
  ], { fondu: 0.15, plus: (t, q) => { q.trem = 0.4 * lisse(0.3, 0.6, t); q.rf = 0.75; } }),

  // La fatigue la prend, sa main continue. Elle se réveille en sursaut : il respire encore.
  veille_assise: cles(11, true, [
    [0, { ...assise, c2: 1, t2x: 21, t2y: 15, a2: 118, o2: 0.4 }], [1.1, { t2x: 18.4, t2y: 14.2 }], [2.2, { t2x: 21, t2y: 15 }], [3.3, { t2x: 18.4, t2y: 14.2, bust: 10, tete: 20 }], [4.6, { t2x: 20.4, t2y: 14.6 }],
    [5.4, { bust: 13, tete: 32 }], [5.9, { tete: 29 }], [7.4, { bust: 19, dos: 19, tete: 52, cou: 20, t2x: 19, t2y: 14 }], [8, { bust: 19.5, dos: 19, tete: 54, cou: 20, t2x: 19, t2y: 14 }],
    [8.2, { bust: 7, dos: 9, tete: 8, cou: 6, ep: 1.5, t2x: 20, t2y: 16.5 }, 'choc'], [8.9, { bust: 8, tete: 12, ep: 0.6, dos: 10, t2x: 20.5, t2y: 16 }], [9.9, { bust: 14, tete: 28, dos: 15, ep: 0, cou: 14 }],
  ]),

  // L'enfant malade contre elle. Tout le corps berce, la tête suit avec un temps de retard.
  // L'enfant malade contre elle, visage dans son cou. Tout le corps berce, la tête suit avec un temps de retard.
  berce: cles(3.6, true, [
    [0, { ...assise, enfant: 1, bust: -3, dos: 6, cou: 8, tete: 16, m1x: 9.6, m1y: -7.6, a1: -30, o1: 0.6, m2x: 8.4, m2y: -1.6, a2: -50, o2: 0.5, f1x: 9.5, f2x: 7.5 }],
    [1.7, { bust: 8, bx: -2, f2a: -14, f1a: -8 }], [2, { tete: 26 }], [0.25, { tete: 14 }],
  ]),

  // Un bras repousse le monde, l'autre garde l'enfant dans ses jupes.
  cache: cles(5, true, [
    [0, { by: 27, bust: -3, dos: 0, cou: 4, tete: -2, f1x: 5.5, f2x: -6, m1x: -11.5, m1y: -12.5, k1: -0.5, a1: -10, o1: 0.9, m2x: 12, m2y: -4, a2: -40, o2: 0.8, ep: 1.6, rf: 0.7, trem: 0.18 }],
    [1.9, { tf: 1, tete: -2, m1x: -11.5 }], [2.15, { tf: -1, tete: 26, m1x: -13 }], [2.9, { tf: -1, tete: 28, m1x: -12.4 }], [3.15, { tf: 1, tete: -4 }], [3.4, { bust: -5, by: 26.4 }], [4.2, { bust: -4, by: 26.6 }],
  ], { fondu: 0.22 }),

  // ───── AU BORD DU LIT ─────
  // On a sonné une deuxième fois. Elle est debout avant d'y avoir pensé, le regard vers la porte, un bras derrière elle qui barre le passage, l'autre main déjà sur lui.
  se_leve_lit: auLit(0, cles(2.6, false, [
    [0, { ...assise, c2: 1, t2x: 21, t2y: 15, a2: 118, o2: 0.4 }], [0.12, { bust: 6, tete: 4, ep: 1.6 }], [0.36, { by: 17, bx: -2.4, bust: 32, dos: 12, tete: 6, m1x: 8, m1y: -13 }], [0.5, { c2: 1, t2x: 22, t2y: 15 }], [0.78, { ...BARRE, by: 27.8, bust: 4, tf: 1, tete: 2, m1x: 2, m1y: -14, m2x: 9, m2y: -10 }], [0.98, { tf: -1 }], [1.12, { ...BARRE, bust: -6 }, 'choc'], [1.4, BARRE], [2.6, { ...BARRE, by: 26.8, bust: -2 }],
  ], { fondu: 0.2, evts: [{ t: 0.3, nom: 'debout' }] }), [[0, 0], [0.2, 0], [0.8, 9], [2.6, 9]], { f1: [11.5], f2: [8.5] }),
  // Quelqu'un est rentré. Elle se lève sans le quitter des yeux, les mains sur les genoux, puis l'une monte à sa bouche. Le tabouret reste derrière elle.
  se_leve_vers: auLit(0, cles(6, false, [
    [0, { ...assise, c2: 1, t2x: 21, t2y: 15, a2: 118, o2: 0.4 }], [0.14, { bust: 5, dos: 9, tete: 4, cou: 6, ep: 1.6 }, 'choc'], [0.5, { bust: 9, tete: 2, ep: 0.4 }], [0.9, { by: 17.2, bx: -1.6, bust: 33, dos: 12, tete: -4, m1x: 9, m1y: -12.4, c2: 0, m2x: 8, m2y: -13, o2: 0 }],
    [1.5, { by: 27, bx: 0, bust: 9, dos: 4, cou: 2, tete: 2, m1x: 6, m1y: -10, m2x: 4, m2y: -12 }], [2.1, { by: 28.2, bust: 1, dos: 1, tete: 0, ep: 1, m1x: 4.4, m1y: 2.6, a1: 74, o1: 0.5, m2x: 3.6, m2y: -8 }], [3.6, { bust: 2.5, ep: 0.3, tete: 3 }], [4.8, { bust: 1, ep: 1 }], [6, { bust: 1, tete: 0 }],
  ], { fondu: 0.2, reprise: 2.1 }), [[0, 0], [0.7, 0], [1.6, 8], [6, 8]], { f1: [11.5], f2: [8.5, [1.5, 1.8, 4.6, 1.6]] }),
  // Un genou sur le matelas, les deux manches par-dessus lui : son dos fait le toit. Elle regarde encore par-dessus son épaule.
  couvre_lit: auLit(9, cles(6.2, false, [
    [0, { ...BARRE, t2x: 24, t2y: 24, t1x: 14, t1y: 30, f2x: 8.5, f2y: 0, f2a: 0 }], [0.22, { tf: 1, bust: 12, tete: 24, m1x: -4, m1y: -12, by: 26.4 }], [0.28, { f2x: 8.5, f2y: 0, f2a: -10 }], [0.5, { c1: 0, c2: 0, t2x: 46, t2y: 42, t1x: 44, t1y: 42, f2x: 5, f2y: 12, f2a: -50, by: 28 }], [0.72, { ...VOUTE, c1: 0.8, c2: 0.9, by: 28.6, bust: 8, dos: 12, t1x: 45, t1y: 36, t2x: 44, t2y: 34 }], [0.98, { ...VOUTE, bust: 17, by: 25.6 }, 'choc'], [1.25, VOUTE], [3.6, { bust: 14.5, dos: 21, by: 26.2 }], [6.2, VOUTE],
  ], { fondu: 0.2, reprise: 1.2, evts: [{ t: 0.7, nom: 'genou' }, { t: 0.88, nom: 'main' }] }), [[0, 9], [0.18, 9], [0.9, LIT], [6.2, LIT]], { f1: [11.5, [0.92, 1.16, 15, 2]] }),
  // Il a toussé. La main est sur sa bouche avant la deuxième, et tout le dos descend sur lui.
  couvre_bouche: auLit(LIT, cles(4.8, false, [
    [0, VOUTE], [0.08, { ep: 2, tete: 54 }], [0.26, { ...BOUCHE, bust: 20 }, 'choc'], [0.5, BOUCHE], [2.6, { bust: 17.5, dos: 22, trem: 0.35 }], [4.8, BOUCHE],
  ], { fondu: 0.2, reprise: 0.5, evts: [{ t: 0.24, nom: 'main' }] }), [[0, LIT], [4.8, LIT]], { f1: [15] }),
  // C'est passé. Elle remonte avec lui dans les bras, et elle le berce sans s'en rendre compte.
  serre_lit: auLit(LIT, cles(5, false, [
    [0, { ...BOUCHE }], [0.5, { bust: 14, dos: 16, tete: 52, ep: 0.4, ra: 1.4 }], [1.2, { ...SERRE, bust: 6 }], [1.8, SERRE], [3.4, { bust: 11, tete: 50 }], [5, SERRE],
  ], { fondu: 0.25, reprise: 1.8, plus: (t, q) => { if (t > 1.8) pleure(0.6, 3.2)(t - 1.8, q); } }), [[0, LIT], [5, LIT]], { f1: [15] }),
  // Ses mains. Elles l'ont touché. Elle descend du lit à reculons, le tabouret l'arrête, et elle les tient loin de lui.
  regarde_mains_lit: auLit(LIT, cles(5.4, false, [
    [0, SERRE], [0.12, { bust: 7, ep: 1.4 }], [0.55, { ...MAINS, by: 29.4, bust: -5, m1x: 8, m1y: 1, m2x: 9.6, m2y: 2.8, f2x: 12, f2y: 14, f2a: -62 }], [0.8, { a1: -90, a2: -84 }], [1.35, { ...MAINS, by: 29.4, bust: -3, m1x: 8, m1y: 1, m2x: 9.6, m2y: 2.8, tete: 34, f2x: 12, f2y: 14, f2a: -62 }], [1.5, { bust: -8, dos: -2, ep: 2.4, tete: 12 }, 'choc'], [1.56, { f2x: 12, f2y: 14 }], [1.78, { f2x: 8, f2y: 12, f2a: -30 }], [1.98, { f2x: 8.5, f2y: 0, f2a: 0 }, 'choc'], [2.1, { by: 26.6, bust: -4, bx: 0 }],
    [2.62, { by: 15.6, bx: -3, bust: 9, dos: 8, tete: 20, ep: 1 }, 'choc'], [2.82, { by: 16.4, bust: 4 }], [3.3, { ...MAINS, by: 16.4, bx: -3, bust: 4, dos: 10, ep: 1, tete: 30 }], [4.3, { m1x: 9, m1y: -4, m2x: 10, m2y: -3, o1: 1, o2: 1, a1: -60, a2: -50 }], [5.4, { m1x: 5, m1y: -7.6, m2x: 5.6, m2y: -6.6, o1: 0, o2: 0, a1: -40, a2: -40, bust: 7, dos: 16, tete: 36, ep: 1.6 }],
  ], { fondu: 0.2, evts: [{ t: 1.96, nom: 'pas' }, { t: 2.6, nom: 'assise' }], plus: (t, q) => { q.trem = 0.4 * lisse(1.4, 1.8, t); } }), [[0, LIT], [1.42, LIT], [1.98, 9.4], [2.62, 0], [5.4, 0]], { f1: [15, [2, 2.28, 11.5, 1.6]] }),
  // ───── fin du lit ─────

  // ───── LA TABLE, L'ÂTRE, LA PORTE ─────
  // La lampe d'une main, l'autre déjà vers lui. Trois pas, et elle se met à sa hauteur ; ses doigts dans ses cheveux.
  vient_lampe: enRoute(cles(3.2, false, [
    [0, lampe], [0.35, { bust: 5, by: 27.6 }], [0.95, { bust: 6, by: 27.6, tete: 18, m2x: 5, m2y: -7 }], [1.3, { by: 24.6, bust: 14, f2a: 0 }], [1.75, { ...GENOU, bust: 12, by: 14.8, c2: 0.4, t2x: 14, t2y: 30 }], [2.15, { ...GENOU, bust: 23, dos: 13, cou: 9, c2: 1, t2x: 19, t2y: 32.4, a2: 84, o2: 0.5 }], [2.55, { t2x: 17.4, t2y: 27.6, a2: 120, tete: 18 }], [2.85, { t2x: 18.8, t2y: 31.6, a2: 90 }], [3.2, { t2x: 17.6, t2y: 28, a2: 116 }],
  ], { fondu: 0.3, evts: [{ t: 0.48, nom: 'pas' }, { t: 0.92, nom: 'pas' }, { t: 1.32, nom: 'pas' }] }), [[0, 0], [0.12, 0], [0.5, 4.5], [0.95, 9.6], [1.45, 14], [3.2, 14]], { f1: [1.5, [0.14, 0.5, 10.5, 2.2], [1, 1.34, 20, 1.8]], f2: [-1.6, [0.56, 0.94, 0.4, 1.6]] }),
  // La toux lui fait lever la main. Elle la repose dans son dos : là, là.
  rassure: cles(2.4, false, [
    [0, { ...GENOU, f1x: 6, f2x: -13.8, bust: 23, dos: 13, cou: 9, c2: 1, t2x: 17.6, t2y: 28, a2: 116, o2: 0.5 }], [0.12, { ep: 1.6, t2x: 15, t2y: 31, tete: 8, bust: 18 }], [0.45, { ep: 0, t2x: 17.4, t2y: 22, a2: 96, o2: 0.3, bust: 24, tete: 22 }], [0.66, { t2y: 19.6 }], [0.9, { t2y: 22.4 }], [1.14, { t2y: 19.6 }], [1.4, { t2y: 22 }], [2.4, { t2y: 20.4, bust: 23, tete: 24 }],
  ], { fondu: 0.2 }),
  // Fais voir. Elle approche la flamme. Puis plus rien ne bouge, même pas son souffle.
  eclaire_mains: cles(3, false, [
    [0, { ...GENOU, f1x: 6, f2x: -13.8, c2: 1, t2x: 17.4, t2y: 21, a2: 96, o2: 0.3, bust: 23, dos: 13, cou: 9, tete: 24 }], [0.3, { c2: 0.5 }], [0.6, { c2: 0, m2x: 4.6, m2y: -6, a2: -30, o2: 0.2 }], [0.75, { m1x: 11, m1y: -1, bust: 9, dos: 9, tete: 26 }], [1.15, { m1x: 14.4, m1y: 0.4, bust: 9, dos: 10, tete: 36 }], [1.5, { ra: 1 }], [1.7, { ra: 0, bust: 8, ep: 0.8 }], [3, { ra: 0, ep: 1.2, bust: 7, tete: 35 }],
  ], { fondu: 0.25 }),
  // Son corps est parti avant elle : la tête, puis le bras qui emporte la lumière, puis le pied qui cherche le sol derrière. Debout, elle recule encore.
  recule_lampe: enRoute(cles(3, false, [
    [0, { ...GENOU, m1x: 14.4, m1y: 0.4, bust: 7, dos: 10, tete: 35, m2x: 4.6, m2y: -6, a2: -30, o2: 0.2, ep: 1.2, ra: 0 }], [0.12, { ep: 3, tete: -4, bust: 4, dos: 2, cou: 4, m1x: 9.6, m1y: 2.4 }, 'choc'], [0.34, { by: 18.4, bx: -6, bust: -8, m1x: 1, m1y: 1, m2x: 13, m2y: 1, a2: -40, o2: 1, f2a: -30 }], [0.62, { by: 25.6, bx: -1.5, bust: -11, dos: -3, m1x: -7, m1y: -3, k1: -0.4, f2a: 0 }], [0.8, { m2x: 12, m2y: 2, by: 27 }], [1.05, { by: 26.8, bust: -9, bx: 0 }],
    [1.4, RECUL], [2, { tete: 20, bust: -3, trem: 0.4 }], [3, { ...RECUL, tete: 24, bust: -3, trem: 0.3 }],
  ], { fondu: 0.12, evts: [{ t: 0.5, nom: 'pas' }, { t: 0.92, nom: 'pas' }] }), [[0, 0], [0.1, 0], [0.5, -6.5], [1.02, -13], [3, -13]], { f1: [6, [0.22, 0.52, -8, 2.4], [1.02, 1.26, -11.5, 1.6]], f2: [-14, [0.6, 0.92, -16, 1.8]] }),
  // Il a fait un pas ; elle en fait un aussi. Et elle ne peut plus le regarder.
  recule_encore: enRoute(cles(4.8, false, [
    [0, { ...RECUL, tete: 24, bust: -3, trem: 0.3 }], [0.12, { ep: 2.6, tete: 12, bust: -8 }], [0.8, { bust: -6, by: 27.2 }], [1.1, { tf: 1, tete: 14, ep: 1.6 }], [1.5, { tf: -1, tete: 20, cou: 2, dos: 5, bust: -2 }], [2.2, { tf: -1, tete: 32, cou: 4, dos: 9, bust: 1, by: 27, trem: 0.4 }], [3.5, { tf: -1, tete: 36, cou: 5, dos: 12, bust: 2.4, by: 26.7, trem: 0.3 }], [4.8, { tf: -1, tete: 32, cou: 4, dos: 9, bust: 1, by: 27, trem: 0.4 }],
  ], { fondu: 0.2, reprise: 2.2, evts: [{ t: 0.42, nom: 'pas' }, { t: 0.78, nom: 'pas' }], plus: (t, q) => { if (t > 2) pleure(0.7 * lisse(2, 2.4, t))(t - 2.2, q); } }), [[0, 0], [0.1, 0], [0.75, -5.5], [4.8, -5.5]], { f2: [-3, [0.1, 0.42, -9, 1.8]], f1: [1.5, [0.46, 0.78, -4, 1.6]] }),
  // Le drap à bout de bras, le visage détourné. Elle le lance au feu ; il flambe, la chaleur lui fait lever le bras. Puis elle s'essuie les mains, et elle s'essuie encore.
  jette_drap: cles(5, false, [
    [0, { drap: 1, by: 27.4, bust: -4, dos: 2, cou: 0, tete: 4, tf: 1, m1x: 14.4, m1y: -3, a1: 40, o1: 0, m2x: 15.4, m2y: -2, a2: 40, o2: 0, f1x: 4, f2x: -5 }], [0.8, { bust: -5, m1y: -4, m2y: -3 }],
    [1.2, { bust: -12, dos: -2, bx: -2.4, by: 26.8, m1x: 7, m1y: -7.4, m2x: 8, m2y: -6.4, tete: 6, f1a: 0 }], [1.46, { jl: 0, bust: 20, dos: 8, bx: 2.6, m1x: 15.6, m1y: -1, m2x: 16.4, m2y: 0, o1: 1, o2: 1, a1: -10, a2: -10, tete: 0, f2a: -24 }, 'choc'], [1.5, { jl: 1, drap: 1 }],
    [1.7, { bust: 24, m1x: 14, m1y: -7, m2x: 13, m2y: -8 }], [1.92, { drap: 1 }], [1.96, { drap: 0, bust: 20, bx: 2 }], [2.02, { f2a: -20 }], [2.22, { bust: -7, dos: 0, bx: -1.4, by: 27.2, f2a: 0, tete: 26, cou: 2, m1x: 9.4, m1y: 6.4, a1: 60, o1: 0.7, k1: 1, m2x: 4, m2y: -14, o2: 0.4, ep: 1.4 }], [2.7, { bust: -6, tete: 28, m1x: 9, m1y: 6 }],
    [3.3, { bust: 6, dos: 12, bx: 0, by: 27.8, tete: 34, cou: 14, m1x: 5.6, m1y: -13, a1: 40, o1: 0.6, m2x: 6.6, m2y: -12.4, a2: 40, o2: 0.6, ep: 0 }], [3.55, { m1y: -17, m2y: -16.4 }], [3.8, { m1y: -12.6, m2y: -12 }], [4.05, { m1y: -17, m2y: -16.4 }], [4.3, { m1y: -13.4, m2y: -13, f1x: 4, f2x: -5 }], [5, VIDE],
  ], { fondu: 0.3, evts: [{ t: 1.46, nom: 'lache' }, { t: 1.9, nom: 'feu' }, { t: 3.4, nom: 'essuie' }], plus: (t, q) => { const u = Math.max(0, t - 1.46); q.jx = 21 + 100 * u; q.jy = 44 + 26 * u - 110 * u * u; if (t < 1.96) q.trem = 0.12; } }),
  // Elle la garde contre elle. Elle pourrait la garder.
  serre_balle: cles(2.4, false, [
    [0, TIENT_BALLE], [0.7, { m1x: 5.4, m1y: -5.4, a1: 20, m2x: 6.6, m2y: -3.4, a2: 30, o1: 0.2, o2: 0.2, bust: 8, dos: 18, cou: 18, tete: 44, by: 27.4, ep: 1 }], [2, { tete: 46, bust: 9 }], [2.4, { tete: 40, ep: 1.6, bust: 7 }],
  ], { fondu: 0.2, plus: (t, q) => { q.balle = 1; const k = lisse(0.6, 0.9, t) * (1 - lisse(2, 2.3, t)); if (k > 0) pleure(0.75 * k, 1.3)(t - 0.6, q); } }),

  // ───── la balle : elle rebondit ─────
  // Un petit creux des genoux, les deux mains dessous, et elle la laisse monter.
  fait_sauter: cles(2.5, false, [
    [0, TIENT_BALLE], [0.2, { m1x: 8, m1y: -8.4, tete: 30 }], [0.5, { by: 25.8, bust: 9, dos: 14, tete: 20, m1x: 6, m1y: -17.6, k1: 0.5, a1: 20, m2x: 6.6, m2y: -15 }], [0.62, { m1x: 8.2, m1y: -15, a1: 6 }], [0.74, { by: 27.4, bust: 5, m1x: 11, m1y: -10.6, a1: -16, m2x: 9, m2y: -12 }], [0.88, { by: 28.5, bust: 1, dos: 8, tete: 6, m1x: 12.8, m1y: -7.4, k1: 1, o1: 1, a1: -24, m2x: 11, m2y: -8.4, f2a: -10 }],
    [1.1, { m1x: 13.4, m1y: -6, tf: 1 }], [1.3, { m1x: 11.4, m1y: -8, a1: -10 }], [1.45, { tf: -1, tete: 18, cou: 2, by: 28, f2a: 0 }], [1.9, { m1x: 5, m1y: -15.6, o1: 0.4 }], [2.5, { ...VIDE, tf: -1, tete: 20, cou: 4, dos: 8 }],
  ], { fondu: 0.15, evts: [{ t: 0.58, nom: 'elan' }] }),
  // Elle la lève au-dessus d'elle et l'abat de toutes ses forces. C'est le plancher qui la renvoie.
  claque_balle: cles(3.2, false, [
    [0, { ...TIENT_BALLE, m1x: 5.4, m1y: -5.4, a1: 20, m2x: 6.6, m2y: -3.4, a2: 30, o1: 0.2, o2: 0.2, bust: 7, dos: 18, cou: 18, tete: 40 }], [0.1, { m1x: 7.4, m1y: -3 }], [0.24, { m1x: 7, m1y: 5, k1: 1 }], [0.42, { bust: -13, dos: -4, cou: 2, tete: -8, by: 28.6, bx: -1.6, k1: 0.9, a1: 0, m2x: 6, m2y: 10, o2: 0.7, a2: 0, ep: 1.4 }],
    ...fauche(0.42, 0.98, -12, 172, 15, 18.8), [0.66, { bust: 14, dos: 8, o1: 0.8 }], [0.78, { bx: 1.4, by: 25.8 }], [0.92, { bust: 36, dos: 12, a1: 0, o1: 1, tete: 10, m2x: 2, m2y: -16, f2a: -24, bouche: 0.6 }], [1.05, { bust: 38, by: 24.8, tete: 0 }], [1.25, { bust: 34, dos: 14, m1x: 4, m1y: -17.4, by: 25.2, bx: 2, tete: 14, bouche: 0.4 }], [1.4, { bust: 31, ep: 2 }], [1.65, { bust: 33, ep: 0 }], [1.9, { bust: 30, ep: 1.6, bouche: 0.2 }],
    [2.5, { ...VIDE, bust: 12, dos: 16, tete: 36, bouche: 0 }], [3.2, { ...VIDE, tete: 32 }],
  ], { fondu: 0.25, evts: [{ t: 0.48, nom: 'elan' }], plus: (t, q) => { q.trem = 0.35 * lisse(0.66, 0.95, t); } }),
  // Elle a entendu. Tout s'arrête, sauf qu'elle ne se retourne pas.
  se_raidit: cles(3.4, false, [
    [0, { by: 27.4, bust: 9, dos: 20, cou: 20, tete: 42, m1x: 8, m1y: 2.6, a1: -24, o1: 0.2, m2x: 3.4, m2y: -11.6, a2: 90, o2: 0.1, f1x: 3, f2x: -3 }], [0.14, { ep: 2.4, tete: 24, dos: 12 }, 'choc'], [0.5, { bust: 1, dos: 5, cou: 8, tete: 8, m1x: 7.4, m1y: -1, by: 27.9, ra: 0 }], [1.4, { m1x: 6, m1y: -5, o1: 0, ep: 2, ra: 0, tete: 7 }], [2.2, { tete: 20, cou: 12, ra: 0.6, ep: 1.6, m1x: 5, m1y: -8 }], [3.4, { tete: 34, cou: 16, dos: 14, bust: 6, ep: 1, m1x: 4.4, m1y: -9 }],
  ], { fondu: 0.28, plus: (t, q) => { q.trem = 0.4 * lisse(0.3, 0.8, t); } }),
  // Ses mains sont restées tendues. Encore un peu. Puis elle ferme les yeux et elle se jette sur la porte.
  referme: enRoute(cles(2.9, false, [
    [0, { by: 25.4, bust: 22, dos: 14, cou: 12, tete: 32, bx: 3.5, c1: 1, c2: 1, t1x: 19.5, t1y: 23, t2x: 20.5, t2y: 25, a1: 20, a2: 10, o1: 1, o2: 1, ep: 0 }], [0.5, { tete: 16, cou: 8, bust: 18, t1x: 19.5, t2x: 20.5 }], [1, { t1x: 21, t2x: 22, t1y: 24, t2y: 26, bust: 20, tete: 14 }], [1.2, { t1x: 16, t2x: 17, t1y: 26, t2y: 30, tete: 44, cou: 16, bust: 12, ep: 2.4, o1: 0.5, o2: 0.5 }],
    [1.44, { bx: 0, bust: 8, t1x: 12, t2x: 13, t1y: 29, t2y: 38, a1: 4, a2: -4 }], [1.74, { front: 0, frontx: D, t1x: D - 1.2, t1y: 30, t2x: D - 1.2, t2y: 41, o1: 1, o2: 1, bust: 24, dos: 6, bx: 0, by: 25.4, tete: 30 }, 'choc'], [1.86, { t1x: D - 2, t2x: D - 2, bust: 18, tete: 10 }], [2.2, { ...porte, ep: 1 }], [2.9, porte],
  ], { fondu: 0.2, evts: [{ t: 1.45, nom: 'pas' }, { t: 1.72, nom: 'claque' }], plus: (t, q) => { q.trem = 0.5 * (1 - lisse(1.1, 1.3, t)) + 0.3 * lisse(1.9, 2.3, t); } }), [[0, 0], [1.12, 0], [1.44, 6], [1.76, 14], [2.9, 14]], { f1: [8.5], f2: [-4, [1.16, 1.46, 1, 1.8]] }),
  // Une paume sur le bois, là où elle croit que la sienne se trouve.
  paume_a_terre: cles(7.2, false, [
    [0, { ...A_TERRE, t1y: 8.5, a1: 10, o1: 0.3, t2y: 19 }], [0.5, { tete: 36, t1x: D - 2.6 }], [1.3, A_TERRE], [2, A_TERRE], [3.3, { bust: 34.5, tete: 43, dos: 19 }], [4.5, { t1y: 20.6, a1: -4 }], [5.6, { t1y: 20.2, bust: 32.4 }], [7.2, A_TERRE],
  ], { reprise: 2, fondu: 0.7, plus: (t, q) => { if (t > 2) pleure(0.9)(t - 2, q); } }),
  // Un poing d'homme. La tête d'abord. Puis elle est debout, sa main n'a pas quitté le bois.
  se_releve: enRoute(cles(1.7, false, [
    [0, A_TERRE], [0.14, { ep: 2, tete: 4, cou: 2, dos: 6, front: 0, frontx: D }, 'choc'], [0.45, { tete: 2 }], [0.8, { by: 16, bx: -7, bust: 34, dos: 10, tete: 10, t1y: 22, t2y: 32, a1: 4, a2: -4, f1a: -20 }], [1.2, { by: 25, bust: 24, dos: 6, tete: 12, cou: 8, t1y: 29, t2y: 40, f1a: -8, f2a: -36, bx: -9 }], [1.7, { ...porte, ep: 0 }],
  ], { fondu: 0.4, evts: [{ t: 0.74, nom: 'pas' }] }), [[0, 0], [1.7, 0]], { f1: [-5.5, [0.44, 0.74, -8, 1.8]], f2: [-7.5, [0.8, 1.1, -14, 1.6]] }),
  // ───── fin de la table, de l'âtre et de la porte ─────

  // Un temps contre la joue, puis loin, vite, avant de changer d'avis.
  // Un temps à la regarder, puis loin, vite, avant de changer d'avis.
  jette: cles(3.6, false, [
    [0, { balle: 1, m1x: 8.4, m1y: -7.5, a1: -20, m2x: 9.4, m2y: -8, a2: -20, o1: 0.4, o2: 0.4, tete: 32, dos: 12, cou: 16, bust: 4 }], [0.6, { m1y: -5.5, m2y: -6, tete: 34 }], [1.1, { tete: 36, dos: 13, m1y: -5.5, m1x: 8.4, m2x: 9.4, m2y: -6, bust: 5, by: 28 }],
    [1.5, { bust: -14, dos: -4, cou: 6, tete: 2, by: 27, bx: -3.5, m1x: -11, m1y: 6, k1: -0.6, m2x: 10, m2y: -4, o2: 0.7, a2: 0, f1x: 1.5, jl: 0 }],
    [1.56, { f1y: 2 }], [1.74, { f1x: 9, f1y: 0 }, 'choc'], [1.76, { bust: 21, dos: 10, m1x: 15, m1y: 7, k1: 1, a1: 0, o1: 1, bx: 3, tete: 10, m2x: -6, m2y: -12, jl: 0 }], [1.8, { jl: 1 }],
    [1.98, { bust: 27, m1x: 14, m1y: -9, by: 26 }], [2.5, { bust: 22, m1x: 13, m1y: -7, o1: 0.8, tete: 14, bx: 3 }], [3.6, { bust: 8, by: 27.8, bx: 1, dos: 16, tete: 34, m1x: 6.5, m1y: -9, a1: 30, o1: 0.3, m2x: 7, m2y: -10, o2: 0.1 }],
  ], { evts: [{ t: 1.77, nom: 'lache' }], plus: (t, q) => { const u = Math.max(0, t - 1.76); q.jx = 21 + 62 * u; q.jy = 46 + 34 * u - 100 * u * u; if (t > 1.8) q.balle = 0; } }),

  // Elle plie les genoux comme on plie du linge. Elle la garde un instant au ras du sol avant de se relever avec.
  ramasse: cles(2.3, false, [
    [0, {}], [0.95, { by: 13.4, bx: -4, bust: 34, dos: 22, cou: 8, tete: 40, f1x: 6, f2x: -14, f2a: -56, c1: 1, t1x: CONTACT.ramasseMere - 0.4, t1y: 6, a1: 172, o1: 0.8, m2x: 5, m2y: -7, a2: -20 }],
    [1.3, { by: 13.2, bx: -4, bust: 35, tete: 44, c1: 1, o1: 0.4, t1x: CONTACT.ramasseMere - 0.4, t1y: 6 }],
    [2.3, { by: 28.1, bx: 0, bust: 4, dos: 12, cou: 16, tete: 32, f1x: 1.5, f2x: -1.6, f2a: 0, c1: 0, m1x: 8.4, m1y: -7.5, a1: -20, m2x: 9.4, m2y: -8, o2: 0.4 }],
  ], { fondu: 0.35, evts: [{ t: 1.1, nom: 'prend' }], plus: (t, q) => { q.balle = t > 1.1 ? 1 : 0; } }),

  // La lumière lui prend les yeux ; ses doigts, derrière, cherchent encore une main plus petite.
  bras_leve: cles(7.2, true, [
    [0, eblouie], [1.6, { by: 28.3, bust: 1.2, m1y: 9, m1x: 15 }], [2.2, { o2: 0.6, m2x: -8.6 }], [2.9, { o2: 0.22, m2x: -7.8 }], [3.6, { by: 27.9, bust: 2.6, tete: -5, m1y: 7.8 }], [4.3, { o2: 0.24, m2x: -7.8 }], [5, { o2: 0.62, m2x: -9 }], [5.6, { tete: -2, m1x: 15.6 }],
  ]),
  // Elle voit la lampe. Puis qui la porte. Le bras oublie de redescendre jusqu'en bas.
  detourne_tete: cles(2.5, false, [
    [0, eblouie], [0.32, { tete: -9, cou: 3, bust: 0.4, ep: 1.2, o1: 1, o2: 0.6 }], [0.85, { tete: -8, cou: 3, ep: 1.4, tf: 1, bust: 0.4, m1x: 15.4, m1y: 8.6, a1: -52, o1: 1 }],
    [1.3, { tf: -1, tete: 8, cou: -2, bust: -2 }], [1.5, { m1x: 15.2, m1y: 4, a1: -30, o1: 0.7 }], [1.95, { m1x: 12.8, m1y: -4.4, a1: 14, o1: 0.3, tete: 23, bust: -2.6, dos: 7, by: 27.5 }], [2.05, { o2: 0.6 }], [2.4, { m1y: -3.8, o2: 0.1, tete: 22, ep: 1 }], [2.5, {}],
  ], { fondu: 0.25, plus: (t, q) => { q.ra = 1 - 0.8 * lisse(0.1, 0.4, t); } }),

  // Du bout des doigts, le visage de côté. La fumée la fait tousser. Elle se baisse, elle recommence.
  brule: cles(6.4, true, [
    [0, { drap: 1, bust: 12, by: 26.8, dos: 6, cou: 2, tete: 12, m1x: 12.5, m1y: -4.5, m2x: 14, m2y: -3.4, a1: 40, a2: 40, o1: 0, o2: 0, f1x: 4, f2x: -5 }],
    [0.9, { m1y: -8.5, m2y: -7.4, bust: 15, tete: 6, tf: 1, drap: 1 }], [1.25, { tf: -1, tete: 14, cou: -4 }], [2.4, { drap: 0.72 }], [2.9, { bust: 13, m1x: 13, tf: -1, tete: 18 }],
    [3.5, { drap: 0.4, m1x: 12.6, m2x: 14 }], [3.8, { drap: 0.26, m1x: 9.5, m2x: 11, m1y: -5, m2y: -4, o1: 1, o2: 1, bust: 3, tf: -1 }, 'choc'], [3.86, { drap: 0 }],
    [4.3, { tf: 1, tete: 24, dos: 16, m1x: 4.6, m1y: 5, a1: 40, o1: 0.2, m2x: 5, m2y: -10, o2: 0.1, bust: 6 }], [4.7, { m1x: 4.6, m1y: 5, bust: 7, tete: 26, dos: 16, by: 26.8, drap: 0 }],
    [5.5, { by: 20, bust: 46, dos: 16, tete: 48, m1x: 7, m1y: -15.5, m2x: 9, m2y: -15.5, o1: 0, o2: 0, bx: -4, drap: 0.12 }], [5.62, { by: 20, bust: 46 }], [6, { bx: 0, drap: 0.8 }],
  ], { plus: (t, q) => { const k = lisse(4.25, 4.35, t) * (1 - lisse(4.7, 4.9, t)); const h = Math.max(0, Math.sin((t - 4.25) * 14)); plus(q, 'dos', 7 * k * h); plus(q, 'ep', 1.5 * k * h); } }),

  // Presque une étreinte. Elle ne le regarde plus au moment où elle pousse.
  pousse_enfant: cles(4, false, [
    [0, { by: 26.4, bust: 15, dos: 14, cou: 14, tete: 40, c1: 1, c2: 1, t1x: 10.5, t1y: 21.5, t2x: 13, t2y: 22.5, a1: 100, a2: 100, o1: 0.4, o2: 0.4, f1x: 2, f2x: -4 }],
    [0.9, { t1x: 9, t2x: 11, bust: 18, tete: 46, by: 25.6 }], [1.6, { t1x: 9, t2x: 11, bust: 18, tete: 46, by: 25.6, tf: 1, f1x: 2, f1y: 0 }],
    [2, { tf: -1, tete: 22, bust: 8, cou: 0, ep: 2 }], [2.15, { t1x: 6.5, t2x: 8.5, bx: -2.5, bust: 5, a1: 70, a2: 70, by: 26 }], [2.22, { f1y: 1.6 }],
    [2.38, { t1x: 20, t2x: 21, t1y: 23, t2y: 25, a1: 20, a2: 10, o1: 1, o2: 1, bust: 24, bx: 3.5, f1x: 8.5, f1y: 0, by: 25.4, tete: 30 }, 'choc'],
    [2.9, { t1x: 19.5, t2x: 20.5, bust: 22, tete: 32 }], [3.4, { t1x: 15, t2x: 17, t1y: 25, t2y: 26, o1: 0.6, o2: 0.6 }], [4, { t1x: 10, t2x: 12, t1y: 29, t2y: 30, a1: 60, a2: 60, o1: 0.2, o2: 0.2, bust: 12, dos: 18, bx: 1, by: 26.4, tete: 40, ep: 3 }],
  ], { evts: [{ t: 2.32, nom: 'pousse' }], plus: (t, q) => { q.trem = 0.15 + 0.35 * lisse(2.4, 3, t); } }),

  // Une main sur les yeux, l'autre bras se tient le ventre : elle s'empêche de tomber en morceaux.
  sanglote: cles(5.2, true, [
    [0, { by: 27.6, bust: 8, dos: 20, cou: 20, tete: 42, m1x: 8, m1y: 2.6, a1: -24, o1: 0.2, m2x: 3.4, m2y: -11.6, a2: 90, o2: 0.1, f1x: 3, f2x: -3, rf: 0.4, ra: 0.4 }], [2.6, { bust: 11, by: 27.2 }],
  ], { plus: (t, q) => { const s = sanglot(t, 2.6); plus(q, 'ep', 3 * s); plus(q, 'dos', -9 * s); plus(q, 'tete', -9 * s); plus(q, 'by', 0.6 * s); plus(q, 'bust', -3 * s); } }),

  // Le souffle s'arrête. Les mains quittent le bois d'un pouce et restent là.
  se_fige: cles(4, false, [
    [0, { bx: -6.5, by: 27.8, bust: 4, dos: 3, cou: 4, tete: 2, c1: 0, c2: 1, m1x: 4, m1y: -17, t2x: D - 5.5, t2y: 38, a1: 10, a2: 8, o1: 0.4, o2: 0.7, f1x: -6, f2x: -11, f2a: -12, ra: 0, trem: 0.06 }],
    [1.7, { ra: 0, bust: 4, tete: 2, trem: 0.06, t2x: D - 5.5, t2y: 38, m1x: 4, m1y: -17 }], [2.6, { ra: 1.3, rf: 0.6, trem: 0.3, bust: 7, tete: 7 }], [4, { t2x: D - 7, t2y: 36, o2: 0.4, m1x: 5, m1y: -9, o1: 0.1, bust: 9, by: 27.6 }],
  ], { fondu: 0.2 }),

  // Elle décolle le front, s'arrête, écoute, puis ose regarder derrière elle.
  tourne_tete: cles(3.4, false, [
    [0, decolle], [0.6, { tete: 8, cou: 8, bust: 21 }], [1.3, { tete: 9, cou: 8, tf: 1, bust: 21, t1y: 30 }], [1.75, { tf: -1, tete: 16, cou: 0 }], [2.4, { tete: 6, dos: 2, bust: 17, cou: -2 }], [3.4, { t1y: 27, a1: 16, tete: 4, o1: 0.4 }],
  ]),

  // Une forme sans visage : elle ne peut pas regarder ça, elle ne peut pas lâcher la porte non plus.
  detourne_visage: cles(3, false, [
    [0, decolle], [0.25, { tf: 1, tete: 10 }], [0.6, { tf: -1, tete: 26, cou: -10, dos: 2, bust: 13, bx: decolle.bx! - 5, by: 25.6, ep: 2.4 }], [1.6, { tete: 44, cou: -4, by: 25 }], [3, { tete: 41, cou: -5, by: 25.2 }],
  ], { fondu: 0.25, plus: (t, q) => { q.trem = 0.75 * lisse(0.3, 0.8, t); q.rf = 0.95; q.ra = 1.2; } }),

  // Elle descend à sa hauteur. La main s'arrête avant la joue. Puis elle la touche.
  caresse: cles(10.4, false, [
    [0, { bx: -4, by: 27.6, bust: 6, tete: 16, f1x: -3, f2x: -9, f2a: -14, c1: 0, m1x: 5, m1y: -8, t1x: 11, t1y: 27, m2x: 5, m2y: -6, a1: 60, o1: 0.4 }],
    [1.3, { bx: -5, by: 15.4, bust: 9, dos: 8, cou: 12, tete: 14, f1x: 6, f2x: -17, f2a: -58 }], [0.45, { f1x: -3, f1y: 0 }], [0.75, { f1y: 2 }], [1, { f1y: 0 }],
    [1.7, { c1: 1, t1x: 11.5, t1y: 24.5, a1: 62, o1: 0.7, m2x: 4, m2y: -5.5, a2: -40, o2: 0.2 }], [2.7, { t1x: 12, t1y: 24.6, o1: 0.7, bust: 11, a1: 62 }],
    [3.3, { t1x: 15.4, t1y: 25.4, a1: 40, o1: 0.35, bust: 14, tete: 10 }], [3.7, { t1x: 15.4, t1y: 25.4, a1: 40, tete: 10, by: 15.4 }],
    // la paume prend la joue, descend jusqu'au menton et le relève un peu ; puis les doigts remontent, et remettent deux fois la même mèche
    [4.5, { t1y: 24.4, a1: 52, o1: 0.7, tete: 6, cou: 12 }], [5.6, { t1x: 14.6, t1y: 19.6, a1: 80, o1: 0.4, tete: 18, cou: 16, bust: 17, by: 14.6 }], [6.3, { t1x: 14.4, t1y: 22, a1: 92, o1: 0.5, tete: 14, bust: 16 }],
    [7.4, { t1x: 14.8, t1y: 31.6, a1: 14, o1: 0.7, tete: 0, cou: 11, bust: 12, by: 15.8 }], [8.1, { t1x: 11.6, t1y: 29, a1: 34, o1: 0.4, tete: 4 }], [8.8, { t1x: 14.6, t1y: 32, a1: 12, o1: 0.7, tete: -1 }], [10.4, { t1x: 15.4, t1y: 25.4, a1: 40, o1: 0.35, tete: 10, cou: 12, bust: 14, by: 15.4 }],
  ], { reprise: 3.5, plus: (t, q) => { const k = lisse(1.6, 1.9, t) * (1 - lisse(2.9, 3.3, t)); plus(q, 't1x', bruit(t * 11, 3) * 0.9 * k); plus(q, 't1y', bruit(t * 12, 4) * 0.9 * k); if (t > 3.3) pleure(0.6, 3.45)(t - 3.3, q); } }),

  // Lâcher est plus difficile que tenir.
  // Une main ne quitte le bois que lorsque l'autre y est revenue. Le verrou résiste, puis elle s'en va avec la porte, de tout son poids ; et le jour la trouve les mains vides.
  ouvre_porte: enRoute(cles(14, false, [
    [0, { front: 0, frontx: 0, bx: -6.5, by: 27.6, bust: 9, dos: 4, cou: 5, tete: 8, c1: 0, m1x: 5, m1y: -9, a1: 30, o1: 0.1, c2: 1, t2x: D - 5, t2y: 36, a2: 0, o2: 0.6, ra: 1.2, rf: 0.6 }],
    [0.5, { tete: 20, cou: 10, bust: 12, t2x: D - 3, t2y: 37 }], [0.9, { m1x: 5, m1y: -9, c1: 0 }],
    // la main trouve la poignée ; l'autre reste à plat, plus loin
    [1.3, { bx: -2, bust: 10, by: 27.4, tete: 22, t2x: 22, t2y: 40 }], [1.5, { c1: 1, t1x: 14, t1y: 33, a1: 20, o1: 0.05, m1x: 9, m1y: -7 }], [1.85, { bust: 12, by: 26.9, tete: 26, ra: 0.2 }], [2.34, { t1x: 14.4, t1y: 33, bust: 15, by: 26.4, bx: -2.6, tete: 30, ep: 1.6, t2x: 22, t2y: 40, c2: 1 }],
    [2.52, { t1x: 22, t1y: 33, bust: 20, bx: 1.4, by: 26.6, tete: 24, ep: 0 }, 'choc'], [2.95, { t1x: 22, bust: 16, bx: 0.6, by: 27.2, tete: 16, ra: 1.4, a1: 20 }],
    // elle recule le long du bois, la main suit jusqu'au bord
    [3.1, { t2x: 22, t2y: 40, c2: 1 }], [3.7, { c2: 0, m2x: 8, m2y: -7, a2: 10, o2: 0.4 }], [3.95, { t1x: 19, t1y: 34, a1: 40, o1: 0.4, bust: 6, bx: -1, tete: 14 }], [4.05, { m2x: 12, m2y: -6 }], [4.25, { c2: 1, t2x: 19, t2y: 38, a2: 30, o2: 0.1, o1: 0.05, t1x: 19, t1y: 34, a1: 60 }],
    // elle tire : les bras se tendent, le bassin part, la tête rentre
    [4.6, { bust: -4, bx: -4.6, by: 26.8, tete: 6, cou: 4, ra: 0.2 }], [5.25, { bust: -14, bx: -8.4, by: 25.6, tete: -4, cou: 2, ep: 1.4, t1x: 18, t2x: 18, t1y: 34, t2y: 38, c1: 1, c2: 1 }],
    // la porte vient d'un coup, et ses mains restent là où elle n'est plus
    [5.36, { t1x: 15, t2x: 15, bust: -17, tete: -8 }], [5.6, { c1: 0, c2: 0, m1x: 13, m1y: -1, a1: -20, o1: 1, m2x: 12, m2y: 3, a2: -30, o2: 1, bust: -13, bx: -6, by: 26.4 }], [6.2, { bust: 0, bx: -1, by: 27.4, tete: -4, cou: 4, dos: 4, m1x: 13.4, m1y: 1.5, m2x: 12, m2y: 6, ep: 0.6 }],
    // le jour lui prend les yeux ; puis les mains redescendent, l'une après l'autre
    [6.9, { m1x: 13.6, m1y: 4, a1: -44, m2x: 11.4, m2y: 7.4, a2: -52, tete: -5, bust: -1.5, dos: 4, by: 27.9, k1: 1, k2: 1, o1: 0.9, o2: 0.9, ra: 1.2 }], [7.9, { m1y: 3, m2y: 6.4, tete: -2, tf: 1 }], [8.7, { m2x: 9, m2y: -5, a2: 20, o2: 0.3, k2: 1, tete: 10, bust: 2 }],
    [9.4, { m1x: 10, m1y: -1, a1: 0, o1: 0.4 }], [10, { m1x: 4.4, m1y: 1.4, a1: -150, o1: 0.3, tete: 22, dos: 8, cou: 10, bust: 4, by: 27.8 }], [10.4, { m2x: 6.4, m2y: -13, o2: 0.1 }], [11.6, { m1x: 4.6, m1y: 0.8, bust: 6, tete: 26, dos: 10, ep: 1, ra: 1 }], [14, { bust: 5, tete: 24, m1x: 4.4, m1y: 1.4, a1: -150, ep: 0.4, by: 28 }],
  ], { fondu: 0.3, evts: [{ t: CONTACT.ouvreMere.verrou, nom: 'loquet' }, { t: 3.4, nom: 'pas' }, { t: CONTACT.ouvreMere.cede, nom: 'ouvre' }, { t: 5.62, nom: 'pas' }], plus: (t, q) => { q.trem = 0.55 * lisse(1.7, 2.2, t) * (1 - lisse(2.45, 2.55, t)) + 0.5 * lisse(4.5, 5.2, t) * (1 - lisse(5.3, 5.5, t)) + 0.08; } }),
    [[0, 0], [0.5, 0], [1.35, -8], [3, -8], [4.1, -24], [5.24, -24], [5.9, -32], [14, -32]], {
      f1: [-6, [0.98, 1.26, -13], [3.45, 3.78, -20, 2.2], [5.66, 5.94, -30, 2.6]], f2: [-11, [0.56, 0.86, -19], [2.98, 3.34, -29, 2.2], [3.9, 4.16, -32, 1.4], [5.32, 5.62, -42, 2.6]],
    }),
  // Après `etreinte`. La main ne quitte sa nuque que pour aller au loquet.
  desserre_ouvre: cles(6.9, false, [
    [0, { ...tendre, front: 0, frontx: 0, bx: corps({ ...base, ...tendre }, gabarit, 0.5).bassin.u }], [0.8, { tete: 24, cou: -10, t1x: D + 9.4, t1y: 43.2, a1: 120, bust: 14, ep: 0.4 }],
    [1.7, { t1x: D + 3.4, t1y: 41.6, a1: 84, o1: 0.4, cou: 4, tete: 20 }], [2.3, { t1x: D - 1.8, t1y: 36, a1: 58, o1: 0.4, ep: 0 }], [1.6, { touche: 1.5 }], [2.1, { touche: 0 }],
    [1.4, { bx: 4.4, by: 27, f1x: -2.4, f2x: -7, f2y: 0, t2y: 36.4, c2: 1 }], [1.7, { f2y: 1.4 }], [2, { f2x: -10, f2y: 0, f1y: 0 }], [2.35, { f1x: -4.6, f1y: 1.4 }], [2.65, { f1x: -6, f1y: 0 }], [3, { cou: 8 }], ...loquet(0.9),
  ], { fondu: 0.7, evts: [{ t: 4.38, nom: 'loquet' }, { t: 4.65, nom: 'ouvre' }], plus: (t, q) => { q.trem = 0.4 * lisse(3.1, 3.5, t) * (1 - lisse(4.2, 4.4, t)); } }),

  prend_main: cles(2.8, false, [
    [0, { bust: 5, tete: 22, m1x: 7, m1y: -14, t1x: 11, t1y: 28, o1: 0.4 }], [0.9, { c1: 1, t1x: 8.5, t1y: 24.6, a1: 130, o1: 0.8, bust: 14, dos: 12, tete: 38, by: 27.6 }], [1.4, { t1x: 8, t1y: 24.4, a1: 130, o1: 0.8, bust: 14 }],
    [1.9, { t1x: 5, t1y: 23, o1: 0.05, a1: 160, tete: 36 }], [2.8, { bust: 5, dos: 9, by: 28, tete: 30, ep: -1.5 }],
  ]),
  marche_main: { duree: 1.3, boucle: true, vitesse: vitesse(6.6, 0.6, 1.3), jeu: (t, q) => { Object.assign(q, { bust: 5, dos: 9, cou: 12, tete: 18, ep: -1.5, c1: 1, t1x: 5, t1y: 23, a1: 160, o1: 0.05, m2x: 3 + 3 * Math.sin(t / 1.3 * TAU), m2y: -17.4 }); pas(t / 1.3, q, 6.6, 2.4); } },
  marche: { duree: 1.24, boucle: true, vitesse: vitesse(7.6, 0.6, 1.24), jeu: (t, q) => { const f = t / 1.24; Object.assign(q, { bust: 4, dos: 9, tete: 12 + 2 * Math.cos(f * TAU * 2), by: 28.2, m1y: -15.6 }); pas(f, q, 7.6, 2.6); } },
  // Elle ne se laisse pas distancer : une main relève la robe au-dessus des chevilles, l'autre bras balance court.
  marche_vive: { duree: 0.7, boucle: true, vitesse: vitesse(12.2, 0.55, 0.7), fondu: 0.25, jeu: (t, q) => { const f = t / 0.7, s = Math.sin(f * TAU + 0.5); Object.assign(q, { by: 27.1, bust: 9, dos: 8, cou: 6, tete: 10 + 2 * Math.cos(f * TAU * 2), releve: 0.55, m1x: 3.6 - 5 * s, m1y: -14.6 + 0.8 * s, a1: 24, o1: 0.2, m2x: 5.4, m2y: -16.8, a2: 20, o2: 0, k2: 0.6 }); pas(f, q, 12.2, 3.4, { bob: 1.4, appui: 0.55, centre: -0.8 }); } },
  // Elle court, la robe à pleine main. Ce n'est plus lui qu'elle suit.
  court: { duree: 0.58, boucle: true, vitesse: vitesse(11.8, 0.4, 0.58), fondu: 0.25, jeu: (t, q) => { const f = t / 0.58, s = Math.sin(f * TAU + 0.5); Object.assign(q, { by: 26.7, bust: 17, dos: 8, cou: 0, tete: 0, releve: 1, m1x: 3 - 7 * s, m1y: -10.5 - 4.5 * s, k1: 1, a1: 10 + 40 * s, o1: 0.3, m2x: 7.6, m2y: -16, a2: 10, o2: 0, k2: 0.8 }); pas(f, q, 11.8, 5.4, { bob: 1.9, appui: 0.4, centre: -2 }); } },
  // Au bout de `marche` (phase 0, ou une demi-foulée plus loin) : elle passe sur le pied qui vient de se poser, l'autre le rejoint, il se range.
  s_arrete: arrete('f1', 'f2'), s_arrete_autre: arrete('f2', 'f1'),
  // Dix pas derrière, elle attend, son châle serré, et regarde ailleurs. Une fois, elle ose.
  attend_loin: cles(7.4, true, [
    [0, LOIN], [1.8, { ep: 0.5, tete: 16 }], [3, { ep: 0, tf: -1, tete: 19 }], [3.5, { tf: 1, tete: 4, cou: 7, bust: 1.6 }], [4.7, { tf: 1, tete: 6, cou: 7, bust: 1.6 }], [5.3, { tf: -1, tete: 21, cou: 1, bust: 0, ep: 0.8 }], [6.4, { ep: 0.2 }],
  ], { fondu: 0.5 }),
  // La même marche, une main en avant : c'est la porte qui s'écarte devant elle.
  marche_pousse: { duree: 1.24, boucle: true, vitesse: vitesse(7.6, 0.6, 1.24), jeu: (t, q) => { anims.marche!.jeu(t, q); Object.assign(q, { bust: 8, tete: 8, c1: 1, t1x: 15.6, t1y: 31, a1: 6, o1: 0.7 }); } },

  // D'abord les bras contre la chose, puis les mains sur le crâne : le cri la plie en deux.
  hurle: cles(4.4, false, [
    [0, { by: 27.4, bust: 6, m1x: 6, m1y: -6, m2x: 7, m2y: -5 }], [0.26, { by: 26, bust: 18, dos: 18, cou: 16, tete: 30, m1x: 5, m1y: -4, m2x: 6, m2y: -3, bouche: 0, k1: 1, k2: 1 }],
    [0.46, { by: 27.6, bust: -13, dos: -10, cou: -4, tete: -10, bouche: 1, m1x: 13.5, m1y: 4, a1: -30, o1: 1, m2x: 11.5, m2y: 11, a2: -20, o2: 1, bx: -1, f1x: 5, f2x: -6 }, 'choc'],
    [1.5, { bust: -16, tete: -16, bouche: 1, dos: -11, by: 27.4, m1x: 12.5, m2x: 10.5 }], [2, { m1x: 7, m1y: 5, k1: 1, k2: 1 }], [2.4, { bust: 22, dos: 22, cou: 16, tete: 44, by: 26.6, bouche: 0.9, m1x: 5.5, m1y: 6.5, m2x: 6, m2y: 8, a1: -40, a2: -50, o1: 0.6, o2: 0.6, bx: -3 }],
    [3.3, { bust: 24, dos: 22, tete: 46, bouche: 1, by: 26.4, m1x: 5.5, m1y: 6.5, m2x: 6, m2y: 8 }], [4.4, { by: 27.6, bust: -13, dos: -10, cou: -4, tete: -10, bouche: 1, m1x: 13.5, m1y: 4, a1: -30, o1: 1, m2x: 11.5, m2y: 11, a2: -20, o2: 1, bx: -1 }],
  ], { reprise: 0.46, fondu: 0.14, evts: [{ t: 0.44, nom: 'cri' }, { t: 4.38, nom: 'cri' }], plus: (t, q) => { q.trem = 0.9; q.rf = 1.1; } }),

  fuit: { duree: 0.58, boucle: true, vitesse: vitesse(10.5, 0.44, 0.58), fondu: 0.2, jeu: (t, q) => { const f = t / 0.58, s = Math.sin(f * TAU); Object.assign(q, { by: 26.4, bust: 24, dos: 12, cou: 2, tete: 4, bouche: 0.8, m1x: -14 + 3 * s, m1y: -9 - 2 * s, k1: 0.7, a1: 10, o1: 1, m2x: 14 - 2 * s, m2y: 2 + 2 * s, o2: 1, a2: -10, rf: 1.4 }); pas(f, q, 10.5, 5.5, { bob: 1.9, appui: 0.44, centre: -2 }); } },
  // Elle s'arrache : tout le haut du corps est déjà parti quand le premier pied quitte le sol. À `fuit` de prendre la suite, elle est à son allure.
  s_elance: enRoute(cles(0.62, false, [
    [0, { by: 27, bust: -6, dos: 0, tete: 8, bouche: 0.9, m1x: 9, m1y: 2, m2x: 8, m2y: 5, o1: 1, o2: 1, k1: 1 }], [0.2, { by: 23.6, bust: 22, dos: 12, tete: 10, k1: 1 }], [0.4, { by: 25.6, bust: 32, m1x: -6, m1y: -10, m2x: 9, m2y: -2, k1: 0.7 }], [0.62, COURT],
  ], { fondu: 0.2, evts: [{ t: 0.3, nom: 'pas' }] }), [[0, 0], [0.12, 0], [0.38, 5.6], [0.5, 12.2, 'lin'], [0.62, 21.4, 'lin']], { f1: [-5, [0.34, 0.62, 29.9, 4.2]], f2: [5, [0.08, 0.3, 9.6, 2]] }),
  // Un talon loin devant, le corps qui bascule en arrière au-dessus : elle s'arrête sur trois pas.
  freine: enRoute(cles(0.56, false, [
    [0, COURT], [0.18, { by: 24.6, bust: -4, dos: 2, tete: 10, m1x: -6, m1y: -8, m2x: 13, m2y: 4 }], [0.32, { by: 25.4, bust: -9, bouche: 0.4 }], [0.56, { by: 27.4, bust: 6, dos: 8, tete: 12, bouche: 0.2, m1x: 5, m1y: -7, m2x: 8, m2y: -4, o1: 0.8, o2: 0.8, k1: 1 }],
  ], { fondu: 0.2, evts: [{ t: 0.17, nom: 'pas' }] }), [[0, 0, 'lin'], [0.08, 6.4, 'lin'], [0.24, 12.6], [0.56, 14.6]], { f1: [8.5, [0.3, 0.5, 11, 1.8]], f2: [-11.8, [0, 0.17, 19.4, 3.4]] }),
  // Elle ne s'arrête pas : elle s'écroule en courant, et se referme.
  se_terre: enRoute(cles(1.5, false, [
    [0, COURT], [0.2, { by: 22, bust: 34, m1x: 4, m1y: -8, m2x: 12, m2y: -6, k1: 1 }], [0.46, { by: 9, bust: 44, dos: 18, tete: 30, f1a: -30, f2a: -62 }, 'choc'], [0.6, { by: 10, bust: 40 }], [0.9, { ...BOULE, bust: 42 }], [1.5, BOULE],
  ], { fondu: 0.24, evts: [{ t: 0.44, nom: 'genoux' }] }), [[0, 0, 'lin'], [0.1, 8, 'lin'], [0.46, 20], [1.5, 20]], { f1: [-11.8, [0, 0.24, 25, 4]], f2: [8.5, [0.24, 0.46, 11, 2]] }),
  // Tapie. Elle se fait plus petite que ce qu'elle cache. Elle écoute.
  tapie: cles(6.4, true, [
    [0, BOULE], [1.9, { bust: 37, tete: 36, t1y: 22.6, o1: 0.5 }], [2.6, { bust: 36, tete: 14, cou: -4, dos: 12, ra: 0.1 }], [3.9, { bust: 36, tete: 10, cou: -4, ra: 0.1 }], [4.6, { bust: 40, tete: 40, cou: 8, dos: 22, ra: 1.4, t1x: 16.4, t1y: 21.6, a1: 24, o1: 0.2 }],
  ], { fondu: 0.5, plus: (t, q) => { if (t > 4.4) pleure(0.9 * lisse(4.4, 4.8, t) * (1 - lisse(5.8, 6.4, t)), 0.9)(t - 4.4, q); } }),
  // Le verrou. Elle croit que c'est lui. La tête d'abord ; puis une main, vers la porte, plus loin que son bras.
  tend_vers_lui: cles(5.4, false, [
    [0, BOULE], [0.3, { tete: 12, cou: -4, ra: 0 }], [0.6, { bust: 36, tete: 4, dos: 12 }], [1.3, { by: 8, bust: 36, bx: -5, dos: 6, cou: -8, tete: -2, ep: 1, trem: 0.2, ra: 0.6 }], [0.9, { c2: 0 }], [1.2, { c2: 1, t2x: 3, t2y: 9, a2: 90, o2: 0.8 }],
    [0.6, { c1: 1, t1x: 17.6 }], [1.1, { c1: 0, m1x: 7, m1y: 0, a1: -60 }], [1.6, { m1x: 9, m1y: 0, a1: -20, o1: 0.3 }], [2.2, { m1x: 14, m1y: 1, a1: -8, o1: 0.7, bust: 42, tete: -4 }], [2.9, { m1x: 17.4, m1y: 3, a1: -14, o1: 0.9, bust: 50, bx: -5, by: 8.4, dos: 3, cou: -15, tete: -3, ep: -0.6 }], [3.6, { m1x: 16.8, bust: 48, o1: 0.6 }], [4.5, { m1x: 18, m1y: 3.6, bust: 52, bx: -4.6, o1: 1, tete: -5 }], [5.4, { m1x: 17.4, m1y: 3, bust: 50, bx: -5, o1: 0.9, tete: -3 }],
  ], { reprise: 2.9, fondu: 0.44, plus: (t, q) => { const k = lisse(1.8, 2.4, t); plus(q, 'm1x', 0.7 * bruit(t * 9, 3) * k); plus(q, 'm1y', 0.7 * bruit(t * 10, 5) * k); } }),
  // Ce n'était pas lui. La main n'a pas le temps de revenir.
  se_consume: cles(1.2, false, [
    [0, { by: 8.6, bx: -5, bust: 50, dos: 3, cou: -15, tete: -3, c1: 0, m1x: 17.4, m1y: 3, a1: -14, o1: 0.9, c2: 1, t2x: 3, t2y: 9, a2: 90, o2: 0.8, f1x: 5, f2x: -9, f1a: -30, f2a: -62, ep: -0.6 }],
    [0.12, { tete: -34, cou: -30, bust: 53, dos: 4, by: 8.4, bx: -5, bouche: 1, o1: 1, a1: -30, ep: 2.6 }, 'choc'], [0.6, { tete: -36, bust: 51, dos: 3, m1x: 15.4, m1y: 5, a1: -44, bouche: 1 }], [1.2, { tete: -32, bust: 52, m1x: 15, m1y: 4, bouche: 0.7 }],
  ], { fondu: 0.36, plus: (t, q) => { q.trem = 1.2 * lisse(0, 0.1, t); } }),

  // Les genoux lâchent en deux fois. Les paumes glissent sur le bois sans se décoller.
  glisse_au_sol: cles(8.2, false, [
    [0, porte], [0.5, { by: 26.4 }], [1.15, { by: 20, bust: 25, t1y: 25, t2y: 36, f1x: -8, f2x: -14, tete: 24 }, 'choc'], [1.7, { by: 20.3, t1y: 25, t2y: 36, tete: 24, bust: 25 }],
    [2.9, { by: 7.6, bust: 33, dos: 14, cou: 14, tete: 34, t1y: 11, t2y: 22, f1x: -5.5, f2x: -7.5, f1a: -60, f2a: -60, a1: 10, a2: 6 }, 'choc'], [3.3, { by: 7 }], [5, { tete: 40, dos: 17, t2y: 19, t1y: 8.5, o1: 0.3, o2: 0.4 }],
    [5.6, { tete: 40, bust: 33, t2y: 19 }], [6.9, { tete: 44, bust: 34.4, t2y: 17.8 }], [8.2, { tete: 40, bust: 33, t2y: 19 }],
  ], { reprise: 5.6, plus: (t, q) => { if (t > 3) pleure(0.9)(t - 3, q); } }),
};

// ───────────────────────── COUPE ─────────────────────────
const APPUI = CONTACT.appuiMere;
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, lag = ch.ourlet!.pts[1]!.u - c.bassin.u, pt = ch.chale!.pts;
  bras(pl, c, 2, 0);
  // `forme` 1 : à une fenêtre, coupée net à l'appui, APPUI px au-dessus de ses pieds
  if (i.forme === 1) pl.plein([p(c.bassin.u - 4.6, APPUI), p(c.bassin.u + 4.4, APPUI), va(c.taille, p(2.6, 0)), va(c.taille, p(-2.6, 0))]);
  else {
    chaussure(pl, c.ch2, c.pi2, 4.6, c.s2); chaussure(pl, c.ch1, c.pi1, 4.6, c.s1); if (q.releve! > 0.1) { pl.membre(c.ge2, 1.8, c.ch2, 1.1); pl.membre(c.ge1, 1.8, c.ch1, 1.1); }
    // le pli qu'elle tient, de sa main à son genou
    if (q.releve! > 0.1) { const g = c.ge1.u > c.ge2.u ? c.ge1 : c.ge2, m = entre(g, c.po2, q.releve!); pl.plein([m, va(c.bassin, p(3, 4)), va(c.bassin, p(0, -4)), p(g.u + 2, g.v - 2)]); }
    const [ar, av] = robe(pl, c, { hanche: 4.3, genou: 3.4, ourlet: 7.4 - 1.4 * q.releve!, sol: 2 + 2 * q.releve!, tombe: 0.9 - 0.2 * q.releve! }, lag);
    if (i.forme !== 2) pl.galon(p(ar.u + 1, ar.v + 3), p(av.u - 1, av.v + 3));
  }
  if (q.drap! > 0.02) drap(pl, linge(c, q), ch.drap!.pts, q.drap!, i.t);
  buste(pl, c, { hanche: i.forme === 1 ? 2.4 : 3.8, taille: 2.4, poitrine: 3.6, dos: 2.6, epaule: 2.6 });
  pl.membre(dans(c.nuque, c.aBuste, 0, -1), 1.6, entre(c.nuque, c.crane, 0.7), 1.2);
  if (q.enfant! > 0.5) petit(pl, c);
  tete(pl, c, q.bouche!, ch);
  // châle : posé sur les épaules, pointe et franges dans le dos
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb);
  pl.doux([n(1.6, 0.3), n(-1.8, 0.7), n(-3.8, -2.4), pt[1]!, pt[2]!, dans(c.taille, c.aBuste, -1.4, 1.5, c.tb), n(1.6, -5.4), n(3.6, -3.4)]);
  pl.galon(n(-2.2, -3.4), dans(pt[2]!, 0, 1.6, 2.4));
  for (const k of [0.3, 0.65, 1]) { const f = entre(pt[1]!, pt[2]!, k); pl.trait(f, p(f.u - 0.7, f.v - 2)); }
  pl.ligne(ch.noeud!.pts);
  bras(pl, c, 1, 90);
  const main = entre(c.po1, c.po2, 0.5), libre = p(q.jx!, q.jy!);
  if (q.bol! > 0.5) { const b = entre(dans(main, 0, 4.4, 0.6), libre, q.jl!); pl.plein([p(b.u - 3.8, b.v + 0.6), p(b.u + 3.8, b.v + 0.6), p(b.u + 2.2, b.v - 2.8), p(b.u - 2.2, b.v - 2.8)]); }
  if (q.balle! > 0.5) { const b = entre(auBout(c), libre, q.jl!); pl.rond(b, CONTACT.balle, 90); pl.ajour(b); }
  if (q.lampe! > 0.5) lampeHuile(pl, enMain(c), 1, i.t);
}
/** la balle, au creux de ses doigts : elle prolonge le poing, où qu'il aille */
const auBout = (c: Corps): P => va(c.po1, dir(c.am1), 3.1);
/** la coupe repose sur ses doigts */
const enMain = (c: Corps): P => va(c.po1, p(1.4, 0.8));
function bras(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2;
  pl.membre(e, 1.9, k, 1.6); pl.membre(k, 1.45, m, 0.95, l); pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 1, l);
}
function tete(pl: Plume, c: Corps, m: number, ch: Instant['c']) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), b = surTete(c, ch.chignon!.pts)[1]!;
  pl.rond(b, 2.4); pl.membre(h(-1.6, 1), 2, b, 1.3);
  pl.plein([h(0.8, 4.4), h(2.6, 3.6), h(3.4, 2), h(3.2, 0.6), h(4.8, -0.9), h(3.7, -1.3), h(3.8, -2 + m * 0.5), h(2.4 - m * 1.2, -2.1 - m * 0.6), h(3.5 - m * 0.3, -2.6 - 2.4 * m), h(2.9 - m * 0.7, -4 - 2.2 * m), h(0.9 - m * 0.6, -3.4 - m * 1.6), h(-1.4, -2.6), h(-3.2, -0.8), h(-3.6, 1.4), h(-2.8, 3.3), h(-1, 4.4)]);
  pl.ligne(surTete(c, ch.nuque!.pts));
}
/** entre ses mains, ou déjà parti (`jl`) */
const linge = (c: Corps, q: PuppetPose): P => entre(entre(c.po1, c.po2, 0.5), p(q.jx!, q.jy!), q.jl!);
/** Le drap contaminé, tenu par un coin : il pend, il se consume par le bas. */
function drap(pl: Plume, o: P, pts: P[], k: number, t: number) {
  const n = Math.max(1, k * (pts.length - 1)), g: P[] = [], d: P[] = [];
  for (let i = 0; i <= Math.ceil(n); i++) { const f = Math.min(i, n), a = pts[Math.floor(f)]!, b = pts[Math.min(pts.length - 1, Math.floor(f) + 1)]!, m = entre(a, b, f % 1), l = 1 + f * 1.25; g.push(p(m.u - l, m.v)); d.push(p(m.u + l * 0.9, m.v)); }
  const bas = g[g.length - 1]!, bd = d[d.length - 1]!, dents: P[] = [];
  if (k < 0.97) for (let i = 1; i < 6; i++) { const m = entre(bd, bas, i / 6); dents.push(p(m.u, m.v + (i & 1 ? 2.2 : -0.6) + bruit(t * 6, i) * 1.2)); }
  pl.plein([va(o, { u: 0, v: 0.6 }), ...d, ...dents, ...g.reverse()], 150); // devant la robe, sans ce fil, on ne le voit plus
}
/** L'enfant endormi contre son épaule : une tête ronde, un manteau, deux pieds qui pendent. */
function petit(pl: Plume, c: Corps) {
  const s = c.tb, t = dans(c.nuque, c.aBuste, 8.4, -2.4, s), b = p(c.bassin.u + 8.4 * s, c.bassin.v + 4.4), e = dans(t, c.aBuste, 1.4, -5.6, s);
  pl.plein(enveloppe([[e, 2.6], [b, 3.9]]), 110); pl.membre(p(b.u + 1.5 * s, b.v - 1.5), 1.5, p(b.u + 4.6 * s, b.v - 6.5), 1.1, 110); pl.membre(p(b.u + 4.6 * s, b.v - 7), 1, p(b.u + 6.6 * s, b.v - 7.2), 0.8);
  pl.plein(cercle(t, 3.9), 160); pl.trait(va(t, { u: 1.5 * s, v: 3 }), va(t, { u: 2.6 * s, v: 5 }));
}

export const mere = humain({
  hauteur: 56, base, anims, gabarit, encre: 1,
  liens: {
    ourlet: { n: 1, l: 20, a: 180, suit: 0, hz: 1.7, z: 0.42 }, chignon: { n: 1, l: 5.2, a: 0, suit: 1, hz: 3.2, z: 0.35 },
    nuque: { n: 3, l: 2.1, a: 0, suit: 0.3, hz: 2.2, z: 0.3, poids: 0.3 },
    chale: { n: 2, l: 6, a: -166, suit: 0.55, hz: 2, z: 0.38, poids: 0.6 }, noeud: { n: 2, l: 3.4, a: -158, suit: 0.4, hz: 2.2, z: 0.35 },
    drap: { n: 5, l: 4.4, a: 180, suit: 0, hz: 1.8, z: 0.3 },
  },
  attaches: (c, i) => {
    return {
      ourlet: { o: c.bassin }, chignon: { o: c.crane, parent: c.hoche, a: -74 }, nuque: { o: dans(c.crane, c.hoche, -3, -0.6), parent: c.hoche, a: -164 },
      chale: { o: dans(c.nuque, c.aBuste, -4, -2.6, c.tb), parent: c.aBuste }, noeud: { o: dans(c.taille, c.aBuste, -2.8, 0, c.tb), parent: c.aBassin }, drap: { o: linge(c, i.q) },
    };
  },
  points: c => ({ main: c.po1, bout: auBout(c) }),
  viser(q, cible, k) {
    // la main cherche la joue de la petite ombre (repère de la pose : une joue à (18, 26))
    const f = k * (q.c1 ?? 0) * (q.front ? 0 : 1) * lisse(20, 14, q.by!); plus(q, 't1x', (cible.u - 19) * f); plus(q, 't1y', (cible.v - 25) * f);
  },
  preparer(q, i) {
    // `forme` 2 : couchée au sol, une ombre s'étire sans s'élargir ; le bras s'écarte, ou les deux qui se tiennent n'en font qu'une
    if (i.forme === 2) plus(q, 't1x', 4 * q.c1!); tenir(q, i);
  },
  volte: { cotes: ['jx', 'tabx'], tete: ['chignon', 'nuque'], crane: 3.5 },
  oeil: c => [dans(c.crane, c.aTete, 2, 0.6, c.tf)],
  flamme: (c, i) => i.q.lampe! > 0.5 ? { o: va(enMain(c), p(0, 5)), v: 1 } : null,
  dessiner,
  meuble: (pl, c, { q }) => { if (q.tabouret! > 1.5) tabouret(pl, q.tabx!, 12.8); else if (q.tabouret! > 0.5) tabouret(pl, c.bassin.u - 0.5, c.bassin.v - 3.6); },
});
