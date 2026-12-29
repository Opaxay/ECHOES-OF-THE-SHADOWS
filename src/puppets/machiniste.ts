/**
 * LE MACHINISTE. Casquette, gros avant-bras, un rouleau de corde à la ceinture. Il ne regarde jamais la scène : il attend le signe.
 * Son treuil fait partie de lui (`forme` 1 : sans le treuil, pour le montrer ailleurs). Il est devant lui, du côté `facing` ; axe en CONTACT.treuil.
 * `regle` : une lampe sur pied monte du plancher, derrière lui. Il se retourne pour de bon, prend son mât à deux mains et le rentre, deux crans ; puis il revient à son treuil, et elle s'y renfonce.
 * 'cran' : la roue a fait un tour. 'ouvert' : ce qu'elle retenait s'est ouvert. 'mat' : le mât a descendu d'un cran.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, lisse, mel, TAU, type Anim } from './pose';
import type { Plume } from './plume';
import { buste, humain, pas, vitesse } from './humain';
import { angle, dans, dir, entre, p, REPOS, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant, Personnage } from './personnage';
import { CONTACT } from './contacts';

const gabarit: Gabarit = { cuisse: 10.8, tibia: 10.6, reins: 6.8, buste: 10.4, cou: 1.8, crane: 4.4, bras: 9.6, avant: 9.4, carrure: 1.6 }, T = CONTACT.treuil, AXE = p(T.x, T.z);
/** doigt : l'index tendu · fc : la tête de face · tr : la manivelle, en degrés (rot 1 : elle tourne, en trs et trc) ; man, man2 : ce que chaque main y tient · fr : le frein, 0 lâché, 1 tiré ; mfr : les mains dessus · bal : -1..1, la main basse d'une balance, +1 devant · lp : la lampe sur pied, 0 dans le plancher, 1 sortie ; mat : son mât, 1 déplié, 0 replié ; mma : ses mains dessus · vu : 0, il ne suit plus des yeux ce qu'on lui montre · cq : la casquette dans la main, inclinée de cqa */
const base: PuppetPose = {
  ...REPOS, by: 21.6, bx: -1, bust: 2, dos: 6, cou: 8, tete: 4, f1x: 4, f2x: -4, g1: 0.5, g2: 0.5, m1x: 2, m1y: -17.4, m2x: 1, m2y: -17.4, o1: 0.2, o2: 0.2, rf: 0.24, ra: 1.2,
  doigt: 0, vise: 0, fc: 0, rot: 0, tr: 120, trs: 0, trc: 1, man: 0, man2: 0, fr: 0, mfr: 0, bal: 0, cq: 0, cqa: 78, lp: 0, mat: 1, mma: 0, vu: 1, cap: 1,
};
const { cles } = atelier(base);

// ───────────────────────── JEU ─────────────────────────
const POSTE: PuppetPose = { man: 1, tr: 120, bx: -1, by: 21.4, bust: 5, dos: 7, tete: 2 };
/** un tour de manivelle : on pousse en haut, on tire en bas, tout le dos y passe */
const effort = (q: PuppetPose, a: number, k: number) => { const s = Math.sin(a * TAU / 360), c = Math.cos(a * TAU / 360); q.bust = mel(q.bust!, 13 + 9 * s - 3 * c, k); q.dos = mel(q.dos!, 9 - 4 * c, k); q.bx = mel(q.bx!, 0.4 + 2.4 * s, k); q.by = mel(q.by!, 19.8 + 1.5 * c, k); q.tete = mel(q.tete!, 14 - 5 * c, k); };
const CRAN = 1.7;

