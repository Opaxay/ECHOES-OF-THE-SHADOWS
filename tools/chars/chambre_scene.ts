/**
 * UN GÉANT QUI JOUE UNE SCÈNE. Une marche, un salut, un genou en terre : rien ne s'arrête entre deux, c'est le même corps, la même étoffe et la même cloche du début à la fin.
 * Il se déplace pour de vrai dans l'image : l'ancre reste au sol, à sa place, et ce sont ses pieds qui le portent. Un pied posé garde sa place, au pixel ; il ne bouge qu'en se levant.
 * Écrit en secondes, et au sol en px de l'écran depuis l'ancre (x vers la droite, y vers nous). Le jeu prend la suite là où la scène finit : même pied, même instant de la foulée (src/levels/dortoir.gestes.ts).
 */
import { compose } from '../../src/art/chars';
import type { Frame } from '../../src/core/types';
import { LEG_DIRS, SQUASH, STANCE, capOf, strideOf, torsoYaw, yawOf, type Gait } from '../../src/art/stride';
import { belleOiseau } from './oiseau';
import { VSim, bell, buildVeilleur, vrig, type VEnv, type VPose } from './veilleur';
import { gait, shade } from './veilleur_clips';
import { Mesh } from './mesh';
import { shoot } from './pixel';
import { TAU, clamp, deg, lerp, mul, smooth, type V } from './math';
import type { Baked, Shot } from './types';

// ───── des poses qui s'enchaînent sans s'arrêter ─────
/** Ce qu'il fait en arrivant sur une pose : il la traverse (rien), il s'y arrête, ou il y tombe. */
export type Arrivee = 'stop' | 'choc';
export type Fil<P> = readonly (readonly [number, Partial<P>, Arrivee?])[];
/** Une courbe par grandeur, qui passe par chaque pose sans ralentir et sans jamais la dépasser. Une grandeur qu'une pose ne nomme pas ne s'y pose pas : elle va droit à la suivante qui la nomme. */
export function fil<P extends object>(base: P, l: Fil<P>): (t: number) => P {
  const B = base as Record<string, number>, C: Record<string, { t: number; v: number; e?: Arrivee }[]> = {}; for (const k in B) C[k] = [{ t: l[0]?.[0] ?? 0, v: B[k]! }];
  for (const [t, p, e] of l) for (const [k, v] of Object.entries(p as Record<string, number>)) { const c = (C[k] ??= [{ t: l[0]![0], v: 0 }]); if (c.at(-1)!.t >= t) c.pop(); c.push({ t, v, e }); }
  const T = Object.entries(C).map(([k, c]) => {
    const n = c.length, d = c.slice(1).map((q, i) => (q.v - c[i]!.v) / (q.t - c[i]!.t)), m = c.map((q, i) => { if (!i || i === n - 1 || q.e) return 0; const a = d[i - 1]!, b = d[i]!; if (a * b <= 0) return 0; const ha = q.t - c[i - 1]!.t, hb = c[i + 1]!.t - q.t, w1 = 2 * hb + ha, w2 = hb + 2 * ha; return (w1 + w2) / (w1 / a + w2 / b); });
    return [k, (t: number) => { if (t <= c[0]!.t) return c[0]!.v; if (t >= c[n - 1]!.t) return c[n - 1]!.v; let i = 1; while (c[i]!.t < t) i++; const a = c[i - 1]!, b = c[i]!, h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u, fin = b.e === 'choc' ? d[i - 1]! * 2.2 : m[i]!; return a.v * (2 * u3 - 3 * u2 + 1) + m[i - 1]! * h * (u3 - 2 * u2 + u) + b.v * (3 * u2 - 2 * u3) + fin * h * (u3 - u2); }] as const;
  });
  return t => { const o = {} as Record<string, number>; for (const [k, f] of T) o[k] = f(t); return o as P; };
}
export const melange = <P extends object>(a: P, b: P, k: number): P => { if (k <= 0) return a; if (k >= 1) return b; const o = { ...a } as Record<string, number>; for (const q in b) { const u = (a as Record<string, number>)[q], v = (b as Record<string, number>)[q]!; o[q] = u === undefined ? v : u + (v - u) * k; } return o as P; };

