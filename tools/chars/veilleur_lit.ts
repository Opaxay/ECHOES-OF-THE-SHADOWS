/**
 * L'HEURE SONNE ET SA MAIN S'EN VA. Elle se lève dans le jour de la fenêtre. Et ce qu'il fait quand on la lui prend sous la main. Instants : src/art/lit.ts.
 * Tout part de son sommeil à genoux (`chevet_veille`) et y revient, du même corps, de la même étoffe. Planche à part (`lit`), avec le geste du héros dont la main est prise : les autres n'ont pas à être recuites.
 */
import { CHEVET as C } from '../../src/art/chevet';
import { MAIN as M } from '../../src/art/lit';
import { COIFFE, jouer, type Mains, type Suite } from './chambre_lieux';
import type { Fil } from './chambre_scene';
import { mainPriseJobs } from './hero_main_prise';
import type { Jobs } from './types';
import type { VPose } from './veilleur';
import { A as CHAMBRE, DORT } from './veilleur_chambre';

const O = C.oreiller, MAT = C.matelas, TETE = C.tete + C.cloche, L = M.lache, R = M.revient, P = M.pose, F = M.fin;
/** Il revient : la main d'abord, à tâtons au-dessus de l'oreiller, et le corps qui se laisse retomber derrière elle. */
const tatons: Fil<Mains> = [ [R + .5, { d: 1, dx: O.x - 11, dy: O.y + 4, dz: TETE + 13 }], [P, COIFFE, 'choc'], [F, {}]];
const pose: Fil<VPose> = [[P, { hz: 14, hy: -8.2, lean: 31.5, bp: 45, rb: -52, rc: .2 }], [F, DORT, 'stop']];
/** Une grandeur qu'on ne nomme pas glisse vers la suivante : tant qu'il dort encore, tout est nommé. */
const dort: Fil<VPose> = [[0, DORT]], dessus: Fil<Mains> = [[0, { d: 1, ...COIFFE }], [L, { d: 1, ...COIFFE }]];
/** Son souffle, tant qu'il reste incliné. */
const souffle = (p: Partial<VPose>, l: number, b: number): Fil<VPose> => [[1.5, { ...p }], [2.1, { ...p, lean: p.lean! - l, bp: p.bp! - b }], [2.7, { ...p, lean: p.lean! + l * .6, bp: p.bp! + b * .6 }], [M.souffle[1], { ...p, lean: p.lean! - l, bp: p.bp! - b }]];

// ───── la main levée dans le jour ─────
const LEVEE: Partial<VPose> = { hz: 15, hy: -10, hpitch: 8, lean: 18, side: -6, twist: -10, bp: 54, br: -4, by: -8, rb: -48, rc: .2, elb: .6, coude: .2, joint: 0 };
const SALUE: Suite = { s: F, corps: [...dort, [.24, { lean: 24, bp: 16, hz: 15, side: 1, br: 0, by: 2 }], [.95, { ...LEVEE, lean: 12, bp: 24 }], ...souffle(LEVEE, 1.2, 2), [R + .5, { lean: 27, bp: 44, rb: -34, rc: .1, joint: 1 }], ...pose], mains: [...dessus, [L + .25, { dx: O.x - 11, dy: O.y + 3, dz: TETE + 12 }], [1, { dx: O.x - 9, dy: O.y + 11, dz: TETE + 31 }], [1.5, { dz: TETE + 32 }], [2.7, { dz: TETE + 30.6 }], [M.souffle[1], { dz: TETE + 32 }], ...tatons] };

// ───── sous sa main ─────
const G = M.retient, RETIENT: Suite = { s: G.fin, corps: [...dort, [G.serre, { rc: .95 }], [G.tire, { lean: 21, hz: 15.6, hy: -11, bp: 12, br: 0, by: 16, side: 0, rb: -40 }], [.7, { lean: 23, bp: 15 }], [G.encore + .12, { lean: 17, hy: -12, bp: 8, by: 20 }], [G.lache, { lean: 21, bp: 16, rc: .9 }], [G.lache + .25, { rc: .3, bp: 26, lean: 25 }], [G.fin, DORT, 'stop']], mains: [[0, { d: 1, ...COIFFE }], [G.serre, { dz: TETE + 1.6 }], [G.tire, { dx: O.x - 14, dy: O.y + 3, dz: TETE + 6 }], [.7, { dx: O.x - 12.5 }], [G.encore + .12, { dx: O.x - 16, dz: TETE + 7 }], [G.lache, { dx: O.x - 12 }], [G.lache + .4, COIFFE]] };

const SUITES: Record<string, Suite> = { chevet_salue: SALUE, chevet_retient: RETIENT };
export const mainJobs = (): Jobs => { const j = jouer({ ...CHAMBRE, suites: SUITES }); return { ...Object.fromEntries(Object.keys(SUITES).map(n => [n, j[n]!])), ...mainPriseJobs() }; };
