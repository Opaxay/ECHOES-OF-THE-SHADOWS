/**
 * LA COUR AUX FENÊTRES : le peintre. Une ruelle noire, puis un théâtre : trois maisons, un canal à sec, et un seul drap devant tout le soleil.
 *  - lointains déjà éclairés : cour.ciel.ts (vus par la brèche du fond)
 *  - décor éclairé par le moteur : cour.{albedo,geo,mat}.png ; cour.sun.png : R = drap tendu, G = drap tombé
 * Les façades sont à l'ombre : leur relief est peint, le moteur n'y met que l'ambiance, les lampes et le bord de feu.
 * `npx tsx tools/rooms/cour.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { FENETRES, PLAN as P, SOLEIL } from '../../src/levels/cour.room';
import { hex, ramp, savePng, saveSurface } from '../paint/kit';
import type { Mat, Rng } from '../paint/kit';
import { ciel, disque, loin, milieu } from './cour.ciel';
import { Deco, R2, RAMPS, clamp01, fbm, grain, noise, rng, smooth } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
const M = {
  pave: { ramp: ramp('1e172e 3a2c44 5e485a 8a6e70 b89a88 dcc4a4'), dither: .4 } as Mat,
  pierre: { ramp: ramp('241a34 443250 6c526a 9a7c84 c6a898 ecd2b4'), dither: .4 } as Mat,
  // une teinte par maison : terre rose, gris de cendre, brique, chaux
  rose: { ramp: ramp('2a1a34 4e2e4a 7c4a5c a86c6c d09a84 f0cca4'), dither: .35 } as Mat,
  cendre: { ramp: ramp('1e1a34 362e50 564c70 7a6e8a a298a4 ccc2b8'), dither: .35 } as Mat,
  ocre: { ramp: ramp('2a1a30 503040 80504c b07a5c d8aa78 f4d8a0'), dither: .35 } as Mat,
  chaux: { ramp: ramp('38284a 5c4664 866a80 b0929a d4bab0 f0dcc4'), dither: .35 } as Mat,
  bois: { ramp: R2.chene, dither: .4 } as Mat, poutre: { ramp: R2.poutre, dither: .4 } as Mat, gris: { ramp: RAMPS.boisGris, dither: .4 } as Mat,
  tuile: { ramp: ramp('23142e 44243e 6e3a4c 98525a c07a6c e4ac8c'), dither: .4 } as Mat, brique: { ramp: RAMPS.brique, dither: .4 } as Mat,
  fer: { ramp: R2.fer, dither: .3 } as Mat, cuivre: { ramp: R2.cuivre, dither: .3 } as Mat, suie: { ramp: R2.suie, dither: .4 } as Mat, corde: { ramp: ramp('2a1c28 50383a 80604c b08c62 dcbc84'), dither: .2 } as Mat,
  lin: { ramp: R2.lin, dither: .3 } as Mat, grenat: { ramp: R2.grenat, dither: .3 } as Mat, indigo: { ramp: R2.indigo, dither: .3 } as Mat, vert: { ramp: ramp('101c2c 1c3440 305450 507c5c 84a470'), dither: .3 } as Mat,
  vase: { ramp: ramp('0a0818 14102a 211a3a 34284c 4c3c5c 6c5870'), dither: .5 } as Mat, terre: { ramp: RAMPS.terre, dither: .3 } as Mat,
  or: { ramp: ramp('a8481c d87428 f89c3c ffc45c ffe08c fff2c4'), dither: .5, emit: .92, screen: 1 } as Mat,
};
const sc = (m: Mat): Mat => ({ ...m, screen: 1 });
type Trou = (x: number, z: number) => boolean;
const rien: Trou = () => false;

// ───────────────────────── OUTILS DE FAÇADE ─────────────────────────
/** Mur enduit : chaînes d'angle, enduit qui tombe et laisse voir la brique, coulures sous les appuis. */
function mur(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, m: Mat, sd: number, o: { trou?: Trou; chaine?: [boolean, boolean]; lepre?: number; base?: number; pied?: number } = {}) {
  const trou = o.trou ?? rien, [cg, cd] = o.chaine ?? [true, true], base = o.base ?? .5, lepre = o.lepre ?? .68;
  d.face(y, x0, x1, z0, z1, sc(m), (x, z) => {
    if (trou(x, z)) return null; const rang = z / 9 | 0, lg = 7 + (rang & 1) * 4, q = Math.min(cg ? x - x0 : 99, cd ? x1 - 1 - x : 99);
    if (q < lg) { const jt = z % 9 === 0 || q === lg - 1; return { m: sc(M.pierre), t: (jt ? .2 : .5 + noise(rang, sd, 3) * .16 + (fbm(x * .2, z * .2, sd) - .5) * .3) + (z % 9 === 8 ? .12 : 0), nx: x === x1 - 1 ? .7 : x === x0 ? -.7 : 0 }; }
    const l = fbm(x * .045, z * .055, sd + 3), pied = o.pied ?? 0;
    if (z < pied + noise(x * .12, 1, sd) * 8 && z < pied + 6) { const r = z / 6 | 0, j = z % 6 === 0 || (x + (r & 1) * 7) % 14 === 0; return { m: sc(M.pierre), t: j ? .14 : .4 + noise(r, x / 14 | 0, sd) * .2 + (z % 6 === 5 ? .1 : 0) }; }
    if (l > lepre) { const r = z / 5 | 0, j = z % 5 === 0 || (x + (r & 1) * 5) % 10 === 0, bord = l < lepre + .018; return { m: sc(M.brique), t: bord ? .1 : j ? .16 : .44 + noise(r, x / 10 | 0, 3) * .24 + (z % 5 === 4 ? .08 : 0) }; }
    return { t: base + (l > lepre - .012 ? .16 : 0) + (fbm(x * .02, z * .026, sd, 3) - .5) * .46 + (fbm(x * .3, z * .4, sd + 1, 2) - .5) * .07 - smooth(22, 0, z - z0) * .13 - (fbm(x * .3, z * .012, sd + 5, 2) > .7 ? .05 : 0), nx: (fbm((x - 1) * .1, z * .1, 4) - fbm((x + 1) * .1, z * .1, 4)) * 1.4 };
  });
}
/** Fenêtre que le soleil traverse de part en part : on voit la croisée d'en face, et ce que les gens ont laissé sur l'appui. */
function or(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, sd: number, o: { arc?: boolean; volets?: boolean } = {}) {
  const w = x1 - x0, cx = (x0 + x1) / 2 - .5, haut = (x: number) => z1 - (o.arc ? Math.round((1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / (w / 2 + .5)) ** 2))) * w * .3) : 0);
  d.carve(x0 - 4, y - z1 - 6, x1 + 4, y - z0 + 6);
  d.face(y, x0 - 3, x1 + 3, z0 - 1, z1 + 4, sc(M.pierre), (x, z) => (x >= x0 && x < x1 && z <= haut(x) ? null : z > haut(Math.max(x0, Math.min(x1 - 1, x))) + 3 ? null : { t: .62 + (noise(x * .3, z * .3, sd) - .5) * .3 - (z % 9 === 0 ? .2 : 0) + (x === x1 + 2 ? .1 : 0) }));
  d.face(y, x0, x1, z0, z1, M.or, (x, z) => {
    if (z > haut(x)) return null; const u = x - x0, v = (z - z0) / (z1 - z0), ebr = u < 2 ? 2 - u : 0;
    if (ebr || z > haut(x) - 1.5) return { m: { ...sc(M.pierre), emit: .3 }, t: .5 + v * .2 };                             // l'épaisseur du mur, dorée par le dedans
    const loinx = Math.abs(x - cx - 2) < .6, loinz = Math.abs(z - z0 - (z1 - z0) * .58) < .6;
    return { t: .5 + v * .34 - (loinx || loinz ? .2 : 0) - smooth(.35, 0, v) * .16 + (fbm(x * .16, z * .12, sd + 7) - .5) * .24 };
  });
  // appui, lampe éteinte ou pot, volets rabattus au mur
  d.box(x0 - 5, x1 + 5, y, y + 4, z0 - 4, z0 - 1, M.pierre, { t: .6, seed: sd });
  if (o.volets !== false) for (const s of [0, 1]) { const a = s ? x1 + 4 : x0 - 4 - (w >> 1), b = a + (w >> 1); d.face(y + 1, a, b, z0 - 1, z1 + 1, sc(M.vert), (x, z) => ({ t: .5 + grain(z, x, sd + s) * .7 - (x === a || x === b - 1 ? .24 : 0) - ((z - z0) % 4 === 0 ? .26 : (z - z0) % 4 === 3 ? .1 : 0) - (z > z1 || z === z0 ? .2 : 0) })); }
  if (sd % 3 === 0) lampion(d, x1 - 6, y + 3, z0 - 1); else if (sd % 3 === 1) { d.lathe(x0 + 6, y + 3, z0 - 1, [3, 3, 3, 4], M.brique, { t: .5, open: M.terre }); for (let i = 0; i < 7; i++) for (let k = 0; k < 3 + i % 4; k++) d.put(x0 + 3 + i, y + 3 - z0 - 3 - k, M.vert, .3 + k * .1, 0, .3, z0 + 3 + k); }
}
const lampion = (d: Deco, x: number, y: number, z: number) => { d.lathe(x, y, z, [3, 2, 1, 2, 3, 3, 2, 1], M.cuivre, { t: .5, k: .4, open: M.suie }); };
/** Volets clos : la maison dort derrière. */
function volets(d: Deco, y: number, x0: number, x1: number, z0: number, z1: number, sd: number, m: Mat = M.vert) {
  d.face(y + .5, x0 - 3, x1 + 3, z0 - 1, z1 + 4, sc(M.pierre), (x, z) => (x >= x0 && x < x1 && z <= z1 ? null : .56 + (noise(x * .3, z * .3, sd) - .5) * .26));
  d.face(y + .5, x0, x1, z0, z1, sc(m), (x, z) => { const u = x - x0, c = (x1 - x0) >> 1; return .46 + grain(z, x, sd) * .7 - (u === c || u === 0 || x === x1 - 1 ? .3 : 0) - ((z - z0) % 4 === 0 ? .24 : (z - z0) % 4 === 3 ? -.08 : 0) - (z === z1 ? .24 : 0); });
  d.box(x0 - 4, x1 + 4, y, y + 3, z0 - 4, z0 - 1, M.pierre, { t: .56, seed: sd });
}
function porte(d: Deco, y: number, x0: number, x1: number, z1: number, sd: number, m: Mat = M.bois) {
  const cx = (x0 + x1) / 2 - .5, r = (x1 - x0) / 2, haut = (x: number) => z1 - Math.max(0, Math.abs(x - cx) - r * .45) * .55;
  d.carve(x0 - 6, y - z1 - 8, x1 + 6, y);
  d.face(y, x0 - 6, x1 + 6, 0, z1 + 7, sc(M.pierre), (x, z) => { const q = Math.max(x0, Math.min(x1 - 1, x)); if (x >= x0 && x < x1 && z <= haut(x)) return null; if (z > haut(q) + 6) return null; return .56 + (fbm(x * .2, z * .2, sd) - .5) * .34 - ((z > z1 - 4 ? (x - x0 + 60) % 8 : z % 10) === 0 ? .3 : 0) + (z % 10 === 9 ? .08 : 0); });
  d.face(y, x0, x1, 0, z1, sc(m), (x, z) => { if (z > haut(x)) return null; const u = x - x0, pl = u % 7; return .44 + grain(z, x, sd + (u / 7 | 0)) - (pl === 0 ? .26 : pl === 1 ? -.08 : 0) - (z > haut(x) - 3 || u < 2 ? .34 : 0) - ((z === 11 || z === z1 - 16) && pl === 3 ? -.3 : 0) - (z < 5 ? .12 : 0); });
  for (const z of [12, z1 - 15]) for (let x = x0 + 2; x < x1 - 6; x++) d.put(x, y - z, sc(M.fer), .34 - (x > x1 - 9 ? .1 : 0), 0, 0, z);
  d.box(x0 - 7, x1 + 7, y, y + 6, 0, 3, M.pierre, { t: .56, seed: sd });
}
/** Toit de tuiles canal qui remonte vers le fond ; `pan` rogne les bords en croupe. */
function toit(d: Deco, x0: number, x1: number, y: number, z: number, rangs: number, sd: number, o: { g?: number; dr?: number } = {}) {
  d.box(x0 - 2, x1 + (o.dr !== undefined ? 4 : 0), y - 2, y + 6, z - 5, z, M.poutre, { t: .36, seed: sd });
  for (let x = x0 + 4; x < x1; x += 13) d.box(x, x + 4, y, y + 6, z - 11, z - 5, M.poutre, { t: .34, seed: x });
  for (let j = 0; j < rangs; j++) for (let x = x0 - 2 + Math.round(j * (o.g ?? 0)); x < x1 + (o.dr !== undefined ? 4 : 0) - Math.round(j * (o.dr ?? 0)); x++) {
    const rang = j / 7 | 0, r = j % 7, q = (x + rang * 3 + 700) % 7, casse = noise((x + rang * 3) / 7 | 0, rang, sd) > .93, mousse = fbm(x * .05, j * .08, sd + 2) > .64;
    d.put(x, y + 5 - z - j, casse ? M.suie : mousse ? M.vert : M.tuile, .42 + (noise((x + rang * 3) / 7 | 0, rang, sd + 1) - .5) * .34 - (r === 6 ? .24 : r === 0 ? -.14 : 0) - (q === 0 ? .24 : q === 3 ? -.12 : 0) + (casse ? -.1 : 0), (q - 3) * .14, .7, Math.min(250, z + j * .85));
  }
}
function cheminee(d: Deco, x: number, y: number, z: number, h: number, sd: number) {
  d.box(x, x + 11, y - 8, y, z, z + h, M.brique, { t: .46, seed: sd, vert: true }); for (let k = 4; k < h; k += 5) for (let i = 0; i < 11; i++) d.shade(x + i, y - z - k, .72);
  d.box(x - 2, x + 13, y - 10, y + 2, z + h, z + h + 3, M.pierre, { t: .52, seed: sd }); for (const i of [1, 6]) d.lathe(x + i + 2, y - 4, z + h + 3, [2, 2, 2, 2, 2], M.tuile, { t: .5, open: M.suie });
}
/** Lucarne close, son petit toit à deux pentes. */
function lucarne(d: Deco, x: number, y: number, z: number, sd: number) {
  d.face(y, x, x + 26, z, z + 24, M.pierre, (X, Z) => (Z - z > 24 - Math.max(0, Math.abs(X - x - 12.5) - 5) * .9 ? null : .4 + (noise(X * .3, Z * .3, sd) - .5) * .2 - (X === x ? .1 : 0)));
  d.face(y + 1, x + 6, x + 20, z + 2, z + 19, sc(M.bois), (X, Z) => { const u = X - x - 6; return .4 + grain(Z, X, sd) * .7 - (u === 0 || u === 7 || u === 13 || Z >= z + 18 ? .22 : 0) - ((Z - z) % 4 === 0 ? .2 : 0); });
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const X = Math.round(x + 12.5 + s * i), Z = z + 27 - Math.round(i * .62) + k; d.put(X, y + 3 - Z, M.tuile, .52 - k * .02 - (k === 0 ? .24 : k === 6 ? -.16 : 0) - ((i + k) % 6 === 0 ? .2 : 0) + (s > 0 ? -.06 : .04), s * .4, .7, Z); }
}
/** Fil d'un point à l'autre, avec sa flèche ; rend la hauteur du fil. */
function fil(d: Deco, a: readonly [number, number, number], b: readonly [number, number, number], fleche: number, m: Mat, t = .5) {
  const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) * 2; let av = 1e9;
  for (let i = 0; i <= n; i++) { const u = i / n, x = Math.round(a[0] + (b[0] - a[0]) * u), y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u - Math.sin(Math.PI * u) * fleche, r = Math.round(y - z); if (x === av) continue; av = x; d.put(x, r, m, t + (x % 3 === 0 ? -.16 : .06), 0, .4, y - r); }
}
/** Pièces de linge pendues à un fil horizontal. */
function pend(d: Deco, x: number, y: number, z: number, rows: readonly string[], m: Mat, t: number) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') d.put(x + i, y - z + j, m, t - (r[i] === 'o' ? .2 : 0) + ((i + (j >> 2)) % 4 === 0 ? -.12 : 0) + (noise(i * .4, j * .2, x) - .5) * .14, ((i % 4) - 1.5) * .2, 0, z - j); }); }
const CHEMISE = ['xxxx..xxxx', 'xxxxxxxxxx', 'xxxxxxxxxx', 'oxxxxxxxxo', '.oxxxxxxo.', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..xxxxxx..', '..oooooo..'], CULOTTE = ['xxxxxxx', 'xxxxxxx', 'xxx.xxx', 'xxx.xxx', 'xxx.xxx', 'xxx.xxx', 'xxx.xxx', 'ooo.ooo'], TORCHON = ['xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', 'xoxoxoxo', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxx.'], BAS = ['xx', 'xx', 'xx', 'xx', 'xxx', 'ooo'];

