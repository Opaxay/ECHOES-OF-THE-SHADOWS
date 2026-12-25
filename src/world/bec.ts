/** Ce que le corbeau tient au bec, hors le manteau (peint avec lui) : l'objet du jeu, pendu par le point où il le pince, et qui balance un peu. */
import type { DrawSprite, Flip, Frame, ItemId, Pixels, VoxelModel } from '../core/types';
import type { Held } from '../levels/api';
import { voxelFrame } from '../art/voxsprite';
import { clamp } from './geom';

interface Charge { yaw?: number; flip?: Flip; /** où il le pince : px depuis le haut du dessin ; et de côté, vers l'avant */ prise?: number; avant?: number; /** ce que balance le bas, en px, quand il va vite ; 0 : rien ne bouge */ mou?: number }
export const CHARGES: Partial<Record<ItemId, Charge>> = {
  balle: { prise: 4, avant: -4, mou: 0 }, cerfvolant: { prise: 1, avant: -2, mou: 7 }, branche: { flip: 2, prise: 3, avant: -4, mou: 2 }, drap: { prise: 2, avant: -7, mou: 5 }, seau: { prise: 3, avant: -8, mou: 4 }, pot: { prise: 2, avant: -4, mou: 2 },
};
interface Pendu { frame: Frame; /** de l'ancre de l'image au point pincé */ x: number; z: number }
const faits = new WeakMap<Frame, Map<number, Pendu>>();
const vide = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

/** L'image dont le bas traîne de `bas` px derrière le point pincé (px, py). Chaque rang glisse d'un nombre entier de pixels : rien ne se brouille. */
function trainant(f: Frame, px: number, py: number, bas: number): Pendu {
  let l = faits.get(f); if (!l) faits.set(f, (l = new Map())); const cle = (bas * 64 + px) * 64 + py, deja = l.get(cle); if (deja) return deja;
  const { w: L, h } = f.surface.albedo, M = Math.abs(bas), w = L + 2 * M, H = Math.max(1, f.ay - py), s = { albedo: vide(w, h), geo: vide(w, h), mat: vide(w, h) };
  for (let y = 0; y < h; y++) { const d = M + Math.round(bas * Math.min(1, Math.max(0, (y - py) / H)) ** 1.4); for (const q of ['albedo', 'geo', 'mat'] as const) s[q].data.set(f.surface[q].data.subarray(y * L * 4, (y + 1) * L * 4), (y * w + d) * 4); }
  const r: Pendu = { frame: { surface: s, ax: f.ax + M, ay: f.ay }, x: px - f.ax, z: f.ay - py }; l.set(cle, r); return r;
}
/** Un objet du jeu au bec. `k` -1..1 : de combien il traîne, vers la droite ou la gauche. */
export function pendu(m: VoxelModel | undefined, facing: 1 | -1, k: number): Pendu | null {
  if (!m) return null; const c = CHARGES[m.id as ItemId] ?? {}, f = voxelFrame(m, c.yaw ?? 0, c.flip ?? 0), { albedo: a } = f.surface, rang = (y: number) => { let x0 = a.w, x1 = -1; for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = x; } return [x0, x1] as const; };
  let haut = 0; while (haut < a.h - 1 && rang(haut)[1] < 0) haut++; const py = Math.min(a.h - 1, haut + (c.prise ?? 1)), [x0, x1] = rang(py);
  return trainant(f, Math.round((x0 + x1) / 2) + (c.avant ?? 0) * facing, py, Math.round(k * (c.mou ?? 3)));
}

/** Une petite chose pendue : elle traîne derrière, dépasse, revient, vite calmée. */
export class Balance {
  k = 0; private v = 0; private x: number | null = null;
  step(x: number, dt: number): number { if (dt > 0) { const but = clamp(-(this.x === null ? 0 : (x - this.x) / dt) / 210, -1, 1); this.v += ((but - this.k) * 60 - this.v * 5) * dt; this.k = clamp(this.k + this.v * dt, -1, 1); } this.x = x; return this.k; }
}
/** Un dessin du lieu, tenu par son pixel (px, py) ; `mou` : ce que balance le bas, en px. */
export function suspendre(f: Frame, px: number, py: number, mou: number): Held { const b = new Balance(); return (bec, dt) => { const q = trainant(f, px, py, Math.round(b.step(bec.x, dt) * mou)); return { frame: q.frame, x: bec.x - q.x, y: bec.y, z: bec.z - q.z }; }; }
/** Un fil de `n` bouts, chacun à `pas` px du précédent : il pend au bec, et file derrière lui quand il vole. */
export function cordon(f: Frame, n: number, pas: number): Held {
  const l: { x: number; z: number; ox: number; oz: number }[] = [];
  return (bec, dt) => {
    while (l.length < n) l.push({ x: bec.x, z: bec.z - l.length * pas, ox: bec.x, oz: bec.z - l.length * pas }); const frein = Math.exp(-13 * dt), borne = (v: number) => clamp(v, -3.4, 3.4); // l'air le retient, et un coup de tête ne le fait pas claquer
    l.forEach((p, i) => { if (!i) { p.x = bec.x; p.z = bec.z; return; } const x = p.x, z = p.z; p.x += borne(x - p.ox) * frein; p.z += borne(z - p.oz) * frein - 420 * dt * dt; p.ox = x; p.oz = z; });
    for (let k = 0; k < 4; k++) for (let i = 1; i < n; i++) { const a = l[i - 1]!, b = l[i]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, r = Math.min(1, pas / d); b.x = a.x + dx * r; b.z = a.z + dz * r; }
    return l.map((p): DrawSprite => ({ frame: f, x: Math.round(p.x), y: bec.y, z: Math.round(p.z) }));
  };
}
