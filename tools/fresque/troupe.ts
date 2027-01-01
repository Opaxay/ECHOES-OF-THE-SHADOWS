/** LA TROUPE, VUE DE PRÈS : la mère à sa lampe, le chien sur ses quatre pattes, le salut de l'homme à la cloche. Repère de chacun : ses pieds, x vers l'avant, y vers le bas (figures.ts). */
import { boudin, cloche, medaille, NUQUE, type P, pate, plie, repere, teteChien } from './figures';
import { CRAIE, type Facon, lisse, mix, OCRE, place, type Pt, ROUGE, SUIE, type Toile } from './toile';

const S = SUIE, CHEVEUX = [S[0]!, S[1]!, S[2]!, OCRE[0]!];
/** tourne des points autour de l'origine, puis les pose */
const tourne = (o: Pt, a: number, p: readonly Pt[]) => place(p, { x: o[0], y: o[1], a });
const un = (o: Pt, a: number, x: number, y: number, b?: 1): Pt => { const [X, Y] = tourne(o, a, [[x, y]])[0]!; return [X, Y, b]; };

// ── la mère ──
export interface MereO {
  dir?: 1 | -1; k?: number; jour?: readonly [number, number]; /** radians vers l'avant : son dos, puis sa tête en plus */ buste: number; tete?: number;
  /** la main de devant, celle de derrière, dans son repère ; leur angle */ mains: readonly [Pt, Pt]; a1?: number; a2?: number; /** ce que la main de devant pince : 0..1, du pouce levé au pouce fermé */ pince?: number;
  /** ses genoux plient, px ; sa jupe s'ouvre, px ; ce qui flotte */ plie?: number; ampleur?: number; vent?: number; /** elle baisse les yeux */ bas?: boolean; /** ton en plus, au pixel : ce que la flamme lui fait */ plus?: (x: number, y: number) => number;
}
/** La mère, 86 px : son chignon, son châle rouge à franges, son tablier de craie noué dans le dos, sa longue jupe. */
export function mereDePres(t: Toile, x: number, y: number, o: MereO) {
  const k = o.k ?? 1, { P, f: f0 } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.9, -.35]), f = { ...f0, plus: o.plus }, D = o.plie ?? 0, A = o.ampleur ?? 0, v = o.vent ?? 0, b = o.buste, H: Pt = [-1 - D * .2, -45 + D], r = (X: number, Y: number, q?: 1) => un(H, b, X, Y, q);
  const bras = (m: Pt, a: number, loin: boolean) => {
    const e = r(loin ? 4 : 0, -23), c = plie(e, m, 16, 15.5, 1), g = { ...f, t: loin ? .34 : .68, epais: 2 }; t.trait(P([c, m]), 4.6 * k, 3.2 * k, CRAIE, g);
    const Q = (p: readonly Pt[]) => P(tourne(m, a, p)), z = loin ? 0 : (o.pince ?? 0); t.forme(Q([[-1.5, -2], [2.5, -2.6], [7, -1.6 + z * .8], [7.2, .2 + z * .6], [3.5, 1], [5.5, 3.6 - z * 1.6], [4, 4.6 - z * 1.2], [.5, 2.4], [-1.5, 1.8]]), CRAIE, { ...g, t: loin ? .45 : .8, epais: 1 });
    t.trait(P([e, [mix(e[0], c[0], .5) - .5, mix(e[1], c[1], .5) + .6], [mix(c[0], m[0], .16), mix(c[1], m[1], .16)]]), 7 * k, 5.6 * k, [ROUGE[0]!, ROUGE[1]!, ROUGE[2]!, ROUGE[3]!], { ...g, t: loin ? .25 : .6 }); const w = Math.atan2(m[1] - c[1], m[0] - c[0]); t.ligne(P([un([mix(c[0], m[0], .22), mix(c[1], m[1], .22)], w, 0, -2.4), un([mix(c[0], m[0], .22), mix(c[1], m[1], .22)], w, 0, 2.4)]), CRAIE[loin ? 1 : 3]!, { tenu: true });
  };
  bras(o.mains[1], o.a2 ?? 0, true);
  // le bout du soulier, puis la jupe : l'ourlet touche presque terre
  t.forme(P([[8, -3], [14, -3], [19, -1], [19, 0, 1], [8, 0, 1]]), S, { ...f, t: .5, epais: 1 });
  t.forme(P([r(-6.5, -2), r(6.5, -2), [8.5, -37 + D], [12 + A * .4, -19], [16.5 + A * .7 + v * .3, -1.5, 1], [7, -.4], [-4, -1], [-13, -.2], [-20 - A + v, -1.5, 1], [-15.5 - A * .6, -19], [-10.5, -37 + D]]), OCRE, { ...f, t: .44, sens: 1.5, relief: .4, poil: .5 });
  for (const [a, c, d] of [[-6, -10, -13.5], [-3.5, -5, -6.5]] as const) t.grave(P([[a, -36 + D], [c - A * .3, -18], [d - A * .6 + v * .6, -3]]), { clair: OCRE[3], tenu: true }); t.ligne(P([[-18 - A * .9 + v * .9, -4.5], [-5, -3.6], [6, -3.4], [15 + A * .6 + v * .3, -4.5]]), OCRE[3]!, { tenu: true, use: .36 });
  // le tablier, et son noeud
  t.forme(P([r(-.5, -2), r(6.6, -2), [9, -36 + D], [12.5 + A * .4, -19], [14.5 + A * .5 + v * .3, -9, 1], [7, -7.6], [1.5 - A * .1 + v * .3, -9, 1], [1, -22], [-1, -36 + D]]), CRAIE, { ...f, t: .56, sens: 1.5, epais: 2 }); t.grave(P([[5, -33 + D], [6.5, -20], [7.4 + v * .3, -11]]), { clair: CRAIE[3], tenu: true });
  t.trait(P([r(-8, 0), [-11.5, -33 + D], [-12 + v * .5 - A * .3, -24 + D * .5]]), 1.8, 1.4, CRAIE, { ...f, t: .5, epais: 1 }); t.trait(P([r(-7.5, 0), r(-12, -3.5), r(-12.5, .5), r(-7.5, 1)]), 2.2, 2.2, CRAIE, { ...f, t: .7, epais: 1 });
  // le corsage, puis le châle : il tient aux épaules, sa pointe pend dans le dos
  t.forme(P([r(-7, 0), r(-8, -12), r(-5, -25), r(3, -29), r(8.5, -22), r(9.5, -13), r(7, 0)]), [S[0]!, S[1]!, ROUGE[0]!, ROUGE[1]!], { ...f, t: .5, epais: 3 }); t.ligne(P([r(-7, -1), r(0, .4), r(7, -1)]), CRAIE[2]!, { tenu: true });
  const F: Pt[] = [r(-13.5 + v * .3, -9), un(r(-12, -2), b * .4, -1 + v * .6, 3, 1), r(-5.5, -7), r(1, -13), r(6, -16.5), r(10.6, -17)];
  for (let i = 0; i + 1 < F.length; i++) for (let q = .15; q < 1; q += k > .9 ? .34 : .5) { const X = mix(F[i]![0], F[i + 1]![0], q), Y = mix(F[i]![1], F[i + 1]![1], q); t.ligne(P([[X, Y], [X - .8 + v * .5, Y + 4.4]]), i % 2 ? ROUGE[3]! : OCRE[2]!, { tenu: true }); }
  t.forme(P([r(5, -31), r(-2, -31), r(-9, -25), r(-13, -16), ...F.map(([X, Y, q]) => [X, Y, q] as Pt), r(10.5, -23)]), ROUGE, { ...f, t: .5, relief: .42, sens: .9 + b }); t.grave(P([r(3, -28), r(-4, -22), r(-8, -12), r(-10.5, -5)]), { clair: ROUGE[3], tenu: true }); t.grave(P([r(8, -25), r(4, -20), r(-1, -16)]), { clair: ROUGE[3], tenu: true });
  // la tête
  const T = r(4.5, -38.5), a = b * .35 + (o.tete ?? 0), R = (p: readonly Pt[]) => P(tourne(T, a, p)); t.trait(P([r(1.5, -27), un(T, a, -1, 5)]), 6.5 * k, 5.5 * k, CRAIE, { ...f, t: .4, epais: 2 });
  t.trait(R([[-7, 3], [-10, 7], [-9 + v * .7, 12]]), 1.8, 1, CHEVEUX, { ...f, t: .6, epais: 1 }); t.forme(R([[-10, -13.5], [-6, -11], [-6, -6], [-10, -4], [-14.5, -5.5], [-15, -10.5]]), CHEVEUX, { ...f, t: .6, epais: 2 });
  t.forme(R([[-3, -8], [3, -8.5], [6.8, -5.6], [7.4, -2.4], [10.4, .8], [10, 2, 1], [7.8, 2.6], [8.4, 4.4], [7.4, 6.8], [3.6, 8.6], [-1, 7.6], [-6, 3]]), CRAIE, { ...f, t: .68, epais: 3 });
  t.forme(R([[7.6, -3.6, 1], [6.8, -7.6], [2.6, -11], [-3, -11.2], [-8, -8.4], [-9.6, -2.6], [-7.6, 3.4], [-4, 5.6], [-2.4, 2.4], [-1.4, -1.6], [2.4, -4.4]]), CHEVEUX, { ...f, t: .5, epais: 3 }); t.grave(R([[2, -10], [-3, -7], [-6, -2], [-6, 2]]), { clair: OCRE[0], tenu: true });
  const pt = (X: number, Y: number, c: number) => { const [i, j] = R([[X, Y]])[0]!; t.px(i, j, c, { tenu: true }); }; if (o.bas) { pt(4.2, .6, S[0]!); pt(5.4, .9, S[0]!); pt(4.8, -.4, S[2]!); } else { pt(5, -.8, S[0]!); pt(5, .3, S[0]!); pt(4.8, -2.6, S[2]!); } pt(2.2, 3.4, ROUGE[3]!); pt(3.2, 3.6, ROUGE[3]!); pt(6.6, 5, ROUGE[2]!);
  bras(o.mains[0], o.a1 ?? 0, false);
}