// ───────────────────────── LE SOL ─────────────────────────
/**
 * Calade : des galets serrés entre des bandes de dalles qui s'ouvrent depuis le drap comme les rayons d'une scène ; au milieu, une rosace usée.
 * Rien à voir avec les dalles de la terrasse.
 */
function calade(d: Deco, x0: number, x1: number, y0: number, y1: number, R: Rng) {
  const cw = 7.5, ch = 4.4, pts = new Map<string, readonly [number, number, number]>(), cx = 470, cy = 267;
  const at = (i: number, j: number) => { const k = `${i},${j}`; let p = pts.get(k); if (!p) { p = [(i + (j & 1) * .5 + R.range(.16, .84)) * cw, y0 + (j + R.range(.2, .8)) * ch, R()]; pts.set(k, p); } return p; };
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const fuite = 1 + (y - 222) * .0042, X = (x - cx) / fuite, pas = 74, b = ((X + 37) % pas + pas) % pas, pan = Math.floor((X + 37) / pas), ro = Math.hypot(x - cx, (y - cy) * 2), use = fbm(x * .016, y * .045, 14);
    const bande = (b < 8 && ro > 46) || Math.abs(y - 291 - Math.sin(x * .02)) < 3;
    if (bande) { // dalles longues, creusées par les pas
      const l = b < 8 ? y - y0 + pan * 5 : x + 11, L = b < 8 ? 13 : 24, q = ((l % L) + L) % L, e = b < 8 ? Math.min(b, 7.9 - b) : 3 - Math.abs(y - 291 - Math.sin(x * .02)); d.put(x, y, M.pierre, q < 1 || e < .7 ? .14 : .5 + (noise(Math.floor(l / L), pan, 7) - .5) * .18 + (q < 2 ? .14 : 0) + (use - .5) * .22 + (fbm(x * .15, y * .3, 8) - .5) * .2, 0, .95, 0); continue;
    }
    const ci = Math.floor(x / cw), cj = Math.floor((y - y0) / ch); let a = 1e9, c = 1e9, A = at(ci, cj);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = at(i, j), q = Math.hypot(p[0] - x, (p[1] - y) * 1.7); if (q < a) { c = a; a = q; A = p; } else if (q < c) c = q; }
    const e = c - a, anneau = ro < 46 ? [0, .14, -.12, .14, -.04][Math.min(4, Math.floor(Math.hypot(A[0] - cx, (A[1] - cy) * 2) / 9.4))]! : (pan & 1 ? .03 : -.03), dessus = (A[1] - y) / ch;
    const t = e < 1 ? .16 + (use - .5) * .1 : .41 + anneau + (A[2] - .5) * .2 + dessus * .2 + (use - .5) * .26 + (A[2] > .95 ? -.16 : 0); d.put(x, y, A[2] > .7 ? M.pierre : M.pave, t, clamp((x - A[0]) / cw * .8, -.4, .4), .95, 0);
  }
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Flaque : l'eau garde la couleur du ciel et rend celle du drap. */
function flaque(d: Deco, cx: number, cy: number, rx: number, ry: number, sd: number, k = .92) {
  for (let y = Math.floor(cy - ry * 1.5); y <= cy + ry * 1.5; y++) for (let x = Math.floor(cx - rx * 1.5); x <= cx + rx * 1.5; x++) {
    if (y < 224 || y >= P.sud || d.zAt(x, y) > 0) continue; const q = Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .07, y * .16, sd) - .5) * 1.1; if (q > 1.22) continue;
    if (q > 1) { d.shade(x, y, .72); d.setMat(x, y, { wet: .34 }); continue; } if (q > .93) { d.shade(x, y, .5); d.setMat(x, y, { wet: .5 }); continue; }
    d.tint(x, y, hex('2a1526'), .7); d.setMat(x, y, { wet: k });
  }
}
function sol(d: Deco, R: Rng) {
  calade(d, 0, P.w, 222, P.sud + 1, R);
  // rigole : elle descend de la ruelle vers le canal
  for (let x = 6; x < P.w - 6; x++) { const y = Math.round(284 + Math.sin(x * .017) * 3); for (let j = -2; j <= 2; j++) { d.shade(x, y + j, Math.abs(j) === 2 ? 1.16 : j === -1 ? .4 : .55); if (Math.abs(j) < 2) d.setMat(x, y + j, { wet: .62 }); } }
  // la margelle du canal, usée par les cordes
  for (let x = P.canal.x0 - 2; x < P.canal.x1 + 2; x++) { const bl = Math.floor((x + 7) / 31), i = (x + 7) % 31, use = Math.max(0, noise(x * .09, 4, 6) - .62) * 14; for (let y = 222; y < 231; y++) { const j = y - 222, creux = j < use; d.put(x, y, M.pierre, creux ? .12 : i === 0 || j === 8 ? .12 : .56 + (noise(bl, 1, 5) - .5) * .16 + (fbm(x * .16, y * .3, 11) - .5) * .28 + (j === Math.ceil(use) ? .26 : 0) - (i === 30 ? .12 : 0), 0, .95, 0); } }
  for (const x of [366, 520, 590, 690]) anneau(d, x, 227);
  for (const [x, y, rx, ry, k] of [[422, 246, 32, 6, .92], [588, 270, 34, 7, .92], [220, 277, 26, 6, .9], [508, 236, 20, 4, .86], [98, 268, 18, 4, .85], [742, 288, 24, 5, .88], [352, 284, 20, 5, .88], [664, 260, 17, 4, .84]] as const) flaque(d, x, y, rx, ry, x, k);
  // pied des murs, terre et herbe sèche dans les joints
  d.contact(0, P.ouest.x1, P.ouest.y, 9, .42); d.contact(P.est.x0, P.w, P.est.y, 9, .42);
  for (let i = 0; i < 70; i++) { const x = R.int(6, P.w - 8), y = x < 340 ? P.ouest.y + R.int(1, 5) : x > 704 ? P.est.y + R.int(1, 4) : R.chance(.5) ? 230 + R.int(0, 3) : R.int(240, 296); if (d.zAt(x, y) < 1) d.tuft(x, y, R, R.int(1, 3), R.int(2, 4), { ramp: R2.paille }); }
  // au sud, le pavé s'arrête sur le mur d'une maison qu'on ne voit pas
  for (let x = 0; x < P.w; x++) for (let y = P.sud; y < P.h; y++) { const k = y - P.sud, j = (x + (k > 6 ? 11 : 0)) % 23 === 0; d.put(x, y, k < 4 ? M.pierre : M.suie, k === 0 ? .7 : k < 4 ? .34 - (k === 3 ? .16 : 0) + (noise(x * .2, k, 3) - .5) * .16 - (x % 37 === 0 ? .2 : 0) : .13 - k * .004 - (j ? .08 : 0) + (noise(x * .2, y * .4, 5) - .5) * .08, 0, k === 0 ? .9 : 0, 0); }
}
function anneau(d: Deco, x: number, y: number) { d.sprite(x - 3, y + 1, 0, ['.fff..', 'f..kf.', 'f...f.', '.fkk..'], { f: [M.fer, .6, 0, .5], k: [M.fer, .24, 0, .2] }); }

