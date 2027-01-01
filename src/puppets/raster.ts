/**
 * DÉCOUPE AU CUTTER : remplit des polygones sans anticrénelage visible.
 * Chaque pixel garde un masque de 4x4 sous-échantillons (16 bits). Les pièces d'une marionnette
 * s'y cumulent avant le seuil de 50 % : aucune fente aux articulations, et des profils fidèles
 * même quand un nez ne fait qu'un pixel.
 */
import { VIEW_H, VIEW_W, type Quittee } from '../core/types';

const W = VIEW_W, H = VIEW_H, N = W * H;
export const BITS = new Uint8Array(65536);
for (let i = 1; i < 65536; i++) BITS[i] = BITS[i >> 1]! + (i & 1);
export const PLEIN = 8;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const lisse01 = (t: number) => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return k * k * (3 - 2 * k); };
/** Distance de chaque case au contour, en px : négative dedans, positive dehors. */
function distances(plein: Uint8Array, w: number, h: number): Float32Array {
  const vers = (v: number) => {
    const d = new Float32Array(w * h).fill(999); for (let i = 0; i < d.length; i++) if (plein[i] === v) d[i] = 0;
    const tirer = (i: number, x: number, y: number, dx: number, dy: number) => { if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) d[i] = Math.min(d[i]!, d[i + dx + dy * w]! + (dx && dy ? 1.4 : 1)); };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) for (const [a, b] of [[-1, 0], [-1, -1], [0, -1], [1, -1]] as const) tirer(i, x, y, a, b);
    for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) for (const [a, b] of [[1, 0], [1, 1], [0, 1], [-1, 1]] as const) tirer(i, x, y, a, b);
    return d;
  }, dehors = vers(1), dedans = vers(0); return dehors.map((v, i) => v ? v - 0.5 : 0.5 - dedans[i]!);
}
/** le contour d'une ombre relevée ne change plus : mesuré une fois */
const contours = new WeakMap<Uint8Array, Float32Array>();

export class Calque {
  /** couverture cumulée de la marionnette en cours */
  readonly masque = new Uint16Array(N);
  /** couverture de la seule pièce en cours */
  private piece = new Uint16Array(N);
  /** 0 = noir plein, 255 = jour complet */
  readonly jour = new Uint8Array(N);
  readonly lueur = new Uint8Array(N);
  /** clarté d'or d'une flamme : le contour d'écho et elle partagent le même canal, donc la même encre */
  readonly or = new Uint8Array(N);
  private x0 = W; private y0 = H; private x1 = -1; private y1 = -1;
  /** dernière ligne où l'on dessine : plus bas, c'est coupé */
  fond = H - 1;
  /** là où les bords croisent la ligne, de gauche à droite, et leur sens */
  private croix = new Float64Array(512); private sens = new Int8Array(512);

