/** OBJETS DE LA RUE (épisode 2). Les grands sont sculptés en 64^3, un voxel par pixel : leur ombre au soleil se lit grandeur nature. */
import type { VoxelModel } from '../../core/types';
import { noise3, Sculpt, type P3 } from './sculpt';

/** Échelle de couvreur : deux montants francs, cinq barreaux tous les 12 px, crochets de faîtage. L'un des barreaux est recousu de corde. */
export function echelle_toit(): VoxelModel {
  const s = new Sculpt('echelle_toit', 73, 64);
  const bois = s.material('221626 46303a 74503e a07850 c8a46c ecd49c', { fiber: [.6, .6, .07], grain: .34, wear: .22, dirt: .5 });
  const fer = s.material('1c2030 38404c 5c6a68 8c9484 c8bc88', { grain: .3, wear: .4 });
  const corde = s.material('4a2c34 7e5440 b08450 d8b468 f6e09c', { grain: .24, wear: .1 });
  // montants équarris, à peine plus lourds en bas ; le pied droit a été scié et calé
  for (const x of [-1, 1]) {
    s.fill([-13, -2, 0], [13, 2, 62], bois, (u, v, w) => { const e = u * x; return e > 7 && e < (w < 12 ? 11.5 : 11) && Math.abs(v) < 2 ? .56 + (v > 1 ? .1 : 0) - (e > 10 ? .12 : 0) : -1; });
    s.fill([-13, -3, 0], [13, 3, 3], fer, (u, v, w) => { const e = u * x; return e > 6.4 && e < 11.9 && w < 2.4 ? .5 : -1; });
    // crochet : il coiffait le faîte, vers le nord
    s.tube([[x * 9, -1.4, 57], [x * 9, -1.6, 61], [x * 9, -4.4, 62.4], [x * 9, -7.4, 60.6], [x * 9, -8, 57.4]], 1.15, fer, .66);
    s.box([x * 9 - 1.6, 1.4, 54], [x * 9 + 1.6, 2.6, 59], fer, .5);
  }
  [6, 18, 30, 42, 54].forEach((w0, n) => {
    const sag = n === 1 ? .9 : n === 3 ? .5 : 0;                                      // usés au milieu, là où l'on pose le pied
    s.fill([-10, -2, w0 - 3], [10, 2, w0 + 3], bois, (u, v, w) => { const c = w0 - sag * (1 - (u / 7) ** 2), r = n === 1 ? 1.45 : 1.6; return Math.abs(u) < 10 && Math.hypot(v * .95, w - c) < r ? .74 - (Math.abs(u) < 4 && w > c ? -.12 : 0) : -1; });
    for (const x of [-1, 1]) s.box([x * 9 - .7, 1.6, w0 - .7], [x * 9 + .7, 2.6, w0 + .7], bois, .15);         // chevilles
  });
  // barreau du milieu : cassé, éclissé, ficelé
  s.fill([-5, -2.6, 28], [6, 2.6, 33], corde, (u, v, w) => { const r = Math.hypot(v, w - 30); return r < 2.3 && r > 1 && (Math.abs(u + 3) < 1.7 || Math.abs(u - 3.4) < 1.7) ? .55 + ((u + 40 | 0) % 2) * .24 : -1; });
  s.tube([[4.4, 1.8, 28.6], [4.8, 2.4, 26], [4, 2, 23.6]], .6, corde, .7);
  // fentes et noeuds
  s.paint((u, v, w, m, t) => m === bois && Math.abs(u) > 7 && v > 1 && (noise3(u * .9, 0, w * .09, 5) > .72 || Math.hypot(Math.abs(u) - 9, (w - 36) * .5) < .8) ? t - .34 : null);
  s.carve((u, v, w, m) => m === bois && u > 8.6 && w > 23 && w < 27 && u - 8.6 > Math.abs(w - 25) * 1.1 + .6);       // un éclat parti
  return s.build();
}

/**
 * Barque de pêche à fond plat sur deux tréteaux, 60 px de long, 25 de large : bordés à clin, un bordage manquant, bancs, un filet oublié.
 * Le plancher est à 14 px (on y pose `tas_barque` avec z = 14), le plat-bord à 25. Étrave à l'est au yaw 0.
 */
