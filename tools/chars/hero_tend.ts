/**
 * LA LANTERNE QU'ON LUI TEND (src/levels/oubli.corbeau.ts). Devant la porte il lève la main qui la tient d'habitude, et n'y trouve rien. Puis on la lui rapporte, un peu plus haut que ses yeux : le bras part de l'épaule, tout le corps suit, la main s'ouvre.
 */
import { REST, type HeroPose, rig } from './hero';
import { YAW, attendNu, bake, held, seq, type Act, type Extra } from './hero_clips';
import { add, at, dir, type V } from './math';
import type { CMat } from './mesh';
import type { Jobs } from './types';
import { ramp } from '../paint/kit';

/** Le même cuir que ses mains de tous les jours, un peu plus clair : à cette taille, une main ouverte, ce sont trois pixels au bout du bras. `PRES` : tout près de la flamme, il blondit. */
const DOIGT: CMat = { ramp: ramp('3a2030 60343a 8a5040 b87850 dca070'), base: .82, form: .6, pri: 3.2, bias: 2.2 }, PRES: CMat = { ...DOIGT, ramp: ramp('4a2836 98604e d09a70 f4cc98 fff0cc'), base: .95 };
/** Les doigts : de combien ils s'écartent (0 fermés, 1 ouverts), et vers où ils pointent, dans le repère du personnage. */
const doigts = (ouvre: (t: number) => number, vers: (t: number) => V, mat = DOIGT): Extra => ({ apart: false, step: () => {}, mesh: (m, r, t) => {
  const k = ouvre(t); if (k < .08) return; const v = vers(t);
  for (const [a, l] of [[-1, .8], [0, 1.15], [1, .95]] as const) { const d = dir(r.root, [v[0] + .3 * a * k, v[1] - .42 * a * k, v[2] + .62 * a * k]); m.limb(add(r.haR, [d[0] * .7, d[1] * .7, d[2] * .7]), add(r.haR, [d[0] * 2.7 * l * (.5 + .5 * k), d[1] * 2.7 * l * (.5 + .5 * k), d[2] * 2.7 * l * (.5 + .5 * k)]), .58, .42, mat, { seg: 5 }); }
} });
const pas = (n: number, l: [number, number][]) => (t: number) => { const i = t * (n - 1); let k = 0; while (k < l.length - 1 && i > l[k + 1]![0]) k++; const a = l[k]!, b = l[Math.min(k + 1, l.length - 1)]!; return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (i - a[0]) / (b[0] - a[0]))); };

/** Sa main droite monte, vide, là où elle tient la lanterne ; il la regarde, la referme, la rouvre ; elle retombe. De face. */
const H = held('s'), VN = 20;
export const main_vide = (): Act => ({ n: VN, fps: 14, suite: attendNu, avec: () => doigts(pas(VN, [[3, 0], [5, 1], [8, 1], [9.5, .2], [11, 1], [14, 1], [16, 0]]), () => [-.5, .5, .7]), pose: seq(VN, REST, [
  [2, { npitch: 6, hz: 13.9 }], [5, { rx: H.rx, ry: H.ry + 1, rz: H.rz + 1, openR: .95, npitch: 13, nyaw: -20, lean: 5, twist: -6 }, 'out'], [8, { npitch: 17, nyaw: -24, rz: H.rz }], [9.5, { rz: H.rz - 1.2, lean: 6 }], [11, { rz: H.rz + .4 }],
  [14, { npitch: 14, nyaw: -22 }], [17, { rx: -5, ry: 3, rz: 15, openR: .5, npitch: 4, nyaw: -30, lean: 2, twist: 0 }], [VN - 1, REST]]) });

/** Il a levé les yeux vers elle ; la main va la chercher. Elle touche à 'main', et n'en bouge plus : le noir vient pendant ce temps. */
const TN = 24, TOUCHE = 11;
const VERS: Partial<HeroPose> = { hz: 14.9, hy: 1.1, lean: 9, npitch: -20, nyaw: -2, side: -5, twist: 15, rx: -1.4, ry: 13.2, rz: 31.5, openR: 1.05, lx: 5, ly: 2.6, lz: 15.4, openL: .3, frp: 0, fry: 3.2, fly: -3.4, flp: 16, flz: .4 };
export const tend_main = (): Act => ({ n: TN, fps: 14, events: { [TOUCHE]: 'main' }, avec: () => doigts(pas(TN, [[3, 0], [7, 1], [TOUCHE, 1], [TN - 1, .72]]), () => [.05, 1, .28], PRES), pose: seq(TN, { ...REST, npitch: -30, lean: -6, hy: .4, nyaw: 3 }, [
  [2, { hz: 13.5, hy: -.3, lean: -2, npitch: -27, ry: 3.4, rz: 15.4, openR: .5 }], [5, { ...VERS, hz: 14, hy: .3, lean: 4, twist: 7, npitch: -24, rx: -2.6, ry: 9.4, rz: 23.4, fry: 1.6, fly: -1.4, flp: 4 }, 'lin'], [8.6, { ...VERS, ry: 12.4, rz: 31.4 }, 'out'], [TOUCHE, { ...VERS, ry: 13.4 }], [16, { ...VERS, hz: 15.1, rz: 31.9 }], [TN - 1, { ...VERS, rz: 31.7, npitch: -18 }]]) });

export const tendJobs = (): Jobs => ({ main_vide_s: () => bake(main_vide(), 's'), tend_main_w: () => bake(tend_main(), 'w') });
