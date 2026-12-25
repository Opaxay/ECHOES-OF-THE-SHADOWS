/**
 * LE PETIT LIT. Il y est bordé : la couverture est une vraie étoffe, tenue sous le matelas de trois côtés.
 * Elle le retient d'abord, il la débourre, la pousse, et elle reste où elle est tombée. Le lit lui-même est peint dans le décor ; on ne livre ici que le drap, le corps et la laine.
 * Ancre : milieu du bord avant du lit, au sol. Dimensions reprises du plan du dortoir.
 */
import { DORTOIR_SPRITES, PLAN } from '../../src/levels/dortoir.room';
import { compose } from '../../src/art/chars';
import type { Frame } from '../../src/core/types';
import { Painter, hex, noise } from '../paint/kit';
import { M as DECOR } from '../rooms/dortoir.pinceaux';
import { patchwork } from '../rooms/dortoir.nef';
import { type HeroPose, HeroSim, NU, REST, type Rig, buildHero, pinAt, rig } from './hero';
import { YAW, seq } from './hero_clips';
import { type Bone, type V, add, at, clamp, dir, keys, lerp, mad, mix, smooth, type Ease } from './math';
import { type CMat, Mesh } from './mesh';
import { type Capsule, Cloth, breeze } from './cloth';
import { KD, shoot, type Stamp } from './pixel';
import type { Baked, Jobs, Shot } from './types';

const L = PLAN.petitLit, H = L.h, X0 = L.x0 + 3 - DORTOIR_SPRITES.couverture.at.x, X1 = L.x1 - 3 - DORTOIR_SPRITES.couverture.at.x, FOND = -(L.y1 - L.y0) / KD, HZ = 260;
/** la pose, et l'endroit où il se tient (repère du monde) */
interface Pose extends HeroPose { px: number; py: number }
/** Sur le dos, la tête à l'ouest, un peu tournée vers nous ; les deux mains sur l'ourlet. */
const COUCHE: Pose = { ...REST, px: -7.4, py: -15, ryaw: 90 - YAW.s, hx: 0, hy: 2, hz: H + 2.6, hpitch: -84, lean: 7, npitch: 16, nyaw: -46, nroll: 0, rx: -4.2, ry: -7.6, rz: H + 7.6, lx: 1.6, ly: -7.4, lz: H + 8.8, frx: -2.6, fry: 14.2, frz: H + .8, frp: -74, flx: 2.6, fly: 14.6, flz: H + .8, flp: -70, openR: .1, openL: .1 };

const glisse = (r: Rig, d: V): Rig => { const b = (q: Bone): Bone => ({ ...q, o: add(q.o, d) }), v = (q: V) => add(q, d); return { root: b(r.root), hip: b(r.hip), chest: b(r.chest), head: b(r.head), shR: v(r.shR), shL: v(r.shL), elR: v(r.elR), elL: v(r.elL), haR: v(r.haR), haL: v(r.haL), hipR: v(r.hipR), hipL: v(r.hipL), knR: v(r.knR), knL: v(r.knL), anR: v(r.anR), anL: v(r.anL), footR: b(r.footR), footL: b(r.footL) }; };
const squelette = (p: Pose) => glisse(rig(p, YAW.s), [p.px, p.py, 0]);
/** Le matelas est un bloc : l'étoffe se pose dessus, ou pend devant. */
function matelas(c: Cloth, frein: number) {
  for (let k = 0; k < c.p.length; k += 3) {
    if (!c.inv[k / 3]) continue; if (c.p[k + 1]! < FOND + .8) { c.p[k + 1] = FOND + .8; c.v[k + 1] = 0; } if (c.p[k + 1]! < 0) c.p[k] = clamp(c.p[k]!, X0 + .4, X1 - .4);
    const y = c.p[k + 1]!, z = c.p[k + 2]!; if (y > 0 || z > H + .3) continue;
    if (z > H - 3.5 || y < -3) { c.p[k + 2] = H + .3; c.v[k + 2] = Math.max(0, c.v[k + 2]!); c.v[k] = c.v[k]! * frein; c.v[k + 1] = c.v[k + 1]! * frein; } else { c.p[k + 1] = .1; c.v[k + 1] = Math.max(0, c.v[k + 1]!); }
  }
}

