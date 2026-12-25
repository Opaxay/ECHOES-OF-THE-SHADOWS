/**
 * DEUX CHOSES QUI SE PASSENT PARTOUT, TOUT LE TEMPS, et que personne ne commente :
 * le jour baisse deux fois de suite, à peine, à intervalles presque réguliers ; et dans un coin noir de chaque lieu, quelqu'un nous regarde.
 */
import { VIEW_H, VIEW_W, type RoomDef, type Vec3 } from '../core/types';
import { Rand, clamp, inPoly } from './geom';
import type { GameWorld } from './index';
import { facingVec } from './player';

/** Le jour, s : durée d'une baisse, pause entre les deux, et ce qui les sépare des suivantes. `k` : ce qu'il en reste. */
const DAY = { dip: .35, gap: .32, every: [38, 44], k: .86, edge: .07 } as const;
/** Les yeux : jusqu'où la flamme levée les trouve, px ; combien de temps ils brillent, puis se cachent, s ; cosinus de l'axe. */
const EYES = { reach: 95, on: .5, off: 40, aim: .82 };
const dip = (t: number) => clamp(Math.min(t, DAY.dip - t) / DAY.edge, 0, 1);

export class Semis {
  /** part de la lumière du soleil qui passe en ce moment */
  day = 1;
  /** d'où le corbeau nous regarde quand il n'est pas là */
  perch: Vec3 | null = null;
  private rand = new Rand(1931); private wait = 41; private t = -1; private seen = 0; private rest = 0;
  constructor(private w: GameWorld) {}
  /** 0..1 : l'éclat de ses yeux */
  get eyes() { return this.seen > 0 ? clamp(Math.min(this.seen, EYES.on + .04 - this.seen) / .06, 0, 1) : 0; }

  /** Le rythme du jour, lui, ne dépend pas du lieu : il continue. */
  enter() { this.day = 1; this.t = -1; this.seen = this.rest = 0; const r = this.w.room; this.perch = r.guet ?? corner(r); }

  update(dt: number) {
    const w = this.w, p = w.player, free = !p.frozen && !w.inEcho && !w.inSnuff;
    this.wait -= dt; if (this.wait <= 0 && this.t < 0 && free) { this.t = 0; this.wait = this.rand.range(...DAY.every); }
    if (this.t >= 0) { this.t += dt; const second = this.t - DAY.dip - DAY.gap; this.day = 1 - (1 - DAY.k) * Math.max(dip(this.t), dip(second)); if (second > DAY.dip) { this.t = -1; this.day = 1; } }
    this.seen = Math.max(0, this.seen - dt); this.rest = Math.max(0, this.rest - dt);
    const g = this.perch; if (!g || this.rest > 0 || !free || !p.raised || !w.canKindle || w.lamp.raise < .8 || w.crowAlive) return;
    const c = w.cameraPos, sx = g.x - c.x, sy = g.y - g.z - c.y; if (sx < 8 || sx > VIEW_W - 8 || sy < 8 || sy > VIEW_H - 8) return; // hors de l'image, il attend : on ne gâche pas quarante secondes
    const f = w.lamp.at, a = facingVec(p.facing), dx = g.x - p.pos.x, dy = g.y - p.pos.y; if (Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z) > EYES.reach || dx * a.x + dy * a.y < EYES.aim * Math.hypot(dx, dy)) return;
    this.seen = EYES.on; this.rest = EYES.on + EYES.off;
  }
}

/** Un coin perdu : en haut d'un bout de mur, là où l'on peut venir, le plus loin possible des lumières et des endroits qui comptent. */
function corner(r: RoomDef): Vec3 | null {
  const busy = [...Object.values(r.spawn), ...r.lights.map(l => l.pos)], open = (x: number, y: number) => y < r.art.h && ![...r.solids, ...r.voids].some(p => inPoly(p, x, y)); let best: Vec3 | null = null, far = 0;
  for (const s of r.screens) for (const x of [s.x0 + 10, s.x1 - 10]) {
    if (s.cloth || s.z1 < 40 || ![24, 40, 56].some(d => open(x, s.y + d))) continue;
    const d = Math.min(400, ...busy.map(b => Math.hypot(b.x - x, b.y - s.y))); if (d > far) { far = d; best = { x: Math.round(x), y: s.y + 1, z: Math.min(80, s.z1 - 8) }; }
  }
  return best;
}
