/**
 * L'ACTEUR. Tout en fraise, en plume et en jarret tendu. Il ne marche jamais : il entre en scène.
 * Quoi qu'on lui prenne, il salue quand même.
 *
 * `forme` : la somme des morceaux qu'on lui a PRIS (0 : entier). 1 la tête · 2 le bras de devant · 4 la cape · 8 la canne · 16 le chapeau, et lui seul (tête nue). À 15, il ne reste que le chapeau : il tombe, et c'est de là, par terre, qu'il salue encore.
 * On change `forme` à l'instant où l'objet part ou revient, puis on joue `se_tate` ou `retrouve` : le geste choisit lui-même le bon morceau.
 * `entree` : huit secondes, de la coulisse au plus beau salut de sa vie. Il se déplace de lui-même (42 px à l'échelle 1) ; à jouer avec `fin: true`.
 * `s_etonne` se tourne tout seul vers `lookAt`, des deux côtés. 'plonge' : le chapeau est au plus bas.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, enRoute, lisse, mel, plus, TAU, type Anim } from './pose';
import type { Plume } from './plume';
import { buste, humain } from './humain';
import { feutre } from './chapeau';
import { encreDeFenetre, papa, refermer } from './acteur.papa';
import { lacher, tenir } from './appuis';
import { angle, corps as os, dans, dir, entre, p, RAD, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant, Personnage } from './personnage';

const TETE = 1, BRAS = 2, CAPE = 4, CANNE = 8, TOUT = 15, NU = 16, LONG = 45;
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
  // pench : le chapeau de travers, tant qu'il est sur la tête ; frem : ce que la plume frémit, en degrés ; doigt : l'index tendu de la main qui joue
  pench: 0, frem: 0, doigt: 0,
  // t1 : l'autre main, quand elle vient aussi sur la canne (c1) ; haut : libre, à combien de son pommeau il la tient
  t1x: 11.3, t1y: 33.2, haut: 14,
  // kt : la canne lâchée, couchée par terre derrière lui ; cal : calée contre son épaule, les deux mains libres
  kt: 0, cal: 0,
  // plat : la main 1 à plat, doigts joints ; doigt2 : l'index de l'autre ; tm : la main 1 à sa tête, en (tmx, tmy) du crâne, tournée de tma
  plat: 0, doigt2: 0, tm: 0, tmx: 0, tmy: 0, tma: 0,
  // avec son petit (duo.ts) : perche, il l'a sur les épaules, une main à sa cheville (pdu : de quel côté elle pend) ; sinon le petit est en (sx, sy) · ldos, ldos2 : chaque main dans son dos · plu : la plume chassée devant, dressée
  perche: 0, pdu: 10, sx: 0, sy: 46, ldos: 0, ldos2: 0, plu: 0,
  // vol : la cape rejetée en arrière, en degrés : à genoux elle ne fait pas une robe, on voit ses deux jambes
  vol: 0,
  // tr : où en est l'encre qu'il laisse en l'air du bout de sa canne (cadre_fenetre), en secondes de ce geste
  tr: 0,
  // kg : la canne lâchée, couchée au sol, son milieu en kgx, à kgy de haut · capt : la cape glisse de son dos, 0 dessus, 1 en tas derrière lui · seul : le chapeau tombe de la main, et ne la suit plus
  kg: 0, kgx: -20, kgy: 0, capt: 0, seul: 0,
  // ses pieds ne glissent pas dans les raccords : ils font un pas (appuis.ts)
  appui: 1,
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
  // Il va pour lever son chapeau. Les doigts se ferment sur rien. Il lève ce rien, il le regarde ; il se tâte le crâne, d'une oreille à l'autre. Il se recoiffe, comme si c'était voulu.
  se_tate_chapeau: cles(6.4, false, [
    [0, { ...POSE, joue: 1, plante: 1, tm: 0 }], [0.3, { m1x: 1, m1y: -11, bust: -2 }], [0.75, { m1x: 9.6, m1y: 10.4, k1: 0.75, o1: 0.5, tete: -11 }], [0.95, { o1: 0 }], [1.35, { m1x: 14, m1y: 13.4, k1: 0.4, bust: -9, dos: -2, by: 28, tete: -13 }], [1.7, { m1x: 14, m1y: 13, o1: 0 }],
    [1.95, { tete: -20, by: 27.4 }], [2.2, { m1x: 13.6, m1y: 8, o1: 0, bust: -2 }], [2.5, { o1: 1, tete: 0 }], [2.7, { m1x: 13.4, m1y: 6 }], [3, { ep: 1.8, tete: 6 }],
    [3.05, { tm: 0, o1: 0.4 }], [3.4, { tm: 1, tmx: 2, tmy: 5.6, tma: -80, k1: 0.8, dos: 4, tete: 14, cou: 10 }], [3.75, { tmx: -2.6, tmy: 5 }], [4.05, { tmx: 2.2, tmy: 5.6 }], [4.35, { tmx: -3.4, tmy: 4, ep: 0 }], [4.6, { tm: 1, tete: 10, dos: 3 }],
    [4.9, { tm: 0, m1x: 4, m1y: -2, o1: 0.2 }], [5.4, { bust: -8, tete: -14, cou: 6, dos: 0, m1x: 0, m1y: -12 }], [6.4, { ...POSE, joue: 1, plante: 1, tm: 0 }],
  ], { fondu: 0.16 }),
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
// ───────────────────────── L'ENTRÉE ─────────────────────────
/** px entre le bout de la canne et la main qui la tient */
const PRISE = Math.hypot(2, 29);
/** Les mains tournent autour du pied de la canne, qui ne bouge pas : `t2x` seul est joué, la hauteur en découle. L'autre main se pose juste au-dessus. */
const debout = (a: Anim): Anim => ({ ...a, jeu: (t, q) => {
  a.jeu(t, q); const du = borne(q.t2x! - q.kx!, -PRISE + 2, PRISE - 2), dv = Math.sqrt(PRISE * PRISE - du * du), k = 1 + 4.2 / PRISE; q.t2y = q.ky! + dv; q.t1x = q.kx! + du * k; q.t1y = q.ky! + dv * k;
  // le bassin ne monte jamais plus haut que ses jambes : c'est ce qui le fait tomber à chaque pas, et tient les pieds au sol
  const l = 25.6 + 0.7 * (1 - lisse(0, 0.4, t)); for (const f of ['f1', 'f2']) { const d = q[f + 'x']! - q.bx!; q.by = Math.min(q.by!, q[f + 'y']! + 2 + Math.max(0, -Math.sin(q[f + 'a']! * RAD)) * 3.4 + Math.sqrt(Math.max(100, l * l - d * d))); }
} });
/**
 * Huit secondes : il attend dans la coulisse, on l'appelle, il n'y croit pas, il y va. À jouer avec `fin: true`, il se déplace de lui-même (`avance`) ; puis il tient son salut tant qu'on ne lui demande rien.
 * Les pieds et la canne ne connaissent que leurs appuis ; tout le reste arrive à son heure : la plume avant la tête, le bassin avant le dos, le dos avant le menton, le chapeau après la main.
 */
