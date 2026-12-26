/** LOINTAINS DES TOITS : cinq couches déjà éclairées, de la plus lointaine à la plus proche. Peintes pour être vues entre des cheminées, jamais en entier. */
import { hex } from '../paint/kit';
import type { Col, Rng } from '../paint/kit';
import { HORIZON, SOLEIL_ECRAN as S } from '../../src/levels/toits.room';
import { BAYER, CIEL, OEIL, OMBRE, PLAINE, Toile, VILLE, clocher, feu, linge, maison, passerelle } from './dehors';
import type { Quartier } from './dehors';
import { rue } from './dehors.gens';
import { clamp01, fbm, noise, rng, smooth } from './seuil.brushes';

/** L'or d'une fenêtre que le soleil traverse de part en part. */
const OR = ['c4522c', 'f08a34', 'ffb84c', 'ffdc7e', 'fff0b8'].map(hex);
const tr = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;

/** Ciel pommelé, arrêté : des écailles de nuage que le soleil allume par dessous, de plus en plus serrées vers l'horizon. */
export function ciel(): Toile {
  const t = new Toile(487, 270), sx = S.x, sy = HORIZON - 6;
  const ecaille = (x: number, y: number) => {
    const p = 118 / (HORIZON + 16 - y), X = (x - sx) * p * .062 + 40, Y = p * 6.2, w = fbm(X * .32 + 7, Y * .5, 5, 3) * 2.4;
    const banc = fbm(X * .16 + 3, Y * .22 + X * .05, 12, 3), grain = Math.sin((X + Y * .9 + w) * 2.5) * Math.sin((Y * 2.1 - X * .35 + w * 1.3) * 1.5) * .5 + .5;
    return smooth(.4, .62, banc) * (.42 + .58 * grain) + (fbm(X * 1.7, Y * 1.7, 31, 2) - .5) * .34;
  };
  for (let y = 0; y < 270; y++) for (let x = 0; x < t.w; x++) {
    const d = Math.hypot((x - sx) * .6, (y - sy) * 1.02);
    if (y < HORIZON) {
      const haut = y / HORIZON, fond = .015 + haut ** 1.75 * .5 + .64 * Math.exp(-d / 58) - .1 * smooth(110, 320, Math.abs(x - sx)); let v = fond;
      const n = ecaille(x, y) * smooth(HORIZON - 3, HORIZON - 26, y);
      if (n > .34) { const sous = ecaille(x + (x < sx ? .8 : -.8), y + 1.6) * smooth(HORIZON - 3, HORIZON - 26, y), pr = Math.exp(-d / 120), k = clamp01((n - .34) * 2.6); v = sous < .36 ? fond + .13 + .24 * pr : sous < n - .035 ? fond + .06 + .15 * pr : fond - .05 * k + .05 * pr; }
      // deux barres d'encre, très longues, coupent l'horizon
      const b = fbm(x * .008 + 9, y * .11, 44, 3) + smooth(26, 8, HORIZON - y) * .12; if (b > .62 && y > HORIZON - 34) { const bord = fbm(x * .008 + 9, (y + 1.5) * .11, 44, 3) + .12 <= .62; v = bord ? fond + .2 : fond - .13; }
      t.ton(x, y, CIEL, clamp01(v), .9);
    } else {
      // la plaine en contrebas : rubans de champs et une rivière d'or qui vient droit sur nous
      const p = (y - HORIZON + .5) / 60, prof = 1 / (.05 + p), dx = x - sx, gx = dx * prof * .15, log = Math.log(prof) * 3.4, rg = Math.floor(log + Math.sin(gx * .5) * .25), col = Math.floor(gx / 2.2 + noise(rg, 3, 16) * 2.6), id = noise(col * 6.1, rg * 4.7, 54);
      const bC = (((gx / 2.2 + noise(rg, 3, 16) * 2.6) % 1) + 1) % 1, bR = (((log + Math.sin(gx * .5) * .25) % 1) + 1) % 1, riv = Math.sin(p * 5.2 + .4) * (6 + p * 26) + 8 * p, lr = 1.1 + p * 9;
      let v = .84 - p * .36 - .32 * smooth(30, 270, Math.abs(dx)) + (id - .5) * .22 - (bC < .07 || bR < .1 ? .15 : 0) + (p > .1 && ((gx * 2.6) % 1 + 1) % 1 < .4 ? -.05 : 0);
      if (Math.abs(dx - riv) < lr) v = 1 - .12 * p - (noise(x * .3, y * 1.1, 8) > .62 ? .12 : 0); else if (Math.abs(dx - riv) < lr + 1) v -= .3;
      t.ton(x, y, PLAINE, clamp01(v + .2 * smooth(.16, 0, p)), .6);
    }
  }
  const R = rng(27); for (let i = 0; i < 26; i++) { const p = R() ** 1.7, y = HORIZON + 2 + p * 40, x = sx + R.pick([-1, 1]) * (24 + p * 60 + R() * 190), h = 2 + p * 9; for (let q = 1; q < h * 2.4; q++) t.px(x + (x - sx) / Math.max(5, y - HORIZON) * q * .7, y + q, PLAINE[p > .4 ? 1 : 2]!); t.trait(x, y, x, y - h, CIEL[1]!); if (h > 4) { t.px(x - 1, y - h + 1, CIEL[1]!); t.px(x + 1, y - h, CIEL[1]!); t.px(x + 2, y - h - 1, CIEL[1]!); } }
  return t;
}

