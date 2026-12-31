/** LE PÈRE, LA MÈRE, LE PETIT, vus de dos : casquette et bretelles, châle et chignon, chemise de nuit. Une unité = un pixel. L'origine est la base du cou. */
import { clamp, hash, mix, smooth } from '../../gfx';
import { AUBURN, BOIS, CUIR, DRAP, FER, GRIS, JUPE, LAINE, LIN, OEIL, PEAU, Toile, type P } from './toile';

export interface Main { /** à l'écran */ x: number; y: number }
/** entre deux dessins qui ont les mêmes points */
const entre = (a: readonly P[], b: readonly P[], k: number): P[] => a.map(([x, y, q], i) => [mix(x, b[i]![0], k), mix(y, b[i]![1], k), q] as P);
/** un point posé sur un membre : `u` le long, `v` en travers (gauche négative) */
const sur = (ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1; return (u: number, v: number): P => [ax + dx * u - dy / L * v, ay + dy * u + dx / L * v]; };

/** Une main à plat sur le bois, vue de dos. `s` : 1 si le pouce est à gauche. `rot` : où pointent les doigts (0 : en haut). */
export function mainPlate(q: Toile, x: number, y: number, rot: number, s: number, k: number, ecart = 1) {
  q.prends(x, y, rot, k * s, k);
  q.membre(-4.2, 3.5, -10.6, -3.6, [[0, 2.7], [.5, 2.1], [1, 1.5]], PEAU, 2.2);
  for (let i = 0; i < 4; i++) { const a = (i - 1.35) * .13 * ecart, bx = -4.2 + i * 2.95, l = [10.4, 12.4, 11.4, 8.6][i]!; const f = sur(bx, -3.6, bx + Math.sin(a) * l, -3.6 - Math.cos(a) * l); q.membre(bx, -3.6, bx + Math.sin(a) * l, -3.6 - Math.cos(a) * l, [[0, 1.65], [.5, 1.6], [1, 1.2]], PEAU, 1.7, -.02); if (q.k > 1.3) { q.trait([f(.42, -1.4), f(.45, 1.4)], -.12, .7); q.trait([f(.72, -1.2), f(.74, 1.2)], -.1, .7); q.trait([f(.9, -.4), f(1.04, -.2)], .16, 1.3, 1); } }
  const p = q.forme([[-3.8, 9], [-6.2, 3], [-6, -3], [-3.6, -5.4], [2, -5.8], [5.6, -4.2], [6, 1], [4, 9]], PEAU, 4, .01); for (let i = 0; i < 3; i++) q.trait([[-2.4 + i * 2.9, -5], [-1.6 + i * 2.3, -.6]], -.07, .8, .5, [p, p]);
  q.rends();
}
/** Un poing sur un manche ; le manche part vers le haut du repère. `long` : la tête du marteau, en longueur (raccourcie quand elle nous tourne le dos). */
export function marteau(q: Toile, x: number, y: number, rot: number, s: number, k: number, long = 1, manche = 27) {
  q.prends(x, y, rot, k * s, k);
  q.membre(0, 8, 0, -manche, [[0, 1.9], [.12, 2.1], [.4, 1.5], [1, 1.3]], BOIS, 1.8, .06);
  { const l = long, y0 = -manche; q.forme([[-9 * l, y0 - 1.6, 1], [-8.6 * l, y0 - 2.6], [-3 * l, y0 - 4.2], [3.4 * l, y0 - 4.2, 1], [4.4 * l, y0 - 5, 1], [8.4 * l, y0 - 5, 1], [8.4 * l, y0 + 4.2, 1], [4.4 * l, y0 + 4.2, 1], [3.4 * l, y0 + 3.2, 1], [-2.6 * l, y0 + 3], [-8.6 * l, y0 + .6]], FER, 3.4, .04); q.trait([[-8 * l, y0 - 1.8], [-2.6 * l, y0 - 3.2], [3 * l, y0 - 3.2]], .2, .9, .7); q.trait([[4.8 * l, y0 - 4], [7.8 * l, y0 - 4]], .24, .9); q.trait([[3.9 * l, y0 - 3], [3.9 * l, y0 + 2.6]], -.14, .8); q.trait([[-2.4, y0 + 1.6], [2.4, y0 + 1.6]], -.12, 1); }
  const p = q.forme([[-5.6, -4.6], [-1, -6.2], [4.4, -5.4], [6.4, -1], [5.8, 4], [1.4, 6.4], [-4.6, 5.4], [-6.4, .4]], PEAU, 4.4); for (let i = 0; i < 3; i++) q.trait([[-5.8, -2.4 + i * 2.7], [-1, -2.7 + i * 2.8], [1.2, -2 + i * 2.6]], -.1, .9, .5, [p, p]);
  q.membre(5, 2.2, -1.6, -4.4, [[0, 2.3], [.6, 1.9], [1, 1.5]], PEAU, 2, .03);
  q.rends();
}
/** Un bras en chemise retroussée : la manche, son revers roulé, l'avant-bras nu. Rend l'angle de l'avant-bras. */
export function bras(q: Toile, ex: number, ey: number, mx: number, my: number, l1: number, l2: number, s: number, g: number, manche: number, ton: number): { x: number; y: number; a: number } {
  const c = Toile.coude(ex, ey, mx, my, l1, l2, s), v = sur(ex, ey, c.cx, c.cy), w = sur(c.cx, c.cy, c.mx, c.my), cote = s > 0 ? -1 : 1;
  q.membre(c.cx, c.cy, c.mx, c.my, [[-.04, 7.4 * g], [.2, 8.6 * g, 8 * g], [.55, 7 * g, 6.4 * g], [.98, 4.6 * g]], PEAU, 6.5 * g); q.trait([w(.12, cote * 2 * g), w(.45, cote * 2.6 * g), w(.8, cote * 1.2 * g)], -.05, 1.4, .6);
  q.membre(ex, ey, c.cx, c.cy, [[-.12, 9 * g], [.1, 12.6 * g], [.4, 12.8 * g], [.72, 11.4 * g], [.9, 10.4 * g]], manche, 10 * g, ton);
  q.pli([v(.08, -9 * g), v(.3, -3 * g), v(.52, -4 * g)], .1, 1.6); q.pli([v(.1, 7 * g), v(.36, 3.4 * g), v(.62, 7 * g)], .09, 1.5); q.pli([v(.5, -10 * g), v(.66, -2 * g), v(.74, 5 * g)], .1, 1.6);
  q.membre(...(v(.84, 0) as [number, number]), ...(v(1.03, 0) as [number, number]), [[0, 10.2 * g], [.15, 11 * g], [.85, 10.2 * g], [1, 9.4 * g]], manche, 6 * g, ton + .05, undefined, .12); q.trait([v(.89, -11 * g), v(.905, 0), v(.89, 11 * g)], -.12, 1); q.trait([v(.97, -11 * g), v(.99, 0), v(.97, 11 * g)], -.1, 1);
  return { x: c.mx, y: c.my, a: Math.atan2(c.my - c.cy, c.mx - c.cx) };
}