anims.entree = debout(enRoute(cles(8, false, [
  [0, { ...POSE, joue: 1, c1: 0, a1: 0, trem: 0, appui: 0 }], // ses pas sont écrits
  // Personne ne regarde : la pose fuit. Le bassin d'abord, puis le dos, puis la tête, et le chapeau lui tombe sur le nez.
  [0.4, { by: 24, bx: -1.2 }], [0.5, { bust: 21 }], [0.6, { dos: 21, ep: 1.4 }], [0.72, { cou: 13, tete: 34 }], [0.1, { m1x: -1.6, m1y: -13.6, c1: 0, a1: 0, o1: 0 }], [0.56, { c1: 1, a1: 60 }], [0.56, { pench: 0 }], [0.76, { pench: 19 }, 'choc'], [0.8, { by: 23.4 }], [1, { by: 23.9, ep: 1.8 }],
  // On a dit son nom. La plume l'entend, pas lui.
  [1.13, { tete: 34, cou: 13, bust: 21, dos: 21 }], [1.3, { tete: -8 }], [1.36, { cou: 6, dos: 14 }], [1.42, { bust: 14, by: 24.4 }],
  // Derrière, il y a sûrement quelqu'un.
  [1.4, { tf: 1, tete: -8 }], [1.58, { tf: -1, tete: 0 }], [1.68, { bx: -2, bust: 8, dos: 9 }], [1.96, { tf: -1, tete: 8 }], [2.14, { tf: 1, tete: 0 }],
  // « Moi ? »
  [1.76, { c1: 1, a1: 60, m1x: 10, m1y: -8, k1: 1 }], [2.06, { c1: 0, a1: -40 }], [1.98, { doigt: 0 }], [2.18, { doigt: 1, a1: -134 }], [2.1, { m1x: 14.4, m1y: -1.4 }], [2.28, { m1x: 9.6, m1y: -1 }, 'choc'], [2.4, { m1x: 12.8, m1y: -0.6 }], [2.52, { m1x: 9.4, m1y: -1 }, 'choc'], [2.26, { bust: -1, dos: 4, bx: -1.6 }], [2.36, { tete: 13, cou: 12 }], [2.6, { tete: 2, cou: 9 }],
  // Oui, lui. Il se déplie, de bas en haut.
  [2.64, { m1x: 11.8, m1y: -0.8 }], [2.78, { m1x: 11.6, m1y: -1 }], [2.7, { a1: -134, doigt: 1 }], [2.66, { by: 24.4, bx: -1.6, bust: 0, dos: 5, ep: 1.2 }], [2.74, { by: 23.6 }], [3, { by: 27.4, bx: -1.6, doigt: 0 }], [3.08, { bust: -7 }], [3.16, { dos: 0, ep: 0 }], [2.78, { tete: 8, cou: 11 }], [3.2, { cou: 6, tete: -3 }],
  // Le chapeau, droit. Une petite tape.
  [2.98, { m1x: 9, m1y: 6, a1: 0, k1: 0.9 }], [3.12, { m1x: 8.4, m1y: 13.6, k1: 0.7, o1: 0.5 }], [3.12, { pench: 19 }], [3.26, { pench: -6, m1y: 16.6, m1x: 7, tete: -7 }], [3.36, { pench: 0, m1y: 17.8 }], [3.44, { m1y: 15 }, 'choc'], [3.5, { o1: 0.5, m1y: 16, tete: -3 }],
  // Il prend de l'air pour deux, et souffle : c'est la plume qui s'envole.
  [3.4, { bust: -7, dos: 0, ep: 0, by: 27.2 }], [3.64, { m1x: 13, m1y: 2.4, k1: 0.9 }], [3.72, { ep: 2.6, by: 27.8 }], [3.76, { bust: -12, dos: -4 }], [3.8, { m1x: 1, m1y: -12, k1: 1, o1: 0.1 }], [3.78, { tete: -14 }], [3.9, { tete: -24 }], [4.02, { ep: -1, by: 26.2 }], [4.08, { bust: 0, dos: 8 }], [4.12, { tete: -4 }],
  // Et puis non. Un demi-pas en arrière, accroché à sa canne.
  [4.05, { bx: -1.6 }], [4.3, { bx: -2.8, by: 24.6 }], [4.36, { bust: 11, dos: 17 }], [4.42, { tete: 10, cou: 9, ep: 2.4 }], [4.4, { m1x: 8, m1y: 3, k1: 0.9, o1: 0.6 }], [4.5, { by: 24.3 }],
  // Il y va.
  [4.62, { by: 23.8, bust: 12, dos: 17, bx: -2.6 }], [4.74, { by: 23.6, bust: 15, bx: -1.6 }], [4.62, { tete: 9, cou: 9, m1x: 7.6, m1y: 2.6, o1: 0.4, ep: 2.4 }], [4.95, { bust: -3, dos: 1, by: 26.4, ep: 0 }], [5, { tete: -14, cou: 6 }], [5.2, { by: 24.2 }], [4.78, { m1x: 9.4, m1y: -4 }], [4.93, { m1x: 2.4, m1y: -14 }], [5.1, { bx: 0, m1x: -10, m1y: -8, k1: 0.6, o1: 0.2 }],
  [5.4, { by: 27.4 }], [5.36, { bust: -8 }], [5.32, { m1x: 2, m1y: -13, k1: 0.8 }], [5.7, { by: 24.2 }], [5.6, { bust: -5, m1x: 16, m1y: 1.4, k1: 0.5, o1: 0.7 }], [5.9, { by: 27.4 }], [5.86, { bust: -9 }],
  // il monte sur la pointe avant de lâcher le sol
  [4.98, { f2a: 0 }], [5.2, { f2a: -26 }], [5.36, { f2a: 0 }], [5.48, { f1a: 0 }], [5.7, { f1a: -26 }], [5.86, { f1a: 0 }],
  // Le chapeau vient à la main pendant le troisième pas ; il monte, il s'ouvre.
  [5.84, { m1x: 7.4, m1y: 15, k1: 0.5, o1: 0 }], [5.86, { ch: 0, cha: -9 }], [5.98, { ch: 1 }], [6.1, { by: 25, bx: 1.6 }], [6.24, { m1x: 11, m1y: 15.4, k1: 0.3, cha: 26, bust: -13, dos: -4, by: 26.4, tete: -20 }],
  // Et tout redescend en un seul arc : le bassin part en arrière, le chapeau balaie les planches, le menton se rend le dernier.
  [6.26, { bx: 2.6 }], [6.3, { m1x: 12, m1y: 15 }], [6.5, { m1x: 18.4, m1y: 3, k1: 0.2, cha: 80, tete: -8 }], [6.7, { by: 19.2, bx: -6.4 }], [6.72, { m1x: 14.6, m1y: -11, cha: 138 }], [6.8, { bust: 51 }], [6.88, { dos: 19 }], [6.96, { m1x: 3, m1y: -15.4, k1: 0.7, cha: 186 }], [7.02, { tete: 60, cou: 9 }], [7.16, { by: 18 }], [7.34, { m1x: 9.4, m1y: -16.4, k1: 0.4, cha: 177 }], [7.42, { by: 18.3 }], [6.4, { pan: 0 }], [7, { pan: 0.18 }], [7.48, { tete: 66, bust: 55, dos: 21 }],
  // La canne s'en va derrière, à bout de bras.
  [5.72, { kl: 0, ka: -165, c2: 1, m2x: -2, m2y: -11, k2: 1, haut: 14 }], [6, { c2: 0, kl: 1, ka: -150 }], [6.3, { m2x: -6, m2y: -10, ka: -140, haut: 7 }], [6.86, { m2x: -15, m2y: 7, k2: 0.3, ka: -62 }], [7.1, { ka: -50 }], [7.4, { m2x: -14.4, m2y: 6, ka: -57 }],
  // la main sur la canne, depuis le corps
  [0, { t2x: 11.6 }], [0.46, { t2x: 14.6 }], [1.9, { t2x: 14.4 }], [2.3, { t2x: 15.4 }], [2.66, { t2x: 15.2 }], [3.1, { t2x: 11.8 }], [4.05, { t2x: 11.6 }], [4.36, { t2x: 14.4 }], [4.62, { t2x: 14.6 }], [4.9, { t2x: 13 }], [5.14, { t2x: 13 }], [5.6, { t2x: 9 }], [5.8, { t2x: 6 }],
], {
  reprise: 7.5, fondu: 0.4, evts: [{ t: 0.86, nom: 'appel' }, { t: 2.3, nom: 'tapote' }, { t: 2.54, nom: 'tapote' }, { t: 3.26, nom: 'chapeau' }, { t: 3.44, nom: 'tapote' }, { t: 3.86, nom: 'souffle' }, { t: 4.3, nom: 'pas' }, { t: 5.1, nom: 'pas' }, { t: 5.14, nom: 'canne' }, { t: 5.6, nom: 'pas' }, { t: 6.1, nom: 'pas' }, { t: 5.94, nom: 'chapeau' }, { t: 6.4, nom: 'cape' }, { t: 6.9, nom: 'plonge' }],
  plus(t, q) {
    const onde = (hz: number, d = 0) => Math.sin((t + d) * hz * TAU), entre = (a: number, b: number, c: number, d: number) => lisse(a, b, t) * (1 - lisse(c, d, t));
    q.frem = 115 * entre(0.86, 0.92, 1.1, 1.3) * onde(6, -0.86) + entre(3.84, 3.94, 4.06, 4.3) * (46 + 40 * onde(5.6));
    // le trac passe par la canne ; à la fin, il n'est plus que dans la main
    const trac = entre(4.24, 4.4, 4.6, 4.8), tient = lisse(6.95, 7.4, t);
    plus(q, 't2x', trac * 0.5 * onde(9)); plus(q, 'm1y', trac * 0.4 * onde(8, 0.02));
    plus(q, 'm1x', tient * 0.42 * onde(8)); plus(q, 'cha', tient * (1.6 * onde(8, 0.03) + 0.8 * onde(12)));
  },
}), [[0, 0], [4.05, 0], [4.34, -4.4], [4.62, -5], [4.76, -4], [5.1, 4], [5.35, 14.4], [5.6, 25.4], [5.86, 36], [6.12, 41], [6.4, 41.9]], {
  f1: [6.6, [4.74, 5.1, 14, 6], [5.7, 6.1, 53.3, 7]], f2: [-3.4, [4.08, 4.3, -8.5, 1.6], [5.2, 5.6, 36.5, 7]], k: [13.6, [4.78, 5.14, 27, 4], [5.68, 6.3, 40, 8]],
}));
Object.assign(anims, papa(cles, POSE));
/**
 * LE DERNIER. Le même qu'à son entrée, plus lent, plus bas ; et il ne se relève pas. La main lâche la canne, elle roule ; la cape glisse ; le bras se lève encore, tout seul, avec le chapeau. Et il n'y a plus personne dessous.
 * (en bas : 2,9 s ; canne : 4,1 s ; cape : 4,6 à 5,3 s ; à 5,4 s le lieu met `forme` à 15, sinon le geste le fait ('chute', 5,5 s) ; le chapeau touche le sol 1,45 s après)
 */
