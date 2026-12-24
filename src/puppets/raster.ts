/**
 * DÉCOUPE AU CUTTER : remplit des polygones sans anticrénelage visible.
 * Chaque pixel garde un masque de 4x4 sous-échantillons (16 bits). Les pièces d'une marionnette
 * s'y cumulent avant le seuil de 50 % : aucune fente aux articulations, et des profils fidèles
 * même quand un nez ne fait qu'un pixel.
 */
import { VIEW_H, VIEW_W } from '../core/types';

const W = VIEW_W, H = VIEW_H, N = W * H;
const BITS = new Uint8Array(65536);
for (let i = 1; i < 65536; i++) BITS[i] = BITS[i >> 1]! + (i & 1);
const PLEIN = 8;

export class Calque {
  /** couverture cumulée de la marionnette en cours */
  private masque = new Uint16Array(N);
  /** couverture de la seule pièce en cours */
  private piece = new Uint16Array(N);
  /** 0 = noir plein, 255 = jour complet */
  private jour = new Uint8Array(N);
  private lueur = new Uint8Array(N);
  private x0 = W; private y0 = H; private x1 = -1; private y1 = -1;
  private croix: { x: number; s: number }[] = [];

  /** Polygone fermé en pixels écran [x0, y0, x1, y1...]. `lisere` laisse filer un peu de jour sous la pièce là où elle passe devant une autre. */
  remplir(pts: ArrayLike<number>, lisere = 0) {
    const n = pts.length; if (n < 6) return;
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    for (let i = 0; i < n; i += 2) { const x = pts[i]!, y = pts[i + 1]!; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
    const px0 = Math.max(0, Math.floor(ax)), py0 = Math.max(0, Math.floor(ay)), px1 = Math.min(W - 1, Math.floor(bx)), py1 = Math.min(H - 1, Math.floor(by));
    if (px0 > px1 || py0 > py1) return;
    const { piece, masque, jour, croix } = this;
    for (let sy = py0 * 4; sy < (py1 + 1) * 4; sy++) {
      const y = (sy + 0.5) / 4; let c = 0;
      for (let i = 0; i < n; i += 2) {
        const j = i + 2 < n ? i + 2 : 0, ya = pts[i + 1]!, yb = pts[j + 1]!;
        if ((ya <= y) === (yb <= y)) continue;
        const x = pts[i]! + (pts[j]! - pts[i]!) * (y - ya) / (yb - ya);
        const e = croix[c] ?? (croix[c] = { x: 0, s: 0 }); e.x = x; e.s = yb > ya ? 1 : -1;
        for (let k = c; k > 0 && croix[k - 1]!.x > croix[k]!.x; k--) { const t = croix[k]!; croix[k] = croix[k - 1]!; croix[k - 1] = t; }
        c++;
      }
      const rang = (sy & 3) * 4, base = (sy >> 2) * W;
      for (let k = 0, w = 0; k < c - 1; k++) {
        w += croix[k]!.s; if (!w) continue;
        const a = Math.max(px0 * 4, Math.ceil(croix[k]!.x * 4 - 0.5)), b = Math.min((px1 + 1) * 4, Math.ceil(croix[k + 1]!.x * 4 - 0.5));
        for (let s = a; s < b;) {
          if ((s & 3) === 0 && s + 4 <= b) { piece[base + (s >> 2)]! |= 15 << rang; s += 4; } else { piece[base + (s >> 2)]! |= 1 << (rang + (s & 3)); s++; }
        }
      }
    }
    if (lisere) for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const i = y * W + x; if (BITS[piece[i]!]! < PLEIN) continue;
      if (x < W - 1) this.fente(i + 1, lisere); if (y < H - 1) this.fente(i + W, lisere);
    }
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
      const i = y * W + x, m = piece[i]!; if (!m) continue;
      if (BITS[m]! >= PLEIN) { jour[i] = 0; this.lueur[i] = 0; }
      masque[i]! |= m; piece[i] = 0;
    }
    this.etendre(px0, py0); this.etendre(px1, py1);
  }
  private fente(i: number, v: number) { if (BITS[this.piece[i]!]! < PLEIN && BITS[this.masque[i]!]! >= PLEIN) this.jour[i] = v; }
  private etendre(x: number, y: number) { if (x < this.x0) this.x0 = x; if (y < this.y0) this.y0 = y; if (x > this.x1) this.x1 = x; if (y > this.y1) this.y1 = y; }

  pixel(x: number, y: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x; this.masque[i] = 65535; this.jour[i] = 0; this.etendre(x, y);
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
  /** Découpe ajourée d'un pixel. Refusée au bord : elle y ferait une encoche au lieu d'un motif. */
  ajour(xf: number, yf: number, v = 255) {
    const x = Math.floor(xf), y = Math.floor(yf);
    if (this.noir(x, y) && this.noir(x - 1, y) && this.noir(x + 1, y) && this.noir(x, y - 1) && this.noir(x, y + 1)) this.jour[y * W + x] = v;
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

  /** Verse la marionnette dans l'image finale puis vide le calque. `cache` dit si un pixel est hors de l'écran ou derrière un autre. */
  verser(out: Uint8ClampedArray, alpha: number, echo: boolean, cache: (x: number, y: number) => boolean) {
    const { masque, jour, lueur } = this;
    if (this.x1 >= 0) {
      const X0 = Math.max(0, this.x0 - 1), Y0 = Math.max(0, this.y0 - 1), X1 = Math.min(W - 1, this.x1 + 1), Y1 = Math.min(H - 1, this.y1 + 1);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * W + x, o = i * 4; if (cache(x, y)) continue;
        if (this.noir(x, y)) {
          const v = (255 - jour[i]!) * alpha; if (v > out[o]!) out[o] = v;
          const l = lueur[i]! * alpha; if (l > out[o + 1]!) out[o + 1] = l;
          if (!jour[i]) out[o + 2] = 0;
        } else if (echo && out[o]! < 128 && (this.noir(x - 1, y) || this.noir(x + 1, y) || this.noir(x, y - 1) || this.noir(x, y + 1))) {
          out[o + 2] = Math.max(out[o + 2]!, 255 * alpha);
        }
      }
    }
    this.vider();
  }
  /** Copie le contour et la matière pour qui veut redessiner la silhouette autrement (croquis du carnet). */
  silhouette(): { x: number; y: number; w: number; h: number; plein: (x: number, y: number) => boolean; perce: (x: number, y: number) => boolean } {
    return { x: this.x0, y: this.y0, w: this.x1 - this.x0 + 1, h: this.y1 - this.y0 + 1, plein: (x, y) => this.noir(x, y), perce: (x, y) => x >= 0 && y >= 0 && x < W && y < H && this.jour[y * W + x]! > 0 };
  }
  vider() {
    for (let y = this.y0; y <= this.y1; y++) { const a = y * W + this.x0, b = y * W + this.x1 + 1; this.masque.fill(0, a, b); this.jour.fill(0, a, b); this.lueur.fill(0, a, b); }
    this.x0 = W; this.y0 = H; this.x1 = -1; this.y1 = -1;
  }
}

export function hacher(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
