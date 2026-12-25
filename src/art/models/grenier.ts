/** OBJETS DE L'ÉPISODE 5 : un grand cerf-volant et le fil qui le tient. */
import type { VoxelModel } from '../../core/types';
import { hash3, noise3, Sculpt, type P3 } from './sculpt';

const BOIS = '1e1220 3a2030 60343a 8a5040 b87850 e0a870';
/** Le cerf-volant au-dessus de son pied, px : la croix des baguettes, la tête, la pointe du bas. */
export const VOL = { z: 44, tete: 61, bas: 27 } as const;
/**
 * Le grand cerf-volant, taillé sur le patron du petit (items.ts) et jamais fini : l'oeil n'est qu'un trait de fusain, un quartier est du papier de registre.
 * 36 px d'envergure, 61 de haut avec la queue. Sculpté pour une lampe qui marche : la tête penche vers la lumière et la queue fuit vers le mur,
 * si bien qu'en passant la lampe lui fait lever le nez et lui rabat la queue derrière lui. À pendre de face (cran 0).
 */
export function grand_cerfvolant(): VoxelModel {
  const s = new Sculpt('grand_cerfvolant', 157, 64);
  const rouge = s.material('3c1028 78203a b43a40 e06a48 ffa468', { grain: .16, wear: .1, dirt: .3 }), creme = s.material('5c4454 947870 c8ac90 f0dcb4 fff6d8', { grain: .16, wear: .1, dirt: .3 }), gris = s.material('4c4860 78748c a8a4a8 d4ccbc', { grain: .16, wear: .1 });
  const bois = s.material(BOIS, { grain: .2, wear: .2 }), encre = s.material('241c34 443850', { grain: .1, wear: 0, dirt: 0 }), bleu = s.material('142850 24508c 4488b4 88c4cc', { grain: .1 });
  const { z: Z, tete: T, bas: B } = VOL, W = 18, axe = (u: number, w: number) => 1.2 + (w - Z) * .2 - u * u * .012;        // tête vers le sud, ailes un peu en arrière
  const demi = (w: number) => (w > Z ? (T - w) / (T - Z) : (w - B) / (Z - B)) * W;
  s.fill([-19, -8, B], [19, 10, T], creme, (u, v, w) => Math.abs(u) <= demi(w) && Math.abs(v - axe(u, w)) < .8 ? .66 - Math.abs(u) * .006 : -1);
  s.paint((u, _v, w) => {
    const nord = w > Z, est = u > 0;
    if (demi(w) - Math.abs(u) < 1.1) return [creme, .95];                                                        // ourlet
    if (nord && est) return [gris, .62 - ((w | 0) % 3 === 0 && noise3(u * .5, 0, w, 2) > .3 ? .34 : 0)];         // page de registre, ses lignes
    return nord !== est ? [rouge, .56 + noise3(u * .2, 0, w * .2, 5) * .1] : null;
  });
  // l'oeil : deux traits de fusain, pas encore peint
  s.paint((u, v, w) => { const d = Math.hypot(u, (w - Z + 1) * 1.5); return v > axe(u, w) - .2 && ((d > 5.2 && d < 6.3 && hash3(Math.floor(u), 0, Math.floor(w), 4) > .16) || (d < 2.4 && d > 1.4)) ? [encre, .4] : null; });
  s.fill([-1, -8, B], [1, 9, T], bois, (_u, v, w) => Math.abs(v - axe(0, w) + 1.2) < .8 ? .6 : -1); s.fill([-18, -8, Z - .8], [18, 9, Z + .8], bois, (u, v, w) => Math.abs(v - axe(u, w) + 1.2) < .8 ? .5 : -1);
  // la queue descend en deux boucles et s'en va vers le nord
  const tail: P3[] = [[0, -2.2, B + 1], [-1.4, -3.6, 23], [-4.6, -6, 19], [-5, -8.6, 15], [-1.6, -11.4, 12], [2.4, -14, 9], [3, -16.4, 5], [0, -18.4, 2]]; s.tube(tail, .8, bois, .8);
  ([[2, bleu], [3, creme], [4, rouge], [5, bleu], [6, creme], [7, rouge]] as const).forEach(([k, m]) => { const p = tail[k]!; s.fill([p[0] - 4, p[1] - 1.2, Math.max(0, p[2] - 2)], [p[0] + 4, p[1] + 1.2, p[2] + 3], m, (u, v, w) => { const x = Math.abs(u - p[0]), z = Math.abs(w - p[2]); return x < 3.6 && z < .6 + x * .5 && Math.abs(v - p[1]) < 1 ? .74 : -1; }); });
  return s.build();
}

/** La bobine de fil rouge : deux joues de bois, une brassée de fil, un bout qui s'échappe. 10 px ; voxels d'un demi-px. */
export function bobine(): VoxelModel {
  const s = new Sculpt('bobine', 163);
  const bois = s.material(BOIS, { grain: .2, wear: .3 }), fil = s.material('4c0c24 8c1c30 cc3038 f45c4c ffa080', { grain: .04, wear: .1, dirt: .3 });
  const R = (w: number) => w < 2.6 || w > 16.4 ? 7.6 - (w < .8 || w > 18.2 ? .8 : 0) : 5.4 + Math.sin((w - 2.6) / 13.8 * Math.PI) * 1.1;
  s.lathe(0, 0, 0, 19, R, bois, (u, _v, w) => w > 18 ? .8 : .58 - u * .01);
  s.paint((u, v, w) => { if (w < 2.6 || w > 16.4) return Math.hypot(u, v) < 1.7 && w > 17 ? [bois, 0] : null; return [fil, .5 + ((w + Math.atan2(v, u) * .3 + 20) % 2 < .9 ? .24 : -.06) - u * .012]; });
  s.tube([[4.6, 4.6, 12], [7.4, 6, 8], [8.4, 7.4, 3], [11, 8, .8], [13.6, 5, .7], [12, 1, .7]], .7, fil, .66);
  return { ...s.build(), scale: .5 };
}
/** Une petite lampe de veillée, éteinte : coupelle d'étain, col, mèche noire, une anse ronde. 10 px ; voxels d'un demi-px. La même pour tout le monde. */
export function veilleuse(): VoxelModel {
  const s = new Sculpt('veilleuse', 171);
  const etain = s.material('241f3c 4a4a6c 7e8298 b4b8bc e0dcc8 fff8e0', { grain: .06, wear: .24, dirt: .24 }), suie = s.material('0c0a1c 1c182c 34283a', { grain: .1 });
  // un pied, un ventre plat, un col : la taille se resserre deux fois, c'est ce qui la fait lire à dix pixels
  const R = (w: number) => w < 1.6 ? 7 : w < 3 ? 4.4 : w < 9.4 ? 4.6 + 4.6 * Math.sin((w - 3) / 6.4 * Math.PI * .82 + .2) : w < 12 ? 3.4 : 4.4;
  s.lathe(0, 0, 0, 14, R, etain, (u, v, w) => .52 - u * .02 + v * .012 + (w > 12 ? .24 : w > 5.4 && w < 7 ? .14 : 0));
  const anse: P3[] = []; for (let i = 0; i <= 9; i++) { const a = 2 + i * .29; anse.push([-8 + Math.cos(a) * 4, 0, 7.4 + Math.sin(a) * 4]); } s.tube(anse, 1, etain, .6);
  s.lathe(0, 0, 13, 18, w => w < 14 ? 3 : 1.1, suie, .5);
  return { ...s.build(), scale: .5 };
}