/** Le canal vide. On n'en voit que la rive d'en face qui descend dans le noir, et au fond un fil d'eau morte. */
function canal(d: Deco, R: Rng) {
  const c = P.canal;
  for (let x = c.x0 - 4; x < c.x1 + 4; x++) for (let y = c.y0; y < c.y1; y++) {
    const k = y - c.y0, rang = Math.floor(k / 6), j = k % 6, i = (x + rang * 9) % 19, id = noise((x + rang * 9) / 19 | 0, rang, 14), nuit = smooth(2, 27, k), maree = 11 + Math.sin(x * .03) * 1.6;
    if (k < 27) d.put(x, y, k > maree ? M.vase : M.pierre, (j === 0 || i === 0 ? .1 : .42 + (id - .5) * .22 + (j === 1 ? .1 : 0) + (fbm(x * .2, y * .24, 15) - .5) * .24) * (1 - nuit * .66) + (Math.abs(k - maree) < .7 ? .16 : 0), 0, .9, 0);
    else { const lit = fbm(x * .05, y * .22, 18), eau = Math.abs(y - 217 - Math.sin(x * .045) * 1.7) < 1.5 + Math.sin(x * .11) * .8; const ride = Math.sin(y * 1.5 + fbm(x * .03, y * .1, 21) * 9) * .1; d.put(x, y, eau ? { ...M.vase, wet: .95 } : M.vase, eau ? .1 : .26 + (lit - .5) * .5 + ride + (k > 33 ? -.14 : 0) + (noise(x * .4, y * .6, 3) > .84 ? .16 : 0), 0, .95, 0); }
  }
  // sous les ailes, le tunnel ; au bord nord, l'arête qui prend le jour
  for (let k = 0; k < 14; k++) for (let y = c.y0; y < c.y1; y++) { d.shade(c.x0 + k, y, .3 + k * .05); d.shade(c.x1 - 1 - k, y, .3 + k * .05); }
  // échelle de fer cassée, bouche d'égout, chaînes
  for (let k = 0; k < 19; k++) { for (const x of [684, 691]) if (!(x === 691 && k > 12)) d.put(x, c.y0 + k, M.fer, .5 - k * .02, 0, .9, 0); if (k % 4 === 2 && k < 16) for (let x = 685; x < 691; x++) if (!(k > 10 && x > 687)) d.put(x, c.y0 + k, M.fer, .62 - k * .02, 0, .9, 0); }
  for (let y = 8; y < 19; y++) for (let x = -8; x < 9; x++) if (Math.hypot(x / 8, (y - 14) / 6.5) < 1) d.put(548 + x, c.y0 + y, Math.hypot(x / 8, (y - 14) / 6.5) > .78 ? M.pierre : M.suie, Math.hypot(x / 8, (y - 14) / 6.5) > .78 ? .4 : .02, 0, .9, 0);
  for (let y = 19; y < 28; y++) d.tint(548 + (y & 1), c.y0 + y, hex('4c5a3c'), .4);
  // le squelette d'une barque, couché dans la vase
  for (let i = 0; i < 9; i++) { const x = 604 + i * 6, h = 9 - Math.abs(i - 4) * 1.1; for (let k = 0; k < h; k++) d.put(x + Math.round(Math.sin(k * .3) * 2), 219 - k, M.gris, .3 + k * .035, 0, .9, 0); } for (let x = 600; x < 660; x++) d.put(x, 220 - Math.round(Math.abs(x - 630) * Math.abs(x - 630) * .006), M.gris, .34 + grain(x, 2, 3) * .6, 0, .9, 0);
  for (let i = 0; i < 16; i++) d.vine(R.int(c.x0 + 10, c.x1 - 10), c.y0 + R.int(6, 14), 0, 0, R);
}

