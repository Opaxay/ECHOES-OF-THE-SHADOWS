/**
 * LE PORTEUR. Un homme large, seul au pied de la mezzanine. Toute sa vie il a porté ; on ne lui demande plus rien. De face, toujours.
 *
 * `couche` (une bosse) · `se_leve` · `regarde` (suit `lookAt`) · `courte_echelle` : les mains jointes, paumes en l'air, à 14 px du sol · `souleve` : il les monte au-dessus de sa tête, à 75 · `se_recouche`
 * Le dessus de ses mains est exact à chaque image, sans souffle ni tremblement : `mainsPorteur(geste, t)`, ou `attache(p, 'mains')` pendant qu'il joue.
 * Évènements : 'debout', 'pret' (les mains sont jointes), 'porte' (elles quittent le bas), 'haut', 'couche'.
 */
import type { PuppetPose } from '../core/types';
import { atelier, borne, bruit, lisse, mel, temps, type Anim } from './pose';
import type { Plume } from './plume';
import type { Personnage } from './personnage';
import { angle, dans, deuxOs, entre, p, va, type P } from './squelette';

/** hauteur des mains, en bas et tout en haut */
const BAS = 14, HAUT = 75;
/**
 * by le bassin, th de là aux épaules (plus court quand il se penche vers nous), bust penché de côté, ep les épaules haussées, eb elles se referment · tx ty roll yaw la tête, ty négatif : rentrée
 * l_ et r_ : chaque main depuis son épaule, ld rd le pli du coude · noue 1 : les deux mains n'en font qu'une, dessus à (mx, mh) · co le coude de côté (1), devant lui (0.4), ou serré contre les côtes, dessous (0)
 * f1x f2x les pieds, tal les talons décollés, ge les genoux ouverts · couv 1 sous sa couverture, 0 elle est par terre · yo les yeux
 */
const base: PuppetPose = {
  bx: 0, by: 26, th: 19.4, bust: 0, ep: 0, eb: 0, tx: 0, ty: 0, roll: 0, yaw: 0, lx: -2.4, ly: -19.6, ld: 0.45, rx: 2.4, ry: -19.6, rd: 0.45, noue: 0, mx: 0, mh: BAS, co: 1,
  f1x: 5, f2x: -5, tal: 0, ge: 0.4, couv: 0, yo: 1, rf: 0.2, ra: 1, trem: 0, vif: 1,
};
const { cles } = atelier(base);
/** accroupi sous sa couverture, le front sur les genoux */
const TAS: PuppetPose = { bx: 0, by: 4.6, th: 7, bust: 0, ep: 0, eb: 1, tx: 0, ty: -8, roll: 0, yaw: 0, lx: 4, ly: -5, ld: 0.6, rx: -4, ry: -5, rd: 0.6, ge: 0.55, couv: 1, yo: 0, f1x: 6, f2x: -6 };
const DEBOUT: PuppetPose = { bx: 0, by: 26, th: 19.4, bust: 0, ep: 0, eb: 0, tx: 0, ty: 0, roll: 0, lx: -2.4, ly: -19.6, ld: 0.45, rx: 2.4, ry: -19.6, rd: 0.45, ge: 0.4, couv: 0, yo: 1, f1x: 5, f2x: -5 };
/** les jambes en arche, les coudes sur les genoux et les mains dedans : c'est la marche d'un escalier. Du jour entre les bras et le corps, sinon on ne voit qu'un tronc carré */
const ARCHE: PuppetPose = { by: 20.4, th: 10.4, ep: 0, eb: 0.2, ty: -3.6, noue: 1, mx: 0, mh: BAS, co: 1, f1x: 13, f2x: -13, ge: 1, tal: 0 };
const PORTE: PuppetPose = { by: 26, th: 20, ep: 4, eb: 0.7, ty: 0.2, noue: 1, mh: HAUT, co: 1, f1x: 9, f2x: -9, ge: 0.4, tal: 3 };

