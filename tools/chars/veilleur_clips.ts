/** LE VEILLEUR : jeu d'acteur. Lent, lourd, liturgique ; puis, une fois, d'une violence totale. */
import { STAND, VPose, VSim, buildVeilleur, vrig } from './veilleur';
import { Mesh } from './mesh';
import { shoot } from './pixel';
import { V, keys, lerp, mul, smooth, TAU, type Ease } from './math';
import type { Baked, Jobs, Shot } from './types';
import type { Frame } from '../../src/core/types';
import { makeSurface } from '../paint/kit';

type Dir = 'e' | 'w' | 's';
const YAW: Record<Dir, number> = { e: 60, w: -60, s: -12 }, FWD: Record<Dir, V> = { e: [1, 0, 0], w: [-1, 0, 0], s: [0, 1, 0] };
interface Act { n: number; fps: number; loop?: boolean; events?: Record<number, string>; stride?: number; move?: number; pose: (t: number) => VPose; ring?: (i: number) => number; water?: boolean; gust?: number; lead?: number;
  /** souffle vers l'arrière, par image : le linceul suit le geste au lieu de retomber devant */
  air?: (i: number) => number; grip?: number }

function bake(a: Act, d: Dir): Baked {
  const yaw = YAW[d], T = a.n / a.fps, HZ = 240, f = FWD[d], mv = a.move ?? 0, still = { grip: a.grip, gust: a.gust ?? 5, period: a.loop ? T : 4, wind: [0, 0, 0] as V, ground: [0, 0, 0] as V };
  const sim = new VSim(a.pose(0), yaw, { ...still }), run = (s: number, pose: (k: number) => VPose) => { const k = Math.round(s * HZ); for (let i = 0; i < k; i++) sim.step(pose(i / k), yaw, 1 / HZ); };
  Object.assign(sim.env, { wind: mul(f, -(mv || 26) * .7), ground: mul(f, -(mv || 26)) });
  if (!mv) { run(a.lead ?? 1, () => a.pose(0)); Object.assign(sim.env, still); }
  if (a.loop) { sim.t = 0; for (let c = 0; c < Math.max(2, Math.ceil(2.2 / T)); c++) run(T, k => a.pose(k)); } else run(1.4, () => a.pose(0));
  const shots: Shot[] = [], N = a.loop ? a.n : Math.max(1, a.n - 1);
  for (let i = 0; i < a.n; i++) {
    if (a.air) sim.env.wind = mul(f, -a.air(i));
    const p = a.pose(i / N), r = vrig(p, yaw), m = new Mesh(), b = buildVeilleur(m, r, sim, p, a.ring?.(i) ?? 0);
    shots.push({ frame: shoot(m, { w: 210, h: 150, ax: 105, ay: 116, ss: 4, crumb: 30, water: a.water }), bell: [b.o[0], b.o[1] * .5, b.o[2]] });
    if (i < a.n - 1) run(1 / a.fps, k => a.pose(lerp(i / N, (i + 1) / N, k)));
  }
  return { fps: a.fps, loop: !!a.loop, shots, events: a.events, stride: a.stride };
}

type K = [number, Partial<VPose>, Ease?][];
const seq = (n: number, base: VPose, list: K) => { const k = keys<VPose>(base, [[0, {}], ...list]); return (t: number) => k(t * (n - 1)); };
const P = (o: Partial<VPose>, b: VPose = STAND): VPose => ({ ...b, ...o });
const wave = (t: number, ph = 0, k = 1) => Math.sin(TAU * (k * t + ph));

