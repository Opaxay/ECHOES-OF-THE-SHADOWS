/**
 * ROBOT : joue au jeu par les VRAIES entrées (jamais en modifiant l'état). Sert aux tests vitest et à window.__game.
 * S'il réussit une énigme, un joueur peut la réussir avec les mêmes gestes.
 */
import type { Action, Flip, Input, ItemId, PlacedObject, Vec2 } from '../core/types';
import { dist } from './geom';
import { MIN_R, REACH } from './hand';
import { hausse } from './lampes';
import type { GameWorld } from './index';
import { DEBOUT, shapeOf } from './items';
import { FLAME, fireZ } from './lantern';
import { Nav } from './nav';
import { HAND, facingVec } from './player';


export class Robot {
  constructor(private host: { readonly world: GameWorld; readonly input: Input; step(): void }) {}
  private get w() { return this.host.world; }
  step(n = 1) { for (let i = 0; i < n; i++) this.host.step(); }
  wait(seconds: number) { this.step(Math.round(seconds * 60)); }
  until(f: () => boolean, seconds = 20) { for (let i = 0; i < seconds * 60; i++) { if (f()) return true; this.step(); } return f(); }
  tap(a: Action) { this.hold(a, 2); this.step(1); }
  hold(a: Action, frames: number) { this.host.input.inject(a, true); this.step(frames); this.host.input.inject(a, false); this.step(1); }
  press(a: Action, on: boolean) { this.host.input.inject(a, on); }
  /** Vise un point du monde à la souris. */
  aim(x: number, y: number, z = 0) { const c = this.w.camera.pos; this.host.input.injectAim({ x: x - c.x, y: y - z - c.y }); }
  private freed(f: () => boolean, s = 8) { return this.until(f, s); }

  /** Marche jusqu'au point en contournant les obstacles ; rend la distance finale. */
  walkTo(x: number, y: number, o: { near?: number; seconds?: number; veiled?: boolean } = {}): number {
    const w = this.w, inp = this.host.input, near = o.near ?? 1.5, to = { x, y }; let route: Vec2[] = [], age = 0, stuck = 0;
    if (o.veiled) inp.inject('veil', true);
    this.freed(() => w.hero.canAct);
    for (let i = 0; i < (o.seconds ?? 30) * 60; i++) {
      const p = w.player.pos; if (dist(p, to) <= near) break;
      if (!route.length || age++ > 90) {
        const nav = new Nav({ w: w.room.art.w, h: w.room.art.h, solids: w.room.solids, voids: w.room.voids, r: w.player.radius + 1.5, voidCost: Infinity, open: (a, b) => w.beliefs.corridor(a, b, -2) !== null, circles: w.bodies().filter(b => dist(b, to) > b.r + 2) });
        route = nav.path(p, to) ?? [to]; age = 0;
      }
      const q = route[0]!, d = dist(p, q); if (d < (route.length > 1 ? 4 : near)) { route.shift(); continue; }
      const k = Math.min(1, Math.max(.12, d / 12)), v = { x: ((q.x - p.x) / d) * k, y: ((q.y - p.y) / d) * k }; inp.injectMove(v); const b = { ...p }; this.step(); stuck = dist(b, w.player.pos) < .02 ? stuck + 1 : 0; if (stuck > 40) { route = []; stuck = 0; if (dist(w.player.pos, to) < 12) break; }
    }
    inp.injectMove({ x: 0, y: 0 }); if (o.veiled) inp.inject('veil', false); this.step(8); return dist(w.player.pos, to);
  }
  /** S'approche à portée de main d'un point (sans marcher dessus). */
  approach(x: number, y: number, reach = REACH - 14) {
    const w = this.w, p = w.player.pos; if (dist(p, { x, y }) <= reach) return true;
    const nav = new Nav({ w: w.room.art.w, h: w.room.art.h, solids: w.room.solids, voids: w.room.voids, r: w.player.radius + 1.5, voidCost: Infinity, open: (a, b) => w.beliefs.corridor(a, b, -2) !== null, circles: w.bodies() });
    let best: Vec2 | null = null, bs = Infinity;
    for (let r = 14; r <= reach; r += 7) for (let k = 0; k < 16; k++) { const q = { x: x + Math.cos((k * Math.PI) / 8) * r, y: y + Math.sin((k * Math.PI) / 8) * r }; if (!nav.free(q.x, q.y)) continue; const path = nav.path(p, q); if (!path || dist(path[path.length - 1]!, q) > 3) continue; let l = 0, a: Vec2 = p; for (const s of path) { l += dist(a, s); a = s; } if (l < bs) { bs = l; best = q; } }
    if (!best) return false; this.walkTo(best.x, best.y, { near: 3 }); return dist(w.player.pos, { x, y }) <= reach + 6;
  }
  find(what: number | ItemId): PlacedObject | null { const p = this.w.player.pos, l = this.w.objects.filter(o => (typeof what === 'number' ? o.uid === what : (DEBOUT[o.model] ?? o.model) === what) && this.w.pickable(o)); return l.sort((a, b) => dist(a.pos, p) - dist(b.pos, p))[0] ?? null; }
  /** Pointe l'objet là où il est visible : le milieu, sinon les pieds, le haut, les côtés. */
  private point(o: PlacedObject) {
    const s = shapeOf(this.w.models, o.model, o.flip), r = s.r * .7;
    for (const [dx, k] of [[0, .4], [0, .12], [0, .85], [-r, .3], [r, .3], [-r, .8], [r, .8], [0, .6]] as const) { this.aim(o.pos.x + dx, o.pos.y, o.pos.z + s.height * k); this.step(2); const t = this.w.hand.target; if (t?.kind === 'object' && t.uid === o.uid) return true; }
    return false;
  }
  stow() { if (this.w.hand.item) this.tap('cancel'); }

