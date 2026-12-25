/**
 * LES TÊTES penchées sur la margelle : les seuls visages humains du jeu. `npx tsx tools/rooms/rond.tetes.ts` écrit public/art/rooms/rond.tetes.png
 * Chacun est sculpté en volume (crâne, mâchoire, nez, orbites, cheveux), tourné comme il se penche, puis cuit en pixels à sa taille et dans son sens : aucune image n'est tournée en jeu.
 * Repère d'une tête : x vers sa gauche (droite de l'image), y vers le sommet du crâne, z vers nous ; du menton au sommet = 1.
 * Canaux : R = clarté de nuit, G = clarté du matin, B = couleur (rampe de rond.toile.ts) × 8, A = plein.
 */
import { existsSync } from 'node:fs';
import { loadPng, noise, rng, savePng } from '../paint/kit';
import type { Pixels } from '../../src/core/types';
import { CASE, MAINS, TETES, estTete, sens, type Main, type Tete } from '../../src/levels/rond.tetes';
import { R } from '../../src/levels/rond.toile';

type V = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ell = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => { const k = Math.hypot(x / rx, y / ry, z / rz), g = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return g < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / g; };
const cap = (x: number, y: number, z: number, a: V, b: V, ra: number, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h, z - a[2] - dz * h) - ra - (rb - ra) * h; };
const uni = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const sub = (a: number, b: number, k: number) => -uni(-a, b, k);

const enum Q { peau, cheveu, poil, oeil, drap, levre }
interface Touche { d: number; q: Q }

