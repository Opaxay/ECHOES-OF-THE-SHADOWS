/**
 * SPRITES D'OBJETS : rend un modèle voxel dans la projection du monde (sx = x, sy = y - z), sous n'importe quel yaw.
 * Aucune lumière peinte : l'albédo sort en tons francs de la palette, la forme est décrite par les normales et la hauteur.
 */
import { VOX, type Flip, type Frame, type Pixels, type VoxelModel } from '../core/types';
import { posedBounds, toGrid, YAW_STEP } from './models/pose';
import { distanceField, trace } from './models/ray';

const SUB = 4;                     // 4x4 rayons par pixel, vote majoritaire : net à tous les angles, sans couleur intermédiaire
const COVER = 6;                   // rayons touchés (sur 16) pour qu'un pixel existe : garde les tiges fines
/**
 * Raccourci de la profondeur PROPRE de l'objet (sy = y·f - z) : à f = 1 une sphère s'affiche comme un oeuf, un seau comme un puits.
 * L'ancre, elle, suit le repère du monde ; l'écart (< 3 px sur la profondeur d'un objet) ne se voit pas au sol.
 */
const DEPTH = .62, ROUND: Partial<Record<VoxelModel['id'], number>> = { balle: .2, pot: .42, /* à plat sur les planches, ils se lisent comme un dessin */ habits_tombes: 1, souliers: .9 };
/** f du raccourci. Un pixel du sprite, à l'écran en sy et de hauteur z, est au point réel y = pos.y + (sy + z - pos.y) / f. */
export const depthFactor = (model: VoxelModel): number => ROUND[model.id] ?? DEPTH;
const INK = [13, 11, 30];          // indigo du contour, teinté par la matière voisine
const cache = new WeakMap<VoxelModel, Map<number, Frame>>();
const normals = new WeakMap<VoxelModel, Float32Array>();

/** Normales lissées : gradient de la matière dans un voisinage 5^3, pondéré par la distance. */
function smoothNormals(m: VoxelModel): Float32Array {
  let out = normals.get(m); if (out) return out;
  const N = m.size ?? VOX; out = new Float32Array(N ** 3 * 3);
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, n++) {
    if (!m.voxels[n]) continue;
    let x = 0, y = 0, z = 0;
    for (let c = -2; c <= 2; c++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const d2 = a * a + b * b + c * c, I = i + a, J = j + b, K = k + c; if (!d2 || d2 > 6) continue;
      if (I >= 0 && J >= 0 && K >= 0 && I < N && J < N && K < N && m.voxels[I + N * (J + N * K)]) { const g = 1 / d2; x -= a * g; y -= b * g; z -= c * g; }
    }
    const l = Math.hypot(x, y, z) || 1; out[n * 3] = x / l; out[n * 3 + 1] = y / l; out[n * 3 + 2] = z / l;
  }
  normals.set(m, out); return out;
}

/** Ce qui se dessine d'un modèle : son dessin s'il en a un à lui, au plus fin. */
const vu = (m: VoxelModel): VoxelModel => (m.dessin ?? m).fine ?? m.dessin ?? m;

const blank = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

export function voxelFrame(model: VoxelModel, yaw: number, flip: Flip): Frame {
  if (model.peint) return model.peint();
  let byPose = cache.get(model); if (!byPose) cache.set(model, byPose = new Map());
  const key = (((yaw % 16) + 16) % 16) * 3 + flip; let frame = byPose.get(key);
  if (!frame) byPose.set(key, frame = render(vu(model), yaw * YAW_STEP, flip));
  return frame;
}

