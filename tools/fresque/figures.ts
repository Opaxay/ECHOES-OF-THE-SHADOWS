/** CEUX QU'ON A PEINTS : le chien, l'enfant, la mère, le héros, le corbeau, l'homme à la cloche. Repère de chacun : ses pieds, x vers l'avant, y vers le bas. */
import { CRAIE, type Facon, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile, VERT } from './toile';

const S = SUIE;
/** deux segments : épaule ou hanche, coude ou genou, bout ; `s` : de quel côté plie le coude */
export function plie(a: Pt, c: Pt, l1: number, l2: number, s: number): Pt { const dx = c[0] - a[0], dy = c[1] - a[1], d = Math.min(l1 + l2 - .01, Math.max(Math.abs(l1 - l2) + .01, Math.hypot(dx, dy))), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), L = Math.hypot(dx, dy) || 1; return [a[0] + dx / L * k - dy / L * h * s, a[1] + dy / L * k + dx / L * h * s]; }
/** repère d'une figure : place ses points, et sa manière de peindre */
const repere = (x: number, y: number, k: number, d: number, jour: readonly [number, number]) => ({ P: (p: readonly Pt[]) => place(p, { x, y, k, kx: d }), f: { ancre: [x, y] as const, tenu: true, jour, epais: Math.max(1, Math.round(4 * k)) } satisfies Facon });
type P = (p: readonly Pt[]) => Pt[];
const pate = (t: Toile, P: P, [x, y]: Pt, f: Facon) => { t.forme(P([[x - 4, y - 3], [x + 3, y - 4], [x + 8, y - 2], [x + 8, y, 1], [x - 4, y, 1]]), OCRE, { ...f, epais: 2 }); };

/** tête du chien, posée à (dx, dy) de sa place quand il est assis */
function teteChien(t: Toile, P: P, f: Facon, dx: number, dy: number, or: number, cou: readonly (readonly Pt[])[]) {
  const D = (p: readonly Pt[]) => P(p.map(([x, y, b]) => [x + dx, y + dy, b] as Pt));
  t.forme(D([[27 - or * 9, -80 + or * 7, 1], [22, -67], [22, -61], [31, -60, 1]]), OCRE, { ...f, t: .2 });
  t.union([...cou, D([[17, -62], [22, -69], [32, -69], [37, -64], [46, -60], [50, -57], [50, -52], [45, -49], [38, -48], [30, -46], [18, -50]])], OCRE, { ...f, t: .52, relief: .42 });
  t.forme(D([[35 - or * 14, -86 + or * 9, 1], [26, -72], [25, -64], [34, -63], [37, -70]]), OCRE, { ...f, t: .62, epais: 3 }); t.ligne(D([[34 - or * 12, -80 + or * 8], [30, -70], [30, -66]]), ROUGE[1]!, { tenu: true });
  t.grave(D([[38, -51], [43, -53], [48, -53]]), { tenu: true }); t.forme(D([[47, -60], [51, -59], [52, -56], [48, -56]]), S, { t: .1, tenu: true });
  const [ex, ey] = D([[34, -62]])[0]!.map(v => Math.round(v!)) as [number, number]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [-1, 0], [1, -1], [0, -1], [2, 0]] as const) t.px(ex + i, ey + j, S[0]!, { tenu: true }); t.px(ex + 1, ey, CRAIE[3]!, { tenu: true }); t.px(ex - 1, ey + 1, CRAIE[2]!, { tenu: true });
}
const medaille = (t: Toile, [x, y]: Pt) => { for (const [i, j, c] of [[0, 0, OR[1]!], [0, 1, OR[2]!], [1, 0, OR[0]!], [1, 1, OR[1]!]] as const) t.px(x + i, y + j, c, { tenu: true, g: 10 }); };

