/** LA MASSE : son image, la frise de sa taille (cinq veilleurs, cinq gestes, dans l'ordre), et ses roues. À contre-jour : le bronze ne garde du soleil qu'un fil de feu sur ses bords. */
import type { Frame, Pixels, RGB, Surface } from '../core/types';
import { galbe, MASSE } from './attelage.room';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
export const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });
/** Un pixel : couleur, normale (x, z), hauteur, lueur. */
export const met = (s: Surface, x: number, y: number, c: readonly number[], nx: number, nz: number, z: number, lueur = 0) => {
  const { w, h } = s.albedo; x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4;
  s.albedo.data.set([c[0]!, c[1]!, c[2]!, 255], i); s.geo.data.set([128 + nx * 127, 128 + nz * 127, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, 0, 0, 255], i);
};
const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const bruit = (x: number, y: number, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), l = (t: number) => t * t * (3 - 2 * t), u = l(x - X), v = l(y - Y), a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const nuage = (x: number, y: number, s = 0) => (bruit(x, y, s) * 4 + bruit(x * 2.1, y * 2.1, s + 5) * 2 + bruit(x * 4.3, y * 4.3, s + 9)) / 7;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
export const ton = (r: readonly RGB[], t: number, x: number, y: number, d = .6): RGB => r[Math.max(0, Math.min(r.length - 1, Math.round(t * (r.length - 1) + d * BAYER[(y & 3) * 4 + (x & 3)]!)))]!;
export const rampe = (s: string): RGB[] => s.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as unknown as RGB);
const BRONZE = rampe('0c1422 14222e 1e343c 2c4c4c 42685e 648c76 98b48c'), OR = rampe('2a1824 4c2c2c 7c4c34 b07c44 dcb468 f8e4a0'), FER = rampe('0c0a16 181624 28263a 403c54 605a74'), BOIS = rampe('140c18 241622 38222a 543436 785044');

/** Une figure de la frise, 28 px de large et 34 de haut : 0 rien, 1 relief, 2 dorure (ce que la main tient). u depuis le milieu, v depuis le bas. */
function geste(n: number, u: number, v: number): 0 | 1 | 2 {
  const seg = (x0: number, y0: number, x1: number, y1: number, r: number) => { const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(u - x0 - dx * t, v - y0 - dy * t) <= r; };
  const cloche = (x: number, y: number, h: number) => v >= y && v < y + h && Math.abs(u - x) <= (v < y + 1.5 ? h * .56 : h * .44 - (v - y) * .16) + .2;
  const corps = (x: number, plie = 0) => cloche(x + plie, 20 - Math.abs(plie) * .7, 9) || (v >= 2 && v < 20 - Math.abs(plie) * .5 && Math.abs(u - x - plie * Math.max(0, (v - 8) / 12)) <= 5.4 - v * .13);
  const lanterne = (x: number, y: number) => (Math.abs(u - x) <= 2.4 && v >= y && v <= y + 5) || (Math.abs(u - x) <= 1 && v > y + 5 && v <= y + 7);
  if (n === 0) return cloche(8, 2, 7) || (v >= 2 && v < 3.6 && Math.abs(u - 8) < 6) ? 2 : corps(-5, 3) || seg(-2, 14, 6, 10, 1.3) ? 1 : 0;                                      // poser ses affaires
  if (n === 1) return cloche(7, 17, 8) || [6, 9.4].some(r => { const d = Math.hypot(u - 7, v - 19); return Math.abs(d - r - 1) < .62 && v < 18.4 && Math.abs(u - 7) < r * .8; }) ? 2 : corps(-5) || seg(-2, 15, 6, 25, 1.3) ? 1 : 0; // sonner
  if (n === 2) return [0, 1, 2].some(i => Math.hypot(u - 9.6, v - 6 - i * 5) < 1.7) ? 2 : corps(-6) || seg(-3, 15, 3, 10, 1.4) || Math.hypot(u - 3.6, v - 9.6) < 2.6 ? 1 : 0;          // frapper, trois fois
  if (n === 3) return lanterne(7, 24) || [0, 1].some(i => Math.hypot(u - 5.4 - i * 4.4, v - 8) < 1.7) ? 2 : corps(-5) || seg(-2, 15, 7, 31, 1.3) ? 1 : 0;                         // lever, deux fois
  const d = Math.hypot((u - 7.4) / 6, (v - 3) / 11); return d < 1 && d > .7 && v > 2 ? 1 : lanterne(7.4, 3) ? 2 : corps(-5, 2) || seg(-1, 14, 7, 14.6, 1.4) ? 1 : 0;                // voiler
}
const FRISE = { z0: 50, z1: 92 }, PLACES = [-.98, -.47, 0, .47, .98];

