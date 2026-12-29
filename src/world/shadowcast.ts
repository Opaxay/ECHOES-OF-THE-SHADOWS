/**
 * OMBRES CÔTÉ CPU : l'ombre exacte que projettent les objets, telle que le rendu GPU la dessine (même pose : src/art/models/pose.ts).
 *
 * Masque : bits[ligne·w + colonne], 1 = ombre. Colonne c ↔ x = rect.x + (c+½)·cell.
 *   mur : ligne r ↔ z = rect.y + (r+½)·cell   (ligne 0 = le BAS du rectangle, z monte)
 *   sol : ligne r ↔ y = rect.y + (r+½)·cell
 * Projettent une ombre : les objets `castsShadow` (qu'ils soient visibles ou non) et les occulteurs. Hors de portée de la lampe : rien à lire, 0.
 * Le soleil est une lampe de portée infinie : ses rayons sont parallèles (soleil.ts).
 */
import { VOX, type Light, type Occluder, type PlacedObject, type Rect, type ShadowMask, type ShadowQuery } from '../core/types';
import { MODELS } from '../art/models/index';
import { posedBounds, toGrid, voxelBounds, YAW_STEP } from '../art/models/pose';
import { traceSmooth } from '../art/models/lisse';
import { distanceField, trace } from '../art/models/ray';

const EPS = 1e-9;
/** Au soleil, un rayon part de la cible et s'arrête à cette distance (px) : même nombre dans le shader des ombres. */
export const SUN_REACH = 900;
/** Rayon commun à toute la cible quand la lampe est à l'infini, sinon null : chaque cellule a le sien. */
const ray = (L: Light, x: number, y: number, z: number): [number, number, number] | null => { if (L.radius !== Infinity) return null; const a = L.pos.x - x, b = L.pos.y - y, c = L.pos.z - z, k = SUN_REACH / Math.hypot(a, b, c); return [a * k, b * k, c * k]; };

export function castMask(q: ShadowQuery): ShadowMask {
  const { light: L, target: T, cell } = q, wall = T.kind === 'wall', R = T.rect;
  const w = Math.max(1, Math.round(R.w / cell)), h = Math.max(1, Math.round(R.h / cell)), bits = new Uint8Array(w * h);
  if (L.intensity <= 0) return { w, h, bits };
  for (const o of q.objects) if (o.castsShadow && !(wall && o.auSol)) castObject(o, L, wall ? T.y : null, R, cell, w, h, bits, q.lisse);
  for (const o of q.occluders) castOccluder(o, L, wall ? T.y : null, R, cell, w, h, bits);

  // portée : au-delà, la lumière est morte et l'ombre ne se voit plus
  const r2 = L.radius * L.radius; let faded: Uint8Array | undefined;
  for (let r = 0, n = 0; r < h; r++) for (let c = 0; c < w; c++, n++) if (bits[n]) {
    const x = R.x + (c + .5) * cell - L.pos.x, v = R.y + (r + .5) * cell, dy = wall ? T.y - L.pos.y : v - L.pos.y, dz = wall ? v - L.pos.z : -L.pos.z;
    if (x * x + dy * dy + dz * dz > r2) { bits[n] = 0; (faded ??= new Uint8Array(w * h))[n] = 1; }
  }
  return faded ? { w, h, bits, faded } : { w, h, bits };
}

type Corner = [x: number, y: number, z: number];
/** Cellules que l'ombre de ces coins peut toucher [colonnes, lignes], ou null. Un coin au niveau de la flamme (ou au-delà) projette à l'infini : on garde alors tout. */
function shaded(corners: Corner[], L: Light, wallY: number | null, R: Rect, cell: number, w: number, h: number): [number, number, number, number] | null {
  let c0 = 1e9, c1 = -1e9, r0 = 1e9, r1 = -1e9;
  for (const [x, y, z] of corners) {
    const k = wallY !== null ? (wallY - L.pos.y) / (y - L.pos.y) : -L.pos.z / (z - L.pos.z);
    if (!(k > .0) || !Number.isFinite(k)) return [0, w, 0, h];
    const X = L.pos.x + (x - L.pos.x) * k, V = wallY !== null ? L.pos.z + (z - L.pos.z) * k : L.pos.y + (y - L.pos.y) * k;
    if (X < c0) c0 = X; if (X > c1) c1 = X; if (V < r0) r0 = V; if (V > r1) r1 = V;
  }
  const ca = Math.max(0, Math.floor((c0 - R.x) / cell)), cb = Math.min(w, Math.ceil((c1 - R.x) / cell)), ra = Math.max(0, Math.floor((r0 - R.y) / cell)), rb = Math.min(h, Math.ceil((r1 - R.y) / cell));
  return ca >= cb || ra >= rb ? null : [ca, cb, ra, rb];
}