/** Le chien assis, tourné vers la droite, 78 px. `queue` : angle ; `tete` : hausse, px ; `oreille` : couche l'oreille, radians ; `souffle` -1..1. */
export function queueAssis(t: Toile, x: number, y: number, q: number, k = 1) { const { P, f } = repere(x, y, k, 1, [.8, -.6]); t.trait(P([[-4, -7], [-16, -6 - q * 5], [-27, -9 - q * 15], [-35, -18 - q * 20]]), 8 * k, 2.4, OCRE, { ...f, sens: 1.1, ventre: 2, t: .42, epais: 3 }); }
export function chienAssis(t: Toile, x: number, y: number, o: { /** absente : elle est peinte à part */ queue?: number; tete?: number; oreille?: number; souffle?: number; k?: number } = {}) {
  const { P, f: f0 } = repere(x, y, o.k ?? 1, 1, [.8, -.6]), f = { ...f0, sens: 1.1 }, h = o.tete ?? 0, b = (o.souffle ?? 0) * .7; if (o.queue !== undefined) queueAssis(t, x, y, o.queue, o.k);
  teteChien(t, P, f, 0, -h, o.oreille ?? 0, [P([[17, -63 - h], [14, -52], [5, -40], [-5 - b, -25], [-11 - b, -10], [-7, 0, 1], [23, 0, 1], [25, -4], [18, -9], [20, -18], [26, -22], [28, -12], [28, 0, 1], [40, 0, 1], [40, -3], [34, -8], [34, -20], [38 + b, -33], [37, -46], [36, -50 - h]])]);
  // gravés : la cuisse, l'épaule, les côtes
  t.grave(P([[-3, -18], [6, -22], [14, -17], [17, -8], [13, -2]]), { clair: OCRE[3], tenu: true }); t.grave(P([[22, -40], [27, -31], [28, -22]]), { clair: OCRE[3], tenu: true }); if ((o.k ?? 1) > .8) for (const k of [0, 1, 2]) t.grave(P([[8 + k * 5, -33 + k * 2], [10 + k * 5, -28 + k * 2]]), { tenu: true });
  t.trait(P([[14, -52], [22, -47], [31, -46], [37, -49 - h]]), 4.4 * (o.k ?? 1), 4 * (o.k ?? 1), ROUGE, { ...f, t: .7, epais: 2 }); medaille(t, P([[31, -43]])[0]!);
}
/** deux ronds et ce qui les joint : un corps garde son épaisseur, dans quelque sens qu'il se tourne */
const boudin = (a: Pt, ra: number, b: Pt, rb: number): Pt[] => { const q = Math.atan2(b[1] - a[1], b[0] - a[0]), P: Pt[] = []; for (let k = 0; k <= 6; k++) P.push([b[0] + Math.cos(q - Math.PI / 2 + Math.PI * k / 6) * rb, b[1] + Math.sin(q - Math.PI / 2 + Math.PI * k / 6) * rb]); for (let k = 0; k <= 6; k++) P.push([a[0] + Math.cos(q + Math.PI / 2 + Math.PI * k / 6) * ra, a[1] + Math.sin(q + Math.PI / 2 + Math.PI * k / 6) * ra]); return P; };
/** foulée du trot du chien, px à l'échelle 1 */
export const TROT = 52;
/** Il trotte vers la droite. `p` : où il en est de sa foulée ; `leve` 0..1 : il se lève d'abord, les pattes encore posées là où il était assis. */
export function chienTrotte(t: Toile, x: number, y: number, p: number, leve = 1) {
  const { P, f: f0 } = repere(x, y, 1, 1, [.8, -.6]), f = { ...f0, sens: .2 }, L = (a: number, b: number) => mix(a, b, leve), bond = leve < 1 ? 0 : 1.6 * Math.cos(p * T2 * 2), W: Pt = [L(25, 24), L(-34, -36) - bond], B: Pt = [L(4, -17), L(-14, -36) - bond * .7];
  // un pied posé recule à la vitesse du corps, puis se lève et revient devant
  const pied = (ph: number, c: number, assis: number): Pt => { if (leve < 1) return [L(assis, c), 0]; const q = ((p + ph) % 1 + 1) % 1; return q < .5 ? [c + TROT * .25 - q * TROT, 0] : [c - TROT * .25 + (q - .5) * 2 * TROT * .5, -9 * Math.sin((q - .5) * T2)]; };
  const patte = (ph: number, avant: boolean, loin: boolean) => { const h: Pt = avant ? [W[0] + (loin ? 3 : 0), W[1] + 10] : [B[0] + (loin ? 4 : 1), B[1] + 8], c = pied(ph, avant ? 30 : -14, avant ? 34 : 16), g = plie(h, [c[0], c[1] - 3], avant ? 13 : 14, avant ? 13 : 14, avant ? -1 : 1), g2 = { ...f, t: loin ? .22 : .5, epais: 3 }; t.trait(P([h, g, [c[0], c[1] - 2]]), avant ? 8 : 10, 4, OCRE, g2); pate(t, P, c, { ...g2, k: 1 } as Facon); };
  patte(.5, true, true); patte(0, false, true); const q = leve < 1 ? 0 : Math.sin(p * T2 * 2) * 3; t.trait(P([[B[0] - 6, B[1] - 2], [B[0] - 17, B[1] - 8 + q], [B[0] - 27, B[1] - 20 + q], [B[0] - 32, B[1] - 32 - q]]), 7, 2.4, OCRE, { ...f, t: .42, epais: 3 }); patte(.5, false, false);
  teteChien(t, P, f, L(0, 8), L(0, 12) - bond * 1.2, leve < 1 ? .2 * leve : .25 + .15 * Math.cos(p * T2 * 2), [P(boudin(B, L(15, 10.5), [W[0] - 3, W[1] + L(4, 2)], L(12.5, 15))), P(boudin(W, 12, [L(26, 33), L(-56, -45) - bond], 9))]);
  patte(0, true, false); t.grave(P([[B[0] - 7, B[1] - 5], [B[0] + 3, B[1] - 5], [B[0] + 8, B[1] + 2], [B[0] + 5, B[1] + 9]]), { clair: OCRE[3], tenu: true }); const c = P([[W[0] - 7, W[1] - L(13, 10)], [W[0] + 2, W[1] - L(10, 5)], [W[0] + 13, W[1] - L(13, 8)]]); t.trait(c, 4.4, 4, ROUGE, { ...f, t: .7, epais: 2 }); medaille(t, [c[1]![0] + 5, c[1]![1] + 2]);
}

