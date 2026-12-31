/** LES DÉCORS DES PASSAGES : ciel, gradins de la ville, objets qui tombent. Tout est peint en tons (0 = noir, 1 = lumière) puis passé dans une rampe, tramé. */
import { bayer, BAYER, blendOpaque, Buf, clamp, expand, fbm, hash, hex, mix, noise, RAMP, rng, smooth, ramp, type Color } from '../gfx';
export type Pt = readonly [number, number];
export const SOIR = expand(RAMP.pierre, 3), FOND = expand(ramp('07060f 141036 241c5c 3a2f86 6a5aa8 a884b0 e0a878 ffe0a0'), 3), CENDRE = expand(ramp('060608 15151b 2a2a33 44444d 65656c 8f8f93 c2c1c0 f2f0ea'), 3);
export const teinte = (R: Uint32Array, t: number, x: number, y: number, d = 1.05): Color => { const n = R.length - 1, v = Math.round(t * n + (bayer(x, y) - .5) * d); return R[v < 0 ? 0 : v > n ? n : v]!; };
/** La trame de `teinte` et son arrondi, tout faits : `t * n + GRAIN[…] | 0` donne la même case, bornes comprises, sans appel. */
export const GRAIN = Float64Array.from(BAYER, v => (v - .5) * 1.05 + .5);
/** exp(-d), lu dans une table : un point lumineux se demande des centaines de milliers de fois par image. */
export const FONTE = Float32Array.from({ length: 1025 }, (_, i) => Math.exp(-i / 128)); export const fonte = (d: number) => d >= 8 ? 0 : FONTE[(d * 128 + .5) | 0]!;
/** Pose sur la ligne `y` des tons déjà calculés (`de` : où ils commencent dans `T`), tramés. */
export function ligne(b: Buf, y: number, T: Float32Array, de: number, R: Uint32Array, x0 = 0, x1 = b.w, tx = 0, ty = y, k = 1) { const n = R.length - 1, B = (ty & 7) << 3, o = y * b.w, px = b.px; for (let x = x0; x < x1; x++) { const v = T[de + x]! * k * n + GRAIN[B | (x + tx & 7)]! | 0; px[o + x] = R[v < 0 ? 0 : v > n ? n : v]!; } }

/** Le grand ciel et son soleil. `hor` : l'horizon, à l'écran. */
export class Ciel {
  private readonly t: Float32Array; private readonly w: number;
  constructor(readonly sx: number, readonly hor: number, readonly r: number, readonly marge = 60, haut = 0, private readonly h = 270 + haut, private readonly haut0 = haut) {
    this.w = 480 + marge * 2; this.t = new Float32Array(this.w * this.h); const H = hor + haut;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = i - marge - sx, y = j - H, low = clamp(1 - j / H); let t: number;
      if (y < 0) {
        const r0 = Math.hypot(x * .62, y * 1.05); t = .84 * Math.exp(-r0 / 98) + .3 * Math.exp(-low * 3.1) + .05; const X = i * .011 + 3, band = fbm(X, j * .1, 5, 4), under = fbm(X, (j + 1.6) * .1, 5, 4);
        if (band > .52) { const k = smooth(.52, .62, band); t = mix(t, t * .6 + .02, k * .8); if (under < band - .02) t += .13 * Math.exp(-r0 / 130) * k; }
        const d = Math.hypot(x, y + r * .42); if (d < r) t = Math.max(t, (d > r - 1.5 ? .9 : 1.03) - .12 * smooth(30, 0, -y) + (-y < 20 && noise(i * .03, j * .9, 7) > .62 ? -.1 : 0));
      } else t = .62 * Math.exp(-((y / 70) ** 1.4)) * Math.exp(-((x / 300) ** 2)) + .12 + (noise(i * .05, j * .5, 3) - .5) * .1;
      this.t[j * this.w + i] = t;
    }
  }
  draw(b: Buf, dx: number, dy = 0, force = 1, R = SOIR) { dx = Math.round(dx); dy = Math.round(dy); const g = clamp(dx + this.marge, 0, this.w - b.w); for (let y = 0; y < b.h; y++) { const j = y + dy + this.haut0; if (j < 0 || j >= this.h) b.px.fill(R[0]!, y * b.w, y * b.w + b.w); else ligne(b, y, this.t, j * this.w + g, R, 0, b.w, dx, y + dy, force); } }
}

