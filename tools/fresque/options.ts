/** OPTIONS : une grande roue dentée, une manivelle, et la flamme qu'on hisse ou qu'on baisse le long de ses crans. */
import { enfant, lanterne } from './figures';
import type { ScenePeinte } from './scene';
import { clamp, marge, CRAIE, lisse, mix, NUIT, OCRE, OR, place, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { fbm, noise } from '../paint/kit';

const SOL = 146, ROUE = { x: 66, y: 102, r: 37, dents: 20, rais: 5 }, PIGNON = { x: 115, y: 112, r: 11, dents: 7 }, MAT = { x: 202, haut: 60 }, LAMPE = { x: 182, bas: 120, haut: 84 }, POULIE = { x: 190, y: 62 };
const TOURS = 2, N = 96, Q = 16;
/** où en est la flamme, 0 en bas, 1 en haut : elle monte, attend, redescend, attend */
const hauteur = (p: number) => lisse(.04, .42, p) - lisse(.54, .92, p);
/** angle de la manivelle, arrêté sur un seizième de tour */
const manivelle = (p: number) => Math.round(hauteur(p) * TOURS * Q) / Q * T2;
function roue(t: Toile, c: { x: number; y: number; r: number; dents: number }, a: number, creux: number, rampe: readonly number[], ton: number) {
  const P: Pt[] = []; for (let k = 0; k < c.dents; k++) for (const [u, r] of [[-.30, c.r], [-.17, c.r + creux], [.17, c.r + creux], [.30, c.r]] as const) { const b = a + (k + u) / c.dents * T2; P.push([c.x + Math.cos(b) * r, c.y + Math.sin(b) * r, 1]); } t.forme(P, rampe, { t: ton, relief: .34, epais: 3, tenu: true, sens: .6, jour: [.5, -.8], graine: 8 });
}
const cercle = (x: number, y: number, r: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * T2) * r, y + Math.sin(i / n * T2) * r]);
export const options: ScenePeinte = {
  nom: 'options',
  fond(t) {
    const bord = (x: number, y: number) => (1.45 - Math.hypot((x - 116) / 110, (y - 96) / 82) + (fbm(x * .03, y * .05, 35) - .5) * .7) * marge(x, y), d = (x: number, y: number) => Math.hypot(x - LAMPE.x, y - 96);
    t.lavis([NUIT[0]!, NUIT[1]!, SUIE[2]!, ROUGE[1]!, ROUGE[2]!, OCRE[1]!, OCRE[2]!], (x, y) => y < SOL ? clamp(bord(x, y)) : 0, (x, y) => .1 + .8 * Math.exp(-d(x, y) / 42) + .05 * y / 158, { sens: (x, y) => Math.atan2(y - 96, x - LAMPE.x) + Math.PI / 2, poil: .3 });
    for (const [x, y, k, g] of [[30, 42, 1, 30], [56, 26, 2, 120], [96, 40, 1, 210], [120, 22, 1, 70], [24, 78, 1, 160], [140, 52, 1, 250]] as const) t.etoile(x, y, k, g);
    t.lavis(OCRE.slice(0, 3), (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 3 ? clamp(bord(x, 108) * 1.4) : 0, (x, y) => .2 + .55 * Math.exp(-Math.abs(x - LAMPE.x) / 46) - .1 * lisse(150, 158, y), { sens: .03 });
    // le bâti de la roue, et le tambour où la corde s'enroule
    for (const s of [-1, 1]) t.trait([[ROUE.x + s * 3, ROUE.y - 2], [ROUE.x + s * 27, SOL + 6]], 7, 7, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .5, tenu: true, sens: 1.2, epais: 2 }); t.trait([[PIGNON.x, PIGNON.y], [PIGNON.x, SOL + 5]], 6, 6, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .5, tenu: true, sens: 1.5, epais: 2 }); t.trait([[26, SOL + 6], [126, SOL + 6]], 5, 5, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .42, tenu: true, epais: 2 });
    // le mât et ses crans : d'en bas à en haut, de la suie à l'or
    t.trait([[MAT.x, SOL + 7], [MAT.x, MAT.haut - 6]], 8, 7, [SUIE[1]!, ROUGE[0]!, ROUGE[1]!, ROUGE[2]!], { t: .6, tenu: true, sens: 1.5, jour: [-.9, 0], epais: 3 }); t.trait([[MAT.x + 4, MAT.haut - 3], [POULIE.x - 9, MAT.haut - 3]], 5, 4, [SUIE[1]!, ROUGE[0]!, ROUGE[1]!, ROUGE[2]!], { t: .6, tenu: true, epais: 2 });
    for (let k = 0; k < 8; k++) { const y = LAMPE.bas + 9 - k * 6, c = k < 2 ? OCRE[0]! : k < 4 ? OCRE[1]! : k < 6 ? OCRE[2]! : OR[1]!; for (let i = -2; i <= 1 + (k >> 2); i++) t.px(MAT.x + i, y, c, { tenu: true, g: 100 + k * 12 }); t.grave([[MAT.x - 2, y + 1], [MAT.x + 2, y + 1]], { tenu: true }); }
    t.ligne([[ROUE.x + 2, ROUE.y - 9], [130, 82], [POULIE.x, POULIE.y - 4]], CRAIE[1]!, { tenu: true });
  },
  parties: [
    { nom: 'roue', poses: N, ips: 16, dessine(t, p) {
      const pas = T2 / ROUE.rais, a = ((-manivelle(p) * PIGNON.dents / ROUE.dents) % pas + pas) % pas, b = Math.round(a / pas * 36) / 36 * pas; roue(t, ROUE, b, 5, OCRE, .55); // ses vingt dents et ses cinq rais reviennent pareils cinq fois par tour
      const V: Pt[][] = []; for (let k = 0; k < ROUE.rais; k++) { const q = (r: number, u: number): Pt => { const z = b + (k + u) / ROUE.rais * T2; return [ROUE.x + Math.cos(z) * r, ROUE.y + Math.sin(z) * r]; }; V.push([q(12, .26), q(26, .13), q(28, .3), q(28.5, .5), q(28, .7), q(26, .87), q(12, .74), q(10, .5)]); }
      for (const v of V) { const m = t.masque(v as [number, number][]); for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.m[j * m.w + i]) { const x = m.x0 + i, y = m.y0 + j, n = (u: number, w: number) => !m.m[(j + w) * m.w + i + u]; if (n(0, -1)) t.px(x, y, SUIE[0]!, { tenu: true, r: 1 }); else if (n(1, 0) || n(-1, 0) || n(0, 1)) t.px(x, y, SUIE[0]!, { tenu: true }); else t.px(x, y, noise(x * .2, y * .3, 4) > .5 ? NUIT[0]! : SUIE[1]!, { tenu: true }); } }
      t.grave(cercle(ROUE.x, ROUE.y, 32.5, 30), { ferme: true, clair: OCRE[3], tenu: true }); t.forme(cercle(ROUE.x, ROUE.y, 8), ROUGE, { t: .55, tenu: true, epais: 3, jour: [.5, -.8] }); t.forme(cercle(ROUE.x, ROUE.y, 3), OR, { t: .6, tenu: true, epais: 2, phase: () => 20 });
    } },
    { nom: 'petit', poses: N, ips: 16, dessine(t, p) {
      const a = manivelle(p) % T2, M: Pt = [PIGNON.x + Math.cos(a) * 9, PIGNON.y + Math.sin(a) * 9], X = 141, Y = 152, l = (M[0] - PIGNON.x) * .35, v = 1.5 * Math.sin(a - 1);
      roue(t, PIGNON, a + .2, 4, [SUIE[2]!, ROUGE[0]!, ROUGE[1]!, ROUGE[2]!], .66); t.trait([[PIGNON.x, PIGNON.y], M], 4.5, 4.5, SUIE, { t: .7, tenu: true, epais: 1 }); const m = (dx: number): Pt => [-(M[0] + dx - X) / 1.08, (M[1] - Y) / 1.08];
      enfant(t, X, Y, { dir: -1, k: 1.08, mains: [m(3), m(0)], pieds: [[5, 0], [-7, 0]], penche: 4 - l, vent: -v, meche: v * .6, robe: [ROUGE[0]!, NUIT[1]!, NUIT[2]!, NUIT[3]!], jour: [.8, -.5], tete: [0, (M[1] - PIGNON.y) * .12] }); t.trait([[M[0], M[1] - 1], [M[0] + 5, M[1] - 1]], 3.4, 3.4, OCRE, { t: .8, tenu: true, epais: 1 });
    } },
    { nom: 'poulie', poses: N, ips: 16, dessine(t, p) { const a = Math.round(manivelle(p) / T2 * 8) / 8 * T2 % (T2 / 2); t.forme(cercle(POULIE.x, POULIE.y, 5.5, 14), OCRE, { t: .6, tenu: true, epais: 2 }); t.ligne(place([[-3, 0], [3, 0]], { x: POULIE.x, y: POULIE.y, a }), SUIE[0]!, { tenu: true }); t.px(POULIE.x, POULIE.y, OR[1]!, { tenu: true, g: 8 }); } },
    { nom: 'flamme', poses: N, ips: 16, dessine(t, p) {
      const h = hauteur(p), y = Math.round(mix(LAMPE.bas, LAMPE.haut, h)), x = LAMPE.x; t.ligne([[POULIE.x - 5, POULIE.y], [x, POULIE.y + 7], [x, y]], CRAIE[1]!, { tenu: true });
      // plus elle est haute, plus elle porte : des rayons à la feuille d'or
      const n = 12, R = 10 + 14 * h; for (let k = 0; k < n; k++) { const a = (k + .5) / n * T2, L = R * (k % 2 ? .72 : 1); for (let r = 11; r < 11 + L; r++) { const X = x + Math.cos(a) * r, Y = y + 9 + Math.sin(a) * r; if (Math.abs(X - MAT.x) > 5 || X > MAT.x + 5) t.px(X, Y, OR[r < 15 ? 2 : r < 11 + L * .6 ? 1 : 0]!, { tenu: r < 20, g: k * 20 }); } }
      lanterne(t, x, y, 1.5); t.forme([[x - 2.5, y + 15], [x - 2.5, y + 12], [x + .6, y + 8 - h * 2, 1], [x + 2.5, y + 12], [x + 2.5, y + 15]], [OR[2]!, CRAIE[3]!], { t: .8, cerne: 0, tenu: true, phase: () => 60 });
    } },
  ],
};
