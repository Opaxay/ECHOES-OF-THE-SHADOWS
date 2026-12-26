/**
 * L'ACTEUR. Tout en fraise, en plume et en jarret tendu. Il ne marche jamais : il entre en scène.
 * Quoi qu'on lui prenne, il salue quand même.
 *
 * `forme` : la somme des morceaux qu'on lui a PRIS (0 : entier). 1 la tête · 2 le bras de devant · 4 la cape · 8 la canne. À 15, il ne reste que le chapeau : il tombe, et c'est de là, par terre, qu'il salue encore.
 * On change `forme` à l'instant où l'objet part ou revient, puis on joue `se_tate` ou `retrouve` : le geste choisit lui-même le bon morceau.
 * `s_etonne` se tourne tout seul vers `lookAt`, des deux côtés. 'plonge' : le chapeau est au plus bas.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, TAU, type Anim } from './pose';
import type { Plume } from './plume';
import { buste, humain } from './humain';
import { angle, dans, dir, entre, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant, Personnage } from './personnage';

const TETE = 1, BRAS = 2, CAPE = 4, CANNE = 8, TOUT = 15, LONG = 45;
const gabarit: Gabarit = { cuisse: 13.4, tibia: 13.2, reins: 6.4, buste: 10.4, cou: 4.6, crane: 4.6, bras: 9.6, avant: 9.4, carrure: 1.1 };
/** Une hanche, une main, un menton. */
const POSE: PuppetPose = { by: 27, bx: -1.4, bust: -5, dos: 1, cou: 6, tete: -9, f1x: 6.6, f1a: 0, f1y: 0, f2x: -3.4, f2a: 0, f2y: 0, g1: 0.4, g2: 0.4, m1x: -1.6, m1y: -13.6, k1: 1, o1: 0, ep: 0 };
const base: PuppetPose = {
  ...REPOS, ...POSE, rf: 0.24, ra: 1.3, m2x: -1, m2y: -13.4, o2: 0, c2: 1, t2x: 11.6, t2y: 29, a2: 60,
  // chapeau : 0 sur la tête, 1 en main, cha son inclinaison alors ; droit : 1 il l'a redressé sur la fraise
  ch: 0, cha: 0, droit: 0,
  // canne : son pied quand elle est plantée ; kl 1 elle est libre dans la main et pointe vers ka ; ap : c'est sur elle qu'il s'appuie, sinon la main va à la hanche
  kx: 13.6, ky: 0, kl: 0, ka: 180, ap: 1,
  // joue : ce que fait le bras de devant compte ; s'il manque, l'autre le remplace. pose_c : la canne, elle, reste plantée
  joue: 0, plante: 0, rempl: 0,
  // jet : la manche vide jetée sur l'épaule ; pan : la cape ramenée devant ; vise : la main va vers lookAt ; vers : tout le corps se tourne vers lookAt
  jet: 0, pan: 0, vise: 0, vers: 0, cap: 1,
};
const { cles } = atelier(base);

// ───────────────────────── JEU ─────────────────────────
/** Le jarret tendu, l'autre plié, la plume sur les planches. */
const REVERENCE: PuppetPose = { by: 21.4, bx: -4.6, bust: 38, dos: 14, cou: 8, tete: 46, f1x: 11.4, f1a: 10, f2x: -5.4, g1: 0, g2: 1, m1x: 12.4, m1y: -13.4, k1: 0.5, cha: 148, ch: 1, ka: 118 };
const saluer = (bas: number): Anim => {
  const R: PuppetPose = { ...REVERENCE, by: 21.4 - 3.4 * bas, bust: 38 + 10 * bas, dos: 14 + 6 * bas, tete: 46 + 22 * bas }, f = 1 + 0.5 * bas, FIN: PuppetPose = { ...R, m1x: 3.4, m1y: -15.2, k1: 0.7, cha: 184, ka: 150 };
  return cles(6.4 * f, false, [
    [0, { joue: 1, ch: 0 }], [0.35, { bust: -8, by: 27.4, m1x: 2, m1y: -8, o1: 0.3 }], [0.85, { m1x: 7.4, m1y: 9.4, k1: 0.7, tete: -12, ch: 0, o1: 0, ka: 60 }], [0.95, { ch: 0, cha: -9 }], [1.12, { ch: 1 }],
    // il monte, il s'ouvre, tout le monde le voit
    [1.5 * f, { m1x: 10.4, m1y: 15, k1: 0.3, cha: 24, bust: -13, dos: -4, tete: -20, by: 28.2, f1x: 6.6, ka: 10 }], [1.75 * f, { m1x: 11.4, m1y: 14.6, cha: 34, ka: 6 }],
    // et tout redescend en un seul arc
    [2.15 * f, { m1x: 18.4, m1y: 1, k1: 0.2, cha: 84, bust: 4, tete: 4, f1x: 11.4, f1y: 1.2, f1a: 14, by: 26, ka: 64 }], [2.3 * f, { f1y: 0 }], [2.75 * f, { ...R }], [3.1 * f, { m1x: 5, m1y: -15.4, k1: 0.7, cha: 176, ka: 146 }],
    // il guette, le menton le premier. Est-ce qu'on applaudit ?
    [3.9 * f, FIN], [4.5 * f, { tete: bas ? 60 : 16 }], [5.2 * f, { tete: bas ? 64 : 22, bust: R.bust! - 2 }], [6.4 * f, { ...FIN, cha: 182, tete: bas ? 66 : 18 }],
  ], { reprise: 3.9 * f, fondu: 0.45, evts: [{ t: 1.02, nom: 'chapeau' }, { t: 2 * f, nom: 'cape' }, { t: 2.75 * f, nom: 'plonge' }] });
};

