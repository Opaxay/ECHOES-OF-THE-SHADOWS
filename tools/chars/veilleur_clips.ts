/** LE VEILLEUR : jeu d'acteur. Lent, lourd, liturgique ; puis, une fois, d'une violence totale. */
import { STAND, VPose, VSim, bell, buildLeg, buildVeilleur, vrig, type Peau, type VEnv, type VRig } from './veilleur';
import { Mesh } from './mesh';
import { shoot, trim } from './pixel';
import { V, add, clamp, deg, keys, lerp, mul, smooth, TAU, type Ease } from './math';
import type { Baked, Jobs, Shot } from './types';
import type { Frame } from '../../src/core/types';
import { DIRS, GAITS, LEG_DIRS, SPIN, SQUASH, STANCE, linger, strideOf, torsoYaw, yawOf, type Dir, type Gait } from '../../src/art/stride';
import { makeSurface } from '../paint/kit';

export const capOf = (d: Dir) => DIRS.indexOf(d) * Math.PI / 4;
/** un pixel d'écran parcouru dans ce cap, en unités du modèle */
const ahead = (cap: number): V => [Math.cos(cap), Math.sin(cap) / SQUASH, 0];
export interface Act { n: number; fps: number; loop?: boolean; events?: Record<number, string>; pose: (t: number, cap: number) => VPose; ring?: (i: number) => number; gust?: number; lead?: number;
  /** allure qui défile sous le corps, et sa vitesse en px d'écran par seconde */
  gait?: Gait; speed?: number;
  /** jambes peintes avec le corps ; sinon le jeu pose les pieds lui-même */
  legs?: boolean;
  /** vitesse du corps, par image, quand il s'ébranle ou s'arrête */
  flow?: (i: number) => number;
  /** tour complet sur lui-même : 1 dans le sens des aiguilles, -1 dans l'autre */
  spin?: 1 | -1;
  /** souffle vers l'arrière, par image : le linceul suit le geste au lieu de retomber devant */
  air?: (i: number) => number; grip?: number; /** 0..1 : quand il se relève d'un coup, l'air s'épaissit, et l'étoffe ne saute pas plus haut que lui */ pese?: (i: number) => number;
  /** ce qui n'est pas lui (une corde), peint avec lui ; t : avancée dans le clip */ plus?: (m: Mesh, r: VRig, t: number, sim: VSim) => void;
  /** ses étoffes, s'il est assis sur quelque chose ; sa pierre, s'il est plus vieux ; cadre plus grand que celui de tous */ sim?: typeof VSim; /** d'où il vient quand on l'habille : k = 0, l'étoffe tombe droit ; 1, il a pris sa pose */ habille?: (p: VPose, k: number) => VPose; peau?: Peau; cadre?: { w: number; h: number; ax: number; ay: number };
  /** livre la main droite, pour y accrocher ce qu'elle tient */ tient?: boolean; /** une autre cloche que celle de tous */ tete?: typeof bell;
  /** ce qu'il faisait juste avant : son étoffe et sa cloche en sortent, au lieu de repartir au repos */ apres?: Act; /** et avant cela encore, jusqu'au premier geste : il part de très loin d'ici (debout, s'il est à genoux) */ depuis?: boolean; /** il tournait sur lui-même : l'étoffe en sort, encore enroulée */ vire?: 1 | -1;
  /** les seuls instants peints, en images du clip (toutes, sinon) : ce qui manque entre deux gestes, ou au milieu d'un */ quand?: readonly number[] }

