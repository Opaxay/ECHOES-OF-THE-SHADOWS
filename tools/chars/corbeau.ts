/** LE CORBEAU : douze pixels, mais un vrai oiseau. Volume 3D pour le vol, oeil et butin posés au pixel près. */
import { hex, ramp } from '../paint/kit';
import { Bone, ROOT, V, add, at, child, deg, dir, dot, keys, lerp, norm, TAU, type Ease } from './math';
import { CMat, Mesh } from './mesh';
import { KD, shoot, type Stamp } from './pixel';
import type { Baked, Jobs, Shot } from './types';

const PLUME = ramp('0a0a16 14152a 232846 3a4670 6078a4'), BEC = ramp('12101c 2c2a38 5a5660 8c8684');
const M: Record<string, CMat> = {
  corps: { ramp: PLUME, base: .42, form: 1.2 }, tete: { ramp: PLUME, base: .5, form: 1.2 },
  aile: { ramp: PLUME, base: .55, form: 1, tex: (_u, v) => (Math.sin(v * 2.6 + 1) > .4 ? -.22 : .1), bias: .2 },
  // rémiges écartées au bout, comme des doigts
  voile: { ramp: PLUME, base: .5, form: .9, cut: (u, v) => u > .62 && v > .35 && Math.sin(u * 46) > .25 - (u - .62) * 2.2, tex: (u, v) => (v < .28 ? .32 : v > .7 ? -.2 : 0) + (Math.sin(u * 30) > .5 && v > .28 ? -.14 : 0), pri: 1.6 },
  queue: { ramp: PLUME, base: .34 }, bec: { ramp: BEC, base: .62, pri: 1.9 }, patte: { ramp: BEC, base: .62, pri: 1.6, noLine: true },
};
interface BPose { z: number; y: number; pitch: number; hy: number; hz: number; hyaw: number; hpitch: number; hroll: number; open: number; spread: number; flap: number; sweep: number; leg: number; legb: number; tail: number; fan: number; blink: number; ryaw: number }
const PERCH: BPose = { z: 5.2, y: 0, pitch: -26, hy: 3.3, hz: 2.7, hyaw: 0, hpitch: 4, hroll: 0, open: 0, spread: 0, flap: 0, sweep: 0, leg: 1, legb: 0, tail: 16, fan: 0, blink: 0, ryaw: 0 };
const FLY: BPose = { ...PERCH, z: 0, pitch: 2, hy: 4.4, hz: 1, hpitch: 4, spread: 1, leg: 0, tail: 0, fan: .5 };

