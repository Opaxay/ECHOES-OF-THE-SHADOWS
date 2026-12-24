/**
 * ÉCRAN TITRE. Le soleil est posé au ras de la plaine ; ECHOES se dresse devant, en pierre ; « OF THE » est découpé
 * dans la marche ; et l'ombre que tout cela jette au sol devrait redire ECHOES... mais elle dit SHADOWS.
 * Quand on ne fait rien, elle oublie parfois de faire semblant et redevient ce qu'elle est : des gens.
 * Le curseur du menu est le héros. Il est le seul, dans toute l'image, à ne pas avoir d'ombre.
 */
import { BAYER, bayer, Buf, clamp, easeOut, expand, fbm, hash, hex, mix, noise, RAMP, rgba, rng, smooth } from './gfx';
import { CROWD_W, crowd, field, LETTER_H, setWord, type Field } from './lettering';
import { eachPixel, TEXT, textWidth } from './font';
import { drawCrow, drawFarWatcher } from './hero';

const W = 480, H = 270;
const HOR = 95, CX = 240, SUN_R = 55;
/** pied des lettres, puis bas de la marche où commence le sol */
const FOOT = 104, STEP = 117, STEP_X0 = 88, STEP_X1 = 392;
/** ombre : longueur au sol et évasement au bout */
const LEN = 68, SPREAD = 1.3, SW = 304;

const SKY = expand(RAMP.pierre, 3), GROUND = expand(RAMP.pierre, 2);
interface Prop { x: number; y: number; w: number; h: number; kind: 'borne' | 'mat' | 'colonne' }
const PROPS: Prop[] = [
  { x: 40, y: 124, w: 9, h: 30, kind: 'colonne' }, { x: 443, y: 132, w: 10, h: 21, kind: 'colonne' }, { x: 66, y: 110, w: 2, h: 34, kind: 'mat' },
  { x: 419, y: 107, w: 2, h: 27, kind: 'mat' }, { x: 24, y: 158, w: 13, h: 8, kind: 'borne' }, { x: 462, y: 178, w: 15, h: 10, kind: 'borne' }, { x: 451, y: 104, w: 3, h: 9, kind: 'borne' }, { x: 20, y: 102, w: 4, h: 7, kind: 'borne' },
];

export class TitleScene {
  readonly buf = new Buf(W, H);
  time = 0;
  /** 0 = lettres seules, 1 = ombre entière ; joué une fois à l'ouverture */
  intro = 0;
  reduceFlash = false;
  /** lumière de la lanterne du héros : centre au sol, force */
  lamp = { x: 150, y: 220, k: 0 };
  /** 1 = l'ombre se lève et avale tout (nouvelle partie) */
  swallow = 0;
  /** carton de fin : les pierres ont disparu, l'ombre est restée */
  ghost = false;

  private readonly sky = new Float32Array(W * HOR);
  private readonly ground = new Float32Array(W * (H - HOR));
  private readonly stone: Field; private readonly stoneX = STEP_X0 + 14;
  private readonly fEchoes: Field; private readonly fShadows: Field; private readonly fCrowd: Field;
  private readonly letterTex: Float32Array;
  private readonly stencil = new Uint8Array(W * (STEP - FOOT));
  private readonly motes: { x: number; y: number; v: number; p: number }[] = [];
  private crowdT = 0; private nextCrowd = 14; private nextFlick = 6; private flickT = 1;

  constructor() {
    const echoes = setWord('ECHOES', 276), shadows = setWord('SHADOWS', 356, { 3: -4 }), gh = Math.round(LEN + 8);
    this.stone = field(echoes.list, 284, LETTER_H + 6, 1, 1, 3);
    // même grille pour les trois ombres : on passe de l'une à l'autre en mélangeant les distances
    this.fEchoes = field(echoes.list, SW, gh, (SW - 18) / echoes.w, LEN / LETTER_H, 0, true);
    this.fShadows = field(shadows.list, SW, gh, (SW - 8) / shadows.w, LEN / LETTER_H, 3);
    this.fCrowd = field(crowd(), SW, gh, (SW - 6) / CROWD_W, LEN / LETTER_H * .98, 0);
    this.letterTex = new Float32Array(this.stone.w * this.stone.h).map((_, i) => { const x = i % this.stone.w, y = (i / this.stone.w) | 0; return (fbm(x * .09, y * .16, 3) - .5) * .22 + (noise(x * .02, y * .42, 9) > .68 ? -.04 : 0) + (hash(x, y, 2) > .93 ? .06 : 0); });
    const s = 'O F   T H E'; eachPixel(TEXT, s, CX - (textWidth(TEXT, s) >> 1), 2, (x, y) => { if (y < STEP - FOOT) this.stencil[y * W + x] = 1; });
    this.paintSky(); this.paintGround();
    const R = rng(11); for (let i = 0; i < 34; i++) this.motes.push({ x: R() * W, y: 40 + R() * 200, v: .4 + R(), p: R() * 9 });
  }