const anims: Record<string, Anim> = {
  // Il change de jambe d'appui comme on change de rôle.
  pose: cles(9, true, [
    [0, POSE], [2.6, { tete: -13, bust: -6 }], [3.6, { bx: -1.4, tete: -11 }], [4.3, { bx: 0.6, by: 26.6, bust: -2, f1a: 0 }], [4.6, { f1a: 0, f1x: 6.6, f1y: 0 }], [4.9, { f1x: 7.8, f1y: 0.8, f1a: 12 }], [5.2, { f1y: 0, f1a: 0 }], [5.4, { bx: -0.6, by: 27.2, bust: -7, tete: -4 }], [7.2, { tete: -15, f1x: 7.8 }], [8.3, { f1x: 6.6, bx: -1.2 }],
  ], { fondu: 0.7 }),
  // On le fait attendre. Il regarde ses ongles, il lisse sa barbiche, son pied dit le reste.
  attend: cles(9, true, [
    [0, { ...POSE, joue: 1, plante: 1 }], [0.8, { m1x: 2, m1y: -10 }], [1.5, { m1x: 9.4, m1y: -1.4, k1: 0.9, o1: 0.5, tete: 18 }], [3, { m1x: 9.8, m1y: -0.8, tete: 21 }], [3.6, { m1x: 7.8, m1y: 5.6, k1: 1, o1: 0.2, tete: -6 }], [4, { m1x: 9.6, m1y: 6.6 }], [4.4, { m1x: 7.8, m1y: 5.4 }], [4.9, { m1x: 10.6, m1y: 7.4, tete: -12 }], [5.8, { m1x: 1, m1y: -10 }], [6.6, { m1x: -1.6, m1y: -13.6, o1: 0, tete: -4 }],
    [7.4, { bust: -8, ep: 1.6, tete: -14 }], [8.3, { bust: -3, ep: -0.6, tete: -5 }],
  ], { fondu: 0.6, evts: [0.4, 0.8, 1.2, 6.8, 7.2].map(t => ({ t, nom: 'tape' })), plus: (t, q) => { const k = lisse(0.1, 0.3, t) * (1 - lisse(1.3, 1.5, t)) + lisse(6.5, 6.7, t) * (1 - lisse(7.3, 7.5, t)); q.f1a = -k * 13 * Math.max(0, Math.sin((t - 0.1) / 0.4 * TAU)); } }),
  salue: saluer(0), salue_bas: saluer(1),
  // Sans tête, on salue au jugé : trop bas, un pas de travers, et un public qui n'est peut-être pas là.
  salue_aveugle: cles(7.4, false, [
    [0, { joue: 1, ch: 0 }], [0.5, { bust: -7, m1x: 6, m1y: 2, o1: 0.4 }], [0.95, { m1x: 4.6, m1y: 7.6, o1: 0, ch: 0, ka: 60 }], [1.05, { ch: 0, cha: 8 }], [1.22, { ch: 1 }], [1.8, { m1x: 9.4, m1y: 14.4, k1: 0.3, cha: 30, bust: -14, dos: -3, by: 28, ka: 10 }],
    [2.3, { m1x: 18, m1y: 0, k1: 0.2, cha: 88, bust: 8, f1x: 11, by: 25.6, ka: 64 }], [2.85, { ...REVERENCE, bust: 52, bx: -1 }], [3.15, { bust: 57, bx: 1.6, f2a: -30, m1x: 9, m1y: -14 }],
    [3.5, { bx: -5, bust: 34, f2a: 0, f1x: 11.4, by: 21.8, cha: 176, ka: 146 }], [3.9, { bx: -3.6, bust: 41 }], [4.4, { ...REVERENCE, m1x: 4, m1y: -15.2, k1: 0.7, cha: 182, ka: 150 }], [5.4, { bust: 36, dos: 10 }], [6.2, { bust: 39, dos: 16 }], [7.4, { ...REVERENCE, m1x: 4, m1y: -15.2, k1: 0.7, cha: 182, ka: 150 }],
  ], { reprise: 4.4, fondu: 0.45, evts: [{ t: 1.12, nom: 'chapeau' }, { t: 2.2, nom: 'cape' }, { t: 2.85, nom: 'plonge' }, { t: 3.2, nom: 'pas' }] }),

  // La main monte vers la joue. Il n'y a plus de joue.
  se_tate_tete: cles(9, false, [
    [0, { ...POSE, joue: 1, plante: 1 }], [0.16, { by: 25.6, ep: 1.8, bust: -1 }], [0.6, { by: 27.2, ep: 0.6, bust: -4 }], [1, { m1x: 3, m1y: -9 }], [1.6, { m1x: 9.4, m1y: 9, k1: 0.8, o1: 0.7 }], [2, { m1x: 9, m1y: 9.4 }],
    // elle passe à travers, revient, repasse
    [2.5, { m1x: 1.6, m1y: 11, o1: 0.8 }], [2.9, { m1x: 8.6, m1y: 11.4 }], [3.25, { m1x: 0.4, m1y: 12.4 }], [3.6, { m1x: 5, m1y: 14.6 }],
    // plus bas : le chapeau est tombé sur la fraise. Il le tapote. C'est donc bien ça.
    [4.1, { m1x: 3.6, m1y: 9.8, o1: 0.5 }], [4.25, { m1y: 7.8 }], [4.4, { m1y: 9.6 }], [4.6, { m1y: 7.6 }], [4.9, { m1y: 8.6, bust: -4, dos: 1 }],
    // un coup d'oeil par terre, la main en visière au-dessus de rien
    [5.7, { bust: 30, dos: 14, by: 25, m1x: 9.4, m1y: 9.6, o1: 0.1 }], [6.3, { bust: 26, bx: -2.6 }], [6.8, { bust: 33, bx: -0.4 }],
    // il remet le chapeau droit, et le menton qu'il n'a plus
    [7.6, { bust: -4, dos: 1, by: 27, m1x: 5, m1y: 8, o1: 0.2, droit: 0 }], [7.9, { m1y: 7, droit: 1 }], [8.3, { m1x: 3, m1y: -4, ep: 1.2, bust: -9 }], [9, { ...POSE, joue: 1, plante: 1, droit: 1 }],
  ], { fondu: 0.16, evts: [{ t: 4.25, nom: 'tapote' }, { t: 4.6, nom: 'tapote' }, { t: 7.9, nom: 'chapeau' }] }),
  // Il salue du bras, par habitude. Rien ne part. Il recommence, l'épaule plus haut.
  se_tate_bras: cles(9, false, [
    [0, POSE], [0.16, { by: 25.8, bust: -9 }], [0.6, { by: 27, bust: -5 }], [1.1, { ep: 2.4, bust: -10, tete: -14 }], [1.4, { ep: -0.6, bust: 0 }], [1.8, { ep: 0, tete: -6 }], [2.2, { ep: 3.2, bust: -14, tete: -18, by: 28 }], [2.55, { ep: -1, bust: 3, by: 26.4 }],
    // il regarde. Il soulève du bout des doigts. Ça retombe.
    [3.1, { tete: 38, cou: 14, ep: 0, bust: -3, by: 27 }], [3.6, { ap: 1, t2x: 11.6, t2y: 29 }], [4.4, { t2x: 5.6, t2y: 35, a2: -40, o2: 0.4, ap: 0 }], [4.7, { t2x: 3.6, t2y: 31.6 }], [4.85, { t2x: 7, t2y: 33 }], [5.2, { t2x: 3.4, t2y: 31, tete: 34 }],
    // puisque c'est comme ça : par-dessus l'épaule, comme une écharpe
    [5.5, { t2x: 4, t2y: 26, o2: 0, jet: 0 }], [6, { t2x: 7, t2y: 42, jet: 0.7, tete: 0, bust: -8 }], [6.3, { t2x: 2.6, t2y: 45, jet: 1, tete: -16 }], [6.8, { t2x: 8, t2y: 38 }], [7.6, { t2x: 11.6, t2y: 29, a2: 60, ap: 1, o2: 0, cou: 6, tete: -14 }], [9, { ...POSE, jet: 1, ap: 1, t2x: 11.6, t2y: 29, a2: 60, o2: 0 }],
  ], { fondu: 0.16, evts: [{ t: 6, nom: 'cape' }] }),
  // Il a froid avant de comprendre pourquoi. Puis il ramène sur lui une cape qui n'y est plus.
  se_tate_cape: cles(9, false, [
    [0, { ...POSE, joue: 1, plante: 1, trem: 0 }], [0.2, { ep: 2.6, by: 25.6, bust: 4, dos: 8, trem: 0.9 }], [1.2, { ep: 2, trem: 0.7, tete: 6 }],
    [1.7, { m1x: -8.6, m1y: -9, k1: 1, o1: 0.5, trem: 0.2, bust: -4, dos: 2, by: 27 }], [2.1, { m1x: -8.4, m1y: -9.6, o1: 0 }], [2.6, { m1x: 13, m1y: -1, k1: 0.5, bust: 2 }], [2.9, { m1x: 13.6, m1y: -2, tete: 8 }], [3.4, { m1x: 12, m1y: -3, o1: 0.7, tete: 22, tf: 1 }],
    // par-dessus une épaule, puis l'autre
    [3.9, { tf: -1, tete: 14, m1x: 4, m1y: -9 }], [4.7, { tf: -1, tete: 24 }], [5.1, { tf: 1, tete: 10 }],
    [5.7, { m1x: 5.4, m1y: -5, k1: 1, o1: 0.2, bust: 5, dos: 10, ep: 2.4, trem: 0.8 }], [6, { m1x: 5.8, m1y: -3 }], [6.3, { m1x: 5.2, m1y: -6.4 }], [6.6, { m1x: 5.8, m1y: -3.4 }], [7, { m1x: 5.4, m1y: -5, trem: 0.5, ep: 2 }],
    [7.7, { bust: -10, dos: 0, ep: 0, trem: 0.1, tete: -18, m1x: 1, m1y: -11 }], [9, { ...POSE, joue: 1, plante: 1, trem: 0.12, tf: 1, tete: -14 }],
  ], { fondu: 0.16 }),
  // Tout son poids était dessus.
  se_tate_canne: cles(9, false, [
    [0, { ...POSE, joue: 1, plante: 1, ap: 0, c2: 0, m2x: 12, m2y: -13 }], [0.42, { bx: 5, by: 25, bust: 24, dos: 8, tete: 12, f2x: -5, f2y: 2.4, f2a: -34, m2x: 14, m2y: -10, m1x: -9, m1y: 4, k1: 0.4, o1: 0.8, o2: 0.8 }], [0.62, { f2x: -3, f2y: 6 }],
    [0.95, { bx: 2, bust: -14, tete: -20, f2x: -4, f2y: 0, f2a: 0, m1x: 10, m1y: 8, m2x: -9, m2y: 3, k2: 1 }], [1.3, { bx: -3.6, bust: 8, m1x: -6, m1y: 0, m2x: 12, m2y: 3 }], [1.7, { bx: -1.4, by: 27, bust: -4, dos: 1, tete: -6, m1x: -2, m1y: -13, m2x: 6, m2y: -11 }],
    // la main se referme. Encore. Non.
    [2.3, { m2x: 10.4, m2y: -5, k2: 0.9, o2: 0.9, tete: 20, cou: 10 }], [2.8, { o2: 0 }], [3.2, { o2: 0.9 }], [3.6, { o2: 0 }], [4, { o2: 0.7, tete: 16 }],
    // alors il s'accoude à l'air. Doucement. Et ça tient.
    [4.8, { m2x: 6.6, m2y: -3, k2: 0.2, o2: 0.1, bx: -1, tete: 6, bust: -3 }], [5.4, { f1x: 6.6, f2x: -4, f2y: 0 }], [5.8, { bx: 1.6, bust: 6, by: 26, m2x: 9.4, m2y: -1.6, f1x: 3.4, f2x: -5 }], [6.1, { bx: 2.2, by: 25.6 }], [6.3, { bx: 1.6, by: 26 }], [6.9, { f2x: -5, f2y: 0, f2a: 0 }], [7, { tete: -12, cou: 6 }], [7.3, { f2y: 2.4 }], [7.6, { f2x: 6.8, f2y: 0 }],
    [9, { ...POSE, bx: 1.6, by: 26, bust: 5, tete: -14, m2x: 9.4, m2y: -1.6, k2: 0.2, o2: 0.1, f1x: 3.4, f2x: 6.8, f2a: -30, c2: 0, ap: 0, joue: 1, plante: 1 }],
  ], { fondu: 0.2, evts: [{ t: 0.95, nom: 'pas' }] }),

  // Une joue, l'autre, le nez. Tout y est. Un petit coup sur le chapeau.
  retrouve_tete: cles(5, false, [
    [0, { ...POSE, joue: 1, plante: 1 }], [0.14, { by: 26, tete: 6 }], [0.6, { m1x: 5.4, m1y: 6.4, k1: 1, o1: 0.7, tete: -2 }], [1, { m1x: 6.6, m1y: 5.4, tete: -8 }], [1.3, { m1x: 4.6, m1y: 6.6, tete: 4 }], [1.7, { m1x: 8, m1y: 8, o1: 0.2, tete: -12 }], [2, { tf: 1 }], [2.4, { tf: -1, tete: -4 }], [2.9, { tf: 1, tete: -10 }],
    [3.2, { m1x: 5.6, m1y: 16, k1: 0.6, o1: 0.4 }], [3.4, { m1y: 14.4, tete: -4, by: 26.6 }], [3.6, { m1y: 16 }], [4.2, { m1x: 2, m1y: -8, by: 27.2 }], [5, { ...POSE, joue: 1, plante: 1, tf: 1 }],
  ], { fondu: 0.16, evts: [{ t: 3.4, nom: 'tapote' }] }),
  // Un doigt après l'autre, puis un grand moulinet pour rien.
  retrouve_bras: cles(5, false, [
    [0, { ...POSE, m1x: 1.5, m1y: -18 }], [0.5, { m1x: 10, m1y: -1, k1: 0.9, o1: 0, tete: 18 }], [0.9, { o1: 1 }], [1.2, { o1: 0 }], [1.5, { o1: 1, tete: 14 }], [1.9, { m1x: 11, m1y: 6, o1: 0.7, tete: -8 }], [2.3, { m1x: 9, m1y: 16, k1: 0.2, bust: -10, tete: -18 }], [2.6, { m1x: 18, m1y: 4 }], [2.9, { m1x: 8, m1y: -14 }], [3.2, { m1x: -9, m1y: -9 }],
    [3.6, { m1x: 5, m1y: 10, k1: 0.6 }], [3.9, { m1x: 9, m1y: 6, o1: 0.4 }], [4.3, { m1x: 2, m1y: -8 }], [5, POSE],
  ], { fondu: 0.16 }),
  // Un tour complet sur lui-même, exprès pour la voir voler.
  retrouve_cape: cles(4.4, false, [
    [0, { ...POSE, joue: 1, plante: 1, pan: 0 }], [0.5, { m1x: -9, m1y: -7, o1: 0.3, bust: 2 }], [0.75, { o1: 0, m1x: -9, m1y: -7.6, cap: 1, by: 26 }], [1.3, { cap: -1, by: 28.4, m1x: 12, m1y: 4, k1: 0.4, bust: -8 }], [1.85, { cap: 1, by: 26.4 }], [2.1, { by: 27, m1x: 13, m1y: 1, pan: 1 }], [2.7, { m1x: 8, m1y: -3, tete: -20, bust: -9 }], [3.4, { pan: 0.6, m1x: 3, m1y: -9 }], [4.4, { ...POSE, joue: 1, plante: 1, pan: 0, cap: 1 }],
  ], { fondu: 0.16, evts: [{ t: 0.8, nom: 'cape' }] }),
  // Il la fait sauter dans sa main, deux coups par terre, et il pèse dessus. Elle tient.
  retrouve_canne: cles(4.6, false, [
    [0, { ...POSE, ap: 1 }], [0.5, { t2x: 12, t2y: 34, ky: 5 }], [0.8, { t2y: 29, ky: 0 }, 'choc'], [1.1, { t2y: 33.4, ky: 4.4 }], [1.35, { t2y: 29, ky: 0 }, 'choc'], [1.9, { bx: -1.4, bust: -5 }], [2.5, { bx: 3, bust: 6, tete: -2, by: 26 }], [2.8, { by: 25.6 }], [3.1, { by: 26.2 }], [3.7, { bx: -1.6, bust: -8, tete: -16, by: 27.2 }], [4.6, { ...POSE, t2x: 11.6, t2y: 29, ky: 0 }],
  ], { fondu: 0.16, evts: [{ t: 0.8, nom: 'canne' }, { t: 1.35, nom: 'canne' }] }),

  // Deux lui. Il se penche, l'autre aussi. Il lève un doigt. Évidemment. Il en est très flatté.
  s_etonne: cles(10, false, [
    [0, { ...POSE, joue: 1, vers: 1 }], [0.18, { bx: -4.4, by: 26, bust: -14, tete: -10, m1x: 6, m1y: -2, o1: 1, ep: 2 }, 'choc'], [1.2, { bx: -4, bust: -11, ep: 1.4, dos: 1, cou: 6 }], [2, { bx: 1, bust: 16, dos: 8, cou: 14, tete: 4, m1x: 2, m1y: -11, o1: 0.3, ep: 0, by: 26.4 }], [2.7, { tete: -10, bx: 1.8 }], [3.2, { bx: 0.4, bust: 12, vise: 0 }],
    [3.8, { bust: 0, dos: 2, cou: 6, m1x: 11, m1y: 7, k1: 0.7, o1: 0.7, bx: -1.4, by: 27, tete: -4, vise: 0.35 }], [4.2, { m1x: 8.6, m1y: 8 }], [4.6, { m1x: 12, m1y: 7.4 }], [5, { m1x: 8.6, m1y: 8 }], [5.4, { m1x: 11, m1y: 7, vise: 0.35 }], [5.9, { m1x: 11, m1y: 6.8, tete: 0, vise: 0 }],
    // il lisse sa barbiche : celui d'en face est vraiment très bien
    [6.6, { m1x: 7.4, m1y: 5.6, k1: 1, o1: 0.2, tete: -12, bust: -6 }], [7, { m1x: 10, m1y: 7, tete: -15 }], [7.7, { m1x: 2, m1y: -9 }], [8.4, { ...POSE, joue: 1, bust: -8, tete: -16 }], [10, { ...POSE, joue: 1, vers: 1, tete: -12 }],
  ], { fondu: 0.2, evts: [{ t: 0.1, nom: 'sursaut' }] }),
  // « Et voici... » La main s'ouvre vers ce qu'il montre, et c'est lui qu'on regarde.
  montre: cles(5, false, [
    [0, { joue: 1 }], [0.5, { m1x: 1, m1y: -7, bust: 2, by: 26, o1: 0.2, vise: 0 }], [0.7, { f1x: 6.6, f1y: 0 }], [0.9, { f1y: 1.4 }], [1.1, { m1x: 17, m1y: 4, k1: 0.35, o1: 0.7, bust: 4, bx: 0.6, by: 27.4, f1x: 9, f1y: 0, tete: -6, vise: 1, ka: 70 }], [3, { m1x: 17.4, m1y: 5, tete: -12 }], [5, { m1x: 17, m1y: 4, k1: 0.35, o1: 0.7, bust: 4, bx: 0.6, by: 27.4, tete: -7, vise: 1, joue: 1, ka: 70 }],
  ], { reprise: 1.1, fondu: 0.4 }),
};
// demandés tels quels par les lieux ; `variante` les remplace par celui du morceau en cause
anims.se_tate = anims.se_tate_tete!; anims.retrouve = anims.retrouve_tete!;
const NOMS: readonly [number, string][] = [[TETE, 'tete'], [BRAS, 'bras'], [CAPE, 'cape'], [CANNE, 'canne']];