/** Un pas pesant : le corps TOMBE sur la jambe (vite), puis se hisse (lentement). */
export const STRIDE = 44;
const fall = (u: number) => { u = ((u % 1) + 1) % 1; return u < .2 ? smooth(0, .2, u) : 1 - smooth(.2, 1, u); };
function foot(s: number, A: number, lift: number) {
  s = ((s % 1) + 1) % 1; const ST = .64;
  if (s < ST) { const k = s / ST; return { y: lerp(A, -A, k), z: k > .78 ? (k - .78) * 7 : 0, p: k < .1 ? lerp(-12, 0, k / .1) : k > .66 ? lerp(0, 28, (k - .66) / .34) : 0 }; }
  const k = (s - ST) / (1 - ST), e = smooth(0, 1, k); return { y: lerp(-A, A, e), z: 1.54 * (1 - k) + Math.sin(k * Math.PI) * lift, p: lerp(28, -12, e) };
}
function gait(t: number, b: VPose, stride: number, o: { drop?: number; lift?: number; swing?: number } = {}): VPose {
  const A = stride * .32, R = foot(t, A, o.lift ?? 4.5), L = foot(t + .5, A, o.lift ?? 4.5), c = Math.cos(TAU * t), lag = Math.cos(TAU * (t - .09)), d = fall(t * 2), D = o.drop ?? 2.8, sw = o.swing ?? 5;
  return { ...b, hz: b.hz + .8 - D * d, hx: -2.3 * Math.sin(TAU * (t - .02)), hroll: 3.2 * Math.sin(TAU * t), hyaw: -7 * c, twist: 10 * lag, side: -3.5 * Math.sin(TAU * (t - .06)), lean: b.lean + 3.4 * fall(t * 2 - .08),
    bp: b.bp + 5 * fall(t * 2 - .14), br: b.br + 4 * Math.sin(TAU * (t - .14)), fry: R.y, frz: R.z, frp: R.p, flx: 5.2, fly: L.y, flz: L.z, flp: L.p,
    ry: b.ry - sw * lag, rz: b.rz - 1.4 * fall(t * 2 - .16), ly: b.ly + sw * lag, lz: b.lz - 1.4 * fall(t * 2 - .16), rb: b.rb + 6 * Math.sin(TAU * (t - .2)), lb: b.lb - 6 * Math.sin(TAU * (t - .2)) };
}
/** profondeur du gué */
const WADE = 20;
/** Priant de tombeau : à genoux, mains au sol, la cloche basse. */
const PRAY = P({ hz: 14, hy: -4, hpitch: 14, lean: 40, bp: 30, rx: -13, ry: 20, rz: 7, lx: 12, ly: 17, lz: 7, rc: .25, lc: .3, rb: -55, lb: -55, frx: -6, fry: -17, frz: 1.5, frp: 62, flx: 6, fly: -18, flz: 1.5, flp: 62, elb: .7 });
const LUNGE: Partial<VPose> = { hz: 14, hy: 2, hpitch: 36, lean: 46, bz: -12.5, side: 0, twist: 0, hyaw: 0, hroll: 0, bp: 0, br: 0, up: 0, rx: -17, ry: 31, rz: 6, lx: 17, ly: 33, lz: 6, rc: .1, lc: .1, rb: -70, lb: -70, frx: -7, fry: 13, frz: 0, frp: 0, flx: 7, fly: -17, flz: 1.5, flp: 60, elb: 1 };
const RUSH = P({ hz: 29, hpitch: 12, lean: 34, bp: 32, rx: -12, ry: 37, rz: 39, lx: 12, ly: 34, lz: 35, rc: .12, lc: .12, rb: -28, lb: -28, elb: .7 });

const wake = seq(34, PRAY, [[3, { bp: 27, rc: .5 }], [4, { bp: 31 }, 'in'], [8, { bp: 14, up: 1.5, lean: 34 }, 'out'], [10, { bp: 16 }], [13, { by: 24, br: 9 }], [16, { by: 24, br: 11 }], [18, { by: 0, br: 0, lean: 44, hy: -1, rz: 6, ry: 22, lz: 6, ly: 21 }],
  [23, { hz: 17, hpitch: 10, lean: 42, fry: 9, frz: 0, frp: 0, bp: 22 }, 'out'], [25, { hz: 16.4 }, 'in'], [31, { ...STAND, hz: 31, lean: 28, bp: 18, fly: -4 }], [33, STAND]]);