// ── le chien ──
export interface ChienO {
  dir?: 1 | -1; k?: number; jour?: readonly [number, number]; /** garrot, bassin */ W: Pt; B: Pt; /** pattes de devant, de derrière : la proche, la lointaine */ av: readonly [Pt, Pt]; ar: readonly [Pt, Pt]; /** -1 : le poignet vers l'avant ; 1 : le coude à terre */ coude?: number;
  /** sa tête : décalée de sa place quand il est assis, et baissée, radians */ tete: readonly [number, number, number]; oreille?: number; queue: readonly Pt[]; /** 1 : assis, tassé sur sa croupe ; 0 : debout */ assis?: number; plus?: (x: number, y: number) => number;
}
/** Le chien sur ses quatre pattes : tout part du garrot et du bassin, les pieds sont donnés. */
export function chienDebout(t: Toile, x: number, y: number, o: ChienO) {
  const k = o.k ?? 1, { P, f: f0 } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.8, -.6]), f = { ...f0, sens: .2, plus: o.plus }, { W, B } = o, [tx, ty, ta] = o.tete, N: Pt = [NUQUE[0] + tx + 1.5, NUQUE[1] + ty - 1];
  const patte = (c: Pt, avant: boolean, loin: boolean) => {
    const h: Pt = avant ? [W[0] + (loin ? 3 : 0), W[1] + 10] : [B[0] + (loin ? 4 : 1), B[1] + 8], l = avant ? 13 : 14, g2 = { ...f, t: loin ? .22 : .5, epais: 3 }, s = avant ? o.coude ?? -1 : 1, q = plie(h, [c[0], c[1] - 3], l, l, Math.sign(s) || 1), m: Pt = [(h[0] + c[0]) / 2, (h[1] + c[1] - 3) / 2], g: Pt = [mix(m[0], q[0], Math.abs(s)), Math.min(-3, mix(m[1], q[1], Math.abs(s)))];
    t.trait(P([h, g, [c[0], c[1] - 2]]), (avant ? 8 : 10) * k, 4 * k, OCRE, g2); pate(t, P, c, g2);
  };
  patte(o.av[1], true, true); patte(o.ar[1], false, true); t.trait(P(o.queue), 7 * k, 2.4, OCRE, { ...f, t: .42, epais: 3 }); patte(o.ar[0], false, false);
  // assis, son dos descend d'une seule pente, de la nuque à la croupe
  const A = o.assis ?? 0, R = (p: Pt): Pt => [mix((B[0] + W[0]) / 2, p[0], A), mix((B[1] + W[1]) / 2, p[1], A)], dos: Pt[] = [R([B[0] - 11, B[1] - 9]), R([(B[0] + N[0]) / 2 - 8.5, (B[1] + N[1]) / 2 - 3.5]), R([N[0] - 10.5, N[1] + 5]), W, B];
  teteChien(t, P, f, tx, ty, o.oreille ?? 0, [P(boudin(B, mix(10.5, 15, A), [W[0] - 3, W[1] + 2], 12.5)), P(boudin(W, 12, N, 9)), ...(A ? [P(dos)] : [])], ta);
  patte(o.av[0], true, false); t.grave(P([[B[0] - 7, B[1] - 5], [B[0] + 3, B[1] - 5], [B[0] + 8, B[1] + 2], [B[0] + 5, B[1] + 9]]), { clair: OCRE[3], tenu: true });
  // le collier serre le cou, entre le garrot et la nuque
  const L = Math.hypot(N[0] - W[0], N[1] - W[1]) || 1, u: Pt = [(N[0] - W[0]) / L, (N[1] - W[1]) / L], C: Pt = [W[0] + u[0] * L * .62, W[1] + u[1] * L * .62], c = P([[C[0] + u[1] * 10, C[1] - u[0] * 10], [C[0] - u[0] * 2.5, C[1] - u[1] * 2.5], [C[0] - u[1] * 10.5, C[1] + u[0] * 10.5]]); t.trait(c, 4.4 * k, 4 * k, ROUGE, { ...f, t: .7, epais: 2 }); const [mx, my] = P([[C[0] - u[0] * 4 - u[1] * 6, C[1] - u[1] * 4 + u[0] * 6]])[0]!; medaille(t, [mx, my]);
}

