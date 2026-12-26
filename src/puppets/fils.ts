/**
 * LE FILS. Un homme de l'eau : chapeau large, long ciré, sa rame. `fige` est, au pixel près, l'ombre du tas de la barque (`BARQUE_FIGURE`,
 * src/art/models/tas.ts) : on passe de l'une à l'autre sans que rien ne bouge. Puis `respire`, et ce n'était pas un tas.
 *
 * Il est fait pour les deux vues : `fa` 1 de face, 0 de profil, et tout le corps passe de l'une à l'autre. Origine entre les pieds.
 * De face, la rame est du côté `facing` et la main libre de l'autre ; de profil il va, et il tend la main, vers `facing`.
 * `forme` : 0 la rame · 1 la rame et une lanterne dans la main libre · 2 les mains vides.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, courbe, lisse, mel, TAU, type Anim, type Mode } from './pose';
import { chaussure, enveloppe, type Plume } from './plume';
import type { Instant, Personnage } from './personnage';
import { pas, vitesse } from './humain';
import { lanterne } from './lampe';
import { angle, dans, deuxOs, dir, entre, p, va, type P } from './squelette';

/**
 * bx by bassin, bust penché · tx ty roll tête, yaw -1..1 · l_ main libre depuis l'épaule, ld plie le coude · r_ main de la rame : poids 1, elle tient (rx, ry) ;
 * rd déplace le coude · ra inclinaison de la rame, rg distance de la main à son pied · ch le chapeau : 0 sur la tête, 1 dans la main libre, cha son inclinaison
 */
const base: PuppetPose = {
  fa: 1, bx: 0, by: 23, bust: 0, ep: 0, tx: 0, ty: 0, roll: 0, yaw: 0, lx: -2.6, ly: -16, ld: 0.5, lo: 0.06, la: 0, rx: 16.6, ry: 32, rd: 2.6, rk: 0.8, ra: 0, rg: 32, ch: 0, cha: 0,
  f1x: 3.25, f1y: 0, f1a: 0, f2x: -3.25, f2y: 0, f2a: 0, rf: 0.22, air: 0, trem: 0,
  // de quel côté regarde son profil, -1..1, et de quel côté est la rame quand il est de face : c'est son demi-tour (`volte`)
  sg: 1, cr: 1,
};
const { cles } = atelier(base), OS = [8.4, 8.6] as const, RAME = 60.2;

// ───────────────────────── JEU ─────────────────────────
/** de face et vivant, il a les pieds écartés : on voit du jour entre ses bottes. Figé, il garde celles du tas. */
const LARGE: PuppetPose = { f1x: 4.9, f2x: -4.9 };
/** la rame reste plantée où elle est, quoi que fasse la main qui la tient */
const rameDroite = (_: number, q: PuppetPose) => { q.rg = q.ry!; };
/** de profil, la rame sur l'épaule, la pelle derrière lui */
const epaule: PuppetPose = { fa: 0, rx: 8.6, ry: 32.6, rd: 0, rk: 1, ra: -66, rg: 12, lx: 1, ly: -16, ld: 0.6 };
/** de profil, la rame portée à bout de bras, comme un seau */
const portee: PuppetPose = { fa: 0, rx: 1.4, ry: 18.6, rd: 0, rk: 0.3, ra: 82, rg: 31, lx: 1, ly: -16, ld: 0.6 };
/**
 * Il quitte la barque par l'étrave, de profil. La rame passe la première, par-dessus le bord, et se plante dehors ; il s'y tient, monte sur le banc, enjambe, trouve le sol de la pointe, laisse venir son poids,
 * ramène l'autre jambe une main sur l'étrave. Cotes en px depuis l'endroit où il se tenait : l'étrave est à 29 devant lui, haute de 18 ; le quai, 8 plus bas que le plancher.
 */
