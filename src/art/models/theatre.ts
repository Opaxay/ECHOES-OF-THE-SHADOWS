/**
 * OBJETS DE L'ÉPISODE 4 : les accessoires d'un théâtre d'ombres. Tous plats et de face : une chose plate parallèle à l'écran y fait
 * la même ombre à toutes les tailles, d'où que vienne la lampe. C'est ce qui permet à un seul pantin d'en jouer deux.
 */
import type { VoxelModel } from '../../core/types';
import { FEUTRE, petiteCoiffe, PLUME } from './costume';
import { noise3, Sculpt } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870', FER = '141828 2c3448 4c5a68 7c8c88 b8bc9c', LAITON = '4a3430 8a5c34 d0a048 f8dc88 fff8d0';

/**
 * LE PETIT DU CONTE, pantin de bois peint sur sa tige : blouse bleue, tête rousse, un grelot au cou, et le chapeau à plume de l'autre, en tout petit.
 * Il va de z = 33 à 64, chapeau compris. La tige est là pour l'énigme : elle met ses pieds à hauteur d'épaule sur la toile, d'où que vienne une lampe basse.
 */
export const PETIT = { pied: 33, haut: 31 } as const;
export function mannequin(): VoxelModel {
  const s = new Sculpt('mannequin', 131, 64), F = PETIT.pied, plat = (v: number, t = 1) => Math.abs(v) < t;
  const bois = s.material(BOIS, { fiber: [.5, .5, .1], grain: .2, wear: .24 }), peau = s.material('5c3438 a06850 d8a070 f8d8a0', { grain: .06, wear: .1 }), roux = s.material('4c1c24 84342c b8542c e08444', { grain: .1, wear: .1 });
  const bleu = s.material('1c2c58 2c4c84 4878b4 7cacd8 b4d8ec', { grain: .06, wear: .1, dirt: .5 }), braies = s.material('3c2030 6c3c40 a06850 d09c70', { grain: .1 }), cuir = s.material('120c20 2c1a30 4e2c3a 7c4a48', { grain: .1, wear: .3 }), laiton = s.material(LAITON, { grain: 0, dirt: .2 });
  s.lathe(0, 0, 0, 3, w => w < 1.4 ? 7 : 5.4, bois, .5); s.lathe(0, 0, 2, 5, () => 2.2, bois, .66); s.lathe(0, 0, 4, F + 12, () => 1.05, bois, .7);
  // des jambes courtes, un jour entre elles
  for (const x of [-1, 1]) {
    s.fill([-5, -2, F], [5, 2, F + 9], braies, (u, v) => plat(v) && Math.abs(u - x * 3.6) < 1.35 ? .52 : -1);
    s.fill([-7, -2, F], [7, 3, F + 2.4], cuir, (u, v, w) => { const e = u * x; return plat(v) && e > 2.3 && e < (w - F > 1.3 ? 5 : 6.4) ? .6 : -1; });
  }
  // la blouse, trop large pour lui
  s.fill([-6, -2, F + 6.6], [6, 2, F + 17], bleu, (u, v, w) => { const q = w - F - 6.6; return plat(v) && Math.abs(u) < (q > 8 ? 3.9 - (q - 8) * .9 : 4.9 - q * .13) ? .5 + Math.sin(u * 1.7) * .1 - (q < 1 ? .16 : 0) : -1; });
  // bras articulés, un clou à l'épaule, un au coude
  for (const x of [-1, 1]) {
    s.tube([[x * 3.8, 0, F + 14.8], [x * 7.2, 0, F + 12.2], [x * 9, 0, F + 9]], 1.4, bleu, .56, 1.3); s.ball([x * 9.5, 0, F + 7.8], 1.5, peau, .66);
    for (const [a, h] of [[4, 14.4], [7.2, 12]] as const) s.fill([x * a - .6, 0, F + h - .6], [x * a + .6, 1, F + h + .6], laiton, () => .5);
  }
  // une grosse tête : c'est elle qui dit que c'est un petit
  s.fill([-5, -2, F + 15.6], [5, 2, F + 26], peau, (u, v, w) => plat(v) && Math.hypot(u / 4.1, (w - F - 20.4) / 4.4) < 1 ? .7 : -1);
  s.paint((u, v, w, m) => { if (m !== peau || w < F + 15) return null; const h = w - F - 20.4; if (Math.abs(u) > 2.7 && h > -2.6 || h > 1.9) return [roux, .5 + Math.sin(u * 2 + h) * .2]; return v > 0 && Math.abs(Math.abs(u) - 1.5) < .5 && Math.abs(h) < .8 ? [cuir, 0] : null; });
  s.ball([0, .4, F + 15.2], 1.3, laiton, .74);
  s.carve((_u, v, w) => w > F && w < F + 23 && Math.abs(v) > 1);   // deux px d'épaisseur : vu de très loin sur le côté, il doit encore se lire
  petiteCoiffe(s, [0, 0, F + 23.2]);
  return s.build();
}

