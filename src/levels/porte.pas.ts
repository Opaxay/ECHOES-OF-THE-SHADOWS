/**
 * L'EMPREINTE, vue de tout près et de dessus. Un pas de coureur dans le sable, puis une botte qui y descend.
 * Le pas et la botte sortent de la même forme (`semelle`) : c'est tout ce que cette image a à dire, elle le dit sans insister.
 */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import { ramp } from '../art/models/sculpt';
import { bayer, clamp, fbm, hash, noise, smooth } from '../ui/gfx';
import type { World } from './api';

const W = 480, H = 270;
const SABLE = ramp('4a2c3c 6e4444 95624e bb8560 daa776 efc890 fbe3ae fff5cc'), CUIR = ramp('140d18 241722 3a2530 57383c 7a5348 a1775c c79e74'), LIN = ramp('17152a 26243c 3d3a54 5b566e 837a88 b5a596 e4cba4');
/** le pas et son cap ; pixels par unité */
const PAS = { x: 214, y: 134, a: -2.18, k: 1.42 }, SUIVANT = { x: 62, y: -30 };
const c = Math.cos(PAS.a), s = Math.sin(PAS.a);
/** repère du pied : u vers la pointe, v vers la gauche du marcheur */
const uv = (x: number, y: number, o: { x: number; y: number } = PAS): [number, number] => { const dx = (x - o.x) / PAS.k, dy = (y - o.y) / PAS.k; return [dx * c + dy * s, dx * s - dy * c]; };
const rond = (u: number, v: number, cu: number, cv: number, ru: number, rv: number) => (Math.hypot((u - cu) / ru, (v - cv) / rv) - 1) * Math.min(ru, rv), fond = (a: number, b: number, k: number) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
/** Écart signé au bord d'une semelle, négatif dedans. `gauche` : celle dont le talon est entaillé. */
function semelle(u: number, v: number, gauche = true): number {
  const g = gauche ? 1 : -1, d = fond(fond(rond(u, v, -45, 0, 19, 16), rond(u, v, 24, 1 * g, 41, 22), 7), rond(u, v, -10, 4 * g, 34, 13), 6); if (!gauche) return d;
  // l'encoche : le cuir est parti à l'arrière, côté dehors
  return Math.max(d, 9.5 - Math.hypot((u + 58) * .9, v - 13) + (Math.abs(u + v) % 5 < 2 ? .8 : 0));
}
type Pt = { c: RGB } | null;
type Chantier<T> = Generator<undefined, T, undefined>;
function* peindre(w: number, h: number, f: (x: number, y: number) => Pt): Chantier<Frame> {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), o: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const q = f(x, y); if (!q) continue; const i = (y * w + x) * 4; o.albedo.data.set([...q.c, 255], i); o.geo.data.set([128, 128, 0, 255], i); o.mat.data.set([255, 0, 0, 255], i); } yield; }
  return { surface: o, ax: 0, ay: 0 };
}
const ton = (r: readonly (readonly number[])[], t: number, x: number, y: number): RGB => r[Math.floor(clamp(t * (r.length - 1) + (bayer(x, y) - .5) * .85 + .5, 0, r.length - 1))] as unknown as RGB;

/** relief du sable autour d'une empreinte : le creux, le bourrelet repoussé, plus haut derrière la pointe */
const relief = (x: number, y: number) => {
  let z = (fbm(x * .02, y * .03, 3, 4) - .5) * 9 + Math.sin((y * .9 + x * .42 + fbm(x * .02, y * .02, 8, 3) * 46) * .2) * 1.15 + (noise(x * .5, y * .5, 5) - .5) * .7;
  for (const [o, g] of [[PAS, true], [SUIVANT, false]] as const) { const [u, v] = uv(x, y, o), d = semelle(u, v, g); z = z * smooth(-6, 10, d) - smooth(2.5, -4, d) * (9 + smooth(-50, 50, u) * 4) + Math.exp(-((d - 5) ** 2) / 22) * (3.4 + (u < -40 ? 2.4 : 0) * noise(x * .1, y * .1, 9)); }
  return z;
};
/** la lumière rase vient du soleil, en haut à gauche */
function* sable(): Chantier<Frame> { const z = new Float32Array((W + 9) * (H + 9)), at = (x: number, y: number) => z[(y + 8) * (W + 9) + x + 8]!; for (let y = -8; y <= H; y++) { for (let x = -8; x <= W; x++) z[(y + 8) * (W + 9) + x + 8] = relief(x, y); yield; }
  return yield* peindre(W, H, (x, y) => { const h = at(x, y), dx = at(x + 1, y) - at(x - 1, y), dy = at(x, y + 1) - at(x, y - 1); let noir = 0; for (let n = 2; n <= 8; n += 2) noir = Math.max(noir, at(x - (n >> 1), y - n) - h - n * .42);
    const grain = hash(x, y, 7), creux = Math.min(semelle(...uv(x, y)), semelle(...uv(x, y, SUIVANT), false)), t = .62 - smooth(1, -4, creux) * .17 + dx * .035 + dy * .075 - smooth(.4, 3.4, noir) * .4 + (grain > .985 ? .22 : grain < .02 ? -.16 : 0) - Math.hypot(x - 200, y - 90) * .0007; return { c: ton(SABLE, t, x, y) }; }); }