// ── la laine ──
const PAS = 1.45, BORD = -16.5, NC = Math.round((X1 - BORD) / PAS) + 1, NR = 31, PAN = 4;
const laine = new Map<unknown, CMat>(), couture = (u: number, v: number) => { const q = patchwork(u, v); return q.t - .56 - .06 * (q.couture ? 1 : 0); };
const piece = (m: { ramp: CMat['ramp'] }): CMat => { let c = laine.get(m); if (!c) { c = { ramp: m.ramp, base: .56, form: 1.5, tex: couture, noLine: true, bias: 1.6 }; laine.set(m, c); } return c; };
const DRAP: CMat = { ramp: DECOR.lin.ramp, base: .7, form: 1, noLine: true, bias: 1.6 };
class Couverture extends Cloth {
  constructor() {
    super(NR + PAN, NC, (i, j) => { const f = i / (NR - 1), y = lerp(FOND + 1, -.4, Math.min(1, f)), b = Math.max(0, 1 - ((y + 19) / 13) ** 2) * (1 - smooth(NC * .72, NC - 2, j)); return i < NR ? [BORD + j * PAS, y, H + .4 + 10 * b] : [BORD + j * PAS, .2, H + .3 - (i - NR + 1) * 1.3]; }, { width: () => PAS, height: () => 1.47, bend: .1 });
  }
  /** Bordée : pan avant, dos et pied pris sous le matelas. `d` (0..1) la débourre depuis la tête. */
  borde(d: number) {
    const j0 = d * (NC + 4), pied = d < .999;
    for (let j = 0; j < NC; j++) { const x = BORD + j * PAS, tenu = j >= j0; for (let i = NR - 1; i < NR + PAN; i++) if (tenu) this.pin(i, j, [x, .2, H + .3 - (i - NR + 1) * 1.3]); else this.free(i, j); if (j >= j0 * .8) this.pin(0, j, [x, FOND + 1, H + .3]); else this.free(0, j); }
    for (let i = 1; i < NR - 1; i++) if (pied) this.pin(i, NC - 1, [X1, lerp(FOND + 1, -.4, i / (NR - 1)), H + .5]); else this.free(i, NC - 1);
  }
  /** Les mains tiennent l'ourlet : tout ce qui est entre elles suit. */
  tire(a: V | null, b: V | null) { const m = NR / 2 | 0; for (let i = m - 5; i <= m + 5; i++) for (const j of [0, 1]) { if (a && b) { const k = (i - m + 5) / 10; this.pin(i, j, add(mix(b, a, k), [j * PAS * .9, 0, -.5 - j * .5])); } else this.free(i, j); } }
  peint(m: Mesh) {
    const g = this.rowsOf(), t0 = m.M.length; m.grid(g, DRAP, (i, j) => [j * PAS + BORD - X0 + 3, i * 1.47 * KD, 0], (i, j) => { const h = g[Math.max(0, i - 2)]![j]!, b = g[Math.min(NR + PAN - 1, i + 2)]![j]!, c = g[i]![j]!, w = g[i]![Math.max(0, j - 2)]!, e = g[i]![Math.min(NC - 1, j + 2)]!; return Math.max(-.16, Math.min(.12, (c[2] - (h[2] + b[2] + w[2] + e[2]) / 4) * .09)) + (i < NR ? clamp((c[2] - H - 4) * .024, -.1, .13) : 0) + (i >= NR ? -.1 : 0) + (i === NR + PAN - 1 ? -.12 : 0); });
    // le rabat du drap, puis les pièces cousues
    for (let i = 0; i < NR + PAN - 1; i++) for (let j = 0; j < NC - 1; j++) if (j > 2) { const c = piece(patchwork((j + .5) * PAS + BORD - X0 + 3, (i + .5) * 1.47 * KD).m), k = t0 + (i * (NC - 1) + j) * 2; m.M[k] = m.M[k + 1] = c; }
  }
}

