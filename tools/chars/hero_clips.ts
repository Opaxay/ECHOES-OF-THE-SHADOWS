/** LE HÉROS : jeu d'acteur. Chaque action est une fonction du temps vers une pose ; l'étoffe et la lanterne suivent par simulation. */
import { HeroPose, HeroSim, REST, buildHero, buildLeg, rig, type Rig } from './hero';
import { DROP, lanternStamp } from './lantern';
import { Mesh } from './mesh';
import { KD, shoot, type Stamp } from './pixel';
import { patch } from './patch';
import { V, add, at, clamp, deg, dir, keys, lerp, mul, norm, smooth, sub, TAU, type Ease } from './math';
import type { Baked, Jobs, Shot } from './types';
import { HERO, LEG_DIRS, SQUASH, heroReach, yawOf } from '../../src/art/stride';
import { hex } from '../paint/kit';

export type Dir = 'n' | 's' | 'e' | 'w';
/** Jamais de face ni de profil strict : le trois-quarts garde la capuche lisible. */
export const YAW: Record<Dir, number> = { s: -14, e: 68, n: 168, w: -68 };
export const FWD: Record<Dir, V> = { s: [0, 1, 0], n: [0, -1, 0], e: [1, 0, 0], w: [-1, 0, 0] };
export const SIDE: Record<Dir, V> = { s: [.8, -.35, 0], n: [-.8, .2, .1], e: [-1, -.15, 0], w: [1, -.15, 0] };
/** Main de la lanterne : assez loin du corps pour que la flamme découpe la silhouette. */
const HOLD: Record<Dir, Partial<HeroPose>> = { s: { rx: -8.8, ry: 6, rz: 23.6 }, n: { rx: -9.6, ry: 4.5, rz: 24 }, e: { rx: -3.4, ry: 10.6, rz: 24 }, w: { rx: -2.4, ry: 10.8, rz: 24 } };
const HIGH: Record<Dir, Partial<HeroPose>> = { s: { rx: -8.4, ry: 3.6, rz: 40.5 }, n: { rx: -8.6, ry: 3, rz: 40.5 }, e: { rx: -3.2, ry: 9, rz: 40 }, w: { rx: -2.6, ry: 9.2, rz: 40 } };
const HID: Partial<HeroPose> = { rx: -1.6, ry: 4.4, rz: 18.8, lx: -3.4, ly: 7.6, lz: 16.5, openR: .1, openL: -.05, lean: 10, npitch: 14, grab: 1 };

type Lan = 0 | 1 | 2; // absente, tenue, voilée
export interface Act {
  n: number; fps: number; loop?: boolean; events?: Record<number, string>; stride?: number;
  /** en marche, le jeu pose les bottes lui-même : elles ne sont pas peintes avec le corps */ afoot?: boolean;
  pose: (t: number, d: Dir) => HeroPose; lan?: (t: number) => Lan; bell?: (t: number) => number | null;
  /** vitesse de marche en px/s ; gust = agitation de l'air */
  move?: number; gust?: number; lead?: number;
  /** lanterne arrachée : son anneau, image par image, dans le repère du héros */
  /** cuit à rebours : l'étoffe arrive posée, là où un geste aussi court la laisserait en l'air */ rewind?: boolean;
  torn?: (i: number) => { at: V; fallen: boolean } | null;
}
/** Ce qu'il porte en plus. Suit la simulation, puis s'ajoute au maillage. `apart` : ne garder que les pixels qu'il change, à recomposer au chargement. */
export interface Extra { apart: boolean; step(r: Rig, dt: number, t: number): void; mesh(m: Mesh, r: Rig, t: number): void }

