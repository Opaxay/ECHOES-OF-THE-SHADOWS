/**
 * UNE LAMPE QUI MARCHE SANS NOUS. Portée par personne, elle suit son chemin à deux pas inégaux, s'arrête, se penche, repart, et reprend du début quand on sonne.
 * C'est une vraie lumière : elle projette nos objets, et les ombres défilent. On ne la dirige pas, on dispose le monde sur son passage.
 */
import type { Light, RGB, Vec2, Vec3 } from '../core/types';
import type { Player, Ronde as Prise, RondeDef } from '../levels/api';
import { damp, dist } from './geom';
import type { GameWorld } from './index';

/** Un long, un court : durée des deux pas en s, part du premier. La vitesse moyenne reste celle demandée. */
const PAS = { cycle: .98, long: .61 }, HAUT = 18, COULEUR: RGB = [.98, .74, .5];
/** s : elle s'éteint, elle se rallume */
const FOND = { out: .35, in: .5 };
type Facing = Player['facing'];
interface Trace { x: number; y: number; t: number; left: boolean; facing: Facing }

export class Ronde implements Prise {
  readonly id: string; readonly light: string; at: Vec2; dir: Vec2 = { x: 1, y: 0 }; pos: Vec3; shown: Vec3; prevShown: Vec3;
  power = 0; bent = 0; speed: number; halted = false; leg = 0; prints: Trace[] = [];
  private cycle = 0; private into = 0; private wait = 0; private bend = 0; private back = 0; private done = false; private rest = 0; private ends: number[]; dead = false;
  constructor(private w: GameWorld, readonly def: RondeDef) {
    this.id = def.id; this.light = 'ronde:' + def.id; this.speed = def.speed ?? 34; let s = 0; this.ends = def.path.map((p, i) => (s += i ? dist(def.path[i - 1]!, p) : 0));
    this.at = { ...def.path[0]! }; this.pos = this.shown = this.prevShown = { ...this.at, z: def.height ?? HAUT }; this.seek(def.from ?? 0); this.power = def.from !== undefined ? 1 : 0; this.place(0); this.prevShown = this.shown;
  }
  get length() { return this.ends[this.ends.length - 1]!; }
  /** px parcourus depuis le début du chemin */
  get travelled() { return this.into; }
  get waiting() { return this.wait > 0 || this.halted; }
  seek(px: number) { this.into = Math.max(0, Math.min(this.length, px)); this.leg = Math.max(0, this.ends.findIndex(e => e > this.into) - 1); if (this.into >= this.length) this.leg = this.ends.length - 1; this.wait = this.bend = this.cycle = 0; this.done = false; this.rest = 0; }
  restart() { if (!this.dead && !this.back) this.back = FOND.out; }
  remove() { this.dead = true; }
  /** Elle reprend la flamme de l'ancienne si elles se touchent ; sinon elle s'allume pendant que l'autre s'éteint. */
  relaie(o: Ronde) {
    if (Math.hypot(o.pos.x - this.pos.x, o.pos.y - this.pos.y) > 26) { this.power = 0; return false; }
    this.power = o.power; this.bent = o.bent; this.dir = o.dir; this.place(0.0001); this.prevShown = o.shown; return true;
  }

  update(dt: number) {
    const d = this.def; for (const q of this.prints) q.t += dt; this.prints = this.prints.filter(q => q.t < 5);
    const out = this.dead || this.back > 0 || this.done; this.power = Math.max(0, Math.min(1, this.power + dt / (out ? -FOND.out : FOND.in)));
    if (this.dead) { this.place(dt); return; }
    if (this.back > 0) { this.back -= dt; if (this.back <= 0) { this.back = 0; this.power = 0; this.seek(0); this.place(0); this.prevShown = this.shown; d.onRestart?.(); return; } }
    else if (this.done) { if (d.loop !== false && (this.rest -= dt) <= 0) this.restart(); }
    else if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.bend = 0; }
    else if (!this.halted && this.speed > 0) this.walk(dt);
    this.place(dt);
  }
  private walk(dt: number) {
    const d = this.def, before = this.cycle; this.cycle += dt / PAS.cycle; const long = before < PAS.long, u = long ? before / PAS.long : (before - PAS.long) / (1 - PAS.long);
    // chaque pas part et s'arrête un peu : la lampe avance par poussées, jamais d'un trait
    let go = this.speed * dt * (1 - .38 * Math.cos(2 * Math.PI * u));
    if (long && this.cycle >= PAS.long) this.step(false); else if (this.cycle >= 1) { this.cycle -= 1; this.step(true); }
    while (go > 0) {
      const next = this.ends[this.leg + 1]; if (next === undefined) return this.finish(); const left = next - this.into;
      if (go < left) { this.into += go; return; } this.into = next; go -= left; this.leg++; const i = this.leg; d.onReach?.(i);
      const stop = d.pauses?.find(p => p.at === i); if (stop) { this.wait = stop.seconds; this.bend = stop.bend ? 1 : 0; this.cycle = 0; return; }
    }
  }
  private finish() { this.rest = this.def.rest ?? 1.5; if (this.def.stay) this.wait = Infinity; else this.done = true; this.def.onEnd?.(); }
  /** Un pied se pose : le court sonne plus haut et moins fort. */
  private step(left: boolean) {
    const w = this.w, { x: dx, y: dy } = this.dir, s = left ? -1 : 1, facing: Facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n', x = Math.round(this.at.x - dy * 3 * s), y = Math.round(this.at.y + dx * 2 * s);
    if (this.def.prints !== false) this.prints.push({ x, y, t: 0, left, facing });
    if (this.def.sound !== false) w.sfx(`step_${w.floorAt(x, y)}`, { x, y }, { gain: left ? .34 : .5, rate: left ? .92 : .82 });
  }
  private place(dt: number) {
    const d = this.def, i = Math.min(this.leg, d.path.length - 2), a = d.path[i]!, b = d.path[i + 1] ?? a, l = this.ends[i + 1]! - this.ends[i]! || 1, k = Math.min(1, (this.into - this.ends[i]!) / l), h = d.height ?? HAUT;
    this.at = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; const want = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    if (dt) { this.dir = { x: damp(this.dir.x, want.x, 9, dt), y: damp(this.dir.y, want.y, 9, dt) }; this.bent = damp(this.bent, this.bend, 3.2, dt); } else { this.dir = want; this.bent = this.bend; }
    // penchée, elle descend et passe devant ; `pos` ne tremble pas, c'est elle que lit la reconnaissance
    this.pos = { x: this.at.x + this.dir.x * 6 * this.bent, y: this.at.y + this.dir.y * 5 * this.bent, z: h - h * .45 * this.bent };
    const long = this.cycle < PAS.long, u = long ? this.cycle / PAS.long : (this.cycle - PAS.long) / (1 - PAS.long), up = Math.sin(Math.PI * u) * (long ? 1.7 : .9), side = Math.sin(Math.PI * u) * (long ? 1.2 : -1.2); this.prevShown = this.shown;
    this.shown = { x: this.pos.x - this.dir.y * side, y: this.pos.y + this.dir.x * side * .7, z: this.pos.z + up };
  }
  lightOf(shown: boolean): Light | null {
    if (this.power < .012) return null; const d = this.def, k = this.power * this.power * (3 - 2 * this.power);
    return { id: this.light, pos: shown ? this.shown : this.pos, radius: (d.radius ?? 170) * (.5 + .5 * k), color: d.color ?? COULEUR, intensity: (d.intensity ?? .85) * k, flicker: .3, castsShadow: true, ...(d.relief ? { relief: true } : {}) };
  }
}