/** Corps et étoffes, dans le lit puis devant. */
class Dormeur extends HeroSim {
  laine = new Couverture();
  constructor(p: Pose) { super(p, YAW.s, { gust: 0, period: 3, wind: [0, 0, 0], ground: [0, 0, 0], tail: [4, 30, 0], tailGust: 0 }); const d: V = [p.px, p.py, 0]; for (const c of [this.cape, ...this.tails]) for (let k = 0; k < c.p.length; k++) c.p[k]! += d[k % 3]!; }
  avance(p: Pose, dt: number, o: Couvre) {
    const r = squelette(p), caps = this.caps(r), rien = () => [0, 0, 0] as V, leger = breeze([0, 0, 0], 5 * o.air, 3); this.t += dt;
    for (let j = 0; j < NU; j++) this.cape.pin(0, j, add(pinAt(rig(p, YAW.s), p, j), [p.px, p.py, 0]));
    this.cape.step(dt, this.t, { gravity: 230, drag: 6, wind: leger, ground: [0, 0, 0], friction: .3, grip: o.colle }, caps); matelas(this.cape, .985);
    const cou = at(r.chest, [1.2, -2.6, 9.7]), sd = dir(r.chest, [0, 0, 1]);
    this.tails.forEach((c, k) => { for (let j = 0; j < 3; j++) c.pin(0, j, mad(add(cou, dir(r.chest, [k * .9, 0, -k * .8])), sd, -(j - 1) * .8)); c.step(dt, this.t, { gravity: 120, drag: 7, wind: o.air > .5 ? breeze([26 * .8, -9, 0], 11, 3, k * 1.3 + 1) : rien, ground: [0, 0, 0], friction: .5 }, [{ a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: 4.4, rb: 4.7 }, { a: at(r.head, [0, 0, 2]), b: at(r.head, [0, 0, 5]), ra: 4.4, rb: 4.4 }]); matelas(c, .97); });
    const pieds: Capsule[] = [r.footR, r.footL].map(f => ({ a: at(f, [0, -.6, 1]), b: at(f, [0, 2.6, 1]), ra: 1.8, rb: 1.6 })), sous: Capsule[] = [...caps.slice(0, o.bras ? 10 : 6).map(c => ({ ...c, ra: c.ra + .9, rb: c.rb + .9 })), { a: at(r.chest, [-3.4, .6, 8.4]), b: at(r.chest, [3.4, .6, 8.4]), ra: 3.6, rb: 3.6 }, ...pieds, ...o.pli];
    const W = this.laine; W.borde(o.debourre); const [a, b] = [o.tient(r, 0), o.tient(r, 1)]; W.tire(a, b);
    W.step(dt, this.t, { gravity: 210, drag: 6, wind: rien, ground: [0, 0, 0], friction: .6, grip: .3 }, sous); matelas(W, .72);
    return r;
  }
}
interface Couvre { /** 0 bordée .. 1 libre */ debourre: number; /** où sont les deux coins de l'ourlet, s'il les tient */ tient: (r: Rig, k: 0 | 1) => V | null; /** l'air remue de nouveau ses étoffes, une fois debout */ air: number; /** couché, la cape reste refermée sur lui */ colle: number; /** les bras passent par-dessous */ bras: boolean; pli: Capsule[] }