/** Une autre tête, livrée seule : l'image ne garde que les pixels qui changent (oiseau.ts). */
export const CALQUE: { tete: typeof bell | null } = { tete: null };
const seuls = (f: Frame, g: Frame): Frame => {
  const a = f.surface.albedo, b = g.surface.albedo, X = f.ax - g.ax, Y = f.ay - g.ay; if (Math.abs(a.w - b.w) + Math.abs(a.h - b.h) > 4) throw new Error('le calque a changé la silhouette');
  // un trait gravé au bord de la cloche déborde parfois d'un point : ce qui sort de lui n'est pas à lui
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = (y * b.w + x) * 4, u = x + X, v = y + Y, j = u < 0 || v < 0 || u >= a.w || v >= a.h ? -1 : (v * a.w + u) * 4; if (j < 0 || !a.data[j + 3] || (a.data[j] === b.data[i] && a.data[j + 1] === b.data[i + 1] && a.data[j + 2] === b.data[i + 2])) for (const c of ['albedo', 'geo', 'mat'] as const) g.surface[c].data.fill(0, i, i + 4); } return trim(g);
};
export function bake(a: Act, cap: number): Baked {
  const N = a.loop ? a.n : Math.max(1, a.n - 1), T = a.gait ? strideOf(a.gait, cap) / a.speed! : N / a.fps, DT = 1 / 240, f = ahead(cap), still = { grip: a.grip, gust: a.gust ?? 5, period: a.loop ? T : 4, wind: [0, 0, 0] as V, ground: [0, 0, 0] as V };
  const capAt = (t: number) => cap + (a.spin ?? 0) * TAU * t, yawAt = (t: number) => torsoYaw(capAt(t)) / deg - (a.spin ? 360 * Math.floor(capAt(t) / TAU) : 0), way = a.gait ? yawOf(cap) / deg : undefined;
  // on l'habille debout, puis il se voûte : posé d'emblée sur un dos courbé, le linceul naîtrait du mauvais côté de la pierre
  const file = (q: Act): Act[] => (q.apres ? [...(a.depuis ? file(q.apres) : []), q.apres] : []), avants = file(a), p0 = (a.depuis ? avants[0] ?? a : a).pose(0, cap), y0 = a.vire ? torsoYaw(0) / deg : yawAt(0), upright = (k: number): VPose => a.habille?.(p0, k) ?? { ...p0, hpitch: p0.hpitch * k, lean: p0.lean * k };
  const flow = (v: number) => Object.assign(sim.env, { wind: mul(f, -v * .55), ground: mul(f, -v) }), sim = new (a.sim ?? VSim)(upright(0), y0, { ...still }), step = (t: number) => sim.step(a.pose(t, cap), yawAt(t), DT, way), hold = (s: number) => { for (let k = 0; k < s / DT; k++) if (a.vire || a.depuis) sim.step(p0, y0, DT, way); else step(0); };
  /** de l'instant t0 à t1 du clip ; en marche, le temps s'étire quand il se hisse et file quand il tombe */
  const run = (t0: number, t1: number) => { for (let t = t0; t < t1;) { const w = a.gait ? linger(a.gait, t) : 1; if (a.gait) flow(a.speed! / w); t += DT / T / w; step(t); } };
  for (let k = 0; k < 1; k += DT / .6) sim.step(upright(k), y0, DT, way);
  flow(a.gait ? a.speed! : a.flow?.(0) ?? 26); if (!a.gait && !a.flow) { hold(a.lead ?? 1); Object.assign(sim.env, still); }
  const tours = () => { sim.t = 0; const c = Math.max(2, Math.ceil(2.2 / T)); run(-c, 0); }; if (a.loop && !a.depuis) tours();
  // deux tours et ce qu'il faut pour arriver là, comme dans le clip du tour : la première image prolonge la sienne
  else if (a.vire) { sim.t = 0; const u = 2 + (((a.vire * cap / TAU) % 1) + 1) % 1; for (let t = 0; t < u; t += DT / TOUR) { const c = a.vire * TAU * Math.min(u, t); sim.step(p0, torsoYaw(c) / deg - 360 * (Math.floor(c / TAU) - Math.floor(a.vire * TAU * u / TAU + 1e-9)) + yawAt(0) - torsoYaw(cap) / deg, DT, way); } }
  else hold(1.4);
  const vent = (q: Act, i: number) => { const k = q.pese?.(i) ?? 0; sim.env.drag = 3 + 9 * k; if (q.air) sim.env.wind = add(mul(f, -q.air(i) * (1 - .6 * k)), [0, 0, -130 * k]); }; for (const avant of avants) {
    const M = avant.loop ? avant.n : avant.n - 1; sim.env.grip = avant.grip;
    for (let i = 0; i < M; i++) { vent(avant, i); for (let u = 0; u < 1; u += DT * avant.fps) sim.step(avant.pose((i + u) / M, cap), yawAt(0), DT, way); } Object.assign(sim.env, still);
  }
  if (a.loop && a.depuis) tours();
  const shots: Shot[] = [], peint = (i: number) => {
    const p = a.pose(i / N, cap), r = vrig(p, yawAt(i / N), way), vue = (tete = a.tete ?? bell) => { const m = new Mesh(), b = buildVeilleur(m, r, sim, p, a.ring?.(i) ?? 0, a.legs ?? false, a.peau, tete); a.plus?.(m, r, i / N, sim); return { b, f: shoot(m, { w: 230, h: 160, ax: 115, ay: 120, ss: 4, crumb: 30, ...a.cadre }) }; }, { b, f } = vue();
    shots.push({ frame: CALQUE.tete ? seuls(f, vue(CALQUE.tete).f) : f, ...(a.tient ? { hand: [r.ha[0][0], r.ha[0][1] * SQUASH, r.ha[0][2]] as V } : {}), bell: [b.o[0], b.o[1] * SQUASH, b.o[2]] });
  };
  for (let i = 0; i < a.n; i++) {
    vent(a, i); if (a.flow) flow(a.flow(i)); let u = i;
    for (const q of a.quand?.filter(q => q >= i && q < i + 1) ?? [i]) { if (q > u) run(u / N, q / N); peint(q); u = q; }
    if (i < a.n - 1) run(u / N, (i + 1) / N);
  }
  return { fps: a.fps, loop: !!a.loop, shots, events: a.events };
}