/** La cale : dalles claires, deux longrines, des rouleaux de bois. */
function quai(d: Deco, R: Rng) {
  const c = P.canal, r = P.rail; d.slabs({ x: c.x0, y: P.nord, w: c.x1 - c.x0, h: c.y0 - P.nord }, M.pierre, R, { size: 30, base: .5, vary: .1, crack: .2 });
  for (let x = c.x0; x < c.x1; x++) for (const y of [c.y0 - 2, c.y0 - 1]) d.put(x, y, M.pierre, y === c.y0 - 1 ? .8 : .52, 0, .95, 0);
  for (let x = r.x0 + 6; x < r.x1; x += 13) { d.box(x, x + 6, r.y - 13, r.y + 13, 0, 2, M.gris, { t: .36, seed: x }); for (let y = r.y - 12; y < r.y + 13; y++) d.shade(x + 6, y, .55); }
  for (const y of [r.y - 7, r.y + 8]) { d.box(r.x0 - 4, r.x1 + 4, y - 3, y + 1, 2, 5, M.poutre, { t: .46, seed: y }); for (let x = r.x0; x < r.x1; x++) d.shade(x, y - 1, .74); }
  for (let x = r.x0 + 30; x < r.x1; x += 21) for (let y = r.y - 6; y < r.y + 7; y++) for (let i = -2; i <= 2; i++) d.put(x + i, y - 6 + Math.abs(i >> 1), M.bois, .6 - Math.abs(i) * .1 + grain(y, i, x) * .6, i * .3, .7, 6);
  // butée, et le bord du vide : bornes, chaîne, herbes
  d.box(r.x0 + 24, r.x0 + 31, r.y - 13, r.y + 14, 0, 16, M.poutre, { t: .5, seed: 4 }); for (const y of [r.y - 8, r.y + 9]) d.box(r.x0 + 31, r.x0 + 35, y - 2, y + 2, 9, 14, M.fer, { t: .4 });
  for (let x = P.breche.x0; x < P.breche.x1; x++) { d.put(x, P.nord, M.pierre, .92, 0, .95, 0); d.put(x, P.nord + 1, M.pierre, .7, 0, .95, 0); }
  for (const x of BORNES) { d.lathe(x, P.nord + 5, 0, [4, 4, 3, 3, 3, 3, 3, 3, 3, 4, 4, 3, 2], M.pierre, { t: .5, k: .45, seed: x }); }
  BORNES.slice(1).forEach((x, i) => { const a = BORNES[i]!; if (i !== 2) fil(d, [a + 3, P.nord + 5, 9], [x - 3, P.nord + 5, 9], 6, M.fer, .4); });
  // ce que la marée des voisins a laissé là : rames, nasses, planches
  for (const [x, h, s] of [[348, 46, .12], [353, 50, .06], [366, 44, -.1]] as const) for (let z = 0; z < h; z++) for (let i = 0; i < (z > h - 11 ? 4 : 2); i++) d.put(Math.round(x + z * s) + i - (z > h - 11 ? 1 : 0), P.nord + 3 - z, M.gris, .5 - i * .12 + grain(z, i, x) * .5, 0, 0, z);
  d.lathe(372, P.nord + 14, 0, [8, 9, 9, 8, 8, 9, 8, 7], M.corde, { t: .5, bands: [2, 5], open: M.suie, seed: 5 }); d.lathe(357, P.nord + 20, 0, [6, 7, 7, 6, 5], M.corde, { t: .44, bands: [2], open: M.suie, seed: 6 });
}
const BORNES = [398, 440, 482, 524, 566, 602];