  private paintSky() {
    for (let y = 0; y < HOR; y++) for (let x = 0; x < W; x++) {
      const dx = x - CX, dy = (y - HOR) * 1.25, r = Math.hypot(dx * .62, dy), low = 1 - y / HOR;
      let t = .9 * Math.exp(-r / 74) + .3 * Math.exp(-low * 3.6) + .05;
      // bancs de nuages très étirés, sombres dessus, brûlés dessous
      const band = fbm(x * .011 + 3, y * .13, 5, 4), under = fbm(x * .011 + 3, (y + 1.6) * .13, 5, 4);
      if (band > .52) { const k = smooth(.52, .62, band); t = mix(t, t * .62 + .02, k * .8); if (under < band - .02) t += .13 * Math.exp(-r / 120) * k; }
      const d = Math.hypot(dx, y - HOR + 2);
      if (d < SUN_R) { const haze = (HOR - y) < 16 && noise(x * .03, y * .9, 7) > .62 ? -.1 : 0; t = Math.max(t, (d > SUN_R - 1.5 ? .9 : 1.04) - .1 * smooth(30, 0, HOR - y) + haze); }
      this.sky[y * W + x] = t;
    }
  }
  private paintGround() {
    const K = 760, ROW = 1.15, SIZE = 6.6;
    for (let y = HOR; y < H; y++) for (let x = 0; x < W; x++) {
      const d = y - HOR + 1.5, z = K / d, wx = (x - CX) * z / 30, row = Math.floor(z / ROW), fr = z / ROW - row;
      let t = .11 + .7 * Math.exp(-((d / 80) ** 1.9)) * Math.exp(-(((x - CX) / 330) ** 2)) + .12 * Math.exp(-(((x - CX) / 90) ** 2)) * Math.exp(-d / 90);
      const near = smooth(18, 58, d), size = SIZE * (.8 + hash(row, 7) * .5), cell = Math.floor(wx / size + hash(row, 1)), fx = wx / size + hash(row, 1) - cell;
      // une dalle garde son ton, son bord côté horizon attrape le soleil
      t += (hash(cell, row, 4) - .5) * .13 * near + (fbm(wx * 1.6, z * 5, 8, 3) - .5) * .16 * smooth(8, 40, d);
      const jx = fx * size * 30 / z, jy = (1 - fr) * ROW * d * d / K;
      if (jx < 1 || jy < 1) t -= .12 * near; else if (jy < 2) t += .1 * near; else if (jx < 2) t += .05 * near;
      if (hash(x, y, 3) > .985) t -= .06 * near;
      this.ground[(y - HOR) * W + x] = t;
    }
  }

  /** Rejoue l'arrivée depuis le noir ; le décor, long à peindre, est gardé. `ghost` : les lettres ont disparu, pas leur ombre. */
  reset(ghost: boolean) { this.ghost = ghost; this.time = this.intro = this.swallow = this.crowdT = 0; this.nextCrowd = 14; this.nextFlick = 6; this.flickT = 1; this.lamp.k = 0; }

  update(dt: number, busy = false) {
    this.time += dt; this.intro = Math.min(1, this.intro + dt / 3);
    if (this.time > this.nextFlick) { this.flickT = 0; this.nextFlick = this.time + 7 + hash(this.time * 60, 1) * 11; }
    this.flickT = Math.min(1, this.flickT + dt / .55);
    // la foule ne se montre que si le joueur ne touche à rien
    if (busy && this.crowdT <= 0) this.nextCrowd = Math.max(this.nextCrowd, this.time + 9);
    if (this.time > this.nextCrowd) { this.crowdT += dt; if (this.crowdT > 6.5) { this.crowdT = 0; this.nextCrowd = this.time + 21; } }
  }
  /** Part de vérité dans l'ombre, 0..1. */
  get crowdK() { const t = this.crowdT; return smooth(0, 1.4, t) * (1 - smooth(5.1, 6.5, t)); }
  /** Le soleil vacille, parfois. À peine. */
  private get sun() { const f = 1 - Math.sin(this.flickT * Math.PI) * (.5 + .5 * Math.sin(this.flickT * 21)) * (this.reduceFlash ? .03 : .13); return f; }

