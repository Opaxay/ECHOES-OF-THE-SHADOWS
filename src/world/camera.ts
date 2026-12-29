import { VIEW_H, VIEW_W, type Rect, type Vec2 } from '../core/types';
import { clamp, damp, smooth } from './geom';

/** Avance un pixel entier vers sa vraie position. Il profite du pas des autres (`n` pixels dans le sens `dir`) et n'avance seul que s'il prend trop de retard. */
function follow(px: number, real: number, n: number, dir: number, late: number): number {
  let e = real - px; if (Math.abs(e) > 6) return Math.round(real);
  if (n && e * dir > 0) { px += dir * Math.min(n, Math.ceil(Math.abs(e))); e = real - px; }
  return px + Math.sign(e) * Math.max(0, Math.ceil(Math.abs(e) - late));
}

const fit = (c: number, lo: number, size: number, view: number) => (size <= view ? lo + (size - view) / 2 : clamp(c - view / 2, lo, lo + size - view));
/** Ce qu'il faut autour de ses pieds pour qu'on le voie en entier, px : la largeur du manteau, le capuchon, les bottes. */
const CORPS = { x: 14, haut: 46, bas: 8 };

/** Caméra : suit avec anticipation, ne tremble jamais au pixel, respecte les bornes du lieu. */
export class Camera {
  focus: Vec2 | null = null;
  bounds: Rect = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
  /** coin haut-gauche, et sa valeur au pas précédent (interpolation) */
  pos: Vec2 = { x: 0, y: 0 }; prev: Vec2 = { x: 0, y: 0 };
  shakePower = 0;
  /** un souvenir regarde un mur, mais le héros reste libre : l'image se décale juste assez pour qu'il y soit tout entier */
  souvenir = false;
  /** cadrage demandé par la zone où se tient le héros ; `focus` passe avant */
  private zone: { focus?: Partial<Vec2>; bounds?: Rect } | null = null; private gentle = 9; private slide = { x: 0, y: 0, t: 1, d: 1, on: false };
  /** Change de cadre sans saut : l'écart entre les deux images se résorbe en `seconds`. */
  frame(z: { focus?: Partial<Vec2>; bounds?: Rect } | null, seconds: number) { if (z?.bounds || this.zone?.bounds) Object.assign(this.slide, { t: 0, d: Math.max(.01, seconds), on: true }); this.zone = z; this.gentle = 0; }
  get snapping() { return this.snapNext; }
  /** Où peuvent être ses pieds pour qu'on le voie, dans l'image que la scène a choisie ; null si elle le suit. */
  get place(): Rect | null { const f = this.focus, b = this.frameBounds; return f && { x: fit(f.x, b.x, b.w, VIEW_W) + CORPS.x, y: fit(f.y, b.y, b.h, VIEW_H) + CORPS.haut, w: VIEW_W - 2 * CORPS.x, h: VIEW_H - CORPS.haut - CORPS.bas }; }
  private regard(hero: Vec2): Vec2 | null { const f = this.focus, q = this.souvenir ? this.place : null; if (!f || !q) return f; const dx = hero.x - clamp(hero.x, q.x, q.x + q.w), dy = hero.y - clamp(hero.y, q.y, q.y + q.h); return dx || dy ? { x: q.x + q.w / 2 + dx, y: q.y - CORPS.haut + VIEW_H / 2 + dy } : f; }
  private get frameBounds() { return this.zone?.bounds ?? this.bounds; }
  private lead: Vec2 = { x: 0, y: 0 }; private center: Vec2 = { x: 0, y: 0 }; private vel: Vec2 = { x: 0, y: 0 };
  private shakeT = 0; private shakeD = 1; private shakeP = 0; private snapNext = true;

  /** pixels montrés : le héros, puis le décor, qui avancent sur la même image. Arrondis chacun de leur côté, ils se croiseraient et tout vibrerait. */
  private px = { cam: { x: 0, y: 0 }, hero: { x: 0, y: 0 }, at: { x: 0, y: 0 }, top: 0, lead: 'x' as 'x' | 'y', fresh: true };
  private bump = 0; private bumpT = 0;

