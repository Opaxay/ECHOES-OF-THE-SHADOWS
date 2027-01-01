/**
 * L'ENFANT. Sept ou huit ans, un manteau trop grand taillé dans celui d'un autre, des manches qui avalent les mains, une mèche qui ne tient pas.
 * Un manteau et une tête ronde : c'est tout ce qu'il faut pour le reconnaître.
 * `forme` 1 : le petit du conte, coiffé du même chapeau à plume que son papa, en tout petit. Il l'ôte pour `salue`.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, courbe, enRoute, lisse, mel, plus, sanglot, TAU, type Anim } from './pose';
import { chaussure, robe, type Plume } from './plume';
import { buste, humain, pas, vitesse } from './humain';
import { feutre } from './chapeau';
import { angle, corps, dans, dir, entre, p, REPOS, surTete, va, type Corps, type Gabarit, type P } from './squelette';
import type { Instant } from './personnage';
import { CONTACT } from './contacts';

export const GABARIT_ENFANT: Gabarit = { cuisse: 5.3, tibia: 5, reins: 3, buste: 5.6, cou: 1.4, crane: 4.3, bras: 6, avant: 5.6, carrure: 0.5 };
const base: PuppetPose = {
  ...REPOS, by: 11.9, bust: 1, dos: 3, cou: 6, tete: 0, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4, f1x: 2.2, f2x: -2, o1: 0, o2: 0, rf: 0.34, ra: 0.7,
  bouche: 0, balle: 0, jx: 0, jy: 0, jl: 0, cerf: 0,
  // avec quelqu'un (voir duo.ts). lmain lmain2 : cette main dans la sienne ; lcou : les bras à son cou, dont un seul si libre vaut 1 ; lbuste : contre sa poitrine ; lsiege : sur ses épaules, lpieds : chevilles tenues ; lcapuche : une main sur sa tête ; ltete : la tête sur ses genoux
  lmain: 0, lmain2: 0, lcou: 0, libre: 0, lbuste: 0, lsiege: 0, lpieds: 0, lcapuche: 0, ltete: 0,
  // en l'air : pend 1 = les pieds se comptent depuis le bassin, en (p1x, p1y)
  pend: 0, p1x: 1.6, p1y: -9.4, p2x: 0, p2y: -9.8,
  // son petit chapeau : 0 sur la tête, 1 dans la main 1, cha son inclinaison alors ; pench : de travers
  ch: 0, cha: 0, pench: 0, vole: 0, volx: 0, volz: 0, dresse: 0,
};
const { cles } = atelier(base);
const D = CONTACT.porteEnfant, T_MAIN = 2 * 4 / (0.6 * vitesse(6.6, 0.6, 1.3)); // même allure que la mère quand il lui tient la main

// ───────────────────────── JEU ─────────────────────────
/** Un coup à la porte : on arme, on frappe, on reste. `f` = force 1..0 */
const coup = (t: number, h: number, f: number): [number, PuppetPose, ('choc' | 'souple')?][] => [
  [t - 0.17, { t1x: D - 1.6 - 3.6 * f, t1y: h - 0.6 - 0.8 * f, a1: 10 - 20 * f, bust: 5 - 5 * f }], [t, { t1x: D - 1.6, t1y: h, a1: 30, bust: 6 + 3 * f }, 'choc'], [t + 0.09, { t1x: D - 2.2 - f, t1y: h - 0.2 }],
];
/** roulé en boule sous son manteau */
const couche: PuppetPose = { by: 4.4, bx: -5, bust: 50, dos: 50, cou: 14, tete: 98, m1x: 1, m1y: -3.6, m2x: 3, m2y: -3.4, a1: -40, a2: -40, k1: 0.6, f1x: -5, f2x: -8.5, f1a: -40, f2a: -50, g1: 0.8, g2: 0.7, ra: 1.6, rf: 0.22 };
const assis: PuppetPose = { by: 3.8, bx: D - 12, bust: 14, dos: 18, cou: 12, tete: 40, c1: 0, c2: 0, m1x: 5.4, m1y: -5, m2x: 6, m2y: -5, a1: 20, f1x: D - 5.5, f2x: D - 4, f1a: 0, f2a: 0, front: 0 };

/** le poing prêt, plus haut que la tête : couché au sol, c'est ce qui dépasse de l'ombre */
const POING: PuppetPose = { by: 11.9, bust: -1, dos: 3, cou: 4, tete: -10, m1x: 9.4, m1y: 5.8, k1: 1, a1: 10, o1: 0, m2x: 0.6, m2y: -10.4, f1x: 2.6, f2x: -2.2 };
const LAS: PuppetPose = { by: 11.7, bust: 3, dos: 9, cou: 10, tete: 24, m1x: 9.8, m1y: 0.4, k1: 1, a1: 20, o1: 0, m2x: 1, m2y: -10.4, f1x: 2.4, f2x: -2.2 };
/** le front sur les avant-bras, contre une pierre */
const R = CONTACT.pierreEnfant, MUR: PuppetPose = { front: 1, frontx: R - 1.4, bust: 13, dos: 10, cou: 8, tete: 30, by: 11.5, f1x: -0.4, f2x: -4.4, c1: 1, t1x: R - 1, t1y: 22.6, a1: -40, k1: 1, o1: 0, c2: 1, t2x: R - 1, t2y: 24.6, a2: -40, k2: 1, o2: 0, rf: 0.3, ra: 0.9 };
/** un pied devant, le poids resté derrière */
const AVANCE: PuppetPose = { by: 11.7, bx: 1, bust: 1, dos: 5, cou: 5, tete: 0, f1x: 6, f1y: 0, f2x: -2, f2a: 0 };
const DOS: PuppetPose = { m1x: -4.6, m1y: -8.4, m2x: -4, m2y: -8, k1: -1, k2: -1, a1: 60, a2: 50, o1: 0, o2: 0, bust: 2, dos: 4, cou: 8, tete: 14, ep: 1.1 };
/** assis par terre, les genoux remontés, les mains autour */
const POSE: PuppetPose = { by: 3.8, bx: 1.6, bust: 7, dos: 15, cou: 8, tete: 14, f1x: 8, f2x: 9.2, m1x: 5.8, m1y: -5.2, a1: 20, m2x: 6.4, m2y: -5.4, a2: 20, g1: 1, g2: 1 };
/** à genoux, les deux mains ouvertes sur les planches : la balle arrive */
const OUVRE: PuppetPose = { by: 6.5, bx: 0, bust: 28, dos: 12, cou: 2, tete: 2, m1x: 7, m1y: 2, m2x: 7.8, m2y: 3, c1: 1, c2: 1, t1x: 13, t1y: 4.3, a1: 104, t2x: 12.2, t2y: 5.9, a2: 104, k1: 1, k2: 1, o1: 1, o2: 1, f1x: 3, f2x: -3.4, f1a: 0, f2a: -34, bouche: 0.2, ep: 0 };
/** le même, tout seul, plus serré : il attend depuis longtemps */
const SEUL: PuppetPose = { ...POSE, bx: -2.4, by: 3.2, bust: 4, dos: 24, tete: 20, f1x: 5, f2x: 6.4, m1x: 7.6, m1y: -3.8, m2x: 8, m2y: -4.2 };
/** roulé en boule, la tête sur ses genoux à lui */
const NICHE: PuppetPose = { by: 3.8, bx: 0, bust: 62, dos: 26, cou: 2, tete: 84, f1x: 5.6, f2x: 4.4, f1a: 0, f2a: 0, g1: 1, g2: 0.9, m1x: 5.4, m1y: -4.4, a1: 40, k1: 0.6, m2x: 5, m2y: -4.8, a2: 40, o1: 0, o2: 0 };
/** durée de deux pas, et d'une prise de main, quand il n'en peut plus */
const LENT = 1.2;
/** l'instant où `lance_loin` ouvre la main */
const LACHE = 1.1;
/** debout, vidé, une main sur la poitrine */
const LASSE: PuppetPose = { by: 11.5, bust: 10, dos: 12, cou: 12, tete: 26, m1x: 2, m1y: -10.2, m2x: 4.4, m2y: -5.4, a2: -40, f1x: 2.2, f2x: -2 };
/** la balle à bout de bras, là-haut, et lui sur la pointe des pieds */
const TAQUINE: PuppetPose = { balle: 1, bust: -7, dos: 0, cou: 2, tete: 16, bx: -0.6, by: 12.6, m1x: 7.4, m1y: 7.8, k1: 0.7, a1: 0, m2x: 4, m2y: -6.6, k2: 1, bouche: 0.5, f1a: -14, f2a: -14 };
/** à genoux sur le matelas, face à elle ; puis contre elle */
const GENOUX: PuppetPose = { by: 5.2, bx: 0, bust: 2, dos: 6, cou: 4, tete: -6, c1: 0, c2: 0, m1x: 2, m1y: -9, m2x: 3, m2y: -8.6, a1: 0, a2: 0, f1x: -4, f2x: -5.4, f1a: -46, f2a: -50, g1: 1, g2: 1 };
const BLOTTI: PuppetPose = { ...GENOUX, by: 8, bx: 0.5, bust: 3, dos: 6, cou: 6, tete: 20, m1x: 6.4, m1y: -3.4, m2x: 7, m2y: -2.6, a1: 40, a2: 40, k1: 0.8, k2: 0.8 };
/** assis sur ses talons, les mains sur les cuisses : il attend */
const ATTEND: PuppetPose = { ...GENOUX, m1x: 5, m1y: -7.2, a1: 60, k1: 1, m2x: 3.4, m2y: -8.4, a2: 40, k2: 1 };
/** ramassé sous elle, le nez dans ses manches */
const TAPI: PuppetPose = { ...GENOUX, by: 5.4, bx: 0, bust: 3, dos: 9, cou: 8, tete: 38, m1x: 5, m1y: -4.4, a1: -40, m2x: 5.4, m2y: -4, a2: -40, k1: 0.7, k2: 0.7, ep: 1.4, trem: 0.4, ra: 0.8 };
/** pendu à son échelle : les pieds sur un barreau, les mains au montant, l'une plus haut que l'autre */
const BARREAU: PuppetPose = { by: 11.9, bx: -2, bust: -2, dos: 2, cou: 6, tete: 26, c1: 1, c2: 1, t1x: 7.8, t1y: 22.5, t2x: 8.2, t2y: 16, a1: 80, a2: 80, f1x: 6, f2x: 5.4, f1y: 0, f2y: 0, f1a: 6, f2a: 6 };
/** il se laisse tomber d'un barreau (13 px) */
const CHUTE = courbe([[0, 0], [0.3, 0], [0.42, -4.4], [0.56, -13, 'choc'], [0.9, -13]], 0.9);
/** assis par terre, les jambes devant, encore étourdi */
const ASSIS: PuppetPose = { by: 3.8, bx: -4, bust: 7, dos: 14, cou: 8, tete: 20, m1x: 5, m1y: -5, k1: 1, a1: 20, m2x: 5.6, m2y: -5.4, k2: 1, a2: 20, f1x: 5.4, f2x: 6.6, g1: 1, g2: 1 };
/** `q` vu du bord d'en face : le début d'un demi-tour (voir `volte`) */
const enFace = (q: PuppetPose): PuppetPose => { const o: PuppetPose = { ...base, ...q }; for (const k of ['bx', 'bust', 'dos', 'cou', 'tf', 'tb', 'm1x', 'm2x', 'a1', 'a2', 'k1', 'k2', 'f1x', 'f2x', 'g1', 'g2', 's1', 's2']) o[k] = -o[k]!; return o; };