/** 0 il l'a, 1 il ne l'a plus ; en `d` secondes, pour que le reste du corps ait le temps de s'y faire */
const perdu = (i: Instant, bits: number, d = 0.5) => { const de = ((i.avant ?? 0) & bits) === bits ? 1 : 0, a = ((i.forme ?? 0) & bits) === bits ? 1 : 0; return de === a ? a : mel(de, a, lisse(0, d, i.depuis ?? 9)); };
const a = (i: Instant, bit: number) => !((i.forme ?? 0) & bit);

// ───────────────────────── COUPE ─────────────────────────
/** Plus rien dessous : un instant encore où il était, puis il tombe. 0 en l'air .. 1 sur les planches */
const parterre = (i: Instant) => { const seul = i.forme === TOUT, avant = i.avant === TOUT, t = i.depuis ?? 9; return seul ? (avant ? 1 : borne((t - 0.7) / 0.75) ** 2) : avant ? 1 - lisse(0, 0.5, t) : 0; };
/** le chapeau : sur la tête, tombé sur la fraise, dans la main ; ou tout seul, par terre */
function coiffe(c: Corps, i: Instant): { o: P; a: number; s: number } {
  const q = i.q, k = perdu(i, TETE, 0.34) * (1 - perdu(i, TOUT, 0.8)), h = borne(q.ch!), sur = dans(c.crane, c.aTete, -0.4, 3.4, c.tf), fr = dans(c.nuque, c.aBuste, 1.4 - q.droit!, 3, c.tb);
  const main = dans(entre(c.po1, c.po2, q.rempl!), q.cha!, -5.6, -1.2);
  const o = entre(entre(sur, fr, k * k), main, h), an = mel(mel(c.aTete, c.aBuste + 17 * (1 - q.droit!), k), q.cha!, h), s = mel(c.tf, 1, Math.max(h, k)), g = parterre(i); if (!g) return { o, a: an, s };
  // il se balance en tombant, rebondit une fois ; et quand l'autre saluerait, il se soulève tout seul
  const t = i.depuis ?? 9, seul = i.forme === TOUT, bond = seul && t > 1.45 && t < 3 ? 3 * Math.abs(Math.sin((t - 1.45) * 8)) * Math.exp((1.45 - t) * 4) : 0, leve = 0.5 * h * Math.max(0, q.m1y!) + bond, air = seul ? Math.sin(g * Math.PI) : 0;
  return { o: entre(o, p(2 + 5 * air, 1.6 + leve), g), a: mel(an, 3 * leve - 24 * air, g), s: mel(s, 1, g) };
}
const canne = (c: Corps, i: Instant) => { const q = i.q, pied = p(q.kx!, q.ky!), an = mel(angle(c.po2, pied), q.ka!, borne(q.kl!)), h = mel(Math.min(LONG - 4, Math.hypot(c.po2.u - pied.u, c.po2.v - pied.v)), LONG - 14, borne(q.kl!)); return { bas: va(c.po2, dir(an), h), haut: va(c.po2, dir(an), h - LONG) }; };

