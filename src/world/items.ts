/** Propriétés physiques des objets, lues dans leurs voxels : emprise au sol, hauteur, surfaces d'appui. */
import { VOX, type Flip, type ItemId, type PlacedObject, type PropId, type Vec3, type VoxelModel } from '../core/types';
import { voxelBounds } from '../art/models/pose';
import { clamp } from './geom';

/** Ce qu'une chose devient quand on la prend : le petit pantin assis se relève. */
export const DEBOUT: Partial<Record<ItemId | PropId, ItemId>> = { mannequin_assis: 'mannequin' };
export type Models = Partial<Record<ItemId | PropId, VoxelModel>>;
export interface Shape {
  /** hauteur du dessus de chaque colonne (0 = vide), dans le repère local déjà basculé */
  tops: Float32Array;
  /** et de son dessous */
  lows: Float32Array;
  height: number;
  /** demi-emprise au sol (rayon moyen, px) et demi-longueur maximale */
  r: number; reach: number;
}
const FLAT = 3.5;          // en dessous, on marche dessus et on empile sans gêne
const cache = new Map<string, Shape>();
const DEFAULT: Shape = { tops: new Float32Array(VOX * VOX), lows: new Float32Array(VOX * VOX), height: 12, r: 6, reach: 8 };

export function shapeOf(models: Models, id: ItemId | PropId, flip: Flip): Shape {
  const m = models[id]; if (!m) return DEFAULT;
  const key = id + flip, hit = cache.get(key); if (hit) return hit;
  const s = m.scale ?? 1, tops = new Float32Array(VOX * VOX), lows = new Float32Array(VOX * VOX).fill(Infinity), { u1, w0, w1 } = voxelBounds(m);
  let height = 0, sum = 0, n = 0, reach = 0;
  for (let k = 0; k < VOX; k++) for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++) {
    if (!m.voxels[i + VOX * (j + VOX * k)]) continue;
    // centre du voxel dans le repère basculé (convention de art/models/pose.ts)
    const u = i - 15.5, w = k + .5, [a, c] = flip === 1 ? [-u, w1 - w] : flip === 2 ? [w - (w0 + w1) / 2, u1 - u] : [u, w];
    const q = Math.floor(a + 16) + VOX * j, h = (c + .5) * s; if (q < 0 || q >= tops.length) continue;
    if (h > tops[q]!) tops[q] = h; if (h - s < lows[q]!) lows[q] = h - s; if (h > height) height = h;
  }
  for (let j = 0; j < VOX; j++) for (let i = 0; i < VOX; i++) if (tops[i + VOX * j]) { const d = Math.hypot(i + .5 - VOX / 2, j + .5 - VOX / 2) * s; sum += d; n++; if (d > reach) reach = d; }
  // rayon du disque de même distance moyenne : 2/3 r pour un disque plein
  const out = { tops, lows, height, r: clamp(n ? (sum / n) * 1.5 : 4, 3, 14), reach };
  cache.set(key, out); return out;
}

/** Rayon de l'obstacle que l'objet oppose au héros : nul pour ce qui est plat. */
export const bodyRadius = (models: Models, o: PlacedObject) => { const s = shapeOf(models, o.model, o.flip); return s.height <= FLAT || !o.visible ? 0 : clamp(s.r * .72, 3, 9); };

const flats = new Map<string, Vec3[]>();
/** Tous les points de son dessus où quelque chose tient, autour de son pied. */
export function topsOf(models: Models, o: PlacedObject): Vec3[] {
  const key = `${o.model}|${o.flip}|${o.yaw}`; let l = flats.get(key); if (l) return l; flats.set(key, (l = [])); if (!models[o.model]) return l;
  const r = Math.ceil(shapeOf(models, o.model, o.flip).reach); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const z = topAt(models, o, o.pos.x + x, o.pos.y + y); if (z) l.push({ x, y, z }); } return l;
}

/** Un dessus qui ne tient qu'en quelques points (une anse, une lampe couchée) ne porte rien : px² qu'il en faut. */
const ASSISE = 12;
export const bears = (models: Models, o: PlacedObject) => topsOf(models, o).length >= ASSISE;

