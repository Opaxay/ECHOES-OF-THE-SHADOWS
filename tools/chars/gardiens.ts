/**
 * LES GARDIENS, quand ils ne font pas peur : ceux qui dorment debout, qui rêvent, qui écoutent un mur, qui s'inclinent, qui ouvrent une grille ;
 * et le vieux sonneur, assis sous sa cloche. Même corps et même poids que le veilleur (veilleur_clips.ts).
 */
import { ramp, noise, fbm } from '../paint/kit';
import { M, STAND, VSim, stone, type Peau, type VPose, type VRig } from './veilleur';
import { P, bake, breath, capOf, gait, listen, seq, wave, type Act } from './veilleur_clips';
import type { CMat, Mesh } from './mesh';
import { type V, at, clamp, keys, lerp, smooth, TAU } from './math';
import { Cloth } from './cloth';
import type { Jobs } from './types';
import { chevetGeantJobs } from './gardiens_lit';
import { priseJobs } from './gardiens_prise';
import { forgeJobs } from './gardiens_forge';
import { DIRS, GAITS, SPIN, torsoYaw, type Dir } from '../../src/art/stride';

// ── ceux qui dorment debout ──
/** Un rang de dormeurs ne penche pas d'un seul bloc : chacun laisse tomber sa cloche du côté où il regarde. */
const cote = (cap: number) => (Math.cos(cap) > -.01 ? 1 : -1);
/** Souffle lent : il monte en un tiers du temps, et redescend pendant les deux autres. */
const souffle = (t: number) => Math.sin(TAU * t + .55 * Math.sin(TAU * t));
export const dort = (t: number, cap: number): VPose => { const s = cote(cap), b = souffle(t), r = souffle(t - .1); return P({ hz: 31.6 + .8 * b, hpitch: 5, hroll: 2.4 * s, hx: -1.6 * s, lean: 27 - 2 * b, side: 3 * s, bp: 38 - 3.4 * r, br: (Math.sin(cap) < -.9 ? 19 : 10) * s + 1.4 * r * s, by: 7 * s, rx: -14.5, ry: 15, rz: 19.6 + 1.1 * r, lx: 14.5, ly: 14, lz: 18.4 + 1.1 * r, rc: .5, lc: .52, rb: 2, lb: 2, elb: .25 }); };
/** Le même sommeil, dans n'importe quel cap : le côté où penche sa cloche change en chemin, sans à-coup. */
const somme = (cap: number): VPose => { const a = ((cap / TAU * 360) % 360 + 360) % 360, s = 1 - 2 * smooth(95, 130, a) * (1 - smooth(190, 262, a)), n = smooth(235, 268, a) * (1 - smooth(272, 306, a)); return { ...dort(0, 0), hroll: 2.4 * s, hx: -1.6 * s, side: 3 * s, br: 10 * s + 9 * n, by: 7 * s }; };
const depuis = (n: number, list: (s: number, d: VPose) => Parameters<typeof seq>[2]) => (t: number, cap: number) => { const d = dort(0, cap); return seq(n, d, list(cote(cap), d))(t); };
/** Il rêve : un sursaut, la cloche cogne et tinte, une main monte et ne trouve rien, le poids change de jambe, et tout retombe. */
const remue = depuis(22, (s, d) => [
  [3, { hz: d.hz - 1, bp: d.bp + 4, lean: d.lean + 2 }], [5, { hz: 33.8, lean: 17, bp: 15, br: -9 * s, twist: 9 * s, rx: -17, ry: 22, rz: 34, rc: .12, rb: -16 }, 'back'], [8, { bp: 23, by: -17 * s, br: -7 * s, rz: 35.5, ry: 24, rc: .3 }],
  [12, { hx: 2.6 * s, hroll: -3 * s, side: -3 * s, hz: 32.6, by: -10 * s, rz: 27, ry: 19, twist: -4 * s, lx: 16, lz: 21 }], [15, { bp: 43, lean: 29, hz: 31, rz: 18, ry: 14, rb: 4, rc: .5 }, 'in'], [17, { bp: 34, br: 6 * s, by: 4 * s }], [21, d]]);