  draw() {
    const t = this.time, dawn = this.ghost ? 1 : smooth(0, .22, this.intro), sk = this.sun * dawn;
    this.paintLit(sk); this.buf.px.set(this.lit);
    if (!this.ghost) this.drawPlain(t);
    this.drawGround(sk);
    this.drawProps(sk);
    if (!this.ghost) { this.drawStep(sk); this.drawLetters(sk); }
    this.drawCrowAt(t);
    for (const m of this.motes) { const x = (m.x + t * 5 * m.v + Math.sin(t * .7 + m.p) * 6) % W, y = m.y + Math.sin(t * .5 * m.v + m.p) * 7, a = (.5 + .5 * Math.sin(t * 1.1 + m.p)) * dawn * Math.exp(-Math.abs(x - CX) / 190); if (a > .35) this.buf.set(x, y, a > .7 ? RAMP.pierre[6]! : RAMP.pierre[5]!); }
    if (this.swallow > 0) this.drawSwallow();
  }

  private drawPlain(t: number) {
    // très loin, minuscule : quelqu'un marche vers la lumière
    const x = 128 + ((t * .55) % 224); drawFarWatcher(this.buf, x, HOR + 1, t, Math.abs(x - CX) < SUN_R ? hex('8f4a5c') : hex('35244f'));
  }

  /** Distance au bord de l'ombre du titre, en ce point du sol. > 0 = dans l'ombre. */
  private shadowAt(x: number, y: number, grow: number, morph: number, truth: number): number {
    const v = (y - STEP) / LEN; if (v > grow * 1.06) return -9;
    const F = 1 + (SPREAD - 1) * v, u = CX + (x - CX) / F - (CX - SW / 2), gy = (y - STEP) | 0;
    if (gy < 2) return u > 1 && u < SW - 1 ? 3 : -9;
    const f = this.fShadows, sway = Math.sin(this.time * .9 + v * 3) * v * .7, ux = (u + sway) | 0; if (ux < 0 || ux >= f.w || gy >= f.h) return -9;
    const i = gy * f.w + ux; let d = morph >= 1 ? f.d[i]! : mix(this.fEchoes.d[i]!, f.d[i]!, morph);
    if (truth > 0) d = mix(d, this.fCrowd.d[i]!, truth);
    const moving = Math.max(morph > 0 && morph < 1 ? 1 : 0, truth > 0 && truth < 1 ? Math.sin(truth * Math.PI) : 0);
    if (moving) d += (noise(u * .13, y * .13 + this.time * 2.4, 6) - .5) * 5 * moving;
    return Math.min(d, (grow * 1.06 - v) * LEN * .5);
  }

  /** Ciel et sol en plein soleil, repeints seulement quand la lumière change. */
  private readonly lit = new Uint32Array(W * H); private litKey = -1;
  private paintLit(sk: number) {
    const key = Math.round(sk * 48); if (key === this.litKey) return; this.litKey = key; sk = key / 48;
    const nS = SKY.length - 1, nG = GROUND.length - 1;
    for (let i = 0, y = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const b = BAYER[((y & 7) << 3) | (x & 7)]! - .5;
      if (y < HOR) { const v = this.sky[i]! * sk * nS + b * 1.1; this.lit[i] = SKY[v < 0 ? 0 : v > nS ? nS : Math.round(v)]!; }
      else { const g = i - HOR * W; let v = this.ground[g]! * sk; if (this.props[g]) v = v * .3 + .01; v = v * nG + b * 1.05; this.lit[i] = GROUND[v < 0 ? 0 : v > nG ? nG : Math.round(v)]!; }
    }
  }

