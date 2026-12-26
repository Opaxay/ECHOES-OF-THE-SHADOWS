/**
 * LES SILENCES. Un seul endroit décide de ce que le moteur sonore entend : la zone où se tient le héros, ou le niveau quand il parle lui-même.
 * Le jeu n'en sait rien : ni les veilleurs, ni les énigmes n'y changent. L'image non plus, sauf pour les rares silences qui le demandent (`Silence.brule`) : elle sature lentement avec eux.
 */
import type { AudioEngine, Silence, SilenceZone } from '../core/types';
import { inRect, toward } from './geom';
import type { GameWorld } from './index';

/** On ne ressort d'une zone que nettement dehors : longer le bord ne fait pas clignoter le monde. */
const EDGE = 10;
/** Après un coup de cloche sans souvenir, le temps que le bronze s'éteigne avant de rendre la zone. */
const RING = 4;
/** Quand le son revient, l'image se rouvre en un clin d'oeil : c'est ce retour net qui rend le monde. s */
const NET = .12;

export class Hushes {
  private zone: SilenceZone | null = null;
  /** la zone est-elle ce que le moteur applique en ce moment ? */
  private held = false;
  /** silence demandé par le niveau : il passe avant toute zone */
  private asked: Silence | null = null;
  private wait = 0;
  /** temps passé dans la zone */
  private inside = 0;
  private feu = 0;
  constructor(private w: GameWorld, private engine: AudioEngine) {}

  /** 0..1 : combien l'image brûle. Elle part de rien, sans qu'on puisse dire quand. */
  get brule() { return this.feu * this.feu * (1 - this.w.echoAmount); }

  /** À quel point le monde se tait en ce moment, 0..1. */
  get depth() { return this.asked ? this.asked.depth : this.held && this.zone ? this.zone.depth : 0; }
  /** Le monde entier revient, tout de suite : changement de lieu, capture, retour au titre. */
  reset() { this.zone = null; this.held = false; this.asked = null; this.wait = this.inside = this.feu = 0; this.engine.hush?.(null, 0); }

  /** Passage sans noir : la zone reste là-bas, le silence qu'un niveau a demandé continue. */
  cross() { if (this.held) this.engine.hush?.(null, this.zone?.back); this.zone = null; this.held = false; this.wait = this.inside = 0; }
  /** Le moteur rend le son à chaque changement de lieu : on reprend le silence au même instant. */
  settle() { if (this.asked) this.engine.hush?.({ ...this.asked, fade: 0 }); }

  /** Demande d'un niveau. `null` rend la main à la zone, si le héros y est encore. */
  ask(s: Silence | null, back?: number) {
    if (this.w.inSnuff) return; // rien ne couvre l'extinction
    if (s) { this.asked = s; this.held = false; this.engine.hush?.(s); return; }
    if (!this.asked) return; this.asked = null; const z = this.zone;
    if (z && this.due(z)) this.hold(z); else this.engine.hush?.(null, back);
  }
  /** Une cloche ou un souvenir : il faut l'entendre. Une zone à usage unique ne revient plus. */
  lift() {
    this.wait = RING; const z = this.zone; if (!z) return;
    this.spend(z); if (this.held) { this.held = false; this.engine.hush?.(null, 0); }
  }
  private due(z: SilenceZone) { return !this.held && !this.asked && this.wait <= 0 && this.inside >= (z.after ?? 0) && !(z.once && this.w.flags['silence_' + z.id]); }
  private hold(z: SilenceZone) { this.held = true; this.engine.hush?.(z); }
  private spend(z: SilenceZone) { if (z.once) this.w.flags['silence_' + z.id] = 1; }

  update(dt: number) {
    const w = this.w, p = w.player.pos, z = this.zone, s = w.inEcho ? 0 : (this.asked ?? (this.held ? z : null))?.brule ?? 0; this.feu = s ? toward(this.feu, 1, dt / s) : toward(this.feu, 0, dt / NET);
    if (w.inSnuff) return; // la capture a déjà rendu le son ; on reprendra au réveil
    this.wait = w.inEcho ? 1 : Math.max(0, this.wait - dt);
    if (z && !inRect(z.rect, p.x, p.y, EDGE)) { this.zone = null; if (this.held) { this.spend(z); this.held = false; this.engine.hush?.(null, z.back); } }
    this.zone ??= w.room.silences?.find(q => inRect(q.rect, p.x, p.y) && !(q.once && w.flags['silence_' + q.id])) ?? null;
    this.inside = this.zone ? this.inside + dt : 0;
    if (this.zone && this.due(this.zone)) this.hold(this.zone);
  }
}