export interface EnfantO { dir?: 1 | -1; /** la main de devant, celle de derrière */ mains: readonly [Pt, Pt]; pieds?: readonly [Pt, Pt]; penche?: number; vent?: number; tete?: readonly [number, number]; meche?: number; robe?: readonly number[]; k?: number; jour?: readonly [number, number]; /** il a le nez en l'air */ leve?: number }
/** L'enfant, 54 px. Les mains et les pieds sont donnés dans son repère ; le reste suit. */
export function enfant(t: Toile, x: number, y: number, o: EnfantO) {
  const d = o.dir ?? 1, k = o.k ?? 1, { P, f } = repere(x, y, k, d, o.jour ?? [-.6, -.8]), a = o.penche ?? 0, v = o.vent ?? 0, robe = o.robe ?? ROUGE, [p0, p1] = o.pieds ?? [[4, 0], [-5, 0]], H: Pt = [a * .5, -17], E: Pt = [a, -31], [tx, ty] = o.tete ?? [0, 0];
  const bras = (m: Pt, loin: boolean) => { const e: Pt = [E[0] + (loin ? 3 : -1), E[1] + 1], c = plie(e, m, 9, 9, 1); t.trait(P([e, c, m]), 5.4 * k, 4 * k, robe, { ...f, t: loin ? .28 : .66, epais: 2 }); const [hx, hy] = P([[m[0] + (m[0] > e[0] ? 1 : -1), m[1] - .5]])[0]!; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, -1], [1, -1], [-1, 0], [2, 0]] as const) t.px(hx + i - .5, hy + j, CRAIE[j < 1 && i >= 0 ? 2 : 1]!, { tenu: true }); };
  bras(o.mains[1], true);
  for (const [q, loin] of [[p1, true], [p0, false]] as const) { const h: Pt = [H[0] + (loin ? -3 : 3), H[1] + 2], g = plie(h, [q[0], q[1] - 2], 7.2, 7.2, -1); t.trait(P([h, g, [q[0], q[1] - 2]]), 4.8 * k, 3.8 * k, CRAIE, { ...f, t: loin ? .3 : .62, epais: 2 }); t.forme(P([[q[0] - 2.5, q[1] - 3.5], [q[0] + 2, q[1] - 3.5], [q[0] + 5.5, q[1] - 1.5], [q[0] + 5.5, q[1], 1], [q[0] - 2.5, q[1], 1]]), S, { ...f, t: .55, epais: 1, cerne: S[0] }); }
  // la robe, trop grande, que le vent prend par le bas
  t.forme(P([[E[0] - 4, E[1] - 3], [E[0] + 4, E[1] - 3], [E[0] + 6, E[1] + 4], [H[0] + 8 + v * .3, H[1] - 1], [H[0] + 10 + v * .8, H[1] + 7, 1], [H[0] + 4 + v * .8, H[1] + 7], [H[0] - 3 + v * .9, H[1] + 8], [H[0] - 10 + v, H[1] + 7, 1], [H[0] - 8 + v * .4, H[1] - 2], [E[0] - 6, E[1] + 5]]), robe, { ...f, t: .56, relief: .4 });
  t.grave(P([[E[0] + 1, E[1] + 7], [H[0] + 2 + v * .3, H[1] - 1], [H[0] + 3 + v * .7, H[1] + 4]]), { clair: robe[3], tenu: true }); t.grave(P([[E[0] - 3, E[1] + 9], [H[0] - 4 + v * .4, H[1] + 3]]), { tenu: true }); t.ligne(P([[H[0] - 9 + v * .9, H[1] + 5], [H[0] + v * .8, H[1] + 6], [H[0] + 9 + v * .7, H[1] + 5]]), OCRE[3]!, { tenu: true });
  // la tête, ronde, et ses cheveux en bataille, du côté où souffle le vent
  const T: Pt = [E[0] + tx + .5, E[1] - 11 + ty], m = o.meche ?? 0, n = (o.leve ?? 0) * 2; const R = (p: readonly Pt[]) => P(place(p, { x: T[0], y: T[1], a: -n * .16 }));
  t.forme(R([[8, -1], [6, -7], [0, -9], [-7, -6], [-8, 1], [-5, 7], [1, 8], [6, 6], [9.5, 2]]), CRAIE, { ...f, t: .66 });
  t.forme(R([[8, -4], [5, -9], [3 - m, -13.5, 1], [0, -10], [-4 - m, -14.5, 1], [-6, -9], [-12 - m, -9.5, 1], [-10, -2], [-13 - m, 2, 1], [-8, 5], [-4, 1], [-2, -4], [3, -4]]), [S[0]!, S[1]!, S[2]!, OCRE[0]!], { ...f, t: .55, epais: 3 });
  const [ex, ey] = R([[4, 1]])[0]!; t.px(ex, ey, S[0]!, { tenu: true }); t.px(ex, ey + 1, S[0]!, { tenu: true }); const [jx, jy] = R([[1, 4]])[0]!; t.px(jx, jy, ROUGE[3]!, { tenu: true }); t.px(jx + 1, jy, ROUGE[3]!, { tenu: true }); bras(o.mains[0], false);
}