function quitteLeBord(): Anim {
  const T = 5, QUAI = -8, c = (...l: (readonly [t: number, v: number, mode?: Mode])[]) => courbe(l, T), jeu = cles(T, false, [
    [0, { fa: 0, air: 1, bust: 0, rk: 1, rd: 0, ld: 0.6, lo: 0.1, roll: 4 }], [1, { bust: 5 }], [1.7, { bust: 9, roll: 14 }], [2.3, { bust: 5, roll: 16 }], [2.85, { bust: 15, roll: 14 }], [3.35, { bust: 17, roll: 10 }], [3.9, { bust: 8, roll: 6 }], [4.4, { bust: 1, roll: -3 }], [T, { bust: 3, roll: 1 }],
  ]).jeu;
  const x = c([0, 0], [0.35, 0], [1.5, 15], [1.95, 16], [2.5, 22], [2.95, 34], [3.25, 39], [3.85, 43], [4.4, 44], [T, 44]), hanche = c([0, 23], [0.4, 22.4], [0.95, 25.6], [1.5, 27.8], [1.95, 27], [2.4, 28.4], [2.95, 16.4], [3.12, 13.6], [3.45, 15.4], [3.95, 13.8], [4.4, 15.4], [T, 15]), sol = c([2.3, 0], [3, QUAI]);
  const u1 = c([0, 3], [0.8, 3], [1.15, 18], [2, 18], [2.3, 27], [2.55, 39], [2.95, 42]), v1 = c([0.8, 0], [1, 8], [1.15, 5], [2, 5], [2.28, 21], [2.55, 17], [2.95, QUAI, 'choc']), a1 = c([2, 0], [2.3, 6], [2.6, 16], [2.8, 26], [3.05, 0]);
  const u2 = c([0, -3], [0.35, -3], [0.75, 9], [1.2, 9], [1.55, 14], [3.15, 14], [3.45, 22], [3.65, 33], [3.95, 46]), v2 = c([0.35, 0], [0.55, 2], [0.75, 0], [1.2, 0], [1.4, 7], [1.55, 5], [3.15, 5], [3.42, 18], [3.62, 16], [3.95, QUAI, 'choc']), a2 = c([2.7, 0], [3.1, 34], [3.45, 46], [3.8, -8], [4, 0]);
  // la rame : son pied, puis la main ; plantée, elle bascule autour de son pied
  const ru = c([0, 6], [0.6, 9], [1.1, 27], [1.4, 44], [1.65, 51], [4.15, 51], [4.6, 53], [T, 53]), rv = c([0, 3], [0.6, 8], [1.05, 22], [1.35, 14], [1.65, QUAI, 'choc'], [4.15, QUAI], [4.6, -3], [T, -3]), mu = c([0, 7], [0.6, 11], [1.1, 22], [1.65, 30], [2.45, 38], [3.2, 48], [3.9, 53], [T, 53]), mv = c([0, 31], [0.6, 33], [1.1, 37], [1.65, 36], [2.5, 40], [3, 27], [3.9, 23], [T, 23]);
  const appui = c([2.6, 0], [2.95, 1], [3.55, 1], [3.95, 0]), balance = c([0, 1], [1.4, -3], [2.3, -7], [2.8, -4], [3.9, -3], [T, 0.5]);
  return { duree: T, boucle: false, fondu: 0.6, avance: x, hausse: sol, evts: [{ t: 1.65, nom: 'rame' }, { t: 2.95, nom: 'pied' }, { t: 3.95, nom: 'pied' }], jeu: (t, q) => {
    jeu(t, q); const X = x(t), Z = sol(t), H = hanche(t) - Z, w = lisse(0, 1, appui(t)), m = p(mu(t), mv(t)), f = p(ru(t), rv(t));
    q.by = H; q.f1x = u1(t) - X; q.f1y = v1(t) - Z; q.f1a = a1(t); q.f2x = u2(t) - X; q.f2y = v2(t) - Z; q.f2a = a2(t);
    q.rx = m.u - X; q.ry = m.v - Z; q.ra = angle(f, m); q.rg = Math.hypot(m.u - f.u, m.v - f.v);
    const ep = dans(p(0, H), q.bust!, -0.8, 12.4), bal = balance(t); q.lx = mel(bal, 29 - X - ep.u, w); q.ly = mel(-Math.sqrt(Math.max(60, 256 - bal * bal)), 19 - Z - ep.v, w);
  } };
}
const marcher = (duree: number, demi: number, o: PuppetPose, plus: (q: PuppetPose, s: number, c: number) => void): Anim => ({ duree, boucle: true, fondu: 0.6, vitesse: vitesse(demi, 0.62, duree), jeu: (t, q) => {
  const f = t / duree, s = Math.sin(f * TAU), c = Math.cos(f * TAU * 2 - 0.5); Object.assign(q, o, { by: 24.4, bust: 3, air: 1, lx: 1 - 5.4 * s, ly: -15.8 + 0.6 * Math.abs(s) }); plus(q, s, c); pas(f, q, demi, 2.4, { bob: 1.2 });
} });

