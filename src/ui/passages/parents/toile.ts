/** DES GENS, DESSINÉS À CHAQUE IMAGE. Un corps est une pile de morceaux (étoffe, peau, bois, fer) aux contours souples : on les pose du plus loin au plus proche,
 *  on y trace les plis, puis la lumière passe une seule fois sur l'ensemble : l'âtre dans notre dos, le jour en liseré du côté de la fenêtre. */
import { BAYER, Buf, clamp, expand, hash, noise, ramp } from '../../gfx';
import { SOIR } from '../decor';

/** Un point d'un contour. Troisième nombre à 1 : un angle vif ; sinon la courbe y passe en souplesse. */
export type P = readonly [number, number, number?];
const W = 480, H = 270;
export const PEAU = 1, LIN = 2, DRAP = 3, LAINE = 4, JUPE = 5, AUBURN = 6, GRIS = 7, BOIS = 8, FER = 9, CUIR = 10, NUIT = 11, OEIL = 12;
/** ce que chaque matière donne de l'ombre à la lumière, et combien elle en prend */
const M: readonly { r: Uint32Array; a: number; g: number }[] = [
  { r: SOIR, a: 0, g: 0 },
  { r: '0d0b1e 26142e 4a2238 7a3a42 ab5c4a d68a58 f2b878 ffe4ac', a: .55, g: .02 },
  { r: '0d0b1e 201b3e 3c3260 62527e 8f7792 bb9c9a e4c6a6 ffecc4', a: .5, g: .035 },
  { r: '0d0b1e 16122e 251d44 3a2b58 583f64 885a62 c08a68 ffd89a', a: .4, g: .05 },
  { r: '0b0c1e 13203a 1f3a4e 33565c 58756a 8f8f74 ccb482 ffe4a8', a: .46, g: .09 },
  { r: '0d0b1e 1e1234 351d4a 512d5a 734460 9f6664 d1966c ffdc9e', a: .42, g: .05 },
  { r: '0d0b1e 1a1026 351a2e 562836 823f3a b06544 dc9c5a ffdc94', a: .42, g: .07 },
  { r: '0d0b1e 1a142e 352a48 574763 827184 ab98a4 d8c4b2 ffe8c4', a: .42, g: .07 },
  { r: '0d0b1e 2a1630 553040 855040 b87850 dca062 f4c888 ffe8b0', a: .46, g: .05 },
  { r: '0d0b1e 1c2038 343c56 56607c 828a9a b2b2ae dfd2b4 fff2cc', a: .46, g: .02 },
  { r: '0d0b1e 21132c 3f2034 63333c 8a4e42 b2744e dca468 ffdc9a', a: .42, g: .04 },
  { r: '0d0b1e 0d0b1e 17132e 251d44 3a2b58 583f64 a07060 ffd89a', a: .3, g: .02 },
  { r: '0d0b1e 2a2240 5a4c66 948490 c8b8b0 ecdcc4 fff0d4 fff8e4', a: .5, g: 0 },
].map(m => ({ ...m, r: typeof m.r === 'string' ? expand(ramp(m.r), 3) : m.r }));
/** les mêmes, à plat : toutes les rampes ont `TONS` + 1 couleurs */
const TONS = SOIR.length - 1, ALB = Float32Array.from(M, m => m.a), MAILLE = Float32Array.from(M, m => m.g), PAL = new Uint32Array(M.length * 32); M.forEach((m, i) => { PAL.set(m.r, i * 32); });
/** le grain des étoffes, 64 x 64, qui suit le corps */
const GRAIN = Float32Array.from({ length: 4096 }, (_, i) => (noise((i & 63) * .5, (i >> 6) * .5, 21) - .5) * 1.1 + (hash(i & 63, i >> 6, 22) - .5) * .9);

/** la trame, un peu plus serrée que celle des murs : les corps restent nets */
const TRAME = Float64Array.from(BAYER, v => (v - .5) * .8 + .5);
/** ce qui éclaire : la grille des rais (un point tous les 4 pixels), le soleil, l'âtre */
export interface Feux { rais: Float32Array; sx: number; sy: number; /** la lueur de l'âtre à cet endroit ; `lueur.v` la fait trembler */ feu(x: number, y: number): number; lueur: { v: number }; /** 0 : on voit le dehors à travers */ mur: Uint8Array; /** le jour qui entre à cette hauteur, et qu'un visage reçoit de face */ bande?: Float32Array }

