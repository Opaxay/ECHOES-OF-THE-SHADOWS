/** LA PETITE CLOCHE du héros : du bronze lisse, coulé pour quelqu'un de sa taille. Livrée en calque : la cloche seule, image par image, par-dessus les animations qui existent. */
import { noise, ramp } from '../paint/kit';
import { REST, type HeroPose, type Rig } from './hero';
import { ACTS, bake, seq, type Act, type Dir, type Extra } from './hero_clips';
import { Bone, V, add, at, child, clamp, deg, dot, keys, lerp, mix, mul, sub, type Ease } from './math';
import { CMat, Mesh } from './mesh';
import type { Jobs } from './types';

const BRONZE = ramp('1c1420 44283a 744832 a06e3c cc9e56 f8e09c');
/** le creux qu'elle a pris en tombant : angle et hauteur */
const DENT = { a: .95, z: 5.2 }, dent = (a: number, z: number) => Math.max(0, 1 - Math.hypot(Math.atan2(Math.sin(a - DENT.a), Math.cos(a - DENT.a)) / .34, (z - DENT.z) / 1.7));
export const M: Record<'cloche' | 'anse' | 'creux', CMat> = {
  // lisse et simple : une lèvre claire, un filet, rien d'autre ; à cette taille chaque détail de plus serait du bruit
  cloche: { ramp: BRONZE, base: .4, form: .9, wet: .5, pri: 1.8, tex: (u, v) => (v < .75 ? .24 : v < 1.7 ? -.2 : 0) - (dent(u, v) > .2 ? .13 : 0) },
  anse: { ramp: BRONZE, base: .5, form: 1, wet: .4, pri: 2.4 }, creux: { ramp: ramp('07060c 100c14'), base: .3, form: .2 },
};
/** rayon, hauteur depuis la bouche : évasée, taille fine, épaule ronde. Juste assez large pour cacher la capuche. */
const PROFILE: [number, number][] = [[5.6, .9], [6.7, 0], [6.75, .7], [5.9, 1.6], [5.2, 2.8], [4.85, 4.4], [4.65, 6.2], [4.1, 7.9], [2.8, 9], [0, 9.4]];
/** Le bronze poli prend le jour d'un côté : un éclat étroit à gauche de l'image, une joue sombre à droite. */
const polish = (m: Mesh, from: number) => { for (let k = from; k < m.K.length; k++) { const nx = m.N[k * 3]!, ny = m.N[k * 3 + 1]!, nz = m.N[k * 3 + 2]!, h = Math.max(0, -.52 * nx + .8 * ny + .3 * nz); m.K[k]! += .5 * h ** 9 - .16 * Math.max(0, nx) + .05; } };
/** Cloche posée dans le repère `b` : origine au milieu de sa bouche. `anse` : sans elle, à qui la tient de peindre celle que serre sa main. */
export function petiteCloche(m: Mesh, b: Bone, anse = true) {
  const k = m.K.length; m.lathe(b, PROFILE, M.cloche, { seg: 30, warp: (a, _i, p) => { const q = 1 - .1 * dent(a, p[2]); return [p[0] * q, p[1] * q, p[2]]; } }); polish(m, k);
  m.lathe(b, [[5.4, .6], [4.6, 3], [4, 6], [0, 8]], M.creux, { seg: 16 });
  if (anse) m.tube(Array.from({ length: 7 }, (_, i): V => { const a = i / 6 * Math.PI; return at(b, [Math.cos(a) * 1.4, 0, 8.9 + Math.sin(a) * 2.2]); }), .6, M.anse, 6);
}
/** Où elle repose : la lèvre au ras de l'écharpe, un peu en arrière pour couvrir la pointe de la capuche. */
export const SEAT: V = [0, -.5, 1.2];
/** Elle pèse et n'est tenue par rien : ce que la tête accélère, elle le contredit. */
export class Ballant {
  a: V = [0, 0, 0]; private v: V = [0, 0, 0]; private p: V | null = null; private pv: V = [0, 0, 0];
  step(r: Rig, dt: number) {
    const q = r.head.o, v: V = this.p ? mul(sub(q, this.p), 1 / dt) : [0, 0, 0], ac = this.p ? mul(sub(v, this.pv), 1 / dt) : [0, 0, 0] as V; this.p = q; this.pv = v;
    const F: V = [-dot(ac, r.root.y) * 1.5, -dot(ac, r.root.x) * 1.5, -ac[2] * .012];
    for (const [k, K, D, lim] of [[0, 260, 17, 7], [1, 260, 17, 7], [2, 420, 26, .7]] as const) { this.v[k] = this.v[k]! + (-this.a[k]! * K - this.v[k]! * D + clamp(F[k]!, -2600, 2600)) * dt; this.a[k] = clamp(this.a[k]! + this.v[k]! * dt, -lim, lim); }
  }
  bone(r: Rig): Bone { return child(r.head, add(SEAT, [0, 0, this.a[2]!]), 0, this.a[0]! * deg, this.a[1]! * deg); }
}
export const coiffe = (): Extra => { const b = new Ballant(); return { apart: true, step: (r, dt) => { b.step(r, dt); }, mesh: (m, r) => { petiteCloche(m, b.bone(r)); } }; };

