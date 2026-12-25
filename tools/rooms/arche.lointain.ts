/**
 * Les lointains de l'arche, vus de plus haut que la terrasse : le ciel, le disque, la ville qui descend vers la plaine.
 * Mêmes pinceaux que tools/rooms/dehors.ts, autre peinture.
 */
import { HORIZON, SOLEIL_ECRAN as S } from '../../src/levels/arche.room';
import { hex } from '../paint/kit';
import type { Col } from '../paint/kit';
import { BAYER, CIEL, GENS, GENS_LOIN, PLAINE, Toile, VILLE, baie, clocher, debout, feu, fourmi, linge, maison, passerelle } from './dehors';
import type { Quartier } from './dehors';
import { clamp01, fbm, noise, rng, smooth } from './seuil.brushes';

/** Des nuages en plumes, couchés dans le vent d'un soir arrêté : ils partent tous du soleil. */
export function ciel(): Toile {
  const t = new Toile(520, 270), sx = S.x, sy = HORIZON - 6;
  const plume = (x: number, y: number) => {
    const dx = x - sx, dy = (sy - y) * 1.9 + 14, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), v = fbm(a * 5.2 + 3, Math.log(r) * 1.5, 71, 3) * .75 + fbm(a * 17, Math.log(r) * 3.4 + a, 75, 3) * .42;
    return v - .69 + .1 * smooth(60, 260, r) - .16 * smooth(40, 0, y) * smooth(250, 60, Math.abs(dx));
  };
  const banc = (x: number, y: number) => fbm(x * .007 + 9, y * .075 + Math.sin(x * .011) * .4, 33, 4) - .6 - Math.abs(y - 104) * .006; // un banc bas, près de l'horizon
  for (let y = 0; y < 270; y++) for (let x = 0; x < 520; x++) {
    const d = Math.hypot((x - sx) * .6, (y - sy) * 1.02), haut = y / HORIZON;
    if (y < HORIZON) {
      const pr = Math.exp(-d / 90); let v = .015 + haut ** 1.8 * .5 + .64 * Math.exp(-d / 60) - .1 * smooth(130, 340, Math.abs(x - sx));
      const n = plume(x, y), b = banc(x, y);
      if (n > 0) { const bord = plume(x + Math.sign(sx - x) * 1.6, y + 1.2) <= 0, dos = plume(x, y - 2) <= 0; v = bord ? v + .16 + .1 * pr : v + (dos ? .05 * pr : -.05 - Math.min(.09, n * .35)) * (1 - pr * .8); }
      if (b > 0) { const bord = banc(x, y + 1.6) <= 0; v = bord ? v + .12 + .16 * pr : v - (.1 + Math.min(.1, b)) * (1 - pr * 1.4); }
      t.ton(x, y, CIEL, clamp01(v), .9);
    } else {
      const p = (y - HORIZON + .5) / 62, prof = 1 / (.05 + p), dx = x - sx, gx = dx * prof * .16, log = Math.log(prof) * 3.1, rg = Math.floor(log + Math.sin(gx * .4) * .2), u = gx / 2.6 + noise(rg, 2, 16) * 2.3, id = noise(Math.floor(u) * 7.3, rg * 5.1, 54);
      const haie = Math.abs(((u % 1) + 1) % 1) < .06 * (1 + prof * .08), rang = (((log + Math.sin(gx * .4) * .2) % 1) + 1) % 1 < .09, sillon = p < .1 ? 0 : id > .5 ? ((((gx * 2.4) % 1) + 1) % 1 < .42 ? -.07 : .02) : ((((log * 6) % 1) + 1) % 1 < .4 ? -.05 : .02);
      let v = .8 - p * .4 - .3 * smooth(30, 280, Math.abs(dx)) + .2 * Math.exp(-((dx / (40 + p * 60)) ** 2)) + (id - .5) * .2 + sillon - (haie || rang ? .16 : 0) + (fbm(x * .06, y * .2, 35) - .5) * .12;
      if (Math.abs(dx - Math.sin(p * 2) * 3) < .8 + p * 6) v = .97 - p * .2 - (Math.abs(dx) > p * 5 ? .1 : 0) + (noise(x * .4, y * .7, 9) - .5) * .12;
      t.ton(x, y, PLAINE, clamp01(v + .22 * smooth(.16, 0, p)), .6);
    }
  }
  return t;
}
/** Le même disque que partout ailleurs, sa petite tache comprise. */
export function disque(): Toile {
  const t = new Toile(160, 160), c = 80, r = S.r, bord = HORIZON - S.y + c;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const dx = x - c + .5, dy = y - c + .5, d = Math.hypot(dx, dy), b = BAYER[(y & 3) * 4 + (x & 3)]!, bas = y - bord; if (bas > 0) continue;
    const tr = bas > -9 && (bas & 3) === 0 ? 5 + bas * .3 : 0;
    if (d < r - tr) { const k = Math.hypot(dx / (1 - clamp01((-dy + 4) / 70) * .5), (dy - 12) * .8) / 40 + b * .3, tache = Math.hypot(dx - 4, (dy + 3) * .92) < r / 9 + b; t.px(x, y, tache ? hex('ffe09a') : d > r - 1.5 ? hex('ffb24e') : d > r - 5 + b * 2 ? hex('ffd673') : k < .75 ? hex('fff6d2') : hex('fff0be')); }
    else if (d < 78) { const q = Math.floor((1 - (d - r) / (78 - r)) ** 2 * .8 * 7 + b + .5) / 7; if (q > 0) t.px(x, y, hex('ffc060'), q * 200); }
  }
  return t;
}

