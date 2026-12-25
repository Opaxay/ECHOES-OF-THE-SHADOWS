/**
 * OBJETS DE L'ÉPISODE 4 : les accessoires d'un théâtre d'ombres. Tous plats et de face : une chose plate parallèle à l'écran y fait
 * la même ombre à toutes les tailles, d'où que vienne la lampe. C'est ce qui permet à un seul pantin d'en jouer deux.
 */
import type { VoxelModel } from '../../core/types';
import { noise3, Sculpt } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870', FER = '141828 2c3448 4c5a68 7c8c88 b8bc9c', LAITON = '4a3430 8a5c34 d0a048 f8dc88 fff8d0';

/**
 * Pantin de bois peint sur sa tige : le personnage va de z = 33 à 64, ni tout à fait un homme ni tout à fait un enfant.
 * La tige est là pour l'énigme : une lampe haute lui met les pieds au sol, une lampe basse le perche à mi-hauteur de l'autre.
 */
export function mannequin(): VoxelModel {
  const s = new Sculpt('mannequin', 131, 64);
  const bois = s.material(BOIS, { fiber: [.5, .5, .1], grain: .2, wear: .24 }), peau = s.material('5c3438 a06850 d8a070 f8d8a0', { grain: .08, wear: .1 });
  const habit = s.material('14283c 20485c 38788c 6cb0b0 b8e0cc', { grain: .1, wear: .1 }), braies = s.material('3c2030 6c3c40 a06850 d09c70', { grain: .1 }), cuir = s.material('120c20 2c1a30 4e2c3a 7c4a48', { grain: .1, wear: .3 }), laiton = s.material(LAITON, { grain: 0 });
  s.lathe(0, 0, 0, 3, w => w < 1.4 ? 7 : 5.4, bois, .5); s.lathe(0, 0, 2, 5, () => 2.2, bois, .66); s.lathe(0, 0, 4, 46, () => 1.05, bois, .7);
  const F = 33, flat = (v: number, t = 1) => Math.abs(v) < t;
  // jambes un peu écartées : un jour entre elles
  for (const x of [-1, 1]) {
    s.fill([-7, -2, F], [7, 2, F + 12], braies, (u, v, w) => flat(v) && Math.abs(u - x * (3.7 - (w - F) * .11)) < 1.7 ? .5 + (Math.abs(w - F - 6.4) < .6 ? -.3 : 0) : -1);
    s.fill([-9, -2, F], [9, 3, F + 2.4], cuir, (u, v, w) => { const e = u * x; return flat(v) && e > 1.8 && e < (w - F > 1.3 ? 5.4 : 6.8) ? .6 : -1; });
  }
  // blouse évasée, épaules rondes, ceinture
  const HW = (w: number) => { const q = w - F; return q > 20.4 ? 5.2 - (q - 20.4) * 1.5 : q > 13 ? 4.1 + (q - 13) * .15 : 5.5 - (q - 10.4) * .5; };
  s.fill([-7, -2, F + 10.4], [7, 2, F + 23], habit, (u, v, w) => flat(v) && Math.abs(u) < HW(w) ? .52 + Math.sin(u * 1.5) * .08 + (w - F > 19 ? .1 : 0) : -1);
  s.paint((u, v, w, m, t) => m === habit && Math.abs(w - F - 14) < .8 ? [cuir, .8] : m === habit && v > 0 && Math.abs(u) < .6 && w > F + 15 ? [habit, t - .3] : null);
  // bras : épaule, coude, main ouverte ; écartés du corps
  for (const x of [-1, 1]) {
    s.tube([[x * 5, 0, F + 20], [x * 7.4, 0, F + 15.4], [x * 8.6, 0, F + 10.6]], 1.55, habit, .5, 1.4); s.ball([x * 8.9, 0, F + 9.4], 1.6, peau, .66);
    for (const p of [[x * 5, F + 20], [x * 7.4, F + 15.4]] as const) s.fill([p[0] - 1, 0, p[1] - 1], [p[0] + 1, 1, p[1] + 1], laiton, () => .7);
  }
  s.box([-1.4, -1, F + 21], [1.4, 1, F + 24], peau, .4);
  s.fill([-5, -2, F + 22], [5, 2, F + 31], peau, (u, v, w) => flat(v) && Math.hypot(u / 3.7, (w - F - 26.8) / 4.1) < 1 ? .66 : -1);
  s.carve((_u, v, w) => w > F && Math.abs(v) > 1);              // deux px d'épaisseur : vu de très loin sur le côté, il doit encore se lire
  s.paint((u, v, w, m) => { if (m !== peau || w < F + 23) return null; const h = w - F - 26.8; if (h > 1.4 - Math.abs(u) * .1 || Math.abs(u) > 3) return [cuir, .45 + Math.sin(u * 2) * .2]; return v > 0 && Math.abs(Math.abs(u) - 1.5) < .6 && Math.abs(h) < .8 ? [cuir, 0] : null; });
  return s.build();
}

