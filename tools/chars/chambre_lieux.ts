/**
 * LA CHAMBRE, VUE DE SES PIEDS : d'où il arrive, où il s'incline, où il s'agenouille, par où il repart. Son corps, lui, est écrit dans veilleur_chambre.ts.
 * Tout est compté depuis la tête du petit lit (CHEVET), en px de l'écran et en secondes. Les instants que le jeu doit connaître : src/art/gestes.ts.
 */
import { CHEVET as C } from '../../src/art/chevet';
import { ACTEUR, ENTREE, SALUE, SORTIE, drapLisse } from '../../src/art/gestes';
import { LEG_DIRS, type Gait } from '../../src/art/stride';
import { TAU, lerp, smooth } from './math';
import { belleOiseau } from './oiseau';
import { allant, cuire, fil, foulees, genou, jambesDe, lacetDe, melange, phase, repos, versCorps, type Appui, type Fil, type Marche, type Racine, type Scene } from './chambre_scene';
import type { Jobs } from './types';
import { STAND, type VEnv, type VPose } from './veilleur';
import { bake, leg, type Act } from './veilleur_clips';

export { SALUE };
/** Son buste quand il s'incline, et quand il est à genoux. */
export const L_SALUE = lacetDe(0), L_CHEVET = ((lacetDe(C.cap) % 360) + 360) % 360, OUEST = lacetDe(Math.PI);
/** Du pas de marche à l'arrêt : `d` px, à `v` px/s au départ, freiné tout du long. */
export const freine = (v: number, d: number) => { const T = 2 * d / v; return (t: number) => (t <= 0 ? v * t : t >= T ? d : v * t - v * t * t / (2 * T)); };
export interface Trajet { racine: (t: number) => Racine; pieds: [Appui[], Appui[]]; marche: Marche }

/** Il arrive par l'est, se retourne vers le lit en deux pas, et n'a plus qu'à s'incliner. `v` : son allure ; `k` : combien il prend son temps pour se tourner. */
export function arriveLit(g: Gait, v: number, k = 1): Trajet {
  const E = ENTREE.lit, m: Marche = { g, cap: Math.PI, x: SALUE.x + E, y: SALUE.y, s: freine(v, E), s0: 0, phi0: 0 }, D = foulees(0, m, -3, .001), G = foulees(1, m, -3, .001), leve = (phi: number) => { let t = 0; while (phase(m, t) < phi) t += .002; return t; }, a = leve(.14), { x, y } = SALUE;
  G.push(repos(1, x + 2, y, 8, a, a + .33 * k), repos(1, x, y, L_SALUE, .84 * k, 1.12 * k, { leve: 2.4 })); D.push(repos(0, x, y, L_SALUE, .45 * k, .8 * k));
  const t = fil<{ l: number; j: number }>({ l: OUEST, j: jambesDe(Math.PI) }, [[.06, {}], [.5 * k, { l: 4, j: -4 }], [1.02 * k, { l: L_SALUE, j: L_SALUE }]]);
  return { marche: m, pieds: [D, G], racine: u => { const q = t(u); return { x: m.x - m.s(u), y, lacet: q.l, jambes: q.j }; } };
}
/** Chez le voisin : il débouche du seuil en biais, et n'a qu'un quart de tour à faire. */
export function arriveVoisin(g: Gait, v: number, k = 1): Trajet {
  const cap = Math.PI / 4, E = ENTREE.voisin, c = Math.SQRT1_2, m: Marche = { g, cap, x: SALUE.x - E * c, y: SALUE.y - E * c, s: freine(v, E), s0: 0, phi0: 0 }, D = foulees(0, m, -3, .001), G = foulees(1, m, -3, .001), { x, y } = SALUE; let a = 0; while (phase(m, a) < .14) a += .002;
  G.push(repos(1, x, y, L_SALUE, a, a + .36 * k)); D.push(repos(0, x, y, L_SALUE, .56 * k, .86 * k));
  const t = fil<{ l: number; j: number }>({ l: lacetDe(cap), j: jambesDe(cap) }, [[.1, {}], [.8 * k, { l: L_SALUE, j: L_SALUE }]]); return { marche: m, pieds: [D, G], racine: u => { const q = t(u), s = m.s(u) * c; return { x: m.x + s, y: m.y + s, lacet: q.l, jambes: q.j }; } };
}
/** Hermite : d'un point à l'autre, avec la vitesse qu'il a à chaque bout. */
const file = (t0: number, a: number, va: number, t1: number, b: number, vb: number) => (t: number) => { const h = t1 - t0, u = Math.max(0, Math.min(1, (t - t0) / h)), u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + va * h * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * h * (u3 - u2) + (t > t1 ? vb * (t - t1) : 0); };

