/** L'ENSEIGNE : le titre du jeu, taillé dans la pierre et éclairé par la lanterne. ECHOES se répète, SHADOWS se défait. */
import { bayer, blendOpaque, Buf, over, clamp, hex, noise, RAMP, smooth, tone } from './gfx';
import { drawText, textWidth, TEXT } from './font';
import { field, LETTER_H, setWord, type Field } from './lettering';

export const ENSEIGNE = { w: 214, h: 92 };
const CAP = 35, SX = .68, PAD = 10, NUIT = hex('0d0b1e');
const mot = (s: string): Field => { const { list } = setWord(s, ENSEIGNE.w / SX); return field(list.map(l => ({ ...l, x: l.x + PAD / SX })), ENSEIGNE.w + PAD * 2, CAP + PAD * 2, SX, CAP / LETTER_H, PAD); };
const FEU = [hex('fff4d0'), hex('ffc060'), hex('e0702e')] as const;
export interface Flamme { x: number; y: number; k: number }

export class Enseigne {
  private readonly haut = mot('ECHOES'); private readonly bas = mot('SHADOWS');
  /** (x, y) = coin haut gauche des lettres ; `k` 0..1 : le titre se découvre ; `choc` 1..0 juste après l'allumage */
  draw(b: Buf, x: number, y: number, t: number, k: number, f: Flamme, choc = 0) {
    if (k <= 0) return; this.word(b, this.haut, x, y, t, k, f, choc, false); this.word(b, this.bas, x, y + 57, t, k, f, choc, true);
    // entre les deux : deux filets et trois lettres de rien
    const s = 'O F   T H E', w = textWidth(TEXT, s), cx = x + ENSEIGNE.w / 2, my = y + 42, c = tone(RAMP.pierre, .72 + .2 * f.k, 0, 0, 0), a = smooth(.4, 1, k);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) drawText(b, TEXT, s, cx + dx, my + dy, NUIT, { align: 'center', k: a * .7 }); drawText(b, TEXT, s, cx, my, c, { align: 'center', k: a });
    const L = Math.round((ENSEIGNE.w - w) / 2 - 12); for (let i = 0; i < L; i++) for (const X of [x + i, x + ENSEIGNE.w - 1 - i]) { const v = i / L; b.blend(X, my + 6, NUIT, a * .6); if (bayer(X, my) < .25 + v) b.blend(X, my + 5, c, a * .8); }
  }
  private word(b: Buf, q: Field, x: number, y: number, t: number, k: number, f: Flamme, choc: number, fond: boolean) {
    const { w, h, d } = q, X0 = Math.round(x) - PAD, Y0 = Math.round(y) - PAD, at = (i: number, j: number) => (i < 0 || j < 0 || i >= w || j >= h ? -9 : d[j * w + i]!);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = d[j * w + i]!, X = X0 + i, Y = Y0 + j; if (v < -9 || X < 0 || Y < 0 || X >= b.w || Y >= b.h) continue; const B = bayer(X, Y), vu = clamp(k * 1.7 - (1 - i / w) * .7); if (vu < B) continue;
      const o = Y * b.w + X, fx = f.x - X, fy = f.y - Y, D = Math.hypot(fx, fy) + 1, l = f.k * clamp(1.12 - D / 400);
      if (v <= 0) {
        // autour : un peu de nuit pour détacher la lettre, puis ses échos, qui s'éloignent de la flamme
        if (v > -2.2) b.px[o] = blendOpaque(b.px[o]!, NUIT, v > -1.3 ? 200 : 96);
        if (!fond) { const r = (-v - 3.4) / 3.2, n = Math.floor(r), e = r - n; if (n >= 0 && n < 2 && e < .34 && (X + Y & 1 || n === 0)) b.px[o] = over(b.px[o]!, tone(RAMP.pierre, .5 + .22 * l, X, Y, 0), clamp((n ? .32 : .62) * (.3 + l + choc * .6))); }
        continue;
      }
      if (fond) { const p = (j - PAD) / CAP, fum = noise(X * .11 + t * .16, Y * .16 - t * .32, 5) * .7 + noise(X * .3 + t * .3, Y * .34 - t * .6, 9) * .3, plein = 1.28 - smooth(.28, 1.2, p) * .98 + (fum - .5) * 1.05 * smooth(.2, .9, p); if (plein < B) { b.px[o] = blendOpaque(b.px[o]!, NUIT, 130); continue; } }
      const gx = at(i + 1, j) - at(i - 1, j), gy = at(i, j + 1) - at(i, j - 1), g = Math.hypot(gx, gy) || 1, bord = clamp(1 - (v - .4) / 1.9), n = -(gx * fx + gy * fy) / (g * D);
      const ciel = clamp(gy / g) * bord * .16; // sans flamme, le dessus des lettres garde un peu du soir
      b.px[o] = tone(RAMP.pierre, .56 + ciel + l * (.34 + .26 * n * bord) + (noise(X * .23, Y * .3, 7) - .5) * .08 - (fond ? .05 * smooth(.3, 1, (j - PAD) / CAP) : 0), X, Y, .7);
    }
  }
}

/** Petite flamme qui tient lieu de curseur ; (x, y) = pied de la flamme. */
export function flammeche(b: Buf, x: number, y: number, t: number, k: number) {
  if (k <= 0) return; const H = 8 + Math.sin(t * 9) * .8 + Math.sin(t * 23) * .5;
  for (let j = 0; j < 10; j++) {
    const u = j / H; if (u >= 1) break; const w = (u < .3 ? 1.3 + u * 4 : 2.5 * (1 - (u - .3) / .7) + .25) * (.8 + .2 * k), sx = Math.sin(t * 7 - j * .7) * u * 1.1;
    for (let i = -3; i <= 3; i++) { const d = Math.abs(i - sx); if (d < w) b.blend(x + i, y - j, u < .55 && d < w - 1 ? FEU[0] : d < w - .7 || u < .3 ? FEU[1] : FEU[2], k); else if (d < w + 1) b.blend(x + i, y - j, NUIT, .5 * k); }
  }
}