function castObject(o: PlacedObject, L: Light, wallY: number | null, R: Rect, cell: number, w: number, h: number, bits: Uint8Array, lisse = false) {
  const base = MODELS[o.model], model = base.fine ?? base, C = (model.size ?? VOX) / 2, S = model.scale ?? 1, B = posedBounds(model, o.flip), G = toGrid(model, o.flip), dist = distanceField(model), M = G.m;
  const cs = Math.cos(o.yaw * YAW_STEP), sn = Math.sin(o.yaw * YAW_STEP);

  // 1. rejet : boîte projetée sur la cible
  const corners: Corner[] = []; for (const a of [B.a0, B.a1]) for (const b of [B.b0, B.b1]) for (const c of [B.c0, B.c1]) corners.push([o.pos.x + (a * cs - b * sn) * S, o.pos.y + (a * sn + b * cs) * S, o.pos.z + c * S]);
  const zone = shaded(corners, L, wallY, R, cell, w, h); if (!zone) return; const [ca, cb, ra, rb] = zone;

  // 2. rayon cible -> flamme dans la grille du modèle : départ affine en (c, r), arrivée fixe
  const grid = (x: number, y: number, z: number): [number, number, number] => {
    const dx = (x - o.pos.x) / S, dy = (y - o.pos.y) / S, c = (z - o.pos.z) / S, a = dx * cs + dy * sn, b = -dx * sn + dy * cs;
    return [M[0]! * a + M[1]! * b + M[2]! * c + G.ox, M[3]! * a + M[4]! * b + M[5]! * c + G.oy, M[6]! * a + M[7]! * b + M[8]! * c + G.oz];
  };
  const l = grid(L.pos.x, L.pos.y, L.pos.z), x0 = R.x + cell / 2, v0 = R.y + cell / 2, far = ray(L, R.x + R.w / 2, wallY ?? R.y + R.h / 2, wallY !== null ? R.y + R.h / 2 : 0);
  if (far) { const o0 = grid(0, 0, 0), o1 = grid(...far); for (let i = 0; i < 3; i++) far[i] = o1[i]! - o0[i]!; }
  const p0 = wallY !== null ? grid(x0, wallY, v0) : grid(x0, v0, 0), pc = wallY !== null ? grid(x0 + cell, wallY, v0) : grid(x0 + cell, v0, 0), pr = wallY !== null ? grid(x0, wallY, v0 + cell) : grid(x0, v0 + cell, 0);
  const U = voxelBounds(model), lo = [U.u0 + C, U.v0 + C, U.w0], hi = [U.u1 + C, U.v1 + C, U.w1];
  for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) {
    const n = r * w + c; if (bits[n]) continue;
    const ox = p0[0] + (pc[0] - p0[0]) * c + (pr[0] - p0[0]) * r, oy = p0[1] + (pc[1] - p0[1]) * c + (pr[1] - p0[1]) * r, oz = p0[2] + (pc[2] - p0[2]) * c + (pr[2] - p0[2]) * r;
    const dx = far ? far[0] : l[0] - ox, dy = far ? far[1] : l[1] - oy, dz = far ? far[2] : l[2] - oz; let t0 = 0, t1 = 1;
    if (Math.abs(dx) > EPS) { const p = (lo[0]! - ox) / dx, q = (hi[0]! - ox) / dx; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (ox < lo[0]! || ox > hi[0]!) continue;
    if (Math.abs(dy) > EPS) { const p = (lo[1]! - oy) / dy, q = (hi[1]! - oy) / dy; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (oy < lo[1]! || oy > hi[1]!) continue;
    if (Math.abs(dz) > EPS) { const p = (lo[2]! - oz) / dz, q = (hi[2]! - oz) / dz; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (oz < lo[2]! || oz > hi[2]!) continue;
    if (t0 < t1 && (lisse ? traceSmooth(model, S, ox, oy, oz, dx, dy, dz, t0, t1) : trace(dist, ox, oy, oz, dx, dy, dz, t0, t1) >= 0)) bits[n] = 1;
  }
}

function castOccluder(o: Occluder, L: Light, wallY: number | null, R: Rect, cell: number, w: number, h: number, bits: Uint8Array) {
  const lx = L.pos.x, ly = L.pos.y, lz = L.pos.z, box = o.kind === 'box', z0 = o.z0, z1 = o.z1;
  const x0 = box ? o.x0 : o.x - o.r, x1 = box ? o.x1 : o.x + o.r, y0 = box ? o.y0 : o.y - o.r, y1 = box ? o.y1 : o.y + o.r;
  // rejets, car une salle a vingt blocs et chaque cellule les essaie tous : hors de la boîte flamme + cible aucun rayon ne le croise, puis boîte projetée
  if (x1 < Math.min(lx, R.x) || x0 > Math.max(lx, R.x + w * cell)) return;
  if (wallY !== null ? y1 < Math.min(ly, wallY) || y0 > Math.max(ly, wallY) || z1 < Math.min(lz, R.y) || z0 > Math.max(lz, R.y + h * cell) : y1 < Math.min(ly, R.y) || y0 > Math.max(ly, R.y + h * cell) || z1 < Math.min(lz, 0) || z0 > Math.max(lz, 0)) return;
  const corners: Corner[] = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) corners.push([x, y, z]);
  const zone = shaded(corners, L, wallY, R, cell, w, h); if (!zone) return; const [ca, cb, ra, rb] = zone, r2 = box ? 0 : o.r * o.r;
  const far = ray(L, R.x + R.w / 2, wallY ?? R.y + R.h / 2, wallY !== null ? R.y + R.h / 2 : 0), off = far ? .1 / SUN_REACH : 1e-3;
  for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) {
    const n = r * w + c; if (bits[n]) continue;
    const x = R.x + (c + .5) * cell, v = R.y + (r + .5) * cell, y = wallY ?? v, z = wallY !== null ? v : 0, dx = far ? far[0] : lx - x, dy = far ? far[1] : ly - y, dz = far ? far[2] : lz - z;
    // point pris dans le bloc : personne ne le voit, on n'y lit rien (sinon la tranche d'un contrefort passerait pour une ombre)
    if (z >= z0 && z <= z1 && (box ? x > x0 && x < x1 && y >= y0 && y <= y1 : (x - o.x) ** 2 + (y - o.y) ** 2 < r2)) continue;
    let t0 = off, t1 = 1;     // on quitte la surface d'abord : un bloc adossé au mur ne l'assombrit pas de l'intérieur
    if (Math.abs(dz) < EPS) { if (z < z0 || z > z1) continue; } else { const p = (z0 - z) / dz, q = (z1 - z) / dz; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } }
    if (t0 >= t1) continue;
    if (box) {
      if (Math.abs(dx) < EPS) { if (x < x0 || x > x1) continue; } else { const p = (x0 - x) / dx, q = (x1 - x) / dx; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } }
      if (Math.abs(dy) < EPS) { if (y < y0 || y > y1) continue; } else { const p = (y0 - y) / dy, q = (y1 - y) / dy; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } }
    } else {
      const A = dx * dx + dy * dy, fx = x - o.x, fy = y - o.y, C = fx * fx + fy * fy - r2;
      if (A < EPS) { if (C > 0) continue; }
      else { const B = fx * dx + fy * dy, D = B * B - A * C; if (D < 0) continue; const s = Math.sqrt(D), p = (-B - s) / A, q = (-B + s) / A; if (p > t0) t0 = p; if (q < t1) t1 = q; }
    }
    if (t0 < t1) bits[n] = 1;
  }
}
