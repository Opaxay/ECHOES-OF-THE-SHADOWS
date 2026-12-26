/**
 * AU CHEVET. Il s'agenouille à la tête d'un lit d'enfant, tourné vers lui, et le lit entier reste sous nos yeux : on voit ce que cherchent ses mains, le drap qu'il remonte, et sa cloche qui s'affaisse quand il s'endort.
 * Le dos porte chaque geste : il s'allonge vers ce que la main cherche, et revient. Les mains sont posées au pixel, là où sont l'oreiller, la petite cloche et le bord du drap. Ce que le jeu doit savoir : src/art/chevet.ts.
 */
import { CHEVET as C, drapA } from '../../src/art/chevet';
import { SQUASH, torsoYaw } from '../../src/art/stride';
import { TAU, keys, lerp, type V } from './math';
import type { Jobs } from './types';
import { STAND, vrig, type VPose } from './veilleur';
import { P, bake, seq, wave, type Act } from './veilleur_clips';

const CAP = C.cap, lacet = torsoYaw(CAP), cos = Math.cos(lacet), sin = Math.sin(lacet), O = C.oreiller, TETE = C.tete + C.cloche;
/** Un point de l'image autour de ses pieds (x vers la droite, y vers nous, z), dans le repère de son corps. */
const la = (x: number, y: number, z: number): V => { const Y = y / SQUASH; return [x * cos - Y * sin, x * sin + Y * cos, z]; };
/** Les deux poignets, en px de l'image ; `d`, `g` : à quel point la droite (près de nous) et la gauche y sont, 0 = là où les laisse le corps. */
interface Mains { d: number; dx: number; dy: number; dz: number; g: number; gx: number; gy: number; gz: number }
type Cle<T> = [number, Partial<T>, ('io' | 'in' | 'out' | 'lin' | 'back')?][];
const mains = (n: number, de: Mains, l: Cle<Mains>) => { const k = keys<Mains>(de, [[0, {}], ...l]); return (t: number) => k(t * (n - 1)); };
const pose = (corps: (t: number) => VPose, m: (t: number) => Mains) => (t: number): VPose => {
  const p = corps(t), q = m(t), D = la(q.dx, q.dy, q.dz), G = la(q.gx, q.gy, q.gz); return { ...p, rx: lerp(p.rx, D[0], q.d), ry: lerp(p.ry, D[1], q.d), rz: lerp(p.rz, D[2], q.d), lx: lerp(p.lx, G[0], q.g), ly: lerp(p.ly, G[1], q.g), lz: lerp(p.lz, G[2], q.g) };
};

/** À genoux, assis sur ses talons, les mains sur les cuisses. */
const GENOUX: Partial<VPose> = { hz: 15, hy: -5, hpitch: 8, lean: 17, bp: 12, rx: -13, ry: 9, rz: 18, lx: 3, ly: 3, lz: 18, rc: .35, lc: .35, rb: -10, lb: -10, elb: .45, joint: 1, coude: 0, frx: -6, fry: -18, frz: 1.5, frp: 62, flx: 6, fly: -19, flz: 1.5, flp: 62 };
const G = P(GENOUX), REPOS: Mains = { d: 0, dx: 18, dy: -4, dz: 26, g: 0, gx: 20, gy: -14, gz: 28 };
/** La main à plat sur l'oreiller ; et sur la petite cloche, comme sur une tête. */
const PLAT = { dx: O.x - 8, dy: O.y + 6, dz: C.tete + 7.5 }, COIFFE = { dx: O.x - 9.5, dy: O.y + 2, dz: TETE + 2.6 };
/** Dormir là : le dos plié sur le lit, sa cloche qui a fini par descendre, une main sur l'oreiller. */
const DORT: Partial<VPose> = { ...GENOUX, hz: 13.8, hy: -8.5, hpitch: 9, lean: 31, side: 5, bp: 47, br: 10, by: -4, rc: .3, rb: -52, elb: .5, coude: .7 }, DM: Mains = { ...REPOS, d: 1, ...COIFFE };