/**
 * LE MÊME, ASSIS : c'est ainsi qu'on le trouve, sur sa croix de craie, les bras autour des genoux. On le relève en le prenant (`DEBOUT`, src/world/items.ts).
 * Sa découpe est, au point près, celle du petit du souvenir quand il s'est assis (`s_assoit_seul`, enfant forme 1, à 1,42) : l'un prend la place de l'autre sans que rien ne bouge. Un essai les compare (tests/coulisses.test.ts).
 * p la plume, f le feutre, o le galon, r les cheveux, v le visage, y l'oeil et la bouche, b la blouse, c la manche, m les mains, j les braies, s les souliers, g le grelot. `ASSIS.x` : la première colonne, depuis le milieu de sa place.
 */
export const ASSIS = { x: -9, vu: [
  '....ppppppp................',
  '..pppppppppp...............',
  '.pppppppppppp..............',
  '.ppppppppppppp.............',
  'pppppppppppppp.............',
  'ppppppppppppppp............',
  'pppp.....ppppfffff.........',
  'pp.........pfffffff........',
  '...........ffffffffff......',
  '...........ffffffffff......',
  '.....ff.....oooooffff......',
  '.....fffffffffooooooo......',
  '......ffffffffffffoo.......',
  '.........fffffffffff.......',
  '.......rrrrfffffffffff.....',
  '.......rrrrrrvffffffffffff.',
  '........rrrrrvvvvvvffffffff',
  '.......rrrrrrvvvyvvvv......',
  '......rrrrrrrvvvyvvvv......',
  '......rrrrrrvvvvvvvv.......',
  '.........rrrvvvvvvvv.......',
  '.........rrvvvvvvvyyv......',
  '..........rvvvvvvvv........',
  '.........bbvvvvvvv.........',
  '......bbbbbgg.vvv..........',
  '.....bbbbbbg...............',
  '.....bbbccbb...............',
  '.....bbbccbbb..............',
  '....bbbbccbbb..............',
  '...bbbbbccbbbbb............',
  '...bbbbbbccbbjjjj..........',
  '..bbbbbbbbccjjjjjjjjj......',
  '..bbbbbbbbbccccccccjmmmm...',
  '.bbbbbbbbbbbccccccccmmmm...',
  'bbbbbbbbbbbbbbbbbbccmmmm...',
  'bbbbbbbbbbbbbbjjjjjjjmmm...',
  'bbbbbbbbbbbbbbjjjjjjjj.....',
  'bbbbbbbbbbbbbbjjjjjjj......',
  '.bbbbbbbbbbb..jjjjjjjj.....',
  '..bbbbbbbb....ssssssss.....',
  '...bbbb.......sssssssss....',
] } as const;
export function mannequin_assis(): VoxelModel {
  const s = new Sculpt('mannequin_assis', 131, 64), H = ASSIS.vu.length, M: Record<string, [number, number]> = {
    p: [s.material(PLUME, { grain: 0, wear: 0, dirt: 0 }), .62], f: [s.material(FEUTRE, { grain: 0, wear: .3, dirt: .3 }), .5], o: [s.material(LAITON, { grain: 0 }), .6], r: [s.material('4c1c24 84342c b8542c e08444', { grain: .1, wear: .1 }), .55], v: [s.material('5c3438 a06850 d8a070 f8d8a0', { grain: .06, wear: .1 }), .7],
    y: [s.material('120c20 2c1a30 4e2c3a 7c4a48', { grain: 0 }), 0], b: [s.material('1c2c58 2c4c84 4878b4 7cacd8 b4d8ec', { grain: .06, wear: .1, dirt: .5 }), .46], j: [s.material('3c2030 6c3c40 a06850 d09c70', { grain: .1 }), .5], s: [s.material('120c20 2c1a30 4e2c3a 7c4a48', { grain: .1, wear: .3 }), .5],
  }; M.c = [M.b![0], .74]; M.m = [M.v![0], .72]; M.g = [M.o![0], .8];
  const la = (u: number, w: number) => ASSIS.vu[H - 1 - Math.floor(w)]?.[Math.floor(u) - ASSIS.x] ?? '.';
  for (const [c, [m, ton]] of Object.entries(M)) s.fill([ASSIS.x, -1, 0], [ASSIS.x + 28, 1, H], m, (u, _v, w) => la(u, w) !== c ? -1 : ton && Math.max(0, ton + (la(u, w + 1) === '.' ? .16 : 0) - (la(u, w - 1) === '.' || c === 'b' && la(u + 1, w) === 'c' ? .16 : 0) + (c === 'p' ? Math.sin(u * .9 - w * .7) * .1 : 0)));
  return s.build();
}