/** Son galop : foulée, px à l'échelle 1. Détente, réception devant, tout se ramasse, et les reins repoussent le sol. */
export const GALOP = 72;
export function galop(g: number): Omit<ChienO, 'dir' | 'k' | 'jour'> {
  const q = (v: number) => ((v % 1) + 1) % 1, T = Math.PI * 2, e = Math.cos(q(g) * T), haut = 3.2 * Math.max(0, Math.cos(q(g) * T)) - 1.6 * Math.max(0, Math.cos((q(g) - .3) * T));
  /** un pied : posé de `a` à `a + D`, il recule avec le sol depuis `x0` ; le reste du temps il revient, haut de `z` */
  const pied = (a: number, D: number, x0: number, z: number, traine: number): Pt => { const s = q(g - a); if (s < D) return [x0 - s * GALOP, 0]; const r = (s - D) / (1 - D), x1 = x0 - D * GALOP; return [mix(x1, x0, lisse(.06, 1, r)) - traine * Math.sin(Math.PI * Math.min(1, r * 1.7)) * (1 - r), -z * Math.sin(Math.PI * r) ** .8]; };
  const W: Pt = [25 + 3.5 * e, -35 - haut - 1.5 * Math.sin(q(g) * T)], B: Pt = [-12 - 4.5 * e, -36 - haut + 2.5 * Math.sin(q(g) * T)];
  return { W, B, av: [pied(.13, .32, 46, 13, 2), pied(.05, .32, 48, 13, 2)], ar: [pied(.60, .33, 2, 11, 12), pied(.53, .33, 5, 11, 12)], tete: [14 + 2 * e, 14 - haut * .7 - 1.6 * Math.sin(q(g) * T + .6), .16 - .1 * Math.sin(q(g) * T + .4)], oreille: .75 + .2 * Math.cos(q(g) * T + 1), queue: [[B[0] - 6, B[1] - 3], [B[0] - 18, B[1] - 7 + 2 * e], [B[0] - 30, B[1] - 8 + 4 * Math.sin(q(g) * T)], [B[0] - 41, B[1] - 10 + 7 * Math.sin(q(g) * T - .9)]] };
}

