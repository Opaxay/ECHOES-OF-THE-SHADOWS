/**
 * QUAND UN GÉANT À CLOCHE NOUS TROUVE. Deux gestes, et rien d'une caresse : un doigt de pierre qui touche la petite cloche, une seule fois, pour savoir ;
 * et la grande cloche qu'il s'arrache des épaules, qu'il abat sur nous, et sur laquelle il se laisse tomber de tout son poids.
 * Le cou n'est jamais nu : un fourreau de linceul monte des épaules dans la bouche de bronze, et s'étire avec elle.
 * Vers l'ouest, c'est le miroir. Les chiffres que le jeu doit connaître sont dans src/art/prise.ts.
 */
import { M, VSim, bellBone, type VPose, type VRig } from './veilleur';
import { P, bake, capOf, envers, seq, type Act } from './veilleur_clips';
import { M as HEROS } from './hero';
import type { CMat, Mesh } from './mesh';
import { ROOT, type V, add, at, child, clamp, deg, dir, dot, keys, lerp, mad, mix, mul, norm, smooth, sub } from './math';
import { AVALE, EFFLEURE } from '../../src/art/prise';
import { SQUASH, torsoYaw } from '../../src/art/stride';
import type { Jobs } from './types';

const ouest = (cap: number) => Math.cos(cap) < 0;
/** Plié en deux au-dessus de quelque chose de petit : le geste finit là d'où l'autre part. */
const PENCHE: Partial<VPose> = { hz: 30.4, hpitch: 5, lean: 30, bp: 22, rx: -13, ry: 22, rz: 27, lx: 13, ly: 19, lz: 24, rc: .2, lc: .25, rb: -14, lb: -8, elb: .55 };

// ── le soupçon ──
/** Un point de l'écran autour de ses pieds, vers l'est (x, y au sol, z), dans le repère de son corps. */
export const point = (x: number, y: number, z: number): V => { const w = torsoYaw(0), Y = y / SQUASH, c = Math.cos(w), s = Math.sin(w); return [x * c - Y * s, x * s + Y * c, z]; };
/** Là où le doigt touche : le flanc de la petite cloche, à mi-hauteur, du côté du géant. */
const FLANC = point(EFFLEURE.ecart - EFFLEURE.cloche.x - 5, EFFLEURE.cloche.y - EFFLEURE.y, EFFLEURE.cloche.z + 4.5);
/** le bout du doigt : combien il lui manque pour toucher, px ; de combien il est au-dessus. pli : le doigt replié 0..1 */
export interface Doigt { loin: number; haut: number; pli: number }
const doigt = keys<Doigt>({ loin: 24, haut: 16, pli: 1 }, [[0, {}], [6, {}], [11, { loin: 9, haut: 7, pli: .25 }], [13, { loin: 6.5, haut: 5 }], [15, { loin: 7.5, haut: 5.4 }], [18, { loin: 0, haut: 0, pli: 0 }, 'in'], [19, { loin: -1 }, 'lin'], [21, { loin: 4.6, haut: 2, pli: .1 }, 'out'], [33, { loin: 4, haut: 2.4 }], [38, { loin: 17, haut: 13, pli: .8 }], [45, { loin: 26, haut: 16, pli: 1 }]]);
const bout = (i: number): V => { const d = doigt(i); return [FLANC[0] + d.loin * .18, FLANC[1] - d.loin * .84, FLANC[2] + d.haut]; };
/** la main se tient derrière son doigt, un peu au-dessus. C'est celle du fond : le linceul retombe sur l'autre, qui s'appuie sur sa cuisse */
export const POIGNET: V = [-1.2, -13.4, 8.2];
const soupcon = seq(EFFLEURE.n, P({}), [
  [6, { hz: 30, hy: -1, hpitch: 7, lean: 38, bp: 24, rx: -13, ry: 13, rz: 27, rc: .5, elb: .3 }], [10, { bp: 17, by: 9, br: 5, lean: 39, elb: .12 }], [18, { hz: 29, lean: 44, bp: 13, by: 12, br: 8, twist: -7 }, 'io'],
  // la note : il se fige, puis sa cloche descend dessus comme une oreille
  [20, { bp: 11, lean: 43 }, 'out'], [27, { hz: 27.6, hpitch: 10, bp: 16, br: 21, by: 24, lean: 49 }], [33, { br: 23, by: 25, lean: 49.6 }], [38, { hz: 31, hpitch: 5, lean: 32, bp: 14, br: 6, by: 6, twist: -2, rx: -15, rz: 26, elb: .3 }], [45, P({})]]);