export function disque(): Toile {
  const t = new Toile(160, 160), c = 80, r = S.r;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const dx = x - c + .5, dy = y - c + .5, d = Math.hypot(dx, dy), b = tr(x, y), bas = y - (HORIZON - S.y + c); if (bas > 0) continue;
    const coupe = bas > -12 && (bas & 3) === 0 ? 5 + bas * .3 : 0; // l'air tremble au ras de la plaine
    if (d < r - coupe) { const k = Math.hypot(dx / (1 - clamp01((-dy + 4) / 70) * .5), (dy - 8) * .8) / 40 + b * .3; t.px(x, y, d > r - 1.5 ? hex('ffb24e') : d > r - 5 + b * 2 ? hex('ffd673') : k < .8 ? hex('fff6d2') : hex('fff0be')); }
    else if (d < 79) { const q = Math.floor((1 - (d - r) / (79 - r)) ** 2 * .8 * 7 + b + .5) / 7; if (q > 0) t.px(x, y, hex('ffc060'), q * 200); }
  }
  return t;
}

/** Une fenêtre d'or, et parfois quelqu'un dedans. */
function doree(q: Quartier, x: number, y: number, w: number, h: number, qui: number, R: Rng) {
  const { t } = q; for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const e = i < 0 || j < 0 || i === w || j === h; if (e && w < 3) continue; if (e) { t.ton(x + i, y + j, VILLE, j === h ? feu(q, x, y) + .2 : feu(q, x, y) - .22, .2); continue; } t.px(x + i, y + j, OR[Math.max(0, Math.min(4, Math.round(3.4 - (j / h) * 1.2 - (i === 0 ? .7 : 0) + tr(x + i, y + j) * .8)))]!); }
  if (w > 5) for (let j = 0; j < h; j++) t.px(x + (w >> 1), y + j, VILLE[1]!);
  if (!qui) return; const e = Math.max(2, Math.round(w * .46)), c = Math.round(x + (qui === 1 ? w * .28 : w * .62)), r = e * .5;
  // d'assez près pour les reconnaître, deux voisins ne se ressemblent pas : 1 un enfant, 2 un chapeau, 3 un chignon de profil, 4 quelqu'un et son petit
  const v = w > 6 ? Math.floor(x / 17) % 5 : 0, bas = v === 1 ? 3 : 0, c2 = c + (qui === 1 ? 4 : -4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = x + i, dy = h - 1 - j, u = X - c, d = dy + bas, tete = Math.hypot(u + .1, (d - e * 1.25) * .95) < r + .2, corps = d < e * .72 && Math.abs(u) < e * .8 - Math.max(0, d - e * .35) * .7;
    const plus = v === 2 ? dy === 7 && Math.abs(u) < 4 || dy > 6 && dy < 10 && Math.abs(u) < 2 : v === 3 ? Math.hypot(u - 2, dy - 7.4) < 1.5 : v === 4 && (Math.hypot(X - c2, dy - 2.6) < 1.8 || dy < 1 && Math.abs(X - c2) < 3); if (tete || corps || plus) t.px(X, y + j, OMBRE);
  }
  if (w > 6 && R.chance(.75)) { const Y = Math.round(y + h - 1 - e * 1.3) + bas; if (v !== 3) t.px(c + 1, Y, OEIL); t.px(c - 1, Y, OEIL); if (v === 4) for (const s of [-1, 1]) t.px(c2 + s, y + h - 4, OEIL); }
}