  /** Polygone fermé en pixels écran [x0, y0, x1, y1...]. `lisere` laisse filer un peu de jour sous la pièce là où elle passe devant une autre. */
  /** ce qu'on peint passe derrière ce qui l'est déjà */
  dessous = false;
  remplir(pts: ArrayLike<number>, lisere = 0) {
    const n = pts.length; if (n < 6) return;
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    for (let i = 0; i < n; i += 2) { const x = pts[i]!, y = pts[i + 1]!; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
    const px0 = Math.max(0, Math.floor(ax)), py0 = Math.max(0, Math.floor(ay)), px1 = Math.min(W - 1, Math.floor(bx)), py1 = Math.min(this.fond, Math.floor(by));
    if (px0 > px1 || py0 > py1) return;
    const { piece, masque, jour, croix, sens, dessous } = this;
    for (let sy = py0 * 4; sy < (py1 + 1) * 4; sy++) {
      const y = (sy + 0.5) / 4; let c = 0, ya = pts[1]!, xa = pts[0]!;
      for (let i = 2; i <= n; i += 2) {
        const j = i < n ? i : 0, y0 = ya, x0 = xa, yb = ya = pts[j + 1]!; xa = pts[j]!;
        if ((y0 <= y) === (yb <= y)) continue;
        const x = x0 + (xa - x0) * (y - y0) / (yb - y0);
        let k = c++; for (; k > 0 && croix[k - 1]! > x; k--) { croix[k] = croix[k - 1]!; sens[k] = sens[k - 1]!; }
        croix[k] = x; sens[k] = yb > y0 ? 1 : -1;
      }
      const rang = (sy & 3) * 4, base = (sy >> 2) * W;
      for (let k = 0, w = 0; k < c - 1; k++) {
        w += sens[k]!; if (!w) continue;
        const a = Math.max(px0 * 4, Math.ceil(croix[k]! * 4 - 0.5)), b = Math.min((px1 + 1) * 4, Math.ceil(croix[k + 1]! * 4 - 0.5));
        for (let s = a; s < b;) {
          if ((s & 3) === 0 && s + 4 <= b) { piece[base + (s >> 2)]! |= 15 << rang; s += 4; } else { piece[base + (s >> 2)]! |= 1 << (rang + (s & 3)); s++; }
        }
      }
    }
    if (lisere && !dessous) for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const i = y * W + x; if (BITS[piece[i]!]! < PLEIN) continue;
      if (x < W - 1) this.fente(i + 1, lisere); if (y < H - 1) this.fente(i + W, lisere);
    }
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const i = y * W + x, m = piece[i]!; if (!m) continue; if (dessous && BITS[masque[i]!]! >= PLEIN) { piece[i] = 0; continue; }
      if (BITS[m]! >= PLEIN) { jour[i] = 0; this.lueur[i] = 0; }
      masque[i]! |= m; piece[i] = 0;
    }
    this.etendre(px0, py0); this.etendre(px1, py1);
  }
  private fente(i: number, v: number) { if (BITS[this.piece[i]!]! < PLEIN && BITS[this.masque[i]!]! >= PLEIN) this.jour[i] = v; }
  /** ce qui est peint, en pixels écran */
  cadre() { return { x0: this.x0, y0: this.y0, x1: this.x1, y1: this.y1 }; }
  plein(i: number) { return BITS[this.masque[i]!]! >= PLEIN; }
  etendre(x: number, y: number) { if (x < this.x0) this.x0 = x; if (y < this.y0) this.y0 = y; if (x > this.x1) this.x1 = x; if (y > this.y1) this.y1 = y; }

  pixel(x: number, y: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x; if (this.dessous && BITS[this.masque[i]!]! >= PLEIN) return; this.masque[i] = 65535; this.jour[i] = 0; this.etendre(x, y);
  }
  /** Trait d'un pixel : fil, mèche, frange, doigt. */
  trait(xa: number, ya: number, xb: number, yb: number) {
    let x = Math.floor(xa), y = Math.floor(ya); const X = Math.floor(xb), Y = Math.floor(yb);
    const dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1; let e = dx + dy;
    for (let g = 0; g < 900; g++) {
      this.pixel(x, y); if (x === X && y === Y) return;
      const d = 2 * e; if (d >= dy) { e += dy; x += sx; } if (d <= dx) { e += dx; y += sy; }
    }
  }
  private noir(x: number, y: number) { return x >= 0 && y >= 0 && x < W && y < H && BITS[this.masque[y * W + x]!]! >= PLEIN; }
  /** Découpe ajourée d'un pixel. Refusée au bord : elle y ferait une encoche au lieu d'un motif. `or` 0..1 : dans un souvenir il brille un peu, et se lit même sur un mur noir. */
  ajour(xf: number, yf: number, v = 255, or = 0) {
    const x = Math.floor(xf), y = Math.floor(yf);
    if (this.noir(x, y) && this.noir(x - 1, y) && this.noir(x + 1, y) && this.noir(x, y - 1) && this.noir(x, y + 1)) { const i = y * W + x; this.jour[i] = v; if (or) this.or[i] = Math.max(this.or[i]!, or * 255); }
  }
  /** Rangée de jours régulière : un pixel sur `pas`, comptée en pixels pour rester nette quel que soit l'angle. */
  galon(xa: number, ya: number, xb: number, yb: number, pas: number, v = 255) {
    const n = Math.floor(Math.max(Math.abs(xb - xa), Math.abs(yb - ya)) / pas); if (n < 1) return;
    const k = pas / Math.max(Math.abs(xb - xa), Math.abs(yb - ya)); for (let i = 0; i <= n; i++) this.ajour(xa + (xb - xa) * k * i, ya + (yb - ya) * k * i, v);
  }
  oeil(xf: number, yf: number, v: number) {
    const x = Math.floor(xf), y = Math.floor(yf); if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.lueur[y * W + x] = Math.max(this.lueur[y * W + x]!, v * 255); this.etendre(x, y);
  }

  /** Une flamme et son halo : des paliers francs, tramés seulement aux passages. `r` rayon, `v` 0..1 éclat du premier palier. */
  halo(xf: number, yf: number, r: number, v: number) {
    if (r < 1 || v < 0.02) return; const cx = Math.floor(xf), cy = Math.floor(yf), R = Math.ceil(r);
    for (let y = Math.max(0, cy - R); y <= Math.min(H - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x++) {
      const d = Math.hypot(x - cx, y - cy) / r, k = Math.ceil((1 - d) * 3 - 0.5 + (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - 0.5) * 0.7); if (k < 1) continue;
      const i = y * W + x; this.or[i] = Math.max(this.or[i]!, 255 * v * k / 3); this.etendre(x, y);
    }
  }
  /** un pixel de feu, à travers tout */
  feu(xf: number, yf: number, v: number) {
    const x = Math.floor(xf), y = Math.floor(yf); if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x; this.or[i] = Math.max(this.or[i]!, v * 255); this.jour[i] = 255; this.etendre(x, y);
  }

  /** un pixel d'étoffe mince, seulement là où rien n'est déjà peint : qui se tient derrière se devine */
  voile(x: number, y: number, jour: number) {
    if (x < 0 || y < 0 || x >= W || y >= H || this.noir(x, y)) return;
    const i = y * W + x; this.masque[i] = 65535; this.jour[i] = jour; this.etendre(x, y);
  }

  /** Ce qui est déjà peint s'éclaircit d'un coup : qui s'éloigne dans une pièce claire s'y dissout. */
  palir(v: number) {
    for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) { const i = y * W + x; if (this.masque[i]) this.jour[i] = v + this.jour[i]! * (255 - v) / 255; }
  }

  /** Bords hérissés : des épines d'un pixel poussent hors du contour, surtout vers le haut et l'arrière. */
  herisser(force: number, graine: number, ox: number, oy: number, arriere: number) {
    if (force <= 0.02) return;
    const { x0, y0, x1, y1 } = this, pousses: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!this.noir(x, y)) continue;
      const g = !this.noir(x - 1, y), d = !this.noir(x + 1, y), h = !this.noir(x, y - 1), b = !this.noir(x, y + 1);
      if (!g && !d && !h && !b || (b && !h)) continue;
      const r = hacher(x - ox, y - oy, graine); if (r > 0.1 + force * 0.32) continue;
      const nx = (d ? 1 : 0) - (g ? 1 : 0) + arriere * 0.5, long = 1 + Math.floor(force * 4.2 * hacher(y - oy, x - ox, graine + 7));
      pousses.push(x, y, x + Math.sign(nx) * Math.ceil(long * 0.6), y - long);
    }
    for (let i = 0; i < pousses.length; i += 4) this.trait(pousses[i]!, pousses[i + 1]!, pousses[i + 2]!, pousses[i + 3]!);
  }

  /**
   * Un seul corps entre une ombre et celui qui est peint : chaque point pèse sa distance aux deux contours. `m` posée coin bas gauche en (ox, oy), `part(ligne)` 0 = elle, 1 = lui.
   * Tout ce qu'il a de découpé (reprises, boutons, yeux) n'apparaît qu'à la fin.
   */
  resserrer(m: Pick<Quittee, 'w' | 'h' | 'bits'>, ox: number, oy: number, part: (ligne: number) => number) {
    const { w, h } = m; let a = contours.get(m.bits); if (!a) contours.set(m.bits, a = distances(m.bits, w, h));
    const lui = new Uint8Array(w * h), pour = (f: (i: number, n: number, ligne: number) => void) => { for (let r = 0, n = 0; r < h; r++) for (let c = 0; c < w; c++, n++) { const x = ox + c, y = oy - r; if (x >= 0 && y >= 0 && x < W && y < H) f(y * W + x, n, r); } };
    pour((i, n) => { if (BITS[this.masque[i]!]! >= PLEIN) lui[n] = 1; }); const b = distances(lui, w, h); let rang = -1, k = 0;
    pour((i, n, r) => {
      if (r !== rang) k = part(rang = r); const vu = lisse01((k - 0.72) / 0.28);
      if (a[n]! * (1 - k) + b[n]! * k < 0) { this.masque[i] = 65535; this.jour[i] = lui[n] ? this.jour[i]! * vu : 0; this.lueur[i] = lui[n] ? this.lueur[i]! * vu : 0; } else this.masque[i] = this.jour[i] = this.lueur[i] = this.or[i] = 0;
    });
    this.etendre(Math.max(0, ox), Math.max(0, oy - h + 1)); this.etendre(Math.min(W - 1, ox + w - 1), Math.min(H - 1, oy));
  }

  /** Rend ce qui est peint, relatif à (ox, oy), puis vide le calque. `echo` : éclat du contour (0 = au présent), `galon` : celui des galons. `fil` : jour laissé tout autour, là où il passe devant celui qu'il touche. */
  detacher(ox: number, oy: number, echo: number, fil = 0, galon = 1): Decoupe {
    const { masque, jour, lueur, or } = this, d: number[] = [];
    if (this.x1 >= 0) {
      const X0 = Math.max(0, this.x0 - 1), Y0 = Math.max(0, this.y0 - 1), X1 = Math.min(W - 1, this.x1 + 1), Y1 = Math.min(H - 1, this.y1 + 1);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * W + x; let b = 0;
        if (BITS[masque[i]!]! >= PLEIN) { d.push(x - ox, y - oy, 255 - jour[i]!, lueur[i]!, jour[i] && echo ? or[i]! * galon : 0); continue; }
        if (!echo && !fil) continue; const bord = this.noir(x - 1, y) || this.noir(x + 1, y) || this.noir(x, y - 1) || this.noir(x, y + 1); if (echo) b = Math.max(or[i]! * galon, bord ? 255 * echo : 0);
        if (b || (bord && fil)) d.push(x - ox, y - oy, -1, bord ? fil : 0, b);
      }
    }
    this.vider(); return Int16Array.from(d);
  }
  /** Copie le contour et la matière pour qui veut redessiner la silhouette autrement (croquis du carnet). */
  silhouette(): { x: number; y: number; w: number; h: number; plein: (x: number, y: number) => boolean; perce: (x: number, y: number) => boolean } {
    return { x: this.x0, y: this.y0, w: this.x1 - this.x0 + 1, h: this.y1 - this.y0 + 1, plein: (x, y) => this.noir(x, y), perce: (x, y) => x >= 0 && y >= 0 && x < W && y < H && this.jour[y * W + x]! > 0 };
  }
  vider() {
    for (let y = this.y0; y <= this.y1; y++) { const a = y * W + this.x0, b = y * W + this.x1 + 1; this.masque.fill(0, a, b); this.jour.fill(0, a, b); this.lueur.fill(0, a, b); this.or.fill(0, a, b); }
    this.x0 = W; this.y0 = H; this.x1 = -1; this.y1 = -1;
  }
}

