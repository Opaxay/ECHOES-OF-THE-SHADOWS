/**
 * QUI ILS SONT : un visage et une pose par personne. Repère et unités : rond.gens.ts ; leurs places : src/levels/rond.gens.ts.
 * `npx tsx tools/rooms/rond.monde.ts [0-18]` cuit une plage de PLACES puis GUETTEURS et la recolle dans public/art/rooms/rond.gens.png.
 */
import fs from 'node:fs';
import { CASE, GUETTEURS, IMAGES, PIED, PLACES, REPONDENT, SALUT, sens } from '../../src/levels/rond.gens';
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

/** Une image d'un geste : la pose, ce que le visage change, et qui l'on tient. */
interface Image { p: Pose; v?: Partial<Visage>; avec?: Gens['avec'] }
export interface Personne { id: string; v: Visage; repos: Pose; geste?: (Image | null)[] }
/** De la pose `a` à la pose `b`, tout ensemble. */
function vers(a: Pose, b: Pose, u: number): Pose {
  const n = (x: number, y: number) => x + (y - x) * u, l = (x: V, y: V): V => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])], br = (x: Bras | null, y: Bras | null) => x && y ? { e: l(x.e, y.e), c: l(x.c, y.c), m: l(x.m, y.m), d: l(x.d, y.d) } : u < .5 ? x : y, cl = (x: Cloche | null, y: Cloche | null) => x && y ? { ...x, p: l(x.p, y.p), axe: l(x.axe, y.axe), h: n(x.h, y.h) } : u < .5 ? x : y;
  return { tete: l(a.tete, b.tete), lacet: n(a.lacet, b.lacet), tangage: n(a.tangage, b.tangage), roulis: n(a.roulis, b.roulis), ep: n(a.ep, b.ep), haut: n(a.haut, b.haut), penche: n(a.penche, b.penche), tour: n(a.tour, b.tour), g: br(a.g, b.g), d: br(a.d, b.d), cloche: cl(a.cloche, b.cloche) };
}
/** S'incliner un peu, les yeux fermés : la tête descend vers la pierre, les épaules suivent à peine. */
const salue = (a: Pose, u: number): Pose => ({ ...a, tete: [a.tete[0] * (1 - .3 * u), a.tete[1] - .15 * u, a.tete[2] + .1 * u], lacet: a.lacet * (1 - .6 * u), tangage: a.tangage + (.42 - Math.min(.3, a.tangage) * .3) * u, haut: a.haut - .03 * u });
// ───── ce qu'ils font, une fois chacun ─────
const SERRE = p({ tete: [.0, 1.14, .16], roulis: .34, lacet: -.16, tangage: .3, ep: 1.16, haut: .56, penche: .02, cloche: serree(.12, .3, 1.02, -.08, .36), g: tient(-.74, [-.84, .14, .34], [.2, .24, .84], [.8, .2, 0], .56), d: tient(.74, [.92, .18, .3], [.36, .5, .78], [-.8, .4, .1], .56) });
const FOND = p({ tete: [.02, 1.1, .14], lacet: -.02, tangage: .14, roulis: -.1, haut: .4, ep: .9, cloche: serree(-.06, -.05, .9, -.2, .3), g: tient(-.58, [-.74, 0, .24], [-.14, .08, .76], [.8, .1, 0], .4), d: tient(.58, [.74, 0, .24], [.2, .02, .76], [-.8, .1, 0], .4) });
const DEBOUT = p({ tete: [.04, 1.12, .06], roulis: .02, lacet: -.5, tangage: .2, ep: .92, haut: .42, g: couche(-.58, -.7, -.06, .42), cloche: posee(.62, .84, .3, .06) });
/** le petit qu'on soulève */
const PETIT = v({ fonce: .95, hale: 1.06, large: 1.04, crane: 1.1, machoire: .8, menton: .72, creux: 0, arcade: .5, nez: .4, nezLong: .75, nezLarge: .8, levre: 1.05, bouche: .8, oreilles: .9, coupe: 'court', epais: .9, meche: .8, cote: -1, oeil: .9, lueur: [false, true], graine: 21 });
const porte = (y: number, u: number): NonNullable<Gens['avec']> => ({ v: PETIT, ou: [1.24, y, .16], ech: .78, p: p({ tete: [-.04, 1.14 - .04 * u, .06 + .12 * u], lacet: -.55 + .6 * u, tangage: -.24 + .42 * u, roulis: .16 + .04 * u, ep: .72, haut: .48, penche: -.1, g: couche(-.42, -.58, -.2, .48, .1), d: couche(.42, .58, .2, .48, .1) }) });
/** celui qui le soulève : un bras passé derrière lui, l'autre main contre sa poitrine ; il le regarde */
const leve = (y: number, u: number): Pose => p({ tete: [.04 - .02 * u, 1.06, .1], roulis: -.16 + .08 * u, lacet: .62 - .3 * u, tangage: .3, haut: .38, penche: -.05, cloche: posee(-.95, .9, .24), g: tient(-.6, [-.34, .1, .56], [.72, .34 + y * .8, .66], [.8, .2, 0], .38), d: tient(.62, [1.02, .34 + y * .5, -.3], [1.5, .5 + y, -.1], [.4, .3, .3], .38) });
const NU = p({ tete: [.02, 1.02, .16], roulis: .1, tangage: .4, haut: .34, g: couche(-.6, -.78, -.1, .34), d: tient(.62, [1.05, .62, .1], [.5, 1.3, .22], [-.8, .3, -.1], .34), cloche: posee(-.95, .9, .24) });
const VIEILLE = p({ tete: [0, .84, .2], roulis: -.08, tangage: .22, ep: .82, haut: .22, g: tient(-.5, [-.66, .02, .28], [-.2, .1, .72], [.7, .1, 0], .22), d: tient(.5, [.66, .02, .28], [.24, .1, .74], [-.7, .1, 0], .22), cloche: null }), JEUNE = p({ tete: [0, .78, .22], roulis: -.24, lacet: .2, ep: .92, haut: .18, g: couche(-.58, -.8, .1, .18), d: couche(.58, .78, -.06, .18, .1) });
const CIEL = p({ tete: [.04, 1.06, .02], lacet: .95, tangage: -.42, roulis: .08, haut: .4, ep: .9, cloche: serree(-.06, -.05, .9, -.2, .3), g: tient(-.58, [-.74, 0, .24], [-.14, .08, .76], [.8, .1, 0], .4), d: tient(.58, [.74, 0, .24], [.2, .02, .76], [-.8, .1, 0], .4) }), BARBU = p({ tete: [-.06, 1.16, .1], roulis: .14, lacet: -.22, tangage: .3, ep: 1.2, haut: .48, penche: .06, cloche: serree(.12, .34, 1.02, -.1, .34), g: tient(-.78, [-.92, .02, .26], [.02, .1, .82], [.8, .25, 0], .48), d: tient(.78, [1, .06, .22], [.5, .42, .72], [-.6, .5, .1], .48) });
const EPAULE = p({ tete: [-.26, .92, .06], roulis: .52, lacet: -.12, tangage: .2, ep: .92, haut: .26, penche: .16, g: couche(-.58, -.7, -.06, .26), cloche: posee(.62, .84, .3, .06) });
export const MONDE: Personne[] = [
  // la femme au chignon : elle nous regarde, sa cloche dans les bras
  { id: 'chignon', v: v({ fonce: .8, large: .95, machoire: .88, coupe: 'noue', cote: -1, nez: .8, levre: 1.15, oeil: .65, lueur: [true, false], graine: 2 }), repos: p({ tete: [.1, 1.08, .16], roulis: -.12, lacet: .1, haut: .42, cloche: serree(-.32, -.2, .92), g: tient(-.62, [-.86, .04, .2], [-.38, .22, .74], [.7, .15, .1], .42), d: tient(.62, [.72, .02, .3], [-.02, .02, .74], [-.8, .12, 0], .42) }) },
  // le garçon, endormi le menton sur ses bras croisés
  { id: 'garcon', v: v({ fonce: 1.15, hale: 1.06, large: .97, crane: 1.04, machoire: .82, menton: .8, creux: .02, arcade: .6, nez: .5, nezLong: .8, nezLarge: .8, levre: 1.1, bouche: .85, oreilles: .9, coupe: 'court', epais: 1, meche: 1, cote: 1, oeil: 0, lueur: [false, false], graine: 7 }), repos: p({ tete: [.02, .52, .34], roulis: .3, lacet: .14, tangage: .1, ep: .74, haut: .12, g: couche(-.5, -.72, .26, .12), d: couche(.5, .74, -.2, .12, .1) }) },
  // le grand barbu : il la tient à deux bras, comme un petit
  { id: 'barbu', v: v({ fonce: .62, hale: .96, large: 1.08, machoire: 1.12, creux: .1, arcade: 1.2, nez: 1.15, nezLarge: 1.25, coupe: 'recul', barbe: .8, epais: .7, oeil: .55, lueur: [false, true], graine: 3 }), repos: BARBU,
    geste: [...[.33, .66, 1].map(u => ({ p: vers(BARBU, SERRE, u), v: { oeil: .55 - .3 * u } })), { p: { ...SERRE, tangage: SERRE.tangage + .05 }, v: { oeil: 0, lueur: [false, false] as [boolean, boolean] } }, { p: vers(BARBU, SERRE, .8), v: { oeil: .2, lueur: [false, false] as [boolean, boolean] } }] },
  // celui qui dort debout, la tête sur l'épaule du barbu
  { id: 'epaule', v: v({ fonce: .9, large: .96, machoire: .9, creux: .4, coupe: 'raie', longs: .3, nezLong: 1.1, oeil: .15, lueur: [false, false], graine: 4 }), repos: EPAULE,
    geste: [...[.25, .5, .75, .94].map(u => ({ p: vers(DEBOUT, EPAULE, u), v: { oeil: .5 - .35 * u } })), null, { p: DEBOUT, v: { oeil: .55 } }] },

  // l'homme au crâne nu : il se frotte la tête, là où le bronze appuyait ; une fois, il soulève un petit
  { id: 'nu', v: v({ large: 1, crane: 1.05, machoire: 1, creux: .6, arcade: 1.1, nez: 1.1, coupe: 'couronne', oreilles: .9, oeil: .55, lueur: [true, false], graine: 5 }), repos: NU,
    geste: [{ p: p({ tete: [.02, 1, .17], roulis: .13, tangage: .46, haut: .34, g: couche(-.6, -.78, -.1, .34), d: tient(.62, [1.02, .7, .1], [.42, 1.4, .14], [-.9, .05, -.1], .34), cloche: posee(-.95, .9, .24) }) }, { p: vers(NU, leve(-1.1, 0), .7) }, { p: leve(-.62, 0), avec: porte(-.62, 0) }, { p: leve(-.16, 0), avec: porte(-.16, 0) }, { p: leve(.12, 0), avec: porte(.12, 0) }, { p: leve(.12, 1), avec: porte(.12, 1) }] },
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

/** La même, la poitrine pleine. */
const inspire = (p: Pose, dort: boolean): Pose => { const h = .05, m = (b: Bras | null) => b && { ...b, e: [b.e[0], b.e[1] + h, b.e[2]] as V }; return { ...p, tete: [p.tete[0], p.tete[1] + (dort ? .02 : .04), p.tete[2]], haut: p.haut + h, g: m(p.g), d: m(p.d) }; };
if (process.argv[1]?.endsWith('rond.monde.ts')) {
  const f = process.env.SORTIE ?? 'public/art/rooms/rond.gens.png', TOUS = [...PLACES, ...GUETTEURS], [de = 0, a = 99] = (process.argv[2] ?? '0-99').split('-').map(Number), S = +(process.env.SOUS ?? 3), im = { w: CASE * IMAGES, h: CASE * TOUS.length, data: new Uint8ClampedArray(CASE * IMAGES * CASE * TOUS.length * 4) };
  if (fs.existsSync(f)) { const o = loadPng(f); if (o.w === im.w && o.h === im.h) im.data.set(o.data); }
  TOUS.forEach((q, n) => {
    if (n < de || n > a) return; const m = MONDE.find(r => r.id === q.id)!, l: (Image | null | undefined)[] = [{ p: m.repos }, { p: inspire(m.repos, m.v.oeil === 0) }, ...(m.geste ?? [])];
    if ((REPONDENT as readonly string[]).includes(q.id)) { l[SALUT] = { p: salue(m.repos, .5), v: { oeil: m.v.oeil * .6 } }; l[SALUT + 1] = { p: salue(m.repos, 1), v: { oeil: 0, lueur: [false, false] } }; }
    for (let c = 0; c < IMAGES; c++) { const i = l[c], o = i ? cuire({ v: { ...m.v, ...i.v }, p: i.p, avec: i.avec }, sens(q), q.px, S, CASE, PIED) : null; for (let y = 0; y < CASE; y++) { const k = ((n * CASE + y) * im.w + c * CASE) * 4; if (o) im.data.set(o.data.subarray(y * CASE * 4, (y + 1) * CASE * 4), k); else im.data.fill(0, k, k + CASE * 4); } }
  });
  savePng(im, f);
}
