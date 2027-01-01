/**
 * AUCUN APPUI PERDU. On presse souvent la touche suivante un peu avant la fin du geste en cours : cet appui-là attend, et part dès que le héros est libre.
 * Une seule fois, le dernier pressé, et jamais à travers une scène, un souvenir, une extinction ou un menu. Un appui que quelqu'un a déjà lu (le lieu compte ses coups, par exemple) n'attend pas.
 */
import type { Action, Input } from '../core/types';
import type { GameWorld } from './index';

const GARDES: readonly Action[] = ['use', 'lantern', 'helmet', 'bell', 'rotL', 'rotR'];
/** s : un souvenir qui commence ne s'arrête pas du bouton qui vient de sonner. On l'a pressé deux fois, et le second appui en sortait aussitôt. */
const DEBUT = 1.5;
/** s : ce que vaut un appui en avance ; au-delà de cette durée, le héros n'était pas pris par un geste mais par une scène */
export const ATTENTE = .2, GESTE = 1.4;

/** Ce qu'un même bouton pourrait faire en plus d'annuler. */
const DOUBLES: readonly Action[] = ['use', 'quick1', 'quick2', 'lantern', 'helmet', 'bell', 'veil', 'raise', 'sprint', 'flip', 'journal'];

export class Appuis {
  /** les entrées telles que le monde les lit : les vraies, plus l'appui rejoué */
  readonly input: Input;
  private lus = new Set<Action>(); private rejoue: Action | null = null; private attend: { a: Action; t: number } | null = null;
  /** depuis combien de temps il n'est pas libre ; 0 : il l'est */
  private pris = 0;
  /** ce que vaut ce pas : `rend`, l'appui sert à annuler, et à rien d'autre ; `sourd`, il ne sert à rien */ private etat: 'rend' | 'sourd' | null = null; private souvenir = 0;
  constructor(private w: GameWorld, private vrai: Input) {
    this.input = Object.create(vrai, { pressed: { value: (a: Action) => { if (this.etat && (a === 'cancel' ? this.etat === 'sourd' : DOUBLES.includes(a))) return false; const v = vrai.pressed(a) || this.rejoue === a; if (v) this.lus.add(a); return v; } } }) as Input;
  }
  /**
   * À la manette, B sonne et B annule : un appui ne fait jamais les deux. S'il y a de quoi annuler (un souvenir qui passe, une chose en main), il annule ; sinon il sonne.
   * La même règle vaut pour tout geste que le joueur aurait mis sur ce bouton.
   */
  private annule(): 'rend' | 'sourd' | null {
    const w = this.w, v = this.vrai; if (!v.pressed('cancel')) return null; if (w.inEcho) return v.pressed('bell') && this.souvenir < DEBUT ? 'sourd' : 'rend'; return w.hand.out || w.hand.item !== null ? 'rend' : null;
  }
  oublie() { this.attend = this.rejoue = null; this.lus.clear(); }

  /** Avant tout le reste du pas : l'appui gardé part, s'il est encore temps. */
  avant(dt: number) {
    const w = this.w; this.souvenir = w.inEcho ? this.souvenir + dt : 0; this.etat = this.annule(); this.lus.clear(); this.rejoue = null; if (w.inEcho || w.inSnuff) this.attend = null; if (this.attend && (this.attend.t += dt) > ATTENTE + 1e-6) this.attend = null;
    if (w.player.frozen || w.hero.busy) { this.pris += dt; return; }
    if (this.attend && this.pris <= GESTE) this.rejoue = this.attend.a; this.attend = null; this.pris = 0;
  }
  /** Après tout le reste : ce qui vient d'être pressé pour rien. */
  apres() { if (this.pris && !this.etat) for (const a of GARDES) if (this.vrai.pressed(a) && !this.lus.has(a)) this.attend = { a, t: 0 }; }
}
