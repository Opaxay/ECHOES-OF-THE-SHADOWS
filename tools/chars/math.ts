/** Petite algèbre 3D des personnages. Repère : x droite, y vers la caméra, z haut (celui du jeu). */
export type V = [number, number, number];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const deg = Math.PI / 180;

/** Repère local : origine + axes du corps (x = gauche du personnage, y = devant lui, z = haut). */
export interface Bone { o: V; x: V; y: V; z: V }
export const ROOT: Bone = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
export const at = (b: Bone, p: V): V => [
  b.o[0] + b.x[0] * p[0] + b.y[0] * p[1] + b.z[0] * p[2],
  b.o[1] + b.x[1] * p[0] + b.y[1] * p[1] + b.z[1] * p[2],
  b.o[2] + b.x[2] * p[0] + b.y[2] * p[1] + b.z[2] * p[2]];
export const dir = (b: Bone, p: V): V => sub(at(b, p), b.o);
export const local = (b: Bone, p: V): V => { const d = sub(p, b.o); return [dot(d, b.x), dot(d, b.y), dot(d, b.z)]; };
/** Os enfant : décalé de p, puis tourné. yaw > 0 vers sa gauche, pitch > 0 penche en avant, roll > 0 penche à gauche. */
export function child(b: Bone, p: V, yaw = 0, pitch = 0, roll = 0): Bone {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // ordre : roulis, puis tangage, puis lacet
  const R = (v: V): V => {
    let [x, y, z] = v;
    [x, z] = [x * cr + z * sr, -x * sr + z * cr];
    [y, z] = [y * cp + z * sp, -y * sp + z * cp];
    [x, y] = [x * cy + y * sy, -x * sy + y * cy];
    return [x, y, z];
  };
  return { o: at(b, p), x: dir(b, R([1, 0, 0])), y: dir(b, R([0, 1, 0])), z: dir(b, R([0, 0, 1])) };
}
/** Os dont l'axe z va de a vers c ; ref oriente l'axe y. */
export function aim(a: V, c: V, ref: V): Bone {
  const z = norm(sub(c, a)); let y = sub(ref, mul(z, dot(ref, z))); y = len(y) < 1e-3 ? [0, 1, 0] : norm(y);
  // repère indirect : x = z ^ y inversé pour garder la chiralité du jeu
  return { o: a, x: mul(cross(z, y), -1), y, z };
}
/** Membre à deux segments : renvoie le coude (ou le genou) ; pole = direction où il pointe. */
export function ik(a: V, c: V, l1: number, l2: number, pole: V): { mid: V; end: V } {
  let d = sub(c, a); let L = len(d); const M = (l1 + l2) * .999; if (L > M) { d = mul(d, M / L); L = M; }
  const n = norm(d), k = (l1 * l1 - l2 * l2 + L * L) / (2 * Math.max(L, .01)), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const p = norm(sub(pole, mul(n, dot(pole, n))));
  return { mid: mad(mad(a, n, k), p, h), end: add(a, d) };
}

// ── Images clés ──
export type Ease = 'io' | 'in' | 'out' | 'lin' | 'hold' | 'back';
const EASE: Record<Ease, (t: number) => number> = {
  io: t => t * t * (3 - 2 * t), in: t => t * t * t, out: t => 1 - (1 - t) ** 3, lin: t => t, hold: () => 0,
  back: t => { const s = 1.9, u = t - 1; return u * u * ((s + 1) * u + s) + 1; },
};
/** Suite de poses partielles : chaque clé hérite de la précédente. La courbe de la clé décrit l'ARRIVÉE sur elle. */
export function keys<P extends object>(base: P, list: [number, Partial<P>, Ease?][]): (t: number) => P {
  const full: { t: number; p: P; e: Ease }[] = []; let cur = base;
  for (const [t, p, e] of list) { cur = { ...cur, ...p }; full.push({ t, p: cur, e: e ?? 'io' }); }
  return (t: number) => {
    if (t <= full[0]!.t) return full[0]!.p; const last = full[full.length - 1]!; if (t >= last.t) return last.p;
    let i = 1; while (full[i]!.t < t) i++;
    const a = full[i - 1]!, b = full[i]!, k = EASE[b.e]((t - a.t) / (b.t - a.t)); const out = { ...a.p } as Record<string, number>;
    for (const q in b.p) { const u = (a.p as Record<string, number>)[q]!, v = (b.p as Record<string, number>)[q]!; out[q] = u + (v - u) * k; }
    return out as P;
  };
}