const anims: Record<string, Anim> = {
  // La main sur la manivelle, les yeux dans les cintres. Il connaît chaque corde par son bruit.
  treuil: cles(9, true, [
    [0, POSTE], [1.6, { tete: -16, bust: 3 }], [3.4, { tete: -20 }], [4.2, { tete: 6, bust: 6 }], [4.6, { tr: 120 }], [4.9, { tr: 112, bust: 8 }], [5.2, { tr: 122 }], [5.6, { tr: 120, bust: 5 }], [6.6, { ep: 1.4, bx: -1 }], [7.4, { ep: -0.6, bx: -1.8 }],
  ], { fondu: 0.6 }),
  // Les bras croisés sur le ventre. Une corde grince, là-haut : il écoute. Rien. Il se gratte sous la casquette.
  attend: cles(10, true, [
    [0, { m1x: 6.4, m1y: -7.4, k1: 1, o1: 0, m2x: 7, m2y: -9, k2: 1, o2: 0, bust: -3, tete: 2 }], [2.4, { bx: -1, by: 21.6 }], [3, { bx: 0.6, by: 21.2 }], [3.4, { tete: -22, bust: -5 }], [5, { tete: -18, m1x: 6.4, m1y: -7.4, o1: 0 }], [5.8, { m1x: 1, m1y: 11, k1: 1, tete: 8 }], [6.1, { m1x: -0.6 }], [6.4, { m1x: 1.2 }], [6.7, { m1x: -0.6 }], [7, { m1x: 1 }], [8, { m1x: 6.4, m1y: -7.4, tete: 3 }], [9, { bx: -1, by: 21.6, bust: -3 }],
  ], { fondu: 0.6 }),
  // Tourné vers nous. La main n'a pas quitté la manivelle ; ça peut être maintenant.
  attend_main: cles(8, true, [
    [0, { ...POSTE, fc: 1, tete: 2, bust: 2 }], [2, { tete: 6 }], [3, { ep: 1.2 }], [3.8, { ep: 0, tete: 0 }], [4.8, { tr: 120, tete: -4 }], [5.1, { tr: 113, bust: 4 }], [5.5, { tr: 120 }], [6.4, { bust: 2, bx: -1.6 }],
  ], { fondu: 0.6 }),
  // Il se penche, la main ouverte. On lui a dit : au signe.
  cherche: cles(7, false, [
    [0, { ...POSTE, k2: 0.6 }], [0.7, { m2x: 8, m2y: -4 }], [1.2, { m2x: 15.4, m2y: 1.6, k2: 0.5, o2: 0.9, bust: 14, dos: 10, bx: 2, by: 20.4, f1x: 7, tete: -6, cou: 16 }], [1, { f1y: 1.4 }], [1.25, { f1y: 0 }], [2.4, { tete: 2, bust: 16 }], [3.4, { tete: -10, bust: 12 }], [4.6, { tete: -2, bust: 17, bx: 2.6 }], [7, { ...POSTE, m2x: 15.4, m2y: 1.6, o2: 0.9, bust: 14, dos: 10, bx: 2, by: 20.4, f1x: 7, f1y: 0, tete: -6, cou: 16, k2: 0.5 }],
  ], { reprise: 1.4, fondu: 0.4 }),
  // Un. Le doigt reste en l'air. Et l'autre ? Il en faut deux. Il retourne sa main vide.
  compte: cles(8, true, [
    [0, { doigt: 1, vise: 0, bust: 0 }], [0.6, { m1x: 6, m1y: -4, tete: -4 }], [1.1, { m1x: 12, m1y: 9, k1: 0.7, o1: 0, vise: 1, bust: 3 }], [1.35, { m1x: 11, m1y: 7 }], [1.6, { m1x: 12.4, m1y: 9.6, tete: -10 }], [2.6, { m1x: 12, m1y: 9, vise: 1, tete: -8 }], [2.8, { tf: 1 }],
    [3.2, { tf: -1, tete: -4 }], [3.9, { tf: -1, tete: -16, bust: -3 }], [4.4, { tf: 1, tete: 12, bust: 6 }], [4.9, { m2x: 2, m2y: -14, k2: 1, tete: 14 }], [5.5, { m2x: 11, m2y: -5, k2: 0.9, o2: 0.9, a2: 0, tete: 18, ep: 0, vise: 0.6 }], [6, { ep: 2 }], [6.4, { ep: 1.8, m1x: 9, m1y: 5, vise: 0 }], [7.1, { ep: 0, m2x: 6, m2y: -13, o2: 0.4, m1x: 5, m1y: -8 }], [7.6, { tete: 6 }],
  ], { fondu: 0.4 }),
  // Une main monte, l'autre descend. Il recommence, plus lentement. C'est toujours la même qui descend.
  pese: cles(6, true, [
    [0, { m1x: -13, m1y: -5, k1: -0.8, o1: 0.7, m2x: 13, m2y: -5, k2: 0.8, o2: 0.7, bal: 0.1, bust: 0, tete: 0 }], [0.9, { bal: -0.5 }], [1.7, { bal: 0.7 }], [2.4, { bal: -0.1 }], [3.4, { bal: 1, by: 21, ep: 0 }], [4, { ep: 1.2 }], [4.8, { bal: 0.94, ep: 0, by: 21 }], [5.3, { bal: 0.9 }],
  ], { fondu: 0.5 }),
  // L'un pend plus bas que l'autre. Il se retourne, prend le mât de la lampe à deux mains, se dresse, et pèse dessus de tout son corps : un cran, un oeil là-haut ; puis l'autre.
  regle: cles(5.4, true, [
    [0, { ...POSTE, lp: 0, mat: 1, mma: 0, vu: 1, cap: 1 }], [0.1, { lp: 0 }], [0.22, { man: 1, vu: 1 }], [0.3, { cap: 1, tete: 0 }], [0.46, { cap: -1, man: 0, vu: 0 }], [0.95, { lp: 1, mma: 0.2 }],
    [1, { bx: 3, by: 21.6, bust: 2, dos: 5, tete: 0, f1x: 8, f2x: -0.5 }], [1.2, { mma: 1 }], [1.5, { mat: 1, by: 22.6, bx: 4.6, bust: -2, dos: 1, tete: -16, ep: 1.4 }],
    [1.72, { mat: 0.5, by: 18, bx: 1.8, bust: 6, dos: 8, tete: 4 }, 'choc'], [2, { tete: 2, by: 18.3 }], [2.35, { tete: -24, by: 20.4, bust: 4, dos: 5 }], [2.75, { tete: -24, by: 20.6, bx: 2.4 }], [3, { mat: 0.5, by: 21.6, bx: 3.6, bust: 4, tete: -8, ep: 1 }],
    [3.22, { mat: 0, by: 14.8, bx: 0.6, bust: 14, dos: 13, tete: 8 }, 'choc'], [3.5, { tete: 5, by: 15, ep: 0 }], [3.85, { tete: -22, by: 17, bust: 10, dos: 10 }], [4.1, { mma: 1, tete: -20, by: 17.6 }], [4.3, { mma: 0, by: 19.8, bx: 0, bust: 6, dos: 8, tete: 0, f1x: 8, f2x: -0.5 }],
    [4.26, { cap: -1, lp: 1, man: 0 }], [4.42, { cap: 1 }], [4.6, { man: 0.1, vu: 0, f1x: 4, f2x: -4 }], [4.95, { lp: 0, man: 1 }], [5, { mat: 0 }], [5.2, { mat: 1, vu: 1 }],
  ], { fondu: 0.4, evts: [{ t: 1.7, nom: 'mat' }, { t: 3.2, nom: 'mat' }] }),
  // Le doigt vers le rond qui manque, la tête penchée de côté, puis de l'autre : là. Encore un peu.
  montre: cles(4.2, true, [
    [0, { doigt: 1, vise: 1, m1x: 11, m1y: 8, k1: 0.6, o1: 0, bust: 3, tete: -10, m2x: -3, m2y: -11, k2: -0.8, o2: 0.3 }], [0.8, { tete: -22, bust: 5, bx: 0.6 }], [1.3, { m1x: 9, m1y: 7, tete: -20 }], [1.6, { m1x: 12, m1y: 9 }], [2, { m1x: 11, m1y: 8, tete: 2, bust: 0, bx: -1 }], [2.9, { tete: 6, bust: -2 }], [3.5, { tete: -4, bust: 2 }],
  ], { fondu: 0.4 }),
  // Trop grand. Ses mains, au-dessus du treuil, tiennent une grosse boule d'air ; il la serre, la serre encore, et montre ce qu'il en reste.
  trop_grand: cles(4.4, true, [
    [0, { m1x: 11, m1y: 15, k1: 0.6, o1: 0.7, m2x: 14, m2y: -4, k2: 0.6, o2: 0.7, bust: -4, tete: -10, ep: 1.2 }], [0.7, { m1x: 10.6, m1y: 15.6, m2x: 14, m2y: -4.6 }], [1.5, { m1x: 14, m1y: 9.4, m2x: 15.4, m2y: 1.6, bust: 4, tete: 0, ep: 0 }], [1.8, { m1x: 13.4, m1y: 10.8, m2x: 15.2, m2y: 0.4 }], [2.2, { m1x: 14.6, m1y: 7.6, m2x: 15.6, m2y: 2.6, bust: 6, tete: 4 }], [3.3, { m1x: 14.6, m1y: 7.6, m2x: 15.6, m2y: 2.6, tete: -12 }], [3.8, { bust: 2, tete: -8 }],
  ], { fondu: 0.4 }),
  // Trop petit. Une noix entre ses paumes ; il l'étire, bras ouverts, jusqu'à la bonne grosseur.
  trop_petit: cles(4.4, true, [
    [0, { m1x: 14.6, m1y: 7.6, k1: 0.6, o1: 0.7, m2x: 15.6, m2y: 2.6, k2: 0.6, o2: 0.7, bust: 6, tete: 4 }], [0.8, { tete: 6, bust: 7 }], [1.5, { m1x: 13, m1y: 12, m2x: 15, m2y: -1, bust: 1, tete: -6 }], [1.8, { m1x: 13.4, m1y: 11, m2x: 15.2, m2y: 0 }], [2.3, { m1x: 10.6, m1y: 15.6, m2x: 14, m2y: -4.6, bust: -4, tete: -12, ep: 1.2 }], [3.3, { m1x: 10.6, m1y: 15.6, m2x: 14, m2y: -4.6, tete: -14 }], [3.8, { ep: 0, bust: 2, tete: -2 }],
  ], { fondu: 0.4 }),
  tourne: { duree: CRAN, boucle: true, fondu: 0.45, evts: [{ t: 0.42, nom: 'cran' }], jeu: (t, q) => { const u = t / CRAN, a = 360 * (u + 0.07 * Math.sin(u * TAU)); Object.assign(q, POSTE, { man2: 1, f1x: 7, f2x: -7, trs: Math.sin(a * TAU / 360), trc: Math.cos(a * TAU / 360), rot: 1 }); effort(q, a, 1); } },
  // Le frein tenu. Il souffle. Il pourrait rester là mille ans.
  tient: cles(9, true, [
    [0, { mfr: 1, fr: 1, bx: -4.6, by: 19.4, bust: -13, dos: 10, tete: 4, f1x: 6, f2x: -6, ra: 2.2, rf: 0.3, k1: 0.6, k2: 0.6 }], [2.6, { tete: 10 }], [4.4, { bx: -4.2, fr: 0.94, trem: 0 }], [4.8, { trem: 0.5 }], [5.2, { bx: -5.4, fr: 1.05, bust: -17, trem: 0.3 }], [6, { bx: -4.8, trem: 0, bust: -13, fr: 1 }], [7, { tete: -4 }], [8, { tete: 2 }],
  ], { fondu: 0.6 }),
  // On lui a répondu. Il répond. Deux fois, à bout de bras, comme on salue un bateau.
  leve_deux: cles(6.4, false, [
    [0, {}], [0.35, { by: 20.4, m1x: 5, m1y: -13, bust: 7, o1: 0.4 }], [1, { m1x: 10, m1y: 15.6, k1: 0.3, o1: 0.8, by: 22, bust: -5, tete: -12 }, 'choc'], [1.3, { m1y: 15 }], [1.9, { m1x: 9, m1y: 1, bust: 3, by: 21.2 }], [2.55, { m1x: 10, m1y: 16, by: 22.2, bust: -7, tete: -16 }, 'choc'], [3, { m1y: 15.2 }], [4.4, { m1x: 10.6, m1y: 14.8, bust: -5 }], [6.4, { m1x: 10, m1y: 15.4, k1: 0.3, o1: 0.8, bust: -7, tete: -15, by: 22 }],
  ], { reprise: 3, fondu: 0.4, evts: [{ t: 0.95, nom: 'leve' }, { t: 2.5, nom: 'leve' }] }),
  // Il a vu. Un hochement de tête ; il crache dans ses mains ; trois tours, chacun plus lourd. Au bout, ça cède d'un coup.
  treuille: cles(9.4, false, [
    [0, { ...POSTE, fc: 0, man2: 0, rot: 0 }], [0.3, { tete: 16 }], [0.6, { tete: -2 }], [1, { man: 1, m1x: 8, m1y: -4, m2x: 8, m2y: -4 }], [1.35, { man: 0, tete: 18 }], [1.6, { m1x: 6.6, m1y: -3 }], [1.8, { m1x: 9, m1y: -4 }], [2, { m1x: 6.6, m1y: -3 }], [2.1, { man: 0, man2: 0 }], [2.45, { man: 1, man2: 1, f1x: 7, f2x: -7 }],
    [7.2, { man2: 1 }], [7.5, { man: 1, bust: -4, bx: -4, by: 21, tete: -6, dos: 4 }], [7.8, { man2: 0, bust: 6 }], [8.4, { bust: 10, dos: 10, bx: 0.6, tete: 20, cou: 14 }], [9.4, { ...POSTE, bust: 9, dos: 10, bx: 0.4, tete: 22, cou: 14, f1x: 7, f2x: -7, man2: 0 }],
  ], { fondu: 0.35, evts: [{ t: 3.5, nom: 'cran' }, { t: 5.1, nom: 'cran' }, { t: 6.9, nom: 'cran' }, { t: 7.35, nom: 'ouvert' }], plus: (t, q) => {
    // chaque tour part vite et peine en remontant ; la manivelle garde sa place d'un tour à l'autre
    const T0 = [2.5, 3.7, 5.35, 7.35]; let a = 0; for (let k = 0; k < 3; k++) { const u = borne((t - T0[k]!) / (T0[k + 1]! - T0[k]!)); a += u < 1 ? u * u * (1.6 - 0.6 * u) : 1; }
    const f = lisse(2.4, 2.7, t) * (1 - lisse(7.2, 7.5, t)), g = 120 + 360 * a; q.rot = 1; q.trs = Math.sin(g * TAU / 360); q.trc = Math.cos(g * TAU / 360); effort(q, g, f); q.trem = 0.5 * lisse(5.6, 6.6, t) * f;
  } }),
  // La casquette contre la poitrine. Il a fait ce qu'il avait à faire.
  s_efface: cles(5, false, [
    [0, { cq: 0 }], [0.5, { m1x: 5, m1y: 4 }], [0.9, { m1x: 3, m1y: 13, k1: 0.8, o1: 0, cq: 0, tete: 6 }], [1.05, { cq: 0 }], [1.25, { cq: 1 }], [1.9, { m1x: 9, m1y: 2 }], [2.5, { m1x: 6.4, m1y: -6, k1: 1, tete: 16, cou: 12 }], [3.4, { tete: 24, bust: 5, ep: -0.6 }], [5, { cq: 1, m1x: 6.4, m1y: -6, k1: 1, o1: 0, tete: 23, cou: 12, bust: 5, ep: -0.6 }],
  ], { fondu: 0.6, evts: [{ t: 1.1, nom: 'chapeau' }] }),
  marche: { duree: 1.02, boucle: true, vitesse: vitesse(6.6, 0.6, 1.02), fondu: 0.4, evts: [{ t: 0.02, nom: 'pas' }, { t: 0.53, nom: 'pas' }], jeu: (t, q) => { const f = t / 1.02, s = Math.sin(f * TAU); Object.assign(q, { by: 21.6, bust: 6, tete: 3, m1x: 2 - 6 * s, m2x: 2 + 6 * s, m1y: -16.6, m2y: -16.6 }); pas(f, q, 6.6, 2.2, { bob: 1.3 }); } },
};