const reveille = depuis(16, (s, d) => [
  [2, { hz: d.hz - 1.2, bp: d.bp + 5, lean: d.lean + 2 }], [4, { hz: 35, lean: 9, side: 0, hroll: 0, hx: 0, bp: -5, br: 0, by: 0, up: 3, rx: -18, rz: 30, lx: 18, lz: 29, rc: .1, lc: .1, elb: .7 }, 'back'],
  [7, { by: 24 * s, bp: 2, lean: 13, hz: 34 }], [9, { by: 24 * s }], [12, { by: -10 * s, bp: 6, up: 1 }], [15, breath(0)]]);

/** Il s'incline, longuement. La main vient à la poitrine d'abord ; le bassin recule, sans quoi il tomberait. */
const salue = seq(41, STAND, [
  [4, { hz: 34.6, lean: 12, bp: 1, up: 1.5, rx: -15, ry: 15, rz: 30 }], [9, { hz: 33.6, lean: 16, bp: 9, up: .5, rx: -3.6, ry: 18, rz: 45, rb: 34, rc: .3, elb: .75 }, 'out'],
  [17, { hz: 29.4, hy: -6.5, hpitch: 12, lean: 43, bp: 64, up: 0, rx: -3, ry: 23, rz: 34, lx: 18, ly: 2, lz: 22, lc: .2 }], [19, { lean: 41.6, bp: 60 }], [24, { lean: 42.6, bp: 62.5 }], [31, { hz: 29, lean: 43.4, bp: 65 }],
  [37, { hz: 33.4, hy: 0, hpitch: 3, lean: 17, bp: 12, rx: -12, ry: 17, rz: 33, rb: 10, elb: .5, lx: 16.5, ly: 11, lz: 24.5 }], [40, STAND]]);
/** Qui dort a déjà la tête basse : il finit de s'incliner sans se relever, et sa main vient à la poitrine en chemin. */
const plonge = (t: number, cap: number): VPose => { const d = dort(0, cap); return seq(8, d, [[2, { bp: d.bp + 3, lean: d.lean + 3, rx: -12, ry: 18, rz: 23, by: 5 * cote(cap) }], [7, salue(31 / 40)]])(t); };
/** Une main à plat sur la pierre, puis la cloche contre le mur, comme une oreille. Il reste ainsi. */
const ecoute = seq(34, STAND, [
  [3, { hz: 34, lean: 13, bp: 2 }], [9, { hz: 33, lean: 22, twist: 9, bp: 8, rx: -12, ry: 33, rz: 50, rb: -62, rc: .04, elb: .8 }], [14, { hz: 31.8, hy: 3.4, hpitch: 8, lean: 31, twist: 13, bp: 5, br: 25, by: 34, lx: 15, ly: 19, lz: 25 }], [16, { lean: 30, br: 22 }],
  [23, { lean: 30.6, br: 23 }], [27, { lean: 33, br: 29, hz: 31.2 }], [33, { lean: 33.4, br: 30 }]]);

