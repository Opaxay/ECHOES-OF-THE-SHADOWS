/**
 * SURFACE LISSÉE D'UN MODÈLE, pour les seules ombres DESSINÉES : flamme contre l'objet, l'ombre au mur agrandit chaque voxel cinq ou dix fois et l'on en
 * voyait les cubes. La reconnaissance des formes lit toujours les voxels (world/shadowcast.ts sans `lisse`) : les énigmes n'en savent rien.
 *
 * Chaque face visible est un point d'une pente taillée en marches. On la remet à la hauteur moyenne de ses voisines, en suivant la surface pas à pas et par
 * paires symétriques : une pente redevient droite, une face plate ou l'épaisseur d'une planche ne bougent pas, un coin s'émousse d'un tiers de voxel.
 */
import { VOX, type VoxelModel } from '../../core/types';
import { distanceField, trace } from './ray';

/** Poids des voisines, de la face elle-même à la quatrième ; écart le plus grand, en voxels. */
const POIDS = [5, 4, 3, 2, 1], MAX = .45;
/** Codage : 0..127 près de la surface, qui passe à SEUIL, à PAR par voxel ; au-delà, LOIN + la distance dont un rayon peut sauter. */
export const SEUIL = 64, PAR = 63, LOIN = 128;
/** Taille au mur d'un voxel, px, à partir de laquelle ses marches se verraient. En dessous l'ombre reste celle des voxels, au pixel près. */
export const VOXEL_VU = 1.5;
/** Pas d'un rayon près de la surface : la part de la distance restante, et le plus petit, en voxels, qui grandit d'un pas à l'autre : celui qui rase un long plan en sort quand même. */
export const AVANCE = .8, PETIT = .1, GRANDIT = .004;

/** Un cube de deux voxels, un bit par coin : les cas où ses pleins ne se tiennent pas tous par une face ; profondeur du vide entre deux qui ne se touchent que par un coin. */
const PONT = .15;
const COUPE = Uint8Array.from({ length: 256 }, (_, s) => { let seen = s & -s; for (let i = 0; i < 4; i++) for (let q = 0; q < 8; q++) if (seen >> q & 1) for (const a of [1, 2, 4]) seen |= s & 1 << (q ^ a); return seen === s ? 0 : 1; });

const fields = new WeakMap<VoxelModel, Uint8Array>();

