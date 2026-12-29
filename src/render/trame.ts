/**
 * CE QUI CACHE LE HÉROS. Combien de lui passe derrière quelque chose, et quand il faut le montrer au travers, en trame (dessin : drawThrough, index.ts).
 */
import type { DrawSprite } from '../core/types';
import type { TallMap } from './relief';

/** Part du corps (0..1) masquée par un pilier, un drap, un mur, un géant : quinze points, des bottes au capuchon. `front` : draps mobiles et grands corps, absents du décor peint. */
export function hiddenAt(/** null : sans compter le décor peint */ t: TallMap | null, x: number, y: number, z: number, front: readonly DrawSprite[]): number {
  const veiled = (X: number, Y: number) => front.some(d => { const a = d.frame.surface.albedo, w = a.w, i = X - Math.round(d.x) + (d.flipX ? w - 1 - d.frame.ax : d.frame.ax), j = Y - Math.round(d.y) + Math.round(d.z ?? 0) + d.frame.ay; return i >= 0 && j >= 0 && i < w && j < a.h && a.data[(j * w + (d.flipX ? w - 1 - i : i)) * 4 + 3]! > 127; });
  let n = 0; for (const up of [6, 13, 20, 27, 34]) for (const dx of [-5, 0, 5]) { const X = Math.round(x + dx), Y = Math.round(y - z - up); if (veiled(X, Y) || (t && X >= 0 && Y >= 0 && X < t.w && Y < t.h && Y + t.z[Y * t.w + X]! > y + 3)) n++; } return n / 15;
}
/** De quoi décider : au-delà de .55 il revient en trame, en dessous de .4 il se passe d'elle. */
export function couvert(t: TallMap | undefined, d: DrawSprite, sprites: readonly DrawSprite[]): number {
  if (!t) return 0; const devant = sprites.filter(q => q.y > d.y && (q.cloth || (q.frame.surface.albedo.h > 50 && !q.mute && (q.alpha ?? 1) > .6))), k = hiddenAt(t, d.x, d.y, d.z ?? 0, devant);
  // dans une nuit sans lampe, un géant qui n'en couvre qu'un tiers suffit à le faire perdre : leurs manteaux ont la même couleur
  return k > .3 && k <= .55 && typeof d.through === 'number' && hiddenAt(null, d.x, d.y, d.z ?? 0, devant.filter(q => !q.cloth)) > .3 ? .6 : k;
}
/** La trame vient et s'en va au temps du jeu, pas au nombre d'images : à 30 images par seconde il mettait deux fois plus longtemps à reparaître. */
export class Trame {
  private k = 0; private vu = 0;
  update(cache: number, temps: number): number { const dt = Math.max(0, Math.min(1, temps - this.vu)); this.vu = temps; this.k += ((cache > .55 ? 1 : cache < .4 ? 0 : this.k > .5 ? 1 : 0) - this.k) * (1 - Math.exp(-10.5 * dt)); return this.k; }
}
