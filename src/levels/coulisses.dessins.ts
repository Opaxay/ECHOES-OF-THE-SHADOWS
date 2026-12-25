/** Petites images des coulisses, faites par le code : la toile de nuit vue de dos, la roue du treuil, les poids auxquels on croit. */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import { ETOILES } from './coulisses.ciel';
import { COULISSES_GEO as G } from './coulisses.room';

interface Point { c: RGB; /** émission */ e?: number; nx?: number; nz?: number }
const R = Math.round, bruit = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Image dressée face à nous ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => Point | null, ax = w >> 1): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 110, 128 + (q.nz ?? 0) * 110, Math.min(255, z), 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax, ay: h - 1 };
}
const mel = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ───── la toile de nuit ─────
const T = G.toile;
/** Vue de dos : la peinture a traversé, les coutures tiennent, et le jour de la scène passe par chaque étoile. Une perche de bois en leste le bas. */
export const toile = (): DrawSprite => ({ x: T.x, y: T.y, z: 0, frame: image(T.w, T.h, (x, z) => {
  const u = x - T.w / 2, bord = Math.min(x, T.w - 1 - x);
  if (z < 3) return { c: z === 2 ? [176, 120, 82] : z === 1 ? [128, 80, 62] : [70, 42, 48], nz: z === 2 ? .8 : 0 };
  if (z > T.h - 4) return { c: z === T.h - 1 ? [160, 108, 78] : [104, 66, 58] };
  const s = ETOILES.find(e => Math.hypot(u - e.x, z - e.z) < e.r + .3), halo = Math.max(0, ...ETOILES.map(e => 1 - Math.hypot(u - e.x, z - e.z) / (2.4 + e.r * 2.2)));
  if (s) return { c: s.r > 1 ? [255, 236, 180] : [255, 214, 140], e: 1 };
  // plis verticaux, larges ; le bleu s'éclaircit vers le bas, où le ciel touchait la terre
  const pli = Math.sin(u * .19 + Math.sin(z * .03) * .8), k = 1 - z / T.h, lave = Math.sin(x * .11 + z * .05) * Math.sin(z * .09 - x * .03) * .07 + (bruit(x, z) - .5) * .05;
  // des collines, au bas : deux coups de brosse, et le bord d'un toit
  const loin = 25 + 6 * Math.sin(u * .062 + 1) + 2 * Math.sin(u * .2), pres = 13 + 5 * Math.sin(u * .05 - 1.4), t = Math.max(0, Math.min(1, (z < pres ? .1 : z < loin ? .3 : .3 + k * .5) + pli * .13 + lave));
  const c = mel(t < .5 ? mel([22, 26, 62], [44, 60, 116], t * 2) : mel([44, 60, 116], [92, 108, 158], t * 2 - 1), [255, 176, 96], halo * .5), couture = z % 40 === 0 && x % 3 !== 0 || bord < 2;
  return { c: couture ? mel(c, [14, 14, 40], .5) : c, e: halo * .34, nx: Math.cos(u * .19) * .4 };
}) });

// ───── la roue du treuil ─────
const TOURS = 48, roues: Frame[] = [];
/** `a` en tours. Jante, six rayons, et la poignée sur l'un d'eux : c'est elle qu'on suit. */
export function roue(a: number): Frame {
  const n = ((R(a * TOURS) % TOURS) + TOURS) % TOURS, r = G.tambour.r, L = r + 3;
  return roues[n] ??= image(L * 2 + 1, L * 2 + 1, (X, Z) => {
    const x = X - L, z = Z - L, q = Math.hypot(x, z), b = n / TOURS * Math.PI * 2, px = Math.cos(b) * (r - 3), pz = Math.sin(b) * (r - 3), jour = (x * -.5 + z) / r;
    if (Math.hypot(x - px, z - pz) < 2.7) { const d = Math.hypot(x - px + .8, z - pz - .8); return { c: d < 1.2 ? [255, 226, 160] : d < 2.2 ? [214, 150, 80] : [122, 72, 52], nz: .3 }; }
    if (q < 3.6) return { c: q < 1.4 ? [30, 22, 40] : z > 0 ? [150, 148, 150] : [82, 80, 104] };
    if (q > r + .4) return null; if (q > r - 3.2) return { c: q > r - .8 || q < r - 2.4 ? [66, 38, 44] : mel([112, 68, 54], [196, 134, 86], .5 + jour * .5), nx: x / r * .4, nz: z / r * .5 };
    for (let i = 0; i < 6; i++) { const c = b + i * Math.PI / 3, l = x * Math.cos(c) + z * Math.sin(c), d = -x * Math.sin(c) + z * Math.cos(c); if (l > 0 && Math.abs(d) < 1.25) return { c: d > .3 ? [176, 118, 78] : [98, 58, 52] }; }
    return null;
  });
}
export const laRoue = (): DrawSprite => ({ frame: roue(.12), x: G.tambour.x, y: G.tambour.y, z: G.tambour.z - G.tambour.r - 3 });

// ───── l'ombre devenue plomb ─────
/** Un rond noir bordé d'or et sa corde, un doigt en avant du mur : il ne tient plus à lui, il pèse. `r` en px. */
export function poids(r: number): DrawSprite {
  const c = G.crochets, h = G.poutre.z0 - c.z + R(r), w = R(r) * 2 + 5, f = image(w, h + 2, (x, z) => {
    const u = x - (w >> 1), v = z - R(r) - 1, q = Math.hypot(u, v); if (q < r) return { c: [9, 6, 20] }; if (q < r + 1.3) return { c: [255, 186, 92], e: .85 };
    return v > 0 && u === 0 ? { c: z & 1 ? [255, 196, 110] : [150, 96, 70], e: .3 } : null;
  });
  return { frame: f, x: 0, y: G.nord + 3, z: c.z - R(r) - 1, alpha: 0 };
}
