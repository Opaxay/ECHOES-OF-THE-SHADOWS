/**
 * LE ROND, le conduit du puits vu d'en dessous. `npx tsx tools/rooms/rond.ts <bas|haut|treuil|treuilh> [0-15]`, puis `rond.ts relier`, écrivent public/art/rooms/rond.{bas,haut,treuil,treuilh,vide}.png
 * Le mur est sculpté une fois, déroulé (angle × hauteur), avec sa lumière et ses ombres portées ; chaque image du souffle le regarde d'un oeil un peu déplacé.
 * Canaux : R = clarté sous le jour d'en haut, G = humidité, B = matière × 16. Les couleurs viennent du compositeur (src/levels/rond.toile.ts).
 */
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fbm, loadPng, noise, rng, savePng } from '../paint/kit';
import type { Pixels } from '../../src/core/types';
import { CENTRE, MATIERE as M, PAS, VUES, souffle, type Vue } from '../../src/levels/rond.room';

const TAU = Math.PI * 2, NT = 2048, NZ = 1408, Z0 = .14, Z1 = 1.012, DZ = (Z1 - Z0) / NZ;
/** hauteur du puits en rayons : donne leur pente aux reliefs */
const HAUT = 6;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const row = (z: number) => (z - Z0) / DZ;

/** Le mur déroulé. `d` = avancée vers l'axe (en rayons), `t` = clarté propre 0..1, `m` = matière, `w` = eau. */
class Mur {
  readonly d = new Float32Array(NT * NZ); readonly t = new Float32Array(NT * NZ).fill(.5); readonly m = new Uint8Array(NT * NZ).fill(M.pierre); readonly w = new Float32Array(NT * NZ); readonly lum = new Float32Array(NT * NZ);
  at(i: number, j: number) { return j * NT + ((i % NT) + NT) % NT; }
  /** parcourt un rectangle (angle en tours, hauteur) ; u, v = 0..1 dedans */
  zone(a0: number, a1: number, z0: number, z1: number, f: (k: number, u: number, v: number, i: number, j: number) => void) {
    const i0 = Math.round(a0 * NT), i1 = Math.round(a1 * NT), j0 = Math.max(0, Math.round(row(z0))), j1 = Math.min(NZ, Math.round(row(z1)));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) f(this.at(i, j), (i + .5 - i0) / (i1 - i0), (j + .5 - j0) / (j1 - j0), i, j);
  }
}
/** Bruit qui se referme sur lui-même autour du puits. */
const tour = (i: number, j: number, fa: number, fz: number, s: number, o = 3) => { const a = i / NT * TAU, q = fa / TAU; return fbm(Math.cos(a) * q * TAU * .5 + 40 + s, Math.sin(a) * q * TAU * .5 + (Z0 + j * DZ) * fz + 40, s, o); };

/** Anneaux de pierre taillée qui ceinturent le puits : hauteur basse, épaisseur, avancée, nombre de claveaux. */
const CEINTURES = [[.182, .02, .1, 26], [.262, .02, .085, 30], [.375, .022, .1, 28], [.525, .022, .085, 32], [.7, .024, .09, 30], [.862, .022, .07, 34], [.972, .028, .115, 30]] as const;

