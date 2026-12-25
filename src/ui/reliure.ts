/**
 * LA RELIURE. Un seul livre : même cuir, même garde, même papier, qu'on l'ouvre dans le carnet (journal.ts) ou sur un pupitre (registre.ts).
 * `S` : pixels par point de page. Les formes et les fibres sont les mêmes à toutes les tailles ; la trame, elle, suit toujours l'écran.
 */
import { bayer, Buf, clamp, dUnCoup, fbm, hash, hex, noise, over, RAMP, rng, type Color, type Ouvrage } from './gfx';
import { PAGE_H, PAGE_W } from './ink';

/** encre (4 tons), sanguine (2 tons) */
export const INKS: Color[] = [hex('1c1636'), hex('3a2c50'), hex('5c4a62'), hex('9a8270'), hex('b04438'), hex('cc8058')];
export function tonPapier(t: number, x: number, y: number): Color { const r = RAMP.papier, v = clamp(t) * (r.length - 1) + (bayer(x, y) - .5) * .7; return r[Math.round(clamp(v, 0, r.length - 1))]!; }

/** Une feuille nue. `neuf` : elle n'a encore ni taches, ni marée, ni traces de doigts. */
export const feuille = (n: number, S = 1, neuf = false): Buf => dUnCoup(faireFeuille(n, S, neuf));
export function* faireFeuille(n: number, S = 1, neuf = false): Ouvrage<Buf> {
  const b = new Buf(PAGE_W * S, PAGE_H * S), R = rng(n * 131 + 7), rings = R() < .4 ? [{ x: R() * PAGE_W, y: R() * PAGE_H, r: 17 + R() * 8 }] : [], tide = { x: R() < .5 ? -30 : PAGE_W + 30, y: R() * PAGE_H, r: 60 + R() * 50, k: R() < .55 };
  const side = n % 2 ? 1 : 0; // la couture est à droite des pages impaires
  for (let Y = 0; Y < b.h; Y++, Y % 4 || (yield)) for (let X = 0; X < b.w; X++) {
    const x = X / S, y = Y / S, g = side ? PAGE_W - 1 - x : x, out = PAGE_W - 1 - g, e = Math.min(out, y, PAGE_H - 1 - y);
    // bord mangé, coins ronds
    const cut = noise(x * .12 + y * .12, n, 2) > .74 ? 1 : 0; if (e < cut || (out + Math.min(y, PAGE_H - 1 - y) < 3)) continue;
    let t = .8 + (fbm(x * .028, y * .028, n + 3, 4) - .5) * .3 + (hash(X, Y, n) - .5) * .05 + (noise(x * .06, y * .9, n) - .5) * .04;
    t -= .42 * Math.exp(-g / 7) - .06 * Math.exp(-((g - 20) ** 2) / 90); t -= .3 * Math.exp(-e / 3.2) * (.5 + noise(x * .07, y * .07, n + 40)); if (neuf) { b.px[Y * b.w + X] = tonPapier(t + .03, X, Y); continue; }
    for (const r of rings) { const d = Math.hypot(x - r.x, (y - r.y)); if (Math.abs(d - r.r) < 1.4 && noise(x * .1, y * .1, 5) > .34) t -= .15; else if (d < r.r) t -= .025; }
    if (tide.k) { const d = Math.hypot(x - tide.x, y - tide.y) + (fbm(x * .05, y * .05, n + 9) - .5) * 40; if (d < tide.r) t -= .05; if (Math.abs(d - tide.r) < 1.3) t -= .13; }
    const spot = noise(x * .35, y * .35, n + 60); if (spot > .9) t -= .16;
    b.px[Y * b.w + X] = tonPapier(t, X, Y);
  }
  // traces de doigts sur la tranche, là où l'on tourne
  if (!neuf && R() < .7) { const X = side ? 4 : PAGE_W - 12, Y = 150 + R() * 40; for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) { const d = Math.hypot((i - 4) / 4, (j - 5) / 5.4); if (d < 1 && (i + Math.round(Math.sin(j * .6) * 1.4) + j) % 2 === 0) b.blend(X + i, Y + j, INKS[3]!, .5); } }
  return b;
}

