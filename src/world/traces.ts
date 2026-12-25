/**
 * LES TRACES. Ce que la partie garde des gestes du joueur, pour un autre jour : des suites de nombres, une par nom, dans la sauvegarde.
 * Rien ne le dit en jeu. Tout est arrondi et borné : la partie entière tient dans quelques dizaines de ko.
 *
 *   pas_<lieu>          le trajet : x, y, x, y… une position toutes les 4 s, seulement s'il a bougé, plus une au moment de sortir
 *   eveil               la première marche : durée d'un relevé en ms, puis les relevés (x, y, état)
 *   dos_<id>            voir derriere.ts : [flamme x, y, z, lanterne en main 0/1, allumée 0/1, enfant x, y], puis des relevés (x, y, état, main), 4 par seconde
 *   dos_<id>_gestes     les gestes pendant ce temps : instant en centièmes de s, numéro du geste (GESTES), objet touché (OBJETS)
 *
 *   état = direction (n e s w : 0 à 3) + 4 lanterne en main + 8 levée + 16 voilée + 32 il court + 64 la petite cloche sur la tête
 *   main = 0 vide, sinon 48 × objet (OBJETS) + 16 × bascule + orientation
 * Les listes commencent à 1, 0 veut dire « rien ». On n'y ajoute qu'à la fin : les vieilles parties doivent rester lisibles.
 */
import type { ItemId } from '../core/types';
import { dist } from './geom';
import type { GameWorld } from './index';

export const OBJETS: readonly ItemId[] = ['balle', 'chaise', 'cerfvolant', 'manteau', 'seau', 'pot', 'bois_cerf', 'cage', 'chandelier', 'branche', 'drap', 'grand_manteau', 'chapeau', 'habit'];
export const GESTES: readonly string[] = ['put', 'take', 'pick', 'place', 'push_rotate', 'use', 'bell', 'veil', 'raise', 'refuse', 'land'];
/** Nombres gardés au plus sous un même nom. */
export const PLEIN = 1500;
/** Trajet : s entre deux positions, et déplacement qui vaut la peine d'être noté, px. */
const PAS = { every: 4, move: 6 };
/** Première marche : elle s'arrête quand il passe cette ligne du puits, tout près du mur ouest. */
const EVEIL = { ms: 250, line: 236 };

export class Traces {
  data: Record<string, number[]> = {};
  private wait = 0; private first = false; private beat = 0;
  constructor(private w: GameWorld) {}

  /** `d` : celles d'une partie qu'on reprend. */
  load(d: Record<string, number[]> | undefined) { this.data = structuredClone(d ?? {}); }
  /** Arrivée dans un lieu. La première marche n'existe qu'au réveil ; interrompue, elle recommence avec lui. */
  enter() {
    const { level, checkpointId } = this.w; this.wait = this.beat = 0;
    this.first = level.id === 'puits' && (checkpointId === 'start' || checkpointId === 'reveil'); if (this.first) delete this.data.eveil;
  }
  /** Suite à ce nom ; ce qui ne tient plus est perdu d'un bloc, pour ne jamais couper un relevé en deux. */
  add(name: string, values: readonly number[]) {
    const l = (this.data[name] ??= []); if (l.length + values.length <= PLEIN) for (const v of values) l.push(Number.isFinite(v) ? Math.round(v) : 0);
  }
  /** Où il est, comment il se tient. */
  pose(): [number, number, number] {
    const p = this.w.player, bits = 'nesw'.indexOf(p.facing) + (p.hasLantern && this.w.lantern.carried ? 4 : 0) + (p.raised ? 8 : 0) + (p.veiled ? 16 : 0) + (this.w.hero.running ? 32 : 0) + (p.helmet ? 64 : 0);
    return [Math.round(p.pos.x), Math.round(p.pos.y), bits];
  }
  /** Ajoute la position au trajet s'il a bougé. Plein, le trajet s'allège d'un point sur deux au lieu de s'arrêter là. */
  mark() {
    const { level, player: p } = this.w, name = 'pas_' + level.id, l = this.data[name] ?? [], n = l.length; if (n && dist(p.pos, { x: l[n - 2]!, y: l[n - 1]! }) < PAS.move) return;
    if (n + 2 > PLEIN) this.data[name] = l.filter((_, i) => (i >> 1) % 2 === 0);
    this.add(name, [p.pos.x, p.pos.y]);
  }

  update(dt: number) {
    const w = this.w; if (w.inEcho || w.inSnuff) return;
    if ((this.wait -= dt) <= 0) { this.wait = PAS.every; this.mark(); }
    if (!this.first || w.player.frozen) return;
    let l = this.data.eveil; if (!l) { this.data.eveil = l = [EVEIL.ms]; this.beat = 0; }
    if ((this.beat -= dt * 1000) <= 0) {
      this.beat += l[0]!; l.push(...this.pose());
      // il a beaucoup erré : un relevé sur deux, deux fois plus espacés, et la marche garde son début et sa fin
      if (l.length + 3 > PLEIN) { this.data.eveil = [l[0]! * 2, ...l.slice(1).filter((_, i) => Math.floor(i / 3) % 2 === 0)]; }
    }
    if (w.player.pos.x < EVEIL.line) this.first = false;
  }
}
