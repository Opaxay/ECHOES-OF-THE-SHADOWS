/**
 * DERRIÈRE TOI. Quelques petits coups sur du bois, dans le dos du héros, et au bord de sa lumière une ombre d'enfant couchée au sol.
 * Elle attend dix secondes, baisse la tête et s'en va. Si on vient vers elle, elle reste, s'assoit et regarde.
 * Rien ne le signale, rien n'en dépend. Ce que faisait le joueur pendant ces dix secondes part dans les traces (format dans traces.ts).
 */
import { VIEW_H, VIEW_W, type Puppet, type Vec2 } from '../core/types';
import { setAnim } from '../puppets/index';
import { clamp, dist, inPoly } from './geom';
import type { GameWorld } from './index';
import { facingVec } from './player';
import { GESTES, OBJETS } from './traces';

/** Nom de la marionnette : le monde garde ses évènements pour lui, aucun niveau n'en joue les sons. */
export const DOS = 'dos';
/** `span` : ce qu'il attend, et ce qu'on enregistre, s. `near`, `far` : on vient à lui, on l'a laissé, px. `sat` : ce qu'il reste au plus, assis. */
const K = { span: 10, near: 60, far: 150, sat: 40, beat: .25, patience: 12 };
/** Entre deux coups, s : ceux de la porte de la maison, épisode 1. Trois vifs ; deux, plus las. */
const TEMPO = (knocks: number) => (knocks > 2 ? .38 : .7);
/** Où il peut se tenir : à quelle distance, et de combien il s'écarte de l'aplomb du héros. Au plus près du bord d'abord, là où on ne regarde pas. */
const RADII = [78, 88, 70, 98, 110], DRIFTS = [.35, .55, .15, .8, 0, 1.05, 1.3, 1.5];

/** Longueur de l'ombre au sol, px ; noirceur : à peine plus sombre que le sol, et vraiment là ; temps de la tête qui tombe, s. */
const LONG = 28, DARK = .8, BOW = 1.3;
/** Ce que met le poing, une fois relancé, à toucher le sol, s (geste `frappe_bas`). */
const FALL = .165;

type Phase = 'attend' | 'frappe' | 'reste' | 'part';
interface Visit { id: string; knocks: number; at?: Vec2; phase: Phase; t: number; hits: number; e: Puppet | null; /** enregistrement : temps écoulé, prochain relevé, dernier geste vu */ rec: number; beat: number; seen: unknown }

export class Derriere {
  private visits: Visit[] = [];
  constructor(private w: GameWorld) {}
  clear() { this.visits = []; }

  ask(id: string, o: { knocks: number; at?: Vec2 }) {
    if (this.w.flags['dos_' + id] || this.visits.some(v => v.id === id)) return;
    this.visits.push({ id, knocks: o.knocks, at: o.at, phase: 'attend', t: 0, hits: 0, e: null, rec: 0, beat: 0, seen: null });
  }

  /** Un souvenir, une extinction, une chasse : rien de tout ça ne se partage. */
  private get broken() { const w = this.w; return w.inEcho || w.inSnuff || w.watchers.some(v => v.state === 'charge'); }
  /** Ni géant en alerte, ni cinématique, ni grand silence non plus : le moment lui appartient. */
  private get calm() {
    const w = this.w, p = w.player;
    return !this.broken && !p.frozen && p.visible && p.z === 0 && w.hero.mode === 'walk' && w.hushes.depth < .7 && !w.watchers.some(v => v.state === 'ecoute' || v.state === 'cherche' || v.state === 'eteint');
  }
  /** Un drap, un pilier, un meuble plus près de nous cache-t-il ce point du sol ? */
  private hidden(x: number, y: number) {
    const over = (x0: number, x1: number, back: number, front: number, z0: number, z1: number) => front > y + 1 && x > x0 - 6 && x < x1 + 6 && y > back - z1 && y < front - z0;
    return this.w.room.screens.some(s => over(s.x0, s.x1, s.y, s.y, s.z0, s.z1)) || this.w.room.occluders.some(o => (o.kind === 'box' ? over(o.x0, o.x1, o.y0, o.y1, o.z0, o.z1) : over(o.x - o.r, o.x + o.r, o.y - o.r, o.y + o.r, o.z0, o.z1)));
  }
  /** Une place au sol, libre, visible, au bas de l'image et dans le dos du héros. */
  private place(want?: Vec2): Vec2 | null {
    const w = this.w, h = w.player.pos, cam = w.cameraPos, back = facingVec(w.player.facing);
    const clear = (x: number, y: number) => !w.room.solids.some(s => inPoly(s, x, y)) && !w.overVoid(x, y) && !this.hidden(x, y) && w.floorAt(x, y) !== 'water' // l'eau noire mange les ombres
      && !w.objects.some(o => dist(o.pos, { x, y }) < 14);
    const ok = (q: Vec2, room: number) => {
      const d = dist(q, h); if (d < K.near + 6 || ((q.x - h.x) * back.x + (q.y - h.y) * back.y) / d > .35) return false;
      return q.x > cam.x + 24 && q.x < cam.x + VIEW_W - 24 && q.y > cam.y + 60 && q.y < cam.y + VIEW_H - room && [0, .5, 1].every(k => clear(q.x, q.y + LONG * k));
    };
    if (want) return ok(want, 6) ? want : null;
    // le côté le plus sombre : à l'opposé de la main qui tient la lanterne
    const side = w.lamp.at.x > h.x ? -1 : 1;
    for (const a of DRIFTS) for (const r of RADII) for (const s of [side, -side]) { const q = { x: Math.round(h.x + Math.sin(a) * r * s), y: Math.round(h.y + Math.cos(a) * r) }; if (ok(q, LONG + 1)) return q; }
    return null;
  }

