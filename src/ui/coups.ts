/** Un état de l'accueil qui ne se joue qu'une fois : voir COUPS pour les durées. Le détail est dans le plan de l'équipe. */
import type { AudioEngine } from '../core/types';
import type { GameInput } from '../input/input';

/** `attente` : sans un geste, l'accueil s'éteint de lui-même. Puis la baisse, le noir jusqu'au premier coup, l'écart entre les coups, et ce qui reste noir quoi qu'on fasse, s */
export const COUPS = { attente: 20, baisse: 1.8, noir: 8, ecart: .62, apres: .9, prises: [1, 2, 1] } as const;

export class Coups {
  /** s depuis que tout s'éteint ; négatif : l'accueil est encore là */
  t = -1; private calme = 0; private n = 0;
  constructor(private readonly audio: AudioEngine, private readonly input: GameInput, /** les trois coups ont sonné */ private readonly fait: () => void) {}
  reset() { this.t = -1; this.calme = this.n = 0; }
  get noir() { return this.t >= COUPS.baisse; }

  /** L'accueil est encore là : `geste`, on a bougé ; `choix`, on a choisi. Vrai à l'instant où tout s'éteint. */
  veille(dt: number, geste: boolean, choix: boolean): boolean {
    this.calme = geste ? 0 : this.calme + dt; if (this.t >= 0 || (!choix && this.calme < COUPS.attente)) return false;
    // du vrai silence : la note tenue sous tout le jeu s'arrête aussi
    this.t = 0; this.audio.sfx('lantern_snuff', { gain: .5 }); this.audio.music('silence', 1); this.audio.hush?.({ depth: 1, fade: 1, keep: [] }); this.audio.loop('soleil', 'note', { gain: 0 }); return true;
  }
  /** Tout est éteint. Vrai quand on peut rouvrir l'accueil. */
  update(dt: number, geste: boolean): boolean {
    this.t += dt; const { baisse, noir, ecart, prises, apres } = COUPS;
    if (this.n < prises.length && this.t >= baisse + noir + this.n * ecart) { this.audio.sfx('knock', { dry: true, takes: [prises[this.n]!] }); this.input.rumble(1, .5, 90); if (++this.n === prises.length) this.fait(); }
    return geste && this.t >= baisse + noir + (prises.length - 1) * ecart + apres;
  }
  /** Le monde sonore revient. */
  rendre() { if (this.t < 0) return; this.audio.hush?.(null, 1.5); this.audio.loop('soleil', 'note', null); this.reset(); }
}