const anims: Record<string, Anim> = {
  // Rien. Pas même un souffle.
  fige: cles(4, true, [[0, {}]], { fondu: 0.7 }),
  // Les épaules, d'abord. Puis le poids qui passe d'une jambe sur l'autre, la rame qu'on reprend en main, et la tête qui cherche : quelqu'un qui est là depuis longtemps.
  respire: cles(9, true, [
    [0, { air: 1, ...LARGE }], [1, { ep: 0 }], [2.1, { ep: 1.2, ty: 0.5 }], [3.2, { ep: 0, ty: 0 }], [3, { bx: 0, bust: 0, roll: 0, yaw: 0 }], [4.2, { bx: 1.8, bust: -1.6, roll: 3, by: 22.6 }], [4.6, { yaw: -0.3 }], [5.4, { yaw: -0.9, tx: -0.7, roll: 1, lx: -2.6 }], [6.3, { yaw: -0.9, tx: -0.7, bx: 1.6, bust: -1.4, by: 22.6, lx: -4 }],
    [5.6, { ry: 32, rd: 2.6 }], [6.4, { ry: 34.4, rd: 3.4 }], [7.2, { ry: 32.6, yaw: 0.4, tx: 0.4, roll: 4 }], [8.1, { yaw: 0.3, bx: -0.6, bust: 0.8, by: 23, lx: -2.8 }],
  ], { fondu: 1.2, plus: rameDroite }),
  // Le salut du soir. Une fois, deux fois ; la seconde plus haut, et il attend qu'on réponde. Le bras fatigue, descend sans qu'il y pense, et remonte ; la tête cherche.
  leve_bras_deux: cles(10, false, [
    [0, { air: 1 }], [0.3, { by: 22.2, lx: -4, ly: -15, ld: 0.3, bust: 1.5 }], [0.95, { lx: -12.4, ly: 10.4, ld: -0.25, by: 23.8, bust: 2.4, yaw: -0.5, roll: -4, lo: 0.6 }, 'choc'], [1.25, { lx: -12, ly: 9.6 }], [1.75, { lx: -13, ly: -3, ld: -0.4, bust: 0.6 }], [1.88, { lx: -13, ly: -3 }],
    [2.45, { lx: -11.6, ly: 12, ld: -0.2, bust: 3.4, by: 24, roll: -7 }], [3.1, { lx: -12, ly: 11 }], [0.3, LARGE], [3.1, { yaw: -0.5, roll: -6, bust: 3.4, by: 23.8, bx: 0, tx: 0, ld: -0.2 }], [4.4, { bx: -0.9, yaw: -0.9, tx: -0.6 }],
    [5.6, { lx: -13.8, ly: 5.2, ld: -0.3, bust: 1.6, roll: -2 }], [6.3, { lx: -14, ly: 4.4, by: 23.2 }], [6.9, { lx: -11.6, ly: 11.8, bust: 4, by: 24, roll: -7, ld: -0.2 }, 'choc'], [7.6, { yaw: -0.2, tx: 0.3, bx: 0.6 }], [8.6, { lx: -12.2, ly: 9.8, yaw: -0.3, bust: 2.8 }],
    [10, { lx: -12, ly: 11, bust: 3.4, by: 23.8, bx: 0, tx: 0, yaw: -0.5, roll: -6, ld: -0.2, lo: 0.6 }],
  ], { reprise: 3.1, fondu: 0.4, evts: [{ t: 0.85, nom: 'leve' }, { t: 2.35, nom: 'leve' }] }),
  // On n'entre pas chez sa mère le chapeau sur la tête. Sans lui, il a dix ans de moins.
  ote_chapeau: cles(5, false, [
    [0, { air: 1 }], [0.3, { by: 22.6, ly: -14, ld: 0 }], [0.95, { lx: -3.6, ly: 11.2, ld: -1, lo: 0, roll: 5, yaw: -0.2 }], [1.25, { ch: 0, lx: -3.4, ly: 11.6, roll: 6 }], [1.3, { ch: 0 }], [1.55, { ch: 1, cha: 0, lx: -5.4, ly: 14.4, ty: 0.3 }], [2.1, { lx: -7, ly: 6, cha: -24, roll: 0 }],
    [2.55, { lx: -8.6, ly: -7, ld: 0 }], [3, { lx: -5.4, ly: -14, ld: 0.4, cha: -84, ty: 0 }], [3.5, { bust: 3, roll: 9, ty: -1.4, tx: 0.8 }], [5, { ch: 1, lx: -5.4, ly: -14.4, cha: -82, roll: 8, ty: -1.3, tx: 0.8, bust: 2.6, ld: 0.4 }],
  ], { evts: [{ t: 1.3, nom: 'chapeau' }] }),
  // On le remet pour sortir. Une main sur le bord, et il relève la tête.
  se_recoiffe: cles(2.3, false, [
    [0, { air: 1, ch: 1, lx: -5.4, ly: -14.4, cha: -82, roll: 8, ty: -1.3, tx: 0.8, bust: 2.6, ld: 0.4, ...LARGE }], [0.35, { ch: 1, ly: -14.8, by: 22.7 }], [0.7, { lx: -8.6, ly: -5, cha: -60, ld: 0, roll: 3, ty: 0, tx: 0, bust: 0, by: 23.2 }], [1.05, { lx: -7, ly: 7, cha: -20, ld: -1 }], [1.35, { ch: 1, lx: -5, ly: 14.2, cha: 2 }],
    [1.6, { ch: 0, lx: -3.6, ly: 11.4, cha: 0, roll: 5, ty: -0.6 }], [1.85, { lx: -3.6, ly: 11.2, ty: 0, ld: -1, yaw: 0 }], [2.3, { ch: 0, lx: -3, ly: -15.6, ld: 0.4, roll: 0, yaw: -0.4 }],
  ], { fondu: 0.5, evts: [{ t: 1.6, nom: 'chapeau' }] }),
  quitte_le_bord: quitteLeBord(),
  marche: marcher(1.16, 7.2, portee, (q, s, c) => { q.ry = 18.8 + 0.7 * c; q.ra = 82 + 1.6 * s; q.roll = 1.5 * c; }),
  // La rame ploie un peu à chaque pas, l'épaule la suit.
  rame_sur_epaule: marcher(1.24, 7, epaule, (q, s, c) => { q.ry = 32.4 + 0.8 * c; q.rx = 8.6 + 0.3 * s; q.ra = -66 + 1.8 * Math.cos(Math.asin(s) * 2 - 1.4); q.bust = 5; q.roll = 4 + 1.5 * c; }),
  // La paume en l'air, comme on aide quelqu'un à monter à bord. La rame est restée derrière, plantée.
  tend_la_main: cles(5, false, [
    [0, { air: 1 }], [0.4, { fa: 0.2, by: 22.6, bust: -2, rx: -10, ry: 29, ra: -5, rg: 29, rd: 0, rk: -0.6 }], [0.55, { lx: 3, ly: -14, ld: 0.6 }], [1.2, { fa: 0.12, lx: 15.6, ly: -4.6, ld: 0.7, lo: 0.7, la: 16, bust: 9, bx: 2, by: 23, roll: 6, f1x: 7, f2x: -5 }], [2.4, { lx: 15.8, ly: -4, bust: 10, roll: 8 }], [3.6, { lx: 15.4, ly: -4.8, bust: 9 }],
    [5, { fa: 0.12, lx: 15.7, ly: -4.2, bust: 10, roll: 7, bx: 2, rx: -10, ry: 29, ra: -5, rg: 29, rd: 0, rk: -0.6, f1x: 7, f2x: -5, lo: 0.7, la: 16, ld: 0.7 }],
  ], { reprise: 2.4, fondu: 0.4, evts: [{ t: 1.1, nom: 'tend' }] }),
};
anims.debout = anims.respire!;