/** Le drap nu, là où la laine l'a découvert : peint comme le décor, au même tramage. */
const AX = 34, AY = 35, drap = ((): Frame => {
  const p = new Painter(70, 42), t = (u: number, v: number) => .54 + (noise(u * .16, v * .3, 7) - .5) * .22 - (noise(u * .5 + v * .3, v * .2, 3) > .66 ? .12 : 0);
  for (let x = AX + X0 + 10; x < AX + X1; x++) { const u = x - AX - X0; for (let y = 1; y < L.y1 - L.y0; y++) p.put(x, AY - (L.y1 - L.y0) + y - H, DECOR.lin, t(u, y), 0, 1, H); for (let z = 8; z <= H; z++) p.put(x, AY - z, DECOR.lin, .5 - (z === 8 ? .18 : 0), 0, z === 8 ? -.5 : 0, z); }
  return { surface: p.s, ax: AX, ay: AY };
})();
const BELL: Stamp['key'] = { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } };
const cadre = { w: 110, h: 76, ax: 50, ay: 58 };
function vue(sim: Dormeur, r: Rig | null): Shot {
  const m = new Mesh(); if (r) buildHero(m, r, sim); sim.laine.peint(m);
  const hip = r && add(r.hip.o, dir(r.hip, [-2.4, 3.6, .6]));
  return { frame: compose(drap, shoot(m, { ...cadre, stamps: hip ? [{ rows: ['.d.', 'dHb', 'dBb'], key: BELL, at: hip, ax: 1, ay: 0, bias: .9 }] : [] })), ...(r ? { hand: [r.haR[0], r.haR[1] * KD, r.haR[2]] as V } : {}) };
}
const BORDE: Couvre = { debourre: 0, tient: () => null, air: 0, colle: .92, bras: false, pli: [] };
const installe = () => { const s = new Dormeur(COUCHE); let r!: Rig; for (let k = 0; k < 1.3 * HZ; k++) r = s.avance(COUCHE, 1 / HZ, BORDE); return { s, r }; };

/** Il dort : presque rien ne bouge. La tête cherche sa place, une main se referme sur l'ourlet. */
function dort(): Baked {
  const n = 40, fps = 6, pose = seq(n, COUCHE, [[8, {}], [12, { nyaw: -50, npitch: 17 }], [21, {}], [23, { rx: -3.2, rz: H + 8.9 }], [25, { rx: -3.7, rz: H + 8.1 }], [32, {}], [39, COUCHE]]) as (t: number) => Pose, { s } = installe(), shots: Shot[] = [];
  for (let i = 0; i < n; i++) { let r = squelette(pose(i / (n - 1))); for (let q = 0; q < HZ / fps; q++) r = s.avance(pose(Math.min(1, (i + q * fps / HZ) / (n - 1))), 1 / HZ, BORDE); shots.push(vue(s, r)); }
  return { fps, loop: true, shots };
}