/** L'image. `ax, ay` : le milieu du bord avant de la lèvre, au sol. */
function peindre(): Frame {
  const R = MASSE.r + 8, w = R * 2 + 1, h = MASSE.h + 8, s = vide(w, h), ax = R, ay = h - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = ay - y, u = x - ax, r = z < MASSE.levre ? 0 : galbe(z) + (z < 40 ? 0 : .7 * Math.sin(z * .3)); if (z < MASSE.levre || z > MASSE.dome || Math.abs(u) > r) continue;
    const q = u / r, a = Math.asin(Math.max(-1, Math.min(1, q))), arc = a * r, pente = (galbe(z - 2) - galbe(z + 2)) / 4;
    // patine : de longues coulures, des plaques, et un peu de métal nu là où la pluie a couru
    const coule = nuage(arc * .13, z * .016, 3), plaque = nuage(arc * .045 + 7, z * .05, 11); let t = .30 + (coule - .5) * .42 + (plaque - .5) * .34 + Math.max(-.1, Math.min(.14, pente * .2)) - .12 * q * q, m = BRONZE, nx = q * .9, nz = Math.max(-.2, Math.min(.7, pente * .6));
    const filet = [22, 27, 47, 95, 100, 158, 172].some(f => Math.abs(z - f) < 1.1), gorge = [24.5, 97.5, 156].some(f => Math.abs(z - f) < 1.4);
    if (filet) { m = OR; t = .42 + (coule - .5) * .5; nz = .5; } if (gorge) { t -= .22; nz = -.3; }
    if (z < 19) { m = OR; t = .30 + (plaque - .5) * .5 - (z < 17 ? .14 : 0); nz = -.2; }
    if (z >= FRISE.z0 && z < FRISE.z1) {
      t -= .13; let i = 0, best = 9; PLACES.forEach((p, k) => { const e = Math.abs(a - p); if (e < best) { best = e; i = k; } }); const du = (a - PLACES[i]!) * r, dv = z - FRISE.z0 - 4, g = geste(i, du, dv), haut = geste(i, du, dv + 1.2), gauche = geste(i, du - 1.2, dv);
      if (g) { m = g === 2 ? OR : BRONZE; t = (g === 2 ? .58 : .62) + (haut ? 0 : .16) - (gauche ? 0 : -.08) + (coule - .5) * .2; nz = haut ? .05 : .6; nx += gauche ? 0 : -.3; } else if (geste(i, du - 1, dv + 1)) t -= .16;
      if (best > .235 && best < .262) { t = .5; m = OR; }
    }
    for (const [rv, rz] of [[-.5, 132], [.18, 126], [.74, 140], [-.9, 118]] as const) if (Math.hypot((a - rv) * r, z - rz) < 2.2) { t += .2; nz = .5; } // rivets d'anciennes réparations
    const fente = Math.abs(arc - 34 - 5 * Math.sin(z * .12) - (z - 104) * .12) < .8 && z > 104 && z < 150; if (fente) t = 0;
    met(s, x, y, ton(m, t, x, y), nx, nz, z);
  }
  // sous la lèvre : le noir et l'essieu ; les roues sont à part (`imageRoue`)
  for (let z = 0; z < MASSE.levre; z++) for (let u = -90; u <= 90; u++) {
    const essieu = z > 9 && z < 14 && Math.abs(u) < 84, c: RGB | null = essieu ? ton(BOIS, .3 + .3 * bruit(u * .1, z, 2) + (z === 13 ? .25 : 0), u + 200, z) : Math.abs(u) < 86 ? [8, 5, 14] : null; if (c) met(s, ax + u, ay - z, c, 0, .1, z);
  }
  // les anses : trois boucles, et le noeud des chaînes
  for (let z = MASSE.dome - 2; z <= MASSE.h; z++) for (let u = -18; u <= 18; u++) { const b = [-9, 9].some(c => { const d = Math.hypot((u - c) / 1, (z - 212) / 1.15); return d < 8.4 && d > 4; }) || (Math.hypot(u, (z - 215) / 1.2) < 9.4 && Math.hypot(u, (z - 215) / 1.2) > 4.6); if (b) met(s, ax + u, ay - z, ton(BRONZE, .34 + .3 * bruit(u * .4, z * .4, 8), u + 40, z), u / 20, .3, z); }
  // le fil de feu : le soleil est derrière
  const plein = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && s.albedo.data[(y * w + x) * 4 + 3]! > 0, bords: [number, number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!plein(x, y) || ay - y < 18) continue; const haut = !plein(x, y - 1), cote = !plein(x - 1, y) || !plein(x + 1, y), pres = !plein(x - 2, y) || !plein(x + 2, y) || !plein(x, y - 2); if (haut || cote || pres) bords.push([x, y, haut || cote ? 1 : .42]); }
  for (const [x, y, k] of bords) { const i = (y * w + x) * 4; if (k === 1) s.albedo.data.set([255, 196, 104], i); else { const d = s.albedo.data; d[i] = d[i]! * .4 + 120; d[i + 1] = d[i + 1]! * .5 + 52; d[i + 2] = d[i + 2]! * .7 + 12; } s.mat.data[i] = k === 1 ? 175 : 60; }
  return { surface: s, ax, ay };
}
let image: Frame | null = null;
export const imageMasse = (): Frame => (image ??= peindre());

