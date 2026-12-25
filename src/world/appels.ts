/**
 * APPELER QUELQU'UN À LA MANIÈRE DE CHEZ LUI : lever la lanterne, la voiler, sonner, frapper sur du bois. Le coeur reconnaît les trois premiers gestes ; frapper est un point du lieu, qui le dit par `call('knock')`.
 * Celui qu'on appelle comme il faut se retourne, regarde vers nous un moment, puis reprend sa route.
 */
import type { Rect, Vec2 } from '../core/types';
import type { Appel, Marcheur as Prise, MarcheurDef } from '../levels/api';
import { clamp, dist, smooth } from './geom';
import type { GameWorld } from './index';

/** Deux appels du même geste plus espacés que cela n'en font pas une suite, s. Jusqu'où il voit une fois retourné, px. */
const SUITE = 2.2, VUE = 300;

export class Marcheur implements Prise {
  readonly id: string; at: Vec2; dead = false; private k = 0; private vers = 0; private reste = 0; private compte = 0; private dernier = -9;
  constructor(private w: GameWorld, readonly def: MarcheurDef) { this.id = def.id; this.at = { ...def.at }; }
  get turned() { return smooth(this.k); }
  get facing() { return this.k >= .95; }
  sees(r: Rect) { const x = clamp(this.at.x, r.x, r.x + r.w), y = r.y + r.h / 2; return this.facing && y > this.at.y - 8 && dist({ x, y }, this.at) < VUE; }
  stay(seconds: number) { if (this.vers) this.reste = Math.max(this.reste, seconds); }
  remove() { this.dead = true; }

  hear(how: Appel, at: Vec2) {
    const d = this.def; if (dist(at, this.at) > (d.reach ?? 130)) return; const bon = how === d.call;
    if (!bon) { this.compte = 0; if (!this.vers) d.onMiss?.(how); return; }
    const t = this.w.time; this.compte = t - this.dernier <= SUITE ? this.compte + 1 : 1; this.dernier = t; if (this.compte < (d.times ?? 1)) return;
    this.compte = 0; this.reste = d.hold ?? 12; if (this.vers) return; this.vers = 1; d.onTurn?.();
  }
  update(dt: number) {
    const d = this.def; if (this.vers && this.k >= 1 && d.hold !== 0 && (this.reste -= dt) <= 0) { this.vers = 0; d.onBack?.(); }
    this.k = clamp(this.k + (this.vers ? dt : -dt) / (d.turn ?? 1.2), 0, 1);
  }
}

/** Les gestes du héros, lus une fois chacun : au moment où la flamme est en haut, au moment où la main la couvre. */
export class Appels {
  private haut = false; private couvre = false;
  constructor(private w: GameWorld) {}
  clear() { this.haut = this.couvre = false; }
  update() {
    const w = this.w, f = w.inHand, vif = !!f && f.state.lit && !w.bare, k = f?.raise ?? 0, haut = vif && (this.haut ? k > .45 : k > .7), couvre = vif && w.player.veiled;
    if (haut && !this.haut) w.call('raise'); if (couvre && !this.couvre) w.call('veil'); this.haut = haut; this.couvre = couvre;
  }
}
