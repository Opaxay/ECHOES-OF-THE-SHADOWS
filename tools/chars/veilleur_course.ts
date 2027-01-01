/**
 * LA COURSE DES HOMMES À CLOCHE (src/art/course.ts), dans sa planche, `course`. Sans les jambes, dans les huit caps : `charge` (la foulée), `fond` (dressé, il s'élance), `elance` (il écoutait, une main levée), `frein` (il s'arrête) ; et la jambe droite, `leg_charge`, seize caps.
 */
import { COURSE, FILM, appui, pied, pxu, type Course } from '../../src/art/course';
import { DIRS, LEG_DIRS, SQUASH, linger, strideOf, torsoYaw, yawOf } from '../../src/art/stride';
import { V, TAU, clamp, deg, lerp, mul, smooth } from './math';
import { Mesh } from './mesh';
import { belleOiseau } from './oiseau';
import { shoot } from './pixel';
import type { Baked, Jobs, Shot } from './types';
import { VPose, VSim, bell, buildLeg, buildVeilleur, vrig } from './veilleur';
import { CALQUE, P, capOf, search, seuls } from './veilleur_clips';

/** Courbe lisse et périodique par ces points (instant 0..1, valeur). */
function onde(l: readonly (readonly [number, number])[]): (w: number) => number {
  const n = l.length, at = (i: number) => { const k = ((i % n) + n) % n; return [l[k]![0] + Math.floor(i / n), l[k]![1]] as const; };
  return w => { w = ((w % 1) + 1) % 1; let i = -1; while (at(i + 1)[0] <= w) i++; const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c[0] - b[0], u = (w - b[0]) / h, m = (c[1] - a[1]) / (c[0] - a[0]) * h, o = (d[1] - b[1]) / (d[0] - b[0]) * h; return b[1] * (1 + 2 * u) * (1 - u) ** 2 + m * u * (1 - u) ** 2 + c[1] * u * u * (3 - 2 * u) + o * u * u * (u - 1); };
}
/** Où en est un pas : 0 il touche, .5 il quitte le sol, 1 l'autre touche. Le corps se cale là-dessus, et plus du tout sur l'horloge : la part d'appui change avec le cap. */
const ou = (t: number, st: number) => { const u = (((2 * t) % 1) + 1) % 1, q = 2 * st; return u < q ? .5 * u / q : .5 + .5 * (u - q) / (1 - q); };
/** Hauteur du bassin : il tombe sur sa jambe, elle plie, elle le lance, et il vole (`haut`, au-dessus de la ligne entre les deux). */
const bassin = (w: number, touche: number, creux: number, quitte: number, haut: number, bas = .19) => (w < bas ? lerp(touche, creux, Math.sin(w / bas * Math.PI / 2)) : w < .5 ? lerp(creux, quitte, 1 - Math.cos((w - bas) / (.5 - bas) * Math.PI / 2)) : lerp(quitte, touche, 2 * w - 1) + 4 * haut * (2 * w - 1) * (2 - 2 * w));

type Corps = (t: number, w: number, cap: number) => Partial<VPose>;

// Le bond. Les deux bras montent devant lui avec le corps, et tout retombe : les mains, le dos, la cloche en dernier.
const A = { lean: onde([[0, 33], [.2, 43], [.5, 24], [.76, 27]]), bp: onde([[.04, 22], [.27, 54], [.56, 14], [.84, 2]]), up: onde([[0, 3.4], [.1, 0], [.5, 0], [.8, 4]]), y: onde([[0, 35], [.26, 11], [.5, 15], [.78, 39]]), z: onde([[0, 40], [.24, 17], [.5, 30], [.76, 53]]), x: onde([[0, 19], [.26, 23], [.5, 18], [.78, 16]]), c: onde([[0, 0], [.25, .4], [.7, 0]]), b: onde([[0, -30], [.25, 10], [.75, -45]]) };
const bond: Corps = (t, w) => { const c = Math.cos(TAU * (t - .04)), s = Math.sin(TAU * (t - .05)); return {
  hz: bassin(w, 33, 24.5, 36, 9), hpitch: 8, hx: -2.5 * s, hroll: 3 * s, hyaw: -10 * c, twist: 12 * Math.cos(TAU * (t - .08)), side: -4 * s, lean: A.lean(w), bp: A.bp(w), br: 7 * Math.sin(TAU * (t - .16)), by: 5 * c, up: A.up(w),
  rx: -A.x(w), ry: A.y(w) - 7 * c, rz: A.z(w) - 6 * c, lx: A.x(w), ly: A.y(w) + 7 * c, lz: A.z(w) + 6 * c, rc: A.c(w), lc: A.c(w), rb: A.b(w), lb: A.b(w), elb: .9 }; };