/** Le disque de la lune de papier : son milieu, son rayon, px. Le mur du treuil calcule son ombre avec. */
export const LUNE = { z: 51, r: 8.6 } as const;
/** Lune de papier huilé sur sa hampe : cercle de bois, visage passé. Disque de 17 px, centre à 51. De profil, un trait. */
export function cerceau(): VoxelModel {
  const s = new Sculpt('cerceau', 137, 64);
  const bois = s.material(BOIS, { grain: .2, wear: .3 }), papier = s.material('6c5460 a88c80 dcc8a0 f8ecc4 fffce4', { grain: .12, wear: 0, dirt: .2 }), encre = s.material('4c3c5c 8878a0', { grain: 0, wear: 0, dirt: 0 });
  for (const [x, y] of [[-6, 3.4], [6, 3.4], [0, -6]] as const) s.tube([[0, 0, 6], [x, y, .8]], 1, bois, .5);
  s.lathe(0, 0, 4, 44, () => 1.05, bois, .66); s.lathe(0, 0, 20, 21.6, () => 1.9, bois, .8);
  const Z = LUNE.z; s.fill([-9, -2, Z - 9], [9, 2, Z + 9], papier, (u, v, w) => { const d = Math.hypot(u, w - Z); return d < LUNE.r && Math.abs(v) < (d > 7.2 ? 1.6 : .8) ? .74 - (d > 5 ? .06 : 0) : -1; });
  s.paint((u, _v, w, m) => {
    if (m !== papier) return null; const h = w - Z, d = Math.hypot(u, h); if (d > 7.2) return [bois, .72 + (u < 0 ? .14 : 0)];
    // deux paupières closes, une bouche qui sourit à peine, l'ombre d'un croissant
    for (const x of [-2.4, 2.4]) if (h < 2.4 && Math.abs(Math.hypot(u - x, h - 2.6) - 1.5) < .5) return [encre, .2];
    if (h < -2 && Math.abs(Math.hypot(u, h + 1) - 2.6) < .5) return [encre, .3]; return Math.hypot(u + 3, h - 1) > 8 ? [papier, .5] : null;
  });
  return s.build();
}

/** Le jour de la fenêtre de décor, dans son cadre : demi-largeur, bas, hauteur, px. Deux fois plus grand, c'est exactement celui de la toile. */
export const CHASSIS = { demi: 8.5, z: 17.5, haut: 20 } as const;
/**
 * Un châssis de décor, vu de dos : des tasseaux, une croisée, de la toile de jute clouée sur les battants, deux pieds et leurs équerres.
 * Rien n'y est peint de ce côté-ci : il faut une lampe pour voir ce que c'est. Plat et de face, donc la même ombre à toutes les tailles. 42 px de haut, 34 de large.
 */
