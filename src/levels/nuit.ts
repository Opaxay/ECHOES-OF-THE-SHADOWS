/**
 * L'OEIL S'HABITUE. Dans les lieux de l'épisode 3 il n'a plus de lampe : sans aide, son manteau bleu nuit se confond avec les dalles bleu nuit (écart de clarté mesuré : 2,5 L*, pour 5 qu'il faut à un écran ordinaire).
 * La nuit reste ce qu'elle est ; lui seul remonte un peu, et seulement là où rien ne l'éclaire : dans une tache de jour ou devant un feu, il garde ses couleurs.
 */
import type { Light, Vec2 } from '../core/types';
import type { World } from './api';

/** au plus noir, ses couleurs sont multipliées d'autant ; lueur : ce qu'il faut de lumière pour s'en passer ; pas : lenteur de l'oeil, 1/s ; cape : ce qui reste de lui quand il ne compte plus pour personne, et la vitesse où il s'y fond, 1/s ; halo, lune : rayon (px) et force de la lueur qui le suit */
const K = { noir: 2.15, lueur: .55, pas: 2.2, cape: .55, fond: 7, halo: 96, lune: .3 };
/** Lumière reçue à cet endroit, à peu près : on ne cherche pas l'image exacte, seulement s'il fait noir. Un feu qui porte des ombres nous laisse souvent dans l'une d'elles : il compte pour moins. */
export function eclairement(at: Vec2, lights: readonly Light[], jour: (at: Vec2) => number = () => 0): number {
  let e = jour(at); for (const l of lights) { const d = Math.hypot(l.pos.x - at.x, l.pos.y - at.y) / l.radius; if (d < 1) e += l.intensity * (l.castsShadow ? .4 : 1) * (1 - d) ** 2 * Math.max(...l.color); } return e;
}
export class Nuit {
  private k: number | null = null; private c = 1;
  /** à peine une lueur, à ses pieds et sur son dos : de quoi le trouver du premier coup d'oeil, trop peu pour éclairer la salle */
  private readonly l: Light = { id: 'oeil', pos: { x: 0, y: 0, z: 30 }, radius: K.halo, color: [.55, .74, 1], intensity: 0, flicker: 0, castsShadow: false };
  /** `lune` : la lueur froide qui le suit ; pas là où des feux éclairent déjà tout */
  constructor(private noir: number = K.noir, private lune = true) {}
  /** `fondu` : sous la cape et sans un geste, il se fond dans la nuit ; un pas, et on le revoit. C'est la règle elle-même qu'on voit. */
  update(w: World, dt: number, jour?: (at: Vec2) => number, fondu = false) {
    if (w.inEcho) return; const p = w.player.pos, noir = Math.max(0, 1 - eclairement(p, w.lights.filter(l => l !== this.l), jour) / K.lueur); this.k = this.k === null ? noir : this.k + (noir - this.k) * Math.min(1, dt * K.pas);
    this.c += ((fondu ? K.cape : 1) - this.c) * Math.min(1, dt * K.fond); w.room.clarte = (1 + (this.noir - 1) * this.k) * this.c;
    if (!this.lune) return; if (!w.lights.includes(this.l)) w.lights.push(this.l); this.l.pos.x = p.x; this.l.pos.y = p.y + 40; this.l.pos.z = w.player.z + 58; this.l.intensity = K.lune * this.k * (this.c - K.cape) / (1 - K.cape);
  }
}