/** Le volume d'une tête au point p (repère de la tête). */
function forme(t: Tete, x: number, y: number, z: number, o: Touche): void {
  const X = Math.abs(x), w = t.large, j = t.machoire, vieux = t.age, maigre = t.creux;
  // crâne et masque
  let d = ell(x, y - .15, z + .09, .34 * w, .355 * t.crane, .41);
  d = uni(d, ell(x, y + .02, z - .06, .285 * w, .27, .27), .1);                                          // haut des joues
  d = uni(d, ell(x, y + .2, z - .05, .215 * j, .27, .235), .1);                                           // bas du visage
  d = uni(d, ell(X - .105 * j, y + .33, z + .0, .1 * j, .08, .15), .12);                                  // angles de la mâchoire
  d = uni(d, ell(x, y + .425 * t.menton, z - .2, .075 * (.6 + .4 * j), .055, .065), .1);                    // menton
  d = uni(d, ell(X - .195 * w, y + .05, z - .205, .062, .045, .055), .1);                                 // pommettes
  if (maigre > 0) d = sub(d, ell(X - .215 * j, y + .2, z - .22, .07, .11, .075 * maigre + .004), .09);       // joues creuses
  d = uni(d, cap(X, y, z, [.05, .112, .3], [.2 * w, .1, .225], .03 * t.arcade, .02), .06);                  // arcades
  const ox = .135 * t.ecart, oy = .032; d = sub(d, ell(X - ox, y - oy, z - .345, .085, .058 + .012 * vieux, .07 * t.orbite), .05); // orbites
  if (vieux > .4) d = sub(d, cap(X, y, z, [.075, -.12, .335], [.12, -.25, .28], .006, .01), .025);             // plis de la bouche
  // nez
  const nz = .385 + .05 * t.nez, by = -.11 * t.nezLong; d = uni(d, cap(x - t.nezTord * smooth(.1, -.02, y) * .03, y, z, [0, .085, .305], [0, by, nz], .024, .04 * t.nezLarge), .035); d = uni(d, ell(X - .04 * t.nezLarge, y - by + .004, z - nz + .055, .028 * t.nezLarge, .024, .035), .02);
  // bouche
  const my = -.232, mw = .1 * t.bouche, sm = t.sourire * .5 * X * X / .1; d = uni(d, ell(x, y - my, z - .235, .12, .075, .065), .08); if (t.levre > 0) d = uni(d, cap(X, y, z, [0, my + .018 + sm, .305], [mw * .8, my + .005 + sm, .27], .014 * t.levre, .005), .014), d = uni(d, cap(X, y, z, [0, my - .03 + sm, .3], [mw * .7, my - .02 + sm, .27], .018 * t.levre, .005), .016);
  d = sub(d, cap(X, y, z, [0, my + sm * .2 - t.ouvre * .012, .325], [mw, my + sm, .285], .009 + .022 * t.ouvre, .005), .012);
  d = uni(d, ell(X - .335 * w, y - .0, z + .07, .035 + .03 * t.oreilles, .095, .06), .03);              // oreilles
  d = uni(d, cap(x, y, z, [0, -.28, -.12], [0, -.95, -.3], .15 * (.6 + .4 * j) * (.6 + .4 * t.epaules), .18), .08);                   // cou
  let q = Q.peau;
  // yeux : le globe, puis la paupière qui descend
  const ouvert = t.clos ? 0 : t.oeil, g = ell(X - ox, y - oy, z - .215, .056, .052, .058), ph = oy + .034 - .05 * (1 - ouvert), pp = g - .009; if (pp < d && (y > ph || y < oy - .022 - .012 * ouvert)) d = uni(d, pp, .01); if (g < d) { d = g; q = Q.oeil; }
  // cheveux
  const c = cheveux(t, x, y, z); if (c < d) { d = c; q = Q.cheveu; } const b = barbe(t, x, y, z); if (b < d) { d = b; q = Q.poil; }
  // l'habit : une robe lourde, col ouvert
  const e = Math.min(cap(X, y, z, [.12, -.78, -.2], [.56 * t.epaules, -.98, -.34], .17, .16), Math.max(ell(x, y + .82, z + .16, .3, .13, .27), -ell(x, y + .7, z + .1, .2, .16, .24))); if (e < d) { d = e; q = Q.drap; }
  o.d = d; o.q = q;
}
const X_ = Math.abs;
/** Cheveux collés par la sueur : minces sur le crâne, en mèches au bord. */
function cheveux(t: Tete, x: number, y: number, z: number): number {
  const w = t.large, a = Math.atan2(x, z + .09), n = noise(a * 5 + 9 * t.graine, y * 1.5, t.graine) - .5, m = Math.sin(a * 17 + t.graine * 3 + y * 3) * .5 + .5, e = t.epais, coque = ell(x, y - .157, z + .095, (.342 + .026 * e) * w, (.358 + .028 * e) * t.crane, .412 + .026 * e) + n * .016 - m * .007;
  const front = (bord: number) => { const devant = smooth(-.12, .22, z); return bord * devant + (-.12 - .1 * t.longs) * (1 - devant); }; let d = 9;
  switch (t.coupe) {
    case 'nu': return 9;
    case 'ras': d = Math.max(coque + .012 * e, front(.27 + .05 * n) - y); break;
    case 'colle': d = Math.max(coque, front(.27 - .15 * m * smooth(-.25, .3, n) - .04 * Math.cos(a * 3 + t.graine)) - y); break;                               // frange en mèches
    case 'recul': d = Math.max(coque, front(.34 - .12 * Math.abs(Math.sin(a * 1.5)) + (Math.abs(x) < .07 ? -.06 : .05)) - y); break;                // golfes
    case 'couronne': d = Math.max(coque, y - .17 - .05 * n, (z > .1 ? 1 : -.2) + z * .5 - .05); break;                                          // chauve, la couronne reste
    case 'raie': d = Math.max(coque - .008, front(.29 - .19 * smooth(-.05, .3, x * t.cote) - .03 * m) - y); break;
    case 'boucles': d = coque - .03 + .035 * noise(x * 13 + 3, y * 13 + z * 9, t.graine); d = Math.max(d, front(.23 + .06 * n) - y); break;
    case 'noue': d = Math.min(Math.max(coque + .006, front(.31) - y), ell(x + .05 * t.cote, y - .5 * t.crane, z + .22, .13, .11, .12)); break;
  }
  if (t.longs > 0) { d = Math.min(d, Math.max(ell(X_(x) - .285 * w, y - .02 + .1 * t.longs, z + .05, .075, .27 + .1 * t.longs, .2), -.02 - z * .2 - (.36 - X_(x)))); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const bas = -.12 - .42 * t.longs + .14 * noise(k * 3.3 + s, 1.5, t.graine); d = uni(d, cap(x, y, z, [s * (.29 - .012 * k) * w, .14, .03 - .09 * k], [s * (.285 + .03 * Math.sin(k * 2 + t.graine + s)) * w, bas, .08 - .1 * k], .05 + .012 * e, .014), .04); } }
  if (t.meche) { const s = t.cote; d = Math.min(d, cap(x, y, z, [s * .12, .33, .27], [s * (.02 + .1 * t.meche), .12, .37], .03, .009), cap(x, y, z, [s * -.02, .35, .28], [s * -.06, .17, .37], .024, .007)); }
  return d;
}
function barbe(t: Tete, x: number, y: number, z: number): number {
  if (t.barbe <= 0 && t.moustache <= 0) return 9; const X = Math.abs(x), n = noise(x * 14, y * 9 + z * 5, t.graine + 5) - .5; let d = 9;
  if (t.barbe > 0) { const l = t.barbe; d = Math.min(ell(x, y + .3 + .07 * l, z - .1, .26 * t.machoire + .02 * l, .16 + .12 * l, .245 + .03 * l), ell(X - .235 * t.machoire, y + .14, z - .04, .05, .19, .15)) + n * .045; d = Math.max(d, -(ell(x, y + .235, z - .36, .085 * t.bouche + .02, .036, .1)), y + .13 + (z - .1) * .35 - .06 * smooth(.12, .25, X)); }
  if (t.moustache > 0) d = Math.min(d, cap(X, y, z, [.012, -.168, .36], [.115, -.225 - .05 * t.moustache, .3], .024 + .012 * t.moustache, .012) + n * .015);
  return d;
}

