/**
 * L'HABIT TOMBE. Ce qui le tenait debout s'en va, par le bas d'abord, puis les épaules, la capuche en dernier : elle regarde encore un instant.
 * Tout ce qui est étoffe est simulé ; le corps, lui, n'est plus que des volumes qui maigrissent, puis les plis du tas.
 */
import { hex, ramp } from '../paint/kit';
import { HeroPose, HeroSim, M, NU, NV, REST, Rig, buildHero, buildLeg, cavity, hoodMesh, hoodShape, pinAt, ribbonLight, rig } from './hero';
import { FWD, SIDE, YAW, seq, type Dir } from './hero_clips';
import { Bone, ROOT, TAU, V, add, at, clamp, dir, lerp, local, mad, mix, mul, smooth } from './math';
import { CMat, Mesh } from './mesh';
import { Capsule, Cloth, breeze } from './cloth';
import { KD, shoot, type Stamp } from './pixel';
import type { Baked, Jobs, Shot } from './types';

const FPS = 15, N = 25, HZ = 260;
/** la capuche vide montre sa doublure */
const CAPUCHE: CMat = { ...M.capuche!, back: { ramp: ramp('0a0b1e 141838 1f2852 2c3a78'), base: .42, form: .9 } };
const CORPS = seq(N, REST, [
  // il ne tombe pas : il cesse de se tenir. Les bras d'abord, la tête, puis ce qui portait
  [1, {}], [3, { hz: 14, lean: 4, npitch: 7, ry: .8, ly: .6, rz: 12.6, lz: 12.4 }], [5, { hz: 13, lean: 6, npitch: 15, side: 2, rz: 11.4, lz: 11.2 }],
  [9, { hz: 7.6, lean: 13, npitch: 20, twist: 7, side: 5, rx: -4.4, ry: 1.4, rz: 5, lx: 4.4, ly: 1.8, lz: 4.4, hy: -.6 }, 'lin'], [12, { hz: 4.2, hpitch: 9, lean: 24, side: 9, twist: 10, npitch: 14, rx: -4, ry: .6, rz: 1.6, lx: 3.6, ly: 1.4, lz: 1.4, hy: -1.4 }, 'out'],
  [16, { hz: 2.2, hpitch: 14, lean: 50, npitch: 8, side: 10, rx: -3, ry: 0, rz: 1, lx: 2.6, ly: .6, lz: 1 }], [21, { hz: 1.5, hpitch: 14, lean: 68, npitch: 6 }], [24, {}]]);
/** ce qui reste de lui dans l'habit, image par image : jambes, bras, buste, tête */
const reste = (i: number) => ({ jambes: 1 - smooth(3, 8, i), bras: 1 - smooth(3.5, 10, i), buste: 1 - .72 * smooth(5, 19, i), tete: 1 - smooth(9.5, 16.5, i), tas: smooth(6, 12, i) });
/** un vêtement vide s'aplatit : l'épaisseur du buste, de 1 à presque rien */
const plat = (r: Rig, q: V, k: number): V => { const l = local(r.chest, q); return at(r.chest, [l[0], l[1] * lerp(.12, 1, k), l[2]]); };

