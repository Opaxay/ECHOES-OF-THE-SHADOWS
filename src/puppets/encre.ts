/**
 * L'ENCRE. Une ombre vivante n'est pas un pantin : c'est de la matière, qui tient sa pose et coule quand elle en change.
 *  - Souplesse : ce qui va vite traîne derrière soi. Chaque articulation a un double paresseux ; le trait se courbe vers lui, et s'amincit d'autant.
 *  - Encre : l'image d'avant ne s'efface pas, elle se retire. Tout se passe en distances au contour, donc le bord reste net, et rien ne traîne sous `RETRAIT` px/s : une marche, un souffle ne laissent rien.
 *  - fondre : d'un geste à l'autre, la silhouette s'affaisse comme de la cire, et la suivante s'en relève.
 * Rien ici ne change ce que le jeu calcule : articulations, contacts, évènements et durées viennent du squelette, pas de l'image.
 */
import { VIEW_H, VIEW_W, type Frame, type Pixels, type Surface } from '../core/types';
import { borne, lisse, mel } from './pose';
import { BITS, PLEIN, type Calque, type Decoupe } from './raster';

const W = VIEW_W, H = VIEW_H;
/** px/s dont le bord d'une traînée se retire ; ce qui va moins vite n'en a pas */
const RETRAIT = 32;
/** px/s dont elle coule vers le bas pendant ce temps */
const POIDS = 7;
/** au-delà de cette épaisseur, le milieu d'un corps ne traîne pas plus longtemps que ses bords */
const FOND = 3;
/** s que met le double à rejoindre son articulation */
const PARESSE = 0.24;
/** px/s : plus lente, une ombre ne laisse rien derrière elle, et on ne le calcule pas */
const LENTE = 16;
/** s sans être peinte, ou px d'un seul bond : elle n'a plus de passé */
const OUBLI = 0.3, BOND = 40;

