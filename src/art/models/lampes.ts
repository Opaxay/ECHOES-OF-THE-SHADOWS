/** ÉPISODE 3, la chambre des lampes : le râtelier du lampiste, et les barreaux de sa loge (invisibles : le décor les peint, eux ne font que l'ombre). */
import type { PropId, VoxelModel } from '../../core/types';
import { Sculpt } from './sculpt';

/** Râtelier à éteignoirs : deux montants sur patins, cinq traverses à crochets. 58 px de haut ; son ombre est une échelle, c'est tout ce qu'on lui demande. */
export function ratelier(): VoxelModel {
  const s = new Sculpt('ratelier' as PropId, 73, 64), H = 58, D = 12;
  const bois = s.material('221626 46303a 74503e a07850 c8a46c ecd49c', { fiber: [.6, .6, .07], grain: .3, wear: .22, dirt: .5 });
  const fer = s.material('1c2030 38404c 5c6a68 8c9484 c8bc88', { grain: .3, wear: .4 });
  for (const x of [-1, 1]) {
    s.fill([-D - 1, -2, 0], [D + 1, 2, H], bois, (u, v, w) => { const e = u * x; return e > D - 3 && e < D && Math.abs(v) < 1.6 && !(w > H - 2 && e > D - 1) ? .5 + (v > .6 ? .12 : 0) : -1; });
    s.fill([-D - 1, -7, 0], [D + 1, 7, 5], bois, (u, v, w) => { const e = u * x; return e > D - 3.4 && e < D + .4 && w < 2.2 + Math.max(0, 2.4 - Math.abs(v) * .5) && Math.abs(v) < 6.6 ? .42 : -1; });   // patin
    s.ball([x * (D - 1.5), 0, H + .4], 1.5, bois, .7);
  }
  for (let k = 0; k < 5; k++) {
    const w = 9 + k * (H - 13) / 4; s.box([-D + 2, -1.1, w - 1.2], [D - 2, 1.1, w + 1.2], bois, .68);
    for (const u of [-5, 0, 5]) { if (k === 1 && u === 5) continue; s.box([u - .5, 1, w - .4], [u + .5, 3, w + .6], fer, .7); s.box([u - .5, 2, w], [u + .5, 3, w + 1.8], fer, .8); }  // crochets ; l'un d'eux est tombé
  }
  // il en reste trois à sécher, sinon on croirait une vraie échelle ; en bas, pour que le haut de l'ombre reste net
  const br = s.material('1c2030 3c3c44 6c6048 a88c54 dcc078 fff0b0', { grain: .16, wear: .5 });
  for (const [k, u] of [[1, -5], [1, 0], [2, 5]] as const) { const w = 9 + k * (H - 13) / 4 - 6.4; s.lathe(u, 3.4, w, w + 6, q => { const v = (q - w) / 6; return v < .2 ? 3 : 2.5 * Math.sqrt(Math.max(.08, 1 - v * v * .8)); }, br, .6); }
  return s.build();
}

/** Un panneau de grille, 128 px sur 124 : huit barreaux au pas de 16 px. `manque` : barreau absent (du haut et du bas, il reste un moignon). `ecart` : deux barreaux tordus au milieu. */
function panneau(id: string, o: { manque?: number; ecart?: boolean } = {}): VoxelModel {
  const s = new Sculpt(id as PropId, 5), fer = s.material('1c2030 38404c 5c6a68 8c9484 c8bc88', { grain: .2 });
  for (let k = 0; k < 8; k++) s.fill([-16, -1, 0], [16, 1, 31], fer, (u, v, w) => {
    if (Math.abs(v) > .6 || (k === o.manque && w > 1 && w < 24)) return -1;
    const c = -13.5 + k * 4, tordu = o.ecart ? [0, 0, -.8, -3.4, 3.4, .8, 0, 0][k]! * Math.exp(-(((w - 8) / 6) ** 2)) : 0; return Math.abs(u - c - tordu) < .51 ? .5 : -1;
  });
  for (const w of [15, 29]) s.box([-16, -.6, w], [16, .6, w + 1], fer, .5);
  return { ...s.build(), scale: 4 };
}
export const grille = () => panneau('grille');
export const grille_trou = () => panneau('grille_trou', { manque: 3 });
export const grille_tordue = () => panneau('grille_tordue', { ecart: true });