export function bake(a: Act, d: Dir, extra?: Extra): Baked {
  const yaw = YAW[d], T = a.n / a.fps, HZ = 260, f = FWD[d], mv = a.move ?? 0, p0 = a.pose(0, d);
  const still = { gust: a.gust ?? 9, period: a.loop ? T : 3, wind: [0, 0, 0] as V, ground: [0, 0, 0] as V, tail: mul(SIDE[d], 26), tailGust: 11 };
  const way = a.afoot ? yawOf(CAP[d]) / deg : undefined, sim = new HeroSim(p0, yaw, { ...still }, way); const run = (s: number, pose: (k: number) => HeroPose, time: (k: number) => number = () => 0) => { const k = Math.round(s * HZ); for (let i = 0; i < k; i++) { const p = pose(i / k), r = sim.step(p, yaw, 1 / HZ, p.grab > .5 ? [{ a: add(sim.bob, [0, 0, 3]), b: add(sim.bob, [0, 0, -4]), ra: 3.4, rb: 3.6 }] : []); extra?.step(r, 1 / HZ, time(i / k)); } };
  // on arrive toujours en marchant : la traîne se couche derrière
  Object.assign(sim.env, { wind: mul(f, -(mv || 40) * .5), ground: mul(f, -(mv || 40)), tail: add(mul(SIDE[d], 34), mul(f, -(mv || 40) * .6)) });
  if (!mv) { run(a.lead ?? .7, () => p0); Object.assign(sim.env, still); }
  if (a.loop) { sim.t = 0; for (let c = 0; c < Math.max(2, Math.ceil(1.6 / T)); c++) run(T, k => a.pose(k, d)); } else run(1.4, () => p0);
  const shots: Shot[] = [];
  for (let i = 0; i < a.n; i++) {
    const t = i / (a.loop ? a.n : Math.max(1, a.n - 1)); shots.push(snap(sim, a.pose(t, d), yaw, way, a.lan?.(t) ?? 0, i, a.bell?.(t) ?? null, a.torn?.(i) ?? null, extra, t));
    const t1 = (i + 1) / (a.loop ? a.n : Math.max(1, a.n - 1)); if (i < a.n - 1) run(1 / a.fps, k => a.pose(lerp(t, t1, k), d), k => lerp(t, t1, k));
  }
  if (a.rewind) shots.reverse();
  return { fps: a.fps, loop: !!a.loop, shots, events: a.events, stride: a.stride };
}
const BELL: Stamp['key'] = { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } };
function snap(sim: HeroSim, p: HeroPose, yaw: number, way: number | undefined, lan: Lan, i: number, bell: number | null, torn: { at: V; fallen: boolean } | null, extra?: Extra, t = 0): Shot {
  const r = rig(p, yaw, way), m = new Mesh(); buildHero(m, r, sim, way === undefined); const stamps: Stamp[] = [], W = (q: V): V => [q[0], q[1] * KD, q[2]];
  const flame = add(r.haR, mul(norm(sub(sim.bob, r.haR)), DROP));
  if (lan === 1) stamps.push(lanternStamp(r.haR, { lit: true, flick: i, lean: clamp((sim.bob[0] - r.haR[0]) * 1.5, -3, 3) }));
  if (torn) stamps.push(lanternStamp(at(r.root, torn.at), { lit: false, flick: 0, fallen: torn.fallen }));
  const hip = add(r.hip.o, dir(r.hip, [-2.4, 3.6, .6]));
  if (bell === null) stamps.push({ rows: ['.d.', 'dHb', 'dBb'], key: BELL, at: hip, ax: 1, ay: 0, bias: .9 });
  else stamps.push({ rows: bell === 0 ? ['..d..', '.dHd.', '.dBb.', 'dBBbd'] : bell < 0 ? ['...d.', '.dHBd', '.dBBd', 'dbd..'] : ['.d...', 'dHBd.', 'dBBd.', '..dbd'], key: BELL, at: r.haL, ax: 2, ay: 0, bias: 1.5 });
  const lens = { w: 96, h: 84, ax: 48, ay: 62, stamps, glow: lan === 2 && Math.abs(yaw) < 90 ? { at: add(flame, [0, 6, 0]), r: 5.4, c: hex('c8562e') } : undefined }, bare = extra && !extra.apart ? null : shoot(m, lens);
  extra?.mesh(m, r, t); const frame = extra ? (bare ? patch(bare, shoot(m, lens)) : shoot(m, lens)) : bare!;
  return { frame, hand: W(r.haR), ...(lan ? { flame: W(flame) } : {}), ...(bell !== null ? { bell: W(r.haL) } : {}) };
}

// ── marche ──
export const STRIDE = 31;
/** Il va moins vite vers le haut et le bas de l'image : la foulée raccourcit d'autant, la cadence reste la même. */
const span = (d: Dir, k = 1) => STRIDE * k * (d === 'n' || d === 's' ? .88 : 1);
/** portée d'un pas dans ce cap, en unités du modèle : la profondeur est écrasée, un pas vers le bas de l'image est deux fois plus long */
const reach = (cap: number) => heroReach(cap) * Math.hypot(Math.cos(cap), Math.sin(cap) / SQUASH), CAP: Record<Dir, number> = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 };
/** Pied : au sol il recule à vitesse constante, en l'air il revient. s = phase 0..1, contact du talon à 0 ; ST = part du cycle où il porte. */
function foot(s: number, A: number, lift: number, ST: number, kick = 0) {
  s = ((s % 1) + 1) % 1;
  if (s < ST) { const k = s / ST; return { y: lerp(A, -A, k), z: k > .72 ? (k - .72) * 2.6 : 0, p: k < .16 ? lerp(-16, 0, k / .16) : k > .6 ? lerp(0, 34, (k - .6) / .4) : 0 }; }
  const k = (s - ST) / (1 - ST), e = k * k * (3 - 2 * k); return { y: lerp(-A, A, e), z: .73 * (1 - k) + Math.sin(k ** (kick ? .75 : 1) * Math.PI) * lift, p: lerp(34, -16, e) + kick * Math.sin(Math.min(1, k * 1.5) * Math.PI) };
}
function gait(t: number, base: HeroPose, d: Dir, o: { slow?: number; lift?: number; low?: number; arms?: boolean } = {}): HeroPose {
  const A = reach(CAP[d]), ST = 2 * heroReach(CAP[d]) / span(d, o.slow), R = foot(t, A, o.lift ?? 2.8, ST), L = foot(t + .5, A, o.lift ?? 2.8, ST), c = Math.cos(TAU * t), up = Math.cos(2 * TAU * (t - .32));
  return { ...base, hz: base.hz - .5 + .65 * up - (o.low ?? 0), hx: -.55 * Math.sin(TAU * (t - .05)), hyaw: -7 * c, twist: 11 * c, hroll: 2.4 * Math.sin(TAU * t), lean: base.lean + 5 + 1.2 * up, npitch: base.npitch - 2 - 1.6 * Math.cos(2 * TAU * (t - .4)), nyaw: -3 * c, frx: -HERO.wide, fry: R.y, frz: R.z, frp: R.p, flx: HERO.wide, fly: L.y, flz: L.z, flp: L.p,
    ...(o.arms === false ? {} : { ly: base.ly + 4 * c, lz: base.lz + .8 * Math.abs(c), ry: base.ry - 4 * c, rz: base.rz + .8 * Math.abs(c) }) };
}
export const breath = (t: number, p: HeroPose, k = 1): HeroPose => { const s = Math.sin(TAU * t - 1.2); return { ...p, hz: p.hz + .32 * s * k, lean: p.lean - 1.4 * s * k, npitch: p.npitch + 2.2 * Math.sin(TAU * t - 2) * k, rz: p.rz + .55 * s, lz: p.lz + .4 * s, hx: p.hx + .3 * Math.sin(TAU * t) }; };
const held = (d: Dir): HeroPose => ({ ...REST, openR: .95, ...HOLD[d] });
const walkL = (t: number, d: Dir, base: HeroPose, slow = 1): HeroPose => { const g = gait(t, base, d, { arms: false, slow }), up = Math.cos(2 * TAU * (t - .44)); return { ...g, rz: base.rz + .75 * up, ry: base.ry + .7 * Math.sin(TAU * t), ly: base.ly + 3.4 * Math.cos(TAU * t) }; };

