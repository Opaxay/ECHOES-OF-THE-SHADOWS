/**
 * CARTON DE FIN. Le soleil est posé au ras de la plaine, et une ombre couchée au sol dit la moitié du titre : plus rien n'est debout pour la jeter.
 * Quand on la regarde assez longtemps, elle oublie de faire semblant et redevient ce qu'elle est : des gens.
 */
import type { Vec2 } from '../core/types';
import { BAYER, bayer, Buf, expand, fbm, hash, hex, mix, noise, RAMP, rng, smooth } from './gfx';
import { CROWD_W, crowd, field, LETTER_H, setWord, type Field } from './lettering';

const W = 480, H = 270;
const HOR = 95, CX = 240, SUN_R = 55;
/** Peint en plus, à gauche et en bas : de quoi décaler l'image quand elle part du soleil d'un lieu (`depuis`). */
const MX = 64, MY = 16, L = W + MX;
/** Quand l'image glisse jusqu'à sa place, en secondes : le lieu s'est déjà effacé. */
const GLISSE = [1.5, 4.1] as const;
/** où commence l'ombre */
const STEP = 117;
/** ombre : longueur au sol et évasement au bout */
const LEN = 68, SPREAD = 1.3, SW = 304;

const SKY = expand(RAMP.pierre, 3), GROUND = expand(RAMP.pierre, 2);
interface Prop { x: number; y: number; w: number; h: number; kind: 'borne' | 'mat' | 'colonne' }
const PROPS: Prop[] = [
  { x: 40, y: 124, w: 9, h: 30, kind: 'colonne' }, { x: 443, y: 132, w: 10, h: 21, kind: 'colonne' }, { x: 66, y: 110, w: 2, h: 34, kind: 'mat' },
  { x: 419, y: 107, w: 2, h: 27, kind: 'mat' }, { x: 24, y: 158, w: 13, h: 8, kind: 'borne' }, { x: 462, y: 178, w: 15, h: 10, kind: 'borne' }, { x: 451, y: 104, w: 3, h: 9, kind: 'borne' }, { x: 20, y: 102, w: 4, h: 7, kind: 'borne' },
];

export class CartonDeFin {
  readonly buf = new Buf(W, H);
  time = 0;
  reduceFlash = false;
  private readonly sky = new Float32Array(L * HOR);
  private readonly ground = new Float32Array(L * (H + MY - HOR));
  private readonly fShadows: Field; private readonly fCrowd: Field;
  private readonly motes: { x: number; y: number; v: number; p: number }[] = [];
  private crowdT = 0; private nextCrowd = 6.4; private nextFlick = 6; private flickT = 1;

  constructor() {
    const shadows = setWord('SHADOWS', 356, { 3: -4 }), gh = Math.round(LEN + 8);
    // même grille pour les deux ombres : on passe de l'une à l'autre en mélangeant les distances
    this.fShadows = field(shadows.list, SW, gh, (SW - 8) / shadows.w, LEN / LETTER_H, 3);
    this.fCrowd = field(crowd(), SW, gh, (SW - 6) / CROWD_W, LEN / LETTER_H * .98, 0);
    this.paintSky(); this.paintGround();
    const R = rng(11); for (let i = 0; i < 34; i++) this.motes.push({ x: R() * W, y: 40 + R() * 200, v: .4 + R(), p: R() * 9 });
  }