  pick(what: number | ItemId): boolean {
    this.stow(); const o = this.find(what); if (!o || !this.approach(o.pos.x, o.pos.y)) return false;
    if (!this.point(o)) return false; this.tap('use'); return this.w.player.bag.includes(o.model as ItemId) && !this.w.object(o.uid);
  }
  /** Pose un objet du sac en (x, y), orienté ; rend l'objet posé. */
  place(item: ItemId, x: number, y: number, yaw = 0, flip: Flip = 0): PlacedObject | null {
    const w = this.w, i = w.player.bag.indexOf(item); if (i < 0) return null; if (!this.approach(x, y)) return null;
    for (let k = 0; k < 3 && !(w.hand.item === item && w.player.slot === i); k++) this.tap((['slot1', 'slot2', 'slot3', 'slot4'] as const)[i]!);
    if (w.hand.item !== item) return null; const pose = w.hand.pose[i]!;
    for (let k = 0; k < 3 && pose.flip !== flip; k++) this.tap('flip'); this.turnBy(() => pose.yaw, yaw);
    this.aim(x, y, w.supportAt(x, y)); this.step(2); const lieu = w.hand.target?.kind === 'hotspot'; if (!lieu && !w.hand.ghost?.ok) return null;
    // un lieu d'action qui l'attend juste là le prend lui-même, au bout du geste
    const before = new Set(w.objects.map(o => o.uid)), neuf = () => w.objects.find(o => !before.has(o.uid)) ?? null; this.tap('use'); this.step(10); if (lieu) this.until(() => !!neuf(), .6); return neuf();
  }
  private turnBy(now: () => number, want: number) { for (let k = 0; k < 16 && now() !== want; k++) this.tap(((want - now() + 16) % 16) <= 8 ? 'rotR' : 'rotL'); }
  /** Tourne et bascule un objet déjà posé. */
  orient(what: number | ItemId, yaw: number, flip?: Flip): boolean {
    this.stow(); const o = this.find(what); if (!o || !this.approach(o.pos.x, o.pos.y) || !this.point(o)) return false;
    this.turnBy(() => o.yaw, yaw); if (flip !== undefined) for (let k = 0; k < 3 && o.flip !== flip; k++) this.tap('flip'); return o.yaw === yaw && (flip === undefined || o.flip === flip);
  }
  /** Va poser la lanterne pour que la flamme soit en (x, y). Rend l'écart. */
  putLantern(x: number, y: number): number { return this.w.player.hasLantern || this.takeLantern() ? this.putFlame(x, y, FLAME.south) : Infinity; }
  /** Pose la lampe à pied qu'il tient, flamme en (x, y). */
  putLamp(x: number, y: number): number { return this.w.lampes.held ? this.putFlame(x, y, 0) : Infinity; }
  private putFlame(x: number, y: number, south: number): number {
    const w = this.w, l = w.inHand!; this.host.input.injectAim(null);
    const nav = new Nav({ w: w.room.art.w, h: w.room.art.h, solids: w.room.solids, voids: w.room.voids, r: w.player.radius + 1, voidCost: Infinity, circles: w.bodies() }); let best = Infinity;
    for (const f of ['n', 'e', 'w', 's'] as const) {
      const h = HAND[f];
      const at = { x: x - h.x, y: y - south - h.y }, d = facingVec(f), from = { x: at.x - d.x * 10, y: at.y - d.y * 10 }; if (!nav.free(at.x, at.y) || !nav.free(from.x, from.y) || !nav.path(w.player.pos, from)) continue;
      this.walkTo(from.x, from.y, { near: 1.5 }); this.walkTo(at.x, at.y, { near: .6, seconds: 4 }); if (w.player.facing !== f) { this.host.input.injectMove({ x: d.x * .3, y: d.y * .3 }); this.step(3); this.host.input.injectMove({ x: 0, y: 0 }); }
      this.step(20); best = Math.hypot(l.at.x - x, l.at.y + south - y); if (best < 3) break;
    }
    this.tap('lantern'); this.step(12); return Math.hypot(l.at.x - x, l.at.y - y);
  }
  takeLantern(): boolean { const w = this.w; if (w.lantern.carried) return w.player.hasLantern; if (!this.approach(w.lantern.pos.x, w.lantern.pos.y, 26)) return false; this.tap('lantern'); this.step(10); return w.lantern.carried; }
  /** Prend une lampe à pied, la main vide, en la montrant. */
  takeLamp(id: string): boolean { const c = this.w.lampes.get(id); if (!c || this.w.inHand) return !!c?.state.carried; if (!this.toward(id)) return false; this.tap('lantern'); this.step(10); return c.state.carried; }
  /** Règle la hauteur d'une lampe posée. */
  notch(id: string, n: 0 | 1 | 2): boolean { const l = this.w.lampes.get(id)?.state; if (!l || l.carried || !this.toward(id)) return false; for (let k = 0; k < 3 && l.notch !== n; k++) this.cran(n > l.notch); this.step(30); return l.notch === n; }
  /** Un cran de plus ou de moins au mât qu'il montre ou qu'il tient : la molette vers le haut le monte ; à la manette, RB. */
  cran(haut: boolean) { this.tap(hausse(1, this.w.input.device) > 0 === haut ? 'rotR' : 'rotL'); }
  private toward(id: string) { const c = this.w.lampes.get(id)!, { x, y } = c.state.pos; this.stow(); if (!this.approach(x, y, 28)) return false; this.aim(x, y, c.state.pos.z + c.mast * .5); this.step(2); const t = this.w.hand.target; return t?.kind === 'lamp' && t.id === id; }
  /** Met ou ôte la petite cloche. */
  helmet(on: boolean): boolean { const p = this.w.player; if (p.helmet !== on) { this.tap('lantern'); this.step(30); } return p.helmet === on; }
  use(hotspot: string): boolean {
    const w = this.w, h = w.hotspots.find(q => q.id === hotspot); if (h && !h.enabled) { this.aim(h.x, h.y, w.player.z + 10); this.step(2); } /* certaines prises ne répondent que si on les montre */ if (!h?.enabled) return false; this.stow(); const r = Math.max(MIN_R, h.r);
    if (dist(w.player.pos, h) > r * .8) this.approach(h.x, h.y, r * .8); if (dist(w.player.pos, h) > r) this.walkTo(h.x, h.y, { near: r * .7 });
    // un objet peut masquer le point : on vise plus haut, puis à côté, comme on le ferait à la souris
    for (const [dx, dz] of [[0, 10], [0, 24], [0, 34], [-7, 16], [7, 16], [0, 0]] as const) { this.aim(h.x + dx, h.y, w.player.z + dz); this.step(2); const t = w.hand.target; if (t?.kind === 'hotspot' && t.id === hotspot) { this.tap('use'); return true; } }
    return false;
  }
  kindle(id: string): boolean { const w = this.w, b = w.braziers.find(q => q.id === id); if (!b || b.lit) return !!b; this.stow(); if (!this.approach(b.pos.x, b.pos.y, 32)) return false; this.aim(b.pos.x, b.pos.y, fireZ(b) - 6); this.step(2); this.tap('use'); this.until(() => b.lit, .6); return b.lit; }
  ring() { this.tap('bell'); }
  /** Sonne puis laisse le souvenir aller jusqu'au bout. */
  echo(seconds = 40) { this.ring(); this.until(() => this.w.inEcho, 1); return this.until(() => !this.w.inEcho, seconds); }

