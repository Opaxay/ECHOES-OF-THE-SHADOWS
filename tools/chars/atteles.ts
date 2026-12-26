/**
 * LES ATTELÉS. Mille gardiens dans la bricole, tête basse, tournés vers l'est : les haleurs, au bord d'un fleuve de rails.
 * Même corps que le veilleur, jambes comprises : ils sont trop nombreux pour qu'on pose leurs pieds un par un. Le jeu les déplace donc par bonds entiers (src/art/stride.ts, HALAGE) : le pied peint et le pied au sol restent d'accord.
 * Chaque clip repart exactement de l'étoffe où le précédent l'a laissée : on ne voit pas la couture.
 */
import { makeSurface, noise, ramp } from '../paint/kit';
import { M, VSim, bell, buildVeilleur, stone, vrig, type Peau, type VEnv, type VPose, type VRig } from './veilleur';
import { VIEUX } from './gardiens';
import { P, breath, shade } from './veilleur_clips';
import type { Capsule } from './cloth';
import { Mesh, type CMat } from './mesh';
import { shoot, trim } from './pixel';
import { ROOT, type V, add, at, child, clamp, deg, keys, lerp, mix, mul, norm, cross, smooth, sub, TAU, type Bone, type Ease } from './math';
import type { Baked, Jobs, Shot } from './types';
import { compose } from '../../src/art/chars';
import type { Frame } from '../../src/core/types';
import { HALAGE, HALAGE_BONDS, SQUASH, torsoYaw, yawOf } from '../../src/art/stride';

const LACET = torsoYaw(0) / deg, ROUTE = yawOf(0) / deg, DT = 1 / 240;

// ── la bricole ──
const CUIR: CMat = { ramp: ramp('140c14 34202a 6a4036 a06a44 d8a468'), base: .6, form: .9, pri: 2.6, bias: 2.4, tex: (u, v) => (Math.abs(u) > .66 ? -.26 : 0) + (((v % 5) + 5) % 5 < 1 && Math.abs(u) < .3 ? .2 : 0) };
const FER: CMat = { ramp: ramp('10121e 2a3044 545c74 8c94a4 d0d4d0'), base: .56, form: 1.3, pri: 3, bias: 3 };
/** Passée sur l'épaule de notre côté, en travers de la poitrine, sous l'autre bras. Dans le repère du buste. */
const SANGLE: V[] = [[2, -11.4, 17], [-6, -10.8, 21.5], [-11, -5, 26], [-11.4, 3, 25], [-8, 9, 20], [0, 11, 14], [8, 9.6, 9], [12, 3, 6.4], [10.6, -5.4, 8], [6.4, -10.6, 12.6]];
const courbe = (l: V[], pas = 4): V[] => l.flatMap((_, i) => { const n = l.length, [a, b, c, d] = [l[(i + n - 1) % n]!, l[i]!, l[(i + 1) % n]!, l[(i + 2) % n]!]; return Array.from({ length: pas }, (_, k): V => { const t = k / pas, f = (q: 0 | 1 | 2) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); return [f(0), f(1), f(2)]; }); });
function bande(m: Mesh, l: V[], large = 1.9) {
  const c = courbe(l), o = mul(c.reduce((a, b) => add(a, b)), 1 / c.length), n = c.length; let long = 0;
  const rows: V[][] = [], s: number[] = []; for (let i = 0; i <= n; i++) { const p = c[i % n]!, t = norm(sub(c[(i + 1) % n]!, c[(i + n - 1) % n]!)), out = norm(sub(p, o)), w = norm(cross(t, out)); rows.push([mul(w, -large), [0, 0, 0] as V, mul(w, large)].map(q => add(p, q as V))); s.push(long); long += Math.hypot(...sub(c[(i + 1) % n]!, p)); }
  m.grid(rows, CUIR, (i, j) => [j - 1, s[i]!, 0]);
}
/** l'anneau où s'attache la corde, dans son dos */
const anneau = (m: Mesh, o: V) => m.tube(Array.from({ length: 13 }, (_, i): V => { const a = i / 12 * TAU; return add(o, [Math.cos(a) * 2.3, .2, Math.sin(a) * 2.3]); }), .8, FER, 6);
const ATTACHE: V = [2, -12.6, 17];