  private paintSky() {
    for (let y = 0; y < HOR; y++) for (let x = -MX; x < W; x++) {
      const dx = x - CX, dy = (y - HOR) * 1.25, r = Math.hypot(dx * .62, dy), low = 1 - y / HOR;
      let t = .9 * Math.exp(-r / 74) + .3 * Math.exp(-low * 3.6) + .05;
      // bancs de nuages très étirés, sombres dessus, brûlés dessous
      const band = fbm(x * .011 + 3, y * .13, 5, 4), under = fbm(x * .011 + 3, (y + 1.6) * .13, 5, 4);
      if (band > .52) { const k = smooth(.52, .62, band); t = mix(t, t * .62 + .02, k * .8); if (under < band - .02) t += .13 * Math.exp(-r / 120) * k; }
      const d = Math.hypot(dx, y - HOR + 2);
      if (d < SUN_R) { const haze = (HOR - y) < 16 && noise(x * .03, y * .9, 7) > .62 ? -.1 : 0; t = Math.max(t, (d > SUN_R - 1.5 ? .9 : 1.04) - .1 * smooth(30, 0, HOR - y) + haze); }
      this.sky[y * L + x + MX] = t;
    }
  }
  private paintGround() {
    const K = 760, ROW = 1.15, SIZE = 6.6;
    for (let y = HOR; y < H + MY; y++) for (let x = -MX; x < W; x++) {
      const d = y - HOR + 1.5, z = K / d, wx = (x - CX) * z / 30, row = Math.floor(z / ROW), fr = z / ROW - row;
      let t = .11 + .7 * Math.exp(-((d / 80) ** 1.9)) * Math.exp(-(((x - CX) / 330) ** 2)) + .12 * Math.exp(-(((x - CX) / 90) ** 2)) * Math.exp(-d / 90);
      const near = smooth(18, 58, d), size = SIZE * (.8 + hash(row, 7) * .5), cell = Math.floor(wx / size + hash(row, 1)), fx = wx / size + hash(row, 1) - cell;
      // une dalle garde son ton, son bord côté horizon attrape le soleil
      t += (hash(cell, row, 4) - .5) * .13 * near + (fbm(wx * 1.6, z * 5, 8, 3) - .5) * .16 * smooth(8, 40, d);
      const jx = fx * size * 30 / z, jy = (1 - fr) * ROW * d * d / K;
      if (jx < 1 || jy < 1) t -= .12 * near; else if (jy < 2) t += .1 * near; else if (jx < 2) t += .05 * near;
      if (hash(x, y, 3) > .985) t -= .06 * near;
      this.ground[(y - HOR) * L + x + MX] = t;
    }
  }

  /** Reprend du début ; le décor, long à peindre, est gardé. `depuis` : le centre du soleil du lieu, à l'écran. Un seul soleil : celui du carton se lève exactement sur lui, puis toute l'image glisse jusqu'à sa place. */
  reset(depuis?: Vec2) { this.ecart = depuis ? { x: Math.max(0, Math.min(MX, depuis.x - CX)), y: Math.max(-MY, Math.min(0, depuis.y - (HOR - 2))) } : null; this.time = this.crowdT = 0; this.nextCrowd = 6.4; this.nextFlick = 6; this.flickT = 1; }

  update(dt: number) {
    this.time += dt;
    if (this.time > this.nextFlick) { this.flickT = 0; this.nextFlick = this.time + 7 + hash(this.time * 60, 1) * 11; }
    this.flickT = Math.min(1, this.flickT + dt / .55);
    if (this.time > this.nextCrowd) { this.crowdT += dt; if (this.crowdT > 6.5) { this.crowdT = 0; this.nextCrowd = this.time + 21; } }
  }
  /** Part de vérité dans l'ombre, 0..1. */
  get crowdK() { const t = this.crowdT; return smooth(0, 1.4, t) * (1 - smooth(5.1, 6.5, t)); }
  /** Le soleil vacille, parfois. À peine. */
  private get sun() { const f = 1 - Math.sin(this.flickT * Math.PI) * (.5 + .5 * Math.sin(this.flickT * 21)) * (this.reduceFlash ? .03 : .13); return f; }

  private ecart: Vec2 | null = null; /** le décalage de cette image, en pixels entiers */ private ox = 0; private oy = 0;
  draw() {
    const t = this.time, sk = this.sun, k = this.ecart ? 1 - smooth(GLISSE[0], GLISSE[1], t) : 0; this.ox = Math.round((this.ecart?.x ?? 0) * k); this.oy = Math.round((this.ecart?.y ?? 0) * k);
    this.paintLit(sk); for (let y = 0; y < H; y++) { const i = (y - this.oy) * L + MX - this.ox; this.buf.px.set(this.lit.subarray(i, i + W), y * W); }
    this.drawGround(sk);
    this.drawProps(sk);
    for (const m of this.motes) { const x = (m.x + t * 5 * m.v + Math.sin(t * .7 + m.p) * 6) % W, y = m.y + Math.sin(t * .5 * m.v + m.p) * 7, a = (.5 + .5 * Math.sin(t * 1.1 + m.p)) * Math.exp(-Math.abs(x - CX) / 190); if (a > .35) this.buf.set(x + this.ox, y + this.oy, a > .7 ? RAMP.pierre[6]! : RAMP.pierre[5]!); }
  }