interface Pose { u: V; v: V; n: V }
/** Tête tournée : roulis dans l'image, puis lacet et tangage. Rend les axes de l'image dans le repère de la tête. */
function axes(rot: number, lacet: number, tangage: number): Pose {
  const cy = Math.cos(lacet), sy = Math.sin(lacet), cp = Math.cos(tangage), sp = Math.sin(tangage), cr = Math.cos(rot), sr = Math.sin(rot);
  const f = (a: V): V => { const [x0, y0, z0] = a, x1 = x0 * cr + y0 * sr, y1 = -x0 * sr + y0 * cr; const y2 = y1 * cp - z0 * sp, z2 = y1 * sp + z0 * cp; return [x1 * cy - z2 * sy, y2, x1 * sy + z2 * cy]; };
  return { u: f([1, 0, 0]), v: f([0, 1, 0]), n: f([0, 0, 1]) };
}
const TEINTE: Record<Tete['teint'], number> = { clair: R.peau, rose: R.rose, hale: R.hale, brun: R.brun }, POIL: Record<Tete['poil'], number> = { noir: R.encre, brun: R.cuir, gris: R.gris, roux: R.roux, blond: R.or };

/**
 * Cuit une tête. `ech` = px par hauteur de tête. La lumière de nuit vient du ciel ouvert, au centre du rond, donc du sommet du crâne et un peu de face ;
 * celle du matin vient de l'horizon, d'un seul côté de l'image.
 */