// ── la grille ──
/** un point du monde, dans le repère du corps */
const vers = (cap: number, w: V): V => { const y = torsoYaw(cap), c = Math.cos(y), s = Math.sin(y); return [w[0] * c - w[1] * s, w[0] * s + w[1] * c, w[2]]; };
/** Écart de chaque main au milieu de la grille : les barreaux sont à 8 px, et finiront à 21,6. */
const ECART: [number, number, ('io' | 'in' | 'out' | 'lin' | 'back')?][] = [[0, 8], [8, 8], [13, 11.2, 'out'], [18, 10.8], [21, 9.4], [25, 10.6], [28, 21.6, 'in'], [40, 21.6]];
const barreaux = keys<{ x: number }>({ x: 8 }, ECART.map(([t, x, e]) => [t, { x }, e])), N_TORD = 41;
const tord = (t: number, cap: number): VPose => {
  const i = t * (N_TORD - 1), force = smooth(8.5, 12, i) * (1 - smooth(18, 20, i)) + smooth(22, 25, i) * (1 - smooth(27, 28.5, i)), tremble = force * Math.sin(i * 2.9), x = barreaux(i).x, prise = smooth(2, 7, i) * (1 - smooth(33, 38, i));
  const p = seq(N_TORD, STAND, [
    [3, { hz: 34, lean: 14, bp: 4 }], [7, { hz: 31.6, hy: 1, lean: 27, bp: 20, rc: 1, lc: 1, elb: 1, rb: -10, lb: -10 }],
    // un premier effort : tout le corps recule, et rien
    [12, { hz: 28.4, hy: -5.5, hpitch: -4, lean: 21, bp: -10, side: -3 }, 'out'], [18, { hz: 27.8, bp: -14, side: 3 }], [21, { hz: 32, hy: 0, hpitch: 4, lean: 28, bp: 30, side: 0 }],
    // il se ramasse, et ça cède d'un coup
    [25, { hz: 26.8, hy: -6.5, hpitch: -5, lean: 20, bp: -19 }, 'out'], [28, { hz: 30.8, hy: 1.5, hpitch: 4, lean: 31, bp: 14, side: 3 }, 'in'], [31, { hz: 31.4, lean: 29, bp: 27, side: 0 }], [34, { bp: 23, rc: .5, lc: .5 }], [40, { ...STAND }]])(t);
  const d = vers(cap, [x, -20, 34 + .5 * tremble]), g = vers(cap, [-x, -20, 34 - .5 * tremble]), m = (a: number, b: number) => lerp(a, b, prise);
  return { ...p, hz: p.hz + .45 * tremble, side: p.side + .7 * tremble, rx: m(p.rx, d[0]), ry: m(p.ry, d[1]), rz: m(p.rz, d[2]), lx: m(p.lx, g[0]), ly: m(p.ly, g[1]), lz: m(p.lz, g[2]) };
};

// ── la porte de bronze ──
/** Un anneau pend au battant, à hauteur de son front, du côté du mur : c'est la main de ce côté qui le tient, où que passe le reste du corps. */
const anneau = (cap: number, p: VPose, k: number, ferme: number): VPose => { const h = vers(cap, [-3 * Math.cos(cap), -25, 48]), m = (a: number, b: number) => lerp(a, b, k); return Math.cos(cap) < 0 ? { ...p, rx: m(p.rx, h[0]), ry: m(p.ry, h[1]), rz: m(p.rz, h[2]), rc: m(p.rc, ferme), rb: m(p.rb, -20) } : { ...p, lx: m(p.lx, h[0]), ly: m(p.ly, h[1]), lz: m(p.lz, h[2]), lc: m(p.lc, ferme), lb: m(p.lb, -20) }; };
const empoigne = (t: number, cap: number): VPose => { const i = t * 7; return anneau(cap, seq(8, STAND, [[2, { hz: 34, lean: 14, bp: 2 }], [5, { hz: 33, lean: 19, bp: 6 }], [7, { hz: 32, lean: 24, bp: 12 }]])(t), smooth(1, 5, i), i < 5 ? .1 : 1); };
/** Il marche, et le battant vient avec lui. */
const ouvre = (t: number, cap: number): VPose => anneau(cap, gait(t, P({ hz: 31.6, lean: 25, bp: 13 }), GAITS.walk, cap), 1, 1);

