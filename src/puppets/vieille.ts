/**
 * LA VIEILLE FEMME. En buste à sa fenêtre, de profil, tournée vers la rue. Origine : le milieu du bord de l'appui.
 * Le dos s'est voûté, les mains sont restées adroites, la tête est droite dès qu'elle espère quelque chose : c'est là qu'on voit qui elle a été.
 * `forme` 1 : la lampe est sur l'appui dans tous les gestes. Sans elle, une lampe du décor peut se poser au même endroit (CONTACT.lampeVieille).
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, lisse, mel, plus, TAU, type Anim, type Cle } from './pose';
import type { Plume } from './plume';
import { buste, humain } from './humain';
import { dans, dir, entre, p, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { fumee } from './lampe';
import { CONTACT } from './contacts';
import { PRISE } from '../art/models/lanterne.fenetre';

const gabarit: Gabarit = { cuisse: 12, tibia: 12, reins: 5.4, buste: 10.2, cou: 3.8, crane: 4.3, bras: 9, avant: 8.4, carrure: 1 };
/** loin : 0 à l'appui, 1 au fond de la pièce · lampe : elle est là · prise : 0 posée, 1 en main · fl flamme · fume : âge de la fumée · rid rideau tiré, bord : 1 = le bord suit sa main · bouche */
const base: PuppetPose = {
  ...REPOS, by: -1, bx: -6, bust: 9, dos: 20, cou: 18, tete: 6, m1x: 6, m1y: -9, m2x: 7, m2y: -8, a1: 40, a2: 40, o1: 0.1, o2: 0.1, rf: 0.22, ra: 0.9,
  loin: 0, lampe: 0, prise: 0, fl: 1, fume: -1, rid: 0, bord: 0, bouche: 0, cap: 1,
};
const { cles } = atelier(base), L = CONTACT.lampeVieille, R = CONTACT.rideau, /** s, quand elle s'en va */ PETIT_PAS = 0.66;

// ───────────────────────── JEU ─────────────────────────
/** les avant-bras croisés sur la pierre, tout le poids dessus */
const accoudee: PuppetPose = { by: -0.6, bx: -7, bust: 15, dos: 21, cou: 14, tete: 4, c1: 1, c2: 1, t1x: 7.6, t1y: 1.5, t2x: 4.4, t2y: 1.6, a1: 88, a2: 92, o1: 0.14, o2: 0.1 };
/** des heures ainsi : le buste levé, un coude sur la pierre, la joue dans la main. Penchée de tout son long, on la prenait pour une bête couchée */
const songeuse: PuppetPose = { ...accoudee, by: 0.2, bx: -7, bust: 6, dos: 17, cou: 16, tete: 7, c2: 0, m2x: 6.2, m2y: 2.2, a2: -10, o2: 0.2, k2: 1 };
const droite: PuppetPose = { by: 0.8, bx: -4.6, bust: 1, dos: 11, cou: 12, tete: -2, c1: 0, c2: 1, t2x: 5, t2y: 1.5, a2: 95, o2: 0.1 };
/** la lampe tenue par le pied, contre elle */
const tient: PuppetPose = { ...droite, lampe: 1, prise: 1, m1x: 11, m1y: -5, a1: 0, o1: 0, k1: 1 };

// ───────────────────────── LA LANTERNE DE SA FENÊTRE ─────────────────────────
/** Où sa main se ferme sur l'anneau (depuis le milieu du pied, unités du corps), dans quel sens ; puis ses deux levées, le creux entre elles, et le bras qui fatigue. `b` : de combien le buste suit le bras ; `garde` : les deux mains autour ; `eteint` : la main qui l'éteint. */
const U = 1.15, PAUME = 1.5, m = { g: p(PRISE.x / U, PRISE.z / U), a: 104, k: 0.2, haut: [15.6, 23.6], creux: [15, 5.4], las: [16.2, 20.4], aHaut: 72, b: 9, garde: { t1x: L + 5.8, t1y: 6, a1: -6, t2x: L - 6, t2y: 4.6, a2: 20 }, eteint: { t1x: L + 6, t1y: 7, a1: -10, o1: 0.4 } } satisfies { g: P; a: number; k: number; haut: [number, number]; creux: [number, number]; las: [number, number]; aHaut: number; b: number; garde: PuppetPose; eteint: PuppetPose };
const pris: PuppetPose = { t1x: L + m.g.u - dir(m.a).u * PAUME, t1y: m.g.v - dir(m.a).v * PAUME, a1: m.a }, en = ([x, y]: [number, number]): PuppetPose => ({ m1x: x, m1y: y });