function bird(p: BPose, yaw: number, item: boolean): Shot {
  const m = new Mesh(), root = child(ROOT, [0, 0, 0], (yaw + p.ryaw) * deg), b = child(root, [0, p.y, p.z], 0, p.pitch * deg), hB: Bone = { ...child(root, [0, 0, 0], p.hyaw * deg, p.hpitch * deg, p.hroll * deg), o: at(b, [0, p.hy, p.hz]) };
  m.ell(b, [0, 0, 0], [2.15, 3.7, 2.2], M.corps!); m.limb(at(b, [0, 1.6, .8]), hB.o, 2, 1.55, M.corps!); m.ell(hB, [0, .1, .2], [1.7, 1.95, 1.65], M.tete!);
  // bec fort et busqué ; il s'entrouvre pour croasser
  const tip = at(hB, [0, 4.7, -.35]); m.limb(at(hB, [0, 1.3, .15]), tip, .66, .3, M.bec!, { seg: 7 }); if (p.open > .02) m.limb(at(hB, [0, 1.3, -.5]), at(hB, [0, 4.1, -.8 - p.open * 2.5]), .55, .35, M.bec!, { seg: 7 });
  const t = child(b, [0, -2.8, .3], 0, p.tail * deg), W = 1.1 + p.fan * 1.4; m.grid([0, 1, 2].map(i => [-1, 0, 1].map(j => at(t, [j * lerp(.9, W, i / 2), -i * 2.3, -.1 * Math.abs(j)]))), M.queue!, (i, j) => [j, i, 0]);
  for (const s of [-1, 1]) {
    if (p.spread < .5) m.ell(b, [s * 1.55, -1.3, .45], [.95, 4.3, 1.75], M.aile!); else {
      // aile battante : le bras commande, la main suit avec retard
      const SP = 10.5, rows: V[][] = []; for (let i = 0; i <= 10; i++) { const u = i / 10, a = (p.flap * (1 - .25 * u) + p.sweep * u * u) * deg, x = SP * (u - .1 * u * u), ch = 4.6 * (1 - .42 * u) + .6 * Math.sin(u * 3), back = -3.6 * u * u + 1.7 * Math.sin(u * Math.PI); const e: V = [s * (1.2 + x * Math.cos(a)), 1.7 + back, 1 + x * Math.sin(a)]; rows.push([0, .33, .66, 1].map(v => at(b, [e[0], e[1] - v * ch, e[2] - v * .5 + .5 * Math.sin(v * Math.PI)]))); }
      m.grid(rows, M.voile!, (i, j) => [i / 10, j / 3, 0]);
    }
    if (p.leg > .05) { const h = at(b, [s * .95, -.2, -1.7]), f: V = add(root.o, dir(root, [s * 1.05, p.y - .2 + p.legb - s * 1.3, 0])), g: V = [f[0], f[1], Math.max(0, h[2] - 3.4 * p.leg) * (p.z > 5.8 || p.leg < 1 ? 1 : 0)]; m.limb(h, g, .42, .42, M.patte!, { seg: 6 }); m.limb(g, add(g, dir(root, [0, 1.1, 0])), .4, .35, M.patte!, { seg: 6 }); }
  }
  // l'oeil ne se voit que s'il nous fait face
  const stamps: Stamp[] = [], VIEW = norm([0, 1, KD]);
  for (const s of [-1, 1]) { const n = dir(hB, norm([s, .55, .3])); if (dot(n, VIEW) > .3 && p.blink < .5) stamps.push({ rows: ['e'], key: { e: { c: hex('f2dca4') } }, at: at(hB, [s * 1.15, 1.05, .75]), ax: 0, ay: 0, bias: 4 }); }
  const beak = add(tip, dir(hB, [0, -.6, -.3])); if (item) stamps.push({ rows: ['.d.', 'dHb', 'dBb', '.d.'], key: { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } }, at: beak, ax: 1, ay: 0, bias: 3 });
  return { frame: shoot(m, { w: 44, h: 40, ax: 22, ay: 27, ss: 8, stamps, cover: .4 }), hand: [beak[0], beak[1] * KD, beak[2]] };
}

type K = [number, Partial<BPose>, Ease?][];
const seq = (n: number, base: BPose, l: K) => { const k = keys<BPose>(base, [[0, {}], ...l]); return (i: number) => k(i); };
/** Battement : la descente est franche, la remontée plus brève et repliée. */
const beat = (t: number, amp = 1): Partial<BPose> => { const a = Math.sin(TAU * t + .6 * Math.sin(TAU * t)); return { flap: 10 + 46 * a * amp, sweep: -30 * Math.cos(TAU * t) * amp, z: -1.3 * Math.sin(TAU * (t - .12)) * amp, pitch: 2 - 4 * Math.cos(TAU * t) }; };
/** Un oiseau ne tourne pas la tête, il la change de place : saccades, puis immobilité. */
const IDLE = seq(28, PERCH, [[4, {}, 'hold'], [5, { hyaw: 34, hpitch: -4 }, 'out'], [10, {}, 'hold'], [11, { hroll: 22, hyaw: 26 }, 'out'], [16, {}, 'hold'], [17, { hyaw: -30, hroll: 0, hpitch: 14 }, 'out'], [21, {}, 'hold'], [22, { hyaw: 0, hpitch: 4 }, 'out'], [27, {}]]);
interface Act { n: number; fps: number; loop?: boolean; stride?: number; events?: Record<number, string>; dirs?: string[]; pose: (i: number, yaw: number) => BPose; item?: (i: number) => boolean }
const FRONT = (yaw: number): Partial<BPose> => ({ hyaw: -yaw, hpitch: -2, hroll: 0 }); // la tête seule nous fait face
const TAKEOFF: K = [[2, { z: 4, pitch: -16, leg: .9, hz: 2.4 }], [3, { z: 5.4, pitch: -44, spread: 1, flap: 62, sweep: 14 }, 'in'], [4, { z: 9, y: 2, flap: 20 }, 'out'], [5, { z: 12, y: 4, flap: -38, sweep: 24, pitch: -30, leg: .7, legb: -2 }], [6, { flap: 30, sweep: -26, leg: .4 }], [8, { ...FLY, ...beat(.0), z: 14, y: 8 }]];
const LAND: K = [[2, { flap: 48, sweep: -20, pitch: -30, z: 11, y: -3, leg: .6, legb: 2, fan: 1 }], [4, { flap: -24, sweep: 26, pitch: -52, z: 8, y: -1, leg: 1, legb: 2.4 }], [5, { flap: 40, sweep: -10, z: 6.2, y: 0, legb: 1 }], [6, { spread: 1, flap: 58, z: 4, pitch: -24, legb: 0 }, 'in'], [7, { spread: 0, z: 4.3, fan: .4 }], [9, PERCH]];
const hop = seq(8, PERCH, [[2, { z: 3.9, pitch: -20, hz: 2.4 }], [4, { z: 9.4, pitch: -40, leg: .8, tail: 0, hz: 3.2 }, 'out'], [6, { z: 4, pitch: -22, leg: 1, tail: 26, hz: 2.5 }, 'in'], [7, PERCH]]);
const breathe = (i: number, n: number): Partial<BPose> => ({ z: 5.2 + .25 * Math.sin(TAU * i / n) });