/** Un bras passé entre deux barreaux vers une flamme au sol : il gagne deux pouces, tremble, retombe, recommence. */
const tend = (t: number, cap: number): VPose => {
  const k = keys<{ v: number; h: number }>({ v: 0, h: 0 }, [[0, {}], [.4, { v: 1, h: 1 }, 'out'], [.54, { v: 1.06, h: 1.1 }], [.62, { v: .5, h: -.9 }, 'in'], [.7, { v: .34, h: -.5 }, 'out'], [1, { v: 0, h: 0 }]])(t), g = .5 * Math.sin(TAU * 9 * t) * smooth(.3, .5, t) * (1 - smooth(.54, .6, t)), d = vers(cap, [22 + 4 * k.v + g, -25 - 11 * k.v, 21 + 5 * k.h]), a = vers(cap, [-8, -19, 44]);
  // le bras sort du linceul par le côté : vu de dos, c'est tout ce qui dit son geste
  return P({ hz: 28.6 - 1.4 * k.v, hx: -1.5, hy: 1 + 1.6 * k.v, hpitch: 5, hroll: -3, lean: 30 + 4 * k.v, twist: 12 + 6 * k.v, side: -7 - 5 * k.v, bp: 30 - 14 * k.v - 3 * k.h, br: -10 - 7 * k.v, by: -8, rx: d[0], ry: d[1], rz: d[2], rc: .16 + .3 * (1 - clamp(k.v)), rb: -14 - 12 * k.v, lx: a[0], ly: a[1], lz: a[2], lc: 1, lb: -8, elb: .5 });
};

