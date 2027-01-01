/** CEUX QU'ON A PEINTS : le chien, l'enfant, la mère, le héros, le corbeau, l'homme à la cloche. Repère de chacun : ses pieds, x vers l'avant, y vers le bas. */
import { PASSANT } from '../../src/ui/fresque.compo';
import { type Corps, CRAIE, type Facon, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile, VERT } from './toile';

const S = SUIE;
/** deux segments : épaule ou hanche, coude ou genou, bout ; `s` : de quel côté plie le coude */
export function plie(a: Pt, c: Pt, l1: number, l2: number, s: number): Pt { const dx = c[0] - a[0], dy = c[1] - a[1], d = Math.min(l1 + l2 - .01, Math.max(Math.abs(l1 - l2) + .01, Math.hypot(dx, dy))), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), L = Math.hypot(dx, dy) || 1; return [a[0] + dx / L * k - dy / L * h * s, a[1] + dy / L * k + dx / L * h * s]; }
/** repère d'une figure : place ses points, et sa manière de peindre ; `tient` : ce qui tourne de `a` autour d'un de ses points emporte ses touches */
export const repere = (x: number, y: number, k: number, d: number, jour: readonly [number, number]) => {
  const P = (p: readonly Pt[]) => place(p, { x, y, k, kx: d }); return { P, f: { ancre: [x, y] as const, rot: 0, suit: true, tenu: true, jour, epais: Math.max(1, Math.round(4 * k)) } satisfies Facon, tient: (o: Pt, a = 0): Corps => { const [X, Y] = P([o])[0]!; return { ancre: [X, Y], rot: a * Math.sign(d) }; },
    /** une étoffe qui pend d'une taille `H` : au-dessus elle tourne de `a` avec le buste, en dessous elle glisse de ce que dit `va`, px, à tant de px sous la taille */
    pend: (H: Pt, a: number, va: (bas: number) => number) => (X: number, Y: number): [number, number] => { const u = (X - x) / k / d - H[0], v = (Y - y) / k - H[1], c = Math.cos(a), s = Math.sin(a); return v < 0 ? [(u * c + v * s) * k, (v * c - u * s) * k] : [(u - va(v)) * k, v * k]; } };
};
/** quelques pixels qui vont ensemble, un oeil, une bouche : ils sautent d'un pixel tous à la fois */
export const touche = (t: Toile, [x, y]: Pt, L: readonly (readonly [number, number, number])[], g?: number) => { const X = Math.round(x), Y = Math.round(y); for (const [i, j, c] of L) t.px(X + i, Y + j, c, { tenu: true, g }); };
export type P = (p: readonly Pt[]) => Pt[];
export const pate = (t: Toile, P: P, [x, y]: Pt, f: Facon) => { t.forme(P([[x - 4, y - 3], [x + 3, y - 4], [x + 8, y - 2], [x + 8, y, 1], [x - 4, y, 1]]), OCRE, { ...f, epais: 2 }); };