function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = coiffe(c, i), vide = perdu(i, TOUT, 0.45);
  if (vide > 0.98) return chapeau(pl, ch, i);
  // le dernier morceau parti, les habits tombent d'un coup ; le chapeau, non
  pl.tasser(1 - vide, () => {
    const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb), t = (x: number, y: number) => dans(c.taille, (c.aBuste + c.aBassin) / 2, x, y, c.tb), b = (x: number, y: number) => dans(c.bassin, c.aBassin, x, y);
    if (a(i, CAPE)) {
      const l = i.c.cape!.pts, d = i.c.devant!.pts;
      pl.doux([n(1, 0.6), n(-1.4, 1.2), n(-4.4, -0.6), va(l[1]!, p(-2 * c.tb, 0)), va(l[2]!, p(-2.6 * c.tb, 0)), va(l[3]!, p(-3.4 * c.tb, 1)), va(l[3]!, p(-0.6 * c.tb, -0.8)), va(entre(l[3]!, d[2]!, 0.6), p(0, 0.8)), va(d[2]!, p(0.6 * c.tb, 0)), d[1]!, n(0.6, -3)]);
      const w = 2.6 * (1 - c.tb * c.tb); if (w > 0.1) for (let k = 1; k < l.length; k++) pl.membre(l[k - 1]!, w, l[k]!, w); // de face elle garde une épaisseur
    }
    bras(pl, c, i, 2);
    if (a(i, CANNE)) pl.raide(() => { const k = canne(c, i), r = entre(k.haut, k.bas, 0.09); pl.membre(k.bas, 0.75, k.haut, 0.8); pl.rond(k.haut, 2); pl.membre(r, 0.5, va(r, p(-2.4, -4)), 0.9); pl.membre(r, 0.5, va(r, p(-3.6, -2)), 0.8); }, true);
    // le jarret, le mollet, le noeud du soulier
    for (const [g, h, f, v] of [[c.ge2, c.ch2, c.pi2, c.s2], [c.ge1, c.ch1, c.pi1, c.s1]] as const) {
      const m = dans(entre(g, h, 0.36), angle(g, h), 0.9, 0); pl.membre(b(0, -1), 3, g, 1.9); pl.membre(g, 1.75, m, 1.9); pl.membre(m, 1.9, h, 0.95); pl.membre(va(g, p(-0.6, -1)), 0.9, va(g, p(-2.6, -2.8)), 0.5);
      const s = (x: number, y: number) => dans(h, -f * v, x * v, y); if (Math.abs(v) < 1) pl.rond(p(h.u, h.v - 0.5), 1.5); pl.plein([s(-1.4, 0.9), s(-1.9, -2), s(-0.4, -2), s(0.2, -0.9), s(2, -2), s(5.6, -2), s(6.6, -0.6), s(5, -0.6), s(1.4, 0.9)]); pl.membre(s(1.2, 0.8), 0.7, s(2.6, 2), 0.5);
    }
    // la culotte bouffante, tailladée
    const cu = (g: P, l: number) => { const m = entre(c.bassin, g, 0.42), z = entre(c.bassin, g, 0.72); pl.doux([b(-3.4, 1.6), b(3.4, 1.6), va(m, p(5, 0.4)), va(z, p(2.6, -0.2)), va(z, p(-2.8, -0.2)), va(m, p(-5, 0.2))], l); };
    cu(c.ge2, 0); cu(c.ge1, 60); for (const x of [-1.8, 1, 3.4]) pl.galon(b(x, 0.4), va(entre(c.bassin, c.ge1, 0.56), p(x * 1.1, 0)), 2, 70);
    buste(pl, c, { hanche: 4, taille: 2.8, poitrine: 3.8, dos: 2.8, epaule: 3 }); pl.plein([t(3, 2), n(4.6, -5), n(2.6, -1), t(0, 3)]); // le poitrail bombé
    if (a(i, TETE)) tete(pl, c);
    // la fraise : elle reste, même quand il n'y a plus rien dessus
    const f = dans(c.nuque, c.aBuste, 0.6, 1.4, c.tb), fa = c.aBuste + (c.aTete - c.aBuste) * 0.25 * (1 - perdu(i, TETE)), z = (x: number, y: number) => dans(f, fa, x, y);
    pl.plein([z(-7, 0.6), z(-5, 1.6), z(-2.4, 1.1), z(0, 1.7), z(2.6, 1.1), z(5.4, 1.7), z(7.4, 0.5), z(5.6, -1.2), z(2.8, -0.8), z(0, -1.5), z(-2.6, -0.8), z(-5.2, -1.3)]);
    if (q.ch! < 0.5 && !vide) chapeau(pl, ch, i);
    bras(pl, c, i, 1);
  });
  if (q.ch! >= 0.5 || vide) chapeau(pl, ch, i);
}
/** manche à crevés, avant-bras maigre, poignet de dentelle ; vide, elle pend et se balance */
function bras(pl: Plume, c: Corps, i: Instant, n: 1 | 2) {
  const [e, k, m, an, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2], l = n === 1 ? 105 : 0;
  if (n === 1 && !a(i, BRAS)) { const s = i.c.manche!.pts; pl.membre(e, 2.9, s[1]!, 1.7, l); pl.membre(s[1]!, 1.6, s[2]!, 1.2, l); pl.membre(s[2]!, 1.3, s[3]!, 2.2, l); return; }
  pl.membre(e, 2.9, entre(e, k, 0.55), 3, l); pl.membre(entre(e, k, 0.5), 2.4, k, 1.5, l); pl.membre(k, 1.4, m, 0.95, l);
  const w = entre(k, m, 0.86), g = angle(k, m); pl.plein([dans(w, g, -1.3, -1), dans(w, g, -2.4, 1.2), dans(w, g, 0, 0.7), dans(w, g, 2.4, 1.2), dans(w, g, 1.3, -1)], l); pl.main(m, an, o, 0.95, l);
}
function tete(pl: Plume, c: Corps) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  pl.membre(c.nuque, 1.7, c.crane, 2.2);
  pl.plein([h(0, 4.4), h(3, 3.4), h(3.7, 1.6), h(7.8, 0.3), h(7.6, -0.9), h(3.6, -1.4), h(3.2, -3), h(5, -4.2), h(6.4, -5.6), h(3.8, -5.4), h(1, -4.2), h(-1.6, -4), h(-3.8, -2.2), h(-4.6, 0.6), h(-3.2, 3.4)]); // le nez, puis la barbiche en virgule
  pl.membre(h(-3.4, -1), 1.7, h(-4.8, -4), 1.1); // les cheveux sur la nuque
}
function chapeau(pl: Plume, ch: { o: P; a: number; s: number }, i: Instant) {
  const h = (x: number, y: number) => dans(ch.o, ch.a, x, y, ch.s), l = i.c.plume!.pts, R = [1, 2.1, 2.7, 2.3, 1.2];
  for (let k = 1; k < l.length; k++) pl.membre(l[k - 1]!, R[k - 1]!, l[k]!, R[k]!);
  pl.plein([h(-9.4, -1.2), h(-9, 0.4), h(-4, 1.4), h(4.4, 1.6), h(10.4, 3.8), h(10.6, 2.4), h(4.4, -0.4), h(-4, -0.8)]); pl.plein([h(-4.4, 0), h(-3.8, 5.6), h(-1.4, 7.6), h(2.6, 6.8), h(3.4, 4.8), h(4.4, 0)]);
}