  state() {
    const w = this.w, p = w.player, r = (v: number) => Math.round(v * 10) / 10;
    return {
      level: w.level.id, checkpoint: w.checkpointId, time: r(w.time), player: { x: r(p.pos.x), y: r(p.pos.y), z: r(p.z), facing: p.facing, mode: w.hero.mode, clip: w.hero.clip, frozen: p.frozen, veiled: p.veiled, raised: p.raised, helmet: p.helmet, bag: [...p.bag], slot: p.slot },
      hand: { item: w.hand.item, ghost: w.hand.ghost, target: w.hand.target, pose: w.hand.item ? { ...w.hand.pose[p.slot]! } : null },
      lantern: { ...w.lantern, flame: { x: r(w.lamp.at.x), y: r(w.lamp.at.y), z: r(w.lamp.at.z) } }, lamps: w.lampes.all.map(({ state: s, at }) => ({ id: s.id, carried: s.carried, lit: s.lit, notch: s.notch, flame: { x: r(at.x), y: r(at.y), z: r(at.z) } })), objects: w.objects.map(o => ({ uid: o.uid, model: o.model, x: r(o.pos.x), y: r(o.pos.y), z: r(o.pos.z), yaw: o.yaw, flip: o.flip, pickable: w.pickable(o) })),
      watchers: w.watchers.map(v => ({ id: v.id, state: v.state, x: r(v.pos.x), y: r(v.pos.y), anim: v.anim })), braziers: w.braziers.map(b => ({ id: b.id, lit: b.lit })), puppets: [...w.puppets].map(([id, q]) => ({ id, kind: q.kind, x: r(q.x), anim: q.anim, echo: !!q.echo })),
      hotspots: w.hotspots.filter(h => h.enabled).map(h => h.id), solids: [...w.beliefs.solids.values()].filter(s => s.on).map(s => s.id), inEcho: w.inEcho, inSnuff: w.inSnuff, /** part du plein soleil déjà prise, 0..1 */ sun: r(w.jour.k), faded: w.jour.active, tension: r(w.watcherAI.tension), flags: { ...w.flags }, journal: [...w.journal], camera: { x: r(w.camera.pos.x), y: r(w.camera.pos.y) }, fade: r(w.post.fade),
    };
  }
}
