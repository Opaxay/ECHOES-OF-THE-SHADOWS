/**
 * Ce que la brèche de la cour laisse voir : le ciel, le disque, les gradins d'en bas. Mêmes pinceaux que la terrasse, autre peinture.
 * La ville est peinte pour l'horizon de la terrasse (`feu` et `maison` en dépendent), puis remontée d'un bloc.
 */
import { HORIZON, SOLEIL_ECRAN as S } from '../../src/levels/cour.room';
import { hex } from '../paint/kit';
import { BAYER, CIEL, GENS_LOIN, OMBRE, PLAINE, Toile, VILLE, baie, clocher, debout, feu, fourmi, linge, maison, passerelle } from './dehors';
import type { Quartier } from './dehors';
import { clamp01, fbm, noise, rng, smooth } from './seuil.brushes';

const HAUT = 170, MONTE = 134 - HORIZON;
const remonte = (t: Toile): Toile => { const o = new Toile(t.w, HAUT); o.data.set(t.data.subarray(MONTE * t.w * 4, (MONTE + HAUT) * t.w * 4)); return o; };

/** Un ciel pommelé : de petits bancs rangés comme des tuiles, le ventre en braise, de plus en plus serrés vers le soleil. */
export function ciel(): Toile {
  const t = new Toile(496, HAUT), sx = S.x, sy = HORIZON - 14;
  const banc = (x: number, y: number) => {
    const h = Math.max(1, HORIZON - y + 10), px = (x - sx) / h * 52, py = 900 / h; // vus en fuite : au loin ils se tassent
    const rang = Math.sin(py * 1.9 + fbm(px * .05, py * .2, 12, 3) * 5) * .16;
    return fbm(px * .055 + 7, py * .42, 31, 4) + rang + fbm(px * .2, py * 1.3, 36, 2) * .2 - .66;
  };
  for (let y = 0; y < HAUT; y++) for (let x = 0; x < t.w; x++) {
    const d = Math.hypot((x - sx) * .6, (y - sy) * .95), dx = x - sx;
    if (y < HORIZON) {
      const pr = Math.exp(-d / 88), n = banc(x, y); let v = .06 + (y / HORIZON) ** 1.5 * .42 + .6 * Math.exp(-d / 58) - .1 * smooth(110, 300, Math.abs(dx));
      if (n > 0) { const ventre = banc(x, y + 1.6) <= 0, dos = banc(x, y - 1.6) <= 0; v = ventre ? v + .15 + .14 * pr : v - (.08 + Math.min(.12, n * .5)) * (1 - pr * 1.5) + (dos ? .05 * pr : 0); }
      t.ton(x, y, CIEL, clamp01(v), .9);
    } else { const p = (y - HORIZON + .5) / 60; t.ton(x, y, PLAINE, clamp01(.86 - p * .5 - .3 * smooth(30, 260, Math.abs(dx)) + (noise(dx / (.1 + p) * .02, Math.log(p + .05) * 5, 5) - .5) * .22), .6); }
  }
  return t;
}
/** Le même disque que partout ailleurs, sa petite tache comprise. */
export function disque(): Toile {
  const t = new Toile(160, 160), c = 80, r = S.r, bord = HORIZON - S.y + c;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const dx = x - c + .5, dy = y - c + .5, d = Math.hypot(dx, dy), b = BAYER[(y & 3) * 4 + (x & 3)]!, bas = y - bord; if (bas > 0) continue;
    const tr = bas > -9 && (bas & 3) === 0 ? 5 + bas * .3 : 0;
    if (d < r - tr) { const k = Math.hypot(dx / (1 - clamp01((-dy + 4) / 62) * .5), (dy - 11) * .8) / 36 + b * .3, tache = Math.hypot(dx - 4, (dy + 3) * .92) < r / 9 + b; t.px(x, y, tache ? hex('ffe09a') : d > r - 1.5 ? hex('ffb24e') : d > r - 5 + b * 2 ? hex('ffd673') : k < .75 ? hex('fff6d2') : hex('fff0be')); }
    else if (d < 76) { const q = Math.floor((1 - (d - r) / (76 - r)) ** 2 * .8 * 7 + b + .5) / 7; if (q > 0) t.px(x, y, hex('ffc060'), q * 200); }
  }
  return t;
}