export function barque(): VoxelModel {
  const s = new Sculpt('barque', 83, 64);
  const bois = s.material('1e1626 402c38 6e4c44 966c50 bc9464 e4c48c', { fiber: [.09, .6, .5], grain: .3, wear: .2, dirt: .5 });
  const peint = s.material('102a3c 1c4a60 34747e 60a4a0 a4d4c0 e0f0d8', { fiber: [.1, .5, .5], grain: .16, wear: .2, dirt: .5 });
  const creux = s.material('120e1e 241a2a 3e2a38 5c4244 7c5e54', { fiber: [.1, .5, .5], grain: .2, wear: .1, dirt: .1 });
  const brut = s.material('221c2c 443a48 6c5c60 94807c bca898', { grain: .24, fiber: [.4, .4, .1], wear: .3 });
  const fer = s.material('1c2030 38404c 5c6a68 8c9484 c8bc88', { grain: .3, wear: .4 });
  const corde = s.material('3a2430 64443e 927050 bc9c68 e0cc98', { grain: .2, wear: .2 });
  // coque : la quille se relève aux deux bouts, l'étrave (est) plus haute et plus fine que le tableau (ouest)
  const E = 30, half = (u: number) => u > 0 ? 12.4 * Math.pow(Math.max(0, 1 - (u / E) ** 2.4), .62) : 12.4 - Math.pow(-u / 28.5, 2.6) * 4.2;
  const keel = (u: number) => 11.6 + (u > 6 ? ((u - 6) / 24) ** 2 * 8 : 0) + (u < -14 ? ((-u - 14) / 15) ** 2 * 3 : 0), rail = (u: number) => 25 + (u > 0 ? (u / E) ** 2 * 6 : (u / 29) ** 2 * 2);
  /** demi-largeur à cette hauteur : évasée, ventre rond ; -1 hors de la coque */
  const wide = (u: number, w: number) => { const q = (w - keel(u)) / (rail(u) - keel(u)); return q < 0 || q > 1 || u < -28.6 ? -1 : half(u) * (.62 + .38 * Math.pow(q, .55)); };
  const deck = 14;
  s.fill([-29, -13, 10], [31, 13, 32], bois, (u, v, w) => {
    const r = wide(u, w); if (r < 0 || Math.abs(v) > r || (Math.abs(v) < r - 1.7 && u > -27 && w > deck)) return -1;
    const lap = ((w - keel(u) * .55 - rail(u) * .45 + 40) / 3.1) % 1; return .52 + (lap > .7 ? -.3 : lap < .24 ? .12 : 0);   // bordés à clin
  });
  s.paint((u, v, w, m, t) => {
    const top = rail(u) - w, r = wide(u, w), out = Math.abs(v) > r - .95 || u < -28 || w < deck - 1;
    if (top < 1.5) return [bois, .86];                                                                            // plat-bord usé
    if (!out) return [creux, w < deck + .1 ? ((v + 40) / 3.4 % 1 < .3 ? .1 : .6) : .36 + (((u + 60) / 6 % 1) < .28 ? .34 : 0) + (top < 4 ? .16 : 0)];   // dedans : plancher, membrures
    return top < 6.8 && noise3(u * .2, v * .1, w * .42, 7) < .62 ? [peint, t + .06] : null;                        // bande peinte, écaillée
  });
  s.carve((u, v, w, m) => m !== creux && v > 6 && u > -14.5 && u < -4 + Math.sin(w * 2) && w > 16.4 && w < 19.2);     // un bordage a cédé
  s.fill([-15, 5, 16], [-3, 12, 20], creux, (u, v, w) => { const r = wide(u, w); return v > r - 2.9 && v < r - 1.6 ? 0 : -1; });
  // étrave, quille, tolets, bancs
  s.fill([24, -1.4, 10], [32, 1.4, 33.6], bois, (u, v, w) => Math.abs(u - (27.2 + (w - 20) * .19)) < 1.3 && w > 18.4 ? .66 : -1);
  s.fill([-27, -1.2, 9], [27, 1.2, 20], bois, (u, v, w) => w > keel(u) - 1.6 && w < keel(u) + .6 ? .34 : -1);
  for (const x of [-18, 14]) s.fill([x - 2.6, -12, 20.4], [x + 2.6, 12, 22], bois, (u, v, w) => Math.abs(v) < wide(u, w) - 1.6 ? (Math.abs(u - x) < .5 ? .5 : .74) : -1);
  for (const v of [-1, 1]) for (const x of [-7.4, -4.4]) s.box([x - .6, v * 11.8 - .8, 24], [x + .6, v * 11.8 + .8, 28], fer, .6);
  s.tube([[29.4, 0, 31], [28.2, 2, 28], [27.8, 3.4, 23], [28.4, 3.6, 17], [27.6, 4, 13]], .72, corde, .7);              // une amarre coupée
  s.fill([-26, -8, 14], [-21, 8, 22], corde, (u, v, w) => w < 17.4 + noise3(u * .3, v * .3, 1, 9) * 4 - Math.abs(v) * .2 && Math.abs(v) < wide(u, w) - 1.8 ? ((u + v * .8 + w + 60 | 0) % 3 ? .3 : .75) : -1);
  // tréteaux : une poutre en travers, deux paires de pieds écartés, une entretoise
  for (const x of [-17, 15]) {
    s.box([x - 1.6, -12, 9], [x + 1.6, 12, 11.8], brut, .66);
    for (const v of [-1, 1]) {
      s.fill([x - 1.6, v > 0 ? 7 : -13, 11], [x + 1.6, v > 0 ? 13 : -7, 15], brut, (a, b, w) => { const r = wide(a, w); return r > 0 && Math.abs(b) > r - .3 && Math.abs(b) < r + 1.9 ? .5 : -1; });   // cales
      for (const e of [-1, 1]) s.fill([x - 6, v > 0 ? 8.4 : -10.6, 0], [x + 6, v > 0 ? 10.6 : -8.4, 9.6], brut, (a, b, w) => Math.abs(a - x - e * (1 + (9.4 - w) * .36)) < 1.05 ? .58 : -1);
      s.fill([x - 4, v > 0 ? 9 : -10, 3], [x + 4, v > 0 ? 10 : -9, 4.4], brut, (a, b, w) => Math.abs(a - x) < 1.2 + (9.4 - w) * .36 ? .74 : -1);
    }
    s.box([x - .8, -9, 5], [x + .8, 9, 6.4], brut, .3);
  }
  return s.build();
}