type K = [number, Partial<VPose>, Ease?][];
export const seq = (n: number, base: VPose, list: K) => { const k = keys<VPose>(base, [[0, {}], ...list]); return (t: number) => k(t * (n - 1)); };
export const P = (o: Partial<VPose>, b: VPose = STAND): VPose => ({ ...b, ...o });
export const wave = (t: number, ph = 0, k = 1) => Math.sin(TAU * (k * t + ph));

/** Un pas pesant : le corps TOMBE sur la jambe (vite), puis se hisse (lentement). */
const fall = (u: number) => { u = ((u % 1) + 1) % 1; return u < .2 ? smooth(0, .2, u) : 1 - smooth(.2, 1, u); };
/** Où en est un pied, s = 0 quand le talon touche. Il pivote sur le talon, puis sur les orteils : ce point-là ne bouge pas. */
function foot(s: number, A: number, lift: number) {
  s = ((s % 1) + 1) % 1; const on = s < STANCE, k = on ? s / STANCE : (s - STANCE) / (1 - STANCE), e = smooth(0, 1, k), at = on ? lerp(A, -A, k) : lerp(-A, A, e), p = on ? (k < .08 ? lerp(-12, 0, k / .08) : k > .7 ? lerp(0, 28, (k - .7) / .3) : 0) : lerp(28, -12, e), a = p * deg, L = p > 0 ? 6 : -5;
  return { at, y: at + L * (1 - Math.cos(a)), z: L * Math.sin(a) + (on ? 0 : Math.sin(k * Math.PI) * lift), p };
}
const reach = (g: Gait, cap: number) => strideOf(g, cap) * STANCE / 2 * Math.hypot(...ahead(cap));
interface Body { drop?: number; lift?: number; swing?: number }
export function gait(t: number, b: VPose, g: Gait, cap: number, o: Body = {}): VPose {
  const A = reach(g, cap), R = foot(t, A, o.lift ?? 4.5), L = foot(t + .5, A, o.lift ?? 4.5), c = Math.cos(TAU * t), lag = Math.cos(TAU * (t - .1)), D = o.drop ?? 3.8, sw = o.swing ?? 6.5, bear = Math.sin(TAU * (t - .06));
  return { ...b, hz: b.hz + 1.2 - D * fall(t * 2), hx: -3 * bear, hroll: 3.6 * Math.sin(TAU * t), hyaw: -7 * c, twist: 10 * lag, side: -5 * Math.sin(TAU * (t - .09)), lean: b.lean + 4.4 * fall(t * 2 - .08),
    bp: b.bp + 8 * fall(t * 2 - .16), br: b.br + 6 * Math.sin(TAU * (t - .16)), frx: -5.4, fry: R.y, frz: R.z, frp: R.p, flx: 5.4, fly: L.y, flz: L.z, flp: L.p,
    ry: b.ry - sw * lag, rz: b.rz - 2.6 * fall(t * 2 - .18), ly: b.ly + sw * lag, lz: b.lz - 2.6 * fall(t * 2 - .18), rb: b.rb + 9 * Math.sin(TAU * (t - .22)), lb: b.lb - 9 * Math.sin(TAU * (t - .22)) };
}
/** Priant de tombeau : à genoux, mains au sol, la cloche basse. */
export const PRAY = P({ hz: 14, hy: -4, hpitch: 14, lean: 40, bp: 30, rx: -13, ry: 20, rz: 7, lx: 12, ly: 17, lz: 7, rc: .25, lc: .3, rb: -55, lb: -55, frx: -6, fry: -17, frz: 1.5, frp: 62, flx: 6, fly: -18, flz: 1.5, flp: 62, elb: .7 });
const LUNGE: Partial<VPose> = { hz: 14, hy: 2, hpitch: 36, lean: 46, bz: -12.5, side: 0, twist: 0, hyaw: 0, hroll: 0, bp: 0, br: 0, up: 0, rx: -17, ry: 31, rz: 6, lx: 17, ly: 33, lz: 6, rc: .1, lc: .1, rb: -70, lb: -70, frx: -7, fry: 13, frz: 0, frp: 0, flx: 7, fly: -17, flz: 1.5, flp: 60, elb: 1 };
const RUSH = P({ hz: 29, hpitch: 12, lean: 34, bp: 32, rx: -12, ry: 37, rz: 39, lx: 12, ly: 34, lz: 35, rc: .12, lc: .12, rb: -28, lb: -28, elb: .7 });