export function cuire(t: Tete, ech: number, S: number, cote: number): Pixels {
  const im: Pixels = { w: cote, h: cote, data: new Uint8ClampedArray(cote * cote * 4) }, P = axes(t.rot, t.lacet, t.tangage), o: Touche = { d: 0, q: Q.peau }, c = cote / 2, D = (p: V) => { forme(t, p[0], p[1], p[2], o); return o.d; };
  const monde = (a: V): V => [P.u[0] * a[0] + P.v[0] * a[1] + P.n[0] * a[2], P.u[1] * a[0] + P.v[1] * a[1] + P.n[1] * a[2], P.u[2] * a[0] + P.v[2] * a[1] + P.n[2] * a[2]];
  const haut = norm([Math.sin(t.rot) * -.8 + .3, Math.cos(t.rot) * .8 + .2, .86]), L1 = norm(monde(haut)), L2 = norm(monde([-.5, .62, .52])), L3 = norm(monde([.8, .5, -.45])), dos = norm(monde([-Math.sin(t.rot), Math.cos(t.rot), -.55]));
  const E = .004;
  for (let y = 0; y < cote; y++) for (let x = 0; x < cote; x++) {
    const n = [0, 0, 0, 0, 0, 0], a = [0, 0, 0, 0, 0, 0], b = [0, 0, 0, 0, 0, 0];
    for (let s = 0; s < S * S; s++) {
      const U = (x + ((s % S) + .5) / S - c) / ech, W = -(y + (Math.floor(s / S) + .5) / S - c) / ech; let z = .95, p: V = [0, 0, 0], ok = false;
      for (let k = 0; k < 46 && z > -1; k++) { p = [P.u[0] * U + P.v[0] * W + P.n[0] * z, P.u[1] * U + P.v[1] * W + P.n[1] * z, P.u[2] * U + P.v[2] * W + P.n[2] * z]; const d = D(p); if (d < .004) { ok = true; break; } z -= Math.max(.004, d * .8); }
      if (!ok) continue; const q = o.q, d0 = o.d; const N = norm([D([p[0] + E, p[1], p[2]]) - d0, D([p[0], p[1] + E, p[2]]) - d0, D([p[0], p[1], p[2] + E]) - d0]);
      // creux : ce qui l'entoure de près lui cache le ciel
      let ao = 0; for (const h of [.04, .1, .18]) ao += Math.max(0, h - D([p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h])) / h; ao = clamp(1 - ao * .42, .1);
      let om = 1; { let r = .03; for (let k = 0; k < 14 && r < .6; k++) { const d = D([p[0] + L1[0] * r + N[0] * .01, p[1] + L1[1] * r + N[1] * .01, p[2] + L1[2] * r + N[2] * .01]); om = Math.min(om, 9 * d / r); r += Math.max(.02, d); } om = clamp(om, .28); }
      const k1 = Math.max(0, dot(N, L1)), liser = Math.max(0, dot(N, dos)) ** 2 * smooth(.62, .1, N[0] * P.n[0] + N[1] * P.n[1] + N[2] * P.n[2]);
      let al = 1; if (q === Q.peau) al = peau(t, p, N); else if (q === Q.cheveu) al = .32 + .34 * smooth(.35, .8, noise(Math.atan2(p[0], p[2] + .1) * 9, p[1] * 1.6, t.graine)) + .22 * Math.max(0, dot(N, norm([L1[0] + P.n[0], L1[1] + P.n[1], L1[2] + P.n[2]]))) ** 10; else if (q === Q.poil) al = .34 + .36 * noise(p[0] * 20, p[1] * 6, t.graine); else if (q === Q.drap) al = .6;
      n[q]!++; a[q]! += al * (ao * .22 + k1 * om * .84) + liser * .42; b[q]! += al * (ao * .34 + Math.max(0, dot(N, L2)) * .36 + Math.max(0, dot(N, L3)) * .7) + liser * .2;
    }
    const tot = n.reduce((u, v) => u + v, 0); if (tot < S * S * .5) continue; let m = 0; for (let q = 1; q < 6; q++) if (n[q]! > n[m]!) m = q; const k = (y * cote + x) * 4, rampe = m === Q.peau ? TEINTE[t.teint] : m === Q.oeil ? R.sclere : m === Q.drap ? R.drap : POIL[m === Q.poil ? t.poil : t.poil];
    im.data[k] = Math.round(clamp(a[m]! / n[m]!) * 63) * 4; im.data[k + 1] = Math.round(clamp(b[m]! / n[m]!) * 63) * 4; im.data[k + 2] = rampe * 8; im.data[k + 3] = 255;
  }
  yeux(im, t, P, ech, c); return im;
}
/** La peau n'est pas unie : joues, paupières lasses, poils qui repoussent, et la marque rouge du bronze sur le front. */
function peau(t: Tete, p: V, N: V): number {
  const [x, y, z] = p, X = Math.abs(x); let a = .92 + (noise(x * 9 + 3, y * 9, t.graine) - .5) * .12; void N;
  if (z > .05) { const s = X - .135 * t.ecart; a -= .34 * t.cernes * Math.exp(-((s / .07) ** 2) - (((y + .045) / .03) ** 2)); const sb = .118 + t.sourcil * .02 - (X - .14) ** 2 * 1.6; if (X > .045 && X < .235 * t.large && Math.abs(y - sb) < .013 + .013 * t.arcade) a *= .62 - .28 * Math.min(1, t.arcade); a -= .13 * t.age * smooth(.2, .8, Math.sin(y * 88 + 5 * x * x)) * smooth(.16, .19, y) * smooth(.33, .29, y) * smooth(.26, .16, X); if (X < .1 * t.bouche) { a *= 1 - .3 * t.levre * smooth(.045, .02, Math.abs(y + .25)); if (Math.abs(y + .243) < .012) a *= .5; } }
  if (t.rase > 0 && y < -.09 && z > -.1) a -= .2 * t.rase * smooth(-.09, -.2, y); if (Math.abs(y - .275 - .02 * Math.sin(x * 9)) < .012 && z > 0 && t.marque) a *= .72; return a;
}
/** Le regard se pose au pixel : un iris sombre et le blanc à côté, ou juste une paupière close. */
function yeux(im: Pixels, t: Tete, P: Pose, ech: number, c: number) {
  if (ech > 60) return; const put = (X: number, Y: number, r: number, v: number, w: number) => { if (X < 0 || Y < 0 || X >= im.w || Y >= im.h) return; const k = (Y * im.w + X) * 4; if (!im.data[k + 3]) return; im.data[k] = Math.round(clamp(v) * 63) * 4; im.data[k + 1] = Math.round(clamp(w) * 63) * 4; im.data[k + 2] = r * 8; };
  const l = Math.hypot(P.u[0], P.v[0]) || 1, ux = P.u[0] / l, uy = -P.v[0] / l, peau_ = TEINTE[t.teint]; // sens des yeux dans l'image
  for (const s of [-1, 1]) {
    const e: V = [s * .135 * t.ecart, .026, .275]; if (dot(e, P.n) < .1) continue; const x = c + dot(e, P.u) * ech, y = c - dot(e, P.v) * ech, X = Math.floor(x), Y = Math.floor(y), at = (k: number): [number, number] => [Math.floor(x + ux * k), Math.floor(y + uy * k)];
    if (t.clos) { for (const k of [-1, 0, 1]) put(...at(k), peau_, k ? .3 : .24, k ? .42 : .36); continue; }
    for (const k of t.regard === 0 ? [-1, 1] : [-t.regard]) if (t.oeil > .55 || k * s > 0) put(...at(k), R.sclere, (k > 0 ? .2 : .06) + .42 * t.oeil, .5 + .3 * t.oeil + (k < 0 ? .1 : 0)); put(X, Y, R.iris, .12, .2);
    // de grands yeux d'enfant : deux pixels de haut, et le ciel dedans
    if (t.grands) { const w = -uy, h = ux; for (const k of [-1, 0, 1]) put(Math.floor(x + ux * k - w), Math.floor(y + uy * k - h), k ? R.sclere : R.iris, k ? .34 : .5, k ? .6 : .7); }
  }
}

