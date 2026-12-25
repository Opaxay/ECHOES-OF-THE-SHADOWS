/**
 * L'OEIL S'HABITUE. Dans les lieux de l'épisode 3 il n'a plus de lampe : sans aide, son manteau bleu nuit se confond avec les dalles bleu nuit (écart de clarté mesuré : 2,5 L*, pour 5 qu'il faut à un écran ordinaire).
 * La nuit reste ce qu'elle est ; lui seul remonte, et seulement là où rien ne l'éclaire : dans une tache de jour ou devant un feu, il garde ses couleurs.
 */
import type { Light, RoomDef, Vec2 } from '../core/types';

/** au plus noir, ses couleurs sont multipliées d'autant ; lueur : ce qu'il faut de lumière pour s'en passer ; pas : lenteur de l'oeil, 1/s */
const K = { noir: 2.6, lueur: .55, pas: 2.2 };
/** Lumière reçue à cet endroit, à peu près : on ne cherche pas l'image exacte, seulement s'il fait noir. */
export function eclairement(at: Vec2, lights: readonly Light[], jour: (at: Vec2) => number = () => 0): number {
  let e = jour(at); for (const l of lights) { const d = Math.hypot(l.pos.x - at.x, l.pos.y - at.y) / l.radius; if (d < 1) e += l.intensity * (1 - d) ** 2 * Math.max(...l.color); } return e;
}
export class Nuit {
  private k: number | null = null;
  constructor(private room: RoomDef, private noir = K.noir) {}
  update(dt: number, at: Vec2, lights: readonly Light[], jour?: (at: Vec2) => number) {
    const vise = 1 + (this.noir - 1) * Math.max(0, 1 - eclairement(at, lights, jour) / K.lueur); this.k = this.k === null ? vise : this.k + (vise - this.k) * Math.min(1, dt * K.pas); this.room.clarte = this.k;
  }
}