// un grain lent, raccordable, pour que rien ne coule tout droit
const G = 64, GRAIN = new Float32Array(G * G);
{
  const h = (i: number, j: number) => { let n = Math.imul(i & 7, 374761393) + Math.imul(j & 7, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = x >> 3, j = y >> 3, u = lisse(0, 1, (x & 7) / 8), v = lisse(0, 1, (y & 7) / 8); GRAIN[y * G + x] = mel(mel(h(i, j), h(i + 1, j), u), mel(h(i, j + 1), h(i + 1, j + 1), u), v); }
}
const grain = (x: number, y: number) => GRAIN[(Math.floor(y) & 63) * G + (Math.floor(x) & 63)]!;

/** Une articulation à l'écran. `g` : ce qu'elle cède au mouvement, 0 (un pied posé, une main qui tient : là, rien ne bouge) à 1. `bloc` : px autour d'elle qui se déplacent d'une pièce : un visage reste un visage. */
export interface Noeud { x: number; y: number; g: number; bloc: number }
export class Souplesse {
  /** le double de chaque articulation, et sa place à la dernière image */
  private s: number[] = []; private p: number[] = [];
  /** x, y à l'écran, et le retard qu'on y dessine ; puis les points tenus */
  private n: number[] = []; private c: number[] = []; private b: number[] = []; actif = false;
  /** px/s de ce qui va le plus vite */
  allure = 0;
  /** l'élan du corps, 0..1 ; sa vitesse lissée ; ses pieds, sa taille, son axe */
  private e = 0; private vx = 0; private t = 0; private sol = 0; /** où l'élan a porté le visage */ private bx = 0; private by = 0; private haut = 50; private axe = 0;
  avancer(l: readonly Noeud[], cx: number, cy: number, dt: number, force: number) {
    const { s, n, p, c, b } = this; if (s.length !== l.length * 2) { s.length = p.length = 0; this.e = this.vx = 0; for (const o of l) { s.push(o.x + cx, o.y + cy); p.push(o.x + cx, o.y + cy); } }
    const k = 1 - Math.exp(-dt / PARESSE); this.t += dt; n.length = c.length = b.length = 0; this.allure = 0; let v = 0, vx = 0, w = 0, bas = -1e4, haut = 1e4, axe = 0;
    for (let i = 0; i < l.length; i++) {
      const o = l[i]!, X = o.x + cx, Y = o.y + cy; if (Math.hypot(X - s[i * 2]!, Y - s[i * 2 + 1]!) > BOND) { s[i * 2] = X; s[i * 2 + 1] = Y; }
      const pas = Math.hypot(X - p[i * 2]!, Y - p[i * 2 + 1]!); if (pas > this.allure * dt) this.allure = dt > 0 ? pas / dt : 0; v += pas * o.g; vx += (X - p[i * 2]!) * o.g; w += o.g; axe += X * o.g; p[i * 2] = X; p[i * 2 + 1] = Y; bas = Math.max(bas, o.y); haut = Math.min(haut, o.y);
      s[i * 2]! += (X - s[i * 2]!) * k; s[i * 2 + 1]! += (Y - s[i * 2 + 1]!) * k;
      let dx = (s[i * 2]! - X) * o.g * force, dy = (s[i * 2 + 1]! - Y) * o.g * force; const d = Math.hypot(dx, dy), m = this.haut * 0.24; if (d > m) { dx *= m / d; dy *= m / d; }
      n.push(o.x, o.y, dx, dy); if (o.g < 0.3) c.push(o.x, o.y, 1 - o.g / 0.3); if (o.bloc) b.push(o.x, o.y, o.bloc ** 4);
    }
    if (dt > 0 && w) { const u = lisse(3, 22, v / w / dt) * force, q = Math.max(-60, Math.min(60, vx / w / dt)); this.e += (u - this.e) * (1 - Math.exp(-dt / (u > this.e ? 0.07 : 0.2))); this.vx += (q - this.vx) * (1 - Math.exp(-dt / 0.16)); }
    this.sol = bas; this.haut = Math.max(12, bas - haut); this.axe = w ? axe / w - cx : 0; this.actif = this.e > 0.02 || n.some((q, i) => (i & 3) > 1 && Math.abs(q) > 0.3);
    this.bx = this.by = 0; if (b.length && this.actif) { this.en(b[0]!, b[1]!); this.bx = this.dx; this.by = this.dy; }
  }
  dx = 0; dy = 0;
  /** de combien l'encre est déplacée en ce point : le retard des articulations voisines, puis l'élan de tout le corps, qui l'étire et l'ondule comme une ombre dont la flamme bouge. Ce qui est tenu ne bouge pas : ce sont les bras qui s'allongent. */
  en(x: number, y: number) {
    const { n, c, e, b: B } = this; let a = 0, b = 0, w = 1e-5, libre = 1; const X = x, Y = y, H = this.haut, r1 = (H * 0.075) ** 2, r2 = (H * 0.155) ** 2; // les mesures d'un enfant ne sont pas celles d'un homme
    for (let i = 0; i < B.length; i += 3) { const u = x - B[i]!, v = y - B[i + 1]!, d = u * u + v * v, k = 0.8 / (1 + d * d / B[i + 2]!); x -= u * k; y -= v * k; }
    for (let i = 0; i < n.length; i += 4) { const u = x - n[i]!, v = y - n[i + 1]!, q = 1 / (u * u + v * v + r1), p = q * q; a += n[i + 2]! * p; b += n[i + 3]! * p; w += p; }
    a /= w; b /= w;
    if (e > 0.02) {
      const h = borne((this.sol - y) / H, 0, 1.2); a += h * h * this.vx * -0.16 + e * h * H * 0.085 * Math.sin(h * 4.6 - this.t * 7) - (x - this.axe) * 0.24 * e * h; b -= e * h * H * 0.16;
    }
    for (let i = 0; i < c.length; i += 3) { const u = X - c[i]!, v = Y - c[i + 1]!, d = (u * u + v * v) / r2; libre *= 1 - c[i + 2]! / (1 + d * d); }
    this.dx = a * libre; this.dy = b * libre;
  }
  /** là, rien ne traîne : le menton resterait pris dans l'encre */
  visage(x: number, y: number) { const b = this.b; for (let i = 0; i < b.length; i += 3) { const u = x - b[i]! - this.bx, v = y - b[i + 1]! - this.by, d = u * u + v * v; if (d * d < b[i + 2]! * 2.4) return true; } return false; }
  oublier() { this.s.length = 0; this.e = this.vx = 0; this.actif = false; }
}

/** les deux passes d'une distance au contour, sur une grille bordée d'une case */
const D = new Float32Array((W + 2) * (H + 2)), I = new Float32Array((W + 2) * (H + 2));
/** ce qui est noir dans la fenêtre, rangé de sa largeur */
const S = new Uint8Array(W * H);
/** par colonne : le grain, et l'onde de ce qui fond */
const CG = new Float64Array(W), CS = new Float64Array(W), CC = new Float64Array(W);
function propager(d: Float32Array, w: number, h: number) {
  const p = w + 2;
  for (let y = 1; y <= h; y++) for (let x = 1, i = y * p + 1; x <= w; x++, i++) { let v = d[i]!; if (!v) continue; const a = d[i - 1]! + 1, b = d[i - p]! + 1, c = d[i - p - 1]! + 1.41, e = d[i - p + 1]! + 1.41; if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (e < v) v = e; d[i] = v; }
  for (let y = h; y >= 1; y--) for (let x = w, i = y * p + w; x >= 1; x--, i--) { let v = d[i]!; if (!v) continue; const a = d[i + 1]! + 1, b = d[i + p]! + 1, c = d[i + p + 1]! + 1.41, e = d[i + p - 1]! + 1.41; if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (e < v) v = e; d[i] = v; }
}

/** Distance signée au contour de S, laissée dans D : négative dedans. Sans `dehors`, 1 partout ailleurs : une traînée n'a pas besoin d'en savoir plus. */
function mesurer(w: number, h: number, dehors: boolean) {
  const p = w + 2, n = p * (h + 2); for (let y = 0; y < h + 2; y++) { D[y * p] = D[y * p + w + 1] = I[y * p] = I[y * p + w + 1] = 99; } D.fill(99, 0, p); I.fill(99, 0, p); D.fill(99, n - p, n); I.fill(99, n - p, n);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0, i = (y + 1) * p + 1; x < w; x++, i++, k++) { const s = S[k]! * 99; I[i] = s; D[i] = 99 - s; }
  propager(I, w, h); if (dehors) propager(D, w, h);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0, i = (y + 1) * p + 1; x < w; x++, i++, k++) D[i] = S[k] ? 0.5 - I[i]! : dehors ? D[i]! - 0.5 : 1;
}