/** la nuque du chien assis : sa tête tourne autour */
export const NUQUE: Pt = [23, -56];
/** ses oreilles, la proche et la lointaine : couchées de tant ; en dessous de zéro, pointées */
export type Oreilles = readonly [number, number];
/** tête du chien, posée à (dx, dy) de sa place quand il est assis ; `a` : il la baisse, radians.  */
export function teteChien(t: Toile, P: P, f: Facon, dx: number, dy: number, [o1, o2]: Oreilles, cou: readonly (readonly Pt[])[], a = 0, tient?: readonly Corps[]) {
  const d = Math.sign(P([[1, 0]])[0]![0] - P([[0, 0]])[0]![0]) || 1, [nx, ny] = P([[NUQUE[0] + dx, NUQUE[1] + dy]])[0]!, D = (p: readonly Pt[]) => P(place(p.map(([x, y, b]) => [x - NUQUE[0], y - NUQUE[1], b] as Pt), { x: NUQUE[0] + dx, y: NUQUE[1] + dy, a }));
  const tete: Corps = { ancre: [nx, ny], rot: a * d }, oreille = (o: number): Corps => ({ ancre: D([[30, -65]])[0]!.slice(0, 2) as [number, number], rot: (a - o * .6) * d }), F = { ...f, ...tete };
  t.forme(D([[27 - o2 * 9, -80 + Math.abs(o2) * 7, 1], [22, -67], [22, -61], [31, -60, 1]]), OCRE, { ...f, ...oreille(o2), t: .2 });
  t.union([...cou, D([[17, -62], [22, -69], [32, -69], [37, -64], [46, -60], [50, -57], [50, -52], [45, -49], [38, -48], [30, -46], [18, -50]])], OCRE, { ...f, t: .52, relief: .42 }, [...cou.map((_, i) => tient?.[i] ?? { ancre: f.ancre ?? [0, 0], rot: f.rot ?? 0 }), tete]);
  t.forme(D([[35 - o1 * 14, -86 + Math.abs(o1) * 9, 1], [26 - o1 * 1.5, -72 + Math.abs(o1)], [25, -64], [34, -63], [37 - o1, -70]]), OCRE, { ...f, ...oreille(o1), t: .62, epais: 3 }); t.ligne(D([[34 - o1 * 12, -80 + Math.abs(o1) * 8], [30 - o1, -70], [30, -66]]), ROUGE[1]!, { tenu: true });
  t.grave(D([[38, -51], [43, -53], [48, -53]]), { tenu: true }); t.forme(D([[47, -60], [51, -59], [52, -56], [48, -56]]), S, { ...F, t: .1, tenu: true });
  touche(t, D([[34, -62]])[0]!, [[0, 0, S[0]!], [1, 0, CRAIE[3]!], [0, 1, S[0]!], [1, 1, S[0]!], [2, 1, S[0]!], [-1, 0, S[0]!], [1, -1, S[0]!], [0, -1, S[0]!], [2, 0, S[0]!], [-1, 1, CRAIE[2]!]]);
}
export const medaille = (t: Toile, p: Pt) => touche(t, [p[0] - .5, p[1] - .5], [[0, 0, OR[1]!], [0, 1, OR[2]!], [1, 0, OR[0]!], [1, 1, OR[1]!]], 10);

