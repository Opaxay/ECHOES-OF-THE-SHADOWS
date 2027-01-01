/** LA TROUPE, VUE DE PRÈS : la mère à sa lampe, le chien sur ses quatre pattes, le salut de l'homme à la cloche. Repère de chacun : ses pieds, x vers l'avant, y vers le bas (figures.ts). */
import { boudin, cloche, medaille, NUQUE, type Oreilles, type P, pate, plie, repere, teteChien, touche } from './figures';
import { CRAIE, type Facon, lisse, mix, OCRE, place, type Pt, ROUGE, SUIE, type Toile } from './toile';

const S = SUIE, CHEVEUX = [S[0]!, S[1]!, S[2]!, OCRE[0]!];
/** tourne des points autour de l'origine, puis les pose */
const tourne = (o: Pt, a: number, p: readonly Pt[]) => place(p, { x: o[0], y: o[1], a });
const un = (o: Pt, a: number, x: number, y: number, b?: 1): Pt => { const [X, Y] = tourne(o, a, [[x, y]])[0]!; return [X, Y, b]; };

// ── la mère ──
export interface MereO {
  dir?: 1 | -1; k?: number; jour?: readonly [number, number]; /** radians vers l'avant : son dos, puis sa tête en plus */ buste: number; tete?: number;
  /** la main de devant, celle de derrière, dans son repère ; leur angle */ mains: readonly [Pt, Pt]; a1?: number; a2?: number; /** ce que la main de devant pince : 0..1, du pouce levé au pouce fermé */ pince?: number;
  /** ses genoux plient, px ; sa jupe s'ouvre, px */ plie?: number; ampleur?: number; /** ce que prend, en retard, le bas de sa jupe, px ; puis les franges de son châle, une à une ; puis la mèche de sa nuque */ vent?: number; franges?: (k: number) => number; meche?: number;
  /** ses paupières : 0 ouvertes, 1 baissées */ yeux?: number; /** elle respire, -1..1 */ souffle?: number; /** ton en plus, au pixel : ce que la flamme lui fait */ plus?: (x: number, y: number) => number;
}
/** La mère, 86 px : son chignon, son châle rouge à franges, son tablier de craie noué dans le dos, sa longue jupe. */
export function mereDePres(t: Toile, x: number, y: number, o: MereO) {
  const k = o.k ?? 1, { P, f: f0, tient, pend } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.9, -.35]), f = { ...f0, plus: o.plus }, D = o.plie ?? 0, A = o.ampleur ?? 0, v = o.vent ?? 0, b = o.buste, h = o.souffle ?? 0, fr = o.franges ?? (() => 0), H: Pt = [-1 - D * .2, -45 + D];
  /** un point de son buste : plus il est haut, plus le souffle le porte */ const r = (X: number, Y: number, q?: 1) => un(H, b, X - h * .25 * Math.min(1, -Y / 16), Y - h * .55 * Math.max(0, Math.min(1, -Y / 24)), q), buste = tient(H, b), jupe = pend(H, b, B => v * .55 * B / 44);
  const bras = (m: Pt, a: number, loin: boolean) => {
    const e = r(loin ? 4 : 0, -23), c = plie(e, m, 16, 15.5, 1), g = { ...f, t: loin ? .34 : .68, epais: 2 }; t.trait(P([c, m]), 4.6 * k, 3.2 * k, CRAIE, g);
    const Q = (p: readonly Pt[]) => P(tourne(m, a, p)), z = loin ? 0 : (o.pince ?? 0); t.forme(Q([[-1.5, -2], [2.5, -2.6], [7, -1.6 + z * .8], [7.2, .2 + z * .6], [3.5, 1], [5.5, 3.6 - z * 1.6], [4, 4.6 - z * 1.2], [.5, 2.4], [-1.5, 1.8]]), CRAIE, { ...g, ...tient(m, a), t: loin ? .45 : .8, epais: 1 });
    t.trait(P([e, [mix(e[0], c[0], .5) - .5, mix(e[1], c[1], .5) + .6], [mix(c[0], m[0], .16), mix(c[1], m[1], .16)]]), 7 * k, 5.6 * k, ROUGE, { ...g, t: loin ? .25 : .6 }); const w = Math.atan2(m[1] - c[1], m[0] - c[0]), M: Pt = [mix(c[0], m[0], .22), mix(c[1], m[1], .22)]; t.ligne(P([un(M, w, 0, -2.4), un(M, w, 0, 2.4)]), CRAIE[loin ? 1 : 3]!, { tenu: true });
  };
  bras(o.mains[1], o.a2 ?? 0, true);
  // le bout du soulier, puis la jupe : l'ourlet touche presque terre, et ce qui le pousse passe d'un pli à l'autre
  t.forme(P([[8, -3], [14, -3], [19, -1], [19, 0, 1], [8, 0, 1]]), S, { ...f, t: .5, epais: 1 });
  t.forme(P([r(-6.5, -2), r(6.5, -2), [8.5, -37 + D], [12 + A * .4 + v * .1, -19], [16.5 + A * .7 + v * .3, -1.5, 1], [7 + v * .4, -.4], [-4 + v * .6, -1], [-13 + v * .8, -.2], [-20 - A + v, -1.5, 1], [-15.5 - A * .6 + v * .35, -19], [-10.5, -37 + D]]), OCRE, { ...f, t: .44, sens: 1.5, relief: .4, poil: .5, local: jupe });
  for (const [a, c, d] of [[-6, -10, -13.5], [-3.5, -5, -6.5]] as const) t.grave(P([[a, -36 + D], [c - A * .3 + v * .25, -18], [d - A * .6 + v * .7, -3]]), { clair: OCRE[3], tenu: true }); t.ligne(P([[-18 - A * .9 + v * .9, -4.5], [-5 + v * .6, -3.6], [6 + v * .4, -3.4], [15 + A * .6 + v * .3, -4.5]]), OCRE[3]!, { tenu: true, use: .36 });
  // le tablier, et son noeud
  t.forme(P([r(-.5, -2), r(6.6, -2), [9, -36 + D], [12.5 + A * .4 + v * .1, -19], [14.5 + A * .5 + v * .3, -9, 1], [7 + v * .35, -7.6], [1.5 - A * .1 + v * .45, -9, 1], [1 + v * .15, -22], [-1, -36 + D]]), CRAIE, { ...f, t: .56, sens: 1.5, epais: 2, local: jupe }); t.grave(P([[5, -33 + D], [6.5 + v * .12, -20], [7.4 + v * .35, -11]]), { clair: CRAIE[3], tenu: true });
  t.trait(P([r(-8, 0), [-11.5 + v * .1, -33 + D], [-12 + v * .6 - A * .3, -24 + D * .5]]), 1.8, 1.4, CRAIE, { ...f, t: .5, epais: 1 }); t.trait(P([r(-7.5, 0), r(-12, -3.5 - v * .1), r(-12.5, .5), r(-7.5, 1)]), 2.2, 2.2, CRAIE, { ...f, t: .7, epais: 1 });
  // le corsage, puis le châle : il tient aux épaules, sa pointe pend dans le dos
  t.forme(P([r(-7, 0), r(-8, -12), r(-5, -25), r(3, -29), r(8.5, -22), r(9.5, -13), r(7, 0)]), [S[0]!, S[1]!, ROUGE[0]!, ROUGE[1]!], { ...f, ...buste, t: .5, epais: 3 }); t.ligne(P([r(-7, -1), r(0, .4), r(7, -1)]), CRAIE[2]!, { tenu: true });
  const F: Pt[] = [r(-13.5, -9), un(r(-12, -2), b * .4, -1, 3, 1), r(-5.5, -7), r(1, -13), r(6, -16.5), r(10.6, -17)].map(([X, Y, q], i) => [X + fr(i / 5) * [.5, .7, .35, .2, .1, 0][i]!, Y, q] as Pt);
  for (let i = 0; i + 1 < F.length; i++) for (let q = .15; q < 1; q += k > .9 ? .34 : .5) { const X = mix(F[i]![0], F[i + 1]![0], q), Y = mix(F[i]![1], F[i + 1]![1], q), w = fr((i + q) / 5); t.ligne(P([[X, Y], [X - .8 + w * .8, Y + 4.4 - Math.abs(w) * .12]]), i % 2 ? ROUGE[3]! : OCRE[2]!, { tenu: true }); }
  t.forme(P([r(5, -31), r(-2, -31), r(-9, -25), r(-13, -16), ...F, r(10.5, -23)]), ROUGE, { ...f, ...buste, t: .5, relief: .42, sens: .9 }); t.grave(P([r(3, -28), r(-4, -22), r(-8, -12), r(-10.5, -5)]), { clair: ROUGE[3], tenu: true }); t.grave(P([r(8, -25), r(4, -20), r(-1, -16)]), { clair: ROUGE[3], tenu: true });
  // la tête
  const T = r(4.5, -38.5), a = b * .35 + (o.tete ?? 0), R = (p: readonly Pt[]) => P(tourne(T, a, p)), G = { ...f, ...tient(T, a) }, m = o.meche ?? 0; t.trait(P([r(1.5, -27), un(T, a, -1, 5)]), 6.5 * k, 5.5 * k, CRAIE, { ...f, t: .4, epais: 2 });
  t.trait(R([[-7, 3], [-10 + m * .3, 7], [-9 + m, 12]]), 1.8, 1, CHEVEUX, { ...f, t: .6, epais: 1 }); t.forme(R([[-10, -13.5], [-6, -11], [-6, -6], [-10, -4], [-14.5, -5.5], [-15, -10.5]]), CHEVEUX, { ...G, t: .6, epais: 2 });
  t.forme(R([[-3, -8], [3, -8.5], [6.8, -5.6], [7.4, -2.4], [10.4, .8], [10, 2, 1], [7.8, 2.6], [8.4, 4.4], [7.4, 6.8], [3.6, 8.6], [-1, 7.6], [-6, 3]]), CRAIE, { ...G, t: .68, epais: 3 });
  t.forme(R([[7.6, -3.6, 1], [6.8, -7.6], [2.6, -11], [-3, -11.2], [-8, -8.4], [-9.6, -2.6], [-7.6, 3.4], [-4, 5.6], [-2.4, 2.4], [-1.4, -1.6], [2.4, -4.4]]), CHEVEUX, { ...G, t: .5, epais: 3 }); t.grave(R([[2, -10], [-3, -7], [-6, -2], [-6, 2]]), { clair: OCRE[0], tenu: true });
  const d = o.dir ?? 1, yeux = o.yeux ?? 0, L = (X: number, Y: number, q: readonly (readonly [number, number, number])[]) => touche(t, place(R([[X, Y]]), { x: -.5, y: -.5 })[0]!, q);
  L(4.9, -.3, yeux < .34 ? [[0, 0, S[0]!], [0, 1, S[0]!], [0, -2, S[2]!]] : yeux < .67 ? [[0, 1, S[0]!], [0, 0, S[1]!], [0, -2, S[2]!]] : [[0, 1, S[0]!], [-d, 1, S[0]!], [0, -1, S[2]!]]); L(2.6, 3.5, [[0, 0, ROUGE[3]!], [d, 0, ROUGE[3]!]]); L(6.6, 5, [[0, 0, ROUGE[2]!]]);
  bras(o.mains[0], o.a1 ?? 0, false);
}

