import { VIEW_H, VIEW_W, type Rect, type Vec2 } from '../core/types';
import { clamp, damp } from './geom';

/** Caméra : suit avec anticipation, ne tremble jamais au pixel, respecte les bornes du lieu. */
export class Camera {
  focus: Vec2 | null = null;
  bounds: Rect = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
  /** coin haut-gauche, et sa valeur au pas précédent (interpolation) */
  pos: Vec2 = { x: 0, y: 0 }; prev: Vec2 = { x: 0, y: 0 };
  shakePower = 0;
  private lead: Vec2 = { x: 0, y: 0 }; private center: Vec2 = { x: 0, y: 0 }; private vel: Vec2 = { x: 0, y: 0 };
  private shakeT = 0; private shakeD = 1; private shakeP = 0; private snapNext = true;

  shake(power: number, seconds: number) { if (power >= this.shakePower) { this.shakeP = power; this.shakeT = this.shakeD = Math.max(.01, seconds); } }
  snap() { this.snapNext = true; }

  update(dt: number, hero: Vec2, z: number, vel: Vec2, look: Vec2) {
    this.prev = { ...this.pos };
    // on regarde un peu plus haut que les pieds : ce sont les murs qui parlent
    this.lead.x = damp(this.lead.x, clamp(vel.x * .42, -36, 36) + look.x, 2.2, dt); this.lead.y = damp(this.lead.y, clamp(vel.y * .3, -20, 20) + look.y, 2.2, dt);
    const want = this.focus ?? { x: hero.x + this.lead.x, y: hero.y - z * .8 - 34 + this.lead.y };
    if (this.snapNext) { this.center = { ...want }; this.vel = { x: 0, y: 0 }; }
    else {
      // ressort critique : départ et arrivée doux ; plus lent quand la mise en scène guide le regard
      const w = this.focus ? 3.2 : 6, e = Math.exp(-w * dt);
      for (const k of ['x', 'y'] as const) { const d = this.center[k] - want[k], t = (this.vel[k] + w * d) * dt; this.vel[k] = (this.vel[k] - w * t) * e; this.center[k] = want[k] + (d + t) * e; }
    }
    const b = this.bounds, fit = (c: number, lo: number, size: number, view: number) => (size <= view ? lo + (size - view) / 2 : clamp(c - view / 2, lo, lo + size - view));
    this.pos = { x: fit(this.center.x, b.x, b.w, VIEW_W), y: fit(this.center.y, b.y, b.h, VIEW_H) };
    // la cible ne s'éloigne pas au-delà des bornes, sinon la caméra « colle » au bord en revenant
    this.center.x = clamp(this.center.x, b.x + Math.min(b.w, VIEW_W) / 2, Math.max(b.x + b.w / 2, b.x + b.w - VIEW_W / 2)); this.center.y = clamp(this.center.y, b.y + Math.min(b.h, VIEW_H) / 2, Math.max(b.y + b.h / 2, b.y + b.h - VIEW_H / 2));
    if (this.snapNext) { this.prev = { ...this.pos }; this.snapNext = false; }
    this.shakeT = Math.max(0, this.shakeT - dt); this.shakePower = this.shakeP * (this.shakeT / this.shakeD) ** 1.5;
  }
}