  /** Un pas très lourd : l'image encaisse de `px` pixels puis se remet. Un choc, pas un tremblement. */
  thud(px: number) { if (px >= this.jolt) { this.bump = px; this.bumpT = 0; } }
  get jolt() { return this.bumpT < .045 ? this.bump : this.bumpT < .1 ? this.bump >> 1 : 0; }
  /** Où dessiner le coin de l'image et le héros, en pixels entiers. `cam`, `at`, `z` : positions vraies de cette image. */
  grid(cam: Vec2, at: Vec2, z: number): { cam: Vec2; hero: Vec2 } {
    const q = this.px, h = q.hero, old = { x: h.x, y: h.y }, d = { x: at.x - q.at.x, y: at.y - q.at.y }, up = Math.round(z);
    if (q.fresh || Math.abs(d.x) + Math.abs(d.y) > 24) { q.fresh = false; q.at = { ...at }; q.hero = { x: Math.round(at.x), y: Math.round(at.y) }; q.top = q.hero.y - up; q.cam = { x: Math.round(cam.x), y: Math.round(cam.y) }; return { cam: { ...q.cam }, hero: { ...q.hero } }; }
    // l'axe le plus rapide donne le pas, l'autre avance avec lui : une diagonale, pas un escalier
    const a = q.lead, b = a === 'x' ? 'y' : 'x'; if (Math.abs(d[b]) > Math.abs(d[a]) * 1.15) q.lead = b; const u = q.lead, v = u === 'x' ? 'y' : 'x', way = (n: number) => (Math.abs(n) > .01 ? Math.sign(n) : 0);
    h[u] = follow(h[u], at[u], 0, 0, .6); h[v] = follow(h[v], at[v], Math.abs(h[u] - old[u]), way(d[v]), 1.1); q.at = { ...at };
    const top = h.y - up, sx = h.x - old.x, sy = top - q.top, B = this.frameBounds, free = this.slide.t < 1, hold = (n: number, lo: number, size: number, view: number, real: number) => (free ? n : size <= view ? Math.round(real) : clamp(n, Math.round(lo), Math.round(lo + size - view))); q.top = top;
    q.cam = { x: hold(follow(q.cam.x, cam.x, Math.abs(sx), Math.sign(sx), 1.25), B.x, B.w, VIEW_W, cam.x), y: hold(follow(q.cam.y, cam.y, Math.abs(sy), Math.sign(sy), 1.25), B.y, B.h, VIEW_H, cam.y) };
    return { cam: { ...q.cam }, hero: { ...h } };
  }

  shake(power: number, seconds: number) { if (power >= this.shakePower) { this.shakeP = power; this.shakeT = this.shakeD = Math.max(.01, seconds); } }
  snap() { this.snapNext = true; }
  /** Le monde entier glisse de `dy` sous l'image : elle glisse avec lui, au pixel. */
  shift(dy: number) { const q = this.px; for (const v of [this.pos, this.prev, this.center, q.cam, q.hero, q.at]) v.y += dy; q.top += dy; }

  update(dt: number, hero: Vec2, z: number, vel: Vec2, look: Vec2) {
    this.prev = { ...this.pos };
    // on regarde un peu plus haut que les pieds : ce sont les murs qui parlent
    this.lead.x = damp(this.lead.x, clamp(vel.x * .42, -36, 36) + look.x, 2.2, dt); this.lead.y = damp(this.lead.y, clamp(vel.y * .3, -20, 20) + look.y, 2.2, dt);
    const f = this.zone?.focus, want = this.regard(hero) ?? { x: f?.x ?? hero.x + this.lead.x, y: f?.y ?? hero.y - z * .8 - 34 + this.lead.y }; this.gentle += dt;
    if (this.snapNext) { this.center = { ...want }; this.vel = { x: 0, y: 0 }; }
    else {
      // ressort critique : départ et arrivée doux ; plus lent quand la mise en scène guide le regard
      for (const k of ['x', 'y'] as const) { const w = this.focus || f?.[k] !== undefined ? 3.2 : 3.2 + 2.8 * clamp(this.gentle / 1.5, 0, 1), e = Math.exp(-w * dt), d = this.center[k] - want[k], t = (this.vel[k] + w * d) * dt; this.vel[k] = (this.vel[k] - w * t) * e; this.center[k] = want[k] + (d + t) * e; }
    }
    const b = this.frameBounds, s = this.slide;
    this.pos = { x: fit(this.center.x, b.x, b.w, VIEW_W), y: fit(this.center.y, b.y, b.h, VIEW_H) };
    // les bornes ont changé d'un coup : l'image y va en glissant
    if (this.snapNext) s.t = 1; if (s.t < 1) { if (s.on) { s.on = false; s.x = this.prev.x - this.pos.x; s.y = this.prev.y - this.pos.y; } s.t = Math.min(1, s.t + dt / s.d); const k = 1 - smooth(s.t); this.pos.x += s.x * k; this.pos.y += s.y * k; }
    // la cible ne s'éloigne pas au-delà des bornes, sinon la caméra « colle » au bord en revenant
    this.center.x = clamp(this.center.x, b.x + Math.min(b.w, VIEW_W) / 2, Math.max(b.x + b.w / 2, b.x + b.w - VIEW_W / 2)); this.center.y = clamp(this.center.y, b.y + Math.min(b.h, VIEW_H) / 2, Math.max(b.y + b.h / 2, b.y + b.h - VIEW_H / 2));
    if (this.snapNext) { this.prev = { ...this.pos }; this.snapNext = false; this.px.fresh = true; }
    this.bumpT += dt; this.shakeT = Math.max(0, this.shakeT - dt); this.shakePower = this.shakeP * (this.shakeT / this.shakeD) ** 1.5;
  }
}