function render(model: VoxelModel, angle: number, flip: Flip): Frame {
  const S = model.scale ?? 1, N = model.size ?? VOX, B = posedBounds(model, flip), G = toGrid(model, flip), dist = distanceField(model), nrm = smoothNormals(model);
  const cs = Math.cos(angle), sn = Math.sin(angle), F = depthFactor(model);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const a of [B.a0, B.a1]) for (const b of [B.b0, B.b1]) { const x = (a * cs - b * sn) * S, y = (a * sn + b * cs) * S; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const left = Math.floor(x0) - 1, top = Math.floor(y0 * F - B.c1 * S) - 1, w = Math.ceil(x1) + 1 - left, h = Math.ceil(y1 * F - B.c0 * S) + 1 - top;
  const hue = new Uint8Array(w * h), nx = new Float32Array(w * h), nz = new Float32Array(w * h), hz = new Float32Array(w * h), depth = new Float32Array(w * h).fill(-1e9);

  // direction du regard (0, -1, -f) ramenée dans la grille : d'abord yaw inverse et échelle, puis bascule
  const back = (x: number, y: number, z: number) => { const a = (x * cs + y * sn) / S, b = (-x * sn + y * cs) / S, c = z / S, m = G.m; return [m[0]! * a + m[1]! * b + m[2]! * c, m[3]! * a + m[4]! * b + m[5]! * c, m[6]! * a + m[7]! * b + m[8]! * c] as const; };
  const D = back(0, -1, -F), count = new Map<number, number>();
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    count.clear(); let hits = 0; const samples: number[] = [];
    for (let q = 0; q < SUB * SUB; q++) {
      const X = left + px + ((q % SUB) + .5) / SUB, sy = top + py + ((q / SUB | 0) + .5) / SUB;
      const Y = y1 + 1, Z = Y * F - sy, o = back(X, Y, Z), ox = o[0] + G.ox, oy = o[1] + G.oy, oz = o[2] + G.oz;
      const clip = clipGrid(N, ox, oy, oz, D[0], D[1], D[2]); if (!clip) continue;
      const t = trace(dist, ox, oy, oz, D[0], D[1], D[2], clip[0], clip[1]); if (t < 0) continue;
      const n = Math.min(N - 1, Math.max(0, (ox + D[0] * t) | 0)) + N * (Math.min(N - 1, Math.max(0, (oy + D[1] * t) | 0)) + N * Math.min(N - 1, Math.max(0, (oz + D[2] * t) | 0)));
      const v = model.voxels[n]!; hits++; count.set(v, (count.get(v) ?? 0) + 1); samples.push(v, n, Y - t, Z - t * F);
    }
    if (hits < COVER) continue;
    let best = 0, votes = 0; for (const [v, c] of count) if (c > votes) { votes = c; best = v; }
    let gx = 0, gy = 0, gz = 0, z = 0, y = 0, c = 0;
    for (let s = 0; s < samples.length; s += 4) if (samples[s] === best) { const n = samples[s + 1]! * 3; gx += nrm[n]!; gy += nrm[n + 1]!; gz += nrm[n + 2]!; y += samples[s + 2]!; z += samples[s + 3]!; c++; }
    // normale de la grille vers le monde : transposée de la bascule, puis yaw
    const m = G.m, a = m[0]! * gx + m[3]! * gy + m[6]! * gz, b = m[1]! * gx + m[4]! * gy + m[7]! * gz, up = m[2]! * gx + m[5]! * gy + m[8]! * gz;
    const wx = a * cs - b * sn, wy = Math.max(0, a * sn + b * cs), l = Math.hypot(wx, wy, up) || 1, p = py * w + px;
    hue[p] = best; nx[p] = wx / l; nz[p] = up / l; hz[p] = z / c; depth[p] = y / c + F * z / c;
  }

  const surface = { albedo: blank(w, h), geo: blank(w, h), mat: blank(w, h) }, { albedo: A, geo: E, mat: M } = surface;
  const put = (p: number, r: number, g: number, b: number, x: number, z: number, height: number, em: number) => {
    const i = p * 4; A.data[i] = r; A.data[i + 1] = g; A.data[i + 2] = b; A.data[i + 3] = 255;
    E.data[i] = 128 + x * 127; E.data[i + 1] = 128 + z * 127; E.data[i + 2] = height; E.data[i + 3] = 255;
    M.data[i] = em * 255; M.data[i + 3] = 255;
  };
  const near = [1, -1, w, -w];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const p = py * w + px, v = hue[p]!;
    if (v) {
      // trait intérieur : la partie qui passe derrière une autre s'assombrit au raccord
      let k = 1; for (const o of near) if (hue[p + o] && depth[p + o]! - depth[p]! > 5) k = .58;
      const c = model.palette[v]!, em = model.emissive?.[v] ?? 0; if (em) k = 1;
      put(p, c[0] * k + INK[0]! * (1 - k), c[1] * k + INK[1]! * (1 - k), c[2] * k + INK[2]! * (1 - k), nx[p]!, nz[p]!, hz[p]!, em);
      continue;
    }
    // contour sélectif : encre teintée par la matière, plus légère sur les arêtes du haut
    let n = -1, over = false;
    for (const o of near) { const q = p + o; if (q < 0 || q >= hue.length || (Math.abs(o) === 1 && ((q / w) | 0) !== py) || !hue[q]) continue; if (n < 0 || depth[q]! > depth[n]!) n = q; if (o === w) over = true; }
    if (n < 0) continue;
    const c = model.palette[hue[n]!]!, k = over ? .3 : .16;
    put(p, INK[0]! + c[0] * k, INK[1]! + c[1] * k, INK[2]! + c[2] * k, nx[n]!, nz[n]!, hz[n]!, 0);
  }
  return { surface, ax: -left, ay: -top };
}