const anims: Record<string, Anim> = {
  // Des années de cette place. Le pouce frotte la pierre, la tête suit quelqu'un, revient. Une fois, elle croit reconnaître un pas.
  attend: cles(13, true, [
    [0, songeuse], [1.6, { tete: 8 }], [2, { t1x: 8.6 }], [2.5, { t1x: 7.4 }], [3, { t1x: 8.6 }], [3.5, { t1x: 7.6 }], [4.4, { tete: 13, cou: 18 }], [6.2, { tete: 14, cou: 18, bust: 7.4 }], [7, { bust: 6.6, dos: 17, tete: 12 }],
    [7.35, { tete: -4, cou: 8, bust: 1, dos: 12, by: 1.2, c2: 1, t2x: 4.4, t2y: 1.6, a2: 92, o2: 0.1 }], [9.4, { tete: -5, cou: 8, bust: 1.6, dos: 12, by: 1.2 }], [10.6, { ...songeuse, tete: 9, bust: 7 }], [11.8, { tete: 10 }],
  ]),
  // La main en visière tremble un peu ; le regard va lentement, sans rien sauter.
  main_en_visiere: cles(7, false, [
    [0, { ...accoudee }], [0.35, { bust: 16.4, by: -1 }], [0.75, { c1: 0, m1x: 9, m1y: 4, k1: 0.5 }], [1.15, { by: 0.4, bust: 8, dos: 14, cou: 16, tete: -2, m1x: 9.6, m1y: 9.6, a1: 26, o1: 0.13, k1: -0.4, bx: -6.4 }], [1.3, { c1: 0 }],
    [2.4, { tete: 4, bust: 10 }], [3.6, { tete: -4, bust: 12, cou: 20 }], [4.9, { tete: -6, bust: 14, bx: -5.6 }], [6, { tete: 2, bust: 11 }], [7, { tete: -2, bust: 9, bx: -6.4, cou: 16, c1: 0, by: 0.4, dos: 14, m1x: 9.6, m1y: 9.6, a1: 26, o1: 0.13, k1: -0.4 }],
  ], { reprise: 1.6, fondu: 0.3, plus: (t, q) => { q.trem = 0.28 * lisse(0.9, 1.3, t); q.rf = 0.4; } }),
  // Une fois, deux fois, et rester là, la lampe à bout de bras, jusqu'à ce que le bras ne puisse plus.
  leve_lampe_deux: cles(10.35, false, [
    [0, { ...accoudee, lampe: 1, prise: 0 }], [0.4, { bust: 15, tete: 10 }], [0.86, { c1: 1, ...pris, o1: 0.5, bust: 18, tete: 14 }], [0.97, { prise: 0, ...pris }], [1.07, { prise: 1, o1: 0 }], [1.24, { c1: 1, ...pris, bust: 16, by: -0.6 }], [1.62, { c1: 0, m1x: m.creux[0], m1y: m.creux[1] + 2, k1: m.k, bust: 6, dos: 12, by: -0.4, a1: m.a }],
    [2.1, { ...tient, a1: m.aHaut, ...en(m.haut), tete: -10, cou: 6, k1: m.k * 0.5, bust: 1 + m.b, bx: -4.6 + m.b * 0.3 }], [2.4, { m1y: m.haut[1] - 0.4 }], [2.98, { ...en(m.creux), a1: m.a, by: -0.6, bust: 6, tete: -2 }], [3.18, en(m.creux)], [3.78, { ...en(m.haut), m1y: m.haut[1] + 1, a1: m.aHaut, by: 1.2, bust: m.b - 1, tete: -12 }],
    [4.95, { ...en(m.haut), by: 0.8 }], [7.35, { ...en(m.las), bust: 3 + m.b, dos: 13, tete: -9 }], [7.85, { m1x: (m.haut[0] + m.las[0]) / 2, m1y: (m.haut[1] + m.las[1]) / 2 + 0.6, bust: 1 + m.b, dos: 11, tete: -11 }], [10.35, { ...en(m.las), bust: 3 + m.b, dos: 13, tete: -8, prise: 1, by: 0.4 }],
  ], { reprise: 5.35, fondu: 0.6, evts: [{ t: 1.01, nom: 'prend' }, { t: 2, nom: 'leve' }, { t: 3.66, nom: 'leve' }], plus: (t, q) => { q.trem = 0.4 * lisse(4.75, 7.35, t); q.rf = 0.5; } }),
  // Le bras redescend, la main retrouve la pierre avant la lampe ; elle la lâche doigt après doigt, et reprend sa place. À jouer dès qu'elle l'a en main et doit faire autre chose.
  repose_lampe: cles(3.2, false, [
    [0, { ...tient, ...en(m.las), a1: m.aHaut, bust: 3 + m.b, bx: -4.6 + m.b * 0.3, dos: 13, tete: -8, prise: 1 }], [0.55, { c1: 0, m1x: m.creux[0], m1y: m.creux[1] + 2, a1: m.a, k1: m.k, bust: 7, dos: 13, tete: 4, cou: 12, by: -0.2 }], [0.95, { c1: 1, ...pris, t1y: pris.t1y! + 1.6, bust: 18, dos: 19, tete: 15, by: -0.6, bx: -6 }], [1.12, { prise: 1, ...pris }, 'choc'], [1.2, { prise: 0, o1: 0.1 }],
    [1.6, { o1: 0.5, t1x: pris.t1x! - 0.6, t1y: pris.t1y! + 0.6 }], [2.1, { t1x: L - 6, t1y: 2, a1: 84, bust: 15, tete: 10 }], [3.2, { ...songeuse, lampe: 1, prise: 0 }],
  ], { fondu: 0.35, evts: [{ t: 1.12, nom: 'pose' }] }),
  // On touche à sa lampe : les deux mains autour, elle la garde contre elle. Puis elle regarde là-bas, comme pour dire à qui elle est.
  garde_lampe: cles(5.4, false, [
    [0, accoudee], [0.12, { ep: 1.4, tete: -2 }, 'choc'], [0.6, { c1: 1, c2: 1, o1: 0.36, o2: 0.24, ...m.garde, bust: 22, dos: 21, by: -1.4, bx: -5.6, cou: 17, tete: 14, ep: 0.6 }], [1.9, { tete: 17, bust: 23 }],
    [2.5, { tete: -8, cou: 10, bust: 17, dos: 15, by: -0.6, ep: 0 }], [4.2, { tete: -6, bust: 16.4 }], [4.7, { c1: 1, t1x: 9, t1y: 1.6, t2x: 5, t2y: 1.6, a1: 88, a2: 92, tete: 0 }], [5.4, accoudee],
  ], { fondu: 0.25 }),
  // Elle n'attend plus, ou bien elle rentre se coucher : le geste est le même. Il accroche au milieu, elle finit d'un coup sec.
  tire_rideau: cles(3.4, false, [
    [0, accoudee], [0.2, { rid: 0 }], [0.6, { ...droite, bust: 5, c1: 1, t1x: 11, t1y: 23, a1: 40, k1: 0.4, tete: 0, rid: 0.09 }], [0.95, { t1x: R - 3.4, t1y: 25.6, a1: 70, o1: 0.5, bust: 15, bx: -1.6, tete: -6, rid: 0.09 }], [1, { bord: 0 }], [1.1, { o1: 0, bord: 1, t1x: R - 3.6, rid: 0.09 }], [1.75, { t1x: 7.4, t1y: 25, bust: 0, bx: -4.6, a1: 20, tete: 4 }], [2.05, { t1x: 7, t1y: 25, k1: 0.4 }], [2.2, { bord: 1, rid: 0.5 }],
    [2.45, { t1x: -9, t1y: 23, rid: 0.7, bust: -5, bx: -6, a1: -30, k1: 0.2, tete: 12 }, 'choc'], [2.8, { rid: 1, bord: 0, tete: 18, dos: 14 }], [3.4, { c1: 1, t1x: -5.4, t1y: 19, bust: 2, dos: 18, tete: 22, o1: 0.1, rid: 1 }],
  ], { evts: [{ t: 1.12, nom: 'rideau' }, { t: 2.1, nom: 'rideau' }] }),
  // Elle met la main derrière la flamme, comme on tient une joue. Elle garde la tête baissée un moment après.
  souffle: cles(5, false, [
    [0, { ...accoudee, lampe: 1 }], [0.7, { by: -0.6, bust: 11, dos: 17, tete: -3, c1: 1, t1x: 9, t1y: 5 }], [1.3, { by: -2, bx: -5.4, bust: 26, dos: 24, cou: 14, tete: 28, ...m.eteint, bouche: 0 }], [1.7, { ra: 2 }],
    [1.9, { bouche: 0.6, bust: 28, tete: 29, fl: 1, fume: -1 }], [2, { fl: 0.5 }], [2.1, { fl: 0.8 }], [2.25, { fl: 0, bouche: 0.5 }], [2.26, { fume: 0 }, 'lin'], [2.6, { bouche: 0, ra: 0.9, bust: 28, tete: 30, ...m.eteint }], [3.4, { tete: 34, bust: 27, t1x: L - 6, t1y: 3, a1: 60 }],
    [5, { fume: 2.74, tete: 26, bust: 22, dos: 24, by: -1.4, bx: -6.6, t1x: 8.6, t1y: 1.5, a1: 88, cou: 16 }, 'lin'],
  ], { reprise: 4.9, evts: [{ t: 1.88, nom: 'souffle' }, { t: 2.2, nom: 'eteint' }] }),
  // Quelqu'un. Les mains poussent la pierre, le dos se défait de toutes ses années, un cran après l'autre.
  se_redresse: cles(4, false, [
    [0, accoudee], [0.12, { ep: 1.6, tete: -4 }, 'choc'], [0.5, { ep: 0.8, tete: -6, cou: 8 }], [0.6, { t1x: 7, t2x: 4, a1: 100, by: -0.6, bust: 15 }], [1.3, { by: 0.6, bust: 7, dos: 16, bx: -6.4, t1x: 6.4 }], [1.6, { by: 0.4 }], [2.4, { ...droite, c1: 1, bust: -1, dos: 8, by: 1.8, tete: -6, cou: 9, ep: 0, bx: -5 }], [2.7, { c1: 0.5 }],
    [3.1, { c1: 0, m1x: 3.4, m1y: -2.6, a1: -40, o1: 0.4, k1: 1, bust: -2 }], [4, { tete: -7, by: 2, bust: -1.4 }],
  ], { reprise: 3.1, fondu: 0.7 }), // la main redescend du front sans claquer sur la pierre ; le sursaut, lui, est dans les épaules
  // Un rire qui la surprend. Les épaules d'abord, la main sur la bouche par habitude, puis tant pis pour la main.
  rit: cles(4.6, false, [
    [0, { ...droite, m1x: 6, m1y: -8 }], [0.3, { ep: 1.2, tete: 6 }], [0.7, { m1x: 5, m1y: 5.6, a1: -10, o1: 0.13, k1: 1, bust: 6, dos: 15, tete: 16, bouche: 0.3 }], [1.8, { m1x: 5, m1y: 5.4, tete: 14, bust: 6 }], [2.3, { m1x: 3.6, m1y: -3.4, a1: -40, bust: -5, dos: 6, tete: -16, cou: 6, bouche: 0.9, ep: 0.6 }],
    [3.4, { tete: -6, bouche: 0.35, bust: -1, dos: 9 }], [4.6, { tete: -16, bouche: 0.9, bust: -5, dos: 6, m1x: 3.6, m1y: -3.4, a1: -40, cou: 6, ep: 0.6 }],
  ], { reprise: 2.3, fondu: 0.3, plus: (t, q) => { const s = Math.abs(Math.sin(t * TAU * 5 / 2.3)) * lisse(0.2, 0.7, t) * (0.65 + 0.35 * Math.sin(t * TAU / 1.15)); plus(q, 'ep', 1.1 * s); plus(q, 'by', 0.5 * s); plus(q, 'tete', -4 * s); } }),
  // Les deux bras par-dessus l'appui. Elle ne peut pas aller plus loin, et ses mains continuent.
  tend_les_bras: cles(4.4, false, [
    [0, { ...droite }], [0.35, { by: -0.6, bust: 4, m1x: 5, m1y: -3, m2x: 6, m2y: -2, k1: 1, k2: 1, c2: 0 }], [1.05, { by: 0.6, bx: -2.6, bust: 20, dos: 8, cou: 6, tete: -10, m1x: 15.6, m1y: 1.6, m2x: 15, m2y: 5.6, a1: -8, a2: -14, o1: 0.8, o2: 0.8, k1: 0.5, k2: 0.5 }, 'choc'],
    [2, { bust: 23, bx: -1.6, m1x: 16.4, m1y: 2.4 }], [2.7, { bust: 21, m1x: 15.4, m1y: 0.8, m2x: 15.6, m2y: 6 }], [3.5, { bust: 23.6, m1x: 16.6, m1y: 2.6, m2x: 15.2, m2y: 5 }], [4.4, { bust: 22, bx: -1.8, m1x: 16, m1y: 1.8, m2x: 15, m2y: 5.6 }],
  ], { reprise: 1.4, fondu: 0.2, plus: (t, q) => { q.trem = 0.55 * lisse(0.9, 1.6, t); q.rf = 0.6; } }),
  // Elle se détourne, regarde une dernière fois par-dessus son épaule. Puis la pièce la prend, un petit pas après l'autre : plus petite, et elle penche du côté du pied qui porte. Le lieu la fait pâlir.
  s_en_va: cles(6.8, false, [
    [0, { ...accoudee }], [0.8, { ...droite, bust: 5, dos: 18, tete: 14, cou: 18, c1: 0 }], [1.2, { cap: 1 }], [1.7, { cap: -1, loin: 0 }], [2.6, { tf: 1, tete: 12, loin: 0.08, c2: 0 }], [3.05, { tf: -1, tete: 4 }], [3.6, { tf: -1, tete: 6 }], [4, { tf: 1, tete: 16, loin: 0.1 }],
    ...[0.32, 0.56, 0.79, 1].map((loin, k): Cle => [4.5 + k * PETIT_PAS, { loin }]), ...[0.13, 0.36, 0.6, 0.83].map((loin, k): Cle => [4.14 + k * PETIT_PAS, { loin }]), [6.8, { tete: 18, cap: -1, loin: 1 }],
  ], { evts: [{ t: 6.7, nom: 'partie' }], plus: (t, q) => { const k = lisse(3.9, 4.3, t), a = (t - 4) * Math.PI / PETIT_PAS; plus(q, 'bx', 1.3 * k * Math.sin(a)); plus(q, 'bust', 3.4 * k * Math.sin(a)); plus(q, 'by', 0.9 * k * Math.abs(Math.sin(a))); } }),
};

