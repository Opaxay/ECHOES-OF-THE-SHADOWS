/**
 * LE MUR DE LA CHAMBRE : enduit de chaux d'un bord à l'autre, d'une plinthe à une corniche, arrêté au passage par des pierres d'angle.
 * Le milieu reste un grand aplat clair et vide, l'écran des ombres ; tout ce qui le borne a une épaisseur, une matière et une raison d'être là. Les deux pans sont traités pareil.
 */
import { PLAN as P } from '../../src/levels/dortoir.room';
import type { Mat } from '../paint/kit';
import { M, fbm, noise, type Pinceau } from './dortoir.pinceaux';

const Y = P.cloison.y, H = P.cloison.h;
/** Les ombres d'un écran passent aussi sur ce qui le borde. */
const ecran = (m: Mat): Mat => ({ ...m, screen: 1 });
const CHAUX: Mat = { ...M.enduit, dither: .4 };
/** La chaux, sans rien dessus : à peine la trace de la main qui l'a étalée. */
const chaux = (x: number, z: number) => .7 + (fbm(x * .028, z * .05, 9, 3) - .5) * .19 + (Math.sin(Math.hypot(x - 20, z + 150) * .34 + fbm(x * .03, z * .05, 5) * 5) > .78 ? .04 : 0);
type Point = readonly [number, number];
const dansPoly = (l: readonly Point[], x: number, z: number) => { let o = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, az] = l[i]!, [bx, bz] = l[j]!; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) o = !o; } return o; };
/** La chaux va d'un mur à l'angle, d'une plinthe à une corniche ; trois coins sont tombés par plaques, et l'on voit ce qu'elle a d'épaisseur et les lattes qui la portaient. */
function chaulage(d: Pinceau) {
  const EP = 2, F = Y + EP, z0 = 8, z1 = 102, latte = ecran(M.bois);
  const TROUS: readonly (readonly Point[])[] = [
    [[20, 110], [20, 63], [29, 67], [33, 79], [43, 83], [49, 92], [62, 95], [68, 110]], [[250, 110], [250, 82], [243, 84], [238, 93], [228, 96], [224, 110]], [[20, 4], [20, 28], [28, 24], [32, 16], [40, 13], [43, 4]],
    [[460, 110], [460, 65], [451, 69], [448, 80], [440, 84], [435, 94], [425, 97], [421, 110]], [[380, 4], [380, 24], [400, 22], [403, 15], [409, 13], [412, 4]],
  ];
  const troue = (x: number, z: number) => TROUS.some(l => dansPoly(l, x + .5, z + .5 + (noise(x * .45, z * .45, 18) - .5) * 1.2));
  for (const [a, b] of [[P.ouest, 254], [391, P.est]] as const) {
    const plein = (x: number, z: number) => x >= a && x < b && z > z0 - 4 && z <= z1 + 2 && !troue(x, z);
    for (let x = a; x < b; x++) for (let z = z0 - 3; z <= z1 + 2; z++) {
      if (!plein(x, z)) { // dessous : des lattes clouées serrées, et le noir entre elles
        const i = z % 7, r = Math.floor(z / 7), vide = i > 4, clouee = (x + r * 9) % 31 === 5;
        d.put(x, Y - z, vide ? ecran(M.nuit) : latte, vide ? .2 : .72 + (noise(x * .05, r * 9 + z * .5, 7) - .5) * .22 + (i === 4 ? .2 : i === 0 ? -.2 : 0), 0, vide ? 0 : i === 4 ? .6 : i === 0 ? -.5 : 0, z); if (clouee && i === 2) d.put(x, Y - z, ecran(M.fer), .8, 0, .3, z);
        if (vide && noise(x * .3, r * 3, 6) > .7) d.put(x, Y - z, CHAUX, .42, 0, -.2, z); continue;
      }
      const haut = !plein(x, z + 1), bas = !plein(x, z - 1), g = !plein(x - 1, z), dr = !plein(x + 1, z), t = chaux(x, z);
      d.put(x, F - z, CHAUX, t + (g || haut ? .16 : 0) - (bas || dr ? .16 : 0), g && x > a ? -.6 : dr && x < b - 1 ? .6 : 0, haut ? .3 : bas ? -.5 : 0, z);
      if (haut) for (let y = Y; y < F; y++) d.put(x, y - z, CHAUX, .98 - (y === Y ? .16 : 0), 0, .5, z); // la tranche
    }
    // la tranche jette son ombre sur les lattes
    for (let x = a; x < b; x++) for (let z = z0 - 3; z <= z1; z++) if (!plein(x, z) && d.wyAt(x, Y - z) <= Y) { let k = 1; for (let q = 1; q < 5; q++) if (plein(x, z + q)) { k = [.3, .3, .3, .5, .75][q]!; break; } if (plein(x - 1, z) || plein(x + 1, z)) k = Math.min(k, .5); else if (plein(x - 2, z) || plein(x + 2, z)) k = Math.min(k, .75); d.shade(x, Y - z, k); }
    corniche(d, a, a === P.ouest ? P.cloison.x0 : P.est); if (a !== P.ouest) corniche(d, P.cloison.x1, a);
    for (let x = a; x < b; x++) for (let z = z1 - 3; z <= z1 + 1; z++) d.shade(x, F - z, [.88, .74, .58, .42, .36][z - z1 + 3]!);
  }
  angle(d, P.cloison.x0, -1); angle(d, P.cloison.x1, 1);
}
/** En haut une corniche, en bas une plinthe : deux moulures de la pierre des piles, qui avancent sur l'enduit. */
function corniche(d: Pinceau, a: number, b: number) {
  const pierre = ecran(M.taille), joint = (x: number) => (x + 7) % 47 === 0, ton = (x: number, z: number) => (fbm(x * .1, z * .2, 6, 2) - .5) * .16;
  for (let x = a; x < b; x++) {
    for (const [y, za, zb, t] of [[Y + 3, H - 6, H - 3, .2], [Y + 5, H - 3, H, .32]] as const) { for (let z = za + 1; z <= zb; z++) d.put(x, y - z, pierre, t + ton(x, z) + (z === zb ? .4 : z === za + 1 ? -.12 : 0) - (joint(x) ? .24 : 0), joint(x) ? -.4 : 0, z === zb ? .7 : z === za + 1 ? -.5 : 0, z); }
    for (let y = Y; y < Y + 5; y++) d.put(x, y - H, pierre, .5 + ton(x, y) + (y === Y + 4 ? .24 : 0) - (joint(x) ? .22 : 0), 0, 1, H);
    for (const [y, za, zb, t] of [[Y + 4, 0, 7, .26]] as const) { for (let z = za + 1; z <= zb; z++) d.put(x, y - z, pierre, t + ton(x, z) + (z === zb ? .44 : z === 1 ? -.16 : 0) - (joint(x) ? .24 : 0), joint(x) ? -.4 : 0, z === zb ? .7 : 0, z); for (let q = Y; q < y; q++) d.put(x, q - zb, pierre, .56 + ton(x, q) - (q <= Y + 2 ? .22 : 0), 0, 1, zb); }
    for (let i = 0; i < 6; i++) if ((x * 3 + i * 5) % 7 > i) d.shade(x, Y + 4 + i, .62);
  }
}
/** L'angle du passage : pierres longues et courtes, posées en avant de l'enduit, chacune avec son arête. */
function angle(d: Pinceau, bord: number, s: 1 | -1) {
  const pierre = ecran(M.taille); for (let z = 8; z <= H - 7; z++) {
    const as = Math.floor((z - 8) / 14), k = (z - 8) % 14, l = as % 2 ? 9 : 15; for (let i = 0; i < l; i++) {
      const x = s < 0 ? bord - 1 - i : bord + i, gauche = s < 0 ? i === l - 1 : i === 0, droite = s < 0 ? i === 0 : i === l - 1, haut = k === 13, bas = k === 0;
      d.put(x, Y + 3 - z, pierre, .27 + (noise(as, bord, 3) - .5) * .1 + (fbm(x * .2, z * .15, 4, 2) - .5) * .18 + (haut || gauche ? .3 : 0) - (bas ? .26 : droite ? .1 : 0), gauche ? -.6 : droite ? .6 : 0, haut ? .6 : bas ? -.6 : 0, z);
    }
    for (const q of [0, 1]) { const x = s < 0 ? bord - 1 - l - q : bord + l + q; if (d.wyAt(x, Y + 2 - z) <= Y + 2.5) d.shade(x, Y + 2 - z, q ? .74 : .46); }
  }
}

export const enduire = (d: Pinceau) => {
  chaulage(d);
  // les pierres d'angle prennent aussi les ombres : un personnage du souvenir y perdait son contour
  for (const [a, b] of [[246, P.cloison.x0], [P.cloison.x1, 398]] as const) for (let x = a; x < b; x++) for (let z = 1; z < 105; z++) d.setMat(x, Y - z, { screen: 1 });
};
