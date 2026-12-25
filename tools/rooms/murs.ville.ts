/**
 * LA VILLE EN GRADINS : ses deux planches, lues par src/levels/murs.ville.ts. `npx tsx tools/rooms/murs.ville.ts [aperçus]`
 * Une colline de maisons, vue d'en bas, rang après rang ; un escalier la monte d'un bout à l'autre, jusqu'à une seule maison, tout en haut.
 */
import type { Pixels } from '../../src/core/types';
import { ETAT_VILLE, Q, VILLE, Ville } from '../../src/levels/murs.ville';
import { fbm, noise, rng, savePng, type Rng } from '../paint/kit';

const { w: W, h: H, rangs: RANGS, cx: CX } = VILLE, N = W * H;
/** pied de chaque rang au milieu, hauteur d'une maison, demi-largeur de la colline à cet étage, échelle des fenêtres */
const PIED = [232, 190, 164, 141, 122, 106, 92, 80, 70, 58], HAUT = [58, 46, 39, 34, 29, 25, 21, 18, 15, 0], DEMI = [260, 252, 246, 226, 200, 168, 134, 100, 66, 0], ECH = [1, .84, .72, .62, .54, .47, .41, .36, .32, 1];
/** L'escalier : où il passe à chaque rang, et sa largeur. */
const RAMPE = [240, 233, 246, 262, 268, 258, 245, 242, 250, 250], LARGE = [26, 20, 16, 13, 11, 10, 8, 7, 6, 0];
const CREPIS = [Q.ocre, Q.rose, Q.bleu, Q.orange, Q.pierre, Q.ocre, Q.rose, Q.pierre];
const ton = new Float32Array(N), mat = new Uint8Array(N), rang = new Uint8Array(N), genre = new Uint8Array(N), lueur = new Float32Array(N), pres = new Float32Array(N), plein = new Uint8Array(N), fen = new Uint8Array(N).fill(255);
interface Vitre { x: number; y: number; w: number; h: number; r: number; o: number }
const vitres: Vitre[] = [];
let R0 = 0;
const put = (x: number, y: number, m: number, t: number, g = 0) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; ton[i] = t; mat[i] = m; rang[i] = R0; plein[i] = 1; genre[i] = g; };
const ombre = (x: number, y: number, k: number) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; ton[y * W + x]! *= k; };
/** Pied d'un rang à cette abscisse : la colline s'arrondit vers ses bords. */
const pied = (r: number, x: number) => Math.round(PIED[r]! + ((x - CX) / 240) ** 2 * (16 - r * .3));

