/** Aperçu éclairé de la fresque sans lancer le jeu : même calcul que le moteur pour un mur (src/render/shaders/light.ts), sans ombres portées. */
import { ACCUEIL_GEO as G } from '../../src/levels/accueil.room';
import type { Pixels, Surface } from '../../src/core/types';
import { loadPng, makeSurface } from '../paint/kit';
import { type Mur, PAN, pose } from '../../src/ui/fresque.compo';
import type { Toile } from './toile';
import { bayer } from './toile';

const lire = (b: string): Surface => ({ albedo: loadPng(`${b}.albedo.png`), geo: loadPng(`${b}.geo.png`), mat: loadPng(`${b}.mat.png`) });
let decor: Surface | null = null, ciel: Pixels | null = null;
const st = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mx = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);
const ember = (q: number) => mx(mx(mx([.72, .40, 1.10], [1.02, .64, .74], st(.03, .24, q)), [1.13, .91, .58], st(.20, .55, q)), [1.12, 1.05, .76], st(.6, 1.5, q));
const L = [{ p: [G.hero.x + 9, G.hero.y, 13], r: 175, c: [1.05, .735, .378] }, { p: [G.hero.x + 4, G.hero.y + 96, 74], r: 268, c: [.82, .508, .262] }], AMB = [.21, .16, .36], AMBG = [.13, .1, .27];

/** `front` 0..1,2 : jusqu'où elle est sortie */
export function composer(t: Toile, mur: Mur, front = 2): Surface { const s = makeSurface(PAN.w, PAN.h); for (let y = 0; y < PAN.h; y++) for (let x = 0; x < PAN.w; x++) { const i = y * PAN.w + x, f = front * 255 - mur.rang[i]!; if (f > 0 && t.c[i]) pose(s, i, mur, i, 255 - 84 - 1 - y - 0, t.c[i]!, t.r[i]!, t.c[i]! >= 24 ? .35 + .25 * Math.sin(t.g[i]! * .1) : 0, front < 1.5 ? Math.max(0, 1 - f / 24) : 0, 1); } return s; }
export function apercu(peint: Surface, cam = { x: 200, y: 70, w: 330, h: 262 }): Pixels {
  decor ??= lire('public/art/rooms/accueil'); ciel ??= loadPng('public/art/rooms/accueil.ciel.png'); const D = decor, out: Pixels = { w: cam.w, h: cam.h, data: new Uint8ClampedArray(cam.w * cam.h * 4) };
  for (let y = 0; y < cam.h; y++) for (let x = 0; x < cam.w; x++) {
    const X = x + cam.x, Y = y + cam.y, o = (y * cam.w + x) * 4, px = X - PAN.x, py = Y - PAN.y; let s = D, q = (Y * D.albedo.w + X) * 4; out.data[o + 3] = 255;
    if (!D.albedo.data[q + 3]) { const k = (Math.min(199, Y - G.cam.y) * 520 + Math.min(519, X - 8)) * 4; for (let j = 0; j < 3; j++) out.data[o + j] = ciel.data[k + j] ?? 0; continue; }
    if (px >= 0 && py >= 0 && px < PAN.w && py < PAN.h && peint.albedo.data[(py * PAN.w + px) * 4 + 3]) { s = peint; q = (py * PAN.w + px) * 4; }
    const nx = (s.geo.data[q]! - 128) / 127, nz = (s.geo.data[q + 1]! - 128) / 127, ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), z = D.geo.data[(Y * D.albedo.w + X) * 4 + 2]!, P = [X, Y + z, z], l = [0, 0, 0];
    for (const q of L) { const d = q.p.map((v, i) => v - P[i]!), R = Math.hypot(...d), a = 1 - R / q.r; if (a <= 0) continue; const n = (nx * d[0]! + ny * d[1]! + nz * d[2]!) / R, base = .24 + .3 * Math.max(0, nz), w = n > 0 ? base + (1 - base) * n : base * Math.max(0, 1 + n * 4), e = 1.85 * (1 - Math.exp(-1.95 * a ** 1.8 * w)); for (let i = 0; i < 3; i++) l[i]! += q.c[i]! * e; }
    const m = Math.max(...l), k = Math.floor(m * 10 + .5 + bayer(X, Y) * .5) / 10, E = ember(k), em = s.mat.data[q]! / 255;
    for (let j = 0; j < 3; j++) { const A = AMBG[j]! + (AMB[j]! - AMBG[j]!) * (nz * .5 + .5), al = s.albedo.data[q + j]! / 255, li = m > 1e-3 ? l[j]! * k / m * E[j]! : 0, c = al * (A + li); const v = c + (al * 1.45 - c) * em; out.data[o + j] = 255 * (v / (1 + Math.max(0, v - .7) * .5)); }
  } return out;
}
