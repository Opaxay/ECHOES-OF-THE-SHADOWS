/**
 * AU CHEVET. Il s'agenouille contre un lit d'enfant, et tout se voit de dos : ce que cherchent ses mains, à gauche et à droite de lui, et sa cloche qui s'incline.
 * Il tâte la couverture, il borde ; puis il s'endort là, une main sur l'oreiller. Ce que le jeu doit savoir : src/art/chevet.ts.
 * Le corps se plie toujours par les hanches, le bassin sur les talons : c'est un poids énorme qu'on pose avec précaution.
 */
import type { VPose } from './veilleur';
import { P, bake, capOf, seq, wave, type Act } from './veilleur_clips';
import { STAND } from './veilleur';
import { TAU } from './math';
import { CHEVET as C } from '../../src/art/chevet';
import type { Jobs } from './types';

/** Un px du sol vaut deux unités en profondeur (SQUASH). Le matelas, sa main à plat dessus. */
const Z = C.matelas + 2, BORD = C.recul * 2;
/** À genoux, assis sur ses talons, les deux mains au bord du lit. */
const GENOUX: Partial<VPose> = { hz: 15, hy: -5, hpitch: 8, lean: 17, bp: 12, rx: -12, ry: BORD + 5, rz: Z, lx: 12, ly: BORD + 5, lz: Z, rc: .15, lc: .15, rb: -44, lb: -44, elb: .55, frx: -6, fry: -18, frz: 1.5, frp: 62, flx: 6, fly: -19, flz: 1.5, flp: 62 };
const G = P(GENOUX);
const agenouille = seq(C.n.agenouille, STAND, [
  // la main cherche le bord, puis un genou, puis l'autre
  [2, { hz: 31, lean: 27, bp: 14, ry: 22, rz: 23, ly: 20, lz: 22 }], [5, { hz: 22, hy: -3, hpitch: 9, lean: 32, bp: 22, rx: -12, ry: BORD + 5, rz: Z, lx: 12, ly: BORD + 4, lz: Z + 2, rb: -44, lb: -44, fry: -15, frz: 1.5, frp: 56, elb: .7 }, 'in'],
  [8, { ...GENOUX, hz: 13.6, lean: 23, bp: 20 }, 'in'], [10, GENOUX]]);
/** Une main qui se pose, appuie, et trouve le matelas trop tôt. */
const tate = seq(C.n.tate, G, [
  // la gauche va d'abord où devrait être une tête
  [3, { lx: C.oreiller, ly: BORD + 12, lz: Z + 9, lean: 33, bp: 28, br: 7, by: 14, twist: 5, hz: 14.6 }], [5, { lz: C.tete + 1 }, 'in'], [6, { lz: C.tete + 2.4 }, 'out'], [8, { lx: C.oreiller - 4, lz: C.tete + 5 }], [10, { lx: C.oreiller - 1, lz: C.tete + .6 }, 'in'],
  // la droite vers les pieds, plus loin, plus fort
  [13, { rx: -19, ry: BORD + 13, rz: Z + 9, br: -5, by: -12, twist: -5, lean: 40 }], [16, { rz: Z - 1 }, 'in'], [17, { rz: Z + 1.6 }, 'out'],
  // puis les deux ensemble, et elles se rejoignent sans rien rencontrer
  [19, { lx: 15, lz: Z + 3, rx: -16, rz: Z + 3, br: 0, by: 0, twist: 0, lean: 44, bp: 40 }], [22, { lx: 4.5, ly: BORD + 13, lz: Z - .6, rx: -4.5, ry: BORD + 12, rz: Z - .6, hz: 13.6 }], [25, { lx: 4, rx: -4, lean: 45, bp: 44 }],
  // il reste là. Puis sa cloche se relève, lentement, et se tourne
  [29, { bp: 34, lean: 40 }], [33, { ...GENOUX, bp: -3, by: -10, lean: 12, hz: 15.8 }], [35, { ...GENOUX, bp: 2, by: -14, lean: 14 }]]);
const releve = seq(C.n.releve, P({ ...GENOUX, bp: 2, by: -14, lean: 14 }), [
  [2, { hz: 15.6, lean: 34, bp: 20, by: 0, hpitch: 14, elb: .9 }], [5, { hz: 21, hy: -1, lean: 36, bp: 22, fry: 9, frz: 0, frp: 0 }], [8, { hz: 29.6, hy: 0, hpitch: 6, lean: 27, bp: 12, rx: -15, ry: 19, rz: 23, lx: 15, ly: 17, lz: 22, rb: -10, lb: -10, rc: .3, lc: .3, fly: -8, flz: .6, flp: 26 }, 'out'], [11, STAND]]);