/** Il quitte le voisin : le pied de notre côté part le premier, il se retourne par devant, et le pas suivant est déjà un pas de marche. `d` : l'instant où il se met à tourner ; `e` : celui où le jeu prend la suite. */
export function quitteVoisin(g: Gait, v: number, d: number, e: number): Trajet {
  const { x, y } = SALUE, X = x - SORTIE.voisin, m: Marche = { g, cap: Math.PI, x: X, y, s: t => v * (t - e), s0: 0, phi0: .5 }, h = e - d, D = [repos(0, x, y, L_SALUE, -9, -9)], G = [repos(1, x, y, L_SALUE, -9, -9)];
  // phase 0,5 : le gauche touche à la sortie ; le droit porte depuis un demi-cycle
  D.push(repos(0, x - 3, y, 12, d, d + .3 * h, {}), { t0: d + .52 * h, t1: d + .8 * h, ...en(m, 0, 0) }); G.push(repos(1, x - 5, y + 2, -34, d + .26 * h, d + .54 * h), { t0: d + .74 * h, t1: e, ...en(m, 1, .5) });
  const t = fil<{ l: number; j: number }>({ l: L_SALUE, j: L_SALUE }, [[d - .12, {}], [d + .42 * h, { l: 0, j: 0 }], [d + .86 * h, { l: OUEST, j: jambesDe(Math.PI) }]]), px = file(d + .1 * h, x, 0, e, X, -v); return { marche: m, pieds: [D, G], racine: u => { const q = t(u); return { x: px(u), y, lacet: q.l, jambes: q.j }; } };
}
/** Où la marche pose ce pied, à cette phase-là. */
const en = (m: Marche, i: 0 | 1, phi: number) => { const w = foulees(i, { ...m, s: t => t, s0: 0, phi0: m.phi0 }, -400, 400), q = w.reduce((a, b) => (Math.abs(phase({ ...m, s: t => t }, b.t1) - phi) < Math.abs(phase({ ...m, s: t => t }, a.t1) - phi) ? b : a)); return { x: q.x, y: q.y, lacet: q.lacet }; };

