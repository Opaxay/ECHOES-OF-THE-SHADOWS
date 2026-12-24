/**
 * LES SILENCES DU LAVOIR (docs/SPOILERS.md, section 5).
 *   draps  le monde recule quand toutes les têtes se tournent ; l'eau du canal le ramène
 *   pont   l'eau noire se tait sous les pieds ; le premier pas sur la pierre la rend
 *   roue   il cherche à un mètre : plus rien que ses pas ; celui dont il repart rouvre tout
 * Chacun se déduit de l'instant, à chaque pas : ce qui l'interrompt (capture, chute, recul, cloche, souvenir, départ) rend donc le son sans qu'on ait à y penser.
 */
import type { Rect, Silence, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import { LAVOIR_GEO as G } from './lavoir.room';

type Kind = 'draps' | 'pont' | 'roue';
/** Un son demandé pendant un silence est perdu, pas retardé : `keep` garde donc aussi ce qui décide de l'énigme, et ce qui sonne dans l'image même où le silence se rompt. */
const QUIET: Record<Kind, Silence> = {
  draps: { depth: 1, fade: 3, keep: ['corps', 'dying_murmur', 'bell', 'echo_in', 'brazier_light', 'watcher_alert'] },
  // une traversée dure moins d'une seconde : un retrait plus lent n'aurait pas le temps d'exister
  pont: { depth: 1, fade: .35, keep: ['step_shadow', 'step_stone', 'step_water', 'splash', 'belief_break', 'brazier_out', 'watcher_alert', 'watcher_slam', 'bell'] },
  roue: { depth: 1, fade: 0, keep: ['corps', 'watcher_step', 'watcher_alert', 'watcher_toll', 'bell'] },
};
/** entre le drap du nord, celui du sud et celui du canal */
const LINENS: Rect = { x: 214, y: 204, w: 124, h: 150 }, MID = (G.canal.x0 + G.canal.x1) / 2;
/** musique entendue avant qu'on puisse la retirer, attention nécessaire pour que le silence compte, durée au plus */
const HEARD = 5, FELT = 3.2, LONGEST = 16;
const within = (r: Rect, p: Vec2, m: number) => p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m;

export class Silences {
  kind: Kind | null = null;
  /** la roue vient de hurler et il arrive */
  hunted = false;
  private t = 0; private heard = 0; private stood: Vec2 = { x: 0, y: 0 };
  constructor(private w: World, private giant: Watcher) {}

  /** `music` : la musique du lieu joue */
  update(dt: number, music: boolean) {
    const { w, giant: v } = this; this.t += dt; this.heard = music && !this.kind ? this.heard + dt : 0; if (v.state === 'cherche') this.stood = { ...v.pos };
    const want = this.due(), was = this.kind, lasted = this.t; if (want === was) return;
    this.kind = want; this.t = 0; if (was === 'roue') this.hunted = false;
    if (want) w.audio.hush?.(QUIET[want]); else if (was) this.reopen(was, lasted);
  }

  private due(): Kind | null {
    const { w, giant: v, kind } = this, p = w.player, f = w.flags; if (p.frozen || w.inEcho) return null; // capturé, emmené ou plongé dans un souvenir
    // sorti du vide, on attend que le pied ait touché la pierre : un pas tous les quinze pixels ; rejeté sur la berge ou arrêté, on n'attend rien
    const land = Math.max(G.canal.x0 - p.pos.x, p.pos.x - G.canal.x1); if (!f['lavoir_roue'] && land < (kind === 'pont' && Math.hypot(p.vel.x, p.vel.y) > 5 ? 15 : 0)) return 'pont';
    const d = Math.hypot(v.pos.x - p.pos.x, v.pos.y - p.pos.y), waits = kind === 'roue' && (v.state === 'retour' || v.state === 'ronde') && Math.hypot(v.pos.x - this.stood.x, v.pos.y - this.stood.y) < 10;
    if (this.hunted && d < (kind === 'roue' ? 110 : 80) && (v.state === 'cherche' || waits)) return 'roue';
    if (f['silence_draps'] || !this.harmless(d)) return null;
    if (kind === 'draps') return this.t < LONGEST && within(LINENS, p.pos, 14) ? 'draps' : null;
    return this.heard > HEARD && w.lantern.lit && w.lantern.carried && !p.veiled && within(LINENS, p.pos, 0) ? 'draps' : null;
  }
  private harmless(d: number) { return this.giant.state === 'dort' || (this.giant.state === 'ronde' && d > 240); }

  /** On n'en sort pas par un fondu : un son précis passe tout de suite, le reste suit. Sur la pierre et à la roue, c'est un pas que le coeur vient de jouer. */
  private reopen(was: Kind, lasted: number) {
    const { w, giant: v } = this, a = w.audio, calm = !w.player.frozen && !w.inEcho && this.harmless(999); // à la capture, le coeur a déjà tout rouvert
    if (was === 'draps') {
      a.hush?.(null, calm ? 2.5 : .3); if (lasted < FELT) return;
      w.flags['silence_draps'] = 1; if (calm) a.sfx('splash', { x: MID, y: w.player.pos.y, gain: .4, rate: .6 });
    } else if (was === 'pont') a.hush?.(null, .3);
    else a.hush?.(null, v.state === 'retour' || v.state === 'ronde' ? 1.6 : 0);
  }
}
