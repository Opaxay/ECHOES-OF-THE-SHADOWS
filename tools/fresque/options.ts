/** OPTIONS : la mère règle la mèche de la grande lampe à huile. Un quart de tour, et la flamme monte ; un autre, et la pièce s'éclaire ; puis elle la baisse. */
import type { ScenePeinte } from './scene';
import { piste, ressort } from './temps';
import { clamp, CRAIE, lisse, marge, mix, NUIT, OCRE, OR, type Pt, ROUGE, SUIE, T2, type Toile } from './toile';
import { mereDePres } from './troupe';
import { fbm, noise } from '../paint/kit';

const SOL = 146, MERE = { x: 99, y: 152 }, L = { x: 150, table: 113, bec: 86 }, MOLETTE: Pt = [138, 90];
/** La boucle, s. Deux quarts de tour, la flamme monte ; elle recule, regarde ; deux quarts de tour, la flamme descend. */
const DUREE = 5.5, T = (cles: readonly (readonly [number, number])[]) => piste(DUREE, cles), onde = (s: number, n: number, ph = 0) => Math.sin(s / DUREE * T2 * n + ph);
/** où en est la mèche, 0..1 ; ce que la molette a roulé, px ; la flamme suit en retard, monte trop, et se pose */
const meche = T([[0, .1], [.5, .1], [.95, .5], [1.36, .5], [1.85, 1], [3.34, 1], [3.8, .54], [4.24, .54], [4.8, .1], [5.3, .1]]), roule = T([[0, 0], [.5, 0], [.95, 9], [1.36, 9], [1.85, 18], [3.34, 18], [3.8, 9], [4.24, 9], [4.8, 0], [5.3, 0]]), suivie = ressort(meche, DUREE, 2.1, .3), feu = (s: number) => clamp(suivie(s), .05, 1.25);
/** Sa main. `bord` -1..1 le long de la molette : elle prend un peu d'élan à l'envers, pousse, s'ouvre, revient se placer. `pince` 0..1. */
const bord = ressort(T([[0, 1], [.34, 1], [.49, 1.2], [.95, -1.1], [1.06, -1], [1.24, .9], [1.35, 1.2], [1.85, -1.15], [2, -1], [2.6, -.75], [3.05, -1], [3.32, -1.25], [3.8, 1.1], [3.92, 1], [4.1, -.9], [4.22, -1.2], [4.8, 1.15], [5, 1]]), DUREE, 7, .9);
const pince = ressort(T([[0, .7], [.3, 1], [.97, 1], [1.1, .1], [1.2, .1], [1.34, 1], [1.88, 1], [2.1, .2], [2.9, .1], [3.25, 1], [3.82, 1], [3.96, .1], [4.06, .1], [4.2, 1], [4.84, 1], [5.1, .7]]), DUREE, 7, .9);
/** elle pèse avec l'épaule, recule quand la pièce s'éclaire, lève les yeux ; et ce qui pend d'elle arrive après */
const buste = ressort(T([[0, .19], [.45, .235], [.95, .165], [1.32, .225], [1.85, .155], [2.35, .045], [2.9, .08], [3.28, .215], [3.8, .185], [4.2, .2], [4.8, .24], [5.2, .2]]), DUREE, 2.3, .68), tete = ressort(T([[0, .16], [.5, .2], [1, .1], [1.34, .17], [1.95, .04], [2.4, -.15], [2.95, -.09], [3.25, .13], [3.8, .17], [4.22, .12], [4.85, .21], [5.2, .17]]), DUREE, 2.6, .58);
const traine = (hz: number, amorti: number, k: number) => { const r = ressort(buste, DUREE, hz, amorti); return (s: number) => (r(s) - buste(s)) * k; }, jupe = traine(1.4, .3, 22), franges = traine(1.7, .25, 42), nuque = traine(2, .25, 26);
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
    { nom: 'lueur', duree: DUREE, dessine(t, s) {
      // chaque touche du mur s'allume à son heure : la lueur gagne de proche en proche
      const h = Math.min(1.1, feu(s)), R = mix(26, 74, h);
      t.lavis([ROUGE[1]!, ROUGE[2]!, ROUGE[3]!, OCRE[2]!, OCRE[3]!, CRAIE[2]!], (x, y) => y < SOL && d0(x, y) < R + 12 ? clamp(1.5 - d0(x, y) / R * 1.05) * marge(x, y) : 0, (x, y) => .06 + mix(.62, .9, h) * Math.exp(-d0(x, y) / (R * .46)), { sens: rond, poil: .34, graine: 35 });
      // les rayons, à la feuille d'or
      for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * T2, l = (k % 2 ? .6 : 1) * mix(3, 17, h), r0 = mix(19, 25, h); for (let r = Math.round(r0); r < r0 + l; r++) { const X = L.x + Math.cos(a) * r, Y = 73 + Math.sin(a) * r * 1.1; if (Y < 108) t.px(X, Y, OR[r < r0 + l * .6 ? 1 : 0]!, { tenu: true, g: k * 16 }); } }
    } },
    { nom: 'lampe', duree: 0, dessine(t) {
      // le guéridon : un pied, trois griffes, une nappe à festons
      for (const s of [-1, 1]) t.trait([[L.x, 138], [L.x + s * 8, 143], [L.x + s * 15, 152]], 4, 3, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .5, tenu: true, epais: 2 }); t.trait([[L.x, 118], [L.x, 128], [L.x, 144]], 5, 6, [SUIE[1]!, ROUGE[0]!, OCRE[0]!, OCRE[1]!], { t: .6, tenu: true, sens: 1.5, epais: 2, ventre: 2 });
      const bas: Pt[] = []; for (let k = 0; k <= 7; k++) { const x = L.x + 28 - k * 8; bas.push([x, 124, 1]); if (k < 7) bas.push([x - 4, 128.5]); } t.forme([[L.x - 25, L.table, 1], [L.x + 25, L.table, 1], ...bas], NUIT, { t: .5, tenu: true, sens: 1.5, epais: 3, jour: [0, -1] }); for (let k = 1; k < 7; k++) t.grave([[L.x + 24 - k * 7, L.table + 3], [L.x + 28 - k * 8, 123]], { clair: NUIT[3], tenu: true });
      t.forme([[L.x - 26, L.table - 1, 1], [L.x + 26, L.table - 1, 1], [L.x + 26, L.table + 2, 1], [L.x - 26, L.table + 2, 1]], CRAIE, { t: .7, tenu: true, epais: 1 });
      // la lampe : son socle, sa panse de cuivre, son bec
      const f = { tenu: true, epais: 3, jour: [-.3, -.9] as const, phase: (x: number, y: number) => x * 6 + y * 4 }, B = [OCRE[0]!, OCRE[1]!, OR[0]!, OR[1]!, OR[2]!];
      t.forme([[L.x - 9, 112, 1], [L.x + 9, 112, 1], [L.x + 7, 108], [L.x + 3, 106], [L.x + 2.5, 102], [L.x - 2.5, 102], [L.x - 3, 106], [L.x - 7, 108]], B, { ...f, t: .4, epais: 2 }); t.forme([[L.x - 4, 93], [L.x - 12, 96], [L.x - 11, 101], [L.x - 4, 104.5], [L.x + 4, 104.5], [L.x + 11, 101], [L.x + 12, 96], [L.x + 4, 93]], B, { ...f, t: .46 }); t.grave([[L.x - 11, 98.5], [L.x, 100], [L.x + 11, 98.5]], { clair: OR[2], tenu: true });
      t.forme([[L.x - 5, 87, 1], [L.x + 5, 87, 1], [L.x + 4, 94, 1], [L.x - 4, 94, 1]], B, { ...f, t: .3, epais: 2 }); t.ligne([[L.x - 5, 90], [MOLETTE[0], 90]], OCRE[0]!, { tenu: true }); t.ligne([[L.x - 5, 91], [MOLETTE[0], 91]], SUIE[0]!, { tenu: true });
    } },
    { nom: 'flamme', duree: DUREE, dessine(t, s) {
      // elle se couche et se redresse : son ventre d'abord, sa pointe ensuite
      const h = feu(s), y = L.bec, H0 = mix(5, 27, h), H = H0 + (.5 + h * 1.5) * (.6 * onde(s, 13) + .4 * onde(s, 21, 1)), u = (k: number) => (.5 + 1.1 * h) * (.7 * onde(s, 9, -k) + .3 * onde(s, 16, 2 - k)), l = mix(2.2, 4.8, h) * (1 - .05 * onde(s, 13));
      // le verre, et le jour qu'il y fait
      t.forme(la(verre, L.x, y), [SUIE[1]!, SUIE[2]!, OCRE[0]!, OCRE[1]!, OCRE[2]!, OCRE[3]!], { t: mix(.24, .5, h), tenu: true, suit: true, ancre: [L.x, y], sens: 1.5, poil: .2, relief: .1, epais: 2, cerne: SUIE[0], plus: (X, Y) => .5 * Math.exp(-(((X - L.x) / mix(5, 8, h)) ** 2 + ((Y - y + H0 * .5) / (H0 * .8 + 4)) ** 2)) });
      t.ligne([[L.x - 7.4, y - 14], [L.x - 4.6, y - 23]], CRAIE[3]!, { tenu: true }); t.ligne([[L.x - 3.4, y - 29], [L.x - 3.4, y - 40]], CRAIE[3]!, { tenu: true }); t.ligne([[L.x - 5, y - 43], [L.x + 5, y - 43]], CRAIE[2]!, { tenu: true });
      const larme = (g: number): Pt[] => [[L.x - 2.2 - g, y + g], [L.x - l - g + u(0) * .2, y - H * .26], [L.x - l * .5 + u(.4) * .5 - g, y - H * .62], [L.x + u(1), y - H - g * 2, 1], [L.x + l * .5 + u(.4) * .5 + g, y - H * .62], [L.x + l + g + u(0) * .2, y - H * .26], [L.x + 2.2 + g, y + g]];
      /* l'éclat monte le long de la flamme */ const leche = (X: number, Y: number) => (Y * 13 + X * 5) & 255; t.forme(larme(1), OR, { t: .2, tenu: true, cerne: 0, relief: 0, poil: 0, trame: 0, phase: leche }); t.forme(larme(0), [OR[1]!, OR[2]!], { t: .95, tenu: true, cerne: 0, relief: .1, epais: 1, poil: 0, trame: 0, phase: leche }); t.forme([[L.x - 1.4, y], [L.x - 1.6, y - H * .2], [L.x + u(0) * .3, y - H * .34], [L.x + 1.6, y - H * .2], [L.x + 1.4, y]], [OCRE[0]!, OR[0]!], { t: .6, tenu: true, cerne: 0 });
      t.forme([[L.x - 7, y - 1, 1], [L.x + 7, y - 1, 1], [L.x + 5.5, y + 3, 1], [L.x - 5.5, y + 3, 1]], [OCRE[0]!, OR[0]!, OR[1]!, OR[2]!], { t: .5, tenu: true, epais: 1, phase: (X) => X * 9 });
      // la molette, et ses crans qui roulent sous ses doigts
      const [mx, my] = MOLETTE, c = Math.round(roule(s)); for (let j = -5; j <= 5; j++) for (let i = -1; i <= 1; i++) { const bout = Math.abs(j) === 5; if (bout && i) continue; t.px(mx + i, my + j, bout || i === 1 ? SUIE[0]! : ((((j + c) % 3) + 3) % 3 === 0 ? OCRE[0]! : OR[i < 0 ? 1 : 0]!), { tenu: true, g: 30 }); }
    } },
    { nom: 'mere', duree: DUREE, dessine(t, s) {
      const h = Math.min(1.1, feu(s)), b = onde(s, 3), y = bord(s), p = pince(s), ang = -.1 + y * .34, M = (q: Pt): Pt => [q[0] - MERE.x, q[1] - MERE.y], doigts: Pt = [MOLETTE[0] - .5 - (1 - p) * 2.4, MOLETTE[1] + y * 4.6 + .6], m: Pt = [doigts[0] - 6.6 * Math.cos(ang), doigts[1] - 6.6 * Math.sin(ang)], a = tete(s);
      mereDePres(t, MERE.x, MERE.y, { buste: buste(s) + .008 * onde(s, 2, 1), tete: a + .014 * onde(s, 3, -.8), yeux: s > 2.72 && s < 2.86 ? 1 : clamp((a - .01) / .07), souffle: b, mains: [M(m), M([L.x - 26, L.table - 3])], a1: ang, a2: .1, pince: clamp(p), vent: jupe(s) + .9 * onde(s, 2, .5), franges: k => franges(s - .09 * k) + 1.1 * onde(s, 3, -k * 2.4), meche: nuque(s) + .6 * onde(s, 2), plie: 2.2 * (buste(s) - .1), plus: (X, Y) => (h - .45) * .42 * Math.exp(-Math.hypot(X - L.x, Y - 74) / 44) });
    } },
  ],
};