// ── cuisson ──
interface Souple { shroud: Float64Array[]; reste: Float64Array[]; b: V; bz: number; brut: Record<string, unknown> }
const toiles = (s: VSim) => [s.shroud, s.skirt, ...s.bands];
const photo = (s: VSim): Souple => ({ shroud: toiles(s).map(c => c.p.slice()), reste: toiles(s).map(c => c.v.slice()), b: [...s.b], bz: s.bz, brut: {} });
interface Jeu { pose: (t: number) => VPose; /** px par seconde vers l'est, à l'instant t (0..1) */ va?: (t: number) => number; vent?: number }
const doux = { gust: 2.4, wind: [0, 0, 0] as V, ground: [0, 0, 0] as V };
/** L'étoffe d'une boucle établie, à sa première image. */
function pose0(j: Jeu, T: number, gust: number, way: number | undefined = ROUTE): VSim {
  const p0 = j.pose(0), debout = (k: number): VPose => ({ ...p0, hpitch: p0.hpitch * k, lean: p0.lean * k }), sim = new VSim(debout(0), LACET, { ...doux, gust, period: T });
  for (let k = 0; k < 1; k += DT / .6) sim.step(debout(k), LACET, DT, way);
  Object.assign(sim.env, { wind: [-26 * .55, 0, 0], ground: [-26, 0, 0] }); for (let k = 0; k < 1 / DT; k++) sim.step(p0, LACET, DT, way); Object.assign(sim.env, doux, { gust });
  sim.t = 0; for (let t = -Math.max(2, Math.ceil(2.2 / T)); t < 0;) { t += DT / T; sim.step(j.pose(t), LACET, DT, way); } return sim;
}
interface Clip extends Jeu { n: number; /** durée, s */ T: number; loop?: boolean; events?: Record<number, string>; ring?: (i: number) => number;
  /** la bricole à l'instant t : sur lui (rien), ailleurs (ses points), ou plus là (null) */ sangle?: (t: number, r: VRig) => V[] | null;
  /** la pose de départ de l'étoffe, et celle où elle doit finir */ de: () => VSim; vers?: () => VSim; peau?: Peau; retouche?: (m: Mesh, t: number, r: VRig) => void; semelles?: boolean; cadre?: { w: number; h: number; ax: number; ay: number } }
const SOMBRE = () => shade(0).frame;
export function cuire(c: Clip): Baked {
  const N = c.loop ? c.n : c.n - 1, sim = c.de(), but = c.vers && photo(c.vers()), toi = toiles(sim), shots: Shot[] = [], ombre = SOMBRE();
  for (let i = 0; i < c.n; i++) {
    const t = i / N, p = c.pose(t), m = new Mesh(), r = vrig(p, LACET, ROUTE), b = buildVeilleur(m, r, sim, p, c.ring?.(i) ?? 0, true, c.peau), s = c.sangle ? c.sangle(t, r) : SANGLE.map(q => at(r.chest, q)), h = at(r.chest, ATTACHE);
    if (s) { bande(m, s); if (!c.sangle || s.length === SANGLE.length) anneau(m, add(s[0]!, mul(sub(h, at(r.chest, SANGLE[0]!)), 1))); }
    c.retouche?.(m, t, r); let frame = shoot(m, { w: 230, h: 160, ax: 115, ay: 120, ss: 4, crumb: 30, ...c.cadre });
    // l'ombre de contact est dans l'image : un pied levé n'en a pas
    if (c.semelles !== false) for (const f of r.foot) if (f.o[2] < 1.2) { const u = Math.round(f.o[0]), v = Math.round(f.o[1] * SQUASH); frame = compose({ ...ombre, ax: ombre.ax - u, ay: ombre.ay - v }, frame); }
    shots.push({ frame, hand: [h[0], h[1] * SQUASH, h[2]], bell: [b.o[0], b.o[1] * SQUASH, b.o[2]] });
    if (i === c.n - 1) break;
    for (let q = i / N; q < (i + 1) / N - 1e-9;) {
      const d = Math.min(DT / c.T, (i + 1) / N - q), v = c.va?.(q) ?? 0; q += d; Object.assign(sim.env, { wind: [-v * .55 - (c.vent ?? 0), 0, 0], ground: [-v, 0, 0] }); sim.step(c.pose(q), LACET, d * c.T, ROUTE);
      // sur la fin, l'étoffe est rappelée là où le clip suivant l'attend
      if (but && q > .62) { const k = 1 - (1 - smooth(.62, 1, q)) ** (d * 60), fin = i === c.n - 2 && q >= 1 - 1e-9 ? 1 : k; toi.forEach((x, a) => { for (let e = 0; e < x.p.length; e++) { x.p[e] = lerp(x.p[e]!, but.shroud[a]![e]!, fin); x.v[e] = lerp(x.v[e]!, but.reste[a]![e]!, fin); } }); sim.b = mix(sim.b, but.b, fin); sim.bz = lerp(sim.bz, but.bz, fin); }
    }
  }
  return { fps: N / c.T, loop: !!c.loop, shots, events: c.events };
}