/** La ville au loin : elle monte des deux côtés, s'ouvre devant le soleil. */
export function loin(): Toile {
  const t = new Toile(506, 270), q: Quartier = { t, R: rng(63), sx: S.x + 14, brume: .62, ech: .42 }, R = q.R;
  for (const cote of [-1, 1] as const) for (let n = 0; n < 10; n++) {
    const p = n / 9, yb = Math.round(44 + p * 100 + (cote > 0 ? 6 : 0)), ouvert = 54 + (1 - p) ** 1.4 * 118 + (cote < 0 ? 12 : 0);
    if (n === 2 || n === 5) clocher(q, Math.round(cote < 0 ? q.sx - ouvert - (n === 2 ? 58 : 26) : q.sx + ouvert + (n === 2 ? 14 : 40)), yb + 4, 9, n === 2 ? 44 : 38);
    const a = cote < 0 ? -8 : q.sx + ouvert, b = cote < 0 ? q.sx - ouvert : 512;
    for (let x = a; x < b;) {
      const w = R.int(7, 16), fin = cote < 0 ? smooth(36, 0, b - x) : smooth(36, 0, x - a), h = Math.round(R.range(11, 20) * (1 - fin * .4)); if (R.chance(.05)) { x += R.int(3, 6); continue; }
      maison(q, Math.round(x), yb, w, h, { toit: R.pick(['plat', 'plat', 'tuile', 'tuile', 'dome'] as const) });
      for (let i = 2; i < w - 3; i += R.int(3, 5)) for (const j of h > 15 ? [3, 9] : [3]) if (R.chance(.62)) { const o = R.chance(.45); for (let k = 0; k < 3; k++) { if (o) t.px(x + i, yb - h + j + k, OR[k ? 2 : 3]!); else t.ton(x + i, yb - h + j + k, VILLE, .16, .2); if (w > 10) { if (o) t.px(x + i + 1, yb - h + j + k, OR[2]!); else t.ton(x + i + 1, yb - h + j + k, VILLE, .16, .2); } } }
      if (R.chance(.3)) { const X = Math.round(x + w * .7); for (let k = 0; k < 4; k++) t.ton(X, yb - h - k, VILLE, feu(q, X, yb) - .16, .2); }
      x += w;
    }
    for (let x = Math.round(a); x < b; x++) for (let j = 0; j < 4; j++) t.ton(x, yb + j, VILLE, feu(q, x, yb) - .08 + (j === 0 ? .3 : 0) - ((x % 8 + 8) % 8 > 1 && j > 1 ? .2 : 0), .3);
  }
  for (let y = 40; y < 270; y++) for (let x = 0; x < t.w; x++) { const i = (y * t.w + x) * 4; if (!t.data[i + 3]) continue; const k = .36 * Math.exp(-Math.abs(x - q.sx) / 120) * smooth(40, 140, y) + .06; if (k * 5 + tr(x, y) + .5 >= 1) for (let b = 0; b < 3; b++) t.data[i + b] = t.data[i + b]! * .6 + [255, 150, 74][b]! * .4; }
  return t;
}