const effleure = (t: number, cap: number): VPose => {
  const i = t * (EFFLEURE.n - 1), p = soupcon(t), k = smooth(3, 9, i) * (1 - smooth(37, 44, i)), b = bout(i), q = add(b, POIGNET), m = (a: number, c: number) => lerp(a, c, k), r: VPose = { ...p, lx: m(p.lx, q[0]), ly: m(p.ly, q[1]), lz: m(p.lz, q[2]), lc: m(p.lc, .95), lb: m(p.lb, -30) }; return ouest(cap) ? envers(r) : r;
};
/** L'index seul, tendu : trois phalanges, une articulation au milieu. La main peinte garde les autres repliés. */
export function index(m: Mesh, r: VRig, i: number, cap: number, ou = bout, plie: (i: number) => number = i => doigt(i).pli, fin = 36) {
  const k = smooth(5, 10, i) * (1 - smooth(fin, fin + 5, i)); if (k <= .02) return; const o = ouest(cap), s = o ? 0 : 1, b = ou(i), T = at(r.root, [o ? -b[0] : b[0], b[1], b[2]]), H = r.ha[s], v = sub(T, H), f = dir(r.root, [0, 1, 0]), K = add(add(H, mul(norm(v), 5.2)), mul(f, .8)), up: V = [0, 0, 1], pli = plie(i);
  const J = add(mix(K, T, .46), add(mul(up, 1.5 + 2.4 * pli), mul(f, .6))), Q = add(mix(K, T, .78), mul(up, .8 + 1.2 * pli)), E = mix(K, T, k); m.limb(K, mix(K, J, k), 1.35, 1.15, M.doigt, { seg: 8 }); m.limb(mix(K, J, k), mix(K, Q, k), 1.15, .95, M.doigt, { seg: 8 }); m.limb(mix(K, Q, k), E, .95, .62, M.doigt, { seg: 8 });
}

// ── la prise ──
/** ses poignets sur sa propre cloche : écart, avance et hauteur depuis la bouche. avant, z : où il la porte, une fois qu'il l'abat. tenue : ses mains sont dessus */
interface Bronze { ox: number; oy: number; oz: number; avant: number; z: number; tenue: number }
const N = AVALE.n, A = AVALE.avant;
const CORPS = seq(N, P(PENCHE), [
  // il se redresse, plus haut que d'habitude : on croit qu'il s'en va
  [4, { hz: 34.6, hpitch: 1, lean: 7, bp: -6, up: 2, rx: -23, ry: 9, rz: 52, lx: 23, ly: 8, lz: 52, rc: .05, lc: .05, elb: .9 }], [6, { hz: 33.6, lean: 10, bp: 6, up: 0, rc: .5, lc: .5 }, 'in'],
  // il tire dessus : elle résiste, puis vient
  [9, { hz: 30.6, lean: 14, bp: 4 }], [13, { hz: 36, hy: -3, hpitch: -4, lean: -9, up: 17, bz: 2, bp: -34, fry: 5, fly: -8 }, 'out'], [16, { hz: 36.4, lean: -12, up: 19, bp: -40 }],
  [18, { hz: 32, hy: 0, hpitch: 10, lean: 28, up: 14, bp: -14, bz: 0 }, 'in'], [20, { hz: 27, hy: 2, hpitch: 25, lean: 44, bp: 0, fry: 13, fly: -13, flp: 18, flz: .4 }, 'lin'], [21, { hz: 27.8 }], [22, { hz: 27.2 }],
  // tout le corps se hisse au-dessus d'elle, sur la pointe des pieds
  [27, { hz: 36.4, hy: 5, hpitch: 22, lean: 32, frp: 14, flp: 38, flz: 1.2 }, 'out'], [28.6, { hz: 37 }],
  [30, { hz: 23, hy: 2, hpitch: 48, lean: 45, frp: 0, flp: 30, flz: .8, fly: -15 }, 'in'], [31, { hz: 24.4 }, 'out'], [32, { hz: 22.6 }, 'in'],
  // et il appuie encore, en tournant, comme on écrase une braise
  [36, { hz: 21.8, by: 16, br: 3 }], [40, { hz: 21.2, by: -15, br: -3 }], [44, { by: -4, br: 0, hz: 21.4 }], [52, { hz: 22, by: 0 }]]);