const wake = seq(34, PRAY, [[3, { bp: 27, rc: .5 }], [4, { bp: 31 }, 'in'], [8, { bp: 14, up: 1.5, lean: 34 }, 'out'], [10, { bp: 16 }], [13, { by: 24, br: 9 }], [16, { by: 24, br: 11 }], [18, { by: 0, br: 0, lean: 44, hy: -1, rz: 6, ry: 22, lz: 6, ly: 21 }],
  [23, { hz: 17, hpitch: 10, lean: 42, fry: 9, frz: 0, frp: 0, bp: 22 }, 'out'], [25, { hz: 16.4 }, 'in'], [31, { ...STAND, hz: 31, lean: 28, bp: 18, fly: -4 }], [33, STAND]]);
export const listen = (t: number): VPose => { // la cloche s'incline comme une oreille, se fige, puis change de côté
  const k = keys<VPose>(P({ bp: 6 }), [[0, {}], [5, { by: 30, br: 22, bp: 2, lean: 14, twist: 8, rz: 33, ry: 24, rc: .1, rb: -18 }, 'back'], [11, { by: 31, br: 23 }], [14, { by: -28, br: -20, twist: -9, rz: 30 }], [21, { by: -29, br: -21 }], [25, { ...P({ bp: 6 }) }]]); return k(t * 25);
};
const search = (t: number): VPose => { const s = wave(t), c = Math.cos(TAU * t); return P({ hz: 30.5 + .6 * wave(t, 0, 2), lean: 30, twist: 17 * s, side: 4 * s, by: 26 * wave(t, -.06), bp: 20 + 5 * wave(t, .1, 2), br: 7 * c, rx: -10 + 9 * s, ry: 29 + 3 * c, rz: 25 + 3.5 * c, lx: 10 + 9 * s, ly: 28 - 3 * c, lz: 25 - 3.5 * c, rc: .1 + .12 * wave(t, 0, 4), lc: .1 + .12 * wave(t, .5, 4), rb: -30, lb: -30, elb: .8 }); };
const grope = (t: number, cap: number): VPose => { const s = wave(t, .1), c = 3 * Math.cos(TAU * t); return { ...gait(t, P({ hz: 31, lean: 28 }), GAITS.grope, cap, { drop: 2.6, lift: 3 }), by: 20 * s, bp: 18, rx: -10 + 7 * s, ry: 29, rz: 27 + c, lx: 10 + 7 * s, ly: 28, lz: 27 - c, rc: .15, lc: .15, rb: -30, lb: -30, elb: .8 }; };
const slam = seq(32, P({ hz: 31, lean: 22 }), [
  [5, { hz: 35, hy: -4, hpitch: -4, lean: -12, bp: -44, up: 5, rx: -27, ry: -2, rz: 84, lx: 20, ly: 8, lz: 90, rc: 0, lc: 0, rb: -20, lb: -20, elb: 1, fry: 5, fly: -8 }, 'out'], [8, { hz: 35.6, lean: -15, bp: -54, up: 6, rz: 87, lz: 93 }],
  [10, { ...LUNGE }, 'in'], [11, { hz: 15.8, bp: -3 }, 'out'], [12, { hz: 13.8, bp: 0 }, 'in'], [14, { by: 14, hz: 13.3 }], [16, { by: -10 }], [18, { by: 0, hz: 13.6 }], [22, { hz: 14 }],
  [27, { hz: 21, hpitch: 18, lean: 42, bz: 0, bp: 20, rx: -15, ry: 24, rz: 12, lx: 15, ly: 25, lz: 12, rb: -20, lb: -20, flp: 30, fry: 8, fly: -10 }], [31, STAND]]);