/** La queue du chien assis : `q` dit l'angle de chaque tiers ; le bout arrive après la base. */
export function queueAssis(t: Toile, x: number, y: number, q: readonly [number, number, number], k = 1) { const { P, f } = repere(x, y, k, 1, [.8, -.6]); t.trait(P([[-4, -7], [-16 + q[0] * .6, -6 - q[0] * 5], [-27 + q[1] * 1.6, -9 - q[1] * 15], [-35 + q[2] * 3, -18 - q[2] * 20]]), 8 * k, 2.4, OCRE, { ...f, ventre: 2, t: .42, epais: 3 }); }
export interface AssisO { /** absente : elle est peinte à part */ queue?: readonly [number, number, number]; /** sa tête : hausse, px */ tete?: number; oreilles?: Oreilles; /** il gonfle ses côtes, -1..1 */ souffle?: number; k?: number; /** il baisse le nez, radians */ incline?: number; /** il se penche en avant, px au cou */ penche?: number; /** sa patte de devant, levée : où est son pied */ patte?: Pt }
/** Le chien assis, tourné vers la droite, 78 px. */
export function chienAssis(t: Toile, x: number, y: number, o: AssisO = {}) {
  const K = o.k ?? 1, { P, f: f0, tient } = repere(x, y, K, 1, [.8, -.6]), f = { ...f0, sens: 1.1 }, h = o.tete ?? 0, b = o.souffle ?? 0, L = o.penche ?? 0; if (o.queue !== undefined) queueAssis(t, x, y, o.queue, K);
  /** ce qui est haut va avec les épaules, ce qui est bas reste au sol */ const C = (p: readonly Pt[]): Pt[] => p.map(([X, Y, c]) => { const u = Math.max(0, -Y - 6) / 50; return [X + L * u, Y - b * .45 * Math.min(1, u * 1.2), c]; });
  const corps = tient([L * .5, 0], L * .012); teteChien(t, P, f, L, -h - b * .45, o.oreilles ?? [0, 0], [P(C([[17, -63 - h], [14 - b * .3, -52], [5 - b * .6, -40], [-5 - b * .8, -25], [-11 - b * .5, -10], [-7, 0, 1], [23, 0, 1], [25, -4], [18, -9], [20, -18], [26, -22], [28, -12], [28, 0, 1], [40, 0, 1], [40, -3], [34, -8], [34 + b * .3, -20], [38 + b, -33], [37 + b * .7, -46], [36, -50 - h]]))], o.incline, [corps]);
  if (o.patte) { const a = C([[29, -25]])[0]!, g = plie(a, [o.patte[0], o.patte[1] - 3], 12, 12, -1); t.trait(P([a, g, [o.patte[0], o.patte[1] - 2]]), 8, 5, OCRE, { ...f, t: .56, epais: 3 }); pate(t, P, o.patte, { ...f, ...tient(o.patte), t: .56 }); }
  // gravés : la cuisse, l'épaule, les côtes
  t.grave(P([[-3, -18], [6, -22], [14, -17], [17, -8], [13, -2]]), { clair: OCRE[3], tenu: true }); t.grave(P(C([[22, -40], [27, -31], [28, -22]])), { clair: OCRE[3], tenu: true }); if (K > .8) for (const k of [0, 1, 2]) t.grave(P(C([[8 + k * 5 - b * .5, -33 + k * 2], [10 + k * 5 - b * .5, -28 + k * 2]])), { tenu: true });
  const collier = C([[14, -52], [22, -47], [31, -46], [37, -49 - h]]); t.trait(P(collier), 4.4 * K, 4 * K, ROUGE, { ...f, t: .7, epais: 2 }); medaille(t, P(C([[31, -43]]))[0]!);
}
/** deux ronds et ce qui les joint : un corps garde son épaisseur, dans quelque sens qu'il se tourne */
export const boudin = (a: Pt, ra: number, b: Pt, rb: number): Pt[] => { const q = Math.atan2(b[1] - a[1], b[0] - a[0]), P: Pt[] = []; for (let k = 0; k <= 6; k++) P.push([b[0] + Math.cos(q - Math.PI / 2 + Math.PI * k / 6) * rb, b[1] + Math.sin(q - Math.PI / 2 + Math.PI * k / 6) * rb]); for (let k = 0; k <= 6; k++) P.push([a[0] + Math.cos(q + Math.PI / 2 + Math.PI * k / 6) * ra, a[1] + Math.sin(q + Math.PI / 2 + Math.PI * k / 6) * ra]); return P; };

