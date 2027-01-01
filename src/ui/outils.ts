/**
 * LE DESSIN DES OUTILS : la lanterne, la clochette, la petite cloche. En petit dans la barre rapide, en grand dans le sac (besace.ts).
 * Modelés au point près, dans les rampes du jeu, la lumière venant d'en haut à gauche ; un cerne d'encre les détache de l'étoffe.
 * `creux` : il l'a, mais pas ici. Il ne reste que sa place dans l'étoffe, et un fil de lumière sur son bord bas.
 */
import type { Outil } from '../input/outils';
import { bayer, Buf, clamp, hex, INK, mix, RAMP, smooth, type Color } from './gfx';

/** La clochette n'a pas de place sur une touche rapide : elle a la sienne. */
export type Dessin = Outil | 'bell';
/** Les outils du sac, dans l'ordre où on les a. */
export const TOUS: readonly Dessin[] = ['lantern', 'bell', 'helmet'];

const BRONZE = RAMP.bronze, FER = [hex('1c1636'), hex('38404c'), hex('5c6a68'), hex('8c9484'), hex('c8bc88')] as const, CUIR = [hex('3a2030'), hex('60343a'), hex('8a5040'), hex('b87850')] as const;
const ton = (r: ArrayLike<Color>, v: number, x: number, y: number, trame = .8): Color => r[Math.round(clamp(v * (r.length - 1) + (bayer(x, y) - .5) * trame, 0, r.length - 1))]!;

/** Une robe de cloche : demi-largeur 0..1 à la hauteur v 0 (épaule) .. 1 (lèvre). */
const robe = (v: number) => v < .16 ? mix(.3, .58, Math.sqrt(v / .16)) : v < .74 ? mix(.58, .7, smooth(.1, .74, v) ** 1.5) : mix(.7, 1, ((v - .74) / .26) ** 1.6);
function cloche(b: Buf, cx: number, y0: number, l: number, h: number) {
  for (let j = 0; j < h; j++) {
    const v = j / (h - 1), w = robe(v) * l / 2, filet = Math.abs(v - .2) < .6 / h * 1.5 || Math.abs(v - .76) < .6 / h * 1.5 || v > 1 - 1.6 / h;
    for (let i = Math.round(-w); i <= Math.round(w); i++) { const u = i / (w + .5), lum = .2 + .62 * Math.exp(-((u + .38) ** 2) / .16) + .16 * Math.max(0, u - .55) - (v > .2 && v < .28 ? .12 : 0) + (filet ? .2 : 0) - .1 * v; b.set(cx + i, y0 + j, ton(BRONZE, lum, cx + i, y0 + j, .7)); }
  }
  // la gueule, vue d'un peu dessous : un fil d'ombre, et le battant qui dépasse
  const g = Math.round(l / 2 - 1), bas = y0 + h; for (let i = -g + 1; i < g; i++) b.set(cx + i, bas, BRONZE[0]!); const r = Math.max(1, Math.round(l / 13)); for (let j = 0; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j * .9) <= r + .2) b.set(cx + i, bas + j, i <= 0 && j ? BRONZE[3]! : BRONZE[1]!);
}
/** Anneau de bronze, debout. */
function anse(b: Buf, cx: number, y0: number, r: number, e: number) { for (let j = -r - 1; j <= r; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, j); if (d <= r + .3 && d > r - e) b.set(cx + i, y0 + r + j, ton(BRONZE, .62 - i / r * .28 - j / r * .2, cx + i, y0 + j, .5)); } }

