/** CRÉDITS : celui qui a peint tout ça, en haut de son échelle, en train de dorer la lune. */
import { corbeau, enfant } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile, VERT } from './toile';
import { fbm, noise } from '../paint/kit';

const SOL = 145, LUNE = { x: 78, y: 84, r: 42 }, BAS: Pt = [164, 153], HAUT: Pt = [122, 50], EX = 142, EY = 111;
const disque = (r: number, x = LUNE.x, y = LUNE.y, n = 30): Pt[] => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * T2) * r, y + Math.sin(k / n * T2) * r]);
const pot = (t: Toile, x: number, y: number, k: number, r: readonly number[], c: readonly number[]) => { t.forme(place([[-5, -8, 1], [5, -8, 1], [6, -3], [4.5, 0, 1], [-4.5, 0, 1], [-6, -3]], { x, y, k }), r, { t: .5, tenu: true, epais: 2 }); t.forme(place([[-5, -8], [0, -9.5], [5, -8], [0, -6.5]], { x, y, k }), c, { t: .8, tenu: true, epais: 1, phase: () => 44 }); };
export const credits: ScenePeinte = {
  nom: 'credits',
  fond(t) {
    const bord = (x: number, y: number) => (1.45 - Math.hypot((x - 112) / 110, (y - 90) / 88) + (fbm(x * .03, y * .05, 45) - .5) * .7) * marge(x, y), d = (x: number, y: number) => Math.hypot(x - LUNE.x, y - LUNE.y);
    t.lavis([SUIE[0]!, NUIT[0]!, NUIT[1]!, NUIT[2]!, SUIE[3]!, OCRE[0]!], (x, y) => y < SOL ? clamp(bord(x, y)) : 0, (x, y) => .2 + .5 * Math.exp(-Math.max(0, d(x, y) - 36) / 26) * lisse(150, 60, y), { sens: (x, y) => Math.atan2(y - LUNE.y, x - LUNE.x) + Math.PI / 2, poil: .34 });
    for (const [x, y, k, g] of [[22, 46, 2, 20], [30, 104, 1, 90], [150, 40, 1, 150], [176, 66, 2, 210], [196, 92, 1, 40], [118, 22, 1, 120], [184, 112, 1, 180], [20, 74, 1, 240]] as const) t.etoile(x, y, k, g);
    t.lavis([ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!], (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 3 ? clamp(bord(x, 106) * 1.4) : 0, (x, y) => .3 + .22 * lisse(SOL, 158, y), { sens: .03 });
    // la lune : dessinée à la pointe et à la craie d'abord, dorée ensuite, là où il est déjà passé
    const fini = (x: number, y: number) => x * .96 - y * .28 + (noise(x * .13, y * .4, 61) - .5) * 26 - 50; t.forme(disque(LUNE.r), [CRAIE[0]!, CRAIE[1]!, CRAIE[2]!], { t: .3, relief: .1, poil: .7, sens: .9, tenu: true, cerne: 0, couvre: () => .62 });
    for (let k = 0; k < 11; k++) { const y = LUNE.y - 34 + k * 8; t.ligne([[LUNE.x - 42, y + 10], [LUNE.x + 2, y - 8]], ROUGE[1]!, { sur: true, tenu: true, use: .34 }); }
    t.cadre = (x, y) => fini(x, y) > 0; t.forme(disque(LUNE.r), [OCRE[2]!, OR[0]!, OCRE[3]!, OR[1]!, OR[2]!], { t: .58, relief: .3, epais: 9, jour: [.6, -.6], poil: .5, sens: 1.5, tenu: true, cerne: OCRE[0], phase: (x, y) => ((x * 3 + y * 2) & 255) }); t.cadre = null;
    for (const [x, y, r] of [[92, 66, 7], [102, 92, 9], [82, 108, 5], [66, 60, 6], [60, 88, 9], [84, 84, 3.5]] as const) t.grave(disque(r, x, y, 14), { ferme: true, fond: OCRE[1], clair: fini(x, y) > 0 ? OR[2] : CRAIE[2], tenu: true }); t.ligne(disque(LUNE.r), ROUGE[1]!, { ferme: true, tenu: true }); t.ligne(disque(LUNE.r + 3), CRAIE[1]!, { ferme: true, use: .42 });
    for (const [x, l] of [[104, 8], [96, 14], [88, 6], [110, 5]] as const) { const y = Math.round(LUNE.y + Math.sqrt(LUNE.r ** 2 - (x - LUNE.x) ** 2)); for (let k = 0; k <= l; k++) t.px(x, y + k, OR[k === l ? 2 : 1]!, { tenu: true, g: 70 }); t.px(x + 1, y + l, OR[1]!, { tenu: true, g: 70 }); }
    // l'échelle
    const E = (u: number, s: number): Pt => [mix(BAS[0], HAUT[0], u) + s * mix(8, 5.5, u), mix(BAS[1], HAUT[1], u) + s * 2.2]; for (let k = 1; k < 13; k++) { const u = k / 13; t.trait([E(u, -1), E(u, 1)], 3, 3, OCRE, { t: .62, tenu: true, epais: 1 }); } for (const s of [-1, 1]) t.trait([E(0, s), E(1, s)], 4.2, 3.6, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .66, tenu: true, sens: 1.95, epais: 2, jour: [-.9, 0] });
    // ses pots, ses pinceaux, et ce qui a coulé
    pot(t, 52, 152, 1.25, CRAIE, ROUGE.slice(1)); pot(t, 70, 155, 1, OCRE, NUIT.slice(1)); pot(t, 90, 152, 1.35, [SUIE[1]!, ...VERT], OR); for (const [a, c] of [[-.35, ROUGE], [.25, CRAIE]] as const) { t.trait(place([[0, 0], [0, -19]], { x: 52, y: 142, a }), 2, 2, OCRE, { t: .7, tenu: true, epais: 1 }); t.forme(place([[-2, -18], [2, -18], [0, -25]], { x: 52, y: 142, a }), c, { t: .7, tenu: true, epais: 1 }); } t.trait([[112, 155], [134, 152]], 2, 2, OCRE, { t: .7, tenu: true, epais: 1 }); t.forme([[134, 150], [141, 150], [134, 154]], OR, { t: .6, tenu: true, epais: 1, phase: () => 99 });
    for (const [x, y, r] of [[38, 154, ROUGE[2]!], [41, 156, ROUGE[2]!], [78, 149, NUIT[2]!], [102, 154, OR[1]!], [106, 156, OR[1]!]] as const) { t.px(x, y, r, { tenu: true }); t.px(x + 1, y, r, { tenu: true }); }
  },
  parties: [
    { nom: 'corbeau', poses: 30, ips: 10, dessine(t, p) { const q = lisse(.3, .36, p) - lisse(.62, .68, p); corbeau(t, 70, 43 + (p > .9 && p < .96 ? -1 : 0), { dir: 1, k: 1.1, tete: q * 1.6 }); } },
    { nom: 'peintre', poses: 40, ips: 14, dessine(t, p) {
      // un coup de pinceau long vers le bas, lent ; il remonte vite, et recharge
      const c = p < .62 ? lisse(0, 1, p / .62) : 1 - lisse(0, 1, (p - .62) / .38), B: Pt = [mix(113, 107, c) + 3 * Math.sin(c * Math.PI), mix(68, 98, c)], M: Pt = [mix(124, 121, c), mix(70, 90, c)], k = 1.06, m = (q: Pt): Pt => [-(q[0] - EX) / k, (q[1] - EY) / k];
      enfant(t, EX, EY, { dir: -1, k, mains: [m(M), m([EX - 13, EY - 21])], pieds: [[6, 1], [-4, -8]], penche: 4 + 1.5 * c, vent: -1.5 + Math.sin(p * T2), meche: .8 * Math.sin(p * T2 + 1), tete: [1, 1 + c * 1.4], robe: [SUIE[2]!, ...VERT], leve: .8 - c * .9 });
      t.trait([[M[0] + 3, M[1] + (c - .5) * -2], B], 2.2, 2.2, OCRE, { t: .8, tenu: true, epais: 1 }); const a = Math.atan2(B[1] - M[1], B[0] - M[0]) + Math.PI / 2; t.forme(place([[-2.5, 2], [2.5, 2], [2, -3], [0 - (p < .62 ? 1.5 : -1), -7, 1], [-2, -3]], { x: B[0], y: B[1], a }), OR, { t: .7, tenu: true, epais: 2, phase: () => 60 });
    } },
  ],
};