/** Rogne le rayon à la grille ; renvoie [t0, t1] ou null. */
function clipGrid(N: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): [number, number] | null {
  let a = 0, b = 1e9;
  for (const [o, d] of [[ox, dx], [oy, dy], [oz, dz]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < 0 || o >= N) return null; continue; }
    const p = -o / d, q = (N - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q));
  }
  return a < b ? [a, b] : null;
}

const outlines = new WeakMap<VoxelModel, Map<number, Pixels>>();
/**
 * Silhouette pure vue par une lampe lointaine placée au sud, à hauteur de l'objet : blanc opaque sur transparent, rognée au plus juste.
 * Première ligne = haut de l'objet. Pour les icônes de l'interface et les croquis du carnet (à teinter librement).
 */
export function silhouette(model: VoxelModel, yaw: number, flip: Flip): Pixels {
  let byPose = outlines.get(model); if (!byPose) outlines.set(model, byPose = new Map());
  const key = (((yaw % 16) + 16) % 16) * 3 + flip, known = byPose.get(key); if (known) return known;
  const B = posedBounds(model, flip), G = toGrid(model, flip), cs = Math.cos(yaw * YAW_STEP), sn = Math.sin(yaw * YAW_STEP), R = 24, H = Math.ceil(B.c1);
  const hits = new Uint8Array(R * 2 * H);
  for (let k = 0; k < VOX; k++) for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++) {
    if (!model.voxels[i + VOX * (j + VOX * k)]) continue;
    for (let s = 0; s < 4; s++) { // deux points par axe horizontal : pas de trou quand le voxel est de biais
      const x = i + .25 + (s & 1) * .5 - G.ox, y = j + .25 + (s >> 1) * .5 - G.oy, z = k + .5 - G.oz, m = G.m;
      const a = m[0]! * x + m[3]! * y + m[6]! * z, b = m[1]! * x + m[4]! * y + m[7]! * z, c = m[2]! * x + m[5]! * y + m[8]! * z;
      const X = Math.floor(a * cs - b * sn) + R, Z = H - 1 - Math.floor(c); if (Z >= 0 && Z < H && X >= 0 && X < R * 2) hits[Z * R * 2 + X] = 1;
    }
  }
  let x0 = R * 2, x1 = 0, z0 = H, z1 = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < R * 2; x++) if (hits[z * R * 2 + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
  const out = blank(Math.max(1, x1 - x0), Math.max(1, z1 - z0));
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) if (hits[z * R * 2 + x]) out.data.fill(255, ((z - z0) * out.w + x - x0) * 4, ((z - z0) * out.w + x - x0) * 4 + 4);
  byPose.set(key, out); return out;
}