interface Fils {
  fa: number; sn: number; cf: number; sg: number; b(x: number, y: number): P; h(x: number, y: number): P; chapeau(x: number, y: number): P; yaw: number; cou: P; O: P;
  el: P; er: P; cl: P; cr: P; ml: P; mr: P; al: number; ar: number; ge1: P; ge2: P; ch1: P; ch2: P; f1: number; f2: number; pied: P; tete: number; ourlet: number; pend: P[]; seule: boolean;
}

/** Parti de profil, il n'a pas à croiser les bras pour être de face : la rame et la lanterne restent chacune dans leur main. */
const deProfil = new WeakSet<object>();

export const fils: Personnage<Fils> = {
  base, anims, hauteur: 55, encre: 0.5, tremble: { lx: 0, ly: 0 }, // figé, il l'est : le vivant est dans chaque geste
  liens: { ourlet: { n: 1, l: 15, a: 180, suit: 0.6, hz: 1.6, z: 0.42 }, lampe: { n: 1, l: 13, a: 180, suit: 0, hz: 1.1, z: 0.14 } },
  regarder(q, cible, tete, k) {
    const du = cible.u - tete.u, dv = cible.v - tete.v, pique = Math.max(-30, Math.min(34, -Math.atan2(dv, Math.max(12, Math.abs(du))) * 57.3));
    q.yaw = mel(q.yaw!, Math.max(-1, Math.min(1, du / 40)), k); q.roll = mel(q.roll!, pique * mel(0.7, 0.3 * Math.sign(du), q.fa!), k * 0.8);
  },
  poser(i) {
    const { q, dt, du, dv, c, t } = i, sg = q.sg!, sn = sg < 0 ? -1 : 1, cf = deProfil.has(c) ? 1 : q.cr!, fa = Math.max(lisse(0, 1, q.fa!), 1 - Math.abs(sg)), vie = q.air!, souffle = (i.air - 0.5) * vie, derive = (s: number, a: number) => bruit(t * 0.45, s) * a * vie;
    const B = p(q.bx! + derive(3, 0.3), q.by!), a = q.bust! + souffle * mel(-1.4 * sn, 0, fa), b = (x: number, y: number) => dans(B, a, x, y);
    const haut = 12.4 + q.ep! + souffle * 1.1, el = b(mel(-0.8 * sn, -8 * cf, fa), haut), er = b(mel(0.8 * sn, 8 * cf, fa), haut);
    const O = va(b(0, 17.6 + souffle * 0.7), p(q.tx! + mel(1.2 * sn, 0, fa), q.ty!)), h = (x: number, y: number) => dans(O, q.roll! + derive(5, 1), x, y);
    const libre = va(el, p(q.lx! + derive(7, 0.5), q.ly! + derive(8, 0.4))), tient = p(q.rx!, q.ry! + souffle * 0.5), sans = (i.forme ?? 0) === 2;
    // sans rame, le bras pend comme l'autre
    const l = deuxOs(el, libre, OS[0], OS[1], q.ld!), r = deuxOs(er, sans ? va(er, p(mel(1.4 * sn, 2.6 * cf, fa), -16)) : tient, OS[0], OS[1], sans ? 0.5 : q.rk!), cr = sans ? r.coude : va(r.coude, p(q.rd!, -0.4 * Math.sign(q.rd!)));
    const jambe = (x: number, y: number, f: number, s: number) => { const e = b(mel(0, s * 3 * cf, fa), 0), k = p(x, y + 2 + Math.max(0, -Math.sin(f / 57.3)) * 3.4), g = deuxOs(e, k, 11.8, 11.4, mel(-sn, -0.1, fa)); return { g: g.coude, c: g.bout }; };
    const j1 = jambe(q.f1x!, q.f1y!, q.f1a!, 1), j2 = jambe(q.f2x!, q.f2y!, q.f2a!, -1);
    c.ourlet!.suivre(b(0, 0), a, dt, du, dv); c.lampe!.suivre(l.bout, 0, dt, du, dv);
    const main = va(l.bout, dir(angle(l.coude, l.bout)), 1.4), w = lisse(0, 1, q.ch!), rc = mel(q.roll! + derive(5, 1), q.cha!, w), tenu = entre(h(0, 6.8), dans(main, q.cha!, 8.2, -0.6), w);
    return {
      fa, sn, cf, sg, b, h, chapeau: (x, y) => dans(tenu, rc, x, y - 6.8), yaw: q.yaw!, cou: b(0, 14), O, el, er, cl: l.coude, cr, ml: l.bout, mr: r.bout, al: angle(l.coude, l.bout) - q.la!, ar: angle(cr, r.bout), ge1: j1.g, ge2: j2.g, ch1: j1.c, ch2: j2.c, f1: q.f1a!, f2: q.f2a!,
      pied: va(tient, p(dir(q.ra!).u * sg, dir(q.ra!).v), -q.rg!), tete: rc, ourlet: c.ourlet!.pts[1]!.u - b(0, -15).u, pend: c.lampe!.pts, seule: sans,
    };
  },
  // il passe par sa vue de face, puis repart de l'autre côté ; de face, ses bras se croisent en route : rame et lanterne ont changé de main quand il y est
  volte: { angles: [], cotes: ['bx', 'bust', 'tx', 'roll', 'yaw', 'lx', 'ld', 'la', 'rx', 'rd', 'rk', 'cha', 'sg', 'cr'], chaines: ['ourlet', 'lampe'], duree: 0.56, bord: (c, s) => { if ((s as Fils).fa < 0.5) deProfil.add(c); else deProfil.delete(c); }, plus: (u, q) => { if (u < 1) q.cr = mel(-1, 1, lisse(0.4, 1, u)); } },
  tete: s => s.h(0, 4), oeil: s => { const u = mel(2.6 * s.sn, s.yaw * 1.6, s.fa); return s.fa > 0.5 ? [s.h(u - 1.5, 3.4), s.h(u + 1.5, 3.4)] : [s.h(2.4 * s.sn, 3.6)]; },
  flamme: (s, i) => (i.forme ?? 0) === 1 && i.q.ch! < 0.02 ? { o: va(s.pend[1]!, p(0, 3.4)), v: 1 } : null,
  articulations: s => [s.b(0, 0), s.b(0, 5), s.b(0, 14), s.h(0, 4), s.h(4, 3), s.cl, s.ml, s.cr, s.mr, s.ge1, s.ch1, s.ge2, s.ch2],
  dessiner(pl, s, i) {
    const { fa, b, h } = s, de = fa > 0.5, rame = () => { if (!s.seule) pl.raide(() => barre(pl, s.pied, i.q.ra!, s.sg), true); };
    // de profil, la rame est à son épaule la plus proche de nous, sauf plantée derrière lui
    if (de || i.q.rx! * s.sn < -4) { rame(); }
    if (!de) manche(pl, s, 1, 0);
    for (const [g, c, f, x] of [[s.ge2, s.ch2, s.f2, -3 * s.cf], [s.ge1, s.ch1, s.f1, 3 * s.cf]] as const) {
      const e = b(mel(0, x, fa), 0); pl.membre(e, 3.2, g, 2.8); pl.membre(g, 2.7, va(c, p(0, 1.4)), 2.4); botte(pl, c, f, fa, s.sn, borne(i.q.air!));
    }
    // le ciré : de face les cotes du tas, de profil un pan qui suit les genoux
    const l = (y: number, f: number, av: number, ar: number, sens: 1 | -1) => b(sens * mel(sens * s.sn > 0 ? av : ar, f, fa), y), pan = s.ourlet * 0.9, ou = (x: number) => { const o = b(x, -15); return p(o.u + pan, Math.max(4, o.v)); };
    const k = Math.max(0, Math.abs(i.q.f1x! - i.q.f2x!) - 7) * (1 - fa) * 0.32;
    pl.plein([
      l(16.4, 3, 2, 2.8, 1), l(15.6, 5.6, 2.8, 3.8, 1), l(14.4, 7.6, 3.8, 4.6, 1), l(13.4, 8.6, 4.2, 5, 1), l(12.4, 9.2, 4.6, 5, 1), l(0, 6.6, 4.6, 4.8, 1), ou(mel(6.4 + k, 8, fa)),
      ou(mel(-6.8 - k, -8, fa)), l(0, 6.6, 4.6, 4.8, -1), l(12.4, 9.2, 4.6, 5, -1), l(13.4, 8.6, 4.2, 5, -1), l(14.4, 7.6, 3.8, 4.6, -1), l(15.6, 5.6, 2.8, 3.8, -1), l(16.4, 3, 2, 2.8, -1),
    ]);
    if (!de) pl.plein(enveloppe([[b(0, 0), 4.4], [s.ge1, 3], [s.ge2, 3], [ou(0), 3]]));
    pl.plein([b(-2.6, 13), b(2.6, 13), h(mel(2.2, 2.6, fa), 1), h(-2.6, 1)]);
    visage(pl, s); if (de) { manche(pl, s, 2, 0); manche(pl, s, 1, 0); coiffe(pl, s); } else { if (i.q.rx! * s.sn >= -4) rame(); coiffe(pl, s); manche(pl, s, 2, 90); }
    if ((i.forme ?? 0) === 1 && i.q.ch! < 0.02) { const o = s.pend[1]!, a = angle(o, s.pend[0]!); pl.raide(() => lanterne(pl, o, a, 0, 1, dans(o, a, 0, 3.4), dans(o, a, bruit(i.t * 6, 3) * 0.8, 6.4), i.t)); }
  },
};