/** Du salut à la tête du lit : deux pas de côté en se tournant vers l'oreiller, un genou, puis l'autre. Instants comptés du moment où il se relève. */
export interface Vient { /** le pied gauche part, se pose ; le droit part, se pose */ pas: [number, number, number, number]; /** chaque genou : quand le pied recule, quand l'orteil touche */ droit: [number, number]; gauche: [number, number]; /** le buste : quand il se met à tourner, dépasse un peu le lit, y revient */ tour: [number, number, number]; outre: number; corps: [number, number] }
export function vient(q: Vient, z: number): { racine: (t: number) => Racine; pieds: [Appui[], Appui[]] } {
  const { x, y } = SALUE, [a, b, c, d] = q.pas, L = L_CHEVET, D = [repos(0, x, y, L_SALUE, -9, -9)], G = [repos(1, x, y, L_SALUE, -9, -9), repos(1, 0, 0, L, z + a, z + b)];
  if (d > c) D.push(repos(0, 0, 0, L, z + c, z + d)); D.push(genou(0, 0, 0, L, z + q.droit[0], z + q.droit[1], d > c ? {} : { leve: 4 })); G.push(genou(1, 0, 0, L, z + q.gauche[0], z + q.gauche[1]));
  const t = fil<{ l: number }>({ l: L_SALUE }, [[z + q.tour[0], {}], [z + q.tour[1], { l: L + q.outre }], [z + q.tour[2], { l: L }]]), p = fil<{ k: number }>({ k: 0 }, [[z + q.corps[0], {}], [z + q.corps[1], { k: 1 }]]);
  return { pieds: [D, G], racine: u => { const k = p(u).k, l = t(u).l; return { x: x * (1 - k), y: y * (1 - k), lacet: l, jambes: l }; } };
}
/** Il se relève et s'en va vers l'est, devant le lit. Le pied droit se pose devant lui, le gauche pousse, et le pas d'après est un pas de marche. Instants depuis `z`. */
export interface Part { /** le pied droit part, se pose à plat */ pied: [number, number]; ou: [number, number, number]; /** des pas de rien, avant : quel pied, quand il part, se pose, où */ petits?: readonly (readonly [0 | 1, number, number, number, number])[]; /** le gauche quitte le sol, se pose */ gauche: [number, number]; droit: number; tour: [number, number]; /** quand le corps se met en route */ va: number; /** le jeu prend la suite */ fin: number; /** où */ sortie: { x: number; y: number } }
export function part(q: Part, z: number, g: Gait, v: number): Trajet {
  const { x: X, y: Y } = q.sortie, m: Marche = { g, cap: 0, x: X, y: Y, s: t => v * (t - z - q.fin), s0: 0, phi0: 0 }, L = L_CHEVET, D = [genou(0, 0, 0, L, -9, -9), repos(0, q.ou[0], q.ou[1], q.ou[2], z + q.pied[0], z + q.pied[1], { leve: 5 }), { t0: z + q.droit, t1: z + q.fin, ...en(m, 0, 0) }], G = [genou(1, 0, 0, L, -9, -9), { t0: z + q.gauche[0], t1: z + q.gauche[1], ...en(m, 1, -.5) }];
  for (const [i, a, b, x, y] of q.petits ?? []) { const l = i ? G : D; l.splice(l.length - 1, 0, repos(i, x, y, lacetDe(0), z + a, z + b)); }
  const t = fil<{ l: number; j: number }>({ l: L, j: L }, [[z + q.tour[0], {}], [z + q.tour[1], { l: L_SALUE, j: jambesDe(0) }]]), px = file(z + q.va, 0, 0, z + q.fin, X, v), py = file(z + q.va, 0, 0, z + q.fin, Y, 0); return { marche: m, pieds: [D, G], racine: u => { const o = t(u); return { x: px(u), y: py(u), lacet: o.l, jambes: o.j }; } };
}