const agenouille = pose(seq(C.n.agenouille, STAND, [
  // un genou, puis l'autre
  [2, { hz: 31, lean: 27, bp: 14 }], [5, { hz: 22, hy: -3, hpitch: 9, lean: 31, bp: 22, fry: -15, frz: 1.5, frp: 56, elb: .6 }, 'in'], [8, { ...GENOUX, hz: 13.6, lean: 24, bp: 20 }, 'in'], [10, GENOUX]]),
  () => REPOS);
const tate = pose(seq(C.n.tate, G, [
  // d'abord là où serait une tête
  [3, { lean: 24, bp: 20, twist: 5, rb: -30, rc: .1, coude: .8 }], [6, { lean: 31, bp: 30, by: 6, twist: 8, rb: -62 }, 'in'], [8, { lean: 29, rb: -52 }, 'out'],
  // plus loin, de notre côté du lit ; puis de l'autre, contre le mur : tout son bras, tout son dos
  [11, { hz: 17, lean: 36, side: 9, bp: 34, br: 8, by: -10, twist: 4, rb: -34 }], [13, { lean: 41, side: 13, rb: -46 }, 'in'], [15, { lean: 39, hz: 17.5 }, 'out'], [18, { hz: 20, hy: 1, hpitch: 14, lean: 50, side: -9, twist: 14, bp: 42, br: -6, by: 14 }], [20, { lean: 54, side: -12, rb: -40 }, 'in'], [23, { lean: 55 }],
  // rien. La main revient à plat le long du lit, et il reste au-dessus de ce vide ; puis sa cloche se relève lentement
  [28, { ...GENOUX, lean: 30, side: 0, bp: 40, br: 0, by: 4, twist: 4, rb: -46, rc: .15, coude: .8 }], [31, { bp: 42 }], [35, { lean: 14, bp: 0, by: -12, twist: 0, hz: 15.8, rb: -20, rc: .3, coude: 0 }]]),
  mains(C.n.tate, REPOS, [[3, { d: 1, dx: O.x - 8, dy: O.y + 3, dz: C.tete + 19 }, 'out'], [6, PLAT, 'in'], [8, { dz: C.tete + 9 }, 'out'], [10.5, { dx: O.x + 1, dy: O.y + 7, dz: C.matelas + 17 }], [13, { dx: O.x + 4, dy: O.y + 9, dz: C.matelas + 8 }, 'in'], [15, { dz: C.matelas + 9.4 }, 'out'], [17.5, { dx: O.x + 11, dy: O.y, dz: C.matelas + 16 }], [20, { dx: O.x + 14, dy: O.y - 2, dz: C.matelas + 6 }, 'in'], [23, { dx: O.x + 15 }], [28, PLAT], [31, {}], [35, { d: 0 }]]));
const REGARDE = tate(1);
const releve = pose(seq(C.n.releve, REGARDE, [[2, { hz: 15.6, lean: 32, bp: 18, by: 0, hpitch: 14, elb: .8 }], [5, { hz: 21, hy: -1, lean: 35, bp: 22, fry: 9, frz: 0, frp: 0 }], [8, { hz: 29.6, hy: 0, hpitch: 6, lean: 27, bp: 12, rx: -15, ry: 19, rz: 23, lx: 15, ly: 17, lz: 22, rb: -6, lb: -6, rc: .35, lc: .35, fly: -8, flz: .6, flp: 26 }, 'out'], [11, STAND]]),
  () => REPOS);
