/**
 * LE MUR DES MENUS. Pause, options et crédits sont des mots peints sur un mur, dans le noir ; une lanterne au bout
 * de sa chaîne descend jusqu'à la ligne choisie. Elle seule éclaire la pierre, et chaque lettre y jette son ombre.
 */
import { BAYER, Buf, clamp, fbm, hash, hex, noise, over, RAMP, rgba, rng, smooth, type Color } from './gfx';
import { DISPLAY, eachPixel, TEXT, textWidth, type Font } from './font';

const W = 480, H = 270;
const NIGHT = hex('0d0b1e');
/** Peintures des lettres, de l'ombre à la pleine lumière. */
const PAINT = [hex('8f7f98'), hex('b0a0a4'), hex('d8c4ac'), hex('ffe0a0'), hex('fff4d0')];

export interface Lamp { x: number; y: number; r: number; k: number }

export class Wall {
  private readonly t = new Float32Array(W * H);
  private readonly nx = new Int8Array(W * H); private readonly ny = new Int8Array(W * H);
  constructor() {
    const R = rng(77);
    for (let y = -4, row = 0; y < H; row++) {
      const h = 15 + Math.floor(R() * 7);
      for (let x = -Math.floor(R() * 40); x < W;) {
        const w = 26 + Math.floor(R() * 28), t0 = .62 + (R() - .5) * .22, seed = Math.floor(R() * 999), hole = R() < .035;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const k = Y * W + X, chip = noise(X * .3, Y * .3, seed) > .72 ? 1 : 0, l = i - chip, r = w - 1 - i - chip, u = j - chip, d = h - 1 - j - chip;
          let t = t0 + (fbm(X * .09, Y * .13, seed) - .5) * .4 + (hash(X, Y, 1) > .95 ? -.12 : 0);
          if (l <= 0 || r <= 0 || u <= 0 || d <= 0) t = .12; else { if (u === 1) { this.ny[k] = -1; t += .06; } else if (d === 1) this.ny[k] = 1; if (l === 1) this.nx[k] = -1; else if (r === 1) this.nx[k] = 1; }
          if (hole) t *= .3;
          this.t[k] = t;
        }
        // une fissure, parfois, descend d'une pierre à l'autre
        if (R() < .2) { let cx = x + 5 + Math.floor(R() * (w - 8)), cy = y + 1; for (let n = 0; n < h + 9; n++) { if (cx > 0 && cx < W - 1 && cy >= 0 && cy < H) { this.t[cy * W + cx] = .1; this.t[cy * W + cx + 1] += .08; } cy++; cx += Math.floor(R() * 3) - 1; } }
        x += w;
      }
      y += h;
    }
  }

  /** Assombrit ce qu'il y a derrière, puis révèle la pierre autour des lumières. `opaque` : mur plein, qui recouvre selon `cover`. */
  draw(b: Buf, lamps: Lamp[], dark: number, opaque: boolean, cover = 1) {
    const n = RAMP.pierre.length - 1, veil = rgba(13, 11, 30, Math.round(255 * dark)), base = opaque ? .1 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (opaque && cover < 1 && BAYER[((y & 7) << 3) | (x & 7)]! > cover) continue; // le mur gagne l'image point par point
      const i = y * W + x; let v = 0;
      for (const L of lamps) {
        const dx = L.x - x, dy = L.y - y, r2 = dx * dx + dy * dy, R = L.r; if (r2 > R * R || L.k <= 0) continue;
        const r = Math.sqrt(r2), f = 1 - r / R, side = r > 1 ? (dx * this.nx[i]! + dy * this.ny[i]!) / r : 0; v += f * f * L.k * (1 + side * .55);
      }
      const d = BAYER[((y & 7) << 3) | (x & 7)]! - .5, q = (base + v) * this.t[i]!;
      // en pause, la pierre n'existe que là où porte la lumière ; le jeu reste derrière, éteint
      if (!opaque && v + d * .1 < .055) { b.px[i] = b.px[i] ? over(b.px[i]!, NIGHT, dark) : veil; continue; }
      const s = q * n + d * .95; b.px[i] = RAMP.pierre[s < 0 ? 0 : s > n ? n : Math.round(s)]!;
    }
  }

  /** Mot peint : sa couleur suit la lumière reçue, et son ombre s'écarte de la lanterne. */
  write(b: Buf, f: Font, s: string, x: number, y: number, lamp: Lamp, o: { align?: 'left' | 'center' | 'right'; hot?: boolean; dim?: boolean; k?: number } = {}): number {
    const w = textWidth(f, s), x0 = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x), big = f === DISPLAY ? 2 : 1, k = o.k ?? 1;
    const lit = (X: number, Y: number) => { const r = Math.hypot(lamp.x - X, lamp.y - Y); return Math.max(0, 1 - r / lamp.r) * lamp.k; };
    eachPixel(f, s, x0, y, (X, Y) => { const dx = X - lamp.x, dy = Y - lamp.y, r = Math.hypot(dx, dy) || 1, len = big * (.8 + smooth(20, 190, r) * 1.7); b.blend(X + Math.round(dx / r * len), Y + Math.round(dy / r * len + .35), NIGHT, .92 * k); b.blend(X, Y + 1, NIGHT, .92 * k); });
    eachPixel(f, s, x0, y, (X, Y) => { const v = o.hot ? 3 + (lit(X, Y) > .62 ? 1 : 0) : clamp((o.dim ? -.6 : .25) + lit(X, Y) * 2.6, 0, 3); b.blend(X, Y, PAINT[Math.floor(v + (hash(X, Y) > .5 ? .25 : 0))]!, k); });
    return w;
  }
}

