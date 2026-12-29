/**
 * LE LIVRE, EN JEU. Le héros le porte depuis toujours, mais rien ne le disait : chaque fois qu'il y dessine,
 * le livre monte au bord de l'image, s'ouvre, un trait s'y trace, il se referme, et la touche qui l'ouvre bat à côté.
 * Tant qu'un dessin n'a pas été regardé, le haut du livre et son signet dépassent encore du bord ; la touche, elle, s'efface après un moment. Jamais un mot, jamais un chiffre.
 */
import type { GameInput } from '../input/input';
import { bayer, Buf, clamp, easeOut, hash, hex, INK, RAMP, smooth, type Color } from './gfx';
import { codeFor, drawIcon, ICON_H, iconWidth } from './icons';
import type { Options } from './options';

/** Une page, et la place du livre : son dos est en X, son pied sur le bord bas. */
const W = 17, H = 22, X = 442, FOOT = 262;
/** [s] il monte ; il s'ouvre ; le trait court ; il se referme ; il reste là, touche battante */
const OUVRE = .45, TRACE = .8, FERME = 2.5, CLOS = 2.8, RESTE = 8;
/** hauteur qui dépasse encore quand un dessin attend d'être regardé */
const GUETTE = 11;
/** et combien de temps la touche bat encore à côté, s : ensuite le livre attend seul. Elle restait jusqu'au bout du lieu, devant tout ce qu'on y faisait. */
const TOUCHE = 14;
const CUIR = [hex('3a2030'), hex('60343a'), hex('8a5040'), hex('b87850')] as const, FER = RAMP.bronze, P = RAMP.papier, FIL = RAMP.echarpe;
/** Un trait à la fois, comme il vient. À droite, celui qu'il trace sous nos yeux : un capuchon, une lampe à bout de bras. À gauche, un croquis d'avant. */
type Lignes = [number, number][][];
const TRAIT: Lignes = [[[2, 19], [6, 18], [14, 19]], [[3, 18], [4, 13], [5, 10], [4, 7], [6, 4], [8, 6], [8, 9], [9, 13], [9, 18]], [[6, 7], [6, 8]], [[8, 10], [12, 9], [12, 11]], [[11, 11], [13, 11], [13, 14], [11, 14], [11, 11]], [[12, 12], [12, 13]]];
const AVANT: Lignes = [[[2, 16], [13, 16]], [[4, 16], [4, 10], [7, 6], [10, 10], [10, 16]], [[7, 16], [7, 13], [8, 13], [8, 16]], [[12, 5], [13, 6], [12, 7], [11, 6], [12, 5]]];
const tracer = (l: Lignes) => l.flatMap(q => q.slice(1).flatMap(([x1, y1], i): [number, number][] => { const [x0, y0] = q[i]!, n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)); return Array.from({ length: n + 1 }, (_, k) => [Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n)]); }));
const points = tracer(TRAIT), avant = new Set(tracer(AVANT).map(([x, y]) => x + y * W));

export class Livre {
  private time = 0; private up = 0; private pen = Infinity; private pages = -1; private waiting = false; private hidden = false; private appele = false; private du = false; /** depuis quand la touche bat à côté du livre qui attend, s */ private bat = 0;
  private readonly layer = new Buf(W * 2 + 14, H + 14);
  constructor(private readonly input: GameInput, private readonly options: Options, private readonly unread: (sketches: readonly string[]) => boolean, private readonly learned: () => boolean) {}