/** Gradin lointain : des toits serrés, une foule de trois pixels. */
function gradin(q: Quartier, a: number, b: number, yb: (x: number) => number, h: [number, number], foule: number) {
  const { t, R } = q;
  for (let x = a; x < b;) {
    const w = R.int(8, 17), y = Math.round(yb(x + w / 2)), H = R.int(h[0], h[1]); if (R.chance(.05)) { x += R.int(3, 7); continue; }
    maison(q, Math.round(x), y, w, H, { toit: R.pick(['plat', 'plat', 'tuile', 'plat', 'dome'] as const) });
    for (let i = 2; i < w - 3; i += R.int(3, 5)) if (R.chance(.6)) for (let j = 0; j < 3; j++) t.ton(x + i, y - H + 3 + j, VILLE, .16, .2);
    const c: Col = VILLE[1]!; for (let i = 1; i < w - 2; i += R.int(2, 4)) if (R.chance(foule)) fourmi(t, Math.round(x + i), y - 1, R, c, .08);
    x += w;
  }
  for (let x = Math.max(0, a); x < Math.min(t.w, b); x++) { const y = Math.round(yb(x)); for (let j = 0; j < 5; j++) { const arc = x % 9; t.ton(x, y + j, VILLE, feu(q, x, y) - .08 + (j === 0 ? .3 : 0) - (arc > 1 && arc < 7 && j > 1 ? .2 : 0), .3); } }
}
export function loin(): Toile {
  const t = new Toile(606, 270), q: Quartier = { t, R: rng(67), sx: S.x + 40, brume: .62, ech: .45 };
  // la ville tombe vers la plaine comme les bancs d'un théâtre ; le beffroi dépasse tout
  for (let n = 0; n < 10; n++) {
    const p = n / 9, o = 40 + (1 - p) ** 1.4 * 150;
    if (n === 2) clocher(q, Math.round(q.sx - 236), 66, 12, 52); if (n === 5) clocher(q, Math.round(q.sx + 170), 128, 10, 44);
    gradin(q, -8, q.sx - o, x => 62 + p * 120 + smooth(q.sx - 260, q.sx - 40, x) * 22, [12, 20], .8);
    gradin(q, q.sx + o + 18, 612, x => 78 + p * 110 + smooth(q.sx + 240, q.sx + 50, x) * 20, [12, 20], .8);
  }
  for (let y = 60; y < 270; y++) for (let x = 0; x < t.w; x++) { const i = (y * t.w + x) * 4; if (!t.data[i + 3]) continue; const k = .34 * Math.exp(-Math.abs(x - q.sx) / 120) * smooth(60, 170, y); if (((k * 5 + BAYER[(y & 3) * 4 + (x & 3)]! + .5) | 0) > 0) for (let b = 0; b < 3; b++) t.data[i + b] = t.data[i + b]! * .62 + [255, 150, 74][b]! * .38; }
  return t;
}
/** Les maisons d'à côté : on les voit par les trouées de la rue, puis de part et d'autre de la place. */
export function milieu(): Toile {
  const t = new Toile(806, 270), q: Quartier = { t, R: rng(91), sx: S.x + 160, brume: .08, ech: 1 }, R = q.R;
  const foule = (x: number, w: number, y: number, pres: boolean) => { for (let i = R.int(2, 5); i < w - 5;) { const g = R.pick(pres ? GENS : GENS_LOIN), l = g[0]!.length; if (i + l > w - 1) break; debout(t, Math.round(x + i), y, g, R.chance(.3), R.chance(.5)); i += l + R.int(0, 4); } };
  const rang = (a: number, b: number, yb: (x: number) => number, hs: [number, number], ws: [number, number], pres: boolean) => {
    let av: { x: number; w: number; y0: number } | null = null;
    for (let x = a; x < b;) {
      const w = Math.min(R.int(ws[0], ws[1]), Math.max(18, b - x)), y = Math.round(yb(x + w / 2)), h = R.int(hs[0], hs[1]), X = Math.round(x), m = maison(q, X, y, w, h, { toit: R.pick(['plat', 'plat', 'tuile', 'plat', 'dome'] as const) });
      for (let i = 4; i < w - 8; i += R.int(9, 13)) if (h > 34) baie(q, X + i, m.y0 + R.int(6, 8), 5, 7, R.pick([0, 1, 1, 2] as const));
      foule(X, w, y - 1, pres);
      if (av && R.chance(.4)) { const p = { x: av.x + av.w - 3, y: av.y0 + 4 }, s = { x: X + 5, y: m.y0 + 4 }; if (Math.abs(p.y - s.y) < 16) (R.chance(.5) ? linge(q, p.x - 14, p.y, s.x + 10, s.y, 1) : passerelle(q, p.x - 8, s.x + 8, Math.min(p.y, s.y) - 6, 1)); }
      av = { x: X, w, y0: m.y0 }; x += w + (R.chance(.3) ? 2 : 0);
    }
    for (let x = Math.max(0, Math.round(a)); x < Math.min(t.w, b); x++) { const y = Math.round(yb(x)); for (let j = 0; j < 9; j++) { const arc = x % 17; t.ton(x, y + j, VILLE, feu(q, x, y) - .06 + (j === 0 ? .32 : j === 1 ? .1 : 0) - (arc > 2 && arc < 14 && j > 2 + Math.abs(arc - 8) * .3 ? .24 : 0), .3); } }
  };
  // le soleil glisse sur cette couche quand on monte la rue, puis se tient derrière le grand mur : un seul creux, large, sur tout son chemin
  const creux = (x: number) => 46 * smooth(300, 356, x) * smooth(752, 692, x);
  clocher(q, 96, 100, 20, 78); clocher(q, 748, 106, 21, 74);
  for (const [y, h, pres] of [[104, 40, false], [140, 42, false], [178, 44, true], [220, 46, true], [262, 46, true]] as const) {
    const s = 344 + (y - 104) * .5, e = 706 - (y - 104) * .4; rang(-10, s, x => y + creux(x) * .3, [h - 8, h + 6], [24, 42], pres); rang(e, 812, x => y - 4 + creux(x) * .3, [h - 8, h + 6], [24, 42], pres);
    if (y > 170) rang(s, e, () => y + 12, [h - 12, h - 4], [24, 42], pres);
  }
  return t;
}