/** Part de la plus petite emprise qui peut mordre sur l'autre : des bords qui se touchent, pas des corps qui se traversent. */
const MORDU = .1;
type Posed = Pick<PlacedObject, 'model' | 'yaw' | 'flip'>;
interface Columns { r: number; w: number; lo: Float32Array; hi: Float32Array; n: number }
const columns = new Map<string, Columns>();
/** Ce qu'il occupe, pixel de sol par pixel de sol : du plus bas au plus haut. `hi` 0 : rien. */
function columnsOf(models: Models, o: Posed): Columns {
  const key = `${o.model}|${o.flip}|${o.yaw}`, had = columns.get(key); if (had) return had;
  const s = shapeOf(models, o.model, o.flip), k = models[o.model]?.scale ?? 1, a = (o.yaw * Math.PI) / 8, c = Math.cos(a), q = Math.sin(a), r = Math.ceil(s.reach) + 1, w = 2 * r + 1, out: Columns = { r, w, lo: new Float32Array(w * w), hi: new Float32Array(w * w), n: 0 };
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const lx = Math.floor((x * c + y * q) / k + VOX / 2), ly = Math.floor((-x * q + y * c) / k + VOX / 2); if (lx < 0 || ly < 0 || lx >= VOX || ly >= VOX) continue; const i = lx + VOX * ly, j = x + r + w * (y + r);
    if (s.tops[i]) { out.lo[j] = s.lows[i]!; out.hi[j] = s.tops[i]!; out.n++; }
  }
  columns.set(key, out); return out;
}
/** Posé là, `a` passerait-il à travers `o` ? */
export function crosses(models: Models, a: Posed, at: Vec3, o: PlacedObject): boolean {
  const A = columnsOf(models, a), B = columnsOf(models, o), dx = Math.round(at.x - o.pos.x), dy = Math.round(at.y - o.pos.y), dz = at.z - o.pos.z; if (Math.max(Math.abs(dx), Math.abs(dy)) > A.r + B.r) return false;
  const most = MORDU * Math.min(A.n, B.n); let n = 0;
  for (let y = Math.max(-A.r, -B.r - dy); y <= Math.min(A.r, B.r - dy); y++) for (let x = Math.max(-A.r, -B.r - dx); x <= Math.min(A.r, B.r - dx); x++) {
    const i = x + A.r + A.w * (y + A.r), j = x + dx + B.r + B.w * (y + dy + B.r); if (A.hi[i] && B.hi[j] && dz + A.lo[i]! < B.hi[j]! - 2 && B.lo[j]! < dz + A.hi[i]! - 2 && ++n > most) return true;
  }
  return false;
}

/** Hauteur de la surface d'appui de l'objet sous (x, y), 0 s'il n'y en a pas d'assez plane pour y poser quelque chose. */
export function topAt(models: Models, o: PlacedObject, x: number, y: number): number {
  const m = models[o.model]; if (!m || o.model === 'balle') return 0; // rien ne tient sur une balle
  const s = shapeOf(models, o.model, o.flip);
  const a = (o.yaw * Math.PI) / 8, c = Math.cos(a), q = Math.sin(a), k = m.scale ?? 1;
  const dx = x - o.pos.x, dy = y - o.pos.y; if (Math.hypot(dx, dy) > s.reach + 2) return 0;
  const got: number[] = [];
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const wx = dx + i * 1.5, wy = dy + j * 1.5, lx = Math.floor((wx * c + wy * q) / k + VOX / 2), ly = Math.floor((-wx * q + wy * c) / k + VOX / 2);
    got.push(lx < 0 || ly < 0 || lx >= VOX || ly >= VOX ? 0 : s.tops[lx + VOX * ly]!);
  }
  got.sort((u, v) => u - v);
  const med = got[12]!; if (med <= FLAT) return 0;
  // plan : assez de colonnes à la même hauteur, et presque rien qui dépasse (dossier, anse)
  const level = got.filter(h => Math.abs(h - med) <= 1.5).length, over = got.filter(h => h > med + 2).length;
  return level >= 15 && over <= 3 ? med : 0;
}