/** Drap plié en pavé, noué d'une cordelette de chanvre : quatre épaisseurs molles, un coin qui s'échappe. */
export function drap(): VoxelModel {
  const s = new Sculpt('drap', 89);
  const toile = s.material('5c4c5c 8c7c7c b8a890 dccca8 f2e8cc fffaea', { grain: .1, wear: .16, dirt: .9 });
  const chanvre = s.material('3a2834 68503f 98784c c8a868', { grain: .2 });
  // quatre plis empilés : chacun est un coussin plat, arrondi côté pliure (est), feuilleté côté lisière (ouest)
  [[0, 9.4, 6.4, 0, 0], [2.6, 9, 6.2, .3, .3], [5.1, 9.2, 5.8, -.4, 0], [7.4, 8.2, 5.4, .2, -.3]].forEach(([w0, a, b, x, y], n) => s.fill([-12, -8, w0!], [12, 8, w0! + 3], toile, (u, v, w) => {
    const sag = Math.exp(-(((u - 1) / 2.4) ** 2)) * .5 * n * .5, h = w - w0! + sag, q = (Math.abs(u - x!) / a!) ** 5 + (Math.abs(v - y!) / b!) ** 5; if (q > 1 || h < 0 || h > 2.6 - Math.max(0, q - .5)) return -1;
    return .7 - (h < .9 ? .42 : 0) + (u > 0 ? .05 : Math.abs(v) > b! - 1.4 ? -.06 : 0) + Math.sin(u * .8 + n * 2) * .05;
  }));
  s.fill([-13, 1, 0], [-6, 8, 8], toile, (u, v, w) => { const k = (u + 13) / 6; return w < 1 + k * 5 && w > k * 5 - 1.4 && v < 7 - (1 - k) * 2 && v > 2 + (1 - k) * 2 && u < -8 ? .74 : -1; });    // coin échappé
  // la corde serre : un creux, puis un noeud
  s.paint((u, v, w, m) => Math.abs(u - 1) < 1 && (w > 8 || Math.abs(v) > 4.6) ? [chanvre, .5 + (((v + w + 40) | 0) % 2) * .3] : null);
  s.ball([1, .6, 10.2], 1.5, chanvre, .8); s.tube([[1.4, 1, 10], [3.4, 3, 9.8], [4.2, 5.4, 8.6]], .6, chanvre, .8); s.tube([[.6, .4, 10], [-1.6, -1.8, 9.9], [-2.6, -4, 9.6]], .6, chanvre, .7);
  return s.build();
}