  /** Lu à chaque image. Pendant une scène (`busy`), le dessin se trace, puis le livre s'efface : il ne revient avec sa touche qu'une fois qu'elle peut l'ouvrir. Pendant un souvenir (`echo`), rien ne se met devant. */
  watch(sketches: readonly string[], busy: boolean, echo: boolean) {
    const n = sketches.length; if (this.pages >= 0 && n > this.pages) { this.bat = 0; if (this.pen > CLOS) this.pen = this.up > .5 ? OUVRE : 0; }
    this.pages = n; this.waiting = n > 0 && this.unread(sketches); this.hidden = busy || echo;
    if (this.hidden && this.pen < RESTE && (echo || (!this.appele && this.pen >= CLOS - .3))) { this.du = !this.appele; this.pen = Infinity; } else if (this.du && !this.hidden) { this.du = false; if (this.waiting) this.pen = CLOS - .3; }
  }
  /** Le joueur l'a ouvert : il n'a plus rien à montrer. */
  opened() { this.pen = Infinity; this.up = 0; this.waiting = this.appele = this.du = false; }
  /** Il remonte tout seul et reste ouvert, sans montrer de touche : on n'attend rien du joueur. Puis il s'en va (relecture.ts). */
  appeler() { this.pen = 0; this.appele = true; }
  rendre() { this.pen = Infinity; this.waiting = this.du = false; this.hidden = true; }
  /** Autre lieu, autre partie : ce qui est déjà dessiné ne se rejoue pas. */
  forget() { this.pages = -1; this.pen = Infinity; this.up = 0; this.appele = this.du = false; }

  update(dt: number) {
    this.time += dt; this.pen += dt; if (this.pen >= RESTE && this.waiting && !this.hidden) this.bat += dt; else if (!this.waiting) this.bat = 0; if (this.appele && this.pen < Infinity) this.pen = Math.min(this.pen, FERME - .4); const to = this.pen < RESTE ? 1 : this.waiting && !this.hidden ? GUETTE / (H + 8) : 0, v = dt / (this.pen < 1 ? .32 : .6);
    this.up = this.up < to ? Math.min(to, this.up + v) : Math.max(to, this.up - v); if (!this.up && this.pen === Infinity) this.appele = false;
  }

