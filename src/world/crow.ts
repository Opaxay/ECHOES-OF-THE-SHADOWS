import type { ItemId, Vec2 } from '../core/types';
import { lerp, smooth } from './geom';
import type { GameWorld } from './index';

/** Durées des gestes peints (src/art/chars.ts), en secondes. */
const T = { land: .6, takeoff: .6, flap: .57, drop: .55, dropEnd: 1.27, look: .86, stare: 2.2 };
type Load = ItemId | 'bronze';
/** Le corbeau : arrive de hors-champ, se pose, regarde, repart. Rare, et presque toujours chargé. */
export class Crow {
  alive = false; state: 'in' | 'sit' | 'out' = 'in'; t = 0; phase = 0;
  x = 0; y = 0; z = 0; facing: 1 | -1 = 1; carrying: Load | null = null; clip = 'fly';
  private from = { x: 0, y: 0, z: 0 }; private to = { x: 0, y: 0, z: 0 }; private stay = 4; private flap = 0; private look = 0; private drop = false; private vanish = false; private fly = 1.6; private stare: Vec2 | null = null;
  constructor(private w: GameWorld) {}
  clear() { this.alive = false; }

  summon(at: Vec2, o: { carrying?: Load; seconds?: number; z?: number; perched?: boolean; drop?: boolean; vanish?: boolean; stare?: Vec2; hop?: boolean }) {
    const c = this.w.cameraPos, hop = !!o.hop && this.alive, left = hop ? this.x > at.x : at.x - c.x > 240; this.alive = true; this.stare = o.stare ?? null; this.t = 0; this.phase = 0; this.carrying = o.carrying ?? null; this.stay = o.seconds ?? 4; this.drop = o.drop ?? false; this.vanish = o.vanish ?? false;
    this.to = { x: at.x, y: at.y, z: o.z ?? 0 };
    // il vient du côté le plus proche du bord : le trajet reste court et bien visible
    this.from = hop ? { x: this.x, y: this.y, z: this.z } : { x: left ? c.x + 510 : c.x - 30, y: at.y + 6, z: this.to.z + 120 }; this.fly = Math.max(1, Math.hypot(this.from.x - at.x, hop ? this.z - this.to.z : 120) / 190);
    this.facing = left ? -1 : 1; Object.assign(this, o.perched ? this.to : this.from); this.state = o.perched ? 'sit' : 'in'; if (!o.perched) this.w.sfx('crow_wings', this);
  }
  update(dt: number) {
    if (!this.alive) return; const w = this.w; this.t += dt; this.phase += dt; const show = (c: string) => { if (this.clip !== c) { this.clip = c; this.phase = 0; } };
    if (this.state === 'sit') {
      if (this.drop && this.carrying && this.t > T.drop) {
        const id = this.carrying, tip = { x: Math.round(this.x + this.facing * 8), y: Math.round(this.y + 2), z: this.z }; this.carrying = null;
        if (id === 'bronze') { w.sfx('item_drop', tip, { of: 'cage', on: w.floorAt(tip.x, tip.y), gain: .4, rate: 1.3 }); w.burst('spark', { ...tip, z: tip.z + 2 }, 2); }
        else w.drop(w.addObject(id, tip, 0, 0), 8);
      }
      const letting = this.drop && this.t < T.dropEnd; this.look -= dt; if (this.stare) { this.look = 0; this.facing = this.stare.x < this.x ? -1 : 1; }
      show(letting ? 'drop' : this.look > T.stare ? 'look' : this.look > 0 ? 'stare' : 'idle');
      // de temps en temps il tourne la tête et nous regarde, sans bouger, un peu trop longtemps
      if (!letting && this.look < -1.6 && w.rand.chance(dt * .6)) this.look = T.stare + T.look;
      // il ne se laisse pas approcher
      const near = Math.hypot(w.player.pos.x - this.x, w.player.pos.y - this.y) < 34 && this.z < 60 && !w.player.frozen;
      if (this.t > this.stay || (near && !letting)) { this.state = 'out'; this.t = 0; this.from = { x: this.x, y: this.y, z: this.z }; const s = near ? Math.sign(this.x - w.player.pos.x) || 1 : this.facing; this.facing = s as 1 | -1; this.to = { x: this.x + s * 420, y: this.y - 20, z: this.z + 210 }; this.fly = 2.4; w.sfx('crow_wings', this); w.burst('feather', { x: this.x, y: this.y, z: this.z + 6 }, 1); }
      return;
    }
    const left = this.fly - this.t, k = Math.min(1, this.t / this.fly), e = this.state === 'in' ? 1 - (1 - k) * (1 - k) : k * k;
    this.x = lerp(this.from.x, this.to.x, this.state === 'in' ? smooth(k) * .35 + e * .65 : e); this.y = lerp(this.from.y, this.to.y, e); this.z = lerp(this.from.z, this.to.z, e);
    show(this.state === 'in' ? (left < T.land ? 'land' : left < T.land + .5 ? 'glide' : 'fly') : this.t < T.takeoff ? 'takeoff' : 'fly');
    if (this.clip === 'fly') { this.flap -= dt; if (this.flap < 0) { this.flap = T.flap; w.sfx('crow_wings', this, { gain: .35 }); } }
    if (k < 1) return;
    if (this.state === 'out') { this.alive = false; return; }
    if (this.vanish) { this.alive = false; return; }
    this.state = 'sit'; this.t = 0; Object.assign(this, this.to); show('idle');
  }
}