// ───── où il est, où sont ses pieds ─────
/** x, y : le corps, px de l'écran depuis l'ancre ; lacet : le buste ; jambes : où elles vont. Degrés. */
export interface Racine { x: number; y: number; lacet: number; jambes: number }
/** Un pas : il quitte sa place à `t0`, se pose à `t1` en (x, y), px de l'écran, tourné de `lacet`. `p` : le talon levé (à genoux, l'orteil seul touche). `leve` : jusqu'où il monte. `glisse` : l'orteil traîne au sol. */
export interface Appui { t0: number; t1: number; x: number; y: number; lacet: number; p?: number; z?: number; leve?: number; /** le temps que met son talon à se lever, s */ decolle?: number }
export interface Env { /** l'air et l'étoffe : d'où vient le vent, px/s ; de combien il est épais */ vent?: V; epais?: number; grip?: number }
export interface Scene {
  /** s avant 0 : ce qu'il faisait, pour que l'étoffe en sorte */ avant: number;
  racine: (t: number) => Racine; pieds: readonly [readonly Appui[], readonly Appui[]]; corps: (t: number) => VPose;
  env?: (t: number) => Env; souffle?: number; /** la cloche tremble, px */ tinte?: (t: number) => number;
}
const cyc = (a: number, b: number) => { const d = (((b - a) % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
/** Où en est un pied, dans le monde. Il se soulève par le talon, passe, et se pose par le talon ; un petit pas se lève à peine. */
function pied(l: readonly Appui[], t: number) {
  let i = 0; while (i + 1 < l.length && l[i + 1]!.t0 <= t) i++; const a = l[i]!, b = l[i + 1], pas = (u: Appui, v: Appui) => clamp(Math.hypot(v.x - u.x, (v.y - u.y) / SQUASH) / 34);
  const talon = (u: Appui, v?: Appui) => (v && (u.p ?? 0) < 20 && (v.p ?? 0) < 20 ? 28 * pas(u, v) : (u.p ?? 0)), orteil = (u: Appui | undefined, v: Appui) => (u && (v.p ?? 0) < 20 && (u.p ?? 0) < 20 ? -12 * pas(u, v) : (v.p ?? 0));
  const place = (q: Appui, p: number) => { const r = p * deg, L = (q.p ?? 0) > 20 ? 0 : p > 0 ? 6 : -5, m = L * (1 - Math.cos(r)), w = q.lacet * deg; return { x: q.x + Math.sin(w) * m, y: q.y / SQUASH + Math.cos(w) * m, z: (q.z ?? 0) + L * Math.sin(r), p, lacet: q.lacet, porte: Math.abs(p) < 9 && !(q.z! > .4) }; };
  if (t < a.t1 && i > 0) { // en l'air
    const u = l[i - 1]!, k = (t - a.t0) / (a.t1 - a.t0), e = smooth(0, 1, k), A = place(u, talon(u, a)), B = place(a, orteil(u, a)); return { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e), z: lerp(A.z, B.z, e) + Math.sin(k * Math.PI) * (a.leve ?? 1.5 + 3 * pas(u, a)), p: lerp(A.p, B.p, e), lacet: u.lacet + cyc(u.lacet, a.lacet) * e, porte: false };
  }
  const pose = i ? smooth(0, .07, t - a.t1) : 1, part = b ? smooth(-(b.decolle ?? .13), 0, t - b.t0) : 0; return place(a, lerp(lerp(orteil(l[i - 1], a), a.p ?? 0, pose), talon(a, b), part));
}
/** Un point de l'écran, dans le repère de son corps. */
export const versCorps = (r: Racine, x: number, y: number, z: number): V => { const w = r.lacet * deg, X = x - r.x, Y = (y - r.y) / SQUASH; return [X * Math.cos(w) - Y * Math.sin(w), X * Math.sin(w) + Y * Math.cos(w), z]; };
/** Un point de son corps au sol [vers sa gauche, devant lui], à l'écran. */
export const auSol = (x: number, y: number, lacet: number, gauche: number, devant: number) => { const w = lacet * deg; return { x: x + gauche * Math.cos(w) + devant * Math.sin(w), y: y + (-gauche * Math.sin(w) + devant * Math.cos(w)) * SQUASH }; };
/** Ses pieds au repos, tourné ainsi. */
export const repos = (i: 0 | 1, x: number, y: number, lacet: number, t0: number, t1: number, o: Partial<Appui> = {}): Appui => ({ t0, t1, lacet, ...auSol(x, y, lacet, i ? 5.6 : -5.6, i ? -2.5 : 2), ...o });
/** À genoux : l'orteil derrière lui. */
export const genou = (i: 0 | 1, x: number, y: number, lacet: number, t0: number, t1: number, o: Partial<Appui> = {}): Appui => ({ t0, t1, lacet, ...auSol(x, y, lacet, i ? 6 : -6, i ? -19 : -18), z: 1.5, p: 62, leve: 1.2, ...o });

// ───── la marche ─────
/** Une ligne droite, parcourue avec cette foulée : `s(t)` px depuis l'ancre dans ce cap ; au point `s0` sa phase est `phi0` (0 : le pied droit touche). */
export interface Marche { g: Gait; cap: number; x: number; y: number; s: (t: number) => number; s0: number; phi0: number }
export const phase = (m: Marche, t: number) => m.phi0 + (m.s(t) - m.s0) / strideOf(m.g, m.cap);
/** Les pas qu'elle pose entre deux instants, talon après talon : là où le jeu les poserait (src/world/feet.ts). Le premier est celui qui porte déjà. */
export function foulees(i: 0 | 1, m: Marche, de: number, a: number): Appui[] {
  const S = strideOf(m.g, m.cap), R = S * STANCE / 2, w = yawOf(m.cap), out: Appui[] = [], en = (p: number): Omit<Appui, 't0' | 't1'> => { const s = m.s0 + (p - m.phi0) * S + R, l = i ? 5.4 : -5.4; return { x: m.x + Math.cos(m.cap) * s + Math.cos(w) * l, y: m.y + Math.sin(m.cap) * s - Math.sin(w) * l * SQUASH, lacet: w / deg }; };
  const quand = (p: number) => { let t = de; while (t < a && phase(m, t) < p) t += 1 / 480; return t; }, touche = (n: number) => n - i * .5, n0 = Math.floor(phase(m, de) + i * .5 + 1e-6);
  out.push({ t0: de - 9, t1: de - 9, ...en(touche(n0)) }); for (let n = n0 + 1; ; n++) { const t0 = quand(touche(n) - 1 + STANCE), t1 = quand(touche(n) - 1e-5); if (t1 >= a) break; out.push({ t0, t1, ...en(touche(n)), decolle: Math.max(.08, .19 * (t1 - t0) / .36) }); } return out;
}
/** Le corps d'une marche, à cet instant de la foulée, sans les pieds. */
export const allant = (phi: number, base: VPose, g: Gait, cap: number, o?: Parameters<typeof gait>[4]): VPose => gait(((phi % 1) + 1) % 1, base, g, cap, o);

// ───── la cuisson ─────
/** Deux images, ancres confondues : la part de pixels qui changent. Sous `PAREIL`, l'oeil n'y voit que l'étoffe qui grouille : on garde la même image, `TIENT` fois au plus. */
const PAREIL = .12, TIENT = 2, ecart = (f: Frame, g: Frame) => {
  const a = f.surface.albedo, b = g.surface.albedo, x0 = -Math.max(f.ax, g.ax), y0 = -Math.max(f.ay, g.ay), x1 = Math.max(a.w - f.ax, b.w - g.ax), y1 = Math.max(a.h - f.ay, b.h - g.ay); let d = 0, n = 0;
  const en = (p: typeof a, x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : (y * p.w + x) * 4); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = en(a, x + f.ax, y + f.ay), j = en(b, x + g.ax, y + g.ay), A = i >= 0 && a.data[i + 3], B = j >= 0 && b.data[j + 3]; if (B) n++; if (!A !== !B || (A && B && (a.data[i] !== b.data[j] || a.data[i + 1] !== b.data[j + 1]))) d++; } return d / Math.max(1, n);
};
export const poseA = (s: Scene, t: number): VPose => {
  const r = s.racine(t), w = r.jambes * deg, f = ([0, 1] as const).map(i => { const q = pied(s.pieds[i], t), dx = q.x - r.x, dy = q.y - r.y / SQUASH; return { x: dx * Math.cos(w) - dy * Math.sin(w), y: dx * Math.sin(w) + dy * Math.cos(w), z: q.z, p: q.p, w: cyc(r.jambes, q.lacet) * deg }; }), [R, L] = f as [typeof f[0], typeof f[0]];
  return { ...s.corps(t), tx: r.x, ty: r.y / SQUASH, ryaw: r.lacet, frx: R.x, fry: R.y, frz: R.z, frp: R.p, frw: R.w, flx: L.x, fly: L.y, flz: L.z, flp: L.p, flw: L.w };
};
const CADRE = { w: 300, h: 190, ax: 130, ay: 130 };
/** Les images de `de` à `a`, `fps` par seconde ; `boucle` : la dernière rejoint la première. `hand` : où est son corps, px de l'écran depuis l'ancre, et 1 quand il a le genou à terre. Ses ombres de contact sont peintes. */
export function cuire(s: Scene, de: number, a: number, fps = 30, o: { boucle?: boolean; events?: Record<number, string>; cadre?: typeof CADRE; /** sa cloche ; défaut, celle à l'oiseau */ tete?: typeof bell } = {}): Baked {
  const DT = 1 / 240, env: VEnv = { wind: [0, 0, 0], gust: s.souffle ?? 2.4, period: o.boucle ? a - de : 4, ground: [0, 0, 0] }, p0 = poseA(s, -s.avant), droit = (k: number): VPose => ({ ...p0, hpitch: p0.hpitch * k, lean: p0.lean * k }), r0 = s.racine(-s.avant);
  const sim = new VSim(droit(0), 0, env), pas = (p: VPose, way: number) => sim.step(p, 0, DT, way);
  for (let k = 0; k < 1; k += DT / .6) pas(droit(k), r0.jambes); sim.t = 0;
  let t = -s.avant, avant = r0; const aller = (fin: number) => { while (t < fin - 1e-9) { const h = Math.min(DT, fin - t); t += h; const r = s.racine(t), e = s.env?.(t) ?? {}, v: V = [(r.x - avant.x) / h, (r.y - avant.y) / h / SQUASH, 0]; avant = r; env.wind = [v[0] * .45 + (e.vent?.[0] ?? 0), v[1] * .45 + (e.vent?.[1] ?? 0), e.vent?.[2] ?? 0]; env.drag = e.epais ?? 3; env.grip = e.grip; pas(poseA(s, t), r.jambes); } };
  if (o.boucle) aller(de); const n = Math.round((a - de) * fps) + (o.boucle ? 0 : 1), shots: Shot[] = []; let gardees = 0;
  for (let i = 0; i < n; i++) {
    const u = de + i / fps; aller(u); const r = s.racine(u), p = poseA(s, u), rig = vrig(p, 0, r.jambes), m = new Mesh(), b = buildVeilleur(m, rig, sim, p, s.tinte?.(u) ?? 0, true, undefined, o.tete ?? ((q, c) => belleOiseau(q, c))), c = o.cadre ?? CADRE; let f = shoot(m, { ss: 4, crumb: 30, ...c });
    for (const j of [0, 1] as const) { const q = pied(s.pieds[j], u); if (!q.porte) continue; const h = Math.round(capOf(q.lacet * deg) / TAU * LEG_DIRS), o1 = shade(h / LEG_DIRS * TAU).frame; f = compose({ ...o1, ax: o1.ax - Math.round(q.x), ay: o1.ay - Math.round(q.y * SQUASH) }, f); }
    const last = shots.at(-1); if (last && gardees < TIENT && ecart(last.frame, f) < PAREIL) { f = last.frame; gardees++; } else gardees = 0;
    shots.push({ frame: f, hand: [r.x, r.y, 0], bell: [b.o[0], b.o[1] * SQUASH, b.o[2]] });
  }
  // chaque pied qui se pose à plat s'entend, à cette image-là
  const events: Record<number, string> = { ...o.events }; for (const l of s.pieds) for (const q of l) if ((q.p ?? 0) < 20 && q.t1 > de && q.t1 <= a - .02) events[Math.round((q.t1 - de) * fps)] = 'pas';
  return { fps, loop: !!o.boucle, shots, events };
}
export { mul };
export const lacetDe = (cap: number) => torsoYaw(cap) / deg;
export const jambesDe = (cap: number) => yawOf(cap) / deg;
