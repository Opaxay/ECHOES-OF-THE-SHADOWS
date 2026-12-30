import type { FloorMat, Particle, RGB, RoomDef, Vec2, Vec3 } from '../core/types';
import type { BurstKind } from '../levels/api';
import { Rand, clamp } from './geom';

interface Live extends Particle { vx: number; vy: number; vz: number; t: number; life: number; a0: number; g: number; drag: number; floor: boolean; wob: number; kind: BurstKind | 'mote' | 'ring' }
const KINDS: Record<BurstKind, { n: number; life: [number, number]; v: number; up: [number, number]; g: number; drag: number; size: [number, number]; color: RGB[]; a: number; glow: number; wob: number }> = {
  dust:    { n: 5, life: [.35, .8], v: 14, up: [4, 14], g: 16, drag: 3, size: [1, 2], color: [[.62, .55, .6], [.75, .66, .62]], a: .4, glow: 0, wob: 0 },
  ember:   { n: 4, life: [.5, 1.3], v: 9, up: [18, 40], g: -10, drag: 1.2, size: [1, 1], color: [[1, .55, .15], [1, .8, .35], [1, .3, .1]], a: 1, glow: 1, wob: 16 },
  larme:   { n: 1, life: [.9, .9], v: 0, up: [0, 0], g: 150, drag: 0, size: [2, 2], color: [[1, .95, .8]], a: 1, glow: .6, wob: 0 },
  drop:    { n: 1, life: [2, 2], v: 0, up: [0, 0], g: 520, drag: 0, size: [1, 1], color: [[.6, .82, .9]], a: .8, glow: .15, wob: 0 },
  goutte:  { n: 1, life: [1.12, 1.12], v: 0, up: [0, 0], g: 200, drag: 0, size: [2, 2], color: [[.62, .86, .95]], a: 1, glow: .3, wob: 0 },
  splash:  { n: 12, life: [.35, .75], v: 46, up: [50, 110], g: 330, drag: .5, size: [1, 2], color: [[.5, .68, .78], [.78, .9, .95]], a: .85, glow: .05, wob: 0 },
  pale:    { n: 10, life: [1.4, 3], v: 14, up: [10, 30], g: -4, drag: 1.5, size: [1, 2], color: [[.86, .78, .64], [1, .95, .82]], a: .9, glow: .12, wob: 12 },
  ash:     { n: 10, life: [1.2, 2.8], v: 16, up: [6, 26], g: 5, drag: 1.6, size: [1, 2], color: [[.2, .17, .26], [.42, .36, .42]], a: .75, glow: 0, wob: 10 },
  feather: { n: 2, life: [1.6, 2.6], v: 12, up: [2, 10], g: 16, drag: 2.4, size: [2, 2], color: [[.08, .09, .16]], a: .95, glow: 0, wob: 26 },
  spark:   { n: 6, life: [.12, .4], v: 60, up: [10, 60], g: 160, drag: 2, size: [1, 1], color: [[1, .92, .6], [.6, .95, 1]], a: 1, glow: 1, wob: 0 },
};

/** Poussière, braises, gouttes, moustiques de lumière. `list` est la liste publique du monde : un niveau peut y pousser les siennes. */
export class Particles {
  list: Particle[] = [];
  private live = new Set<Live>(); private drips: number[] = [];
  constructor(private rnd: Rand) {}
  clear() { this.list.length = 0; this.live.clear(); this.drips = []; }
  /** Le lieu a changé sous l'image : tout suit, sauf les gouttes, qui appartiennent à leur plafond. */
  shift(dx: number, dy: number) { this.drips = []; for (const p of this.list) { p.x += dx; p.y += dy; } }

  burst(kind: BurstKind, at: Vec3, n = KINDS[kind].n) {
    const k = KINDS[kind], R = this.rnd;
    for (let i = 0; i < n && this.live.size < 260; i++) {
      const a = R.range(0, Math.PI * 2), v = k.v * Math.sqrt(R.next());
      this.add({ kind, x: at.x + Math.cos(a) * 2, y: at.y + Math.sin(a), z: at.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, vz: R.range(...k.up), life: R.range(...k.life), g: k.g, drag: k.drag, size: Math.round(R.range(...k.size)), color: k.color[Math.floor(R.next() * k.color.length)]!, a0: k.a, glow: k.glow, wob: k.wob });
    }
  }
  /** Rond dans l'eau : quelques points qui s'écartent à plat. */
  ripple(at: Vec2, strong = 1) { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + this.rnd.next(); this.add({ kind: 'ring', x: at.x, y: at.y, z: 0, vx: Math.cos(a) * 15 * strong, vy: Math.sin(a) * 7 * strong, vz: 0, life: .55, g: 0, drag: 1.5, size: 1, color: [.6, .78, .86], a0: .45 * strong, glow: .05, wob: 0 }); } }
  private add(p: Omit<Live, 't' | 'alpha' | 'floor'>) { const q: Live = { ...p, t: 0, alpha: p.a0, floor: false }; this.live.add(q); this.list.push(q); }

  update(dt: number, time: number, room: RoomDef, view: { x: number; y: number; w: number; h: number }, onDrip: (at: Vec2, mat: FloorMat) => void, floorAt: (x: number, y: number) => FloorMat) {
    const R = this.rnd;
    let motes = 0; for (const p of this.live) if (p.kind === 'mote') motes++;
    for (; motes < Math.min(60, room.motes ?? 0); motes++) this.add({ kind: 'mote', x: view.x + R.range(0, view.w), y: view.y + R.range(20, view.h + 60), z: R.range(4, 60), vx: R.range(-3, 3), vy: R.range(-1.5, 1.5), vz: R.range(-1, 2), life: R.range(4, 9), g: 0, drag: 0, size: 1, color: [1, .84, .6], a0: R.range(.15, .5), glow: .12, wob: 3 });
    (room.drips ?? []).forEach((d, i) => {
      this.drips[i] ??= R.range(.5, 5); this.drips[i]! -= dt;
      if (this.drips[i]! <= 0) { this.drips[i] = R.range(2.2, 7); this.add({ kind: 'drop', x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0, life: 3, g: 420, drag: 0, size: 1, color: [.62, .84, .92], a0: .85, glow: .2, wob: 0 }); }
    });
    for (const p of [...this.live]) {
      p.t += dt; const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k; p.vz = p.vz * k - p.g * dt;
      p.x += (p.vx + Math.sin(time * 3 + p.y) * p.wob) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.z < 0) {
        p.z = 0;
        if (p.kind === 'drop' && !p.floor) { p.floor = true; p.life = p.t; const mat = floorAt(p.x, p.y); if (mat === 'water') this.ripple(p, 1); else this.burst('splash', { x: p.x, y: p.y, z: 1 }, 3); onDrip(p, mat); }
        else { p.vz = 0; p.vx *= .5; p.vy *= .5; }
      }
      const u = p.t / p.life, fade = p.kind === 'mote' ? Math.sin(Math.PI * clamp(u, 0, 1)) : 1 - clamp((u - .55) / .45, 0, 1);
      p.alpha = p.a0 * fade;
      if (u >= 1) { this.live.delete(p); const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); }
    }
  }
}
