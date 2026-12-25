/** Pinceaux de l'autre côté : un mur éclairé de face, ses fenêtres, son toit. Les couleurs sont celles des épisodes 1 et 2, pour qu'on dise « c'est la bleue », « c'est la rouge ». */
import { nord } from '../../src/levels/murs.room';
import type { Pan } from '../../src/levels/murs.room';
import { RAMPS, hex, ramp } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { Deco, R2, clamp01, fbm, noise, rng, smooth } from './seuil.brushes';
import type { Tone } from './seuil.brushes';

export { Deco, R2, RAMPS, clamp01, fbm, hex, noise, ramp, rng, smooth };
export type { Mat, Rng, Tone };
const ecran = (c: string | Mat['ramp'], dither = .35): Mat => ({ ramp: typeof c === 'string' ? ramp(c) : c, dither, screen: 1 });
export const M = {
  chaux: ecran('3a2c48 6a4c62 9a7276 c8a08c e6c8a6 fae8c8'), moellon: ecran('241a36 443250 6c5068 947280 b8988e dcc0a4'), taille: ecran('2a1c36 4c3450 78566a a07a7a c69e88 eccaa4'), brique: ecran(RAMPS.brique, .4),
  bleu: ecran('2c2848 4a4468 706688 9c8ca0 c4b0b4 e4d0c4'), orange: ecran('40263c 74404c a46258 cc8c6c e8b88c f8dcb0'), olive: ecran('34283c 5c485a 887070 b09884 d0bc9c ecdcb8'), rose: ecran('2a1a34 4e2e4a 7c4a5c a86c6c d09a84 f0cca4'), ocre: ecran('2a1a30 503040 80504c b07a5c d8aa78 f4d8a0'),
  rempart: ecran('201a36 3c3254 625474 8a7a90 b4a4a4 dcccb8'),
  bbleu: ecran('101628 1e2c4c 344c70 58749a 8ca4b8 c0ccc4', .3), brouge: ecran('1c0c1c 401a2a 702c38 a0483e cc7850 ecb07c', .3), bbrun: ecran('1e1228 3c2440 64384c 905850 bc845c dcb47c', .3), bvert: ecran('101c2c 1c3440 305450 507c5c 84a470 b8cc98', .3), chene: ecran(R2.chene),
  pierre: { ramp: ramp('1e1630 3c2c4a 66506a 8e7484 b89c94 e4ccac'), dither: .3 } as Mat, pave: { ramp: ramp('1c1630 382c4a 5c4a62 84707c ac968e d8c2a6'), dither: .4 } as Mat, noir: { ramp: ramp('04030a 08060f 0c0918 120d20 1a1329 251a34'), dither: .3 } as Mat,
  tuile: { ramp: ramp('23142e 44243e 6e3a4c 98525a c07a6c e4ac8c'), dither: .4 } as Mat, mousse: { ramp: RAMPS.mousse, dither: .3 } as Mat, fer: { ramp: R2.fer, dither: .3 } as Mat, poutre: { ramp: R2.poutre, dither: .4 } as Mat, bois: { ramp: R2.chene, dither: .4 } as Mat, paille: { ramp: R2.paille } as Mat,
  eau: { ramp: ramp('06081a 0c1430 16264a 28466a 4c7890 90b8bc'), dither: .5, wet: 1 } as Mat, lin: { ramp: R2.lin, dither: .3 } as Mat, corde: { ramp: ramp('2a1c28 50383a 80604c b08c62 dcbc84'), dither: .2 } as Mat, terre: { ramp: RAMPS.terre, dither: .3 } as Mat,
} as const;
export const BOIS = { bleu: M.bbleu, rouge: M.brouge, brun: M.bbrun, vert: M.bvert } as const;

