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
import { type HeroPose, HeroSim, M as MAT, NU, REST, type Rig, buildHero, pinAt, rig } from './hero';
import { YAW, attendNu, breath, repris, seq } from './hero_clips';
import { type Bone, type V, add, at, clamp, cross, deg, dir, dot, keys, len, lerp, mad, mix, norm, smooth, sub, TAU, type Ease } from './math';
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

// ── l'écharpe ──
/** Où les pans quittent le col, en degrés autour du cou : couché, sous le menton, du côté qu'on voit ; debout, dans la nuque, comme partout ailleurs. */
const SOUS_MENTON = -34, NUQUE = -205;
/** Comment on l'a couchée : le grand pan sur la laine, le petit sur l'oreiller. */
const COUCHEE: V[] = [[11, 12, 0], [1, 10, 0]];
/** L'oreiller est peint dans le décor ; l'étoffe, elle, doit savoir qu'il est là. */
const oreiller = (x: number, y: number) => { const q = (Math.abs(x + 19) / 5.6) ** 3 + (Math.abs(y + 19) / 14) ** 3; return q >= 1 ? 0 : H + 1 + 3 * Math.sqrt(1 - q); };
/** Laine contre laine : tant qu'on ne tire pas assez fort, ça ne glisse pas. `n` et `creux` : de combien l'étoffe s'est enfoncée, et vers où en sortir ; `v` : le support bouge. */
function appui(c: Cloth, k: number, n: V, creux: number, v: V, dt: number) {
  const q: V = [0, 1, 2].map(a => c.p[k + a]! - c.q[k + a]! - v[a]! * dt) as V, dn = dot(q, n), t = mad(q, n, -dn), l = len(t), g = l < 1.2 * creux ? 1 : .8 * creux / l;
  for (let a = 0; a < 3; a++) { c.p[k + a] = c.p[k + a]! + n[a]! * creux - t[a]! * g; c.v[k + a] = clamp((c.p[k + a]! - c.q[k + a]!) / dt, -200, 200); }
}
/** Un pan posé sur la laine et sur l'oreiller : ils le portent, il les suit. */
function pose(c: Cloth, w: Cloth | null, dt: number) {
  for (let e = 0; e < c.n; e++) {
    if (!c.inv[e]) continue; const k = e * 3, x = c.p[k]!, y = c.p[k + 1]!, z = c.p[k + 2]!; let m = -1, best = 12;
    if (w) for (let q = 0; q < w.p.length; q += 3) { const a = w.p[q]! - x; if (a > 3.4 || a < -3.4) continue; const b = w.p[q + 1]! - y, d = a * a + b * b + (w.p[q + 2]! - z) ** 2; if (d < best) { best = d; m = q; } }
    if (w && m >= 0) {
      const i = m / 3 / w.cols | 0, j = m / 3 % w.cols, n = norm(cross(sub(w.get(i, Math.min(w.cols - 1, j + 1)), w.get(i, Math.max(0, j - 1))), sub(w.get(Math.min(w.rows - 1, i + 1), j), w.get(Math.max(0, i - 1), j))));
      const h = dot([x - w.p[m]!, y - w.p[m + 1]!, z - w.p[m + 2]!], n); if (h < .5 && best - h * h < 1.5) appui(c, k, n, .5 - h, [w.v[m]!, w.v[m + 1]!, w.v[m + 2]!], dt);
    }
    const o = oreiller(c.p[k]!, c.p[k + 1]!); if (c.p[k + 2]! < o) appui(c, k, [0, 0, 1], o - c.p[k + 2]!, [0, 0, 0], dt);
  }
}