// ───────────────────────── LES ROUES ─────────────────────────
/** Quatre roues de fer : où elles sont sous elle, leur rayon, la hauteur de leur moyeu ; la lèvre en cache le haut. */
export const ROUES = { u: [-66, -26, 26, 66], r: 9.6, z: 9.5 } as const;
const CRANS_ROUE = 60, roues: Frame[] = [];
/** Une roue qui a tourné de `a` rad vers l'est. Six rayons et, comme sur une locomotive, un contrepoids entre deux d'entre eux : c'est lui qu'on voit tourner. */
export function imageRoue(a: number): Frame {
  const k = ((Math.round(a / (Math.PI * 2) * CRANS_ROUE) % CRANS_ROUE) + CRANS_ROUE) % CRANS_ROUE; if (roues[k]) return roues[k]!;
  const R = Math.ceil(ROUES.r), s = vide(R * 2 + 1, MASSE.levre), th = k / CRANS_ROUE * Math.PI * 2; for (let z = 0; z < MASSE.levre; z++) for (let u = -R; u <= R; u++) {
    const v = z - ROUES.z, d = Math.hypot(u, v); if (d >= ROUES.r) continue; const an = Math.atan2(v, u) + th, rayon = Math.abs(Math.sin(an * 3)) * d < 1.05, poids = d > 4.2 && Math.cos(an - Math.PI / 6) > .84;
    const c = d > 7.4 ? ton(FER, d > 8.6 ? .75 : .5, u + 200, z) : d < 2.4 ? FER[4]! : poids ? ton(FER, d > 6.6 ? .55 : .8, u + 200, z) : rayon ? FER[3]! : ton(FER, .06, u + 200, z); met(s, R + u, MASSE.levre - 1 - z, c, d > 7.4 ? u / 14 : 0, .1, z);
  }
  return (roues[k] = { surface: s, ax: R, ay: MASSE.levre - 1 });
}