/**
 * La course : pas une marche accélérée. La foulée s'allonge, la cadence ne bouge pas, et entre deux appuis plus rien ne touche le sol.
 * Le buste passe devant, le menton reste haut (il regarde où il va), les coudes se plient, l'étoffe part en arrière.
 */
export const RUN = 42;
const runSpan = (d: Dir) => RUN * (side(d) ? .88 : 1);
const run = (t: number, d: Dir, base: HeroPose, lantern: boolean): HeroPose => {
  const A = reach(CAP[d]), ST = 2 * heroReach(CAP[d]) / runSpan(d), R = foot(t, A, 5, ST, 30), L = foot(t + .5, A, 5, ST, 30), c = Math.cos(TAU * t), up = Math.cos(2 * TAU * (t - (ST + .5) / 2)), late = Math.cos(2 * TAU * (t - (ST + .5) / 2 - .1));
  return { ...base, hz: base.hz - 1.1 + 1.15 * up, hy: .8, hx: -.4 * Math.sin(TAU * (t - .05)), hyaw: -10 * c, twist: 17 * c, hroll: 2.8 * Math.sin(TAU * t), lean: base.lean + 14 + 2 * late, npitch: base.npitch - 9 - 2.4 * late, nyaw: -4 * c,
    frx: -HERO.wide, fry: R.y, frz: R.z, frp: R.p, flx: HERO.wide, fly: L.y, flz: L.z, flp: L.p, ly: base.ly + 1.4 + 6.4 * c, lz: base.lz + 3 + 1.8 * c,
    // la lanterne : bras un peu plus haut et plus loin, elle ne doit pas lui battre les jambes
    ...(lantern ? { ry: base.ry + 1.2 + 1.1 * Math.sin(TAU * t), rz: base.rz + 1 + 1.1 * late } : { ry: base.ry + 1.4 - 6.4 * c, rz: base.rz + 3 - 1.8 * c }) };
};

/** Séquence en images : [image, pose, courbe]. */
export const seq = (n: number, base: HeroPose, list: [number, Partial<HeroPose>, Ease?][]) => { const k = keys<HeroPose>(base, [[0, {}], ...list]); return (t: number) => k(t * (n - 1)); };
const on = () => 1 as Lan;
/** Accroupi pour saisir ou poser devant soi : la main descend, le dos suit. */
export const CROUCH: Partial<HeroPose> = { hz: 9.2, hy: -1.6, hpitch: 10, lean: 30, npitch: 10, fry: 3.2, fly: -3.6, flp: 28, flz: .6 };
const KNEEL: Partial<HeroPose> = { hz: 7.6, hy: -.6, lean: 12, npitch: 30, frx: -2.4, fry: -5.6, frz: .6, frp: 58, flx: 2.6, fly: 3.4, rx: -3.4, ry: 3.6, rz: 8.4, lx: 3.2, ly: 4.6, lz: 9.4 };
/** À plat ventre, puis à plat dos : les mains et les pieds restent en repère sol. */
const PRONE: Partial<HeroPose> = { hx: 0, hy: -3, hz: 2.6, hpitch: 82, lean: 5, side: 0, twist: 0, npitch: 6, nyaw: 24, rx: -4.6, ry: 15, rz: .9, lx: 6, ly: 3, lz: .9, frx: -2.6, fry: -16.4, frz: .8, frp: 72, flx: 2.8, fly: -15, flz: .8, flp: 72, openR: .2, openL: .15 };
/** À plat dos, pieds tombés de côté : dressés, vus de dos, ils faisaient des oreilles. */
const SUPINE: Partial<HeroPose> = { hx: 0, hy: 2, hz: 2.6, hpitch: -84, lean: 0, side: 4, npitch: 8, nyaw: 24, rx: -9, ry: -8, rz: .9, lx: 8.4, ly: -3, lz: .9, frx: -4.6, fry: 17.6, frz: .4, frp: -12, flx: 5.6, fly: 15.4, flz: .4, flp: -4, openR: 1, openL: .8 };