export interface EnfantO { dir?: 1 | -1; /** la main de devant, celle de derrière */ mains: readonly [Pt, Pt]; pieds?: readonly [Pt, Pt]; penche?: number; /** ce que le vent prend au bas de la robe, px, de devant (0) à derrière (1) */ vent?: number | ((k: number) => number); tete?: readonly [number, number]; meche?: number; robe?: readonly number[]; k?: number; jour?: readonly [number, number]; /** il a le nez en l'air */ leve?: number; /** il s'incline, radians */ salue?: number; /** ses genoux plient, px ; en dessous de zéro, il se hausse */ plie?: number; clin?: boolean }
/** sa tête, ronde, et ses cheveux en bataille, du côté où souffle le vent ; `a` : de combien elle penche vers l'avant */
export function teteEnfant(t: Toile, P: P, f0: Facon, T: Pt, a: number, m = 0, /** ses cils se touchent */ clin = false) {
  const d = Math.sign(P([[1, 0]])[0]![0] - P([[0, 0]])[0]![0]) || 1, [nx, ny] = P([T])[0]!, R = (p: readonly Pt[]) => P(place(p, { x: T[0], y: T[1], a })), f: Facon = { ...f0, ancre: [nx, ny], rot: a * d };
  t.forme(R([[8, -1], [6, -7], [0, -9], [-7, -6], [-8, 1], [-5, 7], [1, 8], [6, 6], [9.5, 2]]), CRAIE, { ...f, t: .66 });
  t.forme(R([[8, -4], [5, -9], [3 - m, -13.5, 1], [0, -10], [-4 - m, -14.5, 1], [-6, -9], [-12 - m, -9.5, 1], [-10, -2], [-13 - m, 2, 1], [-8, 5], [-4, 1], [-2, -4], [3, -4]]), [S[0]!, S[1]!, S[2]!, OCRE[0]!], { ...f, t: .55, epais: 3 });
  touche(t, place(R([[4, 1]]), { x: -.5, y: -.5 })[0]!, clin ? [[0, 1, S[0]!], [d, 1, S[1]!]] : [[0, 0, S[0]!], [0, 1, S[0]!]]); touche(t, place(R([[1, 4]]), { x: -.5, y: -.5 })[0]!, [[0, 0, ROUGE[3]!], [1, 0, ROUGE[3]!]]);
}
const clampe = (v: number) => Math.max(-1, Math.min(1, v));
/** sa manche, et sa petite main au bout */
export function brasEnfant(t: Toile, P: P, f: Facon, e: Pt, m: Pt, robe: readonly number[], k: number, loin: boolean, s = 1) { const c = plie(e, m, 9, 9, s); t.trait(P([e, c, m]), 5.4 * k, 4 * k, robe, { ...f, t: loin ? .28 : .66, epais: 2 }); const [hx, hy] = P([[m[0] + clampe((m[0] - e[0]) * .5), m[1] - .5]])[0]!; touche(t, [hx - 1, hy - .5], ([[0, 0], [1, 0], [0, 1], [1, 1], [0, -1], [1, -1], [-1, 0], [2, 0]] as const).map(([i, j]) => [i, j, CRAIE[j < 1 && i >= 0 ? 2 : 1]!] as const)); }
/** L'enfant, 54 px. Les mains et les pieds sont donnés dans son repère ; le reste suit. */
export function enfant(t: Toile, x: number, y: number, o: EnfantO) {
  const d = o.dir ?? 1, k = o.k ?? 1, { P, f, tient, pend } = repere(x, y, k, d, o.jour ?? [-.6, -.8]), a = o.penche ?? 0, V = typeof o.vent === 'function' ? o.vent : () => (o.vent as number | undefined) ?? 0, robe = o.robe ?? ROUGE, [p0, p1] = o.pieds ?? [[4, 0], [-5, 0]], H: Pt = [a * .5, -17 + (o.plie ?? 0)], s = o.salue ?? 0, E: Pt = place([[a * .5, -14]], { x: H[0], y: H[1], a: s })[0]!, [tx, ty] = o.tete ?? [0, 0];
  /** un point de son buste, donné depuis l'épaule */ const e = (x: number, y: number, b?: 1): Pt => place([[x, y, b]], { x: E[0], y: E[1], a: s })[0]!;
  const bras = (m: Pt, loin: boolean) => brasEnfant(t, P, f, e(loin ? 3 : -1, 1), m, robe, k, loin);
  bras(o.mains[1], true);
  for (const [q, loin] of [[p1, true], [p0, false]] as const) { const h: Pt = [H[0] + (loin ? -3 : 3), H[1] + 2], g = plie(h, [q[0], q[1] - 2], 7.2, 7.2, -1); t.trait(P([h, g, [q[0], q[1] - 2]]), 4.8 * k, 3.8 * k, CRAIE, { ...f, t: loin ? .3 : .62, epais: 2 }); t.forme(P([[q[0] - 2.5, q[1] - 3.5], [q[0] + 2, q[1] - 3.5], [q[0] + 5.5, q[1] - 1.5], [q[0] + 5.5, q[1], 1], [q[0] - 2.5, q[1], 1]]), S, { ...f, ...tient(q), t: .55, epais: 1, cerne: S[0] }); }
  // la robe, trop grande, que le vent prend par le bas ; ce qu'il soulève court vers l'arrière
  const v = [V(0), V(.25), V(.5), V(.75), V(1)] as const, l = (i: number) => Math.max(-2.5, Math.min(1.5, .55 * (v[i]! - v[i - 1]!)));
  t.forme(P([e(-4, -3), e(4, -3), e(6, 4), [H[0] + 8 + v[0] * .3, H[1] - 1], [H[0] + 10 + v[0] * .8, H[1] + 7, 1], [H[0] + 4 + v[1] * .8, H[1] + 7 + l(1)], [H[0] - 3 + v[2] * .9, H[1] + 8 + l(2)], [H[0] - 10 + v[4], H[1] + 7 + l(4), 1], [H[0] - 8 + v[3] * .4, H[1] - 2], e(-6, 5)]), robe, { ...f, t: .56, relief: .4, local: pend(H, s, b => v[2] * .9 * b / 8) });
  t.grave(P([e(1, 7), [H[0] + 2 + v[1] * .3, H[1] - 1], [H[0] + 3 + v[1] * .7, H[1] + 4]]), { clair: robe[3], tenu: true }); t.grave(P([e(-3, 9), [H[0] - 4 + v[3] * .4, H[1] + 3]]), { tenu: true }); t.ligne(P([[H[0] - 9 + v[4] * .9, H[1] + 5 + l(4)], [H[0] + v[2] * .8, H[1] + 6 + l(2)], [H[0] + 9 + v[0] * .7, H[1] + 5]]), OCRE[3]!, { tenu: true });
  teteEnfant(t, P, f, e(tx + .5, -11 + ty), s * 1.1 - (o.leve ?? 0) * 2 * .16, o.meche, o.clin); bras(o.mains[0], false);
}