/** Le héros, sa capuche, son écharpe, sa lanterne au bout du bras, 36 px. `haut` 0..1 : il la lève. */
export function heros(t: Toile, x: number, y: number, o: { dir?: 1 | -1; k?: number; haut?: number; vent?: number; jour?: readonly [number, number] } = {}) {
  const k = o.k ?? 1, { P, f } = repere(x, y, k, o.dir ?? 1, o.jour ?? [.7, -.3]), v = o.vent ?? 0, u = o.haut ?? 0, m: Pt = [13, mix(-17, -33, u)];
  t.forme(P([[-5, -30], [5, -30], [8, -18], [11, -2], [4, 0], [-5, 0], [-12 + v, -2], [-8, -16]]), NUIT, { ...f, t: .5, relief: .4, sens: 1.5 }); t.grave(P([[-1, -24], [-3, -12], [-5 + v * .4, -2]]), { clair: NUIT[3], tenu: true }); if (k > .8) t.grave(P([[4, -22], [5, -3]]), { tenu: true });
  t.trait(P([[2, -24], [8, -22], m]), 5 * k, 3 * k, NUIT, { ...f, t: .7, epais: 2 });
  t.forme(P([[-7, -28], [-7, -36], [-1, -41], [6, -38], [8, -32], [5, -27]]), NUIT, { ...f, t: .62 }); t.forme(P([[2, -36], [6, -35], [7, -31], [3, -29]]), S, { ...f, t: .05, cerne: 0 });
  t.trait(P([[6, -27], [-2, -26], [-9, -27 + v * .3], [-18, -25 + v]]), 4.4 * k, 2.4, ROUGE, { ...f, t: .7, epais: 2 }); lanterne(t, ...(P([m])[0]!.slice(0, 2) as [number, number]), k);
}
export function lanterne(t: Toile, x: number, y: number, k = 1, a = 0) { const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }); t.ligne(Q([[-3, 4], [0, 0], [3, 4]]), S[0]!, { tenu: true }); t.forme(Q([[-3.5, 4, 1], [3.5, 4, 1], [4.5, 12, 1], [-4.5, 12, 1]]), OR, { t: .85, epais: 1, tenu: true, phase: () => 30 }); }