const dedans = (p: readonly Pt[], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** Un plan découpé, plus large que l'écran. `m` : 0 rien, 1 matière, 2 fenêtre. `t` : écart de ton. */
export interface Fenetre { x: number; y: number; w: number; h: number; qui: number; /** instant où elle se ferme */ a: number }
export class Plan {
  readonly m: Uint8Array; readonly t: Float32Array; readonly fen: Fenetre[] = []; private bords: Uint8Array | null = null;
  constructor(readonly w: number, readonly h: number) { this.m = new Uint8Array(w * h); this.t = new Float32Array(w * h); }
  pix(x: number, y: number, t: number, m = 1) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.m[y * this.w + x] = m; this.t[y * this.w + x] = t; } }
  rect(x: number, y: number, w: number, h: number, t = 0, m = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.pix(x + i, y + j, t, m); }
  poly(p: readonly Pt[], t = 0, m = 1) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(this.w - 1, x1); x++) if (dedans(p, x + .5, y + .5)) this.pix(x, y, t, m); }
  plein(x: number, y: number) { return x >= 0 && x < this.w && y >= 0 && (y >= this.h || this.m[y * this.w + x]! > 0); }
  /** 1 : rien au-dessus, 2 : rien à gauche, 4 : rien à droite, 8 : rien deux au-dessus */
  get bord() { if (this.bords) return this.bords; const b = this.bords = new Uint8Array(this.w * this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.m[y * this.w + x]) b[y * this.w + x] = (this.plein(x, y - 1) ? 0 : 1) | (this.plein(x - 1, y) ? 0 : 2) | (this.plein(x + 1, y) ? 0 : 4) | (this.plein(x, y - 2) ? 0 : 8); return b; }
  neuf() { this.bords = null; }
  /** (sx, sy) : la lumière, à l'écran. `fond` : ton de la matière ; `voile` : la brume dorée autour du soleil ; `fil` : son liseré. */
  draw(b: Buf, cam: number, y0: number, o: { R: Uint32Array; R2?: Uint32Array; k2?: number; fond: number; voile?: number; portee?: number; fil: number; sx: number; sy: number; fen?: (f: Fenetre) => { k: number; ouvert: number } }) {
    cam = Math.round(cam); y0 = Math.round(y0); const B = this.bord, P = 1 / (o.portee ?? 110), M = this.m, T = this.t, px = b.px, W = this.w, { sx, sy, fond, fil, R } = o, R2 = o.k2 ? o.R2 : undefined, k2 = o.k2 ?? 0, voile = o.voile ?? 0, n = R.length - 1, x0 = Math.max(0, -cam), x1 = Math.min(b.w, W - cam);
    for (let y = Math.max(0, y0); y < Math.min(b.h, y0 + this.h); y++) { const dy2 = (y - sy) ** 2, r = (y - y0) * W + cam, o0 = y * b.w, by = (y & 7) << 3, dessus = sy < y + 40; for (let x = x0; x < x1; x++) {
      const i = r + x; if (!M[i]) continue; const e = B[i]!; let t = fond + T[i]!; if (voile || e) { const dx = x - sx, g = fonte(Math.sqrt(dx * dx + dy2) * P); t += voile * g; if (e) t += fil * (.25 + g * 1.1) * Math.min(1, (e & 1 && dessus ? .8 : e & 8 ? .3 : 0) + (dx > 0 ? e & 2 : e & 4 ? 2 : 0) * .45); }
      const v = t * n + GRAIN[by | (x + cam & 7)]! | 0; px[o0 + x] = (R2 && bayer(x + 3, y + 5) < k2 ? R2 : R)[v < 0 ? 0 : v > n ? n : v]!;
    } }
    if (o.fen) for (const f of this.fen) { const X = f.x - cam, Y = f.y + y0; if (X > b.w || X + f.w < 0) continue; const { k, ouvert } = o.fen(f); if (f.w > 5 && k * ouvert > .02) for (let j = -16; j < f.h + 16; j++) for (let i = -18; i < f.w + 18; i++) { const x = X + i, y = Y + j, ex = i < 0 ? -i : i > f.w ? i - f.w : 0, ey = j < 0 ? -j : j > f.h ? j - f.h : 0, d = Math.sqrt(ex * ex + ey * ey) / 17; if (d <= 0 || d >= 1 || x < 0 || y < 0 || x >= b.w || y >= b.h || !this.plein(x + cam, y - y0)) continue; const q = (1 - d) ** 2 * .34 * k * ouvert; b.blend(x, y, o.R[Math.round(o.R.length * .74)]!, Math.floor(q * 12 + bayer(x, y)) / 12); } fenetre(b, X, Y, f, k, ouvert, o.R); }
  }
}
/** Une fenêtre habitée : la lumière, quelqu'un, puis les deux volets qui se rabattent. */
function fenetre(b: Buf, X: number, Y: number, f: Fenetre, k: number, ouvert: number, R: Uint32Array) {
  const mi = f.w / 2, jour = Math.round(mi * ouvert);
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) {
    const c = Math.abs(i + .5 - mi); let t = (.8 - .16 * j / f.h + .12 * (1 - c / mi)) * k; const u = i + .5 - mi - (f.qui % 3 - 1) * 1.6, v = j - f.h * .44;
    if (f.qui > 0 && f.w > 5 && (Math.hypot(u, v * .92) < 2.7 || (v > 2 && Math.abs(u) < 4.6 - Math.max(0, 4 - v) * .8))) t *= .14; else if (f.w > 5 && (i === Math.floor(mi) || j === Math.round(f.h * .3))) t *= .55;
    if (c > jour) t = .16 + (j % 3 === 0 ? -.05 : 0) + (c < jour + 1 ? .16 * k : 0); else if (ouvert < .02) t = .3 * k;
    b.set(X + i, Y + j, teinte(R, t, X + i, Y + j, .7));
  }
  // les volets ouverts, contre le mur
  const L = Math.round(mi * ouvert); if (L > 0 && f.w > 5) for (let j = 0; j < f.h; j++) for (let i = 1; i <= L; i++) for (const x of [X - i, X + f.w - 1 + i]) b.set(x, Y + j, teinte(R, .14 + (j % 3 === 0 ? -.05 : 0) + .1 * k * (i === 1 ? 1 : .3), x, Y + j, .7));
}