/** Où passe le milieu du corps à chaque hauteur, et la hauteur de sa tête : une main ou un bras n'y comptent guère. */
interface Axe { H: number; a: Float32Array; /** étendu, ou à quatre pattes : plus long que haut */ couche: boolean }
const CRANS = 24;
/** `T` : distances signées, rangées de `p` ; (x, y) : ce qu'il faut ôter à une case pour être aux pieds de la marionnette */
function relever(T: Float32Array, p: number, o: number, w: number, h: number, pied: number, sol: number): Axe {
  let top = -1, haut = -1, g = w, r = -1; const m = new Float32Array(h), a = new Float32Array(CRANS + 1);
  for (let y = 0; y < h; y++) { let s = 0, c = 0, d = 0; for (let x = 0, i = o + y * p; x < w; x++, i++) if (T[i]! < 0) { const e = Math.min(8, -T[i]!), q = e * e * e; s += q; c += q * x; if (e > d) d = e; if (x < g) g = x; if (x > r) r = x; } if (d > 0 && top < 0) top = y; if (d > 3 && haut < 0) haut = y; m[y] = s ? c / s - pied : NaN; }
  if (haut < 0 || haut > top + h * 0.45) haut = Math.max(0, top); const H = Math.max(8, sol - haut);
  for (let k = 0, v = 0; k <= CRANS; k++) { const y = Math.round(sol - 1 - k / CRANS * (H - 1)), n = y >= 0 && y < h ? m[y]! : NaN; if (n === n) v = n; a[k] = v; }
  for (let n = 0; n < 3; n++) for (let k = 1, u = a[0]!; k < CRANS; k++) { const v = a[k]!; a[k] = (u + v * 2 + a[k + 1]!) / 4; u = v; }
  return { H, a, couche: r - g > H * 1.2 };
}
const milieu = (e: Axe, r: number) => { const k = borne(r) * CRANS, i = Math.min(CRANS - 1, k | 0); return mel(e.a[i]!, e.a[i + 1]!, k - i); };
/** T entre ses cases */
function lire(T: Float32Array, p: number, o: number, w: number, h: number, x: number, y: number, sinon: number) {
  if (x < 0 || y < 0 || x > w - 1.001 || y > h - 1.001) return sinon; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = o + j * p + i; return (T[k]! * (1 - u) + T[k + 1]! * u) * (1 - v) + (T[k + p]! * (1 - u) + T[k + p + 1]! * u) * v;
}

/** ce qui fond n'a plus d'arête : la moyenne des neuf */
function adoucir(N: Float32Array, w: number, h: number, m: number) {
  for (const [p, a, b, q, c, d] of [[1, 1, w - 1, w, 0, h], [w, 1, h - 1, 1, 0, w]] as const) for (let j = c; j < d; j++) { let i = j * q + p * a, u = N[i - p]!, v = N[i]!; for (let k = a; k < b; k++, i += p) { const n = N[i + p]!; N[i] = v + ((u + v + n) / 3 - v) * m; u = v; v = n; } }
}

/** D'une forme à une autre, un fil ou une corde se rompt : ses morceaux ne restent pas en l'air. */
function miettes(N: Float32Array, w: number, h: number) {
  const n = (q: number) => (N[q - 1]! < 0 ? 1 : 0) + (N[q + 1]! < 0 ? 1 : 0) + (N[q - w]! < 0 ? 1 : 0) + (N[q + w]! < 0 ? 1 : 0); for (let y = 1; y < h - 1; y++) for (let x = 1, q = y * w + 1; x < w - 1; x++, q++) if (N[q]! < 0 && n(q) < 2) N[q] = 9;
  const vu = new Uint8Array(w * h), l: number[] = []; for (let i = 0; i < w * h; i++) if (N[i]! < 0 && !vu[i]) {
    l.length = 0; l.push(i); vu[i] = 1; for (let k = 0; k < l.length; k++) { const q = l[k]!, x = q % w; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const r = q + v * w + u; if (x + u >= 0 && x + u < w && r >= 0 && r < w * h && !vu[r] && N[r]! < 0) { vu[r] = 1; l.push(r); } } }
    if (l.length < 40) for (const q of l) N[q] = 9;
  }
}