/** Quatre bouts de doigts passés par-dessus l'arête, qui pendent contre la pierre ; le reste de la main est de l'autre côté. */
function mainAuBord(m: Main): Pixels {
  const im: Pixels = { w: CASE, h: CASE, data: new Uint8ClampedArray(CASE * CASE * 4) }, S = 5, rot = sens(m), c = CASE / 2, R_ = rng(m.graine), l = [.78, 1, .94, .7].map(v => v * R_.range(.88, 1.1)), ec = R_.range(2.2, 2.6); if (R_.range(0, 1) > .5) l.reverse();
  for (let y = 0; y < CASE; y++) for (let x = 0; x < CASE; x++) {
    let n = 0, t = 0; for (let s = 0; s < S * S; s++) {
      const X = x + ((s % S) + .5) / S - c, Y = y + (Math.floor(s / S) + .5) / S - c, u = X * Math.cos(rot) + Y * Math.sin(rot), v = Y * Math.cos(rot) - X * Math.sin(rot); // v vers nous, le long de la paroi
      for (let f = 0; f < 4; f++) { const long = 5.6 * l[f]!, dx = u - (f - 1.5) * (ec + .04 * v), dv = Math.max(0, v - long, -.6 - v); if (Math.hypot(dx, dv) < 1.02) { n++; t += .78 - .5 * smooth(-1, long + 1, v) + .16 * smooth(1, 0, Math.abs(v - long * .5)) - Math.abs(dx) * .24; break; } }
    }
    if (n < S * S * .5) continue; const k = (y * CASE + x) * 4; im.data[k] = Math.round(clamp(t / n) * 63) * 4; im.data[k + 1] = Math.round(clamp(t / n * 1.1) * 63) * 4; im.data[k + 2] = TEINTE[m.teint] * 8; im.data[k + 3] = 255;
  }
  return im;
}

if (process.argv[1]?.endsWith('rond.tetes.ts')) {
  // `rond.tetes.ts 0-9` : quelques têtes seulement, recollées dans la planche existante (la machine est partagée, on cuit par morceaux)
  const [, , plage = '0-99', out = 'public/art/rooms/rond.tetes.png'] = process.argv, [i0, i1] = plage.split('-').map(Number) as [number, number];
  {
    const n = TETES.length + MAINS.length, col = 8, w = CASE * col, h = CASE * Math.ceil(n / col), vieux = existsSync(out) ? loadPng(out) : null, im: Pixels = vieux && vieux.w === w && vieux.h === h ? vieux : { w, h, data: new Uint8ClampedArray(w * h * 4) };
    [...TETES, ...MAINS].forEach((t, i) => { if (i < i0 || i > i1) return; const q = estTete(t) ? cuire({ ...t, rot: sens(t) }, t.px, 4, CASE) : mainAuBord(t); for (let y = 0; y < CASE; y++) for (let x = 0; x < CASE; x++) for (let b = 0; b < 4; b++) im.data[((Math.floor(i / col) * CASE + y) * im.w + (i % col) * CASE + x) * 4 + b] = q.data[(y * CASE + x) * 4 + b]!; }); savePng(im, out);
  }
}
