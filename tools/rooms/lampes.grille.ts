/** La grille. Fer noir en haut et en bas ; entre les deux, à hauteur de main, mille ans de paumes l'ont poli jusqu'au brillant. */
import { LAMPES_GEO as G, LAMPES_SPRITES } from '../../src/levels/lampes.room';
import { M, Pinceau, noise, smooth } from './lampes.pinceaux';

const g = G.grille;
/** Un barreau de 3 px, du seuil au linteau. `dx` : de combien il est tordu à la hauteur z. */
function barreau(d: Pinceau, x: number, y: number, z0: number, z1: number, dx: (z: number) => number = () => 0) {
  for (let z = z0; z < z1; z++) {
    const poli = smooth(20, 32, z) * (1 - smooth(66, 84, z)) * (.7 + .5 * noise(x * .37, z * .07, 8)), X = Math.round(x + dx(z)), saut = Math.abs(Math.round(x + dx(z + 1)) - X), penche = (dx(z + 1) - dx(z - 1)) * .5;
    const m = poli > .5 ? { ...M.poli, wet: .8 + .2 * poli } : M.fer, noeud = z % 60 < 4 && z > 8 ? 1 : 0;
    for (let i = -1 - noeud; i <= 1 + noeud + saut; i++) d.put(X + i, y - z, m, .46 - i * .13 + (i === -1 ? .1 : 0) + (noise(z * .3, x, 2) - .5) * .22 + (noeud && z % 60 === 3 ? .16 : 0), Math.max(-.9, Math.min(.9, i * .6)), Math.max(-.5, Math.min(.48, -penche * .5 * Math.sign(i || 1) + (noise(z * .5, x, 4) - .5) * .4)), z);
  }
}
export const X_BARREAUX = Array.from({ length: g.n }, (_, k) => g.x0 + k * g.pas);
export function grille(d: Pinceau) {
  for (const x of X_BARREAUX) {
    if (x === g.manque) { barreau(d, x, g.y, 0, 5); barreau(d, x, g.y, g.traverses[1] - 13, g.h, z => (g.h - z) * .14); continue; } // il a cassé net au pied, et en haut il en pend un bout
    const s = x === g.manque - g.pas ? -1 : x === g.manque + g.pas ? 1 : 0; // ses deux voisins ont cédé un peu, à hauteur d'épaule d'enfant
    barreau(d, x, g.y, 0, g.h, s ? z => s * 3.4 * Math.exp(-(((z - 26) / 17) ** 2)) : undefined);
  }
  for (const z0 of g.traverses) for (let x = G.loge.x0; x < G.loge.x1; x++) for (let k = 0; k < 4; k++) { const rivet = (x - g.x0 + 160) % g.pas < 2 && k > 0 && k < 3; d.put(x, g.y + 1 - z0 - k, M.fer, [.26, .42, .52, .74][k]! + (rivet ? .24 : 0) + (noise(x * .13, k, z0) - .5) * .16, 0, k === 3 ? .48 : k ? 0 : -.4, z0 + k); }
}
/** Les barreaux de la baie : les mêmes, sans un trou. Ceux du milieu sont une pièce mobile. */
export function baieBarreaux(d: Pinceau) {
  const b = G.baie; for (const x of b.barreaux) if (!(b.tordus as readonly number[]).includes(x)) barreau(d, x, G.nord, 0, b.h);
  for (const z0 of g.traverses) for (let x = b.x0; x < b.x1; x++) for (let k = 0; k < 4; k++) d.put(x, G.nord + 1 - z0 - k, M.fer, [.26, .42, .52, .74][k]! + (noise(x * .13, k, z0) - .5) * .16, 0, k === 3 ? .48 : k ? 0 : -.4, z0 + k);
}
/** Les deux du milieu, de droits à écartés. */
export function barreauxTordus() {
  const s = LAMPES_SPRITES.barreaux, d = new Pinceau(s.w * s.frames, s.h);
  for (let f = 0; f < s.frames; f++) { const k = f / (s.frames - 1); for (const [n, x] of G.baie.tordus.entries()) barreau(d, f * s.w + s.ax + x - s.at.x, s.ay, 0, G.baie.h, z => (n ? 1 : -1) * 13.6 * k * Math.exp(-(((z - 34) / 25) ** 2))); }
  return d.s;
}