/** Corps et étoffes, dans le lit puis devant. */
class Dormeur extends HeroSim {
  laine = new Couverture();
  constructor(p: Pose) {
    super(p, YAW.s, { gust: 0, period: 3, wind: [0, 0, 0], ground: [0, 0, 0], tail: [4, 30, 0], tailGust: 0 }); const d: V = [p.px, p.py, 0]; for (let k = 0; k < this.cape.p.length; k++) this.cape.p[k]! += d[k % 3]!;
  }
  /** étendue sur ce qu'elle trouve : la laine, qui a déjà pris la forme du corps, l'épaule, l'oreiller */
  etendre(r: Rig) {
    const w = this.laine, bras = Array.from({ length: 13 }, (_, i) => i < 6 ? mix(r.shR, r.elR, i / 6) : mix(r.elR, r.haR, (i - 6) / 6)), dessus = (x: number, y: number) => {
      let s = 0, t = 0; for (let q = 0; q < w.p.length; q += 3) { const d = Math.hypot(w.p[q]! - x, w.p[q + 1]! - y); if (d < 1.6) { const g = (1.6 - d) ** 2; s += g; t += g * w.p[q + 2]!; } }
      return .6 + Math.max(H, oreiller(x, y), s ? t / s : 0, ...bras.map(b => { const d = Math.hypot(b[0] - x, b[1] - y); return d < 2.2 ? b[2] + Math.sqrt(4.84 - d * d) : 0; }));
    };
    this.tails.forEach((c, k) => {
      const o = this.noeud(r, k, 0), s = norm(COUCHEE[k]!), t: V = [s[1], -s[0], 0], l = [15, 11][k]! / 12; let q: V = [o[0], o[1], Math.max(o[2], dessus(o[0], o[1]))]; c.v.fill(0);
      for (let i = 0; i < c.rows; i++) {
        for (let j = 0; j < 3; j++) { const e = mad(q, t, (j - 1) * 1.1), f = c.id(i, j) * 3; c.p[f] = e[0]; c.p[f + 1] = e[1]; c.p[f + 2] = dessus(e[0], e[1]); }
        let d = l; for (let a = 0; a < 6; a++) { const n = mad(q, s, d), g = len(sub([n[0], n[1], dessus(n[0], n[1])], q)); d *= l / g; } q = mad(q, s, d); q[2] = dessus(q[0], q[1]);
      }
    });
  }
  /** d'où part le pan k ; `leve` 0 couché .. 1 debout */
  private noeud(r: Rig, k: number, leve: number): V { const a = lerp(SOUS_MENTON, NUQUE, leve) * deg; return add(at(r.chest, [2.84 * Math.sin(a), 2.87 * Math.cos(a), lerp(10.8, 9.7, leve)]), dir(r.chest, [k * lerp(-.9, .9, leve), 0, -k * .8])); }
  echarpe(r: Rig, dt: number, o: Couvre) {
    const rien = () => [0, 0, 0] as V, sd = dir(r.chest, [0, 0, 1]);
    this.tails.forEach((c, k) => { for (let j = 0; j < 3; j++) c.pin(0, j, mad(this.noeud(r, k, o.noeud), sd, -(j - 1) * .8)); c.step(dt, this.t, { gravity: lerp(300, 120, o.air), drag: lerp(5, 7, o.air), wind: o.air > .5 ? breeze([26 * .8, -9, 0], 11, 3, k * 1.3 + 1) : rien, ground: [0, 0, 0], friction: .5 }, [{ a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: 4.4, rb: 4.7 }, { a: at(r.head, [0, 0, 2]), b: at(r.head, [0, 0, 5]), ra: 4.4, rb: 4.4 }, ...(!o.bras ? [{ a: r.shR, b: r.elR, ra: 2.2, rb: 1.9 }, { a: r.elR, b: r.haR, ra: 1.9, rb: 1.6 }] : [])]); matelas(c, .97); pose(c, o.bras ? null : this.laine, dt); });
  }
  /** Debout, cape et écharpe finissent là où l'attente les prend : la cape retombe par-dessus ses bras. `reste` secondes avant d'y être, sur `sur`. */
  private rejoint(d: V, reste: number, sur: number, dt: number) {
    const but = repris(attendNu(), 's', 0).sim, k = Math.min(1, 2 * dt / (reste + dt)) * smooth(0, .5, 1 - reste / sur);
    for (const [c, b] of [[this.cape, but.cape], ...this.tails.map((c, i) => [c, but.tails[i]!])] as [Cloth, Cloth][]) for (let i = 0; i < c.p.length; i++) c.p[i]! += (b.p[i]! + d[i % 3]! - c.p[i]!) * k;
  }
  avance(p: Pose, dt: number, o: Couvre) {
    const r = squelette(p), caps = this.caps(r), rien = () => [0, 0, 0] as V, leger = breeze([0, 0, 0], 5 * o.air, 3); this.t += dt;
    for (let j = 0; j < NU; j++) this.cape.pin(0, j, add(pinAt(rig(p, YAW.s), p, j), [p.px, p.py, 0]));
    this.cape.step(dt, this.t, { gravity: 230, drag: 6, wind: leger, ground: [0, 0, 0], friction: .3, grip: o.colle }, o.attend ? caps.slice(0, 6) : caps); matelas(this.cape, .985);
    this.echarpe(r, dt, o); if (o.attend) this.rejoint([p.px, p.py, 0], ...o.attend, dt);
    const pieds: Capsule[] = [r.footR, r.footL].map(f => ({ a: at(f, [0, -.6, 1]), b: at(f, [0, 2.6, 1]), ra: 1.8, rb: 1.6 })), air = o.souffle ?? 0, sous: Capsule[] = [...caps.slice(0, o.bras ? 10 : 6).map((c, i) => ({ ...c, ra: c.ra + .9, rb: c.rb + .9 + (i ? 0 : air) })), { a: at(r.chest, [-3.4, .6, 8.4]), b: at(r.chest, [3.4, .6, 8.4]), ra: 3.6 + air, rb: 3.6 + air }, ...pieds, ...o.pli];
    const W = this.laine; W.borde(o.debourre); const [a, b] = [o.tient(r, 0), o.tient(r, 1)]; W.tire(a, b);
    W.step(dt, this.t, { gravity: 210, drag: 6, wind: rien, ground: [0, 0, 0], friction: .6, grip: .3 }, sous); matelas(W, .72);
    return r;
  }
}
interface Couvre { /** 0 bordée .. 1 libre */ debourre: number; /** où sont les deux coins de l'ourlet, s'il les tient */ tient: (r: Rig, k: 0 | 1) => V | null; /** l'air remue de nouveau ses étoffes, une fois debout */ air: number; /** couché, la cape reste refermée sur lui */ colle: number; /** les bras passent par-dessous */ bras: boolean; pli: Capsule[]; /** le noeud de l'écharpe : 0 sous le menton .. 1 dans la nuque */ noeud: number; /** debout : secondes avant que l'attente le prenne, et sur combien ses étoffes la rejoignent */ attend?: [number, number]; /** ce que l'air soulève de sa poitrine, en px */ souffle?: number }