  draw(b: Buf) {
    if (this.up <= 0 || this.pages < 0) return; const t = this.pen, wide = t < RESTE, open = !wide ? 0 : smooth(OUVRE, TRACE, t) * (1 - smooth(FERME, CLOS, t)), l = this.layer; l.clear();
    const bump = wide && t > CLOS && t < CLOS + .25 ? Math.round(Math.sin((t - CLOS) / .25 * Math.PI) * 2) : 0;
    this.book(l, W + 5, 8, open, clamp((t - TRACE) / (FERME - TRACE - .35)));
    const y = 270 - Math.round((270 - FOOT + H) * (wide ? easeOut(this.up) : this.up)) - bump, x = X - W - 5;
    // un cerne d'encre : il se lit sur la pierre comme dans la lumière
    for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) { const c = l.get(i, j); if (c) b.set(x + i, y - 8 + j, c); else if (l.get(i - 1, j) || l.get(i + 1, j) || l.get(i, j - 1) || l.get(i, j + 1)) b.set(x + i, y - 8 + j, INK); }
    if (this.appele || (wide ? t < CLOS - .3 : this.learned() || this.bat > TOUCHE)) return;
    const { input } = this, pad = input.device === 'pad', code = codeFor('journal', input, pad ? 'pad' : 'kbm'); if (!code) return;
    const kind = this.options.pad === 'auto' ? input.padKind : this.options.pad, w = iconWidth(code, input, kind), k = wide ? smooth(CLOS - .3, CLOS, t) * (1 - smooth(RESTE - .3, RESTE, t)) : clamp(this.up * (H + 8) / GUETTE) * (1 - smooth(TOUCHE - .5, TOUCHE, this.bat)), beat = this.time % 1.5;
    const key = this.key; key.clear(); drawIcon(key, code, 2, 2, input, { down: beat > .9 && beat < 1.15 }, kind); const X0 = X - 9 - w, Y0 = wide ? FOOT - ICON_H - 2 : 268 - ICON_H;
    for (let j = 0; j < key.h; j++) for (let i = 0; i < key.w; i++) { const c = key.get(i, j); if (c && k > bayer(i, j) * .98) b.set(X0 + i - 2, Y0 + j - 2, c); }
  }
  private readonly key = new Buf(70, 22);

  /** `x`, `y` : haut du dos. `open` 0..1 : la couverture tourne autour du dos. `ink` 0..1 : part du trait déjà tracée. */
  private book(b: Buf, x: number, y: number, open: number, ink: number) {
    const c = Math.cos(open * Math.PI), w = Math.round(W * Math.abs(c)), lift = Math.round(3 * Math.sin(open * Math.PI));
    const leather = (i: number, j: number, w: number): Color => i === 0 || i === w - 1 || j === 0 || j === H - 1 ? CUIR[0] : j === 1 ? CUIR[3] : (i === 2 || i === w - 3 || j === 3 || j === H - 4) && (i + j) % 3 ? CUIR[2] : hash(i, j, 5) > .8 ? CUIR[0] : CUIR[1];
    const paper = (i: number, j: number, out: number): Color => { const t = 5.6 - 2.6 * Math.exp(-i / 2.4) - (j > H - 5 ? .8 : 0) - (out < 2 ? 1.2 : 0) + (bayer(i, j) - .5) * .9; return P[Math.round(clamp(t, 1, 6))]!; };
    // le signet dépasse en haut : c'est lui qu'on voit quand le livre attend
    const sway = Math.sin(this.time * 2.1); for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) if (j < 5 || i !== 1) b.set(x + 10 + i + Math.round(sway * j * .22), y - j, i === 0 ? FIL[1]! : j === 5 ? FIL[3]! : FIL[2]!);
    // plat du dessous, tranche, page de droite
    for (let j = 0; j < H; j++) for (let i = 0; i < W + 1; i++) b.set(x + i, y + j, leather(i, j, W + 1));
    for (let j = 1; j < H - 1; j++) for (let i = 0; i < W - 1; i++) b.set(x + i, y + j, i > W - 3 ? P[j % 2 ? 1 : 3]! : j > H - 4 ? P[(i + j) % 3 ? 2 : 1]! : paper(i, j, W - 3 - i));
    const n = Math.floor(points.length * ink); if (c < .6) for (let i = 0; i < n; i++) { const [px, py] = points[i]!; b.set(x + px, y + py - 1, RAMP.encre[i % 5 ? 0 : 1]!); }
    if (c > 0) { // plat du dessus, encore fermé ou en train de se lever
      for (let i = 0; i < w; i++) { const s = Math.round(lift * i / Math.max(1, w)); for (let j = 0; j < H; j++) b.set(x + i, y + j - s, leather(Math.round(i * (W - 1) / Math.max(1, w - 1)), j, W)); }
      // une flamme de laiton, usée
      if (w > 12) for (const [i, j, k] of [[8, 7, 5], [8, 8, 5], [7, 9, 4], [8, 9, 5], [9, 9, 3], [7, 10, 4], [8, 10, 4], [9, 10, 3], [7, 11, 3], [8, 11, 4], [9, 11, 2], [8, 12, 3], [6, 14, 3], [7, 14, 4], [8, 14, 4], [9, 14, 3], [10, 14, 2]] as const) b.set(x + Math.round(i * w / W), y + j, FER[k]!);
    } else for (let i = 0; i < w; i++) { // la page de gauche, déjà pleine
      const s = Math.round(lift * i / Math.max(1, w)), u = Math.round(i * (W - 1) / Math.max(1, w - 1)); for (let j = 0; j < H; j++) { const e = u > W - 2 || j === 0 || j === H - 1; b.set(x - 1 - i, y + j - s, e ? CUIR[1] : j > H - 4 ? P[(u + j) % 3 ? 2 : 1]! : avant.has(W - 2 - u + j * W) ? RAMP.encre[1]! : paper(u, j, W - 2 - u)); }
    }
    for (let j = 0; j < H; j++) if (open < .5) b.set(x, y + j, CUIR[j % 6 === 2 ? 3 : 0]); // nerfs du dos
    if (open >= 1 && ink > 0 && ink < 1) { const [px, py] = points[Math.min(points.length - 1, n)]!; for (let k = 0; k < 8; k++) { b.set(x + px + 1 + k, y + py - 2 - k, k < 2 ? RAMP.encre[0]! : k > 6 ? FIL[2]! : P[k % 2 ? 3 : 1]!); b.set(x + px + 2 + k, y + py - 2 - k, k < 2 ? RAMP.encre[1]! : k > 6 ? FIL[1]! : P[2]!); } }
  }
}