const bow = seq(24, STAND, [[3, { bp: 5 }], [9, { lean: 31, bp: 40, rx: -4, ry: 19, rz: 45, rb: 30, rc: .3, elb: .6, lz: 19 }], [16, { lean: 31.6, bp: 41.5 }], [23, STAND]]);
const alert = seq(8, P({ lean: 22 }), [[2, { hz: 30.6, bp: 16 }], [4, { hz: 35, lean: 4, bp: -9, up: 5, rx: -21, ry: 13, rz: 31, lx: 21, ly: 11, lz: 31, rc: 0, lc: 0, elb: 1 }, 'back'], [7, { hz: 34.4, lean: 7, bp: -4, up: 3.6 }]]);
/** il plonge : la tête part, le reste suit ; la cloche, trop lourde, arrive après */
const fond = seq(6, P({ hz: 34.4, lean: 7, bp: -4, up: 3.6, rx: -21, ry: 13, rz: 31, lx: 21, ly: 11, lz: 31, rc: 0, lc: 0, elb: 1 }), [
  [1, { hz: 33, lean: 16, bp: 30, up: 2, ry: 18, ly: 16, rz: 32, lz: 31 }, 'lin'], [3, { hz: 27.6, hy: 2.5, hpitch: 12, lean: 37, bp: 62, up: 0, rx: -14, ry: 36, rz: 36, lx: 14, ly: 32, lz: 33, rb: -28, lb: -28, rc: .1, lc: .1, elb: .8 }, 'lin'], [5, { ...RUSH, hz: 28, bp: 44 }]]);