class Habit extends HeroSim {
  capuche: Cloth; private tenus: { i: number; j: number; q: V }[] = [];
  constructor(p: HeroPose, yaw: number, env: HeroSim['env']) {
    super(p, yaw, env); const r = rig(p, yaw), h = hoodShape(r.head); this.capuche = new Cloth(h.length, h[0]!.length, (i, j) => h[i]![j]!, { width: () => 1, height: () => 1, own: true, bend: .42 }); this.coud(r);
  }
  /** la capuche tient au col, et à rien d'autre */
  private coud(r: Rig) { this.tenus = []; hoodShape(r.head).forEach((row, i) => { row.forEach((q, j) => { const l = local(r.head, q); if (l[2] < .75) this.tenus.push({ i, j, q: l }); }); }); }
  /** avant la chute, elle est rigide : la simulation la prend là où elle est */
  pose(r: Rig) { const h = hoodShape(r.head); h.forEach((row, i) => { row.forEach((q, j) => { const k = this.capuche.id(i, j) * 3; for (let c = 0; c < 3; c++) this.capuche.p[k + c] = q[c]!; }); }); this.capuche.v.fill(0); }
  chute(p: HeroPose, yaw: number, dt: number, i: number) {
    const r = rig(p, yaw), e = this.env, k = reste(i), calme = 1 - smooth(4, 13, i); this.t += dt;
    for (let j = 0; j < NU; j++) this.cape.pin(0, j, plat(r, pinAt(r, p, j), (k.buste - .28) / .72));
    const caps = this.volumes(r, k), air = (w: V, g: number, ph = 0) => breeze(mul(w, calme), g * calme, e.period, ph);
    this.cape.step(dt, this.t, { gravity: 190, drag: 6.5, wind: air(e.wind, e.gust), ground: [0, 0, 0], friction: .55 }, caps);
    const ep = (k.buste - .28) / .72, neck = at(r.chest, [1.2, -2.6 * lerp(.4, 1, ep), 9.7]), sd = dir(r.chest, [0, 0, 1]), cou: Capsule[] = [{ a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: lerp(1.4, 4.6, ep), rb: lerp(1.6, 4.9, ep) }, { a: at(r.head, [0, 0, 2]), b: at(r.head, [0, 0, 5]), ra: lerp(1.6, 4.4, k.tete), rb: lerp(1.2, 4.4, k.tete) }];
    // l'écharpe est la plus légère : elle flotte encore quand le reste est au sol
    this.tails.forEach((c, q) => { for (let j = 0; j < 3; j++) c.pin(0, j, mad(add(neck, dir(r.chest, [q * .9, 0, -q * .8])), sd, -(j - 1) * .8)); c.step(dt, this.t, { gravity: 110, drag: 9, wind: air(e.tail, e.tailGust, q * 1.3 + 1), ground: [0, 0, 0], friction: .5 }, cou); });
    if (i < 2) { this.pose(r); return; }
    const c = this.capuche; for (const q of this.tenus) c.pin(q.i, q.j, plat(r, at(r.head, q.q), ep));
    c.step(dt, this.t, { gravity: 150, drag: 6, wind: () => [0, 0, 0], ground: [0, 0, 0], friction: .6 }, k.tete > .02 ? [{ a: at(r.head, [0, .1, 2.6]), b: at(r.head, [0, .2, 4.5]), ra: 3 * k.tete, rb: 3.1 * k.tete }, ...caps.slice(0, 1)] : caps.slice(0, 1));
    // couture du tour : la première et la dernière colonne sont le même fil
    for (let a = 0; a < c.rows; a++) { const u = c.id(a, 0) * 3, w = c.id(a, c.cols - 1) * 3; for (let x = 0; x < 3; x++) { c.p[u + x] = c.p[w + x] = (c.p[u + x]! + c.p[w + x]!) / 2; c.v[u + x] = c.v[w + x] = (c.v[u + x]! + c.v[w + x]!) / 2; } }
  }
  private volumes(r: Rig, k: ReturnType<typeof reste>): Capsule[] {
    const j = k.jambes, b = .06 + .94 * k.bras, s = k.buste, R = r.root, t = k.tas;
    return [
      { a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: 3.3 * s, rb: 3.7 * s }, { a: at(r.hip, [-1.6, 0, -.5]), b: at(r.hip, [1.6, 0, -.5]), ra: 3 * s, rb: 3 * s },
      ...(j > .03 ? [{ a: r.hipR, b: r.knR, ra: 2.7 * j, rb: 2.2 * j }, { a: r.knR, b: r.anR, ra: 2.2 * j, rb: 1.6 * j }, { a: r.hipL, b: r.knL, ra: 2.7 * j, rb: 2.2 * j }, { a: r.knL, b: r.anL, ra: 2.2 * j, rb: 1.6 * j }] : []),
      { a: r.shR, b: r.elR, ra: 1.9 * b, rb: 1.6 * b }, { a: r.elR, b: r.haR, ra: 1.6 * b, rb: 1.3 * b }, { a: r.shL, b: r.elL, ra: 1.9 * b, rb: 1.6 * b }, { a: r.elL, b: r.haL, ra: 1.6 * b, rb: 1.3 * b },
      // les plis du tas : la tunique repliée sur elle-même, les bottes couchées, la sacoche
      ...(t > .03 ? [{ a: at(R, [-5, -3.5, .8]), b: at(R, [4, -5, 1.2]), ra: 1.5 * t, rb: 2.2 * t }, { a: at(R, [-3.2, -8.4, 1.6]), b: at(R, [-.4, -6.6, 2.4]), ra: 2.2 * t, rb: 2.5 * t }, { a: at(R, [-5.4, 2.4, .5]), b: at(R, [-1.6, -5, 1.4]), ra: 1.3 * t, rb: 2.2 * t }, { a: at(R, [5.4, -1, 1]), b: at(R, [6.2, 1, 1]), ra: 1.9 * t, rb: 1.6 * t }] : []),
    ];
  }
}
/** L'habit, avec de moins en moins de monde dedans. */
function habit(m: Mesh, r: Rig, sim: Habit, i: number) {
  const k = reste(i), ep = (k.buste - .28) / .72, s = lerp(.62, 1, ep), mince = lerp(.3, 1, ep); if (k.jambes > .35) { buildLeg(m, r.hipR, r.knR, r.anR, r.footR); buildLeg(m, r.hipL, r.knL, r.anL, r.footL); }
  const court = clamp((r.hip.o[2] - 1) / 13); m.lathe(r.hip, [[3.7 * s, -6.6 * court], [3.5 * s, -3 * court], [3.1 * s, 1], [3.2 * s, 4]], M.tunique!, { sy: .72 * mince }); m.lathe(r.chest, [[3.1 * s, 1], [3.5 * s, 5], [3.4 * s, 8], [1.6, 10]], M.tunique!, { sy: .75 * mince }); m.lathe(r.hip, [[3.35 * s, .6], [3.6 * s, 1.2], [3.35 * s, 1.9]], M.cuir!, { sy: .85 * mince });
  // les manches se vident : plus de main au bout, et l'étoffe s'aplatit
  const b = .3 + .7 * k.bras; for (const [sh, e, h] of [[r.shR, r.elR, r.haR], [r.shL, r.elL, r.haL]] as const) { m.limb(sh, e, 1.7 * b, 1.4 * b, M.manche!); m.limb(e, h, 1.45 * b, 1 * b, M.manche!); m.limb(mix(e, h, .66), mix(e, h, .84), 1.25 * b, 1.2 * b, M.bande!); if (k.bras > .6) m.ell({ ...ROOT, o: h }, [0, 0, 0], [1.15, 1.15, 1.2], M.cuir!, 8); }
  const g = sim.cape.rowsOf(); m.grid(g, M.cape!, (a, j) => [(j / (NU - 1) - .5) * TAU, a / (NV - 1), 0], (a, j) => cavity(g, a, j, .38));
  const col = lerp(.62, 1, k.tete); m.lathe(r.chest, [[6.1, lerp(6.4, 4.9, ep)], [5.9, 6.9], [5.2, 8.5], [3.8, 9.9], [2.4, 10.4]], M.camail!, { sy: .74 * lerp(.2, 1, ep), seg: 26, tone: a => a === 0 ? -.12 : a === 2 ? .06 : 0 });
  m.lathe(r.chest, [[2.6, 8.7], [3.7, 9.1], [4, 9.9], [3.5, 9.9 + .8 * col], [2.6, 9.9 + 1.3 * col]], M.echarpe!, { sy: .86 * lerp(.36, 1, ep), warp: (a, _q, p) => [p[0], p[1], p[2] - .5 * Math.cos(a) + .25 * Math.sin(a * 3)], tone: a => a === 0 ? -.25 : a === 3 ? .1 : 0 });
  for (const c of sim.tails) { const q = c.rowsOf(); m.grid(q, M.pan!, (a, j) => [j, a, 0], (a, j) => cavity(q, a, j, 0) - .1 * (a / 12) + .22 * ribbonLight(q, a)); }
  hoodMesh(m, sim.capuche.rowsOf(), CAPUCHE); if (k.tete > .55) { const v = k.tete; m.ell(r.head, [0, .5, 3.6 * v], [3.5 * v, 3 * v, 3.6 * v], M.vide!, 14); }
  const o = at(r.hip, [5.2, -.4, -1.4]), sb: Bone = { o: [o[0], o[1], Math.max(1.9, o[2])], x: r.hip.x, y: r.hip.y, z: r.hip.z };
  for (const side of [1, -1]) m.tube([[-2.6, 2.2, 8.9], [-.6, 3.9, 6.2], [2.2, 4, 2.6], [4.9, 1.6, -.6]].map(q => at(r.chest, [q[0]! * s, q[1]! * side * s * mince - .3, q[2]!])), .5, M.sangle!, 5); m.box(sb, [0, 0, -.6], [1.2, 2.2, 1.7], M.sac!, .92); m.box(sb, [.25, 0, .8], [1.25, 2.35, .7], { ...M.sac!, base: .82 });
  // rien ne passe sous le sol
  for (let q = 2; q < m.P.length; q += 3) if (m.P[q]! < .1) m.P[q] = .1;
}
/** où la clochette finit de rouler : devant le tas, du côté où elle pendait */
const CLOCHETTE: Record<Dir, [number, number]> = { s: [-11.5, 9], n: [10.5, 12], e: [5, 14], w: [-6, 15] };
const BELL: Stamp['key'] = { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } };

function affaisse(d: Dir): Baked {
  const yaw = YAW[d], back = mul(FWD[d], -20), sim = new Habit(REST, yaw, { gust: 9, period: 3, wind: back, ground: mul(FWD[d], -40), tail: add(mul(SIDE[d], 34), mul(back, 1.2)), tailGust: 11 });
  // même entrée que son repos : il vient de marcher, l'étoffe s'est posée
  for (let k = 0; k < .7 * HZ; k++) sim.step(REST, yaw, 1 / HZ); Object.assign(sim.env, { wind: [0, 0, 0], ground: [0, 0, 0], tail: mul(SIDE[d], 26) }); for (let k = 0; k < 1.4 * HZ; k++) sim.step(REST, yaw, 1 / HZ);
  const shots: Shot[] = [];
  for (let i = 0; i < N; i++) {
    const p = CORPS(i / (N - 1)), r = rig(p, yaw), m = new Mesh(); if (i < 2) buildHero(m, r, sim); else habit(m, r, sim, i);
    // la clochette descend avec la ceinture, roule d'un rien, et reste devant
    const w = smooth(6, 14, i), hip = add(r.hip.o, dir(r.hip, [-2.4, 3.6, .6])), sol: V = [...CLOCHETTE[d], 1.4], clo = mix(hip, sol, w); clo[2] = lerp(Math.max(1.4, hip[2]), 1.4, w);
    shots.push({ frame: shoot(m, { w: 110, h: 84, ax: 55, ay: 56, stamps: [{ rows: ['.d.', 'dHb', 'dBb'], key: BELL, at: clo, ax: 1, ay: i < 9 ? 0 : 1, bias: .9 }] }), bell: [clo[0], clo[1] * KD, clo[2]] });
    if (i < N - 1) for (let q = 0; q < HZ / FPS; q++) { const f = i + q * FPS / HZ; sim.chute(CORPS(f / (N - 1)), yaw, 1 / HZ, f); }
  }
  return { fps: FPS, loop: false, shots, events: { 5: 'lache', 13: 'sol', 14: 'clochette', 21: 'pose' } };
}
export const chuteJobs = (): Jobs => Object.fromEntries((['s', 'n', 'e', 'w'] as const).map(d => [`s_affaisse_${d}`, () => affaisse(d)]));