/** Le héros, sa capuche, son écharpe, sa lanterne au bout du bras, 36 px. `haut` 0..1 : il la lève ; `souffle` -1..1 ; `onde` : ce que son écharpe fait, de l'épaule (0) au bout (1) ; `balance` : sa lanterne, radians. */
export function heros(t: Toile, x: number, y: number, o: { dir?: 1 | -1; k?: number; haut?: number; vent?: number; jour?: readonly [number, number]; souffle?: number; onde?: (k: number) => number; balance?: number } = {}) {
  const k = o.k ?? 1, d = o.dir ?? 1, { P: P0, f } = repere(x, y, k, d, o.jour ?? [.7, -.3]), v = o.vent ?? 0, u = o.haut ?? 0, b = o.souffle ?? 0, w = o.onde ?? (() => 0), m: Pt = [13, mix(-17, -33, u)], P = (L: readonly Pt[]) => P0(L.map(([X, Y, c]) => [X, Y - b * .7 * Math.max(0, Math.min(1, (-Y - 8) / 18)), c] as Pt));
  t.forme(P([[-5, -30], [5, -30], [8, -18], [11, -2], [4, 0], [-5, 0], [-12 + v + w(.4), -2], [-8, -16]]), NUIT, { ...f, t: .5, relief: .4, sens: 1.5 }); t.grave(P([[-1, -24], [-3, -12], [-5 + v * .4 + w(.4) * .5, -2]]), { clair: NUIT[3], tenu: true }); if (k > .8) t.grave(P([[4, -22], [5, -3]]), { tenu: true });
  t.trait(P([[2, -24], [8, -22], m]), 5 * k, 3 * k, NUIT, { ...f, t: .7, epais: 2 });
  t.forme(P([[-7, -28], [-7, -36], [-1, -41], [6, -38], [8, -32], [5, -27]]), NUIT, { ...f, t: .62 }); t.forme(P([[2, -36], [6, -35], [7, -31], [3, -29]]), S, { ...f, t: .05, cerne: 0 });
  t.trait(P([[6, -27], [-2, -26], [-9, -27 + v * .3 + w(.5) * 1.2], [-18 + w(.8) * .5, -25 + v + w(1) * 2.2]]), 4.4 * k, 2.4, ROUGE, { ...f, t: .7, epais: 2 }); lanterne(t, ...(P([m])[0]!.slice(0, 2) as [number, number]), k, (o.balance ?? 0) * d);
}
export function lanterne(t: Toile, x: number, y: number, k = 1, a = 0) { const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }); t.ligne(Q([[-3, 4], [0, 0], [3, 4]]), S[0]!, { tenu: true }); t.forme(Q([[-3.5, 4, 1], [3.5, 4, 1], [4.5, 12, 1], [-4.5, 12, 1]]), OR, { t: .85, epais: 1, tenu: true, suit: true, ancre: [x, y], rot: a, phase: () => 30 }); }