function sculpter(): Mur {
  const p = new Mur(), R = rng(7291);
  // ── assises : de grosses pierres, jamais deux pareilles ──
  let z = Z0; const assise = .0315;
  for (let r = 0; z < Z1; r++) {
    const h = assise * R.range(.82, 1.22), n = R.int(19, 24); let a = R(); const fin = a + 1;
    while (a < fin - .008) {
      let w = R.range(.65, 1.45) / n; if (fin - a - w < .4 / n) w = fin - a; const seed = R.int(0, 9999), out = R.range(-.014, .02), ton = R.range(-.1, .12), manque = R.chance(.016), use = R.range(0, 1), pli = R.range(-.012, .012);
      p.zone(a, a + w, z, z + h, (k, u, v, i, j) => {
        const eu = Math.min(u, 1 - u) * w * TAU, ev = Math.min(v, 1 - v) * h * HAUT, coin = Math.hypot(Math.max(0, .035 - eu), Math.max(0, .035 - ev)), e = Math.min(eu, ev) + (noise(i * .03, j * .04, seed) - .5) * .007 - (coin > .029 ? .01 : 0);
        if (manque) { const f = smooth(0, .02, e); p.d[k] = -.16 * f; p.t[k] = .3; p.m[k] = f > .5 ? M.trou : M.pierre; return; }
        const bord = smooth(.004, .02, e), g = noise(i * .05 + seed, j * .07, seed) * .6 + noise(i * .17, j * .2, seed + 9) * .4, eclat = noise(i * .02, j * .03, seed + 3) > .82 ? .01 : 0;
        p.d[k] = -.04 + bord * (.04 + out + pli * (u - .5) * 2) + (g - .5) * .004 - eclat * bord; p.t[k] = bord < .5 ? .14 : .58 + ton + (g - .5) * .11 - (use > .85 ? .08 : 0);
      });
      a += w;
    }
    z += h;
  }
  // ── ceintures ──
  for (const [b, h, av, n] of CEINTURES) { let a = R(); const fin = a + 1; for (let q = 0; q < n; q++) {
    const w = q === n - 1 ? fin - a : R.range(.85, 1.15) / n, seed = R.int(0, 999), casse = b > .95 ? q === 7 : R.chance(.07), ton = R.range(-.08, .08), out = R.range(-.012, .012);
    p.zone(a, a + w, b, b + h, (k, u, v, i, j) => {
      const eu = Math.min(u, 1 - u) * w * TAU, g = noise(i * .04, j * .05, seed), mord = casse ? smooth(.25, .75, noise(i * .02, 3, seed) + v * .3 - .1) : 1, joint = smooth(.002, .014, eu + (g - .5) * .01), arete = 1 - smooth(.8, 1, v) * .25 - smooth(.16, 0, v) * .12;
      p.d[k] = Math.max(p.d[k]!, (av + out) * arete * mord * (.72 + .28 * joint)); p.t[k] = joint < .5 ? .16 : .66 + ton + (g - .5) * .16 + (tour(i, j, 40, 90, 5) - .5) * .14; p.m[k] = M.pierre; });
    a += w;
  } }
  echelle(p); moignons(p); fer(p); eau(p); mousse(p);
  return p;
}
/** L'échelle du puits : elle monte jusqu'en haut, et il lui manque le bas. */
function echelle(p: Mur) {
  const a = .985, demi = .021, bas = .235, R = rng(41);
  for (const s of [-1, 1]) p.zone(a + s * demi - .0042, a + s * demi + .0042, bas + (s > 0 ? .012 : 0), .985, (k, u, _v, i, j) => { p.d[k] = .125 - Math.abs(u - .5) * .05; p.t[k] = .46 + (noise(i * .3, j * .02, 8) - .5) * .4 - Math.abs(u - .5) * .3; p.m[k] = M.bois; p.w[k] = 0; });
  for (let z = bas + .02, n = 0; z < .97; z += .0225, n++) { if (n === 3 || n === 11) continue; const pli = R.range(-.004, .004), casse = n === 6; p.zone(a - demi, a + demi, z - .001, z + .0052, (k, u, v, i) => { if (casse && u > .55 + noise(i * .4, 2, 3) * .15) return; if (Math.abs(v - .5 + pli * (u - .5) * 80) > .42) return; p.d[k] = Math.max(p.d[k]!, .118); p.t[k] = .6 - Math.abs(v - .4) * .4 + (noise(i * .1, n, 9) - .5) * .25; p.m[k] = M.bois; }); }
}
/** Les solives du plancher de travail, cassées au ras du mur. */
function moignons(p: Mur) {
  for (const [a, z, w, l] of [[.305, .83, .013, .2], [.372, .83, .012, .11], [.71, .6, .013, .24], [.775, .6, .012, .15], [.13, .45, .012, .19]] as const) p.zone(a - w, a + w, z, z + .015, (k, u, v, i, j) => { const e = Math.min(u, 1 - u); if (e < .06) { p.t[k]! *= .5; return; } p.d[k] = l * (.88 + .12 * noise(i * .15, 1, 7)) - (v < .15 ? .02 : 0); p.t[k] = .42 + (noise(i * .4, j * .03, 6) - .5) * .4; p.m[k] = M.bois; });
}
/** Anneaux de fer scellés, d'où pendaient des chaînes. */
function fer(p: Mur) { for (const [a, z] of [[.205, .33], [.56, .43], [.47, .66], [.86, .77]] as const) { p.zone(a - .006, a + .006, z + .004, z + .012, k => { p.d[k] = .07; p.t[k] = .6; p.m[k] = M.fer; }); p.zone(a - .011, a + .011, z - .018, z + .008, (k, u, v) => { const r = Math.hypot((u - .5) * 2, (v - .5) * 2); if (r < 1 && r > .62) { p.d[k] = .055; p.t[k] = .55 + (v > .5 ? .2 : 0); p.m[k] = M.fer; } }); } }
/** L'eau descend toujours aux mêmes endroits : elle noircit la pierre, et brille. */
function eau(p: Mur) {
  const R = rng(88); for (let n = 0; n < 30; n++) {
    let a = R(); const haut = R.pick([.99, .97, .86, .7, .52, .37]) - R.range(0, .02), long = R.range(.12, .55), l = R.range(.0025, .009), f = R.range(.5, 1);
    for (let j = Math.round(row(haut)); j > Math.max(0, row(haut - long)); j--) { const q = (row(haut) - j) * DZ / long; a += (noise(j * .02, n, 71) - .5) * .00016; const w = l * (1 - q * .6) * (.7 + .6 * noise(j * .012, n, 72)); for (let i = Math.round((a - w) * NT); i <= (a + w) * NT; i++) { const k = p.at(i, j), e = 1 - Math.abs(i / NT - a) / w; if (p.m[k] === M.bois) continue; p.w[k] = Math.max(p.w[k]!, clamp(e * 2.2) * f * (1 - q * q)); p.t[k]! -= .07 * clamp(e * 2) * (1 - q); } }
  }
}
/** Mousse sous les coulures, fougères au bord des ceintures. */
function mousse(p: Mur) {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NT; i++) { const k = p.at(i, j); if (p.m[k] !== M.pierre) continue; const v = tour(i, j, 9, 15, 12, 3) + (tour(i, j, 60, 110, 13, 2) - .5) * .07 + p.w[k]! * .06 + (p.d[k]! > .05 ? .03 : 0); if (v > .655) { p.m[k] = M.mousse; p.d[k]! += .012; p.t[k] = .34 + (noise(i * .16, j * .2, 14) - .5) * .3 + (v - .655) * 1.2; } }
  const R = rng(19); for (let n = 0; n < 40; n++) { const c = R.pick(CEINTURES), a = R(), l = R.range(.012, .05), w = R.range(.0015, .004), ph = R.range(-1, 1); for (let b = 0; b < R.int(2, 5); b++) { const da = R.range(-.012, .012); for (let s = 0; s < 1; s += .02) { const A = a + da * s + ph * .006 * s * s, Z = c[0] - l * s * (1 - .3 * s); p.zone(A - w * (1 - s), A + w * (1 - s), Z - .0012, Z + .0012, k => { if (p.m[k] === M.bois) return; p.d[k] = Math.max(p.d[k]!, c[2] * (1 - s * .5)); p.t[k] = .3 + .34 * (1 - s) + .1 * ((b % 2) - .5); p.m[k] = M.mousse; }); } } }
}