function vitre(x: number, y: number, w: number, h: number, o: { volets?: number; gens?: number; seuil?: boolean } = {}) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, Q.verre, .9 - (w > 3 && i === w >> 1 ? .5 : 0) - (h > 6 && j === h >> 1 ? .4 : 0) - j * .02, 255);
  // quelqu'un, à contre-jour, le bras levé
  if (o.gens !== undefined && w >= 5) { const u = x + 1 + o.gens % (w - 4), v = y + h - 1; for (const [a, b] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3], [0, 2], [2, 2], [3, 3], [3, 4]] as const) if (b < h && a + u < x + w) put(u + a, v - b, Q.noir, .3, 128); }
  if (o.volets) for (let j = 0; j < h; j++) for (let i = 0; i < o.volets; i++) { put(x - 1 - i, y + j, Q.volet, .74 - (j & 1) * .16); put(x + w + i, y + j, Q.volet, .74 - (j & 1) * .16); }
  if (o.seuil !== false && h > 3) for (let i = -1; i <= w; i++) put(x + i, y + h, Q.pierre, .92);
  vitres.push({ x, y, w, h, r: R0, o: 0 });
}
/** Un mur éclairé de face : crépi, taches, une chaîne d'angle, l'ombre sous le toit. */
function mur(x0: number, x1: number, y0: number, y1: number, m: number, sd: number, k = 0) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const nu = fbm(x * .09, y * .11, sd + 7, 3) > .66, j = (y % 3 === 0) || ((x + (y / 3 | 0) * 3) % 6 === 0); put(x, y, nu ? Q.pierre : m, (nu ? (j ? .4 : .62) : .72 + (fbm(x * .06, y * .08, sd, 3) - .5) * .42) + k - (x === x1 - 1 ? .26 : x === x0 ? -.1 : 0) - (y - y0 < 2 ? .28 - (y - y0) * .12 : 0)); }
}
function tuiles(x0: number, x1: number, y0: number, h: number, m: number, sd: number, pente = 0) {
  for (let j = 0; j < h; j++) { const rent = Math.round((h - 1 - j) * pente); for (let x = x0 - 1 + rent; x < x1 + 1 - rent; x++) { const q = j % 3, u = (x + (j / 3 | 0) * 2) % 4; put(x, y0 + j, m, .5 + (noise(x / 4 | 0, j / 3 | 0, sd) - .5) * .3 - (q === 2 ? .18 : 0) + (q === 0 ? .1 : 0) - (u === 0 ? .1 : 0) + (j === 0 ? .26 : 0)); } }
  for (let x = x0 - 1; x < x1 + 1; x++) put(x, y0 + h, Q.bois, .34);
}
function cheminee(x: number, y: number, e: number, m: number) { const w = Math.max(2, Math.round(4 * e)), h = Math.max(3, Math.round(9 * e)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y - j, m, .7 - (i === w - 1 ? .2 : 0) + (j === h - 1 ? .2 : 0)); for (let i = -1; i <= w; i++) put(x + i, y - h, Q.pierre, .86); }