interface Fonte { t: number; T: number; m: number; f: Float32Array; x: number; y: number; w: number; h: number; ox: number; axe: Axe; /** elle vient d'une autre : où celle-ci se tenait, par rapport à elle */ dec?: number }
export class Encre {
  readonly souple = new Souplesse();
  /** trop de monde à la fois : celle-ci plie encore, mais ne coule plus */
  mince = false;
  /** horloge de la dernière image, place de la marionnette ce jour-là */
  private quand = -1; private ox = 0;
  /** ce qu'on voyait : distances au contour, dans le mur */
  private f = new Float32Array(0); private g = new Float32Array(0); private x = 0; private y = 0; private w = 0; private h = 0;
  /** ce qui en était noir, dans cette fenêtre : la prochaine n'a pas besoin de plus */
  private vu = { x0: 0, y0: 0, x1: -1, y1: -1 };
  /** il reste une traînée ; et ce qui était noir, tant que personne n'a eu besoin des distances */
  private traine = false; private brut = new Uint8Array(0); private su = true;
  private fonte: Fonte | null = null; private voulue: { T: number; m: number } | null = null;
  /** La silhouette d'avant va fondre dans la prochaine. `m` 0..1 : de combien elle s'affaisse ; `T` secondes. */
  fondre(m: number, T: number) { if (m > 0.08 && !this.mince) this.voulue = { T, m }; }
  oublier() { this.quand = -1; this.fonte = this.voulue = null; this.traine = false; this.souple.oublier(); }
  /** elle ne fait que plier : ce qu'on voyait ne compte plus */
  passerSans(t: number, ox: number) { this.quand = t; this.ox = ox; this.w = this.h = 0; this.traine = false; this.su = true; this.vu.x1 = this.vu.x0 - 1; }
  /** temps écoulé depuis la dernière image ; oublie tout si elle est trop loin */
  depuis(t: number, ox: number) { if (this.quand < 0 || t - this.quand > OUBLI || t < this.quand || Math.abs(ox - this.ox) > BOND) { this.quand = -1; this.fonte = null; this.traine = false; this.souple.oublier(); return 0; } return t - this.quand; }