// ── le chien ──
export interface ChienO {
  dir?: 1 | -1; k?: number; jour?: readonly [number, number]; /** garrot, bassin */ W: Pt; B: Pt; /** pattes de devant, de derrière : la proche, la lointaine */ av: readonly [Pt, Pt]; ar: readonly [Pt, Pt]; /** -1 : le poignet vers l'avant ; 1 : le coude à terre */ coude?: number;
  /** sa tête : décalée de sa place quand il est assis, et baissée, radians */ tete: readonly [number, number, number]; oreilles?: Oreilles; queue: readonly Pt[]; /** 1 : assis, tassé sur sa croupe ; 0 : debout */ assis?: number; /** ce qu'il garde encore de `chienAssis`, d'où il part : 1, c'est lui trait pour trait */ garde?: number; plus?: (x: number, y: number) => number;
}
/** Le chien sur ses quatre pattes : tout part du garrot et du bassin, les pieds sont donnés. */
/** sa patte du fond, quand il est assis, est peinte avec son corps ; elle y rentre par le haut, et celle qui la remplace est déjà dessous */
const JAMBE: readonly (readonly [Pt, Pt, 1?])[] = [[[28, -12], [28, -20.5]], [[28, 0], [30, -19.8], 1], [[40, 0], [32, -19], 1], [[40, -3], [32.5, -19.3]], [[34, -8], [33.5, -20.3]], [[34, -20], [35, -22]]];
export function chienDebout(t: Toile, x: number, y: number, o: ChienO) {
  const k = o.k ?? 1, { P, f: f0, tient } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.8, -.6]), f = { ...f0, sens: 1.1, plus: o.plus }, { W, B } = o, R = o.garde ?? 0, [tx, ty, ta] = o.tete, N: Pt = [NUQUE[0] + tx + 1.5, NUQUE[1] + ty - 1];
  const patte = (c: Pt, avant: boolean, loin: boolean) => {
    const Q = avant && !loin ? R : 0, h: Pt = avant ? [W[0] + (loin ? 3 : 4 * Q), W[1] + 10 - Q] : [B[0] + (loin ? 4 : 1), B[1] + 8], l = avant ? 13 - Q : 14, g2 = { ...f, t: loin ? .22 : .5 + .06 * Q, epais: 3 }, s = avant ? mix(o.coude ?? -1, -1, Q) : 1, q = plie(h, [c[0], c[1] - 3], l, l, Math.sign(s) || 1), m: Pt = [(h[0] + c[0]) / 2, (h[1] + c[1] - 3) / 2], g: Pt = [mix(m[0], q[0], Math.abs(s)), Math.min(-3, mix(m[1], q[1], Math.abs(s)))];
    t.trait(P([h, g, [c[0], c[1] - 2]]), (avant ? 8 : 10) * k, (4 + Q) * k, OCRE, g2); pate(t, P, c, { ...g2, ...tient(c) });
  };
  patte(o.av[1], true, true); patte(o.ar[1], false, true); t.trait(P(o.queue), mix(7, 8, o.assis ?? 0) * k, 2.4, OCRE, { ...f, ventre: 2 * (o.assis ?? 0), t: .42, epais: 3 }); patte(o.ar[0], false, false);
  // assis, c'est le corps de chienAssis : chaque point suit ce dont il est le plus près, puis rentre sous les reins et l'encolure à mesure qu'il se lève
  const A = o.assis ?? 0, d = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]], suit = ([X, Y, c]: Pt): Pt => { const L: [number, Pt][] = [[0, [0, 0]], [-17, d(B, [4, -17])], [-34, d(W, [25, -34])], [-57, d(N, [24.5, -57])], [-99, d(N, [24.5, -57])]]; let i = 0; while (Y < L[i + 1]![0]) i++; const [y0, p] = L[i]!, [y1, q] = L[i + 1]!, u = (Y - y0) / (y1 - y0), s: Pt = [X + mix(p[0], q[0], u), Y + mix(p[1], q[1], u)], v = Math.max(0, Math.min(1, (-Y - 17) / 30)), g: Pt = [mix((B[0] + W[0]) / 2, N[0], v), mix((B[1] + W[1]) / 2, N[1], v)]; return [mix(g[0], s[0], A), mix(g[1], s[1], A), c]; };
  const dosA = Math.atan2(W[1] - B[1], W[0] - B[0]), couA = Math.atan2(N[1] - W[1], N[0] - W[0]) + .9, /* assis, tout son corps tient à ses pieds, comme chienAssis ; debout, à ses reins et à son garrot */ tiens = (p: Pt, a: number) => tient([p[0] * (1 - A) + tx * .5 * R, p[1] * (1 - A)], (a - .9) * (1 - A) + tx * .012 * R), tronc = tiens(B, dosA), col = tiens(W, couA);
  teteChien(t, P, f, tx, ty, o.oreilles ?? [0, 0], [P(boudin(B, mix(10.5, 9, A), [W[0] - 3, W[1] + 2], mix(12.5, 11, A))), P(boudin(W, mix(12, 11, A), N, 9)), ...(A ? [P(([[17, -63], [14, -52], [5, -40], [-5, -25], [-11, -10], [-7, 0, 1], [23, 0, 1], [25, -4], [18, -9], [20, -18], [26, -22], ...(R ? JAMBE.map(([a, b, c]): Pt => [mix(b[0], a[0], R), mix(b[1], a[1], R), c]) : [[32, -19], [35, -22]] as Pt[]), [38, -33], [37, -46], [36, -50]] as Pt[]).map(suit))] : [])], ta, [tronc, col, tronc]);
  patte(o.av[0], true, false); const cuisse = [[[-3, -18], [6, -22], [14, -17], [17, -8], [13, -2]], [[B[0] - 7, B[1] - 5], [B[0] + 3, B[1] - 5], [B[0] + 8, B[1] + 2], [B[0] + 5, B[1] + 9], [B[0] + 5, B[1] + 9]]] as Pt[][]; t.grave(P(cuisse[0]!.map((p, i): Pt => { const q = cuisse[1]![i]!; return [mix(q[0], p[0], A), mix(q[1], p[1], A)]; })), { clair: OCRE[3], tenu: true });
  if (A > .1) { t.grave(P([[22, -40], [mix(22, 27, A), mix(-40, -31, A)], [mix(22, 28, A), mix(-40, -22, A)]].map(p => suit(p as unknown as Pt))), { clair: OCRE[3], tenu: true }); if (k > .8) for (const i of [0, 1, 2]) t.grave(P([suit([8 + i * 5, -33 + i * 2]), suit([8 + i * 5 + 2 * A, -33 + i * 2 + 5 * A])]), { tenu: true }); }
  // le collier serre le cou, entre le garrot et la nuque
  const L = Math.hypot(N[0] - W[0], N[1] - W[1]) || 1, u: Pt = [(N[0] - W[0]) / L, (N[1] - W[1]) / L], C: Pt = [W[0] + u[0] * L * .62, W[1] + u[1] * L * .62], q = [[C[0] + u[1] * 10, C[1] - u[0] * 10], [C[0] - u[0] * 2.5, C[1] - u[1] * 2.5], [C[0] - u[1] * 10.5, C[1] + u[0] * 10.5]] as Pt[], c = P(([[14, -52], [26, -46.2], [37, -49]] as Pt[]).map(suit).map((p, i): Pt => [mix(q[i]![0], p[0], A), mix(q[i]![1], p[1], A)])); t.trait(c, 4.4 * k, 4 * k, ROUGE, { ...f, t: .7, epais: 2 }); const M: Pt = [C[0] - u[0] * 4 - u[1] * 6, C[1] - u[1] * 4 + u[0] * 6], S0 = suit([31, -43]); medaille(t, P([[mix(M[0], S0[0], A), mix(M[1], S0[1], A)]])[0]!);
}