// ── le sonneur ──
/** L'estrade et la pierre où il est assis, en unités du modèle ; l'ancre est au sol, sous le bord avant de la pierre. */
const SOL = 9, PIERRE = 29, LARGE = 23, FOND = 40;
/** Le plus vieux de tous : pierre blanchie, mousse aux épaules, linceul en charpie, et une cloche fendue dont un éclat manque. */
export const VIEUX: Peau = (() => {
  const age = (c: CMat, seed: number, mousse = .74): CMat => ({ ...c, base: c.base + .06, tex: (u, v, w) => c.tex!(u, v, w) + (Math.abs(noise(u * 1.4 + w * .12, v * .24, seed) - .5) < .05 ? -.34 : 0), alt: { mat: { ramp: ramp('12283a 1c4448 2f6650 62904e'), base: .5, form: .9 }, when: (u, v, w) => noise(u * 1.6 + 4, v * .34 + w * .1, seed + 9) > mousse } });
  const charpie = (c: CMat, k: number): CMat => ({ ...c, base: c.base + .05, cut: (u, v, w) => c.cut!(u, v, w) || v > 1 - k * (noise(u * 3.4, 4, 7) * .7 + noise(u * 9, 1, 3) * .5) || (v > .4 && noise(u * 5, v * 7, 33) > .84) });
  const fente = (u: number, v: number) => { const a = Math.atan2(Math.sin(u - .5), Math.cos(u - .5)) - .09 * Math.sin(v * .9) - .05 * Math.sin(v * 2.3); return v < 12.5 && Math.abs(a) < .03 + .03 * (1 - v / 12.5); }, eclat = (u: number, v: number) => Math.hypot(Math.atan2(Math.sin(u - .66), Math.cos(u - .66)) / .17, v / 4.2) < .8 + .3 * noise(u * 6, v, 2);
  return { ...M, bras: age(stone(1.1, .16, 11), 61), torse: age(M.torse, 67), jambe: age(stone(1.1, .16, 31), 71, .86), main: { ...M.main, base: .68 }, linceul: charpie(M.linceul, .3), jupe: charpie(M.jupe, .24),
    // le même bronze que les autres, un vert plus pâle : on n'y touche plus depuis longtemps, sauf à la lèvre
    cloche: { ...M.cloche, ramp: ramp('0e1a26 1d3a40 35605a 5a8a78 92b494 ccdab4'), cut: eclat, tex: (u, v, w) => (fente(u, v) ? -.62 : 0) + M.cloche.tex!(u, v, w) } };
})();
/** Assis, son linceul s'étale sur la pierre et pend derrière ; et on lui a mis une couverture sur les genoux. */
const PL = 19, PN = 24, PP = 1.62;
class Assis extends VSim {
  plaid: Cloth | null = null;
  override step(p: VPose, yaw: number, dt: number, way?: number): VRig {
    const r = super.step(p, yaw, dt, way); for (const c of [this.shroud, this.skirt, ...this.bands]) pose(c);
    if (p.hy > ASSIS.hy + 1.5) return r; // pas encore assis : rien sur les genoux
    const lit = (i: number, j: number): V => at({ ...r.root, o: [r.hip.o[0], r.hip.o[1], 0] }, [(j - (PN - 1) / 2) * PP, 1 + i * PP, r.hip.o[2] + 7.4]), c = (this.plaid ??= new Cloth(PL, PN, lit, { width: () => PP, height: () => PP, bend: .16 }));
    for (let j = 7; j < PN - 7; j++) c.pin(0, j, lit(0, j));
    c.step(dt, this.t, { gravity: 250, drag: 4, wind: () => [0, 0, 0], ground: [0, 0, 0], friction: .5, grip: .6 }, this.caps(r).filter((_, k) => k < 5 || k === 7 || k === 8).map(q => ({ ...q, ra: q.ra + 1.1, rb: q.rb + 1.1 }))); pose(c); return r;
  }
  peint(m: Mesh) { if (!this.plaid) return; const g = this.plaid.rowsOf(); m.grid(g, PLAID, (i, j) => [j * PP, i * PP, 0], (i, j) => { const a = g[i]![Math.max(0, j - 2)]!, b = g[i]![Math.min(PN - 1, j + 2)]!, c = g[i]![j]!; return clamp((c[1] - (a[1] + b[1]) / 2) * .11 + (c[2] - (a[2] + b[2]) / 2) * .05, -.22, .14); }); }
}
/** la laine des lits d'ici, et ses deux raies */
const PLAID: CMat = { ramp: ramp('17142a 3a304a 52435a 6d5a69 8b7679 ab978d'), base: .5, form: 1.3, bias: 1, tex: (u, v) => (noise(u * .7, v * .9, 5) - .5) * .1, cut: (u, v) => v > 27.4 + 1.6 * noise(u * .9, 2, 8), alt: { mat: { ramp: ramp('302a44 675c6c 857a80 a49a94 c2b8a8 dcd3bd'), base: .56, form: 1.2 }, when: (_u, v) => (v > 20.5 && v < 22.6) || (v > 24.2 && v < 25.4) } };
function pose(c: Cloth) {
  for (let k = 0; k < c.p.length; k += 3) {
    if (!c.inv[k / 3]) continue; const x = c.p[k]!, y = c.p[k + 1]!, z = c.p[k + 2]!;
    if (Math.abs(x) < LARGE && y < 0 && y > -FOND && z < PIERRE + .4) { if (y > -4 && z < PIERRE - 4) { c.p[k + 1] = .2; c.v[k + 1] = Math.max(0, c.v[k + 1]!); } else { c.p[k + 2] = PIERRE + .4; c.v[k + 2] = Math.max(0, c.v[k + 2]!); c.v[k] = c.v[k]! * .96; c.v[k + 1] = c.v[k + 1]! * .96; } }
    else if (z < SOL + .3) { c.p[k + 2] = SOL + .3; c.v[k] = c.v[k]! * .9; c.v[k + 1] = c.v[k + 1]! * .9; c.v[k + 2] = 0; }
  }
}
/** Où pend la corde (du monde), d'où elle vient, et sa hauteur de prise. */
const CX = 27, CY = 2, HAUT = 146, PRISE = 66;
/** glisse : de combien la corde est descendue ; lache : la main l'a quittée ; vent : elle se balance encore */
interface Corde { glisse: number; vent: number }
const CHANVRE: CMat = { ramp: ramp('1a1420 3c2c34 6a5148 9a7d60 c8aa80'), base: .6, form: .7, pri: 2.4, tex: (_u, v) => (((v % 4.2) + 4.2) % 4.2 < 1.5 ? -.3 : .05) }, LAINE: CMat = { ramp: ramp('181a2e 303c58 566a84 889cac c6d0cc'), base: .58, form: 1, pri: 2.4, tex: (_u, v) => (((v % 3) + 3) % 3 < 1.1 ? -.2 : .04) };
function corde(m: Mesh, k: Corde) {
  const le = (z: number): V => { const q = (HAUT - z) / HAUT; return [CX + k.vent * q * q, CY, Math.max(SOL + .8, z)]; }, bas = 24 - k.glisse, brin = (z0: number, z1: number, r: number, mat: CMat) => { const n = Math.max(2, Math.ceil((z0 - z1) / 3)), b = m.K.length; m.tube(Array.from({ length: n + 1 }, (_, i) => le(lerp(z0, z1, i / n))), r, mat, 8); for (let q = b; q < m.K.length; q++) m.T[q * 3 + 1] = m.P[q * 3 + 2]! + k.glisse; };
  brin(HAUT, 84 - k.glisse, .9, CHANVRE); brin(86 - k.glisse, 50 - k.glisse, 1.9, LAINE); brin(52 - k.glisse, Math.max(SOL + 1, bas), .9, CHANVRE);
  // ce qui n'a plus la place de pendre se love au pied
  const reste = SOL + 1 - bas; if (reste > 1) m.tube(Array.from({ length: 9 }, (_, i): V => { const a = i / 8 * Math.min(1, reste / 16) * 5; return [CX + k.vent * .8 + Math.sin(a) * 3.4, CY + 1 - Math.cos(a) * 5 + 5, SOL + 1]; }), .9, CHANVRE, 6);
}
const ASSIS: VPose = P({ hx: 0, hy: -13, hz: PIERRE + 6, hpitch: -4, lean: 30, bp: 24, br: -4, by: 0, rx: -10.5, ry: 4, rz: 48.4, rc: .5, rb: -40, lx: CX, ly: CY, lz: PRISE, lc: .95, lb: 10, frx: -9, fry: 8, frz: SOL, flx: 9, fly: 6, flz: SOL, elb: .5 });
/** la main gauche suit la corde : `z`, sa hauteur ; la corde ne part jamais sans elle */
type Etat = VPose & Corde;
const sonneur = (n: number, base: Partial<Etat>, list: [number, Partial<Etat>, ('io' | 'in' | 'out' | 'lin' | 'back')?][]) => { const k = keys<Etat>({ ...ASSIS, glisse: 0, vent: 0, ...base }, [[0, {}], ...list]); return (t: number) => k(t * (n - 1)); };
const ENDORMI: Partial<VPose> = { lean: 37, bp: 50, br: 11, by: 9, side: 3, lx: 10.5, ly: 4.4, lz: 48, lc: .5, lb: -40, hz: PIERRE + 5.4 };
const attend = (t: number): Etat => { const b = souffle(t); return { ...ASSIS, glisse: 0, vent: 0, lean: 30 - 1.4 * b, hz: ASSIS.hz + .3 * b, bp: 24 - 2 * souffle(t - .1), lz: PRISE + .5 * b }; };
const roupille = (t: number): Etat => { const b = souffle(t); return { ...ASSIS, ...ENDORMI, glisse: 0, vent: 0, lean: 37 - 2.2 * b, hz: PIERRE + 5.4 + .4 * b, bp: 50 - 3.6 * souffle(t - .1) }; };
/** Le coup : il s'étire le long de la corde, tout le poids descend dedans, puis c'est la cloche qui le remonte. */
const sonne = sonneur(27, {}, [
  [3, { lz: PRISE + 13, lean: 17, bp: 6, hz: PIERRE + 7.4, twist: -5, side: -3 }, 'out'], [6, { lz: PRISE - 17, glisse: 30, lean: 44, bp: 34, hz: PIERRE + 5, twist: 9, side: 5 }, 'in'], [7, { lz: PRISE - 19, glisse: 32, lean: 45.5 }],
  [12, { lz: PRISE + 17, glisse: -4, lean: 15, bp: 0, hz: PIERRE + 7.6, twist: -6, side: -4 }], [16, { lz: PRISE - 1, glisse: 14, lean: 32, bp: 28, twist: 3, side: 2, hz: PIERRE + 5.8 }], [20, { lz: PRISE + 6, glisse: 0, lean: 27, bp: 20, twist: -1, side: -1 }], [23, { lz: PRISE + 1, lean: 30.6 }], [26, { ...ASSIS, glisse: 0 }]]);