  /** Elle prend la suite d'une autre : `d`, posée en (x, y) dans le mur, coule jusqu'à elle, et devient elle. `t`, `ox` : son horloge et sa place. Faux s'il n'y avait rien à voir. */
  heriter(d: Decoupe, x: number, y: number, t: number, ox: number, m: number, T: number) {
    let x0 = 1e5, y0 = 1e5, x1 = -1e5, y1 = -1e5; for (let k = 0; k < d.length; k += 5) if (d[k + 2]! >= 0) { x0 = Math.min(x0, d[k]!); x1 = Math.max(x1, d[k]!); y0 = Math.min(y0, d[k + 1]!); y1 = Math.max(y1, d[k + 1]!); } if (x1 < x0) return false;
    this.oublier(); x0--; y0--; const w = x1 - x0 + 2, h = y1 - y0 + 2, f = new Float32Array(w * h); S.fill(0, 0, w * h); for (let k = 0; k < d.length; k += 5) if (d[k + 2]! >= 0) S[(d[k + 1]! - y0) * w + d[k]! - x0] = 1;
    mesurer(w, h, true); for (let i = 0; i < h; i++) f.set(D.subarray((i + 1) * (w + 2) + 1, (i + 1) * (w + 2) + 1 + w), i * w);
    this.fonte = { t, T, m, f, x: x + x0, y: y + y0, w, h, ox: x, axe: relever(f, w, 0, w, h, -x0, -y0), dec: x - ox };
    this.f = f.slice(); this.x = x + x0; this.y = y + y0; this.w = w; this.h = h; this.vu = { x0: x + x0 + 1, y0: y + y0 + 1, x1: x + x1, y1: y + y1 }; this.su = this.traine = true; this.quand = t; this.ox = ox; this.mince = false; return true;
  }
  /** elle vient d'une autre : ce qu'elle tient de dur coule encore avec elle */
  get versee() { return this.fonte?.dec !== undefined; }
  get fond() { return !!this.fonte; }
  renoncer() { this.mince = true; this.voulue = null; }
  /** elle est en train de fondre, ou va le faire */
  get coule() { return !!(this.fonte ?? this.voulue); }
  /** Ce qui vient d'être peint dans `c` rejoint ce qu'on voyait. (cx, cy) : la vue ; `ox` : la marionnette dans le mur ; `sol` : la ligne où elle pose, à l'écran. */
  passer(c: Calque, t: number, cx: number, cy: number, ox: number, sol: number, force: number, debout = true) {
    const neuf = this.quand < 0, dt = neuf ? 0 : t - this.quand, b = c.cadre(); this.quand = t; const vx = ox - this.ox; this.ox = ox;
    if (b.x1 < b.x0 && !this.w) return;
    if (!this.voulue && !this.fonte && !this.traine && b.x1 >= b.x0 && this.souple.allure < LENTE) { // rien ne bouge assez pour couler : on retient la silhouette, sans plus
      const x0 = Math.max(0, b.x0 - 1), y0 = Math.max(0, b.y0 - 1), w = this.w = Math.min(W - 1, b.x1 + 1) - x0 + 1, h = this.h = Math.min(H - 1, b.y1 + 1) - y0 + 1; if (this.brut.length < w * h) this.brut = new Uint8Array(Math.ceil(w * h * 1.3));
      for (let y = 0, n = 0; y < h; y++) for (let x = 0, k = (y + y0) * W + x0; x < w; x++, n++, k++) this.brut[n] = BITS[c.masque[k]!]! >= PLEIN ? 1 : 0;
      this.x = x0 + cx; this.y = y0 + cy; this.su = false; const v = this.vu; v.x0 = b.x0 + cx; v.x1 = b.x1 + cx; v.y0 = b.y0 + cy; v.y1 = b.y1 + cy; return;
    }
    if (!this.su) { const { w, h } = this; this.su = true; if (this.f.length < w * h) this.f = new Float32Array(Math.ceil(w * h * 1.3)); S.set(this.brut.subarray(0, w * h)); mesurer(w, h, false); for (let y = 0; y < h; y++) this.f.set(D.subarray((y + 1) * (w + 2) + 1, (y + 1) * (w + 2) + 1 + w), y * w); }
    if (this.voulue) {
      // un corps étendu n'a pas d'axe où couler : il se couche et se relève par ses membres
      if (!neuf && this.w) { const f = this.relever(), axe = relever(f, this.w, 0, this.w, this.h, ox - vx - this.x, sol + cy - this.y); if (!axe.couche) this.fonte = { t, ...this.voulue, f, x: this.x, y: this.y, w: this.w, h: this.h, ox: ox - vx, axe }; }
      this.voulue = null;
    }
    let F = this.fonte; if (F && t - F.t >= F.T) F = this.fonte = null;
    // la fenêtre : ce qui est peint, ce qui traîne encore, et de quoi couler autour
    const M = 4, v = this.vu, dec = F?.dec ?? 0, a = !neuf && v.x1 >= v.x0; let x0 = b.x0, y0 = b.y0, x1 = b.x1, y1 = b.y1;
    if (a) { x0 = Math.min(x0, v.x0 - cx); y0 = Math.min(y0, v.y0 - cy); x1 = Math.max(x1, v.x1 - cx); y1 = Math.max(y1, v.y1 - cy); } x0 -= M; y0 -= M; x1 += M; y1 += M;
    if (F) { const d = ox - F.ox; x0 = Math.min(x0, F.x + d - cx - 4 + Math.min(0, dec)); x1 = Math.max(x1, F.x + d - cx + F.w + 3 + Math.max(0, dec)); }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1); const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 1 || h < 1) { this.w = 0; return; }
    // la distance au contour de ce qui est peint
    const p = w + 2, { masque, jour, lueur, or } = c; for (let y = 0, n = 0; y < h; y++) for (let x = 0, k = (y + y0) * W + x0; x < w; x++, n++, k++) S[n] = BITS[masque[k]!]! >= PLEIN ? 1 : 0; mesurer(w, h, !!F);
    if (this.g.length < w * h) this.g = new Float32Array(Math.ceil(w * h * 1.3)); const N = this.g, V = this.f, X0 = x0 + cx, Y0 = y0 + cy;
    const s = F ? (t - F.t) / F.T : 1, fond = F ? F.m * Math.sin(Math.PI * Math.min(1, s * 1.04)) ** 1.2 : 0, part = F ? lisse(0.22, 0.86, s) : 1, use = RETRAIT * dt, coule = debout ? POIDS * (1 + 2.2 * fond) * dt : 0;
    const px = ox - cx, pa = px + dec * (1 - part), haut = Math.max(20, sol - b.y0), B = F ? relever(D, p, p + 1, w, h, px - x0, sol - y0) : null, A = F?.axe, Ht = F ? mel(A!.H, B!.H, part) : 1;
    if (F) for (let x = 0; x < w; x++) { const X = x + x0, b = X * 0.05 + t * 3; CG[x] = grain((X + cx) * 1.7, 9 + t * 5) - 0.5; CS[x] = Math.sin(b); CC[x] = Math.cos(b); }
    const l = this.w, dX = X0 - this.x;
    for (let y = 0, n = 0; y < h; y++) {
      const Y = y + y0, r = borne((sol - Y) / haut, 0, 1.3), ya = Y + cy - this.y - coule, j = Math.floor(ya), fy = ya - j, gy = ((Y + cy) & 63) * G, passe = !neuf && j >= -1 && j < this.h, i0 = j * l + dX, i1 = i0 + l;
      const sa = Math.sin(Y * 0.17), ca = Math.cos(Y * 0.17), large = 1 + fond * 0.34 * (1 - r) * (1 - r), mou = 0.4 * borne(1.1 - r, 0.15);
      for (let x = 0; x < w; x++, n++) {
        let d: number;
        if (F) {
          // la cire : tout descend vers le sol, plus ou moins selon la colonne, et s'étale en bas
          const tas = 1 + fond * (0.38 + CG[x]! * mou), sy = sol - (sol - Y) * tas, sx = pa + (x + x0 - pa) / large + fond * 2.2 * (sa * CC[x]! + ca * CS[x]!);
          // et le corps entier glisse d'un axe à l'autre : une tête reste une tête, elle ne s'éteint pas ici pour naître là
          const k = (sol - sy) / Ht, ma = milieu(A!, k), mb = milieu(B!, k), e = sx - pa - mel(ma, mb, part), a = lire(F.f, F.w, 0, F.w, F.h, e + ma + F.ox - F.x, sol - k * A!.H + cy - F.y, 9), b = part <= 0 ? a : lire(D, p, p + 1, w, h, e + mb + px - x0, sol - k * B!.H - y0, 9);
          d = mel(Math.max(a, -8), Math.max(b, -8), part) - fond * 0.9; // en fondant elle s'arrondit, ses trous se bouchent
        } else d = D[(y + 1) * p + x + 1]!;
        // ce qu'on voyait là se retire, et coule un peu ; loin du bord, rien à calculer
        const xa = x + dX; if (passe && xa >= 0 && xa < l && (F || d > -FOND)) {
          const u = j < 0 ? 99 : V[i0 + x]!, v = j + 1 < this.h ? V[i1 + x]! : 99;
          if (u < d || v < d || F) { const q = Math.max(-FOND, u + (v - u) * fy) + use * (0.72 + 0.56 * GRAIN[gy + ((x + X0) & 63)]!) / force; if (q < d && (q >= 0 || d < 0 || F || !this.souple.visage(x + x0, Y))) d = q; }
        }
        N[n] = d;
      }
    }
    if (F) { adoucir(N, w, h, Math.min(1, fond * 3)); adoucir(N, w, h, Math.min(1, fond * 1.5)); if (F.dec !== undefined) miettes(N, w, h); }
    // rendre au calque : dedans, l'encre ; ce qui était découpé (yeux, boutons) reste où il est tant que rien n'a fondu
    const net = F ? Math.max(1 - s / 0.15, lisse(0.78, 1, s)) : 1;
    let xa = 1e5, ya = 1e5, xb = -1e5, yb = -1e5; this.traine = !!F;
    for (let y = 0, n = 0; y < h; y++) for (let x = 0, k = (y + y0) * W + x0; x < w; x++, n++, k++) {
      const noir = S[n]; if (N[n]! < 0) {
        if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; yb = y;
        if (!noir) { masque[k] = 65535; jour[k] = 0; this.traine = true; } else if (F) { jour[k] = jour[k]! * net; lueur[k] = lueur[k]! * net; or[k] = or[k]! * net; }
      } else if (noir) { if (F) masque[k] = jour[k] = lueur[k] = or[k] = 0; } else if (F) masque[k] = 0;
    }
    v.x0 = xa + X0; v.x1 = xb + X0; v.y0 = ya + Y0; v.y1 = yb + Y0;
    c.etendre(x0, y0); c.etendre(x1, y1); this.nettoyer(c, x0, y0, w, h, !!F);
    this.g = this.f; this.f = N; this.x = X0; this.y = Y0; this.w = w; this.h = h;
  }
  /** la silhouette qu'on voyait, distances comprises */
  private relever() { const { f, w, h } = this; for (let i = 0; i < w * h; i++) S[i] = f[i]! < 0 ? 1 : 0; mesurer(w, h, true); const o = new Float32Array(w * h); for (let y = 0; y < h; y++) o.set(D.subarray((y + 1) * (w + 2) + 1, (y + 1) * (w + 2) + 1 + w), y * w); return o; }
  /** pas de grain perdu : une case d'encre seule, ou à peine tenue, s'en va */
  private nettoyer(c: Calque, x0: number, y0: number, w: number, h: number, fond: boolean) {
    const N = this.g; for (let y = 1; y < h - 1; y++) for (let x = 1, n = y * w + 1; x < w - 1; x++, n++) if (N[n]! < 0 && (fond || D[(y + 1) * (w + 2) + x + 1]! > 0) && (N[n - 1]! < 0 ? 1 : 0) + (N[n + 1]! < 0 ? 1 : 0) + (N[n - w]! < 0 ? 1 : 0) + (N[n + w]! < 0 ? 1 : 0) < 2) c.masque[(y + y0) * W + x + x0] = 0;
  }
}