const listen = (t: number): VPose => { // la cloche s'incline comme une oreille, se fige, puis change de côté
  const k = keys<VPose>(P({ bp: 6 }), [[0, {}], [5, { by: 30, br: 22, bp: 2, lean: 14, twist: 8, rz: 33, ry: 24, rc: .1, rb: -18 }, 'back'], [11, { by: 31, br: 23 }], [14, { by: -28, br: -20, twist: -9, rz: 30 }], [21, { by: -29, br: -21 }], [25, { ...P({ bp: 6 }) }]]); return k(t * 25);
};
const search = (t: number): VPose => { const s = wave(t), c = Math.cos(TAU * t); return P({ hz: 30.5 + .6 * wave(t, 0, 2), lean: 30, twist: 17 * s, side: 4 * s, by: 26 * wave(t, -.06), bp: 20 + 5 * wave(t, .1, 2), br: 7 * c, rx: -10 + 9 * s, ry: 29 + 3 * c, rz: 25 + 3.5 * c, lx: 10 + 9 * s, ly: 28 - 3 * c, lz: 25 - 3.5 * c, rc: .1 + .12 * wave(t, 0, 4), lc: .1 + .12 * wave(t, .5, 4), rb: -30, lb: -30, elb: .8, fry: 6, fly: -7 }); };
const grope = (t: number): VPose => { const s = wave(t, .1), g = gait(t, P({ hz: 31, lean: 28 }), 30, { drop: 2, lift: 3 }); return { ...g, by: 20 * s, bp: 18, rx: -10 + 7 * s, ry: 29, rz: 27 + 3 * Math.cos(TAU * t), lx: 10 + 7 * s, ly: 28, lz: 27 - 3 * Math.cos(TAU * t), rc: .15, lc: .15, rb: -30, lb: -30, elb: .8 }; };
const slam = seq(32, P({ hz: 31, lean: 22 }), [
  [5, { hz: 35, hy: -4, hpitch: -4, lean: -12, bp: -44, up: 5, rx: -27, ry: -2, rz: 84, lx: 20, ly: 8, lz: 90, rc: 0, lc: 0, rb: -20, lb: -20, elb: 1, fry: 5, fly: -8 }, 'out'], [8, { hz: 35.6, lean: -15, bp: -54, up: 6, rz: 87, lz: 93 }],
  [10, { ...LUNGE }, 'in'], [11, { hz: 15.8, bp: -3 }, 'out'], [12, { hz: 13.8, bp: 0 }, 'in'], [14, { by: 14, hz: 13.3 }], [16, { by: -10 }], [18, { by: 0, hz: 13.6 }], [22, { hz: 14 }],
  [27, { hz: 21, hpitch: 18, lean: 42, bz: 0, bp: 20, rx: -15, ry: 24, rz: 12, lx: 15, ly: 25, lz: 12, rb: -20, lb: -20, flp: 30, fry: 8, fly: -10 }], [31, STAND]]);
const bow = seq(24, STAND, [[3, { bp: 5 }], [9, { lean: 31, bp: 40, rx: -4, ry: 19, rz: 45, rb: 30, rc: .3, elb: .6, lz: 19 }], [16, { lean: 31.6, bp: 41.5 }], [23, STAND]]);
const alert = seq(16, P({ lean: 22 }), [[2, { hz: 30.6, bp: 16 }], [4, { hz: 35, lean: 4, bp: -9, up: 5, rx: -21, ry: 13, rz: 31, lx: 21, ly: 11, lz: 31, rc: 0, lc: 0, elb: 1 }, 'back'], [15, { hz: 34.4, lean: 7, bp: -4, up: 3.6 }]]);

/** Miroir : l'abattage n'est beau que vu du côté où le linceul se couche bien ; on retourne cette prise. */
function mirror(b: Baked): Baked {
  const flip = (f: Frame): Frame => { const { w, h } = f.surface.albedo, s = makeSurface(w, h); for (const c of ['albedo', 'geo', 'mat'] as const) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = (y * w + w - 1 - x) * 4; for (let k = 0; k < 4; k++) s[c].data[i + k] = f.surface[c].data[o + k]!; if (c === 'geo' && s.geo.data[i + 3]) s.geo.data[i] = 256 - s.geo.data[i]!; } return { surface: s, ax: w - 1 - f.ax, ay: f.ay }; };
  const pt = (v?: V): V | undefined => v && [-v[0], v[1], v[2]]; return { ...b, shots: b.shots.map(s => ({ frame: flip(s.frame), bell: pt(s.bell) })) };
}

