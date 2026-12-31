/**
 * CELUI À L'OISEAU, DANS LA CHAMBRE. Il fait ce qu'il a toujours fait, mais chaque geste sort du précédent : trente images par seconde, aucune pose sautée, il ralentit avant de s'arrêter et il finit de se tourner avant de repartir.
 */
import { CHEVET as C } from '../../src/art/chevet';
import { COIFFE, DORT_A, FINI, PLAT, jouer, type Partition } from './chambre_lieux';
import { TAU } from './math';
import type { VPose } from './veilleur';
import { P } from './veilleur_clips';

const O = C.oreiller, S = C.salue, TETE = C.tete + C.cloche, MAT = C.matelas;
const VA = P({ hz: 34, lean: 18.5, bp: 12 });
const BAS: Partial<VPose> = { hz: 29.2, hy: -6.5, hpitch: 12, lean: 43, bp: 63, up: 0, rx: -3, ry: 23, rz: 34, rb: 34, rc: .3, lx: 18, ly: 2, lz: 22, lc: .2, elb: .75 };
const GENOUX: Partial<VPose> = { hx: 0, hz: 15, hy: -5, hpitch: 8, hroll: 0, hyaw: 0, lean: 17, bp: 12, br: 0, by: 0, twist: 0, side: 0, rx: -13, ry: 9, rz: 18, lx: 3, ly: 3, lz: 18, rc: .35, lc: .35, rb: -10, lb: -10, elb: .45, joint: 1, coude: 0 };
const DORT: Partial<VPose> = { ...GENOUX, hz: 13.8, hy: -8.5, hpitch: 9, lean: 31, side: 5, bp: 47, br: 10, by: -4, rc: .3, rb: -52, elb: .5, coude: .7 };