/** Lune de papier huilé sur sa hampe : cercle de bois, visage passé. Disque de 17 px, centre à 51. De profil, un trait. */
export function cerceau(): VoxelModel {
  const s = new Sculpt('cerceau', 137, 64);
  const bois = s.material(BOIS, { grain: .2, wear: .3 }), papier = s.material('6c5460 a88c80 dcc8a0 f8ecc4 fffce4', { grain: .12, wear: 0, dirt: .2 }), encre = s.material('4c3c5c 8878a0', { grain: 0, wear: 0, dirt: 0 });
  for (const [x, y] of [[-6, 3.4], [6, 3.4], [0, -6]] as const) s.tube([[0, 0, 6], [x, y, .8]], 1, bois, .5);
  s.lathe(0, 0, 4, 44, () => 1.05, bois, .66); s.lathe(0, 0, 20, 21.6, () => 1.9, bois, .8);
  const Z = 51; s.fill([-9, -2, Z - 9], [9, 2, Z + 9], papier, (u, v, w) => { const d = Math.hypot(u, w - Z); return d < 8.6 && Math.abs(v) < (d > 7.2 ? 1.6 : .8) ? .74 - (d > 5 ? .06 : 0) : -1; });
  s.paint((u, _v, w, m) => {
    if (m !== papier) return null; const h = w - Z, d = Math.hypot(u, h); if (d > 7.2) return [bois, .72 + (u < 0 ? .14 : 0)];
    // deux paupières closes, une bouche qui sourit à peine, l'ombre d'un croissant
    for (const x of [-2.4, 2.4]) if (h < 2.4 && Math.abs(Math.hypot(u - x, h - 2.6) - 1.5) < .5) return [encre, .2];
    if (h < -2 && Math.abs(Math.hypot(u, h + 1) - 2.6) < .5) return [encre, .3]; return Math.hypot(u + 3, h - 1) > 8 ? [papier, .5] : null;
  });
  return s.build();
}

/** Cape d'opéra ouverte sur son portant : deux longs pans, un jour droit entre eux (22 px de large, jusqu'à z = 35), des épaules et un col raide. 44 px de haut, 46 de large. */
export function cape_theatre(): VoxelModel {
  const s = new Sculpt('cape_theatre', 139, 64);
  const velours = s.material('1c0c28 38163c 602450 94386c c8648c f0a8b4', { grain: .08, wear: .2, dirt: .5 }), doublure = s.material('6a3c28 a86c34 dca44c f8d880', { grain: .1, wear: .1 }), or = s.material(LAITON, { grain: .06 }), bois = s.material(BOIS, { grain: .2 });
  for (const x of [-1, 1]) { s.box([x * 16 - .8, -.8, 0], [x * 16 + .8, .8, 37], bois, .5); s.box([x * 16 - 1.2, -6, 0], [x * 16 + 1.2, 6, 1.6], bois, .56); }
  s.fill([-24, -4, .8], [24, 4, 40], velours, (u, v, w) => {
    const e = Math.abs(u), pli = Math.sin(e * 1.1 + (w < 30 ? .4 : 0)), large = 22.8 - (w < 30 ? (30 - w) * .02 : (w - 30) ** 2 * .075), dedans = w < 35 ? 11 : -1; if (e > large || e < dedans) return -1;
    if (w < 1 + Math.max(0, pli) * .8) return -1; return Math.abs(v - pli * .7 * Math.min(1, (40 - w) / 12)) < 1.3 ? .46 + pli * .22 + (w > 36 ? .16 : 0) : -1;
  });
  // les bords retournés montrent la doublure ; semis d'étoiles cousues
  s.paint((u, v, w, m) => {
    if (m !== velours) return null; const e = Math.abs(u); if (e < 13 && w < 36.4) return [doublure, .56 + Math.sin(w * .5) * .12]; if (w < 3) return [or, .5 + (((e + 40) | 0) % 2) * .24];
    const a = Math.round(u / 5.2), b = Math.round(w / 7), du = u - a * 5.2 - (b % 2) * 1.6, dw = w - b * 7; return v > 0 && (Math.abs(du) < .6 && Math.abs(dw) < 1.2 || Math.abs(dw) < .6 && Math.abs(du) < 1.2) ? [or, .72] : null;
  });
  // col raide, relevé derrière la tête qui manque
  s.fill([-9, -4, 36], [9, 3, 44], doublure, (u, v, w) => { const e = Math.abs(u), h = w - 36; return e < 4.4 + h * .42 && Math.abs(v + 1.6 - e * .12) < 1.1 && h < 7.6 - (e < 2 ? 2 - e : 0) * .6 ? .5 + (h > 6 ? .3 : 0) : -1; });
  s.ball([0, 1.6, 36.4], 1.6, or, .8); s.tube([[-6, 1.4, 37.4], [0, 1.9, 35.8], [6, 1.4, 37.4]], .7, or, .7);
  return s.build();
}