/** quelqu'un qui suit un but sans à-coup : un ressort bien amorti */
export class Suivi { u = 0; constructor(public v: number, private readonly f = 9) {} va(but: number, dt: number, f = this.f) { this.u += (f * f * (but - this.v) - 2 * f * this.u) * dt; this.v += this.u * dt; return this.v; } }
/** une paupière qui tombe, à son heure à elle */
export const cligne = (vie: number, qui: number) => { const n = Math.floor(vie / 2.7 + qui * .37), q = vie / 2.7 + qui * .37 - n - hash(n, qui, 5) * .8; return q > 0 && q < .05 ? 1 : 0; };
export interface Pose { x: number; y: number; /** le buste, autour des hanches */ penche: number; /** épaules levées */ eg: number; ed: number; /** la tête : 0 de dos, 1 de profil */ tour: number; hoche: number; /** monte et descend dans les épaules */ cou: number; mg: Main; md: Main; /** le marteau : son angle, 0..1 sur le clou */ am: number; c: number; /** la main à plat */ plat: number; cligne: number; /** ce qui traîne derrière le corps */ traine: number }

/** Rend la main à plat : où elle est, où vont ses doigts. */
export function pere(q: Toile, o: Pose): Paume {
  const HAN = 112; q.prends(o.x, o.y + HAN, o.penche); q.prends(0, -HAN); const local = (m: Main): [number, number] => { const co = Math.cos(-o.penche), si = Math.sin(-o.penche), dx = m.x - o.x, dy = m.y - o.y - HAN; return [dx * co - dy * si, dx * si + dy * co + HAN]; }, eg = o.eg * 9, ed = o.ed * 9;
  const [gx, gy] = local(o.mg), [dx, dy] = local(o.md), G = bras(q, -28 - o.eg * 2, 13 - eg, gx, gy, 50, 48, mix(-1, .7, smooth(34, 78, gy)), 1, LIN, .02); mainPlate(q, G.x, G.y, o.plat - o.penche, 1, 1.08); const [px, py] = q.vers(G.x, G.y);
  { const D = bras(q, 28 + o.ed * 2, 13 - ed, dx, dy, 48, 45, mix(1, -.7, smooth(34, 70, dy)), 1, LIN, .02); marteau(q, D.x, D.y, o.am - o.penche, 1, 1.05, mix(1, .72, o.c)); }
  // la nuque, puis la chemise
  q.forme([[-7.6, -24], [-8.6, -8], [-10, 2], [10, 2], [8.8, -8], [8, -24]], PEAU, 8, -.04); q.pli([[-2, -15], [-2.6, -4]], .06, 1.4); q.pli([[3, -15], [3.6, -4]], .05, 1.2);
  const c = q.forme([[-9, -7], [-18, -1 - eg * .3], [-28, 5 - eg], [-34.5, 14 - eg * .8], [-33.5, 28 - eg * .3], [-29.5, 48], [-26, 70], [-25.5, 88], [-29, 108], [-31, 140], [31, 140], [29, 108], [25.5, 88], [26, 70], [29.5, 48], [33.5, 28 - ed * .3], [34.5, 14 - ed * .8], [28, 5 - ed], [18, -1 - ed * .3], [9, -7]], LIN, 24, 0);
  // l'empiècement, le pli creux du dos, l'étoffe qui tire vers les bras
  q.trait([[-34, 21 - eg * .7], [-18, 24], [0, 25], [18, 24], [34, 21 - ed * .7]], -.1, 1.1); q.trait([[-33, 22.4 - eg * .7], [-18, 25.4], [0, 26.4], [18, 25.4], [33, 22.4 - ed * .7]], .05, 1);
  q.pli([[-1.5, 27], [-2.4, 52], [-1, 84]], .1, 1.7); q.pli([[4, 27], [4.6, 44]], .07, 1.2); q.pli([[-33, 30 - eg * .4], [-22, 38], [-10, 40]], .11, 2); q.pli([[33, 30 - ed * .4], [22, 38], [11, 40]], .11, 2, -1); q.pli([[-29, 50], [-20, 66], [-14, 70]], .07, 1.8); q.pli([[28, 54], [21, 66], [12, 71]], .06, 1.8, -1);
  q.pli([[-24, 78], [-15, 88], [-10, 98]], .08, 1.8); q.pli([[24, 76], [17, 86], [12, 98]], .08, 1.8, -1); q.pli([[-7, 82], [-8, 98]], .06, 1.4); q.pli([[7, 84], [8, 98]], .06, 1.4, -1);
  // les bretelles se croisent et ne font plus qu'une
  const B = (a: readonly P[]) => { q.forme(a, CUIR, 2.6, .02, [c, c]); }; B([[-20.6, -2 - eg * .3], [-16, -4 - eg * .3], [-7, 24], [2.6, 50], [-1.6, 53], [-12, 26]]); B([[20.6, -2 - ed * .3], [16, -4 - ed * .3], [7, 24], [-2.6, 50], [1.6, 53], [12, 26]]); B([[-2.6, 52], [2.6, 52], [2.8, 74], [2.4, 97], [-2.4, 97], [-2.8, 74]]); q.forme([[-4.4, 46.5, 1], [4.4, 46.5, 1], [4.8, 54, 1], [0, 59, 1], [-4.8, 54, 1]], CUIR, 2.4, .08, [c, q.ici]);
  // le pantalon, la ceinture, la boucle qui serre dans le dos
  q.forme([[-26.6, 95, 1], [-14, 98], [0, 99], [14, 98], [26.6, 95, 1], [30.6, 112], [33, 142], [-33, 142], [-30.6, 112]], DRAP, 20, .03); q.trait([[-31, 101], [0, 105], [31, 101]], -.12, 1.2); q.trait([[-31, 96.6], [0, 100.4], [31, 96.6]], .09, 1); q.trait([[0, 106], [-.6, 140]], -.12, 1.2); q.pli([[-10, 108], [-13, 124], [-9, 140]], .06, 1.6); q.pli([[12, 108], [16, 122], [12, 140]], .06, 1.6, -1); q.forme([[-7, 101.6, 1], [7, 101.6, 1], [6, 106, 1], [-6, 106, 1]], CUIR, 1.8, .06);
  // le col
  q.forme([[-9.4, -8.4], [-4, -5.4], [4, -5.4], [9.4, -8.4], [14, -1.4, 1], [6, 2.4], [0, 3.4], [-6, 2.4], [-14, -1.4, 1]], LIN, 3, .09); q.trait([[-11.6, -2.6], [-5, 1], [0, 2], [5, 1], [11.6, -2.6]], -.07, 1);
  tetePere(q, -1, -27 + o.cou, o.hoche, o.tour, o.cligne); q.rends(); q.rends(); return { x: px, y: py, a: G.a + o.penche };
}
/** Casquette, moustache, tempes grises. De dos (tour 0) à profil (tour 1), tourné vers la gauche. */
export function tetePere(q: Toile, x: number, y: number, rot: number, tour: number, cligne = 0, k = 1) {
  q.prends(x, y, rot, k); const T = clamp(tour), n = q.ici + 1;
  const F = entre([[-10, -9], [-13, -4], [-12.8, -1], [-13, 2], [-13, 5], [-12.8, 7.5], [-12.6, 10], [-12.2, 12.5], [-10.8, 15.4], [-8, 17.8], [-1, 17.6], [6, 13.4], [10, 5], [10, -8]], [[-10, -9], [-13.6, -4.6], [-12.4, -1.4], [-14.8, 1.6], [-18.4, 5.2, 1], [-14.4, 7], [-14.6, 10], [-13.8, 12], [-14.8, 15.6], [-12, 18.8], [-4, 17.6], [4.2, 12.6], [8, 5], [8, -8]], T); q.forme(F, PEAU, 7.5, .02);
  const E = mix(9.4, 3.6, T), vu = (T - .45) * 1.8; if (vu > 0) { // l'œil, sous la visière ; la pommette
    q.trait([[-12.4, -3.6], [-9, -4.4], [-6.4, -3.4]], -.2, 1.7, 1); if (cligne < .5) { q.tache([[-11.6, -1.2], [-9.4, -2.2], [-7.6, -.8], [-9.6, .1]], .02, [n, n], OEIL); q.trait([[-10.6, -1.6], [-10.4, -.2]], -.5, 1.4); } q.trait([[-12, -1.4], [-9.6, -2.6], [-7, -.8]], -.24, 1); q.trait([[-11.2, 1.4], [-8.6, 1.8], [-6.6, .8]], -.07, 1); q.pli([[-12.6, 6.4], [-10.4, 8.4], [-9.4, 11.6]], .07, 1.2); }
  q.trait([[-9, 17], [-5, 15], [1, 12.6], [5, 8]], -.07, 3.4, 2); // la barbe de trois jours
  q.forme(entre([[-12.6, 6.4], [-13, 7.6], [-12.8, 9.6], [-12, 10], [-11.4, 12], [-10.8, 10.4], [-11, 7.6]], [[-13.4, 6.2], [-16.2, 7.4], [-15.8, 9.6], [-12, 9.6], [-8.6, 13], [-7.4, 11], [-9.4, 7.4]], T), GRIS, 2, .2); if (T > .5) { q.trait([[-14.8, 7.6], [-11.6, 8], [-8.4, 11.4]], .14, 1, .6); q.trait([[-15, 11], [-12, 10.8]], -.18, 1, .8, [n, n]); q.trait([[-14.6, 12.6], [-12.6, 13]], .06, 1.2, .8, [n, n]); }
  // les cheveux dans la nuque, la patte, l'oreille
  q.forme(entre([[-11.6, -8], [-12, 0], [-9, 8], [-2, 10.6], [6, 9.8], [11, 3], [11.6, -8]], [[-4, -8], [-3.4, 2], [-1.6, 6.4], [3, 11.4], [9.4, 9.4], [12, 2], [12, -8]], T), GRIS, 6, -.02); for (let i = 0; i < 4; i++) q.trait([[mix(-8, 1, T) + i * 3.2, 1], [mix(-6.4, 1.6, T) + i * 2.8, 9]], i % 2 ? .07 : -.08, .9, .5);
  q.forme([[E - 1.6, -2.6], [E + 2, -3.4], [E + 3.2, 0], [E + 1.4, 5], [E - .8, 5.4], [E - 1.4, 1.6]], PEAU, 2.2, .05); q.trait([[E + 1.2, -1.6], [E - .2, .6], [E + .8, 3]], -.17, 1);
  // la casquette : le bord, la coiffe qui bouffe, la visière
  q.forme(entre([[-12.4, -8.4], [-14, -6.4], [-13.4, -4.2], [-11, -4.6], [-10, -7]], [[-11, -9.6], [-21, -7], [-23, -4.6], [-18, -4.2], [-10, -5.4]], T), DRAP, 2.4, -.02);
  const c = q.forme(entre([[-13.4, -6], [-15.4, -12], [-12, -18.6], [-2, -21.6], [9, -20], [15, -14.6], [15, -8], [12.6, -4.4], [0, -2.8]], [[-13.4, -5.4], [-17.4, -9.6], [-13.6, -16], [-3, -20.8], [9, -20], [16, -14.4], [15.6, -8], [11.4, -3.6], [0, -3.6]], T), DRAP, 9, .06);
  q.trait([[-13.6, -6.6], [0, -5], [13.6, -6]], -.1, 1.1, 1.1, [c, c]); q.pli([[1, -21], [mix(-5, -7, T), -14], [mix(-9, -13, T), -8]], .07, 1.2); q.pli([[2, -21], [9, -14], [11.6, -7]], .07, 1.2); q.forme([[-.6, -22], [2.4, -22.2], [3, -20.6], [-1, -20.4]], DRAP, 1.4, .12);
  q.rends();
}