/** Une rangée de maisons. `taille` : largeur et hauteur ordinaires. */
export function maisons(w: number, h: number, seed: number, taille: [number, number, number, number], o: { fen?: 'points' | 'vraies'; trous?: readonly [number, number][]; toit?: number } = {}): Plan {
  const p = new Plan(w, h), R = rng(seed); let x = -6;
  while (x < w) {
    const L = Math.round(mix(taille[0], taille[1], R())), H = Math.round(mix(taille[2], taille[3], R() ** 1.3)), y = h - H, trou = o.trous?.find(([a, z]) => x + L > a && x < z); if (trou) { x = trou[1]; continue; }
    const base = (R() - .5) * .045; for (let j = y; j < h; j++) for (let i = x; i < x + L; i++) { const ch = o.fen === 'vraies' ? (hash(Math.floor((i + (Math.floor(j / 5) % 2) * 5) / 10), Math.floor(j / 5), seed) - .5) * .035 - (j % 5 === 0 ? .018 : 0) : 0; p.pix(i, j, base + ch); }
    const kind = R(); // toit
    if (kind < .5) { const r = Math.min(L * .42, 9 + R() * 12) * (o.toit ?? 1), a = 2 + R() * 2; p.poly([[x - a, y + 1], [x + L * .5, y - r], [x + L + a, y + 1]], base - .035); }
    else if (kind < .72) { p.rect(x - 1, y - 2, L + 2, 2, base - .02); for (let i = x; i < x + L; i += 5) p.rect(i, y - 4, 2, 2, base - .02); }
    else if (kind < .86 && L > 14) { const r = L * .36; for (let j = 0; j < r; j++) { const q = Math.sqrt(r * r - (r - j) ** 2); p.rect(Math.round(x + L / 2 - q), y - Math.round(r) + j, Math.round(q * 2), 1, base - .02); } p.rect(Math.round(x + L / 2), y - Math.round(r) - 4, 1, 5, base); }
    else p.poly([[x - 2, y + 1], [x + L * .25, y - 7], [x + L * .8, y - 7], [x + L + 2, y + 1]], base - .03);
    if (R() < .55) { const cx = Math.round(x + L * (.2 + R() * .6)); p.rect(cx, y - 14, 3 + (o.fen === 'vraies' ? 3 : 0), 14, base - .01); }
    if (o.fen === 'points') for (let j = y + 4; j < h - 4; j += 7) for (let i = x + 3; i < x + L - 4; i += 6) if (R() < .3) p.fen.push({ x: i, y: j, w: 2, h: 3, qui: 0, a: 1e9 });
    if (o.fen === 'vraies') {
      const bois = R() < .5, etage = 34; for (let j = h - 46; j > y + 6; j -= etage) { p.rect(x, j, L, 1, base + .07); p.rect(x, j + 1, L, 2, base - .05); }
      if (bois) for (let j = h - 46; j - etage > y - 4; j -= etage) for (let i = x + 1; i < x + L - 26; i += 27) { p.rect(i, j - etage + 3, 2, etage - 3, base - .055); if (R() < .4) for (let q = 0; q < etage - 4; q++) p.rect(i + 2 + Math.round(q * .72), j - 1 - q, 2, 1, base - .055); }
      for (let j = y + 4; j < h; j += 6) { p.rect(x, j, 5 + (j / 6 | 0) % 2 * 3, 5, base + .025); p.rect(x + L - 5 - (j / 6 | 0) % 2 * 3, j, 5 + (j / 6 | 0) % 2 * 3, 5, base + .03); }
      const dx = Math.round(x + L * (.25 + R() * .4)); p.poly([[dx - 2, h], [dx - 2, h - 28], [dx + 2, h - 34], [dx + 15, h - 34], [dx + 19, h - 28], [dx + 19, h]], base + .05); p.poly([[dx, h], [dx, h - 27], [dx + 4, h - 32], [dx + 13, h - 32], [dx + 17, h - 27], [dx + 17, h]], base - .07); for (const i of [4, 9, 13]) p.rect(dx + i, h - 30, 1, 30, base - .1); p.rect(dx - 5, h - 2, 27, 2, base + .06);
      for (let j = h - 46 - 26; j > y + 4; j -= etage) for (let i = x + 11; i < x + L - 20; i += 27) if (R() < .74) { p.fen.push({ x: i, y: j, w: 12, h: 17, qui: R() < .6 ? 1 + Math.floor(R() * 6) : 0, a: 1e9 }); p.rect(i - 2, j + 17, 16, 2, base + .08); p.rect(i - 1, j - 2, 14, 2, base + .04); }
    }
    x += L + (R() < .3 ? Math.round(R() * 4) : 0);
  }
  return p;
}