// ───── poses de la table, de l'âtre et de la porte
/** les lèvres au bord d'un bol posé trop haut pour lui, les deux mains autour */
const BOIT: PuppetPose = { c1: 1, c2: 1, t1x: 10.4, t1y: 25.4, t2x: 13.6, t2y: 25.4, a1: 40, a2: 40, k1: 1, k2: 1, by: 12.4, bust: 10, dos: 10, cou: 6, tete: 22, bx: 0.6, f1a: -16, f2a: -20, o1: 0.2, o2: 0.2 };
/** plié sur sa toux, le poing devant la bouche ; la tête ne descend pas plus bas que les épaules */
const TOUX: PuppetPose = { c1: 0, c2: 0, m1x: 6.2, m1y: 0.6, a1: -50, k1: 1, o1: 0, m2x: 4, m2y: -7, a2: 0, k2: 1, o2: 0, by: 10.6, bx: -0.6, bust: 24, dos: 18, cou: 8, tete: 40, f1a: 0, f2a: 0, bouche: 0 };
/** les deux mains tendues à qui saurait quoi faire, le visage levé */
const TENDUES: PuppetPose = { c1: 0, c2: 0, m1x: 7, m1y: 3.4, a1: -14, k1: 1, o1: 1, m2x: 8, m2y: 5, a2: -24, k2: 1, o2: 1, by: 11.9, bx: 0.4, bust: 5, dos: 2, cou: 2, tete: -26 };
/** un petit manteau debout tout seul : la tête dans le col, les bras écartés comme des manches */
const PENDU: PuppetPose = { by: 11.8, bust: 3, dos: 9, cou: 12, tete: 32, m1x: 6, m1y: -8.4, m2x: -5.6, m2y: -8.6, k1: 0.3, k2: -0.3, o1: 0, o2: 0, f1x: 2.4, f2x: -2.4 };
/** `entre` : son chemin, que la main posée doit défaire pour rester au bord du battant */
const ROUTE_ENTRE: [number, number][] = [[0, 0], [4.1, 0], [4.5, 6], [4.9, 13], [5.3, 20.4], [5.7, 27], [6.2, 30]], ENTRE = courbe(ROUTE_ENTRE, 6.2);
// ───── fin des poses
const anims: Record<string, Anim> = {
  debout: cles(6, true, [[0, {}], [1.6, { bx: 0.6, tete: -6 }], [2.4, { tete: 8, f1a: 0 }], [3, { f1a: 20, tete: 12 }], [3.3, { f1a: 0 }], [3.6, { f1a: 20 }], [3.9, { f1a: 0 }], [4.8, { bx: -0.5, tete: 2 }]]),
  marche: { duree: 0.72, boucle: true, vitesse: vitesse(4.3, 0.6, 0.72), jeu: (t, q) => { const f = t / 0.72, s = Math.sin(f * TAU); Object.assign(q, { bust: 4, tete: 3, m1x: -0.6 - 3.4 * s, m2x: 0.2 + 3 * s, m1y: -9.4, m2y: -9.4, by: 11.9 }); pas(f, q, 4.3, 2.2, { bob: 0.7 }); } },
  court: { duree: 0.4, boucle: true, vitesse: vitesse(6.4, 0.42, 0.4), fondu: 0.18, jeu: (t, q) => {
    const f = t / 0.4, s = Math.sin(f * TAU); Object.assign(q, { by: 11.6, bust: 17, dos: 4, cou: -4, tete: -4, m1x: -1 - 6.5 * s, m1y: -6 + 1.5 * s, m2x: 1 + 6.5 * s, m2y: -6 - 1.5 * s, k1: 0.9, k2: 0.9, rf: 1.4 }); pas(f, q, 6.4, 3.8, { bob: 1.5, appui: 0.42, centre: -0.6 }); q.dz = 1.1 * Math.max(0, Math.sin(f * TAU * 2 + 2.2));
  } },

  // Il cache la balle derrière lui, fait semblant, lance, et se hausse sur la pointe des pieds pour la suivre.
  lance_balle: cles(3, false, [
    [0, { balle: 1, m1x: 8, m1y: -3.6, a1: 20, m2x: 8.4, m2y: -5, tete: 14 }], [0.35, { m1x: 8.4, m1y: -2.8, tete: 6 }],
    // le même geste qu'elle, d'en bas, en plus petit
    [0.5, { m1x: 4, m1y: -9 }], [0.64, { m1x: -3, m1y: -10.4, k1: 0 }], [0.84, { bust: -9, dos: -3, bx: -1, by: 11.2, m1x: -5.4, m1y: -7.6, k1: -0.5, a1: 0, m2x: 8, m2y: -1, tete: -8, f1x: 3, f1y: 1.8, f1a: 20 }], [0.93, { m1x: -5.8, m1y: -7.2, bust: -10.5 }],
    [1.05, { m1x: -1.4, m1y: -10.6, k1: 0 }], [1.12, { f1x: 5, f1y: 0, f1a: 0 }, 'choc'], [1.17, { bust: 4, dos: 2, bx: 1, m1x: 4.4, m1y: -8.8, k1: 0.6, a1: -40, m2x: -2, m2y: -7, tete: -6, jl: 0 }], [1.2, { jl: 1 }], [1.3, { bust: 12, bx: 2.2, m1x: 8.4, m1y: -2.4, k1: 1, by: 11.3 }], [1.44, { bust: 10, m1x: 8, m1y: 3, a1: 0 }],
    [1.8, { bust: 2, bx: 1.6, by: 12.4, m1x: 5, m1y: 3, m2x: 4, m2y: -5, tete: -10, f1x: 3, f2x: -1.2, f1a: -24, f2a: -24, dz: 0.4 }], [2.4, { by: 12.8, m1x: 6, m1y: 6.5, m2x: 6.5, m2y: 5.5, f1a: -34, f2a: -34 }], [3, { by: 12.6 }],
  ], { evts: [{ t: 1.15, nom: 'lache' }], plus: (t, q) => { const u = Math.max(0, t - 1.14); q.jx = 14 + 92 * u; q.jy = 25 + 46 * u - 95 * u * u; if (t > 1.17) q.balle = 0; } }),

  // Accroupi d'un coup, les deux mains dessus, et déjà debout, serrée contre lui.
  ramasse: cles(1.3, false, [
    [0, {}], [0.42, { by: 6.6, bust: 34, dos: 20, cou: 0, tete: 40, c1: 1, c2: 1, t1x: CONTACT.ramasseEnfant - 0.6, t1y: 5.6, t2x: CONTACT.ramasseEnfant + 1.6, t2y: 4.8, a1: 166, a2: 172, o1: 0.7, o2: 0.7, f1x: 3, f2x: -2.8 }],
    [0.56, { by: 6.4, c1: 1, c2: 1, o1: 0.2, o2: 0.2, bust: 34, dos: 20, tete: 40 }], [1.3, { by: 11.9, bust: 1, dos: 3, cou: 6, tete: 14, c1: 0, c2: 0, m1x: 8, m1y: -3.6, a1: 20, m2x: 8.4, m2y: -5, a2: 0, o1: 0, o2: 0, f1x: 2.2, f2x: -2 }],
  ], { fondu: 0.2, evts: [{ t: 0.5, nom: 'prend' }], plus: (t, q) => { q.balle = t > 0.5 ? 1 : 0; } }),

  rit: cles(2.2, true, [
    [0, { bust: -8, dos: -4, tete: -26, m1x: 4.6, m1y: -5.5, m2x: 5.4, m2y: -5.2, a1: 50, a2: 50, bouche: 0.8, rf: 0.8 }], [1.1, { bust: 20, dos: 14, tete: 26, by: 10.8, bouche: 0.7 }], [1.6, { bust: 16, tete: 14 }],
  ], { plus: (t, q) => { const h = Math.sin(t / 2.2 * TAU * 8); plus(q, 'ep', 0.8 * h); plus(q, 'tete', 3 * h); plus(q, 'by', 0.35 * h); } }),

  // Le fil tire : il résiste de tout son poids et la bourrasque gagne parfois.
  cerf_volant: cles(5, true, [
    [0, { cerf: 1, bust: -14, dos: -4, cou: -8, tete: -34, m1x: 6.4, m1y: 5, m2x: 8, m2y: 4, a1: -10, a2: -10, f1x: 4.4, f2x: -2.6, bx: -1.4, by: 11.4, jx: 26, jy: 62 }],
    [1.4, { jx: 31, jy: 58, bust: -18, m1y: 4 }], [2.3, { jx: 24, jy: 66, bust: -6, bx: 0, m1x: 7, m1y: 7, m2y: 6.4, by: 12.3, f1a: -14, f2a: -26 }], [2.9, { f1a: -20, f2a: -34, by: 12.8 }], [3.4, { bust: -20, bx: -2, by: 10.6, f1a: 0, f2a: 0, m1x: 5, m1y: 2.4, m2x: 7, m2y: 2, jx: 28, jy: 60 }], [4.3, { bust: -13, jx: 23, jy: 63 }],
  ], { plus: (t, q) => { plus(q, 'jx', 1.6 * Math.sin(t / 5 * TAU * 5)); plus(q, 'jy', 1.2 * Math.sin(t / 5 * TAU * 7)); } }),

  // Trois quintes, un répit qui ne soulage pas.
  tousse: cles(3.8, true, [
    [0, { by: 10.8, bust: 28, dos: 18, cou: 12, tete: 52, m1x: 5.6, m1y: -0.6, a1: -30, m2x: 5.4, m2y: -9, f1x: 2.6, f2x: -2.6, rf: 0.9 }], [0.4, { bust: 16, dos: 4, tete: 24, by: 11.4, ep: 1.4 }],
    [0.52, { bust: 46, dos: 26, tete: 76, by: 9.6, ep: 0 }, 'choc'], [0.78, { bust: 36, dos: 18, tete: 60, by: 10 }], [0.88, { bust: 50, dos: 28, tete: 82, by: 9.2 }, 'choc'], [1.12, { bust: 40, dos: 20, tete: 64 }], [1.22, { bust: 54, dos: 30, tete: 88, by: 8.8 }, 'choc'],
    [1.9, { bust: 50, dos: 26, tete: 80, by: 9 }], [2.7, { bust: 34, dos: 18, tete: 58, by: 10.4 }], [3.1, { bust: 30, tete: 54 }], [3.24, { bust: 42, dos: 24, tete: 68, by: 9.8 }, 'choc'],
  ], { evts: [{ t: 0.5, nom: 'toux' }, { t: 0.86, nom: 'toux' }, { t: 1.2, nom: 'toux' }, { t: 3.22, nom: 'toux' }], plus: (_, q) => { q.trem = 0.25; } }),

  // Il les lève vers la lumière. Il les tourne. Il cherche un visage pour savoir si c'est grave.
  mains: cles(6, false, [
    [0, { m1x: 4, m1y: -7, m2x: 5, m2y: -7, tete: 16 }], [1.1, { m1x: 7, m1y: -0.5, m2x: 8, m2y: 1.8, a1: -14, a2: -28, o1: 1, o2: 1, k1: 1, k2: 1, tete: 20, cou: 14, dos: 10, bust: 2 }], [2, { m1x: 7, m1y: 0, m2x: 8, m2y: 2, a1: -14, a2: -28, o1: 1, o2: 1, tete: 22 }],
    [2.5, { a1: -70, a2: 24, o1: 0.4, o2: 0.4 }], [3, { a1: -20, a2: -30, o1: 1, o2: 1 }], [3.8, { tete: 20, bust: 2, m1y: 0, m2y: 2, m1x: 7, m2x: 8 }], [4.4, { tete: -26, cou: 2, dos: 2, m1x: 8, m1y: -2, m2x: 9.4, m2y: -0.6 }], [6, { tete: -28, m1y: -3, m2y: -1.6, bust: 4, m1x: 8.4, m2x: 9.6, a1: 0, a2: -10, o1: 1, o2: 1 }],
  ], { plus: (t, q) => { q.trem = 0.3 * lisse(1, 1.6, t); } }),

  // Tout petit, le front dans les genoux. Un oeil, une seconde. Non.
  se_cache: cles(6, true, [
    // la tête reste au-dessus des genoux : plus bas, on ne lisait plus un enfant mais un paquet
    [0, { by: 6.4, bx: -1.6, bust: 14, dos: 14, cou: 10, tete: 44, f1x: 3.4, f2x: 4.4, m1x: 6, m1y: 2.4, k1: 0.8, a1: -30, m2x: 7, m2y: 1, trem: 0.4, rf: 0.9, ra: 1 }],
    [3, { bust: 14, dos: 14, tete: 44, cou: 10 }], [3.35, { bust: 8, dos: 6, cou: 0, tete: -2, by: 7, trem: 0.1, ra: 0 }], [4.2, { bust: 8, dos: 6, cou: 0, tete: -4, trem: 0.1, ra: 0, m1y: 2.4 }], [4.45, { bust: 18, dos: 16, cou: 12, tete: 50, by: 6.2, trem: 0.6, ra: 1.2 }, 'choc'],
  ], { fondu: 0.28 }),
  dort: cles(9, true, [[0, couche], [5.6, { tete: 98 }], [6.1, { tete: 93, m1x: 1.6, bust: 47 }], [6.8, { tete: 100, bust: 50 }]]),

  // Il se tient à son tablier. Il ne comprend pas la main qui le repousse, et il tend encore les siennes.
  pousse_dehors: cles(4.6, false, [
    [0, { c1: 1, c2: 1, t1x: 8, t1y: 19, t2x: 9, t2y: 21, a1: 40, a2: 40, o1: 0.2, o2: 0.2, bust: 8, tete: -20, cou: 2, bx: 0.6 }], [1.2, { bust: 12, tete: -8, t1x: 8, t1y: 19 }], [2, { tete: -24, bust: 9, bx: 0.6, f1x: 1.4, f2x: -1.2, c1: 1, c2: 1, by: 11.9 }], [2.3, { tete: -24, bust: 9, bx: 0.6, f1y: 0, f2y: 0 }],
    [2.44, { c1: 0, c2: 0, bust: -30, dos: -14, bx: -4, by: 10.6, tete: 24, m1x: 8.6, m1y: 3, m2x: 9, m2y: 5, o1: 1, o2: 1, a1: 0, a2: 0, bouche: 0.6 }, 'choc'], [2.46, { f2x: -4, f2y: 2.4 }], [2.58, { f2x: -9, f2y: 0 }, 'choc'], [2.62, { f1x: -2, f1y: 2 }], [2.78, { f1x: -12, f1y: 0 }, 'choc'],
    [2.82, { f2x: -9, f2y: 0 }], [2.9, { f2x: -13, f2y: 2 }], [3.02, { f2x: -17, f2y: 0 }, 'choc'], [3.06, { bx: -14.6, by: 9.2, bust: -6, dos: 8 }], [3.2, { f1x: -12, f1y: 0 }], [3.6, { bust: 12, dos: 6, bx: -14, by: 11.2, tete: -14, m1x: 9.4, m1y: 0.6, m2x: 9.8, m2y: 2.6, bouche: 0.4 }], [4.6, { bust: 14, bx: -13.4, tete: -20, m2y: -3, m2x: 8, m1x: 9.8, m1y: 1.4, bouche: 0 }],
  ], { evts: [{ t: 2.58, nom: 'pas' }, { t: 2.78, nom: 'pas' }, { t: 3.02, nom: 'pas' }], plus: (t, q) => { q.trem = 0.25 * lisse(2.8, 3.4, t); } }),

  // Trois coups sûrs. Trois coups. Deux. Un. Puis il s'assoit contre la porte, parce que c'est sa porte.
  frappe_porte: cles(24, false, [
    [0, { c1: 1, t1x: D - 5, t1y: 19, tete: -8, bust: 2, f1x: 2, f2x: -1.4, m2x: 1.6 }], ...coup(0.8, 21, 1), ...coup(1.18, 20.8, 1), ...coup(1.56, 21, 1),
    // il écoute, l'oreille au bois, puis recule d'un pas pour qu'on le voie
    [2.1, { t1x: D - 1.8, t1y: 20, a1: 4, o1: 0.7, bust: 6, tete: -8, bx: 0, dos: 3, front: 0 }], [2.8, { bust: 20, dos: 10, tete: 4, bx: 2.6, t1y: 19, cou: 12 }], [3.9, { bust: 21, dos: 10, tete: 6, bx: 2.6, t1x: D - 1.8, t1y: 19, o1: 0.7 }],
    [4.5, { bust: -4, dos: -2, tete: -34, cou: 0, bx: -1.4, t1x: D - 6.5, t1y: 17, o1: 0 }], [5.4, { bust: -4, dos: -2, tete: -36, cou: 0, bx: -1.4 }], [5.7, { bx: 0, tete: -10, dos: 4, cou: 6 }],
    ...coup(6.1, 20, 0.8), ...coup(6.52, 19.8, 0.74), ...coup(6.98, 19.4, 0.66),
    [7.6, { t1x: D - 1.8, t1y: 19, a1: 4, o1: 0.6, bust: 10, tete: 6 }], [8.6, { bust: 13, dos: 12, tete: 22, t1y: 18, m2x: 2 }], [9.2, { m2x: 5.6, m2y: 2.6, a2: -40, tete: 30 }], [9.5, { m2x: 4.6, tete: 34 }], [9.8, { m2x: 5.8 }], [10.4, { m2x: 2, m2y: -9.6, a2: 0, tete: 24 }],
    // le front contre le bois : il ne se tient plus tout seul
    [11, { front: 1, frontx: D - 0.6, bust: 17, dos: 10, tete: 24, by: 11.6 }], ...coup(11.7, 17.6, 0.44), ...coup(12.4, 17, 0.36), [11.8, { bust: 18 }], [12.6, { bust: 19, tete: 30 }],
    [13.4, { t1x: D - 1.8, t1y: 15.6, a1: 6, o1: 0.5, bust: 20, tete: 34 }], [14.8, { t1y: 14, bust: 20, by: 11.2 }], ...coup(15.5, 14.2, 0.18), [15.7, { bust: 20 }],
    [16.3, { t1x: D - 1.8, t1y: 13.6, a1: 4, o1: 0.7, bust: 20, tete: 38, by: 11.2, dos: 12, bx: 0 }],
    // la main reste collée pendant que le reste descend
    [17.4, { by: 8.2, t1y: 12.4, f1x: 2, f2x: -1.4, tete: 40 }], [17.7, { by: 8, t1y: 12.2, c1: 1, front: 1 }], [19.4, { ...assis, c1: 1, t1y: 9, t1x: D - 1.8 }], [20.4, { c1: 1, t1y: 8.4, t1x: D - 1.8, o1: 0.4, tete: 36 }], [21.6, { c1: 0, m1x: 4.4, m1y: -4.4, a1: 20, o1: 0, tete: 46, dos: 20 }], [22, { tete: 47, bust: 12, dos: 20 }], [22.9, { tete: 44, dos: 17, bust: 11 }], [24, { tete: 47, bust: 12, dos: 20 }],
  ], { reprise: 22, evts: [0.8, 1.18, 1.56, 6.1, 6.52, 6.98, 11.7, 12.4, 15.5].map(t => ({ t: t - 0.01, nom: 'coup' })), plus: (t, q) => { q.trem = 0.12 + 0.3 * lisse(8, 17, t); } }),
  assis: cles(6, true, [[0, { ...assis, tete: 46, dos: 20, trem: 0.35 }], [3.4, { tete: 47 }], [3.9, { tete: 24, dos: 16 }], [4.6, { tete: 22 }], [5.3, { tete: 46, dos: 20 }]]),

  // `vitesse` est ici une descente en z.
  descend_echelle: { duree: 1.2, boucle: true, vitesse: -14, jeu: (t, q) => {
    const A = 14 * 1.2 * 0.62, f = t / 1.2, tenir = (d: number) => { const u = (f + d) % 1; return u < 0.62 ? { y: A * (u / 0.62 - 0.5), x: 0 } : { y: A * (0.5 - lisse(0.62, 1, u)), x: -2 * Math.sin((u - 0.62) / 0.38 * Math.PI) }; };
    const a = tenir(0), b = tenir(0.5), c = tenir(0.45), d = tenir(0.95), s = Math.sin(f * TAU);
    Object.assign(q, { by: 12.4, bx: -2 + 0.5 * s, bust: 5, dos: 2, tete: 30 + 6 * s, cou: 8, c1: 1, c2: 1, t1x: 7.4 + a.x, t1y: 26 + a.y * 0.7, t2x: 7.8 + b.x, t2y: 26 + b.y * 0.7, a1: 20, a2: 20, f1x: 5 + c.x, f1y: 1.6 + c.y * 0.55, f2x: 5 + d.x, f2y: 1.6 + d.y * 0.55, f1a: 6, f2a: 6 });
  } },

  // Il plie comme quelqu'un de très vieux. Il rabat le col. Il ne bouge plus.
  s_allonge: cles(7, false, [
    [0, { bust: 6, tete: 20 }], [0.9, { by: 9, bust: 22, dos: 12, tete: 34, m1x: 5.4, m1y: -9, a1: 0 }], [1.6, { by: 4.2, bx: -3, bust: 28, dos: 14, tete: 40, c1: 1, t1x: 7, t1y: 2, f1x: 0.5, f2x: -1.5, f1a: 0, f2a: 0, g1: 1, g2: 1, m1x: 5.4, m1y: -9 }, 'choc'], [2.3, { bust: 30, t1x: 7, tete: 42, bx: -3, by: 4.2, c1: 1 }],
    [3.7, { ...couche, dos: 34, tete: 66, c1: 1, t1x: 9, t1y: 1.6 }], [4.3, { dos: 34, tete: 66, c1: 0, m1x: 3, m1y: -4 }], [5, { m1x: 3.4, m1y: 1, k1: 0.6, tete: 70 }], [5.5, { m1x: 4.6, m1y: 2, dos: 38 }], [6.3, { m1x: 1, m1y: -3.6 }], [7, { tete: 98, dos: 50, bust: 50 }],
  ]),

  // Le salut de la rue, tel que les grands le font. La seconde fois sur la pointe des pieds. Puis il laisse son bras à moitié levé : on va lui répondre.
  leve_bras_deux: cles(6.4, false, [
    [0, { tete: -14 }], [0.18, { by: 11, bust: 6, m1x: 2.6, m1y: -9 }], [0.55, { by: 12.2, bust: -4, m1x: 7.6, m1y: 8.6, k1: 0.5, a1: 0, tete: -20, o1: 1 }], [0.82, { m1x: 7.8, m1y: 8, by: 12 }], [1.16, { m1x: 8.4, m1y: -1, bust: 0, by: 11.8 }], [1.24, { m1x: 8.2, m1y: -1 }], [1.34, { by: 11.2, f1a: 0, f2a: 0 }],
    [1.66, { by: 13.2, bust: -5, m1x: 7.2, m1y: 9.2, tete: -22, f1a: -30, f2a: -30, o1: 1, m2x: -3, m2y: -8 }], [2.5, { m1x: 7.6, m1y: 8.6, by: 13, f1a: -28, f2a: -28 }], [3.1, { by: 11.9, f1a: 0, f2a: 0, m1x: 9.4, m1y: 3, bust: -3, m2x: 2, m2y: -10 }], [4.6, { m1x: 9.6, m1y: 1.8, tete: -24, o1: 0.8 }], [5.5, { m1x: 9.4, m1y: 3 }], [6.4, { m1x: 9.4, m1y: 2.4, tete: -22, bust: -3 }],
  ], { reprise: 3.1, fondu: 0.25, evts: [{ t: 0.48, nom: 'leve' }, { t: 1.6, nom: 'leve' }] }),
  // Un pied en l'air, plus un souffle, l'oreille avant les yeux.
  ecoute: cles(5, false, [
    [0, {}], [0.12, { by: 11.4 }], [0.34, { bust: 7, dos: 1, cou: 2, tete: 14, f2x: -4, f2a: -34, m1x: 4.6, m1y: -7.4, m2x: -2.4, m2y: -8.6, by: 11.8, o1: 0.4 }, 'choc'], [1.9, { bust: 8, tete: 16, tf: 1 }], [2.2, { tf: -1, tete: 6, bust: 4 }], [3.6, { tf: -1, tete: 2, bust: 3 }], [3.9, { tf: 1, tete: 12, bust: 8 }], [5, { bust: 8, f2x: -4, f2a: -34, m1x: 4.6, m1y: -7.4, m2x: -2.4, m2y: -8.6, tete: 15, tf: 1 }],
  ], { reprise: 1.2, fondu: 0.1, plus: (_, q) => { q.ra = 0.12; } }),
  // Pour une ombre couchée au sol (`floor`) : le poing reste en l'air entre deux coups, et c'est cette attente qu'on verra. Un coup par lecture.
  frappe_bas: cles(0.4, false, [[0, POING], [0.07, { m1x: 7.8, m1y: 7.6, bust: -4 }], [0.17, { m1x: 11, m1y: -1.4, a1: 40, bust: 8, tete: -2, by: 11.7 }, 'choc'], [0.23, { m1x: 10.2, m1y: -0.8 }], [0.36, POING], [0.4, POING]], { fondu: 0.18, evts: [{ t: 0.165, nom: 'coup' }] }),
  // Il y croit moins : le front bas, trois doigts repliés, à peine levés. Mêmes instants que `frappe_bas`.
  frappe_las: cles(0.4, false, [[0, LAS], [0.07, { m1x: 9.6, m1y: 1.4 }], [0.17, { m1x: 11.4, m1y: -2.2, bust: 5 }, 'choc'], [0.24, { m1x: 11, m1y: -1.8 }], [0.4, LAS]], { fondu: 0.25, evts: [{ t: 0.165, nom: 'coup' }] }),
  // Assis dos au mur, il attend. Du dos de la main, à côté de lui, sans regarder.
  attend_assis: cles(7, true, [[0, POSE], [2.4, { tete: 20 }], [3, { tete: 2, dos: 11 }], [4.4, { tete: 0, dos: 11 }], [5.2, { tete: 18, dos: 15 }]]),
  frappe_assis: cles(0.4, false, [[0, { ...POSE, tete: 6, m1x: 9.4, m1y: -3.4, a1: 30 }], [0.07, { m1x: 9.8, m1y: -1 }], [0.17, { m1x: 10.8, m1y: -9 }, 'choc'], [0.24, { m1x: 10.6, m1y: -8.4 }], [0.4, { m1x: 9.4, m1y: -3.4 }]], { fondu: 0.25, evts: [{ t: 0.165, nom: 'coup' }] }),
  // Personne. Le bras tombe tout seul, la tête le suit, et les épaules en dernier.
  baisse_tete: cles(1.3, false, [[0, POING], [0.2, { m1x: 9, m1y: 4 }], [0.55, { m1x: 2.4, m1y: -10.4, a1: 0, bust: 3 }], [0.7, { m1x: 1, m1y: -10.4 }], [0.35, { tete: -8 }], [1.05, { tete: 44, cou: 14 }], [0.8, { dos: 3, by: 11.9 }], [1.3, { m1x: 1.4, m1y: -10.4, dos: 13, bust: 5, by: 11.6, tete: 46, cou: 15 }]], { fondu: 0.12 }),
  // La main reste collée au mur pendant que le corps avance. Il la décolle, la repose un peu plus loin, un peu plus bas.
  marche_lent_main_au_mur: { duree: LENT * 6, boucle: true, vitesse: vitesse(3.1, 0.66, LENT), jeu: (t, q) => {
    const V = vitesse(3.1, 0.66, LENT), T = LENT, n = Math.floor(t / T), u = t / T - n, pose = 0.74, f = (t / LENT + 0.04 * Math.sin(t / LENT * TAU)) % 1, s = Math.sin(f * TAU), bas = (n % 3) * 1.1;
    const x = u < pose ? 12.4 - V * T * u : mel(12.4 - V * T * pose, 12.4, lisse(pose, 1, u)), y = u < pose ? 22 - bas - 1.5 * lisse(0, pose, u) : mel(20.5 - bas, 22 - ((n + 1) % 3) * 1.1, lisse(pose, 1, u)) + 1.1 * Math.sin((u - pose) / (1 - pose) * Math.PI);
    Object.assign(q, { by: 11.3, bust: 1 + 1.4 * s, dos: 6, cou: 2, tete: 26 + 4 * Math.sin(t / LENT * TAU + 1), c1: 1, t1x: x, t1y: y, a1: 24, k1: 1, o1: u < pose ? 0.75 : 0.3, m2x: 3 + 1.4 * s, m2y: -9.6, rf: 0.6, ra: 1.4 }); pas(f, q, 3.1, 1.2, { bob: 1.2, appui: 0.66 });
  } },

  // ───── LE JEU DE LA BALLE ─────
  // Là, sous ton nez. Et hop, plus là.
  taquine: cles(1.9, true, [
    [0, TAQUINE], [0.5, { m1x: 8.4, m1y: 3, bust: 6, bx: 0.6, by: 11.2, tete: 14, f1a: 0, f2a: 0 }], [0.86, { m1x: 8.8, m1y: 2.4, bust: 7, by: 11.1, tete: 16 }], [1.1, { ...TAQUINE, m1x: 6.6, m1y: 8.8, bust: -10, by: 13 }, 'choc'], [1.5, { ...TAQUINE, bust: -8 }],
  ], { fondu: 0.25, plus: (t, q) => { const h = Math.sin(t / 1.9 * TAU * 7); plus(q, 'ep', 0.6 * h); plus(q, 'tete', 2.4 * h); } }),
  // Il la descend, il recule sur le pied d'appui, le bras loin derrière. Le pied tombe, la hanche part, le bras n'arrive qu'après ; et tout le poids suit la balle.
  lance_loin: enRoute(cles(2.3, false, [
    [0, TAQUINE], [0.32, { m1x: 5, m1y: 0, bust: 3, bx: 0, by: 11.4, tete: 2, k1: 1, f1a: 0, f2a: 0, bouche: 0.2 }], [0.72, { bust: -15, dos: -7, bx: -2.6, by: 10.9, m1x: -9.4, m1y: 3.6, k1: -0.5, a1: -30, m2x: 9.6, m2y: 2.4, o2: 0.5, tete: -4 }], [0.92, { bust: -18, m1x: -10, m1y: 1.8, bx: -2.4 }],
    [1.0, { bx: 0.4, by: 11, bust: -6, m1x: -8.6, m1y: 4.6, k1: 0 }], [1.1, { bust: 15, dos: 6, bx: 1.4, m1x: 7.2, m1y: 7.8, k1: 1, a1: 0, m2x: -4, m2y: -6, o2: 0, tete: -8 }], [1.22, { bust: 30, dos: 10, m1x: 8.6, m1y: -4, tete: -16, by: 10.7 }], [1.36, { bust: 34, m1x: 2.4, m1y: -9.8, m2x: -8, m2y: -3, k2: -0.4, bx: 2.4, by: 10.8 }],
    [1.66, { bust: 14, by: 11.6, bx: 0.8, m2x: 3, m2y: -8, k2: 1 }], [2, { bust: 4, dos: 1, by: 12.8, bx: 0.6, m1x: 7, m1y: 2.6, k1: 1, m2x: 7.8, m2y: 3.8, tete: -10, f1a: -18, f2a: -18 }], [2.3, { by: 12.5, bust: 5 }],
  ], { fondu: 0.2, evts: [{ t: 0.98, nom: 'pas' }, { t: LACHE, nom: 'lache' }], plus: (t, q) => { q.balle = t < LACHE ? 1 : 0; } }), [[0, 0], [0.88, 0], [1.1, 3.6], [1.4, 5], [2.3, 5]], {
    f1: [2.2, [0.5, 0.98, 7.2, 3.6]], f2: [-2, [1.06, 1.56, 3, 4.6]],
  }),
  // Dressé pour la voir. Il ne tient pas en place.
  suit_balle: cles(0.9, true, [
    [0, { by: 12.5, bust: 5, dos: 1, bx: 0.6, m1x: 7, m1y: 2.6, k1: 1, m2x: 7.8, m2y: 3.8, tete: -6, f1a: -18, f2a: -18, bouche: 0.3 }], [0.42, { by: 11.6, bust: 8, f1a: 0, f2a: 0, m1y: 1, m2y: 2 }],
  ], { fondu: 0.3 }),
  // Oui ! Il en saute sur place. Puis il rit plié en deux, et le souffle lui manque un peu.
  rit_souffle: cles(3.4, false, [
    [0, { by: 11.6, bust: 6, m1x: 5, m1y: 0, m2x: 5.8, m2y: 1 }], [0.14, { by: 10.2, bust: 12, tete: 4 }], [0.22, { dz: 0, f1a: -20, f2a: -20 }], [0.34, { dz: 2.6, by: 12.6, bust: -7, dos: -3, tete: -16, m1x: 4.6, m1y: 9.4, m2x: 7, m2y: 8.4, k1: 0.6, k2: 0.6, bouche: 0.8 }], [0.48, { dz: 0, f1a: 0, f2a: 0 }, 'choc'], [0.56, { by: 10.4 }], [0.72, { by: 11.9, m1y: 8, m2y: 7 }],
    [1.3, { bust: 27, dos: 12, by: 10.3, tete: 22, m1x: 3.6, m1y: -9, k1: 1, m2x: 4.6, m2y: -8.8, k2: 1, bouche: 0.7 }], [2, { bust: 25, tete: 16, bouche: 0.5, ep: 0 }], [2.16, { ep: 1.6, bust: 20 }], [2.42, { ep: 0, bust: 23 }], [2.6, { ep: 1.4, bust: 17 }], [2.9, { ep: 0, bouche: 0.1 }],
    [3.4, { bust: 5, dos: 6, cou: 8, tete: 14, by: 11.8, m1x: 1.8, m1y: -10.4, m2x: 4.4, m2y: -5.4, a2: -40 }],
  ], { fondu: 0.25, evts: [{ t: 0.48, nom: 'pas' }], plus: (t, q) => { const k = lisse(0.8, 1.3, t) * (1 - lisse(1.9, 2.1, t)), h = Math.sin(t * 24); plus(q, 'ep', 0.7 * h * k); plus(q, 'tete', 3 * h * k); plus(q, 'by', 0.3 * h * k); } }),
  // Il se penche pour la reprendre. La main n'y arrive pas : trois quintes, un pas en arrière pour ne pas tomber.
  tend_tousse: enRoute(cles(4, false, [
    [0, { bust: 5, dos: 6, tete: 14, by: 11.8, m1x: 1.8, m1y: -10.4, m2x: 4.4, m2y: -5.4, a2: -40 }], [0.5, { bust: 34, dos: 12, by: 9.4, bx: 0.6, m1x: 9.6, m1y: -7, o1: 0.6, tete: 26 }], [0.66, { bust: 33, ep: 0, m1x: 9.6, m1y: -6.8 }], [0.82, { bust: 20, dos: 4, tete: 16, ep: 1.8, by: 10.4, m1x: 6, m1y: -2, o1: 0 }],
    [0.94, { bust: 44, dos: 24, tete: 70, ep: 0, by: 9.4, m1x: 5.6, m1y: -0.8, a1: -30, m2x: 5, m2y: -7 }, 'choc'], [1.14, { bust: 34, dos: 17, tete: 56 }], [1.26, { bust: 48, dos: 27, tete: 78, by: 9 }, 'choc'], [1.46, { bust: 40, dos: 20, tete: 64 }], [1.58, { bust: 53, dos: 29, tete: 86, by: 8.6 }, 'choc'],
    [2.2, { bust: 48, dos: 26, tete: 80, by: 8.9 }], [2.8, { bust: 28, dos: 16, tete: 50, by: 10.6 }], [2.98, { bust: 27, ep: 0.8 }], [3.08, { bust: 36, dos: 20, tete: 60, ep: 0, by: 10 }, 'choc'], [4, { ...LASSE, a1: 0 }],
  ], { fondu: 0.3, evts: [{ t: 0.92, nom: 'toux' }, { t: 1.24, nom: 'toux' }, { t: 1.56, nom: 'toux' }, { t: 3.06, nom: 'toux' }], plus: (t, q) => { q.trem = 0.25 * lisse(0.8, 1.2, t); } }), [[0, 0], [0.9, 0], [1.3, -2.4], [4, -2.4]], { f1: [2.2, [2.9, 3.16, -0.2, 1.4]], f2: [-2, [1.1, 1.28, -5.6, 1.6], [3.3, 3.56, -4.4, 1]] }),
  // La tête, puis les épaules, puis un pied, puis l'autre. Il n'est pas pressé.
  se_retourne: enRoute(cles(1.06, false, [
    [0, enFace(LASSE)], [0.12, { tf: -1 }], [0.34, { tf: 1 }], [0.62, { bust: 7, dos: 11, cou: 11, bx: 0, m1x: 1, m1y: -10.4, m2x: 3, m2y: -7, k1: 1, k2: 1, a1: 0 }], [0.16, { s1: -1 }], [0.5, { s1: 1, g1: 1 }], [0.08, { tb: -1 }], [0.6, { tb: 1 }], [0.48, { s2: -1 }], [0.84, { s2: 1, g2: 1 }], [1.06, LASSE],
  ], { fondu: 0.2, volte: true, evts: [{ t: 0.5, nom: 'pas' }, { t: 0.84, nom: 'pas' }] }), [[0, 0], [1.06, 0]], { f1: [-2.2, [0.2, 0.5, 2.2, 1.4]], f2: [2, [0.54, 0.84, -2, 1.4]] }),
  // Il rentre. Cinq pas, de plus en plus courts, et le corps qui tombe un peu sur chacun.
  rentre: enRoute(cles(2.7, false, [
    [0, LASSE], [0.5, { by: 11.1, bust: 13, tete: 30 }], [0.78, { by: 11.7, bust: 10 }], [1.04, { by: 11, bust: 14, tete: 32 }], [1.34, { by: 11.6, bust: 11 }], [1.6, { by: 10.9, bust: 15, tete: 34 }], [1.88, { by: 11.5, bust: 12 }], [2.12, { by: 10.9, bust: 15 }], [2.7, { ...LASSE, tete: 32, bust: 12, by: 11.2 }],
  ], { fondu: 0.3, evts: [0.46, 1, 1.56, 2.08, 2.54].map(t => ({ t, nom: 'pas' })) }), [[0, 0], [0.24, 1.6], [0.5, 4.4], [1.02, 9.6], [1.58, 15], [2.1, 19], [2.6, 21], [2.7, 21]], {
    f2: [-2, [0.06, 0.46, 6.8, 1.6], [1.14, 1.56, 17.4, 1.5], [2.22, 2.54, 19, 1]], f1: [2.2, [0.6, 1, 12.2, 1.6], [1.7, 2.08, 23.2, 1.3]],
  }),
  // ───── fin du jeu de la balle ─────

  // ───── LA DERNIÈRE PORTE ─────
  // Il se tient comme se tenait le manteau. Le souffle d'abord, le menton ensuite, et les bras, qui étaient des manches, retombent.
  sort_manteau: cles(9, false, [
    [0, PENDU], [0.75, { ep: 1.1, by: 12, bust: 2 }], [1.5, { ep: 0.1, by: 11.7, bust: 4 }], [2.35, { ep: 1.7, by: 12.1, bust: 1, tete: 30 }], [3.3, { tete: -4, cou: 3, dos: 3, bust: -1 }], [3.6, { ep: 0.2, by: 11.8, m1x: 3.4, m1y: -9.6, m2x: -2.6, m2y: -9.8 }], [3.95, { m1x: 1.6, m1y: -10.5, m2x: 1.8, m2y: -10.4, o1: 0.1, o2: 0.1 }],
    // la cruche touche les pavés
    [4.02, { ep: 0.3, tete: -3, bust: -1, bx: 0 }], [4.13, { ep: 3, tete: 18, cou: 8, bust: -7, bx: -1.8, by: 10.8, m1x: 7, m1y: -3, m2x: 5.6, m2y: -4.4, o1: 0.7, o2: 0.6 }, 'choc'], [4.7, { ep: 2.2, m1x: 6, m1y: -4.4, m2x: 4.8, m2y: -5.4 }], [5.8, { ep: 0.6, bust: 1, dos: 4, bx: 0.4, by: 11.8, tete: 14, cou: 4, m1x: 2.4, m1y: -10, m2x: 2, m2y: -10.2, o1: 0.1, o2: 0.1 }], [6.6, { ep: 0, bust: 1, dos: 3, cou: 5, tete: 0, bx: 0, by: 11.9, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4 }], [9, {}],
  ], { fondu: 0.3 }),
  // Une main sur la tranche du battant. Il regarde le noir, il nous regarde, il y va. Les doigts partent les derniers.
  entre: enRoute(cles(6.2, false, [
    [0, { f1x: 2.2, f2x: -2 }], [0.2, { c1: 0, m1x: 1.6, m1y: -10.6 }], [0.75, { c1: 1, t1y: 16.4, a1: 40, o1: 0.7, k1: 1, bust: 3, tete: 6 }], [1.45, { bust: 13, dos: 9, cou: 11, bx: 1.8, by: 11.6, tete: 6 }], [2.05, { bust: 14, tete: 0 }], [2.6, { bust: 4, dos: 4, cou: 6, bx: 0, by: 11.9, tete: -2 }],
    [2.5, { tf: 1 }], [2.8, { tf: -1, tete: -6 }], [3.75, { tf: -1, tete: -8 }], [4.05, { tf: 1, tete: 12 }], [4.4, { bust: 7, cou: 9, by: 11.5 }], [5, { c1: 1, by: 11.9, bust: 5 }], [5.3, { t1y: 16, o1: 0.4 }], [5.5, { c1: 0, m1x: -7, m1y: -6.6, o1: 0, by: 11.6 }], [6.2, { m1x: -2, m1y: -10, bust: 5 }],
  ], { fondu: 0.3, evts: [4.5, 4.9, 5.3, 5.7].map(t => ({ t, nom: 'pas' })), plus: (t, q) => { q.t1x = 7 - ENTRE(t); } }), ROUTE_ENTRE, { f1: [2.2, [4.14, 4.5, 11, 2.4], [4.94, 5.3, 25.6, 1.8]], f2: [-2, [4.54, 4.9, 18.2, 2.4], [5.34, 5.7, 32, 1.6]] }),
  // La main reste sur la pierre, à hauteur d'épaule, et c'est lui qui passe devant elle ; puis elle retombe et va en chercher une autre, plus loin.
  longe_mur: { duree: 2.4, boucle: true, vitesse: vitesse(3.1, 0.66, 1.2), fondu: 0.4, jeu: (t, q) => {
    const V = vitesse(3.1, 0.66, 1.2), POSEE = 1.45, u = t < POSEE ? 0 : (t - POSEE) / (2.4 - POSEE), f = (t / 1.2 + 0.04 * Math.sin(t / 1.2 * TAU)) % 1, s = Math.sin(f * TAU), appui = Math.sin(Math.min(1, t / POSEE) * Math.PI);
    Object.assign(q, { c1: 1, t1x: t < POSEE ? 10.4 - V * t : mel(10.4 - V * POSEE, 10.4, lisse(0, 1, u)), t1y: 16.4 - 0.8 * Math.min(1, t / POSEE) + 0.8 * lisse(0, 1, u) - 8 * Math.sin(u * Math.PI), a1: mel(64, 10, Math.sin(u * Math.PI)), k1: t < POSEE ? mel(1, 0.1, lisse(0.2, 0.8, t)) : mel(0.1, 1, lisse(0.6, 1, u)), o1: 0.9 - 0.8 * Math.sin(u * Math.PI), by: 11.3 - 0.3 * appui, bust: 4 + 5 * appui + 1.2 * s, dos: 8, cou: 6, tete: 22 + 5 * appui, m2x: 2.4 + 1.8 * s, m2y: -9.8, rf: 0.6, ra: 1.4 }); pas(f, q, 3.1, 1.2, { bob: 1.1, appui: 0.66 });
  } },
  // La quinte le prend devant la porte : il se retient au bois, le poing devant la bouche, et ne se plie qu'à moitié ; puis il se redresse, la main encore posée.
  tousse_porte: cles(3.5, false, [
    [0, { ...LASSE, t2x: D - 5, t2y: 15 }], [0.12, { c2: 0 }], [0.34, { ...TOUX, c2: 1, t2x: D - 1.6, t2y: 19, a2: 4, o2: 1, bust: 5, dos: 8, tete: 10, by: 11.9, ep: 1.6, bx: 0 }], [0.46, { bust: 17, dos: 15, cou: 9, tete: 32, by: 11.1, ep: 0, bx: -1 }, 'choc'], [0.7, { bust: 11, dos: 11, tete: 22, by: 11.5 }], [0.86, { bust: 19, dos: 16, tete: 36, by: 11 }, 'choc'], [1.14, { bust: 13, dos: 12, tete: 24, by: 11.4 }],
    [1.32, { bust: 22, dos: 18, tete: 40, by: 10.8, bx: -1.4 }, 'choc'], [1.95, { bust: 18, dos: 16, tete: 35, t2y: 18.4 }], [2.75, { bust: 5, dos: 7, cou: 6, tete: 8, by: 11.8, bx: 0, m1x: 4, m1y: -6, a1: -20, c2: 1, t2x: D - 1.6, t2y: 18.4 }], [3.15, { c2: 0, m2x: 3, m2y: -7.4, o2: 0.2, a2: 0 }], [3.5, { bust: 3, dos: 4, tete: -2, m1x: 1.6, m1y: -9, m2x: 2, m2y: -9 }],
  ], { fondu: 0.25, evts: [{ t: 0.44, nom: 'toux' }, { t: 0.84, nom: 'toux' }, { t: 1.3, nom: 'toux' }], plus: (t, q) => { q.trem = 0.25 * lisse(0.3, 0.6, t) * (1 - lisse(2, 2.6, t)); } }),
  // Il lève les yeux vers la fenêtre. La paume trouve le bois, puis le front. La dernière pose est celle de frappe_porte à 14,7 s.
  arrive_porte: cles(2.6, false, [
    [0, { by: 11.3, bust: 5, dos: 8, cou: 6, tete: 24, m1x: 4, m1y: -8.6, f1x: 2, f2x: -1.4, m2x: 2, m2y: -9.6, rf: 0.6, ra: 1.4 }], [0.6, { bust: 1, dos: 3, cou: 2, tete: -20, by: 11.7, m1x: 2, m1y: -10.2 }], [1.15, { tete: -22, c1: 0 }], [1.6, { c1: 1, t1x: D - 1.8, t1y: 17.4, a1: 6, o1: 0.6, bust: 7, dos: 6, tete: 10, front: 0 }], [1.75, { t1y: 17.2 }],
    [2.6, { front: 1, frontx: D - 0.6, t1y: 14.2, o1: 0.5, bust: 20, dos: 10, cou: 6, tete: 34, by: 11.2 }],
  ], { fondu: 0.4 }),
  // ───── fin de la dernière porte ─────

  // ───── L'ÉCHELLE ─────
  // Les barreaux sont trop loin pour lui : les mains descendent d'abord, l'une puis l'autre, et il se laisse glisser jusqu'au suivant.
  descend_barreau: cles(0.9, true, [
    [0, { ...BARREAU }], [0.3, { by: 8.8, bust: 3, dos: 6, tete: 36, bx: -1.6 }], [0.42, { by: 11.4, tete: 28 }], [0.58, { by: 7.8, bust: 8, tete: 32 }, 'choc'], [0.84, { by: 11.9, bust: -2, dos: 2, tete: 26, bx: -2 }],
  ], { hausse: CHUTE, fondu: 0.2, evts: [{ t: 0.55, nom: 'barreau' }], plus: (t, q) => {
    const z = CHUTE(t), main = (d: number, p: number, y: number, l: number) => { const k = lisse(d, p, t); return { y: y - l * k - (1 - l / 13) * -z - z, x: 7.8 - 2 * Math.sin(k * Math.PI) }; }, a = main(0.16, 0.32, 22.5, 8.5), b = main(0, 0.16, 16, 7), k = lisse(0.32, 0.5, t);
    q.t1y = a.y; q.t1x = a.x; q.t2y = b.y; q.t2x = b.x + 0.4; q.f1y = -13 * lisse(0.32, 0.55, t) - z; q.f2y = -13 * lisse(0.35, 0.58, t) - z; q.f1x = 6 - 3 * Math.sin(k * Math.PI); q.f2x = 5.4 - 4 * Math.sin(k * Math.PI);
  } }),
  // Elle le prend là-haut. Il se colle au bois, un pied lui échappe, il le remet.
  tousse_barreau: cles(1.9, false, [
    [0, { ...BARREAU }], [0.24, { ep: 1.6, bust: 0, tete: 12 }], [0.36, { ep: 0, bust: 16, dos: 18, tete: 52, by: 10, bx: -1 }, 'choc'], [0.56, { bust: 9, dos: 10, tete: 40 }], [0.68, { bust: 19, dos: 21, tete: 58, by: 9.4 }, 'choc'], [0.88, { bust: 11, dos: 12, tete: 46 }], [1, { bust: 21, dos: 23, tete: 62, by: 9 }, 'choc'],
    [1.02, { f2y: 0, f2x: 5.4 }], [1.12, { f2y: -4.6, f2x: 1.4 }, 'choc'], [1.3, { f2y: -3.6, f2x: 0.6 }], [1.52, { f2y: 0.6, f2x: 3.6 }], [1.6, { f2y: 0, f2x: 5.4 }], [1.4, { bust: 16, dos: 16, tete: 50 }], [1.9, { ...BARREAU }],
  ], { fondu: 0.15, evts: [{ t: 0.34, nom: 'toux' }, { t: 0.66, nom: 'toux' }, { t: 0.98, nom: 'toux' }] }),
  // Un bruit dans le bois. Plus rien ne bouge, sauf la tête qui descend voir.
  fige_barreau: cles(0.7, false, [[0, { ...BARREAU }], [0.07, { ep: 2.4, by: 10.6, bust: 6, tete: 10, ra: 0 }, 'choc'], [0.3, { tete: 14 }], [0.7, { ep: 2, by: 10.8, bust: 3, dos: 2, tete: 46, ra: 0, bx: -2.6 }]], { fondu: 0.13 }),
  // Les mains gardent un instant ce qui n'est plus là. Il part à la renverse : les pieds, puis le derrière ; et il reste assis, sonné.
  tombe_assis: enRoute(cles(2, false, [
    [0, { ...BARREAU, c1: 0, c2: 0, m1x: 7, m1y: 7.4, m2x: 7.4, m2y: 7, tete: 40, ep: 1.6 }], [0.14, { m1x: 6, m1y: 9.6, m2x: -5, m2y: 8.4, k2: -0.6, bust: -12, dos: -4, tete: -18, bouche: 0.8, by: 12, o1: 0.8, o2: 0.8 }], [0.27, { by: 11.6, bust: 0 }], [0.36, { by: 5.4, bust: 24, dos: 12, tete: 24, bx: -1.6, m1x: 7, m1y: 1, m2x: 3, m2y: 4 }, 'choc'],
    [0.46, { by: 5.6, bust: 6, bx: -3.4 }], [0.6, { by: 3.6, bust: -13, dos: 2, bx: -4.6, tete: -8, m1x: -5.4, m1y: -6, k1: -1, a1: 60, m2x: -4.4, m2y: -6.4, k2: -1, a2: 60, o1: 0.4, o2: 0.4 }, 'choc'], [0.72, { by: 4.9, bust: -7 }], [0.86, { by: 3.8, bust: -8, dos: 6, bouche: 0 }, 'choc'], [1.3, { bust: 2, dos: 13, cou: 8, tete: 24 }],
    [1.5, { m1x: -5, m1y: -6.4, m2x: -4.4, m2y: -6.6, k1: -1, k2: -1 }], [2, { ...ASSIS, by: 3.8, bx: -4, bust: 7, tete: 20 }],
  ], { fondu: 0.14, hausse: courbe([[0, 0], [0.06, -0.6], [0.16, -5.6], [0.29, -17, 'choc'], [2, -17]], 2), evts: [{ t: 0.28, nom: 'sol' }, { t: 0.58, nom: 'assis' }], plus: (t, q) => { plus(q, 'tete', 9 * Math.sin((t - 1.3) * 22) * lisse(1.3, 1.42, t) * (1 - lisse(1.6, 1.85, t))); } }), [[0, 0], [0.04, 0], [0.3, -8], [0.62, -11], [2, -11]], {
    f1: [6, [-0.05, 0.3, -6.6, 4], [0.38, 0.62, -5.6, 2]], f2: [5.4, [-0.02, 0.31, -10, 3], [0.42, 0.68, -4.4, 2.6]],
  }),
  // Il bascule en avant, sur les genoux. Là-haut il n'y a plus rien : la main y va quand même, le plus haut qu'elle peut. Elle retombe, et ça monte tout seul ; il pleure le visage levé, puis dans ses deux mains, puis il regarde encore.
  pleure_genoux: enRoute(cles(12.2, false, [
    [0, { ...ASSIS }], [0.42, { bust: 20, dos: 16, tete: 26, bx: -2.6, m1x: 7.4, m1y: -5.6, m2x: 7.8, m2y: -5.2, a1: 50, a2: 50, o1: 0.7, o2: 0.7 }], [0.86, { by: 5.4, bust: 26, dos: 12, bx: 0, tete: 18, f1a: -20, f2a: -20 }], [1.2, { ...GENOUX, bust: 9, tete: 6, m1x: 4.6, m1y: -7.4, m2x: 5.4, m2y: -7 }], [1.5, { bust: 1, dos: 4, tete: 6 }],
    [2.1, { tete: -44, cou: -8, dos: -5, bust: -4, m1x: 3.4, m1y: -7.6, m2x: 3, m2y: -8.8, ep: 0.4 }], [2.35, { m1x: 7.6, m1y: 0 }], [2.8, { m1x: 5.6, m1y: 9.4, a1: -24, o1: 1, k1: 1, by: 7.4, bust: -2, ep: 2 }], [3.2, { m1x: 5.4, m1y: 10.2, by: 7.7 }], [3.55, { m1x: 5.9, m1y: 9.7, bouche: 0 }], [3.7, { by: 7.4 }],
    [4.15, { m1x: 7, m1y: -2.4, a1: 10, o1: 0.4, by: 5.3, bust: 1, dos: 1, ep: 0 }, 'choc'], [4.5, { m1x: 3, m1y: -8.8, a1: 0, o1: 0, tete: -42, cou: -7, bouche: 0.6 }], [6.6, { tete: -40, bust: -4, dos: -3, bouche: 0.7 }],
    [7.1, { m1x: 5.4, m1y: -3, m2x: 6, m2y: -3.4, tete: 0, cou: 6 }], [7.5, { tete: 40, cou: 14, dos: 26, bust: 16, bouche: 0, m1x: 6.4, m1y: 3.2, m2x: 7, m2y: 2.6, a1: -64, a2: -70, k1: 1, k2: 1, by: 4.8 }], [9.4, { tete: 44, dos: 29, bust: 19, m1x: 6.2, m1y: 2.8 }],
    [10, { m1y: 1, m2y: 0.4, bust: 14 }], [10.6, { m1x: 3.6, m1y: -8.2, m2x: 4.2, m2y: -8, a1: 0, a2: 0, tete: -34, cou: -4, dos: 0, bust: -1, by: 5.3, bouche: 0.4 }], [12.2, { tete: -43, cou: -8, dos: -4, bust: -4, bouche: 0.6, m1x: 3, m1y: -8.8, m2x: 3, m2y: -8.8 }],
  ], { fondu: 0.35, reprise: 4.5, evts: [{ t: 0.95, nom: 'genoux' }, { t: 2.35, nom: 'tend' }, { t: 4.25, nom: 'pleure' }, { t: 7.5, nom: 'mains' }, { t: 10.55, nom: 'encore' }], plus: (t, q) => {
    const k = lisse(4, 4.7, t), h = sanglot(Math.max(0, t - 4.2), 2.5) * k; plus(q, 'ep', 1.8 * h); plus(q, 'dos', -7 * h); plus(q, 'tete', -7 * h); plus(q, 'by', 0.6 * h); plus(q, 'm1y', 0.7 * h); plus(q, 'm2y', 0.7 * h); q.trem = 0.2 * k + 0.14 * lisse(2.7, 3, t) * (1 - lisse(3.6, 4, t));
  } }), [[0, 0], [0.4, 0.6], [0.95, 8.4], [1.25, 9.6], [12.2, 9.6]], { f1: [5.4], f2: [6.6, [0.98, 1.2, 4.2, 1]] }),
  // ───── fin de l'échelle ─────

  // ───── DANS SON LIT ─────
  // La toux lui passe dans le sommeil : le dos se ramasse, puis se défait.
  tousse_dort: cles(2.2, false, [
    [0, couche], [0.2, { ep: 1.4, bust: 45, dos: 46 }], [0.32, { ep: 0, bust: 57, dos: 58, by: 5, tete: 104 }, 'choc'], [0.56, { bust: 48, dos: 50, by: 4.4 }], [0.68, { bust: 58, dos: 58, by: 5, tete: 106 }, 'choc'], [1.3, { bust: 48, dos: 48, tete: 96 }], [2.2, couche],
  ], { fondu: 0.25, evts: [{ t: 0.3, nom: 'toux' }, { t: 0.66, nom: 'toux' }] }),
  // Elle s'est levée d'un coup. Il pousse sur ses mains, il tourne vers elle et s'assoit sur ses talons, encore plein de sommeil.
  s_eveille: cles(1.7, false, [
    [0, enFace(couche)], [0.18, { tete: 82, dos: -40 }], [0.36, { m1x: -4, m1y: -5 }], [0.5, { by: 5, bust: -30, dos: -10, cou: -4, tete: 24, bx: 4, m1x: -5, m1y: -7, m2x: -3, m2y: -7, f1x: 4, f2x: 6, s1: -1, s2: -1, tf: -1 }], [0.78, { tf: 1, tete: 10, bust: -6, dos: 4, bx: 1 }], [0.84, { s1: 1, s2: 1, f1x: -4, f2x: -5.4 }], [1.06, { ...GENOUX, bust: 5, tete: 14, m1x: 5.4, m1y: 3.6, k1: 0.8, a1: 100 }, 'choc'], [1.3, { m1x: 4.8, m1y: 4.2, tete: 10 }], [1.44, { m1x: 5.6, m1y: 3.4, tete: 2 }], [1.7, ATTEND],
  ], { fondu: 0.32, volte: true }),
  // Il se ramasse sous elle, la tête dans les épaules, tout petit.
  se_tapit: cles(3.4, false, [
    [0, ATTEND], [0.12, { ep: 2, by: 5.6, tete: -14 }], [0.46, { ...TAPI, by: 4.8, bust: 7 }, 'choc'], [0.7, TAPI], [2.2, { bust: 1.5, tete: 34, trem: 0.3 }], [3.4, TAPI],
  ], { fondu: 0.3, reprise: 0.7 }),
  // Le pire moment. La première lui échappe ; la seconde se casse dans une main qui n'est pas la sienne.
  tousse_tapi: cles(3.6, false, [
    [0, TAPI], [0.1, { ep: 0.6, bust: -1, dos: 4, tete: 24 }], [0.2, { ep: 2, bust: 10, dos: 17, by: 6, tete: 50 }, 'choc'], [0.42, { bust: 2, dos: 8, tete: 34, by: 5.6 }], [0.54, { bust: 8, dos: 15, by: 5.8, tete: 46 }, 'choc'], [0.74, { bust: 3, dos: 10, trem: 0.7 }], [0.92, { bust: 5, by: 5.5 }], [1.3, { ...TAPI, trem: 0.6, ra: 0.2 }], [3.6, { ...TAPI, trem: 0.3, ra: 0.4 }],
  ], { fondu: 0.25, reprise: 1.3, evts: [{ t: 0.18, nom: 'toux' }, { t: 0.52, nom: 'toux' }] }),
  // C'est passé. Il relève la tête, il la regarde, et il va se mettre dans ses bras.
  se_blottit_lit: cles(4.4, false, [
    [0, TAPI], [0.5, { ...GENOUX, bust: 2, tete: -16, m1x: 4, m1y: -5, m2x: 5, m2y: -4 }], [0.72, { bust: 3, tete: -18 }], [1.15, { ...BLOTTI, by: 8.6, bust: 7 }], [1.4, BLOTTI], [2.9, { bust: 5, bx: 0.8 }], [4.4, BLOTTI],
  ], { fondu: 0.2, reprise: 1.4 }),
  tousse_blotti: cles(2, false, [
    [0, BLOTTI], [0.16, { ep: 1.4, bust: 4 }], [0.28, { ep: 0, bust: 17, dos: 18, tete: 32 }, 'choc'], [0.5, { bust: 9, dos: 10 }], [0.62, { bust: 18, dos: 19, tete: 34 }, 'choc'], [1.2, { bust: 9, dos: 9, tete: 18 }], [2, BLOTTI],
  ], { fondu: 0.25, evts: [{ t: 0.26, nom: 'toux' }, { t: 0.6, nom: 'toux' }] }),
  // Les bras sont partis. Il ne comprend pas ; il en tend un, la main ouverte, et il attend.
  tend_main_lit: cles(3.4, false, [
    [0, BLOTTI], [0.5, { ...ATTEND, bust: 0, tete: -8 }], [0.9, { bust: 1, tete: -14 }], [1.3, { m1x: 5, m1y: -4, a1: 20 }], [1.75, { bust: 9, bx: 1.4, m1x: 10.8, m1y: 0.6, a1: -14, o1: 1, k1: 0.6, tete: -16 }], [2.4, { m1x: 11, m1y: 1.4 }], [3.4, { m1x: 10.4, m1y: -0.8, bust: 8, tete: -12, o1: 0.8 }],
  ], { fondu: 0.3 }),
  // ───── fin du lit ─────

  // ───── LA TABLE, L'ÂTRE, LA PORTE ─────
  // C'est lui ! Il se retourne en l'air. Il retombe, il repart, et il reste sur la pointe des pieds pour voir plus loin.
  bondit: cles(2, false, [
    [0, enFace({ by: 11.4, bust: 6, tete: 0, m1x: 4.6, m1y: -5.5, m2x: 5.4, m2y: -5.2 })], [0.16, { ...enFace({ by: 9.2, bust: 12, dos: 6, m1x: -3, m1y: -9, m2x: -2, m2y: -9.4, tete: -6 }), ep: 0.6 }], [0.2, { f1a: 0, f2a: 0 }], [0.3, { by: 12.6, bust: -4, dos: 0, tete: -18, tf: 1, s1: 1, s2: 1, g1: 1, g2: 1, k1: 0.6, k2: 0.6, m1x: 5, m1y: 9.2, m2x: 7, m2y: 8.4, o1: 0.8, o2: 0.8, a1: 0, a2: 0, cou: 3, bx: 0, f1x: 1.8, f2x: -1.4, f1a: -26, f2a: -26, bouche: 0.7 }],
    [0.52, { by: 10, bust: 6, f1a: 0, f2a: 0, f1x: 2.2, f2x: -2 }, 'choc'], [0.66, { by: 11.2 }], [0.72, { f1a: 0, f2a: 0 }], [0.84, { by: 12.5, bust: -3, f1a: -20, f2a: -20 }], [1, { by: 10.6, f1a: 0, f2a: 0 }, 'choc'], [1.35, { by: 12.7, bust: 3, dos: 1, tete: -16, m1x: 8, m1y: 5, m2x: 3, m2y: -8, o2: 0.2, f1a: -24, f2a: -24, bouche: 0.3 }], [1.7, { by: 12.5, m1x: 7, m1y: 2 }], [2, { by: 11.9, bust: 1, f1a: 0, f2a: 0, m1x: 3, m1y: -9, o1: 0.2, bouche: 0, tete: -10 }],
  ], { volte: true, fondu: 0.24, hausse: courbe([[0, 0], [0.18, 0], [0.34, 6], [0.5, 0, 'choc'], [0.72, 0], [0.85, 3.4], [0.98, 0, 'choc'], [2, 0]], 2), evts: [{ t: 0.2, nom: 'saute' }, { t: 0.5, nom: 'sol' }, { t: 0.98, nom: 'sol' }] }),
  // Le bol est haut. Sur la pointe des pieds, les lèvres au bord.
  boit: cles(2, false, [
    [0, {}], [0.4, { c1: 0.8, c2: 0.8, t1x: 9.6, t1y: 24.6, t2x: 14, t2y: 24.8, bust: 6, by: 11.8, tete: 6 }], [0.8, BOIT], [1.1, { tete: 26, bust: 18 }], [1.4, { tete: 21, bust: 17 }], [1.7, { tete: 26, bust: 18 }], [2, BOIT],
  ], { fondu: 0.3 }),
  // Elle le prend la bouche pleine. La main lâche tout, le bol y passe ; trois quintes, un pas en arrière, le poing devant la bouche.
  tousse_table: enRoute(cles(2.5, false, [
    [0, BOIT], [0.12, { ep: 1.8, tete: 8, bust: 13 }], [0.24, { ...TOUX, bust: 30, dos: 20, tete: 44, by: 10.8, c2: 0, m2x: 9, m2y: 8, o2: 0.8, m1x: 7, m1y: 3 }, 'choc'], [0.5, { ...TOUX, bust: 12, dos: 10, tete: 22, by: 11.4, m2x: 6, m2y: -4 }], [0.68, { ...TOUX, bust: 27 }, 'choc'], [0.92, { bust: 16, dos: 12, tete: 28 }], [1.08, { ...TOUX, bust: 31, dos: 20, tete: 46, by: 10.2 }, 'choc'], [1.6, { bust: 26, dos: 18, tete: 42, by: 10.4 }], [2.1, { bust: 9, dos: 10, cou: 10, tete: 24, by: 11.6, bx: 0, m1x: 6, m1y: -0.6, a1: -30 }], [2.5, { bust: 4, dos: 9, cou: 12, tete: 24, by: 11.9, m1x: 6.8, m1y: -1.4, a1: -16, o1: 0.5, m2x: 3, m2y: -9 }],
  ], { fondu: 0.14, evts: [{ t: 0.22, nom: 'toux' }, { t: 0.66, nom: 'toux' }, { t: 1.06, nom: 'toux' }], plus: (t, q) => { q.trem = 0.25 * lisse(0.2, 0.5, t); } }), [[0, 0], [0.24, 0], [0.8, -4], [2.5, -4]], { f2: [-2, [0.28, 0.48, -6.4, 1.6]], f1: [2.2, [0.56, 0.8, -1.8, 1.4]] }),
  // Il y a quelque chose sur sa main. Sur l'autre aussi. Il frotte. Il regarde encore : c'est toujours là.
  voit_mains: cles(2.9, false, [
    [0, { m1x: 6.8, m1y: -1.4, a1: -16, o1: 0.5, m2x: 3, m2y: -9, tete: 24, cou: 12, dos: 9, bust: 4 }], [0.35, { m1x: 7.2, m1y: 0.4, a1: -14, o1: 1 }], [0.75, { m2x: 8.2, m2y: 2.2, a2: -28, o2: 1, tete: 21, cou: 14, dos: 10, bust: 2 }], [1.15, { m1x: 7, m1y: 0, m2x: 8, m2y: 2, a1: -14, a2: -28, o1: 1, o2: 1, tete: 22 }],
    [1.36, { m1x: 5, m1y: -5, m2x: 5.8, m2y: -4.4, a1: 0, a2: 0, o1: 0.2, o2: 0.2, tete: 32, bust: 5 }], [1.5, { m1y: -9, m2y: -8.4 }], [1.64, { m1y: -5.2, m2y: -4.6 }], [1.78, { m1y: -9, m2y: -8.4 }], [1.92, { m1x: 5, m1y: -5, m2x: 5.8, m2y: -4.4, o1: 0.2, o2: 0.2, a1: 0, a2: 0 }], [2.2, { m1x: 7, m1y: 0.6, m2x: 8, m2y: 2.6, a1: -14, a2: -28, o1: 1, o2: 1, tete: 20, bust: 2 }], [2.9, { m1x: 7, m1y: 0.4, m2x: 8, m2y: 2.4, tete: 22 }],
  ], { fondu: 0.25, evts: [{ t: 1.48, nom: 'frotte' }, { t: 1.76, nom: 'frotte' }], plus: (t, q) => { q.trem = 0.3 * lisse(2, 2.4, t); } }),
  // Il les lui montre. C'est elle qui sait si c'est grave.
  montre_mains: cles(3, false, [
    [0, { m1x: 7, m1y: 0.4, m2x: 8, m2y: 2.4, a1: -14, a2: -28, o1: 1, o2: 1, tete: 22, cou: 14, dos: 10, bust: 2 }], [0.45, { tete: 10, cou: 8, dos: 6 }], [0.95, TENDUES], [2, { m1y: 2.4, m2y: 4.4, bust: 4 }], [3, TENDUES],
  ], { fondu: 0.3, reprise: 1, plus: (_, q) => { q.trem = 0.3; } }),
  // Elle s'est écartée. Alors il avance, d'un pas, les mains devant.
  avance_mains: enRoute(cles(1.8, false, [
    [0, TENDUES], [0.2, { bust: 7 }], [0.6, { bust: 9, by: 11.4 }], [1.1, { ...TENDUES, bust: 7, tete: -28, m1x: 8.2, m2x: 9.2 }], [1.8, { ...TENDUES, tete: -28 }],
  ], { fondu: 0.2, evts: [{ t: 0.52, nom: 'pas' }, { t: 1, nom: 'pas' }], plus: (_, q) => { q.trem = 0.3; } }), [[0, 0], [0.15, 0], [0.6, 3.4], [1, 5], [1.8, 5]], { f1: [2.2, [0.2, 0.52, 7.4, 1.8]], f2: [-2, [0.72, 1, 3, 1.4]] }),
  // C'est à cause d'elles. Il les regarde, il les baisse, il les met derrière lui.
  cache_mains: cles(2.4, false, [
    [0, { ...TENDUES, tete: -28 }], [0.5, { tete: 18, cou: 11, dos: 7 }], [0.6, { m1x: 8, m1y: 0.6, m2x: 8.8, m2y: 2.4 }], [1.05, { m1x: 7, m1y: -3, m2x: 7.6, m2y: -2, o1: 0.7, o2: 0.7, tete: 26 }], [1.5, { m1x: 2.4, m1y: -10.2, m2x: 3, m2y: -10, o1: 0.2, o2: 0.2, a1: 0, a2: 0, k1: 0.2, k2: 0.2, tete: 24, bust: 3 }], [2, { ...DOS, bx: 0, tete: 18 }], [2.4, DOS],
  ], { fondu: 0.25 }),
  // Il est venu voir. Cinq pas, de plus en plus petits.
  vient_voir: enRoute(cles(2.3, false, [
    [0, { bust: 5, tete: 0 }], [0.26, { by: 12.2 }], [0.44, { by: 11.5, m1x: 3, m1y: -10, m2x: 0, m2y: -10 }], [0.64, { by: 12.2 }], [0.82, { by: 11.5, m1x: -1, m1y: -10, m2x: 4, m2y: -9.8 }], [1.02, { by: 12.2 }], [1.2, { by: 11.5, m1x: 3, m2x: 0 }], [1.4, { by: 12.1, bust: 4 }], [1.6, { by: 11.6, m1x: 1, m2x: 3 }], [2, { by: 11.8, bust: 2, m1x: 1.6, m1y: -10.4, m2x: 3.6, m2y: -9 }], [2.3, { by: 11.9, bust: 2, cou: 4, tete: -6, m2x: 5, m2y: -7, a2: -30 }],
  ], { fondu: 0.2, evts: [0.42, 0.8, 1.18, 1.58, 1.98].map(t => ({ t, nom: 'pas' })) }), [[0, 0], [0.42, 6.4], [0.8, 13.6], [1.18, 20.8], [1.58, 26.4], [2, 30], [2.3, 30]], {
    f1: [2.2, [0.06, 0.42, 10.6, 1.8], [0.84, 1.18, 25, 1.8], [1.66, 1.98, 32.2, 1.4]], f2: [-2, [0.46, 0.8, 17.8, 1.8], [1.24, 1.58, 28, 1.6]],
  }),

  // ───── la balle : elle rebondit ─────
  // Ses bras font ce qu'elle fait : en l'air quand elle est en l'air, en bas quand elle tape, et puis tendus vers elle.
  guette_rebond: cles(1.7, false, [
    [0, { by: 12.5, bust: 5, dos: 1, bx: 0.6, m1x: 7, m1y: 2.6, k1: 1, m2x: 7.8, m2y: 3.8, f1a: -18, f2a: -18, bouche: 0.3 }], [0.34, { by: 12.9, bust: -5, dos: -2, bx: 0, m1x: 7, m1y: 8.4, m2x: 8.4, m2y: 7.2, f1a: -30, f2a: -30, bouche: 0.5, o1: 0.8, o2: 0.8 }], [0.5, { m1y: 8, m2y: 7 }], [0.84, { by: 9.2, bust: 19, dos: 8, bx: -0.4, m1x: 9.4, m1y: -5.4, m2x: 10, m2y: -4.4, f1a: 0, f2a: 0 }], [0.92, { by: 9, m1y: -5.6 }],
    [1.3, { by: 12.2, bust: 3, dos: 1, bx: 1, m1x: 9.6, m1y: 2.4, m2x: 10.2, m2y: 1.4, f1a: -14, f2a: -14 }], [1.48, { by: 12, m1x: 10.9, m1y: 1.9, m2x: 11.3, m2y: -0.4, bust: 4 }], [1.7, { m1x: 8.4, m1y: 1.3, m2x: 8.8, m2y: -1 }],
  ], { fondu: 0.2 }),
  // Attrapée en l'air ! Elle descend avec ses mains jusqu'au manteau, il se plie dessus, et il en sautille.
  cueille_balle: cles(1.6, false, [
    [0, { by: 12, bust: 4, dos: 1, bx: 1, m1x: 9.8, m1y: 0.6, m2x: 10.2, m2y: -1.6, k1: 1, k2: 1, o1: 0.8, o2: 0.8, bouche: 0.4, tete: -4 }], [0.16, { m1x: 8.6, m1y: -2.6, m2x: 9, m2y: -4.2 }], [0.34, { by: 10, bx: -1.6, bust: 20, dos: 12, m1x: 5.6, m1y: -6.4, m2x: 6.8, m2y: -6.8, tete: 26, a1: 10 }], [0.55, { bust: 17, tete: 34, by: 10.6 }], [0.8, { bust: -3, dos: 0, cou: 2, tete: -14, by: 12.4, bx: 0, bouche: 0.8, f1a: -20, f2a: -20, m1x: 5.4, m1y: -5.4 }],
    [0.95, { by: 10.6, f1a: 0, f2a: 0 }, 'choc'], [1.14, { by: 11.9, tete: -10, bust: 0 }], [1.6, { by: 11.9, bust: 1, dos: 3, cou: 6, tete: 10, m1x: 7, m1y: -4.4, m2x: 7.6, m2y: -5.6, a1: 16, o1: 0.2, o2: 0.2, bouche: 0.3 }],
  ], { fondu: 0.1, evts: [{ t: 0.78, nom: 'rit' }] }),
  // Il plonge, il remonte, et il la laisse partir tout là-haut ; les bras restent en l'air avec elle.
  lance_haut: cles(2.6, false, [
    [0, { m1x: 7, m1y: -4.4, m2x: 7.6, m2y: -5.6, a1: 16, tete: 10, o1: 0.2, o2: 0.2, bouche: 0.3 }], [0.36, { by: 8.8, bust: 20, dos: 12, bx: -0.8, tete: -6, m1x: 5, m1y: -9.4, k1: 0.6, a1: 10, m2x: 5.8, m2y: -9 }], [0.44, { by: 8.8, m1x: 5.2, m1y: -9.4 }], [0.56, { m1x: 6.6, m1y: -5.6, a1: -6 }], [0.68, { m1x: 8.2, m1y: -0.6, a1: -10, k1: 1 }], [0.76, { by: 12.8, bust: -4, dos: -2, bx: 1, m2x: 9, m2y: 2.4, tete: -14, f1a: -30, f2a: -30, o1: 0.8, o2: 0.8, bouche: 0.6 }],
    [0.82, { m1x: 8.4, m1y: 3.4, a1: 0 }], [0.98, { m1x: 7.4, m1y: 7.4, m2x: 8, m2y: 7.4 }], [1, { by: 12.9, dz: 0 }], [1.3, { by: 12.4, m1x: 7, m1y: 7.8, m2x: 8, m2y: 6.6, f1a: -22, f2a: -22 }], [1.7, { by: 11.2, bust: 6, dos: 2, m1x: 7, m1y: 2, m2x: 8, m2y: 2.4, f1a: 0, f2a: 0, tete: 0 }], [2.1, { by: 12.4, f1a: -16, f2a: -16 }], [2.6, { by: 12.5, bust: 5, dos: 1, bx: 0.6, m1x: 7, m1y: 2.6, m2x: 7.8, m2y: 3.8, f1a: -18, f2a: -18, bouche: 0.3 }],
  ], { fondu: 0.12, evts: [{ t: 1.1, nom: 'rit' }] }),
  // Il saute pour elle, les deux bras tendus. Elle est bien plus haut. Il retombe, et ses mains restent en l'air.
  saute_balle: cles(1.7, false, [
    [0, { by: 12.5, bust: 5, dos: 1, bx: 0.6, m1x: 7, m1y: 2.6, m2x: 7.8, m2y: 3.8, tete: -6, f1a: -18, f2a: -18, bouche: 0.3 }], [0.12, { by: 9.8, bust: 10, tete: -20, f1a: 0, f2a: 0, m1y: -2, m2y: -1, dz: 0 }], [0.22, { by: 12.8, f1a: -34, f2a: -34, dz: 0 }], [0.36, { by: 12.9, dz: 3.4, bust: -8, dos: -3, tete: -36, cou: 0, bx: 0, m1x: 4.6, m1y: 10.8, m2x: 2.6, m2y: 10.4, k1: 0.6, k2: 0.6, o1: 1, o2: 1 }], [0.52, { dz: 0, by: 12.4, bust: -12, tete: -40, f1a: -20, f2a: -20 }, 'choc'], [0.6, { by: 10.2, f1a: 0, f2a: 0 }], [0.85, { by: 11.9, bust: -5, m1x: 5, m1y: 9.6, m2x: 4, m2y: 8.6, bouche: 0.1 }],
    [1.7, { bust: 2, dos: 3, tete: -10, m1x: 6, m1y: -3, m2x: 7, m2y: -2, o1: 0.4, o2: 0.4, k1: 1, k2: 1, bouche: 0 }],
  ], { fondu: 0.14, evts: [{ t: 0.52, nom: 'pas' }] }),
  // Debout, petit, le poing devant la bouche. Il attend qu'on se retourne.
  tousse_debout: cles(3, false, [
    [0, LASSE], [0.2, { ...TOUX, bust: 6, dos: 8, tete: 14, by: 11.8, ep: 1.6 }], [0.32, { ...TOUX, bust: 26, dos: 18, tete: 40, ep: 0 }, 'choc'], [0.56, { bust: 14, dos: 11, tete: 26, by: 11.2 }], [0.72, { ...TOUX, bust: 28, tete: 42 }, 'choc'], [0.98, { bust: 17, dos: 12, tete: 28, by: 11 }], [1.16, { ...TOUX, bust: 31, dos: 20, tete: 46, by: 10.2 }, 'choc'], [1.7, { bust: 26, dos: 18, tete: 42 }],
    [2.3, { bust: 8, dos: 9, cou: 6, tete: 4, by: 11.6, bx: 0, m1x: 5.4, m1y: -2 }], [3, { bust: 6, tete: -8, cou: 4, m1x: 4.6, m1y: -5, a1: -20 }],
  ], { fondu: 0.2, evts: [{ t: 0.3, nom: 'toux' }, { t: 0.7, nom: 'toux' }, { t: 1.14, nom: 'toux' }], plus: (t, q) => { q.trem = 0.25 * lisse(0.2, 0.5, t); } }),
  // Agrippé à sa robe. Elle pousse. Quatre pas à reculons avant d'avoir compris ; puis il tend les bras.
  projete: enRoute(cles(6, false, [
    [0, { c1: 1, c2: 1, t1x: 8, t1y: 19, t2x: 9, t2y: 21, a1: 40, a2: 40, o1: 0.2, o2: 0.2, bust: 8, tete: -20, cou: 2, bx: 0.6 }], [1.2, { bust: 12, tete: -8, t1x: 8, t1y: 19 }], [2, { tete: -24, bust: 9, bx: 0.6, c1: 1, c2: 1, by: 11.9 }], [2.32, { tete: -24, bust: 9, bx: 0.6 }],
    [2.42, { c1: 0, c2: 0, bust: -26, dos: -12, bx: -1, by: 10.8, tete: 22, m1x: 8.6, m1y: 3, m2x: 9, m2y: 5, o1: 1, o2: 1, a1: 0, a2: 0, bouche: 0.6 }, 'choc'], [2.72, { bust: -22, by: 10.2 }], [3, { bust: -9, dos: 0, by: 9.6, bx: 0, tete: 6, m1x: 6, m1y: 6, m2x: 8, m2y: 7 }], [3.34, { bust: 10, dos: 8, by: 10.2, tete: -4, m1x: 8, m1y: -3, m2x: 9, m2y: -1 }], [3.8, { bust: 11, dos: 5, by: 11.7, tete: -20, m1x: 9.6, m1y: 1, m2x: 10.4, m2y: 3, bouche: 0.4 }], [6, { bust: 14, tete: -22, m1x: 10, m1y: 1.6, m2x: 10.6, m2y: 3.6 }],
  ], { evts: [{ t: 2.5, nom: 'pas' }, { t: 2.72, nom: 'pas' }, { t: 2.94, nom: 'pas' }, { t: 3.2, nom: 'pas' }], plus: (t, q) => { q.trem = 0.25 * lisse(2.8, 3.4, t); } }), [[0, 0], [2.32, 0], [2.44, -6], [2.75, -17], [3.1, -25.5], [3.5, -30], [6, -30]], {
    f2: [-2, [2.32, 2.5, -14, 2.4], [2.74, 2.94, -28, 2.2], [3.26, 3.46, -32, 1.4]], f1: [2.2, [2.52, 2.72, -21, 2.2], [2.98, 3.2, -27.8, 1.6]],
  }),
  // La porte. Il attend qu'elle se rouvre. Il pose la main dessus, pour voir.
  porte_close: cles(2.7, false, [
    [0, { bust: 13, dos: 5, tete: -22, m1x: 10, m1y: 1.6, m2x: 10.6, m2y: 3.6, o1: 1, o2: 1, bouche: 0.4 }], [0.1, { ep: 2.4, bust: -5, by: 10.8, bx: -0.6, tete: 12, m1x: 5, m1y: 3, m2x: 6, m2y: 4.4, a1: -50, a2: -50, o1: 0.4, o2: 0.4, bouche: 0 }, 'choc'], [0.55, { bust: -4, tete: 4 }], [1.15, { ep: 0, bust: 3, dos: 3, by: 11.9, bx: 0, tete: -14, m1x: 4, m1y: -5, m2x: 3, m2y: -9.6, a1: 0, a2: 0, o2: 0 }], [1.2, { c1: 0 }],
    [1.65, { c1: 1, t1x: D - 1.6, t1y: 19, a1: 4, o1: 1, bust: 7, tete: -6 }], [2.35, { t1x: D - 1.6, t1y: 19, bust: 9, tete: 0, o1: 1 }], [2.7, { c1: 1, t1x: D - 5, t1y: 19, o1: 0, bust: 2, tete: -8, f1x: 2, f2x: -1.4 }],
  ], { fondu: 0.16 }),
  // Assis contre elle, il cherche encore une fois : la paume bien à plat, à la hauteur des yeux.
  paume_assis: cles(5, false, [
    [0, { ...assis, tete: 47, bust: 12, dos: 20, m1x: 4.4, m1y: -4.4, a1: 20, o1: 0 }], [0.6, { tete: 28, dos: 16 }], [0.5, { c1: 0 }], [1.2, { c1: 1, t1x: D - 1.6, t1y: 18.6, a1: 4, o1: 1, bust: 4, dos: 12, cou: 6, tete: -4 }], [2.4, { t1x: D - 1.6, t1y: 18.6, bust: 6, tete: 0 }], [5, { bust: 8, tete: 8, t1y: 18 }],
  ], { fondu: 0.3, plus: (_, q) => { q.trem = 0.2; } }),
  // ───── fin de la table, de l'âtre et de la porte ─────

  // ───── LA FIN ─────
  // Comme à cache-cache, le front sur les bras. Sauf que personne n'est parti se cacher.
  visage_mur: cles(9, true, [[0, MUR], [2.6, { bust: 15, dos: 12 }], [4.4, { by: 11.2, tete: 34 }], [5, { f2x: -5, f2y: 0 }], [5.3, { f2y: 0.8 }], [5.6, { f2x: -4.4, f2y: 0 }], [7, { by: 11.5, tete: 31 }]], { fondu: 0.5 }),
  tousse_mur: cles(2.6, false, [[0, MUR], [0.3, { bust: 9, ep: 1.6, tete: 24 }], [0.42, { bust: 21, dos: 20, ep: 0, by: 11, tete: 40 }, 'choc'], [0.66, { bust: 13, dos: 14 }], [0.76, { bust: 22, dos: 22, by: 10.9, tete: 42 }, 'choc'], [1.5, { bust: 16, dos: 15, by: 11.2 }], [2.6, MUR]], { fondu: 0.2, evts: [{ t: 0.4, nom: 'toux' }, { t: 0.74, nom: 'toux' }] }),
  // Quelqu'un a levé la main, une fois. La toux s'arrête, le front quitte la pierre, l'oreille se tourne ; il retient son souffle. Les bras n'osent pas encore.
  ecoute_mur: cles(6, false, [
    [0, MUR], [0.16, { ep: 1.4, ra: 0, bust: 12 }], [0.62, { front: 0, bx: -1.4, bust: 3, dos: 3, cou: 1, tete: 2, by: 12, ep: 0.9 }], [1.5, { tete: -4 }], [2.1, { bx: -1.8, tete: -12, bust: 1, ep: 0.6 }], [3.6, { bx: -1.6, tete: -6 }], [4.6, { tete: -14, bx: -1.9 }], [6, { bx: -1.8, tete: -12, bust: 1, dos: 3, cou: 1, by: 12, ep: 0.6 }],
  ], { reprise: 2.1, fondu: 0.12 }),
  // La clochette. La tête rentre d'un coup entre les épaules et n'en ressort qu'à moitié.
  rentre_tete: cles(2.6, false, [
    [0, MUR], [0.13, { ep: 3, by: 7.6, bx: -4.4, front: 0, bust: 20, dos: 20, cou: 8, tete: 48, c1: 0, c2: 0, m1x: 5.6, m1y: 3.4, m2x: 6.4, m2y: 2.6, a1: -60, a2: -50, k1: 1, k2: 1, g1: 0.5, g2: 0.5, trem: 0.5 }, 'choc'], [1.7, { by: 7.8, trem: 0.4, tete: 46 }], [2.6, { by: 8.6, ep: 2.4, tete: 38, trem: 0.2 }],
  ], { reprise: 1.7, fondu: 0.16 }),
  // On vient. Il se fait plat contre la pierre, le plus petit possible.
  serre_mur: cles(3, true, [[0, { ...MUR, bx: 2.6, by: 11.2, bust: 5, dos: 5, cou: 4, tete: 20, ep: 2.4, trem: 0.3, f1x: 2, f2x: 0.4 }], [1.4, { by: 11, ep: 2.8, tete: 22 }]], { fondu: 0.35 }),
  // Le souffle s'arrête d'abord. Le front quitte la pierre. Il regarde par-dessus son épaule avant d'oser tourner les pieds.
  releve_tete: cles(4.6, false, [
    [0, MUR], [0.12, { ep: 1.2, ra: 0 }], [0.9, { front: 1, tete: 31, ep: 1 }], [1.5, { front: 0, bx: -1, tete: 2, cou: 4, bust: 8, dos: 6, ep: 0.4 }], [1.9, { tf: 1, tete: 0 }], [2.3, { tf: -1, tete: 4, cou: 0 }], [3.2, { tf: -1, tete: 2, c1: 1, c2: 1, bust: 6 }], [3.3, { tf: -1 }], [3.301, { tf: 1 }], [3.7, { c1: 0, c2: 0, m1x: 2, m1y: -10.2, m2x: 1, m2y: -10.4, a1: 0, a2: 0, bust: 0, dos: 4, f1x: 2.2, f2x: -2 }], [3.8, { ra: 0.4 }], [4.6, { tete: -5, cou: 2, bx: 0, by: 11.9, ep: 0, ra: 0.7 }],
  ], { fondu: 0.15, evts: [{ t: 3.3, nom: 'tourne' }] }),
  // Un pas. L'autre pied ne suit pas.
  un_pas_hesite: cles(4, false, [
    [0, {}], [0.4, { bust: 5, tete: 0, by: 11.7 }], [0.5, { f1x: 2.2, f1y: 0 }], [0.75, { f1y: 1.8 }], [1, { f1x: 6, f1y: 0 }, 'choc'], [1.3, { bx: 3.2, by: 11.4, bust: 4, f2a: -26 }], [1.8, { bx: 3, tete: 2 }], [2.3, AVANCE], [3.2, { tete: 6, bx: 1.4 }], [4, AVANCE],
  ], { reprise: 2.3, fondu: 0.4, evts: [{ t: 0.98, nom: 'pas' }] }),
  // Il a failli les tendre. Il les regarde, dessus, dessous.
  regarde_mains: cles(5, false, [
    [0, AVANCE], [0.9, { m1x: 6.6, m1y: -2.6, m2x: 7.4, m2y: -0.6, a1: -16, a2: -26, o1: 0.9, o2: 0.9, tete: 26, cou: 14, dos: 10, bx: 1 }], [2.1, { tete: 28, a1: -16, a2: -26 }], [2.6, { a1: -66, a2: 20, o1: 0.4, o2: 0.4 }], [3.1, { a1: -62, a2: 16 }], [3.9, { m1x: 5.6, m1y: -4.6, m2x: 6, m2y: -4, o1: 0.2, o2: 0.2, tete: 32, bx: 0.4 }], [5, { m1x: 5, m1y: -5.4, m2x: 5.4, m2y: -5, tete: 34, dos: 13 }],
  ], { fondu: 0.4, plus: (t, q) => { q.trem = 0.2 * lisse(0.8, 1.4, t); } }),
  // Derrière le dos, les épaules hautes, la tête un peu de côté : si on ne les voit pas, on ne reculera pas.
  mains_dos: cles(6, true, [[0, DOS], [2.2, { tete: 8, bx: 0.4 }], [2.9, { tete: 18 }], [4.4, { tete: 20, bx: -0.2 }], [5.2, { tete: 10 }]], { fondu: 0.55 }),
  // On avance, il recule d'autant. Les mains ne bougent pas.
  recule: { duree: 0.86, boucle: true, vitesse: -vitesse(3.2, 0.62, 0.86), fondu: 0.25, jeu: (t, q) => { Object.assign(q, DOS, { bust: 0, bx: -0.6, tete: 9 }); pas(1 - t / 0.86, q, 3.2, 1.4, { bob: 0.6, appui: 0.62 }); q.f1a = q.f1a! * 0.4; q.f2a = q.f2a! * 0.4; } },
  approche: { duree: 1.1, boucle: true, vitesse: vitesse(2.8, 0.66, 1.1), fondu: 0.5, jeu: (t, q) => { Object.assign(q, DOS, { bust: 5, tete: 12 + 3 * Math.sin(t / 1.1 * TAU) }); pas(t / 1.1, q, 2.8, 1, { bob: 0.7, appui: 0.66 }); } },
  // Elle sort de derrière lui toute seule. À mi-chemin il s'en aperçoit.
  tend_main: cles(5, false, [
    [0, DOS], [0.7, { m1x: -2, m1y: -10, a1: 0, o1: 0.2 }], [1.3, { m1x: 4, m1y: -9.4, o1: 0.4, tete: 20 }], [2.2, { m1x: 4.6, m1y: -9 }], [3.4, { m1x: 7.8, m1y: -7, a1: -6, o1: 0.75, tete: 16, bust: 5, ep: 0 }], [4.2, { m1x: 7.4, m1y: -7.4 }], [5, { m1x: 7.8, m1y: -7, tete: 16, bust: 5 }],
  ], { reprise: 3.4, fondu: 0.3 }),
  // Sa main cherche plus haut que lui, sur la pointe des pieds. Elle ne trouve rien, elle retombe un peu, elle y retourne.
  cherche_main: cles(4.6, true, [
    [0, { m1x: 5.4, m1y: -6, o1: 0.3, tete: -4 }], [0.8, { m1x: 7.8, m1y: 2.4, a1: 34, o1: 0.9, bust: -3, by: 12, tete: -22 }], [1.3, { m1x: 8, m1y: 4, by: 12.9, f1a: -24, f2a: -24 }], [2.2, { m1x: 8, m1y: 3.6, by: 12.8, f1a: -22, f2a: -22 }], [2.6, { m1x: 7.8, m1y: 1.4, by: 11.9, f1a: 0, f2a: 0, tete: -18 }], [3.6, { m1x: 6, m1y: -4.6, o1: 0.4, bust: 0, tete: 2 }], [4.6, { m1x: 5.4, m1y: -6, o1: 0.3, tete: -4 }],
  ], { fondu: 0.4 }),
  // Tout près, elle s'arrête. Puis un bout de doigt. Puis la main.
  prend_main: cles(9, false, [
    [0, { ...DOS, lmain: 0 }], [0.9, { m1x: 2.6, m1y: -9.6, k1: 0, a1: 0, o1: 0.3, tete: 20 }], [1.7, { m1x: 4.6, m1y: -9, k1: 1, lmain: 0, o1: 0.75, bx: 0.6, bust: 5, dos: 7, tete: 24, ep: 0.4 }], [2.4, { lmain: 0, m1x: 4.4, bx: 0.4 }], [3, { lmain: 1, bx: 1.7, bust: 8, tete: 27 }], [3.5, { o1: 0.7 }], [4, { o1: 0, lmain: 1, ep: 0 }], [5.2, { tete: 26, cou: 8, bx: 1.7 }], [6, { tete: -8, cou: 2, bust: 5, bx: 1 }], [6.2, { m2x: -4, m2y: -8, k2: -1 }], [7.4, { m2x: 1.6, m2y: -10.4, k2: 0.4, a2: 0 }], [9, { tete: -10, bust: 4 }],
  ], { fondu: 0.35, evts: [{ t: 2.94, nom: 'touche' }, { t: 3.9, nom: 'prend' }] }),
  marche_papa: { duree: 0.8, boucle: true, vitesse: vitesse(5, 0.6, 0.8), jeu: (t, q) => { const f = t / 0.8, s = Math.sin(f * TAU); Object.assign(q, { bust: 4, by: 11.8, tete: -6 + 3 * s, m1x: 1.4 - 4.6 * s, m1y: -9.2, m2x: -5, m2y: -4, lmain2: 1, k2: 0.2 }); pas(f, q, 5, 2.2, { bob: 0.8 }); } },
  debout_main: cles(7, true, [[0, { m2x: -5, m2y: -4, lmain2: 1, k2: 0.2, tete: -4 }], [1.6, { tete: -26 }], [2.8, { tete: -26 }], [3.6, { tete: 6, bx: 0.6 }], [5, { bx: -0.4 }]]),
  // Face à lui, à bout de bras. Il lève la tête, et il n'y a plus rien à demander.
  tient_la_main: cles(8, true, [[0, { lmain: 1, m1x: 8, m1y: -1, k1: 0.3, m2x: -0.6, m2y: -10.4, bust: -1, dos: 2, tete: -14 }], [1.6, { tete: -24, cou: 2 }], [4.6, { tete: -22, bx: 0.4 }], [6, { tete: -14, f1a: 0 }], [6.4, { f1a: 16 }], [6.8, { f1a: 0 }]], { fondu: 0.7 }),
  // Il n'a pas pris d'élan : il a oublié de s'arrêter.
  saute_au_cou: cles(6, false, [
    [0, { bust: 14, by: 11.4, m1x: -5, m1y: -6, m2x: 5, m2y: -4, pend: 0, tete: -10 }], [0.14, { by: 9.6, bust: 20, f1x: 3, f2x: -3 }], [0.24, { pend: 0 }], [0.26, { by: 13.4, bx: 2, bust: 10, m1x: 8, m1y: 4, m2x: 8.6, m2y: 6, lbuste: 0, f1a: -40, f2a: -40 }], [0.34, { pend: 1, p1x: -5, p1y: -8, p2x: -6.4, p2y: -6.6, lcou: 0 }], [0.5, { lbuste: 1, lcou: 1, tete: 6, bust: 2, bx: 6, by: 16 }, 'choc'],
    [0.78, { p1x: 5, p1y: -8, p2x: 6.4, p2y: -6.8, bust: -2 }], [1.1, { p1x: -1, p1y: -9.6, p2x: 0.6, p2y: -9.6 }], [1.5, { p1x: 2.6, p1y: -9.2, p2x: 3.6, p2y: -8.8, tete: 26, dos: 10 }], [2, { p1x: 1.4, p1y: -9.6, p2x: 0.4, p2y: -9.8, bust: 3 }], [3.1, { p1x: 2.6, tete: 30 }], [4, { p1x: 0.6, p2x: 2 }], [6, { p1x: 1.4, p1y: -9.6, p2x: 0.4, p2y: -9.8, bust: 3, tete: 26 }],
  ], { reprise: 2, fondu: 0.16, evts: [{ t: 0.24, nom: 'saute' }, { t: 0.5, nom: 'serre' }] }),
  // On le repose. Il garde les bras autour du cou jusqu'à ce que ses pieds soient bien à terre.
  retombe_saut: cles(1.9, false, [
    [0, { lbuste: 1, lcou: 1, pend: 1, tete: 26, dos: 10, bust: 3, bx: 6, by: 16, p1x: 1.4, p1y: -9.6, p2x: 0.4, p2y: -9.8 }], [0.3, { p1x: 2.4, p1y: -9.4, p2x: 1.6, p2y: -9.8, lbuste: 1 }], [0.94, { lbuste: 0, pend: 0, by: 9.8, bx: 0.6, bust: 9, tete: 14, f1x: 2, f2x: -2 }, 'choc'], [0.8, { pend: 1 }], [1.1, { lcou: 1, by: 10.2 }], [1.45, { lcou: 0, m1x: 5, m1y: -4, m2x: 5.6, m2y: -3 }], [1.6, { by: 11.9, bx: 0, bust: 1, dos: 4, tete: -16 }], [1.9, { by: 11.9, bust: 0, tete: -14, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4 }],
  ], { fondu: 0.25, evts: [{ t: 0.94, nom: 'sol' }] }),
  // Là-haut. On voit tout.
  sur_epaules: cles(8, false, [
    [0, { lsiege: 1, pend: 1, p1x: 1.4, p1y: -9.4, p2x: 0.4, p2y: -9.8, bust: 2, dos: 5, tete: 6, m1x: 5, m1y: -4, m2x: 6, m2y: -3, o1: 0.6, o2: 0.6 }], [0.35, { p1x: 2.6, p1y: -9, p2x: 3.6, p2y: -8.6, tete: 10 }], [0.9, { m1x: 4.6, m1y: 8, m2x: 8.6, m2y: 6, p1x: 4.4, p1y: -6.4, p2x: 5.6, p2y: -5.6, bust: 4, dos: 0, tete: -18 }], [1.2, { m1x: 3, m1y: 9, m2x: 9.6, m2y: 6.6, p1x: 5.4, p1y: -5.2, p2x: 6.4, p2y: -4.6, bust: 0, tete: -22 }],
    [1.35, { lpieds: 0 }], [1.62, { lpieds: 1, lcapuche: 0, bust: 9, dos: 8, tete: 4 }, 'choc'], [2.1, { lcapuche: 1, bust: -6, dos: 6, tete: -2, m2x: 6, m2y: -6 }],
    [2.4, { bust: -5, tete: -6 }], [3, { m2x: 6, m2y: -6 }], [3.5, { m2x: 11, m2y: 2.6, tete: -12, bust: -2 }], [4.8, { m2x: 11.2, m2y: 1.6 }], [5.6, { m2x: 6, m2y: -6, bust: -8 }], [6.6, { bust: -3, tete: 4 }], [8, { bust: -5, dos: 6, tete: -6, m2x: 6, m2y: -6 }],
  ], { reprise: 2.4, fondu: 0.35 }),
  descend_epaules: cles(1.7, false, [[0, { lsiege: 1, pend: 1, lpieds: 1, lcapuche: 1, bust: -5, tete: 0 }], [0.3, { lcapuche: 0, lpieds: 0.2, m1x: 6, m1y: -1, m2x: 6.6, m2y: 1 }], [0.7, { lpieds: 0, lsiege: 1, p1x: 1.6, p2x: 0, bust: 4, tete: 18 }], [0.96, { pend: 1 }], [1.16, { lsiege: 0, pend: 0, by: 9.8, bust: 14 }, 'choc'], [1.7, { by: 11.9, bust: 1, tete: 0, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4 }]]),
  // Il fait le tour de lui en courant. Quand il passe derrière, on ne voit plus qu'un homme.
  tourne_autour: { duree: 2.4, boucle: true, fondu: 0.3, jeu: (t, q) => {
    const ou = (u: number) => 17 * Math.sin(u / 2.4 * TAU), c = Math.cos(t / 2.4 * TAU), sens = c < 0 ? -1 : 1; anims.court!.jeu(t % 0.4, q); q.cap = sens; q.x = sens * ou(t); q.bust = (q.bust! - 3) * Math.abs(c); q.tete = -8 + 6 * Math.sin(t / 1.2 * TAU);
    // chaque pied se pose là où il passera à mi-appui, et il y reste : c'est le corps qui tourne au-dessus
    for (const [n, d] of [[1, 0], [2, 0.5]] as const) { const u = t / 0.4 + d, la = (Math.floor(u) + 0.21 - d) * 0.4; q[`f${n}x`] = sens * (mel(ou(la), ou(la + 0.4), lisse(0.42, 1, u % 1)) - ou(t)); }
  } },
  // Le cerf-volant ne vole que parce qu'il court.
  court_cerfvolant: { duree: 0.4, boucle: true, vitesse: vitesse(6.4, 0.42, 0.4), fondu: 0.3, jeu: (t, q) => { anims.court!.jeu(t, q); const s = Math.sin(t / 0.4 * TAU * 2); Object.assign(q, { cerf: 1, m1x: -8.6, m1y: 6, k1: -0.4, bust: 12, tete: -14, jx: -21 + 0.8 * s, jy: 49 + 1.4 * s }); } },
  // Tout le visage s'y met, et les bras ne savent plus quoi faire.
  baille: cles(3.4, false, [
    [0, {}], [0.4, { ep: 0.8, tete: 4 }], [1.1, { bouche: 1, tete: -24, bust: -7, dos: -2, ep: 2, m1x: 6, m1y: 1.6, a1: -40, k1: 1, m2x: -4, m2y: -8, k2: -1 }], [1.9, { bouche: 1, tete: -28, ep: 2.2, m1x: 6.2, m1y: 3 }], [2.4, { bouche: 0, tete: 16, ep: 0, bust: 5, dos: 9, by: 11.5, m1x: 5, m1y: -2 }], [3.4, { bouche: 0, tete: 22, m1x: 1.6, m1y: -10.6, a1: 0, m2x: 2.4, m2y: -10.4, k2: 1, by: 11.6, bust: 4, dos: 8 }],
  ], { fondu: 0.35, evts: [{ t: 0.7, nom: 'baille' }] }),
  // Son pied a oublié de se lever.
  trebuche: cles(1.7, false, [
    [0, { bust: 6 }], [0.08, { f1x: -3, f1y: 0 }], [0.24, { bust: 34, dos: 10, bx: 3.6, by: 10, m1x: 8, m1y: 1, m2x: 6, m2y: 4, o1: 1, o2: 1, tete: -20, f1x: -5, f1y: 2.4, f1a: -50 }], [0.42, { f1x: 9.4, f1y: 0, f1a: 0, by: 8.6, bust: 30 }, 'choc'], [0.6, { bust: 22, m1x: 7, m1y: -5 }], [0.7, { f2x: -2, f2y: 0 }], [0.95, { f2x: 4, f2y: 1.4 }], [1.15, { f2x: 6, f2y: 0, by: 11.2, bx: 6.4 }], [1.7, { bust: 6, dos: 6, bx: 6.6, tete: 10, by: 11.6, m1x: 1.6, m1y: -10.4, m2x: 2.4, m2y: -10.4, o1: 0.1, o2: 0.1 }],
  ], { fondu: 0.12, evts: [{ t: 0.06, nom: 'trebuche' }, { t: 0.41, nom: 'pas' }] }),
  // ───── LE PETIT DU CONTE (forme 1) ─────
  // Sur les épaules de son papa qui se lève. Il s'accroche au grand chapeau ; et puis non, il lâche tout : les deux bras en l'air, et la plume toute droite !
  juche: cles(8.4, false, [
    [0, { lsiege: 1, lpieds: 1, pend: 1, p1x: 5.4, p1y: -5.2, p2x: 6.4, p2y: -4.6, lcapuche: 1, bust: 6, dos: 8, tete: 10, m1x: 4, m1y: 2, m2x: 6, m2y: -6, dresse: 0 }], [0.4, { bust: 12, tete: 18 }], [1.1, { bust: 14, dos: 10, tete: 16, ep: 1.4 }], [1.6, { lcapuche: 1, bust: 2, dos: 6, tete: -4 }], [1.9, { ep: 0, dresse: 0 }],
    // un bras, puis l'autre, en grand V : rien ne les touche, on les compte de loin
    [2, { m2x: 6, m2y: -5, o2: 0, k2: 1 }], [2.1, { lcapuche: 0.4, m1x: 9, m1y: 3, o1: 1 }], [2.5, { lcapuche: 0, m1x: 8.4, m1y: 7.6, k1: 0.3, bust: -3, dos: 0, tete: -8, bouche: 0.6, o1: 1, dresse: 1, m2x: -4, m2y: -4, k2: -0.3 }], [2.9, { m2x: -9, m2y: 7, o2: 1 }],
    [2.8, { m1x: 9, m1y: 6.4 }], [3.3, { m1x: 6.6, m1y: 9.2, m2x: -10.4, m2y: 4.4 }], [3.8, { m1x: 10, m1y: 5, m2x: -7.4, m2y: 8.6, bust: -6 }], [4.3, { m1x: 6.6, m1y: 9.2, m2x: -10.4, m2y: 4.4, bust: -1 }], [4.8, { m1x: 9, m1y: 6.8, m2x: -9, m2y: 7, bust: -4, tete: -12 }],
    [5.6, { m1x: 10.4, m1y: 4, m2x: -10.4, m2y: 3.6, tete: -4, bouche: 0.1 }], [6.4, { m1x: 10.4, m1y: 3.4, bust: -1, tete: 2 }], [7, { m1x: 7, m1y: 9, m2x: -10, m2y: 5, bouche: 0.6 }], [7.6, { m1x: 10, m1y: 5, m2x: -7, m2y: 8.8 }], [8.4, { m1x: 8.4, m1y: 7.6, k1: 0.3, m2x: -9, m2y: 7, k2: -0.3, o1: 1, o2: 1, bust: -3, dos: 0, tete: -8, lcapuche: 0, lsiege: 1, lpieds: 1, dresse: 1, bouche: 0.6 }],
  ], { reprise: 2.9, fondu: 0.35 }),
  // Par-dessus le chapeau, les jambes en l'air, et par terre. (le sol : 1,5 s)
  descend_juche: cles(2.4, false, [
    [0, { lsiege: 1, pend: 1, lpieds: 1, lcapuche: 0, dresse: 1, p1x: 5.4, p1y: -5.2, p2x: 6.4, p2y: -4.6, bust: -4, tete: -8, m1x: 7, m1y: 8, m2x: -6, m2y: 8, k2: -0.5, o1: 1, o2: 1 }], [0.36, { lpieds: 0, bust: 6, tete: 10, m1x: 7, m1y: 2, m2x: 6, m2y: 1, k2: 0.6 }], [0.7, { p1x: 5, p1y: -6, p2x: 7, p2y: -4.6, bust: -4 }], [1.1, { p1x: 0.6, p1y: -9.6, p2x: -2, p2y: -9, bust: 6, tete: 20 }], [1.4, { pend: 1, p1x: 2, p1y: -9.6, p2x: 0, p2y: -9.8, lsiege: 1 }],
    [1.54, { lsiege: 0, pend: 0, by: 9.6, bx: 0, bust: 14, tete: 22, f1x: 2.2, f2x: -2 }, 'choc'], [1.8, { by: 12.2, bust: -2, m1x: 5, m1y: -5, m2x: 4, m2y: -7, o1: 0.2, o2: 0.2, dresse: 0 }], [2.4, { by: 11.9, bust: 1, tete: -4, k2: 1, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4, o1: 0, o2: 0 }],
  ], { evts: [{ t: 1.52, nom: 'sol' }] }),
  // Il court, il saute, et ses deux bras se ferment autour du cou. Son chapeau, lui, n'a pas suivi : il tombe derrière lui. Deux têtes, l'une contre l'autre, et du jour entre les deux. (le choc : 0,5 s ; le chapeau par terre : 0,95 s ; un talon bat : 1,1 s)
  etreinte: cles(8, false, [
    [0, { bust: 14, by: 11.4, m1x: -5, m1y: -6, m2x: 5, m2y: -4, pend: 0, tete: -10, vole: 0 }], [0.14, { by: 9.6, bust: 20, f1x: 3, f2x: -3 }], [0.24, { pend: 0 }], [0.26, { by: 13.4, bx: 2, bust: 10, m1x: 8, m1y: 4, m2x: 8.6, m2y: 6, lbuste: 0, f1a: -40, f2a: -40, o1: 0.8 }], [0.34, { pend: 1, p1x: -5, p1y: -8, p2x: -6.4, p2y: -6.6, lcou: 0 }], [0.36, { vole: 0 }], [0.5, { lbuste: 1, lcou: 1, tete: 0, bust: 4, bx: 6, by: 16, o1: 0.3 }, 'choc'],
    [0.94, { vole: 1 }, 'choc'], [0.78, { p1x: 4, p1y: -8.4, p2x: 5.4, p2y: -7.4, bust: -14, tete: -8 }], [1.1, { p1x: -6.4, p1y: -6.4, p2x: -0.6, p2y: -9.8, bust: -9 }], [1.35, { p1x: -3, p1y: -9 }], [1.6, { p1x: -6.2, p1y: -6.6, p2x: 0, p2y: -9.8, tete: 6, bust: -8, dos: 3 }], [2, { p1x: -1.6, p1y: -9.6, p2x: 0.4, p2y: -9.8, bust: -8, dos: 3, tete: 8 }],
    // il se blottit ; il s'écarte un peu, pour être sûr que c'est lui ; il se blottit encore
    [3, { tete: 13, bust: -5, p1x: -1, ep: 1 }], [4.2, { tete: 13, bust: -6, ep: 0 }], [4.7, { tete: -6, bust: -13 }], [5.6, { tete: -4, bust: -12, p2x: -2, p2y: -9.4 }], [6.2, { tete: 13, bust: -5, ep: 1.2 }], [7, { tete: 11, bust: -6, ep: 0, p1x: -2.4 }], [8, { p1x: -1.6, p1y: -9.6, p2x: 0.4, p2y: -9.8, bust: -8, dos: 3, tete: 8, vole: 1, lbuste: 1, lcou: 1, pend: 1, bx: 6, by: 16 }],
  ], { reprise: 2, fondu: 0.16, evts: [{ t: 0.24, nom: 'saute' }, { t: 0.5, nom: 'serre' }, { t: 0.94, nom: 'chapeau' }] }),
  // Dans ses bras, il se retourne et il nous montre : c'est lui, là ! Et il nous fait signe, l'autre bras autour du cou. (le bras tendu : 0,5 s ; le signe : 1,1 à 2,9 s)
  etreinte_signe: cles(3.4, false, [
    [0, { p1x: -1.6, p1y: -9.6, p2x: 0.4, p2y: -9.8, bust: -8, dos: 3, tete: 8, vole: 1, lbuste: 1, lcou: 1, pend: 1, bx: 6, by: 16, m1x: 2, m1y: 0 }], [0.2, { libre: 0, tf: 1 }], [0.32, { tf: -1, tete: 0, bust: -14 }], [0.44, { libre: 1, m1x: -9, m1y: 0, k1: -0.3 }], [0.56, { m1x: -12.4, m1y: -0.6, o1: 0.4, bust: -17 }, 'choc'], [0.95, { m1x: -12.4, m1y: -0.8, o1: 0.4 }],
    [1.15, { m1x: -7, m1y: 10.4, o1: 1, bust: -14 }], ...[1.4, 1.65, 1.9, 2.15, 2.4, 2.65].map((t, n): [number, PuppetPose] => [t, n & 1 ? { m1x: -6.4, m1y: 10.8 } : { m1x: -12, m1y: 4.4 }]), [2.75, { libre: 1, tf: -1 }], [2.87, { tf: 1 }], [3.1, { libre: 0, m1x: 2, m1y: 2, k1: 0.3, o1: 0, bust: -8, tete: 8 }], [3.4, { p1x: -1.6, p2x: 0.4 }],
  ], { fondu: 0.2 }),
  // On le repose. Le cou, il ne le lâche qu'une fois les deux souliers à terre. Il se retourne, il ramasse son chapeau, et il se recoiffe pour son papa. (le sol : 0,95 s ; coiffé : 2,3 s)
  retombe_etreinte: cles(3, false, [
    [0, { lbuste: 1, lcou: 1, pend: 1, vole: 1, ch: 0, tete: 8, dos: 3, bust: -8, bx: 6, by: 16, p1x: -1.6, p1y: -9.6, p2x: 0.4, p2y: -9.8 }], [0.3, { p1x: 1.4, p1y: -9.4, p2x: 0.6, p2y: -9.8, lbuste: 1, tete: 14 }], [0.94, { lbuste: 0, pend: 0, by: 9.8, bx: 0.6, bust: 6, tete: -4, f1x: 2, f2x: -2 }, 'choc'], [0.8, { pend: 1 }], [1, { lcou: 1, by: 10.2 }], [1.2, { lcou: 0, m1x: 5, m1y: -4, m2x: 5.6, m2y: -3, by: 11.9, bx: 0, bust: 0, tete: -10 }],
    [1.24, { cap: 1 }], [1.34, { cap: -1 }], [1.7, { by: 6.8, bx: 0.8, bust: 44, dos: 18, tete: 10, m1x: 6, m1y: -9, k1: 0.6, o1: 0.4, g1: 1, g2: 1 }], [1.68, { ch: 0 }], [1.8, { ch: 1, cha: 8, vole: 1 }], [1.82, { vole: 1 }], [1.9, { vole: 0 }], [2.1, { by: 11.9, bust: 0, dos: 4, tete: -4, m1x: 5, m1y: 6.6, cha: -8, k1: 0.8 }], [2.12, { cap: -1 }], [2.22, { cap: 1 }], [2.26, { ch: 1 }], [2.34, { ch: 0 }], [2.4, { m1x: 4.6, m1y: 6.4, by: 11, tete: 0 }, 'choc'], [2.6, { by: 12.2, tete: -16 }], [3, { by: 11.9, bust: 0, dos: 4, bx: 0, tete: -14, m1x: 1.6, m1y: -10.6, k1: 1, m2x: 2.4, m2y: -10.4, o1: 0 }],
  ], { fondu: 0.25, evts: [{ t: 0.94, nom: 'sol' }, { t: 1.78, nom: 'chapeau' }, { t: 2.36, nom: 'chapeau' }] }),
  // Comme papa : le chapeau, tout droit, sur la pointe des pieds. Il le remet ; il lui tombe sur les yeux.
  salue: cles(5.2, false, [
    [0, {}], [0.2, { tete: -20 }], [0.6, { by: 11, m1x: 4, m1y: -4 }], [0.92, { m1x: 4.4, m1y: 8, k1: 0.8, by: 12 }], [0.96, { ch: 0, cha: -6 }], [1.06, { ch: 1 }], [1.4, { m1x: 6.6, m1y: 10.6, k1: 0.3, cha: 20, by: 13.2, f1a: -28, f2a: -28, bust: -8, tete: -14, m2x: -3, m2y: -8.6 }], [1.7, { tete: 14 }], [2, { tete: -14 }], [2.8, { m1x: 7, m1y: 10.4, k1: 0.3, cha: 26, by: 13, f1a: -24, f2a: -24, bust: -8 }],
    [3.1, { m1x: 4.4, m1y: 8.4, k1: 0.8, cha: -4, by: 11.8, f1a: 0, f2a: 0, ch: 1 }], [3.22, { ch: 0, pench: 0 }], [3.3, { pench: 0 }], [3.44, { pench: 26, tete: 10, m1x: 3.4, m1y: 2, bust: 0 }, 'choc'], [3.9, { pench: 26, tete: 6 }], [4.1, { m1x: 6, m1y: 6.4, k1: 1 }], [4.3, { pench: 0, m1y: 9, tete: -8 }], [4.7, { m1x: 2, m1y: -10 }], [5.2, { m2x: 2.4, m2y: -10.4, k1: 1 }],
  ], { fondu: 0.3, evts: [{ t: 1, nom: 'chapeau' }, { t: 3.2, nom: 'chapeau' }] }),
  // C'est lui, là ! Tout le bras tendu vers nous. Et puis il fait signe, en grand, sur la pointe des pieds. (le bras : 0,35 s ; le signe : 1,2 à 3,6 s)
  fait_signe: cles(4.2, false, [
    [0, {}], [0.18, { by: 11, bust: -6, m1x: 2, m1y: -4, tete: -14 }], [0.36, { m1x: 11.6, m1y: -0.6, k1: 0.3, o1: 0.4, bust: 9, bx: 1.4, by: 11.8, tete: 2 }, 'choc'], [0.6, { m1x: 10, m1y: -0.4 }], [0.75, { m1x: 11.6, m1y: -1 }, 'choc'], [1.05, { m1x: 11.6, m1y: -0.6, bust: 8, bx: 1.4, f1a: 0, f2a: 0 }],
    [1.3, { m1x: 8, m1y: 10, k1: 0.3, o1: 1, bust: -6, bx: 0, by: 13.2, f1a: -28, f2a: -28, tete: -10 }], ...[1.55, 1.8, 2.05, 2.3, 2.55, 2.8, 3.05, 3.3].map((t, n): [number, PuppetPose] => [t, n & 1 ? { m1x: 7.8, m1y: 10.6 } : { m1x: 12, m1y: 3.6 }]),
    [3.4, { by: 13, f1a: -26, f2a: -26, bust: -6, tete: -10 }], [3.7, { by: 11.6, f1a: 0, f2a: 0, m1x: 6, m1y: 0, o1: 0.4, bust: 0 }], [4.2, {}],
  ], { fondu: 0.25 }),
  // Et de là-haut, sur ses épaules : un bras s'accroche, l'autre nous fait signe.
  juche_signe: cles(1.8, false, [
    [0, { lsiege: 1, lpieds: 1, pend: 1, p1x: 5.4, p1y: -5.2, p2x: 6.4, p2y: -4.6, lcapuche: 0, dresse: 1, bust: -3, dos: 0, tete: -8, m1x: 8.4, m1y: 7.6, k1: 0.3, m2x: -9, m2y: 7, k2: -0.3, o1: 1, o2: 1, bouche: 0.6 }],
    [0.3, { m2x: -5, m2y: -3, o2: 0, bust: 6, tete: 8 }], ...[0.3, 0.5, 0.7, 0.9, 1.1, 1.3].map((t, n): [number, PuppetPose] => [t, n & 1 ? { m1x: 11, m1y: 3.4 } : { m1x: 6, m1y: 9.6 }]), [1.4, { m2x: -5, m2y: -3, bust: 5, tete: 6 }],
    [1.8, { m1x: 8.4, m1y: 7.6, m2x: -9, m2y: 7, o2: 1, bust: -3, tete: -8, lsiege: 1, lpieds: 1, pend: 1, dresse: 1 }],
  ], { fondu: 0.25 }),
  // Comme papa aussi : les bras grands ouverts. Trop haut. Il vérifie l'un, il vérifie l'autre, il bascule un peu, et il tient, très sérieux.
  bras_ouverts: cles(8, false, [
    [0, {}], [0.25, { by: 11, m1x: 1, m1y: -10, m2x: 0, m2y: -10 }], [0.6, { m1x: 7, m1y: 9, k1: 0.6, o1: 1, by: 12.6, bust: -8, tete: -14 }], [0.7, { m2x: -7, m2y: 8.6, k2: -0.6, o2: 1 }], [1.1, { tf: 1, tete: -10 }], [1.3, { m1x: 11, m1y: 1.4, by: 11.8 }], [1.5, { m2x: -7.4, m2y: 8.4 }], [1.62, { tf: -1, tete: -6 }], [1.95, { m2x: -11, m2y: 0.6, bust: 6, bx: 0.8 }], [2.3, { tf: -1, bust: -9, bx: -1, f1y: 0, f1a: 0 }], [2.5, { f1y: 1.6, f1a: 14, tf: 1 }], [2.8, { f1y: 0, f1a: 0, bust: -3, bx: 0, tete: -12 }],
    [3.4, { m1x: 11, m1y: 1.6, m2x: -11, m2y: 1.4, bust: -4 }], [5, { m1y: -1, m2y: 0.4, tete: -8 }], [5.4, { m1y: 2.6, by: 12.2 }], [6.4, { m2y: -1 }], [6.8, { m2y: 2.4 }], [8, { m1x: 11, m1y: 1.6, m2x: -11, m2y: 1.4, bust: -4, tete: -12, by: 11.8 }],
  ], { reprise: 3.4, fondu: 0.35 }),
  // Quelqu'un vient ! Il saute sur place, et son chapeau, trop grand, lui tombe sur les yeux. Il n'y voit plus rien, il attend qu'on l'aide. (il retombe : 0,5 s)
  chapeau_tombe: cles(1.6, false, [
    [0, { tete: -8 }], [0.16, { by: 10.4, bust: 8, m1x: 0, m1y: -9.6, m2x: -1, m2y: -9.6, dz: 0 }], [0.34, { by: 12.6, bust: -4, dz: 4.4, m1x: 7, m1y: 7, k1: 0.5, o1: 1, m2x: -7, m2y: 6.6, k2: -0.5, o2: 1, tete: -16, f1a: -22, f2a: -22 }], [0.5, { dz: 0, by: 10, pench: 0, f1a: 0, f2a: 0 }, 'choc'], [0.56, { pench: 34, tete: 12, bust: 6 }, 'choc'], [0.8, { by: 11.7, m1x: 6.6, m1y: -4, k1: 0.6, m2x: -6, m2y: -5.6, k2: -0.6 }], [1.2, { pench: 34, tete: 6, bust: 0, m1x: 5.6, m1y: -6.4 }], [1.6, { pench: 34, tete: 8, bust: 1, by: 11.8, dz: 0, m1x: 5, m1y: -7, o1: 1, m2x: -4.4, m2y: -7.4, k2: -0.6, o2: 1 }],
  ], { fondu: 0.2, evts: [{ t: 0.5, nom: 'sol' }] }),
  // On le lui remet droit : une petite tape d'un côté, une de l'autre, et la tête s'enfonce un peu dessous. Ce n'est pas lui qui le fait, ses mains n'ont pas bougé. Dessous, il y a son sourire, et il lève les yeux vers quelqu'un de grand. (les tapes : 0,3 et 0,7 s)
  recoiffe: cles(2, false, [
    [0, { pench: 34, tete: 8, bust: 1, by: 11.8, m1x: 5, m1y: -7, o1: 1, m2x: -4.4, m2y: -7.4, k2: -0.6, o2: 1 }], [0.22, { pench: 34 }], [0.3, { pench: 12, tete: 12, by: 11.2, cou: 9 }, 'choc'], [0.6, { pench: 12, tete: 2, by: 11.8, cou: 6 }], [0.7, { pench: -3, tete: 6, by: 11 }, 'choc'], [0.95, { pench: 0, by: 11.9 }], [1.3, { tete: -26, cou: 2, bust: -4, m1x: 2, m1y: -10.2, o1: 0, m2x: 1, m2y: -10.4, k2: 1, o2: 0 }], [2, { tete: -28, cou: 2, bust: -4, bouche: 0.3 }],
  ], { fondu: 0.15, evts: [{ t: 0.3, nom: 'tape' }, { t: 0.7, nom: 'tape' }] }),
  // Il n'y a plus personne. Il s'assoit où on lui a dit d'attendre, il ramène ses genoux, il les entoure de ses bras ; un dernier regard là-bas, et son menton se pose. Il ne bouge plus : c'est la pose du petit de bois (`pantin_assis`). (assis : 0,95 s ; plus rien ne bouge à 2,2 s)
  s_assoit_seul: cles(2.4, false, [
    [0, { tete: 10, dos: 8 }], [0.3, { by: 10.6, bust: 14, tete: 18 }], [0.8, { by: 5.4, bust: 22, bx: -1.6, f1x: 4, f2x: 5, m1x: 0, m1y: -8, m2x: -3, m2y: -7 }], [0.95, { by: 3.6, bust: 8, bx: -1 }, 'choc'], [1.3, { ...SEUL, tete: 0, dos: 15 }], [1.7, { ...SEUL, tete: 2, dos: 15 }], [2.1, SEUL], [2.4, SEUL],
  ], { fondu: 0.35, evts: [{ t: 0.94, nom: 'assis' }] }),
  // ───── fin du petit du conte ─────
  // Il ne dort pas. Il ne dort pas du tout. Regarde.
  lutte_sommeil: cles(8, true, [
    [0, { by: 11.5, bust: 5, dos: 10, tete: 16 }], [1.7, { tete: 46, dos: 17, cou: 16, by: 10.9, bx: 1.6 }], [1.92, { tete: -4, dos: 3, cou: 4, by: 12, bx: -0.6, ep: 1.6 }, 'choc'], [2.6, { tete: 2, ep: 0 }], [3.1, { m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4 }], [3.6, { m1x: 4.4, m1y: 5.4, k1: 0.8, a1: -60, o1: 0, m2x: 5, m2y: 4.8, k2: 0.8, a2: -60, o2: 0, tete: 22, dos: 8 }], [4, { m1y: 4.6, m2y: 5.4 }], [4.3, { m1y: 5.4, m2y: 4.6 }], [4.6, { m1y: 4.6, m2y: 5.4, tete: 24 }],
    [5.1, { m1x: 2, m1y: -10.4, a1: 0, m2x: 2.4, m2y: -10.4, a2: 0, by: 10.8, tete: 10 }], [5.3, { by: 12.4, dz: 0, f1a: -10, f2a: -10 }], [5.44, { dz: 2.2, tete: -14, m1x: 7, m1y: -3, m2x: -5, m2y: -4, k2: -1 }], [5.6, { dz: 0, by: 10.4, f1a: 0, f2a: 0 }, 'choc'], [6, { by: 11.8, tete: -8, m1x: 3, m1y: -10, m2x: 0, m2y: -10.4 }], [7, { tete: 4, k2: 1, dos: 6 }],
  ], { evts: [{ t: 5.32, nom: 'saute' }, { t: 5.6, nom: 'sol' }] }),
  s_assoit_contre: cles(3, false, [
    [0, { tete: 14, dos: 8 }], [0.3, { by: 11, bust: 12 }], [0.95, { by: 5.4, bust: 22, bx: -1, f1x: 5, f2x: 6, m1x: 3, m1y: -9 }], [1.1, { by: 3.6, bust: 10 }, 'choc'], [1.4, { ...POSE, bx: 0 }], [1.7, { bx: 0, by: 3.8 }], [1.95, { bx: 1.6, by: 4.4 }], [2.15, { bx: 1.6, by: 3.8 }], [3, { ...POSE, tete: 16 }],
  ], { fondu: 0.35, evts: [{ t: 1.08, nom: 'assis' }] }),
  // La tête tombe toute seule. Il la rattrape. Elle est plus lourde à chaque fois.
  paupieres: cles(11, true, [
    [0, { ...POSE, tete: 16 }], [2.3, { tete: 48, dos: 23, cou: 14 }], [2.55, { tete: 8, dos: 14, cou: 6, ep: 1 }, 'choc'], [3.5, { tete: 14, ep: 0 }], [6, { tete: 60, dos: 27, cou: 18, bust: 14 }], [6.4, { tete: 18, dos: 17, cou: 8, bust: 9, ep: 0.6 }], [7.2, { tete: 22, ep: 0 }], [9.4, { tete: 40, dos: 21 }], [10.2, { tete: 24 }],
  ], { fondu: 0.5 }),
  // Elle descend. Elle se relève, une dernière fois, pour vérifier. Elle redescend.
  dort_genoux: cles(16, false, [
    [0, { ...POSE, tete: 22 }], [1.8, { ltete: 0.8, tete: 74, cou: 20, dos: 30, bust: 40, m1x: 5, m1y: -5.4, m2x: 6, m2y: -5.4 }], [2.2, { ltete: 0.82 }], [2.9, { ltete: 0.3, tete: 34, dos: 22, bust: 24, cou: 10 }], [3.6, { ltete: 0.28, tete: 30 }], [5.6, { ltete: 1, tete: 84, dos: 34, bust: 50, cou: 16 }], [5.9, { ltete: 1 }], [6.6, { f1x: 7, f2x: 8.4, f1a: 0, f2a: 0 }], [8.6, { ...NICHE, ltete: 1 }], [16, { ...NICHE, ltete: 1 }],
  ], { reprise: 8.6, fondu: 0.6, evts: [{ t: 5.5, nom: 'pose_tete' }], plus: (t, q) => { const k = lisse(5, 8, t); q.rf = mel(0.3, 0.2, k); q.ra = mel(0.7, 1.7, k); } }),
  // Un oeil. Un visage. Et déjà debout, parce que la nuit n'est pas pour lui.
  reveil_sourit: cles(3.6, false, [
    [0, { ...NICHE, ltete: 1 }], [0.7, { ...POSE, ltete: 0, bust: 14, dos: 20, tete: 20, m1x: 5.4, m1y: -5 }], [1.2, { m1x: 5, m1y: 5, k1: 0.8, a1: -60, o1: 0, tete: 24 }], [1.6, { m1y: 4.2 }], [1.8, { tete: -22, cou: 2, dos: 10, bust: 6, m1x: 5.4, m1y: 3 }], [2.2, { tete: -26, ep: 1 }], [2.4, { by: 3.8, m1x: 5, m1y: -6, a1: 0, ep: 0 }], [2.7, { by: 6.4, bust: 28, dos: 10, tete: -4, bx: 1, f1x: 4, f2x: 0 }], [3.2, { by: 11.6, bust: 8 }], [3.6, { by: 11.9, bust: 1, dos: 3, cou: 4, tete: -6, bx: 0, f1x: 2.2, f2x: -2, m1x: 1.6, m1y: -10.6, m2x: 2.4, m2y: -10.4 }],
  ], { fondu: 0.4 }),

  // Il le sort de derrière son dos, il le lève au bout des bras, et il le donne au vent.
  lance_cerfvolant: cles(1.15, false, [
    [0, { cerf: 1, jx: 0, jy: 11 }], [0.3, { by: 10.4, bust: 12, dos: 8, m1x: -2, m1y: -9, m2x: 1, m2y: -9, jx: -1, jy: 11, tete: 8 }], [0.7, { by: 12.6, bust: -4, dos: 0, tete: -20, m1x: -1, m1y: 9, m2x: 2, m2y: 9, jx: -2, jy: 35, o1: 0.4, o2: 0.4 }], [1.15, { by: 12, bust: 4, m1x: -7, m1y: 7, k1: -0.4, m2x: 4, m2y: -6, jx: -15, jy: 45 }],
  ], { fondu: 0.25 }),
  // Il tire le fil, brassée après brassée, et le range contre lui.
  ramene_cerfvolant: cles(1.15, false, [
    [0, { cerf: 1, bust: -8, dos: 0, tete: -26, m1x: 6, m1y: 5, m2x: 7, m2y: 3, jx: 22, jy: 56, by: 11.6 }], [0.35, { m1x: 4, m1y: -5, m2x: 7, m2y: 6, jx: 15, jy: 42 }], [0.65, { m1x: 6, m1y: 5, m2x: 3, m2y: -5, jx: 8, jy: 27, tete: -6 }], [0.95, { m1x: 2, m1y: -8, m2x: 3, m2y: -8, jx: 0, jy: 12, bust: 5, tete: 8 }], [1.15, { jx: 0, jy: 11, bust: 2, tete: 0, by: 11.9 }],
  ], { fondu: 0.3 }),
  donne_main: cles(2.8, false, [
    [0, { tete: 4 }], [0.4, { tf: 1, tete: 6 }], [0.7, { tf: -1, tete: -28 }], [1.1, { c2: 1, t2x: -6, t2y: 21.4, a2: -40, o2: 0.8, bust: -3, k2: 0.2, by: 11.9 }], [1.7, { t2x: -6.4, t2y: 22 }], [1.95, { t2x: -8, t2y: 23, o2: 0, by: 12.2, tete: -34 }], [2.8, { bust: -1, tete: -24 }],
  ]),
  marche_main: { duree: T_MAIN * 6, boucle: true, vitesse: vitesse(4, 0.6, T_MAIN), jeu: (t, q) => {
    const f = t / T_MAIN, s = Math.sin(f * TAU), r = lisse(2.1, 2.5, f) * (1 - lisse(4, 4.5, f)); // au milieu, il lève les yeux vers elle
    Object.assign(q, { bust: 2, by: 11.9, tf: 1 - 2 * r, tete: mel(4, -30, r), m1x: 1.4 - 4 * s, m1y: -9.4, c2: 1, t2x: -8, t2y: 23, a2: -40, k2: 0.2 }); pas(f % 1, q, 4, 2, { bob: 0.6 });
  } },
};