// ───────────────────────── LES MAISONS ─────────────────────────
function fond(d: Deco, R: Rng) {
  const N = P.nord, v = P.voute, cx = (v.x0 + v.x1) / 2 - .5, rv = (v.x1 - v.x0) / 2;
  mur(d, N, P.ouest.x1 - 2, P.breche.x0, 0, 118, M.cendre, 41, { chaine: [false, true], pied: 12, base: .46 });
  const haut = (x: number) => v.z - (1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / (rv + .5)) ** 2))) * rv * .8;
  mur(d, N, P.breche.x1, P.est.x0 + 6, 0, 118, M.ocre, 52, { chaine: [true, false], pied: 14, trou: (x, z) => x >= v.x0 && x < v.x1 && z <= haut(x) });
  // le passage voûté : des marches montent sous la maison, vers une clarté qu'on ne voit pas
  for (let z = 1; z <= v.z; z++) for (let x = v.x0; x < v.x1; x++) if (z <= haut(x)) {
    const u = (x - cx) / rv, prof = Math.max(Math.abs(u), 1 - z / v.z > .55 ? 0 : (z / v.z - .45) * 1.55), n = Math.floor((z - 1) / 5), marche = n < 4 && Math.abs(u) < .84 - n * .1, fin = Math.abs(x - cx - 1) < 7.5 && z > 20 && z < 36 - Math.max(0, Math.abs(x - cx - 1) - 3) * .9;
    if (marche) { const nez = (z - 1) % 5 >= 3; d.put(x, N - z, M.pierre, (nez ? .44 : .16) + n * .05 + (noise(x * .22, n, 4) - .5) * .14 - Math.abs(u) * .12, 0, 0, z); if (nez && n > 1) d.setMat(x, N - z, { emit: .06 * n }); continue; }
    if (fin) { d.put(x, N - z, M.or, .06 + (36 - z) * .012 + (x > cx ? .12 : 0), 0, 0, z); d.setMat(x, N - z, { emit: .34 }); continue; }
    d.put(x, N - z, M.pierre, .06 + prof * .2 + (fbm(x * .2, z * .3, 8) - .5) * .14 - (z % 8 === 0 ? .05 : 0) + (x < cx && Math.abs(x - cx - 1) < 11 && z > 18 && z < 38 ? .12 : 0), 0, 0, z);
  }
  d.face(N + 1, v.x0 - 6, v.x1 + 6, 0, v.z + 8, sc(M.pierre), (x, z) => { const q = Math.max(v.x0, Math.min(v.x1 - 1, x)); if ((x >= v.x0 && x < v.x1 && z <= haut(x)) || z > haut(q) + 7) return null; const a = Math.atan2(z - v.z + rv, x - cx); return .6 + (fbm(x * .2, z * .2, 12) - .5) * .3 - ((z > v.z - rv * .8 ? Math.abs(Math.sin(a * 9)) < .16 : z % 10 === 0) ? .3 : 0) + (z === Math.floor(haut(q)) + 7 ? .14 : 0); });
  // les impostes : là où l'arc s'appuie, une pierre déborde du pied-droit de chaque côté
  for (const x0 of [v.x0 - 9, v.x1 - 2]) for (let x = x0; x < x0 + 11; x++) { const bout = x === x0 || x === x0 + 10; for (let y = N + 1; y < N + 4; y++) d.put(x, y - v.imposte, M.pierre, .96 - (y === N + 1 ? .14 : 0) - (bout ? .08 : 0), 0, .9, v.imposte); for (let k = 1; k <= 4; k++) d.put(x, N + 4 - v.imposte + k - 1, M.pierre, k === 4 ? .3 : (k === 1 ? .8 : .62) + (noise(x * .4, k, 21) - .5) * .16 - (bout ? .14 : 0), 0, 0, v.imposte - k); for (let k = 0; k < 2; k++) if (x >= x0 + 1 && x < x0 + 10) d.shade(x, N + 4 - v.imposte + 4 + k, k ? .82 : .62); }
  for (const f of FENETRES) if (f.mur === 'nord_ouest' || f.mur === 'nord_est') or(d, N, f.x0, f.x1, f.z0, f.z1, f.x0, { arc: f.mur === 'nord_est', volets: false });
  volets(d, N, 619, 631, 16, 40, 9, M.bois);
  // balcon de fer qui déborde sur le vide, gouttière, descente
  for (let x = 381; x < 402; x++) { for (let y = N - 2; y < N + 5; y++) d.put(x, y - 74, M.fer, .4, 0, .8, 74); d.put(x, N + 5 - 73, M.fer, .3, 0, 0, 73); if (x % 3 === 0) for (let z = 74; z < 88; z++) d.put(x, N + 5 - z, M.fer, .42, 0, 0, z); d.put(x, N + 5 - 88, M.fer, .6, 0, .6, 88); }
  for (let i = 0; i < 14; i++) d.put(384 + i, N + 4 - 60 - i, M.fer, .36, 0, 0, 60 + i);
  d.lathe(396, N + 3, 75, [3, 3, 4, 4], M.brique, { t: .5, open: M.terre }); for (let i = 0; i < 12; i++) for (let k = 0; k < 4 + (i * 5) % 6; k++) d.put(391 + i, N + 3 - 79 - k + (Math.abs(i - 5) >> 1), M.vert, .24 + k * .06, 0, .3, 79 + k);
  for (let i = 0; i < 9; i++) d.put(400 + (i > 4 ? 1 : 0), N + 5 - 72 + i, M.vert, .4, 0, 0, 72 - i);
  // potence de levage : elle servait à hisser les barques
  d.box(586, 616, N + 1, N + 4, 74, 78, M.poutre, { t: .4, seed: 3 }); for (let i = 0; i < 18; i++) for (let k = 0; k < 2; k++) d.put(596 + i, N + 4 - 56 - i - k, M.poutre, .4, 0, 0, 56 + i + k); for (let z = 74; z > 60; z--) d.put(590, N + 4 - z, M.corde, .44, 0, 0, z); d.sprite(588, N + 4, 54, ['.ff..', '.ff..', 'f..f.', '...f.', '.ff..'], { f: [M.fer, .5] });
  // d'une maison à l'autre, tout en haut : de petites lampes, une par famille, éteintes
  const a = [402, N + 5, 81] as const, b = [612, N + 5, 78] as const; fil(d, a, b, 17, M.fer, .3);
  for (let i = 1; i < 11; i++) { const u = i / 11, x = Math.round(a[0] + (b[0] - a[0]) * u), z = Math.round(a[2] + (b[2] - a[2]) * u - Math.sin(Math.PI * u) * 17), l = 2 + (i * 7) % 4; for (let k = 0; k < l; k++) d.put(x, N + 4 - z + k, M.fer, .3, 0, 0, z - k); d.sprite(x - 2, N + 4, z - l - 7, ['..f..', '.fff.', '.fkf.', 'fkkkf', 'fkkkf', '.fff.', '..f..'], { f: [M.fer, .42], k: [M.suie, .24] }); }
  d.crack(700, N - 100, 40, -.3, R);
}