// Devant plus petit que lui, il se découvre. La casquette descend contre la poitrine, l'autre main vient dessus, et le dos s'arrondit. Il reste comme ça. (ôtée : 0,9 s ; elle y est : 1,7 s)
anims.casquette_basse = cles(8, false, [
  [0, { cq: 0, cqa: 10 }], [0.25, { by: 22, tete: -4, m1x: 5, m1y: -8 }], [0.62, { m1x: 6.6, m1y: 9, k1: 0.9, o1: 0.4, tete: 4 }], [0.78, { o1: 0, cq: 0, m1x: 6, cqa: 10 }], [0.96, { cq: 1, m1x: 9.6, m1y: 14, k1: 0.6, tete: -4, cqa: 12 }], [1.2, { cqa: 30, m1x: 13, m1y: 7 }], [1.74, { m1x: 11, m1y: -9.4, k1: 0.9, cqa: 112 }], [1.6, { m2x: 4, m2y: -14 }], [2.1, { m2x: 11, m2y: -10.4, k2: 0.9, o2: 0 }], [1.9, { bust: 1, tete: 12, cou: 12 }], [2.5, { bust: 3, dos: 9, tete: 24, ep: -0.6, by: 21.4 }],
  [2.8, { m1x: 11, m1y: -9.4, m2x: 11, m2y: -10.4, cqa: 112 }], [4.4, { ep: 0.8, tete: 22 }], [5.2, { cqa: 118 }], [5.4, { ep: -0.6, tete: 12 }], [5.7, { cqa: 106 }], [6.4, { tete: 14 }], [8, { cq: 1, cqa: 112, m1x: 11, m1y: -9.4, k1: 0.9, o1: 0, m2x: 11, m2y: -10.4, k2: 0.9, o2: 0, bust: 3, dos: 9, tete: 24, cou: 12, ep: -0.6, by: 21.4 }],
], { reprise: 2.8, fondu: 0.5, evts: [{ t: 0.86, nom: 'chapeau' }] });
// Un salut d'homme de métier : la casquette, deux doigts plus haut que la tête, un hochement, et on la revisse. (en l'air : 1 à 1,9 s)
anims.casquette_leve = cles(3.4, false, [
  [0, { cq: 0, cqa: 0 }], [0.22, { by: 21, m1x: 5, m1y: -8 }], [0.6, { m1x: 7, m1y: 9, k1: 0.9, o1: 0.4 }], [0.72, { o1: 0, cq: 0, m1x: 6.4 }], [0.86, { cq: 1, cqa: 4 }], [1.05, { m1x: 11.4, m1y: 13, k1: 0.6, by: 22, bust: -3, tete: -4, cqa: -14 }], [1.35, { tete: 16, bust: 3, cou: 11, cqa: 16 }], [1.65, { tete: 14, cqa: 10 }], [1.9, { tete: -2, bust: 0, cou: 8, m1x: 11, m1y: 13 }],
  [2.2, { cq: 1, m1x: 7, m1y: 11.4, k1: 0.9, cqa: 4 }], [2.34, { cq: 0 }], [2.44, { m1y: 8.6, tete: 7 }, 'choc'], [2.55, { m1x: 7.6 }], [2.66, { m1x: 6, tete: 4 }], [3, { m1x: 5, m1y: -9 }], [3.4, { m1x: 2, m1y: -17.4 }],
], { fondu: 0.4, evts: [{ t: 0.8, nom: 'chapeau' }, { t: 2.36, nom: 'chapeau' }] });