let F0 = new Float32Array(0);
/** Ce qui ne tient plus au sol est déjà parti : rien ne flotte en miettes. */
function tenir(N: Float32Array, w: number, h: number, sol: number) {
  const T = I; T.fill(0, 0, w * h); // de bas en haut, puis de haut en bas pour ce qui pend, puis encore
  for (const [a, b, s] of [[h - 1, -1, -1], [0, h, 1], [h - 1, -1, -1]] as const) for (let y = a; y !== b; y += s) {
    const l = y * w, v = y - s >= 0 && y - s < h ? l - s * w : -1;
    for (let x = 0; x < w; x++) if (N[l + x]! < 0 && (y >= sol || (x && T[l + x - 1]) || (v >= 0 && (T[v + x] || (x && T[v + x - 1]) || (x < w - 1 && T[v + x + 1]))))) T[l + x] = 1;
    for (let x = w - 2; x >= 0; x--) if (N[l + x]! < 0 && T[l + x + 1]) T[l + x] = 1;
  }
  for (let i = 0; i < w * h; i++) if (!T[i]) N[i] = 9;
}
/** Deux distances en une, sans arête là où elles se croisent. */
const joindre = (a: number, b: number, r: number) => { const h = Math.max(r - Math.abs(a - b), 0) / r; return Math.max(a, b) + h * h * r / 4; };
/**
 * La silhouette rangée dans S (et mesurée dans D) vient au monde, ou s'en va : ce qu'il en est là, en distances, dans F0. `k` 0..1.
 * Elle naît : l'encre sort du mur à la tête, descend en coulures, déborde un peu, et se resserre en silhouette. Elle part : elle ne tient plus, elle glisse à ses pieds et s'y boit.
 * (X0, Y0) : la fenêtre dans le mur, pour que le grain ne la suive pas ; `haut`, `bas` : ses lignes ; `epais` : de combien elle déborde avant de se resserrer.
 */
