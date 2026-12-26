/**
 * CEUX QUI SONT PARTIS. Les gens de la rue (mêmes `forme`, 10 à 19), vus de dos, arrêtés un talon en l'air. Mille ans qu'aucun n'a tourné la tête.
 * Le corps est celui de voisin.ts ; ici, on ne joue que ce qui tourne. Un pied posé reste où il est : ils font trois petits pas, et le corps passe au-dessus.
 * L'ordre est toujours le même : le talon, la tête, l'épaule, les pieds, le bassin, puis l'étoffe et les bras, en retard. Les yeux arrivent les premiers, le corps y croit après.
 */
import type { PuppetPose } from '../core/types';
import { atelier, lisse, type Anim, type Cle } from './pose';
import type { Personnage } from './personnage';
import { voisin } from './voisin';

const DOS: PuppetPose = { at: 180, ab: 180, ah: 180, aj: 180, am: 180, f1k: 1, f1a: 180, f2k: -1, f2a: 180 }, FACE: PuppetPose = { at: 0, ab: 0, ah: 0, aj: 0, am: 0, f1k: -1, f1a: 0, f1d: 0, f1l: 0, f2k: 1, f2a: 0, f2d: 0, f2l: 0, voute: 0, bg: 0, bd: 0, px: 0, pen: 0 };
/** En route : un pied encore en l'air, le poids sur l'autre, le menton levé vers la lumière. Rien ne respire. */
const ROUTE: PuppetPose = { ...DOS, f1l: 3, px: -0.7, voute: 1.2, bg: -3, bd: 3, pitch: -0.1, rf: 0, ra: 0, vif: 0 };
const base: PuppetPose = { ...voisin.base, ...ROUTE }, { cles } = atelier(base), /** Rien ne le fait trembler au hasard : son corps est redessiné image par image, et son ombre doit être la sienne au pixel près. Son souffle est dans ses boucles. */
  VIVANT: PuppetPose = { rf: 0.22, ra: 0, vif: 0 };
/** Il respire une fois en `T` secondes, tout le haut du corps ensemble. */
const respire = (T: number) => (t: number, q: PuppetPose) => { const u = t % T / T; q.py = q.py! + 0.85 * (lisse(0, 0.3, u) - lisse(0.42, 0.85, u)); };
/** Ce qu'un porteur garde pendant tout le tour : les mains aux bretelles, et le poids. */
const CHARGE: PuppetPose = { bret: 1, voute: 3.4, py: -1.4, ty: -1 };

/** Trois petits pas, de dos à face. Le droit s'ouvre, le gauche fait le tour, le droit se range. */
const pas: Cle[] = [
  [1.2, { f1l: 0, f1k: 1, f1a: 180, f1d: 0 }], [1.36, { f1l: 2.2 }], [1.54, { f1l: 0, f1k: 0.35, f1a: 82, f1d: 2 }, 'choc'],
  [1.66, { f2l: 0, f2k: -1, f2a: 180, f2d: 0 }], [1.88, { f2l: 2.6, f2d: -5 }], [2.1, { f2l: 0, f2k: 1, f2a: 14, f2d: 0 }, 'choc'],
  [2.2, { f1l: 0, f1k: 0.35, f1a: 82, f1d: 2 }], [2.36, { f1l: 1.8 }], [2.52, { f1l: 0, f1k: -1, f1a: 0, f1d: 0 }, 'choc'], [2.8, { f2a: 0 }],
];
const PAS = [{ t: 0.3, nom: 'talon' }, { t: 1.54, nom: 'pas' }, { t: 2.1, nom: 'pas' }];
/** Le même tour, une porte sur le dos : il s'arrête de côté, sans quoi elle nous cacherait. */
const COTE: PuppetPose = { ab: 64, ah: 70, aj: 66, am: 64, f1k: 0.1, f1a: 72, f1d: 2, f2k: 0.5, f2a: 58, f2d: -2 };