  update(dt: number) {
    const v = this.visits[0]; if (!v) return; const w = this.w, p = w.player; v.t += dt;
    if (v.phase === 'attend') {
      if ((v.beat -= dt) > 0) return; v.beat = K.beat;
      if (this.calm) { const at = this.place(v.at) ?? (v.at && v.t > K.patience ? this.place() : null); if (at) this.come(v, at); } return;
    }
    const e = v.e!, at = { x: e.x, y: e.floor!.y }, d = dist(at, p.pos);
    if (this.broken) { this.leave(v); return; }
    this.record(v, dt); if (v.phase !== 'part') e.alpha = Math.min(DARK, e.alpha + dt / .6 * DARK);
    if (v.phase === 'frappe') {
      const due = .8 + v.hits * TEMPO(v.knocks) - FALL, was = v.t - dt;
      if (v.hits < v.knocks && was < due && v.t >= due) setAnim(e, 'frappe_bas', { relance: true, fondu: .05 });
      if (v.hits < v.knocks && v.t >= due + FALL) { v.hits++; w.sfx('knock', at, { gain: .8, rate: 1.18 + .05 * Math.sin(v.hits * 4) }); w.input.rumble(0, .14, 55); }
      if (d < K.near) { v.phase = 'reste'; v.t = 0; w.flags['dos_' + v.id] = 1; }
      else if (v.t > K.span) this.go(v);
    } else if (v.phase === 'reste') {
      // il ne s'attendait pas à ce qu'on vienne : le poing reste en l'air un instant
      if (v.t > 1.1 && e.anim !== 'assis') setAnim(e, 'assis', { fondu: .9 }); if (e.anim === 'assis') { e.lookAt = { x: p.pos.x, z: 30 }; e.eyes = Math.min(.55, e.eyes + dt * .5); }
      if (v.t > 1.1 && (d > K.far || v.t > K.sat)) this.go(v);
    } else {
      e.eyes = Math.max(0, e.eyes - dt * 2); const walk = v.t - BOW;
      if (walk > 0) { if (e.anim !== 'marche') { setAnim(e, 'marche'); e.facing = e.x < p.pos.x ? -1 : 1; } e.x += e.facing * 19 * dt; e.floor!.y += 5 * dt; e.alpha = Math.max(0, DARK * (1 - walk / 2.2)); }
      if (e.alpha <= 0 && v.rec >= K.span) this.leave(v);
    }
  }
  private come(v: Visit, at: Vec2) {
    const w = this.w, p = w.player, l = w.lamp.at; w.flags['dos_' + v.id] = -1; v.phase = 'frappe'; v.t = 0; v.beat = 0;
    // son ombre fuit la lanterne et reste lisible : jamais plus couchée sur le côté que vers nous
    const dx = at.x - l.x, dy = Math.max(1, at.y - l.y), k = clamp(dx / dy, -.55, .55);
    v.e = w.puppet(DOS, { kind: 'enfant', x: at.x, screenId: '', anim: 'frappe_bas', animTime: .36, facing: p.pos.x < at.x ? -1 : 1, alpha: 0, floor: { y: at.y, dx: Math.round(LONG * k), dy: LONG } });
    w.traces.add('dos_' + v.id, [l.x, l.y, l.z, w.lantern.carried ? 1 : 0, w.lantern.lit ? 1 : 0, at.x, at.y]); v.seen = w.hero.gesture;
  }
  /** Il baisse la tête, puis s'en va. */
  private go(v: Visit) { const e = v.e!; v.phase = 'part'; v.t = 0; setAnim(e, 'baisse_tete', { fondu: .5 }); e.lookAt = undefined; }
  private leave(v: Visit) { this.w.removePuppet(DOS); this.visits = this.visits.filter(q => q !== v); }

  private record(v: Visit, dt: number) {
    if (v.rec >= K.span) return; const w = this.w, name = 'dos_' + v.id, g = w.hero.gesture, item = w.hand.item, pose = w.objectInHand, hold = (id: string | null | undefined) => OBJETS.indexOf(id as never) + 1;
    if (g && g !== v.seen) { const t = w.hand.target, touched = t?.kind === 'object' ? w.object(t.uid)?.model : item; w.traces.add(name + '_gestes', [v.rec * 100, GESTES.indexOf(g.name) + 1, hold(touched)]); } v.seen = g;
    if ((v.beat -= dt) <= 0) { v.beat += K.beat; w.traces.add(name, [...w.traces.pose(), item && pose ? hold(item) * 48 + pose.flip * 16 + pose.yaw : 0]); }
    v.rec += dt;
  }
}
