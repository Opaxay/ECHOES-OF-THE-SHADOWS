/**
 * EN HAUT D'UNE ÉCHELLE, IL PASSE PAR UNE OUVERTURE DU MUR. Il prend le rebord à deux mains, se hisse, y pose un pied, passe l'autre jambe, puis se laisse descendre derrière, sans lâcher avant la fin.
 * Tout se peint dans un seul repère : il ne bouge pas, c'est le corps qui monte dans l'image. Le mur est là pendant la cuisson : ce qui est passé derrière n'est pas peint, et la cape se couche sur le rebord avant de le suivre.
 * Le jeu n'a qu'à le tenir à `REBORD` px sous l'ouverture (src/world/passage.ts).
 */
import { ACTS, bake, type Act } from './hero_clips';
import { REST, type HeroPose } from './hero';
import { REBORD } from '../../src/world/passage';
import { keys, type Ease } from './math';
import type { Suivi } from './hero_portee';
import type { Jobs } from './types';

const N = 38, H = REBORD, pose0 = ACTS.climb!.act('n').pose(0, 'n'), SUR = H + 1;
const K: [number, Partial<HeroPose>, Ease?][] = [[0, {}],
  // une main, puis l'autre ; il se ramasse
  [2, { rx: -5.6, ry: 6.4, rz: SUR + 1.6, openR: .95 }], [3, { rx: -5.6, ry: 7, rz: SUR }, 'in'], [4, { lx: 5.6, ly: 6.4, lz: SUR + 1.6, openL: .95 }], [5, { lx: 5.6, ly: 7, lz: SUR, hz: 13.6, npitch: -14, hroll: 0, twist: 0, hx: 0, nyaw: 0 }, 'in'], [7, { hz: 12.4, lean: 1, frp: 14, flp: 14, frz: 3, flz: 3 }],
  // il tire, puis pousse : le ventre au rebord
  [11, { hz: H - 1.5, hy: 0, lean: 16, npitch: -6, frz: 6, flz: 4, fry: 2.4, fly: 1.6, frp: 30, flp: 34 }, 'out'], [13, { hz: H + 2, hy: .6, lean: 26, npitch: 0, frz: 8, flz: 6, frp: 40, flp: 40 }],
  // un genou sort de côté, la botte se pose sur le rebord, le corps se penche de l'autre côté
  [16, { hz: H + 4, hx: 1.6, hy: 1.6, lean: 22, side: 14, hroll: -12, frx: -9.4, frz: H - 5, fry: 2, frp: 24, flz: 7, fly: .4 }], [18, { hz: H + 5, side: 12, frx: -9.8, frz: H + .3, fry: 6.4, frp: 0, flp: 46 }, 'out'], [19, {}, 'hold'],
  [22, { hz: H + 8.6, hx: -3, hy: 6.4, lean: 18, side: -8, hroll: 8, flz: H - 8, fly: 1, flp: 50, ry: 7.4, ly: 7.4 }],
  // l'autre jambe passe par-dessus
  [24, { hz: H + 8.8, hx: -2, hy: 9, lean: 15, side: -10, flx: 7.4, flz: H + 5, fly: 7, flp: 26 }], [26, { hz: H + 5.6, hx: 0, hy: 14.4, lean: 17, side: -3, hroll: 0, flx: 3, flz: H - 7, fly: 17, flp: 0, npitch: 6 }],
  // il descend derrière, les mains restent les dernières ; la cape glisse sur la pierre et le suit
  [28, { hz: H - 1, hy: 19.6, lean: 21, side: 0, frx: -3, frz: 12, fry: 18, frp: 14, flz: 4, npitch: 12 }, 'in'], [30, { hz: H - 11, hy: 21, lean: 14, fry: 20, fly: 19, frz: 0, flz: -6, ry: 9.4, ly: 9.4 }, 'lin'], [32, { hz: H - 21, rz: 10, lz: 9, ry: 12, ly: 12, frz: -14, flz: -18 }, 'lin'], [37, { hz: H - 48, rz: -16, lz: -16, frz: -44, flz: -44 }, 'lin']];
export const franchit = (): Act => ({ n: N, fps: 16, events: { 5: 'rebord', 13: 'hisse', 18: 'botte', 30: 'derriere' }, mur: { y: 4, e: 6, z: H }, apres: () => ACTS.climb!.act('n'), pose: (() => { const k = keys<HeroPose>({ ...REST, ...pose0 }, K); return (t: number) => k(t * (N - 1)); })() });
/** Avec sa petite cloche : à la sangle, et relevée le temps de passer la pierre. */
const passe = keys<{ l: number }>({ l: 0 }, [[17, {}], [23, { l: 6 }], [26, { l: 9 }], [28, { l: 11 }], [31, { l: 5 }]]);
export const FRANCHIT_B: Suivi = { k: () => 1, l: t => passe(t * (N - 1)).l };
export const trappeJobs = (): Jobs => ({ franchit_n: () => bake(franchit(), 'n') });