const anims: Record<string, Anim> = {
  de_dos: cles(4, true, [[0, ROUTE]]),
  // Le pied levé depuis mille ans se pose. Il a entendu. Il tourne la tête, à peine, la ramène : ce n'est pas possible. Puis tout le corps y va.
  se_retourne: cles(2.8, false, [
    [0, ROUTE], [0.12, { f1l: 3, px: -0.7 }], [0.3, { f1l: 0, px: 0.4 }, 'choc'], [0.36, { py: -0.7, voute: 1 }], [0.7, { py: 1.3, voute: 0, bg: 0, bd: 0 }], [0.3, { rf: 0 }], [0.6, VIVANT],
    [0.44, { at: 180, pitch: -0.1 }], [0.86, { at: 112, pitch: 0.05 }], [1.02, { at: 110 }], [1.22, { at: 138 }], [0.6, { ab: 180, am: 180 }], [1, { ab: 164 }], [1.2, { ab: 163, px: 0.2 }],
    ...pas, [1.5, { px: 1.2 }], [1.95, { px: 1.6, pen: 1.4 }], [2.4, { px: 0.7 }], [2.8, { px: 0, pen: 0 }],
    [1.66, { at: 74, pitch: 0 }], [1.66, { ab: 104 }], [1.3, { ah: 180, aj: 180 }], [1.74, { ah: 100 }], [1.76, { am: 104 }], [1.86, { aj: 112 }], [1.6, { voute: 0 }],
    [2.16, { at: 12, ab: 26 }], [2.24, { ah: 20, am: 22 }], [2.34, { aj: 12 }], [2.36, { at: 0 }], [2.5, { ab: -4, voute: -1 }], [2.56, { ah: 0, am: -14, aj: -12 }], [2.8, { ab: 0, am: 0, aj: 0, voute: 0, pitch: 0.12 }], [2.2, { py: 1.6 }], [2.8, { py: 0 }],
  ], { evts: PAS, fondu: 0.3 }),
  // Il regarde. Ce qu'il voit est derrière nous, et plus haut : il y revient sans cesse.
  face: cles(9, true, [
    [0, { ...FACE, ...VIVANT, pitch: 0.12 }], [1.6, { pitch: 0.12 }], [2.4, { pitch: -0.16, py: 0.6 }], [3.4, { roll: 0 }], [4.6, { pitch: -0.12, roll: 4 }], [5.2, { py: 0.3 }], [6.4, { px: 0, pen: 0 }], [7, { roll: 3, pitch: 0.12, py: 0 }], [7.4, { px: 0.8, pen: 1.4 }], [8.6, { roll: 0 }],
  ], { fondu: 0.4, plus: respire(3) }),
  // Il s'en va comme il est venu, sauf la tête, qui reste avec nous jusqu'au dernier moment.
  repart: cles(2.8, false, [
    [0, { ...FACE, ...VIVANT }], [0.5, { pitch: 0.5, py: -0.6 }], [0.3, { f1l: 0, f1k: -1, f1a: 0, f1d: 0 }], [0.44, { f1l: 1.8 }], [0.62, { f1l: 0, f1k: 0.35, f1a: 82, f1d: 2 }, 'choc'], [0.74, { f2l: 0, f2k: 1, f2a: 0, f2d: 0 }], [0.96, { f2l: 2.6, f2d: -5 }], [1.18, { f2l: 0, f2k: -1, f2a: 170, f2d: 0 }, 'choc'], [1.3, { f1l: 0, f1k: 0.35, f1a: 82, f1d: 2 }], [1.46, { f1l: 1.8 }], [1.64, { f1l: 0, f1k: 1, f1a: 180, f1d: 0 }, 'choc'],
    [0.24, { ah: 0 }], [0.4, { ab: 0, aj: 0, am: 0 }], [0.8, { ah: 78, px: 1.2 }], [0.9, { ab: 66 }], [1, { aj: 66, am: 60 }], [1.36, { ah: 172 }], [1.44, { ab: 160 }], [1.6, { aj: 184, am: 176 }], [1.8, { ah: 180, ab: 172, aj: 192, am: 188 }], [2.1, { aj: 180, am: 180 }], [2.4, { ab: 180 }],
    [0.6, { at: 0 }], [1.3, { at: 52, pitch: 0.2 }], [1.7, { at: 104 }], [2, { at: 118 }], [2.4, { at: 180, pitch: 0 }], [2.5, { f1l: 0, f2a: 180, py: 0, voute: 0, px: 0, ...VIVANT, bg: 0, bd: 0 }], [2.8, ROUTE],
  ], { evts: [{ t: 0.62, nom: 'pas' }, { t: 1.18, nom: 'pas' }], fondu: 0.3 }),
  // On l'a appelé avec les mots d'une autre rue. La tête se lève, écoute, puis rentre dans les épaules.
  refuse: cles(2.4, false, [
    [0, ROUTE], [0.24, { pitch: -0.1, ty: 0, at: 180, ab: 180 }], [0.4, { pitch: -0.45, ty: 0.5, at: 170 }], [0.72, { at: 166, pitch: -0.4, py: 0.4 }], [0.8, { voute: 1.2 }], [1.2, { at: 184, pitch: 0.9, ty: -3.4, py: -1, voute: 3.4, ab: 183 }], [1.3, { px: -1 }], [1.7, { ty: -3.2, py: -1.2, pitch: 0.95, at: 183 }], [2.4, { ...ROUTE, ty: 0, py: 0 }],
  ], { fondu: 0.25 }),
  // Voilà comment on dit bonsoir, chez lui. Le bras se souvient mieux que lui.
  leve_lampe: cles(4, false, [
    [0, { ...FACE, ...VIVANT, gw: 0, gx: -3, gy: -13 }], [0.24, { py: -0.8, pitch: 0.4 }], [0.44, { gw: 1, gx: -6, gy: -11.6 }], [0.72, { gx: -12.6, gy: 1 }], [0.98, { gx: -5.6, gy: 13.4, py: 1.8, pen: 2.4, px: 0.8, pitch: -0.1 }], [1.25, { gx: -5.2, gy: 12.4 }], [1.7, { gx: -5, gy: 12.8, py: 1.4, roll: 3 }], [2.5, { gx: -5.4, gy: 12, roll: 4, pitch: -0.14 }], [2.8, { pen: 2, px: 0.7 }], [2.98, { gx: -12.8, gy: 2 }], [3.4, { gx: -6.4, gy: -12, py: 0.2, gw: 1 }], [3.8, { gw: 0, pen: 0, px: 0, roll: 0, pitch: 0.12 }], [4, { gw: 0, py: 0 }],
  ], { evts: [{ t: 0.95, nom: 'leve' }, { t: 3.6, nom: 'pose' }], fondu: 0.3 }),
  // Ses pieds, puis ce qui en part, puis nous. Il ne l'avait jamais vue.
  montre_ombre: cles(2.4, false, [
    [0, { ...FACE, ...VIVANT, dw: 0, dx: 3, dy: -13, od: 0.2 }], [0.3, { pitch: 0.95, ty: -1, py: -0.5 }], [0.4, { dw: 0 }], [0.8, { dw: 1, dx: 7, dy: -13, doigt: 1, pen: 2.4 }], [1.05, { pitch: 1, roll: 3 }], [1.3, { dx: 9.6, dy: -11.6 }], [1.5, { doigt: 1 }], [1.62, { pitch: 0.05, ty: 0, roll: -3, py: 0.8 }], [1.8, { doigt: 0, od: 0.8, dx: 9.4, dy: -10.6 }], [2.1, { dx: 6, dy: -12.6, od: 0.3, dw: 1 }], [2.4, { dw: 0, pen: 0, roll: 0, py: 0, pitch: 0.12, od: 0.2 }],
  ], { evts: [{ t: 0.8, nom: 'montre' }], fondu: 0.3 }),
  // Il fait passer la bretelle par-dessus sa tête, descend le coussin à bout de bras le long de lui, le pousse sous lui, et s'y laisse aller. Le lieu montre le coussin où est sa main (route.gens.ts). À rebours, il le ramasse et le remet au dos.
  s_assied: cles(2.1, false, [
    [0, { ...FACE, ...VIVANT, plie: 0, sol: 0, gw: 0, gx: -6, gy: -7, dw: 0, dx: 4, dy: -12 }], [0.14, { gx: -4, gy: -12 }], [0.26, { gw: 1 }], [0.36, { gx: -7.6, gy: -2 }], [0.52, { gx: -2.2, gy: 3 }], [0.58, { gx: -2.4, gy: 3 }], [0.82, { gx: -6.2, gy: 0.2 }], [1.04, { gx: -4.6, gy: -11 }], [0.36, { pen: 2.4, roll: 5, pitch: 0.3, ty: -0.8, py: 0.6 }], [0.76, { pen: -1, roll: 0, ty: 0 }],
    [0.6, { plie: 0 }], [0.96, { pen: -5, plie: 0.42, pitch: 0.6, voute: 1.4, py: 0 }], [1.24, { gx: -3.2, gy: -13.8, pen: -11, plie: 0.98, pitch: 0.8, voute: 3 }, 'choc'], [1.1, { dw: 0 }], [1.3, { sol: 0, dx: 6 }], [1.5, { gx: 1, gy: -13.4, pen: -7, plie: 1.16 }],
    [1.6, { dw: 1, dx: 1.6, dy: -13 }], [1.78, { plie: 1.44, sol: 0.75, py: -1, pen: -1 }, 'choc'], [2.1, { plie: 1.38, sol: 1, py: 0, pen: 0, pitch: 0.1, gx: 3.6, dx: -3.6, gy: -11, dy: -10.4, voute: 0 }],
  ], { evts: [{ t: 1.24, nom: 'pose' }, { t: 1.76, nom: 'assis' }], fondu: 0.2 }),
  assis: cles(8, true, [
    [0, { ...FACE, ...VIVANT, plie: 1.38, sol: 1, gw: 1, dw: 1, gx: 3.6, dx: -3.6, gy: -11, dy: -10.4, pitch: 0.1 }], [2.4, { pitch: 0.1, roll: 0 }], [3.4, { pitch: -0.12, roll: 3 }], [6, { pitch: -0.1, roll: 2 }], [7, { roll: 0 }],
  ], { fondu: 0.4, plus: respire(4) }),
  dos_porte: cles(4, true, [[0, { ...ROUTE, ...CHARGE }]]),
  se_retourne_porte: cles(2.8, false, [
    [0, { ...ROUTE, ...CHARGE }], [0.12, { f1l: 3, px: -0.7 }], [0.32, { f1l: 0, px: 0.6 }, 'choc'], [0.4, { py: -2.4 }], [0.3, { rf: 0 }], [0.6, VIVANT], [0.8, { py: -1.2, bg: 0, bd: 0 }],
    [0.46, { at: 180, pitch: -0.1 }], [0.9, { at: 112, pitch: 0.05 }], [1.1, { at: 110 }], [1.3, { at: 134 }], [0.9, { ab: 180 }], [1.2, { ab: 172, am: 180 }],
    [1.3, { f1l: 0, f1k: 1, f1a: 180, f1d: 0 }], [1.48, { f1l: 1.8 }], [1.68, { f1l: 0, f1k: 0.1, f1a: 84, f1d: 2 }, 'choc'], [1.86, { f2l: 0, f2k: -1, f2a: 180, f2d: 0 }], [2.08, { f2l: 2.2, f2d: -4 }], [2.34, { f2l: 0, f2k: 0.5, f2a: 58, f2d: -2 }, 'choc'],
    [1.4, { ah: 180, aj: 180 }], [1.8, { ab: 112, px: 1.2 }], [1.9, { ah: 112, am: 116 }], [2, { aj: 118 }], [2.4, { ab: 60, ah: 72 }], [2.5, { am: 58, aj: 60 }], [2.36, { py: -2.6 }], [2.8, { ...COTE, py: -1.4, px: 0.4 }], [1.9, { at: 64 }], [2.5, { at: 6, pitch: 0.1 }], [2.8, { at: 4 }],
  ], { evts: [{ t: 0.32, nom: 'talon' }, { t: 1.68, nom: 'pas' }, { t: 2.34, nom: 'pas' }], fondu: 0.3 }),
  face_porte: cles(8, true, [[0, { ...ROUTE, ...CHARGE, ...COTE, ...VIVANT, f1l: 0, bg: 0, bd: 0, at: 4, px: 0.4, pitch: 0.1 }], [2, { pitch: 0.1, roll: 0 }], [3, { pitch: -0.1, roll: -3 }], [4.6, { py: -1.4 }], [5.2, { py: -0.6 }], [5.8, { py: -1.6 }], [6.6, { pitch: 0.1, roll: 0 }]], { fondu: 0.4 }),
};

/** Où en est `se_retourne` (s) quand le moteur, qui part et arrive en douceur, dit `tourne` (`Marcheur.turned`, 0..1) : le geste a déjà ses propres ralentis, on défait le sien. */
export const instantDuTour = (tourne: number) => 2.8 * (0.5 - Math.sin(Math.asin(1 - 2 * Math.max(0, Math.min(1, tourne))) / 3));

export const marcheur: Personnage<any> = {
  ...voisin, base, anims, encre: 0, // un corps, pas une ombre
  poser: i => voisin.poser({ ...i, forme: 10 + (i.forme ?? 0) % 10 }), // debout, toujours
  points: s => ({ main: s.mg, main2: s.md, dos: s.vu(0, -4.6, s.gens.h * 0.6), tete: s.t.o }),
};
