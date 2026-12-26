/** LES VRAIS CORPS DU JEU, à contre-jour : silhouette sombre, liseré du côté de la lumière, l'écharpe reste rouge. */
import type { CharClip, CharFrame, CharSet } from '../../art/chars';
import { GAITS, HERO, heroReach, onGround, REST_FEET, STANCE, strideOf, yawOf, HERO_FEET, HERO_YAW, capOf } from '../../art/stride';
import { carry, legOf, march, plant, swing, type Foot, type Tread } from '../../world/feet';
import { ALLURES, encore, INSTANTS, parti } from '../../art/envol';
import type { Puppet, PuppetKind } from '../../core/types';
import { peindre, PUPPET_HEIGHT, setAnim, updatePuppet } from '../../puppets';
import { bayer, blendOpaque, Buf, clamp, expand, hex, mix, RAMP, ramp, type Color } from '../gfx';

export const ROUGE = expand(ramp('2a0612 5c1024 a02030 e0382c ff6a3c ffb070'), 2);
export interface Jour { /** rampe des corps, du noir à la lumière */ ramp: Uint32Array; /** d'où vient la lumière, en pixels d'image : (-1, 0) à gauche */ vers: [number, number]; /** force du liseré */ fil: number; /** ce que la lumière d'ambiance montre du corps */ fond: number; /** la petite flamme qu'il porte */ lampe?: { x: number; y: number; k: number; r: number }; /** 0..1 : l'écharpe */ rouge?: number; alpha?: number; /** ce que le bronze de la cloche prend en plus */ bronze?: number }
export function corps(b: Buf, f: { surface: CharFrame['surface']; ax: number; ay: number } | undefined, x: number, y: number, o: Jour, flip = false, coupe = 999) {
  if (!f) return; const a = f.surface.albedo, d = a.data, n = o.ramp.length - 1, X0 = Math.round(x), Y0 = Math.round(y) - f.ay, plein = (i: number, j: number) => i >= 0 && j >= 0 && i < a.w && j < a.h && d[(j * a.w + i) * 4 + 3]! > 127, dx = flip ? -o.vers[0] : o.vers[0], dy = o.vers[1];
  for (let j = 0; j < Math.min(a.h, coupe); j++) for (let i = 0; i < a.w; i++) {
    if (!plein(i, j)) continue; const q = (j * a.w + i) * 4, r = d[q]!, g = d[q + 1]!, u = d[q + 2]!, X = X0 + (flip ? f.ax - i : i - f.ax), Y = Y0 + j; if (X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue;
    const l = (r * .32 + g * .5 + u * .18) / 255, bord = !plein(Math.round(i + dx), Math.round(j + dy)) ? 1 : !plein(Math.round(i + dx * 2), Math.round(j + dy * 2)) ? .42 : 0; let t = .03 + l * o.fond + bord * o.fil;
    if (o.lampe) { const ex = X - o.lampe.x, ey = (Y - o.lampe.y) * 1.1, D = Math.sqrt(ex * ex + ey * ey); if (D < o.lampe.r) t += o.lampe.k * (1 - D / o.lampe.r) ** 1.4 * (.25 + l * .9); }
    if (o.bronze && g > r * 1.12 && g > u * .9) t += o.bronze * (.35 + l * 1.5); const B = bayer(X, Y) - .5, ech = r > 96 && r > g * 1.7 && r > u * 1.35; if (o.alpha !== undefined && o.alpha <= B + .5) continue;
    let c: Color; if (ech && o.rouge) { const m = ROUGE.length - 1; c = ROUGE[Math.max(0, Math.min(m, Math.round((.24 + l * .75 + (t - .1) * .5) * o.rouge * m + B * .8)))]!; } else c = o.ramp[Math.max(0, Math.min(n, Math.round(t * n + B * .9)))]!;
    b.px[Y * b.w + X] = c;
  }
}
export const image = (c: CharClip | undefined, t: number): CharFrame | undefined => { if (!c) return undefined; const n = c.frames.length, i = Math.floor(t * c.fps + 1e-6); return c.frames[c.loop ? ((i % n) + n) % n : clamp(i, 0, n - 1)]; };

/** Le héros, vers l'est, vers l'ouest ou de dos (`n`). Il avance de la distance qu'on lui donne ; ses bottes restent où elles sont posées. */
export class Heros {
  x: number; anim = 'walk_l_e'; t = 0; phase = .02; pas: number[] = []; private feet: [Foot, Foot]; private nu = true; private geste = -1;
  private readonly yaw: number; private readonly cap: number;
  constructor(readonly set: CharSet, x: number, public y: number, private readonly dir: 'e' | 'n' | 'w' = 'e') { this.x = x; this.yaw = HERO_YAW[dir] * Math.PI / 180; this.cap = dir === 'e' ? 0 : dir === 'w' ? Math.PI : -Math.PI / 2; this.anim = `walk_l_${dir}`; this.feet = this.repos(); }
  private repos(): [Foot, Foot] { const yaw = this.yaw, la = (i: 0 | 1): Foot => { const o = onGround(yaw, ...HERO_FEET[i]); return { at: { x: this.x + o.x, y: this.y + o.y }, cap: capOf(yaw), k: 1 }; }; return [la(0), la(1)]; }
  joue(a: string) { if (a !== this.anim) { this.anim = a; this.t = 0; } }
  /** Marche : le corps suit la distance, pas le temps. Rend vrai quand une botte se pose. */
  marche(d: number, a: string, geste = -1): boolean {
    this.geste = geste;
    const stride = this.set[a]!.stride ?? 31; if (this.anim !== a) { this.anim = a; if (!this.nu) this.phase = .02; } this.nu = true; if (this.dir === 'n') this.y -= d; else this.x += this.dir === 'e' ? d : -d; this.phase += d / stride; const reach = heroReach(this.cap);
    return march(this.feet, this.phase, { x: this.x, y: this.y }, this.cap, { stride, stance: 2 * reach / stride, reach, ...HERO }, this.dir === 'e' ? 0 : capOf(this.yaw)).length > 0;
  }
  /** Il s'arrête : le corps finit son geste, et ses bottes reviennent sous lui l'une après l'autre. Vrai à chaque botte reposée. */
  arrete(a: string, dt: number): boolean {
    if (this.anim !== a) { this.anim = a; this.geste = 0; } else this.geste += dt; const but = this.repos(), f = this.feet; let pose = false;
    for (const i of [0, 1] as const) { const q = f[i]; if (q.k === 1) continue; const k = q.k + dt / .16; if (k < 1) carry(q, but[i].at, but[i].cap, k); else { plant(q, but[i].at, but[i].cap); pose = true; } }
    if (f.every(q => q.k === 1)) { const loin = ([0, 1] as const).map(i => Math.hypot(f[i].at.x - but[i].at.x, f[i].at.y - but[i].at.y) + Math.abs(swing(f[i].cap, but[i].cap)) * 4), i = loin[0]! >= loin[1]! ? 0 : 1; if (loin[i]! > 1.3) f[i].k = 0; } return pose;
  }
  tient(a: string, dt: number) { if (this.nu || a !== this.anim) { this.nu = false; this.joue(a); } this.t += dt; }
  get frame() { const c = this.set[this.anim]!; return this.nu && this.geste >= 0 ? image(c, this.geste)! : this.nu ? c.frames[Math.floor((((this.phase % 1) + 1) % 1) * c.frames.length)]! : image(c, this.t)!; }
  /** où est la flamme, à l'écran */
  flamme(cam: number) { const f = this.frame.flame; return f ? { x: this.x + f.x - cam, y: this.y + f.y - f.z } : null; }
  /** (cam, haut) : le coin de la vue */
  draw(b: Buf, cam: number, o: Jour, haut = 0) {
    if (this.nu) { const reach = heroReach(this.cap), dos = this.dir === 'n', L = ([0, 1] as const).map(i => legOf(this.feet[i], i, { x: this.x, y: this.y }, { reach, drawn: HERO.drawn }, false, dos)).sort((p, q) => p.at.y - q.at.y); for (const l of L) { const c = this.set[`leg_${l.heading}`]; if (c) corps(b, c.frames[Math.min(c.frames.length - 1, Math.floor(l.cycle * c.frames.length))], l.at.x - cam, l.at.y - l.z - haut, o, l.flip); } }
    corps(b, this.frame, Math.round(this.x) - cam, Math.round(this.y - haut), o);
  }
}
/** Un géant debout. Ses jambes sont à part ; il ne quitte pas sa place. */
export class Geant {
  t: number; private feet: [Foot, Foot];
  constructor(readonly set: CharSet, readonly x: number, readonly y: number, public anim: string, t = 0) { this.t = t; const cap = anim.endsWith('w') ? Math.PI : 0, yaw = yawOf(cap); this.feet = [0, 1].map(i => { const o = onGround(yaw, ...REST_FEET[i as 0 | 1]); return { at: { x: x + o.x, y: y + o.y }, cap, k: 1 }; }) as [Foot, Foot]; }
  joue(a: string) { if (a !== this.anim) { this.anim = a; this.t = 0; } }
  draw(b: Buf, cam: number, o: Jour) {
    const g = GAITS.walk, stride = strideOf(g, 0), tr: Tread = { stride, stance: STANCE, reach: stride * STANCE / 2, wide: 5.4, drawn: STANCE };
    for (const l of ([0, 1] as const).map(i => legOf(this.feet[i], i, { x: this.x, y: this.y }, tr, true)).sort((p, q) => p.at.y - q.at.y)) { const c = this.set[`leg_walk_${l.heading}`]; if (c) corps(b, c.frames[Math.min(c.frames.length - 1, Math.floor(l.cycle * c.frames.length))], l.at.x - cam, l.at.y - l.z, o, l.flip); }
    corps(b, image(this.set[this.anim], this.t), this.x - cam, this.y, o);
  }
}
/** Le corbeau, aux lois de vol du jeu (src/art/envol.ts) : son image, et où sont ses pattes par rapport au perchoir. `reste` : secondes avant qu'il le touche (négatif : depuis). */
const V = ALLURES.leger, BAT = 8 / 14, PLANE = 8 / 15, LAND = 17 / 15;
export interface Oiseau { f: CharFrame | undefined; x: number; z: number }
export function arriver(set: CharSet, sens: 1 | -1, reste: number): Oiseau {
  const d = sens > 0 ? 'e' : 'w', pose = INSTANTS.touche, p = pose + PLANE - reste, x = reste > 0 ? -sens * encore(V, reste) : 0, z = reste > 0 ? V.perchoir(reste) : 0;
  return { x, z, f: reste <= pose - LAND ? image(set[`idle_${d}`], pose - LAND - reste) : reste <= pose ? image(set[`land_${d}`], pose - reste) : p >= 0 ? image(set[`plane_${d}`], p) : image(set[`fly_${d}`], (p % BAT + BAT) % BAT) };
}
/** Il quitte son perchoir ; `t` : depuis le début de l'élan. */
export function partir(set: CharSet, sens: 1 | -1, t: number): Oiseau { const d = sens > 0 ? 'e' : 'w', u = Math.max(0, t - INSTANTS.pousse); return { x: sens * parti(V, u), z: V.plonge(u), f: t < 10 / 15 ? image(set[`takeoff_${d}`], t) : image(set[`fly_${d}`], t - 10 / 15) }; }
/** L'ombre d'un corps sur ce qui est déjà peint, plus grande que lui. */
export function ombre(b: Buf, f: CharFrame | undefined, x: number, y: number, ech: number, k: number, c: Color = 0xff0f0607) {
  if (!f || k <= 0) return; const a = f.surface.albedo, d = a.data, n = Math.round(k * 256); for (let j = 0; j < a.h * ech; j++) for (let i = 0; i < a.w * ech; i++) { const u = i / ech | 0, v = j / ech | 0; if (d[(v * a.w + u) * 4 + 3]! < 128) continue; const X = Math.round(x) + i - Math.round(f.ax * ech), Y = Math.round(y) + j - Math.round(f.ay * ech); if (X >= 0 && Y >= 0 && X < b.w && Y < b.h) b.px[Y * b.w + X] = blendOpaque(b.px[Y * b.w + X]!, c, n); }
}
/** Une ombre d'habitant, jouée par sa marionnette, sur un pan de mur dont le bas est à la ligne `y`. */
export class Habitant {
  readonly p: Puppet; private readonly vu = new Uint8ClampedArray(480 * 270 * 4);
  constructor(kind: PuppetKind, x: number, private readonly y: number, anim: string, scale: number, facing: 1 | -1 = 1) { this.p = { kind, x, z: 0, screenId: 'mur', scale, facing, anim, animTime: 0, alpha: 1, eyes: 0, dread: 0 }; }
  joue(a: string, fondu?: number) { if (this.p.anim !== a) setAnim(this.p, a, fondu === undefined ? {} : { fondu }); }
  step(dt: number) { return updatePuppet(this.p, dt); }
  /** `voit(x, y)` : cette ombre se lit ici */
  draw(b: Buf, cam: number, k: number, voit?: (x: number, y: number) => boolean, c: Color = 0xff0f0607) {
    const { p, y } = this, X = Math.round(p.x - cam), H = PUPPET_HEIGHT[p.kind] * p.scale; if (X < -140 || X > 620) return; peindre({ cam: { x: Math.round(cam), y: 0 }, puppets: [p], screens: [{ id: 'mur', y, x0: -9999, x1: 9999, z0: 0, z1: 400 }], time: 0 }, this.vu);
    for (let j = Math.max(0, Math.floor(y - H * 1.5)); j < Math.min(270, y); j++) for (let i = Math.max(0, Math.floor(X - H)); i < Math.min(480, X + H); i++) { const q = this.vu[(j * 480 + i) * 4]!; if (q && (!voit || voit(i, j))) b.px[j * 480 + i] = blendOpaque(b.px[j * 480 + i]!, c, Math.round(q / 255 * k * 256)); }
  }
}
/** Halo d'une flamme sur ce qui est déjà peint, par paliers. */
export function halo(b: Buf, x: number, y: number, r: number, k: number, c: Color = hex('f0a659')) {
  for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(b.h, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(b.w, x + r); i++) { const ex = i - x, ey = (j - y) * 1.15, d = Math.sqrt(ex * ex + ey * ey) / r; if (d >= 1) continue; const q = Math.floor(((1 - d) ** 2 * k) * 9 + bayer(i, j)) / 9; if (q > 0) b.blend(i, j, c, q); }
}
/** Passe une image au gris, sauf ce qui est rouge. `k` 0..1 */
export function griser(b: Buf, k: number, xk?: (x: number) => number) {
  if (k <= 0) return; const Q = Float32Array.from({ length: b.w }, (_, x) => xk ? k * xk(x) : k), px = b.px; for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) { const q = Q[x]!; if (q <= 0) continue; const c = px[i]!, r = c & 255, g = c >>> 8 & 255, u = c >>> 16 & 255; if (r > 84 && r > g * 2.2 && r > u * 1.8) continue; const l = Math.min(250, (r * .36 + g * .44 + u * .2) * 1.22 + 2); px[i] = (0xff000000 | (u + (l * 1.02 - u) * q + .5 | 0) << 16 | (g + (l - g) * q + .5 | 0) << 8 | (r + (l * .99 - r) * q + .5 | 0)) >>> 0; }
}
export const PIERRE = expand(RAMP.pierre, 3), PIERRE2 = expand(RAMP.pierre, 2);