const anims: Record<string, Anim> = {
  // Une bosse. Elle respire un peu, comme respire un tas de laine : il faut le savoir.
  couche: cles(6, true, [[0, TAS]], { fondu: 0.6, plus: (_, q) => { q.rf = 0.16; q.ra = 0.7; } }),
  // La tête sort. Les épaules, et il y en a beaucoup. Une main sur un genou, et tout ça se déplie.
  se_leve: cles(1.2, false, [
    [0, TAS], [0.12, { ty: -8, by: 4.2, th: 7, yo: 0 }], [0.3, { ty: -1.6, th: 10, couv: 0.8, yaw: 0 }], [0.36, { yo: 1 }], [0.44, { yaw: 0.6, by: 6.4, eb: 0.6 }], [0.56, { lx: -1.4, ly: -11, rx: 1.4, ry: -11, by: 11, th: 14, couv: 0.4, ge: 0.7, bust: 4 }],
    [0.8, { by: 20.6, th: 15.6, yaw: 0.2, ly: -15, ry: -15, couv: 0.06, bust: 2, ep: 1 }], [1.06, { by: 26.3, th: 19.6, ep: 0.8, bust: 0 }], [1.2, { ...DEBOUT, yaw: 0 }],
  ], { fondu: 0.25, evts: [{ t: 1.1, nom: 'debout' }] }),
  // Il attend qu'on lui dise. Le poids d'une jambe sur l'autre ; les mains qui se souviennent.
  regarde: cles(8, true, [
    [0, DEBOUT], [2.2, { bx: 0, bust: 0 }], [3.2, { bx: 1.2, bust: 1.6 }], [6, { bx: 1.2, bust: 1.6 }], [7, { bx: 0, bust: 0 }], [4, { ld: 0.45, ly: -19.6, ry: -19.6 }], [4.5, { ld: 0.8, ly: -18.4 }], [5.2, { ly: -19.6, ld: 0.45 }], [5.4, { ep: 0 }], [5.9, { ep: 1.1 }], [6.8, { ep: 0 }],
  ], { fondu: 0.6 }),
  // Il a compris avant nous. Les pieds s'écartent, les genoux, puis les deux mains se trouvent sans qu'il les regarde.
  // Puis il attend, et rien ne bouge que lui : une jambe se fatigue, l'autre la relaie, il relève les yeux, il recale ses épaules. Ses mains, non.
  courte_echelle: cles(7.4, false, [
    [0, { ...DEBOUT, noue: 0, mh: 21, co: 0.7 }], [0.14, { by: 26.6, ep: 0.8, f1x: 5, f2x: -5 }], [0.34, { f1x: 13, f2x: -13, by: 24, ep: 0 }], [0.3, { noue: 0, th: 17, ge: 0.5 }], [0.6, { noue: 1, mh: 15.6 }], [0.74, { by: 19.6, th: 10, mh: 13.4, ty: -4.4, ge: 1, ep: -0.6 }], [0.9, { ...ARCHE, bx: 0, bust: 0, yaw: 0, roll: 0 }],
    [1.6, { bx: 0, bust: 0, by: 20.4, ty: -3.6 }], [2.3, { bx: 1.8, bust: 3, by: 20.8, ty: -2.8, roll: 3 }], [3.5, { bx: 1.8, bust: 3, by: 20.8, ty: -2.8, roll: 3, ep: 0 }], [3.8, { ep: 1.4 }], [4.2, { ep: 0 }], [4.5, { bx: -1.6, bust: -2.6, by: 20.6, ty: -4.2, roll: -2 }], [5.7, { bx: -1.6, bust: -2.6, by: 20.6, ty: -3, roll: -2 }], [6.6, { bx: 0, bust: 0, by: 20.4, ty: -3.6, roll: 0 }],
  ], { fondu: 0.25, evts: [{ t: 0.62, nom: 'pret' }] }),
  // Les jambes d'abord. Un temps à hauteur d'épaules, où il change de prise. Puis les bras, et la pointe des pieds : le peu qui manque.
  souleve: cles(1.8, false, [
    [0, { ...ARCHE, yaw: 0, roll: 0, trem: 0 }], [0.22, { mh: 12.8, by: 21.4, th: 11.2, ty: -5.2 }], [0.6, { by: 24, ty: -2 }], [0.7, { co: 0.05 }], [0.85, { by: 26, th: 18.6, mh: 38, ep: 0.6 }], [1.05, { mh: 44, by: 25.4, th: 19, ty: -0.4, tal: 0 }], [1.2, { mh: 48, ep: 1, trem: 0, co: 0 }],
    [1.5, { ep: 2.4, tal: 0.6, by: 26, co: 0.9 }], [1.62, { mh: 71.8 }], [1.8, { ...PORTE, trem: 0.55 }],
  ], { fondu: 0.15, evts: [{ t: 0.24, nom: 'porte' }, { t: 1.78, nom: 'haut' }] }),
  // Les bras retombent. Il regarde ses mains, vides. Il ramasse sa couverture, et le reste se replie dessous.
  se_recouche: cles(1.8, false, [
    [0, { ...DEBOUT, yaw: 0 }], [0.3, { ty: -1.8, th: 18.6, ep: -0.8, by: 25.6 }], [0.75, { by: 17, th: 14.4, ge: 0.7, ly: -14, ry: -14, couv: 0.1, eb: 0.2 }], [1.15, { by: 7.6, th: 10.6, ty: -3, lx: 1, ly: -8, rx: -1, ry: -8, couv: 0.55, eb: 0.7 }], [1.2, { yo: 1 }], [1.3, { yo: 0 }], [1.55, { by: 4.2, th: 7.2, ty: -8, couv: 1 }], [1.8, TAS],
  ], { fondu: 0.35, evts: [{ t: 1.45, nom: 'couche' }] }),
};
anims.debout = anims.regarde!;