const BRONZE = keys<Bronze>({ ox: 13.6, oy: 1, oz: 0, avant: 0, z: 0, tenue: 0 }, [[0, {}], [4, {}], [6, { tenue: 1 }, 'in'], [13, { oz: -1 }], [17, { avant: 14, z: 73 }], [18, { avant: 23, z: 57, oz: 2, oy: -2 }, 'lin'], [19, { avant: A - 2, z: 32, oz: 5, oy: -4 }, 'lin'], [20, { avant: A, z: 10, oz: 9, oy: -5, ox: 13 }, 'lin'], [21, { z: 12 }], [22, { z: 10.6 }],
  [27, { z: 12.4, oz: 11 }], [28.6, { z: 12.8 }], [30, { z: 0, oz: 5, ox: 14 }, 'in'], [31, { z: .7 }], [32, { z: 0 }], [52, {}]]);
/** Où est le cou, devant ses pieds et en hauteur, dans une pose donnée (vrig, veilleur.ts). */
const cou = (p: VPose, up: number): [number, number] => { const h = p.hpitch * deg, a = h + p.lean * deg; return [p.hy + 5 * Math.sin(h) + 2.2 * Math.cos(a) + (27 + up) * Math.sin(a), p.hz + 5 * Math.cos(h) - 2.2 * Math.sin(a) + (27 + up) * Math.cos(a)]; };
/** Le corps se plie autour de la cloche, et non l'inverse : dès qu'elle tombe, c'est elle qui dit où il est. */
const prise = (t: number, cap: number): VPose => {
  const i = t * (N - 1), b = BRONZE(i), k = smooth(16.6, 18, i); let p = CORPS(t);
  if (k > 0) { const a = (p.hpitch + p.lean) * deg, up = lerp(p.up, clamp((b.avant - cou(p, 0)[0]) / Math.max(.3, Math.sin(a)), -9, 24), k), c = cou(p, up); p = { ...p, up, hy: p.hy + (b.avant - c[0]) * smooth(18, 19, i), bz: lerp(p.bz, b.z + 1.5 - c[1], k) }; }
  const [y, z] = cou(p, p.up), B = child(ROOT, [0, y, z + p.bz], p.by * deg, p.bp * deg, p.br * deg), main = (s: 1 | -1) => at(B, [s * b.ox, b.oy, b.oz - 1.5]), D = main(-1), G = main(1), m = (u: number, v: number) => lerp(u, v, b.tenue);
  p = { ...p, rx: m(p.rx, D[0]), ry: m(p.ry, D[1]), rz: m(p.rz, D[2]), lx: m(p.lx, G[0]), ly: m(p.ly, G[1]), lz: m(p.lz, G[2]) }; return ouest(cap) ? envers(p) : p;
};
/** Une cloche tenue à deux mains ne ballotte pas : elle va où elles vont. */
class Empoignee extends VSim { override step(p: VPose, yaw: number, dt: number, way?: number): VRig {
  const r = super.step(p, yaw, dt, way); this.b = [p.bp, p.br, p.by];
  // les bandes de ses avant-bras partiraient en cornes derrière lui : elles pendent
  for (const c of this.bands) for (let k = 0; k < c.v.length; k += 3) { c.v[k]! *= .96; c.v[k + 1]! *= .96; c.v[k + 2] = c.v[k + 2]! * .97 - 260 * dt; } return r;
} }
/** Le fourreau : des épaules à la cloche, il entre par la bouche quand elle est haute, et s'accroche à la couronne quand elle est au sol. */
const FOURREAU: CMat = { ...M.linceul, base: .4, cut: undefined, tex: (u, v) => .13 * Math.sin(u * 7 + v * .6) - .08 };
function fourreau(m: Mesh, r: VRig, sim: VSim) {
  const b = bellBone(r, sim.b, sim.bz), a = at(r.chest, [0, 1.6, 22]), h = clamp(dot(sub(r.neck, b.o), b.z), 3, 17), e = at(b, [0, 0, h]), L = Math.hypot(...sub(e, a)); if (L < 4) return; const n = 10, x = r.root.x, d = norm(sub(e, a)), y = norm([d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]]);
  m.grid(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = mix(a, e, t), R = lerp(8, lerp(6.2, 7.4, h / 17), t) - 1.7 * Math.sin(t * Math.PI) * clamp(L / 30); return Array.from({ length: 21 }, (_q, j): V => { const w = j / 20 * Math.PI * 2, q = R * (1 + .07 * Math.sin(w * 6 + t * 2)); return add(c, add(mul(x, Math.sin(w) * q), mul(y, Math.cos(w) * q))); }); }), FOURREAU, (i, j) => [j / 20 * Math.PI * 2, i / n * L, 0]);
}
/** Ce qui dépasse encore de nous : un bout d'écharpe, sous la lèvre. Puis plus rien. */
const DEPASSE = keys<{ k: number }>({ k: 1 }, [[30, {}], [35, { k: .92 }], [36, { k: .62 }, 'in'], [38.6, { k: .58 }], [40, { k: .24 }, 'in'], [41, { k: .2 }], [42, { k: 0 }, 'in']]);
function echarpe(m: Mesh, i: number, cap: number) {
  const k = i < 30 ? 0 : DEPASSE(i).k; if (k <= 0) return; const s = ouest(cap) ? -1 : 1, o: V = [s * AVALE.x, AVALE.y / SQUASH, 0], L = 25 * k, u = norm([s * .92, .62, 0]), c: V = [-u[1], u[0], 0], n = 14;
  const pt = (q: number, l: number): V => { const p = add(mad(o, u, q), mul(c, Math.sin(q * .34 + .6) * 2.1 * smooth(12, 20, q) + l)); return [p[0], p[1], .35 + .5 * Math.max(0, Math.sin(q * .5)) + (l ? 0 : .5)]; };
  m.grid(Array.from({ length: n + 1 }, (_, a) => [-1, 0, 1].map(l => pt(9 + L * a / n, l * 2.3))), HEROS.pan!, (a, j) => [j, a, 0], a => .12 * Math.sin(a * 1.3));
}
const tremble = (i: number) => (i >= 6 && i < 8 ? (i & 1 ? -1 : 1) * .8 : i > 7 && i < 11 ? (i & 1 ? .5 : -.5) : i > 21 && i < 29 ? [0, 1.1, -.9, .4, -1.2, 1, -.6][Math.floor(i) - 22] ?? 0 : i === 30 ? 1.3 : i === 31 ? -.8 : 0);

const SOUPCON: Act = { n: EFFLEURE.n, fps: EFFLEURE.fps, events: { 6: 'souffle', 18: 'contact', 34: 'retire' }, air: () => 9, pose: effleure };
const PRISE: Act = { n: N, fps: AVALE.fps, legs: true, sim: Empoignee, events: { 6: 'empoigne', 13: 'haut', 20: 'avale', 30: 'ecrase', 42: 'mange' }, cadre: { w: 230, h: 200, ax: 115, ay: 150 }, ring: tremble, grip: .3,
  air: i => (i < 16 ? 10 : i < 29 ? 60 : i < 34 ? 160 : 40), pese: i => (i < 16 ? 0 : i < 30 ? .9 : 1), pose: prise };
export function priseJobs(): Jobs {
  const out: Jobs = {}; for (const d of ['e', 'w'] as const) {
    const cap = capOf(d); out[`effleure_${d}`] = () => bake({ ...SOUPCON, plus: (m, r, t) => index(m, r, t * (EFFLEURE.n - 1), cap) }, cap);
    out[`avale_${d}`] = () => bake({ ...PRISE, plus: (m, r, t, sim) => { fourreau(m, r, sim); echarpe(m, t * (N - 1), cap); } }, cap);
  } return out;
}
