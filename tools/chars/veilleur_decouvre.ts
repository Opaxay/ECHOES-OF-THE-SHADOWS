/**
 * IL N'Y A PERSONNE DANS LE LIT. Sa main s'enfonce dans le traversin, il tire la couverture, il le soulève : ça pend, c'est vide. Il le repose, il cherche encore, et il se lève. Puis, dans l'allée, il s'arrête et tend l'oreille, il appelle, il renonce.
 * Une seule scène par lieu, pieds compris (chambre_scene.ts) : elle part de son sommeil à genoux et finit en marche ; les autres commencent et finissent en marche. Instants : src/art/decouvre.ts. Planche à part, `decouvre`.
 */
import { noise, ramp } from '../paint/kit';
import { DECOUVRE as D, REPOSE } from '../../src/art/decouvre';
import { CHEVET as C } from '../../src/art/chevet';
import { ACTEUR } from '../../src/art/gestes';
import { SQUASH } from '../../src/art/stride';
import { COIFFE, L_CHEVET, REPOS, freine, part, type Mains } from './chambre_lieux';
import { allant, cuire, fil, foulees, jambesDe, lacetDe, melange, phase, poseA, repos, versCorps, type Appui, type Fil, type Marche, type Racine, type Scene } from './chambre_scene';
import { TAU, aim, at, child, deg, dir, lerp, mix, smooth, type Bone, type V } from './math';
import type { CMat, Mesh } from './mesh';
import { belleOiseau } from './oiseau';
import type { Jobs } from './types';
import { STAND, dosDe, vrig, type VPose } from './veilleur';
import { A as CHAMBRE, DORT } from './veilleur_chambre';

const O = C.oreiller, MAT = C.matelas, TETE = C.tete + C.cloche, L = D.lit, G = ACTEUR.pas, V0 = ACTEUR.allure;
const plus = <X extends object>(l: Fil<X>, d: number): Fil<X> => l.map(([t, p, e]) => [t + d, p, e] as const);