/** de la course aux bras levés : il se cabre ; le pied avant porte tout */
const elan = seq(9, P({ hz: 28, fry: 13, fly: -13, flp: 26, frp: 0 }, RUSH), [
  [2, { hz: 28.6, hy: -1, hpitch: 6, lean: 20, bp: 0, rx: -20, ry: 33, rz: 55, lx: 17, ly: 34, lz: 54 }, 'lin'], [5, { hz: 33.6, hy: -4, hpitch: -3, lean: -7, bp: -54, up: 4, rx: -26, ry: 9, rz: 80, lx: 20, ly: 16, lz: 84, rc: 0, lc: 0, rb: -20, lb: -20, elb: 1, fry: 7, fly: -9, flp: 6 }, 'lin'],
  [8, { hz: 35.6, lean: -15, bp: -58, up: 6, rx: -27, ry: -2, rz: 87, lx: 20, ly: 8, lz: 93, fry: 5, fly: -8, flp: 0 }]]);
/** mise en route : il se tasse, la cloche part en arrière, puis tout le poids bascule en avant */
const go = seq(6, STAND, [[1, { hz: 30.4, lean: 15, bp: 1, ry: 10, ly: 8 }], [3, { hz: 31.4, lean: 25, bp: 7, hy: 1.5, ry: 16, ly: 14 }, 'in'], [5, { hz: 32, lean: 21, bp: 15, hy: 0, ry: 14, ly: 12 }]]);
/** la même, quand il écoutait, une main levée : elle redescend pendant qu'il s'ébranle, et sa cloche se redresse */
const part = seq(6, P({ bp: 2, by: 30, br: 22, lean: 14, twist: 8, rz: 33, ry: 24, rc: .1, rb: -18 }), [[1, { hz: 30.4, lean: 15, bp: 2, by: 19, br: 13, twist: 5, ry: 20, rz: 30.6, rb: -10, ly: 8 }], [3, { hz: 31.4, lean: 25, bp: 7, hy: 1.5, by: 5, br: 3, twist: 1, ry: 16, rz: 27.4, rc: .3, rb: 0, ly: 14 }, 'in'], [5, { hz: 32, lean: 21, bp: 15, hy: 0, by: 0, br: 0, twist: 0, ry: 14, rz: STAND.rz, rc: STAND.rc, rb: STAND.rb, ly: 12 }]]);
/** arrêt : les pieds sont posés, mais la masse continue, la cloche surtout ; puis tout revient */
const halt = seq(6, P({ hz: 31.4, lean: 21, bp: 13 }), [[1, { hz: 30, hy: 3, lean: 28, bp: 24, ry: 20, ly: 18, rz: 25, lz: 22 }, 'out'], [3, { hz: 32.4, hy: -1.2, lean: 13, bp: 1, ry: 9, ly: 7, rz: 27, lz: 24.5 }], [5, { ...STAND, bp: 11 }]]);

/** Un tour sur lui-même en cherchant, s (lent : l'étoffe traîne juste ce qu'il faut, et ne change pas de côté d'une image à l'autre) ; et ce qu'il fait pendant ce temps. */
const TOUR = SPIN / 9, tatant = (s: 1 | -1): VPose => ({ ...search(0), by: -20 * s, br: 7 - 4 * s, twist: -8 * s });
/** Le même geste de l'autre main : vers l'ouest il frappe comme vers l'est, vu du côté où le linceul se couche bien. */
export const envers = (p: VPose): VPose => ({ ...p, hx: -p.hx, hroll: -p.hroll, hyaw: -p.hyaw, side: -p.side, twist: -p.twist, br: -p.br, by: -p.by, rx: -p.lx, ry: p.ly, rz: p.lz, rc: p.lc, rb: p.lb, lx: -p.rx, ly: p.ry, lz: p.rz, lc: p.rc, lb: p.rb,
  frx: -p.flx, fry: p.fly, frz: p.flz, frp: p.flp, flx: -p.frx, fly: p.fry, flz: p.frz, flp: p.frp });
const cote = (pose: Act['pose']): Act['pose'] => (t, cap) => (Math.cos(cap) < 0 ? envers(pose(t, cap)) : pose(t, cap));