/** Grand manteau d'homme, raide de sel : épaules nettes, longues basques fendues, écharpe tassée dans le col. 40 px ; un chapeau tient sur le col. De face un homme sans tête. */
export function grand_manteau(): VoxelModel {
  const s = new Sculpt('grand_manteau', 97, 64);
  const drapLourd = s.material('1a1624 342a38 584858 80686c ac8f84 d8c0a4', { grain: .12, wear: .34, dirt: .6 });
  const double = s.material('2a1c2c 5c3c44 8c6058 bc9078', { grain: .16 });
  const laine = s.material('1c2440 38486c 60789c 98b0c0 d0dcd8', { grain: .16, wear: .2, dirt: .6 });
  const laiton = s.material('4a3430 9a7038 e8c468 fff0b0', { grain: .1, wear: .3 });
  const HW = (w: number) => w > 30 ? 9.4 - Math.pow((w - 30) / 5, 2) * 5.6 : w > 21 ? 7.4 + (w - 21) * .222 : 7.4 + (21 - w) * .1;
  const hem = (u: number) => Math.max(0, 1.4 + Math.sin(u * .9) * .9 - Math.abs(u) * .1), slit = (u: number, w: number) => Math.abs(u + .3) < (10.5 - w) * .17;
  s.fill([-12, -7, 0], [12, 7, 36], drapLourd, (u, v, w) => {
    const h = HW(w), deep = 3.1 + (w > 28 ? .4 : 0) + (w < 21 ? (21 - w) * .075 : 0); if (w < hem(u) || slit(u, w) || Math.abs(u) > h) return -1;
    const e = Math.abs(v) / (deep * Math.sqrt(Math.max(0, 1 - (u / (h + 1.2)) ** 2)) + .5); if (e > 1 || (e < .55 && w < 26 && w > 1)) return -1;
    const pli = w < 20 ? Math.sin(u * 1.15 + Math.sin(w * .16) * .8) * Math.min(1, (20 - w) / 8) * .2 : 0; return .52 + pli + (w > 33 ? .1 : 0);
  });
  for (const x of [-1, 1]) {
    // manches lourdes : un jour entre le bras et le corps ; celle de droite un peu pliée
    const b = x > 0 ? 1.1 : 0; s.tube([[x * 8.4, 0, 31.4], [x * 11.2, .4, 24], [x * (11.8 + b), 1 + b, 13.6 + b]], 2.7, drapLourd, .54, 2.2);
    s.paint((u, v, w, m, t) => m === drapLourd && u * x > 9 && w < 17 + b && w > 15.6 + b ? [drapLourd, t - .3] : m === drapLourd && u * x > 9 && w < 13.4 + b ? [double, .3] : null);   // revers, intérieur vide
  }
  s.paint((u, v, w, m, t) => m === drapLourd && u < -10 && w > 21 && w < 25.4 && v > .6 ? [double, .72] : null);                       // coude rapiécé
  // croisé : bord, deux rangs de boutons, poches, martingale
  s.paint((u, v, w, m, t) => {
    if (m !== drapLourd || Math.abs(u) > 8.6) return null;
    if (v > 1.4) {
      if (Math.abs(u - 2.6) < .6 && w > 9 && w < 32) return [drapLourd, .06];
      if (w > 14 && w < 32 && (Math.abs(u - .9) < .7 || Math.abs(u + 3.4) < .7) && ((w - 14.5) % 5 < 1.2) && !(u < 0 && w > 28)) return [laiton, .8];
      if (Math.abs(Math.abs(u) - 5.2) < 1.9 && Math.abs(w - 14.6) < .6) return [drapLourd, .08];
      if (w > 27 && w < 34 && Math.abs(Math.abs(u) - (34.6 - w) * .5 - 1.4) < 1) return [double, .55];                              // revers du col
    } else if (v < -1.4 && Math.abs(w - 21.5) < 1.1 && Math.abs(u) < 5) return [drapLourd, Math.abs(Math.abs(u) - 3.6) < .7 ? .95 : .2];
    return w < 3 + noise3(u * .4, v * .4, 0, 5) * 3 ? [drapLourd, t + .26] : null;                                                  // sel séché en bas
  });
  // écharpe tassée dans le col relevé : à contre-jour, un cou et une mâchoire
  s.fill([-6, -6, 32], [6, 6, 40], laine, (u, v, w) => { const r = w < 34.5 ? 3.3 : w < 38 ? 3.9 + Math.sin((w - 34.5) * 1.4) * .3 : 4.1, d = Math.hypot(u / 1.02, v * 1.12); return d < r ? .5 + Math.sin(w * 2.1 + Math.atan2(v, u) * 1.4) * .22 : -1; });
  s.fill([-7, -6, 32], [7, 1, 38], drapLourd, (u, v, w) => { const d = Math.hypot(u, v * 1.1); return d > 4 && d < 5.4 - (w - 32) * .12 && v < 1 - (w - 32) * .5 ? .66 : -1; });
  s.fill([1, 2, 22], [6, 6, 36], laine, (u, v, w) => Math.abs(u - 3.2 + (35 - w) * .03) < 1.5 && v < 5 - Math.abs(w - 33) * .06 && v > 3 && w > 23 + (u | 0) % 2 ? .56 + ((w | 0) % 4 === 0 ? -.3 : 0) : -1);   // un pan qui pend
  return s.build();
}