/** Marionnette découpée, prête à poser : x, y, noirceur (-1 : hors du corps, contour ou halo ; -1 - n : au bord d'un corps doux, noir de n seulement), yeux (hors du corps : le fil de jour), or. */
export type Decoupe = Int16Array;
/**
 * Une petite chose ronde qui file ou roule (une balle), au bord doux. Découpée au cutter, six pixels de large n'ont jamais deux fois la même forme : une bosse lui poussait d'un côté, puis de l'autre, à chaque demi-pixel.
 * Ici chaque case est noire de la part que la balle en couvre : elle avance du même pas quelle que soit la grille. (cx, cy) : son milieu ; `vers` : où pointe `ry`, rad, 0 = vers le haut ; `point` : la couture ; `echo`, `fil` : comme dans `detacher`.
 */
export function perle(cx: number, cy: number, rx: number, ry: number, point: { x: number; y: number; v: number }, echo: number, fil: number, vers = 0): Decoupe {
  const d: number[] = [], part = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), c = Math.cos(vers), s = Math.sin(vers), mx = vers ? Math.max(rx, ry) : rx, my = vers ? mx : ry;
  for (let y = Math.floor(cy - my) - 2; y <= cy + my + 1; y++) for (let x = Math.floor(cx - mx) - 2; x <= cx + mx + 1; x++) {
    const u = x + 0.5 - cx, v = y + 0.5 - cy, r = Math.hypot((u * c + v * s) / rx, (v * c - u * s) / ry) || 1e-6, a = (r - 1) * Math.hypot(u, v) / r, noir = part(0.5 - a), bord = part(1 - Math.abs(a - 0.5)); // `a` : px jusqu'au bord, négatif dedans
    if (noir >= 0.98) { d.push(x, y, 255 - 255 * point.v * part(1.2 - Math.abs(x + 0.5 - point.x)) * part(1.2 - Math.abs(y + 0.5 - point.y)), 0, 0); continue; }
    if (noir > 0.02 || bord * (echo + fil) > 0.02) d.push(x, y, -1 - Math.round(254 * noir), fil * bord, 255 * echo * bord);
  }
  return Int16Array.from(d);
}
/** Pose une découpe dans l'image. `cache` dit si un pixel est hors de l'écran ou derrière un autre. */
export function poser(out: Uint8ClampedArray, d: Decoupe, ox: number, oy: number, alpha: number, cache: (x: number, y: number) => boolean) {
  for (let k = 0; k < d.length; k += 5) {
    const x = d[k]! + ox, y = d[k + 1]! + oy; if (x < 0 || y < 0 || x >= W || y >= H || cache(x, y)) continue;
    const o = (y * W + x) * 4, n = d[k + 2]!, b = d[k + 4]! * alpha;
    if (n < 0) { if (out[o]! >= 128) out[o] = Math.min(out[o]!, 255 - d[k + 3]! * alpha); else { const s = (-1 - n) * alpha; if (s > out[o]!) out[o] = s; if (b > out[o + 2]!) out[o + 2] = b; } continue; } // les corps restent noirs devant la lumière
    const v = n * alpha, l = d[k + 3]! * alpha; if (v > out[o]!) out[o] = v; if (l > out[o + 1]!) out[o + 1] = l;
    if (n === 255) out[o + 2] = 0; else if (b > out[o + 2]!) out[o + 2] = b;
  }
}

export function hacher(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