const corps = humain({
  hauteur: 58, base, anims, gabarit, encre: 1,
  liens: {
    cape: { n: 3, l: 11, a: 193, suit: 0.45, courbe: -2, hz: 1.5, z: 0.34 }, devant: { n: 2, l: 15.6, a: 184, suit: 0.5, hz: 1.7, z: 0.36 },
    plume: { n: 4, l: 4.4, a: 22, suit: 1, courbe: -46, hz: 2.2, z: 0.26 }, manche: { n: 3, l: 6, a: 180, suit: 0, hz: 1.5, z: 0.2 },
  },
  attaches(c, i) {
    const q = i.q, ch = coiffe(c, i), j = borne(q.jet!), vent = bruit(i.t * 0.4, 3) * 0.12;
    return {
      cape: { o: dans(c.nuque, c.aBuste, -3, -0.6, c.tb), parent: c.aBuste, vent }, devant: { o: dans(c.nuque, c.aBuste, -1.6, -2, c.tb), parent: c.aBuste, a: 187 - 40 * q.pan!, vent },
      plume: { o: dans(ch.o, ch.a, -3.4 * ch.s, 2.4), parent: ch.a, a: 22 * ch.s, courbe: -46 * ch.s }, manche: { o: c.ep1, a: mel(180, 330, j), courbe: mel(0, -38, j) },
    };
  },
  preparer(q, i) {
    // plus de bras de devant : l'autre joue sa partie. S'il tient la canne, c'est elle qui salue, et le chapeau reste où il est
    const r = perdu(i, BRAS) * borne(q.joue!), tient = 1 - perdu(i, CANNE), pl = borne(q.plante!), libre = r * (1 - tient * pl);
    q.rempl = r; q.ch = q.ch! * (1 - r * tient); q.kl = Math.max(q.kl!, r * tient * (1 - pl));
    // plus de canne : la main retourne à la hanche
    q.c2 = q.c2! * (1 - (1 - tient) * borne(q.ap!)) * (1 - libre);
    q.m2x = mel(q.m2x!, q.m1x!, libre); q.m2y = mel(q.m2y!, q.m1y!, libre); q.k2 = mel(q.k2!, q.k1!, libre); q.o2 = mel(q.o2!, q.o1!, libre * (1 - tient));
    // la tête est ce qui le tenait droit
    const s = perdu(i, TETE); q.bust = q.bust! + s * 2.4 * Math.sin(i.t * 0.9); q.bx = q.bx! + s * 0.5 * Math.sin(i.t * 0.9 + 0.7);
  },
  volte: { cotes: ['kx'], crane: 3.7, sans: i => !a(i, TETE) },
  viser(q, cible, k) { const w = k * q.vise!, d = Math.max(0.1, Math.hypot(cible.u, cible.v - 43)); q.m1x = mel(q.m1x!, cible.u / d * 18.6, w); q.m1y = mel(q.m1y!, (cible.v - 43) / d * 18.6, w); },
  oeil: (c, i) => a(i, TETE) ? [dans(c.crane, c.aTete, 2.4, 1, c.tf)] : [],
  points: (c, i) => ({ main: i.q.rempl! > 0.5 ? c.po2 : c.po1, tete: c.crane, canne: canne(c, i).bas }),
  dessiner,
});
export const acteur: Personnage<Corps> = {
  ...corps,
  // pour son double, il se tourne tout entier : la cible passe alors devant lui
  regarder(q, cible, tete, k, dos) {
    const v = borne(q.vers!), face = mel(1, dos, v), haut = -Math.atan2(cible.v - tete.v, Math.max(8, Math.abs(cible.u - tete.u))) * 57.3; q.cap = q.cap! * mel(1, face, k); q.bust = q.bust! + v * k * borne(haut * 0.22, -9, 9);
    corps.regarder(q, v > 0.5 && dos < 0 ? { u: -cible.u, v: cible.v } : cible, tete, k, mel(dos, 1, v));
  },
  variante(nom, forme, avant) {
    if (nom === 'salue') return forme & TETE && forme !== TOUT ? 'salue_aveugle' : nom;
    if (nom !== 'se_tate' && nom !== 'retrouve') return nom;
    const ote = nom === 'se_tate', change = ote ? forme & ~avant : avant & ~forme, m = NOMS.find(([b]) => change & b) ?? NOMS.find(([b]) => ote ? forme & b : !(forme & b)) ?? NOMS[0]!;
    return `${nom}_${m[1]}`;
  },
};