/**
 * Le même manteau, mis à sécher : pincé aux épaules, plat, ouvert sur sa doublure, l'écharpe à côté sous sa propre pince.
 * Rien à la place du cou, et rien au-dessus : on doit voir du linge avant de voir un homme. La corde passe à 39 px, dans le sens de la largeur.
 */
export function manteau_linge(): VoxelModel {
  const s = new Sculpt('manteau_linge', 97, 64);
  const drapLourd = s.material('1a1624 342a38 584858 80686c ac8f84 d8c0a4', { grain: .12, wear: .3, dirt: .6 });
  const double = s.material('4c3040 86584e b88468 dcb48c f0d8b4', { grain: .14 });
  const laine = s.material('1c2440 38486c 60789c 98b0c0 d0dcd8', { grain: .16, wear: .2, dirt: .4 });
  const laiton = s.material('4a3430 9a7038 e8c468 fff0b0', { grain: .1, wear: .3 }), pince = s.material('5a3c34 b08858 ecd09c fff4d4', { grain: .1 });
  const P = 7.2, haut = (u: number) => Math.abs(u) > P ? 38.6 - (Math.abs(u) - P) * .9 : 38.6 - (1 - (u / P) ** 2) * 4.6, bas = (u: number) => 1.2 + Math.sin(u * .8 + 1) * 1 + Math.abs(u) * .05;
  const large = (w: number) => w > 31 ? 9.6 : 8 + (31 - w) * .05, ouvert = (w: number) => w > 32 ? 5.4 : .5 + Math.max(0, w - 9) * .2;
  // le dos d'abord, doublure vers nous ; puis les deux pans, qui s'écartent en haut
  s.fill([-13, -2, 0], [13, 0, 40], double, (u, v, w) => w < haut(u) && w > bas(u) && Math.abs(u) < large(w) ? .5 + Math.sin(u * 1.2 + w * .05) * .16 - (w > haut(u) - 1.4 ? .3 : 0) : -1);
  s.fill([-13, 0, 0], [13, 2, 40], drapLourd, (u, v, w) => { const o = ouvert(w), d = Math.abs(u + .4); return w < haut(u) + .2 && w > bas(u) - .6 && Math.abs(u) < large(w) + .2 && d > o ? .54 + Math.sin(u * 1.1 + Math.sin(w * .14)) * .16 * Math.min(1, (34 - w) / 12) + (d < o + 1.2 ? .22 : 0) : -1; });
  for (const x of [-1, 1]) {
    // manches plates, vides, qui tombent droit : le poignet bâille sur sa doublure
    s.fill([x > 0 ? 8 : -15, -1.6, 9], [x > 0 ? 15 : -8, 2.4, 37], drapLourd, (u, v, w) => { const c = 10 + (36 - w) * .11, a = Math.abs(u * x - c); return a < 2.2 && w < 36.4 - Math.max(0, u * x - 9) * 1.1 && w > 11.4 + x * .8 ? .5 + (u * x > c ? .1 : -.08) - (a > 1.7 ? .12 : 0) : -1; });
    s.paint((u, v, w, m, t) => m === drapLourd && u * x > 9.4 && w < 13.4 + x * .8 ? [double, .34] : m === drapLourd && u * x > 9.4 && w < 16.4 + x * .8 && w > 15.4 + x * .8 ? [drapLourd, t - .3] : null);
    s.box([x * P - 1, -2.6, 35.6], [x * P + 1, 2.8, 41.2], pince, .7);
  }
  s.paint((u, v, w, m) => m !== drapLourd || v < .6 || Math.abs(u) > 8.6 ? null : u > ouvert(w) + 1 && u < ouvert(w) + 2.6 && w > 8 && w < 30 && (w - 8.5) % 5 < 1.4 ? [laiton, .85] : Math.abs(Math.abs(u) - 6) < 1.8 && Math.abs(w - 14) < .6 ? [drapLourd, .08] : null);
  // l'écharpe, pliée en deux sur la corde : rayures, franges
  s.fill([-22, -1.6, 8], [-16, 1.6, 40], laine, (u, v, w) => { const c = -18.8 + Math.sin(w * .12) * .5, a = Math.abs(u - c), long = v > 0 ? 13 : 19; return a < 2.3 && w < 39.8 && (w > long || w > long - 3.4 && ((u + 40) * 1.2 | 0) % 2 === 0) ? .56 - (a > 1.6 ? .14 : 0) + ((w + 1) % 7 < 2 ? .34 : 0) : -1; });
  s.box([-19.8, -2.4, 36.4], [-17.8, 2.6, 41.4], pince, .74);
  return s.build();
}

