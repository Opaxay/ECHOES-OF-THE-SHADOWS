/**
 * LE MACHINISTE, au mur du treuil. Il compte les poids qu'on lui montre, et c'est son corps qui dit ce qui manque.
 * Mais il a promis d'attendre quelqu'un : tant qu'on n'a pas vu ce qui s'est passé ici, ses yeux vont au petit de bois, et ses mains ne quittent pas la roue sans la tourner.
 */
import type { Puppet } from '../core/types';
import type { World } from './api';
import { COULISSES_GEO as G } from './coulisses.room';

const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export type Geste = 'treuil' | 'casquette_leve' | 'casquette_basse' | 'compte' | 'montre' | 'trop_grand' | 'trop_petit' | 'regle' | 'leve_deux' | 'treuille' | 'tient';
/** Place du machiniste : entre les crochets et la roue. L'ombre du treuil est devant lui, du côté des poids. */
export const POSTE = 706;
/** Son grand geste, `treuille` : trois tours, chacun plus lourd, puis tout cède. Instants en s, à lire avec src/puppets/machiniste.ts. */
export const TREUILLE = { tours: [2.5, 3.7, 5.35, 7.35], fin: 9.4 } as const;
/** Tours faits par la roue après `t` s de ce geste. */
export const enTours = (t: number) => { const T0 = TREUILLE.tours; let a = 0; for (let k = 0; k < 3; k++) { const u = borne((t - T0[k]!) / (T0[k + 1]! - T0[k]!), 0, 1); a += u < 1 ? u * u * (1.6 - .6 * u) : 1; } return a; };
export class Machiniste {
  readonly p: Puppet; geste: Geste = 'treuil'; private prevu: Geste = 'treuil'; private depuis = 0; private occupe = 0;
  constructor(w: World) { this.p = w.puppet('machiniste', { kind: 'machiniste', x: POSTE, z: 0, screenId: 'treuil', facing: -1, scale: 1.2, anim: 'treuil' }); }
  /** Il ne change pas d'avis à chaque pas qu'on fait : il lui faut le temps de voir. */
  veut(g: Geste, dt: number, vers?: { x: number; z: number }) { if (this.occupe > 0) { this.occupe -= dt; return; } if (g !== this.prevu) { this.prevu = g; this.depuis = 0; } this.depuis += dt; if (g === this.geste || this.depuis > .3) this.fait(g, vers); }
  /** On lui fait signe : il répond, puis il attend de nouveau. */
  repond() { if (this.occupe > 0) return; this.fait('leve_deux'); this.occupe = 3.6; }
  fait(g: Geste, vers?: { x: number; z: number }) {
    this.p.lookAt = vers ?? { x: G.crochets.x, z: G.crochets.z }; if (g === this.geste) return; this.geste = g; this.p.anim = g; this.p.animTime = 0;
  }
}
