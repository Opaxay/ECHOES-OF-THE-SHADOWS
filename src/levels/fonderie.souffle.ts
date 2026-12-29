/**
 * LE SOUFFLET, ET CE QUI REMUE LA PETITE ROBE. Il se remplit, il se vide tout seul sous son propre poids ; à chaque souffle le four éclaire plus loin, et la robe, si on la pose devant lui, bouge comme si quelqu'un était dedans.
 * Sur la marche, c'est une main qui la fait bouger (`froler`) : elle prend l'étoffe, la lâche, et l'étoffe revient toute seule. Il n'y a personne dedans, et ça se voit.
 */
import type { DrawSprite, Frame, Pixels, PlacedObject, Vec2 } from '../core/types';
import { MODELS } from '../art/models/index';
import type { World } from './api';
import { voxelFrame } from '../art/voxsprite';
import { FONDERIE_GEO as G, FONDERIE_SPRITES as S } from './fonderie.room';

/** s : il se remplit, il se vide, il attend. air : de combien il pousse le bas de la robe, px ; hz, frein : l'étoffe revient, dépasse, et se calme ; portee : jusqu'où ça se sent, px. feu : ce qu'il ajoute au four. */
const K = { plein: 2.7, vide: 1.15, repos: .75, air: 3.1, hz: 1.05, frein: .2, portee: 46, feu: .34 } as const, CYCLE = K.plein + K.vide + K.repos;
const doux = (k: number) => k * k * (3 - 2 * k);

/** `f`, le pied tenu : chaque rang glisse d'autant plus qu'il est bas (`bas`), et le milieu a son propre retard (`mi`). Le manche et l'épaule ne bougent pas. */
export function pencher(f: Frame, bas: number, mi: number): Frame {
  const M = 5, { w, h } = f.surface.albedo, sol = f.ay + 1, de = (y: number) => { if (y > sol + 2) return 0; const u = Math.max(0, Math.min(1, (y - 5) / (sol - 5))); return Math.round(bas * u * u + mi * 4 * u * (1 - u) * .5); };
  const glisse = (p: Pixels): Pixels => { const W = w + 2 * M, o = new Uint8ClampedArray(W * h * 4); for (let y = 0; y < h; y++) { const d = de(y); o.set(p.data.subarray(y * w * 4, (y + 1) * w * 4), (y * W + M + d) * 4); } return { w: W, h, data: o }; };
  return { surface: { albedo: glisse(f.surface.albedo), geo: glisse(f.surface.geo), mat: glisse(f.surface.mat) }, ax: f.ax + M, ay: f.ay };
}

export class Souffle {
  /** images de la bande, une fois chargées */ images: Frame[] | null = null; private s: DrawSprite | null = null; private t = K.plein + K.vide; private bas = { x: 0, v: 0 }; private mi = { x: 0, v: 0 }; private vues = new Map<string, Frame>();
  /** ce que le four gagne en ce moment : 1 au repos */ eclat = 1;
  /** s : la main vient de la toucher, l'étoffe n'est pas encore calmée */ private frolee = 0;
  constructor(private w: World, /** au pied du soufflet, dans son souffle */ private place: Vec2) {}
  /** Une main la prend (`k` > 0) ou la rend. */
  froler(k: number) { this.frolee = 3.2; this.bas.v += 30 * k; this.mi.v += 18 * k; }
  /** 0 vidé, 1 plein */ get plein() { const t = this.t; return t < K.plein ? doux(t / K.plein) : t < K.plein + K.vide ? 1 - doux((t - K.plein) / K.vide) : 0; }
  /** 0..1 : la force de l'air qui sort */ get air() { const t = this.t - K.plein; return t > 0 && t < K.vide ? Math.sin(t / K.vide * Math.PI) : 0; }
  charger(images: Frame[]) { this.images = images; this.w.extraSprites.push(this.s = { frame: images[0]!, ...S.soufflet.at }); }
  update(dt: number, robe: PlacedObject | null) {
    const avant = this.t; this.t = (this.t + dt) % CYCLE; if (this.s && this.images) this.s.frame = this.images[Math.round(this.plein * (this.images.length - 1))]!;
    const air = this.air; this.eclat = 1 + K.feu * air; if (avant < K.plein + .3 && this.t >= K.plein + .3) this.w.burst('ember', { x: G.four.gueule.x, y: G.four.y1 + 4, z: 24 }, 1);
    this.frolee = Math.max(0, this.frolee - dt); const pres = !!robe && Math.hypot(robe.pos.x - this.place.x, robe.pos.y - this.place.y) < K.portee && robe.pos.z < 8, o = 2 * Math.PI * K.hz;
    for (const [q, k, f] of [[this.bas, K.air, 1], [this.mi, K.air * .7, 1.5]] as const) { q.v += ((pres ? air * k : 0) - q.x) * (o * f) ** 2 * dt - 2 * K.frein * o * f * q.v * dt; q.x += q.v * dt; }
    if (!robe) return; const b = Math.round(this.bas.x), m = Math.round(this.mi.x); robe.image = (pres || this.frolee) && (b || m) ? this.image(robe, b, m) : undefined;
  }
  private image(o: PlacedObject, b: number, m: number): Frame { const c = `${o.yaw},${o.flip},${b},${m}`; let f = this.vues.get(c); if (!f) this.vues.set(c, f = pencher(voxelFrame(MODELS[o.model], o.yaw, o.flip), b, m)); return f; }
}
