/**
 * TENIR ÉCHAP POUR PASSER. Une scène déjà vue jusqu'au bout se passe en gardant Échap (B à la manette) une seconde.
 * Rien d'autre ne la coupe : un clic ou une touche au hasard ne fait que montrer la touche au coin de l'image, sans un mot. Jamais vue, elle se regarde.
 *
 *   const passe = new Passe(input, 'accueil');                  un nom par scène, retenu sur cet ordinateur
 *   à chaque pas    if (passe.update(dt)) …la passer…           vrai une seule fois
 *   à chaque image  dessinePasse(buf, passe, input, kind)       src/ui/passe.ts
 *   au bout         passe.retenir()                             la prochaine fois, elle pourra se passer
 * Dans un lieu, le monde tient tout ça : `if (w.passer('puits_reveil')) …` à chaque pas de la scène, `w.vue('puits_reveil')` au bout.
 */
import type { Action, InputState } from '../core/types';

/** s : garder la touche ; en deçà de `tape`, ce n'était qu'un appui ; la touche reste montrée `montre` après un geste */
export const PASSE = { tenir: 1, tape: .3, montre: 2.4 } as const;
/** ce qui trahit l'envie de passer : tout, sauf marcher et tourner */
const GESTES: readonly Action[] = ['use', 'confirm', 'cancel', 'pause', 'bell', 'lantern', 'veil', 'flip'];

const STORE = 'echoes.vues'; let vues: Set<string> | null = null;
const lues = () => { if (!vues) { vues = new Set(); try { for (const v of JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown[]) if (typeof v === 'string') vues.add(v); } catch { /* navigation privée : on s'en souvient jusqu'à la fermeture */ } } return vues; };
export const dejaVue = (id: string) => lues().has(id);
export function retenir(id: string) { if (dejaVue(id)) return; lues().add(id); try { localStorage.setItem(STORE, JSON.stringify([...lues()])); } catch { /* navigation privée */ } }
/** essais seulement */
export function oublier() { vues = null; }

export class Passe {
  /** 0..1 : la jauge */ k = 0;
  /** 0..1 : la touche, au coin de l'image */ a = 0;
  /** Échap n'a été que tapée : le jeu ouvre la pause, comme partout ailleurs */ tape = false;
  /** touche tenue, à compter d'un appui fait pendant la scène ; `echap` : cette touche est aussi celle de la pause */
  private arme = false; private echap = false; private t = 0; private reste = 0; private fini = false;
  /** ce qui était déjà enfoncé quand la scène a commencé ne compte pas */
  private avant = true; private avantGeste = true;
  constructor(private readonly input: Pick<InputState, 'held'>, readonly id: string) {}

  /** déjà vue : elle peut se passer */
  get offerte() { return !this.fini && dejaVue(this.id); }
  /** la scène est au bout : on s'en souvient, et la touche s'efface */
  retenir() { retenir(this.id); this.finir(); }
  /** plus rien à passer : la touche s'efface, et ne répond plus */
  finir() { this.fini = true; this.arme = false; }

  /** Vrai une fois : la touche a été gardée assez longtemps. */
  update(dt: number): boolean {
    const { input } = this, tient = input.held('cancel'), geste = GESTES.some(a => input.held(a)); this.tape = false;
    if (this.offerte) {
      if (tient && !this.avant) { this.arme = true; this.echap = input.held('pause'); this.t = 0; }
      if (geste && !this.avantGeste) this.reste = PASSE.montre;
      if (this.arme && !tient) { this.arme = false; this.tape = this.echap && this.t < PASSE.tape; }
    }
    this.avant = tient; this.avantGeste = geste; if (this.arme) { this.t += dt; this.reste = PASSE.montre; } else this.reste = Math.max(0, this.reste - dt);
    this.k = this.arme ? Math.min(1, this.k + dt / PASSE.tenir) : Math.max(0, this.k - dt * 3); this.a = Math.max(0, Math.min(1, this.a + (this.reste > 0 && !this.fini ? dt / .2 : -dt / .3)));
    if (this.k < 1 || this.fini) return false; this.finir(); return true;
  }
}