/** Pierre appareillée : rangs réguliers, joints creux, arêtes qui prennent la lumière. */
export function appareil(x: number, z: number, sd: number, o: { h?: number; l?: number; t?: number } = {}): Tone {
  const h = o.h ?? 10, l = o.l ?? 26, r = Math.floor(z / h), dec = noise(r, 3, sd) * l, u = ((x + dec) % l + l) % l, q = Math.floor((x + dec) / l), dz = z % h, j = dz === 0 || u < 1, use = noise(x * .3, z * .3, sd) > .8;
  return { t: j ? .17 : (o.t ?? .5) + (noise(r * 3.1, q, sd + 1) - .5) * .22 + (fbm(x * .16, z * .18, sd) - .5) * .3 + (dz === h - 1 ? .12 : dz === 1 ? -.06 : 0) + (use && (dz === 1 || u < 2) ? -.16 : 0), nx: u < 2 ? -.4 : u >= l - 1 ? .4 : 0, nz: dz === h - 1 ? .5 : dz === 1 ? -.3 : 0 };
}
/** Un mur de maison : chaîne d'angle, soubassement, crépi tombé par plaques. `haut` : où il s'arrête. */
export function crepi(d: Deco, p: Pan, m: Mat, sd: number, o: { socle?: number; haut?: (x: number) => number; nu?: number } = {}) {
  const socle = o.socle ?? 14, haut = o.haut ?? (() => p.h);
  d.face(p.n, p.x0, p.x1, 0, p.h + 14, m, (x, z) => {
    if (z > haut(x)) return null; const b = Math.min(x - p.x0, p.x1 - 1 - x), r = Math.floor(z / 9), q = 7 + (r & 1) * 5;
    if (b < q) { const j = z % 9 === 0 || b === q - 1; return { m: M.taille, t: (j ? .22 : .56 + noise(r, sd, 3) * .16 + (fbm(x * .2, z * .2, sd) - .5) * .3) + (z % 9 === 8 ? .1 : 0), nx: x === p.x0 ? -.7 : x === p.x1 - 1 ? .7 : 0 }; }
    if (z < socle) return { m: M.taille, t: .44 + (fbm(x * .16, z * .3, sd + 2) - .5) * .4 + (z === socle - 1 ? .26 : 0) - ((x + Math.floor(z / 7) * 11) % 29 === 0 || z % 7 === 0 ? .2 : 0), nz: z === socle - 1 ? .7 : 0 };
    const c = (X: number, Z: number) => fbm(X * .042, Z * .05, sd + 3) + smooth(44, 12, Z) * .07 > .69 - (o.nu ?? 0);
    if (c(x, z)) { const a = appareil(x, z, sd + 5, { h: 7, l: 17, t: .46 }); return { ...a, m: M.moellon, t: a.t - (c(x, z + 1) ? 0 : .14) }; }
    return { t: .62 + (fbm(x * .02, z * .026, sd) - .5) * .42 + (fbm(x * .25, z * .32, sd + 1, 2) - .5) * .12 + (c(x + 1, z - 1) ? .14 : 0) - smooth(14, 0, haut(x) - z) * .16, nx: (fbm((x - 1) * .09, z * .09, 4) - fbm((x + 1) * .09, z * .09, 4)) * 1.5 };
  });
  d.contact(p.x0, p.x1, p.n, 7, .5);
}
/** Traînées de pluie et lézardes : mille ans, et personne pour repeindre. */
export function vieux(d: Deco, p: Pan, R: Rng, n = 10) {
  for (let i = 0; i < n; i++) { const x = R.int(p.x0 + 6, p.x1 - 8), z = R.int(p.h >> 1, p.h - 6), l = R.int(14, 50); for (let k = 0; k < l; k++) for (let j = 0; j < 3; j++) if (R.chance(.7 * (1 - k / l))) d.shade(x + j + Math.round(noise(k * .1, i, 5) * 3), p.n - z + k, .86); }
  for (let i = 0; i < Math.max(1, n >> 3); i++) d.crack(R.int(p.x0 + 14, p.x1 - 14), p.n - p.h + R.int(4, 20), R.int(24, 60), R.pick([-.3, .3]), R);
}
/** Toit de tuiles, avancé de quelques pixels vers nous. */
export function toit(d: Deco, p: Pan, sd: number, o: { rangs?: number; mousse?: number; deb?: number } = {}) {
  const n = o.rangs ?? 4, h = n * 6, D = o.deb ?? 5, Y = p.n + 6;
  for (let i = p.x0 + 2; i < p.x1 - 4; i += 13) d.box(i, i + 4, p.n, Y, p.h - 6, p.h - 1, M.poutre, { t: .42, seed: i });
  for (let x = p.x0 - D; x < p.x1 + D; x++) for (let j = -2; j < h; j++) { if (j < 0) { d.put(x, Y - p.h - j, M.poutre, .3, 0, 0, p.h + j); continue; } const r = Math.floor(j / 6), q = (x + r * 3) % 7, dz = j % 6, casse = noise(Math.floor((x + r * 3) / 7), r, sd) > .93; d.put(x, Y - p.h - j, casse ? M.noir : fbm(x * .05, j * .14, sd + 9) > .72 - (o.mousse ?? 0) ? M.mousse : M.tuile, .5 - j * .006 + (noise(Math.floor((x + r * 3) / 7), r, sd) - .5) * .3 - (dz === 5 ? .2 : 0) + (dz === 0 ? .14 : 0) - (q === 0 ? .18 : q === 3 ? .08 : 0), (q - 3) * .14, .7, p.h + j); }
  for (let x = p.x0 - D; x < p.x1 + D; x++) d.put(x, Y - p.h - h, M.tuile, .74 - (x % 9 === 0 ? .3 : 0), 0, .8, p.h + h);
  for (let x = p.x0; x < p.x1; x++) for (let k = 0; k < 9; k++) d.shade(x, p.n - p.h + 7 + k, .5 + k * .055);
}
/** Corniche et créneaux bas. */
export function creneaux(d: Deco, p: Pan, sd: number, m: Mat = M.taille) {
  d.box(p.x0 - 3, p.x1 + 3, p.n, p.n + 4, p.h - 4, p.h + 1, m, { t: .6, seed: sd }); for (let x = p.x0; x < p.x1; x += 14) for (let i = 0; i < 9; i++) for (let z = 0; z < 9; z++) if (x + i < p.x1) d.put(x + i, p.n + 1 - p.h - 1 - z, m, .56 + (z === 8 ? .26 : 0) - (i === 8 ? .2 : 0) + (noise((x + i) * .3, z * .3, sd) - .5) * .2, i === 0 ? -.4 : 0, z === 8 ? .8 : 0, p.h + 1 + z);
}
/** Volets fermés : deux battants de planches, pentures, encadrement clair. */
export function volets(d: Deco, x0: number, x1: number, z0: number, z1: number, n: number, m: Mat) {
  d.face(n, x0 - 3, x1 + 3, z0 - 3, z1 + 3, M.taille, (x, z) => { const dans = x >= x0 && x < x1 && z >= z0 && z < z1; if (!dans) return { t: .66 - ((z - z0 + 60) % 9 === 0 ? .2 : 0) + (z === z0 - 1 || z === z1 + 2 ? .16 : 0) - (z === z0 - 3 ? .3 : 0), nz: z === z0 - 1 ? .7 : 0 };
    const w = (x1 - x0) / 2, u = (x - x0) % w, lame = Math.floor(u) % 4 === 0, pent = Math.abs(z - z0 - 5) < 1 || Math.abs(z1 - 6 - z) < 1, mi = Math.abs(x - x0 - w + .5) < 1; return { m: pent && !mi ? M.fer : m, t: mi ? .1 : (lame ? .34 : .58) + (fbm(x * .3, z * .08, x0) - .5) * .28 - (z > z1 - 3 ? .24 : 0) + (pent ? .06 : 0) }; });
  for (let x = x0 - 2; x < x1 + 3; x++) for (let k = 0; k < 3; k++) d.shade(x, n - z0 + 3 + k, .7 + k * .1);
}
/** Un contrefort : ce qui avance vers la lampe et referme la nuit derrière elle. */
export function contrefort(d: Deco, x0: number, x1: number, dy: number, h: number, sd: number) {
  const n = nord(x0), Y = n + dy;
  for (let e = 0; e < 3; e++) { const z0 = e === 0 ? 0 : h * (.42 + e * .22), z1 = e === 2 ? h : h * (.64 + e * .22), y = Y - e * 4; d.face(y, x0 + e, x1 - e, Math.round(z0), Math.round(z1), M.taille, (x, z) => { const a = appareil(x, z, sd, { h: 11, l: 15, t: .56 }), g = x === x0 + e || x === x1 - 1 - e; return { ...a, t: a.t + (x === x0 + e ? .12 : g ? -.14 : 0), nx: x < x0 + e + 2 ? -.6 : x > x1 - 3 - e ? .6 : a.nx ?? 0 }; }); for (let y1 = y - 5; y1 <= y; y1++) for (let x = x0 + e; x < x1 - e; x++) d.put(x, y1 - Math.round(z1), M.taille, .84 - (x > x1 - 3 - e ? .2 : 0), 0, .95, Math.round(z1)); }
  d.contact(x0 - 4, x1 + 4, Y, 5, .4);
}
/** Le chemin : pavés jointoyés, marches usées, puis le rebord et le noir. */
export function chemin(d: Deco, x0: number, x1: number, bas: (x: number) => number, volee: (x: number) => number | null, R: Rng) {
  const cw = 15, ch = 8, pts = new Map<string, readonly [number, number, number]>(), at = (i: number, j: number) => { const k = `${i},${j}`; let p = pts.get(k); if (!p) { const s = i * 71 + j * 977; p = [(i + (j & 1) * .5 + .12 + noise(s, 1, 3) * .76) * cw, (j + .18 + noise(s, 2, 4) * .64) * ch, noise(s, 3, 5)]; pts.set(k, p); } return p; };
  for (let x = x0; x < x1; x++) {
    const n = nord(x), s = bas(x), v = volee(x);
    for (let y = n; y < s; y++) {
      const q = y - n; if (v !== null) { const u = v, t = .6 + (fbm(x * .16, y * .16, 6) - .5) * .3; d.put(x, y, M.pierre, u === 0 ? .2 : u === 1 ? t + .24 : t - (((q + (x >> 4) * 5) % 17) === 0 ? .26 : 0), 0, .95, 0); continue; }
      const ci = Math.floor(x / cw), cj = Math.floor(q / ch); let a = 1e9, b = 1e9, p0 = at(ci, cj), p1 = p0; for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = at(i, j), e = Math.hypot(p[0] - x, (p[1] - q) * 1.75) + (noise(x * .3, y * .3, 3) - .5) * 1.4; if (e < a) { b = a; p1 = p0; a = e; p0 = p; } else if (e < b) { b = e; p1 = p; } }
      const e = b - a; let t = .5 + (p0[2] - .5) * .26 + (fbm(x * .12, y * .2, 8) - .5) * .3; if (e < 1.5) t = .15; else if (e < 3) t += p1[1] < p0[1] ? .16 : -.1; d.put(x, y, M.pave, t - fbm(x * .02, y * .05, 21) * .12, 0, .95, 0);
    }
    for (let y = s - 4; y < d.h; y++) { const q = y - s + 4; d.put(x, y, q < 5 ? M.pierre : M.noir, q === 0 ? .86 : q < 5 ? .44 - (q === 4 ? .24 : 0) - (x % 23 === 0 ? .2 : 0) : .32 - q * .012 - (q % 11 === 0 || (x + (Math.floor(q / 11) & 1) * 13) % 26 === 0 ? .14 : 0), 0, q === 0 ? .9 : 0, 0); }
  }
  for (let i = 0; i < (x1 - x0) / 13; i++) { const x = R.int(x0, x1 - 1), n = nord(x); if (volee(x) !== null) continue; d.tuft(x, R.chance(.7) ? n + R.int(1, 4) : bas(x) - R.int(6, 9), R, R.int(1, 3), R.int(2, 5), M.paille); }
}
