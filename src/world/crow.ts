import type { ItemId, Vec2 } from '../core/types';
import { lerp, smooth } from './geom';
import type { GameWorld } from './index';

/** Le corbeau : arrive de hors-champ, se pose, regarde, repart. Rare, et presque toujours chargé. */
export class Crow {
  alive = false; state: 'in' | 'sit' | 'out' = 'in'; t = 0; phase = 0;
  x = 0; y = 0; z = 0; facing: 1 | -1 = 1; carrying: ItemId | null = null; clip = 'fly';
  private from = { x: 0, y: 0, z: 0 }; private to = { x: 0, y: 0, z: 0 }; private stay = 4; private flap = 0; private look = 0; private drop = false; private fly = 1.6;
  constructor(private w: GameWorld) {}
  clear() { this.alive = false; }

  summon(at: Vec2, o: { carrying?: ItemId; seconds?: number; z?: number; perched?: boolean; drop?: boolean }) {
    const c = this.w.cameraPos, left = at.x - c.x > 240; this.alive = true; this.t = 0; this.phase = 0; this.carrying = o.carrying ?? null; this.stay = o.seconds ?? 4; this.drop = o.drop ?? false;
    this.to = { x: at.x, y: at.y, z: o.z ?? 0 };
    // il vient du côté le plus proche du bord : le trajet reste court et bien visible
    this.from = { x: left ? c.x + 510 : c.x - 30, y: at.y + 6, z: this.to.z + 120 }; this.fly = Math.max(1, Math.hypot(this.from.x - at.x, 120) / 190);
    this.facing = left ? -1 : 1; Object.assign(this, o.perched ? this.to : this.from); this.state = o.perched ? 'sit' : 'in'; if (!o.perched) this.w.sfx('crow_wings', this);
  }
  update(dt: number) {
    if (!this.alive) return; const w = this.w; this.t += dt; this.phase += dt;
    if (this.state === 'sit') {
      this.clip = this.look > 0 ? 'look' : 'idle'; this.look -= dt; if (this.look < -1.4 && w.rand.chance(dt * .8)) { this.look = .5; this.phase = 0; if (w.rand.chance(.4)) this.facing = this.facing === 1 ? -1 : 1; }
      // il ne se laisse pas approcher
      const near = Math.hypot(w.player.pos.x - this.x, w.player.pos.y - this.y) < 34 && this.z < 60 && !w.player.frozen;
      if (this.t > this.stay || near) { this.state = 'out'; this.t = 0; this.from = { x: this.x, y: this.y, z: this.z }; const s = near ? Math.sign(this.x - w.player.pos.x) || 1 : this.facing; this.facing = s as 1 | -1; this.to = { x: this.x + s * 420, y: this.y - 20, z: this.z + 210 }; this.fly = 2.1; w.sfx('crow_wings', this); w.burst('feather', { x: this.x, y: this.y, z: this.z + 6 }, 1); }
      return;
    }
    const k = Math.min(1, this.t / this.fly), e = this.state === 'in' ? 1 - (1 - k) * (1 - k) : k * k;
    this.x = lerp(this.from.x, this.to.x, this.state === 'in' ? smooth(k) * .35 + e * .65 : e); this.y = lerp(this.from.y, this.to.y, e);
    this.z = lerp(this.from.z, this.to.z, e) + Math.sin(this.t * 13) * 2 * (1 - k);
    this.clip = this.state === 'in' && k > .82 ? 'land' : 'fly'; this.flap -= dt; if (this.flap < 0 && k < .8) { this.flap = .5; w.sfx('crow_wings', this, { gain: .35 }); }
    if (k < 1) return;
    if (this.state === 'out') { this.alive = false; return; }
    this.state = 'sit'; this.t = 0; this.phase = 0; Object.assign(this, this.to);
    if (this.drop && this.carrying) { const id = this.carrying; this.carrying = null; const o = w.addObject(id, { x: Math.round(this.x + this.facing * 8), y: Math.round(this.y + 2), z: 0 }, 0, 0); w.drop(o, 10); w.sfx('item_put', o.pos); }
  }
}
