/** LES CADRES. Quand le héros entre dans une zone du lieu, la caméra y regarde ce que le lieu veut montrer, et l'air change avec elle. Tout glisse ; seul un changement de plan (camera.snap) tranche. */
import type { Ambience, FrameZone, RGB, Shaft } from '../core/types';
import { inRect, lerp, smooth } from './geom';
import type { GameWorld } from './index';

/** On ne ressort d'une zone que nettement dehors : longer le bord ne fait pas balancer l'image. */
const EDGE = 10, SLIDE = 1.4;
const mix3 = <T extends RGB>(a: T, b: T, k: number) => a.map((v, i) => lerp(v, b[i]!, k)) as T;
const same = (a: Shaft, b: Shaft) => a.x0 === b.x0 && a.x1 === b.x1 && a.top === b.top && a.bottom === b.bottom && a.slant === b.slant;
/** L'air d'un cadre à l'autre. L'écho n'en fait pas partie : il est au souvenir. */
function blend(a: Ambience, b: Ambience, k: number, echo: number): Ambience {
  const shafts = [...a.shafts.map(s => ({ ...s, strength: lerp(s.strength, b.shafts.find(q => same(s, q))?.strength ?? 0, k) })), ...b.shafts.filter(s => !a.shafts.some(q => same(s, q))).map(s => ({ ...s, strength: s.strength * k }))].filter(s => s.strength > .001);
  return { ambient: mix3(a.ambient, b.ambient, k), ambientGround: mix3(a.ambientGround, b.ambientGround, k), sunDir: { x: lerp(a.sunDir.x, b.sunDir.x, k), y: lerp(a.sunDir.y, b.sunDir.y, k), z: lerp(a.sunDir.z, b.sunDir.z, k) }, sunColor: mix3(a.sunColor, b.sunColor, k), sunChannel: k < .5 ? a.sunChannel : b.sunChannel, fog: mix3(a.fog, b.fog, k), fogAmount: lerp(a.fogAmount, b.fogAmount, k), shafts, echo };
}

export class Cadres {
  zone: FrameZone | null = null;
  private from: Ambience | null = null; private to: Ambience | null = null; private t = 1; private span = SLIDE;
  constructor(private w: GameWorld) {}
  clear() { this.zone = null; this.from = this.to = null; this.t = 1; }

  update(dt: number) {
    const w = this.w, cam = w.camera, p = w.player.pos, l = w.room.frames; if (!l?.length && !this.zone) return;
    const was = this.zone, stay = was && l?.includes(was) && inRect(was.rect, p.x, p.y, EDGE), z = stay ? was : l?.find(q => inRect(q.rect, p.x, p.y)) ?? null, cut = cam.snapping;
    if (z !== was) {
      this.zone = z; this.span = z?.seconds ?? was?.seconds ?? SLIDE; cam.frame(z && { focus: z.focus, bounds: z.bounds }, this.span);
      // le niveau module peut-être l'air lui-même : on n'y touche que si l'une des deux zones en parle
      if (z?.ambience || was?.ambience) { this.from = structuredClone(w.ambience); this.to = { ...structuredClone(w.room.ambience), ...structuredClone(z?.ambience ?? {}) }; this.t = 0; }
    }
    if (this.t >= 1 || !this.from || !this.to) return; this.t = cut ? 1 : Math.min(1, this.t + dt / Math.max(.01, this.span)); const { echo } = w.ambience;
    w.ambience = this.t < 1 ? blend(this.from, this.to, smooth(this.t), echo) : { ...this.to, echo };
  }
}