/** Enseigne de tôle découpée : un poisson. Son contour compte plus que sa face : c'est son ombre, quatre fois plus grande, qu'on verra. L'oeil est un trou. */
const POISSON = ['#......####....', '##...########..', '.##.###########', '..#########.###', '..############.', '.##.##########.', '##...########..', '#......####....'];
export function poisson_tole(): VoxelModel {
  const s = new Sculpt('poisson_tole', 107), tole = s.material('1c1c2c 39404c 5c6870 84928e b2bab0 d6d8c8', { grain: .14, wear: .3, dirt: .5 }), l = POISSON[0]!.length, h = POISSON.length;
  s.fill([-l / 2, -1, 0], [l / 2, 1, h], tole, (u, v, w) => { const i = Math.floor(u + l / 2), j = Math.floor(w); return POISSON[h - 1 - j]?.[i] === '#' ? .5 + (j > 4 ? .16 : j < 2 ? -.16 : 0) + (i > 3 && i < 10 && (i + j) % 3 === 0 ? -.2 : 0) + (i < 2 ? .1 : 0) : -1; });
  return s.build();
}

/** Portemanteau nu, à la taille du grand manteau : trois pieds, une perche, des épaules, une boule pour le chapeau (posé à 40). On doit voir tout de suite ce qui y manque. */
export function valet(): VoxelModel {
  const s = new Sculpt('valet', 109, 64), bois = s.material('3a2034 6a4038 9c6848 cc9860 f0c88c', { fiber: [.8, .8, .25], grain: .24, wear: .3 });
  for (const [x, y] of [[-6, 2.6], [6, 2.6], [0, -5]] as const) s.tube([[0, 0, 6], [x * .6, y * .6, 2.6], [x, y, .6]], 1, bois, .5);
  s.lathe(0, 0, 3, 35, w => w > 20 && w < 21.4 ? 1.9 : 1.15, bois, .56);
  // les épaules, d'une seule pièce cintrée : le bout tombe, comme sous un habit
  s.tube([[-6.6, 0, 29.2], [-4.4, 0, 31.4], [0, 0, 32.4], [4.4, 0, 31.4], [6.6, 0, 29.2]], 1.35, bois, .7);
  s.ellipsoid([0, 0, 37], [2.9, 2.7, 3], bois, (u, v, w) => .62 + (w - 37) * .06);
  return s.build();
}