/** Perche de décor sur deux pieds, sa frise peinte encore pendue dessous : un pan plein de 52 px de large, bord droit à z = 19. */
export function perche(): VoxelModel {
  const s = new Sculpt('perche', 149, 64);
  const bois = s.material(BOIS, { fiber: [.08, .5, .5], grain: .2, wear: .3 }), toile = s.material('2c2a48 48486c 74749c a4a4bc d8d0cc', { grain: .1, wear: .1, dirt: .4 }), peint = s.material('4a2c48 7c4864 b87880 e8b8a0', { grain: .1, wear: 0 }), corde = s.material('4a2c34 8a6048 c49c68 ecd49c', { grain: .1 }), fer = s.material(FER, { grain: .2, wear: .4 });
  for (const x of [-21, 21]) { s.tube([[x, -6, .8], [x, 0, 17]], 1, bois, .5); s.tube([[x, 6, .8], [x, 0, 17]], 1, bois, .6); s.box([x - .8, -4, 6], [x + .8, 4, 7.4], bois, .4); }
  s.fill([-27, -2, 16], [27, 2, 20], bois, (_u, v, w) => Math.hypot(v, w - 17.8) < 1.5 ? .7 : -1); for (const x of [-26, 26]) s.box([x - .9, -1.8, 16], [x + .9, 1.8, 19.6], fer, .7);
  // la frise : des vagues de carton-pâte sur la toile
  s.fill([-24, -1, 2], [24, 1, 17], toile, (u, _v, w) => w > 3 + Math.sin(u * .9) * .7 ? .56 + Math.sin(u * .7) * .1 : -1);
  s.paint((u, v, w, m) => { if (m !== toile || v < 0) return null; const q = w - 8 - Math.abs(((u + 60) % 8) - 4) * .8; return q < 0 ? [peint, q > -1.2 ? .95 : .5 - (w < 5 ? .2 : 0)] : null; });
  for (let x = -22; x <= 22; x += 5.5) s.fill([x - 1, -2, 15.6], [x + 1, 2.4, 20], corde, (u, v, w) => { const d = Math.hypot(v, w - 17.8); return Math.abs(u - x - (w - 17) * .2) < .6 && d < 2.2 && d > 1.4 ? .7 : -1; });
  s.paint((u, _v, w, m, t) => m === bois && Math.abs(u) < 27 && w > 16 && noise3(u * .3, 0, 0, 3) > .7 ? [bois, t - .2] : null);
  return s.build();
}

/** Hauteurs de flamme de la lampe de rampe, un cran de manivelle entre chacune. */
export const RAMPE = [14, 38, 62] as const;
/** La lampe de rampe : pied de fonte, mât à crémaillère, corolle de fer-blanc ouverte et flamme nue, qu'on doit voir de la salle. `cran` : 0, 1, 2. */
export function rampe(cran: 0 | 1 | 2, lit: boolean): VoxelModel {
  const s = new Sculpt((['lampe_rampe', 'lampe_rampe_mi', 'lampe_rampe_haut'] as const)[cran], 151, 64), Z = RAMPE[cran] - 5;
  const fonte = s.material(FER, { grain: .2, wear: .5 }), laiton = s.material(LAITON, { grain: .06, wear: .2 }), tole = s.material('2c3448 5c6c7c 98a8a8 dce4d0', { grain: .1, wear: .4 });
  s.lathe(0, 0, 0, 3, w => w < 1 ? 6.4 : 5.6 - (w - 1) * 1.2, fonte, .5); for (const a of [.5, 2.6, 4.7]) s.ball([Math.cos(a) * 5.6, Math.sin(a) * 5.6, 1], 1.4, fonte, .7);
  // fourreau fixe, puis la tige qui en sort ; la manivelle à droite
  const four = Math.min(Z, 22); s.lathe(0, 0, 2, four, () => 1.7, fonte, .56);
  if (Z > four) { s.lathe(0, 0, four, Z, () => 1.05, laiton, .56); s.paint((_u, v, w, m, t) => m === laiton && v > 0 && (w | 0) % 3 === 0 ? [laiton, t - .34] : null); }
  if (Z > 12) { s.lathe(0, 0, four - 1.6, four + .4, () => 2.4, laiton, .7); s.box([1, -.8, 13], [4.6, .8, 14.6], fonte, .7); s.box([3.8, -.8, 11], [5, .8, 14.6], laiton, .7); }
  s.lathe(0, 0, Z - 2, Z + 1, w => 2 + (w - Z + 2) * .5, laiton, .6); s.lathe(0, 0, Z, Z + 3, w => 3.6 + (w - Z) * .7, tole, .62, w => 2.4 + (w - Z) * .7);
  if (!lit) s.lathe(0, 0, Z + 1, Z + 4, () => .8, s.material('0d0b1e 2a2030'), .3);
  else s.lathe(0, 0, Z + 1, Z + 9, w => { const h = w - Z - 1; return h < 2.4 ? 1.3 + h * .3 : 2 * Math.sqrt(Math.max(0, (8 - h) / 5.6)); }, s.material('ff8a2c ffc04c fff0a8', { emissive: 1, grain: 0, wear: 0, dirt: 0 }), (_u, _v, w) => w < Z + 5 ? .9 : .3);
  return s.build();
}
