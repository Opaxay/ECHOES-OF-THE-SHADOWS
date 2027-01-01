/**
 * IL CHERCHE SUR NOTRE TÊTE, ET N'Y TROUVE RIEN. Le doigt qui touchait la petite cloche (gardiens_prise.ts) monte cette fois là où l'un des leurs en aurait une : il touche, il retouche, et sa propre cloche se penche, le temps de comprendre.
 * Vers l'ouest, c'est le miroir. Distances et instants : TETE_NUE, src/art/prise.ts.
 */
import { TETE_NUE as T } from '../../src/art/prise';
import { POIGNET, index, point, type Doigt } from './gardiens_prise';
import { add, keys, lerp, smooth, type V } from './math';
import type { Jobs } from './types';
import type { VPose } from './veilleur';
import { P, bake, capOf, envers, seq, type Act } from './veilleur_clips';

const TETE = point(T.ecart + .5, -T.y, T.z - 1), ouest = (cap: number) => Math.cos(cap) < 0;
/** il descend dessus, se pose, remonte d'un rien, cherche à côté, et reste là, le doigt en l'air */
const doigt = keys<Doigt & { cote: number }>({ loin: 26, haut: 12, pli: 1, cote: 0 }, [[0, {}], [5, {}], [10, { loin: 9, haut: 12, pli: .3 }], [14, { loin: 3, haut: 8, pli: .15 }], [18, { loin: 0, haut: 0, pli: 0 }, 'in'], [19.4, { haut: -.4 }], [22, { loin: 1, haut: 5.4, cote: 2.4, pli: .12 }, 'out'], [26, { loin: -3.4, haut: 0, cote: 2.4, pli: 0 }, 'in'], [27.4, { haut: -.4 }], [31, { loin: 2, haut: 6, cote: 0, pli: .2 }, 'out'], [41, { loin: 4.4, haut: 8, pli: .36 }]]);
const bout = (i: number): V => { const d = doigt(i); return [TETE[0] + d.loin * .18 + d.cote, TETE[1] - d.loin * .84, TETE[2] + d.haut]; };
const corps = seq(T.n, P({}), [
  [5, { hz: 31, hy: -1, hpitch: 6, lean: 28, bp: 18, rx: -13, ry: 12, rz: 27, rc: .5, elb: .3 }], [10, { lean: 36, bp: 8, by: 8, br: 4, elb: .12 }], [18, { hz: 29, lean: 43, bp: 8, by: 11, br: 6, twist: -9 }, 'io'], [22, { lean: 41.5, bp: 6 }], [26, { lean: 45, hz: 28.4, bp: 11 }, 'io'],
  // rien : sa cloche bascule sur le côté, lentement, et il se redresse
  [33, { lean: 37, hz: 30, bp: 4, br: 20, by: 20, twist: -6 }], [41, { lean: 31, hz: 31.4, bp: 2, br: 23, by: 22, twist: -3 }]]);
const pose = (t: number, cap: number): VPose => { const i = t * (T.n - 1), p = corps(t), k = smooth(2, 8, i), q = add(bout(i), POIGNET), m = (a: number, c: number) => lerp(a, c, k), r: VPose = { ...p, lx: m(p.lx, q[0]), ly: m(p.ly, q[1]), lz: m(p.lz, q[2]), lc: m(p.lc, .95), lb: m(p.lb, -30) }; return ouest(cap) ? envers(r) : r; };
const ACT: Act = { n: T.n, fps: T.fps, events: { 6: 'souffle', 18: 'contact', 26: 'contact', 33: 'compris' }, air: () => 9, pose };
export function teteJobs(): Jobs { const out: Jobs = {}; for (const d of ['e', 'w'] as const) { const cap = capOf(d); out[`effleure_tete_${d}`] = () => bake({ ...ACT, plus: (m, r, t) => index(m, r, t * (T.n - 1), cap, bout, i => doigt(i).pli, 90) }, cap); } return out; }