/** 1 : le bras libre, 2 : celui de la rame */
function manche(pl: Plume, s: Fils, n: 1 | 2, l: number) {
  const [e, c, m, a] = n === 1 ? [s.el, s.cl, s.ml, s.al] : [s.er, s.cr, s.mr, s.ar];
  // de profil le bras libre est le plus proche de nous quand il se tend, et la manche de la rame passe devant tout
  pl.membre(e, 2, c, 2, l); pl.membre(c, 1.9, m, 1.8, l); if (n === 2 && !s.seule) pl.rond(m, 2.35, l); else pl.main(m, a, s.fa > 0.5 ? 0.1 : 0.45, 1, l);
}
function barre(pl: Plume, o: P, ra: number, sg: number) { // vue en bout quand il est face à nous
  const d = dir(ra), l = Math.hypot(d.u * sg, d.v), a = angle(p(0, 0), p(d.u * sg, d.v)), q = (x: number, y: number) => dans(o, a, x, y * l), c: [number, number][] = [[1.05, 0], [1.05, 44.2], [2.7, 49.3], [2.7, 58.6], [1.2, RAME]];
  pl.plein([...c.map(([x, y]) => q(x, y)), ...c.reverse().map(([x, y]) => q(-x, y))]);
}
function visage(pl: Plume, s: Fils) {
  const w = s.yaw * 1.1, m = (fx: number, fy: number, px: number, py: number) => s.h(s.sn * mel(px, fx, s.fa) + w * s.fa, mel(py, fy, s.fa));
  // sous le chapeau, des oreilles et des cheveux coupés court, avec un épi
  pl.plein([m(-3.6, 5.8, -3.6, 5.8), m(-3.9, 8, -3.9, 8.2), m(-2.6, 9.8, -2.6, 10), m(-0.8, 10.2, -0.4, 10.4), m(0.4, 11.4, 0.6, 11.4), m(1.6, 10, 2, 10), m(3.7, 8, 3.7, 8), m(3.6, 5.8, 3.4, 5.8), m(3.6, 2.8, 5.3, 3.4), m(3.2, 1.8, 3.9, 2.4), m(2.4, 0, 4.1, 0.2), m(0, 0, 1.6, -0.6), m(-2.4, 0, -1, 0.2), m(-3.6, 2.8, -3.4, 2.8)]);
  if (s.fa > 0.5) for (const x of [-1, 1]) pl.rond(s.h(x * 3.8, 5.5), 0.9);
}
function coiffe(pl: Plume, s: Fils) {
  const c = s.chapeau, w = (x: number, y: number) => c(x + (y - 5.4) * 0.06 * s.fa, y), n = 8, haut: P[] = [], bas: P[] = [];
  for (let k = 0; k <= n; k++) { const x = -10.5 + 21 * k / n, y = 6.8 - (x / 10.6) ** 2 * 1.6, e = 1.9 - Math.abs(x) * 0.07; haut.push(c(x - 0.1, y + e)); bas.unshift(c(x - 0.1, y - e)); }
  pl.plein([...haut, ...bas]); pl.plein([w(-4.9, 5.6), w(-4.3, 12.4), w(-3.3, 12.5), w(-3.3, 13.6), w(3.3, 13.6), w(3.3, 12.5), w(4.3, 12.4), w(4.9, 5.6)]);
}
/** de face deux bottes, celles du tas ou les siennes (`vie`), de profil un pied qui déroule */
function botte(pl: Plume, c: P, a: number, fa: number, sn: number, vie: number) {
  if (fa < 0.5) { chaussure(pl, c, a, 5, sn); return; }
  const y = c.v - 2, t = mel(2.9, 2.2, vie); pl.plein([p(c.u - 3.3, y), p(c.u + 3.3, y), p(c.u + 3.3, y + 3), p(c.u + t, y + mel(3, 4.4, vie)), p(c.u + t, y + 9), p(c.u - t, y + 9), p(c.u - t, y + mel(3, 4.4, vie)), p(c.u - 3.3, y + 3)]);
}
