/** OBJETS DE L'ÉPISODE 3 : du bronze, une robe trop petite, un châle. Le râtelier et les grilles de la chambre des lampes sont dans lampes.ts. */
import type { VoxelModel } from '../../core/types';
import { noise3, Sculpt } from './sculpt';

/** Rayon d'une cloche de hauteur 1 : la courbe des planches à trousser de la fonderie (tools/rooms/fonderie.murs.ts). */
const COURBE = [[0, .52], [.05, .5], [.12, .44], [.25, .375], [.45, .325], [.68, .3], [.82, .27], [.91, .2], [.965, .11], [1, .02]] as const;
const profil = (q: number) => { for (let i = 1; i < COURBE.length; i++) { const a = COURBE[i - 1]!, b = COURBE[i]!; if (q <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, (q - a[0]) / (b[0] - a[0])); } return 0; };
const ROBE = '140f22 2a2038 42344e 5e4c66 80687e a88ea0';

/** La cloche du garçon, aux cotes de celle que porte le héros (tools/chars/hero_cloche.ts) : 13 px de large, 11 de haut. Lisse, un filet, un creux qu'elle a pris en tombant. Voxels d'un demi-px. */
export function cloche_petite(): VoxelModel {
  const s = new Sculpt('cloche_petite', 107);
  const bronze = s.material('1c1420 44283a 744832 a06e3c cc9e56 f8e09c', { grain: .04, wear: .12, dirt: .2 }), creux = s.material('07060c 100c14 241a24', { grain: .1, wear: 0, dirt: 0 });
  const PTS = [[0, 13.4], [1.4, 13.5], [3.2, 11.8], [5.6, 10.4], [8.8, 9.7], [12.4, 9.3], [15.8, 8.2], [18, 5.6], [18.8, 1]] as const;
  const R = (w: number) => { for (let i = 1; i < PTS.length; i++) { const a = PTS[i - 1]!, b = PTS[i]!; if (w <= b[0]) return a[1] + (b[1] - a[1]) * (w - a[0]) / (b[0] - a[0]); } return 0; };
  const dent = (u: number, v: number, w: number) => Math.max(0, 1 - Math.hypot((Math.atan2(v, u) - .95) / .36, (w - 10.4) / 3.6));
  s.fill([-14, -14, 0], [14, 14, 19], bronze, (u, v, w) => {
    const d = Math.hypot(u, v), r = R(w) - dent(u, v, w) * 1.5; if (d > r || (w < 16.6 && d < R(w) - 2)) return -1;
    // le jour vient de la gauche : un éclat étroit et long, une joue sombre à droite
    const a = Math.atan2(v, u), eclat = Math.exp(-(((a - 2.25) / .26) ** 2)) * .34; return .52 + eclat - Math.max(0, u / 13) * .16 + (w < 1.6 ? .2 : w < 3.4 ? -.2 : 0) - Math.min(.13, dent(u, v, w) * .4);
  });
  s.paint((u, v, w) => w < 17 && Math.hypot(u, v) < R(w) - dent(u, v, w) * 1.5 - .9 ? [creux, .3 + (w < 2 ? .5 : 0)] : null);
  s.fill([-5, -2, 17], [5, 2, 24], bronze, (u, v, w) => { const d = Math.hypot(u, w - 18.6); return d < 4 && d > 2 && Math.abs(v) < 1.2 && w > 18 ? .62 + (w > 21 ? .2 : 0) : -1; });   // anse
  return { ...s.build(), scale: .5 };
}

/**
 * La petite robe d'éteigneur, enfilée sur un manche de balai : 19 px, ronde, la même de tous les côtés (son ombre ne dépend pas du cran).
 * Le haut est une épaule plate et large : un seau renversé y tient même de travers. Trop longue, elle a été ourlée d'une main d'homme.
 */
