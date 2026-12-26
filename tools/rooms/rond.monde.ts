/**
 * QUI ILS SONT : un visage et une pose par personne. Repère et unités : rond.gens.ts ; leurs places : src/levels/rond.gens.ts.
 * `npx tsx tools/rooms/rond.monde.ts [0-18] [0-25]` cuit une plage de PLACES puis GUETTEURS, et de leurs images, et la recolle dans public/art/rooms/rond.gens.png.
 */
import fs from 'node:fs';
import { CASE, DEPART, DEPARTS, GUETTEURS, IMAGES, PIED, PLACES, REPONDENT, SALUT, sens } from '../../src/levels/rond.gens';
import { loadPng, savePng } from '../paint/kit';
import { cuire, VISAGE, type Bras, type Cloche, type Gens, type Pose, type V, type Visage } from './rond.gens';

const v = (o: Partial<Visage>): Visage => ({ ...VISAGE, ...o });
/** Accoudé, la tête à la hauteur donnée. */
const p = (o: Partial<Pose> = {}): Pose => ({ tete: [0, .92, .12], lacet: 0, tangage: .22, roulis: 0, ep: 1, haut: .3, penche: 0, tour: 0, g: null, d: null, cloche: null, ...o });
/** Avant-bras couché sur la pierre : `x` coude, `m` poignet. */
const couche = (e: number, x: number, m: number, haut = .3, y = .04): Bras => ({ e: [e, haut - .08, -.2], c: [x, y, .22], m: [m, y + .05, .42], d: [m - x, -.05, .1] });
/** Une main posée à plat sur ce qu'on tient. */
const tient = (e: number, c: V, m: V, d: V, haut = .3): Bras => ({ e: [e, haut - .08, -.2], c, m, d });
/** Cloche debout sur la pierre / serrée contre la poitrine, un peu couchée. */
const posee = (x: number, h = .95, z = .3, pli = 0): Cloche => ({ p: [x, .02, z], axe: [pli, 1, 0], h });
const serree = (x: number, pli: number, h = .95, y = -.12, z = .32): Cloche => ({ p: [x, y, z], axe: [pli, 1, .12], h });

/** Une image d'un geste : la pose, ce que le visage change, et qui l'on tient. `derriere` : plus rien de lui ne touche la pierre ; ou seulement les bras, qui passent derrière. */
interface Image { p: Pose; v?: Partial<Visage>; avec?: Gens['avec']; derriere?: boolean | 'bras' }
/** `part` : comment il s'en va. */
export interface Personne { id: string; v: Visage; repos: Pose; geste?: (Image | null)[]; part: Image[] }
/** De la pose `a` à la pose `b`, tout ensemble. */
function vers(a: Pose, b: Pose, u: number): Pose {
  const n = (x: number, y: number) => x + (y - x) * u, l = (x: V, y: V): V => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])], br = (x: Bras | null, y: Bras | null) => x && y ? { e: l(x.e, y.e), c: l(x.c, y.c), m: l(x.m, y.m), d: l(x.d, y.d) } : u < .5 ? x : y, cl = (x: Cloche | null, y: Cloche | null) => x && y ? { ...x, p: l(x.p, y.p), axe: l(x.axe, y.axe), h: n(x.h, y.h) } : u < .5 ? x : y;
  return { tete: l(a.tete, b.tete), lacet: n(a.lacet, b.lacet), tangage: n(a.tangage, b.tangage), roulis: n(a.roulis, b.roulis), ep: n(a.ep, b.ep), haut: n(a.haut, b.haut), penche: n(a.penche, b.penche), tour: n(a.tour, b.tour), g: br(a.g, b.g), d: br(a.d, b.d), cloche: cl(a.cloche, b.cloche) };
}
/** La même, la poitrine pleine. */
const inspire = (p: Pose, dort: boolean): Pose => { const h = .05, m = (b: Bras | null) => b && { ...b, e: [b.e[0], b.e[1] + h, b.e[2]] as V }; return { ...p, tete: [p.tete[0], p.tete[1] + (dort ? .02 : .04), p.tete[2]], haut: p.haut + h, g: m(p.g), d: m(p.d) }; };
/** S'incliner un peu, les yeux fermés : la tête descend vers la pierre, les épaules suivent à peine. */
const salue = (a: Pose, u: number): Pose => ({ ...a, tete: [a.tete[0] * (1 - .3 * u), a.tete[1] - .15 * u, a.tete[2] + .1 * u], lacet: a.lacet * (1 - .6 * u), tangage: a.tangage + (.42 - Math.min(.3, a.tangage) * .3) * u, haut: a.haut - .03 * u });
// ───── s'en aller ─────
/** Ce que le buste entraîne en tournant : les bras, et la cloche qu'on y tient. */
function tourne(q: Pose, t: number): Pose {
  const c = Math.cos(t), s = Math.sin(t), f = (a: V, o = .35): V => [a[0] * c + (a[2] + o) * s, a[1], -a[0] * s + (a[2] + o) * c - o], b = (a: Bras | null) => a && { e: f(a.e), c: f(a.c), m: f(a.m), d: f(a.d, 0) };
  return { ...q, tour: t, g: b(q.g), d: b(q.d), cloche: q.cloche && { ...q.cloche, p: f(q.cloche.p), axe: f(q.cloche.axe, 0) } };
}
/** `monte` : de combien il se redresse ; `yeux` : ouverts comment, au dernier regard ; `lueur` : dans quel oeil ; `baisse` : il baisse la tête en partant ; `dos` : il le garde rond ; `tete` : un autre dernier regard. */
interface Allure { monte?: number; yeux?: number; lueur?: [boolean, boolean]; baisse?: number; dos?: number; tete?: Partial<Pose> }
/**
 * Dix images, les mêmes pour tous : l'appui, la montée, debout ; l'épaule puis la tête qui tournent ; le dernier regard, les paupières qui tombent dessus ; le dos, et deux pas.
 * Ce qui change d'une personne à l'autre : par où elle se tourne, comment elle se tient, ce qu'elle emporte ; et l'ordre et la durée des images (DEPARTS, src/levels/rond.gens.ts).
 */