function maison(r: number, x0: number, w: number, R: Rng) {
  const e = ECH[r]!, x1 = x0 + w, yb = pied(r, x0 + w / 2), h = Math.round(HAUT[r]! * R.range(.78, 1.2)), m = R.pick(CREPIS), sd = R.int(0, 9999), type = R.pick(['tuile', 'tuile', 'tuile', 'plat', 'pignon', 'creneaux'] as const), rt = Math.max(3, Math.round(h * .24)), y0 = yb - h, toit = R.chance(.72) ? Q.tuile : Q.ardoise;
  mur(x0, x1, y0, yb, m, sd);
  if (type === 'tuile') { if (R.chance(.8)) cheminee(x0 + R.int(1, Math.max(2, w - 5)), y0 - rt + 1, e, Q.pierre); tuiles(x0, x1, y0 - rt, rt, toit, sd, .25); }
  else if (type === 'pignon') { const mi = (x0 + x1) / 2, p = Math.round(w * .42); for (let j = 0; j < p; j++) { const d = (p - j) / p * w / 2; for (let x = Math.ceil(mi - w / 2 + (w / 2) * (1 - j / p) * 0 + (p - j) / p * w / 2); x < mi + w / 2 - d; x++) { const bord = x - (mi - w / 2 + d) < 1.5 || mi + w / 2 - d - x < 2.5; put(x, y0 - p + j, bord ? toit : m, bord ? .72 : .66 + (noise(x * .4, j * .4, sd) - .5) * .2); } } if (p > 7) vitre(Math.round(mi) - 1, y0 - Math.round(p * .42), Math.max(2, Math.round(4 * e)), Math.max(2, Math.round(5 * e)), { seuil: false }); }
  else if (type === 'creneaux') { for (let x = x0; x < x1; x++) { const c = Math.floor((x - x0) / Math.max(2, 4 * e)) % 2 === 0; for (let j = 0; j < Math.max(2, 4 * e); j++) if (c || j < 1) put(x, y0 - 1 - j, Q.pierre, .72 + (j > 1 ? .1 : 0)); } }
  else { for (let x = x0 - 1; x <= x1; x++) { put(x, y0 - 1, Q.pierre, .92); put(x, y0, Q.pierre, .5); } if (R.chance(.5)) cheminee(x0 + R.int(1, Math.max(2, w - 5)), y0 - 2, e, m); if (R.chance(.3) && e > .4) for (let i = 0; i < 3; i++) for (let j = 0; j < Math.round(5 * e); j++) for (let k = 0; k < Math.max(2, 4 * e); k++) put(x0 + 3 + i * 5 * e + k, y0 - 3 - j, Q.linge, .7 + .2 * (i & 1) - j * .03); }
  // les fenêtres : deux à trois rangées, bien alignées, une maison vit là
  const fw = Math.max(2, Math.round(5.4 * e)), fh = Math.max(2, Math.round(8 * e)), pasx = fw + Math.max(2, Math.round(6 * e)), pasy = fh + Math.max(2, Math.round(5 * e)), nx = Math.max(1, Math.floor((w - 2 + pasx - fw - 1) / pasx)), marge = Math.round((w - (nx * pasx - (pasx - fw))) / 2);
  for (let y = y0 + Math.max(2, Math.round(5 * e)); y + fh < yb - 1; y += pasy) for (let i = 0; i < nx; i++) if (R.chance(.92)) vitre(x0 + marge + i * pasx, y, fw, fh, { volets: e > .6 && R.chance(.7) ? (pasx - fw > 4 ? 2 : 1) : e > .5 && R.chance(.6) ? 1 : 0, ...(R.chance(.3) ? { gens: R.int(0, 3) } : {}) });
}
/** Ce qui retient un rang : un mur de soutènement et sa balustrade claire, qu'on devine entre deux toits. */
function terrasse(r: number, x0: number, x1: number) { for (let x = x0; x < x1; x++) { const y = pied(r, x), ep = Math.max(5, Math.round(16 * ECH[r]!)); for (let j = 0; j < ep + 16; j++) { const q = j % 4 === 0 || (x + (j / 4 | 0) * 4) % 9 === 0; put(x, y + j, Q.pierre, (q ? .4 : .58) + (noise(x * .2, j * .3, r) - .5) * .2); } put(x, y, Q.pierre, .96); put(x, y + 1, Q.pierre, .7); } }
/** Une volée de marches claires, d'un rang au suivant. */
function escalier(r: number) {
  const x0 = RAMPE[r]!, x1 = RAMPE[r + 1]!, l0 = LARGE[r]!, l1 = LARGE[r + 1]! || 5, y0 = Math.min(H, pied(r, x0)), y1 = pied(r + 1, x1), n = y0 - y1;
  for (let j = 0; j <= n; j++) { const k = j / n, c = x0 + (x1 - x0) * k, l = (l0 + (l1 - l0) * k) / 2, giron = r < 2 ? 4 : r < 5 ? 3 : 2; for (let x = Math.round(c - l) - 1; x <= Math.round(c + l); x++) { const bord = x < c - l || x >= c + l; put(x, y0 - j, bord ? Q.pierre : Q.marche, bord ? .8 : j % giron === 0 ? .38 : j % giron === 1 ? .98 : .8); } }
}
/** La coupole du théâtre, au rang 3 : tambour, colonnes, dôme côtelé, lanternon. */
function coupole(cx: number, r: number) {
  const yb = pied(r, cx); mur(cx - 27, cx + 27, yb - 34, yb, Q.pierre, 41); for (let i = 0; i < 9; i++) for (let y = yb - 31; y < yb - 4; y++) { put(cx - 25 + i * 6, y, Q.marche, .95); put(cx - 24 + i * 6, y, Q.marche, .7); }
  for (let i = 0; i < 8; i++) vitre(cx - 22 + i * 6, yb - 27, 3, 9, { seuil: false }); for (let x = cx - 29; x < cx + 29; x++) { put(x, yb - 35, Q.marche, 1); put(x, yb - 34, Q.marche, .6); }
  for (let j = 0; j < 20; j++) { const l = Math.sqrt(1 - (j / 20) ** 2) * 23; for (let x = Math.ceil(cx - l); x < cx + l; x++) { const u = (x - cx) / l, c = Math.asin(Math.max(-1, Math.min(1, u))) * 5; put(x, yb - 36 - j, Q.ardoise, .62 + (Math.abs(c - Math.round(c)) < .12 ? .24 : 0) - Math.abs(u) * .2 - (j < 2 ? .2 : 0)); } }
  for (let j = 0; j < 8; j++) for (let x = -3; x < 3; x++) put(cx + x, yb - 56 - j, x === -3 || x === 2 || j > 5 ? Q.marche : Q.verre, .9, x === -3 || x === 2 || j > 5 ? 0 : 255); vitres.push({ x: cx - 2, y: yb - 61, w: 4, h: 6, r: R0, o: 0 }); for (let j = 0; j < 5; j++) put(cx, yb - 64 - j, Q.pierre, .9);
}
/** Le clocher sans cloche. */
function clocher(cx: number, r: number) { const yb = pied(r, cx), h = 54; mur(cx - 6, cx + 7, yb - h, yb, Q.pierre, 19); for (let j = 0; j < 12; j++) for (let x = -3; x < 4; x++) if (j < 9 || Math.abs(x) < 13 - j) put(cx + x, yb - h + 16 - j, Q.vide, .2); for (let x = -8; x < 9; x++) { put(cx + x, yb - h, Q.marche, .95); put(cx + x, yb - h + 20, Q.marche, .8); } for (let j = 0; j < 12; j++) for (let x = Math.ceil(-7 + j * .58); x < 8 - j * .58; x++) put(cx + x, yb - h - 1 - j, Q.tuile, .6 - (x > 2 ? .16 : 0) + (j % 3 === 0 ? .1 : 0)); vitre(cx - 1, yb - h + 28, 3, 5); }
/** Les deux cheminées de la fonderie, et sa halle. */
function fonderie(cx: number, r: number) { const yb = pied(r, cx); for (const [dx, h] of [[-19, 62], [-8, 52]] as const) for (let j = 0; j < h; j++) { const l = 3.4 - j / h * 1.1; for (let x = Math.ceil(-l); x <= l; x++) put(cx + dx + x, yb - j, Q.orange, .5 + (j % 4 === 0 ? -.14 : 0) + (x < 0 ? .12 : -.06) + (j > h - 3 ? .3 : 0)); } mur(cx - 24, cx + 26, yb - 30, yb, Q.orange, 63); for (let d = 0; d < 5; d++) for (let j = 0; j < 7; j++) for (let x = 0; x < 10 - j; x++) put(cx - 24 + d * 10 + x, yb - 30 - j, Q.ardoise, .64 - (x === 0 ? -.2 : 0)); for (let i = 0; i < 4; i++) vitre(cx - 20 + i * 11, yb - 24, 6, 10); }
/** L'arbre nu du haut : on l'a déjà vu, tout près. */
function arbre(x: number, y: number, h: number, R: Rng) { const br = (a: number, b: number, d: number, l: number) => { for (let k = 0; k < l; k++) { a += Math.cos(d) * .9; b -= Math.sin(d) * .9; put(a, b, Q.noir, .5); if (l > h * .4 && k < l * .6) put(a + 1, b, Q.noir, .4); } if (l > 3) for (const s of [-1, 1]) br(a, b, d + s * R.range(.3, .75), l * R.range(.55, .75)); }; br(x, y, 1.5, h * .45); }