/** Quelqu'un : ses deux mains prennent le bord du drap, tout son dos se penche, et le remonte jusqu'au menton. Puis il appuie, et sa main se pose. */
const bord = (i: number) => C.drap.de + (C.drap.a - C.drap.de) * drapA(i / C.fps), tireLa = C.drap.tire * C.fps, monteLa = C.drap.monte * C.fps, APPUIE = C.borde.appuie * C.fps, POSE = C.borde.pose * C.fps;
const mBorde = mains(C.n.borde, REPOS, [
  [4, { d: 1, dy: -4, dz: C.matelas + 13, g: 1, gy: -17, gz: C.matelas + 15 }], [tireLa - 1, { dz: C.matelas + 7.4, gz: C.matelas + 8.6 }, 'in'], [monteLa, { dz: C.matelas + 10, gz: C.matelas + 11 }], [APPUIE, { dz: C.matelas + 7.6, gz: C.matelas + 9 }, 'in'],
  [APPUIE + 2, { gz: C.matelas + 10, g: .35 }], [APPUIE + 3, { dz: C.matelas + 14, g: 0 }], [POSE, { ...COIFFE, gx: REPOS.gx, gy: REPOS.gy, gz: REPOS.gz, g: 0 }, 'in'], [POSE + 2, {}], [35, {}]]);
const borde = pose(seq(C.n.borde, G, [
  [4, { hz: 20, hy: 2, hpitch: 15, lean: 54, twist: 0, bp: 40, rc: .3, lc: .3, rb: -20, lb: -20, coude: .7 }], [tireLa - 1, { hz: 21, hy: 3, hpitch: 17, lean: 60, bp: 46, rc: .95, lc: .95, rb: -30, lb: -30 }, 'in'], [tireLa + 3, { hz: 20, hy: 2, lean: 56 }], [monteLa, { hz: 15.4, hy: -5, hpitch: 8, lean: 24, bp: 26 }], [APPUIE, { lean: 29, bp: 30, rc: .6, lc: .6 }, 'in'],
  [APPUIE + 3, { lean: 22, bp: 20, rc: .2, lc: .3, rb: -36, by: 8 }, 'out'], [POSE, { lean: 27, bp: 28, rb: -52, rc: .3, lc: .35, lb: -10, lx: 3, ly: 3, lz: 18 }, 'in'], [35, { lean: 26, bp: 30 }]]),
  t => { const i = t * (C.n.borde - 1), m = mBorde(t), k = i <= 4 ? 0 : i <= APPUIE ? 1 : Math.max(0, 1 - (i - APPUIE) / 3), x = bord(i) - 7; return { ...m, dx: i <= 4 ? lerp(REPOS.dx, x, i / 4) : lerp(m.dx, x, k), gx: i <= 4 ? lerp(REPOS.gx, x + 1, i / 4) : lerp(m.gx, x + 1, k) }; });
const BORDE = borde(1);
const endort = pose(seq(C.n.endort, BORDE, [
  [4, { lean: 28, bp: 34 }], [7, { bp: 25, lean: 26 }, 'out'], [12, { hz: 14.4, hy: -7, lean: 32, bp: 44, br: 6 }, 'in'], [14, { bp: 36, lean: 30 }, 'out'], [21, DORT]]), () => DM);
const D = P(DORT), dors = pose(() => D, () => DM)(0);
const veille = (t: number): VPose => { const b = Math.sin(TAU * t + .55 * Math.sin(TAU * t)), r = wave(t, -.1); return { ...dors, hz: D.hz + .6 * b, lean: D.lean - 1.8 * b, bp: D.bp - 2.6 * r }; };
/** L'heure : la tête d'abord, à la première note. Puis il s'incline tout entier, et sa main glisse de l'oreiller. Elle y revient, à tâtons. */
const S = C.salue, LACHE = S.lache * C.fps, REVIENT = S.revient * C.fps;
const salue = pose(seq(C.n.salue, D, [
  [2.5, { lean: 22, bp: 6, br: 0, by: 10, hz: 15.4, side: 0 }, 'out'], [LACHE - 2, { bp: 4 }], [LACHE + 2, { hz: 12.6, hy: -12, lean: 41, bp: 64, br: 6, by: -14, side: 11, twist: -7, rb: -24, rc: .45, coude: 0 }, 'in'], [LACHE + 4, { bp: 57 }, 'out'], [REVIENT - 6, { bp: 60, lean: 40 }],
  [REVIENT - 2, { hz: 13.4, hy: -9, lean: 33, side: 6, twist: 0, bp: 50, rb: -40, rc: .1 }], [REVIENT, { rb: -52, rc: .3 }, 'in'], [REVIENT + 2, { coude: 0 }], [C.n.salue - 1, D]]),
  mains(C.n.salue, DM, [[LACHE - 1, {}], [LACHE + 1.5, { dx: O.x - 4, dy: O.y + 9, dz: C.matelas + 10 }, 'in'], [LACHE + 3, { dx: O.x - 3, dy: O.y + 13, dz: C.matelas + 3 }], [REVIENT - 7, {}], [REVIENT - 3, { dx: O.x - 8, dy: O.y + 6, dz: TETE + 9 }], [REVIENT, COIFFE, 'in'], [C.n.salue - 1, {}]]));