const sendort = sonneur(34, {}, [
  [5, { lean: 32, bp: 33 }], [8, { bp: 41 }, 'in'], [10, { bp: 25, lean: 29 }, 'out'], [16, { bp: 31, br: 2, lz: PRISE - 5 }], [20, { bp: 46, lean: 34, lz: PRISE - 13, glisse: 1 }, 'in'], [22, { bp: 39 }],
  // la main glisse, puis oublie
  [25, { lz: 50, ly: 5, lx: CX - 4, vent: 1.5, lean: 35, bp: 44, lc: .6 }, 'in'], [27, { ...ENDORMI, lz: 44, vent: -2.4 }, 'in'], [30, { bp: 53, vent: 1.4 }], [33, { ...ENDORMI, vent: 0 }]]);
const sereveille = sonneur(22, ENDORMI, [
  [2, { bp: 54, lean: 38.5 }], [4, { hz: PIERRE + 7.6, lean: 18, side: 0, bp: 3, br: 0, by: 0, up: 2.5, lx: 17, lz: 50, lc: .1 }, 'back'], [7, { by: -26, bp: 6, twist: -8 }], [9, { by: -26 }], [12, { by: 24, twist: 7, bp: -4, lean: 21, up: 1, lx: CX - 2, ly: 5, lz: PRISE - 6, lc: .15 }], [13, { lx: CX, ly: CY, lz: PRISE }, 'lin'], [14, { lc: .95, vent: 1.6 }], [16, { vent: -1, by: 6, twist: 2, bp: 12 }], [18, { vent: .4 }], [21, { ...ASSIS, vent: 0 }]]);