// ── ils attendent ──
/** Le poids mort dans la sangle : sans elle, il tomberait. Le pied avant à plat, l'autre sur les orteils. */
const PLI = P({ ryaw: 12, hz: 28.6, hy: 8, hpitch: 17, lean: 37, bp: 60, br: 0, by: 0, rx: -9.5, ry: 25, rz: 20, lx: 9.5, ly: 21, lz: 19, rc: .55, lc: .6, rb: 3, lb: 5, elb: .1, frx: -4.6, fry: -15, frz: .4, frp: 15, flx: 4.6, fly: 10 });
const souffle = (t: number) => Math.sin(TAU * t + .55 * Math.sin(TAU * t));
const attend = (t: number): VPose => { const b = souffle(t), r = souffle(t - .12); return { ...PLI, hz: PLI.hz + .5 * b, lean: PLI.lean - 1.6 * b, bp: PLI.bp - 2.6 * r, ry: PLI.ry - .5 * r, ly: PLI.ly - .7 * r, rz: PLI.rz + .5 * r, lz: PLI.lz + .5 * r }; };
/** Le même, une main restée sur la sangle, la cloche tombée de côté. Le corps ne change pas : au coup suivant, ils tireront ensemble. */
const attend2 = (t: number): VPose => { const p = attend((t + .4) % 1); return { ...p, br: -13 - 1.5 * souffle(t), by: -14, bp: p.bp - 3, lx: 3, ly: 24, lz: 36, lc: .9, lb: 30, twist: 4 }; };
const T0 = 4.6, repos: Jeu = { pose: attend }, REPOS = () => pose0(repos, T0, doux.gust);
const boucle = (pose: (t: number) => VPose): Clip => ({ pose, n: 8, T: T0, loop: true, de: () => pose0({ pose }, T0, doux.gust) });

/** Un pied qui voyage : [départ, arrivée (s), de, à (px du monde, vers l'est), hauteur]. Entre deux, il ne bouge plus ; seul le talon se lève quand le corps l'a dépassé. */
type Trajet = [number, number, number, number, number?][];
function pied(l: Trajet, s: number, avance: number, talon = 15): { y: number; z: number; p: number } {
  let x = l[0]![2], z = 0, p: number | null = null;
  for (const [a, b, de, vers, h] of l) { if (s >= b) { x = vers; continue; } if (s > a) { const k = (s - a) / (b - a); x = lerp(de, vers, smooth(0, 1, k)); z = Math.sin(k * Math.PI) * (h ?? 4.5); p = lerp(28, -10, smooth(0, .8, k)) * (k > .85 ? (1 - k) / .15 : 1); } break; }
  const y = x - avance; p ??= clamp((-y - 7) / 12) * talon * 1.9; const a = p * deg, L = p > 0 ? 6 : -5; return { y: y + L * (1 - Math.cos(a)), z: z + L * Math.sin(a), p };
}
const pose = (de: VPose, l: [number, Partial<VPose>, Ease?][]) => keys<VPose>(de, [[0, {}], ...l]);
const DEBUT = attend(0), LIEU = { R: -15, L: 10 };

// ── un pas ──
/** La masse avance par à-coups d'images entières ; entre deux images l'étoffe, elle, voit un mouvement continu. */
const avance = (s: number) => { const q = clamp(s / HALAGE.duree) * (HALAGE.images - 1), i = Math.min(HALAGE.images - 2, Math.floor(q)); return lerp(HALAGE_BONDS[i]!, HALAGE_BONDS[i + 1]!, q - i); };
const allure = (s: number) => (avance(s + .06) - avance(s - .06)) / .12;
const D: Trajet = [[.5, .86, LIEU.R, 26, 5], [1.5, 1.8, 26, LIEU.R + 56, 3]], G: Trajet = [[.92, 1.42, LIEU.L, LIEU.L + 56, 5.5]];
/** Le coup les relève à peine. Puis tout le corps se jette dans la sangle, et c'est elle qui décide quand il avance. */
const corpsTire = pose(DEBUT, [
  [.14, { bp: 40, lean: 31, hz: 30 }, 'out'], [.36, { hz: 26, hy: 13, hpitch: 25, lean: 45, bp: 68, ry: 33, rz: 25, ly: 30, lz: 24 }, 'in'], [.52, { hz: 26.8, hy: 14, lean: 48, side: -4 }],
  [.86, { hz: 29.6, hy: 13, lean: 45, side: 3, ry: 21, rz: 18, ly: 36, lz: 28, bp: 60, twist: -9 }], [.98, { hz: 26.4, bp: 67, lean: 48 }, 'in'], [1.24, { hz: 30, side: -3, bp: 58, hy: 14, lean: 44 }], [1.42, { ry: 35, rz: 28, ly: 21, lz: 18, twist: 10, hz: 28.6 }], [1.56, { hz: 25.8, bp: 68, hy: 12, lean: 46, ry: 29, rz: 23, ly: 19 }, 'in'],
  [1.74, { ry: 23, rz: 19, ly: 22, hz: 29, lean: 39, side: 1, twist: 0, hy: 8.6, hpitch: 18, bp: 56 }], [1.85, DEBUT]]);
