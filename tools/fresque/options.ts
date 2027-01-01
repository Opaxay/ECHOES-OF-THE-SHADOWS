/** OPTIONS : la mère règle la mèche de la grande lampe à huile. Un quart de tour, et la flamme monte ; un autre, et la pièce s'éclaire ; puis elle la baisse. */
import type { ScenePeinte } from './scene';
import { clamp, CRAIE, lisse, marge, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { mereDePres } from './troupe';
import { fbm, noise } from '../paint/kit';

const SOL = 146, MERE = { x: 99, y: 152 }, L = { x: 150, table: 113, bec: 86 }, MOLETTE: Pt = [138, 90];
/** une boucle, s ; et l'instant de chaque quart de tour : début, fin, d'où à où la mèche passe */
const DUREE = 7, IPS = 20, N = DUREE * IPS, TOURS = [[.55, 1.0, .12, .5], [1.4, 1.95, .5, 1], [4.1, 4.65, 1, .55], [5.0, 5.6, .55, .12]] as const;
/** où en est la mèche à l'instant `s`, 0..1 */
const meche = (s: number) => { let h: number = TOURS[0][2]; for (const [a, b, u, v] of TOURS) if (s >= a) h = mix(u, v, lisse(a, b, s)); return h; };
/** la flamme suit la mèche avec un peu de retard, dépasse, et se pose */
const feu = (s: number) => { let h = meche(s - .09), e = 0; for (const [a, b, u, v] of TOURS) { const d = s - b + .05; if (d > 0 && d < 1) e += (v - u) * .24 * Math.exp(-d * 5) * Math.sin(d * 15); else if (s < a) break; } h += e; return clamp(h, .05, 1.2); };
/** sa main : elle pince, tourne avec la molette, s'ouvre, revient. `y` -1..1 le long du bord, `pince` 0..1 */
function main(s: number) {
  let y = 1, pince = 1; for (const [i, [a, b, u, v]] of TOURS.entries()) {
    const sens = v > u ? -1 : 1, avant = i ? TOURS[i - 1]![1] : TOURS[TOURS.length - 1]![1] - DUREE; if (s < avant) continue;
    // entre deux quarts de tour, les doigts s'écartent et reviennent se placer
    const q = (s - avant) / (a - avant), R = a - avant > 1 ? [(a - avant - .45) / (a - avant), 1] as const : [0, 1] as const, w = lisse(R[0], R[1], q), y0 = i ? (TOURS[i - 1]![3] > TOURS[i - 1]![2] ? -1 : 1) : 1;
    y = mix(y0, -sens, w); pince = y0 === -sens ? 1 : 1 - Math.sin(Math.PI * w); if (s >= a) { y = mix(-sens, sens, lisse(a, b, s)); pince = 1; }
  } return { y, pince };
}
/** chaque pose de la boucle a son instant */
const instant = (p: number) => Math.round(p * N) / IPS;
/** la lueur au mur : peu de tons, pour que deux instants pareils soient la même image */
const lueur = (s: number) => Math.round(Math.min(1, feu(s)) * 16) / 16;
const d0 = (x: number, y: number) => Math.hypot(x - L.x, (y - 74) * .96), rond = (x: number, y: number) => Math.atan2(y - 74, x - L.x) + Math.PI / 2;
const verre: Pt[] = [[-5.5, 0, 1], [-6.2, -4], [-9.5, -12], [-6.6, -22], [-5, -30], [-5.4, -43, 1], [5.4, -43, 1], [5, -30], [6.6, -22], [9.5, -12], [6.2, -4], [5.5, 0, 1]];
const la = (p: readonly Pt[], x: number, y: number) => p.map(([a, b, c]) => [a + x, b + y, c] as Pt);

export const options: ScenePeinte = {
  nom: 'options',
  fond(t) {
    const bord = (x: number, y: number) => (1.45 - Math.hypot((x - 118) / 112, (y - 92) / 84) + (fbm(x * .03, y * .05, 35) - .5) * .7) * marge(x, y);
    // la pièce : la nuit brossée en rond autour de la lampe
    t.lavis([SUIE[0]!, NUIT[0]!, NUIT[1]!, SUIE[2]!, ROUGE[1]!, ROUGE[2]!, OCRE[1]!], (x, y) => y < SOL + 2 ? clamp(bord(x, y)) : 0, (x, y) => .16 + .12 * noise(x * .03, y * .03, 8) + .62 * Math.exp(-d0(x, y) / 36), { sens: rond, poil: .3, graine: 35 });
    for (const [x, y, k, g] of [[34, 44, 1, 20], [58, 26, 2, 120], [86, 40, 1, 200], [24, 78, 1, 60], [212, 84, 1, 160], [118, 16, 1, 90]] as const) t.etoile(x, y, k, g);
    // le plancher, ses lames
    t.lavis([SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!, OCRE[2]!], (x, y) => y >= SOL + (noise(x * .1, 3, 2) - .5) * 2 ? clamp(bord(x, 106) * 1.4) : 0, (x, y) => .3 + .3 * Math.exp(-Math.abs(x - L.x) / 50) + .1 * lisse(SOL, 157, y), { sens: .03 });
    for (const y of [150, 155]) t.grave([[20, y + .4], [120, y], [226, y + .4]], { clair: OCRE[2] });
  },
  parties: [
    { nom: 'lueur', poses: N, ips: IPS, dessine(t, p) {
      const h = lueur(instant(p)), R = mix(26, 74, h);
      t.lavis([ROUGE[1]!, ROUGE[2]!, ROUGE[3]!, OCRE[2]!, OCRE[3]!, CRAIE[2]!], (x, y) => y < SOL && d0(x, y) < R + 12 ? clamp(1.5 - d0(x, y) / R * 1.05) * marge(x, y) : 0, (x, y) => .06 + mix(.62, .9, h) * Math.exp(-d0(x, y) / (R * .46)), { sens: rond, poil: .34, graine: 35 });
      // les rayons, à la feuille d'or
      for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * T2, l = (k % 2 ? .6 : 1) * mix(3, 17, h), r0 = mix(19, 25, h); for (let r = r0; r < r0 + l; r++) { const X = L.x + Math.cos(a) * r, Y = 73 + Math.sin(a) * r * 1.1; if (Y < 108) t.px(X, Y, OR[r < r0 + l * .6 ? 1 : 0]!, { tenu: true, g: k * 16 }); } }
    } },
    { nom: 'lampe', poses: 1, ips: 1, dessine(t) {
      // le guéridon : un pied, trois griffes, une nappe à festons
      for (const s of [-1, 1]) t.trait([[L.x, 138], [L.x + s * 8, 143], [L.x + s * 15, 152]], 4, 3, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .5, tenu: true, epais: 2 }); t.trait([[L.x, 118], [L.x, 128], [L.x, 144]], 5, 6, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .6, tenu: true, sens: 1.5, epais: 2, ventre: 2 });
      const bas: Pt[] = []; for (let k = 0; k <= 7; k++) { const x = L.x + 28 - k * 8; bas.push([x, 124, 1]); if (k < 7) bas.push([x - 4, 128.5]); } t.forme([[L.x - 25, L.table, 1], [L.x + 25, L.table, 1], ...bas], NUIT, { t: .5, tenu: true, sens: 1.5, epais: 3, jour: [0, -1] }); for (let k = 1; k < 7; k++) t.grave([[L.x + 24 - k * 7, L.table + 3], [L.x + 28 - k * 8, 123]], { clair: NUIT[3], tenu: true });
      t.forme([[L.x - 26, L.table - 1, 1], [L.x + 26, L.table - 1, 1], [L.x + 26, L.table + 2, 1], [L.x - 26, L.table + 2, 1]], CRAIE, { t: .7, tenu: true, epais: 1 });
      // la lampe : son socle, sa panse de cuivre, son bec
      const f = { tenu: true, epais: 3, jour: [-.3, -.9] as const, phase: (x: number, y: number) => x * 6 + y * 4 }, B = [OCRE[0]!, OCRE[1]!, OR[0]!, OR[1]!, OR[2]!];
      t.forme([[L.x - 9, 112, 1], [L.x + 9, 112, 1], [L.x + 7, 108], [L.x + 3, 106], [L.x + 2.5, 102], [L.x - 2.5, 102], [L.x - 3, 106], [L.x - 7, 108]], B, { ...f, t: .4, epais: 2 }); t.forme([[L.x - 4, 93], [L.x - 12, 96], [L.x - 11, 101], [L.x - 4, 104.5], [L.x + 4, 104.5], [L.x + 11, 101], [L.x + 12, 96], [L.x + 4, 93]], B, { ...f, t: .46 }); t.grave([[L.x - 11, 98.5], [L.x, 100], [L.x + 11, 98.5]], { clair: OR[2], tenu: true });
      t.forme([[L.x - 5, 87, 1], [L.x + 5, 87, 1], [L.x + 4, 94, 1], [L.x - 4, 94, 1]], B, { ...f, t: .3, epais: 2 }); t.ligne([[L.x - 5, 90], [MOLETTE[0], 90]], OCRE[0]!, { tenu: true }); t.ligne([[L.x - 5, 91], [MOLETTE[0], 91]], SUIE[0]!, { tenu: true });
    } },
    { nom: 'flamme', poses: N, ips: IPS, dessine(t, p) {
      const s = instant(p), h = feu(s), a = s / DUREE * T2, y = L.bec, H = mix(5, 27, h) + (.5 + h * 1.1) * Math.sin(a * 13) * Math.sin(a * 4 + 1), u = (.5 + .9 * h) * Math.sin(a * 9), l = mix(2.2, 4.8, h);
      // le verre, et le jour qu'il y fait
      t.forme(la(verre, L.x, y), [SUIE[1]!, SUIE[2]!, OCRE[0]!, OCRE[1]!, OCRE[2]!, OCRE[3]!], { t: mix(.24, .5, h), tenu: true, sens: 1.5, poil: .2, relief: .1, epais: 2, cerne: SUIE[0], plus: (X, Y) => mix(.5, .5, h) * Math.exp(-(((X - L.x) / mix(5, 8, h)) ** 2 + ((Y - y + H * .5) / (H * .8 + 4)) ** 2)) });
      t.ligne([[L.x - 7.4, y - 14], [L.x - 4.6, y - 23]], CRAIE[3]!, { tenu: true }); t.ligne([[L.x - 3.4, y - 29], [L.x - 3.4, y - 40]], CRAIE[3]!, { tenu: true }); t.ligne([[L.x - 5, y - 43], [L.x + 5, y - 43]], CRAIE[2]!, { tenu: true });
      const larme = (g: number): Pt[] => [[L.x - 2.2 - g, y + g], [L.x - l - g, y - H * .26], [L.x - l * .5 + u * .4 - g, y - H * .62], [L.x + u, y - H - g * 2, 1], [L.x + l * .5 + u * .4 + g, y - H * .62], [L.x + l + g, y - H * .26], [L.x + 2.2 + g, y + g]];
      /* l'éclat monte le long de la flamme */ const leche = (X: number, Y: number) => (Y * 13 + X * 5) & 255; t.forme(larme(1), OR, { t: .2, tenu: true, cerne: 0, relief: 0, phase: leche }); t.forme(larme(0), [OR[1]!, OR[2]!], { t: .95, tenu: true, cerne: 0, relief: .1, epais: 1, phase: leche }); t.forme([[L.x - 1.4, y], [L.x - 1.6, y - H * .2], [L.x, y - H * .34], [L.x + 1.6, y - H * .2], [L.x + 1.4, y]], [OCRE[0]!, OR[0]!], { t: .6, tenu: true, cerne: 0 });
      t.forme([[L.x - 7, y - 1, 1], [L.x + 7, y - 1, 1], [L.x + 5.5, y + 3, 1], [L.x - 5.5, y + 3, 1]], [OCRE[0]!, OR[0]!, OR[1]!, OR[2]!], { t: .5, tenu: true, epais: 1, phase: (X) => X * 9 });
      // la molette, et son cran qui tourne
      const [mx, my] = MOLETTE, c = Math.round(meche(s) * 16) % 4; for (let j = -4; j <= 4; j++) for (let i = -1; i <= 1; i++) { const bout = Math.abs(j) === 4; if (bout && i) continue; t.px(mx + i, my + j, bout || i === 1 ? SUIE[0]! : ((j + 8 + c) % 4 === 0 ? OCRE[0]! : OR[i < 0 ? 1 : 0]!), { tenu: true, g: 30 }); }
    } },
    { nom: 'mere', poses: N, ips: IPS, dessine(t, p) {
      const s = instant(p), h = lueur(s), a = s / DUREE * T2, b = Math.round(Math.sin(a * 2) * 3) / 3, { y, pince } = main(s), regarde = lisse(1.9, 2.6, s) * (1 - lisse(3.7, 4.15, s));
      const k = 1, ang = -.12 + y * .22, M = (q: Pt): Pt => [(q[0] - MERE.x) / k, (q[1] - MERE.y) / k], doigts: Pt = [MOLETTE[0] - .5 - (1 - pince) * 1.6, MOLETTE[1] + y * 3.5], m: Pt = [doigts[0] - 6.6 * Math.cos(ang), doigts[1] - 6.6 * Math.sin(ang)];
      mereDePres(t, MERE.x, MERE.y, { k, buste: mix(.2, .1, regarde) + .012 * b, tete: mix(.16, -.1, regarde) + .012 * b, bas: regarde < .5, mains: [M(m), M([L.x - 26, L.table - 3])], a1: ang, a2: .1, pince, vent: Math.round(1.8 * Math.sin(a + .5)) / 2, plus: (X, Y) => (h - .45) * .42 * Math.exp(-Math.hypot(X - L.x, Y - 74) / 44) });
    } },
  ],
};
