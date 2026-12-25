/**
 * LA GRANDE CLOCHE vue d'en dessous, à chaque moment de sa route (route(), rond.room.ts). C'est celle de la plaine : même galbe, même frise, mêmes dorures, reprises de son image.
 * `npx tsx tools/rooms/rond.cloche.ts` écrit public/art/rooms/rond.cloche.png (de loin) et rond.clocheh.png (de près, la nuit).
 * Canaux : R = fil de lumière sur les bords, G = clarté propre, B = matière × 16 (AIRAIN), A = plein.
 */
import { imageMasse } from '../../src/levels/attelage.masse';
import { galbe } from '../../src/levels/attelage.room';
import { AVANCEES, axeVu, CLOCHE, type Place3, RECUL, retrait, route, VUES } from '../../src/levels/rond.room';
import type { Pixels } from '../../src/core/types';
import { savePng } from '../paint/kit';

type V = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** 1 le bronze, 2 ce qui est doré, 3 le dedans, 4 le battant */
const Q = { airain: 1, dore: 2, dedans: 3, battant: 4 };

// ───── la forme : unités de l'image de la plaine, 100 = rayon de la lèvre, h = 0 à la lèvre ─────
const BAS = 15, H = [0, 5, 12, 25, 45, 75, 110, 135, 153, 167, 178, 185, 188], P = H.map(h => [galbe(h + BAS), h] as const);
/** distance au galbe, dans le demi-plan (rayon, hauteur) */
function paroi(r: number, h: number): number {
  let m = 1e9, w = 7; for (let i = 1; i < P.length; i++) { const a = P[i - 1]!, b = P[i]!, dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((r - a[0]) * dx + (h - a[1]) * dy) / (dx * dx + dy * dy)), d = Math.hypot(r - a[0] - dx * t, h - a[1] - dy * t); if (d < m) { m = d; w = i < 3 ? 5.5 : 4; } }
  return Math.min(m - w, Math.max(r - 26, Math.abs(h - 180) - 5));
}
const tore = (x: number, y: number, z: number, R: number, r: number, e = 1.2) => Math.hypot(Math.hypot(x, y / e) - R, z) - r;
const cap = (p: V, a: V, b: V, ra: number, rb: number) => { const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q: V = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = clamp(dot(q, d) / dot(d, d)); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - ra - (rb - ra) * t; };

/** Image de la plaine -> matière et ton, à l'angle `a` autour de l'axe et à la hauteur `h`. */
const MASSE = imageMasse();
function peau(a: number, h: number): { q: number; t: number } {
  // elle n'est peinte que d'un côté : on répète ses cinq figures tout autour
  const T = 2.45, u = ((a + T / 2) % T + T) % T - T / 2, z = h + BAS, r = galbe(z), x = Math.round(MASSE.ax + Math.sin(u) * r), y = Math.round(MASSE.ay - z), im = MASSE.surface.albedo, k = (clamp(y, 0, im.h - 1) * im.w + clamp(x, 0, im.w - 1)) * 4, R = im.data[k]!, G = im.data[k + 1]!, B = im.data[k + 2]!;
  return { q: R > G * 1.12 && R > 60 ? Q.dore : Q.airain, t: clamp((.3 * R + .59 * G + .11 * B) / 175) };
}