// ───────────────────────── COUPE ─────────────────────────
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, fr = ch.chale!.pts, n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y, c.tb);
  if (q.loin! < 0.97) {
    bras(pl, c, 2, 0);
    // jupe ample : l'appui la coupe à la taille
    pl.plein([dans(c.taille, c.aBassin, 3.8 - 0.4 * c.tb, 0.6), p(c.bassin.u + 5.7 - 0.7 * c.tb, -1), p(c.bassin.u - 5.7 - 0.7 * c.tb, -1), dans(c.taille, c.aBassin, -3.8 - 0.4 * c.tb, 0.6)]);
    buste(pl, c, { hanche: 4.6, taille: 3.4, poitrine: 4.2, dos: 3.6, epaule: 3 });
    pl.membre(n(0, -1), 1.7, entre(c.nuque, c.crane, 0.7), 1.35);
    tete(pl, c, q.bouche!, ch);
    // le châle : croisé devant, une pointe dans le dos, des franges, et la dentelle qu'elle a faite elle-même
    pl.doux([n(2.4, 0.8), n(-1.6, 1.4), n(-4.4, -1.4), n(-5, -5.4), fr[1]!, fr[2]!, dans(c.taille, c.aBuste, 0.4, 0.4, c.tb), n(4.8, -7.4), n(4, -3)]);
    pl.galon(n(-3.6, -3), va(fr[2]!, p(1.6, 2.4)), 2, 200); pl.galon(n(2, -0.6), n(1.4, -7.4), 2, 200);
    for (const k of [0.1, 0.45, 0.8]) { const f = entre(fr[1]!, fr[2]!, k); if (f.v > 2.5) pl.trait(f, p(f.u - 0.8, f.v - 2)); }
    bras(pl, c, 1, 90);
  }
  const o = pied(c, i); if (o) { /* sa lumière est peinte par le lieu ; ici, la fumée */ if (q.fume! > 0) fumee(pl, va(o, p(0, PRISE.flamme / U)), q.fume!, 0); }
  // le rideau vient en dernier : c'est derrière lui qu'on la devine
  if (q.rid! > 0.01) { const u = mel(mel(R, -R, borne(q.rid!)), c.po1.u + 1.5, q.bord!), tendu = 1 - 0.45 * q.rid!; pl.voile(p(R, CONTACT.rideauHaut), p(u, 0), (x, y) => { const pli = Math.sin(x * 1.25 * tendu + 0.5 * Math.sin(y * 0.16)); return y < 2 ? 40 : pli > 0.55 ? 34 : pli < -0.5 ? 104 : 70; }); }
}
function bras(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2;
  pl.membre(e, 2.1, k, 1.9, l); pl.membre(k, 1.8, entre(k, m, 0.72), 1.25, l); pl.membre(entre(k, m, 0.7), 0.85, m, 0.75); pl.main(m, n === 1 ? c.am1 : c.am2, n === 1 ? c.o1 : c.o2, 0.92, l);
}
/**
 * Une tête de femme avant tout, à neuf pixels de haut : un crâne bien rond, un gros chignon rond sur l'occiput, et un visage presque plat.
 * Le nez ne dépasse que d'un pixel ou deux et le menton reste dessous : dès que le bas du visage avance, on voit un museau.
 */