  private drawGround(sk: number) {
    const { px } = this.buf, n = GROUND.length - 1, L = this.lamp, grow = this.ghost ? 1 : easeOut(clamp((this.intro - .16) / .34)), morph = this.ghost ? 1 : smooth(.55, .92, this.intro), truth = this.crowdK;
    const flick = 1 + (noise(this.time * 7, 1, 2) - .5) * (this.reduceFlash ? .04 : .16), R = 90;
    // la lisière turquoise s'allume quand l'ombre « prend vie », puis s'éteint
    const alive = Math.max(Math.sin(morph * Math.PI), Math.sin(truth * Math.PI)), edge = alive > .7 ? hex('7ae0e8') : alive > .4 ? hex('38b8d8') : alive > .12 ? hex('2c5868') : 0;
    const lx0 = L.k > 0 ? Math.max(0, Math.ceil(L.x - R)) : 0, lx1 = L.k > 0 ? Math.min(W, L.x + R) : 0;
    for (let y = HOR; y < H; y++) {
      const inS = y >= STEP && y < STEP + LEN + 6, inL = L.k > 0 && Math.abs(y - L.y) * 1.7 < R; if (!inS && !inL) continue;
      const soft = .5 + (y - STEP) / LEN * 1.7;
      for (let x = inS ? 0 : lx0, end = inS ? W : lx1; x < end; x++) {
        const b = BAYER[((y & 7) << 3) | (x & 7)]!, g = (y - HOR) * W + x; let shade = false, f = 0;
        if (inS) { const d = this.shadowAt(x, y, grow, morph, truth); shade = d / soft * .5 + .5 > b; if (edge && d > 0 && d < 1.2) { px[y * W + x] = edge; continue; } }
        if (inL) { const dx = x - L.x, dy = (y - L.y) * 1.7, r2 = dx * dx + dy * dy; if (r2 < R * R) { f = 1 - Math.sqrt(r2) / R; f *= f * .52 * L.k * flick; } }
        if (!shade && f === 0) continue;
        let v = this.ground[g]! * sk; if (shade || this.props[g]) v = v * .18 + .015; v = (v + f) * n + (b - .5) * 1.05;
        px[y * W + x] = GROUND[v < 0 ? 0 : v > n ? n : Math.round(v)]!;
      }
    }
  }