/** `r` : px d'un rayon de margelle ; l'image est centrée sur l'axe du puits, ou sur la lèvre si `suit`. */
function rendre(o3: Place3, r: number, cote: number, S: number, suit = false): Pixels {
  const im: Pixels = { w: cote, h: cote, data: new Uint8ClampedArray(cote * cote * 4) }, { d, tau } = o3, cx = Math.cos(CLOCHE.cap), cy = Math.sin(CLOCHE.cap), U = 100, F = RECUL * U, c = cote / 2, ou = suit ? axeVu(o3, 0) : { x: 0, y: 0 };
  // repère de la cloche : A son axe (de la lèvre aux anses), X vers nous (le côté qu'on voit), Y en travers
  const A: V = [cx * Math.sin(tau), cy * Math.sin(tau), Math.cos(tau)], X: V = tau < .02 ? [cx, cy, 0] : norm([cx * Math.cos(tau), cy * Math.cos(tau), -Math.sin(tau)]), Y: V = [A[1] * X[2] - A[2] * X[1], A[2] * X[0] - A[0] * X[2], A[0] * X[1] - A[1] * X[0]], C: V = [-cx * d * U, -cy * d * U, Math.sin(tau) * U];
  // le battant pend tout droit, tant que la paroi ne l'arrête pas
  const lim = Math.min(tau, .36), pivot: V = [0, 0, 176], bout: V = [Math.sin(lim) * 150, 0, 176 - Math.cos(lim) * 150];
  let mat = 0; const f = (p: V): number => {
    const q: V = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l: V = [dot(q, X), dot(q, Y), dot(q, A)], R = Math.hypot(l[0], l[1]); let m = paroi(R, l[2]); mat = 1;
    for (const an of [.5, 1.55, 2.6]) { const u = l[0] * Math.cos(an) + l[1] * Math.sin(an), v = -l[0] * Math.sin(an) + l[1] * Math.cos(an), e = tore(u, l[2] - 197, v, 11.5, 3.6); if (e < m) { m = e; mat = 5; } }
    const b = Math.min(cap(l, pivot, bout, 3.5, 5), Math.hypot(l[0] - bout[0], l[1] - bout[1], (l[2] - bout[2]) * .85) - 15); if (b < m) { m = b; mat = 4; } return m;
  };
  const CIEL = norm([cx, cy, .55]), PUITS = norm([-cx * .35 + .25, -cy * .35 + .3, -1]);
  for (let y = 0; y < cote; y++) for (let x = 0; x < cote; x++) {
    if (Math.hypot(x + .5 - c, y + .5 - c) > c) continue; const n = [0, 0, 0, 0, 0, 0]; let lum = 0, fil = 0, plein = 0;
    for (let s = 0; s < S * S; s++) {
      const px = (x + ((s % S) + .5) / S - c) / r * U + ou.x * U, py = (y + (Math.floor(s / S) + .5) / S - c) / r * U + ou.y * U, D = norm([px / F, py / F, 1]), o: V = [px, py, 0]; let t = -10, hit = false; const p: V = [0, 0, 0];
      for (let i = 0; i < 90 && t < 420; i++) { for (let j = 0; j < 3; j++) p[j] = o[j]! + D[j]! * t; const q = f(p); if (q < .25) { hit = true; break; } t += q * .95; } if (!hit) continue;
      const m0 = mat, E = .4, g0 = f(p), N = norm([f([p[0] + E, p[1], p[2]]) - g0, f([p[0], p[1] + E, p[2]]) - g0, f([p[0], p[1], p[2] + E]) - g0]), q: V = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l: V = [dot(q, X), dot(q, Y), dot(q, A)], R = Math.hypot(l[0], l[1]), dehors = (N[0] * (X[0] * l[0] + Y[0] * l[1]) + N[1] * (X[1] * l[0] + Y[1] * l[1]) + N[2] * (X[2] * l[0] + Y[2] * l[1])) / (R || 1);
      const clair = clamp(.5 + .5 * dot(N, PUITS)), haut = Math.max(0, dot(N, CIEL)); let M = Q.airain, v: number;
      if (m0 === 4) { M = Q.battant; v = .16 + .6 * clair ** 2 + .3 * haut; }
      else if (m0 === 5) { v = .22 + .4 * clair + .5 * haut; }
      else if (l[2] < 3.5 && dehors < .75) { M = Q.dore; v = .3 + .5 * clair * (R > 97 ? 1 : R < 92 ? .55 : .8); }                                     // la tranche de la lèvre, dorée, avec sa gorge
      else if (dehors < 0 || R < galbe(l[2] + BAS) - 2) { M = Q.dedans; const z = clamp(l[2] / 185); v = (.62 - .5 * z ** .7) * (.55 + .45 * clair) + .16 * haut * (1 - z) + ([16, 40, 78, 120].some(h => Math.abs(l[2] - h) < 2.2) ? .13 : 0); }
      else { const b = peau(Math.atan2(l[1], l[0]), l[2]); M = b.q; v = (.12 + b.t * 1.05) * (.42 + .62 * clair) + .34 * haut; }
      const bord = m0 === 4 ? 0 : (1 - Math.abs(dot(N, D))) ** 2.2 * (M === Q.dedans ? 0 : 1) * smooth(-.35, .35, N[0] * cx + N[1] * cy + .5 * N[2] + .25);
      plein++; n[M]!++; lum += v; fil += bord;
    }
    if (plein < S * S / 2) continue; const i = (y * cote + x) * 4; im.data[i] = clamp(fil / plein) * 255; im.data[i + 1] = clamp(lum / plein) * 255; im.data[i + 2] = n.indexOf(Math.max(...n)) * 16; im.data[i + 3] = 255;
  }
  return boucher(im);
}
/** Un pixel que les rayons ont manqué laisserait voir une pointe de ciel au milieu du bronze : il prend la valeur d'un voisin. */
export function boucher(im: Pixels): Pixels {
  const { w, h, data: d } = im, plein = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3]! > 0, trous: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (plein(x, y)) continue; const v = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(q => plein(q[0]!, q[1]!)); if (v.length >= 3) trous.push([(y * w + x) * 4, (v[0]![1]! * w + v[0]![0]!) * 4]); }
  for (const [i, j] of trous) d.copyWithin(i, j, j + 4);
  return im;
}
if (process.argv[1]?.endsWith('rond.cloche.ts')) {
  const planche = (l: Place3[], cote: number, r: number, S: number, nom: string, suit = false) => { const o: Pixels = { w: cote, h: cote * l.length, data: new Uint8ClampedArray(cote * cote * l.length * 4) }; l.forEach((q, i) => o.data.set(rendre(q, r, cote, S, suit).data, i * cote * cote * 4)); savePng(o, nom); };
  const D = process.env.SORTIE ?? 'public/art/rooms/', S = +(process.env.SOUS ?? 3), quoi = process.argv[2] ?? 'tout';
  if (quoi !== 'haut') planche(AVANCEES.map(route), CLOCHE.cote, VUES.bas.r, S, D + 'rond.cloche.png');
  if (quoi !== 'bas') planche(Array.from({ length: CLOCHE.imagesH }, (_, i) => retrait(i / (CLOCHE.imagesH - 1))), CLOCHE.coteH, VUES.haut.r, S, D + 'rond.clocheh.png', true);
}