// ───── la partition ─────
/** Les deux poignets, px de l'écran depuis la tête du lit ; `d`, `g` : à quel point la droite (près de nous) et la gauche y sont, 0 : là où les laisse le corps. */
export interface Mains { d: number; dx: number; dy: number; dz: number; g: number; gx: number; gy: number; gz: number }
const O = C.oreiller, TETE = C.tete + C.cloche;
export const REPOS: Mains = { d: 0, dx: 18, dy: -4, dz: 26, g: 0, gx: 20, gy: -14, gz: 28 };
/** La main à plat sur l'oreiller ; et sur la petite cloche, comme sur une tête. */
export const PLAT = { dx: O.x - 8, dy: O.y + 6, dz: C.tete + 7.5 }, COIFFE = { dx: O.x - 9.5, dy: O.y + 2, dz: TETE + 2.6 };
/** Quand il a fini de border, quand il dort, s depuis ses genoux en terre. */
export const FINI = (C.n.borde - 1) / C.fps, DORT_A = (C.n.endort - 1) / C.fps;
type Corps = Fil<VPose>; type Doigts = Fil<Mains>;
/** Tout ce qu'un jeu d'acteur a à dire. Chaque suite de poses est comptée depuis le début de son geste ; elle part de là où le geste d'avant l'a laissé. */
export interface Partition {
  /** sa marche */ allant: VPose; allure: { drop: number; lift: number; swing: number };
  /** s'arrêter et s'incliner ; ce qu'il est, une fois en bas ; comment il respire là */ incline: Corps; bas: Partial<VPose>; respire: (p: VPose, t: number, T: number) => VPose; quitteMarche: [number, number]; virage?: number;
  /** du salut aux genoux */ pas: Vient; agenouille: Corps; mAgenouille?: Doigts;
  /** le lit vide */ cherche: Corps; mCherche: Doigts;
  /** il se relève et s'en va ; `reprend` : quand la marche le reprend */ part: Omit<Part, 'fin' | 'sortie'>; leve: Corps; mLeve: Doigts; reprend: [number, number]; /** après avoir bordé, les mains partent d'ailleurs */ mQuitte: Doigts;
  /** quelqu'un dort là */ borde: Corps; mBorde: Doigts; endort: Corps; mEndort?: Doigts; dort: Partial<VPose>; souffle: { s: number; lean: number; hz: number; bp: number };
  /** on touche à ce qu'il tient */ serre: Corps; mSerre: Doigts;
  /** chez le voisin : il se relève et se retourne ; quand son pied part */ tourne: Corps; part_v: number;
  /** d'autres gestes qui partent de son sommeil et y reviennent, chacun sous son nom */ suites?: Record<string, Suite>;
}
/** Un geste à genoux, compté depuis l'instant où il dort : `s` sa durée. */
export interface Suite { corps: Corps; mains: Doigts; s: number }
const DEBUT = 3.1; // l'instant de la scène où il se relève du salut
const plus = <X extends object>(l: Fil<X>, d: number): Fil<X> => l.map(([t, p, e]) => [t + d, p, e] as const);
/** Les pieds d'une scène à la suite de l'autre : chacune commence là où l'autre les a laissés. */
const joindre = (...l: { pieds: Scene['pieds'] }[]): Scene['pieds'] => [0, 1].map(i => l.flatMap((s, k) => s.pieds[i]!.filter(q => !k || q.t0 > -5))) as unknown as Scene['pieds'];
const poser = (p: VPose, m: Mains, r: Racine): VPose => { const D = versCorps(r, m.dx, m.dy, m.dz), H = versCorps(r, m.gx, m.gy, m.gz); return { ...p, rx: lerp(p.rx, D[0], m.d), ry: lerp(p.ry, D[1], m.d), rz: lerp(p.rz, D[2], m.d), lx: lerp(p.lx, H[0], m.g), ly: lerp(p.ly, H[1], m.g), lz: lerp(p.lz, H[2], m.g) }; };
/** Tant qu'il le tire, ses doigts tiennent le bord du drap. */
const auDrap = (m: Mains, s: number): Mains => { if (s <= 0 || s >= 2.5) return m; const x = C.drap.de + (C.drap.a - C.drap.de) * drapLisse(s) - 7, a = smooth(0, .4, s), l = 1 - smooth(2, 2.5, s); return { ...m, dx: s < 2 ? lerp(m.dx, x, a) : lerp(m.dx, x, l), gx: s < 2 ? lerp(m.gx, x + 1, a) : lerp(m.gx, x + 1, l) }; };

