/**
 * De la 3D au pixel art. On rend en suréchantillonné, puis chaque pixel VOTE pour une seule matière et un seul ton
 * de sa rampe : pas de moyenne de couleurs, donc des grappes nettes. Ensuite : occlusion, traits, pixels orphelins, contour.
 */
import type { Frame } from '../../src/core/types';
import { makeSurface, type Col } from '../paint/kit';
import type { CMat, Mesh } from './mesh';
import { V, clamp, lerp } from './math';
import { SQUASH } from '../../src/art/stride';

/** Écrasement de la profondeur : la caméra regarde de 3/4, un corps y paraît moins profond que haut. */
export const KD = SQUASH;
const VIEW: V = (() => { const l = Math.hypot(1, KD); return [0, 1 / l, KD / l]; })();
export const project = (p: V): [number, number] => [p[0], KD * p[1] - p[2]];
const depthOf = (p: V) => p[1] + KD * p[2];

/** Retouche dessinée à la main, collée au pixel près à un point 3D (lanterne, clochette). */
export interface Stamp { rows: string[]; key: Record<string, { c: Col; emit?: number; nx?: number; nz?: number }>; at: V; ax: number; ay: number; bias?: number; z?: number }
export interface Mur { y: number; e: number; z: number }
export interface RasterOpts { /** un mur au nord, à `y` devant lui, épais de `e`, haut de `z` : ce qui passe derrière ou dedans n'est pas peint */ mur?: Mur; w: number; h: number; ax: number; ay: number; ss?: number; stamps?: Stamp[]; outline?: Col | null; /** seuil de couverture d'un pixel */ cover?: number; /** un îlot plus petit que ça (en px) est une miette */ crumb?: number; /** rien n'est peint sous cette hauteur (corps dans l'eau) */ water?: boolean; /** lueur à travers l'étoffe */ glow?: { at: V; r: number; c: Col } }

/** normales sur 32 crans : la lumière tombe en aplats, comme la couleur */
const level = (n: number) => Math.min(255, 128 + Math.round(n * 15.9) * 8);