  /** Ombres des bornes et des mâts : elles, elles ressemblent bien à ce qui les porte. */
  private readonly props: Uint8Array = (() => {
    const m = new Uint8Array(W * (H - HOR));
    for (const p of PROPS) { const vx = (p.x + p.w / 2 - CX) / 250, len = p.h * 1.9; for (let j = 0; j < len; j++) { const k = 1 + j / 160, cx = p.x + p.w / 2 + vx * j, hw = p.w / 2 * k * (p.kind === 'mat' && j > len * .42 ? 4.5 - 2 * (hash(j >> 2, 1) > .7 ? 1 : 0) : 1); for (let i = Math.round(cx - hw); i < Math.round(cx + hw); i++) { const y = Math.round(p.y + j) - HOR; if (i >= 0 && i < W && y >= 0 && y < H - HOR && (j < len - 7 || bayer(i, y) > (j - len + 7) / 7)) m[y * W + i] = 1; } } }
    return m;
  })();
  private drawProps(sk: number) {
    const b = this.buf, dark = RAMP.pierre[1]!, mid = RAMP.pierre[2]!, rim = (x: number) => RAMP.pierre[Math.abs(x - CX) < 190 ? 6 : 5]!;
    for (const p of PROPS) {
      const side = p.x < CX ? p.w - 1 : 0;
      for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
        if (p.kind === 'borne' && j < 3 && (i < 2 - j || i > p.w - 3 + j)) continue;
        if (p.kind === 'colonne' && j < 4 && hash(i >> 1, p.x) * 5 > j) continue; // sommet brisé
        const lit = sk > .5 && (i === side || (p.kind !== 'mat' && j === (p.kind === 'colonne' ? 4 : 0)));
        b.set(p.x + i, p.y - p.h + j + 1, lit ? rim(p.x) : (hash(i, j, p.x) > .86 || (p.kind === 'colonne' && i % 3 === 1)) ? mid : dark);
      }
      if (p.kind === 'mat') { // un drap de lavoir, oublié sur sa traverse
        const top = p.y - p.h + 3; for (let i = -5; i < 7; i++) {
          b.set(p.x + i, top - 1, sk > .5 ? rim(p.x) : dark);
          const len = 15 + Math.round(hash(i >> 1, p.x) * 6) - (i > 3 ? 4 : 0); for (let j = 0; j < len; j++) { const X = p.x + i + Math.round(Math.sin(this.time * 1.4 - j * .24 + p.x) * j * .09 + j * .05); b.set(X, top + j, (i + 5) % 4 === 0 ? dark : i === (p.x < CX ? 6 : -5) && sk > .5 ? RAMP.pierre[4]! : mid); }
        }
      }
    }
  }

  private drawStep(sk: number) {
    const b = this.buf;
    for (let y = FOOT; y < STEP; y++) for (let x = STEP_X0; x < STEP_X1; x++) {
      const j = y - FOOT, e = Math.min(x - STEP_X0, STEP_X1 - 1 - x); if (e < 2 && hash(x, y, 6) > .5 && j < 4) continue;
      if (this.stencil[j * W + x]) { b.set(x, y, SKY[Math.round(clamp((1.02 - Math.abs(x - CX) / 260) * sk) * (SKY.length - 1))]!); continue; }
      let t = .13 + (fbm(x * .12, y * .3, 12, 3) - .5) * .16; const seam = [61, 118, 201, 246].includes(x - STEP_X0);
      if (j === 0) t = (.86 - Math.abs(x - CX) / 330) * sk; else if (j === 1) t = .3 * sk; else if (seam || j === STEP - FOOT - 1) t = 0; else if (j < 11 && this.nearStencil(x, j)) t = .33 * sk;
      b.set(x, y, RAMP.pierre[Math.round(clamp(t + (bayer(x, y) - .5) * .1) * 7)]!);
    }
  }
  private nearStencil(x: number, j: number) { const s = this.stencil; return s[j * W + x + 1] || s[j * W + x - 1] || (j > 0 && s[(j - 1) * W + x]) || s[(j + 1) * W + x]; }

  private drawLetters(sk: number) {
    const f = this.stone, b = this.buf, y0 = FOOT - LETTER_H - 2;
    for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) {
      const k = j * f.w + i, d = f.d[k]!; if (d <= 0) continue;
      const x = this.stoneX + i - 4 + 4, y = y0 + j; if (y >= FOOT) continue;
      // éclats dans l'arête : la pierre a mille ans
      if (d < 1 && hash(i >> 1, j >> 1, 21) > .9) continue;
      const dx = CX - x, dy = HOR - 12 - y, r = Math.hypot(dx, dy) || 1, gx = (f.d[k + 1] ?? 0) - (f.d[k - 1] ?? 0), gy = (f.d[k + f.w] ?? 0) - (f.d[k - f.w] ?? 0), facing = -(gx * dx + gy * dy) / r, near = Math.exp(-r / 105);
      let t = .1 + this.letterTex[k]! + near * .1 + (j / f.h) * .05;
      if (d < 1.5) t = (facing > .2 ? .5 + near * .5 : facing > -.6 ? .24 + near * .34 : .1) + this.letterTex[k]!; else if (d < 2.6 && facing > .2) t += .1 + near * .22;
      b.set(x, y, RAMP.pierre[Math.round(clamp(t * mix(.5, 1, sk) + (bayer(x, y) - .5) * .11) * 7)]!);
    }
  }

  private drawCrowAt(t: number) {
    if (this.ghost) return; const y = FOOT - LETTER_H - 7, c = t % 47;
    if (c < 30) drawCrow(this.buf, 207, y, Math.floor(t * .7) % 5 === 3 ? 'tourne' : 'repos', t);
    else if (c < 34) { const k = (c - 30) / 4; drawCrow(this.buf, 205 - k * 240, y - Math.sin(k * 1.6) * 34, 'vol', t); }
    else if (c > 43) { const k = (c - 43) / 4; drawCrow(this.buf, 486 - easeOut(k) * 280, y - (1 - k) * 28 + Math.sin(k * 9) * 2, 'vol', t, false, true); }
  }

  /** L'ombre se lève du sol et recouvre tout, en vague, de la marche vers nous puis vers le ciel. */
  private drawSwallow() {
    const { px } = this.buf, k = this.swallow, c = rgba(0, 0, 0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - CX) * .8, y - STEP - 30) / 270, n = noise(x * .05, y * .05 - this.time, 3) * .16; if (k * 1.25 > d + n + (bayer(x, y) - .5) * .1) px[y * W + x] = c; }
  }
}