function lever(w: number, h: number, haut: number, bas: number, k: number, part: boolean, X0: number, Y0: number, t: number, graine: number, epais = 1) {
  const p = w + 2, H0 = Math.max(8, bas - haut + 1), u = 1 - k, long = Math.min(26, H0 * (part ? 0.4 : 0.5));
  // où en est le bord de l'encre, colonne par colonne
  const av = part ? haut - 5 + (H0 + long * 0.75) * u ** 1.1 : haut - 3 + (H0 + long + 10) * lisse(-0.15, 0.8, k), gonfle = part ? 0 : 2.4 * epais * (1 - lisse(0.35, 1, k)), bu = 5 * lisse(0.78, 1, u);
  for (let x = 0; x < w; x++) CG[x] = av - long * grain((x + X0) * 2.3 + graine * 61, 7 + graine * 23);
  if (F0.length < w * h) F0 = new Float32Array(Math.ceil(w * h * 1.3));
  for (let y = 0, n = 0; y < h; y++) {
    const r = borne((bas - y) / H0, 0, 1), sy = Math.max(0, bas - (bas - y) * (1 + 0.45 * u)), mare = Math.max(0, 1 - (bas - y) / 7) * 5 * u * (1 - r) + 1.8 * u * (1 - r) - bu; // au bord du sol, elle s'étale avant d'être bue
    for (let x = 0; x < w; x++, n++) F0[n] = part ? joindre(lire(D, p, p + 1, w, h, x, sy, 9) - mare, Math.min((CG[x]! - y) * 0.45, y > bas - 3 ? -1 : 99), 4)
      : joindre(D[(y + 1) * p + x + 1]! - gonfle - 1.1 * u * (GRAIN[(((y + Y0) * 2 + (t * 26 | 0)) & 63) * G + (((x + X0) * 2) & 63)]! - 0.5), (y - CG[x]!) * 0.45, 4);
  }
  adoucir(F0, w, h, Math.min(1, u * 4)); adoucir(F0, w, h, Math.min(1, u * 2));
  if (part) tenir(F0, w, h, bas - 2);
}
/** Ce qui était découpé en clair revient quand elle s'est resserrée, et se perd dès qu'elle s'en va. */
const clair = (k: number, part: boolean) => (part ? lisse(0.7, 1, k) : lisse(0.72, 1, k));
/** Ce qui est peint dans `c` vient au monde, ou s'en va. `k` 0..1 : ce qu'il en est là. */
export function couler(c: Calque, k: number, part: boolean, cx: number, cy: number, t: number, graine: number) {
  const b = c.cadre(); if (b.x1 < b.x0) return; const M = 5, x0 = Math.max(0, b.x0 - M), y0 = Math.max(0, b.y0 - M), x1 = Math.min(W - 1, b.x1 + M), y1 = Math.min(H - 1, b.y1 + M), w = x1 - x0 + 1, h = y1 - y0 + 1, { masque, jour, lueur, or } = c;
  let haut = -1, bas = -1; for (let y = 0, n = 0; y < h; y++) for (let x = 0, i = (y + y0) * W + x0; x < w; x++, n++, i++) if ((S[n] = BITS[masque[i]!]! >= PLEIN ? 1 : 0)) { if (haut < 0) haut = y; bas = y; } if (bas < 0) return; mesurer(w, h, true);
  const net = clair(k, part); lever(w, h, haut, bas, k, part, x0 + cx, y0 + cy, t, graine);
  for (let y = 0, n = 0; y < h; y++) for (let x = 0, i = (y + y0) * W + x0; x < w; x++, n++, i++) {
    if (F0[n]! < 0 && y <= bas) { if (!S[n]) { masque[i] = 65535; jour[i] = lueur[i] = or[i] = 0; } else { jour[i] = jour[i]! * net; lueur[i] = lueur[i]! * net; or[i] = or[i]! * net; } } else if (S[n]) masque[i] = jour[i] = lueur[i] = or[i] = 0; else { masque[i] = 0; or[i] = or[i]! * net; lueur[i] = lueur[i]! * net; }
  }
  c.etendre(x0, y0); c.etendre(x1, y1);
}