// ───── ce qu'on jette par les fenêtres ─────
export interface Forme { w: number; h: number; plein: readonly (readonly Pt[])[]; vide?: readonly (readonly Pt[])[]; /** lignes creusées */ raies?: readonly [number, number, number, number][] }
const R4 = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const rond = (x: number, y: number, r: number, n = 14): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r] as Pt);
const rayon = (x: number, y: number, a: number, r: number, e = 1.1): Pt[] => [[x - Math.sin(a) * e, y + Math.cos(a) * e], [x + Math.cos(a) * r - Math.sin(a) * e, y + Math.sin(a) * r + Math.cos(a) * e], [x + Math.cos(a) * r + Math.sin(a) * e, y + Math.sin(a) * r - Math.cos(a) * e], [x + Math.sin(a) * e, y - Math.cos(a) * e]];
export const FORMES: Record<string, Forme> = {
  chaise: { w: 17, h: 32, plein: [R4(0, 0, 3, 32), R4(0, 1, 14, 3), R4(0, 7, 14, 2.4), R4(11, 0, 2.6, 17), R4(0, 16, 17, 3.4), R4(14, 17, 3, 15), R4(2, 25, 13, 2)] },
  table: { w: 52, h: 27, plein: [R4(0, 0, 52, 5), R4(4, 4, 4.4, 23), R4(44, 4, 4.4, 23), R4(6, 5, 40, 3)] },
  porte: { w: 25, h: 52, plein: [R4(0, 0, 25, 52)], raies: [[4, 4, 21, 4], [4, 4, 4, 22], [21, 4, 21, 22], [4, 22, 21, 22], [4, 28, 21, 28], [4, 28, 4, 47], [21, 28, 21, 47], [4, 47, 21, 47], [21, 25, 22, 25]] },
  volet: { w: 15, h: 32, plein: [R4(0, 0, 15, 32)], raies: [4, 7, 10, 13, 19, 22, 25, 28].map(y => [3, y, 12, y] as [number, number, number, number]) },
  planche: { w: 78, h: 6, plein: [R4(0, 0, 78, 6)], raies: [[8, 2, 44, 2], [50, 4, 74, 4]] },
  poutre: { w: 112, h: 9, plein: [R4(0, 0, 112, 9)], raies: [[6, 3, 60, 3], [40, 6, 104, 6]] },
  caisse: { w: 26, h: 23, plein: [R4(0, 0, 26, 23)], raies: [[0, 7, 26, 7], [0, 15, 26, 15], [3, 0, 3, 23], [22, 0, 22, 23]] },
  tonneau: { w: 24, h: 31, plein: [[[4, 0], [20, 0], [23, 8], [24, 15.5], [23, 23], [20, 31], [4, 31], [1, 23], [0, 15.5], [1, 8]]], raies: [[2, 6, 22, 6], [1, 7, 22, 7], [1, 23, 22, 23], [2, 24, 22, 24]] },
  roue: { w: 36, h: 36, plein: [rond(18, 18, 18, 22), ...[]], vide: [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * 6.283, q = .3; return [[18 + Math.cos(a + q) * 5.5, 18 + Math.sin(a + q) * 5.5], [18 + Math.cos(a + .1) * 14.6, 18 + Math.sin(a + .1) * 14.6], [18 + Math.cos(a + .39) * 14.9, 18 + Math.sin(a + .39) * 14.9], [18 + Math.cos(a + .68) * 14.6, 18 + Math.sin(a + .68) * 14.6], [18 + Math.cos(a + .785 - q + .1) * 5.5, 18 + Math.sin(a + .785 - q + .1) * 5.5]] as Pt[]; }) },
  echelle: { w: 15, h: 74, plein: [R4(0, 0, 3, 74), R4(12, 0, 3, 74), ...[6, 17, 28, 39, 50, 61].map(y => R4(1, y, 13, 2.6))] },
  lit: { w: 48, h: 36, plein: [R4(0, 0, 3.4, 36), R4(44.6, 0, 3.4, 36), R4(0, 3, 48, 3.4), R4(0, 21, 48, 4), ...[9, 16, 23, 30, 37].map(x => R4(x, 5, 2.2, 17))] },
  armoire: { w: 40, h: 62, plein: [[[-2, 0], [42, 0], [40, 5], [40, 62], [35, 62], [35, 58], [5, 58], [5, 62], [0, 62], [0, 5]]], raies: [[20, 6, 20, 56], [4, 9, 17, 9], [4, 9, 4, 53], [17, 9, 17, 53], [4, 53, 17, 53], [23, 9, 36, 9], [23, 9, 23, 53], [36, 9, 36, 53], [23, 53, 36, 53], [18, 31, 18, 34], [22, 31, 22, 34]] },
  charrette: { w: 104, h: 40, plein: [R4(0, 10, 72, 7), R4(3, 0, 3, 12), R4(20, 1, 3, 11), R4(38, 0, 3, 12), R4(56, 1, 3, 11), R4(68, 0, 3, 12), R4(1, 3, 70, 3), [[70, 11], [104, 5], [104, 8], [70, 16]], rond(30, 25, 15, 20)], vide: [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * 6.283; return [[30 + Math.cos(a + .35) * 4.4, 25 + Math.sin(a + .35) * 4.4], [30 + Math.cos(a + .14) * 12, 25 + Math.sin(a + .14) * 12], [30 + Math.cos(a + .52) * 12.4, 25 + Math.sin(a + .52) * 12.4], [30 + Math.cos(a + .9) * 12, 25 + Math.sin(a + .9) * 12], [30 + Math.cos(a + .7) * 4.4, 25 + Math.sin(a + .7) * 4.4]] as Pt[]; }) },
  banc: { w: 46, h: 15, plein: [R4(0, 0, 46, 4), R4(5, 3, 4, 12), R4(37, 3, 4, 12), R4(8, 8, 30, 2.4)] },
  seau: { w: 14, h: 14, plein: [[[0, 0], [14, 0], [11.6, 14], [2.4, 14]]], raies: [[1, 3, 13, 3]] },
  cadre: { w: 27, h: 33, plein: [R4(0, 0, 27, 33)], vide: [R4(4, 4, 19, 25)] },
  plume: { w: 31, h: 11, plein: [[[4, 6.4], [6, 4.4], [9, 2.8], [13, 1.4], [18, .5], [23, .6], [27, 1.6], [30.6, 3.4], [28, 4.8], [26.6, 6], [24.6, 6.4], [23.4, 7.8], [19, 8.8], [17.6, 8.2], [15.6, 9.4], [10, 9], [6.4, 8]], [[0, 9], [4, 6.6], [6, 6.6], [6, 7.6], [1, 10]]], raies: [[5, 7, 9, 6], [9, 6, 15, 5], [15, 5, 22, 4], [22, 4, 28, 3]] },
};
export interface Piece { w: number; h: number; ax: number; ay: number; m: Uint8Array }
/** Une forme tournée, en pixels. m : 0 rien, 1 matière, 2 raie. (ax, ay) : son milieu. */
export function tourner(f: Forme, a: number, sy = 1): Piece {
  const c = Math.cos(a), s = Math.sin(a), hw = f.w / 2 + 2, hh = f.h / 2 * sy, W = Math.ceil(Math.abs(c) * hw + Math.abs(s) * hh) + 1, H = Math.ceil(Math.abs(s) * hw + Math.abs(c) * hh) + 1, w = W * 2 + 1, h = H * 2 + 1, m = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = i - W, Y = j - H, u = X * c + Y * s + f.w / 2, v = (-X * s + Y * c) / sy + f.h / 2; if (!f.plein.some(p => dedans(p, u, v)) || f.vide?.some(p => dedans(p, u, v))) continue; let q = 1;
    if (f.raies) for (const [x0, y0, x1, y1] of f.raies) if (u > Math.min(x0, x1) - .5 && u < Math.max(x0, x1) + .5 && v > Math.min(y0, y1) - .5 && v < Math.max(y0, y1) + .5) { q = 2; break; } m[j * w + i] = q;
  }
  return { w, h, ax: W, ay: H, m };
}
export function poser(b: Buf, p: Piece, x: number, y: number, o: { R: Uint32Array; fond: number; fil: number; sx: number; sy: number; portee?: number; voile?: number }) {
  const X0 = Math.round(x) - p.ax, Y0 = Math.round(y) - p.ay, on = (i: number, j: number) => i >= 0 && j >= 0 && i < p.w && j < p.h && p.m[j * p.w + i]! > 0;
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const q = p.m[j * p.w + i]!; if (!q) continue; const X = X0 + i, Y = Y0 + j; if (X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue; const dx = o.sx - X, dy = o.sy - Y, D = Math.sqrt(dx * dx + dy * dy) || 1, g = fonte(D / (o.portee ?? 110)), e = on(Math.round(i + dx / D * 1.2), Math.round(j + dy / D * 1.2)) ? 0 : 1; b.px[Y * b.w + X] = teinte(o.R, o.fond + (q === 2 ? -.045 : 0) + (o.voile ?? .1) * g + e * o.fil * (.22 + g), X, Y); }
}
/** Nuage de poussière. */
export interface Grain { x: number; y: number; vx: number; vy: number; t: number; d: number }
export const poudre = (l: Grain[], x: number, y: number, large: number, n: number, R: () => number, force = 1) => { for (let i = 0; i < n; i++) l.push({ x: x + (R() - .5) * large, y: y - R() * 3, vx: (R() - .5) * 46 * force, vy: -(6 + R() * 26) * force, t: 0, d: .5 + R() * .9 }); };
export function grains(b: Buf, l: Grain[], dt: number, cam: number, R: Uint32Array, sx: number, sy: number) { for (let i = l.length - 1; i >= 0; i--) { const g = l[i]!; g.t += dt; if (g.t > g.d) { l.splice(i, 1); continue; } g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= .96; g.vy = g.vy * .95 + 14 * dt; const X = Math.round(g.x - cam), Y = Math.round(g.y), k = 1 - g.t / g.d; if (X >= 0 && Y >= 0 && X < b.w && Y < b.h && bayer(X, Y) < k) b.set(X, Y, teinte(R, .28 + .6 * Math.exp(-Math.hypot(X - sx, Y - sy) / 110) * k, X, Y)); } }
export function noir(b: Buf, k: number, c: Color = 0xff000000) { if (k <= 0) return; if (k >= 1) { b.clear(c); return; } const L = PALIERS; for (let i = 0; i < 64; i++) L[i] = Math.round(Math.min(1, Math.floor(k * 10 + BAYER[i]!) / 10) * 256); for (let y = 0, i = 0; y < b.h; y++) { const B = (y & 7) << 3; for (let x = 0; x < b.w; x++, i++) { const q = L[B | (x & 7)]!; if (q) b.px[i] = blendOpaque(b.px[i]!, c, q); } } }
const PALIERS = new Uint16Array(64);
/** Où tombe la vignette, et de combien : le même ovale à chaque image. */
let OVALE: { i: Uint32Array; q: Float32Array; /** la trame à cet endroit */ t: Float32Array } | null = null;
const ovale = (w: number, h: number) => { const i: number[] = [], q: number[] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = smooth(.72, 1.25, Math.hypot((x - 240) / 290, (y - 135) / 175)); if (v > .02) { i.push(y * w + x); q.push(v); } } return { i: Uint32Array.from(i), q: Float32Array.from(q), t: Float32Array.from(i, o => BAYER[((o / w | 0) & 7) << 3 | (o % w & 7)]!) }; };
/** Quand la force ne change plus d'une image à l'autre, ce qui est à foncer ne se calcule qu'une fois. */
let FAITE: { k: number; w: number; i: Uint32Array; q: Uint16Array } | null = null, avant = -1;
const COIN = hex('07060f');
export function vignette(b: Buf, k: number, c: Color = COIN) {
  const px = b.px;
  if (FAITE && FAITE.k === k && FAITE.w === b.w) { const { i, q } = FAITE; for (let n = 0; n < i.length; n++) px[i[n]!] = blendOpaque(px[i[n]!]!, c, q[n]!); return; }
  const { i: I, q: Q, t: T } = OVALE ??= ovale(b.w, b.h), garde = k === avant, gi: number[] = [], gq: number[] = []; avant = k;
  for (let n = 0; n < I.length; n++) { const q = Q[n]! * k; if (q <= .03) continue; const v = q * 8 + T[n]! | 0; if (v) { const i = I[n]!, f = v >= 8 ? 256 : v * 32; px[i] = blendOpaque(px[i]!, c, f); if (garde) { gi.push(i); gq.push(f); } } }
  if (garde) FAITE = { k, w: b.w, i: Uint32Array.from(gi), q: Uint16Array.from(gq) };
}
/** Une brume toute faite, 256 x 256, qui se raccorde à elle-même : on la fait glisser au lieu de la recalculer. */
let BRUME: Float32Array | null = null;
export const brume = () => BRUME ??= Float32Array.from({ length: 65536 }, (_, i) => { const x = (i & 255) / 256, y = (i >> 8) / 256, n = (f: number, s: number) => { const X = x * f, Y = y * f, a = Math.floor(X), b = Math.floor(Y), u = smooth(0, 1, X - a), v = smooth(0, 1, Y - b), h = (p: number, q: number) => hash(p % f, q % f, s); return mix(mix(h(a, b), h(a + 1, b), u), mix(h(a, b + 1), h(a + 1, b + 1), u), v); }; return (n(12, 1) * .5 + n(25, 2) * .3 + n(51, 3) * .2); });
/** Ce que les passages gardent d'une image à l'autre et qu'on rend quand ils sont finis. */
export const oublier = () => { OVALE = BRUME = FAITE = null; };
/** Ce qu'un passage fait entendre : instant, son, réglages. */
export type Note = [t: number, nom: string, o?: { x?: number; gain?: number; rate?: number }];
/** Des poussières qui flottent autour d'un point, sans fin et sans reprise : chacune suit ses propres balancements. */
export function voltige(b: Buf, vie: number, n: number, x: number, y: number, rx: number, ry: number, C: Color, k = .6, s = 0) { for (let i = 0; i < n; i++) { const h = (q: number) => hash(i, q, s), a = Math.sin(vie * (.25 + .5 * h(1)) + h(2) * 40); if (a < -.1) continue; const u = h(3) * 40, X = x + rx * (h(4) * 2 - 1) + 9 * Math.sin(vie * (.12 + .2 * h(5)) + u) + 3 * Math.sin(vie * .7 + u * 3), Y = y + ry * (h(6) * 2 - 1) + 11 * Math.sin(vie * (.1 + .17 * h(7)) + u * 2); b.blend(X, Y, C, k * Math.min(1, (a + .1) * 1.4) * (.4 + .6 * h(8))); } }
/** `dur` : le temps de l'histoire. Au bout, l'image se tient et reste vivante aussi longtemps qu'on la regarde : le corps finit, le vent, l'eau et la flamme continuent. `step` s'appelle donc sans fin.
 *  `doux` : pas d'éclairs ; `calme` : pas de secousses. */
export interface Passage { readonly dur: number; readonly notes: Note[]; /** d'où part l'onde quand la cloche sonne, à l'écran */ readonly coeur?: Pt; doux?: boolean; calme?: boolean; step(dt: number): void; draw(b: Buf): void }
