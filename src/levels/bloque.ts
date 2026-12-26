/**
 * CE QUI NE CÈDE PAS ENCORE. Une chose bien visible, dont ce n'est pas l'heure : on force, elle bouge d'un cran, elle revient.
 * Elle répond à chaque appui, même donné pendant le geste précédent ; à celui qui essaie, de voir ce qui la retient.
 */
import type { Vec2 } from '../core/types';
import type { Player, Script, World } from './api';
import { pendant } from './seuil.echos';

/** Un pas ou deux pour se mettre à portée, puis le geste, jusqu'à l'instant où la main touche. */
export function* aPortee(w: World, x: number, y: number, geste: string, touche: number): Script {
  const p = w.player, de = { ...p.pos }, d = Math.hypot(x - de.x, y - de.y);
  // il marche devant lui, puis se tourne vers la chose : jamais de côté
  const face = p.facing, cap = Math.abs(x - de.x) > Math.abs(y - de.y) ? (x > de.x ? 'e' : 'w') : y > de.y ? 's' : 'n';
  if (d > 2) { p.anim = 'walk'; if (d > 6) p.facing = cap; yield* pendant(d / 80, k => { p.pos.x = de.x + (x - de.x) * k; p.pos.y = de.y + (y - de.y) * k; }); p.facing = face; }
  p.anim = geste; yield touche;
}

export class Bloque {
  private attente = 0; private t = 0; /** il force en ce moment */ actif = false;
  constructor(private w: World) {}
  /** À chaque pas du lieu. */
  update(dt: number) { this.t += dt; if (this.actif && this.w.input.pressed('use') && this.attente < 4 && this.t > .03) this.attente++; }
  /** `heurte` : l'instant où la chose résiste. `pied` : là où l'on se met pour l'empoigner. `libre` : faux si une autre scène tient déjà le héros. */
  *forcer(anim: string, facing: Player['facing'], heurte: () => void, pied: Vec2 | null = null, libre: () => boolean = () => true): Script {
    const p = this.w.player; this.actif = p.frozen = true; this.attente = this.t = 0; p.facing = facing; p.vel.x = p.vel.y = 0;
    for (let premier = true; premier || this.attente > 0 || this.w.input.pressed('use'); premier = false) { if (!premier && this.attente > 0) this.attente--; p.anim = null; yield 0; yield* aPortee(this.w, (premier && pied || p.pos).x, (premier && pied || p.pos).y, anim, .18); heurte(); yield anim === 'epaule' ? .42 : .36; }
    p.anim = null; this.actif = false; if (libre()) p.frozen = false;
  }
}