const ACTS: Record<string, Act> = {
  idle: { n: 28, fps: 9, loop: true, pose: i => IDLE(i) },
  look: { n: 12, fps: 14, pose: (i, y) => seq(12, PERCH, [[1, { hpitch: 9 }], [2, FRONT(y), 'out'], [6, {}, 'hold'], [7, { hroll: 14 }, 'out'], [11, {}]])(i) },
  stare: { n: 24, fps: 8, loop: true, pose: (i, y) => ({ ...PERCH, ...FRONT(y), ...breathe(i, 24), hroll: i >= 12 && i < 20 ? 12 : 0, blink: i === 8 ? 1 : 0 }) },
  croak: { n: 9, fps: 13, events: { 3: 'croak' }, pose: seq(9, PERCH, [[2, { hpitch: 12, hz: 2.4, z: 4.6 }], [3, { hpitch: -16, open: 1, hy: 4, hz: 3.2, pitch: -20, tail: -4 }, 'out'], [5, { open: .9, hpitch: -10 }], [8, PERCH]]) },
  hop: { n: 8, fps: 16, stride: 8, events: { 6: 'land' }, pose: hop },
  takeoff: { n: 9, fps: 15, events: { 3: 'wings' }, pose: seq(9, PERCH, TAKEOFF) },
  fly: { n: 8, fps: 14, loop: true, events: { 1: 'wings' }, dirs: ['e', 'w', 'n', 's'], pose: i => ({ ...FLY, ...beat(i / 8) }) },
  glide: { n: 6, fps: 8, loop: true, dirs: ['e', 'w', 'n', 's'], pose: i => ({ ...FLY, flap: 12 + 3 * Math.sin(TAU * i / 6), sweep: 6, fan: .8, z: .4 * Math.sin(TAU * i / 6) }) },
  land: { n: 10, fps: 15, events: { 0: 'wings', 6: 'land' }, pose: seq(10, { ...FLY, ...beat(0), z: 14, y: -7 }, LAND) },
  drop: { n: 14, fps: 11, events: { 6: 'drop' }, item: i => i < 6, pose: seq(14, PERCH, [[3, { hpitch: 40, hy: 3.8, hz: 1.4, pitch: -16, z: 4.4 }], [5, { hpitch: 50, hz: .6 }], [6, { open: .8, hpitch: 44 }, 'out'], [8, { open: 0, hpitch: 30, hz: 1.4, hroll: 16 }], [11, { ...PERCH, hroll: 14 }], [13, PERCH]]) },
};
for (const k of ['idle', 'stare', 'look', 'takeoff', 'fly', 'glide', 'land']) ACTS[`${k}_item`] = { ...ACTS[k]!, item: () => true };
const YAW: Record<string, number> = { e: 68, w: -68, s: 8, n: 172 };
export function corbeauJobs(): Jobs {
  const out: Jobs = {}; for (const [n, a] of Object.entries(ACTS)) for (const d of a.dirs ?? ['e', 'w']) out[`${n}_${d}`] = (): Baked => ({ fps: a.fps, loop: !!a.loop, stride: a.stride, events: a.events, shots: Array.from({ length: a.n }, (_, i) => bird(a.pose(i, YAW[d]!), YAW[d]!, a.item?.(i) ?? false)) }); return out;
}