/** Tout en haut : la maison. Deux volets fermés, percés chacun d'un losange ; une porte, une treille, un toit qu'on reconnaît. */
function laMaison() {
  R0 = 9; const cx = 250, yb = PIED[9]!; terrasse(9, cx - 34, cx + 36); mur(cx - 15, cx + 17, yb - 24, yb, Q.ocre, 5);
  for (let x = cx - 34; x < cx + 36; x++) if ((x - cx) % 3 === 0 && (x < cx - 15 || x > cx + 17)) for (let j = 1; j < 4; j++) put(x, yb - j, Q.pierre, .7); for (let x = cx - 34; x < cx + 36; x++) if (x < cx - 15 || x > cx + 17) put(x, yb - 4, Q.pierre, .95);
  cheminee(cx + 9, yb - 32, .9, Q.pierre); tuiles(cx - 16, cx + 18, yb - 33, 9, Q.tuile, 77, .3);
  // la fenêtre, plus grande que ce qu'on verrait de si loin : c'est la seule que tout le monde regarde
  for (let j = 0; j < 11; j++) for (let i = 0; i < 12; i++) { const u = i % 6, mi = i < 6 ? 2.5 : 8.5, los = Math.abs(i - mi) + Math.abs(j - 5) * .8 < 1.9; put(cx - 9 + i, yb - 20 + j, los ? Q.vide : Q.bois, los ? 0 : .78 - (u === 5 ? .4 : 0) - (u === 0 ? -.12 : 0) - (j === 0 || j === 10 ? .2 : 0)); }
  for (let i = -1; i < 13; i++) { put(cx - 9 + i, yb - 9, Q.pierre, 1); put(cx - 9 + i, yb - 21, Q.pierre, .9); }
  for (let j = 0; j < 14; j++) for (let i = 0; i < 7; i++) put(cx + 7 + i, yb - 1 - j, Q.bois, j === 13 && (i === 0 || i === 6) ? .2 : .56 - (i % 2 ? .14 : 0)); arbre(cx - 24, yb - 2, 19, rng(12));
}

