/** LES NOMS DES CHAPITRES : les lettres du logo, complétées, et la façon dont elles s'allument. */
import { bayer, blendOpaque, Buf, clamp, expand, hex, noise, ramp, smooth, type Color } from '../gfx';
import { curve, field, LETTER_H, LETTERS, type Field, type Shape } from '../lettering';
import { DISPLAY, drawText, textWidth } from '../font';

type Pt = [number, number];
const E = LETTERS.E!, H = LETTERS.H!, stem = (o: number): Pt[] => H.add[0]!.map(([x, y]) => [x + o, y]);
const PLUS: Record<string, Shape> = {
  I: { w: 22, add: [stem(0)] },
  V: { w: 46, add: [[[-1, 0], [20.6, 0], [20.4, 2.4], [17.4, 5], [27, 38], ...curve([[34.6, 11], [35.4, 6.4], [34.4, 3.6]], 4), [31.4, 2.4], [31.2, 0], [47, 0], [46.8, 2.4], [43, 5.4], [26.4, 55], [22.6, 55], [5, 5.4], [-1, 2.4]]] },
  L: { w: 34, add: [[[-.5, 0], [22.4, 0], [22, 2.6], [17.6, 4.8], [17.6, 50.4], ...curve([[25.6, 50], [30, 45.6], [32.6, 38]], 4), [35.4, 38], [33.8, 54], [-.5, 54], [0, 51.5], [4.4, 49.6], [5.4, 40], [5, 5], [-.2, 2.6]]] },
  F: { w: 33, add: [[[0, 0], [32.5, 0], [34, 13], [31.4, 13], ...curve([[29.5, 7.4], [25, 4.2], [17.5, 3.6]], 4), [17.6, 24.2], [23, 24], [25.4, 18], [27.8, 18], [27.8, 35], [25.4, 35], [23, 28.6], [17.8, 28.2], [18, 47], [19, 50.2], [23, 51.8], [23, 54], [-.5, 54], [0, 51.5], [4.4, 49.6], [5.4, 40], [5, 5], [0, 2.6]]] },
  T: { w: 41, add: [[[-.5, 0], [41.5, 0], [43, 14], [40.4, 14], ...curve([[38.4, 8], [34, 4.6], [27, 3.8]], 4), [26.8, 40], [27.6, 49], [31.6, 51.6], [31.6, 54], [9.4, 54], [9.4, 51.6], [13.4, 49], [14.4, 40], [14.2, 3.8], ...curve([[7.4, 4.6], [3, 8], [.8, 14]], 4), [-1.8, 14]]] },
  B: { w: 39, add: [[[-.5, 0], [20, 0], ...curve([[27.6, 1.2], [33.4, 6], [34.4, 13], [32, 20], [27, 25.6]]), ...curve([[33.6, 28.4], [38.6, 34.6], [38.2, 43], [32.8, 50.6], [23, 54]]), [-.5, 54], [0, 51.4], [4.6, 49], [5.2, 38], [5.2, 5], [0, 2.6]]], cut: [[[17.4, 3.6], [19.4, 3.6], ...curve([[22.6, 6.4], [24, 13], [22.4, 20.4], [19, 23.8]]), [17.4, 23.8]], [[17.4, 27.8], [20, 27.8], ...curve([[24.6, 31.4], [26.6, 38.8], [25, 46.4], [20.6, 50.2]]), [17.4, 50.2]]] },
  R: { w: 43, add: [[[-.5, 0], [20, 0], ...curve([[29, 1.4], [35, 7], [36, 15], [33, 23], [27, 28]]), ...curve([[31.6, 36], [36.6, 45], [41, 50.4]]), [44.4, 51.8], [44.4, 54], [31.4, 54], ...curve([[26.6, 47], [22, 37], [17.6, 30.8]]), [17.6, 40], [18, 49], [21.6, 51.6], [21.6, 54], [-.5, 54], [0, 51.4], [4.6, 49], [5.2, 38], [5.2, 5], [0, 2.6]]], cut: [[[17.4, 3.6], [19.4, 3.6], ...curve([[23.6, 7], [25.2, 15], [23.2, 23], [19, 27]]), [17.4, 27]]] },
  N: { w: 47, add: [[[-1, 0], [15.4, 0], [36.6, 36], [36.6, 6], [33, 2.4], [32.8, 0], [47.6, 0], [47.4, 2.4], [43.4, 5.4], [42.6, 16], [42.6, 55], [38.8, 55], [11.6, 9.6], [11.6, 46], [12.4, 49.4], [16.2, 51.8], [16.2, 54], [0, 54], [0, 51.8], [4.4, 49], [5.4, 40], [5.4, 5], [-1, 2.4]]] },
  U: { w: 45, add: [[[-.5, 0], [21.6, 0], [21.4, 2.4], [17.4, 4.8], [17.2, 34], ...curve([[18.4, 43.4], [23, 49.6], [29, 49], [33.4, 43], [35, 34]]), [35, 5.4], [31.2, 2.4], [31, 0], [46, 0], [45.8, 2.4], [41, 5.4], [40.8, 35], ...curve([[38.6, 46], [32, 53.4], [23, 55.2], [13, 53], [6.8, 45.4], [5, 35]]), [5, 5], [-.5, 2.6]]] },
  G: { w: 43, add: [[[34, -.8], [35.4, 17], [32.6, 17], ...curve([[30, 9], [25, 3.6], [20.4, 3], [15.4, 8], [13, 18], [12.8, 31], [15, 43], [20, 50.4], [24, 51.4], [27.6, 49.4]]), [27.8, 35], [27, 31.4], [22.6, 29.4], [22.6, 27], [43.6, 27], [43.6, 29.4], [40, 31.4], [39.4, 35], [39.4, 49], ...curve([[34, 52.6], [27, 55], [19, 55], [9.6, 51], [2.6, 41], [.2, 28], [1.8, 14.6], [7.6, 4.4], [16, -.6], [24, -.4], [30, 2.8]]), [32.4, -.8]]] },
  K: { w: 44, add: [stem(0), [[16, 30], [16, 25], [31.6, 6], [31.4, 3.6], [27.6, 2.4], [27.6, 0], [42.6, 0], [42.4, 2.4], [37, 5], [24.8, 20.4], ...curve([[31, 31], [37.4, 43], [41.4, 50]], 5), [45.4, 51.8], [45.4, 54], [31.4, 54], ...curve([[27.4, 46], [22.4, 34.6], [18.8, 27.4]], 5)]] },
};
/** Un accent aigu posé au-dessus. */
PLUS['É'] = { w: E.w, add: [...E.add, [[13, -4.4], [23, -15], [29.4, -12], [16.4, -3]]] };
const lettre = (c: string): Shape => PLUS[c] ?? LETTERS[c]!;
/** Deux lettres penchées l'une vers l'autre se rapprochent. */
const PRES: Record<string, number> = { AW: 9, WA: 9, AV: 10, VA: 10, AK: 3, RA: 4, LI: 2, LL: 2 };

