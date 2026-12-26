/**
 * LA PETITE CLOCHE. Sur la tête : plus rien à voir, et chaque bruit dessine. Même touche que la lanterne, qu'on n'a plus.
 * Le niveau peut aussi écrire `player.helmet` lui-même : le geste, le son et l'image suivent.
 */
import type { AudioEngine } from '../core/types';
import { clamp } from './geom';
import type { GameWorld } from './index';

/** Le temps que le bronze passe devant les yeux, s. */
const SWING = .35;

export class Casque {
  /** 0 tête nue, 1 dessous ; à .5 le bord est devant les yeux */
  k = 0; prev = 0;
  private on = false; private wait = 0;
  constructor(private w: GameWorld, private engine: AudioEngine) {}
  get worn() { return this.k >= .5; }

  /** La main est libre et la touche n'a rien de mieux à prendre : s'il a sa cloche, il peut la mettre ; l'ôter, toujours. */
  private get libre() { const w = this.w; return w.player.helmet || w.bare || (!w.inHand && !w.lampes.next); }
  /** D'emblée, sans geste : entrée dans un lieu, extinction. */
  snap() { this.on = this.w.player.helmet; this.k = this.prev = this.on ? 1 : 0; this.wait = 0; this.engine.helm?.(this.k); }

  update(dt: number) {
    const w = this.w, p = w.player; this.prev = this.k;
    if (w.inEcho) p.helmet = false; // un souvenir ne se voit pas là-dessous
    else if (p.hasHelmet && this.libre && w.hero.canAct && !w.inSnuff && !w.level.touchePrise?.() && w.input.pressed('lantern')) p.helmet = !p.helmet;
    if (p.helmet !== this.on) {
      this.on = p.helmet; w.hero.play(this.on ? 'helm_on' : 'helm_off', SWING);
      this.wait = Math.max(0, w.hero.gesture!.at - SWING / 2); // le bord passe les yeux à l'image où la main l'y amène
    }
    if ((this.wait -= dt) > 0) return; const goal = this.on ? 1 : 0; if (this.k === goal) return;
    const was = this.k; this.k = clamp(was + Math.sign(goal - was) * dt / SWING, 0, 1); this.engine.helm?.(this.k);
    if ((was < .5) !== (this.k < .5)) w.sfx(this.on ? 'helm_on' : 'helm_off', p.pos);
  }
}