function aileOuest(d: Deco, R: Rng) {
  const Y = P.ouest.y, X1 = P.ouest.x1, H = 168, q = P.ouest.porche, cx = (q.x0 + q.x1) / 2 - .5, r = (q.x1 - q.x0) / 2, haut = (x: number) => q.z - (1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / (r + .5)) ** 2))) * r * .75;
  const dedans: Trou = (x, z) => x >= q.x0 && x < q.x1 && z <= haut(x);
  mur(d, Y, 0, X1, 0, H, M.rose, 23, { chaine: [false, true], pied: 17, trou: dedans });
  // le porche : un trou noir où l'on tient debout, une porte au fond
  const F = Y - q.fond; for (let y = F; y < Y; y++) for (let x = q.x0; x < q.x1; x++) { const jt = (x - q.x0) % 16 === 0 || y === F + 12; d.put(x, y, M.pave, (jt ? .1 : .4 + (fbm(x * .12, y * .2, 5) - .5) * .24) * (.45 + .55 * smooth(F, Y, y)), 0, .95, 0); }
  d.face(F, q.x0, q.x1, 0, 56, sc(M.pierre), (x, z) => .26 + (fbm(x * .15, z * .15, 6) - .5) * .24 - (z % 9 === 0 || (x + (z / 9 | 0) * 7) % 17 === 0 ? .12 : 0));
  d.face(F, 150, 174, 0, 50, sc(M.bois), (x, z) => { const u = x - 150; return .3 + grain(z, x, 71 + (u / 6 | 0)) * .8 - (u % 6 === 0 ? .2 : 0) - (z > 47 || u === 0 || u === 23 ? .2 : 0); });
  d.face(Y, q.x0 - 7, q.x1 + 7, 0, q.z + 8, sc(M.pierre), (x, z) => { const k = Math.max(q.x0, Math.min(q.x1 - 1, x)); if (dedans(x, z) || z > haut(k) + 7) return null; const a = Math.atan2(z - q.z + r, x - cx); return .58 + (fbm(x * .2, z * .2, 12) - .5) * .3 - ((z > q.z - r * .8 ? Math.abs(Math.sin(a * 9)) < .15 : z % 11 === 0) ? .3 : 0) + (x === q.x1 + 6 ? .1 : 0); });
  lampion(d, 180, F + 6, 0);
  // rez-de-chaussée : une porte, deux fenêtres closes ; à l'étage, l'or
  porte(d, Y, 60, 86, 54, 33); lampion(d, 92, Y + 5, 0); volets(d, Y, 104, 122, 26, 54, 12); volets(d, Y, 212, 232, 24, 54, 15); volets(d, Y, 18, 36, 26, 54, 18);
  for (const f of FENETRES) if (f.mur === 'aile_ouest') or(d, Y, f.x0, f.x1, f.z0, f.z1, f.x0, { arc: true });
  for (const x of [28, 64, 100, 156, 210, 250, 300]) volets(d, Y, x, x + 15, 126, 148, x);
  d.box(0, X1, Y, Y + 3, 116, 120, M.pierre, { t: .54, seed: 2 });
  // descente de plomb, potence d'enseigne : un hameçon
  for (let z = 0; z < 160; z++) for (let i = 0; i < 3; i++) d.put(248 + i, Y + 2 - z, M.fer, .4 - i * .1 + (z % 28 < 2 ? .2 : 0), (i - 1) * .6, 0, z);
  for (let i = 0; i < 15; i++) d.put(128 - i, Y + 10 - 92, M.fer, .44, 0, .6, 92); d.sprite(112, Y + 10, 74, ['...f....', '...f....', '..fff...', '...f....', '...f..f.', '...f..ff', '...f..f.', '...ff.f.', '....fff.'], { f: [M.fer, .6] });
  toit(d, 0, X1, Y, H, 84, 3, { dr: .12 }); for (const x of [40, 176]) lucarne(d, x, Y - 10, H + 10, x); cheminee(d, 112, Y - 30, 184, 22, 5); cheminee(d, 262, Y - 34, 190, 18, 8);
  // le linge de la ruelle, tendu devant les façades
  fil(d, [4, Y + 14, 112], [140, Y + 14, 116], 9, M.corde); fil(d, [186, Y + 12, 118], [270, Y + 12, 112], 7, M.corde);
  pend(d, 52, Y + 14, 104, CHEMISE, M.lin, .5); pend(d, 74, Y + 14, 104, TORCHON, M.grenat, .5); pend(d, 122, Y + 14, 111, CULOTTE, M.indigo, .5); pend(d, 8, Y + 14, 110, BAS, M.lin, .5); pend(d, 12, Y + 14, 109, BAS, M.lin, .44);
  pend(d, 192, Y + 12, 115, TORCHON, M.lin, .46); pend(d, 234, Y + 12, 109, CHEMISE, M.indigo, .46); pend(d, 250, Y + 12, 109, BAS, M.grenat, .5);
  // au pied des murs : tonneau, banc, cruches ; on passe à travers le petit, on bute sur rien
  d.lathe(262, Y + 9, 0, [8, 9, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 9, 9, 9, 8], M.bois, { t: .44, bands: [2, 3, 12, 13], open: M.suie, stave: 9, seed: 3 }); d.lathe(240, Y + 7, 0, [4, 6, 7, 8, 8, 7, 6, 5, 4, 4, 5], M.brique, { t: .46, open: M.suie, seed: 8 });
  d.box(4, 40, Y + 2, Y + 11, 11, 14, M.bois, { t: .5, seed: 11 }); for (const x of [7, 33]) d.box(x, x + 4, Y + 4, Y + 10, 0, 11, M.bois, { t: .34, seed: x }); d.lathe(30, Y + 7, 14, [3, 3, 4, 3, 2, 2], M.cuivre, { t: .5, open: M.suie });
  d.sprite(228, Y + 1, 15, ['.k.k..', '.k.kk.', '.kkkk.', 'kkkkk.', '.kkk..', '..k...'], { k: [sc(M.suie), .1] }); d.sprite(241, Y + 1, 12, ['..k.k.', '.kk.k.', '.kkkkk', '.kkkk.', '..kk..', '...k..'], { k: [sc(M.suie), .16] });
  d.crack(196, Y - 150, 90, .2, R); d.crack(330, Y - 160, 40, -.2, R);
}