/** Le drap nu, là où la laine l'a découvert : peint comme le décor, au même tramage. */
const AX = 34, AY = 35, drap = ((): Frame => {
  const p = new Painter(70, 42), t = (u: number, v: number) => .54 + (noise(u * .16, v * .3, 7) - .5) * .22 - (noise(u * .5 + v * .3, v * .2, 3) > .66 ? .12 : 0);
  for (let x = AX + X0 + 10; x < AX + X1; x++) { const u = x - AX - X0; for (let y = 1; y < L.y1 - L.y0; y++) p.put(x, AY - (L.y1 - L.y0) + y - H, DECOR.lin, t(u, y), 0, 1, H); for (let z = 8; z <= H; z++) p.put(x, AY - z, DECOR.lin, .5 - (z === 8 ? .18 : 0), 0, z === 8 ? -.5 : 0, z); }
  return { surface: p.s, ax: AX, ay: AY };
})();
const BELL: Stamp['key'] = { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } };
const cadre = { w: 110, h: 76, ax: 50, ay: 58 };
/** `sur` : de combien l'écharpe avance vers nous, tant qu'elle est posée sur la laine */
function vue(sim: Dormeur, r: Rig | null, sur = 0): Shot {
  const m = new Mesh(), pan = { ...MAT.pan!, bias: 3.6 * sur }; if (r) buildHero(m, r, sim); if (sur) m.M.forEach((c, i) => { if (c === MAT.pan) m.M[i] = pan; }); sim.laine.peint(m);
  const hip = r && add(r.hip.o, dir(r.hip, [-2.4, 3.6, .6]));
  return { frame: compose(drap, shoot(m, { ...cadre, stamps: hip ? [{ rows: ['.d.', 'dHb', 'dBb'], key: BELL, at: hip, ax: 1, ay: 0, bias: .9 }] : [] })), ...(r ? { hand: [r.haR[0], r.haR[1] * KD, r.haR[2]] as V } : {}) };
}
const BORDE: Couvre = { debourre: 0, tient: () => null, air: 0, colle: .92, bras: false, pli: [], noeud: 0 };
const installe = () => { const s = new Dormeur(COUCHE); let r!: Rig; for (let k = 0; k < 1.3 * HZ; k++) r = s.avance(COUCHE, 1 / HZ, BORDE); s.etendre(r); for (let k = 0; k < 2 * HZ; k++) s.echarpe(r, 1 / HZ, BORDE); return { s, r }; };