// ───── le traversin ─────
/** De la toile bourrée, et rien dedans qui se tienne : une chaîne. Le premier maillon est dans son poing ; le reste traîne sur le matelas, se dégage, pend, se balance, et se recouche par les pieds. Repère du modèle, px. */
/** GUIDE : il le recouche les pieds devant. FIL : il pend devant le lit, en plein jour. Entre les deux il y a l'ombre de la traverse : il la passe maillon par maillon, elle court le long de la toile au lieu de le noircir d'un coup. */
const LONG = 38, MAILLES = 13, MAILLE = LONG / (MAILLES - 1), SOL_LIT = MAT + 5, LOURD = 760, GUIDE = 620, FIL = -4 / SQUASH, BORD_SUD = -3 / SQUASH;
const couche = (i: number): V => [REPOSE.x - LONG / 2 + i * MAILLE, REPOSE.y / SQUASH, SOL_LIT];
/** `poing(t)` : où est sa paume. De l'instant où il le prend à celui où il le repose. */
function chaine(poing: (t: number) => V): (t: number) => V[] {
  const H = 1 / 240, n = Math.round((L.pose - L.prend) / H), q = Array.from({ length: MAILLES }, (_, i) => couche(i)), avant = q.map(v => [...v] as V), film: V[][] = [], A = poing(L.prend);
  for (let k = 0; k <= n; k++) {
    const t = L.prend + k * H, m = poing(t), dans = smooth(0, .12, t - L.prend), rend = smooth(L.pose - .42, L.pose - .02, t), pend = (u: number) => smooth(L.prend + .08 + .3 * u, L.prend + .4 + .3 * u, t) * (1 - smooth(L.pose - .35 - .25 * u, L.pose - .05 - .25 * u, t));
    for (let i = 1; i < MAILLES; i++) { const v = q[i]!, o = avant[i]!, lit = v[2] < SOL_LIT + .4 && v[1] < BORD_SUD, f = lit ? .95 : .988; const d: V = [(v[0] - o[0]) * f, (v[1] - o[1]) * f, (v[2] - o[2]) * (lit ? .9 : .988)]; avant[i] = [...v] as V; const u = i / (MAILLES - 1), pied = smooth(L.baisse, L.baisse + .3, t) * u; q[i] = [v[0] + d[0] + (couche(i)[0] - v[0]) * pied * GUIDE * H * H, v[1] + d[1] * .97 + (lerp(REPOSE.y / SQUASH, FIL, pend(u)) - v[1]) * .05, v[2] + d[2] - LOURD * H * H]; }
    q[0] = [lerp(couche(0)[0], m[0], dans), lerp(couche(0)[1], m[1], dans), lerp(couche(0)[2], m[2], dans)];
    for (let r = 0; r < 24; r++) {
      for (let i = 1; i < MAILLES; i++) { const a = q[i - 1]!, b = q[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6, e = (d - MAILLE) / d, ka = i === 1 ? 0 : .5; for (const j of [0, 1, 2] as const) { const g = (b[j] - a[j]) * e; a[j] += g * ka; b[j] -= g * (1 - ka); } }
      // la bourre : il plie, il ne casse pas ; au lien, il plie davantage
      for (let i = 2; i < MAILLES; i++) { const a = q[i - 2]!, b = q[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6, min = MAILLE * (i === (MAILLES + 1) / 2 ? 1.72 : 1.9); if (d >= min) continue; const e = (d - min) / d, ka = i === 2 ? 0 : .5; for (const j of [0, 1, 2] as const) { const g = (b[j] - a[j]) * e; a[j] += g * ka; b[j] -= g * (1 - ka); } }
      for (let i = 4; i < MAILLES; i++) { const a = q[i - 4]!, b = q[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6, min = MAILLE * 2.9; if (d >= min) continue; const e = (d - min) / d * .5, ka = i === 4 ? 0 : .5; for (const j of [0, 1, 2] as const) { const g = (b[j] - a[j]) * e; a[j] += g * ka; b[j] -= g * (1 - ka); } }
      for (let i = 1; i < MAILLES; i++) if (q[i]![1] < BORD_SUD && q[i]![2] < SOL_LIT) q[i]![2] = SOL_LIT;
    }
    film.push(q.map((v, i) => { const c = couche(i); return [lerp(v[0], c[0], rend), lerp(v[1], c[1], rend), lerp(v[2], c[2], rend)] as V; }));
  }
  void A; return t => (t <= L.prend ? q.map((_, i) => couche(i)) : t >= L.pose ? q.map((_, i) => couche(i)) : film[Math.min(n, Math.round((t - L.prend) / H))]!);
}
const LINGE = ramp('2c2a4a 545070 847e92 b0aaac d2ccc2 eae4d6'), raie = (u: number) => Math.abs(((u * 9) % 1) - .5) < .13, pli = (v: number, u: number) => noise(v * .9, u * 5, 7) - .5;
/** De la toile à matelas, rayée, froncée aux deux bouts : rien qui ressemble à un bras ou à une jambe. */
const TOILE: CMat = { ramp: LINGE, base: .7, form: 1.2, tex: (u, v) => (raie(u) ? -.34 : 0) + pli(v, u) * .2 }, LIEN: CMat = { ramp: ramp('2c2a4a 3e3a5a 545070 847e92'), base: .4, form: .8 };
/** `bord` : la couverture le cache encore à l'est de là. */
function boudin(m: Mesh, l: V[], bord = 99) {
  const n = 30, en = (u: number): V => { const x = Math.max(0, Math.min(MAILLES - 1.0001, u * (MAILLES - 1))), i = Math.floor(x), f = x - i, P = (k: number) => l[Math.max(0, Math.min(MAILLES - 1, k))]!, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], g = (j: 0 | 1 | 2) => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3); return [g(0), g(1), g(2)]; };
  const pts = Array.from({ length: n + 1 }, (_, i) => en(i / n)), k = pts.findIndex(q => q[0] > bord), vu = k < 0 ? pts : pts.slice(0, k); if (vu.length < 2) return;
  const r = (i: number) => { const u = Math.abs(2 * i / n - 1); return 5.2 * (u > .97 ? .72 : u > .86 ? .5 : u > .76 ? .86 : 1); };
  m.tube(vu, t => r(t * (vu.length - 1)), TOILE, 14); if (k < 0 || k > n / 2 + 1) m.tube([.46, .5, .54].map(en), 4.9, LIEN, 14);
}

// ───── au lit ─────
const poser = (p: VPose, m: Mains, r: Racine): VPose => { const d = versCorps(r, m.dx, m.dy, m.dz), g = versCorps(r, m.gx, m.gy, m.gz); return { ...p, rx: lerp(p.rx, d[0], m.d), ry: lerp(p.ry, d[1], m.d), rz: lerp(p.rz, d[2], m.d), lx: lerp(p.lx, g[0], m.g), ly: lerp(p.ly, g[1], m.g), lz: lerp(p.lz, g[2], m.g) }; };
/** Chaque main n'a qu'une chose à faire. La droite pèse, prend le traversin par le bout qu'elle caressait, le sort, le repose. La gauche ouvre la couverture, puis s'appuie au bord du lit et n'en bouge plus. */
const DROITE: Fil<Mains> = [[0, { ...REPOS, d: 1, ...COIFFE }], [.1, { dz: TETE + 2.6 }], [L.creux, { dz: TETE - 3.5 }, 'choc'], [L.encore - .22, { dz: TETE - 2 }], [L.encore, { dz: TETE - 8.5 }, 'choc'], [L.tire, { dx: O.x - 9.5, dy: O.y + 2, dz: TETE - 8.5 }, 'stop'],
  [L.ouvert - .1, { dx: 20, dy: -9, dz: TETE - 5 }], [L.prend - .1, { dx: 17, dy: -10, dz: MAT + 8 }, 'stop'], [L.prend + .08, { dx: 17, dy: -10, dz: MAT + 8.5 }, 'stop'],
  [L.prend + .4, { dx: 21, dy: -8, dz: MAT + 23 }], [L.haut - .2, { dx: 35, dy: -6, dz: 51 }], [L.haut, { dx: 39, dy: -6, dz: 55 }, 'stop'], [L.secoue - .16, { dx: 39, dy: -6, dz: 53 }, 'stop'], [L.secoue, { dx: 40, dz: 58 }], [L.secoue + .16, { dx: 39, dz: 53.5 }, 'stop'], [L.baisse, { dx: 39, dy: -6, dz: 53 }, 'stop'],
  [L.baisse + .26, { dx: 43, dy: -7, dz: 51 }], [L.baisse + .55, { dx: 36, dy: -9, dz: 38 }], [L.pose - .18, { dx: 23, dy: -10, dz: 24 }], [L.pose, { dx: 18, dy: -10, dz: MAT + 8.5 }, 'stop'], [L.pose + .1, { dx: 18, dy: -9, dz: MAT + 10 }], [L.cherche + .1, { dx: 20, dy: -5, dz: MAT + 11 }, 'stop'], [L.leve, { d: 1, dy: -5, dz: MAT + 11 }], [L.leve + .22, { d: 0, dz: MAT + 14 }]];
const GAUCHE: Fil<Mains> = [[0, REPOS], [L.comprend, { g: 0, gx: 24, gy: -17, gz: MAT + 16 }], [L.tire - .04, { g: 1, gx: C.drap.a - 7, gy: -17, gz: MAT + 8 }, 'stop'], [L.ouvert, { gx: C.drap.de - 7, gz: MAT + 8 }, 'stop'], [L.ouvert + .16, { gz: MAT + 12 }], [L.prend + .1, { g: 1, gx: 38, gy: -20, gz: MAT + 6 }, 'choc'], [L.leve, { g: 1, gx: 38, gy: -20, gz: MAT + 6 }], [L.leve + .22, { g: 0, gz: MAT + 12 }]];
/** La tête d'abord se relève : il ne dort plus. Le corps suit ce que font ses mains. */
const AU_LIT: Fil<VPose> = [[0, { ...DORT, rh: 0, lh: 0 }], [.14, { ...DORT, bp: 46, rh: 1 }], [L.comprend, { lh: 0 }], [L.creux, { lean: 33, bp: 44 }, 'choc'], [L.creux + .3, { lean: 31, bp: 33 }], [L.encore - .2, { lean: 29, bp: 27, br: 6, by: 4, rb: -24, rc: .2 }], [L.encore, { lean: 36, bp: 31, rb: -30, rc: .05, hz: 14.4 }, 'choc'], [L.comprend, { lean: 33, bp: 12, br: 0, by: -2, hz: 14.6 }, 'stop'],
  [L.tire - .04, { lean: 32, bp: 20, hz: 15.4, hy: -6, rc: .1, rb: -22, lc: .1, lb: -12, lh: 1, coude: .6, side: 2 }], [L.tire + .06, { lc: .95 }], [L.ouvert, { lean: 42, bp: 30, hz: 17, hy: -3, hpitch: 11, lc: .95, lb: -16, rb: -14 }], [L.ouvert + .16, { lc: .1 }], [L.prend - .1, { lean: 38, bp: 42, rc: .2, rb: 0, side: 2, lb: -10 }], [L.prend + .08, { rc: 1.3, rb: 16, lean: 39, bp: 43, hz: 16 }, 'choc'],
  [L.prend + .34, { lean: 30, bp: 34, hz: 16, hy: -5 }], [L.haut, { lean: 13, bp: 15, hz: 16, hy: -7, hpitch: 6, side: 0, twist: -8, br: 0, by: -8, rb: 58, coude: .3, elb: .5 }, 'stop'], [L.secoue - .16, { lean: 14, bp: 22 }], [L.secoue, { lean: 11.5, bp: 20 }], [L.secoue + .2, { lean: 14, bp: 27, br: 4 }], [L.baisse, { lean: 15, bp: 35, br: 10, by: -12, rb: 58 }, 'stop'],
  [L.baisse + .32, { lean: 30, bp: 34, br: 4, hpitch: 10 }], [L.pose, { hz: 15.4, hy: -4, lean: 39, bp: 44, twist: 0, br: 0, by: -4, rc: 1.3, rb: 16, coude: .6 }, 'stop'], [L.pose + .16, { rc: .15, rb: -14 }], [L.cherche, { lean: 34, bp: 30, by: -4 }], [L.cherche + .32, { lean: 29, bp: 6, by: 26, br: 0 }, 'stop'], [L.leve, { lean: 30, bp: 8, by: 20, rb: -14, rh: 1, lh: 1, lb: -10, side: 0, twist: 0, lc: .2 }], [L.leve + .4, { rh: 0, lh: 0 }]];
const PAUME: V = [0, -2.2, 5.6];
export function auLit(): { s: Scene; t: () => number; toile: (t: number) => V[] } {
  const s = part({ ...CHAMBRE.part, fin: L.fin - L.leve, sortie: ACTEUR.sortie }, L.leve, G, V0), corps = fil<VPose>(STAND, [...AU_LIT, ...plus(CHAMBRE.leve, L.leve)]), droite = fil<Mains>(REPOS, DROITE), gauche = fil<Mains>(REPOS, GAUCHE), va = (phi: number) => allant(phi, CHAMBRE.allant, G, 0, CHAMBRE.allure); let la = 0;
  const mains = (t: number): Mains => { const d = droite(t), g = gauche(t); return { d: d.d, dx: d.dx, dy: d.dy, dz: d.dz, g: g.g, gx: g.gx, gy: g.gy, gz: g.gz }; }, racine = (t: number): Racine => (t < L.leve ? { x: 0, y: 0, lacet: L_CHEVET, jambes: L_CHEVET } : s.racine(t));
  const scene: Scene = { avant: 2.4, racine, pieds: s.pieds, tinte: t => { la = t; return 0; }, corps: t => { const u = Math.max(0, t), r = racine(u); return poser(melange(corps(u), va(phase(s.marche, u)), smooth(L.leve + CHAMBRE.reprend[0], L.leve + CHAMBRE.reprend[1], u)), mains(u), r); } };
  /** sa paume, là où ses doigts se referment : le bras peut manquer un peu la cible, la toile, elle, ne quitte pas le poing */
  const poing = (t: number): V => { const p = poseA(scene, t), r = vrig(p, 0, racine(t).jambes), w = r.ha[0]; return at(child({ ...aim(r.el[0], w, dosDe(r, p, 0)), o: w }, [0, 0, 0], 0, -p.rb * deg, 0), PAUME); };
  return { t: () => la, toile: chaine(poing), s: scene };
}

// ───── dans l'allée ─────
/** Il vient du sud, et l'oreille se tend de profil : sa cloche penchée vers le nord, la main ouverte à côté. */
const NORD = -Math.PI / 2, SUD = Math.PI / 2, L_N = lacetDe(NORD), L_O = lacetDe(Math.PI), L_S = lacetDe(SUD), J_N = jambesDe(NORD) > 0 ? jambesDe(NORD) - 360 : jambesDe(NORD), SA = CHAMBRE.allure, VA = CHAMBRE.allant;
const ECOUTE: VPose = { ...STAND, hz: 31.4, hy: -1, hpitch: 6, lean: 27, side: -9, twist: -7, bp: 17, br: -25, by: -17, rx: -19, ry: 17, rz: 46, rc: .08, rb: -26, lx: 13, ly: 15, lz: 23, lc: .35, lb: 6, elb: .7, coude: .25 };
const respire = (p: VPose, t: number): VPose => { const u = t / D.tient * TAU, b = Math.sin(u), k = .5 - .5 * Math.cos(u); return { ...p, hz: p.hz + .35 * b, lean: p.lean - .9 * b, bp: p.bp + 1.6 * Math.sin(u - .5) + .77, by: p.by - 8 * k, br: p.br - 4 * k, rz: p.rz + .6 * b, rc: p.rc + .12 * k }; };
type Tour = { l: number; j: number };
/** Où la marche pose ce pied, à cette phase-là. */
const en = (m: Marche, i: 0 | 1, phi: number) => { const M = { ...m, s: (t: number) => t, s0: 0 }, q = foulees(i, M, -400, 400).reduce((a, b) => (Math.abs(phase(M, b.t1) - phi) < Math.abs(phase(M, a.t1) - phi) ? b : a)); return { x: q.x, y: q.y, lacet: q.lacet }; };
/** D'un point à l'autre, avec la vitesse qu'il a à chaque bout. */
const file = (t0: number, t1: number, b: number, vb: number) => (t: number) => { const h = t1 - t0, u = Math.max(0, Math.min(1, (t - t0) / h)), u2 = u * u, u3 = u2 * u; return b * (3 * u2 - 2 * u3) + vb * h * (u3 - u2) + (t > t1 ? vb * (t - t1) : 0); };
const sur = (racine: (t: number) => Racine, pieds: [Appui[], Appui[]], corps: (t: number) => VPose, o: Partial<Scene> = {}): Scene => ({ avant: 1.6, racine, pieds, corps, ...o }), ici: [Appui[], Appui[]] = [[repos(0, 0, 0, L_O, -9, -9)], [repos(1, 0, 0, L_O, -9, -9)]], plante = (): Racine => ({ x: 0, y: 0, lacet: L_O, jambes: L_O });
function arrive(): Scene {
  const E = D.arrive.px, m: Marche = { g: G, cap: NORD, x: 0, y: E, s: freine(V0, E), s0: 0, phi0: 0 }, d = foulees(0, m, -3, .001), g = foulees(1, m, -3, .001); let a = 0; while (phase(m, a) < .14) a += .002;
  g.push(repos(1, 0, 3, L_N, a, a + .34), repos(1, 0, 0, L_O, .92, 1.22, { leve: 2.4 })); d.push(repos(0, 0, 0, -96, .5, .88));
  const t = fil<Tour>({ l: L_N, j: J_N }, [[.1, {}], [.6, { l: -140, j: -142 }], [1.14, { l: L_O, j: L_O }]]), c = fil<VPose>({ ...VA }, [[0, {}], [.45, { hz: 33.4, lean: 15, bp: 6, rz: 30 }], [.85, { hz: 33.6, lean: 14, bp: 3, br: -6, by: -14, rx: -18, ry: 15, rz: 36, rc: .15, elb: .6 }], [1.35, { ...ECOUTE, br: -27, lean: 28.5 }], [D.arrive.fin, ECOUTE, 'stop']]);
  return sur(u => { const q = t(u); return { x: 0, y: E - m.s(u), lacet: q.l, jambes: q.j }; }, [d, g], u => melange(allant(phase(m, u), VA, G, NORD, SA), c(u), smooth(.08, .7, u)), { avant: 2.4 });
}
/** Il se redresse, sa cloche part en arrière, et retombe : un coup. Puis il écoute ce qui répond. */
const APPELLE: Fil<VPose> = [[0, ECOUTE], [.3, { hz: 34.4, hy: 0, hpitch: 1, lean: 8, side: 0, twist: 0, bp: -13, br: 0, by: -6, up: 3, rz: 32, rc: .3, rb: 0, coude: 0 }, 'stop'], [D.appelle.glas, { bp: 15, lean: 15, hz: 33.4 }, 'choc'], [.62, { bp: 5, lean: 13 }], [.85, { bp: 9, up: 1 }], [1.35, { ...ECOUTE, br: -27, lean: 28.5, up: 0 }], [D.appelle.fin, ECOUTE, 'stop']];
/** Rien. Sa main retombe, sa cloche aussi, il reste un instant ainsi ; puis il se retourne vers la chambre. */
const RENTRE: Fil<VPose> = [[0, ECOUTE], [.3, { lean: 20, side: -2, br: -8, by: -6, bp: 15, rz: 33, ry: 13, rc: .3, rb: 0, coude: 0, hz: 32.6 }], [D.rentre.soupir + .25, { lean: 31, side: 0, twist: 0, br: 0, by: 0, bp: 43, hz: 30.6, hpitch: 8, rx: -12, ry: 15, rz: 24, lx: 12, ly: 14, lz: 22.5, rc: .35, elb: .4 }, 'stop'], [1.05, { bp: 44.5, lean: 31.6 }], [1.5, { bp: 36, lean: 25, hz: 32 }], [D.rentre.fin, { ...VA, bp: VA.bp + 12 }]];
function rentre(): Scene {
  const R = D.rentre, d = 1.1, e = R.fin, h = e - d, m: Marche = { g: G, cap: SUD, x: 0, y: R.px, s: t => V0 * (t - e), s0: 0, phi0: .5 }, t = fil<Tour>({ l: L_O, j: L_O }, [[d - .05, {}], [d + .62 * h, { l: L_S, j: 0 }]]), y = file(d + .2 * h, e, R.px, V0), c = fil<VPose>(ECOUTE, RENTRE);
  const D0 = [...ici[0], repos(0, 0, 1, -24, d, d + .3 * h, {}), { t0: d + .54 * h, t1: d + .82 * h, ...en(m, 0, 0) }], G0 = [...ici[1], repos(1, 0, 3, L_S, d + .28 * h, d + .56 * h), { t0: d + .76 * h, t1: e, ...en(m, 1, .5) }];
  return sur(u => { const q = t(u); return { x: 0, y: y(u), lacet: q.l, jambes: q.j }; }, [D0, G0], u => melange(c(u), allant(phase(m, u), VA, G, SUD, SA), smooth(d + .55 * h, e, u)));
}
/** Là ! Sa cloche se tourne d'un coup vers le nord, il se redresse, et il y va. */
const PART: Fil<VPose> = [[0, ECOUTE], [.13, { lean: 13, side: -3, bp: 2, br: -7, by: -52, hz: 34, up: 2.5, rc: 0, rz: 42 }, 'stop'], [.34, { by: -54, bp: 3 }], [.7, { ...VA, by: -14, bp: 8, up: 0, side: 0 }], [D.part.fin, VA]];
function pars(): Scene {
  const P = D.part, d = .3, e = P.fin, h = e - d, m: Marche = { g: G, cap: NORD, x: 0, y: -P.px, s: t => V0 * (t - e), s0: 0, phi0: .5 }, t = fil<Tour>({ l: L_O, j: L_O }, [[d - .1, {}], [d + .6 * h, { l: L_N, j: J_N }]]), y = file(d + .1 * h, e, -P.px, -V0), c = fil<VPose>(ECOUTE, PART);
  const D0 = [...ici[0], repos(0, 0, -1, -150, d, d + .32 * h, {}), { t0: d + .52 * h, t1: d + .82 * h, ...en(m, 0, 0) }], G0 = [...ici[1], repos(1, 0, -3, L_N, d + .26 * h, d + .56 * h), { t0: d + .74 * h, t1: e, ...en(m, 1, .5) }];
  return sur(u => { const q = t(u); return { x: 0, y: y(u), lacet: q.l, jambes: q.j }; }, [D0, G0], u => melange(c(u), allant(phase(m, u), VA, G, NORD, SA), smooth(d + .4 * h, e - .1, u)));
}

const FPS = D.fps;
export const decouvreJobs = (): Jobs => ({
  chevet_vide: () => { const { s, t, toile } = auLit(); return cuire(s, 0, L.fin, FPS, { tete: ((m: Mesh, b: Bone) => { belleOiseau(m, b); const u = t(); if (u >= L.tire && u < L.pose - .001) boudin(m, toile(u), u < L.prend + .1 ? C.drap.a + (C.drap.de - C.drap.a) * smooth(L.tire, L.ouvert, u) : 99); }) as never }); },
  decouvre_arrive: () => cuire(arrive(), 0, D.arrive.fin, FPS),
  decouvre_tient: () => cuire(sur(plante, ici, t => respire(ECOUTE, t)), 0, D.tient, FPS / 2, { boucle: true }),
  decouvre_appelle: () => { const c = fil<VPose>(ECOUTE, APPELLE); return cuire(sur(plante, ici, t => c(Math.max(0, t)), { tinte: t => (t > D.appelle.glas && t < D.appelle.glas + .24 ? (Math.floor(t * 30) & 1 ? 1 : -1) * 1.1 : 0) }), 0, D.appelle.fin, FPS); },
  decouvre_rentre: () => cuire(rentre(), 0, D.rentre.fin, FPS),
  decouvre_part: () => cuire(pars(), 0, D.part.fin, FPS),
});