/** Le corbeau. Posé (`aile` absente), ou en vol : `aile` -1..1, de basse à haute, et `bout`, ce que font ses plumes, un peu après. `tete` : il la rentre, px ; `tourne` : il la penche ; `queue` : il la hoche, px ; `souffle` -1..1. */
export function corbeau(t: Toile, x: number, y: number, o: { dir?: 1 | -1; k?: number; aile?: number; bout?: number; tete?: number; tourne?: number; queue?: number; souffle?: number } = {}) {
  const k = o.k ?? 1, d = o.dir ?? 1, { P, f: f0, tient } = repere(x, y, k, d, [-.3, -.9]), f = { ...f0, t: .34, sens: .3 }, N = [S[0]!, S[1]!, NUIT[0]!, NUIT[2]!], h = o.tete ?? 0, r = o.tourne ?? 0, u = o.queue ?? 0, b = o.souffle ?? 0, vole = o.aile !== undefined;
  /** tête et bec tournent ensemble */ const T: Pt = vole ? [12, -10] : [8, -13], R = (p: readonly Pt[]) => place(p.map(([X, Y, c]) => [X - T[0], Y - T[1], c] as Pt), { x: T[0], y: T[1] - h, a: r });
  if (!vole) {
    t.trait(P([[-1, -4], [-1, 0]]), 1.6, 1.6, OCRE, { t: .6, cerne: 0, tenu: true }); t.trait(P([[2, -4], [2, 0]]), 1.6, 1.6, OCRE, { t: .6, cerne: 0, tenu: true });
    t.forme(P([...R([[6, -19], [11, -15], [17, -14, 1], [11, -11]]), [9 + b * .7, -6], [2, -3], [-5, -5], [-16, -1 - u, 1], [-15, -4 - u], [-6 - b * .3, -12 - b * .5], [0, -17 - h * .6 - b * .4]]), N, { ...f, relief: .4 }); t.grave(P([[0, -14 - b * .4], [-4, -8], [-13, -3 - u]]), { clair: NUIT[3], tenu: true });
  } else {
    const q = o.aile!, e = o.bout ?? q, aile = (loin: boolean) => t.forme(P([[4, -9], [-3, -9], [-12 + 3 * q, -9 - 15 * mix(q, e, .5)], [-15 + 2 * e, -9 - 24 * e, 1], [-8 + 2 * e, -9 - 22 * mix(q, e, .8)], [-5, -9 - 23 * mix(q, e, .7), 1], [0, -9 - 18 * mix(q, e, .4)], [5, -9 - 14 * q, 1]].map(([a, b, c]) => [a! + (loin ? 4 : 0), b!, c] as Pt)), N, { ...f, ...tient([2, -9], q > 0 ? -.3 * q : .3 * -q), t: loin ? .12 : .5 }); aile(true);
    t.forme(P([...R([[10, -14], [15, -11], [21, -9, 1], [14, -7]]), [8, -4], [-4, -5], [-18, -3 - u, 1], [-17, -7 - u], [-6, -11]]), N, { ...f, relief: .4 }); aile(false);
  }
  touche(t, place(P(R(vole ? [[13, -11]] : [[8, -15]])), { x: -.5, y: -.5 })[0]!, [[0, 0, OR[2]!]], 120);
}

/** La cloche qu'ils ont pour tête : son bord au repère, 30 px de haut.*/
export function cloche(t: Toile, x: number, y: number, a: number, k = 1, jour: readonly [number, number] = [.8, .3]) {
  const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }), f: Facon = { ancre: [x, y], rot: a, suit: true, tenu: true, jour, epais: Math.max(2, Math.round(5 * k)), sens: 1.4 };
  t.forme(Q([[-3, -31], [0, -35], [3, -31], [3, -28], [-3, -28]]), OR, { ...f, t: .3, epais: 2 }); t.forme(Q([[-14, 0, 1], [-11.5, -9], [-10.5, -19], [-7, -27], [0, -30], [7, -27], [10.5, -19], [11.5, -9], [14, 0, 1], [0, 2.5]]), [S[1]!, ...VERT, CRAIE[2]!], { ...f, t: .46, relief: .5 });
  t.trait(Q([[-12, -5.5], [0, -3.5], [12, -5.5]]), 3 * k, 3 * k, OR, { ...f, t: .5, epais: 1, cerne: 0, phase: (X, Y) => Math.round((X - x) * 7 + (Y - y) * 3) & 255 }); t.grave(Q([[-10.5, -18], [0, -16], [10.5, -18]]), { clair: VERT[2], tenu: true }); if (k > .7) t.grave(Q([[4, -24], [6, -15], [6.5, -9]]), { tenu: true });
}
const PEAU = [S[1]!, S[2]!, S[3]!, CRAIE[0]!, CRAIE[1]!];
export function main5(t: Toile, x: number, y: number, a: number, k: number, f: Facon) { const Q = (p: readonly Pt[]) => place(p, { x, y, a, k }); t.forme(Q([[-2, -3.5], [5, -4], [7, -2], [13, -3.5], [13, -1.5], [8, 0], [13.5, 0], [13.5, 2], [8, 2.2], [12, 4], [11, 5.8], [5, 4.5], [3, 8], [1, 7], [-2, 3.5]]), PEAU, { ...f, suit: true, ancre: [x, y], rot: a, t: .7, epais: 2 }); }