/** Au freinage : ce qui dépasse, à l'image 2. */
const CHOC: Partial<VPose> = { hz: 24, lean: 40, bp: 48, ry: 16, ly: 14, rz: 16, lz: 15, rx: -23, lx: 23 };

/** Le corps entier, à cet instant du cycle (0 : le pied droit touche). */
export function foulee(t: number, cap: number): VPose {
  const c = COURSE, r = pied(t, c, cap), l = pied(t + .5, c, cap); return { ...P({}), ...bond(t, ou(t, appui(c, cap)), cap), frx: -c.large, fry: r.y, frz: r.z, frp: r.p, flx: c.large, fly: l.y, flz: l.z, flp: l.p };
}
const mele = (a: VPose, b: VPose, k: number): VPose => Object.fromEntries(Object.keys(b).map(q => [q, lerp((a as unknown as Record<string, number>)[q] ?? 0, (b as unknown as Record<string, number>)[q]!, k)])) as unknown as VPose;
/** px/s : la vitesse à laquelle on les peint, celle de la poursuite */
const VITE = 90, DT = 1 / 240;

/** Tisse et peint. `suite` : ce qui se joue avant, qu'on ne peint pas, puis ce qu'on peint ; `au` : la pose et la vitesse (px/s) à chaque instant. */
function tisser(cap: number, avant: number, instants: readonly number[], au: (t: number) => { p: VPose; v: number }, fps: number, loop: boolean): Baked {
  const f: V = [Math.cos(cap), Math.sin(cap) / SQUASH, 0], yaw = torsoYaw(cap) / deg, way = yawOf(cap) / deg, p0 = au(-avant).p, droit = (k: number): VPose => ({ ...p0, hpitch: p0.hpitch * k, lean: p0.lean * k }), env = { gust: 5, period: loop ? instants.length / fps : 4, wind: [0, 0, 0] as V, ground: [0, 0, 0] as V }, sim = new VSim(droit(0), yaw, env);
  for (let k = 0; k < 1; k += DT / .6) sim.step(droit(k), yaw, DT, way);
  const aller = (a: number, b: number) => { for (let t = a; t < b - 1e-9; t += DT) { const q = au(t); sim.env.wind = mul(f, -q.v * .55); sim.env.ground = mul(f, -q.v); sim.step(q.p, yaw, DT, way); } }; sim.t = 0; let t = -avant;
  const shots = instants.map((i): Shot => {
    aller(t, i); t = i; const { p } = au(i), r = vrig(p, yaw, way), vue = (tete = bell) => { const m = new Mesh(), b = buildVeilleur(m, r, sim, p, 0, false, undefined, tete); return { b, f: shoot(m, { w: 250, h: 190, ax: 125, ay: 140, ss: 4, crumb: 30 }) }; }, { b, f: im } = vue();
    return { frame: CALQUE.tete ? seuls(im, vue(CALQUE.tete).f) : im, bell: [b.o[0], b.o[1] * SQUASH, b.o[2]] };
  }); return { fps, loop, shots };
}
/** L'instant (s) de chaque phase : il va plus vite en l'air qu'à terre. */
function horloge(c: Course, cap: number) { const T = strideOf(c, cap) / VITE, N = 480, l = [0]; for (let i = 0; i < N; i++) l.push(l[i]! + linger(c, (i + .5) / N) * T / N); const tot = l[N]!; return { T: tot, phase: (t: number) => { const n = Math.floor(t / tot), u = t - n * tot; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (l[m]! <= u) a = m; else b = m; } return n + (a + (u - l[a]!) / Math.max(1e-9, l[b]! - l[a]!)) / N; }, temps: (p: number) => { const n = Math.floor(p), x = (p - n) * N, i = Math.floor(x); return n * tot + l[i]! + (l[Math.min(N, i + 1)]! - l[i]!) * (x - i); } }; }
function courir(cap: number): Baked { const c = COURSE, h = horloge(c, cap), N = FILM.corps; return tisser(cap, 3 * h.T, Array.from({ length: N }, (_, i) => h.temps(i / N)), t => { const p = h.phase(t); return { p: foulee(p, cap), v: VITE / linger(c, p) }; }, N / h.T, true); }

