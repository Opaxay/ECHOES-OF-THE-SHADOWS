/**
 * LA ROUE DES MACHINES. Elle faisait bouger le monde du dessus ; plus rien ne pend au bout de ses cordes. On la pousse, elle part toute seule, elle fait ses tours et elle s'arrête :
 * une réponse entière, qui ne laisse pas croire qu'il manque quelque chose pour la tourner.
 */
import type { DrawSprite, Frame, Pixels, RGB, Surface } from '../core/types';
import type { Script, World } from './api';
import { Bloque } from './bloque';
import { DESSOUS_GEO as G } from './dessous.room';

const N = G.nord, T = G.tambour, X = (T.x0 + T.x1) / 2, R = T.r, L = R + 1, CRANS = 72;
const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), vide = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });
const met = (s: Surface, x: number, y: number, c: RGB, nx: number, nz: number, z: number) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 110, 128 + nz * 110, z, 255], i); s.mat.data.set([0, 0, 0, 255], i); };
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], trame = (x: number, y: number) => B4[(y & 3) * 4 + (x & 3)]! / 16 - .5;
const BOIS: readonly RGB[] = [[52, 32, 42], [92, 54, 50], [136, 80, 62], [176, 114, 76], [212, 152, 98]], CHANVRE: readonly RGB[] = [[118, 86, 58], [158, 120, 72], [198, 158, 96], [226, 192, 130]];
const ton = (g: readonly RGB[], k: number, x: number, y: number) => g[Math.max(0, Math.min(g.length - 1, Math.round(k * (g.length - 1) + trame(x, y) * .9)))]!;
const images: Frame[] = [];
/** `a` en tours. La jante, la corde enroulée, huit rayons ; et une poignée usée, claire : c'est elle qu'on suit des yeux, et c'est elle qui dit qu'on peut la prendre. */
function roue(a: number): Frame {
  const n = ((Math.round(a * CRANS) % CRANS) + CRANS) % CRANS; if (images[n]) return images[n]!; const b = n / CRANS * Math.PI * 2, w = L * 2 + 1, s = vide(w, w), ox = Math.cos(b) * (R - 2), oz = Math.sin(b) * (R - 2);
  for (let Y = 0; Y < w; Y++) for (let U = 0; U < w; U++) {
    const x = U - L, z = L - Y, h = Math.hypot(x, z), jour = (z - x * .5) / R, q = Math.hypot(x - ox, z - oz), an = Math.atan2(z, x) - b, pose = (c: RGB, nx = 0, nz = 0) => met(s, U, Y, c, nx, nz, z + L);
    if (q < 3) { pose(q < 1.3 ? [255, 226, 164] : q < 2.3 ? [216, 154, 86] : [96, 56, 48], 0, .3); continue; } if (h > R + .4) continue;
    if (h < 4.4) pose(h < 1.8 ? [26, 20, 36] : jour > 0 ? [134, 134, 142] : [80, 80, 100]);
    else if (h > R - 4) pose(h > R - .7 || h < R - 3.2 ? BOIS[0]! : ton(BOIS, .48 + jour * .26, U, Y), x / R * .4, z / R * .5);
    else if (h > R - 8) pose(ton(CHANVRE, (Math.floor(an * 26 / Math.PI * 2) & 1 ? .74 : .36) + jour * .14, U, Y), 0, .2);
    else { const t = ((an / (Math.PI / 4)) % 1 + 1) % 1, e = Math.min(t, 1 - t) * h * Math.PI / 4; if (e < 1.8) pose(ton(BOIS, .5 + (z > 0 ? .1 : 0) + (t < .5 ? .1 : -.08), U, Y)); }
  } return images[n] = { surface: s, ax: L, ay: L * 2 };
}
/** Les deux cordes, quand elles courent : l'une monte, l'autre descend. */
const HAUT = 78, brins: Frame[] = Array.from({ length: 8 }, (_, n) => { const s = vide(3, HAUT); for (let y = 0; y < HAUT; y++) for (let x = 0; x < 3; x++) { const t = (y + x * 2 + n) & 7; met(s, x, y, t < 2 ? CHANVRE[3]! : t < 5 ? CHANVRE[2]! : CHANVRE[0]!, 0, 0, HAUT - 1 - y); } return { surface: s, ax: 1, ay: HAUT - 1 }; });

export class Roue {
  /** tours, tours/s */ private a = .12; private v = 0; private cran = 0; private poudre = 0; private readonly bloque: Bloque; private readonly image: DrawSprite; private readonly cordes: DrawSprite[];
  constructor(private readonly w: World) {
    this.bloque = new Bloque(w); this.image = { frame: roue(this.a), x: X, y: T.y1 - 4, z: T.z - L, mur: true }; this.cordes = [X - R + 6, X + R - 5].map(x => ({ frame: brins[0]!, x, y: T.y1 - 5, z: T.z + 6, alpha: 0, mur: true }));
    w.extraSprites.push(...this.cordes, this.image); w.hotspots.push({ id: 'tambour', x: X, y: T.y1 + 4, r: 40, enabled: true, vise: { l: R + 3, h: T.z + R + 10 } });
  }
  /** Elle tourne encore. */
  get tourne() { return this.v > 0; }
  pousser(libre: () => boolean): Script {
    const { w } = this; return this.bloque.forcer('push_rotate', 'n', () => { this.v = Math.min(1.5, this.v + .95); w.audio.sfx('wheel', { x: X, y: N + 14, gain: .55, rate: .9 + .1 * this.v }); w.audio.sfx('rope', { x: X, y: N, gain: .3 }); this.poudre = .25; }, { x: X, y: T.y1 + 8 }, libre);
  }
  update(dt: number) {
    this.bloque.update(dt); if (this.v <= 0) return; const { w } = this; this.a += this.v * dt; this.v = Math.max(0, this.v - dt * (.1 + this.v * .55)); this.image.frame = roue(-this.a);
    // un rayon passe, le bois claque ; et la corde, en passant le plafond, en fait tomber un peu de poussière
    const c = Math.floor(this.a * 8); if (c !== this.cran) { this.cran = c; w.audio.sfx('step_wood', { x: X, y: N + 12, gain: .1 + .16 * Math.min(1, this.v), rate: 1.5 }); }
    if ((this.poudre -= dt) < 0 && this.v > .3) { this.poudre = .55; for (const q of this.cordes) w.burst('dust', { x: q.x, y: T.y1 - 4, z: 122 }, 2); }
    const n = Math.floor(this.a * 2 * Math.PI * (R - 6)) & 7; this.cordes.forEach((q, i) => { q.alpha = this.v > 0 ? 1 : 0; q.frame = brins[i ? 7 - n : n]!; });
  }
}
