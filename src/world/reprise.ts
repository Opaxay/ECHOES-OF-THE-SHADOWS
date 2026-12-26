/**
 * LA MORT REND TOUT. À l'entrée de chaque salle, une photo de ce que le joueur a : sac, drapeaux, carnet, nature, traces. Elle part avec la sauvegarde.
 * Pris, tombé, défait : la salle repart de zéro à son entrée, avec exactement ce qu'il y avait sur la photo. Ce qu'il a fait ici n'a jamais eu lieu, ce qui vient d'avant reste acquis.
 * Quitter puis revenir garde les points de passage ; mourir les efface, ceux de cette salle compris.
 */
import type { Salle } from '../core/types';
import type { LevelId, Script } from '../levels/api';
import type { GameWorld } from './index';

export class Reprise {
  salle: Salle | null = null;
  /** demandée : elle se fait à la fin du pas, hors de tout script */
  private due: ((w: GameWorld) => Script) | null = null;
  constructor(private w: GameWorld) {}

  /** `salle` : celle d'une partie qu'on reprend. D'une partie d'avant les photos, on ne sait que l'état présent : la mort ramènera là où l'on reprend. */
  entre(level: LevelId, checkpoint: string, salle?: Salle) { this.salle = salle?.level === level ? structuredClone(salle) : this.photo(level, checkpoint); this.due = null; }
  /** Une salle commence ici, au milieu du lieu. */
  ouvre(checkpoint: string) { this.salle = this.photo(this.w.level.id, checkpoint); }
  private photo(level: LevelId, checkpoint: string): Salle { const { playSeconds: _, ...reste } = this.w.progress(); return { level, checkpoint, morts: 0, ...reste }; }

  /** La partie telle que la mort la laisse. Ce qu'il a déjà vu (`vu_…` : une touche montrée, une scène qui ne se joue qu'une fois) reste vu, et le temps passé reste passé. */
  private partie(s: Salle) { const w = this.w, { level, checkpoint, morts: _, ...reste } = structuredClone(s); return { version: 1 as const, level, checkpoint, ...reste, flags: { ...reste.flags, ...Object.fromEntries(Object.entries(w.flags).filter(([k]) => k.startsWith('vu_'))) }, playSeconds: w.playSeconds, salle: structuredClone(s) }; }
  /** Au premier instant de la mort, elle est écrite : fermer le jeu avant de se relever n'y échappe pas. */
  inscrit() { const s = this.salle; if (s) this.w.enregistre(this.partie({ ...s, morts: s.morts + 1 })); }

  /** `lever` : comment l'image se rouvre ; défaut, celui de l'extinction. */
  demande(lever?: (w: GameWorld) => Script) { this.due ??= lever ?? (w => w.snuffing.lever()); }
  /** Fin d'un pas : tous les scripts sont à l'arrêt, le lieu peut se refaire sans que l'un d'eux y touche encore. */
  apres() {
    const w = this.w, lever = this.due, s = this.salle; if (!lever || !s) return; this.due = null; s.morts++; w.hero.wet = 0;
    const d = this.partie(s), { version: _, level: __, checkpoint, ...keep } = d; w.enregistre(structuredClone(d)); w.refaire(checkpoint, { ...keep, salle: s });
    // un lieu qui garde le héros figé, ou qui a lancé son propre fondu, rouvre l'image lui-même
    if (w.player.frozen || w.post.fade < 1) { w.wakeMusic(2); return; } w.post.fade = 0; w.system.run(lever(w));
  }
}