/** Les gradins d'en bas : deux pentes de toits qui s'écartent devant le soleil. */
export function loin(): Toile {
  const t = new Toile(530, 270), q: Quartier = { t, R: rng(57), sx: S.x + 20, brume: .55, ech: .5 }, R = q.R;
  for (const cote of [-1, 1] as const) for (let n = 0; n < 8; n++) {
    const p = n / 7, yb = Math.round(100 + p * 62 + (cote > 0 ? 3 : 0)), vide = 40 + (1 - p) ** 1.4 * 92 + (cote > 0 ? 10 : 0);
    if (n === 2) clocher(q, Math.round(q.sx + cote * (vide + 26) - 6), yb + 3, 12, 46); if (n === 4) clocher(q, Math.round(q.sx + cote * (vide + 70) - 6), yb + 3, 11, 38);
    const a = cote < 0 ? -8 : q.sx + vide, b = cote < 0 ? q.sx - vide : 536;
    for (let x = a; x < b;) {
      const w = R.int(9, 19), bout = cote < 0 ? smooth(44, 0, b - x) : smooth(44, 0, x - a), h = Math.round(R.range(13, 23) * (1 - bout * .45)); if (R.chance(.06)) { x += R.int(3, 6); continue; }
      maison(q, Math.round(x), yb, w, h, { toit: R.pick(['plat', 'tuile', 'plat', 'tuile', 'dome'] as const) });
      for (let i = 2; i < w - 3; i += R.int(3, 5)) if (R.chance(.6)) for (let j = 0; j < 3; j++) t.ton(x + i, yb - h + 3 + j, VILLE, .16, .2);
      for (let i = 1; i < w - 2; i += R.int(2, 5)) if (R.chance(.6)) fourmi(t, Math.round(x + i), yb - 1, R, VILLE[1]!, .08); x += w + (R.chance(.2) ? 1 : 0);
    }
    for (let x = Math.round(a); x < b; x++) for (let j = 0; j < 5; j++) t.ton(x, yb + j, VILLE, feu(q, x, yb) - .08 + (j === 0 ? .3 : 0) - (x % 9 > 1 && x % 9 < 7 && j > 1 ? .2 : 0), .3);
  }
  for (let y = 60; y < 270; y++) for (let x = 0; x < 530; x++) { const i = (y * 530 + x) * 4; if (!t.data[i + 3]) continue; const k = .36 * Math.exp(-Math.abs(x - q.sx) / 110) * smooth(80, 160, y); if (((k * 5 + BAYER[(y & 3) * 4 + (x & 3)]! + .5) | 0) > 0) for (let b = 0; b < 3; b++) t.data[i + b] = t.data[i + b]! * .6 + [255, 150, 74][b]! * .4; }
  return remonte(t);
}

/** Les toits juste sous le quai : on les voit par-dessus le bord, à contre-jour. */
export function milieu(): Toile {
  const t = new Toile(630, 270), q: Quartier = { t, R: rng(63), sx: S.x + 72, brume: .06, ech: 1 }, R = q.R;
  const rang = (cote: 1 | -1, yb: number, bout: number, h: [number, number]) => {
    const a = cote < 0 ? -10 : bout, b = cote < 0 ? bout : 640; let avant: { x: number; w: number; y0: number } | null = null;
    for (let x = a; x < b;) {
      const w = Math.min(R.int(24, 42), Math.max(18, b - x)), pres = cote < 0 ? smooth(80, 0, b - x - w) : smooth(80, 0, x - a), H = Math.round(R.int(h[0], h[1]) * (1 - pres * .35)), X = Math.round(x), m = maison(q, X, yb, w, H, { toit: R.pick(['plat', 'tuile', 'plat', 'dome', 'tuile'] as const) });
      for (let i = 4; i < w - 8; i += R.int(9, 13)) baie(q, X + i, m.y0 + R.int(6, 9), 5, 7, R.pick([0, 1, 1, 2] as const));
      if (R.chance(.7)) { const c = X + R.int(4, w - 6), k = R.int(5, 10); for (let j = 0; j < k + 6; j++) for (let i = 0; i < 4; i++) t.ton(c + i, m.y0 - k + j - 4, VILLE, feu(q, c, m.y0) - .1 + (i === (m.cote > 0 ? 3 : 0) ? .3 : 0), .3); for (let i = -1; i < 5; i++) t.ton(c + i, m.y0 - k - 5, VILLE, feu(q, c, m.y0) + .2, .2); }
      if (avant && Math.abs(avant.y0 - m.y0) < 14 && R.chance(.5)) linge(q, avant.x + (avant.w >> 1), avant.y0 - 5, X + (w >> 1), m.y0 - 5, 1); else if (avant && R.chance(.3)) passerelle(q, avant.x + avant.w - 3, X + 3, Math.max(avant.y0, m.y0) + 3, 1);
      for (let i = R.int(2, 6); i < w - 8; i += R.int(7, 14)) debout(t, X + i, yb - 1, R.pick(GENS_LOIN), R.chance(.3), R.chance(.5)); avant = { x: X, w, y0: m.y0 }; x += w + (R.chance(.3) ? 2 : 0);
    }
    for (let x = Math.round(a); x < b; x++) for (let j = 0; j < 9; j++) t.ton(x, yb + j, VILLE, feu(q, x, yb) - .06 + (j === 0 ? .32 : j === 1 ? .1 : 0) - (x % 17 > 2 && x % 17 < 14 && j > 2 ? .24 : 0), .3);
  };
  clocher(q, 176, 140, 20, 78); rang(-1, 134, 214, [34, 48]); rang(1, 130, 402, [32, 46]); clocher(q, 448, 150, 18, 70);
  rang(-1, 160, 268, [28, 36]); rang(1, 158, 352, [26, 36]); rang(-1, 196, 330, [26, 34]); rang(1, 196, 326, [26, 34]);
  for (let x = 262; x < 366; x++) t.px(x, 121 + Math.round(Math.sin((x - 262) / 104 * Math.PI) * 7), OMBRE); // une corde nue, d'un bord à l'autre
  return remonte(t);
}