anims.dernier_salut = cles(9, false, [
  [0, { ...POSE, joue: 1, ap: 0, ch: 0, c2: 1 }], [0.4, { by: 27.6, bust: -8, m1x: 2, m1y: -9, o1: 0.3 }], [0.85, { m1x: 7.4, m1y: 14, k1: 0.6, o1: 0, tete: -11, ch: 0, cha: -9 }], [1, { ch: 1 }], [0.6, { ep: 0 }], [1.3, { ep: 1.6 }],
  // le plus haut qu'il peut ; et il le garde là
  [1.5, { m1x: 10.8, m1y: 15.6, k1: 0.3, cha: 24, bust: -13, dos: -4, by: 28.2, tete: -20, bx: -1 }], [1.95, { m1x: 11.6, m1y: 15, cha: 32, bust: -14, tete: -22, ep: 1 }],
  [2, { f1x: 6.6, f1y: 0, f1a: 0 }], [2.32, { f1x: 12, f1y: 1.8, f1a: 12 }], [2.6, { f1x: 15, f1y: 0, f1a: 8 }], [2.8, { f1x: 15, f1a: 0 }], [2.1, { bx: -1, by: 27.4, dos: -4 }], [1.9, { g1: 0.4, g2: 0.4 }], [2.4, { g1: 0, g2: 1 }],
  [2.3, { m1x: 18.4, m1y: 3, k1: 0.2, cha: 80, tete: -8, ep: 0 }], [2.62, { by: 21.8, bx: -3.4 }], [2.6, { m1x: 14.6, m1y: -11, cha: 138 }], [2.72, { bust: 51 }], [2.82, { dos: 19 }], [2.9, { m1x: 3, m1y: -15.4, k1: 0.7, cha: 186 }], [3, { tete: 60, cou: 9 }], [3.1, { by: 20.6 }], [3.3, { m1x: 9.4, m1y: -16.4, k1: 0.4, cha: 177 }], [3.5, { tete: 66, bust: 55, dos: 21, by: 21 }], [4.4, { tete: 68, bust: 57, dos: 22, by: 20.6 }],
  // la canne basse derrière lui, comme une épée : levée, elle lui faisait une queue ; plus longue, elle touchait le petit. Puis elle quitte la main
  [1.4, { kl: 0, ka: -165, m2x: -2, m2y: -11, k2: 1, haut: 14 }], [1.72, { c2: 0, kl: 1, ka: -150 }], [2.1, { m2x: -6, m2y: -10, ka: -140, haut: 7 }], [2.76, { m2x: -14, m2y: 0, k2: 0.3, ka: -132, haut: 10.5 }], [3, { ka: -127 }], [3.4, { m2x: -14, m2y: 0, ka: -130 }], [3.86, { o2: 0, m2y: 0, kg: 0, kgx: -21, kgy: 0 }], [4, { o2: 1 }], [4.22, { kg: 1 }, 'choc'], [4.32, { kgy: 2.2 }], [4.42, { kgy: 0 }, 'choc'], [4.5, { kgy: 0.8 }], [4.57, { kgy: 0 }, 'choc'], [4.3, { kgx: -21 }], [5.3, { kgx: -28 }], [4.05, { m2x: -14, m2y: 0 }], [4.5, { m2x: -7, m2y: -15, o2: 0.5 }],
  [4.5, { capt: 0 }], [5.3, { capt: 1 }],
  // plié en deux, il lève encore le chapeau
  [4.4, { m1x: 9.4, m1y: -16.4, cha: 177, seul: 0 }], [4.76, { m1x: 18, m1y: -2, cha: 96, k1: 0.2, seul: 1 }], [5.08, { m1x: 14, m1y: 13.6, cha: 24, k1: 0.2 }], [5.5, { m1x: 13, m1y: 14.4, cha: 12, ch: 1 }],
  [9, { ch: 1, seul: 1, kg: 1, capt: 1 }],
], {
  fondu: 0.45, evts: [{ t: 0.95, nom: 'chapeau' }, { t: 2.4, nom: 'cape' }, { t: 2.9, nom: 'plonge' }, { t: 4.2, nom: 'canne' }, { t: 4.42, nom: 'canne' }, { t: 5, nom: 'cape' }, { t: 5.5, nom: 'chute' }],
  plus(t, q) { const tient = lisse(3, 3.4, t) * (1 - lisse(4.35, 4.7, t)); plus(q, 'm1x', tient * 0.42 * Math.sin(t * 8 * TAU)); plus(q, 'cha', tient * 1.8 * Math.sin((t + 0.03) * 8 * TAU)); },
});
// Assis par terre, un genou plus haut que l'autre, une main derrière lui. Il regarde. Il attend que ça vienne. (assis : 1,3 s ; il reste)
const ASSIS: PuppetPose = { ...POSE, joue: 1, plante: 1, ap: 0, c2: 0, kt: 1, by: 3.6, bx: -7, bust: -14, dos: 4, cou: 6, tete: -8, f1x: 8.4, f2x: 4.4, g1: 1, g2: 1, vol: 26, m1x: 13.4, m1y: -3.4, k1: 0.8, o1: 0.1, m2x: -7.4, m2y: -17, k2: -0.8, o2: 0.6 };
anims.assis = refermer(cles(10, false, [
  [0, { ...POSE, joue: 1, plante: 1, ap: 0, c2: 1, vol: 0 }], [0.3, { by: 25.4, bust: 8, dos: 6, tete: 12, m1x: 2, m1y: -13, kt: 0, c2: 1 }], [0.5, { c2: 0, kt: 0 }], [0.86, { kt: 1 }, 'choc'], [0.6, { m2x: 4, m2y: -12, k2: 0.4, o2: 0.6 }], [0.7, { by: 17, bx: -5, bust: 20, dos: 10, vol: 30 }], [0.96, { m2x: -7, m2y: -15, k2: -0.8 }], [1.22, { by: 3, bx: -7, bust: 4 }, 'choc'], [1.4, { by: 4.4 }], [1.6, { by: 3.6, bust: -14, dos: 4, tete: 4 }], [1.3, { m1x: 9, m1y: -7 }], [1.8, { m1x: 13.4, m1y: -3.4, k1: 0.8, o1: 0.1 }],
  [0.2, { g1: 0.4, g2: 0.4 }], [0.6, { g1: 1, g2: 1 }], [0.5, { f1x: 6.6, f1y: 0 }], [0.75, { f1y: 1.4 }], [1, { f1x: 8.4, f1y: 0 }], [1.1, { f2x: -3.4, f2y: 0 }], [1.3, { f2y: 1.6 }], [1.5, { f2x: 4.4, f2y: 0 }],
  [2.2, ASSIS], [4, { tete: -14, bust: -16 }], [5.4, { ep: 0 }], [5.9, { ep: 1.4 }], [6.6, { ep: 0, tete: -4 }], [8, { tete: -10, bust: -12 }], [10, ASSIS],
], { reprise: 2.2, fondu: 0.4, evts: [{ t: 0.86, nom: 'canne' }, { t: 1.2, nom: 'assis' }] }));
// demandés tels quels par les lieux ; `variante` les remplace par celui du morceau en cause
anims.se_tate = anims.se_tate_tete!; anims.retrouve = anims.retrouve_tete!; anims.retrouve_chapeau = anims.retrouve_tete!;
const NOMS: readonly [number, string][] = [[TETE, 'tete'], [BRAS, 'bras'], [CAPE, 'cape'], [CANNE, 'canne'], [NU, 'chapeau']];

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
  const o = entre(entre(sur, fr, k * k), main, h), an = mel(mel(c.aTete + q.pench! * c.tf, c.aBuste + 17 * (1 - q.droit!), k), q.cha!, h), s = mel(c.tf, 1, Math.max(h, k)), g = parterre(i); if (!g) return { o, a: an, s };
  // il se balance en tombant, rebondit une fois ; et quand l'autre saluerait, il se soulève tout seul
  const t = i.depuis ?? 9, seul = i.forme === TOUT, bond = seul && t > 1.45 && t < 3 ? 3 * Math.abs(Math.sin((t - 1.45) * 8)) * Math.exp((1.45 - t) * 4) : 0, leve = 0.5 * h * Math.max(0, q.m1y!) * (1 - q.seul!) + bond, air = seul ? Math.sin(g * Math.PI) : 0;
  return { o: entre(o, p(2 + 5 * air, 1.6 + leve), g), a: mel(an, 3 * leve - 24 * air, g), s: mel(s, 1, g) };
}
const canne = (c: Corps, i: Instant) => {
  const q = i.q, pied = p(q.kx!, q.ky!), an = mel(angle(c.po2, pied), q.ka!, borne(q.kl!)), h = mel(Math.min(LONG - 4, Math.hypot(c.po2.u - pied.u, c.po2.v - pied.v)), LONG - q.haut!, borne(q.kl!)); let bas = va(c.po2, dir(an), h), haut = va(c.po2, dir(an), h - LONG);
  // lâchée, elle bascule autour de son pied ; calée, elle s'appuie contre son épaule
  if (q.cal! > 0) { const o = dans(c.nuque, c.aBuste, 3.4, -1), l = va(pied, dir(angle(pied, o)), LONG); bas = entre(bas, pied, q.cal!); haut = entre(haut, l, q.cal!); }
  if (q.kt! > 0) { const a = mel(angle(bas, haut), -88, q.kt!); bas = entre(bas, p(pied.u, pied.v + 0.9), Math.min(1, q.kt! * 4)); haut = va(bas, dir(a), LONG); }
  if (q.kg! > 0) { const k = borne(q.kg!), a = mel(angle(bas, haut), 90, k), m = entre(entre(bas, haut, 0.5), p(q.kgx!, 0.9 + q.kgy!), k); bas = va(m, dir(a), -LONG / 2); haut = va(m, dir(a), LONG / 2); }
  return { bas, haut };
};