const ACTS: Record<string, { dirs?: Dir[]; act: (d: Dir) => Act }> = {
  idle: { dirs: ['e', 'w', 's'], act: () => ({ n: 16, fps: 6, loop: true, pose: t => P({ hz: 33 + .5 * wave(t), lean: 18 - 1.2 * wave(t), bp: 9 + 1.6 * wave(t, -.12), br: 1.2 * wave(t, .2), rz: 25 + .6 * wave(t, -.1), lz: 22 + .6 * wave(t, -.1), rc: .35 + .06 * wave(t, .3) }) }) },
  sleep: { act: () => ({ n: 12, fps: 4, loop: true, gust: 2, pose: t => P({ lean: 40 - 1 * wave(t), hz: 14 + .35 * wave(t), bp: 30 + 1.3 * wave(t, -.1) }, PRAY) }) },
  wake: { act: () => ({ n: 34, fps: 10, events: { 4: 'stir', 8: 'toll', 25: 'step', 31: 'step' }, air: i => (i > 16 ? 34 : 6), pose: wake }) },
  walk: { dirs: ['e', 'w', 's'], act: () => ({ n: 16, fps: 10, loop: true, stride: STRIDE, move: 27, events: { 1: 'step', 9: 'step' }, pose: t => gait(t, STAND, STRIDE) }) },
  listen: { act: () => ({ n: 25, fps: 8, loop: true, pose: listen }) },
  search: { act: () => ({ n: 24, fps: 8, loop: true, pose: search }) },
  grope: { act: () => ({ n: 16, fps: 8, loop: true, stride: 30, move: 15, events: { 1: 'step', 9: 'step' }, pose: grope }) },
  alert: { dirs: ['e', 'w', 's'], act: () => ({ n: 16, fps: 15, events: { 4: 'toll' }, ring: i => (i < 4 ? 0 : (i & 1 ? 1 : -1) * (i < 9 ? 1.3 : i < 13 ? .8 : .4)), pose: alert }) },
  charge: { act: () => ({ n: 12, fps: 15, loop: true, stride: 62, move: 78, events: { 0: 'step', 6: 'step' }, pose: t => gait(t, RUSH, 62, { drop: 3.4, lift: 7, swing: 4 }) }) },
  slam: { dirs: ['e', 'w', 's'], act: () => ({ n: 32, fps: 20, events: { 8: 'swing', 10: 'impact', 14: 'snuffed' }, ring: i => (i < 10 || i > 14 ? 0 : (i & 1 ? 1 : -1) * (14.5 - i) * .3), air: i => (i < 5 ? 10 : i < 9 ? 30 : i < 15 ? 130 : i < 22 ? 24 : 40), grip: .12, pose: slam }) },
  bow: { dirs: ['e', 'w', 's'], act: () => ({ n: 24, fps: 9, events: { 9: 'bow' }, air: () => 10, pose: bow }) },
  wade: { act: () => ({ n: 16, fps: 9, loop: true, stride: 34, move: 19, water: true, events: { 1: 'splash', 9: 'splash' }, pose: t => { const g = gait(t, P({ hz: 13, rx: -17, ry: 22, rz: 9, lx: 17, ly: 19, lz: 9, lean: 20 }), 34, { drop: 1.8, lift: 4, swing: 4 }); return { ...g, frz: g.frz - WADE, flz: g.flz - WADE }; } }) },
};

export function veilleurJobs(): Jobs {
  const out: Jobs = {}; for (const [name, { dirs, act }] of Object.entries(ACTS)) for (const d of dirs ?? (['e', 'w'] as Dir[])) out[`${name}_${d}`] = name === 'slam' && d === 'w' ? () => mirror(bake(act('e'), 'e')) : () => bake(act(d), d);
  // demi-tour : il passe par la face, on voit la bouche de la cloche tourner
  for (const d of ['e', 'w'] as const) { const g = d === 'e' ? 1 : -1; out[`turn_${d}`] = () => bake({ n: 14, fps: 11, events: { 6: 'step', 11: 'step' }, pose: seq(14, P({ ryaw: -120 * g }), [[3, { by: 26 * g, frz: 0 }], [5, { ryaw: -80 * g, frz: 3, fry: 5 }], [7, { ryaw: -50 * g, frz: 0, hz: 31 }], [9, { ryaw: -20 * g, flz: 3, hz: 32.5, by: 12 * g }], [11, { ryaw: 0, flz: 0, hz: 31.4 }], [13, STAND]]) }, d); }
  return out;
}