// ───────────────────────── COUPE ─────────────────────────
/** la manivelle est gardée en sinus et cosinus quand elle tourne : un angle qui repasse par zéro ferait un tour à l'envers dans les raccords. `s` : le bord d'où il se montre, car le treuil, lui, ne se retourne pas */
const poignee = (q: PuppetPose, s = 1) => { const r = borne(q.rot!), d = dir(q.tr!), x = mel(d.u, q.trs!, r), y = mel(d.v, q.trc!, r), l = Math.hypot(x, y) || 1, o = va(AXE, p(x / l, y / l), T.r); return p(o.u * s, o.v); };
/** la lampe sur pied, derrière lui : son axe, et la hauteur de sa flamme, qui reste au-dessus de la vraie roue posée devant */
const PIED = 21, tige = (q: PuppetPose) => 36 + 16 * borne(q.mat!);
const levier = (q: PuppetPose) => { const o = p(T.x + 3, 4), a = -12 - 26 * q.fr!; return { o, bout: va(o, dir(a), 25) }; };

/** Ce qui n'est pas lui : le treuil, la lampe. Rien de cela ne plie ni ne fond. */
function meuble(pl: Plume, _: Corps, i: Instant) {
  const q = i.q, s = i.bord ?? 1, o = (a: P) => p(a.u * s, a.v);
  if (i.forme !== 1) {
    const h = poignee(q), l = levier(q); pl.membre(o(l.o), 0.8, o(l.bout), 0.8); pl.rond(o(l.bout), 1.3); pl.membre(o(p(AXE.u - 4, 0)), 0.9, o(AXE), 0.9); pl.membre(o(p(AXE.u + 4.6, 0)), 0.9, o(AXE), 0.9); pl.trait(o(p(AXE.u - 2.6, 8)), o(p(AXE.u + 3, 8)));
    // une roue à six bras, une poignée sur la jante
    const g = angle(AXE, h), j = Array.from({ length: 18 }, (_, k) => o(va(AXE, dir(g + k * 20), T.r + 0.8))); j.forEach((a, k) => pl.membre(a, 0.7, j[(k + 1) % 18]!, 0.7)); for (const k of [0, 3, 6]) pl.trait(j[k]!, j[k + 9]!); pl.rond(o(AXE), 1.8); pl.membre(o(va(h, p(-1, 0))), 1.3, o(va(h, p(1.6, 0))), 1.2);
  }
  if (q.lp! > 0.04) perche(pl, -PIED * s, tige(q), borne(q.lp!));
}
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb), t = (x: number, y: number) => dans(c.taille, (c.aBuste + c.aBassin) / 2, x, y, c.tb), b = (x: number, y: number) => dans(c.bassin, c.aBassin, x, y, c.tb), r = c.air * q.ra! * 0.4;
  bras(pl, c, 2, 0, 0);
  // des jambes de pantalon trop larges, cassées sur des brodequins
  for (const [g, h, f, l, v] of [[c.ge2, c.ch2, c.pi2, 0, c.s2], [c.ge1, c.ch1, c.pi1, 60, c.s1]] as const) {
    pl.membre(b(0, -0.6), 4.2, g, 2.8, l); pl.membre(g, 2.8, entre(g, h, 0.8), 2.5, l);
    const s = (x: number, y: number) => dans(h, -f * v, x * v, y); if (Math.abs(v) < 1) pl.rond(h, 2); pl.plein([s(-2, 2), s(-2.2, -2), s(6, -2), s(5.8, -0.4), s(2.6, 0.8), s(1.8, 2)]);
  }
  // le ventre, les bretelles, le rouleau de corde
  buste(pl, c, { hanche: 4.4, taille: 4.4, poitrine: 4.4, dos: 3.8, epaule: 4 }); pl.doux([b(3.6, -1), t(6 + r, 0.6), t(6 + r, 3.4), n(4.8 + r, -5), n(2.4, -1), t(0, 2)]);
  pl.galon(n(2.6, -1), t(3.4, -2), 2, 120); const k = i.c.corde!.pts[1]!; pl.rond(k, 5, 60); for (let x = -2.4; x < 2.5; x += 0.6) for (let y = -2.4; y < 2.5; y += 0.6) if (x * x + y * y < 6) pl.ajour(va(k, p(x, y)));
  tete(pl, c, i); bras(pl, c, 1, q.doigt!, 100);
}
/** Un pied, un fourreau, la tige qui en sort ; en haut la lampe, le jour de sa flamme au milieu. `k` : elle sort du plancher comme une encre qui monte, une flaque, un fil, puis la lampe qui s'arrondit au bout. */
function perche(pl: Plume, x0: number, h1: number, k: number) {
  const f = lisse(0, 0.35, k), m = lisse(0.15, 0.85, k), g = lisse(0.5, 1, k), h = mel(1, h1, m), o = (x: number, y: number) => p(x0 + x, y), t = (x: number, y: number) => o(x * mel(0.2, 1, g), h + y * mel(0.35, 1, g)), v = Math.min(15, h);
  pl.plein([o(-5 * f, 0), o(5 * f, 0), o(3.6 * f, 1.8 * f), o(1, 2.6 * f), o(-1, 2.6 * f), o(-3.6 * f, 1.8 * f)]); pl.membre(o(0, 0), 1.1 * f, o(0, v), 1.1 * m); if (v > 14) pl.membre(o(0, 14), 1.7, o(0, 15.4), 1.7); pl.membre(o(0, 0), 0.55, o(0, h - 3 * g), 0.55 + 0.5 * m * (1 - g));
  pl.plein([t(-3.4, -3.6), t(3.4, -3.6), t(2.8, -2.2), t(3, 3.4), t(1.4, 5.6), t(-1.4, 5.6), t(-3, 3.4), t(-2.8, -2.2)]); if (g > 0.9) for (let y = -1.2; y < 2.6; y += 0.6) for (let x = -1.2; x < 1.3; x += 0.6) pl.ajour(o(x, h + y), 235); if (g > 0.1) pl.halo(o(0, h + 1), 7 * g, 50);
}
/** la manche roulée au coude, l'avant-bras nu */
function bras(pl: Plume, c: Corps, n: 1 | 2, doigt: number, l: number) {
  const [e, k, m, a, o] = n === 1 ? [c.ep1, c.co1, c.po1, c.am1, c.o1] : [c.ep2, c.co2, c.po2, c.am2, c.o2];
  pl.membre(e, 3.1, k, 2.3, l); pl.membre(entre(e, k, 0.86), 2.7, k, 2.5, l); pl.membre(k, 1.9, entre(k, m, 0.4), 2, l); pl.membre(entre(k, m, 0.4), 2, m, 1.2, l); pl.main(m, a, o, 1.1, l); if (doigt > 0.4) pl.membre(va(m, dir(a), 1.4), 0.75, va(m, dir(a), 2 + 3.6 * doigt), 0.6);
}
function tete(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, face = q.fc! > 0.5, h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, face ? 1 : c.tf), cq = borne(q.cq!); pl.membre(c.nuque, 2.4, c.crane, 2.6);
  if (face) { pl.doux([h(-4.4, 1), h(-3.8, 3.8), h(0, 4.8), h(3.8, 3.8), h(4.4, 1), h(3.8, -2.4), h(1.6, -4.2), h(-1.6, -4.2), h(-3.8, -2.4)]); pl.membre(h(-1.6, -1.8), 1, h(-3.6, -3), 0.6); pl.membre(h(1.6, -1.8), 1, h(3.6, -3), 0.6); }
  else { pl.plein([h(-1, 4.6), h(2.6, 3.8), h(3.8, 1.8), h(5.8, 0.8), h(6, -0.8), h(4.2, -1.2), h(5.4, -3.6), h(3.2, -3.4), h(2.6, -4.6), h(-0.6, -4.4), h(-3.6, -2.4), h(-4.4, 0.6), h(-3.6, 3.4)]); }
  // la casquette, et son ombre à elle
  const m = va(c.po1, p(0.6, 1.2)), g = (x: number, y: number) => entre(h(x, y), dans(m, q.cqa!, x * 0.9, y - 4), cq);
  if (face) pl.plein([g(-5.4, 2.6), g(-5, 5.4), g(-2, 6.8), g(2, 6.8), g(5, 5.4), g(5.4, 2.6), g(3.4, 1.6), g(-3.4, 1.6)]); else pl.plein([g(-5.2, 2.4), g(-5.4, 5), g(-2.4, 6.6), g(2.4, 6.4), g(4.8, 4.6), g(8.4, 3), g(8, 2), g(3.6, 2.4)]);
}