function lanterne(b: Buf, cx: number, H: number, feu: boolean) {
  const k = H / 44, R = Math.round, verre = 9 * k, haut = R(17 * k), bas = R(37 * k), pose = (x: number, y: number, c: Color) => { b.set(cx + x, y, c); };
  // l'anneau, l'anse, le chapeau
  const ra = Math.max(2, R(4 * k)); if (ra < 3) { b.art(['.hhb.', 'h...b', 'h...b', '.h.b.'], cx - 2, 0, { h: FER[4], b: FER[2] }); } else for (let j = -ra; j <= ra; j++) for (let i = -ra; i <= ra; i++) { const d = Math.hypot(i, j); if (d <= ra + .2 && d > ra - Math.max(1, 1.5 * k)) pose(i, ra + j, FER[i < 0 ? 4 : 2]!); }
  const c0 = ra * 2; for (let y = c0; y < haut; y++) { const v = (y - c0) / Math.max(1, haut - 1 - c0), w = mix(2.2 * k, 11.5 * k, v ** .72); for (let i = R(-w); i <= R(w); i++) { const u = i / (w + .5); pose(i, y, y === haut - 1 ? FER[0] : ton(FER, .32 + .5 * Math.exp(-((u + .35) ** 2) / .2) - .1 * v, cx + i, y, .7)); } }
  // le verre : la flamme au milieu, ou rien
  for (let y = haut; y < bas; y++) for (let i = R(-verre); i <= R(verre); i++) {
    const v = (y - haut) / (bas - haut), bord = Math.abs(i) >= R(verre) - (k > .7 ? 1 : 0), q = Math.hypot(i / verre, (v - .58) * 1.5);
    if (bord) { pose(i, y, FER[i < 0 ? 3 : 1]!); continue; } pose(i, y, feu ? ton(RAMP.pierre, 1.06 - q * .5, cx + i, y, .9) : ton([hex('0d0b1e'), hex('1c1636'), hex('2a2740'), hex('35244f')], .7 - q * .5 + (i < -verre * .4 && v < .5 ? .5 : 0), cx + i, y));
  }
  if (feu) { const fb = bas - R(2 * k), fh = R(14 * k); for (let y = 0; y < fh; y++) { const v = y / fh, w = 3.6 * k * Math.sin(Math.PI * Math.min(1, v * .78 + .18)) * (1 - v * .45), dx = Math.sin(v * 3) * .8 * k; for (let i = R(-w + dx); i <= R(w + dx); i++) pose(i, fb - y, v < .6 && Math.abs(i - dx) < w * .55 ? hex('fffaf0') : hex('ffe0a0')); } }
  // deux montants devant le verre, puis le pied
  if (k > .7) for (const x of [-R(4.6 * k), R(4.6 * k)]) for (let y = haut; y < bas; y++) pose(x, y, FER[x < 0 ? 2 : 1]!);
  for (let y = bas; y < H - 1; y++) { const w = (y - bas < 1.5 * k ? 10 : 11.8) * k; for (let i = R(-w); i <= R(w); i++) pose(i, y, y === bas ? FER[0] : ton(FER, .3 + .45 * Math.exp(-((i / w + .35) ** 2) / .25) - (y > H - 3 ? .2 : 0), cx + i, y, .6)); }
}

function peindre(d: Dessin, H: number, feu: boolean): Buf {
  const W = Math.ceil(H * (d === 'helmet' ? 1.06 : .86)) | 1, b = new Buf(W + 4, H + 4), t = new Buf(W + 4, H + 4), cx = (W + 4) >> 1;
  if (d === 'lantern') { const q = new Buf(W + 4, H); lanterne(q, cx, H, feu); t.blit(q, 0, 2); }
  else if (d === 'helmet') { const r = Math.max(2, Math.round(H * .11)); anse(t, cx, 2, r, Math.max(1.2, H * .05)); cloche(t, cx, 2 + r * 2 - 1, W - 1, H - r * 2 - Math.max(2, Math.round(H * .08))); }
  else {
    // un manche de cuir, une virole, et une petite robe
    const m = Math.round(H * .42), e = Math.max(1, Math.round(H * .055)); for (let y = 0; y < m; y++) { const v = y / m, w = Math.round(e + (v < .25 ? Math.sin(v * 4 * Math.PI / 2) * e * .9 : e * .9 - (v - .25) * e * .5)); for (let i = -w; i <= w; i++) t.set(cx + i, 2 + y, v > .86 ? BRONZE[i < 0 ? 4 : 2]! : CUIR[Math.round(clamp(2.2 - i / w * 1.1 - (y % Math.max(3, Math.round(H * .11)) === 0 ? 1.4 : 0), 0, 3))]!); }
    cloche(t, cx, 2 + m, Math.round(H * .64) | 1, H - m - Math.max(2, Math.round(H * .1)));
  }
  // le cerne
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = t.get(x, y); if (c) b.set(x, y, c); else if (t.get(x - 1, y) || t.get(x + 1, y) || t.get(x, y - 1) || t.get(x, y + 1)) b.set(x, y, INK); }
  return b;
}
/** Sa place vide : le fond s'enfonce, et un fil de lumière en fait le tour, plus vif en bas à droite. */
function creuser(s: Buf): Buf {
  const b = new Buf(s.w, s.h), la = (x: number, y: number) => { const c = s.get(x, y); return !!c; }, nu = (x: number, y: number) => !la(x, y);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { if (nu(x, y)) continue; const bord = nu(x - 1, y) || nu(x + 1, y) || nu(x, y - 1) || nu(x, y + 1), bas = nu(x + 1, y) || nu(x, y + 1); b.set(x, y, bord ? RAMP.robe[bas ? 4 : 3]! : hex('0d0b1e')); } return b;
}
const faits = new Map<string, Buf>();
/** `H` : sa hauteur, px. Le tampon a deux points de marge de chaque côté. */
export function outil(d: Dessin, H: number, etat: 'la' | 'eteint' | 'creux' = 'la'): Buf {
  const cle = `${d},${H},${etat}`; let b = faits.get(cle); if (!b) faits.set(cle, b = etat === 'creux' ? creuser(outil(d, H, 'eteint')) : peindre(d, H, etat === 'la')); return b;
}