export function jouer(q: Partition): Jobs {
  const A = ACTEUR, G = A.pas, V = A.allure, T0 = DEBUT, K0 = T0 + A.vient, KC = K0 + A.cherche, KB = K0 + FINI, KD = KB + DORT_A, base = { avant: 2.4 }, va = (phi: number, cap: number) => allant(phi, q.allant, G, cap, q.allure);
  const bas = { ...STAND, ...q.bas } as VPose, incline = fil<VPose>(STAND, q.incline), arrive = (j: Trajet) => (t: number) => (t > A.salut.bas ? q.respire(bas, t - A.salut.bas, 2.4) : melange(va(phase(j.marche, t), j.marche.cap), incline(t), smooth(...q.quitteMarche, t)));
  // au moment où il se relève, il est où son souffle l'a laissé : tout en bas, comme au début de chaque souffle
  const lit = arriveLit(G, V, q.virage), chez = arriveVoisin(G, V, q.virage), v = vient(q.pas, T0), enBas = arrive(lit);
  /** Lit vide : du salut au départ. */
  const vide = (): Scene => {
    const s = part({ ...q.part, fin: A.part, sortie: A.sortie }, KC, G, V), corps = fil<VPose>(bas, [[T0, {}], ...plus(q.agenouille, T0), ...plus(q.cherche, K0), ...plus(q.leve, KC)]), m = fil<Mains>(REPOS, [...plus(q.mAgenouille ?? [], T0), ...plus(q.mCherche, K0), ...plus(q.mLeve, KC)]), racine = (t: number) => (t < T0 ? lit.racine(t) : t < KC ? v.racine(t) : s.racine(t));
    return { ...base, racine, pieds: joindre(lit, v, s), corps: t => (t < T0 ? enBas(t > T0 - .1 ? A.salut.bas : t) : poser(melange(corps(t), va(phase(s.marche, t), 0), smooth(KC + q.reprend[0], KC + q.reprend[1], t)), m(t), racine(t))) };
  };
  /** Lit plein : il borde, et `suite` : il s'endort, et ce qui vient après ; ou il se relève. */
  const plein = (suite: 'dort' | 'leve' | Omit<Suite, 's'>): Scene => {
    const leve = suite === 'leve', s = leve ? part({ ...q.part, fin: A.quitte, sortie: A.sortie }, KB, G, V) : null, apres = typeof suite === 'object' ? suite : null, corps = fil<VPose>(bas, [[T0, {}], ...plus(q.agenouille, T0), ...plus(q.borde, K0), ...(leve ? plus(q.leve, KB) : plus(q.endort, KB)), ...(apres ? plus(apres.corps, KD) : [])]);
    const m = fil<Mains>(REPOS, [...plus(q.mAgenouille ?? [], T0), ...plus(q.mBorde, K0), ...(leve ? plus(q.mQuitte, KB) : plus(q.mEndort ?? [], KB)), ...(apres ? plus(apres.mains, KD) : [])]), racine = (t: number) => (t < T0 ? lit.racine(t) : s && t > KB ? s.racine(t) : v.racine(t));
    return { ...base, racine, pieds: s ? joindre(lit, v, s) : joindre(lit, v), corps: t => { if (t < T0) return enBas(t > T0 - .1 ? A.salut.bas : t); let p = corps(t); if (s) p = melange(p, va(phase(s.marche, t), 0), smooth(KB + q.reprend[0], KB + q.reprend[1], t)); if (suite === 'dort' && t > KD) p = dors(p, t - KD); return poser(p, auDrap(m(t), t - K0), racine(t)); } };
  };
  const dors = (p: VPose, s: number): VPose => { const F = q.souffle, u = s / F.s * TAU, b = Math.sin(u + .55 * Math.sin(u)), r = Math.sin(u - .55) + Math.sin(.55); return { ...p, hz: p.hz + F.hz * b, lean: p.lean - F.lean * b, bp: p.bp - F.bp * r }; };
  const voisin = (tourne: boolean): Scene => { const s = quitteVoisin(G, V, T0 + q.part_v, T0 + A.tourne), corps = fil<VPose>(bas, [[T0, {}], ...plus(q.tourne, T0)]), d = arrive(chez); return { ...base, racine: t => (t < T0 || !tourne ? chez.racine(t) : s.racine(t)), pieds: tourne ? joindre(chez, s) : chez.pieds, corps: t => (t < T0 ? d(t > T0 - .1 ? A.salut.bas : t) : melange(corps(t), va(phase(s.marche, t), Math.PI), smooth(T0 + A.tourne - .6, T0 + A.tourne - .1, t))) }; };
  const PAS: Act = { n: 16, fps: 16, loop: true, gait: G, speed: V * .8, tete: belleOiseau, pose: va }, B = A.salut.bas, out: Jobs = {
    chevet_salut: () => cuire(vide(), 0, B), chevet_salut_v: () => cuire(voisin(false), 0, B), chevet_tient: () => cuire({ ...base, racine: lit.racine, pieds: lit.pieds, corps: enBas }, B + 2.4, B + 4.8, 15, { boucle: true }), chevet_tourne: () => cuire(voisin(true), T0, T0 + A.tourne),
    chevet_vient: () => cuire(vide(), T0, K0), chevet_tate: () => cuire(vide(), K0, KC), chevet_part: () => cuire(vide(), KC, KC + A.part), chevet_borde: () => cuire(plein('dort'), K0, KB), chevet_quitte: () => cuire(plein('leve'), KB, KB + A.quitte), chevet_endort: () => cuire(plein('dort'), KB, KD),
    chevet_veille: () => cuire(plein('dort'), KD, KD + q.souffle.s, 15, { boucle: true }), chevet_serre: () => cuire(plein({ corps: q.serre, mains: q.mSerre }), KD, KD + (C.n.serre - 1) / C.fps),
  };
  for (const [n, u] of Object.entries(q.suites ?? {})) out[n] = () => cuire(plein(u), KD, KD + u.s);
  for (let h = 0; h < LEG_DIRS; h++) { out[`pas_${h}`] = () => bake(PAS, h / LEG_DIRS * TAU); out[`leg_pas_${h}`] = () => leg(PAS, h / LEG_DIRS * TAU); } return out;
}