/** Quelqu'un : il remonte la couverture, d'une main de chaque côté, et l'autre finit sur l'oreiller. */
const borde = seq(C.n.borde, G, [
  [4, { bp: 26, lean: 30, hz: 15, rx: -20, ry: BORD + 14, rz: Z + 4, lx: 3, ly: BORD + 14, lz: Z + 4, rc: .5, lc: .5, rb: -24, lb: -24 }], [6, { rz: Z + 1, lz: Z + 1, rc: .8, lc: .8 }, 'in'],
  [13, { rx: -8, rz: Z + 9, lx: 14, lz: Z + 9, twist: 5, side: 3, lean: 33, by: 12, bp: 30 }], [15, { rz: Z + 6, lz: Z + 6, rc: .2, lc: .2 }, 'in'], [18, { lx: 17, lz: C.tete + 16, rx: -9, rz: Z + 9, bp: 24, by: 17 }], [21, { lx: C.oreiller, ly: BORD + 11, lz: C.tete + 12.6, lb: -36, rb: -44 }, 'in'], [23, { lx: C.oreiller - .6, lz: C.tete + 13 }], [27, { by: 15, bp: 27, lean: 32 }]]);
/** Une main sur l'oreiller, l'autre bras plié au bord du lit, et la cloche qui finit par s'y poser. */
const DORT: Partial<VPose> = { ...GENOUX, hz: 13.4, hy: -4.5, hpitch: 13, lean: 45, side: -2, bp: 59, br: -9, by: 8, lx: C.oreiller - .6, ly: BORD + 11, lz: C.tete + 12.6, lc: .3, lb: -36, rx: -7, ry: BORD + 7, rz: Z + .4, rc: .3, elb: .75 };
const endort = seq(C.n.endort, P({ ...GENOUX, rx: -9, ry: BORD + 14, rz: Z + 9, lx: C.oreiller - .6, ly: BORD + 11, lz: C.tete + 13, twist: 5, side: 3, by: 15, bp: 27, lean: 32, rc: .2, lc: .2, lb: -36 }), [
  [5, { hz: 14.4, lean: 36, bp: 38, rx: -8, ry: BORD + 7, rz: Z + .6, twist: 1 }], [8, { bp: 31 }, 'out'], [14, { bp: 52, lean: 42, side: -1 }, 'in'], [16, { bp: 46 }, 'out'], [21, { ...DORT, twist: 0 }]]);
const D = P(DORT);
const veille = (t: number): VPose => { const b = Math.sin(TAU * t + .55 * Math.sin(TAU * t)), r = wave(t, -.1); return { ...D, hz: D.hz + .6 * b, lean: D.lean - 1.8 * b, bp: D.bp - 2.6 * r, lz: D.lz + .25 * b }; };
/** L'heure : il s'incline tout entier, et sa main glisse de l'oreiller. Puis elle revient, à tâtons. */
const salue = seq(C.n.salue, D, [
  [1, { lz: C.tete + 14 }], [3, { hz: 12.6, lean: 53, bp: 72, br: 0, by: 0, side: 0, lx: 9, ly: BORD + 7, lz: Z + .6 }, 'in'], [5, { bp: 67 }], [8, { bp: 70 }], [18, { bp: 69, lean: 52 }],
  [20, { hz: 13, lean: 48, bp: 62, lx: 13, lz: Z + 9 }], [23, { lx: C.oreiller - 3, ly: BORD + 11, lz: C.tete + 16 }], [25, { lx: C.oreiller - .6, lz: C.tete + 12.4 }, 'in'], [27, D]]);
/** On y touche alors qu'il n'écoute pas l'heure : la main se referme, la cloche se soulève. Rien d'autre. */
const serre = seq(C.n.serre, D, [[1, { lc: .95, lz: C.tete + 11.4 }, 'in'], [3, { lean: 37, bp: 34, br: 4, by: 20, hz: 14.6 }, 'out'], [8, { by: 22, bp: 36 }], [12, D]]);

const coup = (i0: number, k: number) => (i: number) => (i < i0 || i > i0 + 5 ? 0 : (i & 1 ? 1 : -1) * (i0 + 6 - i) * k);
const A = (o: Partial<Act> & Pick<Act, 'n' | 'pose'>): Act => ({ fps: C.fps, legs: true, gust: 2.4, air: () => 7, ...o });
const AGENOUILLE = A({ n: C.n.agenouille, pose: agenouille }), TATE = A({ n: C.n.tate, pose: tate, apres: AGENOUILLE, depuis: true }), BORDE = A({ n: C.n.borde, pose: borde, apres: AGENOUILLE, depuis: true });
const ENDORT = A({ n: C.n.endort, pose: endort, apres: BORDE, depuis: true }), VEILLE: Act = { n: C.n.veille, fps: 3.2, loop: true, legs: true, gust: 2, pose: veille, apres: ENDORT, depuis: true };
const ACTES: Record<string, Act> = {
  agenouille: AGENOUILLE, tate: TATE, releve: A({ n: C.n.releve, pose: releve, apres: TATE, depuis: true }), borde: BORDE, endort: ENDORT, veille: VEILLE,
  salue: A({ n: C.n.salue, pose: salue, apres: VEILLE, depuis: true }), serre: A({ n: C.n.serre, pose: serre, ring: coup(1, .12), apres: VEILLE, depuis: true }),
};
export function chevetGeantJobs(): Jobs { return Object.fromEntries(Object.entries(ACTES).map(([k, a]) => [`chevet_${k}`, () => bake(a, capOf('n'))])); }