/** La loge : une boîte de bois au flanc de la maison. Le côté qu'on voit est ouvert ; celle qui y vit regarde vers l'est. */
function loge(d: Deco) {
  const L = P.loge, b = L.baie, Y = L.y, cx = (b.x0 + b.x1) / 2 - .5, r = (b.x1 - b.x0) / 2;
  const haut = (x: number) => b.z1 - (1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / (r + .5)) ** 2))) * r * .55;
  // ombre portée sur le mur, corbeaux, dessous
  for (let z = 8; z < L.z0; z++) for (let x = L.x0 - 3; x < L.x1; x++) d.shade(x, P.ouest.y - z, .42 + .5 * smooth(L.z0, 10, z));
  for (const x of [L.x0 + 5, L.x0 + 31, L.x1 - 10]) for (let k = 0; k < 17; k++) for (let i = 0; i < 5; i++) for (let e = 0; e < 3; e++) d.put(x + i, P.ouest.y + 13 - Math.round(k * .75) - L.z0 + k + e, M.poutre, .5 - (i === 0 ? -.1 : i === 4 ? .22 : 0) - k * .012 + (e ? -.12 : .06), 0, .2, L.z0 - k - e);
  d.box(L.x0 - 2, L.x1 + 2, P.ouest.y, Y + 1, L.z0 - 4, L.z0, M.poutre, { t: .5, seed: 21 });
  // la boîte
  d.face(Y, L.x0, L.x1, L.z0, L.z1, sc(M.bois), (x, z) => {
    const u = x - L.x0, w = L.x1 - L.x0; if (x >= b.x0 && x < b.x1 && z > b.z0 && z <= haut(x)) return null;
    if (u < 5 || u >= w - 5) return { m: sc(M.poutre), t: .56 + grain(z, x, 6) * .7 - (u === 4 || u === w - 1 ? .24 : u === 0 || u === w - 5 ? -.12 : 0) };            // poteaux
    if (z <= b.z0) { const v = z - L.z0, c = (u - 5) % 15, q = Math.abs(c - 7) + Math.abs(v - 5.5); return .48 + (v < 2 || v > 9 ? .14 : 0) - (v === 2 || v === 9 || c === 0 ? .3 : 0) + (q < 3.2 ? .22 : q < 4.4 ? -.24 : 0) + grain(x, z, 9) * .5; }   // losanges sculptés
    const bord = z - haut(Math.max(b.x0, Math.min(b.x1 - 1, x))); return .46 + grain(z > b.z1 ? x : z, z > b.z1 ? z : x, 8) * .7 + (bord > 0 && bord < 2 ? .22 : 0) - (z === b.z1 + 2 ? .3 : 0) + (z > b.z1 + 3 && (u % 6 < 3) && z < b.z1 + 8 ? -.2 : 0);
  });
  // dedans : toute la pièce est traversée par le soir ; une étagère, trois bols, un chapelet d'oignons, la croisée d'en face
  d.face(Y, b.x0, b.x1, b.z0, b.z1, { ...M.or, emit: .5 }, (x, z) => {
    if (z > haut(x)) return null; const u = x - b.x0, w = b.x1 - b.x0, v = z - b.z0;
    if (u < 3) return { m: { ...sc(M.poutre), emit: .22 }, t: .6 - u * .1 };
    if (v > 33 && v < 35.5 && u < 17) return { m: sc(M.suie), t: .1 }; if (v >= 35.5 && v < 39 && [6, 11].some(c => Math.abs(u - c) < 2.4 - (39 - v) * .3)) return { m: sc(M.suie), t: .1 };
    if (Math.abs(u - w + 5) < 1.6 + Math.sin(v * 1.3) * .9 && v > 34) return { m: sc(M.suie), t: .12 };
    const cu = Math.abs(u - 23) < .8, cv = Math.abs(v - 24) < .7, cadre = Math.abs(Math.abs(u - 23) - 12) < .7 && v > 6; return { t: .56 + v / 49 * .3 - (cu && v > 6 || cv && Math.abs(u - 23) < 12 || cadre ? .22 : 0) - smooth(10, 0, v) * .22 + (Math.abs(u - 23) < 12 && v > 6 ? .1 : -.06) + (fbm(x * .12, z * .1, 77) - .5) * .18 };
  });
  // appui, pots, petit toit ; le bout de l'appui, à l'est, est la place de la lampe
  d.box(b.x0 - 5, b.x1 + 5, Y, Y + 6, b.z0 - 3, b.z0, M.poutre, { t: .62, seed: 14 });
  for (const [x, s] of [[289, 2], [297, 5]] as const) { d.lathe(x, Y + 3, b.z0, [2, 3, 3], M.brique, { t: .5, open: M.terre }); for (let i = -3; i < 4; i++) for (let k = 0; k < 3 + (i * s + 9) % 3; k++) d.put(x + i, Y + 3 - b.z0 - 3 - k, M.vert, .2 + k * .1, 0, .3, b.z0 + 3 + k); }
  toitLoge(d);
}
function toitLoge(d: Deco) {
  const L = P.loge, z = L.z1; d.box(L.x0 - 4, L.x1 + 5, L.y - 3, L.y + 4, z, z + 3, M.poutre, { t: .5, seed: 18 });
  for (let j = 0; j < 16; j++) for (let x = L.x0 - 4 + (j >> 2); x < L.x1 + 5 - (j >> 2); x++) { const q = (x + (j / 6 | 0) * 3) % 6, r = j % 6; d.put(x, L.y + 3 - z - 3 - j, M.tuile, .5 + (noise(x / 6 | 0, j / 6 | 0, 9) - .5) * .3 - (r === 5 ? .24 : r === 0 ? -.14 : 0) - (q === 0 ? .24 : q === 3 ? -.12 : 0), (q - 2.5) * .16, .72, z + 3 + j * .5); }
}

function aileEst(d: Deco, R: Rng) {
  const Y = P.est.y, X0 = P.est.x0, H = 168;
  mur(d, Y, X0, P.w, 0, H, M.chaux, 88, { chaine: [true, false], pied: 11, lepre: .74, base: .56 });
  for (const f of FENETRES) if (f.mur === 'aile_est') or(d, Y, f.x0, f.x1, f.z0, f.z1, f.x0, { volets: f.id !== 'f10' });
  for (const x of [722, 766, 810]) volets(d, Y, x, x + 15, 132, 152, x, M.bois);
  d.box(X0 - 1, P.w, Y, Y + 3, 122, 126, M.pierre, { t: .56, seed: 3 });
  toit(d, X0, P.w, Y, H, 84, 13, { g: .12 }); lucarne(d, 726, Y - 10, H + 10, 7); cheminee(d, 776, Y - 26, 184, 24, 15);
  // au-delà du mur nu : une descente, un tonneau d'eau
  for (let z = 0; z < 160; z++) for (let i = 0; i < 3; i++) d.put(828 + i, Y + 2 - z, M.fer, .42 - i * .1 + (z % 28 < 2 ? .2 : 0), (i - 1) * .6, 0, z);
  d.lathe(826, Y + 10, 0, [8, 9, 9, 10, 10, 10, 10, 10, 10, 10, 10, 10, 9, 9, 9, 8], M.bois, { t: .44, bands: [2, 3, 12, 13], open: { ...M.vase, wet: .9 }, stave: 9, seed: 7 });
  d.crack(712, Y - 120, 46, .3, R);
  // la pierre basse où l'on battait les voiles
  const p = P.pierre; d.under(p.x0, p.x1, p.y0, p.y1, .5, 5); d.box(p.x0, p.x1, p.y0, p.y1, 0, p.z, M.pierre, { t: .5, seed: 40, topT: .66, vert: false }); for (let i = 0; i < 26; i++) d.shade(R.int(p.x0, p.x1), R.int(p.y0 - p.z, p.y1), .7);
}