  /** Distance au bord de l'ombre du titre, en ce point du sol. > 0 = dans l'ombre. */
  private shadowAt(x: number, y: number, truth: number): number {
    const v = (y - STEP) / LEN; if (v > 1.06) return -9;
    const F = 1 + (SPREAD - 1) * v, u = CX + (x - CX) / F - (CX - SW / 2), gy = (y - STEP) | 0;
    if (gy < 2) return u > 1 && u < SW - 1 ? 3 : -9;
    const f = this.fShadows, sway = Math.sin(this.time * .9 + v * 3) * v * .7, ux = (u + sway) | 0; if (ux < 0 || ux >= f.w || gy >= f.h) return -9;
    const i = gy * f.w + ux; let d = f.d[i]!;
    if (truth > 0) d = mix(d, this.fCrowd.d[i]!, truth);
    const moving = truth > 0 && truth < 1 ? Math.sin(truth * Math.PI) : 0; if (moving) d += (noise(u * .13, y * .13 + this.time * 2.4, 6) - .5) * 5 * moving;
    return Math.min(d, (1.06 - v) * LEN * .5);
  }

  /** Ciel et sol en plein soleil, repeints seulement quand la lumière change. */
  private readonly lit = new Uint32Array(L * (H + MY)); private litKey = -1;
  private paintLit(sk: number) {
    const key = Math.round(sk * 48); if (key === this.litKey) return; this.litKey = key; sk = key / 48;
    const nS = SKY.length - 1, nG = GROUND.length - 1;
    for (let i = 0, y = 0; y < H + MY; y++) for (let x = -MX; x < W; x++, i++) {
      const b = BAYER[((y & 7) << 3) | (x & 7)]! - .5;
      if (y < HOR) { const v = this.sky[i]! * sk * nS + b * 1.1; this.lit[i] = SKY[v < 0 ? 0 : v > nS ? nS : Math.round(v)]!; }
      else { const g = i - HOR * L; let v = this.ground[g]! * sk; if (this.props[g]) v = v * .3 + .01; v = v * nG + b * 1.05; this.lit[i] = GROUND[v < 0 ? 0 : v > nG ? nG : Math.round(v)]!; }
    }
  }

  private drawGround(sk: number) {
    const { px } = this.buf, { ox, oy } = this, n = GROUND.length - 1, truth = this.crowdK;
    // la lisière turquoise s'allume quand l'ombre « prend vie », puis s'éteint
    const alive = Math.sin(truth * Math.PI), edge = alive > .7 ? hex('7ae0e8') : alive > .4 ? hex('38b8d8') : alive > .12 ? hex('2c5868') : 0;
    for (let y = STEP; y < STEP + LEN + 6; y++) for (let x = -ox, soft = .5 + (y - STEP) / LEN * 1.7; x < W - ox; x++) {
      const b = BAYER[((y & 7) << 3) | (x & 7)]!, d = this.shadowAt(x, y, truth); if (edge && d > 0 && d < 1.2) { px[(y + oy) * W + x + ox] = edge; continue; }
      if (d / soft * .5 + .5 > b) px[(y + oy) * W + x + ox] = GROUND[Math.max(0, Math.min(n, Math.round((this.ground[(y - HOR) * L + x + MX]! * sk * .18 + .015) * n + (b - .5) * 1.05)))]!;
    }
  }

  /** Ombres des bornes et des mâts : elles, elles ressemblent bien à ce qui les porte. */
  private readonly props: Uint8Array = (() => {
    const m = new Uint8Array(L * (H + MY - HOR));
    for (const p of PROPS) { const vx = (p.x + p.w / 2 - CX) / 250, len = p.h * 1.9; for (let j = 0; j < len; j++) { const k = 1 + j / 160, cx = p.x + p.w / 2 + vx * j, hw = p.w / 2 * k * (p.kind === 'mat' && j > len * .42 ? 4.5 - 2 * (hash(j >> 2, 1) > .7 ? 1 : 0) : 1); for (let i = Math.round(cx - hw); i < Math.round(cx + hw); i++) { const y = Math.round(p.y + j) - HOR; if (i >= -MX && i < W && y >= 0 && y < H + MY - HOR && (j < len - 7 || bayer(i, y) > (j - len + 7) / 7)) m[y * L + i + MX] = 1; } } }
    return m;
  })();
  private drawProps(sk: number) {
    const { ox, oy } = this, b = { set: (x: number, y: number, c: number) => { this.buf.set(x + ox, y + oy, c); } }, dark = RAMP.pierre[1]!, mid = RAMP.pierre[2]!, rim = (x: number) => RAMP.pierre[Math.abs(x - CX) < 190 ? 6 : 5]!;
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
}