/** Il dort : presque rien ne bouge. La tête cherche sa place, une main se referme sur l'ourlet ; deux souffles par boucle, que la laine et l'écharpe suivent. */
const NUIT = 40, NUIT_FPS = 6, reve = seq(NUIT, COUCHE, [[8, {}], [12, { nyaw: -50, npitch: 17 }], [21, {}], [23, { rx: -3.2, rz: H + 8.9 }], [25, { rx: -3.7, rz: H + 8.1 }], [32, {}], [39, COUCHE]]) as (t: number) => Pose;
function* dormir(s: Dormeur) {
  for (let i = 0; i < NUIT; i++) { yield squelette(reve(i / (NUIT - 1))); for (let q = 0; q < HZ / NUIT_FPS; q++) { const f = i + q * NUIT_FPS / HZ; s.avance(reve(Math.min(1, f / (NUIT - 1))), 1 / HZ, { ...BORDE, souffle: .45 * smooth(0, 1, .5 - .5 * Math.cos(f / NUIT * 2 * TAU)) }); } }
}
/** Une première nuit pour rien : les étoffes finissent de se tasser, et la boucle se referme. */
const endormi = () => { const { s } = installe(); for (const _ of dormir(s)); return s; };
const dort = (): Baked => { const s = endormi(); return { fps: NUIT_FPS, loop: true, shots: Array.from(dormir(s), r => vue(s, r, 1)) }; };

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
  [82, { py: 4, hz: 12.4, hy: -1.4, lean: 22, npitch: 6, frz: 0, flz: 0, frp: 0, flp: 0, fry: .4, fly: -.6, rx: -5.4, ry: -1, rz: 12, lx: 5.4, ly: -1, lz: 12 }, 'in'], [84, { hz: 13.6, lean: 9, hy: 0 }], [86, { ...REST, py: 9, px: 2, fry: 4.4, fly: -5, frz: .6, flp: 20, hz: 13.8, lean: 7 }], [88, { py: 14, fry: -.6, frz: 0, fly: -1.4, flz: 1.6, flp: 8 }], [90, { ...REST, py: 14 }], [99, breath(0, REST)],
];
const lever = keys<Pose>(COUCHE, [[0, {}], ...LEVE]);
function* reveil() {
  const { s } = installe(), nuit = endormi().tails; let r = squelette(COUCHE); s.tails.forEach((c, k) => { c.p.set(nuit[k]!.p); }); // l'écharpe est là où la nuit l'a laissée
  for (let i = 0; i < N; i++) {
    yield { s, r }; if (i < N - 1) for (let q = 0; q < HZ / FPS; q++) {
      const f = i + q * FPS / HZ, tient = f > 39 && f < 64.3;
      r = s.avance(lever(f), 1 / HZ, { debourre: smooth(39, 47, f) * .55 + smooth(61.5, 64, f) * .45, air: smooth(82, 88, f), colle: .92 * (1 - smooth(64, 74, f)), noeud: smooth(41, 52, f) * .8 + smooth(64, 74, f) * .2, bras: f > 39, attend: f > 84 ? [(N - 1 - f) / FPS, (N - 1 - 84) / FPS] : undefined, tient: (g, k) => (tient ? (k ? g.haL : g.haR) : null), pli: f > 62 ? BOUCHON.map(([a, b, q]) => ({ a, b, ra: q * smooth(62, 67, f), rb: q * .8 * smooth(62, 67, f) })) : [] });
    }
  }
}
const leve = (): Baked => ({ fps: FPS, loop: false, shots: Array.from(reveil(), ({ s, r }, i) => vue(s, r, 1 - smooth(42, 50, i))), events: { 26: 'retient', 42: 'tire', 63: 'rejette', 82: 'pieds', 86: 'pas', 90: 'pas' } });
const vide = (): Baked => { let s!: Dormeur; for (const q of reveil()) s = q.s; return { fps: 1, loop: true, shots: [vue(s, null)] }; };
export const litJobs = (): Jobs => ({ lit_dort_s: dort, lit_reveil_s: leve, lit_vide_s: vide });