/** instants gardés d'une image qui naît ou s'en va */
const INSTANTS = 12;
const coulees = new WeakMap<Frame, Frame[]>();
/**
 * La même chose pour une ombre peinte une fois pour toutes, une image fixe : ce qu'on en voit quand l'encre en est à `k`, 0..1.
 * `part` sert aussi à l'envers : ce qui n'a pas de tête, un tas, sourd du sol comme il s'y boit. Chaque instant n'est peint qu'une fois.
 */
export function coulerImage(f: Frame, k: number, part: boolean): Frame {
  const n = Math.max(1, Math.ceil(borne(k) * INSTANTS)); if (n >= INSTANTS) return f; const l = coulees.get(f) ?? []; coulees.set(f, l); const id = n + (part ? INSTANTS : 0); return l[id] ??= image(f, n / INSTANTS, part);
}
function image(f: Frame, k: number, part: boolean): Frame {
  const M = 5, { albedo: A, geo: Q, mat: R } = f.surface, w = A.w + 2 * M, h = A.h + M, px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: px(), geo: px(), mat: px() };
  let haut = -1, bas = -1, noir = 0, m = 1e4; S.fill(0, 0, w * h);
  for (let y = 0, i = 0; y < A.h; y++) for (let x = 0; x < A.w; x++, i += 4) { if (!A.data[i + 3]) continue; S[(y + M) * w + x + M] = 1; if (haut < 0) haut = y + M; bas = y + M; const v = A.data[i]! + A.data[i + 1]! + A.data[i + 2]! + R.data[i]! * 9; if (v < m) { m = v; noir = i; } }
  if (bas < 0) return f; mesurer(w, h, true); lever(w, h, haut, bas, k, part, 0, 0, 0, 0.37, borne((bas - haut) / 48)); const net = clair(k, part), N = [A.data[noir]!, A.data[noir + 1]!, A.data[noir + 2]!];
  for (let y = 0, n = 0; y <= bas; y++) for (let x = 0; x < w; x++, n++) {
    if (F0[n]! >= 0) continue; const o = n * 4, dedans = S[n], i = ((y - M) * A.w + x - M) * 4;
    for (let c = 0; c < 3; c++) { s.albedo.data[o + c] = dedans ? mel(N[c]!, A.data[i + c]!, net) : N[c]!; s.geo.data[o + c] = dedans ? Q.data[i + c]! : c < 2 ? 128 : borne(f.ay + M - y, 0, 255); s.mat.data[o + c] = dedans ? R.data[i + c]! * net : 0; }
    s.albedo.data[o + 3] = s.geo.data[o + 3] = s.mat.data[o + 3] = 255;
  }
  return { surface: s, ax: f.ax + M, ay: f.ay + M };
}

/** Une forme pleine coule dans une autre, sur la même fenêtre : `de` et `vers` valent 1 où elles sont noires, rangées de `w`, la ligne du haut d'abord. */
export class Coulee {
  private de: Float32Array; private vers: Float32Array;
  constructor(de: ArrayLike<number>, vers: ArrayLike<number>, readonly w: number, readonly h: number) { this.de = this.sdf(de); this.vers = this.sdf(vers); }
  private sdf(m: ArrayLike<number>) { const { w, h } = this, o = new Float32Array(w * h); for (let i = 0; i < w * h; i++) S[i] = m[i] ? 1 : 0; mesurer(w, h, true); for (let y = 0; y < h; y++) o.set(D.subarray((y + 1) * (w + 2) + 1, (y + 1) * (w + 2) + 1 + w), y * w); return o; }
  /** Où elle est noire à `k`, 0..1. Elle s'affaisse un peu, comme de la cire (`m`), et se relève en l'autre ; `sol` : la ligne où elle pose. */
  forme(k: number, sol = this.h - 1, m = 0.3): Uint8Array {
    const { w, h, de, vers } = this, o = new Uint8Array(w * h), fond = m * Math.sin(Math.PI * borne(k)), part = lisse(0, 1, k), N = new Float32Array(w * h);
    for (let x = 0; x < w; x++) CG[x] = grain(x * 1.7, 9 + k * 4) - 0.5;
    for (let y = 0, n = 0; y < h; y++) {
      const mou = 0.4 * borne(1.1 - (sol - y) / h, 0.15); for (let x = 0; x < w; x++, n++) {
        const sy = sol - (sol - y) * (1 + fond * (0.38 + CG[x]! * mou)), X = Math.min(x, w - 1.002), Y = borne(sy, 0, h - 1.002), a = lire(de, w, 0, w, h, X, Y, 9), b = lire(vers, w, 0, w, h, X, Y, 9);
        // le bord balaie tout ce qui les sépare, à une allure un peu inégale : rien ne s'allume ni ne s'éteint d'un bloc
        N[n] = mel(a, b, part) + (GRAIN[(y & 63) * G + (x & 63)]! - 0.5) * 4 * Math.sin(Math.PI * part) - fond * 0.9;
      }
    }
    adoucir(N, w, h, Math.min(1, fond * 6)); for (let i = 0; i < w * h; i++) o[i] = N[i]! < 0 ? 1 : 0; return o;
  }
}