/** Les gradins d'en face, à portée de voix : tout le monde est dehors ou à sa fenêtre. */
export function milieu(): Toile {
  const t = new Toile(560, 270), q: Quartier = { t, R: rng(87), sx: S.x + 60, brume: .1, ech: .9 }, R = q.R;
  const toits: { x: number; w: number; y0: number; yb: number; cote: number; r: number }[] = [];
  const rang = (cote: 1 | -1, r: number, yb: number, bout: number, hs: [number, number], ws: [number, number]) => {
    const a = cote < 0 ? -10 : bout, b = cote < 0 ? bout : 572;
    for (let x = a; x < b;) {
      const w = Math.min(R.int(ws[0], ws[1]), Math.max(18, b - x)), fin = cote < 0 ? smooth(60, 0, b - x - w) : smooth(60, 0, x - a), h = Math.round(R.int(hs[0], hs[1]) * (1 - fin * .3)), X = Math.round(x);
      const m = maison(q, X, yb, w, h, { toit: R.pick(['plat', 'tuile', 'tuile', 'plat', 'dome'] as const) }); toits.push({ x: X, w, y0: m.y0, yb, cote, r });
      for (let i = 4; i < w - 8; i += R.int(9, 12)) if (h > 26) doree(q, X + i, m.y0 + 6, 5, 7, R.pick([0, 1, 1, 2]), R);
      if (h > 42) for (let i = 5; i < w - 8; i += R.int(10, 14)) if (R.chance(.7)) doree(q, X + i, m.y0 + 20, 5, 7, R.pick([0, 0, 1, 2]), R);
      if (R.chance(.5)) { const cx = X + R.int(3, w - 6), ch = R.int(5, 9); for (let j = 0; j < ch; j++) for (let i = 0; i < 4; i++) t.ton(cx + i, m.y0 - 1 - j, VILLE, m.mur(cx, m.y0) - .12 + ((m.cote > 0 ? i === 3 : i === 0) ? .3 : 0) + (j === ch - 1 ? .26 : 0), .3); }
      x += w;
    }
    for (let x = Math.round(a); x < b; x++) for (let j = 0; j < 8; j++) { const arc = ((x % 15) + 15) % 15; t.ton(x, yb + j, VILLE, feu(q, x, yb) - .06 + (j === 0 ? .32 : j === 1 ? .1 : 0) - (arc > 2 && arc < 12 && j > 2 ? .22 : 0), .3); }
    rue(t, R, Math.max(0, a), Math.min(t.w, b), () => yb - 1, q.sx, 120);
  };
  clocher(q, 118, 66, 17, 60); rang(-1, 1, 62, 150, [28, 44], [20, 34]); rang(-1, 2, 98, 214, [30, 42], [22, 36]); rang(-1, 3, 136, 274, [30, 40], [26, 40]); rang(-1, 4, 176, 306, [30, 40], [28, 42]);
  clocher(q, 516, 60, 18, 56); rang(1, 11, 70, 512, [28, 42], [20, 32]); rang(1, 12, 104, 484, [28, 40], [22, 34]); rang(1, 13, 142, 462, [28, 38], [26, 40]); rang(1, 14, 182, 446, [30, 40], [28, 42]);
  let n = 0; for (const a of toits) for (const b of toits) {
    if (b.r !== a.r + 1 || b.cote !== a.cote) continue; const c = a.cote < 0 ? 1 : -1, ax = c > 0 ? a.x + a.w - 1 : a.x, bx = c > 0 ? b.x + 3 : b.x + b.w - 4, l = (bx - ax) * c; if (l < 18 || l > 46 || n++ % 2) continue;
    const by = b.y0 - 1, ay = Math.max(a.y0 + 6, Math.min(a.yb - 8, by - l * .28)); if (by - ay > l * .55) continue; if (c > 0) linge(q, ax, ay, bx, by, 1); else linge(q, bx, by, ax, ay, 1);
  }
  for (let i = 1; i < toits.length - 1; i++) { const a = toits[i - 1]!, b = toits[i]!, c = toits[i + 1]!, y = Math.max(a.y0, c.y0) + 5; if (a.r === b.r && c.r === b.r && b.y0 > y + 4 && b.w < 40) passerelle(q, a.x + a.w - 2, c.x + 2, y, 1); }
  return t;
}