/** Chapeau de paille à large bord, galon passé, un accroc dans le bord. Calotte basse, bord qui retombe devant et derrière. */
export function chapeau(): VoxelModel {
  const s = new Sculpt('chapeau', 101);
  const paille = s.material('5c3830 94683c c49448 e4bc68 f8dc98 fff4c8', { grain: .05, wear: .1, dirt: .3 });
  const galon = s.material('1c1830 34385c 5c6890', { grain: .08, wear: .1 });
  const brim = (u: number, v: number) => 2.7 - (Math.hypot(u, v) / 10.4) ** 2 * 1.5 + ((u * u - v * v) / 108) * .7;
  s.fill([-11, -11, 0], [11, 11, 5], paille, (u, v, w) => {
    const d = Math.hypot(u, v), a = Math.atan2(v, u); if (d > 10.4 || (Math.abs(a - 1.02) < .09 && d > 7.6) || Math.abs(w - brim(u, v)) > .98) return -1;
    return d > 9.2 ? .82 : .56 + (Math.floor(d) % 3 === 0 ? -.16 : 0);                                              // tresses en rond, ourlet clair
  });
  s.lathe(0, 0, 2, 9, w => w < 7 ? 5.4 - (w - 2) * .1 : 4.9 - (w - 7) ** 2 * .42, paille, (u, v, w) => w > 7 ? .8 : .62, w => w < 6 ? 3.8 : -1);
  s.carve((u, v, w) => w > 8 && Math.hypot(u * .55, v) < 1.5);                                                      // calotte pincée
  s.paint((u, v, w) => { const d = Math.hypot(u, v); return w > 3 && w < 5 && d > 4 && d < 5.7 ? [galon, .5] : null; });
  return s.build();
}

function lampeAs(lit: boolean): VoxelModel {
  const s = new Sculpt('lampe_fenetre', 103);
  const cuivre = s.material('2c1428 5c2838 94443a c87444 f0b060 fff0b8', { grain: 0, wear: .2, dirt: .1 });
  // soucoupe relevée, tige à bague, cuve ventrue, col : la taille se resserre deux fois, c'est ce qui la dessine de loin
  const R = (w: number) => w < 1 ? 6.4 : w < 2.2 ? 7.4 : w < 3.2 ? 3.4 : w < 5 ? 1.7 : w < 6 ? 2.6 : w < 7.4 ? 1.7 : w < 9 ? 4.4 : w < 13 ? 6.2 : w < 14.2 ? 5 : w < 15.2 ? 3 : w < 16.4 ? 1.8 : 2.6;
  s.lathe(0, 0, 0, 17.4, R, cuivre, (u, v, w) => {
    const eclat = Math.exp(-(((Math.atan2(v, u) - 2.3) / .34) ** 2)) * .34;       // le jour glisse sur la cuve, à gauche
    return (w < 1 ? .4 : w < 2.2 ? .7 : w < 3.2 ? .36 : w < 7.4 ? .46 : w < 9 ? .3 : w < 13 ? .5 : w < 14.2 ? .72 : w < 16.4 ? .4 : .76) + (w > 9 && w < 14.2 ? eclat - Math.max(0, u) * .03 : 0);
  }, w => w > 1 && w < 2.2 ? 5.4 : -1);
  const arc: P3[] = []; for (let i = 0; i <= 10; i++) { const a = -2 + i * .4; arc.push([7.4 + Math.cos(a) * 3, 0, 10 + Math.sin(a) * 3.2]); } s.tube(arc, .8, cuivre, .56);      // anse : un vrai jour dedans
  s.lathe(0, 0, 17, 19, () => .9, s.material(lit ? 'ff9030 ffd070' : '0d0b1e 2a2030', lit ? { emissive: 1 } : {}), .3);
  if (lit) s.lathe(0, 0, 18, 27, w => w < 20.6 ? 1.6 + (w - 18) * .34 : 2.5 * Math.sqrt(Math.max(0, (27 - w) / 6.4)), s.material('ff8a2c ffc04c fff0a8', { emissive: 1, grain: 0, wear: 0, dirt: 0 }), (u, v, w) => w < 22.6 ? .9 : .3);
  return s.build();
}
/** Petite lampe à huile de cuivre, flamme nue : elle attend sur un appui de fenêtre. Flamme à 21 px (FIRE_Z). */
export const lampe_fenetre = () => lampeAs(false);
export const lampeAllumee = () => lampeAs(true);
