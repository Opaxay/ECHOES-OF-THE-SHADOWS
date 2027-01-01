/**
 * SA MAIN EST PRISE DESSOUS. Il touchait à la petite cloche, une grande main se referme sur elle et sur la sienne. De dos, au bord du petit lit, le géant à sa gauche.
 * Part de l'image où `pick_haut` touche (0,64 s) ; les instants sont ceux du géant (src/art/lit.ts) : il serre, il tire, il tire encore, il lâche.
 */
import { MAIN } from '../../src/art/lit';
import { REST, type HeroPose } from './hero';
import { GESTES, LEGER, attendNu, bake, seq, type Act } from './hero_clips';
import type { Jobs } from './types';

const G = MAIN.retient, FPS = 15, N = 32, i = (s: number) => s * FPS;
/** sa main gauche, là où le géant la tient : rien de ce que fait son corps ne l'en arrache ; la droite vient tenir son propre poignet */
const PRISE: Partial<HeroPose> = { lx: 8.6, ly: 13.4, lz: 29.5 }, TIREE: Partial<HeroPose> = { lx: 10.6, ly: 14.6, lz: 32 }, POIGNET: Partial<HeroPose> = { rx: 4.6, ry: 10.6, rz: 27.5 };
/** il s'arc-boute, un pied contre le lit, tout son poids en arrière */
const ARC: Partial<HeroPose> = { hx: -1.4, hy: -4.6, hz: 11.6, hpitch: -6, lean: -13, side: -5, twist: 8, npitch: 4, nyaw: 16, frx: -2.6, fry: 5.4, frp: -8, flx: 2.6, fly: -2.2 };
/** il est soulevé vers lui, sur la pointe des pieds */
const LEVE: Partial<HeroPose> = { hx: 2.2, hy: 2.4, hz: 15.8, hpitch: 4, lean: 13, side: 9, twist: -10, npitch: -20, nyaw: 26, frx: -2.1, fry: -1.4, frp: 32, frz: .8, flx: 2.4, fly: 1.4, flp: 20, flz: .4 };
const main_prise = (): Act => ({ n: N, fps: FPS, drape: REST, /** la cape garde l'élan de ses bras : elle se pose une seconde et demie, puis les neuf premières images de `pick_haut` */ apres: () => { const a = GESTES.pick_haut!(); return { ...a, n: 29, pose: (t, d) => a.pose(Math.max(0, t * 29 - 20) / (a.n - 1), d) }; }, suite: attendNu, pose: seq(N, { ...REST, ...LEGER, lean: 4.4, npitch: -7 }, [
  [i(G.serre), { ...PRISE, hz: 13.2, lean: 1, npitch: -16, nyaw: 18, rx: -8, ry: 7, rz: 27 }, 'out'], [i(G.tire), { ...TIREE, ...LEVE, rx: -8.6, ry: 5, rz: 25 }, 'out'],
  [i(.6), { ...PRISE, ...ARC, ...POIGNET }, 'out'], [i(.72), { hx: -.6, lean: -11.4 }], [i(.84), { hx: -1.8, lean: -14 }],
  [i(G.encore + .12), { ...TIREE, ...LEVE, ...POIGNET, rz: 29.6, ry: 11.6, hz: 15, lean: 10, lx: 11, lz: 32.6 }, 'out'], [i(1.3), { ...PRISE, ...ARC, ...POIGNET, hz: 11, lean: -16, hy: -5.2 }, 'out'], [i(1.4), { hx: -.4 }], [i(G.lache), { hx: -1.6, lean: -17, hz: 10.8 }],
  // elle vient d'un coup, et lui avec
  [i(G.lache + .14), { hx: -.6, hy: -4.8, hz: 11.8, lean: -12, hpitch: -4, side: 0, twist: 0, lx: 5.4, ly: 6.4, lz: 27, rx: -6.6, ry: 5, rz: 25, npitch: -6, nyaw: 8, fry: 3.4, frp: -14, frz: 1, fly: -5 }, 'out'],
  [i(G.lache + .36), { hx: 0, hy: -1.4, hz: 12.4, hpitch: 0, lean: 9, lx: 2, ly: 5.2, lz: 19, rx: -.6, ry: 6.2, rz: 19.4, npitch: 14, nyaw: 4, fry: .4, frp: 0, frz: 0, fly: -1.6 }], [N - 1, { hz: 13.4, hy: -.3, lean: 6, lz: 18.4, rz: 18.8, npitch: 8, nyaw: 8, fly: -.6 }]]) });
export const mainPriseJobs = (): Jobs => ({ main_prise_n: () => bake(main_prise(), 'n') });
