/** Le sol, au pied du mur : la vase du puits, les pavés, les dalles mouillées, le plancher. Il reste sourd : tout se joue au-dessus. */
import { PLAN } from '../../src/levels/frise.room';
import { rng } from '../paint/kit';
import { Courses, E, T, fbm, melange, noise, salle, smooth, trame } from './frise.pinceaux';
import type { Bande, Mat, Tone } from './frise.pinceaux';
import { grain } from './seuil.brushes';

const Y = PLAN.haut, FIN = Y + 74, X0 = PLAN.vue.depart[1] + 480 + PLAN.depart.dx, B = PLAN.bois;
const R = rng(5), CW = 19, CH = 10, germes = new Map<string, readonly [number, number, number]>(), dalles = new Courses(rng(9), 640, 80, () => 13, [2, 3.6], .1);
const germe = (i: number, j: number) => { const k = `${i},${j}`; let p = germes.get(k); if (!p) { p = [(i + (j & 1) * .5 + R.range(.1, .9)) * CW, (j + R.range(.15, .85)) * CH, R()]; germes.set(k, p); } return p; };
/** Pavés : cellules aplaties, joints creux. */
export function paves(x: number, q: number, m?: Mat): Tone {
  const ci = Math.floor(x / CW), cj = Math.floor(q / CH); let a = 1e9, b = 1e9, A = germe(ci, cj), C = A;
  for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const p = germe(i, j), e = Math.hypot(p[0] - x, (p[1] - q) * 1.75) + (noise(x * .3, q * .3, 3) - .5) * 1.5; if (e < a) { b = a; C = A; a = e; A = p; } else if (e < b) { b = e; C = p; } }
  const e = b - a; return { m: m ?? melange('dp', T.dalle, T.pave, x, q, smooth(520, 660, x), { screen: 0 }), t: e < 1.6 ? .13 : .46 + (A[2] * 7 % 1 - .5) * .2 + (fbm(x * .12, q * .2, 8) - .5) * .28 + (e < 3.4 ? (C[1] < A[1] ? .15 : -.1) : 0) };
}
const teinte: Mat[] = [T.bleu, T.vert, T.chaude, T.bleu].map(r => ({ ramp: r, dither: .3, wet: .25 }));
function mouille(x: number, q: number): Tone {
  const k = dalles.at(x - 1200, 74 - q, .44, .9), eau = fbm(x * .022, q * .06, 14) > .6; if (eau) { const b = fbm(x * .022, q * .06, 14) < .625; return { m: { ramp: T.bleu, dither: .3, wet: 1 }, t: b ? .5 : .16 + (Math.floor(q + Math.sin(x * .1) * 2) % 7 === 0 ? .14 : 0) }; }
  return { m: teinte[k.seed & 3]!, t: k.t, nx: k.nx * .4 };
}
function plancher(x: number, q: number): Tone { const n = Math.floor(q / 11), f = q % 11, b = (x + n * 53) % 97; return { m: E.bois, t: (f === 0 || b === 0 ? .08 : .44 + (noise(n, Math.floor((x + n * 53) / 97), 5) - .5) * .2 + (f === 1 ? .12 : 0)) + grain(x, f, 40 + n) * .7 - smooth(B.x0 + 60, B.x1 - 30, x) * .4 }; }

export function sol(d: Bande) {
  const lit = salle('lavoir');
  for (let y = Y; y < FIN; y++) for (let x = X0 - 40; x < PLAN.w; x++) {
    const q = y - Y, u = x + (fbm(x * .06, q * .1, 17) - .5) * 60, w = x + (fbm(x * .05, q * .08, 19) - .5) * 34;
    if (x < X0 && (u < X0 - 14 || !trame(x, y, smooth(X0 - 14, X0, u)))) continue;
    const k = w < 1224 ? paves(x, q) : w < 1650 ? mouille(x, q) : w < B.x0 + 24 ? paves(x, q) : plancher(x, q);
    d.put(x, y, { ...k.m!, screen: 0 }, k.t, k.nx ?? 0, .95, 0);
  }
  // les herbes entre les pierres, la mousse au pied des murs
  for (let i = 0; i < 54; i++) { const x = R.int(X0, 1230), y = R.chance(.7) ? Y + R.int(1, 4) : R.int(Y + 10, FIN - 20); d.tuft(x, y, R, R.int(2, 4), R.int(2, 4), i % 4 ? E.mousse : { ramp: T.vase }); }
  d.contact(X0, 1230, Y, 7, .5); d.contact(1230, B.x1, Y, 6, .55); for (const x of PLAN.soir.x) d.contact(x + 3, x + 22, Y + 3, 4, .5);
  // les lits de pierre : celui qui attend quelqu'un, au milieu ; les autres, de part et d'autre
  const pose = (sx: number, sy: number, w: number, h: number, X: number, YY: number, miroir = false) => d.colle(lit, sx, sy, w, h, X, YY, { miroir, ok: (_x, _y, p) => p.z > 0 });
  pose(367, 376, 78, 52, 1448, 183, true); pose(217, 374, 74, 52, 1322, 206); pose(605, 374, 74, 52, 1552, 202);
}
/** Le bas de l'image s'enfonce dans la nuit ; la vue du puits, au départ, reste telle qu'elle est. */
export function ourlet(d: Bande) { d.nuit(X0, PLAN.w, Y + 26, 270, (x, y) => 1 - smooth(X0, X0 + 70, x) * smooth(Y + 26, FIN + 6, y + 5 * noise(x * .05, 1, 3)) * .86); }
