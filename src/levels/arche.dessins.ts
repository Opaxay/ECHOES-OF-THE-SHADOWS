/** Petites images de l'arche, faites par le code : la porte d'ombre, une vitre éteinte, une lampe derrière des volets, un oiseau très loin. */
import type { DrawSprite, Frame, Pixels, RGB, Surface } from '../core/types';
import { MAISONS, PLAN } from './arche.room';
import type { Maison } from './arche.room';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** Image dressée face à nous, pied au milieu ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => { c: RGB; e?: number } | null): Frame {
  const s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax: w >> 1, ay: h - 1 };
}
const P = PLAN, V = P.passage, LARGE = V.x1 - V.x0 + 4;

/** La porte à laquelle tout le monde croit. Ses planches se devinent ; ses bords respirent, un pixel à la fois. */
const PORTE: Frame[] = Array.from({ length: 24 }, (_, n) => image(LARGE, V.z1 + 3, (x, z) => {
  const u = x - LARGE / 2 + .5, a = n * Math.PI / 12, r = LARGE / 2 - 1.6 + Math.sin(z * .23 + a) * .8 + Math.sin(z * .61 - a * 2) * .5, haut = z > V.z1 - 14 ? Math.sqrt(Math.max(0, 1 - ((z - V.z1 + 14) / (16 + Math.sin(u * .5 + a))) ** 2)) : 1;
  if (Math.abs(u) > r * haut) return null; const clou = (z === 14 || z === 52) && Math.abs(u) % 6 < 1; return { c: clou ? [46, 36, 74] : Math.abs(u) % 7 < 1 ? [6, 4, 16] : [13, 10, 28] };
}));
export const porteOmbre = (): DrawSprite => ({ frame: PORTE[0]!, x: (V.x0 + V.x1) / 2, y: P.arche.n + 1 });
export const fremir = (s: DrawSprite, phase: number) => { s.frame = PORTE[Math.floor(phase) % PORTE.length]!; };

/** Fenêtre dont on vient de souffler la lampe. */
export function vitreNoire(m: Maison): DrawSprite {
  const b = m.baie!, w = b.x1 - b.x0, h = b.z1 - b.z0 + 1, f = image(w, h, (x, z) => ({ c: x === w >> 1 || x === (w >> 1) - 1 || z === h - 10 ? [58, 46, 36] : (x + z * 2) % 23 < 2 ? [36, 30, 24] : [20, 16, 13] }));
  return { frame: f, x: b.x0 + (w >> 1), y: m.n + 1, z: b.z0 + 1, alpha: 0 };
}
/** Derrière les volets clos, quelqu'un a rallumé : des fentes d'or. */
export function voletsClairs(m: Maison): DrawSprite {
  const v = m.volets!, w = v.x1 - v.x0, h = v.z1 - v.z0, f = image(w, h, (x, z) => {
    const c = Math.abs(x - w / 2 + .5), centre = c < 1, fente = (z + v.z0 + 1) % 3 === 0 && c > 1.6 && x > 0 && x < w - 1; if (!centre && !fente) return null; const k = 1 - Math.hypot(c / w, (z - h * .42) / h) * .7; return { c: [250 * k, 178 * k ** 1.3, 84 * k ** 2], e: 1 };
  });
  return { frame: f, x: v.x0 + (w >> 1), y: m.n + 1, z: v.z0 + 1, alpha: 0 };
}
export const maison = (id: string) => MAISONS.find(m => m.id === id)!;

/** L'oiseau sur le clocher, bordé de soleil, et ce qu'il a au bec : une tache de laine. */
const TEINTES: Record<string, RGB> = { k: [12, 8, 20], o: [232, 138, 62], r: [196, 44, 46], s: [120, 24, 38] };
const LOIN = [
  ['...oo.....', '.kokkk....', 'rr.okkkk..', 'rs..okkkkk', '.....k.k.k'],
  ['.....o....', '.....ok...', '.oo..okk..', 'kokkkkkkk.', 'rr.okkkkkk', 'rs........'],
  ['.oo.......', 'kokkkkkkk.', 'rr.okkkkkk', 'rs..okk...', '....ok....', '.....o....'],
].map(rows => image(10, rows.length, (x, z) => { const c = TEINTES[rows[rows.length - 1 - z]![x]!]; return c ? { c, e: .8 } : null; }));
export const oiseauLoin = (pose: 0 | 1 | 2): Frame => LOIN[pose]!;