export function habit(): VoxelModel {
  const s = new Sculpt('habit', 109);
  const drap = s.material(ROBE, { grain: .1, wear: .2, dirt: .5 }), noir = s.material('0a0814 141020', { grain: 0, wear: 0, dirt: 0 });
  const bois = s.material('1e1220 3a2030 60343a 8a5040 b87850 e0a870', { grain: .24, wear: .3 }), fil = s.material('8c7c7c d8c8b0', { grain: 0, wear: 0, dirt: 0 }), cuir = s.material('241420 4e2c30 7c4a3c a87050', { grain: .16, wear: .3 });
  const corde = s.material('4a2c34 8a6048 c49c68 ecd49c', { grain: .1, wear: 0, dirt: .1 });
  // le pied du balai : deux lattes en croix
  s.box([-6, -1, 0], [6, 1, 1.6], bois, .5); s.box([-1, -6, 0], [1, 6, 1.6], bois, .56);
  const R = (w: number) => w > 17.6 ? 5.8 : w > 14 ? 6.3 : w > 10.6 ? 5.5 + (w - 10.6) * .23 : 5.5 + (10.6 - w) * .25;      // épaules, taille serrée par la corde, évasé
  s.fill([-9, -9, 2], [9, 9, 19], drap, (u, v, w) => {
    const d = Math.hypot(u, v), a = Math.atan2(v, u), pli = Math.cos(a * 9 + Math.sin(w * .22) * .9) * Math.min(1, (18 - w) / 9), r = R(w) + pli * .42; if (d > r || (d < r - 2 && w < 16) || w < 2.2 + Math.max(0, pli) * .5) return -1;
    return .5 + pli * .26 + (w > 16.6 ? .12 : 0) - (w < 4 ? .06 : 0);
  });
  // manches vides, plaquées le long du corps : un relief d'un voxel, rien à l'ombre
  for (const x of [-1, 1]) s.fill([x > 0 ? 3 : -9, -1, 7], [x > 0 ? 9 : -3, 6, 17], drap, (u, v, w) => { const a = Math.atan2(v, u * x) - .5, d = Math.hypot(u, v); return Math.abs(a) < .3 && d > R(w) - .8 && d < R(w) + .8 ? (w < 8.6 ? .95 : .74) : -1; });
  s.paint((u, v, w, m) => {
    if (m !== drap) return null; const d = Math.hypot(u, v), a = Math.atan2(v, u);
    if (w > 17 && d < 3.4) return [noir, .3];                                                                     // col vide
    if (w > 17 && d < 4.6) return [cuir, .7];                                                                     // le cuir où pose le bronze
    if (w > 4 && w < 5.2 && d > 5.4 && (((a + 4) * 7.4) | 0) % 2 === 0) return [fil, .7];                         // l'ourlet, à grands points
    if (w > 9.8 && w < 11.4 && d > 4.6 && !(Math.abs(Math.abs(a - 1.57) - 1.07) < .3)) return [corde, .5 + (((a * 6 + w * 2 + 40) | 0) % 2) * .35];   // la corde
    return v > 3 && Math.abs(u - .4) < .6 ? [drap, w > 11 ? .02 : .12] : null;                                    // croisée devant
  });
  s.fill([.4, 4, 5], [3, 8, 11], corde, (u, v, w) => { const d = Math.hypot(u, v); return Math.abs(u - 1.6 - (10 - w) * .12) < .6 && d > R(w) - .4 && d < R(w) + .8 ? .7 : -1; });   // le bout de la corde
  s.box([-1, -1, 1], [1, 1, 18.9], bois, .72);
  return s.build();
}

/** Un châle à rayures et à franges, jeté sur le dossier de `chaise` : à poser au même point, au même cran, z = 0. Un pan descend jusqu'à l'assise. */
export function chale(): VoxelModel {
  const s = new Sculpt('chale', 113);
  const laine = s.material('2c1830 5a3048 8c4c5c c07c74 e8b498 fce4c8', { grain: .12, wear: .16, dirt: .5 }), raie = s.material('1c3444 34606c 64989c acd0c0', { grain: .1, wear: .1 }), frange = s.material('6c4c50 b08c78 ecd4ac', { grain: .3, wear: .1 });
  const avant = (u: number) => 12.4 + (u + 6) * .5, dos = (u: number) => 14 - u * .3;       // bas de chaque pan
  s.fill([-8, -8, 7], [8, 0, 28], laine, (u, v, w) => {
    const onde = Math.sin(u * 1.25) * .32, front = -2.4 + onde * (26 - w) * .07 + (w < 15 ? (15 - w) * .1 : 0), back = -5.8 + onde * .3, bord = 6.9 + (w < 20 ? .4 : 0) - Math.max(0, w - 25) * .6;
    if (Math.abs(u) > bord) return -1; const pli = .5 + Math.sin(u * 1.25) * .1 * Math.min(1, (28 - w) / 6);
    if (w > 25.4 && w < 27.4 && v > back - .5 && v < front + .6) return pli + .12;                                      // par-dessus le dossier
    if (Math.abs(v - front) < .75 && w > avant(u) && w < 26.4) return pli; return Math.abs(v - back) < .75 && w > dos(u) && w < 26.4 ? pli - .14 : -1;
  });
  s.fill([-8, -4, 7], [8, 2, 24], frange, (u, v, w) => { const h = avant(u) - w, front = -2.4 + Math.sin(u * 1.25) * .1 + (w < 15 ? (15 - w) * .1 : 0); return h > 0 && h < 2.2 && Math.abs(v - front) < .75 && ((u + 20) | 0) % 2 === 0 && Math.abs(u) < 7 ? .7 : -1; });
  s.paint((u, v, w, m, t) => { if (m !== laine) return null; const k = v > -4 ? w - avant(u) : w - dos(u); return k > 1.2 && k < 3.4 ? [raie, t + (k > 2 && k < 2.8 && ((u + 20) | 0) % 3 === 0 ? .4 : .1)] : k > 5 && k < 6 ? [raie, t + .06] : null; });
  return s.build();
}