/** Lumière d'un ciel rond, tout en haut : elle rase le mur. Ombres portées des avancées, creux, dessous noirs. */
function eclairer(p: Mur) {
  const hor = [0, 0, 0], pente = [.16, .34, .75], ombre = new Float32Array(NT * NZ);
  for (let i = 0; i < NT; i++) { hor.fill(-9); for (let j = NZ - 1; j >= 0; j--) { const k = p.at(i, j), d = p.d[k]!; let v = 0; for (let q = 0; q < 3; q++) { hor[q] = hor[q]! - pente[q]! * DZ * HAUT; v += hor[q]! > d + .004 ? 0 : 1; hor[q] = Math.max(hor[q]!, d); } ombre[k] = v / 3; } }
  const da = TAU / NT, dz = DZ * HAUT;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NT; i++) {
    const k = p.at(i, j), gz = (p.d[p.at(i, Math.min(NZ - 1, j + 2))]! - p.d[p.at(i, Math.max(0, j - 2))]!) / (4 * dz), ga = (p.d[p.at(i + 2, j)]! - p.d[p.at(i - 2, j)]!) / (4 * da), L = Math.hypot(gz, ga, 1);
    // la normale regarde l'axe ; le jour vient d'en haut, un peu de l'axe. Les flancs tournés vers le bas ne reçoivent rien.
    const n = clamp((.5 - gz * .86) / L), cote = 1 - .25 * Math.min(1, Math.abs(ga) / L); let creux = 0; for (const [x, y] of [[9, 0], [-9, 0], [0, 7], [0, -7]] as const) creux += Math.max(0, p.d[p.at(i + x, clamp(j + y, 0, NZ - 1))]! - p.d[k]!); // creux serrés : joints et trous
    p.lum[k] = clamp(p.t[k]! * (p.m[k] === M.trou ? .12 : (.2 + 1.35 * n * (.3 + .7 * ombre[k]!)) * cote / (1 + creux * 6)));
  }
}

