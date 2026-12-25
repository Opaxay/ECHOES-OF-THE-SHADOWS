/** La salle : des rangs de fauteuils vus de dos, un couloir que des planches coupent en deux. Personne n'est peint : ceux qui s'assoient ici s'en iront. */
import { SALLE_GEO as G, SIEGES } from '../../src/levels/salle.room';
import type { Rng } from '../paint/kit';
import { M } from './salle.scene';
import { Deco, fbm, grain, noise, smooth } from './seuil.brushes';

const S = G.sud, A = G.axe;
/** Un strapontin relevé, vu de dos : dossier de velours clouté, l'assise qui dépasse. */
function siege(d: Deco, x: number, y: number, k: number) {
  const n = noise(x * .3, y * .3, 8);
  for (let z = 0; z < 20; z++) for (let i = -10; i <= 10; i++) {
    const haut = 18 - (Math.abs(i) > 8 ? 2 : Math.abs(i) > 6 ? 1 : 0); if (z > haut) continue; const cadre = Math.abs(i) > 8 || z > haut - 2 || z < 3, u = i / 10;
    if (z < 3 && Math.abs(i) < 8) continue;
    if (cadre) d.put(x + i, y - z, M.chene, k + .1 + (z > haut - 1 ? .24 : 0) - Math.abs(u) * .1, u * .7, z > haut - 1 ? .7 : 0, z);
    else d.put(x + i, y - z, M.siege, k + .04 + Math.sin(u * 2.6 + 1.5) * .14 + (n - .5) * .16 - ((i + 9) % 4 === 0 && (z === 4 || z === haut - 2) ? -.3 : 0) - (z < 6 ? .1 : 0), u * .5, .1, z);
  }
}
export function gradins(d: Deco, R: Rng) {
  const c = G.cloison; d.planks(0, G.w, S + 14, G.h, { ...M.parquet, dither: .3 }, R, (x, y) => (fbm(x * .03, y * .04, 5, 3) - .5) * .2 + .08 * smooth(16, 0, Math.abs(x - A)));
  // le tapis du couloir, élimé, et la rainure où la cloison se dresse
  for (let y = S + 14; y < G.h; y++) for (let x = A - 9; x <= A + 9; x++) { const u = Math.abs(x - A); if (noise(x * .6, y * .3, 9) > .2 + (u > 7 ? .2 : 0)) d.put(x, y, u === 7 ? M.dorure : M.siege, u === 7 ? .26 : .3 + (noise(x * .4, y * .4, 2) - .5) * .3 - (y % 7 === 0 ? .1 : 0), 0, 1, 0); if (u < 2 && y > c.y0 - 4 && y < c.y1) d.put(x, y, u ? M.cuivre : M.suie, u ? .4 : .05, 0, .9, 0); }
  for (const s of SIEGES) { d.under(s.x - 9, s.x + 9, s.y - 3, s.y + 2, .5, 4); siege(d, s.x, s.y, .42); }
  // vers le fond, plus rien ne se voit
  for (let y = G.h - 90; y < G.h; y++) for (let x = 0; x < G.w; x++) d.shade(x, y, 1 - .8 * smooth(G.h - 90, G.h - 8, y));
  // les murs, et leurs pilastres
  for (const x0 of [0, G.w - 9]) for (let q = 0; q < 4; q++) { const y = S + 40 + q * 56; d.box(x0, x0 + 9, y - 6, y, 0, 60, M.chene, { t: .32, vert: true }); d.face(y + .4, x0 + 1, x0 + 8, 44, 48, M.dorure, () => .5); }
}