/** La rangée juste derrière les maisons d'en face : on n'en voit que les toits et les plus hautes fenêtres. Trouée large devant le soleil. */
export function proche(): Toile {
  const t = new Toile(640, 270), q: Quartier = { t, R: rng(114), sx: S.x + 128, brume: 0, ech: 1.5 }, R = q.R, faites: [number, number][] = [];
  const bloc = (x: number, w: number, y0: number, toit: 'plat' | 'tuile' | 'dome') => {
    const m = maison(q, x, 200, w, 200 - y0, { toit }); for (let y = y0 - 34; y < 200; y++) for (let i = -4; i < w + 4; i++) { const X = x + i; if (X < 0 || X >= t.w || y < 0) continue; const k = (y * t.w + X) * 4; if (t.data[k + 3]) for (let b = 0; b < 3; b++) t.data[k + b] = t.data[k + b]! * [.82, .64, .6][b]!; } // plus près, plus à l'ombre
    for (let i = 7; i < w - 14; i += R.int(17, 23)) doree(q, x + i, y0 + 9, 9, 13, R.pick([0, 1, 2, 2]), R);
    const cx = x + (R.chance(.5) ? 5 : w - 12), ch = R.int(9, 15), base = y0 - (toit === 'tuile' ? Math.round(w * .12) : 0);
    for (let j = -4; j < ch; j++) for (let i = 0; i < 7; i++) t.ton(cx + i, base - j, VILLE, m.mur(cx, base) - .3 + ((m.cote > 0 ? i === 6 : i === 0) ? .4 : 0) + (j === ch - 1 ? .4 : j === ch - 3 ? .1 : 0) - (j % 4 === 0 ? .06 : 0), .3);
    for (const o of [1, 4]) for (let k = 0; k < 3; k++) for (let i = 0; i < 2; i++) t.ton(cx + o + i, base - ch - k, VILLE, .2 + (k === 2 ? .4 : 0), .2); faites.push([x + w / 2, y0]);
  };
  // d'ouest en est ; rien entre 416 et 540, sinon des toits bas
  const l: [number, number, 'plat' | 'tuile' | 'dome'][] = [[52, 98, 'tuile'], [40, 112, 'plat'], [58, 92, 'tuile'], [44, 106, 'dome'], [50, 100, 'plat'], [46, 88, 'tuile'], [52, 104, 'plat'], [40, 96, 'tuile'], [38, 110, 'plat']]; let x = -6; for (const [w, y, k] of l) { bloc(x, w, y, k); x += w - 1; }
  bloc(x, 34, 116, 'plat'); bloc(x + 33, 46, 124, 'tuile'); bloc(x + 78, 40, 112, 'plat'); x = 540; for (const [w, y, k] of [[42, 104, 'tuile'], [36, 92, 'plat'], [40, 100, 'dome']] as const) { bloc(x, w, y, k); x += w - 1; }
  linge(q, 120, 84, 196, 94, 1.5); linge(q, 236, 82, 300, 92, 1.5); linge(q, 548, 78, 612, 84, 1.5);
  // une girouette et un couvreur parti depuis longtemps : son seau, sa corde
  for (let j = 0; j < 14; j++) t.px(276, 74 - j, OMBRE); for (const [i, j] of [[-4, 0], [-3, 0], [-2, 0], [-1, 0], [1, 0], [2, 0], [3, 0], [4, -1], [4, 1], [5, 0], [-4, -1], [-5, -1], [-5, 1], [-4, 1]] as const) t.px(276 + i, 62 + j, OMBRE);
  return t;
}
