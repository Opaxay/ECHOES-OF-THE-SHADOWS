/**
 * LES DEUX SILENCES DU PUITS (docs/SPOILERS.md §5).
 *   l'enfant   zone du plan (PUITS.silences) : le coeur la tient, on ne fait ici que l'ouvrir au bon moment et la goutte qui en sort
 *   la balle   prise au chien une fois l'échelle descendue : il gémit, puis plus rien avant le premier barreau
 * L'état voulu se recalcule à chaque pas : ni souvenir, ni balle rendue, ni montée ne peut laisser le joueur sourd.
 */
import type { Silence } from '../core/types';
import type { World } from './api';
import { PUITS, PUITS_GEO as G } from './puits.room';

const ENFANT = PUITS.silences![0]!;
/** On garde la cloche, seule sortie qui parle, et la bougie, seul geste que « corps » ne compte pas. */
const BALLE: Silence = { depth: 1, fade: 0, keep: ['corps', 'bell', 'echo_in', 'brazier_light'] };
/** La plus longue prise de `dog_whine` : on coupe après elle, jamais dedans. */
const PLAINTE = 1.95;

export class Silences {
  private pres = false; private dure = 0;
  private balle: 'rien' | 'gemit' | 'tu' | 'rouvert' = 'rien'; private t = 0; private tenu = false;
  constructor(private w: World) {}
  /** Tant que le chien garde l'enfant, c'est lui qu'on entend : la zone dort. */
  garder() { this.w.flags.silence_enfant = 1; }
  ouvrir() { this.w.flags.silence_enfant = 0; }
  /** Il a gémi. Si sa balle s'en va pour de bon, c'est la dernière fois qu'on l'entend. */
  plainte() { if (this.balle === 'rien' && this.vole && this.w.player.z < 2) { this.balle = 'gemit'; this.t = PLAINTE; } }
  /** Pas de musique : ni pendant, ni juste après, car le vent revient seul. */
  get muet() { return this.balle === 'tu' || (this.balle === 'rouvert' && this.t > 0); }
  /** L'échelle est là, la balle ne sert plus à rien : la prendre n'est plus un geste d'énigme. */
  private get vole() { return !!this.w.flags.puits_echelle && this.w.player.bag.includes('balle'); }

  update(dt: number) { this.enfant(dt); this.manque(dt); this.vent(); }

  private enfant(dt: number) {
    const w = this.w, f = w.flags, p = w.player.pos, r = ENFANT.rect, d = Math.max(r.x - p.x, p.x - r.x - r.w, r.y - p.y, p.y - r.y - r.h);
    if (!this.pres) { if (d < 0 && !f.silence_enfant && !w.inEcho) { this.pres = true; this.dure = 0; } return; }
    this.dure += dt;
    if (d <= 10) { if (f.silence_enfant) this.pres = false; return; } // la cloche a déjà rouvert le monde
    // le coeur dépense la zone à l'image où il la lève : avant, la goutte serait avalée. Loin et jamais dépensée : un autre silence la couvrait
    if (!f.silence_enfant) { if (d > 40) this.pres = false; return; }
    this.pres = false; if (this.dure < ENFANT.fade) f.silence_enfant = 0; // à peine frôlé : ce n'était pas encore le moment
    // une goutte, sur lui, derrière nous ; le reste du puits la suit de loin
    w.audio.sfx('drip', { ...PUITS.spawn.corps!, gain: 1.3, rate: .8 });
  }

  private manque(dt: number) {
    const w = this.w, a = w.audio, haut = w.player.z > 2; this.t = Math.max(0, this.t - dt);
    if (this.balle === 'gemit') { if (!this.vole) this.balle = 'rien'; else if (haut) { this.balle = 'rouvert'; this.t = 0; } else if (this.t === 0) this.balle = 'tu'; }
    if (this.balle === 'tu' && (haut || !this.vole)) { this.balle = 'rouvert'; this.t = haut ? 6 : 1.5; }
    const veut = this.balle === 'tu' && !w.inEcho; if (veut === this.tenu) return; this.tenu = veut;
    // après un souvenir, le silence se referme au lieu de retomber
    if (veut) { a.hush?.(this.coupe ? { ...BALLE, fade: 1.5 } : BALLE); this.coupe = true; } else a.hush?.(null, w.inEcho ? 0 : 1.2);
  }
  private coupe = false;

  /** Le vent de la margelle : on ne l'entend qu'en quittant le fond, et chaque barreau l'approche. */
  private vent() {
    const p = this.w.player; this.w.audio.loop('margelle', 'wind', p.z > 2 ? { x: G.ladder.x, y: p.pos.y - 30, gain: .35 + .75 * Math.min(1, p.z / G.gallery.z) } : null);
  }
}