// ── l'homme à la cloche ──
const PEAU = [S[1]!, S[2]!, S[3]!, CRAIE[0]!, CRAIE[1]!], CAPE = [S[0]!, S[1]!, S[2]!, ROUGE[0]!, ROUGE[1]!];
/** ses mains, trop longues ; `P` : du côté où il est tourné */
const main = (t: Toile, P: P, m: Pt, a: number, k: number, f: Facon) => t.forme(P(place([[-2, -3.5], [5, -4], [7, -2], [13, -3.5], [13, -1.5], [8, 0], [13.5, 0], [13.5, 2], [8, 2.2], [12, 4], [11, 5.8], [5, 4.5], [3, 8], [1, 7], [-2, 3.5]], { x: m[0], y: m[1], a, k })), PEAU, { ...f, epais: 2 });
/** L'homme à la cloche salue, 92 px. `s` 0..1 : de debout à plié ; `bat` : ce que sa tête de bronze balance, radians ; `souffle` -1..1. */
export function geantSalue(t: Toile, x: number, y: number, s: number, o: { dir?: 1 | -1; k?: number; jour?: readonly [number, number]; bat?: number; souffle?: number; /** où en est sa main qui s'ouvre, 0..1 */ main?: number } = {}) {
  const k = o.k ?? 1, { P, f } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.7, -.5]), h = o.souffle ?? 0, O = o.main ?? s, a = mix(.06, 1.02, s), B: Pt = [-3 - 7 * s, -41 + 1.5 * s], e = (X: number, Y: number, b?: 1) => un(B, a, X, Y - h * .6, b), E = e(7, -26), r = (X: number, Y: number, b?: 1) => un(E, a * .8, X, Y, b);
  for (const [c, loin] of [[[5, 0], true], [[-5, 0], false]] as const) { const q: Pt = [B[0] + 1, B[1] + 4], g = plie(q, [c[0], c[1] - 4], 20, 19, -1); t.trait(P([q, g, [c[0] - 1, c[1] - 3]]), 9 * k, 5 * k, PEAU, { ...f, t: loin ? .3 : .6, epais: 3 }); t.forme(P([[c[0] - 4, -5], [c[0] + 3, -5], [c[0] + 10, -2], [c[0] + 10, 0, 1], [c[0] - 4, 0, 1]]), PEAU, { ...f, t: loin ? .25 : .6, epais: 2 }); }
  // un bras s'ouvre vers nous, paume offerte ; l'autre se plie sur le ventre : son coude passe devant tant que le bras est encore tendu
  const loin: Pt = [mix(E[0] + 8, E[0] + 24, O), mix(E[1] + 38, E[1] + 27, O)], pres: Pt = [mix(E[0] + 1, B[0] + 13, O), mix(E[1] + 39, B[1] - 8, O)], bras = (m: Pt, l: boolean) => { const q = un(E, a, l ? 4 : -2, 3), u = l ? 1 : 1 - 2 * lisse(0, .2, O), w = plie(q, m, 20, 20, Math.sign(u) || 1), c: Pt = [mix((q[0] + m[0]) / 2, w[0], Math.abs(u)), mix((q[1] + m[1]) / 2, w[1], Math.abs(u))]; t.trait(P([q, c, m]), 7 * k, 4.4 * k, PEAU, { ...f, t: l ? .34 : .66, epais: 2 }); main(t, P, m, l ? mix(1.35, .35, O) : mix(1.3, -.1, O), .82, { ...f, t: l ? .5 : .62 }); };
  bras(loin, true);
  const v = 2.2 * (o.bat ?? 0) * 6; t.forme(P([r(-2, -5), r(8, 0), [E[0] + mix(7, 3, s), E[1] + mix(14, 17, s)], [B[0] + 11, B[1] + 2], [B[0] + 12, B[1] + 17], [B[0] + 4, B[1] + 21], [B[0] - 2 + v * .3, B[1] + 28, 1], [B[0] - 8 + v * .5, B[1] + 22], [B[0] - 16 - 5 * s + v, B[1] + 31, 1], [B[0] - 15 - 5 * s, B[1] + 8], e(-15, -4), e(-9, -19)]), CAPE, { ...f, t: .5, relief: .45, sens: 1.4 - a * .5 });
  t.grave(P([e(-3, -19), e(-9, -2), [B[0] - 9 - 2 * s + v * .5, B[1] + 20]]), { clair: ROUGE[2], tenu: true }); t.grave(P([e(3, -15), e(0, 1), [B[0] + 1, B[1] + 19]]), { clair: ROUGE[2], tenu: true }); bras(pres, false);
  const C = un(E, a * .8, 9, 1); cloche(t, ...(P([C])[0]!.slice(0, 2) as [number, number]), (.13 + a * .92 + (o.bat ?? 0)) * (o.dir ?? 1), .92 * k, f.jour);
}