/** Le corbeau. Posé (`aile` absente), ou en vol : `aile` -1..1, de basse à haute. */
export function corbeau(t: Toile, x: number, y: number, o: { dir?: 1 | -1; k?: number; aile?: number; bec?: number; tete?: number } = {}) {
  const k = o.k ?? 1, { P, f: f0 } = repere(x, y, k, o.dir ?? 1, [-.3, -.9]), f = { ...f0, t: .34, sens: .3 }, N = [S[0]!, S[1]!, NUIT[0]!, NUIT[2]!], h = o.tete ?? 0;
  if (o.aile === undefined) {
    t.trait(P([[-1, -4], [-1, 0]]), 1.6, 1.6, OCRE, { t: .6, cerne: 0, tenu: true }); t.trait(P([[2, -4], [2, 0]]), 1.6, 1.6, OCRE, { t: .6, cerne: 0, tenu: true });
    t.forme(P([[6, -19 - h], [11, -15 - h], [17, -14 - h, 1], [11, -11 - h], [9, -6], [2, -3], [-5, -5], [-16, -1, 1], [-15, -4], [-6, -12], [0, -17]]), N, { ...f, relief: .4 }); t.grave(P([[0, -14], [-4, -8], [-13, -3]]), { clair: NUIT[3], tenu: true });
  } else {
    const q = o.aile, aile = (loin: boolean) => t.forme(P([[4, -9], [-3, -9], [-12 + 3 * q, -9 - 15 * q], [-15 + 2 * q, -9 - 24 * q, 1], [-8 + 2 * q, -9 - 22 * q], [-5, -9 - 23 * q, 1], [0, -9 - 18 * q], [5, -9 - 14 * q, 1]].map(([a, b, c]) => [a! + (loin ? 4 : 0), b!, c] as Pt)), N, { ...f, t: loin ? .12 : .5 }); aile(true);
    t.forme(P([[10, -14 - h], [15, -11 - h], [21, -9 - h, 1], [14, -7 - h], [8, -4], [-4, -5], [-18, -3, 1], [-17, -7], [-6, -11]]), N, { ...f, relief: .4 }); aile(false);
  }
  const [ex, ey] = P(o.aile === undefined ? [[8, -15 - h]] : [[13, -11 - h]])[0]!; t.px(ex, ey, OR[2]!, { tenu: true, g: 120 });
}

