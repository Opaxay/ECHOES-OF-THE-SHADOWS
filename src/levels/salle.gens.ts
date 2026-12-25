/**
 * LE PUBLIC. Deux cents nuques. Chacune a sa place, sa patience et son retard : rien de ce qu'elles font ne se fait d'un seul coup.
 * Elles ne coûtent qu'un changement d'image ; aucune n'est une marionnette.
 */
import type { DrawSprite } from '../core/types';
import type { World } from './api';
import { bruit, PUBLIC, type Pose } from './salle.dessins';
import { SIEGES, type Siege } from './salle.room';

export interface Personne { s: Siege; rang: number; sprite: DrawSprite; pose: Pose; /** pose qui vient, et dans combien de temps */ vers: Pose; dans: number; /** prochaine petite envie */ envie: number; la: boolean }
/** Un spectateur sur cinq est un enfant. */
export const qui = (cote: -1 | 1, q: number) => (cote < 0 ? 0 : 6) + (q < .8 ? Math.floor(q / .2) : q < .9 ? 4 : 5);
/** Il a payé sa place, il est venu voir ça. */
export class Salle {
  readonly gens: Personne[] = []; /** 0 : ils n'osent pas bouger .. 1 : ils s'ennuient */ agitation = .5; private t = 0;
  constructor(private w: World) {
    for (const s of SIEGES) {
      const rang = qui(s.cote, bruit(s.i)), sprite: DrawSprite = { frame: PUBLIC.droit[rang]!, x: s.x + Math.round((bruit(s.i + 400) - .5) * 3), y: s.y - .5 };
      this.gens.push({ s, rang, sprite, pose: 'droit', vers: 'droit', dans: 0, envie: bruit(s.i + 90) * 9, la: true }); w.extraSprites.push(sprite);
    }
  }
  private montre(p: Personne, pose: Pose) { p.pose = pose; p.sprite.frame = PUBLIC[pose][p.rang]!; }
  /** Une pose gagne la salle : `retard` s'ajoute à chacun. */
  tous(pose: Pose | ((p: Personne) => Pose), retard: (p: Personne) => number = p => bruit(p.s.i + 7) * .5) { for (const p of this.gens) { p.vers = typeof pose === 'function' ? pose(p) : pose; p.dans = retard(p); } }
  update(dt: number) {
    this.t += dt; for (const p of this.gens) {
      if (!p.la) continue; if (p.pose !== p.vers && (p.dans -= dt) <= 0) this.montre(p, p.vers);
      // chacun a ses fourmis : un cou qui penche, un voisin qu'on regarde
      if (p.vers === 'droit' && this.agitation > 0 && (p.envie -= dt) <= 0) { if (p.pose === 'droit') { this.montre(p, (['penche', 'gauche', 'droite'] as const)[Math.floor(bruit(this.t * 3 + p.s.i) * 3)]!); p.envie = .8 + bruit(this.t + p.s.i) * 2.2; } else { this.montre(p, 'droit'); p.envie = (4 + bruit(this.t * 7 + p.s.i) * 16) / (this.agitation * 2); } }
    }
  }
}
