/**
 * OMBRES CÔTÉ CPU : l'ombre exacte que projettent les objets, telle que le rendu GPU la dessine (même pose : src/art/models/pose.ts).
 *
 * Masque : bits[ligne·w + colonne], 1 = ombre. Colonne c ↔ x = rect.x + (c+½)·cell.
 *   mur : ligne r ↔ z = rect.y + (r+½)·cell   (ligne 0 = le BAS du rectangle, z monte)
 *   sol : ligne r ↔ y = rect.y + (r+½)·cell
 * Projettent une ombre : les objets `castsShadow` (qu'ils soient visibles ou non) et les occulteurs. Hors de portée de la lampe : rien à lire, 0.
 */
import { type Light, type Occluder, type PlacedObject, type Rect, type ShadowMask, type ShadowQuery } from '../core/types';
import { MODELS } from '../art/models/index';
import { posedBounds, toGrid, voxelBounds, YAW_STEP } from '../art/models/pose';
import { distanceField, trace } from '../art/models/ray';

const EPS = 1e-9;

export function castMask(q: ShadowQuery): ShadowMask {
  const { light: L, target: T, cell } = q, wall = T.kind === 'wall', R = T.rect;
  const w = Math.max(1, Math.round(R.w / cell)), h = Math.max(1, Math.round(R.h / cell)), bits = new Uint8Array(w * h);
  if (L.intensity <= 0) return { w, h, bits };
  for (const o of q.objects) if (o.castsShadow) castObject(o, L, wall ? T.y : null, R, cell, w, h, bits);
  for (const o of q.occluders) castOccluder(o, L, wall ? T.y : null, R, cell, w, h, bits);

  // portée : au-delà, la lumière est morte et l'ombre ne se voit plus
  const r2 = L.radius * L.radius; let faded: Uint8Array | undefined;
  for (let r = 0, n = 0; r < h; r++) for (let c = 0; c < w; c++, n++) if (bits[n]) {
    const x = R.x + (c + .5) * cell - L.pos.x, v = R.y + (r + .5) * cell, dy = wall ? T.y - L.pos.y : v - L.pos.y, dz = wall ? v - L.pos.z : -L.pos.z;
    if (x * x + dy * dy + dz * dz > r2) { bits[n] = 0; (faded ??= new Uint8Array(w * h))[n] = 1; }
  }
  return faded ? { w, h, bits, faded } : { w, h, bits };
}