/** Le coup. L'air le prend de face pendant qu'il tombe, et longtemps après : le linceul claque, puis glisse dans son dos au lieu de retomber sur la cloche. */
const SLAM: Act = { n: 32, fps: 20, legs: true, events: { 8: 'swing', 10: 'impact', 14: 'snuffed' }, ring: i => (i < 10 || i > 14 ? 0 : (i & 1 ? 1 : -1) * (14.5 - i) * .3), air: i => (i < 5 ? 10 : i < 9 ? 30 : i < 10 ? 130 : i < 15 ? 420 : i < 24 ? 220 : Math.max(10, 130 - (i - 23) * 20)), grip: .12, pese: i => (i < 26 ? 0 : 1), pose: cote(slam) };
const ALL = DIRS, SIDES = ['e', 'w'] as const;
export const breath = (t: number) => P({ hz: 33 + .5 * wave(t), lean: 18 - 1.2 * wave(t), bp: 9 + 1.6 * wave(t, -.12), br: 1.2 * wave(t, .2), rz: 27 + .6 * wave(t, -.1), lz: 24.5 + .6 * wave(t, -.1), rc: .35 + .06 * wave(t, .3) });
const ACTS: Record<string, [readonly Dir[], Act]> = {
  idle: [ALL, { n: 12, fps: 4.5, loop: true, pose: breath }],
  listen: [ALL, { n: 18, fps: 6, loop: true, pose: listen }],
  search: [ALL, { n: 20, fps: 7, loop: true, pose: search }],
  alert: [ALL, { n: 8, fps: 15, events: { 4: 'toll' }, ring: i => (i < 4 ? 0 : (i & 1 ? 1 : -1) * 1.3), pose: alert }],
  go: [ALL, { n: 6, fps: 12, flow: i => i * 6, pose: go }],
  part: [ALL, { n: 6, fps: 12, flow: i => i * 6, pose: part }],
  halt: [ALL, { n: 6, fps: 10, flow: i => Math.max(0, 27 - i * 22), pose: halt }],
  walk: [ALL, { n: 16, fps: 10, loop: true, gait: GAITS.walk, speed: 28, pose: (t, cap) => gait(t, STAND, GAITS.walk, cap) }],
  grope: [ALL, { n: 12, fps: 8, loop: true, gait: GAITS.grope, speed: 20, pose: grope }],
  charge: [ALL, { n: 12, fps: 15, loop: true, gait: GAITS.charge, speed: 78, pose: (t, cap) => gait(t, RUSH, GAITS.charge, cap, { drop: 4.4, lift: 7, swing: 4 }) }],
  bow: [SIDES, { n: 24, fps: 9, events: { 9: 'bow' }, air: () => 10, pese: i => Math.max(0, 1 - i / 9), pose: bow, apres: SLAM }],
  sleep: [SIDES, { n: 12, fps: 4, loop: true, gust: 2, legs: true, pose: t => P({ lean: 40 - 1 * wave(t), hz: 14 + .35 * wave(t), bp: 30 + 1.3 * wave(t, -.1) }, PRAY) }],
  wake: [SIDES, { n: 34, fps: 10, legs: true, events: { 4: 'stir', 8: 'toll', 25: 'step', 31: 'step' }, air: i => (i > 16 ? 34 : 6), pose: wake }],
  slam: [SIDES, SLAM],
  // ── ce qui passe d'un geste à l'autre ──
  // les bras au milieu de leur chute : une image par pas de temps, 0,467 et 0,483 s, entre les bras levés et le choc de 0,5 s
  chute: [SIDES, { ...SLAM, fps: 60, events: undefined, quand: [9.42, 9.73] }],
  // de la course au coup : les mains tendues vers sa proie montent, et tout le corps avec elles
  elan: [SIDES, { n: 9, fps: 20, legs: true, quand: [1, 2, 3, 4, 5, 6, 7], flow: i => Math.max(20, 78 - i * 14), grip: .12, pose: cote(elan) }],
  // de l'alerte à la course : dressé, il se laisse tomber en avant
  fond: [ALL, { n: 6, fps: 18, quand: [1, 2, 3, 4], flow: i => i * 15, pose: fond }],
};