/** Sa balle, de cuir recousu : rouge, sa bande claire, une pièce plus sombre. (x, y) : là où elle touche le sol ; `a` : ce qu'elle a roulé, radians. */
export function balle(t: Toile, x: number, y: number, a: number, r: number) {
  const O: Pt = [x, y - r], f = { tenu: true, ancre: [x, y] as const, jour: [.7, -.7] as const, epais: 3 }, c = Math.cos(a), s = Math.sin(a); t.forme(Array.from({ length: 14 }, (_, k) => [O[0] + Math.cos(k / 7 * Math.PI) * r, O[1] + Math.sin(k / 7 * Math.PI) * r] as Pt), ROUGE, { ...f, t: .62, relief: .4, poil: .2 });
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const X = Math.floor(O[0]) + i, Y = Math.floor(O[1]) + j, u = X + .5 - O[0], v = Y + .5 - O[1]; if (u * u + v * v > (r - 1.1) ** 2) continue; const q = -u * s + v * c + 1, w = u * c + v * s, jour = u * .7 - v * .7; if (Math.abs(q) < 1.7) t.px(X, Y, CRAIE[jour > -1 ? 3 : 1]!, { tenu: true }); else if (Math.abs(q) < 2.7 && Math.round(w) % 2 === 0) t.px(X, Y, ROUGE[0]!, { tenu: true }); else if (q > 2.7 && w < 0) t.px(X, Y, ROUGE[1]!, { tenu: true }); }
}