function castObject(o: PlacedObject, L: Light, wallY: number | null, R: Rect, cell: number, w: number, h: number, bits: Uint8Array) {
  const model = MODELS[o.model], S = model.scale ?? 1, B = posedBounds(model, o.flip), G = toGrid(model, o.flip), dist = distanceField(model), M = G.m;
  const cs = Math.cos(o.yaw * YAW_STEP), sn = Math.sin(o.yaw * YAW_STEP);

  // 1. rejet : boîte projetée sur la cible. Un coin au niveau de la flamme (ou au-delà) projette à l'infini : on garde alors tout.
  let c0 = 1e9, c1 = -1e9, r0 = 1e9, r1 = -1e9, open = false;
  for (const a of [B.a0, B.a1]) for (const b of [B.b0, B.b1]) for (const c of [B.c0, B.c1]) {
    const x = o.pos.x + (a * cs - b * sn) * S, y = o.pos.y + (a * sn + b * cs) * S, z = o.pos.z + c * S;
    const k = wallY !== null ? (wallY - L.pos.y) / (y - L.pos.y) : -L.pos.z / (z - L.pos.z);
    if (!(k > .0) || !Number.isFinite(k)) { open = true; continue; }
    const X = L.pos.x + (x - L.pos.x) * k, V = wallY !== null ? L.pos.z + (z - L.pos.z) * k : L.pos.y + (y - L.pos.y) * k;
    if (X < c0) c0 = X; if (X > c1) c1 = X; if (V < r0) r0 = V; if (V > r1) r1 = V;
  }
  let ca = 0, cb = w, ra = 0, rb = h;
  if (!open) { ca = Math.max(0, Math.floor((c0 - R.x) / cell)); cb = Math.min(w, Math.ceil((c1 - R.x) / cell)); ra = Math.max(0, Math.floor((r0 - R.y) / cell)); rb = Math.min(h, Math.ceil((r1 - R.y) / cell)); }
  if (ca >= cb || ra >= rb) return;

  // 2. rayon cible -> flamme dans la grille du modèle : départ affine en (c, r), arrivée fixe
  const grid = (x: number, y: number, z: number): [number, number, number] => {
    const dx = (x - o.pos.x) / S, dy = (y - o.pos.y) / S, c = (z - o.pos.z) / S, a = dx * cs + dy * sn, b = -dx * sn + dy * cs;
    return [M[0]! * a + M[1]! * b + M[2]! * c + G.ox, M[3]! * a + M[4]! * b + M[5]! * c + G.oy, M[6]! * a + M[7]! * b + M[8]! * c + G.oz];
  };
  const l = grid(L.pos.x, L.pos.y, L.pos.z), x0 = R.x + cell / 2, v0 = R.y + cell / 2;
  const p0 = wallY !== null ? grid(x0, wallY, v0) : grid(x0, v0, 0), pc = wallY !== null ? grid(x0 + cell, wallY, v0) : grid(x0 + cell, v0, 0), pr = wallY !== null ? grid(x0, wallY, v0 + cell) : grid(x0, v0 + cell, 0);
  const U = voxelBounds(model), lo = [U.u0 + 16, U.v0 + 16, U.w0], hi = [U.u1 + 16, U.v1 + 16, U.w1];
  for (let r = ra; r < rb; r++) for (let c = ca; c < cb; c++) {
    const n = r * w + c; if (bits[n]) continue;
    const ox = p0[0] + (pc[0] - p0[0]) * c + (pr[0] - p0[0]) * r, oy = p0[1] + (pc[1] - p0[1]) * c + (pr[1] - p0[1]) * r, oz = p0[2] + (pc[2] - p0[2]) * c + (pr[2] - p0[2]) * r;
    const dx = l[0] - ox, dy = l[1] - oy, dz = l[2] - oz; let t0 = 0, t1 = 1;
    if (Math.abs(dx) > EPS) { const p = (lo[0]! - ox) / dx, q = (hi[0]! - ox) / dx; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (ox < lo[0]! || ox > hi[0]!) continue;
    if (Math.abs(dy) > EPS) { const p = (lo[1]! - oy) / dy, q = (hi[1]! - oy) / dy; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (oy < lo[1]! || oy > hi[1]!) continue;
    if (Math.abs(dz) > EPS) { const p = (lo[2]! - oz) / dz, q = (hi[2]! - oz) / dz; if (p < q) { if (p > t0) t0 = p; if (q < t1) t1 = q; } else { if (q > t0) t0 = q; if (p < t1) t1 = p; } } else if (oz < lo[2]! || oz > hi[2]!) continue;
    if (t0 < t1 && trace(dist, ox, oy, oz, dx, dy, dz, t0, t1) >= 0) bits[n] = 1;
  }
}

function castOccluder(o: Occluder, L: Light, wallY: number | null, R: Rect, cell: number, w: number, h: number, bits: Uint8Array) {
  const lx = L.pos.x, ly = L.pos.y, lz = L.pos.z;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const n = r * w + c; if (bits[n]) continue;
    const x = R.x + (c + .5) * cell, v = R.y + (r + .5) * cell, y = wallY ?? v, z = wallY !== null ? v : 0, dx = lx - x, dy = ly - y, dz = lz - z;
    // point pris dans le bloc : personne ne le voit, on n'y lit rien (sinon la tranche d'un contrefort passerait pour une ombre)
    if (z >= o.z0 && z <= o.z1 && (o.kind === 'box' ? x > o.x0 && x < o.x1 && y >= o.y0 && y <= o.y1 : (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r)) continue;
    let t0 = 1e-3, t1 = 1;     // on quitte la surface d'abord : un bloc adossé au mur ne l'assombrit pas de l'intérieur
    const slab = (p: number, d: number, a: number, b: number) => { if (Math.abs(d) < EPS) { if (p < a || p > b) t1 = -1; return; } const u = (a - p) / d, k = (b - p) / d; t0 = Math.max(t0, Math.min(u, k)); t1 = Math.min(t1, Math.max(u, k)); };
    slab(z, dz, o.z0, o.z1);
    if (o.kind === 'box') { slab(x, dx, o.x0, o.x1); slab(y, dy, o.y0, o.y1); }
    else {
      const A = dx * dx + dy * dy, fx = x - o.x, fy = y - o.y, C = fx * fx + fy * fy - o.r * o.r;
      if (A < EPS) { if (C > 0) t1 = -1; }
      else { const B = fx * dx + fy * dy, D = B * B - A * C; if (D < 0) t1 = -1; else { const s = Math.sqrt(D); t0 = Math.max(t0, (-B - s) / A); t1 = Math.min(t1, (-B + s) / A); } }
    }
    if (t0 < t1) bits[n] = 1;
  }
}