/** Ombre de contact d'un pied posé dans ce cap : sans elle il flotte. Un pied levé n'en a pas, et c'est ce qui donne son poids à l'appui. */
export function shade(cap: number): Shot {
  const s = makeSurface(40, 24), c = Math.cos(yawOf(cap)), n = Math.sin(yawOf(cap));
  for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) {
    const i = (y * 40 + x) * 4, dx = x - 20, dy = (y - 12) / SQUASH, e = Math.hypot((dx * n + dy * c - 1) / 9.5, (dx * c - dy * n) / 6.6); if (e > 1.35 || (e > 1 && (x + y) & 1)) continue;
    s.albedo.data.set([14, 16, 34, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data[i + 3] = 255;
  } return { frame: trim({ surface: s, ax: 20, ay: 12 }) };
}
/** Jambe droite d'une allure, l'origine de l'image étant le point du sol où porte le pied : posé, il ne bouge plus d'un pixel. La gauche est son miroir. */
export function leg(a: Act, cap: number): Baked {
  const A = reach(a.gait!, cap), shots = Array.from({ length: a.n }, (_, i): Shot => {
    const t = i / a.n, r = vrig(a.pose(t, cap), torsoYaw(cap) / deg, yawOf(cap) / deg), m = new Mesh(), at = foot(t, A, 0).at, w = yawOf(cap), o: V = [Math.cos(w) * -5.4 + Math.sin(w) * at, Math.sin(w) * 5.4 + Math.cos(w) * at, 0];
    buildLeg(m, r, 0); for (let k = 0; k < m.P.length; k++) m.P[k]! -= o[k % 3]!; const f = shoot(m, { w: 150, h: 96, ax: 75, ay: 74, ss: 4 }), g = f.surface.geo.data;
    // la cuisse est toujours sous la robe : on la recule, pour que l'étoffe passe devant quoi que fasse le pas
    for (let k = 2; k < g.length; k += 4) g[k]! -= Math.round(.8 * Math.max(0, g[k]! - 9)); return { frame: f };
  }); return { fps: a.fps, loop: true, shots };
}

export function veilleurJobs(): Jobs {
  const out: Jobs = {}; for (const [name, [dirs, act]] of Object.entries(ACTS)) for (const d of dirs) out[`${name}_${d}`] = () => bake(act, capOf(d));
  for (const k of ['walk', 'charge'] as const) for (let h = 0; h < LEG_DIRS; h++) out[`leg_${k}_${h}`] = () => leg(ACTS[k]![1], h / LEG_DIRS * TAU);
  out.shade = () => ({ fps: 1, loop: true, shots: Array.from({ length: LEG_DIRS }, (_, h) => shade(h / LEG_DIRS * TAU)) });
  // tour sur place : la cloche part devant, le linceul traîne derrière ; une image par cap
  for (const [n, s] of [['spin_cw', 1], ['spin_ccw', -1]] as const) out[n] = () => bake({ n: SPIN, fps: 12.8, loop: true, spin: s, pose: t => P({ hz: 32 + .8 * wave(t, 0, 6), by: -22 * s, twist: -9 * s, br: -5 * s, bp: 12, lean: 21 }) }, 0);
  // le même tour, mais en tâtant : la cloche cherche la première, les mains suivent ; et comment il finit, dans chaque cap : l'étoffe et les bras reviennent, puis il balaie
  for (const [n, s] of [['cw', 1], ['ccw', -1]] as const) {
    out[`cherche_${n}`] = () => bake({ n: SPIN, fps: SPIN / TOUR, loop: true, spin: s, pose: () => tatant(s) }, 0);
    for (const d of DIRS) out[`cesse_${n}_${d}`] = () => bake({ n: 8, fps: 15, quand: [1, 2, 3, 4, 5, 6, 7], vire: s, air: () => 0, pese: i => Math.min(.9, i * .3), pose: seq(8, tatant(s), [[6, search(0)]]) }, capOf(d));
  }
  return out;
}