const A: Partition = {
  allant: VA, allure: { drop: 3.6, lift: 5, swing: 8 }, quitteMarche: [.1, .75],
  incline: [[0, {}], [.3, { hz: 33 }], [.75, { hz: 33.8, hy: -.5, hpitch: 4, lean: 15, bp: 6, rx: -9, ry: 17, rz: 38, rb: 18, elb: .65 }], [1.1, { hz: 33.2, hy: -2, lean: 21, bp: 16, rx: -3.6, ry: 18.5, rz: 44, rb: 34, rc: .3, elb: .75 }], [1.68, { hz: 29.4, hy: -6.4, hpitch: 12, lean: 43.4, bp: 65 }, 'stop'], [1.9, BAS, 'stop']],
  bas: BAS, respire: (p, t, T) => ({ ...p, lean: p.lean + .7 * Math.sin(TAU * t / T), hz: p.hz - .25 * Math.sin(TAU * t / T), bp: p.bp + 1.3 * (Math.sin(TAU * (t / T - .1)) + Math.sin(TAU * .1)) }),
  // un genou, puis l'autre ; la cloche suit
  pas: { pas: [.36, .74, .76, 1.12], droit: [1.24, 1.58], gauche: [1.72, 2.02], tour: [.2, .92, 1.36], outre: 9, corps: [.24, 1.2] },
  agenouille: [[.14, { bp: 61, lean: 42 }], [.5, { hz: 33, hy: -1, hpitch: 5, lean: 25, bp: 26, rx: -9, ry: 18, rz: 37, rb: 16, lx: 17, ly: 8, lz: 24, lc: .35, by: 6 }], [.78, { hz: 32.2, hy: 0, hpitch: 3, lean: 20, bp: 12, rx: -15.5, ry: 14, rz: 28, rb: 4, rc: .35, side: -3, by: 9, elb: .45 }], [1.02, { hz: 33.4, side: 1.5, lean: 18, bp: 10 }], [1.2, { hz: 32.4, side: 2, by: 3, lean: 20 }],
    [1.48, { hz: 25.5, hy: -2, hpitch: 8, lean: 29, bp: 20, side: 3, elb: .6, joint: .5 }], [1.76, { hz: 18.6, hy: -4, hpitch: 9, lean: 29, bp: 25, side: 0, by: 0 }], [2.06, { hz: 14, hy: -5.2, lean: 23, bp: 20 }], [2.4, GENOUX]],
  cherche: [[.3, { lean: 24, bp: 19, twist: 5, rb: -30, rc: .1, coude: .8 }], [.6, { lean: 31, bp: 30, by: 6, twist: 8, rb: -62 }], [.8, { lean: 29.4, rb: -52 }], [1.1, { hz: 17, lean: 36, side: 9, bp: 34, br: 8, by: -10, twist: 4, rb: -36 }], [1.32, { lean: 41, side: 13, rb: -46 }], [1.52, { lean: 39.6, hz: 17.6 }], [1.8, { hz: 20, hy: 1, hpitch: 14, lean: 50, side: -7, twist: 13, bp: 42, br: -5, by: 13 }], [2.02, { lean: 54, side: -12, twist: 14, rb: -40, br: -6, by: 14 }], [2.3, { lean: 55 }],
    [2.8, { hz: 15.2, hy: -5, hpitch: 8, lean: 30, side: 0, bp: 39, br: 0, by: 4, twist: 4, rb: -46, rc: .15, coude: .8 }], [3.1, { hz: 15, lean: 28, bp: 41.5 }], [3.5, { lean: 15, bp: 4, by: -10, twist: 0, hz: 15.6, rb: -20, rc: .3, coude: .1 }]],
  mCherche: [[0, {}], [.32, { d: 1, dx: O.x - 9, dy: O.y + 3, dz: C.tete + 18 }], [.6, PLAT, 'choc'], [.8, { dz: C.tete + 9 }], [1.06, { dx: O.x + 1, dy: O.y + 7, dz: MAT + 17 }], [1.3, { dx: O.x + 4, dy: O.y + 9, dz: MAT + 8 }, 'choc'], [1.5, { dz: MAT + 9.4 }], [1.76, { dx: O.x + 11, dy: O.y, dz: MAT + 16 }], [2, { dx: O.x + 14, dy: O.y - 2, dz: MAT + 6 }, 'choc'], [2.3, { dx: O.x + 15, dz: MAT + 6.4 }], [2.8, PLAT], [3.04, { dz: C.tete + 8 }], [3.5, { d: 0, dz: C.tete + 12 }]],
  // il pousse sur le pied droit, et le corps passe devant avant d'être tout à fait debout
  part: { pied: [.16, .5], ou: [4, 4, 84], gauche: [.86, 1.22], droit: 1.27, tour: [.3, 1.2], va: .5 }, reprend: [.85, 1.5],
  leve: [[.24, { hz: 15.8, hy: -4, lean: 31, bp: 17, by: -4, hpitch: 13, elb: .7, joint: .4 }], [.55, { hz: 21.5, hy: 0, hpitch: 14, lean: 36, bp: 22, br: 0, by: 4, twist: 0, coude: 0, rx: -14, ry: 18, rz: 23, lx: 13, ly: 16, lz: 21, rb: -4, lb: -4, joint: 0 }], [.9, { hz: 30.4, hpitch: 6, lean: 28, bp: 15, rx: -15.5, ry: 17, rz: 25, lx: 15.5, ly: 15, lz: 23, side: 2 }], [1.2, { ...VA, side: 0, hz: 33.6 }]],
  mLeve: [], mQuitte: [[0, {}], [.2, { dz: TETE + 6 }], [.55, { d: 0 }]],
  borde: [[.36, { hz: 20, hy: 2, hpitch: 15, lean: 53, bp: 38, rc: .3, lc: .3, rb: -20, lb: -20, coude: .7 }], [.62, { hz: 21, hy: 3, hpitch: 17, lean: 60, bp: 47, rc: .95, lc: .95, rb: -30, lb: -30 }], [1.1, { hz: 19, hy: 1, lean: 50, bp: 42 }], [1.7, { hz: 15.4, hy: -5, hpitch: 8, lean: 24, bp: 26 }], [2, { lean: 29, bp: 30, rc: .6, lc: .6 }], [2.35, { lean: 22, bp: 20, rc: .2, lc: .3, rb: -36, by: 8 }], [2.9, { lean: 27, bp: 28, rb: -52, rc: .3, lc: .35, lb: -10, lx: 3, ly: 3, lz: 18, by: 6 }], [FINI, { lean: 26, bp: 30, by: 4 }]],
  mBorde: [[0, {}], [.36, { d: 1, dy: -4, dz: MAT + 13, g: 1, gy: -17, gz: MAT + 15 }], [.62, { dz: MAT + 7.4, gz: MAT + 8.6 }], [1.7, { dz: MAT + 10, gz: MAT + 11 }], [2, { dz: MAT + 7.6, gz: MAT + 9 }, 'choc'], [2.15, { gz: MAT + 10 }], [2.4, { dz: MAT + 14, g: 0 }], [2.9, COIFFE, 'choc'], [FINI, {}]],
  endort: [[.4, { lean: 28, bp: 34 }], [.72, { bp: 25, lean: 26 }], [1.2, { hz: 14.4, hy: -7, lean: 32, bp: 44, br: 6 }], [1.42, { bp: 37, lean: 30 }], [DORT_A, DORT, 'stop']], dort: DORT, souffle: { s: 4.2, lean: 1.7, hz: .6, bp: 2.4 },
  // la tête d'abord, à la première note ; puis il s'incline tout entier, et sa main glisse de l'oreiller. Elle y revient, à tâtons
  heure: [[0, {}], [.26, { lean: 22, bp: 7, br: 0, by: 9, hz: 15.4, side: 0 }], [S.lache - .16, { bp: 4, by: 10 }], [S.lache + .2, { hz: 12.6, hy: -12, lean: 41, bp: 63, br: 6, by: -14, side: 11, twist: -7, rb: -24, rc: .45, coude: 0 }], [S.lache + .42, { bp: 58 }], [S.revient - .6, { bp: 60, lean: 40 }], [S.revient - .22, { hz: 13.4, hy: -9, lean: 33, side: 6, twist: 0, bp: 50, rb: -40, rc: .1 }], [S.revient, { rb: -52, rc: .3 }], [3.3, DORT, 'stop']],
  mHeure: [[0, {}], [S.lache - .08, {}], [S.lache + .15, { dx: O.x - 4, dy: O.y + 9, dz: MAT + 10 }], [S.lache + .32, { dx: O.x - 3, dy: O.y + 13, dz: MAT + 3 }], [S.revient - .7, {}], [S.revient - .3, { dx: O.x - 8, dy: O.y + 6, dz: TETE + 9 }], [S.revient, COIFFE, 'choc'], [3.3, {}]],
  serre: [[0, {}], [.1, { rc: .95 }], [.32, { lean: 26, bp: 24, br: 0, by: 12, hz: 14.8 }], [.8, { by: 12, bp: 23 }], [1.2, DORT, 'stop']], mSerre: [[0, {}], [.18, { dz: TETE + 4.4 }], [.8, { dz: TETE + 4 }], [1.2, COIFFE]],
  part_v: .42, tourne: [[.14, { bp: 61, lean: 42 }], [.5, { hz: 33, hy: -1, hpitch: 5, lean: 25, bp: 26, rx: -9, ry: 18, rz: 37, rb: 16, lx: 17, ly: 8, lz: 24, lc: .35, by: -8 }], [.8, { hz: 33, hy: 0, hpitch: 3, lean: 20, bp: 11, rx: -15.5, ry: 14, rz: 28, rb: 4, rc: .35, by: -12, elb: .45 }], [1.25, { ...VA, by: 0 }]],
};
export const chambreJobs = () => jouer(A);