/** la cape par terre : un tas, avec son col qui rebique */
const TAS = [[6, 2.4], [3.6, 6], [0, 6.8], [-5, 5], [-9, 3.6], [-14, 1.6], [-13, 0], [-5, 0], [3, 0], [8, 0], [8.6, 1.4]] as const;
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = coiffe(c, i), vide = perdu(i, TOUT, 0.45);
  if (vide > 0.98) return chapeau(pl, ch, i);
  if (q.tr) pl.raide(() => { for (const [x, y] of encreDeFenetre(q.tr!)) pl.barre(x, y); });
  // le dernier morceau parti, les habits tombent d'un coup ; le chapeau, non
  pl.tasser(1 - vide, () => {
    const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb), t = (x: number, y: number) => dans(c.taille, (c.aBuste + c.aBassin) / 2, x, y, c.tb), b = (x: number, y: number) => dans(c.bassin, c.aBassin, x, y);
    const legs = i.forme === TOUT; // au dernier salut, ce qui est déjà par terre s'y enfonce avec lui, sous nos yeux
    if (a(i, CAPE) || (legs && q.capt! > 0.5)) {
      const l = i.c.cape!.pts, d = i.c.devant!.pts;
      const cp = [n(1, 0.6), n(-1.4, 1.2), n(-4.4, -0.6), va(l[1]!, p(-2 * c.tb, 0)), va(l[2]!, p(-2.6 * c.tb, 0)), va(l[3]!, p(-3.4 * c.tb, 1)), va(l[3]!, p(-0.6 * c.tb, -0.8)), va(entre(l[3]!, d[2]!, 0.6), p(0, 0.8)), va(d[2]!, p(0.6 * c.tb, 0)), d[1]!, n(0.6, -3)], tas = borne(q.capt!);
      // elle glisse par le bas : l'ourlet arrive le premier, le col le dernier
      pl.doux(tas ? cp.map((o, k) => { const [x, y] = TAS[k]!, d = 0.4 * borne((o.v - 4) / 34), u = borne((tas - d) / (1 - d)); return p(mel(o.u, x + q.kgx! * 0.5, lisse(0, 1, u)), mel(o.v, y, u * u)); }) : cp);
      const w = 2.6 * (1 - c.tb * c.tb); if (w > 0.1 && !tas) for (let k = 1; k < l.length; k++) pl.membre(l[k - 1]!, w, l[k]!, w); // de face elle garde une épaisseur
    }
    bras(pl, c, i, 2);
    if (a(i, CANNE) || (legs && q.kg! > 0.5)) pl.raide(() => { const k = canne(c, i), r = entre(k.haut, k.bas, 0.09); pl.membre(k.bas, 0.75, k.haut, 0.8); pl.rond(k.haut, 2); pl.membre(r, 0.5, va(r, p(-2.4, -4)), 0.9); pl.membre(r, 0.5, va(r, p(-3.6, -2)), 0.8); }, true);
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
    pl.plein([z(-7, 0.6), z(-5, 1.6), z(-2.4, 1.1), z(0, 1.7), z(2.6, 1.1), z(4.8, 1.5), z(6.2, 0.4), z(5, -1.2), z(2.8, -0.8), z(0, -1.5), z(-2.6, -0.8), z(-5.2, -1.3)]);
    if (q.ch! < 0.5 && !vide && a(i, NU)) chapeau(pl, ch, i);
    // le petit est peint derrière cette tête-ci ; sa jambe, elle, passe par-dessus l'épaule : le genou en avant, le tibia qui pend dans le vide, et du jour entre lui et la poitrine
    if (q.perche! > 0.6) { const r = i.autre?.taille?.u ?? 0.9, w = Math.sign(q.pdu!) || 1, g = n(q.pdu! + 0.2 * w, -3.6), m = n(q.pdu!, PIEDS + 1), s = (x: number, y: number) => dans(m, 26 * w, x * r * w, y * r); pl.membre(n(-1.2 * w, -1.4), 2 * r, g, 1.7 * r, 220); pl.membre(g, 1.6 * r, m, 1.2 * r, 220); pl.plein([s(-1.4, 1), s(1.2, 1), s(1.6, -0.4), s(3.6, -1), s(3.8, -2.6), s(-1.5, -2.6)], 220); }
    bras(pl, c, i, 1);
  });
  if ((q.ch! >= 0.5 || vide) && a(i, NU)) chapeau(pl, ch, i);
}
/** manche à crevés, avant-bras maigre, poignet de dentelle ; vide, elle pend et se balance */
function bras(pl: Plume, c: Corps, i: Instant, n: 1 | 2) {
  const [e, k, m, an, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2], l = n === 1 ? 105 : 0;
  if (n === 1 && !a(i, BRAS)) { const s = i.c.manche!.pts; pl.membre(e, 2.9, s[1]!, 1.7, l); pl.membre(s[1]!, 1.6, s[2]!, 1.2, l); pl.membre(s[2]!, 1.3, s[3]!, 2.2, l); return; }
  pl.membre(e, 2.9, entre(e, k, 0.55), 3, l); pl.membre(entre(e, k, 0.5), 2.4, k, 1.5, l); pl.membre(k, 1.4, m, 0.95, l);
  const w = entre(k, m, 0.86), g = angle(k, m); pl.plein([dans(w, g, -1.3, -1), dans(w, g, -2.4, 1.2), dans(w, g, 0, 0.7), dans(w, g, 2.4, 1.2), dans(w, g, 1.3, -1)], l); pl.main(m, an, o, 0.95, l);
  const pa = borne(i.q.plat!) * (n === 1 ? 1 : i.q.rempl!), d = Math.max(borne(i.q.doigt!) * (n === 1 ? 1 : i.q.rempl!), n === 2 ? borne(i.q.doigt2!) : 0);
  if (pa > 0.05) pl.membre(va(m, dir(an), -0.6), 1.25, va(m, dir(an), 1 + 4.8 * pa), 0.75, l); // la main à plat : une planchette, on la lit de loin
  if (d > 0.05) pl.membre(m, 0.9, va(m, dir(an), 1.4 + 3.6 * d), 0.6);
}
function tete(pl: Plume, c: Corps) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  pl.membre(c.nuque, 1.7, c.crane, 2.2);
  pl.plein([h(0, 4.4), h(3, 3.4), h(3.9, 1.6), h(6.4, 0), h(6, -1.1), h(3.9, -1.5), h(3.9, -3), h(4.9, -4.4), h(4.4, -7), h(2.6, -5.6), h(1, -4.2), h(-1.6, -4), h(-3.8, -2.2), h(-4.6, 0.6), h(-3.2, 3.4)]); // le nez, puis la barbiche en virgule
  pl.membre(h(-3.4, -0.6), 1.5, h(-4.2, -3), 0.8); // les cheveux sur la nuque
}
function chapeau(pl: Plume, ch: { o: P; a: number; s: number }, i: Instant) {
  const l = i.c.plume!.pts, k = 1 - 0.42 * borne(i.q.plu!); feutre(pl, (x, y) => dans(ch.o, ch.a, x, y, ch.s), k < 1 ? l.map(o => entre(l[0]!, o, k)) : l); // le petit est assis dessus
}