/** Il s'habille debout devant la pierre, puis s'assied : sans cela la jupe naîtrait sous ses cuisses. */
const assoit = (p: VPose, k: number): VPose => { const d = smooth(.25, 1, k), m = (a: number, b: number) => lerp(a, b, d); return { ...p, hy: m(6, p.hy), hz: m(SOL + 33, p.hz), hpitch: m(0, p.hpitch), lean: m(0, p.lean), rx: m(-17, p.rx), ry: m(8, p.ry), rz: m(SOL + 27, p.rz), lx: m(17, p.lx), ly: m(8, p.ly), lz: m(SOL + 27, p.lz), fry: m(4, p.fry), fly: m(3, p.fly) }; };
const assis = (n: number, fps: number, pose: (t: number) => Etat, o: Partial<Act> = {}): Act => ({ n, fps, legs: true, gust: 2, grip: .82, sim: Assis, peau: VIEUX, cadre: { w: 130, h: 190, ax: 65, ay: 158 }, habille: assoit, pose, plus: (m, _r, t, sim) => { (sim as Assis).peint(m); corde(m, pose(t)); }, ...o });

const coup = (i0: number, k: number) => (i: number) => (i < i0 || i > i0 + 4 ? 0 : (i & 1 ? 1 : -1) * (i0 + 5 - i) * k);
const SURSAUT = [7 / 3, 8 / 3, 3, 10 / 3, 11 / 3];
/** De même pour `listen` : sa main qui se tend, puis sa cloche qui change de côté. */
const OREILLE = [1, 28].flatMap(a => [0, 1, 2, 3, 4].map(i => (a + i) / 3));
const RANG: readonly Dir[] = ['e', 'se', 's', 'sw', 'w', 'n'], ACTS: Record<string, [readonly Dir[], Act]> = {
  dort_debout: [RANG, { n: 16, fps: 3.2, loop: true, gust: 2.4, pose: dort }],
  remue: [RANG, { n: 22, fps: 10, gust: 2.4, events: { 5: 'toll', 14: 'pas' }, ring: coup(5, .26), pose: remue }],
  reveil_debout: [RANG, { n: 16, fps: 10, events: { 4: 'toll' }, ring: coup(4, .3), pose: reveille }],
  salue: [['n', 's', 'e', 'w'], { n: 41, fps: 9, events: { 9: 'main', 17: 'salue', 31: 'releve' }, air: () => 9, pose: salue }],
  penche_ecoute: [['n', 'e', 'w'], { n: 34, fps: 9, events: { 9: 'main', 14: 'contact' }, air: () => 9, pose: ecoute }],
  tend: [['n'], { n: 30, fps: 5, loop: true, gust: 2.4, pose: tend }],
  // ── ce qui passe d'une pose à l'autre (src/world/body.ts) ──
  plonge: [['n', 's', 'e', 'w'], { n: 8, fps: 15, air: () => 9, pose: plonge }],
  empoigne: [['e', 'w'], { n: 8, fps: 14, events: { 5: 'main' }, pose: empoigne }],
  ouvre: [['e', 'w'], { n: 16, fps: 10, loop: true, gait: GAITS.walk, speed: 28, pose: ouvre }],
  tord: [['n'], { n: N_TORD, fps: 10, tient: true, events: { 7: 'prise', 10: 'force', 23: 'force', 27: 'cede', 34: 'lache' }, pose: tord }],
};
export function gardiensJobs(): Jobs {
  const out: Jobs = {}; for (const [name, [dirs, act]] of Object.entries(ACTS)) for (const d of dirs) out[`${name}_${d}`] = () => bake(act, capOf(d));
  // la cloche qui se redresse d'un coup : les images qui manquent entre 0,2 et 0,4 s de l'éveil, trois fois plus serrées
  for (const d of RANG) out[`sursaut_${d}`] = () => ({ ...bake({ ...ACTS.reveil_debout![1], events: undefined, quand: SURSAUT }, capOf(d)), fps: 30 });
  for (const d of DIRS) out[`oreille_${d}`] = () => bake({ n: 18, fps: 18, quand: OREILLE, pose: listen }, capOf(d));
  // il se tourne en dormant : une image par cap, comme spin_cw, la tête toujours basse
  for (const [n, s] of [['cw', 1], ['ccw', -1]] as const) out[`somme_${n}`] = () => bake({ n: SPIN, fps: 9, loop: true, gust: 2.4, spin: s, pose: t => somme(s * TAU * t) }, 0);
  const S = capOf('s'); for (const [name, act] of Object.entries({ attend: assis(12, 2.8, attend, { loop: true }), sonne: assis(27, 12, sonne, { events: { 4: 'tire', 6: 'toll' } }), s_endort: assis(34, 9, sendort, { events: { 27: 'main' } }), dort: assis(12, 2.6, roupille, { loop: true }), se_reveille: assis(22, 11, sereveille, { events: { 4: 'toll', 13: 'main' }, ring: coup(4, .3) }) })) out[`sonneur_${name}`] = () => bake(act, S);
  return { ...out, ...priseJobs(), ...chevetGeantJobs(), ...forgeJobs() };
}