// ── la mettre, l'ôter ──
/** la cloche dans ses mains : devant lui, hauteur de la bouche, inclinaison ; `on` : 1 = posée sur la tête */
interface Tenue { y: number; z: number; p: number; on: number }
const FPS = 22, N = 8, mains = (c: Tenue): Partial<HeroPose> => ({ rx: -5.9, ry: c.y + .6, rz: c.z + 2.6, lx: 5.9, ly: c.y + .6, lz: c.z + 2.6 });
type Cle = [number, Partial<HeroPose>, Partial<Tenue>, Ease?];
/** Un geste à deux mains : le corps et la cloche ont leurs clés aux mêmes images. `mains` suivent le bronze tant que `libre` ne les a pas rendues. */
function geste(cles: Cle[], libre: (i: number) => number, seen: (i: number) => boolean, events: Record<number, string>): [Act, () => Extra] {
  const corps = seq(N, REST, cles.map(([i, p, , e]) => [i, p, e])), bronze = keys<Tenue>({ y: 6, z: 11, p: 10, on: 0 }, cles.map(([i, , c, e]) => [i, c, e]));
  const pose = (t: number): HeroPose => { const i = t * (N - 1), p = corps(t), k = libre(i), h = mains(bronze(i)); return { ...p, rx: lerp(h.rx!, p.rx, k), ry: lerp(h.ry!, p.ry, k), rz: lerp(h.rz!, p.rz, k), lx: lerp(h.lx!, p.lx, k), ly: lerp(h.ly!, p.ly, k), lz: lerp(h.lz!, p.lz, k) }; };
  const extra = (): Extra => { const b = new Ballant(); return { apart: false, step: (r, dt) => { b.step(r, dt); }, mesh: (m, r, t) => {
    const i = Math.round(t * (N - 1)); if (!seen(i)) return; const c = bronze(i), held = child(r.root, [0, c.y, c.z], 0, c.p * deg), worn = b.bone(r), o = c.on; petiteCloche(m, o >= 1 ? worn : { ...(o > .5 ? worn : held), o: mix(held.o, worn.o, o) });
  } }; };
  return [{ n: N, fps: FPS, events, pose }, extra];
}
/** Elle sort de sous la cape, monte à bout de bras, descend sur les yeux ; puis le poids arrive dans les genoux. */
const mise = () => geste([
  [0, { hz: 13.5, lean: 8, npitch: 20, openR: .5, openL: .5 }, { y: 6.4, z: 12, p: 14 }], [1, { hz: 13.8, lean: 5, npitch: 10 }, { y: 7.6, z: 21, p: 4 }, 'in'], [2, { hz: 14.9, lean: -4, npitch: -12 }, { y: 5, z: 31.5, p: -16 }, 'lin'], [3, { hz: 15.1, lean: -3, npitch: -4 }, { y: 1.4, z: 35.4, p: -3 }, 'out'],
  [4, { hz: 14.4, lean: 1, npitch: 2 }, { y: .7, z: 30, p: 0, on: .2 }, 'in'], [5, { hz: 12.1, lean: 6, npitch: 9 }, { y: .8, z: 23.4, on: 1 }, 'lin'], [6, { hz: 13.1, lean: 5, npitch: 5, openR: .35, openL: .3 }, { z: 24.6 }], [7, REST, { z: 25.4 }],
], i => (i < 5.5 ? 0 : i < 6.5 ? .45 : 1), () => true, { 4: 'helm' });
/** Il la soulève d'un coup sec, respire, et la rentre sous la cape. */
const otee = () => geste([
  [0, { hz: 13.2, lean: 6, npitch: 8, openR: .4, openL: .4 }, { y: .8, z: 24.6, p: 4, on: 1 }], [1, { hz: 12.9, lean: 7, npitch: 10 }, { z: 24.2 }], [2, { hz: 14.8, lean: -2, npitch: 0 }, { y: 1.4, z: 32, p: -4, on: 0 }, 'lin'], [3, { hz: 15, lean: -4, npitch: -12 }, { y: 4, z: 35.2, p: -14 }, 'out'],
  [4, { hz: 14.3, lean: 0, npitch: -4, nyaw: 10 }, { y: 8.4, z: 26, p: -2 }], [5, { hz: 13.8, lean: 5, npitch: 10, nyaw: -6 }, { y: 8, z: 16, p: 12 }, 'lin'], [6, { lean: 5, npitch: 6, nyaw: 0 }, { y: 5, z: 10.5, p: 18 }], [7, REST, {}],
], i => (i < 6.5 ? 0 : 1), i => i < 7, { 2: 'helm' });

export function clocheJobs(): Jobs {
  const out: Jobs = {};
  for (const [name, { dirs, act }] of Object.entries(ACTS)) {
    // sous la cloche on n'a plus de lanterne ; il ne se réveille pas non plus casqué dans le puits
    if (/_l$/.test(name) || name.startsWith('wake') || name === 'snuffed') continue;
    for (const d of dirs ?? (['s', 'n', 'e', 'w'] as Dir[])) out[`${name}_c_${d}`] = () => ({ ...bake(act(d), d, coiffe()), over: `${name}_${d}` });
  }
  for (const [n, f] of [['helm_on', mise], ['helm_off', otee]] as const) for (const d of ['s', 'n', 'e', 'w'] as Dir[]) out[`${n}_${d}`] = () => { const [a, x] = f(); return bake(a, d, x()); };
  return out;
}