const DRESSE = P({ hz: 34.4, lean: 7, bp: -4, up: 3.6, rx: -21, ry: 13, rz: 31, lx: 21, ly: 11, lz: 31, rc: 0, lc: 0, elb: 1 }), ECOUTE = P({ bp: 2, by: 30, br: 22, lean: 14, twist: 8, rz: 33, ry: 24, rc: .1, rb: -18 });
/** Il s'ébranle : il se tasse sur le pied qui reste, puis tout bascule dans la foulée, déjà en route à l'instant où elle prend la suite. Le pied droit est devant, il porte (src/world/body.ts). */
function partir(cap: number, de: VPose): Baked {
  const c = COURSE, S = strideOf(c, cap), F = FILM.elan, D = F.n / F.fps, s0 = c.devant * pxu(cap) / S, x = (t: number) => VITE * (t - (1 - Math.exp(-4 * t)) / 4), au = (t: number) => {
    if (t <= 0) return { p: de, v: 0 }; const k = t / D, e = smooth(0, 1, k), q = foulee(s0 + x(t) / S, cap), m = mele(de, q, e), tasse = Math.sin(Math.PI * clamp(k * 1.5)) * (1 - k); return { p: { ...m, hz: m.hz - 6 * tasse, lean: m.lean + 9 * tasse, bp: lerp(de.bp, q.bp, smooth(.12, 1, k)) + 8 * tasse }, v: VITE * (1 - Math.exp(-4 * t)) }; };
  return tisser(cap, 1.4, Array.from({ length: F.n }, (_, i) => (i + .6) / F.fps), au, F.fps, false);
}
/** Il s'arrête : le pied s'est planté, toute la masse continue, la cloche en dernier ; puis il se redresse, à demi, déjà prêt à chercher. Le corps avance encore : c'est le jeu qui le déplace. */
function freiner(cap: number): Baked {
  const c = COURSE, h = horloge(c, cap), F = FILM.frein, D = F.n / F.fps, touche = h.temps(.02), R = foulee(.02, cap), L = foulee(.52, cap), a = mele(R, L, .5), fin = P({ ...search(0), hz: 30.4, lean: 29, bp: 21, br: 3, by: 0, rx: -13, ry: 27, rz: 27, lx: 13, ly: 24, lz: 25, rc: .15, lc: .15, rb: -20, lb: -20, elb: .7 }), choc = { ...a, up: 0, by: 0, hyaw: 0, twist: 0, side: 0, hroll: 0, hx: 0, ...CHOC }, leve = { ...fin, hz: 31.6, lean: 23, bp: 8 };
  return tisser(cap, 3 * h.T + touche, Array.from({ length: F.n }, (_, i) => (i + .4) / F.fps), t => {
    if (t < 0) { const p = h.phase(t + touche); return { p: foulee(p, cap), v: VITE / linger(c, p) }; }
    const k = t / D, p = k < .24 ? mele(a, choc, Math.sin(k / .24 * Math.PI / 2)) : k < .68 ? mele(choc, leve, smooth(.24, .68, k)) : mele(leve, fin, smooth(.68, 1, k)); return { p, v: VITE * Math.exp(-t / .12) };
  }, F.fps, false);
}
/** Jambe droite. L'origine de l'image est l'endroit du sol où porte le pied, ou, en l'air, celui qu'il survole. Plus d'images pour l'appui que sa part du cycle : c'est lui qu'on regarde. */
function jambe(cap: number): Baked {
  const c = COURSE, st = appui(c, cap), N = FILM.jambes, D = FILM.porte, w = yawOf(cap); return { fps: 15, loop: true, shots: Array.from({ length: N }, (_, i): Shot => {
    const u = i / N, t = u < D ? st * u / (D - .02) : st + (1 - st) * (u - D) / (1 - D), r = vrig(foulee(t, cap), torsoYaw(cap) / deg, w / deg), m = new Mesh(), at = pied(t, c, cap).at, o: V = [Math.cos(w) * -c.large + Math.sin(w) * at, Math.sin(w) * c.large + Math.cos(w) * at, 0];
    buildLeg(m, r, 0); for (let k = 0; k < m.P.length; k++) m.P[k]! -= o[k % 3]!; const f = shoot(m, { w: 190, h: 130, ax: 95, ay: 96, ss: 4 }), g = f.surface.geo.data; for (let k = 2; k < g.length; k += 4) g[k]! -= Math.round(.8 * Math.max(0, g[k]! - 9)); return { frame: f };
  }) };
}
export function courseJobs(): Jobs {
  const out: Jobs = {}; for (const d of DIRS) { const cap = capOf(d); out[`charge_${d}`] = () => courir(cap); out[`fond_${d}`] = () => partir(cap, DRESSE); out[`elance_${d}`] = () => partir(cap, ECOUTE); out[`frein_${d}`] = () => freiner(cap); }
  // la cloche de celui à l'oiseau, posée sur la sienne
  for (const [k, f] of Object.entries({ ...out })) out[`oiseau_${k}`] = () => { CALQUE.tete = belleOiseau; try { return { ...f(), over: k }; } finally { CALQUE.tete = null; } };
  for (let h = 0; h < LEG_DIRS; h++) out[`leg_charge_${h}`] = () => jambe(h / LEG_DIRS * TAU);
  return out;
}