function sEnVa(m: { v: Visage; repos: Pose }, s: 1 | -1, a: Allure): Image[] {
  const r = m.repos, haut = Math.max(r.haut, .3) + (a.monte ?? .2), dos = a.dos ?? 0, C = r.cloche, tenue = !!C && !!r.g && !!r.d && C.p[1] < 0, cote = C ? Math.sign(C.p[0]) || 1 : 0;
  // les bras : autour de la cloche s'il la serre, sinon ils quittent la pierre et retombent le long du corps
  const pend = (k: 1 | -1): Bras => ({ e: [k * .62 * r.ep, haut - .1, -.28], c: [k * .82 * r.ep, haut - .72, -.2], m: [k * .74 * r.ep, haut - 1.25, .05], d: [0, -1, .1] }), monte = (b: Bras | null, h: number): Bras | null => b && { ...b, e: [b.e[0], b.e[1] + h, b.e[2] - .06], c: [b.c[0], b.c[1] + h * .9, b.c[2] - .08], m: [b.m[0], b.m[1] + h * .85, b.m[2] - .12] };
  // posée, il la prend par l'anse
  const anse = (c: Cloche): V => { const l = Math.hypot(...c.axe); return [c.p[0] + c.axe[0] / l * c.h * 1.12, c.p[1] + c.axe[1] / l * c.h * 1.12, c.p[2] + .04]; }, basse: Cloche | null = C && !tenue ? { p: [cote * .86, haut - 2.2, -.02], axe: [0, 1, 0], h: C.h } : null, prend = (c: Cloche): Bras => { const h = anse(c); return { e: [cote * .62 * r.ep, haut - .1, -.24], c: [(cote * .66 + h[0]) / 2 + cote * .16, (haut + h[1]) / 2 - .28, -.08], m: [h[0], h[1] + .1, h[2]], d: [-cote * .4, -.6, .2] }; };
  const DEBOUT: Pose = p({ tete: [r.tete[0] * .3, haut + .72 - dos * .08, -.1 + dos * .2], roulis: r.roulis * .25, tangage: .1 + dos * .14, lacet: r.lacet * .3, ep: r.ep, haut, cloche: tenue ? { ...C!, p: [C!.p[0] * .6, C!.p[1] + (haut - r.haut) * .85, C!.p[2] - .1], axe: [C!.axe[0] * .6, 1, .1] } : basse, g: tenue ? monte(r.g, haut - r.haut) : pend(-1), d: tenue ? monte(r.d, haut - r.haut) : pend(1) });
  const portant = (c: Cloche): Pose => ({ ...DEBOUT, cloche: c, [cote < 0 ? 'g' : 'd']: prend(c) }); if (basse) Object.assign(DEBOUT, portant(basse));
  // debout, il l'a décollée de la pierre ; l'épaule qui tourne la descend contre lui
  const levee = C && basse ? portant({ ...C, p: [cote * .94, .2, .06], axe: [-cote * .1, 1, 0] }) : DEBOUT, descend = basse ? portant({ ...basse, p: [cote * .92, haut - 1.25, -.05] }) : DEBOUT;
  // en montant, les mains restent d'abord sur la pierre et poussent ; celle qui va à la cloche y va tout de suite
  const pousse = (u: number): Pose => { const q = vers(r, DEBOUT, u); if (tenue) return q; const main = (b: Bras | null, k: 1 | -1): Bras | null => b && { e: [k * .62 * r.ep, q.haut - .08, -.2], c: [k * (.8 + .1 * u) * r.ep, q.haut * .5 - .1, .06], m: [k * (.46 + .16 * u) * r.ep, .08, .36 - .1 * u], d: [-k * .5, -.05, .5] }; q.g = main(r.g, -1); q.d = main(r.d, 1); if (C) { q.cloche = C; q[cote < 0 ? 'g' : 'd'] = prend(C); } return q; };
  const avec = (q: Pose, o: Partial<Pose>): Pose => ({ ...q, ...o }), buste = (t: number, o: Partial<Pose> = {}) => avec(tourne(DEBOUT, s * t), o), T = DEBOUT.tete, b = a.baisse ?? 0, y = a.yeux ?? Math.max(.7, m.v.oeil), l = a.lueur ?? [s > 0, s < 0] as [boolean, boolean];
  const pas = (k: 1 | -1): Pose => { const q = tourne({ ...DEBOUT, haut: haut + .03 * k, tete: [T[0], T[1] + .03 * k, T[2]] }, s * 1.85); return { ...q, penche: .05 * k, lacet: s * 2.1, roulis: .05 * k - s * .05, tangage: .12 + b * .5, tete: [T[0] + s * .1 + .03 * k, T[1] + .03 * k - b * .1, T[2] - .06] }; };
  return [
    { p: pousse(.3), v: { oeil: Math.max(m.v.oeil, .5) } }, { p: pousse(.72), v: { oeil: y } }, { p: levee, v: { oeil: y }, derriere: true },
    { p: avec(tourne(descend, s * .4), { lacet: s * .6, roulis: -s * .04 }), v: { oeil: y }, derriere: true }, { p: buste(.8, { lacet: s * 1.2, roulis: -s * .06, tangage: .14 + b * .4 }), v: { oeil: y }, derriere: true },
    { p: buste(.95, { lacet: -s * .12, tangage: .34, roulis: s * .16, tete: [T[0] + s * .04, T[1] - .05, T[2] + .1], ...a.tete }), v: { oeil: y, lueur: l }, derriere: true }, { p: buste(.95, { lacet: -s * .08, tangage: .42, roulis: s * .17, tete: [T[0] + s * .04, T[1] - .08, T[2] + .12], ...a.tete }), v: { oeil: 0, lueur: [false, false] }, derriere: true },
    { p: buste(1.4, { lacet: s * 1.5, tangage: .2 + b * .5, tete: [T[0] + s * .08, T[1] - .02, T[2]] }), v: { oeil: y * .7 }, derriere: true }, { p: pas(1), derriere: true }, { p: pas(-1), derriere: true },
  ];
}
// ───── ce qu'ils font, une fois chacun ─────
const SERRE = p({ tete: [.0, 1.14, .16], roulis: .34, lacet: -.16, tangage: .3, ep: 1.16, haut: .56, penche: .02, cloche: serree(.12, .3, 1.02, -.08, .36), g: tient(-.74, [-.84, .14, .34], [.2, .24, .84], [.8, .2, 0], .56), d: tient(.74, [.92, .18, .3], [.36, .5, .78], [-.8, .4, .1], .56) });
const FOND = p({ tete: [.02, 1.1, .14], lacet: -.02, tangage: .14, roulis: -.1, haut: .4, ep: .9, cloche: serree(-.06, -.05, .9, -.2, .3), g: tient(-.58, [-.74, 0, .24], [-.14, .08, .76], [.8, .1, 0], .4), d: tient(.58, [.74, 0, .24], [.2, .02, .76], [-.8, .1, 0], .4) });
const DEBOUT = p({ tete: [.04, 1.12, .06], roulis: .02, lacet: -.5, tangage: .2, ep: .92, haut: .42, g: couche(-.58, -.7, -.06, .42), cloche: posee(.62, .84, .3, .06) });
/** le petit qu'on soulève */
const PETIT = v({ fonce: .95, hale: 1.06, large: 1.04, crane: 1.1, machoire: .8, menton: .72, creux: 0, arcade: .5, nez: .4, nezLong: .75, nezLarge: .8, levre: 1.05, bouche: .8, oreilles: .9, coupe: 'court', epais: .9, meche: .8, cote: -1, oeil: .9, lueur: [false, true], graine: 21, droit: true });
const porte = (y: number, u: number): NonNullable<Gens['avec']> => ({ v: PETIT, ou: [1.24, y, .16], ech: .78, p: p({ tete: [-.04, 1.14 - .04 * u, .06 + .12 * u], lacet: -.55 + .6 * u, tangage: -.24 + .42 * u, roulis: .16 + .04 * u, ep: .72, haut: .48, penche: -.1, g: couche(-.42, -.58, -.2, .48, .1), d: couche(.42, .58, .2, .48, .1) }) });
/** celui qui le tient assis : un bras passé derrière lui, l'autre main contre sa poitrine ; il le regarde */
const leve = (y: number, u: number): Pose => p({ tete: [.04 - .02 * u, 1.06, .1], roulis: -.16 + .08 * u, lacet: .62 - .3 * u, tangage: .3, haut: .38, penche: -.05, cloche: posee(-.95, .9, .24), g: tient(-.6, [-.34, .1, .56], [.72, .34 + y * .8, .66], [.8, .2, 0], .38), d: tient(.62, [1.02, .34 + y * .5, -.3], [1.5, .5 + y, -.1], [.4, .3, .3], .38) });
const NU = p({ tete: [.02, 1.02, .16], roulis: .1, tangage: .4, haut: .34, g: couche(-.6, -.78, -.1, .34), d: tient(.62, [1.05, .62, .1], [.5, 1.3, .22], [-.8, .3, -.1], .34), cloche: posee(-.95, .9, .24) });
/** tourné vers lui, les deux mains derrière la pierre : `y` la hauteur du petit, `f` l'effort : les épaules montent, la tête rentre, et le dos fait contrepoids */
const penche = (y: number, f: number): Pose => p({ tete: [.2 - .24 * f, 1.02 - .02 * f, .14 - .1 * f], roulis: -.24 + .2 * f, lacet: .8, tangage: .46 - .2 * f, haut: .34 + .14 * f, penche: .12 - .26 * f, tour: .3, cloche: posee(-.95, .9, .24), g: tient(-.5, [.24 - .1 * f, .06 + .1 * f, .52], [.84, y + .3, y < -.3 ? -.05 : .4], [.5, .5, -.1], .34 + .14 * f), d: tient(.62, [1.1, .1 + .3 * f, -.42], [1.56, y + .3, -.2], [-.3, .7, .2], .34 + .14 * f) });
/** le petit, pris sous les bras : il monte de derrière la pierre, les bras ballants, puis les pose dessus */
const souleve = (y: number): NonNullable<Gens['avec']> => { const q = porte(y, 0), z = y < -.3 ? -.42 : -.1; return { ...q, ou: [1.22, y, z], p: { ...q.p, roulis: .1, tangage: -.05, haut: .54, penche: 0, g: { e: [-.44, .42, -.2], c: [-.72, .2, .05], m: [-.62, -.2, .3], d: [.2, -.9, .2] }, d: { e: [.44, .42, -.2], c: [.72, .2, .05], m: [.62, -.2, .3], d: [-.2, -.9, .2] } } }; };
/** la poitrine pleine, tous les deux */
const ensemble = (u: number, h: number): Image => { const q = leve(.12, u), e = porte(.12, u); return { p: inspire(q, true), avec: { ...e, p: { ...inspire(e.p, false), roulis: e.p.roulis + h } } }; };
const VIEILLE = p({ tete: [0, .84, .2], roulis: -.08, tangage: .22, ep: .82, haut: .22, g: tient(-.5, [-.66, .02, .28], [-.2, .1, .72], [.7, .1, 0], .22), d: tient(.5, [.66, .02, .28], [.24, .1, .74], [-.7, .1, 0], .22), cloche: null }), JEUNE = p({ tete: [0, .78, .22], roulis: -.24, lacet: .2, ep: .92, haut: .18, g: couche(-.58, -.8, .1, .18), d: couche(.58, .78, -.06, .18, .1) });
const CIEL = p({ tete: [.04, 1.06, .02], lacet: .95, tangage: -.42, roulis: .08, haut: .4, ep: .9, cloche: serree(-.06, -.05, .9, -.2, .3), g: tient(-.58, [-.74, 0, .24], [-.14, .08, .76], [.8, .1, 0], .4), d: tient(.58, [.74, 0, .24], [.2, .02, .76], [-.8, .1, 0], .4) }), BARBU = p({ tete: [-.06, 1.16, .1], roulis: .14, lacet: -.22, tangage: .3, ep: 1.2, haut: .48, penche: .06, cloche: serree(.12, .34, 1.02, -.1, .34), g: tient(-.78, [-.92, .02, .26], [.02, .1, .82], [.8, .25, 0], .48), d: tient(.78, [1, .06, .22], [.5, .42, .72], [-.6, .5, .1], .48) });
const EPAULE = p({ tete: [-.26, .92, .06], roulis: .52, lacet: -.12, tangage: .2, ep: .92, haut: .26, penche: .16, g: couche(-.58, -.7, -.06, .26), cloche: posee(.62, .84, .3, .06) });
/** il longe la margelle, sa cloche à la main, le poids sur un pied puis sur l'autre */
const longe = (k: 1 | -1): Pose => ({ ...DEBOUT, tete: [-.04 + .07 * k, 1.13 + .02 * k, .04], lacet: -.7, roulis: .02 - .07 * k, haut: .44 + .03 * k, penche: .06 * k, tour: -.22, g: tient(-.58, [-.8, .1, .1], [-.5 - .1 * k, .06, .38], [-.4, -.1, .5], .44), d: tient(.58, [.86, .42, -.1], [.68, 1.1 + .03 * k, .3], [-.4, -.5, .2], .44), cloche: { ...posee(.64, .84, .28, .06 - .05 * k), p: [.64, .1 + .03 * k, .28] } });
const GENS: Omit<Personne, 'part'>[] = [
  // la femme au chignon : elle nous regarde, sa cloche dans les bras
  { id: 'chignon', v: v({ fonce: .8, large: .95, machoire: .88, coupe: 'noue', cote: -1, nez: .8, levre: 1.15, oeil: .65, lueur: [true, false], graine: 2 }), repos: p({ tete: [.1, 1.08, .16], roulis: -.12, lacet: .1, haut: .42, cloche: serree(-.32, -.2, .92), g: tient(-.62, [-.86, .04, .2], [-.38, .22, .74], [.7, .15, .1], .42), d: tient(.62, [.72, .02, .3], [-.02, .02, .74], [-.8, .12, 0], .42) }) },
  // le garçon, endormi le menton sur ses bras croisés
  { id: 'garcon', v: v({ fonce: 1.15, hale: 1.06, large: .97, crane: 1.04, machoire: .82, menton: .8, creux: .02, arcade: .6, nez: .5, nezLong: .8, nezLarge: .8, levre: 1.1, bouche: .85, oreilles: .9, coupe: 'court', epais: 1, meche: 1, cote: 1, oeil: 0, lueur: [false, false], graine: 7 }), repos: p({ tete: [.02, .52, .34], roulis: .3, lacet: .14, tangage: .1, ep: .74, haut: .12, g: couche(-.5, -.72, .26, .12), d: couche(.5, .74, -.2, .12, .1) }) },
  // le grand barbu : il la tient à deux bras, comme un petit
  { id: 'barbu', v: v({ fonce: .62, hale: .96, large: 1.08, machoire: 1.12, creux: .1, arcade: 1.2, nez: 1.15, nezLarge: 1.25, coupe: 'recul', barbe: .8, epais: .7, oeil: .55, lueur: [false, true], graine: 3 }), repos: BARBU,
    geste: [...[.33, .66, 1].map(u => ({ p: vers(BARBU, SERRE, u), v: { oeil: .55 - .3 * u } })), { p: { ...SERRE, tangage: SERRE.tangage + .05 }, v: { oeil: 0, lueur: [false, false] as [boolean, boolean] } }, { p: vers(BARBU, SERRE, .8), v: { oeil: .2, lueur: [false, false] as [boolean, boolean] } }] },
  // celui qui dort debout, la tête sur l'épaule du barbu
  { id: 'epaule', v: v({ fonce: .9, large: .96, machoire: .9, creux: .4, coupe: 'raie', longs: .3, nezLong: 1.1, oeil: .15, lueur: [false, false], graine: 4 }), repos: EPAULE,
    geste: [...[.25, .5, .75, .94].map(u => ({ p: vers(DEBOUT, EPAULE, u), v: { oeil: .5 - .35 * u } })), { p: longe(1), v: { oeil: .55 } }, { p: DEBOUT, v: { oeil: .55 } }, { p: longe(-1), v: { oeil: .55 } }] },

  // l'homme au crâne nu : il se frotte la tête, là où le bronze appuyait ; une fois, il soulève un petit
  { id: 'nu', v: v({ large: 1, crane: 1.05, machoire: 1, creux: .6, arcade: 1.1, nez: 1.1, coupe: 'couronne', oreilles: .9, oeil: .55, lueur: [true, false], graine: 5 }), repos: NU,
    geste: [{ p: p({ tete: [.02, 1, .17], roulis: .13, tangage: .46, haut: .34, g: couche(-.6, -.78, -.1, .34), d: tient(.62, [1.02, .7, .1], [.42, 1.4, .14], [-.9, .05, -.1], .34), cloche: posee(-.95, .9, .24) }) }, // la main quitte le crâne ; il se tourne, plonge les bras ; l'effort ; le petit assis, qui respire ; il baisse les yeux
      ...([[vers(NU, penche(-1.1, 0), .5)], [penche(-1.15, 0)], [penche(-.82, .5), -.82], [penche(-.42, 1), -.42], [penche(-.02, .8), -.02]] as [Pose, number?][]).map(([q, y]): Image => ({ p: q, derriere: 'bras', ...(y !== undefined && { avec: souleve(y) }) })),
      { p: leve(.12, 0), avec: porte(.12, 0) }, ensemble(0, .03), { p: leve(.12, .5), avec: porte(.12, .5) }, { p: leve(.12, 1), avec: porte(.12, 1) }, ensemble(1, -.03), { p: leve(.12, 1), v: { oeil: .1 }, avec: { ...porte(.12, 1), v: { ...PETIT, oeil: 0, lueur: [false, false] } } }] },
  // la vieille : elle nous regarde ; elle s'essuie la joue, une fois
  { id: 'vieille', v: v({ large: .94, machoire: .86, creux: .7, arcade: .8, nez: .95, levre: .7, coupe: 'recul', longs: .35, blanc: true, epais: .8, oeil: .5, lueur: [true, false], graine: 6 }), repos: VIEILLE,
    geste: ((a: Pose, b: Pose, r: Pose): Image[] => [{ p: vers(r, a, .5) }, { p: a }, { p: b }, { p: vers(b, { ...b, d: b.d && { ...b.d, m: [.34, .32, .6] } }, 1), v: { oeil: .1, lueur: [false, false] } }, { p: { ...b, tangage: b.tangage + .08 }, v: { oeil: 0, lueur: [false, false] } }])(p({ tete: [.02, .83, .2], roulis: -.02, tangage: .26, ep: .82, haut: .22, g: tient(-.5, [-.66, .02, .28], [-.2, .1, .72], [.7, .1, 0], .22), d: tient(.5, [.74, .02, .32], [.46, .24, .62], [-.45, .8, -.1], .22) }), p({ tete: [.03, .84, .2], roulis: .03, tangage: .24, ep: .82, haut: .22, g: tient(-.5, [-.66, .02, .28], [-.2, .1, .72], [.7, .1, 0], .22), d: tient(.5, [.78, .06, .32], [.4, .42, .56], [-.5, .8, -.12], .22) }), VIEILLE) },
  // deux qui se tiennent : le premier regarde, le second est derrière
  { id: 'maigre', v: v({ fonce: .5, hale: .92, large: .9, machoire: .84, menton: 1.15, creux: .9, nez: 1.25, nezLong: 1.2, nezLarge: .85, coupe: 'court', epais: .3, oeil: .6, lueur: [false, false], graine: 8 }), repos: p({ tete: [-.04, 1.2, .06], roulis: -.16, lacet: .28, haut: .54, ep: .95, penche: -.08, cloche: serree(.2, .2, .92, .02, .3), g: tient(-.6, [-.74, .1, .26], [-.02, .2, .74], [.8, .1, 0], .54), d: tient(.6, [.82, .12, .2], [.52, .5, .62], [-.6, .4, .1], .54) }) },
  { id: 'ronde', v: v({ fonce: .55, hale: .72, large: 1.06, machoire: 1.1, creux: 0, nez: .7, nezLarge: 1.15, levre: 1.25, coupe: 'boucles', epais: .8, oeil: .6, lueur: [false, false], graine: 9 }), repos: p({ tete: [.04, .86, .14], roulis: .2, lacet: -.12, haut: .24, g: couche(-.6, -.8, .02, .24), d: couche(.6, .8, .16, .24, .1), cloche: posee(.98, .9, .16, -.05) }) },

  // le vieux, assis de profil sur la margelle, sa cloche sur les genoux
  { id: 'profil', v: v({ hale: .95, large: .96, machoire: .92, creux: .7, arcade: 1.2, nez: 1.4, nezLong: 1.15, coupe: 'couronne', blanc: true, barbe: .5, epais: .8, oeil: .4, lueur: [false, false], graine: 10 }), repos: p({ tete: [.24, 1.32, -.05], lacet: 1.2, tangage: .2, roulis: -.12, tour: -1.1, ep: .95, haut: .66, penche: .1, cloche: { p: [.72, .06, .1], axe: [.12, 1, .1], h: .95 }, g: tient(-.1, [.12, .12, .4], [.62, .5, .52], [.8, .1, -.1], .66) }) },
  // celle qui regarde le ciel
  { id: 'ciel', v: v({ fonce: 1.1, large: .95, machoire: .9, creux: .3, nez: .9, coupe: 'raie', longs: .7, epais: .5, oeil: .9, lueur: [false, false], graine: 11 }), repos: CIEL,
    geste: [...[.25, .5, .75, 1].map(u => ({ p: vers(CIEL, FOND, u), v: { oeil: .9 - .3 * u } })), { p: FOND, v: { oeil: .7, lueur: [true, false] as [boolean, boolean] } }] },
  { id: 'jeune', v: v({ fonce: .5, hale: .8, large: .98, machoire: .95, creux: .2, nez: .9, levre: 1.1, coupe: 'boucles', epais: .5, oeil: .6, lueur: [false, true], graine: 12 }), repos: JEUNE,
    geste: ((a: Pose, b: Pose): Image[] => [{ p: vers(JEUNE, a, .5) }, { p: a }, { p: vers(a, b, .5) }, { p: b, v: { oeil: .9 } }])(p({ tete: [.02, .86, .14], roulis: -.12, lacet: -.1, tangage: -.16, ep: .92, haut: .22, g: couche(-.58, -.8, .1, .22), d: couche(.58, .78, -.06, .22, .1) }), p({ tete: [.05, .92, .02], roulis: .04, lacet: -.42, tangage: -.55, ep: .92, haut: .26, g: couche(-.58, -.8, .1, .26), d: couche(.58, .78, -.06, .26, .1) })) },

  // en face, à l'envers pour nous : surtout des épaules et des cheveux
  { id: 'face1', v: v({ fonce: .6, hale: .85, large: 1.05, machoire: 1.1, coupe: 'ras', barbe: .3, oeil: .5, lueur: [false, false], graine: 13 }), repos: p({ tete: [-.04, .98, .12], roulis: .12, lacet: .1, ep: 1.12, haut: .34, g: couche(-.68, -.88, -.1, .34), d: couche(.68, .86, .24, .34), cloche: posee(-.98, .92, .2) }) },
  { id: 'face2', v: v({ fonce: 1, large: .94, machoire: .88, coupe: 'raie', longs: .6, oeil: .5, lueur: [false, false], graine: 14 }), repos: p({ tete: [.06, .82, .16], roulis: -.3, lacet: -.1, ep: .88, haut: .2, g: couche(-.56, -.7, .2, .2), d: couche(.56, .74, -.04, .2, .1) }) },
  { id: 'face3', v: v({ large: 1, machoire: 1, coupe: 'recul', blanc: true, creux: .5, oeil: .5, lueur: [false, false], graine: 15 }), repos: p({ tete: [0, 1.14, .06], roulis: .08, lacet: -.3, haut: .5, cloche: serree(0, .1, .95, -.02), g: tient(-.62, [-.8, .06, .22], [-.2, .24, .76], [.8, .1, 0], .5), d: tient(.62, [.8, .06, .22], [.26, .2, .76], [-.8, .1, 0], .5) }) },
  // les derniers venus : un seul, à l'écart, et un tout au fond
  { id: 'seul', v: v({ fonce: .7, large: 1, machoire: .95, coupe: 'court', creux: .5, oeil: .45, lueur: [false, false], graine: 16 }), repos: p({ tete: [.02, .96, .14], roulis: .06, lacet: -.14, haut: .34, g: tient(-.62, [-.8, .02, .26], [-.3, .32, .7], [.7, .5, 0], .34), d: tient(.62, [.8, .02, .26], [.28, .3, .72], [-.7, .4, 0], .34), cloche: serree(0, -.1, .9, -.14) }) },
  { id: 'loin', v: v({ fonce: .75, large: .98, machoire: .92, coupe: 'noue', cote: 1, creux: .2, oeil: .5, lueur: [false, false], graine: 17 }), repos: p({ tete: [0, 1.1, -.1], roulis: -.1, lacet: .3, haut: .44, ep: .9, cloche: serree(-.1, -.15, .9, -.1, .2), g: tient(-.6, [-.8, .04, .16], [-.2, .16, .66], [.8, .1, 0], .44) }) },
  // ceux du soir : la cloche encore sur la tête, penchés ; leurs bras sont peints en jeu, ils tirent
  { id: 'fele', v: VISAGE, repos: p({ tete: [.02, 1.5, .1], roulis: .1, tangage: .08, ep: 1.12, haut: .82, coiffe: 'fele' }) },
  { id: 'guet1', v: VISAGE, repos: p({ tete: [-.06, 1.38, .1], roulis: -.16, tangage: .08, ep: 1.08, haut: .7, penche: -.06, coiffe: true }) },
  { id: 'guet2', v: VISAGE, repos: p({ tete: [.08, 1.56, .1], roulis: .08, tangage: .08, ep: 1.12, haut: .88, penche: .05, coiffe: true }) },
];