/** La plume de corbeau : son axe, du bec à la pointe, en points de page. */
export const PLUME = Array.from({ length: 131 }, (_, i): [number, number] => { const t = i / 130; return [44 + t * 84 + Math.sin(t * 3) * 8, 184 - t * 150]; });
/** Peint la plume. `en` place un point (le long du tuyau, en travers) dans l'image ; ses couleurs ne changent jamais. */
export function barbes(S: number, poser: (i: number, d: number, c: Color) => void) {
  for (let i = 0; i <= 130; i += 1 / S) {
    const t = i / 130, w = t < .17 ? 0 : 15 * Math.sin(((t - .17) / .83) ** .66 * Math.PI) ** .62; for (let d = -w * .5; d <= w; d += .5 / S) {
      const barb = Math.abs(d); if (barb > 3 && noise(i * .2 - barb * .16, (d > 0 ? 1 : -1) * 5 + 9, 4) > .8) continue; // barbes écartées par le temps
      poser(i, d, barb < .8 ? hex('7c88a0') : (Math.floor(i - barb * .8) % 6 === 0) ? hex('38404c') : d > w * .45 ? hex('1e2a5c') : d < -w * .3 ? hex('24283c') : hex('101430'));
    }
  }
}
/** Garde du livre : papier à la cuve usé. `plume` : la plume de corbeau, en guise de signet. */
export const garde = (S = 1, plume = true): Buf => dUnCoup(faireGarde(S, plume));
export function* faireGarde(S = 1, plume = true): Ouvrage<Buf> {
  const b = new Buf(PAGE_W * S, PAGE_H * S), C = [hex('1c1636'), hex('261830'), hex('301c32'), hex('3a2030'), hex('4a2834'), hex('60343a')];
  for (let Y = 0; Y < b.h; Y++, Y % 4 || (yield)) for (let X = 0; X < b.w; X++) {
    const x = X / S, y = Y / S, g = PAGE_W - 1 - x, e = Math.min(x, y, PAGE_H - 1 - y), wx = x + noise(x * .04, y * .04, 3) * 40, v = Math.sin((wx + noise(x * .03, y * .05, 8) * 44) * .5), wear = fbm(x * .06, y * .06, 21);
    const t = 2.6 + (v > .9 ? 1.6 : v > .6 ? .5 : v < -.9 ? -1.2 : 0) + (wear - .5) * 3 + 1.5 * Math.exp(-e / 5) * wear - 2.6 * Math.exp(-g / 9) + (bayer(X, Y) - .5) * .8; b.px[Y * b.w + X] = C[Math.round(clamp(t, 0, 5))]!;
  }
  if (plume) fixer(b, S); return b;
}
/** La plume, couchée sur la garde, et le fil qui la retient. */
export function fixer(b: Buf, S = 1, fil = true) {
  const pt = (i: number, d: number): [number, number] => { const [x, y] = PLUME[Math.min(130, Math.floor(i))]!, [u, v] = PLUME[Math.min(130, Math.floor(i) + 1)]!, f = i % 1, a = Math.abs(d); return [x + (u - x) * f + d * .9 - a * .1, y + (v - y) * f + d * .5 + a * .55]; };
  barbes(S, (i, d) => { const [x, y] = pt(i, d); b.blend((x + 4) * S, (y + 5) * S, hex('0d0b1e'), S > 1 ? .2 : .34); });
  barbes(S, (i, d, c) => { const [x, y] = pt(i, d); b.set(x * S, y * S, c); }); for (let i = 0; i <= 23.4; i += 1 / S) { const [x, y] = pt(i, 0); b.set(x * S, y * S, hex('e6d6b8')); b.set((x + 1) * S, y * S, hex('978a98')); }
  if (!fil) return; for (let X = -17 * S; X < 18 * S; X++) { const x = X / S, px = 62 * S + X, py = Math.round((154 + x * .24 + Math.sin(x * .4) * .6) * S); for (let k = 0; k < S; k++) { b.set(px, py + k, hex('e04440')); b.set(px, py + S + k, hex('5c1430')); } }
  for (const x of [-17, 17]) b.rect((61 + x) * S, (153 + Math.round(x * .24)) * S, 3 * S, 3 * S, hex('a02438'));
}

/** Largeur du lambeau de la page arrachée, à cette hauteur. */
export const dechirure = (y: number) => 9 + (noise(y * .045, 1, 77) - .4) * 15 + (noise(y * .3, 2, 77) - .5) * 4 + (y > 150 ? (y - 150) * .11 : 0);
/** Les traits du dessin qui passaient là, coupés net : hauteur contre la couture, pente, épaisseur. */
export const COUPES = [[34, .5, 3], [52, .3, 2], [71, -.2, 4], [96, .1, 2], [118, -.4, 3], [139, .6, 2], [163, .15, 5], [178, -.3, 2]] as const;
export function lambeau(b: Buf, S = 1) {
  for (let Y = S; Y < (PAGE_H - 1) * S; Y++) {
    const y = Y / S, w = Math.round(dechirure(y) * S); for (let X = w; X < w + 5 * S; X++) b.blend(X, Y, hex('3a2030'), .42 - (X - w) / S * .08);
    for (let X = 0; X < w; X++) { const x = X / S, t = .74 + (fbm(x * .05, y * .03, 91) - .5) * .3 - .5 * Math.exp(-x / 4); b.set(X, Y, X >= w - 2 * S ? RAMP.papier[hash(X, Y) > .3 ? 6 : 5]! : tonPapier(t, X, Y)); }
    for (const [a, k, h] of COUPES) for (let X = Math.max(3 * S, w - (13 - ((a * 7) % 6)) * S); X < w - S; X++) if (Math.abs(y - a - X / S * k) < h * .32) b.set(X, Y, INKS[hash(X, a) > .8 ? 2 : 0]!);
  }
}