/** Son galop : foulée, px à l'échelle 1. Détente, réception devant, tout se ramasse, et les reins repoussent le sol. */
export const GALOP = 72;
export function galop(g: number): Omit<ChienO, 'dir' | 'k' | 'jour'> {
  const q = (v: number) => ((v % 1) + 1) % 1, T = Math.PI * 2, e = Math.cos(q(g) * T), haut = 3.2 * Math.max(0, Math.cos(q(g) * T)) - 1.6 * Math.max(0, Math.cos((q(g) - .3) * T));
  /** un pied : posé de `a` à `a + D`, il recule avec le sol depuis `x0` ; le reste du temps il revient, haut de `z` */
  const pied = (a: number, D: number, x0: number, z: number, traine: number): Pt => { const s = q(g - a); if (s < D) return [x0 - s * GALOP, 0]; const r = (s - D) / (1 - D), x1 = x0 - D * GALOP; return [mix(x1, x0, lisse(.06, 1, r)) - traine * Math.sin(Math.PI * Math.min(1, r * 1.7)) * (1 - r), -z * Math.sin(Math.PI * r) ** .8]; };
  const W: Pt = [25 + 3.5 * e, -35 - haut - 1.5 * Math.sin(q(g) * T)], B: Pt = [-12 - 4.5 * e, -36 - haut + 2.5 * Math.sin(q(g) * T)];
  return { W, B, av: [pied(.13, .32, 46, 13, 2), pied(.05, .32, 48, 13, 2)], ar: [pied(.60, .33, 2, 11, 12), pied(.53, .33, 5, 11, 12)], tete: [14 + 2 * e, 14 - haut * .7 - 1.6 * Math.sin(q(g) * T + .6), .16 - .1 * Math.sin(q(g) * T + .4)], oreilles: [.75 + .25 * Math.cos(q(g) * T + 1), .75 + .25 * Math.cos(q(g) * T + .5)], queue: [[B[0] - 6, B[1] - 3], [B[0] - 18, B[1] - 7 + 2 * e], [B[0] - 30, B[1] - 8 + 4 * Math.sin(q(g) * T)], [B[0] - 41, B[1] - 10 + 7 * Math.sin(q(g) * T - .9)]] };
}