/** Comment chacun s'en va, quand ce n'est pas comme les autres. */
const ALLURES: Record<string, Allure> = {
  garcon: { monte: .28, yeux: .95, lueur: [true, true] }, barbu: { monte: .16 }, epaule: { monte: .24 }, vieille: { monte: .1, dos: 1, yeux: .6 }, profil: { monte: .1, dos: .8 }, jeune: { yeux: .9 }, seul: { baisse: .5 },
  ciel: { yeux: .95, lueur: [false, false], tete: { tangage: -.42, lacet: .5, roulis: .1 } },
};
export const MONDE: Personne[] = GENS.map(m => { const d = DEPARTS[m.id]; return { ...m, part: d ? sEnVa(m, d.vers, ALLURES[m.id] ?? {}) : [] }; });

/** Toutes ses images, colonne par colonne. */
export function images(m: Personne): (Image | null | undefined)[] {
  const l: (Image | null | undefined)[] = [{ p: m.repos }, { p: inspire(m.repos, m.v.oeil === 0) }, ...(m.geste ?? [])];
  if ((REPONDENT as readonly string[]).includes(m.id)) { l[SALUT] = { p: salue(m.repos, .5), v: { oeil: m.v.oeil * .6 } }; l[SALUT + 1] = { p: salue(m.repos, 1), v: { oeil: 0, lueur: [false, false] } }; }
  m.part.forEach((q, i) => { l[DEPART + i] = { ...q, v: { ...q.v, droit: true } }; }); return l;
}
if (process.argv[1]?.endsWith('rond.monde.ts')) {
  const f = process.env.SORTIE ?? 'public/art/rooms/rond.gens.png', TOUS = [...PLACES, ...GUETTEURS], [de = 0, a = 99] = (process.argv[2] ?? '0-99').split('-').map(Number), [c0 = 0, c1 = 99] = (process.argv[3] ?? '0-99').split('-').map(Number), S = +(process.env.SOUS ?? 3), im = { w: CASE * IMAGES, h: CASE * TOUS.length, data: new Uint8ClampedArray(CASE * IMAGES * CASE * TOUS.length * 4) };
  if (fs.existsSync(f)) { const o = loadPng(f); if (o.h === im.h) for (let y = 0; y < im.h; y++) im.data.set(o.data.subarray(y * o.w * 4, y * o.w * 4 + Math.min(o.w, im.w) * 4), y * im.w * 4); }
  TOUS.forEach((q, n) => {
    if (n < de || n > a) return; const m = MONDE.find(r => r.id === q.id)!, l = images(m);
    for (let c = c0; c <= Math.min(c1, IMAGES - 1); c++) { const i = l[c], o = i ? cuire({ v: { ...m.v, ...i.v }, p: i.p, avec: i.avec }, sens(q), q.px, S, CASE, PIED, i.derriere) : null; for (let y = 0; y < CASE; y++) { const k = ((n * CASE + y) * im.w + c * CASE) * 4; if (o) im.data.set(o.data.subarray(y * CASE * 4, (y + 1) * CASE * 4), k); else im.data.fill(0, k, k + CASE * 4); } }
  });
  savePng(im, f);
}