/** Variante lanterne en main : la droite la tient, la gauche travaille. */
const withL = (a: (d: Dir) => Act) => (d: Dir): Act => { const base = a(d); return { ...base, lan: on, pose: (t, q) => { const p = base.pose(t, q), h = HOLD[d], k = clamp((14.2 - p.hz) / 6); return { ...p, openR: .95, rx: h.rx!, ry: h.ry! + k * 1.5, rz: h.rz! - k * 5.2 }; } }; };

const side = (d: Dir) => d === 'n' || d === 's';
const pick = (ev: string) => (_d: Dir): Act => ({ n: 11, fps: 15, events: { 5: ev }, pose: seq(11, REST, [[1, { hz: 14.4, lean: -1 }], [4, { ...CROUCH, lx: 1.6, ly: 9.4, lz: 3.4 }, 'in'], [5, { lz: 2.2 }], [6, { lz: 2.6 }], [9, { ...REST, lz: 15, ly: 4, lean: 6 }], [10, REST]]) });
const bell = (d: Dir): Act => {
  const X = side(d) ? 7.6 : 2.6, Y = side(d) ? 4.5 : 8.4, up: Partial<HeroPose> = { lx: X, ly: Y, lz: 25.5, lean: 0, openL: .55, npitch: 0 };
  return { n: 16, fps: 15, events: { 5: 'bell' }, bell: t => { const i = Math.round(t * 15); return i < 2 || i > 13 ? null : i < 4 || i > 11 ? 0 : i % 4 < 2 ? -1 : 1; },
    pose: seq(16, REST, [[2, { lx: 0, ly: 4.8, lz: 15.6, npitch: 14 }], [4, up, 'out'], [5, { lx: X + 1.6, lz: 25 }, 'in'], [7, { lx: X - 1.4, lz: 25.8 }], [9, { lx: X + 1.2 }], [11, { lx: X }], [13, { lx: 0, ly: 4.8, lz: 15.6, openL: .1 }], [15, REST]]) };
};
const turn = (_d: Dir): Act => {
  const h = (a: number): Partial<HeroPose> => ({ rx: -4.6 * Math.cos(a), ry: 7.6 - 4 * Math.sin(a), lx: 4.6 * Math.cos(a), ly: 7.6 + 4 * Math.sin(a), rz: 11.6, lz: 11.6 }), low: Partial<HeroPose> = { hz: 11.6, hy: -1.4, lean: 24, npitch: 6, fry: 2.4, fly: -3.6, flp: 14 };
  return { n: 9, fps: 16, events: { 4: 'turn' }, pose: seq(9, REST, [[2, { ...low, ...h(-.55), twist: 16 }, 'out'], [5, { ...h(.55), twist: -18, hyaw: -6 }, 'in'], [6, { ...h(.6) }], [8, { ...REST }]]) };
};
const lookUp = (_d: Dir): Act => ({ n: 9, fps: 10, pose: seq(9, REST, [[2, { npitch: 8 }], [6, { npitch: -34, lean: -7, hy: .5, nyaw: 4 }], [8, { npitch: -37, lean: -8 }]]) });
const kneel = (_d: Dir): Act => ({ n: 11, fps: 12, events: { 6: 'knee' }, pose: seq(11, REST, [[2, { lean: 12, fly: 3.4, npitch: 10 }], [6, { ...KNEEL, npitch: 12 }, 'in'], [7, { hz: 7.2 }], [10, KNEEL]]) });
const rise = (_d: Dir): Act => ({ n: 10, fps: 12, pose: seq(10, { ...REST, ...KNEEL }, [[2, { lean: 24, npitch: 14 }], [6, { hz: 12.6, lean: 14, fry: -2, frz: 0, frp: 12 }], [9, REST]]) });
const knock = (d: Dir): Act => { const h: Partial<HeroPose> = { lx: 6.2, ly: 5, lz: 24, openL: .8, lean: 8, npitch: 16 }; void d; return { n: 7, fps: 15, events: { 3: 'knock' }, pose: seq(7, { ...REST, ...h }, [[1, { ly: 2.4, lz: 26.4, lean: 5 }, 'out'], [3, { ly: 7.4, lz: 23.4, lean: 11 }, 'in'], [4, { ly: 6.6, lz: 23.8 }], [6, h]]) }; };