// ── l'homme à la cloche ──
const PEAU = [S[1]!, S[2]!, S[3]!, CRAIE[0]!, CRAIE[1]!], CAPE = [S[0]!, S[1]!, S[2]!, ROUGE[0]!, ROUGE[1]!];
/** L'homme à la cloche salue, 92 px. `s` 0..1 : de debout à plié ; `bat` : ce que sa tête de bronze balance, radians ; `souffle` -1..1 ; `loques` : ce que prend le bas de sa cape, de devant (0) à derrière (1), px. */
export function geantSalue(t: Toile, x: number, y: number, s: number, o: { dir?: 1 | -1; k?: number; jour?: readonly [number, number]; bat?: number; souffle?: number; loques?: (k: number) => number; /** où en est sa main qui s'ouvre, 0..1 */ main?: number; /** ses genoux cèdent, px */ plie?: number } = {}) {
  const k = o.k ?? 1, d = o.dir ?? 1, { P, f, tient, pend } = repere(x, y, k, d, o.jour ?? [.7, -.5]), h = o.souffle ?? 0, O = o.main ?? s, q0 = Math.max(0, Math.min(1, O)), a = mix(.06, 1.02, s), B: Pt = [-3 - 7 * s, -41 + 1.5 * s + (o.plie ?? 0)], e = (X: number, Y: number, b?: 1) => un(B, a, X - h * .3, Y - h * .9, b), E = e(7, -26), r = (X: number, Y: number, b?: 1) => un(E, a * .8, X, Y, b), v = o.loques ?? (() => 0);
  for (const [c, loin] of [[[5, 0], true], [[-5, 0], false]] as const) { const q: Pt = [B[0] + 1, B[1] + 4], g = plie(q, [c[0], c[1] - 4], 20, 19, -1); t.trait(P([q, g, [c[0] - 1, c[1] - 3]]), 9 * k, 5 * k, PEAU, { ...f, t: loin ? .3 : .6, epais: 3 }); t.forme(P([[c[0] - 4, -5], [c[0] + 3, -5], [c[0] + 10, -2], [c[0] + 10, 0, 1], [c[0] - 4, 0, 1]]), PEAU, { ...f, t: loin ? .25 : .6, epais: 2 }); }
  // un bras s'ouvre vers nous, paume offerte ; l'autre se plie sur le ventre : son coude passe devant tant que le bras est encore tendu
  const loin: Pt = [mix(E[0] + 8, E[0] + 24, O), mix(E[1] + 38, E[1] + 27, O) - h * .3], pres: Pt = [mix(E[0] + 1, B[0] + 13, O), mix(E[1] + 39, B[1] - 8, O) - h * .3], bras = (m: Pt, l: boolean) => {
    const q = un(E, a, l ? 4 : -2, 3), u = l ? 1 : 1 - 2 * lisse(0, .2, q0), w = plie(q, m, 20, 20, Math.sign(u) || 1), c: Pt = [mix((q[0] + m[0]) / 2, w[0], Math.abs(u)), mix((q[1] + m[1]) / 2, w[1], Math.abs(u))]; t.trait(P([q, c, m]), 7 * k, 4.4 * k, PEAU, { ...f, t: l ? .34 : .66, epais: 2 });
    const ma = l ? mix(1.35, .35, O) : mix(1.3, -.1, O); t.forme(P(place([[-2, -3.5], [5, -4], [7, -2], [13, -3.5], [13, -1.5], [8, 0], [13.5, 0], [13.5, 2], [8, 2.2], [12, 4], [11, 5.8], [5, 4.5], [3, 8], [1, 7], [-2, 3.5]], { x: m[0], y: m[1], a: ma, k: .82 })), PEAU, { ...f, ...tient(m, ma), t: l ? .5 : .62, epais: 2 });
  };
  bras(loin, true);
  t.forme(P([r(-2, -5), r(8, 0), [E[0] + mix(7, 3, s), E[1] + mix(14, 17, s)], [B[0] + 11, B[1] + 2], [B[0] + 12 + v(0) * .3, B[1] + 17], [B[0] + 4 + v(.25) * .5, B[1] + 21], [B[0] - 2 + v(.4) * .8, B[1] + 28, 1], [B[0] - 8 + v(.6) * .8, B[1] + 22], [B[0] - 16 - 5 * s + v(1) * 1.2, B[1] + 31 - Math.abs(v(1)) * .25, 1], [B[0] - 15 - 5 * s + v(.7) * .3, B[1] + 8], e(-15, -4), e(-9, -19)]), CAPE, { ...f, t: .5, relief: .45, sens: 1.4 - .03, local: pend(B, a * .85, q => v(.5) * .7 * q / 24) });
  t.grave(P([e(-3, -19), e(-9, -2), [B[0] - 9 - 2 * s + v(.7) * .6, B[1] + 20]]), { clair: ROUGE[2], tenu: true }); t.grave(P([e(3, -15), e(0, 1), [B[0] + 1 + v(.3) * .5, B[1] + 19]]), { clair: ROUGE[2], tenu: true }); bras(pres, false);
  const C = un(E, a * .8, 9, 1); cloche(t, ...(P([C])[0]!.slice(0, 2) as [number, number]), (.13 + a * .92 + (o.bat ?? 0)) * d, .92 * k, f.jour);
}