const corps = humain({
  hauteur: 54, base, anims, gabarit,
  liens: { corde: { n: 1, l: 4, a: 182, suit: 0, hz: 1.8, z: 0.22 } },
  attaches: c => ({ corde: { o: dans(c.bassin, c.aBassin, -4.6, 0, c.tb) } }), volte: { crane: 4 },
  preparer(q, i) {
    // ses mains suivent la manivelle, le frein, ou la balance
    const s = i.bord ?? 1, h = poignee(q, s), l = levier(q).bout, f = borne(q.mfr!), m = Math.max(borne(q.man!), f), n0 = Math.max(borne(q.man2!), f), a1 = entre(va(h, p(-1, 0)), va(l, p(-0.6, -0.6)), f), a2 = entre(va(h, p(1.2, 0)), va(l, p(0.4, -3.6)), f);
    if (m > 0) { q.c1 = m; q.t1x = a1.u; q.t1y = a1.v; q.a1 = mel(q.a1!, 60 * s, m); q.o1 = q.o1! * (1 - m); } if (n0 > 0) { q.c2 = n0; q.t2x = a2.u; q.t2y = a2.v; q.a2 = mel(q.a2!, 60 * s, n0); q.o2 = q.o2! * (1 - n0); }
    // le mât. En passant de l'un à l'autre les mains vont du mât à la manivelle : chacun tire selon ce qu'il tient encore, aucun ne lâche d'un coup
    const k = borne(q.mma!); if (k > 0) {
      const t = tige(q), x = -PIED * s; for (const [n, tenu, u, v] of [['1', m, x - 0.6, t - 13.4], ['2', n0, x - 0.4, t - 8.6]] as const) { const g = k / (k + tenu); q['c' + n] = Math.max(k, tenu); q[`t${n}x`] = tenu ? mel(q[`t${n}x`]!, u, g) : u; q[`t${n}y`] = tenu ? mel(q[`t${n}y`]!, v, g) : v; q['a' + n] = mel(q['a' + n]!, 84, k); q['o' + n] = q['o' + n]! * (1 - k); }
    }
    const b = q.bal!; if (b) { q.m1y = q.m1y! + 6.4 * b; q.m2y = q.m2y! - 6.4 * b; q.bust = q.bust! + 7 * b; q.tete = q.tete! + 9 * Math.abs(b); q.bx = q.bx! + 0.8 * b; }
  },
  viser(q, cible, k) { const w = k * q.vise!, d = Math.max(0.1, Math.hypot(cible.u, cible.v - 36)); q.m1x = mel(q.m1x!, cible.u / d * 17, w); q.m1y = mel(q.m1y!, (cible.v - 36) / d * 17, w); },
  oeil: (c, i) => i.q.fc! > 0.5 ? [dans(c.crane, c.aTete, -1.7, 0.4), dans(c.crane, c.aTete, 1.9, 0.4)] : [dans(c.crane, c.aTete, 2.4, 0.8, c.tf)],
  points: (c, i) => ({ main: c.po1, tete: c.crane, manivelle: poignee(i.q, i.bord) }), encre: 1,
  dessiner, meuble,
});
export const machiniste: Personnage<Corps> = {
  ...corps,
  // la main basse va du côté de ce qu'il regarde
  regarder(q, cible, tete, k, dos) { if (q.bal && cible.u < 0) q.bal = mel(q.bal, -q.bal, k); corps.regarder(q, cible, tete, k * borne(q.vu!) * (q.fc! > 0.5 ? 0.3 : 1), dos); },
};