const LANTERN = [
  '......#......', '.....#h#.....', '....#...#....', '.....#h#.....', '....#bhb#....', '..##bbhhb##..', '.#bbbbbhhhb#.', '.###########.',
  '..#LLGGGLL#..', '..#LGGWGGL#..', '..bLGWWWGLh..', '..bGGWFWGGh..', '..bGWWFWWGh..', '..bGWFFFWGh..', '..bGWFFFWGh..', '..#LGWFWGL#..', '.###########.', '.#bbbbhhhhb#.', '..#########..'];
/** Lanterne suspendue ; (x, y) = centre de la flamme. La chaîne monte jusqu'au bord. */
export function drawLantern(b: Buf, x: number, y: number, t: number, o: { chain?: boolean; lit?: number; nail?: number } = {}) {
  x = Math.round(x); y = Math.round(y); const lit = o.lit ?? 1, c: Record<string, Color> = { '#': hex('0d0b1e'), b: hex('5c6a68'), h: hex('c8bc88') };
  const top = o.nail ?? -3; if (o.chain !== false) for (let Y = y - 13, n = 0; Y > top; Y--, n++) { const m = n % 5; if (m === 0 || m === 3) b.set(x, Y, hex('5c6a68')); else if (m < 3) { b.set(x - 1, Y, hex('38404c')); b.set(x + 1, Y, hex('8c9484')); } else b.set(x, Y, hex('38404c')); }
  if (o.nail !== undefined) { b.rect(x - 2, top - 1, 5, 3, hex('0d0b1e')); b.rect(x - 1, top - 1, 3, 2, hex('8c9484')); b.set(x - 1, top - 1, hex('c8bc88')); }
  if (lit > .05) Object.assign(c, { L: hex('c9704f'), G: hex('f0a659'), W: hex('ffe0a0'), F: hex('fffaf0') }); else Object.assign(c, { L: hex('2a2740'), G: hex('1c1636'), W: hex('1c1636'), F: hex('35244f') });
  b.art(LANTERN, x - 6, y - 12, c);
  // la flamme danse : sa pointe change de côté
  if (lit > .05) { const f = [0, 1, 0, -1][Math.floor(t * 9) % 4]!; b.set(x, y - 2, c.W!); b.set(x + f, y - 2, c.F!); b.set(x + f, y - 3, c.W!); }
}

const FLAMES = [['.o.', '.Y.', 'oWo', '.W.'], ['..o', '.Yo', 'oW.', '.W.'], ['.o.', 'oY.', 'oWo', '.W.'], ['o..', 'oY.', '.Wo', '.W.']];
/** Une bougie : le curseur de volume en est une rangée. (x, y) = pied gauche ; 4 px de large, 12 de haut avec la flamme. */
export function drawCandle(b: Buf, x: number, y: number, lit: boolean, t: number, seed: number) {
  const h = 6 + (hash(seed, 3) > .6 ? 1 : 0) - (hash(seed, 8) > .6 ? 1 : 0), top = y - h + 1, wax = lit ? hex('f0dcb8') : hex('8f7f98'), dark = lit ? hex('c48c7c') : hex('5a4e6a');
  b.rect(x - 1, top - 1, 6, h + 2, hex('0d0b1e')); b.rect(x, top, 4, h, wax); b.rect(x + 3, top, 1, h, dark); b.rect(x - 1, y, 6, 1, dark);
  if (hash(seed, 5) > .4) { b.set(x, top, hex('0d0b1e')); b.set(x + 1, top + 2, dark); } else b.set(x + 1, top + 1, dark);
  b.set(x + 1, top - 1, hex('5a3560'));
  if (lit) b.art(FLAMES[Math.floor(t * 8 + seed * 1.7) % 4]!, x, top - 5, { o: hex('ff8a4a'), Y: hex('ffb45a'), W: hex('fff4d0') });
}
export { TEXT, DISPLAY };