/** rejetée, elle garde du gonflant : ce que des plis pressés les uns contre les autres auraient d'épaisseur. Centres sous le drap : la laine s'y pose, elle n'en est pas chassée */
const BOUCHON: [V, V, number][] = [[[17, -30, H - 2], [19, -18, H - 1.4], 6.4], [[14, -19, H - 2.4], [18.5, -8, H - 2.6], 5.8]];
const FPS = 13, N = 100;
type Cle = [number, Partial<Pose>, Ease?];
const ASSIS: Partial<Pose> = { hpitch: -8, lean: 14, npitch: 4, hz: H + 2.9, hy: 1.6, nyaw: 0, rx: -4.6, ry: 7, rz: H + 6, lx: 4.6, ly: 7, lz: H + 6 };
/** le bord du lit : les jambes pendent, les mains à plat de chaque côté */
const AU_BORD: Partial<Pose> = { px: 2, py: -6, ryaw: 0, hy: 0, hz: H + 2.9, hpitch: -4, lean: 14, frx: -2.4, fry: 7.4, frz: 4.8, frp: 16, flx: 2.4, fly: 7, flz: 5.4, flp: 20, rx: -6, ry: 2.4, rz: H + 1.4, lx: 6, ly: 2.4, lz: H + 1.4 };
const LEVE: Cle[] = [
  // les yeux d'abord : rien d'autre ne bouge
  [6, {}], [11, { nyaw: -8, npitch: 6 }], [17, {}], [20, { nyaw: 14 }], [24, {}],
  // il veut se redresser, la couverture dit non
  [28, { hpitch: -72, lean: 20, npitch: 20, nyaw: 0 }, 'out'], [31, { hpitch: -74, lean: 18 }], [34, { hpitch: -84, lean: 7, npitch: 12 }, 'in'], [38, { npitch: 26 }],
  // les mains la font glisser jusqu'à la taille, et cette fois le dos suit
  [40, { rx: -4, ry: -6, rz: H + 9.5, lx: 4, ly: -6, lz: H + 9.5 }], [46, { hpitch: -60, lean: 16, ry: 3, rz: H + 9, ly: 3, lz: H + 9 }, 'in'], [51, ASSIS], [53, { lean: 11 }],
  [57, { nyaw: -44, npitch: 8 }], [61, {}],
  // il la rejette au pied du lit, d'un seul geste
  [64, { nyaw: 0, npitch: 10, ry: 13, rz: H + 10.6, ly: 13, lz: H + 10.6, lean: 26, fry: 11, fly: 11, frp: -40, flp: -40 }, 'in'], [66, { ry: 9, rz: H + 6, ly: 9, lz: H + 6, lean: 16 }],
  [69, { ...AU_BORD, ryaw: 40, py: -11, px: -1, frz: H + 2, flz: H + 2, fry: 9.6, fly: 9.6, frp: -20, flp: -20 }], [73, { ...AU_BORD, npitch: 18 }], [75, { frz: 5.4, flz: 4.6, fry: 6.8, fly: 7.8 }], [77, { frz: 4.6, flz: 5.2, fry: 7.6, fly: 7 }], [79, { npitch: 8 }],
  // les pieds trouvent le sol, le poids passe dessus ; un petit pas
  [82, { py: 4, hz: 12.4, hy: -1.4, lean: 22, npitch: 6, frz: 0, flz: 0, frp: 0, flp: 0, fry: .4, fly: -.6, rx: -5.4, ry: -1, rz: 12, lx: 5.4, ly: -1, lz: 12 }, 'in'], [84, { hz: 13.6, lean: 9, hy: 0 }], [86, { ...REST, py: 9, px: 2, fry: 4.4, fly: -5, frz: .6, flp: 20, hz: 13.8, lean: 7 }], [88, { py: 14, fry: -.6, frz: 0, fly: -1.4, flz: 1.6, flp: 8 }], [90, { ...REST, py: 14 }], [99, {}],
];
const lever = keys<Pose>(COUCHE, [[0, {}], ...LEVE]);
function* reveil() {
  const { s } = installe(); let r = squelette(COUCHE);
  for (let i = 0; i < N; i++) {
    yield { s, r }; if (i < N - 1) for (let q = 0; q < HZ / FPS; q++) {
      const f = i + q * FPS / HZ, tient = f > 39 && f < 64.3;
      r = s.avance(lever(f), 1 / HZ, { debourre: smooth(39, 47, f) * .55 + smooth(61.5, 64, f) * .45, air: smooth(82, 88, f), colle: .92 * (1 - smooth(64, 74, f)), bras: f > 39, tient: (g, k) => (tient ? (k ? g.haL : g.haR) : null), pli: f > 62 ? BOUCHON.map(([a, b, q]) => ({ a, b, ra: q * smooth(62, 67, f), rb: q * .8 * smooth(62, 67, f) })) : [] });
    }
  }
}
const leve = (): Baked => ({ fps: FPS, loop: false, shots: Array.from(reveil(), ({ s, r }) => vue(s, r)), events: { 26: 'retient', 42: 'tire', 63: 'rejette', 82: 'pieds', 86: 'pas', 90: 'pas' } });
const vide = (): Baked => { let s!: Dormeur; for (const q of reveil()) s = q.s; return { fps: 1, loop: true, shots: [vue(s, null)] }; };
export const litJobs = (): Jobs => ({ lit_dort_s: dort, lit_reveil_s: leve, lit_vide_s: vide });