export const CLIMB = 12;
function climb(t: number): HeroPose {
  // chaque prise descend avec l'échelle, puis la main remonte de deux barreaux
  const grip = (s: number) => { s = ((s % 1) + 1) % 1; return s < .62 ? { z: lerp(1, 0, s / .62), o: 0 } : { z: smooth(.62, 1, s), o: Math.sin((s - .62) / .38 * Math.PI) }; };
  const hR = grip(t), hL = grip(t + .5), fR = grip(t + .5), fL = grip(t), D = CLIMB * .62;
  return { ...REST, hy: .4, hz: 14.8 + .5 * Math.cos(2 * TAU * t), hx: .7 * Math.sin(TAU * t), hroll: 5 * Math.sin(TAU * t), twist: 6 * Math.sin(TAU * t), lean: 2, npitch: -12, nyaw: 5 * Math.sin(TAU * t),
    rx: -4.6, ry: 4.8 - hR.o * 1.4, rz: 22.5 + hR.z * D, lx: 4.6, ly: 4.8 - hL.o * 1.4, lz: 22.5 + hL.z * D, frx: -2.4, fry: 3.4 - fR.o * 2, frz: fR.z * D, frp: 8, flx: 2.4, fly: 3.4 - fL.o * 2, flz: fL.z * D, flp: 8, openR: .5, openL: .5 };
}
/** Saisi, soulevé, plaqué sur le dos. Tout se joue en trois images : l'horreur est dans la vitesse. */
const TORN: [number, number, number, number][] = [[-9, 10, 36, 0], [-13, 14, 32, 1], [-16, 18, 20, 0], [-18, 21, 0, 1], [-19, 24, 7, 1], [-20, 26, 0, 1]]; // x, y, z, couchée
const snuffed = (d: Dir): Act => ({ n: 20, fps: 14, events: { 2: 'grab', 5: 'snatch', 7: 'slam', 8: 'clank' }, lan: t => (t * 19 < 5 ? 1 : 0),
  torn: i => { const q = TORN[Math.min(i - 5, TORN.length - 1)]; return q ? { at: [q[0], q[1], q[2]], fallen: !!q[3] } : null; },
  pose: seq(20, held(d), [
  [1, { lean: -8, npitch: -10, hz: 13.4 }, 'out'], [3, { hz: 19.5, lean: -14, npitch: -36, frz: 4.6, flz: 3.4, frp: 40, flp: 46, fry: -1, fly: 1.4, rx: -4, ry: 5, rz: 38, lx: 6.5, ly: 2, lz: 27, openL: .7 }, 'back'],
  [5, { hz: 21, lean: -20, side: 8, twist: 14, frz: 6.4, flz: 4.6, rx: -7, ry: 7, rz: 37 }], [7, { ...SUPINE, hz: 2.2, rz: 6, lz: 7, frz: 7, flz: 9, npitch: -22 }, 'in'],
  [9, { hz: 4.2, npitch: 16, rz: 2, lz: 3, frz: 3, flz: 2 }, 'out'], [11, SUPINE, 'in'], [14, { nyaw: 34, rx: -10, ry: -9 }], [16, { rx: -11, ry: -10.4, rz: 1.4 }], [19, { ...SUPINE, nyaw: 40, rx: -10.4, ry: -9.6 }]]) });
/** Un tas d'étoffe au sol, dont quelqu'un finit par se lever. */
const wake = (_d: Dir): Act => ({ n: 66, fps: 10, gust: 3, lead: .1, events: { 14: 'stir', 27: 'push', 41: 'kneel', 47: 'look', 63: 'stand' }, pose: seq(66, { ...REST, ...PRONE, ryaw: -72 }, [
  [8, { hz: 2.9 }], [13, { hz: 2.6 }], [15, { ry: 15.8, rz: 1.8 }, 'out'], [17, { ry: 16.4, rz: .9 }, 'in'], [21, { ry: 11, npitch: -14, lean: -4 }], [26, { rx: -5, ry: 7, lx: 5, ly: 6, npitch: 14, lean: 2 }],
  [31, { hz: 5.4, hy: -4, hpitch: 60, lean: 0, npitch: -6, fry: -13, fly: -12.4, nyaw: 8, ryaw: -64 }], [33, { hz: 5 }], [38, { hz: 7.6, hy: -4.6, hpitch: 34, lean: 14, npitch: 22, fry: -10, fly: -9.6, frp: 66, flp: 66, ryaw: -44, nyaw: 0, ry: 4, ly: 3.4, rz: 2, lz: 2 }],
  [43, { hz: 6.8, hy: -3, hpitch: 4, lean: 20, npitch: 28, fry: -7, fly: -7, rx: -3.4, ry: 3, rz: 7.6, lx: 3.4, ly: 3, lz: 7.6, ryaw: -14 }], [46, { hz: 7.1, lean: 17 }], [50, { npitch: -32, lean: 1, ryaw: 0 }], [55, { npitch: -34, hz: 7.3 }],
  [58, { ...KNEEL, lean: 18, npitch: 6 }], [60, { hz: 9.4, lean: 26 }], [63, { ...REST, hz: 13.6, lean: 10, npitch: 12, fly: 1.6, ryaw: 0 }], [65, REST]]) });

