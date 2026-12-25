/**
 * LE GÉANT : la forme que la ville peint partout de la même façon. À part, pour servir à d'autres murs et d'autres affiches.
 * Repère : u = 0 à son axe, z = hauteur ; il fait 230 px, cornes comprises. Tout est en polygones simples : on peut l'agrandir.
 */
import { clamp01, fbm, noise } from './seuil.brushes';

type P2 = readonly [u: number, z: number];
/** Le manteau, d'une épaule à l'autre, ourlet en lambeaux. */
const MANTEAU: readonly P2[] = [[-9, 178], [-22, 173], [-35, 165], [-41, 152], [-39, 134], [-42, 112], [-47, 90], [-52, 70], [-60, 45], [-53, 51], [-48, 39], [-42, 49], [-36, 36], [-30, 46], [-25, 35], [-18, 45], [-10, 38], [-3, 47], [4, 37], [11, 46], [19, 35], [26, 45], [33, 38], [40, 50], [46, 41], [55, 47], [48, 70], [43, 92], [39, 112], [37, 132], [38, 152], [33, 166], [21, 174], [9, 178]];
/** Le bras qui porte : la manche pend comme une aile. */
const BRAS: readonly P2[] = [[22, 174], [40, 173], [58, 175], [74, 181], [92, 191], [108, 198], [118, 200], [121, 192], [110, 188], [97, 180], [88, 170], [84, 156], [79, 142], [75, 150], [69, 133], [64, 143], [57, 127], [52, 139], [45, 130], [36, 142], [28, 150]];
/** L'autre bras tombe le long du corps ; la main est ouverte. */
const REPOS: readonly P2[] = [[-30, 169], [-44, 163], [-55, 148], [-65, 128], [-74, 108], [-79, 98], [-68, 92], [-61, 98], [-56, 112], [-49, 128], [-42, 142], [-36, 152]];
const DOIGTS: readonly (readonly [P2, P2, number])[] = [[[-77, 98], [-88, 82], 2.1], [[-75, 96], [-83, 73], 2.3], [[-72, 95], [-75, 70], 2.3], [[-69, 95], [-67, 73], 2.1], [[-65, 98], [-57, 85], 2]];
/** Le poing : quatre doigts refermés sur l'anneau. */
const POING: readonly (readonly [number, number, number])[] = [[118, 199, 6], [123, 202, 4], [128, 201, 4], [132, 198, 3.6], [126, 195, 5]];
const TETE: readonly P2[] = [[-12, 172], [-16, 182], [-17, 192], [-13, 201], [-6, 206], [6, 206], [13, 201], [17, 192], [16, 182], [12, 172]];
const JAMBES: readonly (readonly P2[])[] = [
  [[-31, 52], [-30, 34], [-31, 20], [-39, 13], [-41, 6], [-18, 6], [-17, 9], [-12, 9], [-12, 22], [-11, 52]], // le talon gauche a une encoche
  [[9, 52], [10, 34], [10, 20], [10, 6], [40, 6], [38, 13], [30, 20], [29, 34], [29, 52]],
];
/** Une corne : du crâne vers le dehors, puis droit vers le ciel. */
const CORNE: readonly (readonly [u: number, z: number, r: number])[] = [[9, 200, 5], [18, 203, 5.6], [27, 206, 5.4], [33, 211, 4.6], [36, 217, 3.6], [35, 224, 2.3], [32, 230, .9]];

function dansPoly(p: readonly P2[], u: number, z: number): number { // distance signée, négative dedans
  let d = 1e9, c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j]!, [bx, by] = p[i]!, ex = bx - ax, ey = by - ay, t = clamp01(((u - ax) * ex + (z - ay) * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, Math.hypot(u - ax - ex * t, z - ay - ey * t));
    if (ay > z !== by > z && u < (bx - ax) * (z - ay) / (by - ay) + ax) c = !c;
  }
  return c ? -d : d;
}
const tronc = (a: P2, b: P2, ra: number, rb: number, u: number, z: number) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = clamp01(((u - a[0]) * ex + (z - a[1]) * ey) / (ex * ex + ey * ey || 1)); return Math.hypot(u - a[0] - ex * t, z - a[1] - ey * t) - ra - (rb - ra) * t; };
export const corne = (u: number, z: number) => { let d = 1e9; for (const s of [-1, 1]) for (let i = 1; i < CORNE.length; i++) { const a = CORNE[i - 1]!, b = CORNE[i]!; d = Math.min(d, tronc([a[0] * s, a[1]], [b[0] * s, b[1]], a[2], b[2], u, z)); } return d; };
export const tete = (u: number, z: number) => dansPoly(TETE, u, z);
/** Distance signée au personnage entier. */
export function geant(u: number, z: number): number {
  let d = Math.min(dansPoly(MANTEAU, u, z), dansPoly(BRAS, u, z), dansPoly(REPOS, u, z), tete(u, z), corne(u, z), POING.reduce((q, [a, b, r]) => Math.min(q, Math.hypot(u - a, z - b) - r), 1e9));
  for (const j of JAMBES) d = Math.min(d, dansPoly(j, u, z)); for (const [a, b, r] of DOIGTS) d = Math.min(d, tronc(a, b, r, r * .55, u, z));
  return d;
}
/** Encre du personnage au point donné, 0..1 : étalée à la paume, usée, plus maigre aux bords. */
export function suie(u: number, z: number): number {
  const d = geant(u, z) + (fbm(u * .13, z * .1, 41) - .5) * 5; if (d > 7) return 0;
  const paume = fbm(u * .09 + z * .05, z * .34, 43), plein = d < -1.5 ? .9 + (paume - .5) * .5 : d < .8 ? .72 + (paume - .5) * .9 : 0;
  // les bords : des doigts qui ont glissé
  const bave = d >= .8 && noise(u * .55, z * .16, 47) > .5 + d * .055 ? .55 - d * .05 : 0; return clamp01(Math.max(plein, bave));
}