export class Toile {
  readonly m = new Uint8Array(W * H); readonly p = new Uint8Array(W * H); readonly t = new Float32Array(W * H); readonly nx = new Float32Array(W * H); readonly ny = new Float32Array(W * H);
  private readonly haut = new Int16Array(W + 1); private readonly vu = new Int16Array(W + 1); private readonly marque = new Uint16Array(W * H); private trace = 0;
  private readonly cr = Array.from({ length: H }, () => [] as number[]); private n = 0; private readonly ox = new Int16Array(256); private readonly oy = new Int16Array(256);
  private a = 1; private b = 0; private c = 0; private d = 1; private e = 0; private f = 0; /** combien de pixels fait une unité */ k = 1; private readonly pile: number[][] = [];
  private x0 = W; private x1 = 0; private y0 = H; private y1 = 0; private readonly pts: number[] = [];
  /** ce qu'un morceau reçoit du jour de face, 0..1 : une nuque est dans l'ombre de la joue */ jour = 1; private readonly abri = new Float32Array(256);
  /** à vrai, le morceau suivant fait corps avec le précédent : aucun creux entre eux */ colle = false;
  /** le dernier morceau posé */
  get ici() { return this.n; }
  efface() { for (let y = this.y0; y < this.y1; y++) { this.m.fill(0, y * W + this.x0, y * W + this.x1); this.p.fill(0, y * W + this.x0, y * W + this.x1); } this.x0 = W; this.x1 = 0; this.y0 = H; this.y1 = 0; this.n = 0; }
  /** la suite se dessine dans ce repère, jusqu'à `rends` */
  prends(x: number, y: number, rot = 0, sx = 1, sy = sx) {
    const { a, b, c, d, e, f } = this; this.pile.push([a, b, c, d, e, f, this.k]); const co = Math.cos(rot), si = Math.sin(rot), A = co * sx, B = si * sx, C = -si * sy, D = co * sy;
    this.a = a * A + c * B; this.b = b * A + d * B; this.c = a * C + c * D; this.d = b * C + d * D; this.e = a * x + c * y + e; this.f = b * x + d * y + f; this.k *= Math.sqrt(Math.abs(sx * sy));
  }
  rends() { const q = this.pile.pop()!; [this.a, this.b, this.c, this.d, this.e, this.f, this.k] = q as [number, number, number, number, number, number, number]; }
  /** où tombe un point du repère, à l'écran */
  vers(x: number, y: number): [number, number] { return [this.a * x + this.c * y + this.e, this.b * x + this.d * y + this.f]; }