// ───────────────────────── COUPE ─────────────────────────
/** grandeur de son chapeau, contre celui du grand */
const COIFFE = 0.78;
/** le chapeau envolé : où il s'est posé (px, derrière lui) ; il n'en bouge plus, même si on emporte le petit */
const TOMBE = -13, tombes = new WeakMap<object, { u: number; t: number }>();
function coiffe(c: Corps, q: PuppetPose): { o: P; a: number; s: number } {
  const h = borne(q.ch!), main = dans(c.po1, q.cha!, -3.4, 2.8), sur = dans(c.crane, c.aTete, -0.4, 3, c.tf), d = borne(q.vole!), e = Math.sin(d * Math.PI);
  // il reste en l'air là où était la tête, bascule en arrière, et se pose à plat
  const o = d > 0 ? p(mel(sur.u, q.volx!, d), mel(sur.v, 1.2 + q.volz!, d * d) + 5 * e) : sur;
  return { o: entre(o, main, h), a: mel(mel(c.aTete + q.pench! * c.tf, 0, lisse(0.3, 1, d)) - 34 * e * c.tf, q.cha!, h), s: mel(mel(c.tf, 1, d), 1, h) };
}
function dessiner(pl: Plume, c: Corps, i: Instant) {
  const q = i.q, ch = i.c, lag = (ch.ourlet!.pts[1]!.u - c.bassin.u) * 0.5;
  if (q.cerf! > 0.5) cerfVolant(pl, entre(c.po1, c.po2, 0.6), p(q.jx!, q.jy!), ch.traine!.pts);
  manche(pl, c, 2, 0);
  for (const [g, h, a, s] of [[c.ge2, c.ch2, c.pi2, c.s2], [c.ge1, c.ch1, c.pi1, c.s1]] as const) { pl.membre(g, 1.1, h, 0.85); chaussure(pl, h, a, 3, s); }
  const [ar, av] = robe(pl, c, { hanche: 3.5, genou: 2.8, ourlet: 6.4, sol: 1, tombe: 0.26, marche: borne(-lag / 0.55) }, lag * 1.6);
  buste(pl, c, { hanche: 3.4, taille: 2.9, poitrine: 2.7, dos: 2.5, epaule: 2 });
  // une pièce cousue en losange, deux gros boutons : le jour passe par les reprises
  // assis, roulé, en pleine course, l'étoffe se plie : elles se ferment, sinon il a l'air criblé
  const jour = 255 * lisse(7, 10.6, c.bassin.v) * (1 - 0.75 * lisse(0.5, 2.4, Math.abs(lag))); if (jour > 40) {
  const r = p(ar.u + 4.2, ar.v + 3.6); for (const [x, y] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) pl.ajour(va(r, p(x, y)), jour);
  pl.ajour(dans(entre(c.taille, c.nuque, 0.6), c.aBuste, 1.2 * c.tb, 0), jour); pl.ajour(dans(entre(c.taille, c.nuque, 0), c.aBuste, 1.6 * c.tb, 0), jour); pl.ajour(p(av.u - 2.6, av.v + 3.4), jour);
  }
  // col rabattu, trop large pour ce cou
  const n = (x: number, y: number) => dans(c.nuque, c.aBuste, x, y);
  pl.membre(n(0, -0.6), 1.3, entre(c.nuque, c.crane, 0.6), 1.2);
  pl.plein([n(-1.4, 0.2), n(-3.6, -1.4), n(-2.6, -2.8), n(2.8, -2.8), n(3.8, -1.4), n(1.4, 0.2)]);
  const chapeau = () => { if (i.forme === 1) { const f = coiffe(c, q); feutre(pl, (x, y) => dans(f.o, f.a, x, y, f.s), ch.panache!.pts, COIFFE); } };
  tete(pl, c, q.bouche!, ch, i.forme === 1 && q.ch! < 0.5 && q.vole! < 0.02); if (q.ch! < 0.5) chapeau();
  // dans ses bras : l'avant-bras du grand passe par-dessus le petit dos, sinon on ne voit pas qui serre qui
  const e = i.autre; if (i.forme === 1 && e?.coude && q.lbuste! > 0.6) for (const [k, m] of [[e.coude, e.main!], [e.coude2!, e.main2!]] as const) if (Math.abs(m.u) < 99) { pl.membre(k, 1.5, m, 1.1, 170); pl.main(m, angle(k, m), 0, 1, 170); }
  manche(pl, c, 1, mel(60, 230, borne(q.lcou!))); if (q.ch! >= 0.5) chapeau();
  if (q.balle! > 0.5) { const b = entre(auBout(c), p(q.jx!, q.jy!), q.jl!); pl.rond(b, CONTACT.balle, 220); pl.ajour(b); }
}
/** ce qu'il tient dépasse de son poing */
const auBout = (c: Corps): P => va(c.po1, dir(c.am1), 2.4);
/** La manche avale la main au repos ; quand les doigts s'ouvrent, elle glisse et les découvre. */
function manche(pl: Plume, c: Corps, n: 1 | 2, l: number) {
  const e = n === 1 ? c.ep1 : c.ep2, k = n === 1 ? c.co1 : c.co2, m = n === 1 ? c.po1 : c.po2, o = n === 1 ? c.o1 : c.o2, bout = entre(k, m, 1.12 - 0.34 * o);
  pl.main(m, n === 1 ? c.am1 : c.am2, Math.max(0.05, o), 0.72);
  pl.membre(e, 1.45, k, 1.25); pl.membre(k, 1.15, bout, 1.75, l);
}
function tete(pl: Plume, c: Corps, m: number, ch: Instant['c'], coiffe: boolean) {
  const h = (x: number, y: number) => dans(c.crane, c.aTete, x, y, c.tf);
  pl.plein([h(1.6, 4.9), h(3.6, 3.8), h(4.3, 2), h(4, 0.6), h(5.2, -0.5), h(4.2, -1.1), h(4.2, -1.7 + m * 0.4), h(2.6 - m, -1.9 - m * 0.4), h(3.9, -2.3 - m * 1.8), h(2.9, -3.7 - m * 1.6), h(0.8, -4.2 - m * 0.8), h(-2, -3.6), h(-3.4, -2.6), h(-5.6, -2.6), h(-4.5, -0.4), h(-5.8, 0.9), h(-4.4, 2.2), h(-4.6, 4), h(-2.8, 4.2), h(-1, 5.2)]);
  if (coiffe) return; const e = surTete(c, ch.meche!.pts); pl.membre(e[0]!, 1.3, e[1]!, 0.8); pl.membre(e[1]!, 0.7, e[2]!, 0.55);
}
/** Losange de papier, croisillon ajouré, traîne à noeuds. */
export function cerfVolant(pl: Plume, main: P, o: P, t: P[]) {
  const a = 24, h = (x: number, y: number) => dans(o, a, x, y), v = va(entre(main, o, 0.5), p(3, -4)); let av = main;
  for (let k = 1; k <= 8; k++) { const s = k / 8, b = entre(entre(main, v, s), entre(v, o, s), s); pl.trait(av, b); av = b; }
  pl.plein([h(0, 7), h(5.4, 1.5), h(0, -8), h(-5.4, 1.5)]);
  for (const k of [-5, -3, -1, 1.5, 3.5, 5]) pl.ajour(h(0, k)); for (const k of [-3, -1.5, 1.5, 3]) pl.ajour(h(k, 1.5));
  pl.ligne([h(0, -7), ...t]); for (const k of [2, 4, 6]) { const n = t[k]!; pl.trait(va(n, p(-1, 1)), va(n, p(1, -1))); }
}

