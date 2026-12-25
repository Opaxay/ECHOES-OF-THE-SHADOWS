/**
 * CE QUI PÈSE ET QUI BOUGE. Un bloc mobile fait de l'ombre comme ceux du décor, et l'on bute dessus ; un attelage est un bloc qu'une foule tire d'un pas à chaque coup de cloche.
 */
import type { Occluder, Vec2 } from '../core/types';
import type { Attelage as Prise, AttelageDef } from '../levels/api';
import { clamp, dist, lerp } from './geom';
import type { GameWorld } from './index';

/** Le contour au sol d'un bloc : on bute contre lui. */
export function contour(o: Occluder): Vec2[] {
  if (o.kind === 'box') return [{ x: o.x0, y: o.y0 }, { x: o.x1, y: o.y0 }, { x: o.x1, y: o.y1 }, { x: o.x0, y: o.y1 }];
  return Array.from({ length: 10 }, (_, i) => ({ x: o.x + Math.cos(i * Math.PI / 5) * o.r, y: o.y + Math.sin(i * Math.PI / 5) * o.r }));
}
/** Les blocs mobiles d'un lieu (`setBlock`). */
export class Blocs {
  private tous = new Map<string, { bloc: Occluder; corps: Vec2[] | null; chez: Vec2[][] }>();
  private liste: Occluder[] | null = null; private base: readonly Occluder[] | null = null;
  /** change dès qu'un bloc bouge : les questions d'ombre se reposent */
  moves = 0;
  constructor(private w: GameWorld) {}
  get size() { return this.tous.size; }
  clear() { for (const id of [...this.tous.keys()]) this.set(id, null); }
  has(o: Occluder) { for (const q of this.tous.values()) if (q.bloc === o) return true; return false; }
  /** ceux du lieu, puis les mobiles */
  get all(): Occluder[] { const base = this.w.room.occluders; if (!this.tous.size) return base; if (!this.liste || this.base !== base) { this.base = base; this.liste = [...base, ...[...this.tous.values()].map(q => q.bloc)]; } return this.liste; }
  set(id: string, o: Occluder | null, solid = false) {
    const q = this.tous.get(id), sols = this.w.room.solids; if (o && q && !!q.corps === solid && Object.entries(o).every(([k, v]) => (q.bloc as unknown as Record<string, unknown>)[k] === v)) return; this.liste = null; this.moves++;
    if (!o || (q?.corps && !solid)) { if (q?.corps) q.chez.splice(q.chez.indexOf(q.corps), 1); if (!o) { this.tous.delete(id); return; } }
    const corps = solid ? q?.corps ?? [] : null; if (corps) { corps.splice(0, corps.length, ...contour(o)); if (!q?.corps) sols.push(corps); }
    this.tous.set(id, { bloc: q ? Object.assign(q.bloc, o) : { ...o }, corps, chez: q?.chez ?? sols });
  }
}

/** s : les chaînes se tendent, puis la masse glisse ; un coup sonné pendant ce temps en vaut un de plus, un seul. */
const TENDRE = .35, PAS = 1.5;

export class Attelage implements Prise {
  readonly id: string; at: Vec2; index: number; held = false; dead = false;
  /** depuis combien de s ils tirent ; -1 au repos */
  private t = -1; private encore = false; private tire = false;
  constructor(private w: GameWorld, readonly def: AttelageDef) { this.id = def.id; this.index = clamp(def.from ?? 0, 0, def.stops.length - 1); this.at = { ...def.stops[this.index]! }; this.pose(); }
  get moving() { return this.t >= 0; }
  /** 0 au repos .. 1 au plus fort de l'effort */
  get effort() { return this.t < 0 ? 0 : Math.sin(Math.PI * Math.min(1, this.t / (TENDRE + (this.def.seconds ?? PAS)))); }
  /** La cloche leur est parvenue. */
  hear(at: Vec2) { if (this.dead || (this.def.reach && dist(at, this.at) > this.def.reach)) return; this.pull(); }
  pull() { if (this.moving) { this.encore = true; return; } this.t = 0; this.tire = false; this.def.onStrain?.(this.index); }
  remove() { this.dead = true; for (let i = 0; i < this.def.blocks.length; i++) this.w.setBlock(this.nom(i), null); }
  private nom(i: number) { return `attelage:${this.id}:${i}`; }

  update(dt: number) {
    if (this.t < 0 || this.dead) return; const d = this.def, s = d.seconds ?? PAS, a = d.stops[this.index]!, b = d.stops[this.index + 1], libre = !this.held && !!b; this.t += dt;
    if (this.t >= TENDRE && !this.tire) { this.tire = true; if (libre) d.onMove?.(this.index + 1); else d.onHeld?.(this.index); }
    if (libre) { const k = clamp((this.t - TENDRE) / s, 0, 1), u = k * k * (2.2 - 1.2 * k); this.at = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }; this.pose(); } // elle part mal et s'arrête net
    if (this.t < TENDRE + s) return; this.t = -1; if (libre) { this.index++; this.at = { ...b }; this.pose(); d.onStop?.(this.index); }
    if (this.encore) { this.encore = false; this.pull(); }
  }
  private pose() { this.def.blocks.forEach((o, i) => { const { x, y } = this.at; this.w.setBlock(this.nom(i), o.kind === 'box' ? { ...o, x0: o.x0 + x, x1: o.x1 + x, y0: o.y0 + y, y1: o.y1 + y } : { ...o, x: o.x + x, y: o.y + y }, this.def.solid !== false); }); }
}