const land = (_d: Dir): Act => ({ n: 9, fps: 15, events: { 0: 'land' }, pose: seq(9, { ...REST, hz: 11 }, [[1, { ...CROUCH, hz: 7.8, rx: -5.6, ry: 5, rz: 4, lx: 5.2, ly: 6, lz: 3 }, 'out'], [3, { hz: 8.4 }], [8, REST]]) });
const refuse = (_d: Dir): Act => ({ n: 9, fps: 14, pose: seq(9, REST, [[2, { nyaw: -24, npitch: 12, lean: -1 }], [4, { nyaw: 22 }], [6, { nyaw: -14 }], [8, REST]]) });

const low = (p: HeroPose): HeroPose => ({ ...p, hz: p.hz - 1.1 });
const creep = (): HeroPose => low(low({ ...REST, rx: -5.2, ry: 8.2, rz: 17.4, lx: 5.4, ly: 8.8, lz: 18.2, openR: .5, openL: .5, lean: 13, npitch: 8 }));
/** Sans rien à cacher que lui : il plie les genoux, rentre la tête et les deux bras, et tient la cape fermée du bout des doigts. */
const tapi = (): HeroPose => ({ ...REST, hz: 11.4, lean: 18, npitch: 19, rx: -1.2, ry: 3.2, rz: 17, lx: -3.4, ly: 6.2, lz: 16.2, openR: .1, openL: -.05, grab: 1 });
const hid = (): HeroPose => low({ ...REST, ...HID }), high = (d: Dir): HeroPose => ({ ...held(d), ...HIGH[d], lean: -3, npitch: -16 });
const put = (d: Dir): Partial<HeroPose> => ({ ...CROUCH, fry: -3.6, frp: 28, frz: .6, fly: 3.2, flp: 0, flz: 0, rx: side(d) ? -4.5 : -2, ry: side(d) ? 9 : 11, rz: 11, openR: .95 });

/** Il se redresse et lâche la cape. */
const leve = (): Act => ({ n: 7, fps: 16, pose: seq(7, tapi(), [[1, { hz: 11, lean: 19 }], [1.6, { grab: 0 }, 'lin'], [5, { ...REST, hz: 14.5, lean: 1, npitch: 3 }], [6, REST]]) });
/** Il avance à tâtons : une main puis l'autre devant lui, dans le noir. `k` : ampleur du balancement des mains. */
const atatons = (d: Dir, p = creep(), k = 1): Act => ({ n: 12, fps: 14, loop: true, afoot: true, stride: span(d, .7), move: 20, gust: 5, pose: t => { const g = gait(t, p, d, { slow: .7, lift: 2, arms: false, low: .2 }), c = k * Math.cos(TAU * t), s = k * Math.sin(TAU * t); return { ...g, ly: g.ly + 1.6 * c, ry: g.ry - 1.6 * c, lz: g.lz + .5 * s, rz: g.rz - .5 * s }; } });