/** L'homme à la cloche, debout et qui marche vers l'avant, 92 px. `p` : sa foulée, 0..1. */
export const PAS_GEANT = PASSANT.pas;
export function geantMarche(t: Toile, x: number, y: number, p: number, o: { dir?: 1 | -1; k?: number; jour?: readonly [number, number] } = {}) {
  // son poids tombe sur le pied qui se pose ; les épaules, la cape et le bronze l'apprennent l'un après l'autre
  const k = o.k ?? 1, d = o.dir ?? 1, { P, f, tient, pend } = repere(x, y, k, d, o.jour ?? [.8, -.2]), a = p * T2, bond = (r: number) => -1.9 * Math.cos(a * 2 - r) - .35 * Math.cos(a * 4 - r * 2), b = bond(0), B: Pt = [-3, -40 - b], E: Pt = [4 + .9 * Math.sin(a * 2 - .9), -66 - bond(.45) * 1.3];
  const jambe = (ph: number, loin: boolean) => {
    const q = ((p + ph) % 1 + 1) % 1, r = (q - .6) / .4, r2 = r * r, r3 = r2 * r, D = PAS_GEANT * .3, V = -PAS_GEANT * .4, c: Pt = q < .6 ? [PAS_GEANT * (.3 - q), 0] : [(2 * r3 - 3 * r2 + 1) * -D + (r3 - 2 * r2 + r) * V + (3 * r2 - 2 * r3) * D + (r3 - r2) * V, -7.5 * Math.sin(Math.PI * r) * (1.25 - .5 * r)];
    /** le talon part le premier, la pointe se pose la dernière */ const pi = q < .5 ? 0 : q < .6 ? .5 * (q - .5) / .1 : .5 - .85 * mix(0, 1, Math.min(1, r * 1.5)) + .35 * Math.max(0, r * 3 - 2), pied = (L: readonly Pt[]) => P(place(L.map(([u, v, e]) => [u - 6, v, e] as Pt), { x: c[0] + 6, y: c[1], a: pi }));
    const h: Pt = [B[0] + 1, B[1] + 4], T = place([[-7, -3.4]], { x: c[0] + 6, y: c[1], a: pi })[0]!, g = plie(h, [T[0] + 1, T[1] - .8], 20, 19, -1); t.trait(P([h, g, T]), 9 * k, 5 * k, PEAU, { ...f, t: loin ? .3 : .62, epais: 3 }); t.forme(pied([[-4, -5], [3, -5], [10, -2], [10, 0, 1], [-4, 0, 1]]), PEAU, { ...f, ...tient(c, pi), t: loin ? .25 : .6, epais: 2 });
  };
  const bras = (s: number, loin: boolean) => { const u = Math.sin(a - .25) * s, e: Pt = [E[0] + (loin ? 4 : -1), E[1] + 3], m: Pt = [E[0] + 6 + 11 * u, E[1] + 40 - Math.abs(u) * 2], c = plie(e, m, 20, 20, 1); t.trait(P([e, c, m]), 7 * k, 4.4 * k, PEAU, { ...f, t: loin ? .28 : .66, epais: 2 }); const [X, Y] = P([m])[0]!; if (d > 0) main5(t, X, Y, 1.35 - .25 * Math.sin(a - .8) * s, .8 * k, { ...f, t: .5 }); };
  bras(1, true); jambe(.5, true); jambe(0, false); const v = (r: number) => 3.2 * Math.sin(a * 2 - .9 - r);
  t.forme(P([[E[0] - 2, E[1] - 5], [E[0] + 8, E[1]], [E[0] + 7, E[1] + 14], [B[0] + 11, B[1] + 2], [B[0] + 12 + v(.2) * .3, B[1] + 16], [B[0] + 4 + v(.3) * .4, B[1] + 20], [B[0] - 3 + v(.5) * .7, B[1] + 26, 1], [B[0] - 9 + v(.7), B[1] + 20], [B[0] - 17 + v(.9) * 1.3, B[1] + 27 + v(1.8) * .3, 1], [B[0] - 17 + v(.3) * .4, B[1] + 2], [E[0] - 15, E[1] + 8]]), [S[0]!, S[1]!, S[2]!, ROUGE[0]!, ROUGE[1]!], { ...f, t: .5, relief: .45, sens: 1.4, local: pend([(E[0] + B[0]) / 2, (E[1] + B[1]) / 2], 0, h => v(.5) * .7 * Math.max(0, h - 14) / 26) });
  t.grave(P([[E[0] - 6, E[1] + 6], [B[0] - 8, B[1] + 2], [B[0] - 9 + v(.6) * .8, B[1] + 18]]), { clair: ROUGE[2], tenu: true }); t.grave(P([[E[0] + 1, E[1] + 10], [B[0] + 2, B[1] + 2], [B[0] + 1 + v(.4) * .5, B[1] + 18]]), { clair: ROUGE[2], tenu: true }); bras(-1, false); const [cx, cy] = P([[E[0] + 9, E[1] + 1]])[0]!; cloche(t, cx, cy, (.13 + .06 * Math.sin(a * 2 - 1.5)) * d, .92 * k, f.jour);
}