export function cape_theatre(): VoxelModel {
  const s = new Sculpt('cape_theatre', 139, 64), { demi: D, z: Z, haut: H } = CHASSIS, Z1 = Z + H, MI = Z + H * .56;
  const bois = s.material('1c1220 38222c 5c3834 80543c a47850 cca874', { fiber: [.5, .5, .1], grain: .24, wear: .26 }), toile = s.material('4c5870 7c90a4 b0c4cc dcecec ffffff', { grain: .16, wear: .02, dirt: .3 }), fer = s.material(FER, { grain: .2, wear: .4 }), plat = (v: number, t = 1.1) => Math.abs(v) < t;
  // les pieds : deux montants jusqu'au sol, un patin sous chacun, une équerre derrière
  for (const x of [-1, 1]) {
    s.box([x * 9.6 - 1, -1, 0], [x * 9.6 + 1, 1, Z], bois, .5); s.box([x * 9.6 - 1.2, -8, 0], [x * 9.6 + 1.2, 6, 1.8], bois, .42);
    s.tube([[x * 9.6, -7, 1.6], [x * 9.6, -1, 13]], .8, bois, .46);
  }
  // le cadre et sa croisée
  s.fill([-11, -2, Z - 2], [11, 2, Z1 + 2], bois, (u, v, w) => { const e = Math.abs(u); if (!plat(v) || e > D + 2) return -1; return e > D || w < Z || w > Z1 ? .6 : e < .9 || Math.abs(w - MI) < .8 ? .5 : -1; });
  // l'appui, qui déborde ; le chapeau du linteau
  s.fill([-14, -2, Z - 4.4], [14, 3, Z - 2], bois, (u, v) => Math.abs(u) < 12.4 && Math.abs(v) < 1.6 ? .7 : -1);
  s.fill([-14, -2, Z1 + 1.8], [14, 2, Z1 + 6], bois, (u, v, w) => plat(v) && Math.abs(u) < (w < Z1 + 3.2 ? 13 : 12.4 - (w - Z1 - 3.2) * 4.2) ? (w < Z1 + 3.2 ? .74 : .54) : -1);
  // deux battants étroits, un jour entre eux et le cadre : des tasseaux, la toile tendue dessus, ses clous ; deux pentures les tiennent
  for (const x of [-1, 1]) {
    s.fill([-18, -1, Z - 1], [18, 1, Z1 + 1], toile, (u, _v, w) => { const e = u * x - D - 3.2; return e > 0 && e < 5 && w > Z - .6 && w < Z1 + .4 ? .66 : -1; });
    s.paint((u, v, w, m) => { if (m !== toile || u * x < 0) return null; const e = u * x - D - 3.2, bord = e < 1 || e > 4 || w < Z + .8 || w > Z1 - 1; return bord ? [bois, .36] : Math.abs(w - MI) < .7 ? [bois, .5] : v > 0 && ((w * 2) | 0) % 7 === 0 ? [toile, .5] : null; });
    for (const w of [Z + 4, Z1 - 4]) s.fill([x * (D + 2.6) - 1.4, -1, w - .8], [x * (D + 2.6) + 1.4, 1.4, w + .8], fer, () => .6);
  }
  // les équerres d'angle
  for (const x of [-1, 1]) for (const w of [Z - .8, Z1 + .8]) s.fill([x * (D + 1) - .8, .6, w - .8], [x * (D + 1) + .8, 1.8, w + .8], fer, () => .62);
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
  // éteinte, c'est encore une lampe : l'huile affleure dans la corolle, et il en sort une grosse mèche de coton, brûlée du bout, où un point rougeoie. Un trou noir au milieu, et l'on y voyait une serrure
  if (!lit) {
    s.lathe(0, 0, Z + .4, Z + 2.2, w => 2.6 + (w - Z) * .7, s.material('2c1a2c 4c2c2c 74503c', { grain: .1, wear: 0 }), .5); s.lathe(0, 0, Z + 2, Z + 7.4, () => 1.35, s.material('9c8468 dcc8a0 fff4d4', { grain: .14, wear: 0 }), .86);
    s.lathe(.2, 0, Z + 7.2, Z + 9.4, w => 1.3 - (w - Z - 7.2) * .2, s.material('120e1c 2c2230', { grain: .1, wear: 0 }), .4); s.ball([1, .8, Z + 9.6], .8, s.material('ff5a24 ffa040', { emissive: 1, grain: 0, wear: 0, dirt: 0 }), .8);
  }
  else s.lathe(0, 0, Z + 1, Z + 9, w => { const h = w - Z - 1; return h < 2.4 ? 1.3 + h * .3 : 2 * Math.sqrt(Math.max(0, (8 - h) / 5.6)); }, s.material('ff8a2c ffc04c fff0a8', { emissive: 1, grain: 0, wear: 0, dirt: 0 }), (_u, _v, w) => w < Z + 5 ? .9 : .3);
  return s.build();
}