/** Un octet par voxel : le champ de distance de ray.ts, plus la profondeur sous la surface lissée. Interpolé entre les centres, il dessine cette surface. */
export function smoothField(m: VoxelModel): Uint8Array {
  let out = fields.get(m); if (out) return out;
  const far = distanceField(m), N = m.size ?? VOX, P = N + 2, step = [1, P, P * P] as const, faces: number[] = [];
  const solid = new Uint8Array(P ** 3), depth = new Float32Array(P ** 3).fill(1), thick = new Float32Array(P ** 3); // une marge vide autour : aucun bord à tester
  const at = (i: number, j: number, k: number) => i + 1 + P * (j + 1 + P * (k + 1));
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, n++) if (!far[n]) solid[at(i, j, k)] = 1;
  let from = new Float32Array(P ** 3), to = new Float32Array(P ** 3);
  for (let axis = 0; axis < 3; axis++) { thick.fill(0); for (const sens of [step[axis]!, -step[axis]!]) {
    faces.length = 0; for (let n = P * P; n < P * P * (P - 1); n++) if (solid[n] && !solid[n + sens]) { faces.push(n); from[n] = 0; }
    for (const along of step) if (along !== step[axis]) {
      for (const n of faces) {
        let a = n, b = n, ha = 0, hb = 0, sum = from[n]! * POIDS[0]!, all = POIDS[0]!;
        for (let i = 1; i < POIDS.length; i++) { // d'un voxel de chaque côté, en montant ou en descendant d'une marche au plus
          const da = next(solid, a + along, sens), db = next(solid, b - along, sens); if (da > 1 || db > 1) break;
          a += along + da * sens; b += -along + db * sens; ha += da; hb += db; const p = POIDS[i]!; sum += p * (ha + from[a]! + hb + from[b]!); all += 2 * p;
        }
        to[n] = sum / all;
      }
      [from, to] = [to, from];
    }
    for (const n of faces) {
      const h = .5 + Math.max(-MAX, Math.min(MAX, from[n]!)); depth[n + sens] = Math.min(depth[n + sens]!, 1 - h);
      if (sens > 0) { thick[n] = h; if (solid[n - sens]) depth[n] = Math.min(depth[n]!, h); } else depth[n] = Math.min(depth[n]!, thick[n] ? (thick[n]! + h) / 2 : h); // vu des deux côtés, il est mince : sa moitié d'épaisseur
    }
  } }
  const coin = Array.from({ length: 8 }, (_, q) => (q & 1) + P * ((q >> 1 & 1) + P * (q >> 2)));
  for (let n = 0; n < P * P * (P - 1); n++) if (depth[n]! < 1) { // deux voxels qui ne se touchent que par un coin : la tige qu'ils font ne se coupe pas là
    let s = 0; for (let q = 0; q < 8; q++) s |= solid[n + coin[q]!]! << q;
    if (COUPE[s]) for (let q = 0; q < 8; q++) if (!(s >> q & 1)) { const e = n + coin[q]!; depth[e] = Math.min(depth[e]!, PONT); }
  }
  out = new Uint8Array(N ** 3);
  for (let k = 0, n = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, n++) { const q = far[n]!, d = Math.round(depth[at(i, j, k)]! * PAR); out[n] = q > 1 ? LOIN + q : q ? SEUIL + d : SEUIL - d; }
  fields.set(m, out); return out;
}
/** La surface continue-t-elle dans la colonne d'à côté ? 0 : à la même hauteur ; 1 ou -1 : une marche plus haut ou plus bas ; 2 : non. */
function next(solid: Uint8Array, n: number, out: number): number {
  if (!solid[n]) return solid[n - out] ? -1 : 2;
  return !solid[n + out] ? 0 : !solid[n + 2 * out] ? 1 : 2;
}

/** Comme `trace` (ray.ts), sur la surface lissée. `scale` : taille d'un voxel, px ; t = 1 est la flamme, t = 0 ce qui reçoit l'ombre. Même calcul que `hitVoxels` (render/shaders/shadow.ts). */
export function traceSmooth(m: VoxelModel, scale: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, t1: number): boolean {
  if (scale < VOXEL_VU * (1 - t0)) return trace(distanceField(m), ox, oy, oz, dx, dy, dz, t0, t1) >= 0;
  const f = smoothField(m), N = m.size ?? VOX, len = Math.hypot(dx, dy, dz), cell = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v))); let t = t0 + 1e-3 / len;
  for (let k = 0; k < 160 && t < t1; k++) {
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, i = cell(x), j = cell(y), l = cell(z), v = f[i + N * (j + N * l)]!; if (v < 1.5) return true;
    if (v < LOIN) { const d = blend(f, N, x, y, z) - SEUIL; if (d <= 0) return true; t += Math.max(PETIT + GRANDIT * k, d / PAR * AVANCE) / len; continue; }
    const q = v - LOIN, out = (o: number, d: number, c: number) => (d > 0 ? c + q - o : c + 1 - q - o) / (d || 1e-9);
    t = Math.max(t, Math.min(...[out(ox, dx, i), out(oy, dy, j), out(oz, dz, l)].map(s => (s > 0 ? s : 1e9)))) + 1e-3 / len;
  }
  return false;
}
/** Le champ entre les centres des voxels. */
function blend(f: Uint8Array, N: number, x: number, y: number, z: number): number {
  const lim = (v: number) => Math.max(0, Math.min(N - 1, v - .5)), X = lim(x), Y = lim(y), Z = lim(z), i = Math.min(N - 2, X | 0), j = Math.min(N - 2, Y | 0), k = Math.min(N - 2, Z | 0), a = X - i, b = Y - j, c = Z - k;
  let r = 0; for (let n = 0; n < 8; n++) r += f[i + (n & 1) + N * (j + ((n >> 1) & 1) + N * (k + (n >> 2)))]! * (n & 1 ? a : 1 - a) * (n & 2 ? b : 1 - b) * (n & 4 ? c : 1 - c);
  return r;
}