export const ACTS: Record<string, { dirs?: Dir[]; act: (d: Dir) => Act }> = {
  idle: { act: () => ({ n: 20, fps: 7, loop: true, pose: t => breath(t, REST) }) },
  idle_l: { act: d => ({ n: 20, fps: 7, loop: true, lan: on, pose: t => breath(t, held(d)) }) },
  walk: { act: d => ({ n: 10, fps: 20, loop: true, afoot: true, stride: span(d), move: 50, gust: 12, pose: t => gait(t, REST, d) }) },
  walk_l: { act: d => ({ n: 10, fps: 20, loop: true, afoot: true, stride: span(d), move: 50, gust: 12, lan: on, pose: t => walkL(t, d, held(d)) }) },
  run: { act: d => ({ n: 10, fps: 21, loop: true, afoot: true, stride: runSpan(d), move: 84, gust: 17, pose: t => run(t, d, REST, false) }) },
  run_l: { act: d => ({ n: 10, fps: 21, loop: true, afoot: true, stride: runSpan(d), move: 84, gust: 17, lan: on, pose: t => run(t, d, held(d), true) }) },
  raise_l: { act: d => ({ n: 7, fps: 15, lan: on, pose: seq(7, held(d), [[1, { hz: 13.4, rz: 19.4 }], [5, { ...high(d), hz: 14.7 }, 'out'], [6, high(d)]]) }) },
  raised_l: { act: d => ({ n: 16, fps: 7, loop: true, lan: on, pose: t => breath(t, high(d), .8) }) },
  raisewalk_l: { act: d => ({ n: 10, fps: 17, loop: true, afoot: true, stride: span(d, .86), move: 35, lan: on, pose: t => walkL(t, d, { ...high(d), lean: -4 }, .86) }) },
  veil_l: { act: d => ({ n: 8, fps: 15, events: { 4: 'veil' }, lan: t => (t * 7 < 4 ? 1 : 2), pose: seq(8, held(d), [[2, { lx: 1.5, ly: 5, lz: 14.5, rx: -4, ry: 5, rz: 19, openR: .5 }], [2.01, { grab: 1 }, 'lin'], [6, hid(), 'out'], [7, hid()]]) }) },
  veiled_l: { act: () => ({ n: 16, fps: 7, loop: true, lan: () => 2 as Lan, pose: t => breath(t, hid(), .7) }) },
  veilwalk_l: { act: d => ({ n: 12, fps: 14, loop: true, afoot: true, stride: span(d, .7), move: 20, gust: 5, lan: () => 2 as Lan, pose: t => gait(t, hid(), d, { slow: .7, lift: 2, arms: false, low: .2 }) }) },
  // sans la lanterne, rien à cacher : il se fait petit, les mains devant lui dans le noir
  veiled: { act: () => ({ n: 16, fps: 7, loop: true, pose: t => breath(t, tapi(), .7) }) },
  // les images de passage, que le jeu enchaîne seul (Hero.through) : il se ramasse, debout ou en s'arrêtant de tâtonner, et rouvre les bras au premier pas
  veilup: { act: leve }, veil: { act: () => ({ ...leve(), rewind: true }) },
  veilhalt: { act: () => ({ n: 6, fps: 15, rewind: true, pose: seq(6, tapi(), [[1, { hz: 11.8, lx: -1, ly: 7.6, lz: 17, rx: -3, ry: 5.4 }], [1.4, { grab: 0 }, 'lin'], [5, creep()]]) }) },
  veilwalkgo: { act: d => { const bras = seq(12, tapi(), [[.6, { grab: 0 }, 'lin'], [5, creep()], [11, creep()]]); return { ...atatons(d), loop: false, pose: t => atatons(d, bras(t), clamp(t * 11 / 5)).pose(t * 11 / 12, d) }; } },
  veilwalk: { act: d => atatons(d) },
  pick: { act: pick('pick') }, pick_l: { act: withL(pick('pick')) }, place: { act: pick('place') }, place_l: { act: withL(pick('place')) },
  // le geste tient en 0,15 s : la lumière arrive au sol en même temps que la lanterne
  put_l: { act: d => ({ n: 10, fps: 20, events: { 3: 'put' }, lan: t => (t * 9 < 3 ? 1 : 0), pose: seq(10, held(d), [[3, put(d), 'out'], [4, { rz: 10.4 }], [5, { rz: 13, ry: 8 }], [9, REST]]) }) },
  take_l: { act: d => ({ n: 10, fps: 20, events: { 3: 'take' }, lan: t => (t * 9 >= 3 ? 1 : 0), pose: seq(10, REST, [[3, { ...put(d), rz: 10.6 }, 'out'], [4, { rz: 11.4 }], [8, { ...held(d), hz: 14.6 }], [9, held(d)]]) }) },
  bell: { act: bell }, bell_l: { act: withL(bell) }, push_rotate: { act: turn }, push_rotate_l: { act: withL(turn) }, look_up: { act: lookUp }, look_up_l: { act: withL(lookUp) },
  kneel: { act: kneel }, kneel_l: { act: withL(kneel) }, rise: { act: rise }, rise_l: { act: withL(rise) }, snuffed: { act: snuffed },
  knock: { dirs: ['n'], act: knock }, knock_l: { dirs: ['n'], act: withL(knock) },
  climb: { dirs: ['n'], act: () => ({ n: 10, fps: 12, loop: true, stride: CLIMB, pose: climb }) },
  wake: { dirs: ['s'], act: wake },
  // chute, réception, refus (la tête dit non)
  fall: { act: () => ({ n: 6, fps: 12, loop: true, move: 1, pose: t => ({ ...REST, hz: 15, lean: 10 + 4 * Math.sin(TAU * t), npitch: 14, rx: -8.6, ry: 2 * Math.sin(TAU * t), rz: 27, lx: 8.6, ly: -2 * Math.sin(TAU * t), lz: 27, frz: 2.4, fry: 3 * Math.cos(TAU * t), flz: 3.2, fly: -3 * Math.cos(TAU * t), frp: 24, flp: 30, openR: .6, openL: .6 }) }) },
  land: { act: land }, land_l: { act: withL(land) }, refuse: { act: refuse }, refuse_l: { act: withL(refuse) },
};