const tire = (t: number): VPose => { const s = t * HALAGE.duree, u = avance(s), r = pied(D, s, u), l = pied(G, s, u), q = corpsTire(s), k = smooth(0, .3, s), f = 1 - smooth(1.8, 1.85, s); return { ...q, frx: PLI.frx, flx: PLI.flx, fry: lerp(PLI.fry, r.y, k * f), frz: lerp(PLI.frz, r.z, k * f), frp: lerp(PLI.frp, r.p, k * f), fly: l.y, flz: l.z, flp: l.p }; };
/** Retenue. Ils poussent de tout leur poids, le talon laboure, les bras cherchent un appui qui n'existe pas. Puis la sangle les reprend. */
const corpsForce = pose(DEBUT, [
  [.14, { bp: 40, lean: 31, hz: 30 }, 'out'], [.38, { hz: 25.6, hy: 13, hpitch: 26, lean: 46, bp: 68, ry: 33, rz: 24, ly: 30, lz: 23 }, 'in'], [.6, { hz: 24, hy: 15, lean: 51, bp: 74 }], [1.2, { hz: 23, hy: 16.4, lean: 54, bp: 79, ry: 36, rz: 20, ly: 33, lz: 19 }], [1.32, { hz: 23.6, lean: 52, bp: 72 }],
  [1.6, { hz: 30, hy: 6, lean: 33, bp: 52, ry: 24, rz: 21, ly: 20, lz: 20 }], [1.85, DEBUT]]);
const force = (t: number): VPose => { const s = t * HALAGE.duree, q = corpsForce(s), f = smooth(.42, .7, s) * (1 - smooth(1.25, 1.4, s)), v = f * Math.sin(s * 47), w = f * Math.sin(s * 61 + 1), g = 3.2 * smooth(.5, 1.25, s) * (1 - smooth(1.45, 1.75, s)); return { ...q, hz: q.hz + .5 * v, side: q.side + 1.3 * w, bp: q.bp + 1.6 * v, ry: q.ry + .8 * w, ly: q.ly - .8 * v, fry: PLI.fry - g, frp: PLI.frp + 4 * g, frz: PLI.frz + .5 * g }; };

// ── ôter la bricole, la reprendre, saluer ──
/** Debout comme n'importe quel veilleur : l'étoffe de `idle_e`, à sa première image. */
const VEILLE = () => pose0({ pose: breath }, 12 / 4.5, 5, undefined), LIBRE = breath(0);
/** Tenue à deux mains, elle fait un rond autour de la cloche ; à une main, elle pend. */
const cercle = (r: VRig, k = 1): V[] => { const o = add(mix(r.ha[0], r.ha[1], .5), [0, 0, 3]), g = Math.max(14, Math.hypot(...sub(r.ha[0], r.ha[1])) / 2 + 1); return SANGLE.map((_, i) => { const a = i / SANGLE.length * TAU; return add(o, add(mul(r.root.x, -Math.sin(a) * g * k), mul(r.root.y, -Math.cos(a) * g * k))); }); };
const pendue = (r: VRig): V[] => { const o = add(r.ha[0], [0, 0, -9]); return SANGLE.map((_, i) => { const a = i / SANGLE.length * TAU; return add(o, add(mul(r.root.y, -Math.sin(a) * 4.5), [0, 0, Math.cos(a) * 12])); }); };
const melange = (a: V[], b: V[], k: number) => a.map((p, i) => mix(p, b[i]!, k)), surLui = (r: VRig) => SANGLE.map(q => at(r.chest, q));
const AUTOUR: Partial<VPose> = { rx: -14.5, ry: 6, rz: 91, lx: 14.5, ly: 6, lz: 91, rc: .8, lc: .8, rb: 10, lb: 10, elb: 1 }, AUBUSTE: Partial<VPose> = { rx: -10, ry: 17, rz: 48, lx: 10, ly: 18, lz: 42, rc: .9, lc: .9, rb: -20, lb: -20, elb: .9 };
/** pas de côté, au rythme de chacun : la bricole le tenait penché, il faut bien remettre les pieds sous soi */
const surPied = (q: VPose, s: number, d: Trajet, g: Trajet, T: number, de: VPose, a: VPose): VPose => { const k = smooth(0, .25, s) * (1 - smooth(T - .3, T, s)), r = pied(d, s, 0), l = pied(g, s, 0), b = s < T / 2 ? de : a, m = (x: number, y: number) => lerp(x, y, k), e = smooth(T * .3, T * .7, s); return { ...q, frx: lerp(de.frx, a.frx, e), flx: lerp(de.flx, a.flx, e), fry: m(b.fry, r.y), frz: m(b.frz, r.z), frp: m(b.frp, r.p), fly: m(b.fly, l.y), flz: m(b.flz, l.z), flp: m(b.flp, l.p) }; };
/** Quelque chose a changé. La cloche se lève la première, puis les mains trouvent la sangle, comme si elles venaient d'apprendre qu'elle était là. */
const T1 = 3, corpsDetele = pose(DEBUT, [
  [.28, { bp: 64, lean: 38.5, hz: 28 }], [.5, { bp: 12, lean: 24, hz: 31.4, hy: 4, hpitch: 8 }, 'back'], [.78, { by: -16, bp: 14, lean: 20, hy: 2, hz: 32 }], [1.12, { ...AUBUSTE, by: 0, bp: 26, lean: 25, hz: 30.6 }], [1.24, { bp: 28, hz: 30 }],
  [1.62, { ...AUTOUR, lean: 7, bp: -2, hz: 34.4, hpitch: 0, hy: 0, up: 1.5, ryaw: 6 }, 'out'], [1.7, {}], [2, { rx: -25, ry: -8, rz: 50, rb: 0, lx: 17, ly: 6, lz: 36, lb: 0, lean: 13, bp: 10, twist: -10, hz: 32.6, elb: .7, up: 0 }], [2.12, { rx: -26, rz: 46, rc: .2 }], [2.4, { by: -24, bp: 17, lean: 20, twist: -4, hz: 32.4 }], [2.62, { by: -22 }], [3, LIBRE]]);
