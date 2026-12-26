/**
 * AU CHEVET (épisode 5). De dos, tout près du lit : la génuflexion de partout, puis le bras gauche part de l'épaule et monte jusqu'à une main qui l'attend plus haut, sur sa gauche.
 * Le buste suit et la capuche se lève : même tout petit, on voit vers qui il se tourne. La droite garde la lanterne.
 */
import { ACTS, attend, bake, seq, withL, type Act, type Dir } from './hero_clips';
import { REST, type HeroPose } from './hero';
import type { Jobs } from './types';

const GENOU = ACTS.kneel!.act('n'), RELEVE = ACTS.rise!.act('n'), AU_SOL = GENOU.pose(1, 'n');
/** Le bras tendu : la main 31 px au-dessus de ses pieds, 11 px à sa gauche. */
const TENDU: Partial<HeroPose> = { hx: 1.6, hz: 8.8, hy: 1.4, lean: 17, side: -11, twist: 16, npitch: -11, nyaw: 24, lx: 15.4, ly: 13.6, lz: 22.6, openL: .95 };
const image = (a: Act, i: number) => a.pose(Math.min(1, i / (a.n - 1)), 'n');
/** Le genou touche à 0,5 s, le bras est déjà en route ; la main se pose à 1,1 s. Ensuite la cape finit de tomber. */
const N = 26, bras = seq(N, AU_SOL, [[4, AU_SOL], [9, { ...TENDU, lx: 11, ly: 10.4, lz: 17.4, npitch: -4, lean: 13, hz: 7.8 }, 'in'], [12, { ...TENDU, lz: 24.4 }, 'out'], [13, TENDU], [16, { ...TENDU, npitch: -9 }], [25, { ...TENDU, npitch: -9 }]]);
const VERS = ['hx', 'hz', 'hy', 'lean', 'side', 'twist', 'npitch', 'nyaw', 'lx', 'ly', 'lz', 'openL'] as const;
const mele = (a: HeroPose, b: HeroPose): HeroPose => { const out = { ...a }; for (const k of VERS) out[k] = a[k] + b[k] - AU_SOL[k]; return out; };
const TENU: HeroPose = mele(AU_SOL, { ...AU_SOL, ...TENDU, npitch: -9 });
/** Tant qu'il tient, son corps ne bouge pas d'un pixel, l'autre main est dedans : seul un peu d'air passe dans l'écharpe. */
const tient = (_: Dir): Act => ({ n: 20, fps: 7, loop: true, tient: 'gauche', pose: () => TENU });
const tend = (_: Dir): Act => ({ n: N, fps: 12, events: { 6: 'knee', 13: 'main' }, tient: 'gauche', suite: tient, pose: t => mele(image(GENOU, t * (N - 1)), bras(t)) });
/** La main se retire d'abord, et il se relève après. */
const R = 18, retire = seq(R, { ...AU_SOL, ...TENDU }, [[2, { ...TENDU, lx: 11, ly: 11, lz: 18, npitch: 2 }, 'in'], [5, AU_SOL, 'out']]);
const lache = (_: Dir): Act => ({ n: R, fps: 12, apres: tient, suite: () => attend(REST), tient: 'gauche', pose: t => { const i = t * (R - 1); return mele(image(RELEVE, Math.max(0, i - 4)), retire(t)); } });

export const chevetJobs = (): Jobs => Object.fromEntries(Object.entries({ chevet: tend, chevet_tient: tient, chevet_fin: lache }).flatMap(([k, a]) => [[`${k}_n`, () => bake(a('n'), 'n')], [`${k}_l_n`, () => bake(withL(a)('n'), 'n')]]));