function tete(pl: Plume, c: Corps, m: number, ch: Instant['c']) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf), b = surTete(c, ch.chignon!.pts)[1]!;
  pl.membre(h(-2.6, 1.2), 1.7, b, 1.5); pl.rond(b, 2.5);
  pl.rond(h(-0.4, 1), 3.9);
  pl.plein([h(0, 4.8), h(2, 4.3), h(3.2, 3), h(3.4, 1.3), h(5, -0.2), h(4.7, -1.1), h(3.4, -1.3), h(3.8, -2 + m * 0.4), h(2.7 - m, -2.4 - m * 0.4), h(3.5 - m * 0.3, -3 - 1.5 * m), h(3 - m * 0.5, -4.2 - 1.7 * m), h(1.4 - m * 0.5, -4.6 - m * 1.3), h(-0.8, -3), h(-2.6, -1)]);
  pl.ligne(surTete(c, ch.meche!.pts));
}
/** dessous de la coupe : sur l'appui ou dans sa main */
function pied(c: Corps, i: Instant): P | null { const q = i.q; return (i.forme ?? 0) % 2 || q.lampe! > 0.5 ? entre(p(L, 0), va(va(c.po1, dir(c.am1), PAUME), m.g, -1), lisse(0, 1, q.prise!)) : null; }