/** Botte droite, l'origine de l'image étant le point du sol où elle porte. La gauche est son miroir. */
function boot(cap: number, running = false): Baked {
  const w = yawOf(cap), A = reach(cap), n = 10;
  return { fps: 20, loop: true, shots: Array.from({ length: n }, (_, i): Shot => {
    const f = (running ? foot(i / n, A, 5, HERO.drawn, 30) : foot(i / n, A, 2.8, HERO.drawn)), r = rig({ ...REST, frx: -HERO.wide, fry: f.y, frz: f.z, frp: f.p }, w / deg, w / deg), m = new Mesh(), o: V = [Math.cos(w) * -HERO.wide + Math.sin(w) * f.y, Math.sin(w) * HERO.wide + Math.cos(w) * f.y, 0];
    buildLeg(m, r.hipR, r.knR, r.anR, r.footR); for (let k = 0; k < m.P.length; k++) m.P[k]! -= o[k % 3]!; const frame = shoot(m, { w: 60, h: 50, ax: 30, ay: 36 }), g = frame.surface.geo.data;
    // sous la cape quoi que fasse le pas : seule la botte dépasse
    for (let k = 2; k < g.length; k += 4) g[k]! -= Math.round(.8 * Math.max(0, g[k]! - 5)); return { frame };
  }) };
}
/** Il prend quelque chose de posé sur un appui, au nord. De dos : tout se dit par l'épaule, la cape et la tête. La main hésite au-dessus de l'anse, se referme, et il reste là. */
const saisit = (): Act => ({ n: 28, fps: 15, events: { 19: 'main' }, pose: seq(28, REST, [
  [2, { npitch: 9, lean: 4.5, hz: 13.9 }], [3, { rx: -4.8, ry: 2.4, rz: 14 }], [8, { rx: -6.4, ry: 7.6, rz: 24.4, openR: .7, side: -2, twist: 4, npitch: 1, hz: 14.3 }, 'lin'], [14, { rx: -.4, ry: 10.6, rz: 36.8, side: -5, twist: 9, npitch: -13, lean: 2, hz: 14.9 }],
  [17, { rz: 36.4, npitch: -10 }], [19, { rx: .6, ry: 11, rz: 34, npitch: -4, lean: 5, side: -3.4 }, 'in'], [20, { rz: 34 }], [22, { hz: 14.1, lean: 6.4, npitch: 2, side: -2.6, rx: .6, ry: 11 }], [27, { lean: 5.6, npitch: -2, hz: 14.3 }]]) });
/**
 * La grande roue du lavoir, devant lui, au nord : elle le dépasse. La droite la tire vers le bas, la gauche la pousse vers le haut, et chacune revient en chercher un autre bout pendant que l'autre force.
 * Une boucle = un demi-tour de roue (ROUE_PAR_BOUCLE) : c'est le lieu qui en règle la vitesse. Les mains sont calées pour un héros à 15 px devant le moyeu.
 */
const tourneRoue = (t: number): HeroPose => {
  const main = (s: number, monte: boolean) => { s = ((s % 1) + 1) % 1; const k = s < .6 ? s / .6 : 1 - smooth(.6, 1, s), o = s < .6 ? 0 : Math.sin((s - .6) / .4 * Math.PI), a = lerp(66, -42, monte ? 1 - k : k) * deg; return { x: (11.4 - 2.4 * o) * Math.cos(a), y: 10 - 4 * o, z: 24 + (11.4 - 2 * o) * Math.sin(a) }; };
  const D = main(t, false), G = main(t + .5, true), c = Math.cos(TAU * (t - .34)), late = Math.cos(TAU * (t - .44));
  return { ...REST, hz: 12.8 - 1.1 * c, hx: -1.3 * c, hy: -.8, hroll: -5 * c, twist: 8 * Math.cos(TAU * (t - .1)), lean: 11 + 5 * c, side: -5 * c, npitch: -4 + 7 * late, nyaw: 6 * late, frx: -4.4, fry: -3.8, frp: 14, flx: 4, fly: 2.8, rx: -D.x, ry: D.y, rz: D.z, lx: G.x, ly: G.y, lz: G.z, openR: .95, openL: .95 };
};
/** Il lève les mains, elles se ferment sur le bois ; à la fin elles s'ouvrent, et la roue ne bouge plus sans lui. */
const roue: Record<string, () => Act> = {
  roue_prend: () => ({ n: 6, fps: 18, pose: seq(6, REST, [[2, { hz: 13.4, lean: -1, rx: -7.6, ry: 6, rz: 30, lx: 8.4, ly: 6, lz: 21, openR: .95, openL: .95 }], [5, tourneRoue(0), 'in']]) }),
  roue_tourne: () => ({ n: 16, fps: 16, loop: true, gust: 8, pose: tourneRoue }),
  roue_lache: () => ({ n: 10, fps: 15, pose: seq(10, tourneRoue(0), [[1, { hz: 12, lean: 15 }, 'out'], [3, { openR: .9, openL: .9, ry: 7, ly: 7, hz: 13.4, lean: 6 }], [6, { ...REST, lean: 7, hz: 13.8, npitch: 8 }], [9, REST]]) }),
};
/** Gestes d'un seul lieu : dans la planche 2, avec ce que l'écran titre n'attend pas. */
export const gestesJobs = (): Jobs => ({ saisit_n: () => bake(saisit(), 'n'), ...Object.fromEntries(Object.entries(roue).flatMap(([k, a]) => [[`${k}_n`, () => bake(a(), 'n')], [`${k}_l_n`, () => bake(withL(a)('n'), 'n')]])) });

export function heroJobs(): Jobs {
  const out: Jobs = {}; for (let h = 0; h < LEG_DIRS; h++) { out[`leg_${h}`] = () => boot(h / LEG_DIRS * TAU); out[`leg_run_${h}`] = () => boot(h / LEG_DIRS * TAU, true); }
  for (const [name, { dirs, act }] of Object.entries(ACTS)) for (const d of dirs ?? (['s', 'n', 'e', 'w'] as Dir[])) out[`${name}_${d}`] = () => bake(act(d), d);
  return out;
}