/** On y touche alors qu'il n'écoute pas l'heure : la main se referme, la cloche se soulève. Rien d'autre. */
const serre = pose(seq(C.n.serre, D, [[1, { rc: .95 }, 'in'], [3, { lean: 26, bp: 24, br: 0, by: 12, hz: 14.8 }, 'out'], [8, { by: 14, bp: 26 }], [12, D]]), mains(C.n.serre, DM, [[1, { dz: COIFFE.dz - 1.6 }, 'in'], [8, {}], [12, DM]]));

const coup = (i0: number, k: number) => (i: number) => (i < i0 || i > i0 + 5 ? 0 : (i & 1 ? 1 : -1) * (i0 + 6 - i) * k);
const A = (o: Partial<Act> & Pick<Act, 'n' | 'pose'>): Act => ({ fps: C.fps, legs: true, gust: 2.4, air: () => 7, ...o });
const AGENOUILLE = A({ n: C.n.agenouille, pose: agenouille }), TATE = A({ n: C.n.tate, pose: tate, apres: AGENOUILLE, depuis: true }), BORDER = A({ n: C.n.borde, pose: borde, apres: AGENOUILLE, depuis: true });
const ENDORT = A({ n: C.n.endort, pose: endort, apres: BORDER, depuis: true }), VEILLE: Act = { n: C.n.veille, fps: 3.2, loop: true, legs: true, gust: 2, pose: veille, apres: ENDORT, depuis: true };
const ACTES: Record<string, Act> = {
  agenouille: AGENOUILLE, tate: TATE, releve: A({ n: C.n.releve, pose: releve, apres: TATE, depuis: true }), borde: BORDER, endort: ENDORT, veille: VEILLE,
  salue: A({ n: C.n.salue, pose: salue, apres: VEILLE, depuis: true }), serre: A({ n: C.n.serre, pose: serre, ring: coup(1, .12), apres: VEILLE, depuis: true }),
};
/** Pour les essais : à combien d'unités son poignet reste de l'endroit voulu, au pire de chaque geste. Un bras trop court, et la main se pose dans le vide. */
export const manque = (nom: string): number[] => { const a = ACTES[nom]!; return Array.from({ length: a.n }, (_, i) => { const p = a.pose(a.loop ? i / a.n : i / (a.n - 1), CAP), r = vrig(p, lacet * 180 / Math.PI), e = (h: V, x: number, y: number, z: number) => { const q = la(0, 0, 0); void q; const X = x * cos + y * sin, Y = y * cos - x * sin; return Math.hypot(h[0] - X, h[1] - Y, h[2] - z); }; return Math.max(e(r.ha[0], p.rx, p.ry, p.rz), e(r.ha[1], p.lx, p.ly, p.lz)); }); };
export function chevetGeantJobs(): Jobs { return Object.fromEntries(Object.entries(ACTES).map(([k, a]) => [`chevet_${k}`, () => bake(a, CAP)])); }