interface Lu { t: number; w: number; m: number }
/** Avancée la plus forte par case de 32 × 16 : un rayon saute d'un coup les cases où rien ne peut l'arrêter. */
const CI = 32, CJ = 16, GI = NT / CI, GJ = NZ / CJ;
function cases(p: Mur): Float32Array { const g = new Float32Array(GI * GJ).fill(-9); for (let j = 0; j < NZ; j++) for (let i = 0; i < NT; i++) { const q = Math.floor(j / CJ) * GI + (i >> 5), d = p.d[j * NT + i]!; if (d > g[q]!) g[q] = d; } return g; }
/** Regarde le mur depuis l'oeil : un rayon, la première pierre rencontrée. */
function regarder(p: Mur, g: Float32Array, v: Vue, o: { ex: number; ey: number; h: number }, X: number, Y: number, l: Lu): void {
  const kx = (X - CENTRE.x) / v.r - o.ex, ky = (Y - CENTRE.y) / v.r - o.ey, r = Math.hypot(kx, ky); l.m = 0; l.t = l.w = 0;
  let z = Math.max(Z0 - o.h, .62 / (r + 1e-6)); const case_ = DZ * CJ;
  for (let n = 0; n < 900; n++) {
    const Z = z + o.h; if (Z >= Z1) return; const x = o.ex + z * kx, y = o.ey + z * ky, q = Math.hypot(x, y); let a = Math.atan2(y, x) / TAU; if (a < 0) a++;
    const i = Math.min(NT - 1, Math.floor(a * NT)), j = Math.floor((Z - Z0) / DZ); if (j < 0) { z += DZ; continue; }
    if (q + case_ * r * 1.1 < 1 - g[(j >> 4) * GI + (i >> 5)]!) { z += case_ * (1 - (j % CJ) / CJ) + 1e-5; continue; }
    const k = j * NT + i, f = q - (1 - p.d[k]!); if (f >= 0) {
      // entré par-dessous : on voit la sous-face, dans son ombre
      const dessous = f > .014; l.m = p.m[k]!; l.w = dessous ? 0 : p.w[k]!; l.t = dessous ? .06 + p.t[k]! * .14 : p.lum[k]!; return;
    }
    z += Math.max(DZ * .5, Math.min(DZ * 2, -f / r * .5));
  }
}

const SOUS = 3;
export function conduit(p: Mur, v: Vue, i: number): Pixels {
  const g = cases(p), im: Pixels = { w: 480, h: 270, data: new Uint8ClampedArray(480 * 270 * 4) }, o = souffle(v, i), l: Lu = { t: 0, w: 0, m: 0 };
  for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) {
    let t = 0, w = 0, n = 0; const c = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let q = 0; q < SOUS * SOUS; q++) { regarder(p, g, v, o, x + ((q % SOUS) + .5) / SOUS, y + (Math.floor(q / SOUS) + .5) / SOUS, l); c[l.m]!++; if (l.m) { t += l.t; w += l.w; n++; } }
    let m = 0; for (let q = 1; q < 8; q++) if (c[q]! > c[m]!) m = q; const k = (y * 480 + x) * 4;
    im.data[k] = m ? Math.round(t / n * 63) * 4 : 0; im.data[k + 1] = m ? Math.round(w / n * 15) * 16 : 0; im.data[k + 2] = m * 16; im.data[k + 3] = 255;
  }
  return im;
}

/**
 * Ce qui reste du treuil : la poutre en travers, la roue restée prise dessus, un bout de corde. Leur ombre est déjà au sol du premier lieu
 * (tools/rooms/puits.ts, `sunMask`) : mêmes proportions ici, vues d'en dessous, donc le nord en bas.
 */
