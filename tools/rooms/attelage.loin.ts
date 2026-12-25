/** LES LOINTAINS du Grand Éteignoir : une vallée en entonnoir, le soleil au fond, et sur ses deux versants des files de haleurs qui y descendent toutes. Puis le rang d'après, juste derrière notre crête. */
import { type Col, hex, ramp, type Rng, rng } from '../paint/kit';
import { deFace, type Homme, haleur, reduire } from './attelage.gens';
import { Toile } from './dehors';
import { ciel, PLAT } from './plaine';
import { clamp01, fbm, noise, smooth } from './seuil.brushes';

const NUIT: Col = hex('180c22'), FEU: Col = hex('ffc070'), CHAINE: Col = hex('241026');
const mele = (a: readonly number[], b: readonly number[], k: number): Col => [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k];
export const LOIN = { w: 600, sx: 262, fuite: 114 }, RANG = { w: 1700, pas: 270, poses: 8 };
const VERSANT = ramp('2c1238 4a1c44 742e4a a44848 cc6c44 ee9c50 ffcc78');

/** La hauteur d'écran du sol lointain, à l'écart `u` du soleil : un col très bas au milieu, deux pentes qui montent. */
const pente = (u: number) => { const a = Math.abs(u); return LOIN.fuite - 4 - 86 * smooth(62, 320, a) ** 1.1 - 5 * Math.sin(a * .03 + (u > 0 ? 1 : 2.4)) * smooth(60, 200, a); };
/** Un homme de loin, posé en (x, y) : noir teinté de brume, et le feu sur ce qui regarde le soleil. */
function petit(t: Toile, f: ReturnType<typeof reduire>, x: number, y: number, brume: number, versDroite: boolean, eclat: number) {
  const corps = mele(NUIT, VERSANT[3]!, brume), on = (i: number, j: number) => i >= 0 && j >= 0 && i < f.w && j < f.h && f.c[j * f.w + i]! > .42;
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) if (on(i, j)) { const bord = !on(i, j - 1) || !on(i + (versDroite ? 1 : -1), j), g = f.rgb[(j * f.w + i) * 3 + 1]! / 255; t.px(x - f.ax + i, y - f.ay + j, bord ? mele(corps, FEU, eclat) : mele(corps, VERSANT[4]!, g * .34)); }
}
export function peindreLoin(): Toile {
  const t = new Toile(LOIN.w, 270), R = rng(611), { sx } = LOIN;
  for (let x = 0; x < LOIN.w; x++) { const u = x - sx, y0 = Math.round(pente(u)); for (let y = y0; y < 270; y++) {
    const d = Math.hypot(u, (y - LOIN.fuite) * 1.6), a = Math.atan2(y - LOIN.fuite + 14, u), pr = Math.exp(-d / 120), strie = fbm(a * 9, Math.log(d + 6) * 1.4, 21, 3) - .5;
    t.ton(x, y, VERSANT, clamp01(.24 + .62 * pr + strie * .5 + (y - y0 < 1 ? .34 : 0) + .10 * smooth(110, 200, y)), .8);
  } }
  // les files : chacune part du bord de l'image et rétrécit jusqu'au point où le sol finit
  const repos = [0, .4, .8].map(k => haleur('attele_e', k)), tire = haleur('tire_e', .35), cache = new Map<string, ReturnType<typeof reduire>>();
  const vue = (n: number, h: number, sens: 1 | -1) => { const q = Math.max(3, Math.round(h * 2) / 2), k = `${n}|${q}|${sens}`; let f = cache.get(k); if (!f) cache.set(k, f = reduire(n < 3 ? repos[n]! : tire, q / 84, sens)); return f; };
  const gens: { x: number; y: number; h: number; s: 1 | -1; n: number }[] = [];
  for (const [cote, au] of [[-1, .16], [-1, .46], [-1, .80], [-1, 1.2], [1, .10], [1, .40], [1, .74], [1, 1.12]] as const) {
    // au bord : à `au` de la hauteur du versant ; au bout : le soleil. L'écart rétrécit avec la taille
    const X = cote * (LOIN.w * .62), bas = pente(X) + 16 + au * 66, tour = R.range(.8, 1.25); let u = 1; const pts: [number, number][] = [];
    while (u > .015) { const h = 3 + 25 * u ** 1.15, x = sx + X * u, y = LOIN.fuite + (bas - LOIN.fuite) * u ** tour; if (x > -20 && x < LOIN.w + 20) { gens.push({ x: x + R.range(-.6, .6), y, h, s: cote > 0 ? -1 : 1, n: R.int(0, 2) }); if (h > 9) gens.push({ x: x + h * .16, y: y - h * .14, h: h * .97, s: cote > 0 ? -1 : 1, n: R.int(0, 2) }); pts.push([x, y - h * .5]); } u -= (h * .40 + .4) / Math.abs(X); }
    for (let i = 1; i < pts.length; i++) t.trait(pts[i - 1]![0], pts[i - 1]![1] + 2, pts[i]![0], pts[i]![1] + 2, CHAINE);
  }
  for (const g of gens.sort((a, b) => a.y - b.y)) { const u = g.x - sx, pr = Math.exp(-Math.abs(u) / 90), brume = clamp01(.62 - g.h / 38 + .1 * pr); for (let j = 1; j < g.h * 1.1; j++) for (let i = -g.h * .16; i < g.h * .16; i++) { const X = g.x + i + j * u / 260, Y = g.y + j; if (t.plein(X, Y)) { const o = (Math.round(Y) * t.w + Math.round(X)) * 4; if (((Math.round(X) + Math.round(Y)) & 1) || j < g.h * .5) for (let b = 0; b < 3; b++) t.data[o + b] = t.data[o + b]! * [.72, .66, .82][b]!; } } petit(t, vue(g.n, g.h, g.s), Math.round(g.x), Math.round(g.y), brume, g.s > 0, .55 + .45 * pr); }
  return t;
}
/** Le rang d'après la crête : des hommes de 58 px, dont le sol nous cache les pieds. Une bande par pose : 0, 1, 2 au repos, 3, 4 ils tirent, 5 ils saluent, tournés vers nous, 6 ils sont debout, 7 debout, tournés vers nous. */
export function peindreRang(): Toile {
  const t = new Toile(RANG.w, RANG.pas * RANG.poses), R0 = 77;
  for (let p = 0; p < RANG.poses; p++) {
    const R: Rng = rng(R0), oy = p * RANG.pas, f: Homme[] = p < 3 ? [0, .33, .66].map(k => haleur('attele_e', (k + p / 3) % 1)) : p === 5 ? [.84, .92, 1].map(deFace) : p === 7 ? [0, .04, 0].map(deFace) : p === 6 ? [0, .02, .04].map(k => haleur('incline_e', .48 + k)) : [0, .1, .2].map(k => haleur('tire_e', (p === 3 ? .22 : .5) + k * .6)), v = f.map(q => reduire(q, 58 / 84));
    for (let x = 14, i = 0; x < RANG.w - 20; i++) {
      const trou = R.chance(.07), y = 138 + Math.round(3 * Math.sin(x * .013) + R.range(-1.5, 1.5)), q = v[i % 3]!; x += trou ? 44 : R.range(22, 27);
      const X = Math.round(x), on = (a: number, b: number) => a >= 0 && b >= 0 && a < q.w && b < q.h && q.c[b * q.w + a]! > .4;
      for (let j = 0; j < q.h; j++) for (let k = 0; k < q.w; k++) if (on(k, j)) { const o = j * q.w + k, haut = !on(k, j - 1), cote = !on(k + 1, j) || !on(k - 1, j), n = [q.rgb[o * 3]!, q.rgb[o * 3 + 1]!, q.rgb[o * 3 + 2]!], c = mele([n[0]! * .40 + 26, n[1]! * .26 + 12, n[2]! * .36 + 26], VERSANT[2]!, .24); t.px(X - q.ax + k, oy + y - q.ay + j, haut ? mele(c, FEU, .92) : cote ? mele(c, hex('d06a3c'), .6) : c); }
      for (let k = 0; k < 24; k++) { const Y = oy + y - 33 + Math.round(2 * Math.sin(k / 24 * Math.PI) * (p > 2 && p < 5 ? 0 : 1)); if (!t.plein(X - 6 - k, Y)) t.px(X - 6 - k, Y, CHAINE); }
    }
  }
  return t;
}
export function peindreCiel(): Toile { const c = new Toile(480, 270); ciel(c, 0, 480, .6, 6); return c; }
export { noise, PLAT };