/** Hauteur, au-dessus du sol et à l'échelle 1, du dessus de ses mains jointes. `courte_echelle` : quand elles le sont ('pret'). */
export function mainsPorteur(geste: 'courte_echelle' | 'souleve', t: number): number { const q: PuppetPose = { ...base }, a = anims[geste]!; a.jeu(temps(a, t), q); return q.mh!; }

// ───────────────────────── COUPE ─────────────────────────
interface Corps { b(x: number, y: number): P; h(x: number, y: number): P; O: P; H: number; yaw: number; bras: { e: P; c: P; m: P }[]; jambes: { e: P; g: P; c: P }[]; mains: P; noue: number; pan: number; air: number }
const OS = [11.8, 11.4] as const;

export const porteur: Personnage<Corps> = {
  base, anims, hauteur: 59, encre: 0.8, tremble: { roll: 1, tx: 0.2, bust: 0.3 },
  liens: { veste: { n: 1, l: 9, a: 180, suit: 0.4, hz: 1.5, z: 0.34 } },
  regarder(q, cible, o, k) { if (q.yo! < 0.5) return; const du = cible.u - o.u, x = borne(du / 40, -1, 1); q.yaw = mel(q.yaw!, x, k); q.roll = mel(q.roll!, borne((cible.v - o.v) / 60, -0.6, 1) * -8 * x, k * 0.8); q.bust = q.bust! + k * x * 1.4; },
  poser(i) {
    const { q, t } = i, s = (i.air - 0.5) * q.ra!, tr = q.trem!, B = p(q.bx!, q.by! + q.tal! * 0.7), b = (x: number, y: number) => dans(B, q.bust!, x, y), H = q.th! + s * 0.5, ferme = 1 - 0.32 * borne(q.eb!);
    const O = va(b(0, H + 6.4), p(q.tx!, q.ty!)), h = (x: number, y: number) => dans(O, q.roll!, x, y), haut = p(q.mx!, q.mh!), n = lisse(0, 1, q.noue!);
    const bras = ([[-1, 'l'], [1, 'r']] as const).map(([c, k]) => {
      const e = b(c * 9.6 * ferme, H - 1.4 + q.ep!), libre = va(e, p(q[k + 'x']!, q[k + 'y']! + s * 0.3)), os = deuxOs(e, entre(libre, p(haut.u + c * 2.2, haut.v - 3), n), OS[0], OS[1], -c * q[k + 'd']!);
      // jointes, les mains sont tenues : ce sont les coudes qui s'arrangent, de côté tant qu'il y a la place, et c'est eux qui tremblent
      const m = os.bout, d = Math.hypot(m.u - e.u, m.v - e.v), l = Math.sqrt(Math.max(0, OS[0] * OS[0] - d * d / 4)), mi = entre(e, m, 0.5), x = p(mi.u + c * (l * mel(0.35, 0.8, borne(q.co!)) + 0.8), mi.v - l * mel(0.95, 0.3, borne(q.co! / 0.4)));
      return { e, m, c: va(entre(os.coude, x, n), p(tr * 0.7 * bruit(t * 11, c + 2), tr * 0.5 * bruit(t * 9, c + 7))) };
    });
    const jambes = ([[1, 'f1x'], [-1, 'f2x']] as const).map(([c, k]) => { const e = b(c * 3.6, 0), a = p(q[k]!, 2 + q.tal!), o = deuxOs(e, a, 12.6, 12.4, -c).coude, mi = entre(e, a, 0.5); return { e, c: a, g: va(entre(mi, o, q.ge!), p(tr * 0.4 * bruit(t * 8, c + 4), 0)) }; });
    i.c.veste!.suivre(b(0, 6), q.bust!, i.dt, i.du, i.dv);
    return { b, h, O, H, yaw: q.yaw!, bras, jambes, mains: haut, noue: n, pan: i.c.veste!.pts[1]!.u - b(0, -3).u, air: s };
  },
  tete: c => c.O,
  oeil: (c, i) => i.q.yo! > 0.5 ? [-1.7, 1.7].map(x => c.h(x + c.yaw * 1.7, 0.2)) : [],
  points: c => ({ mains: c.mains, tete: c.O }),
  articulations: c => [c.b(0, 0), c.b(0, c.H * 0.5), c.b(0, c.H), c.O, c.h(4, 0), c.bras[1]!.c, c.bras[1]!.m, c.bras[0]!.c, c.bras[0]!.m, c.jambes[0]!.g, c.jambes[0]!.c, c.jambes[1]!.g, c.jambes[1]!.c],
  dessiner(pl, c, i) {
    const q = i.q, { b, H } = c, f = 1 - 0.32 * borne(q.eb!), pied = (x: number, v: number, s: number) => pl.plein([p(x - 2.8 + s * 1.2, 0), p(x + 2.8 + s * 1.2, 0), p(x + 2.6 + s * 0.9, v), p(x + 2.2, v + 1.4), p(x - 2.2, v + 1.4), p(x - 2.6 + s * 0.9, v)]);
    for (const [n, j] of c.jambes.entries()) { pl.membre(j.e, 3.8, j.g, 3.3); pl.membre(j.g, 3.2, va(j.c, p(0, 1.6)), 2.9); pied(j.c.u, j.c.v, n ? -1 : 1); }
    const veste = (x: number) => { const o = b(x, -3.4); return p(o.u + c.pan * 0.8, o.v); }; // une veste de toile, courte, ouverte en bas
    pl.plein([veste(-7), b(-6.2, H * 0.3), b(-7.8 * f, H * 0.66), b(-9.8 * f, H - 2 + q.ep! * 0.8), b(-7.2 * f, H + 0.8 + q.ep! * 0.9), b(-3, H + 3), b(3, H + 3), b(7.2 * f, H + 0.8 + q.ep! * 0.9), b(9.8 * f, H - 2 + q.ep! * 0.8), b(7.8 * f, H * 0.66), b(6.2, H * 0.3), veste(7)]);
    // jointes devant lui, elles se voient dans l'arche de ses jambes, puis au-dessus de sa tête ; entre les deux, un fil de jour les détache du corps
    const l = 70 * c.noue; for (const a of c.bras) { pl.membre(a.e, 2.8, a.c, 2.5, l); pl.membre(a.c, 2.4, entre(a.c, a.m, 0.5), 2.2, l); pl.membre(a.c, 1.7, a.m, 1.5, l); if (c.noue < 0.5) pl.main(a.m, angle(a.c, a.m), 0.35, 1.15); }
    tete(pl, c); if (c.noue >= 0.5) { const o = c.mains, m = (x: number, y: number) => va(o, p(x, y)); pl.plein([m(-5.6, 0.6), m(-4.6, -1), m(4.6, -1), m(5.6, 0.6), m(5.2, -1.6), m(3, -4), m(-3, -4), m(-5.2, -1.6)], l); pl.plein([m(-4.8, 0), m(4.8, 0), m(4, -2.6), m(-4, -2.6)]); }
    couverture(pl, borne(q.couv!), c);
  },
};
function tete(pl: Plume, c: Corps) {
  const h = c.h, w = c.yaw, u = (x: number) => x + w * 0.9; pl.membre(c.b(0, c.H), 3.4, h(0, -2.4), 3);
  // la mâchoire large, les oreilles qui dépassent, une casquette enfoncée jusque-là
  pl.plein([h(u(-1.6), -5), h(u(-3.2), -3.4), h(-3.9, 0), h(-3.7, 3), h(3.7, 3), h(3.9, 0), h(u(3.2), -3.4), h(u(1.6), -5)]);
  for (const s of [-1, 1]) if (s * w < 0.7) pl.membre(h(s * 4.2 - w * 0.8, 0.4), 0.9, h(s * 4.1 - w * 0.8, -0.8), 0.7);
  pl.doux([h(-4.2, 1.8), h(-6, 3), h(-5, 4.9), h(-0.6, 5.8), h(4.4, 5.2), h(6.4, 3.2), h(4.2, 1.8)]); pl.membre(h(-3.2 + w * 3, 1.7), 0.7, h(3.2 + w * 3, 1.7), 0.7);
}
/** la couverture : 1 il est dessous ; à mi-chemin, sur ses épaules ; 0, tombée à côté de lui */
function couverture(pl: Plume, k: number, c: Corps) {
  const tas: [number, number][] = [[-18, 0], [-17, 3.4], [-13.6, 7.4], [-9, 11.6], [-4, 13.4], [1, 14.2], [6, 12.6], [10.4, 11.4], [14, 6.6], [17, 3], [18, 0]], pli: [number, number][] = [[-20, 0], [-19.6, 1.4], [-18.6, 2.6], [-17.4, 2.4], [-16, 3.4], [-14.6, 3], [-13.4, 2], [-12.4, 2.4], [-11, 1.4], [-10, 0.8], [-9, 0]];
  const v = lisse(0, 1, k), haut = Math.max(0, c.b(0, c.H).v - 11.6) * lisse(0.25, 0.8, k); pl.doux(tas.map(([x, y], n) => { const [a, d] = pli[n]!; return p(mel(a, x * (1 - 0.018 * haut), v), mel(d, y * (1 + c.air * 0.05) + haut * Math.sin(n / 10 * Math.PI), v)); }), 0);
}