/** La cloche qu'ils ont pour tête : son bord au repère, 30 px de haut. */
export function cloche(t: Toile, x: number, y: number, a: number, k = 1, jour: readonly [number, number] = [.8, .3]) {
  const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }), f: Facon = { ancre: [x, y], tenu: true, jour, epais: Math.max(2, Math.round(5 * k)), sens: 1.4 };
  t.forme(Q([[-3, -31], [0, -35], [3, -31], [3, -28], [-3, -28]]), OR, { ...f, t: .3, epais: 2 }); t.forme(Q([[-14, 0, 1], [-11.5, -9], [-10.5, -19], [-7, -27], [0, -30], [7, -27], [10.5, -19], [11.5, -9], [14, 0, 1], [0, 2.5]]), [S[1]!, ...VERT, CRAIE[2]!], { ...f, t: .46, relief: .5 });
  t.trait(Q([[-12, -5.5], [0, -3.5], [12, -5.5]]), 3 * k, 3 * k, OR, { ...f, t: .5, epais: 1, cerne: 0, phase: (X, Y) => X * 7 + Y * 3 }); t.grave(Q([[-10.5, -18], [0, -16], [10.5, -18]]), { clair: VERT[2], tenu: true }); if (k > .7) t.grave(Q([[4, -24], [6, -15], [6.5, -9]]), { tenu: true });
}
const PEAU = [S[1]!, S[2]!, S[3]!, CRAIE[0]!, CRAIE[1]!];
export function main5(t: Toile, x: number, y: number, a: number, k: number, f: Facon) { const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }); t.forme(Q([[-2, -3.5], [5, -4], [7, -2], [13, -3.5], [13, -1.5], [8, 0], [13.5, 0], [13.5, 2], [8, 2.2], [12, 4], [11, 5.8], [5, 4.5], [3, 8], [1, 7], [-2, 3.5]]), PEAU, { ...f, t: .7, epais: 2 }); }