/** Bois et cordes : le mât, le poteau de la corde à linge, le treuil et son câble. */
function gree(d: Deco) {
  const m = P.mat, c = P.corde, t = P.treuil;
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, x = Math.round(m.x + Math.cos(a) * 7), y = Math.round(m.y + 1 + Math.sin(a) * 3); d.box(x - 2, x + 3, y - 2, y + 1, 0, 3 + i % 3, M.pierre, { t: .46, seed: i }); }
  d.lathe(m.x, m.y, 0, Array.from({ length: m.z }, (_, z) => (z < 40 ? 3 : 2.4)), M.gris, { t: .5, k: .4, bands: [20, 21, 60, 61, 96, 97, 98], seed: 2 }); d.box(m.x - 6, m.x + 4, m.y - 1, m.y + 1, m.z - 10, m.z - 7, M.poutre, { t: .5 });
  // deux brins : la corde tourne sur ses poulies
  fil(d, [c.ax, c.ay, c.z], [c.bx, c.by, c.z], 4, M.corde, .74); fil(d, [c.ax, c.ay + .5, c.z - 4], [c.bx, c.by + .5, c.z - 4], 6, M.corde, .5);
  d.under(c.ax - 3, c.ax + 3, c.ay - 2, c.ay + 2, .5, 4); d.lathe(c.ax, c.ay, 0, Array.from({ length: c.z + 6 }, (_, z) => (z < 8 ? 3 : 2)), M.gris, { t: .52, k: .5, bands: [30, 31, 66], seed: 9 }); d.sprite(c.ax - 3, c.ay + 2, c.z - 6, ['.fff.', 'fkkkf', 'fkfkf', 'fkkkf', '.fff.'], { f: [M.fer, .66], k: [M.fer, .3] }); d.sprite(c.ax - 4, c.ay + 2, 22, ['f......f', 'ffffffff', '...ff...'], { f: [M.fer, .6] });
  for (let i = 0; i < 9; i++) d.put(c.bx - 1 + i, c.by + 1 - c.z - 1, M.fer, .5, 0, .5, c.z + 1); d.sprite(c.bx + 1, c.by + 2, c.z - 5, ['.fff.', 'fkkkf', 'fkfkf', 'fkkkf', '.fff.'], { f: [M.fer, .6], k: [M.fer, .26] });
  const q = P.taquet; d.under(q.x - 5, q.x + 5, q.y - 3, q.y + 3, .5, 4); d.lathe(q.x, q.y, 0, [4, 4, 3, 3, 3, 4, 4], M.fer, { t: .5, k: .5, seed: 4 }); for (let i = -6; i < 7; i++) d.put(q.x + i, q.y - 9, M.fer, .6 - Math.abs(i) * .03, 0, .4, 9); d.box(m.x - 2, m.x + 7, m.y, m.y + 3, P.drap.z1 - 1, P.drap.z1 + 2, M.fer, { t: .5 });
  // le treuil : deux chevalets, un tambour, une roue à rochet ; le câble traverse le canal, passe à l'anneau et file derrière le drap
  d.under(t.x - 12, t.x + 13, t.y - 7, t.y + 4, .45, 6);
  for (const x of [t.x - 11, t.x + 8]) { d.box(x, x + 4, t.y - 6, t.y - 3, 0, 18, M.gris, { t: .4, seed: x, vert: true }); d.box(x, x + 4, t.y + 1, t.y + 4, 0, 18, M.gris, { t: .6, seed: x + 1, vert: true }); d.box(x - 1, x + 5, t.y - 6, t.y + 5, 17, 21, M.gris, { t: .68, seed: x + 2 }); }
  for (let x = t.x - 7; x < t.x + 8; x++) for (let k = 0; k < 11; k++) { const a = (k - 5) / 5.5, cb = x > t.x - 6 && x < t.x + 3; d.put(x, t.y + 1 - 13 - 5 + k + 0, cb ? M.corde : M.bois, (cb ? .5 + ((x + k) % 3 ? .1 : -.24) : .5 + grain(x, k, 3) * .6) - Math.abs(a) * .3 - (a > 0 ? .1 : 0), 0, -a * .8, 18 - k); }
  for (let j = -7; j <= 7; j++) for (let i = -2; i < 0; i++) { const h = Math.hypot(j, 0), dent = (j + 20) % 3 === 0; if (h <= 7) d.put(t.x + 8 + i, t.y + 1 - 13 + j, M.fer, dent ? .2 : .56 - Math.abs(j) * .03, 0, 0, 13 - j); }
  const A = [t.x - 4, t.y - 4, 15] as const, B = [407, 183, 6] as const; fil(d, A, B, 5, M.corde, .56); d.lathe(405, 183, 0, [5, 5, 3, 3, 3, 4, 5, 5, 3], M.fer, { t: .5, k: .5, seed: 4 });
}

// ───────────────────────── LE BORD DE FEU ET LE MASQUE DU SOLEIL ─────────────────────────
/** À contre-jour, tout ce qui se découpe sur le ciel accroche un liseré : on lui donne une normale vers le haut, le masque l'allume. */
function lisere(d: Deco): Set<number> {
  const bords = new Set<number>(), g = d.s.geo.data, a = d.s.albedo.data; for (let y = 1; y < P.nord + 1; y++) for (let x = P.breche.x0 - 6; x < P.breche.x1 + 8; x++) {
    const i = y * d.w + x; if (!a[i * 4 + 3] || d.zAt(x, y) < 1) continue; const vide = (X: number, Y: number) => !a[(Y * d.w + X) * 4 + 3]; if (vide(x, y - 1) || ((vide(x + 1, y) || vide(x - 1, y)) && (y & 3))) bords.add(i);
  }
  for (const i of bords) { g[i * 4] = 128; g[i * 4 + 1] = 250; } return bords;
}
/** Chaque pixel remonte son rayon : passe-t-il par la brèche, et par-dessus, dessous ou à côté du drap ? */
function masque(d: Deco, bords: Set<number>): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, s = SOLEIL, dr = P.drap;
  const plan = (y: number, x: number, wy: number, z: number, ok: (x: number, z: number) => boolean) => { const t = (wy - y) / -s.y; return t > 0 && ok(x + s.x * t, z + s.z * t); };
  const lu = (x: number, y: number, z: number, drap: boolean) => {
    if (y < P.nord) return false;
    if (plan(P.nord, x, y, z, a => a < P.breche.x0 || a >= P.breche.x1)) return false;
    if (plan(P.nord + 5, x, y, z, (a, h) => BORNES.some(b => Math.abs(a - b) < 3.6 && h < 13))) return false;
    if (plan(P.rail.y, x, y, z, (a, h) => a > P.rail.x0 + 24 && a < P.rail.x0 + 32 && h < 16)) return false;
    if (plan(P.mat.y, x, y, z, (a, h) => Math.abs(a - P.mat.x) < 2.8 && h < P.mat.z)) return false;
    if (plan(P.corde.ay, x, y, z, (a, h) => Math.abs(a - P.corde.ax) < 2 && h < P.corde.z + 6)) return false;
    // entre la toile et la maison d'à côté, le jour ferait un trait de feu en travers du pavé : la toile compte jusqu'au mur
    return !(drap && plan(dr.y, x, y, z, (a, h) => a > dr.x0 && a < P.breche.x1 && h > dr.z0 && h < dr.z1));
  };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4; out.data[i + 3] = 255; if (!d.s.albedo.data[i + 3] || y >= P.sud + 1) continue; if (bords.has(y * d.w + x)) { out.data[i] = out.data[i + 1] = 255; continue; }
    const z = d.zAt(x, y), wy = d.wyAt(x, y); let r = 0, g = 0; for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) { if (lu(x + a, wy + b, z, true)) r++; if (lu(x + a, wy + b, z, false)) g++; }
    // le canal est profond : le jour rasant n'y accroche que la poussière en suspens
    const k = y >= P.canal.y0 && y < P.canal.y1 && x >= P.canal.x0 && x < P.canal.x1 && z < 1 ? .42 : 1; out.data[i] = 255 * r / 4 * k; out.data[i + 1] = 255 * g / 4 * k;
  }
  return out;
}
/** Le drap est une lanterne de vingt pas de large : le pavé devant lui en garde la lueur. */
function lueur(d: Deco) {
  for (let y = P.canal.y0; y < P.sud; y++) for (let x = P.drap.x0 - 60; x < P.drap.x1 + 70; x++) {
    if (d.zAt(x, y) > 0 || d.s.geo.data[(y * d.w + x) * 4 + 1]! < 200) continue; const bord = Math.max(P.drap.x0 - x, x - P.drap.x1, 0), k = .3 * smooth(92, 0, y - P.canal.y0) * smooth(64, 0, bord) * (y < P.canal.y1 ? .5 : 1), q = Math.floor(k * 14 + ((x + y) & 1 ? .25 : .75)) / 14;
    if (q > 0) { d.setMat(x, y, { emit: q }); d.tint(x, y, hex('ff9a50'), q * .5); }
  }
}

export function cour(): Deco { const d = new Deco(P.w, P.h); sol(d, rng(31)); canal(d, rng(5)); quai(d, rng(12)); fond(d, rng(8)); aileEst(d, rng(6)); aileOuest(d, rng(19)); loge(d); gree(d); lueur(d); return d; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('decor')) { savePng(ciel(), join(OUT, 'cour.sky.png')); savePng(disque(), join(OUT, 'cour.sun_disc.png')); savePng(loin(), join(OUT, 'cour.far.png')); savePng(milieu(), join(OUT, 'cour.mid.png')); }
  const d = cour(), bords = lisere(d); saveSurface(d.s, join(OUT, 'cour')); savePng(masque(d, bords), join(OUT, 'cour.sun.png'));
}