anims.cerfvolant = anims.cerf_volant!;


/** Penche le dos et glisse le bassin jusqu'à ce que la tête repose en `o`. */
function poserTete(q: PuppetPose, o: P, k: number) {
  const avant = q.bust!, essai = (b: number) => { q.bust = b; return corps(q, GABARIT_ENFANT, 0.5).crane; }; let b = avant, c = essai(b);
  for (let n = 0; n < 5 && Math.abs(c.v - o.v) > 0.05; n++) { const d = essai(b + 1).v - c.v; if (Math.abs(d) < 0.02) break; b = borne(b + borne((o.v - c.v) / d, -14, 14), 5, 100); c = essai(b); }
  c = essai(mel(avant, b, k)); q.bx = q.bx! + (o.u - c.u) * k;
}

export const enfant = humain({
  hauteur: 32, base, anims, gabarit: GABARIT_ENFANT, encre: 0.7,
  liens: {
    ourlet: { n: 1, l: 12, a: 180, suit: 0, hz: 2.3, z: 0.38 }, meche: { n: 2, l: 1.7, a: 0, suit: 1, courbe: 52, hz: 4.2, z: 0.22 },
    traine: { n: 7, l: 3, a: 200, suit: 0, courbe: -5, hz: 1.5, z: 0.24 }, panache: { n: 4, l: 3.4, a: 22, suit: 1, courbe: -46, hz: 2.8, z: 0.24 },
  },
  attaches: (c, i) => ({
    panache: (f => ({ o: dans(f.o, f.a, -2.6 * f.s, 1.9), parent: f.a, a: mel(22, -14, i.q.dresse!) * f.s, courbe: mel(-46, -22, i.q.dresse!) * f.s }))(coiffe(c, i.q)),
    ourlet: { o: c.bassin }, meche: { o: dans(c.crane, c.hoche, -1.2, 4), parent: c.hoche, a: -34 },
    traine: { o: dans(p(i.q.jx!, i.q.jy!), 24, 0, -8), a: 205 + 14 * bruit(i.t * 1.3, 2), courbe: -6 + 12 * bruit(i.t * 1.7, 9) },
  }),
  preparer(q, i) {
    // le chapeau par terre se mesure depuis le grand, qui ne bouge pas : ils peuvent grandir ou se séparer d'un pas, il est à sa place dans l'image. Seul, le petit s'en éloigne
    if (q.vole! > 0) { const o = tombes.get(i.c) ?? { u: TOMBE, t: i.t }, g = i.autre?.origine; if (g) o.u = g.u + TOMBE - 11; else if (i.t !== o.t) o.u -= i.du * (i.bord ?? 1); o.t = i.t; tombes.set(i.c, o); q.volx = o.u; q.volz = i.bas ?? 0; } else tombes.delete(i.c);
    const e = i.autre, lie = (n: 1 | 2, o: P, k: number, a: number) => { if (k <= 0) return; const c = q[`c${n}`]!, t = c + (1 - c) * k, w = k / t; q[`t${n}x`] = mel(q[`t${n}x`]!, o.u, w); q[`t${n}y`] = mel(q[`t${n}y`]!, o.v, w); q[`a${n}`] = mel(q[`a${n}`]!, a, k); q[`c${n}`] = t; };
    if (e?.siege) {
      const s = borne(q.lsiege!), b = borne(q.lbuste!);
      q.bx = mel(mel(q.bx!, e.poitrine!.u + 6.6 * Math.sign(e.poitrine!.u - e.nuque!.u), b), e.siege.u, s); q.by = mel(mel(q.by!, e.poitrine!.v, b), e.siege.v + 2.6, s);
      if (q.ltete! > 0) poserTete(q, va(e.genoux!, p(0, 4.2)), borne(q.ltete!));
      lie(1, va(e.main!, dir(e.main!.u > 0 ? 100 : -100), -1.6), borne(q.lmain!), 100); lie(2, va(e.main!, p(0.6, 1)), borne(q.lmain2!), -140);
      lie(1, e.nuque!, borne(q.lcou!) * (1 - borne(q.libre!)), 100); lie(2, va(e.nuque!, p(0.6, -1.8)), borne(q.lcou!), 100); lie(1, e.capuche!, borne(q.lcapuche!), 160);
    }
    if (q.pend! > 0) for (const n of [1, 2] as const) { q[`f${n}x`] = mel(q[`f${n}x`]!, q.bx! + q[`p${n}x`]!, q.pend!); q[`f${n}y`] = mel(q[`f${n}y`]!, q.by! + q[`p${n}y`]! - 2, q.pend!); }
    if (e?.pieds && q.lpieds! > 0) for (const n of [1, 2] as const) { q[`f${n}x`] = mel(q[`f${n}x`]!, e.pieds.u + (n - 1), q.lpieds!); q[`f${n}y`] = mel(q[`f${n}y`]!, e.pieds.v - 2 + (n - 1) * 0.8, q.lpieds!); }
  },
  volte: { cotes: ['jx', 'p1x', 'p2x'], tete: ['meche'], crane: 4.2 },
  points: (c, i) => ({ chapeau: coiffe(c, i.q).o, main: c.po1, bout: auBout(c), main2: c.po2, tete: c.crane, epaule: dans(c.nuque, c.aBuste, -1.6, 0), dos: dans(entre(c.taille, c.nuque, 0.55), c.aBuste, -2.6, 0), fesse: dans(c.bassin, c.aBassin, -2.6, 1), cheville: c.ch1, cheveux: dans(c.crane, c.aTete, -3.4, 3.4) }),
  oeil: c => [dans(c.crane, c.aTete, 2.4, 0.2, c.tf)],
  dessiner,
});