/** Sa balle, de cuir recousu : rouge, sa bande claire, une pièce plus sombre. (x, y) : là où elle touche le sol ; `a` : ce qu'elle a roulé, radians. */
export function balle(t: Toile, x: number, y: number, a: number, r: number) {
  x = Math.round(x); y = Math.round(y); const O: Pt = [x, y - r], f = { tenu: true, suit: true, rot: a, ancre: [x, y - r] as const, jour: [.7, -.7] as const, epais: 3 }, c = Math.cos(a), s = Math.sin(a); t.forme(Array.from({ length: 14 }, (_, k) => [O[0] + Math.cos(k / 7 * Math.PI) * r, O[1] + Math.sin(k / 7 * Math.PI) * r] as Pt), ROUGE, { ...f, t: .62, relief: .4, poil: .2 });
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const X = Math.floor(O[0]) + i, Y = Math.floor(O[1]) + j, u = X + .5 - O[0], v = Y + .5 - O[1]; if (u * u + v * v > (r - 1.1) ** 2) continue; const q = -u * s + v * c + 1, w = u * c + v * s, jour = u * .7 - v * .7; if (Math.abs(q) < 1.7) t.px(X, Y, CRAIE[jour > -1 ? 3 : 1]!, { tenu: true }); else if (Math.abs(q) < 2.7 && Math.round(w) % 2 === 0) t.px(X, Y, ROUGE[0]!, { tenu: true }); else if (q > 2.7 && w < 0) t.px(X, Y, ROUGE[1]!, { tenu: true }); }
}