export function treuil(v: Vue, i: number): Pixels {
  const im: Pixels = { w: 480, h: 270, data: new Uint8ClampedArray(480 * 270 * 4) }, o = souffle(v, i), S = 5;
  const sur = (X: number, Y: number, h: number) => { const z = h - o.h; return [o.ex + z * ((X - CENTRE.x) / v.r - o.ex), o.ey + z * ((Y - CENTRE.y) / v.r - o.ey)] as const; };
  const pose = (x: number, y: number, t: number) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= 480 || y >= 270) return; const k = (y * 480 + x) * 4; im.data[k] = Math.round(clamp(t) * 63) * 4; im.data[k + 2] = M.treuil * 16; im.data[k + 3] = 255; };
  const R = v.r * 1.35; for (let y = Math.floor(CENTRE.y - R); y <= CENTRE.y + R; y++) for (let x = Math.floor(CENTRE.x - R); x <= CENTRE.x + R; x++) {
    let roue = 0, poutre = 0, clair = 0; for (let q = 0; q < S * S; q++) {
      const X = x + ((q % S) + .5) / S, Y = y + (Math.floor(q / S) + .5) / S, [a, b] = sur(X, Y, .955), wx = a + .1, wy = b + .15, r = Math.hypot(wx, wy), an = Math.atan2(-wy, wx);
      if (Math.abs(r - .42) < .034 || (r < .42 && Math.abs(Math.sin(an * 3 + .5)) * r / 3 < .0145) || r < .075) roue++;
      const [c, d] = sur(X, Y, .925), e = d * .97 + c * .16 - .42; if (Math.abs(e) < .072 && Math.hypot(c, d) < 1.02) { poutre++; if (e < -.045) clair++; }
    }
    const n = S * S * .5; if (poutre >= n) pose(x, y, .16 + (clair > n * .6 ? .2 : 0) + (noise(x * .3, y * 1.5, 4) - .5) * .12); else if (roue >= n) pose(x, y, .12 + (noise(x * .4, y * .4, 6) - .5) * .1);
  }
  // la corde : elle pend droit vers nous, donc elle fuit le centre ; son bout est effiloché
  for (let z = .94; z > .4; z -= .0008) { const f = Math.sin(z * 9 + 1) * .012, X = CENTRE.x + v.r * ((-.17 + f - o.ex) / (z - o.h) + o.ex), Y = CENTRE.y + v.r * ((.36 + f * .5 - o.ey) / (z - o.h) + o.ey), w = v.r * .013 / z, brin = z < .425; for (let q = -w; q <= w; q += .5) { if (brin && noise(q * 3, z * 90, 2) > .5) continue; pose(X + q, Y, .3 + (Math.sin(z * 420 + q) > 0 ? .16 : 0) - (q > w * .4 ? .14 : 0)); } }
  return im;
}
export { sculpter, eclairer, Mur };

/** Les images du souffle, l'une sous l'autre. 32 clartés suffisent, la trame fait le reste ; ce qui est caché par le vide est mis à zéro pour que le fichier reste léger. */
function relier(quoi: string, dossier: string) {
  const l = Array.from({ length: PAS }, (_, i) => loadPng(`${dossier}${quoi}.${i}.png`)), { w, h } = l[0]!, im: Pixels = { w, h: h * PAS, data: new Uint8ClampedArray(w * h * PAS * 4) };
  l.forEach((q, i) => { for (let k = 0; k < w * h * 4; k += 4) { const o = i * w * h * 4 + k, m = q.data[k + 2]!; im.data[o + 3] = quoi.startsWith('treuil') ? q.data[k + 3]! : 255; if (!im.data[o + 3] || (!quoi.startsWith('treuil') && !(m >> 4))) continue; im.data[o] = Math.min(252, Math.round(q.data[k]! / 8) * 8); im.data[o + 1] = q.data[k + 1]! >= 48 ? q.data[k + 1]! & 0xe0 : 0; im.data[o + 2] = m; } });
  savePng(im, `public/art/rooms/rond.${quoi}.png`);
}
if (process.argv[1]?.endsWith('rond.ts')) {
  // `rond.ts bas 0-3` : quelques images seulement, dans un dossier de travail ; `rond.ts relier` assemble tout et peint le décor vide. La machine est partagée, on cuit par morceaux.
  const [, , quoi = 'bas', plage = `0-${PAS - 1}`, out = `${tmpdir()}/rond/`] = process.argv, dossier = quoi === 'relier' ? process.argv[3] ?? `${tmpdir()}/rond/` : out, [i0, i1] = plage.split('-').map(Number) as [number, number]; mkdirSync(dossier, { recursive: true });
  if (quoi === 'relier') { for (const q of ['bas', 'haut', 'treuil', 'treuilh']) relier(q, dossier); savePng({ w: 480, h: 270, data: new Uint8ClampedArray(480 * 270 * 4) }, 'public/art/rooms/rond.vide.png'); }
  else if (quoi.startsWith('treuil')) for (let i = i0; i <= i1; i++) savePng(treuil(quoi === 'treuil' ? VUES.bas : VUES.haut, i), `${dossier}${quoi}.${i}.png`);
  else { const p = sculpter(); eclairer(p); for (let i = i0; i <= i1; i++) savePng(conduit(p, VUES[quoi as Vue['id']], i), `${dossier}${quoi}.${i}.png`); }
}