// ── du plus loin au plus près ──
laMaison();
for (let r = 8; r >= 0; r--) {
  R0 = r; const R = rng(700 + r * 37), d = DEMI[r]!, x0 = Math.max(-6, CX - d), x1 = Math.min(W + 6, CX + d); terrasse(r, Math.max(0, Math.round(x0)), Math.min(W, Math.round(x1)));
  const larg = LARGE[r]! / 2 + 2, c = RAMPE[r]!;
  for (const [a, b] of [[x0, c - larg], [c + larg, x1]] as const) for (let x = Math.round(a); x < b - 5;) { let w = Math.round(R.range(26, 52) * ECH[r]!); if (b - (x + w) < 12 * ECH[r]! + 4) w = Math.round(b - x); if (R.chance(.1) && r > 0) { if (R.chance(.5)) arbre(x + w / 2, pied(r, x), 30 * ECH[r]!, R); x += Math.round(w * .5); continue; } maison(r, x, w, R); x += w + (R.chance(.3) ? Math.max(1, Math.round(3 * ECH[r]!)) : 0); }
  if (r === 3) coupole(118, 3); if (r === 4) clocher(352, 4); if (r === 2) fonderie(398, 2);
  escalier(r);
}
// une fenêtre cachée par le toit d'en bas ne compte pas
const vues = vitres.filter(v => { let n = 0; for (let j = 0; j < v.h; j++) for (let i = 0; i < v.w; i++) { const X = v.x + i, Y = v.y + j; if (X >= 0 && X < W && Y >= 0 && Y < H && rang[Y * W + X] === v.r && genre[Y * W + X]! >= 128) n++; } return n > 0; });
const nette = (v: Vitre) => { for (let j = 0; j < v.h; j++) for (let i = 0; i < v.w; i++) if (rang[(v.y + j) * W + v.x + i] !== v.r || genre[(v.y + j) * W + v.x + i]! < 128) return false; return v.w > 3; }, nettes = vues.filter(nette);
// l'ordre des réponses : une seule, à droite de la grille, dans le noir, avec quelqu'un dedans ; quelques-unes, loin l'une de l'autre ; puis toutes, de proche en proche et au hasard
const RO = rng(4), une = nettes.reduce((a, b) => (Math.hypot(b.x - 297, (b.y - 148) * 2) < Math.hypot(a.x - 297, (a.y - 148) * 2) ? b : a)); une.o = 0;
const dix: Vitre[] = []; for (const [x, y] of [[186, 150], [96, 158], [262, 92], [420, 150], [150, 108], [336, 104], [36, 176], [225, 74], [452, 184], [178, 166]]) { const v = nettes.filter(q => q !== une && !dix.includes(q)).reduce((a, b) => (Math.hypot(b.x - x!, b.y - y!) < Math.hypot(a.x - x!, a.y - y!) ? b : a)); v.o = dix.length + 1; dix.push(v); }
const reste = vues.filter(v => v !== une && !dix.includes(v)).map(v => ({ v, k: Math.hypot(v.x - une.x, (v.y - une.y) * 1.6) / 300 + RO() * .8 })).sort((a, b) => a.k - b.k); reste.forEach((q, n) => { q.v.o = 11 + Math.floor(n / reste.length * 243); });
for (const v of vues) {
  const e = ECH[v.r]!, ray = 3 + 9 * e; for (let y = Math.floor(v.y - ray); y < v.y + v.h + ray * 1.3; y++) for (let x = Math.floor(v.x - ray); x < v.x + v.w + ray; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (rang[i] !== v.r || !plein[i]) continue; const dx = Math.max(v.x - x, 0, x - v.x - v.w + 1), dy = Math.max(v.y - y, 0, y - v.y - v.h + 1), dans = dx === 0 && dy === 0; if (genre[i]! >= 128 && !dans) continue;
    const g = dans ? 1 : Math.max(0, 1 - Math.hypot(dx, dy * (y > v.y ? .75 : 1.1)) / ray) ** 1.5; if (g > lueur[i]!) { lueur[i] = g; fen[i] = v.o; }
  }
}
// l'air : plus près de la colline, plus clair quand elle s'allume
const tete = Array.from({ length: W }, (_, x) => { let y = 0; while (y < H && !plein[y * W + x]) y++; return y; });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!plein[y * W + x]) { let d = 1e9; for (let u = -60; u <= 60; u++) { const X = x + u; if (X < 0 || X >= W || tete[X]! >= H) continue; d = Math.min(d, Math.hypot(u, Math.max(0, tete[X]! - y))); } pres[y * W + x] = Math.max(0, 1 - d / 84) ** 1.8; }
const a: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) }, b: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) };
for (let i = 0; i < N; i++) { a.data.set([plein[i] ? Math.max(0, Math.min(1, ton[i]!)) * 255 : 0, plein[i] ? mat[i]! + rang[i]! * 16 : 0, plein[i] ? fen[i]! : 0, 255], i * 4); b.data.set([lueur[i]! * 255, genre[i]!, pres[i]! * 255, 255], i * 4); }
savePng(a, 'public/art/rooms/murs.ville_a.png'); savePng(b, 'public/art/rooms/murs.ville_b.png'); console.log(vues.length, 'fenêtres');

const sortie = process.argv[2];
if (sortie) {
  const v = new Ville({ a, b }), e = ETAT_VILLE(), vue = (nom: string) => { v.composer(e); savePng({ w: W, h: H, data: v.vu }, `${sortie}/${nom}.png`, 2); };
  vue('repos'); for (const k of [.2, .4, .6, .8, 1]) { e.leve = k; vue(`leve${k * 10}`); } e.leve = 0; e.x = 60; vue('gauche'); e.x = 240; e.grille = 0;
  e.fenetres.fill(0).fill(1, 0, 11); e.air = .08; vue('dix'); e.fenetres.fill(1, 0, 90); e.air = .4; vue('cent'); e.fenetres.fill(1); e.air = 1; vue('mille');
  let t = performance.now(); for (let i = 0; i < 60; i++) v.composer(e); console.log(((performance.now() - t) / 60).toFixed(2), 'ms');
}