export function shoot(m: Mesh, o: RasterOpts): Frame {
  const S = o.ss ?? 6, W = o.w * S, H = o.h * S, N = W * H;
  const dep = new Float32Array(N).fill(-1e9), mat = new Int16Array(N).fill(-1), ton = new Float32Array(N), nxA = new Float32Array(N), nyA = new Float32Array(N), nzA = new Float32Array(N), zA = new Float32Array(N);
  const mats: CMat[] = [], ids = new Map<CMat, number>(); const idOf = (c: CMat) => { let i = ids.get(c); if (i === undefined) { i = mats.length; mats.push(c); ids.set(c, i); } return i; };
  const { P, N: NN, T, K, I, M } = m;
  for (let t = 0; t < M.length; t++) {
    const mt = M[t]!, a = I[t * 3]!, b = I[t * 3 + 1]!, c = I[t * 3 + 2]!;
    const X = (k: number) => (P[k * 3]! + o.ax + .5) * S, Y = (k: number) => (KD * P[k * 3 + 1]! - P[k * 3 + 2]! + o.ay + .5) * S, D = (k: number) => P[k * 3 + 1]! + KD * P[k * 3 + 2]! + (mt.bias ?? 0);
    const x0 = X(a), y0 = Y(a), x1 = X(b), y1 = Y(b), x2 = X(c), y2 = Y(c), ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-6) continue;
    const d0 = D(a), d1 = D(b), d2 = D(c), xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - .5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - .5));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const fx = x + .5, fy = y + .5, l1 = ((fx - x0) * (y2 - y0) - (x2 - x0) * (fy - y0)) / ar, l2 = ((x1 - x0) * (fy - y0) - (fx - x0) * (y1 - y0)) / ar, l0 = 1 - l1 - l2; if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
      const d = l0 * d0 + l1 * d1 + l2 * d2, i = y * W + x; if (d <= dep[i]!) continue;
      const g = (A: number[], q: number) => l0 * A[a * 3 + q]! + l1 * A[b * 3 + q]! + l2 * A[c * 3 + q]!;
      if (o.water && g(P, 2) < 0) continue;
      if (o.mur) { const e = -o.mur.y - g(P, 1); if (e > 0 && g(P, 2) + KD * Math.max(0, e - o.mur.e) < o.mur.z) continue; }
      const u = g(T, 0), v = g(T, 1), w = g(T, 2); if (mt.cut?.(u, v, w)) continue;
      let nx = g(NN, 0), ny = g(NN, 1), nz = g(NN, 2); const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      let f = nx * VIEW[0] + ny * VIEW[1] + nz * VIEW[2], mm = mt; if (f < 0) { nx = -nx; ny = -ny; nz = -nz; f = -f; if (mt.back) mm = mt.back; }
      if (mm.alt?.when(u, v, w)) mm = mm.alt.mat;
      dep[i] = d; mat[i] = idOf(mm); nxA[i] = nx; nyA[i] = ny; nzA[i] = nz; zA[i] = g(P, 2);
      ton[i] = mm.base + (mm.form ?? 1) * ((f - .8) * .5 + nz * .16) + (l0 * K[a]! + l1 * K[b]! + l2 * K[c]!) + (mm.tex ? mm.tex(u, v, w) : 0);
    }
  }
  // ── vote ──
  const n = o.w * o.h, pm = new Int16Array(n).fill(-1), pt = new Float32Array(n), pd = new Float32Array(n).fill(-1e9), nX = new Float32Array(n), nZ = new Float32Array(n), pz = new Float32Array(n), thr = (o.cover ?? .45) * S * S;
  const cnt = new Float32Array(Math.max(1, mats.length));
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    cnt.fill(0); let tot = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = mat[(y * S + j) * W + x * S + i]!; if (k >= 0) { const w = mats[k]!.pri ?? 1; cnt[k]! += w; tot += Math.max(1, w); } }
    if (tot < thr) continue; let best = 0; for (let k = 1; k < mats.length; k++) if (cnt[k]! > cnt[best]!) best = k;
    let c = 0, t = 0, d = 0, a = 0, b = 0, e = 0, z = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const q = (y * S + j) * W + x * S + i; if (mat[q] !== best) continue; c++; t += ton[q]!; d += dep[q]!; a += nxA[q]!; b += nyA[q]!; e += nzA[q]!; z += zA[q]!; }
    const p = y * o.w + x, L = Math.hypot(a, b, e) || 1; pm[p] = best; pt[p] = t / c; pd[p] = d / c; nX[p] = a / L; nZ[p] = e / L; pz[p] = z / c;
  }
  // ── occlusion et traits de séparation : ce qui passe derrière s'assombrit ──
  const adj = new Float32Array(n);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const p = y * o.w + x; if (pm[p]! < 0) continue; let oc = 0, wt = 0, edge = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (!i && !j) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h) continue; const q = Y * o.w + X, r = 1 / Math.hypot(i, j); wt += r; if (pm[q]! < 0 || mats[pm[q]!]!.noLine) continue;
      const dd = pd[q]! - pd[p]!; oc += r * clamp((dd - 1.2) / 4); if (Math.abs(i) + Math.abs(j) === 1 && dd > 2) edge = Math.max(edge, clamp((dd - 1.4) / 3));
    }
    adj[p] = -.34 * oc / wt * 2 - .16 * edge;
  }
  // ── miettes : un bout de tissu trop fin se détache en points flottants, on les ôte ──
  const seen = new Uint8Array(n); for (let p0 = 0; p0 < n; p0++) if (pm[p0]! >= 0 && !seen[p0]) {
    const isle = [p0]; seen[p0] = 1; for (let k = 0; k < isle.length; k++) { const p = isle[k]!, x = p % o.w, y = (p - x) / o.w; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = Y * o.w + X; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h || seen[q] || pm[q]! < 0) continue; seen[q] = 1; isle.push(q); } }
    if (isle.length < (o.crumb ?? 6)) for (const p of isle) { pm[p] = -1; pd[p] = -1e9; }
  }
  const lv = new Int8Array(n).fill(-1);
  for (let p = 0; p < n; p++) if (pm[p]! >= 0) { const r = mats[pm[p]!]!.ramp.length - 1; lv[p] = Math.round(clamp(pt[p]! + adj[p]! * (mats[pm[p]!]!.emit ? 0 : 1)) * r); if (r > 2 && lv[p]! < 1) lv[p] = 1; }
  // ── pixels orphelins : un ton isolé rejoint ses voisins de même matière ──
  for (let pass = 0; pass < 2; pass++) { const src = lv.slice(); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const p = y * o.w + x; if (pm[p]! < 0) continue; let same = 0, cntN = 0, sum = 0; const near: number[] = [];
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h) continue; const q = Y * o.w + X; if (pm[q] !== pm[p]) continue; cntN++; sum += src[q]!; near.push(src[q]!); if (src[q] === src[p]) same++; }
    if (cntN >= 2 && !same) { near.sort((a, b) => a - b); lv[p] = near[near.length >> 1]!; } } }
  // ── écriture ──
  const s = makeSurface(o.w, o.h), A = s.albedo.data, G = s.geo.data, Q = s.mat.data;
  const put = (p: number, c: Col, a: number, b: number, z: number, em: number, wet: number) => { const i = p * 4; A[i] = c[0]; A[i + 1] = c[1]; A[i + 2] = c[2]; A[i + 3] = 255; G[i] = level(a); G[i + 1] = level(b); G[i + 2] = Math.round(clamp(z, 0, 255)); G[i + 3] = 255; Q[i] = Math.round(em * 255); Q[i + 1] = Math.round(wet * 255); Q[i + 2] = 0; Q[i + 3] = 255; };
  for (let p = 0; p < n; p++) if (pm[p]! >= 0) { const c = mats[pm[p]!]!; put(p, c.ramp[lv[p]!]!, nX[p]!, nZ[p]!, pz[p]!, c.emit ?? 0, c.wet ?? 0); }
  if (o.glow) { const [gx, gy] = project(o.glow.at), { r, c } = o.glow; for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const p = y * o.w + x, d = Math.hypot(x - gx - o.ax, y - gy - o.ay) / r; if (pm[p]! < 0 || d >= 1) continue; const k = Math.ceil((1 - d) * 3) / 3, i = p * 4; for (let b = 0; b < 3; b++) A[i + b] = lerp(A[i + b]!, c[b]! * (.45 + .55 * lv[p]! / 4), k * .55); Q[i] = Math.round(k * 70); } }
  for (const st of o.stamps ?? []) {
    const [px, py] = project(st.at), X0 = Math.round(px + o.ax) - st.ax, Y0 = Math.round(py + o.ay) - st.ay, d = depthOf(st.at) + (st.bias ?? 0);
    st.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = st.key[row[i]!]; if (!k || (o.water && st.at[2] < j - st.ay)) continue; const X = X0 + i, Y = Y0 + j; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h) continue; const p = Y * o.w + X; if (pd[p]! > d) continue; pd[p] = d; pm[p] = 30000; put(p, k.c, k.nx ?? 0, k.nz ?? 0, st.z ?? st.at[2] - (j - st.ay), k.emit ?? 0, 0); } });
  }
  // ── contour extérieur sélectif ──
  if (o.outline !== null) {
    const src = pm.slice(); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const p = y * o.w + x; if (src[p]! >= 0) continue; let q = -1;
      for (const [i, j] of [[0, -1], [1, 0], [-1, 0], [0, 1]] as const) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= o.w || Y >= o.h) continue; const k = Y * o.w + X; if (src[k]! < 0 || src[k] === 30000 || mats[src[k]!]!.noLine) continue; q = k; break; }
      if (q >= 0) put(p, o.outline ?? mats[src[q]!]!.ramp[0]!, nX[q]! * .9, nZ[q]! * .5, pz[q]!, 0, 0);
    }
  }
  return trim({ surface: s, ax: o.ax, ay: o.ay });
}

/** Rogne le vide autour de l'image. */
export function trim(f: Frame): Frame {
  const { w, h, data } = f.surface.albedo; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
  const s = makeSurface(x1 - x0 + 1, y1 - y0 + 1);
  for (const c of ['albedo', 'geo', 'mat'] as const) for (let y = y0; y <= y1; y++) s[c].data.set(f.surface[c].data.subarray((y * w + x0) * 4, (y * w + x1 + 1) * 4), (y - y0) * s[c].w * 4);
  return { surface: s, ax: f.ax - x0, ay: f.ay - y0 };
}
