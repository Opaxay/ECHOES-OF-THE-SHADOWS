/**
 * LE SOLEIL DERRIÈRE UN DRAP, et la lampe qui l'efface. Une seule règle pour le calcul (beliefs.ts) et pour l'image (render/shaders/light.ts) :
 * là où une lampe éclaire le tissu de face plus fort que ERASE, l'ombre venue de derrière ne se voit plus ; dans l'ombre de cette lampe, elle revient.
 */
import type { Light, Occluder, PlacedObject, Rect, Screen, ShadowMask, Vec3 } from '../core/types';
import { castMask } from './shadowcast';

/** Seuil d'effacement, et demi-largeur du fondu dans l'image : à ERASE pile, l'ombre y est à moitié partie. */
export const ERASE = .16, ERASE_SOFT = .035;
/** Ce qu'un drap laisse passer d'une lampe (même nombre dans le shader des ombres). */
export const SIFT = .42;
/** Part de la lampe qui ne dépend pas de l'angle : un tissu boit la lumière rasante bien mieux qu'un mur. */
export const FACING = .45;

/** Force d'une lampe sur la face sud d'un drap, au point (x, y, z). Ni vacillement ni pâleur du plein jour : le bord de l'effacement ne tremble pas. */
export function frontLight(l: Light, x: number, y: number, z: number): number {
  const dy = l.pos.y - y; if (dy <= 0 || !l.castsShadow) return 0;
  const d = Math.hypot(l.pos.x - x, dy, l.pos.z - z), a = 1 - d / l.radius;
  return a <= 0 ? 0 : l.intensity * a * Math.sqrt(a) * (FACING + (1 - FACING) * dy / d);
}

/** Le soleil comme une lampe : si loin que ses rayons sont parallèles au millième de pixel près sur tout le rectangle. */
export function sunLight(dir: Vec3, y: number, r: Rect): Light {
  const k = 1e7 / Math.hypot(dir.x, dir.y, dir.z);
  return { id: 'soleil', pos: { x: r.x + r.w / 2 + dir.x * k, y: y + dir.y * k, z: r.y + r.h / 2 + dir.z * k }, radius: Infinity, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true };
}

/** Lampes capables d'effacer quelque chose dans ce rectangle. */
export function erasers(lights: readonly Light[], s: Screen, r: Rect): Light[] {
  return lights.filter(l => frontLight(l, Math.max(r.x, Math.min(r.x + r.w, l.pos.x)), s.y, Math.max(r.y, Math.min(r.y + r.h, l.pos.z))) > ERASE);
}

/** Retire de l'ombre du soleil ce que cette lampe efface. Les cellules perdues deviennent un bord inconnu (`faded`) : une silhouette rongée ne se reconnaît pas. */
export function eraseBy(m: ShadowMask, l: Light, y: number, rect: Rect, cell: number, objects: PlacedObject[], occluders: Occluder[], screens: readonly Screen[] = []): void {
  const hit: number[] = [], between = screens.filter(s => s.cloth && Math.abs(y - s.y) >= 2.6 && (y - s.y) * (l.pos.y - s.y) < 0);
  const through = (x: number, z: number) => { let v = 1; for (const s of between) { const t = (y - s.y) / (y - l.pos.y), X = x + (l.pos.x - x) * t, Z = z + (l.pos.z - z) * t; if (X > s.x0 && X < s.x1 && Z > s.z0 && Z < s.z1) v *= SIFT; } return v; };
  for (let r = 0, n = 0; r < m.h; r++) for (let c = 0; c < m.w; c++, n++) {
    if (!m.bits[n]) continue; const x = rect.x + (c + .5) * cell, z = rect.y + (r + .5) * cell; if (frontLight(l, x, y, z) * through(x, z) > ERASE) hit.push(n);
  }
  if (!hit.length) return;
  const dark = castMask({ light: l, objects, occluders, target: { kind: 'wall', y, rect }, cell }).bits; m.faded ??= new Uint8Array(m.bits.length);
  for (const n of hit) if (!dark[n]) { m.bits[n] = 0; m.faded[n] = 1; }
}