/** La mère, son châle rouge, 62 px, les mains données ; `vent` : ce que sa jupe prend, px. */
export function mere(t: Toile, x: number, y: number, o: { dir?: 1 | -1; mains: readonly [Pt, Pt]; k?: number; vent?: number; /** elle se hausse, px */ hausse?: number }) {
  const k = o.k ?? 1, { P, f, pend } = repere(x, y, k, o.dir ?? 1, [-.6, -.7]), v = o.vent ?? 0, z = o.hausse ?? 0, U = (L: readonly Pt[]) => P(L.map(([X, Y, c]) => [X, Y - z, c] as Pt)), bras = (m: Pt, loin: boolean) => { const e: Pt = [loin ? 4 : 0, -42 - z]; t.trait(P([e, plie(e, m, 12, 12, 1), m]), 5 * k, 3.4 * k, loin ? OCRE : ROUGE, { ...f, t: loin ? .3 : .62, epais: 2 }); const [X, Y] = P([m])[0]!; touche(t, [X - .5, Y - .5], [[0, 0, CRAIE[2]!], [1, 0, CRAIE[2]!], [0, 1, CRAIE[2]!], [1, 1, CRAIE[2]!]]); };
  bras(o.mains[1], true); t.forme(P([[-6, -38 - z], [6, -38 - z], [9, -18], [14 + v, 0, 1], [-13 + v * .4, 0, 1], [-8, -20]]), OCRE, { ...f, t: .42, sens: 1.5, local: pend([0, -38 - z], 0, h => v * .7 * h / 38) }); t.grave(P([[-2, -28], [-5 + v * .5, -2]]), { clair: OCRE[3], tenu: true }); t.grave(P([[3, -28], [6 + v * .6, -2]]), { clair: OCRE[3], tenu: true });
  t.forme(U([[-5, -46], [5, -46], [9, -36], [5, -26], [-3, -24], [-10, -28], [-9, -38]]), ROUGE, { ...f, t: .55 }); t.forme(U([[6, -52], [5, -59], [-1, -62], [-7, -58], [-8, -51], [-3, -45], [4, -46]]), CRAIE, { ...f, t: .6 }); t.forme(U([[6, -56], [2, -62], [-4, -64], [-10, -59], [-13, -53], [-9, -49], [-5, -50], [-3, -56]]), [S[0]!, S[1]!, S[2]!, S[3]!], { ...f, t: .5 }); bras(o.mains[0], false);
}
