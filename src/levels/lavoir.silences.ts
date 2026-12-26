/**
 * LE RETRAIT DU LAVOIR (docs/SPOILERS.md, section 5) : le monde recule quand toutes les têtes se tournent ; l'eau du canal le ramène. Une fois par partie.
 * Il se déduit de l'instant, à chaque pas : ce qui l'interrompt (capture, chute, recul, cloche, souvenir, départ) rend donc le son sans qu'on ait à y penser.
 */
import type { Rect, Silence, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import { LAVOIR_GEO as G } from './lavoir.room';

/** Un retrait, pas une coupure : le lieu reste là, très loin. Ce que l'énigme peut avoir à dire passe à côté. */
const QUIET: Silence = { depth: .6, fade: 4, brule: 7, keep: ['corps', 'dying_murmur', 'bell', 'echo_in', 'brazier_light', 'watcher_alert', 'belief_rise', 'belief_lock', 'belief_break', 'shadow_solid'] };
/** entre le drap du nord, celui du sud et celui du canal */
const LINENS: Rect = { x: 214, y: 204, w: 124, h: 150 }, MID = (G.canal.x0 + G.canal.x1) / 2;
/** musique entendue avant qu'on puisse la retirer, attention nécessaire pour que le retrait compte, durée au plus */
const HEARD = 5, FELT = 4, LONGEST = 12;
/** s à rester entre les draps avant qu'elles se tournent : on ne coupe rien à qui ne fait que passer */
const STAY = 1.5;
const within = (r: Rect, p: Vec2, m: number) => p.x > r.x - m && p.x < r.x + r.w + m && p.y > r.y - m && p.y < r.y + r.h + m;

export class Silences {
  /** toutes les têtes sont tournées vers nous */
  on = false;
  private t = 0; private heard = 0; private inside = 0;
  constructor(private w: World, private giant: Watcher) {}

  /** `music` : la musique du lieu joue */
  update(dt: number, music: boolean) {
    const { w } = this; this.t += dt; this.inside = within(LINENS, w.player.pos, 0) ? this.inside + dt : 0; this.heard = music && !this.on ? this.heard + dt : 0;
    const want = this.due(), lasted = this.t; if (want === this.on) return; this.on = want; this.t = 0;
    if (want) { w.audio.hush?.(QUIET); return; }
    const calm = !w.player.frozen && !w.inEcho && this.harmless(999); w.audio.hush?.(null, calm ? 3.5 : .4); if (lasted < FELT) return; // à la capture, le coeur a déjà tout rouvert
    w.flags['silence_draps'] = 1; if (calm) w.audio.sfx('splash', { x: MID, y: w.player.pos.y, gain: .5, rate: .6 });
  }

  private due(): boolean {
    const { w, giant: v } = this, p = w.player; if (p.frozen || w.inEcho || w.flags['silence_draps'] || !this.harmless(Math.hypot(v.pos.x - p.pos.x, v.pos.y - p.pos.y))) return false;
    if (this.on) return this.t < LONGEST && within(LINENS, p.pos, 14);
    return this.heard > HEARD && w.lantern.lit && w.lantern.carried && !p.veiled && this.inside > STAY;
  }
  private harmless(d: number) { return this.giant.state === 'dort' || !!this.giant.occupe || (this.giant.state === 'ronde' && d > 240); }
}