export function mere(q: Toile, o: Pose): Paume {
  const HAN = 84; q.prends(o.x, o.y + HAN, o.penche); q.prends(0, -HAN); const local = (m: Main): [number, number] => { const co = Math.cos(-o.penche), si = Math.sin(-o.penche), dx = m.x - o.x, dy = m.y - o.y - HAN; return [dx * co - dy * si, dx * si + dy * co + HAN]; }, eg = o.eg * 8, ed = o.ed * 8;
  const [dx, dy] = local(o.md), [gx, gy] = local(o.mg), D = bras(q, 19 + o.ed * 2, 11 - ed, dx, dy, 44, 43, mix(1, -.7, smooth(28, 66, dy)), .74, LIN, -.05); mainPlate(q, D.x, D.y, o.plat - o.penche, -1, .92); const [px, py] = q.vers(D.x, D.y);
  { const G = bras(q, -19 - o.eg * 2, 11 - eg, gx, gy, 43, 41, mix(-1, .7, smooth(26, 60, gy)), .74, LIN, -.05); marteau(q, G.x, G.y, o.am - o.penche, -1, .92, mix(1, .72, o.c)); }
  // le corsage, la jupe et ses plis
  const c = q.forme([[-7, -4], [-21, 5 - eg], [-24, 16 - eg * .6], [-21, 34], [-17, 52], [-17, 62], [17, 62], [17, 52], [21, 34], [24, 16 - ed * .6], [21, 5 - ed], [7, -4]], LIN, 14, -.06); q.pli([[-19, 34], [-10, 44], [-5, 56]], .08, 1.6); q.pli([[19, 34], [10, 44], [5, 56]], .08, 1.6, -1); void c;
  const t = o.traine, j = q.forme([[-17, 56], [0, 58], [17, 56], [24, 68], [31, 88], [36 + t, 118], [38 + t, 150], [-38 + t, 150], [-36 + t, 118], [-31, 88], [-24, 68]], JUPE, 20, .02);
  for (const [a, b, w] of [[-13, -27, 2.4], [-7, -15, 2], [-1.6, -3, 2.6], [6, 10, 2], [12, 23, 2.4]] as const) q.pli([[a, 61], [a * 1.3, 80], [b + t * .5, 112], [b * 1.12 + t, 150]], .1, w); void j;
  // le tablier, noué derrière
  q.forme([[-18.4, 53, 1], [0, 56], [18.4, 53, 1], [18.8, 59, 1], [0, 62], [-18.8, 59, 1]], LIN, 3, .06); q.forme([[-18.6, 58], [-24, 68], [-31, 88], [-36 + t, 118], [-38 + t, 150], [-27 + t, 150], [-26 + t * .7, 112], [-23, 84], [-18, 66]], LIN, 7, .02); q.forme([[18.6, 58], [24, 68], [31, 88], [36 + t, 118], [38 + t, 150], [27 + t, 150], [26 + t * .7, 112], [23, 84], [18, 66]], LIN, 7, .02);
  q.forme([[-1, 60], [-4.6, 74], [-8 + t * .8, 90], [-6 + t, 104, 1], [-3.4 + t, 103, 1], [-3 + t * .8, 90], [1, 74], [2, 61]], LIN, 2.2, .07); q.forme([[1, 60], [5, 72], [6 + t * .7, 86], [9 + t, 96, 1], [11.6 + t, 94.6, 1], [10 + t * .7, 84], [7.4, 70], [3, 60]], LIN, 2.2, .05);
  q.forme([[0, 58], [-6, 52.6], [-13, 52.4], [-14.6, 57.6], [-10, 62.8], [-3, 61.6]], LIN, 3.6, .1); q.forme([[0, 58], [6, 53.4], [12.6, 54], [13.6, 59], [9, 63], [3, 61.4]], LIN, 3.6, .1); q.trait([[-3, 58], [-10, 57.4]], -.14, 1.1, .6, [q.ici - 1, q.ici - 1]); q.trait([[3, 58.4], [9.6, 58.4]], -.14, 1.1, .6); q.forme([[-2.8, 55.4], [2.8, 55.8], [3, 61], [-2.6, 61.2]], LIN, 2.2, .14);
  // la nuque, puis le châle et sa frange
  q.forme([[-5.2, -22], [-5.4, -8], [-7, 1], [7, 1], [5.6, -8], [5.4, -22]], PEAU, 6, 0); q.pli([[1, -13], [1.4, -3]], .05, 1.1);
  const h = q.ici + 1, C: P[] = [[-7, -5.6], [-16, -1 - eg * .3], [-25, 6 - eg], [-29, 16 - eg * .8], [-26.4, 25 - eg * .4], [-14, 33], [0, 46 + t * .15, 1], [14, 33], [26.4, 25 - ed * .4], [29, 16 - ed * .8], [25, 6 - ed], [16, -1 - ed * .3], [7, -5.6], [0, -1]];
  for (let i = 0; i < 15; i++) { const u = i / 14, a = u < .5 ? u * 2 : 2 - u * 2, x = mix(-26, 26, u), y = mix(24 - (u < .5 ? eg : ed) * .4, 45, a ** 1.25); q.membre(x, y - 2, x + t * .25 + (u - .5) * 1.6, y + 5.4 + (i % 3) * .8, [[0, 1], [1, .6]], LAINE, 1.2, i % 2 ? .06 : -.02); }
  const s = q.forme(C, LAINE, 13, .03); q.trait([[-25.6, 21 - eg * .4], [-13, 28.6], [0, 40.6], [13, 28.6], [25.6, 21 - ed * .4]], .13, 1.3, 1.3, [s, s]); q.trait([[-26, 17.6 - eg * .5], [-12.6, 24.8], [0, 36], [12.6, 24.8], [26, 17.6 - ed * .5]], -.09, 1.2, 1.2, [s, s]); q.trait([[-26, 14.8 - eg * .5], [-12.2, 21.8], [0, 32.6], [12.2, 21.8], [26, 14.8 - ed * .5]], .1, .9, .9, [s, s]);
  q.pli([[-5, -2], [-12, 8], [-23, 12 - eg * .6]], .1, 1.8, 1, 1, [s, s]); q.pli([[5, -2], [12, 8], [23, 12 - ed * .6]], .1, 1.8, -1, 1, [s, s]); q.pli([[-3, 0], [-5, 13], [-3, 24]], .08, 1.5, 1, 0, [s, s]); q.pli([[3.4, 0], [6, 12], [4, 25]], .08, 1.5, 1, 0, [s, s]); q.trait([[-8, -4.4], [0, .4], [8, -4.4]], .1, 1.6, 1.6, [s, s]); void h;
  teteMere(q, 0, -25 + o.cou, o.hoche, o.tour, o.cligne, 1, t); q.rends(); q.rends(); return { x: px, y: py, a: D.a + o.penche };
}
/** Le chignon et ses mèches échappées. Tournée vers la droite. */
export function teteMere(q: Toile, x: number, y: number, rot: number, tour: number, cligne = 0, k = 1, t = 0) {
  q.prends(x, y, rot, k); const T = clamp(tour), n = q.ici + 1;
  q.forme(entre([[3, -11], [9.4, -6], [9.8, -2.6], [9.7, 1], [9.8, 4], [9.5, 5.8], [9.3, 8], [9, 9], [8.7, 10.3], [8, 12], [7, 14.2], [4.6, 16], [-2, 14.6], [-8, 8], [-9, -4]], [[3, -11], [10.6, -6.6], [9.9, -2.8], [12, .8], [15, 3.8, 1], [11.6, 5.8], [12.7, 7.8], [11.2, 8.9], [12, 10.4], [10.2, 12], [10.6, 14.6], [7.6, 16.6], [0, 13.4], [-5, 8], [-6, -4]], T), PEAU, 6.5, .06);
  const vu = (T - .45) * 1.8; if (vu > 0) { q.trait([[9.8, -5.6], [7, -6.2], [4.6, -5]], -.2, 1.1, .7); if (cligne < .5) { q.tache([[9.4, -2], [7.4, -3], [5.4, -1.6], [7.6, -.7]], .02, [n, n], OEIL); q.trait([[8.4, -2.6], [8.3, -.9]], -.5, 1.4); } q.trait([[9.8, -2.4], [7.4, -3.5], [4.6, -1.6]], -.26, 1); q.trait([[11.8, 9], [9.4, 9.4]], -.24, 1); q.tache([[6, 2], [9, 3], [8, 6], [4, 6], [3, 3.6]], .035); }
  const c = q.forme(entre([[8.6, -8.4], [6, -13], [-2, -15.6], [-9, -13], [-11.8, -5], [-10.8, 4], [-6, 10.4], [0, 11.8], [6, 9.6], [9.6, 3], [9.4, -4]], [[10.2, -8.4], [6, -13.2], [-2, -15.6], [-10, -13], [-13.4, -5], [-12, 3], [-8, 8.6], [-3.6, 8.4], [-1, 4], [1.6, -1.4], [6.4, -5.2]], T), AUBURN, 9, .03);
  for (const [a, b, d] of [[8.6, -6, -.1], [6.6, -2, .1], [4, 2, -.1], [0, 5, .11], [-4, 8, -.1]] as const) q.trait([[a, -10 + (8 - a) * .35], [mix(a * .3 - 2, a * .5 - 4, T), -8 + b * .4], [-7, -11 + b * .2]], d, 1.2, .7, [c, c]);
  if (T > .3) { q.forme([[-1.4, -.6], [1.4, -.8], [2, 2], [.4, 5.2], [-1, 4]].map(([a, b]) => [a! + mix(5, 0, T), b!] as P), PEAU, 1.8, .08); q.trait([[.6 + mix(5, 0, T), .4], [.2 + mix(5, 0, T), 2.8]], -.16, .9); }
  q.membre(-6, 8, -9 - t * .5, 17.5, [[0, .9], [.6, .7], [1, .4]], AUBURN, 1, .08); q.membre(mix(6, 3, T), 0, mix(8.4, 4.6, T) - t * .3, 11.4, [[0, .8], [.6, .7], [1, .4]], AUBURN, 1, .1);
  const b = q.forme([[-3, -13], [-4.6, -20], [-10.6, -23], [-16.8, -19.6], [-17.4, -12.4], [-12, -8], [-6, -8.8]], AUBURN, 6.4, .07); q.trait([[-5.6, -13], [-8, -18.6], [-13, -19.4], [-15, -15], [-12, -11.4], [-9, -13.4]], -.13, 1.2, .8, [b, b]); q.trait([[-6.6, -11.6], [-10, -10.2], [-15, -12.4]], .12, 1, .6, [b, b]); q.trait([[-7, -20.6], [-12, -21.4], [-15.8, -17.6]], .12, 1, .6, [b, b]);
  q.membre(-4.6, -9.4, -18.4, -24.4, [[0, .8], [.8, .7], [1, 1.1]], BOIS, 1, .16); q.forme([[-4.4, -13.4], [-6.8, -19.8], [-11.6, -21.6], [-14, -13], [-9, -9.4]], AUBURN, 6, .08, [b, q.ici]); q.trait([[-6, -13], [-8, -18], [-12, -19]], -.12, 1.2, .7);
  q.rends();
}