const detele = (t: number) => { const s = t * T1; return surPied(corpsDetele(s), s, [[.62, .92, LIEU.R, LIBRE.fry, 4]], [[2.14, 2.44, LIEU.L, LIBRE.fly, 3.5]], T1, DEBUT, LIBRE); };
const sangleOtee = (t: number, r: VRig) => { const s = t * T1; return s > 2.08 ? null : s < 1.7 ? melange(surLui(r), cercle(r), smooth(1.16, 1.42, s)) : melange(cercle(r), pendue(r), smooth(1.72, 1.96, s)); };
/** Il la remet. Personne ne le lui a demandé. */
const T2 = 3.2, corpsRattele = pose(LIBRE, [
  [.3, { by: -26, bp: 18, lean: 22 }], [.62, { rx: -23, ry: -14, rz: 25, rc: .1, hz: 28.4, lean: 29, side: -7, bp: 30, twist: -14, elb: .4 }], [.76, { rc: .9, by: -20 }], [1.24, { ...AUTOUR, by: 0, lean: 8, side: 0, twist: 0, bp: 0, hz: 34.2, up: 1 }], [1.34, {}],
  [1.78, { ...AUBUSTE, bp: 22, lean: 22, hz: 31.6, up: 0 }], [1.96, { bp: 26 }], [2.3, { rx: -11, ry: 19, rz: 27, lx: 11, ly: 17, lz: 25, rc: .4, lc: .4, rb: 3, lb: 5, elb: .3, ryaw: 12, hy: 5, hpitch: 13, lean: 33, hz: 29.4, bp: 34 }], [2.8, { ...DEBUT, bp: 64, lean: 38.4, hz: 28 }], [3.2, DEBUT]]);
const rattele = (t: number) => { const s = t * T2; return surPied(corpsRattele(s), s, [[2.24, 2.54, LIBRE.fry, LIEU.R, 3]], [[1.84, 2.16, LIBRE.fly, LIEU.L, 4]], T2, LIBRE, DEBUT); };
const sangleReprise = (t: number, r: VRig) => { const s = t * T2; return s < .72 ? null : s < 1.3 ? melange(pendue(r), cercle(r), smooth(.8, 1.16, s)) : melange(cercle(r), surLui(r), smooth(1.5, 1.8, s)); };
/** La traction les quitte. Une main va à la cloche, comme au bord d'un chapeau, et tout descend. Ils ne se relèvent pas. */
const T3 = 3.4, corpsIncline = pose(DEBUT, [
  [.26, { bp: 52, lean: 33 }], [.86, { hz: 33.4, hy: 1, hpitch: 4, lean: 15, bp: 6, ryaw: 4, rx: -15, ry: 14, rz: 28, lx: 16, ly: 11, lz: 25, rc: .35, lc: .35 }], [1.34, { rx: -10.5, ry: 17, rz: 59, rc: .25, rb: 34, elb: .9, bp: 9 }], [1.56, { lean: 14, up: .8 }],
  [2.4, { hz: 29.6, hy: -6, hpitch: 12, lean: 45, bp: 66, up: 0, rx: -9, ry: 31, rz: 41, lx: 18, ly: 3, lz: 21, lc: .2 }], [2.6, { lean: 43.4, bp: 62 }], [3.4, { lean: 45.6, bp: 67, hz: 29.2 }]]);
const incline = (t: number): VPose => { const s = t * T3, q = corpsIncline(s), k = smooth(0, .25, s), r = pied([[.5, .82, LIEU.R, -4, 3.5]], s, 0, 6), l = pied([[.96, 1.22, LIEU.L, 4, 3]], s, 0); return { ...q, frx: lerp(PLI.frx, -5.4, smooth(.5, .8, s)), flx: lerp(PLI.flx, 5.4, smooth(.9, 1.2, s)), fry: lerp(PLI.fry, r.y, k), frz: lerp(PLI.frz, r.z, k), frp: lerp(PLI.frp, r.p, k), fly: l.y, flz: l.z, flp: l.p }; };
const coup = (i0: number, k: number) => (i: number) => (i < i0 || i > i0 + 4 ? 0 : (i & 1 ? 1 : -1) * (i0 + 5 - i) * k);