/** Un raccord qui déplace la canne la soulève : son bout ne racle pas les planches. */
const bouts = new WeakMap<object, { u: number; h: number }>();
function soulever(q: PuppetPose, i: Instant) {
  let b = bouts.get(i.c); if (!b) bouts.set(i.c, b = { u: q.kx!, h: 0 });
  if (i.dt > 0) { const v = Math.abs(q.kx! - b.u + i.du) / i.dt, but = q.ky! < 0.2 ? Math.min(4, Math.max(0, v - 6) * 0.08) : 0; b.h += (but - b.h) * (1 - Math.exp(-i.dt * 18)); b.u = q.kx!; }
  if (b.h > 0.05) { const h = b.h * (1 - borne(q.kt!)); q.ky = q.ky! + h; q.t2y = q.t2y! + h * borne(q.c2!); }
}
/** Mène la main `n` en `o`, de `k` : 0 elle fait ce que dit le geste, 1 elle y est. */
function prend(q: PuppetPose, n: 1 | 2, o: P, k: number, a: number) { if (k <= 0) return; const c = q[`c${n}`]!, t = c + (1 - c) * k, w = k / t; q[`t${n}x`] = mel(q[`t${n}x`]!, o.u, w); q[`t${n}y`] = mel(q[`t${n}y`]!, o.v, w); q[`a${n}`] = mel(q[`a${n}`]!, a, k); q[`c${n}`] = t; }
/** Le petit à califourchon, depuis la nuque : où il s'assoit, où sont ses chevilles. Derrière le chapeau, et assez haut pour que sa tête le dépasse. */
const SIEGE = p(-5.6, 7.8), PIEDS = -11.6;

