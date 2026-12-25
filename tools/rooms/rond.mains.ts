/**
 * LES MAINS DU SOIR : celles qui se tendent pour recevoir la lèvre de la cloche, et celle qui dit d'attendre. Sculptées, puis cuites chacune dans son sens (MAINS, src/levels/rond.gens.ts).
 * `npx tsx tools/rooms/rond.mains.ts` écrit public/art/rooms/rond.mains.png. Canaux : R = liseré × 16 + plans, B = matière (1 la main bandée, 2 la manche), A = plein. Le bout des doigts touche le milieu de la case.
 */
import { CASE_MAIN, MAINS } from '../../src/levels/rond.gens';
import type { Pixels } from '../../src/core/types';
import { savePng } from '../paint/kit';

type V = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cap = (p: V, a: V, b: V, ra: number, rb: number) => { const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q: V = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = clamp(dot(q, d) / dot(d, d)); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - ra - (rb - ra) * t; };
const uni = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
/** x en travers, y vers le bout des doigts (0 = le bout du majeur), z vers nous ; 1 = la longueur de la main. `ouvre` : doigts écartés. */
function main(p: V, ouvre: number, cote: number): [number, number] {
  const x = p[0] * cote, q: V = [x, p[1], p[2]]; let m = Math.max(cap(q, [-.1, -.72, 0], [.1, -.72, 0], .2, .2), Math.abs(p[2]) - .13); m = uni(m, cap(q, [0, -.8, 0], [0, -.98, 0], .2, .15), .1);
  for (const [i, l] of [[-1.5, .4], [-.5, .5], [.5, .52], [1.5, .43]] as const) m = uni(m, cap(q, [i * .115, -.55, .02], [i * (.115 + .07 * ouvre), -.55 + l, .1 - .05 * ouvre], .062, .05), .03);
  m = uni(m, cap(q, [-.2, -.82, .03], [-.44 - .06 * ouvre, -.46, .1], .075, .055), .06); let mat = 1;
  const poignet = cap(q, [0, -.95, 0], [.02, -1.5, 0], .14 + .012 * Math.sin(p[1] * 42), .16); if (poignet < m) m = poignet;
  const manche = cap(q, [.02, -1.42, 0], [.1, -4.4, -.1], .27 + .02 * Math.sin(p[1] * 9 + x * 6), .42); if (manche < m) { m = manche; mat = 2; } return [m, mat];
}
const S = 4, C = CASE_MAIN, o: Pixels = { w: C, h: C * MAINS.length, data: new Uint8ClampedArray(C * C * MAINS.length * 4) }, JOUR = norm([.35, .5, -.35]), PUITS = norm([-.25, .3, 1]);
MAINS.forEach((g, n) => {
  // les doigts vers le milieu du ciel : `y` du repère va du bord au centre
  const a = g.a * Math.PI / 180 + (g.tourne ?? 0), v: [number, number] = [-Math.cos(a), -Math.sin(a)], u: [number, number] = [-v[1], v[0]];
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    let k = 0, lis = 0, plan = 0, m2 = 0; for (let s = 0; s < S * S; s++) {
      const X = x + ((s % S) + .5) / S - C / 2, Y = y + (Math.floor(s / S) + .5) / S - C / 2, p: V = [(X * u[0] + Y * u[1]) / g.px, (X * v[0] + Y * v[1]) / g.px, 1]; let q: [number, number] = [9, 0], i = 0; for (; i < 40 && p[2] > -1; i++) { q = main(p, g.ouvre, g.cote); if (q[0] < .006) break; p[2] -= Math.max(.006, q[0] * .8); } if (q[0] >= .006) continue;
      const E = .01, f = (a: number, b: number, c: number) => main([p[0] + a, p[1] + b, p[2] + c], g.ouvre, g.cote)[0] - q[0], N = norm([f(E, 0, 0), f(0, E, 0), f(0, 0, E)]); k++; if (q[1] === 2) m2++; lis += Math.max(0, dot(N, JOUR)) * (1 - clamp((N[2] - .3) / .5)); plan += .15 + .85 * Math.max(0, dot(N, PUITS)) ** 1.5;
    }
    if (k < S * S * .5) continue; const i = ((n * C + y) * C + x) * 4; o.data[i] = Math.round(clamp(lis / k * 1.4) * 15) << 4 | Math.round(clamp(plan / k) * 15); o.data[i + 2] = m2 > k / 2 ? 2 : 1; o.data[i + 3] = 255;
  }
});
savePng(o, process.env.SORTIE ?? 'public/art/rooms/rond.mains.png');