/** Couverture de cuir et tranche des pages ; la page de gauche s'y pose en (9, 7). */
export const couverture = (S = 1): Buf => dUnCoup(faireCouverture(S));
export function* faireCouverture(S = 1): Ouvrage<Buf> {
  const W = RAMP.papier, w = PAGE_W * 2 + 18, h = PAGE_H + 20, b = new Buf(w * S, h * S), y1 = PAGE_H + 15;
  for (let Y = 0; Y < b.h; Y++, Y % 4 || (yield)) for (let X = 0; X < b.w; X++) {
    const x = Math.floor(X / S), y = Math.floor(Y / S), e = Math.min(x, w - 1 - x, y, y1 - 1 - y); if (y >= y1) { if (x > 5 && x < w - 6 + (y - y1) && bayer(X, Y) > (y - y1) / 5) b.set(X, Y, hex('0d0b1e', 190)); continue; } if (Math.min(x, w - 1 - x) + Math.min(y, y1 - 1 - y) < 3) continue;
    const g = fbm(X / S * .2, Y / S * .2, 4, 3); b.set(X, Y, e === 0 ? hex('0d0b1e') : e === 1 ? hex(y < 9 ? '8a5040' : '3a2030') : e === 2 && (x + y) % 5 < 3 ? hex('b87850') : g > .56 ? hex('60343a') : hex('4a2834'));
  }
  for (let i = 5; i > 0; i--) for (let y = 8; y < PAGE_H + i + 6; y++) { const c = (y + i) % 3 === 0 ? W[1]! : W[i % 2 ? 2 : 3]!; b.rect((9 - i) * S, y * S, S, S, c); b.rect((w - 10 + i) * S, y * S, S, S, c); if (y >= PAGE_H + 7) for (let x = 9 - i; x < w - 9 + i; x++) b.rect(x * S, y * S, S, S, (x * 7 + i) % 19 === 0 ? W[1]! : W[i % 2 ? 2 : 3]!); }
  return b;
}

/**
 * Page en train de tourner autour de la couture `gx`. t 0 -> 1 : de la droite vers la gauche. Le papier plie : le bord libre traîne derrière.
 */
export function plier(b: Buf, gx: number, front: Buf, back: Buf, y0: number, t: number) {
  const e = t * t * (3 - 2 * t), th = e * Math.PI, bend = Math.sin(e * Math.PI) * 1.05; let x = 0, z = 0; const cols: [number, number, number][] = [];
  for (let u = 0; u < PAGE_W; u++) { const a = clamp(th + bend * (.42 - u / PAGE_W), 0, Math.PI); const c = Math.cos(a), h = Math.sin(a); cols.push([x + c / 2, z + h / 2, c]); x += c; z += h; } // le milieu de chaque colonne : à plat, d'un côté comme de l'autre, elle tombe au pixel de la page posée
  // ombre portée sur la page du dessous
  const tip = cols[PAGE_W - 1]!, dir = Math.sign(tip[0]) || 1; for (let i = 0; i < 26; i++) for (let y = 2; y < PAGE_H - 2; y++) { const X = Math.round(gx + tip[0] + dir * i); if (Math.abs(X - gx) < PAGE_W) b.blend(X, y0 + y, hex('1c1636'), .4 * (1 - i / 26) * Math.min(1, tip[1] / 60)); }
  let px = 9999; for (let u = 0; u < PAGE_W; u++) {
    const [cx, cz, c] = cols[u]!, X = Math.floor(gx + cx); if (X === px) continue; px = X;
    const up = c > 0, src = up ? front : back, su = up ? u : PAGE_W - 1 - u, s = 1 + cz / 900, h = PAGE_H * s, y1 = y0 - cz * .16 - (h - PAGE_H) / 2, dark = up ? .34 * (1 - c) : Math.min(.1 + .3 * (1 + c), 1.2 * (1 + c));
    for (let y = Math.floor(y1); y < y1 + h; y++) { const p = src.get(su, clamp(Math.floor((y - y1) / s), 0, PAGE_H - 1)); if (p) b.set(X, y, dark > .02 ? over(p, hex('3a2030'), dark > bayer(X, y) * .8 ? dark : dark * .4) : p); }
  }
}
