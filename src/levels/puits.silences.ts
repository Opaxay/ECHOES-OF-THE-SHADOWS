/**
 * LE RETRAIT DU PUITS (docs/SPOILERS.md §5) : zone du plan (PUITS.silences), tenue par le coeur. On ne fait ici que l'ouvrir au bon moment, et la goutte qui en sort.
 * Et le vent de la margelle, qu'on n'entend qu'en montant.
 */
import type { World } from './api';
import { PUITS, PUITS_GEO as G } from './puits.room';

const ENFANT = PUITS.silences![0]!;

export class Silences {
  private pres = false; private dure = 0;
  constructor(private w: World) {}
  /** Tant que le chien garde l'enfant, c'est lui qu'on entend : la zone dort. */
  garder() { this.w.flags.silence_enfant = 1; }
  ouvrir() { this.w.flags.silence_enfant = 0; }

  update(dt: number) { this.enfant(dt); this.vent(); }

  private enfant(dt: number) {
    const w = this.w, f = w.flags, p = w.player.pos, r = ENFANT.rect, d = Math.max(r.x - p.x, p.x - r.x - r.w, r.y - p.y, p.y - r.y - r.h);
    if (!this.pres) { if (d < 0 && !f.silence_enfant && !w.inEcho) { this.pres = true; this.dure = 0; } return; }
    this.dure += dt;
    if (d <= 10) { if (f.silence_enfant) this.pres = false; return; } // la cloche a déjà rouvert le monde
    // le coeur dépense la zone à l'image où il la lève : avant, la goutte serait avalée. Loin et jamais dépensée : le monde n'avait pas eu le temps de reculer
    if (!f.silence_enfant) { if (d > 40) this.pres = false; return; }
    this.pres = false; if (this.dure < ENFANT.after! + ENFANT.fade) { f.silence_enfant = 0; return; } // à peine frôlé : ce n'était pas encore le moment
    // une goutte, sur lui, derrière nous ; le reste du puits la suit de loin
    w.audio.sfx('drip', { ...PUITS.spawn.corps!, gain: 1.6, rate: .8 });
  }

  /** Le vent de la margelle : on ne l'entend qu'en quittant le fond, et chaque barreau l'approche. */
  private vent() {
    const p = this.w.player; this.w.audio.loop('margelle', 'wind', p.z > 2 ? { x: G.ladder.x, y: p.pos.y - 30, gain: .3 + .6 * Math.min(1, p.z / G.gallery.z) } : null);
  }
}