/** à l'écran */ export interface Paume { x: number; y: number; a: number }
export interface PosePetit { x: number; y: number; tour: number; hoche: number; penche: number; /** la main levée ; null : le bras est baissé */ main: Main | null; geste: number; cligne: number; vent: number }
/** Le petit : des cheveux en bataille, une chemise de nuit trop grande. */
export function petit(q: Toile, o: PosePetit) {
  q.prends(o.x, o.y, o.penche); const lx = o.main ? o.main.x - o.x : 0, ly = o.main ? o.main.y - o.y : 0;
  if (o.main) { const c = Toile.coude(-9, 6, lx, ly, 20, 20, -1), v = sur(-9, 6, c.cx, c.cy); q.membre(c.cx, c.cy, c.mx, c.my, [[-.05, 3.3], [.3, 3.4], [1, 2.4]], PEAU, 3, .02); mainPlate(q, c.mx, c.my, o.geste, 1, .54, 1.5); q.membre(-9, 6, c.cx, c.cy, [[-.2, 5], [.2, 6.4], [.8, 7.4], [1.1, 7.8]], LIN, 5, .04); q.pli([v(.1, -3), v(.5, -1), v(.8, -4)], .1, 1.2); q.trait([v(1.04, -8), v(1.08, 0), v(1.04, 8)], .1, 1); }
  q.forme([[-4, -9], [-4.4, 1], [4.4, 1], [4, -9]], PEAU, 4, -.02);
  const c = q.forme([[-5, -2], [-11, 1], [-15.6, 6], [-16.6, 16], [-16, 40], [16, 40], [16.6, 16], [15.6, 6], [11, 1], [5, -2], [0, 0]], LIN, 11, .05); q.pli([[-10, 4], [-7, 14], [-9, 34]], .09, 1.6); q.pli([[9, 4], [7, 13], [10, 34]], .09, 1.6, -1); q.pli([[-1, 3], [-1.4, 18], [0, 36]], .07, 1.4); q.trait([[-6, -1], [0, 1.4], [6, -1]], .1, 1.2, 1.2, [c, c]); q.trait([[-6.4, .4], [0, 2.8], [6.4, .4]], -.12, 1, 1, [c, c]);
  if (!o.main) { q.membre(-12, 6, -15, 30, [[0, 5.6], [.4, 6.2], [1, 6.6]], LIN, 5, .05); q.pli([[-14, 10], [-12, 20]], .08, 1.2); } q.membre(12, 6, 15, 30, [[0, 5.6], [.4, 6.2], [1, 6.6]], LIN, 5, .05); q.pli([[14, 10], [12, 20]], .08, 1.2, -1);
  // la tête, un peu grosse pour lui
  q.prends(0, -15, o.hoche, o.tour < 0 ? -1 : 1, 1); const T = clamp(Math.abs(o.tour)), n = q.ici + 1; q.forme(entre([[8.4, -4], [9.6, 0], [9.6, 2], [9.4, 4], [9, 6], [8, 8.4], [5, 11], [-3, 10.6], [-9, 4], [-9, -4]], [[8.4, -5], [9.4, -1], [12.2, 2, 1], [10, 3.4], [10.6, 5.4], [9.6, 7], [9.4, 9.4], [6, 11.2], [-2, 10], [-8, 4], [-8, -4]], T), PEAU, 6, .06);
  if (T > .55) { if (o.cligne < .5) { q.tache([[8.6, -1], [6.8, -2.2], [5, -.8], [6.8, .3]], .02, [n, n], OEIL); q.trait([[7.7, -1.7], [7.6, .1]], -.5, 1.4); } q.trait([[8.8, -1.4], [6.8, -2.6], [4.4, -.8]], -.24, 1); q.trait([[10, 6], [8, 6.4]], -.2, .9); }
  const V = o.vent, h = q.forme(entre([[9.8, -1.6], [10.8, -6], [9.4, -9.8], [6.4, -12.8], [3.6, -13.4], [1.6 + V, -16.2, 1], [-1.6, -13.8], [-6.4 + V * .6, -14.2, 1], [-8.6, -10.8], [-10.9, -7.4], [-11.2, -3.4], [-12, 1, 1], [-9.8, 2.8], [-8.6, 6.6, 1], [-5.2, 6.6], [-2.4, 9, 1], [1, 7.4], [4.2, 9, 1], [7, 6.2], [10, 4.8, 1]], [[8, -3], [10.6, -6, 1], [9.4, -9.4], [6.4, -12.6], [3.4, -13.2], [1 + V, -16, 1], [-2, -13.6], [-6.6 + V * .6, -14, 1], [-9, -10.6], [-11.6, -7.2], [-11.6, -3.2], [-12.8, 1, 1], [-10, 2.8], [-9.4, 6.6, 1], [-6, 6], [-4.6, 8.6, 1], [-3, 4.4], [-.6, 1], [2, -2.4], [6, -1.4, 1]], T), AUBURN, 7, .09);
  for (const [a, b, d, e, k] of [[1, -14, 4, -6, -.1], [-2, -11, -5, -3, .1], [-5, -12, -8, -4, -.1], [4, -10, 6, -3, .1], [-1, -8, -1, 4, -.09], [-6, -4, -6, 4, .09]] as const) q.trait([[a, b], [(a + d) / 2 + 1.4, (b + e) / 2], [d, e]], k, 1.2, .6, [h, h]);
  const E = mix(9.4, 1, T); for (const e of T < .5 ? [E, -E] : [E]) { q.forme([[e - 1.6, -1], [e + 1.4, -1.4], [e + 1.8, 1.4], [e + .2, 3.8], [e - 1.4, 2.6]], PEAU, 1.8, .08); }
  q.rends(); q.rends();
}