/**
 * Le chariot de l'Ancien : sa robe et sa cloche, gardées sur un bâti de bois qui roule sur la voie étroite (roues à ± 15 px).
 * 40 x 22 px au sol, 58 de haut : bâti jusqu'à 12, robe jusqu'à 34, puis la cloche.
 */
export function chariot(): VoxelModel {
  const s = new Sculpt('chariot', 127, 64);
  const bois = s.material('140c18 281824 422a30 624038 845a46 a87a58 caa072', { fiber: [.09, .5, .5], grain: .26, wear: .24 }), fer = s.material('0a0a16 1c1c2c 34343f 545462 74727a a8a49c', { grain: .24, wear: .5 });
  const robe = s.material(ROBE, { grain: .1, wear: .24, dirt: .6 }), or = s.material('5c3828 a06c34 e0ac54 fff0b0', { grain: .1, wear: .3 });
  const patine = s.material('0c2430 1c4a4c 34786c 5ca488 94c8a0 d8ecc0', { grain: .16, wear: .3, dirt: .5 });
  // bâti : deux longerons, un plateau de planches, quatre roues à joue
  s.box([-20, -11, 7.4], [20, 11, 10], bois, .5); for (const v of [-9, 9]) s.box([-20, v - 1.6, 4.6], [20, v + 1.6, 7.6], bois, .36);
  s.paint((u, v, w, m, t) => m === bois && w > 9 && ((v + 22) / 4.4 % 1) < .24 ? t - .34 : null);
  for (const u of [-15, 15]) for (const v of [-9.6, 9.6]) s.fill([u - 5, v - 2, 0], [u + 5, v + 2, 9], fer, (a, b, w) => { const d = Math.hypot(a - u, w - 4.2), e = (b - v) * Math.sign(v); return d < (e < -.6 ? 4.4 : 3.6) ? (d < 1.2 ? .9 : d > 2.6 ? .62 : .3) : -1; });
  for (const u of [-20, 20]) for (const v of [-6, 6]) s.box([u - .8, v - .8, 8], [u + .8, v + .8, 11], fer, .8);            // boulons
  s.tube([[20, 0, 8.6], [23, 0, 8], [23.6, 0, 5.4], [21.6, 0, 4]], .9, fer, .7);                                        // crochet d'attelage
  // la robe tient debout par habitude : un cône de plis lourds, ouvert devant sur du noir
  s.lathe(0, 0, 10, 34, w => 14.8 - (w - 10) * .1 + (w < 13 ? (13 - w) * .3 : 0) - (w > 31 ? (w - 31) * .9 : 0), robe, .5, w => w < 30 ? 11 : -1);
  s.paint((u, v, w, m) => {
    if (m !== robe) return null; const a = Math.atan2(v, u), pli = Math.cos(a * 13 + Math.sin(w * .1 + a) * 1.1), chute = Math.sin((w - 34) * .3 + Math.abs(a - 1.57) * 3.2);
    if (w < 11.6) return [or, .3 + pli * .2]; return [robe, .44 + pli * .24 + (v > 6 && w > 22 ? chute * .16 : 0) + (w > 31 ? .1 : 0)];
  });
  s.carve((u, v, w, m) => m === robe && v > 5 && Math.abs(u) < (29 - w) * .16 && w > 9);                                   // l'ouverture
  s.lathe(0, 0, 10, 30, () => 10.8, s.material('07060c 120e1a', { grain: .2, wear: 0, dirt: 0 }), .2);
  // la cloche : lèvre dorée par les mains, deux filets, une couture de cuivre là où elle a fendu
  const Z = 32, H = 24.4; s.lathe(0, 0, Z, Z + H, w => profil((w - Z) / H) * 26, patine, (u, v, w) => { const a = Math.atan2(v, u); return .5 + Math.exp(-(((a - 2.2) / .4) ** 2)) * .26 - Math.max(0, u / 14) * .2; }, w => w < Z + 4 ? profil((w - Z) / H) * 26 - 3 : -1);
  s.paint((u, v, w, m, t) => {
    if (m !== patine) return null; const h = w - Z, a = Math.atan2(v, u);
    if (h < 1.6) return [or, .72 + t * .2]; if (h > 5 && h < 6) return [patine, t + .24]; if (h > 4 && h < 5) return [patine, t - .3]; if (h > 17 && h < 18) return [patine, t + .2];
    if (v > 0 && h < 13 && Math.abs(u - 5 - Math.sin(h * .9) * .9) < .8) return [or, ((h | 0) % 3 ? .6 : .9)];                   // la fente recousue
    return noise3(u * .16, v * .16, w * .1, 9) > .66 && a > 0 ? [or, t * .7] : null;
  });
  s.fill([-5, -2, 54], [5, 2, 61], or, (u, v, w) => { const d = Math.hypot(u, w - 56.4); return d < 3.2 && d > 1.5 && Math.abs(v) < 1.1 ? .6 : -1; });
  return s.build();
}