/** la jambe, de la cheville vers nous ; le bord du manteau, positif dedans */
const jambe = (u: number, v: number) => { const k = clamp((-3 - v) / 60, 0, 1); return Math.hypot(u + 15 + k * 22, v + 3 + k * 60) - 15 - k * 7; };
const manteau = (u: number, v: number) => -v - 44 - Math.sin(u * .07 + 1.4) * 6 - noise(u * .16, 2, 4) * 10 - (Math.floor(u / 11) % 3 === 0 ? 3 : 0) + smooth(-20, -110, u) * 26;
/** Boîte où tiennent la botte et ce qu'on voit de lui ; elle déborde de l'image, pour qu'il y entre. */
const B = { x: 112, y: -150, w: 400, h: 440 };
/** La botte : la même semelle, le cuir par-dessus, des bandes de toile, la jambe, et le bas du manteau que le vent écarte. */
const botte = () => peindre(B.w, B.h, (X, Y) => {
  const x = X + B.x, y = Y + B.y, [u, v] = uv(x, y), d = semelle(u, v);
  // la jambe part vers nous, sous le manteau que le vent écarte : le talon reste nu
  const m = manteau(u, v); if (m > 0) { const pli = Math.sin(u * .13 + v * .03 + noise(u * .03, v * .03, 2) * 5) * .5; return { c: ton(LIN, .5 + pli * .34 + (m < 2.4 ? .24 : 0) - smooth(0, 90, m) * .2 + (noise(x * .35, y * .35, 6) - .5) * .12, x, y) }; }
  const j = jambe(u, v); if (j < 0) { const q = -v * .8 + u * .34 + 90, tour = Math.floor(q / 6.4), r = q - tour * 6.4; return { c: ton(LIN, .62 + (tour % 2 ? .07 : 0) - (r < 1.1 ? .34 : 0) + u * .008 + (j > -2 ? -.26 : 0) - smooth(-24, -50, v) * .3, x, y) }; }
  if (d >= 0) return null; const bombe = clamp(-d / 13, 0, 1), couture = Math.abs(d + 5.5) < .7 && u > -8, lacet = Math.abs(v) < 9 - Math.abs(u - 14) * .1 && u > 2 && u < 30 && Math.abs(((u + Math.abs(v) * .6) % 8) - 4) < 1;
  return { c: ton(CUIR, .22 + bombe * .42 - v * .009 + u * .001 + (noise(u * .11, v * .16, 3) - .5) * .3 - (couture ? .2 : 0) + (lacet ? .3 : 0) - (d > -1.6 ? .2 : 0) - smooth(5, 0, j) * .26, x, y) };
});
const ombre = () => peindre(B.w, B.h, (X, Y) => { const [u, v] = uv(X + B.x, Y + B.y); return semelle(u, v) < 0 || jambe(u, v) < 0 || manteau(u, v) > 0 ? { c: [58, 32, 48] } : null; });

/** Prépare l'image par petits bouts, puis `poser(k)` : 0 la botte est en l'air, hors du cadre ; 1 elle est dans le pas. */
export class Empreinte {
  private readonly l: DrawSprite[] = []; private readonly f: Frame[] = []; private readonly chantier = this.batir(); private pret = false;
  private *batir(): Chantier<void> { for (const f of [sable, ombre, botte]) this.f.push(yield* f()); }
  /** Travaille `ms` au plus : personne ne doit sentir l'image se peindre. */
  preparer(ms = 3): boolean { const t = performance.now(); while (!this.pret && performance.now() - t < ms) this.pret = !!this.chantier.next().done; return this.pret; }
  ouvrir(w: World) { this.preparer(Infinity); const y = 9000; for (const f of this.f) this.l.push({ frame: f, x: 0, y, z: 0 }); w.extraSprites.push(...this.l); }
  poser(w: World, k: number, cam: { x: number; y: number }) {
    const [sol, ombre, pied] = this.l as [DrawSprite, DrawSprite, DrawSprite], h = 1 - k, met = (q: DrawSprite, x: number, y: number, rang: number) => { q.x = Math.round(cam.x + x); q.y = 9000 + rang; q.z = Math.round(9000 + rang - cam.y - y); };
    met(sol, 0, 0, 0); met(ombre, B.x + h * 400 + 4 * Math.min(1, h * 6), B.y + h * 420 + 6 * Math.min(1, h * 6), 1); ombre.alpha = .62 - .3 * h; met(pied, B.x + h * 366, B.y + h * 340 - 34 * Math.sin(Math.PI * Math.min(1, h * 1.1)) * h, 2);
  }
  fermer(w: World) { w.extraSprites = w.extraSprites.filter(q => !this.l.includes(q)); this.l.length = 0; }
}
