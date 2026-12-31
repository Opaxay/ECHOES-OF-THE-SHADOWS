/**
 * IL LA LUI RAPPORTE. Le corbeau suit tout de haut. Quand le héros s'en va sans sa lanterne, il descend la prendre par l'anse et la lui pose devant les pieds.
 * Il l'a peinte à chaque instant au bout du bec : la vraie lanterne, avec sa lumière.
 */
import type { Vec2, Vec3 } from '../core/types';
import type { Script, World } from './api';
import { Balance } from '../world/bec';

interface Coeur { lamp: { take(): void } }
/** De son pied à l'anse, px ; et ce qu'il lui faut pour la poser et la lâcher, s. */
const ANSE = 13, POSE = .5;

export class Rapporteur {
  private etape: 'attend' | 'va' | 'vole' | 'pose' | 'la' = 'attend'; private t = 0; private but: Vec3 = { x: 0, y: 0, z: 0 }; private de: Vec3 = { x: 0, y: 0, z: 0 }; private bal = new Balance();
  constructor(private readonly w: World, /** où il la lui pose, demandé quand il l'a prise */ private readonly ou: () => Vec3) {}
  get libre() { return this.etape === 'attend' && !this.w.lantern.carried; }
  /** Elle est posée près de lui et n'attend plus que sa main. */
  get la() { return this.etape === 'la' && !this.w.lantern.carried; }
  /** Il part la chercher. */
  chercher() {
    if (!this.libre) return; const l = this.w.lantern; this.etape = 'va'; this.t = 0;
    this.w.crow({ x: l.pos.x, y: l.pos.y + 1 }, { z: l.pos.z, seconds: 9, presse: true, facing: this.w.player.pos.x > l.pos.x ? 1 : -1, take: q => { if (q !== 'prise' || this.etape !== 'va') return; if (l.carried) { this.etape = 'attend'; this.w.crow(null); return; }
      this.etape = 'vole'; this.but = this.ou(); this.w.audio.sfx('lantern_take', { ...l.pos, gain: .7 }); this.w.audio.sfx('crow', { ...l.pos, gain: .3 }); this.w.crow({ x: this.but.x, y: this.but.y }, { z: this.but.z, seconds: 1.5 }); } });
  }
  update(dt: number) {
    const w = this.w, l = w.lantern; if (l.carried) { if (this.etape !== 'va') this.etape = 'attend'; return; }
    if (this.etape === 'va' && (this.t += dt) > 14) this.etape = 'attend';
    if (this.etape === 'vole') {
      const c = w.crowAt; if (!c) { this.poser(); return; } const k = this.bal.step(c.bec.x, dt), sol = Math.hypot(c.x - this.but.x, c.y - this.but.y) < 1 && Math.abs(c.z - this.but.z) < 1;
      l.pos = { x: c.bec.x + Math.round(k * 5), y: c.bec.y + 1, z: Math.max(sol ? this.but.z : 0, c.bec.z - ANSE + Math.abs(k) * 1.5) }; if (sol && Math.abs(w.crowAt!.z - this.but.z) < .5) { this.t += dt; if (this.t > .35 && l.pos.z < this.but.z + 5) this.poser(); } else this.t = 0;
    }
    if (this.etape === 'pose') { const k = Math.min(1, (this.t += dt) / .16); l.pos = { x: this.de.x, y: this.de.y, z: this.de.z + (this.but.z - this.de.z) * k * k }; if (k >= 1 && this.t > POSE) { this.etape = 'la'; } }
  }
  private poser() { const l = this.w.lantern; this.etape = 'pose'; this.t = 0; this.de = { ...l.pos }; this.w.audio.sfx('lantern_put', { ...l.pos, gain: .8 }); this.w.burst('dust', { ...l.pos, z: this.but.z + 1 }, 4); }
  /** À la porte : il se retourne, le voit venir, et la prend. */
  *attendre(cote: 's' | 'e' | 'w'): Script {
    const p = this.w.player; p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = cote; if (this.libre) this.chercher(); yield .4; const t0 = this.w.time; yield () => this.la || this.w.lantern.carried || this.w.time - t0 > 12; yield .1; yield* this.prendre();
  }
  /** Quelques pas s'il le faut, et sa main dessus. */
  *prendre(): Script {
    const p = this.w.player, l = this.w.lantern; if (l.carried) return; const de = { ...p.pos }, dx = l.pos.x - de.x, dy = l.pos.y - de.y, d = Math.hypot(dx, dy), k1 = Math.max(0, 1 - 13 / (d || 1)); p.frozen = true;
    if (d > 15 && Math.abs(l.pos.z - p.z) < 6) { p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.anim = 'walk'; for (let t = 0, T = (d - 13) / 66; t < T; t += 1 / 60) { p.pos.x = de.x + dx * k1 * Math.min(1, t / T); p.pos.y = de.y + dy * k1 * Math.min(1, t / T); yield 0; } p.anim = null; }
    (this.w as unknown as Coeur).lamp.take(); yield .45; p.frozen = false;
  }
}
/** Un point de l'autre côté de lui, à `d` px, pour que la chose tombe devant ses pas. */
export const devant = (p: Vec2, z: number, dx: number, dy: number): Vec3 => ({ x: Math.round(p.x + dx), y: Math.round(p.y + dy), z });