export const vieille = humain({
  hauteur: 30, base, anims, gabarit, encre: 0.9,
  liens: {
    chale: { n: 2, l: 4.6, a: -170, suit: 0.5, hz: 1.9, z: 0.4, poids: 0.4 }, chignon: { n: 1, l: 4.8, a: 0, suit: 1, hz: 3, z: 0.4 }, meche: { n: 3, l: 1.6, a: 0, suit: 0.3, hz: 2, z: 0.3, poids: 0.3 },
  },
  // le bas du corps n'existe pas : qui s'éloigne de sa fenêtre, vu d'en bas, rapetisse, et l'appui en mange un peu plus
  preparer(q) { q.ech = 1 - 0.34 * q.loin!; q.by = q.by! - 9 * q.loin!; q.f1x = q.f2x = q.bx!; q.f1y = q.f2y = q.by! - 20; },
  attaches: c => ({ chale: { o: dans(c.nuque, c.aBuste, -4.8, -4.6, c.tb), parent: c.aBuste }, chignon: { o: dans(c.crane, c.hoche, -1.6, 0.6), parent: c.hoche, a: -72 }, meche: { o: dans(c.crane, c.hoche, -2.6, -1.4), parent: c.hoche, a: -160 } }),
  volte: { tete: ['chignon', 'meche'], crane: 3.9, duree: 0.95 },
  oeil: (c, i) => i.q.loin! < 0.4 && i.q.rid! < 0.8 ? [dans(c.crane, c.aTete, 2.1, 0.7, c.tf)] : [],
  flamme: (c, i) => { const o = pied(c, i); return o && i.q.fl! > 0.05 ? { o: va(o, p(0, 5)), v: i.q.fl! } : null; },
  dessiner,
});