/** L'homme à la cloche, debout et qui marche vers l'avant, 92 px. `p` : sa foulée. */
export const PAS_GEANT = 46;
export function geantMarche(t: Toile, x: number, y: number, p: number, o: { dir?: 1 | -1; k?: number; jour?: readonly [number, number] } = {}) {
  const k = o.k ?? 1, d = o.dir ?? 1, { P, f } = repere(x, y, k, d, o.jour ?? [.8, -.2]), a = p * T2, b = -1.8 * Math.cos(a * 2), B: Pt = [-3, -40 - b], E: Pt = [4, -66 - b * 1.3];
  const jambe = (ph: number, loin: boolean) => { const q = ((p + ph) % 1 + 1) % 1, c: Pt = q < .6 ? [PAS_GEANT * (.3 - q), 0] : [PAS_GEANT * (-.3 + (q - .6) * 1.5), -7 * Math.sin((q - .6) / .4 * Math.PI)], h: Pt = [B[0] + 1, B[1] + 4], g = plie(h, [c[0], c[1] - 4], 20, 19, -1); t.trait(P([h, g, [c[0] - 1, c[1] - 3]]), 9 * k, 5 * k, PEAU, { ...f, t: loin ? .3 : .62, epais: 3 }); t.forme(P([[c[0] - 4, c[1] - 5], [c[0] + 3, c[1] - 5], [c[0] + 10, c[1] - 2], [c[0] + 10, c[1], 1], [c[0] - 4, c[1], 1]]), PEAU, { ...f, t: loin ? .25 : .6, epais: 2 }); };
  const bras = (s: number, loin: boolean) => { const e: Pt = [E[0] + (loin ? 4 : -1), E[1] + 3], m: Pt = [E[0] + 6 + 11 * Math.sin(a) * s, E[1] + 40 - Math.abs(Math.sin(a)) * 2], c = plie(e, m, 20, 20, 1); t.trait(P([e, c, m]), 7 * k, 4.4 * k, PEAU, { ...f, t: loin ? .28 : .66, epais: 2 }); const [X, Y] = P([m])[0]!; if (d > 0) main5(t, X, Y, 1.35 - .25 * Math.sin(a) * s, .8 * k, { ...f, t: .5 }); };
  bras(1, true); jambe(.5, true); jambe(0, false); const v = 3 * Math.sin(a * 2 - .9);
  t.forme(P([[E[0] - 2, E[1] - 5], [E[0] + 8, E[1]], [E[0] + 7, E[1] + 14], [B[0] + 11, B[1] + 2], [B[0] + 12, B[1] + 16 + v * .4], [B[0] + 4 + v * .4, B[1] + 20], [B[0] - 3 + v * .6, B[1] + 26, 1], [B[0] - 9 + v, B[1] + 20], [B[0] - 17 + v, B[1] + 27, 1], [B[0] - 17, B[1] + 2], [E[0] - 15, E[1] + 8]]), [S[0]!, S[1]!, S[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, t: .5, relief: .45, sens: 1.4 });
  t.grave(P([[E[0] - 6, E[1] + 6], [B[0] - 8, B[1] + 2], [B[0] - 9 + v * .8, B[1] + 18]]), { clair: ROUGE[2], tenu: true }); t.grave(P([[E[0] + 1, E[1] + 10], [B[0] + 2, B[1] + 2], [B[0] + 1 + v * .5, B[1] + 18]]), { clair: ROUGE[2], tenu: true }); bras(-1, false); const [cx, cy] = P([[E[0] + 9, E[1] + 1]])[0]!; cloche(t, cx, cy, (.13 + .05 * Math.sin(a * 2 - 1.2)) * d, .92 * k, f.jour);
}

/** La mère, son châle rouge, 62 px, les mains données. */
export function mere(t: Toile, x: number, y: number, o: { dir?: 1 | -1; mains: readonly [Pt, Pt]; k?: number; vent?: number }) {
  const k = o.k ?? 1, { P, f } = repere(x, y, k, o.dir ?? 1, [-.6, -.7]), v = o.vent ?? 0, bras = (m: Pt, loin: boolean) => { const e: Pt = [loin ? 4 : 0, -42]; t.trait(P([e, plie(e, m, 12, 12, 1), m]), 5 * k, 3.4 * k, loin ? OCRE : ROUGE, { ...f, t: loin ? .3 : .62, epais: 2 }); const [X, Y] = P([m])[0]!; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) t.px(X + i, Y + j, CRAIE[2]!, { tenu: true }); };
  bras(o.mains[1], true); t.forme(P([[-6, -38], [6, -38], [9, -18], [14 + v, 0, 1], [-13 + v * .4, 0, 1], [-8, -20]]), OCRE, { ...f, t: .42, sens: 1.5 }); t.grave(P([[-2, -28], [-5, -2]]), { clair: OCRE[3], tenu: true }); t.grave(P([[3, -28], [6 + v * .6, -2]]), { clair: OCRE[3], tenu: true });
  t.forme(P([[-5, -46], [5, -46], [9, -36], [5, -26], [-3, -24], [-10, -28], [-9, -38]]), ROUGE, { ...f, t: .55 }); t.forme(P([[6, -52], [5, -59], [-1, -62], [-7, -58], [-8, -51], [-3, -45], [4, -46]]), CRAIE, { ...f, t: .6 }); t.forme(P([[6, -56], [2, -62], [-4, -64], [-10, -59], [-13, -53], [-9, -49], [-5, -50], [-3, -56]]), [S[0]!, S[1]!, S[2]!, S[3]!], { ...f, t: .5 }); bras(o.mains[0], false);
}