/** pierre éclairée, et pierre froide */
const CHAUD = expand(ramp('1c1636 5a3560 8f4a5c c9704f f0a659 ffe0a0 fff6d8'), 3), GRIS = expand(ramp('0b0b10 2c2c36 55555f 85858c b6b6ba e4e2de ffffff'), 3);
const NUIT = hex('07060f'), NUITG = hex('050507');
const CAP = 36, PAD = 14;
export class Nom {
  readonly w: number; private readonly f: Field; /** pente du relief (deux nombres par point) et grain de la pierre : calculés une fois */ private readonly n: Float32Array; private readonly grain: Float32Array; private readonly col: Float64Array;
  constructor(readonly rang: string, mot: string, private readonly gris = false, blanc = 11) {
    const ls = [...mot].map(lettre), sx = CAP / LETTER_H * .98; let x = 0; const list = ls.map((s, i) => { const q = { s, x }; x += s.w + blanc - (PRES[mot.slice(i, i + 2)] ?? 0); return q; }); this.w = Math.ceil((x - blanc) * sx);
    this.f = field(list.map(q => ({ ...q, x: q.x + PAD / sx })), this.w + PAD * 2, CAP + PAD * 2, sx, CAP / LETTER_H, PAD);
    const { w, h, d } = this.f, at = (i: number, j: number) => i < 0 || j < 0 || i >= w || j >= h ? -9 : d[j * w + i]!; this.n = new Float32Array(w * h * 2); this.grain = new Float32Array(w * h); this.col = new Float64Array(w * 4);
    for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) if (d[q]! > 0) { const gx = at(i + 1, j) - at(i - 1, j), gy = at(i, j + 1) - at(i, j - 1), g = Math.hypot(gx, gy) || 1; this.n[q * 2] = gx / g; this.n[q * 2 + 1] = gy / g; this.grain[q] = (noise(i * .22, j * .3, 7) - .5) * .1 - .1 * j / h; }
  }
  /** (cx, y) : milieu, haut des lettres. `k` 0..1 : elles s'allument de gauche à droite (`retour` : de droite à gauche) ; `s` : d'où vient la lumière, à l'écran ; `nuit` : ce qu'il faut de noir derrière. */
  draw(b: Buf, cx: number, y: number, k: number, s: { x: number; y: number }, t: number, retour = false) {
    if (k <= 0) return; const { w, h, d } = this.f, X0 = Math.round(cx - this.w / 2) - PAD, Y0 = Math.round(y) - PAD, R = this.gris ? GRIS : CHAUD, N = this.gris ? NUITG : NUIT, m = R.length - 1;
    // ce qui ne dépend que de la colonne : où en est la lumière qui passe, et le frisson de la pierre
    const C = this.col; for (let i = 0; i < w; i++) { const vu = clamp(k * 2 - (retour ? w - i : i) / w); C[i * 4] = smooth(0, .7, vu); C[i * 4 + 1] = smooth(0, .55, vu); C[i * 4 + 2] = .2 * (smooth(.9, .35, Math.abs(vu - .55)) * (1 - smooth(.75, 1, k))); C[i * 4 + 3] = .015 * Math.sin(t * 2.1 + i * .05); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o1 = j * w + i, v = d[o1]!, X = X0 + i, Y = Y0 + j; if (v < -7 || X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue; const o = Y * b.w + X, B = bayer(X, Y);
      if (v <= 0) { const q = clamp(1 + v / 6.5) * C[i * 4]! * .8; if (q > .02) b.px[o] = blendOpaque(b.px[o]!, N, Math.round((Math.floor(q * 5 + B) / 5) * 256)); continue; }
      if (C[i * 4 + 1]! < B) continue;
      const bord = clamp(1 - (v - .4) / 2.1), fx = s.x - X, fy = s.y - Y, D = Math.sqrt(fx * fx + fy * fy) || 1, n = -(this.n[o1 * 2]! * fx + this.n[o1 * 2 + 1]! * fy) / D;
      const q = .60 + .30 * n * bord + C[i * 4 + 2]! + this.grain[o1]! + C[i * 4 + 3]!;
      b.px[o] = R[Math.max(0, Math.min(m, Math.round(q * m + (B - .5) * 1.1)))]!;
    }
    this.numero(b, cx, Math.round(y) - 31, smooth(.45, .95, k), this.gris ? hex('d8322c') : hex('f0a659'), N);
  }
  /** le numéro, entre deux filets */
  numero(b: Buf, cx: number, yn: number, a: number, c: Color, N: Color | undefined) {
    if (a <= 0) return; const W = textWidth(DISPLAY, this.rang); drawText(b, DISPLAY, this.rang, cx, yn, c, { align: 'center', k: a, shadow: N });
    const L = Math.min(92, Math.round(this.w / 2 - W / 2 - 10)); for (let i = 0; i < L * a; i++) { const v = 1 - i / L; for (const X of [cx - W / 2 - 9 - i, cx + W / 2 + 8 + i]) { if (N !== undefined) b.blend(X, yn + 10, N, .7 * a); if (bayer(X, yn) < v * 1.1) b.blend(X, yn + 9, c, a * .85); } }
  }
  /** Combien ce point est à l'intérieur d'une lettre, px (négatif : dehors). (x, y) : depuis le milieu du mot, et depuis le haut des lettres. */
  sur(x: number, y: number) { const { w, h, d } = this.f, i = Math.round(x + this.w / 2) + PAD, j = Math.round(y) + PAD; return i < 0 || j < 0 || i >= w || j >= h ? -9 : d[j * w + i]!; }
  /** À contre-jour : les lettres sont debout devant la lumière `s`, sombres, et leurs bords brûlent. `bas(x)` : la ligne sous laquelle quelque chose les cache. */
  contre(b: Buf, cx: number, y: number, s: { x: number; y: number }, bas: (x: number) => number, R: Uint32Array, t: number) {
    const { w, h, d } = this.f, X0 = Math.round(cx - this.w / 2) - PAD, Y0 = Math.round(y) - PAD, m = R.length - 1;
    for (let i = 0; i < w; i++) { const X = X0 + i; if (X < 0 || X >= b.w) continue; const fin = Math.min(h, Math.ceil(bas(X)) - Y0); for (let j = Math.max(0, -Y0); j < fin; j++) {
      const o = j * w + i, v = d[o]!, Y = Y0 + j; if (v <= 0) continue; const fx = s.x - X, fy = s.y - Y, D = Math.sqrt(fx * fx + fy * fy) || 1, n = -(this.n[o * 2]! * fx + this.n[o * 2 + 1]! * fy) / D, bord = clamp(1 - (v - .4) / 1.5), pres = Math.exp(-D / 95);
      b.px[Y * b.w + X] = R[Math.max(0, Math.min(m, Math.round((.1 + this.grain[o]! + .16 * pres + bord * (.16 + clamp(n * 1.3 + .25) * (.3 + .55 * pres)) + .012 * Math.sin(t * 1.7 + i * .09)) * m + (bayer(X, Y) - .5) * 1.05)))]!;
    } }
  }
}