// ── le vieil homme ──
/** Tombé en avant, vers l'est, un bras devant lui. Le front contre la terre : on ne verra jamais son visage. */
const TOMBE = P({ ryaw: 0, hx: 0, hy: -15, hz: 7.6, hpitch: 86, hroll: 0, lean: 3, twist: -5, side: 5, bp: 95, br: 0, by: 0, rx: -13, ry: 51, rz: 3, lx: 17, ly: -26, lz: 3, rc: .25, lc: .3, rb: -4, lb: 0, elb: .5, frx: -5.5, fry: -55, frz: 6, frp: 72, flx: 8, fly: -51, flz: 5.6, flp: 78, plat: 0 });
const CAP = 81;
/** Couché, le linceul lui sert de couverture : l'étoffe repose sur le corps, puis sur le sol. */
class Gisant extends VSim {
  private plat = 0;
  constructor(p: VPose, yaw: number, env: VEnv) { super(p, yaw, env); }
  override caps(r: VRig): Capsule[] { const k = 1 - this.plat, t = at(r.chest, [0, 0, 32]); return [...super.caps(r).slice(0, -1), { a: t, b: at(r.chest, [0, 0, 35]), ra: 7, rb: 6.4 }].map(c => ({ ...c, a: [c.a[0], c.a[1], c.a[2] * k] as V, b: [c.b[0], c.b[1], c.b[2] * k] as V, ra: c.ra * k + .01, rb: c.rb * k + .01 })); }
  override step(p: VPose, yaw: number, dt: number, way?: number) { this.plat = p.plat ?? 0; return super.step(p, yaw, dt, way); }
}
let couche: Souple | null = null;
/** L'étoffe est lâchée d'en haut, tirée vers ses pieds comme par la chute ; on n'en garde que la fin, quand plus rien ne bouge. */
function allonge(): Gisant {
  const s = new Gisant(TOMBE, CAP, { ...doux, gust: 0, period: 4 });
  if (!couche) {
    const sol = child(ROOT, [0, 0, 0], CAP * deg), r = vrig(TOMBE, CAP, CAP);
    for (const [c, haut, long, large, ouvre, pli] of [[s.shroud, 7, .94, 13, 1.42, 1], [s.skirt, -13, .94, 9, Math.PI - .1, 0]] as const) for (let a = 0; a < c.cols; a++) { const an = lerp(-ouvre, ouvre, a / (c.cols - 1)), dos = .5 + .5 * Math.cos(lerp(-Math.PI, Math.PI, a / (c.cols - 1))), L = (pli ? 49 + 41 * dos ** 1.6 : 27) * long; for (let q = 1; q < c.rows; q++) { const k = q / (c.rows - 1), p = at(sol, [Math.sin(an) * (large + 6 * k), haut - L * k, r.hip.o[2] + 3 + (pli ? 9 : 5) * dos + 1.6 * Math.sin(an * 5 + k * 4)]), e = c.id(q, a) * 3; c.p[e] = p[0]; c.p[e + 1] = p[1]; c.p[e + 2] = p[2]; } }
    for (let t = 0; t < 3; t += DT) { s.step(TOMBE, CAP, DT, CAP); if (t < 1.2) for (const c of toiles(s)) for (let e = 0; e < c.v.length; e++) c.v[e] = c.v[e]! * .94; } couche = photo(s);
  }
  toiles(s).forEach((c, a) => { c.p.set(couche!.shroud[a]!); c.v.fill(0); }); s.step(TOMBE, CAP, 1e-4, CAP); return s;
}
const CRANE = stone(1.6, .3, 47);
const RIEN: CMat = { ...CRANE, cut: () => true, alt: undefined };
const pierre = (c: CMat) => c.ramp === CRANE.ramp || c.pri === M.bande.pri;
/** Ce qui fut pierre se défait en cendre ; le tissu, lui, reste. Pas partout à la fois : cela commence aux pieds et remonte le long de lui, le bord déchiqueté ; la main tendue s'en va la dernière. `OUEST`, `EST` : les deux bouts du corps couché, px. */
const OUEST = -62, EST = 66, BORD = .17;
/** `k` 0..1 : jusqu'où il s'est défait. `plein` : lui, entier ; `etoffe` : ce qu'il laisse. */
function defaire(plein: Frame, etoffe: Frame, k: number): Frame {
  const r = compose(etoffe, plein), v = compose({ ...plein, surface: makeSurface(plein.surface.albedo.w, plein.surface.albedo.h) }, etoffe), w = r.surface.albedo.w, bord = k * (1 + 2 * BORD) - BORD;
  for (let y = 0; y < r.surface.albedo.h; y++) for (let x = 0; x < w; x++) {
    const u = x - r.ax, z = y - r.ay, ou = (u - OUEST) / (EST - OUEST) + BORD * (1.1 * noise(u * .2 + 40, z * .3 + 40, 5) + .9 * noise(u * .8 + 90, z * .8 + 90, 6) - 1), i = (y * w + x) * 4; if (ou > bord) { if (ou < bord + .05) for (let q = 0; q < 3; q++) r.surface.albedo.data[i + q]! *= .62; continue; } // le bord a déjà la couleur de la cendre
    const X = u + v.ax, Y = z + v.ay, b = v.surface.albedo, o = X >= 0 && Y >= 0 && X < b.w && Y < b.h ? (Y * b.w + X) * 4 : -1; for (const c of ['albedo', 'geo', 'mat'] as const) for (let q = 0; q < 4; q++) r.surface[c].data[i + q] = o < 0 ? 0 : v.surface[c].data[o + q]!;
  }
  return r;
}
/** L'ombre de contact de ce qui touche le sol, à sa forme ; tramée au bord comme celle des pieds. */
function auSol(m: Mesh, bas = 9, sauf: (c: CMat) => boolean = () => false): ReturnType<typeof trim> {
  const w = 230, h = 90, ax = 115, ay = 45, s = makeSurface(w, h), d = new Float32Array(w * h).fill(99);
  for (let t = 0; t < m.I.length; t++) { const k = m.I[t]!, c = m.M[Math.floor(t / 3)]!; if (m.P[k * 3 + 2]! > bas || sauf(c) || c.cut?.(m.T[k * 3]!, m.T[k * 3 + 1]!, m.T[k * 3 + 2]!)) continue; const x = Math.round(m.P[k * 3]! + ax), y = Math.round(m.P[k * 3 + 1]! * SQUASH + ay); for (let v = -3; v <= 3; v++) for (let u = -5; u <= 5; u++) { const X = x + u, Y = y + v; if (X >= 0 && X < w && Y >= 0 && Y < h) d[Y * w + X] = Math.min(d[Y * w + X]!, Math.hypot(u, v * 1.7)); } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = d[y * w + x]!; if (e > 4.6 || (e > 2.4 && (x + y) & 1)) continue; const i = (y * w + x) * 4; s.albedo.data.set([14, 16, 34, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data[i + 3] = 255; }
  return trim({ surface: s, ax, ay });
}
const CADRE = { w: 230, h: 120, ax: 115, ay: 90, ss: 4, crumb: 24 };
function peintVieux(s: Gisant, p: VPose, k: number): Shot {
  const m = new Mesh(), r = vrig(p, CAP, CAP);
  buildVeilleur(m, r, s, p, 0, true, VIEUX, (m, _b) => { m.ell(r.chest, [0, -.4, 33.4], [6.4, 6.8, 7.8], CRANE, 18); const col = Array.from({ length: 13 }, (_, i): V => { const a = i / 12 * TAU; return at(r.chest, [Math.sin(a) * 7.4, 3 - Math.cos(a) * 6.6, 27 + 1.6 * Math.sin(a * 2 + 1)]); }); m.tube(col, 2, { ...VIEUX.linceul, cut: undefined, base: .56 }, 7); });
  const h = at(r.chest, ATTACHE), vue = (): Frame => { const ombre = auSol(m); return compose(ombre, shoot(m, CADRE)); };
  // la sangle ne fait pas d'ombre au sol ; elle reste avec l'étoffe
  const corps = m.M.length, peint = (sans: boolean): Frame => { const l = m.M; if (sans) m.M = l.map((c, t) => t < corps && pierre(c) ? RIEN : c); const f = vue(); m.M = l; return f; };
  bande(m, SANGLE.map(q => at(r.chest, q))); anneau(m, h);
  return { frame: k > 0 ? defaire(peint(false), peint(true), k) : peint(false), hand: [h[0], h[1] * SQUASH, h[2]] };
}
const gisant = (): Baked => ({ fps: 1, loop: true, shots: [peintVieux(allonge(), TOMBE, 0)] });
/** Trois secondes et demie. Le dos s'abaisse comme on finit d'expirer, et ne remonte pas. */
function part(): Baked {
  const T = 3.5, n = 36, s = allonge(), k = keys<{ plat: number }>({ plat: 0 }, [[0, {}], [.5, {}], [1.2, { plat: .4 }], [1.8, { plat: .74 }], [2.6, { plat: .9 }], [3.5, { plat: .92 }]]), shots: Shot[] = [], etat = (t: number): VPose => { const q = k(t); return { ...TOMBE, plat: q.plat, hz: lerp(7.6, 1.4, smooth(0, .92, q.plat)) }; };
  for (let i = 0; i < n; i++) { const t = i / (n - 1) * T; shots.push(peintVieux(s, etat(t), clamp((t - .5) / 2.7, 0, 1))); for (let q = 0; q < T / (n - 1); q += DT) s.step(etat(t + q), CAP, DT, CAP); }
  return { fps: (n - 1) / T, loop: false, shots, events: { 5: 'cendre', 18: 'etoffe' } };
}
/** Sa cloche. Sur le flanc, elle roule sur sa lèvre : on voit dedans, et il n'y a personne. */
const PATINE: Peau = { ...VIEUX, cloche: { ...VIEUX.cloche, cut: undefined, tex: M.cloche.tex } };
const cloche = (pose: Bone): Shot => { const m = new Mesh(); bell(m, pose, PATINE); return { frame: compose(auSol(m, 5), shoot(m, { ...CADRE, w: 90, ax: 45, h: 80, ay: 60 })) }; };
const COUCHEE = Math.atan2(12.9 - 8.6, 15);
const roule = (): Baked => ({ fps: 8, loop: true, stride: Math.round(TAU * 12.9), shots: Array.from({ length: 12 }, (_, i) => { const couchee = child(child(ROOT, [0, 7, 12.9 * Math.cos(COUCHEE)], -50 * deg), [0, 0, 0], 0, -Math.PI / 2 - COUCHEE); return cloche(child(couchee, [0, 0, 0], i / 12 * TAU)); }) });
const debout = (): Baked => ({ fps: 1, loop: true, shots: [cloche(child(ROOT, [0, 0, 0], .7))] });

// ── les places vides ──
/** Une sangle qui pend à la chaîne, sans personne dedans. La petite est neuve. */
const NEUF: CMat = { ...CUIR, ramp: ramp('24121a 5a3226 9c6238 d49a58 f8dc9c'), base: .68 };
function vide(k: number, cuir: CMat, haut: number): Baked {
  const m = new Mesh(), o: V = [0, 0, haut - 7 - 13.5 * k], l = Array.from({ length: 10 }, (_, i): V => { const a = i / 10 * TAU, c = Math.cos(a), x = Math.sin(a) * (c > 0 ? 7 + 1.4 * c : 7.8 - 1 * c) * k; return add(o, [x * .86, x * .5 + 1.2 * Math.cos(a * 2), c * 13.5 * k]); });
  const c = courbe(l), n = c.length, rows = Array.from({ length: n + 1 }, (_, i) => { const p = c[i % n]!, t = norm(sub(c[(i + 1) % n]!, c[(i + n - 1) % n]!)), w = norm(cross(t, norm(sub(p, o)))); return [-1, 0, 1].map(q => add(p, mul(w, q * 2.1 * Math.max(.72, k)))); });
  m.grid(rows, cuir, (i, j) => [j - 1, i * 1.6, 0]); anneau(m, add(o, [0, 0, 13.5 * k + 2]));
  m.tube(Array.from({ length: 5 }, (_, i): V => [.4 * Math.sin(i), 0, lerp(haut - 3.6, haut, i / 4)]), 1.1, FER, 6);
  return { fps: 1, loop: true, shots: [{ frame: shoot(m, { ...CADRE, w: 60, ax: 30, h: 70, ay: 60, crumb: 8 }), hand: [0, 0, haut] }] };
}

export function attelesJobs(): Jobs {
  const pas = { n: HALAGE.images, T: HALAGE.duree, de: REPOS, vers: REPOS };
  return {
    attele_e: () => cuire(boucle(attend)), attele2_e: () => cuire(boucle(attend2)),
    tire_e: () => cuire({ ...pas, pose: tire, va: t => allure(t * HALAGE.duree), events: { 2: 'toll', 5: 'tend', 11: 'pas', 18: 'pas', 23: 'pas' } }),
    force_e: () => cuire({ ...pas, pose: force, events: { 2: 'toll', 5: 'tend', 18: 'lache' } }),
    detele_e: () => cuire({ pose: detele, n: 31, T: T1, de: REPOS, vers: VEILLE, sangle: sangleOtee, vent: 4, ring: coup(5, .3), events: { 5: 'toll', 9: 'pas', 11: 'main', 21: 'lache', 24: 'pas' } }),
    rattele_e: () => cuire({ pose: rattele, n: 33, T: T2, de: VEILLE, vers: REPOS, sangle: sangleReprise, vent: 4, events: { 8: 'main', 18: 'epaule', 22: 'pas', 25: 'pas' } }),
    // sorti du rang, il attend debout ; mêmes images d'étoffe que `idle_e`, mais avec ses jambes
    libre_e: () => cuire({ pose: breath, n: 12, T: 12 / 4.5, loop: true, de: VEILLE, sangle: () => null }),
    vieux_gisant: gisant, vieux_part: part, vieux_cloche_roule: roule, vieux_cloche_debout: debout,
    bricole_vide: () => vide(1, CUIR, 33), bricole_petite: () => vide(.56, NEUF, 33),
    incline_e: () => cuire({ pose: incline, n: 35, T: T3, de: REPOS, vent: 7, events: { 8: 'pas', 13: 'main', 24: 'salue' } }),
  };
}