const corps = humain({
  hauteur: 58, base, anims, gabarit, encre: 0.5, // plus d'encre lui étirait le cou à chaque grand geste du bras : on ne lisait plus un monsieur
  liens: {
    cape: { n: 3, l: 11, a: 193, suit: 0.45, courbe: -2, hz: 1.5, z: 0.34 }, devant: { n: 2, l: 15.6, a: 184, suit: 0.5, hz: 1.7, z: 0.36 },
    plume: { n: 4, l: 4.4, a: 22, suit: 1, courbe: -46, hz: 2.2, z: 0.26 }, manche: { n: 3, l: 6, a: 180, suit: 0, hz: 1.5, z: 0.2 },
  },
  attaches(c, i) {
    const q = i.q, ch = coiffe(c, i), j = borne(q.jet!), plu = borne(q.plu!), vent = bruit(i.t * 0.4, 3) * 0.12;
    return {
      cape: { o: dans(c.nuque, c.aBuste, -3, -0.6, c.tb), parent: c.aBuste, a: 193 + q.vol!, vent }, devant: { o: dans(c.nuque, c.aBuste, -1.6, -2, c.tb), parent: c.aBuste, a: 187 - 40 * q.pan! + 0.5 * q.vol!, vent },
      // le petit à califourchon derrière sa tête : la plume, chassée, se dresse devant. Deux plumes, chacune de son côté : deux personnes
      plume: { o: dans(ch.o, ch.a, mel(-3.4, -2.6, plu) * ch.s, mel(2.4, 4.6, plu)), parent: ch.a, a: (mel(22, -30, plu) + q.frem!) * ch.s, courbe: mel(-46, 26, plu) * ch.s }, manche: { o: c.ep1, a: mel(180, 330, j), courbe: mel(0, -38, j) },
    };
  },
  preparer(q, i) {
    if (q.kg! > 0) q.c2 = q.c2! * (1 - borne(q.kg! * 3)); // on ne tient plus ce qui est par terre
    // plus de bras de devant : l'autre joue sa partie. S'il tient la canne, c'est elle qui salue, et le chapeau reste où il est
    const r = perdu(i, BRAS) * borne(q.joue!), tient = 1 - perdu(i, CANNE), pl = borne(q.plante!), libre = r * (1 - tient * pl);
    q.rempl = r; q.ch = q.ch! * (1 - r * tient); q.kl = Math.max(q.kl!, r * tient * (1 - pl));
    // plus de canne : la main retourne à la hanche
    q.c2 = q.c2! * (1 - (1 - tient) * borne(q.ap!)) * (1 - libre);
    q.m2x = mel(q.m2x!, q.m1x!, libre); q.m2y = mel(q.m2y!, q.m1y!, libre); q.k2 = mel(q.k2!, q.k1!, libre); q.o2 = mel(q.o2!, q.o1!, libre * (1 - tient));
    // la main à la tête : au front, en visière, derrière l'oreille
    if (q.tm! > 0) { const c = os(q, gabarit, i.air), o = dans(c.crane, c.aTete, q.tmx!, q.tmy!, c.tf), k = borne(q.tm!); prend(q, 1, o, k, q.tma! + c.aTete); }
    // le petit sur ses épaules : une main à ses chevilles, l'autre garde la canne
    if (q.perche! > 0) { const c = os(q, gabarit, i.air); prend(q, 1, dans(c.nuque, c.aBuste, q.pdu!, PIEDS + 0.6), borne(q.perche!), 200); }
    const e = i.autre; if (e?.dos) { prend(q, 1, e.fesse!, borne(q.ldos!), 110); prend(q, 2, va(e.dos, p(0.4, 0.6)), borne(q.ldos2!), 20); }
    if (q.appui! > 0.5) tenir(q, i); else lacher(i.c); soulever(q, i);
    // la tête est ce qui le tenait droit
    const s = perdu(i, TETE); q.bust = q.bust! + s * 2.4 * Math.sin(i.t * 0.9); q.bx = q.bx! + s * 0.5 * Math.sin(i.t * 0.9 + 0.7);
  },
  volte: { cotes: ['kx', 'pdu'], crane: 3.7, sans: i => !a(i, TETE) },
  viser(q, cible, k) { const w = k * q.vise!, d = Math.max(0.1, Math.hypot(cible.u, cible.v - 43)); q.m1x = mel(q.m1x!, cible.u / d * 18.6, w); q.m1y = mel(q.m1y!, (cible.v - 43) / d * 18.6, w); },
  oeil: (c, i) => a(i, TETE) ? [dans(c.crane, c.aTete, 2.4, 1, c.tf)] : [],
  points: (c, i) => {
    // `taille` : la grandeur du petit contre la sienne ; ce qu'il porte se place à sa mesure
    const q = i.q, ch = coiffe(c, i), r = i.autre?.taille?.u ?? 0.9, b = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb), haut = b(SIEGE.u, SIEGE.v);
    return {
      chapeau: ch.o, calotte: dans(ch.o, ch.a, 0, 6), main: q.rempl! > 0.5 ? c.po2 : c.po1, tete: c.crane, canne: canne(c, i).bas, main2: c.po2, siege: entre(p(q.sx!, q.sy! > 12 ? q.sy! : q.sy! * r), haut, borne(q.perche!)), pieds: b(q.pdu!, PIEDS), capuche: dans(c.crane, c.aTete, -1, 9.4, c.tf),
      // serré contre lui, sa tête arrive à la hauteur de la sienne, un peu plus bas
      nuque: b(0.4, 1.4), poitrine: va(c.nuque, p(6.4, -10.4 * r)), coude: c.co1, coude2: c.co2, genoux: va(entre(c.ge1, c.ch1, 0.3), p(0, 2.7)), epaule: c.ep1,
    };
  },
  dessiner,
});
export const acteur: Personnage<Corps> = {
  ...corps,
  // pour son double, il se tourne tout entier : la cible passe alors devant lui
  regarder(q, cible, tete, k, dos) {
    const v = borne(q.vers!), face = mel(1, dos, v), haut = -Math.atan2(cible.v - tete.v, Math.max(8, Math.abs(cible.u - tete.u))) * 57.3; q.cap = q.cap! * mel(1, face, k); q.bust = q.bust! + v * k * borne(haut * 0.22, -9, 9);
    corps.regarder(q, v > 0.5 && dos < 0 ? { u: -cible.u, v: cible.v } : cible, tete, k, mel(dos, 1, v));
  },
  variante(nom, forme, avant, facing) {
    if (nom === 'oreille_gauche' || nom === 'oreille_droite') return (nom === 'oreille_gauche') === (facing < 0) ? 'oreille_vers' : 'oreille_dos';
    if (nom === 'salue') return forme & TETE && forme !== TOUT ? 'salue_aveugle' : nom;
    if (nom !== 'se_tate' && nom !== 'retrouve') return nom;
    const ote = nom === 'se_tate', change = ote ? forme & ~avant : avant & ~forme, m = NOMS.find(([b]) => change & b) ?? NOMS.find(([b]) => ote ? forme & b : !(forme & b)) ?? NOMS[0]!;
    return `${nom}_${m[1]}`;
  },
};