  private courbe(c: readonly P[], ferme: boolean): number[] {
    const o = this.pts, n = c.length, { a, b, c: C, d, e, f } = this; o.length = 0; const X = (i: number) => { const q = c[(i + n) % n]!; return a * q[0] + C * q[1] + e; }, Y = (i: number) => { const q = c[(i + n) % n]!; return b * q[0] + d * q[1] + f; };
    let ax = X(ferme ? -1 : 0), ay = Y(ferme ? -1 : 0), bx = X(0), by = Y(0), cx = X(1), cy = Y(1), l0 = Math.hypot(bx - ax, by - ay);
    for (let i = 0; i < (ferme ? n : n - 1); i++) {
      const j = i + 2, fin = !ferme && j >= n, dx = fin ? cx : X(j), dy = fin ? cy : Y(j), l1 = Math.hypot(cx - bx, cy - by), l2 = Math.hypot(dx - cx, dy - cy); let ux: number, uy: number, vx: number, vy: number;
      if (c[i]![2]) { ux = cx - bx; uy = cy - by; } else { const q = Math.hypot(cx - ax, cy - ay) || 1; ux = (cx - ax) / q * l1; uy = (cy - ay) / q * l1; }
      if (c[(i + 1) % n]![2]) { vx = cx - bx; vy = cy - by; } else { const q = Math.hypot(dx - bx, dy - by) || 1; vx = (dx - bx) / q * l1; vy = (dy - by) / q * l1; }
      const s = l1 < 2 ? 1 : l1 < 5 ? 3 : l1 < 14 ? 5 : 8; for (let q = 0; q < s; q++) { const t = q / s, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2; o.push(h1 * bx + h2 * ux + h3 * cx + h4 * vx, h1 * by + h2 * uy + h3 * cy + h4 * vy); }
      ax = bx; ay = by; bx = cx; by = cy; cx = dx; cy = dy; l0 = l1;
    }
    void l0; if (!ferme) o.push(bx, by); return o;
  }
  /** les rangées d'un contour fermé : où il commence et finit, ligne par ligne */
  private rangs(o: number[]): [number, number] {
    let lo = 1e9, hi = -1e9; for (let i = 1; i < o.length; i += 2) { const y = o[i]!; if (y < lo) lo = y; if (y > hi) hi = y; } const y0 = Math.max(0, Math.ceil(lo - .5)), y1 = Math.min(H - 1, Math.floor(hi - .5)); for (let y = y0; y <= y1; y++) this.cr[y]!.length = 0;
    let ax = o[o.length - 2]!, ay = o[o.length - 1]!; for (let i = 0; i < o.length; i += 2) { const bx = o[i]!, by = o[i + 1]!, s = ay < by, ya = s ? ay : by, yb = s ? by : ay, g = (bx - ax) / (by - ay); for (let y = Math.max(y0, Math.ceil(ya - .5)); y < Math.min(y1 + 1, Math.ceil(yb - .5)); y++) this.cr[y]!.push(ax + (y + .5 - ay) * g); ax = bx; ay = by; }
    for (let y = y0; y <= y1; y++) { const r = this.cr[y]!; if (r.length > 2) r.sort((p, q) => p - q); else if (r.length === 2 && r[0]! > r[1]!) { const q = r[0]!; r[0] = r[1]!; r[1] = q; } } return [y0, y1];
  }
  /** Pose un morceau. `r` : sur combien d'unités son bord s'arrondit ; `ton` : plus clair, plus sombre. `sur` : seulement par-dessus les morceaux de ce numéro à celui-là. */
  forme(c: readonly P[], mat: number, r: number, ton = 0, sur?: readonly [number, number]): number {
    const [y0, y1] = this.rangs(this.courbe(c, true)), id = this.colle ? this.n : ++this.n, R = Math.max(1.2, r * this.k), { m, p, t, nx, ny } = this, inv = 1 / R; this.ox[id] = Math.round(this.e); this.oy[id] = Math.round(this.f); this.abri[id] = this.jour;
    let lo = W, hi = 0; for (let y = y0; y <= y1; y++) { const q = this.cr[y]!; for (let k = 0; k + 1 < q.length; k += 2) { const a = Math.max(0, Math.ceil(q[k]! - .5)), z = Math.min(W - 1, Math.ceil(q[k + 1]! - .5) - 1); if (a < lo) lo = a; if (z > hi) hi = z; } } if (hi < lo) return id;
    if (lo < this.x0) this.x0 = lo; if (hi + 1 > this.x1) this.x1 = hi + 1; if (y0 < this.y0) this.y0 = y0; if (y1 + 1 > this.y1) this.y1 = y1 + 1;
    // de haut en bas : ce qui sépare chaque point du bord, à gauche, à droite, au-dessus ; puis, là où une colonne s'arrête, on arrondit le dessous
    const h0 = this.haut, vu = this.vu, a0 = sur ? sur[0] : 0, a1 = sur ? sur[1] : 0; h0.fill(0, lo, hi + 1); vu.fill(-9, lo, hi + 1); const sous = (x: number, y: number) => { let k = 1; for (let i = y * W + x; k <= R && k <= h0[x]!; i -= W, k++) if (p[i] === id) ny[i]! += 1 - k * inv; };
    for (let y = y0; y <= y1; y++) {
      const o = y * W, q = this.cr[y]!; for (let k = 0; k + 1 < q.length; k += 2) { const g = q[k]!, d = q[k + 1]!, a = Math.max(0, Math.ceil(g - .5)), z = Math.min(W - 1, Math.ceil(d - .5) - 1); if (z < a) continue;
        if (!sur && z - a > 24) { // un long rang : le milieu n'a pas de bord, on le remplit d'un coup
          const A = o + a, Z = o + z + 1; m.fill(mat, A, Z); p.fill(id, A, Z); t.fill(ton, A, Z); nx.fill(0, A, Z); for (let x = a, l = (a + .5 - g) * inv; x <= z && l < 1; x++, l += inv) nx[o + x] = l - 1; for (let x = z, e = (d - z - .5) * inv; x >= a && e < 1; x--, e += inv) nx[o + x]! += 1 - e;
          for (let x = a, i = A; x <= z; x++, i++) { const c = vu[x] === y - 1 ? h0[x]! + 1 : 1; h0[x] = c; vu[x] = y; ny[i] = c < R ? c * inv - 1 : 0; } continue;
        }
        let l = (a + .5 - g) * inv, e = (d - a - .5) * inv; for (let x = a, i = o + a; x <= z; x++, i++, l += inv, e -= inv) {
        const c = vu[x] === y - 1 ? h0[x]! + 1 : 1; h0[x] = c; vu[x] = y; if (sur && (!m[i] || p[i]! < a0 || p[i]! > a1)) continue; const u = c * inv;
        m[i] = mat; p[i] = id; t[i] = ton; nx[i] = (e < 1 ? 1 - e : 0) - (l < 1 ? 1 - l : 0); ny[i] = u < 1 ? u - 1 : 0;
      } }
      if (y > y0) { const q = this.cr[y - 1]!; for (let k = 0; k + 1 < q.length; k += 2) for (let x = Math.max(0, Math.ceil(q[k]! - .5)), z = Math.min(W - 1, Math.ceil(q[k + 1]! - .5) - 1); x <= z; x++) if (vu[x] !== y) sous(x, y - 1); }
    }
    if (y1 < H - 1) { const q = this.cr[y1]!; for (let k = 0; k + 1 < q.length; k += 2) for (let x = Math.max(0, Math.ceil(q[k]! - .5)), z = Math.min(W - 1, Math.ceil(q[k + 1]! - .5) - 1); x <= z; x++) sous(x, y1); } return id;
  }
  /** Change le ton (et la matière si on la donne) d'une plage, sans toucher au volume. */
  tache(c: readonly P[], ton: number, sur: readonly [number, number] = [this.n, this.n], mat = 0) {
    const [y0, y1] = this.rangs(this.courbe(c, true)), { m, p, t } = this; for (let y = y0; y <= y1; y++) { const q = this.cr[y]!, o = y * W; for (let k = 0; k + 1 < q.length; k += 2) for (let x = Math.max(0, Math.ceil(q[k]! - .5)); x < Math.min(W, Math.ceil(q[k + 1]! - .5)); x++) { const i = o + x; if (!m[i] || p[i]! < sur[0] || p[i]! > sur[1]) continue; t[i]! += ton; if (mat) m[i] = mat; } }
  }
  /** Une ombre ou une lueur sans bord : elle modèle une joue, une orbite. */
  ombre(x: number, y: number, rx: number, ry: number, ton: number, sur: readonly [number, number] = [this.n, this.n]) {
    const { a, b, c, d, m, p, t } = this, [X, Y] = this.vers(x, y), D = 1 / (a * d - b * c), hx = Math.hypot(a * rx, c * ry), hy = Math.hypot(b * rx, d * ry), y1 = Math.min(H - 1, Math.floor(Y + hy)), x1 = Math.min(W - 1, Math.floor(X + hx)), x0 = Math.max(0, Math.ceil(X - hx));
    for (let v = Math.max(0, Math.ceil(Y - hy)); v <= y1; v++) for (let u = x0, i = v * W + x0; u <= x1; u++, i++) { if (!m[i] || p[i]! < sur[0] || p[i]! > sur[1]) continue; const ex = u + .5 - X, ey = v + .5 - Y, q = (ex * d - ey * c) * D / rx, r = (ey * a - ex * b) * D / ry, e = 1 - q * q - r * r; if (e > 0) t[i]! += ton * e * e * (3 - 2 * e); }
  }
  /** Un trait qui s'amincit, de `w0` à `w1` d'épaisseur : pli, couture, mèche. */
  trait(c: readonly P[], ton: number, w0 = 1, w1 = w0, sur: readonly [number, number] = [this.n, this.n], mat = 0) {
    const o = this.courbe(c, false), { m, p, t, marque } = this, n = o.length / 2, k = this.k; let lo = 1e9, hi = -1e9, ga = 1e9, dr = -1e9; for (let i = 0; i < o.length; i += 2) { const x = o[i]!, y = o[i + 1]!; if (y < lo) lo = y; if (y > hi) hi = y; if (x < ga) ga = x; if (x > dr) dr = x; } if (lo > H + 4 || hi < -4 || ga > W + 4 || dr < -4) return; if (++this.trace > 65000) { this.trace = 1; marque.fill(0); } const id = this.trace;
    for (let s = 0; s < n - 1; s++) { const ax = o[s * 2]!, ay = o[s * 2 + 1]!, dx = o[s * 2 + 2]! - ax, dy = o[s * 2 + 3]! - ay, pas = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(.77, (w0 < w1 ? w0 : w1) * k * .3))); for (let q = 0; q < pas; q++) {
      const u = q / pas, w = Math.max(.5, (w0 + (w1 - w0) * (s + u) / (n - 1)) * k / 2), X = ax + dx * u, Y = ay + dy * u; for (let y = Math.max(0, Math.ceil(Y - w - .5)); y <= Math.min(H - 1, Y + w - .5); y++) for (let x = Math.max(0, Math.ceil(X - w - .5)); x <= Math.min(W - 1, X + w - .5); x++) {
        const i = y * W + x; if (marque[i] === id || !m[i] || p[i]! < sur[0] || p[i]! > sur[1]) continue; if (w > 1) { const ex = x + .5 - X, ey = y + .5 - Y; if (ex * ex + ey * ey > w * w) continue; } marque[i] = id; t[i]! += ton; if (mat) m[i] = mat;
      }
    } }
  }
  /** Un pli : son creux, et la crête qui prend la lumière à côté. */
  pli(c: readonly P[], k = .08, w = 1.4, dx = 1, dy = 1, sur?: readonly [number, number]) { this.trait(c, -k, w, w * .4, sur); const e = 1 / this.k; this.trait(c.map(([x, y, q]) => [x + dx * e, y + dy * e, q] as P), k * .7, w * .7, .2, sur); }
  /** Un membre : de A à B, avec ses largeurs (place 0..1, moitié à gauche, moitié à droite). */
  membre(ax: number, ay: number, bx: number, by: number, l: readonly (readonly [number, number, number?])[], mat: number, r: number, ton = 0, sur?: readonly [number, number], bout = .8) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a: P[] = [], b: P[] = []; for (const [u, g, d = g] of l) { const x = ax + dx * u, y = ay + dy * u; a.push([x + uy * g, y - ux * g]); b.unshift([x - uy * d, y + ux * d]); }
    const e0 = l[0]!, e1 = l.at(-1)!, h0 = (e0[1] + (e0[2] ?? e0[1])) / 2, h1 = (e1[1] + (e1[2] ?? e1[1])) / 2; return this.forme([...a, [bx + dx * (e1[0] - 1) + ux * h1 * bout, by + dy * (e1[0] - 1) + uy * h1 * bout], ...b, [ax + dx * e0[0] - ux * h0 * bout, ay + dy * e0[0] - uy * h0 * bout]], mat, r, ton, sur);
  }
  /** épaule, main : où sort le coude (du côté `s`), et la main ramenée à portée de bras */
  static coude(ex: number, ey: number, mx: number, my: number, l1: number, l2: number, s: number) { const dx = mx - ex, dy = my - ey, D = Math.hypot(dx, dy) || 1, d = clamp(D, Math.abs(l1 - l2) + 1, l1 + l2 - .3), a = Math.atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = a + s * c; return { cx: ex + Math.cos(k) * l1, cy: ey + Math.sin(k) * l1, mx: ex + Math.cos(a) * d, my: ey + Math.sin(a) * d }; }

  /** ce que le corps cache du dehors */
  cache(mur: Uint8Array, v = 3) { const m = this.m; for (let y = this.y0; y < this.y1; y++) for (let i = y * W + this.x0, z = y * W + this.x1; i < z; i++) if (m[i]) mur[i] = v; }
  /** La lumière, une fois pour toutes. L'âtre et la direction du jour changent lentement d'un point à l'autre : une case tous les quatre pixels suffit. */
  private atre: Float32Array | null = null; private ux: Float32Array | null = null; private uy: Float32Array | null = null; private readonly rang = new Float32Array(121);
  eclaire(b: Buf, q: Feux) {
    const { m, p, t, nx, ny, ox, oy, abri, rang } = this, px = b.px, { rais, sx, sy, mur, bande, lueur } = q;
    if (!this.atre) { const n = 121 * 69; this.atre = new Float32Array(n); this.ux = new Float32Array(n); this.uy = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i % 121 * 4 + 2, y = Math.floor(i / 121) * 4 + 2, dx = sx - x, dy = sy - y, D = 1 / (Math.hypot(dx, dy) + 1); this.atre[i] = q.feu(x, y); this.ux[i] = dx * D; this.uy[i] = dy * D; } }
    const F = this.atre, UX = this.ux!, UY = this.uy!, feu = lueur.v, X0 = this.x0, X1 = this.x1;
    for (let y = this.y0; y < this.y1; y++) { const j = (y >> 2) * 121, v = (y & 3) / 4, By = (y & 7) << 3, o = y * W, basse = y < H - 1, haute = y > 0, J = bande ? bande[y]! : 0; for (let c = this.x0 >> 2; c < 121 && c <= (this.x1 >> 2) + 1; c++) rang[c] = rais[j + c]! * (1 - v) + rais[j + 121 + c]! * v; for (let x = X0; x < X1; x++) {
      const i = o + x, a = m[i]!; if (!a) continue; const P = p[i]!, c = x >> 2, h = (x & 3) / 4, r = rang[c]! * (1 - h) + rang[c + 1]! * h, T = t[i]!;
      const n0 = nx[i]!, n1 = ny[i]!, ux = UX[j + c]!, uy = UY[j + c]!, alb = ALB[a]! + T + MAILLE[a]! * GRAIN[(y - oy[P]! & 63) << 6 | x - ox[P]! & 63]!; let k: number;
      if (n0 === 0 && n1 === 0) k = alb * (.22 + F[j + c]! * feu * .86) + r * .14 + (J ? .16 * J * abri[P]! * (.8 + T * 2.4) : 0); // le plat d'une étoffe
      else {
        // l'âtre : devant nous, un peu plus bas ; il modèle les volumes
        const nn = n0 * n0 + n1 * n1, d = n0 * (236 - x) / 420 + n1 * .34 + (nn < 1 ? Math.sqrt(1 - nn) : 0) * .86; k = alb * (.22 + F[j + c]! * feu * (d > 0 ? d : 0)) + r * .14;
        // le jour : un fil de lumière sur ce qui lui fait face, plus large là où l'étoffe tourne
        const l = n0 * ux + n1 * uy; if (l > 0) k += l * l * (r < .425 ? r * .8 : .34); if (J) { const g = (n0 * ux + .16) * J * abri[P]!; if (g > 0) k += g * (.8 + T * 2.4); }
      }
      const X = ux > 0 ? 1 : -1, V = uy > 0 ? W : -W, ax = ux > 0 ? ux : -ux, ay = uy > 0 ? uy : -uy, dr = x + 1 < W ? p[i + 1]! : P, ga = x > 0 ? p[i - 1]! : P, ba = basse ? p[i + W]! : P, ha = haute ? p[i - W]! : P;
      if (dr !== P || ga !== P || ba !== P || ha !== P) {
        const px1 = ux > 0 ? dr : ga, py1 = uy > 0 ? ba : ha; if (!px1 || !py1) { const g = (px1 ? 0 : ax) + (py1 ? 0 : ay); k += (g > 1 ? 1 : g) * ((!px1 && !mur[i + X] || !py1 && !mur[i + V] ? .14 : .04) + (r < .3166 ? r * 3 : .95)); }
        else { const g = (px1 < P ? ax : 0) + (py1 < P ? ay : 0); if (g) k += g * ((r < .3 ? r : .3) + .03); }
        if (ba > P || dr > P || ga > P) k -= .06; // le creux entre deux morceaux
      } else if (ax > .4 && x + 2 * X >= 0 && x + 2 * X < W && !p[i + 2 * X] || ay > .4 && y > 1 && y < H - 2 && !p[i + 2 * V]) k += r < .3 ? r : .3;
      const w = (k > .97 ? .97 : k) * TONS + TRAME[By | x & 7]! | 0; px[i] = PAL[a << 5 | (w < 0 ? 0 : w > TONS ? TONS : w)]!;
    } }
  }
}
