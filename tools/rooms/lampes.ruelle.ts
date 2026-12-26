/**
 * LA RUELLE, derrière la maison des cloches, à l'heure où le ciel est encore clair et le sol déjà noir.
 * Trois plans, d'ouest en est : un mur d'enduit où quelqu'un de petit a gravé ce qu'il avait en tête ; le coin de la maison, et un muret qui tourne avec la rue ; au bout, par-dessus les toits, le seul bâtiment allumé de la ville.
 * L'oeil lit de gauche à droite : ce qu'il dessinait, puis où c'est.
 */
import { LAMPES_GEO as G, LAMPES_SPRITES } from '../../src/levels/lampes.room';
import { ramp } from '../paint/kit';
import { M, Pinceau, clamp01, fbm, noise, rng, smooth } from './lampes.pinceaux';

const Q = G.ruelle, X0 = Q.x0, Y = Q.mur, C = Q.coin, T = G.theatre;
const CIEL = ramp('241f48 3a2f5e 5c4274 8a5882 b8748a dc9688 f2c096 fde2b4'), TOITS = ramp('0e0c22 17142e 231c3c 32264a 44325a 5a4268 765674 94707e');
const CREPI = { ramp: ramp('2c2640 443a56 62526a 82707e a08c8e bca89c d6c4ac eadcc0'), dither: .4, screen: 1 }, PIERRE = { ramp: ramp('15132a 231f3c 353050 4a4466 64607e 827e94 a4a0a8 c6c0ba'), dither: .35 };
const CLAIR = { ramp: ramp('5a3428 84502e b0743a d89a4c f4c068 ffdc92 fff0c0 fffbe6'), dither: .3, emit: .8 }, ROUGE = { ramp: ramp('2a0c1c 4c1424 78202c a4322e cc4c38 e47050 f29a72 fac8a0'), dither: .3, emit: .5 };
type Trait = readonly (readonly [number, number])[];
const rond = (x: number, z: number, r: number, n = 10): Trait => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r] as const);
/** Un enfant qui rit, les bras en l'air. */
const enfant = (x: number, h: number, bras: number): Trait[] => [rond(x, h, 3.4), [[x - 1.6, h - .6], [x, h - 1.7], [x + 1.6, h - .6]], [[x, h - 3.4], [x, h - 10]], [[x, h - 10], [x - 3, h - 15]], [[x, h - 10], [x + 3, h - 15]], [[x - 6, h - 1 + bras], [x, h - 5.5], [x + 6, h - 1 - bras]]];
/** Ce qu'il a gravé, de gauche à droite. x : depuis le bord des dessins ; z : depuis leur bas. */
const DESSINS: readonly { trait: readonly Trait[]; fort: number }[] = [
  // une salle : un rideau ouvert, quelqu'un sur la scène, et des têtes, des têtes
  { fort: .9, trait: [[[1, 0], [1, 27], [51, 28], [52, 0]], [[9, 27], [7, 19], [2, 14]], [[43, 28], [45, 19], [51, 14]], [[7, 13], [46, 13]], rond(26, 21, 2), [[26, 19], [26, 14]], [[22, 18], [26, 17], [31, 20]], ...[6, 13, 20, 27, 34, 41, 47].map(x => rond(x, 8.4 + (x % 3) * .3, 2, 7)), ...[9, 17, 24, 31, 38, 45].map(x => rond(x, 3, 2.2, 7))] },
  // des enfants qui rient
  { fort: .8, trait: [...enfant(66, 17, 1), ...enfant(82, 20, -1), ...enfant(97, 16, 0)] },
  // l'oiseau, tout en haut, plus grand que nature
  { fort: 1, trait: [[[106, 21], [113, 27], [117, 21], [124, 29], [131, 23]], [[117, 21], [120, 16], [124, 19]], [[120, 16], [119, 12]]] },
  // un homme et sa lampe : il a repassé ces traits-là bien des fois
  { fort: 1.15, trait: [rond(150, 24, 3.6), [[150, 20.4], [143, 1], [159, 1], [150, 20.4]], [[150, 17], [160, 18]], [[160, 18], [160, 14]], rond(160, 11, 2.8, 8), [[165, 11], [168, 11]], [[163, 15], [166, 17]], [[163, 7], [165, 5]], [[155, 7], [156, 5]]] },
];

export function ruelle(d: Pinceau) { ciel(d); toits(d); theatre(d); mur(d); sol(d); muret(d); coin(d); avantToit(d); flaque(d); dessins(d); }

function ciel(d: Pinceau) {
  for (let z = 0; z <= Y; z++) for (let x = C - 4; x < X0 + Q.w; x++) { const v = z / Y, bande = fbm(x * .012, z * .07, 31, 3); d.put(x, Y - z, { ramp: CIEL, dither: .5, emit: .55 }, .92 - v * .62 + (bande - .5) * .22 - Math.max(0, bande - .6) * .5, 0, 0, z); }
  // deux étoiles, pas plus ; il fait encore jour
  for (const [x, z] of [[C + 24, 118], [C + 150, 108]] as const) d.put(x, Y - z, { ramp: CIEL, emit: .9 }, 1, 0, 0, z);
}
/** Deux rangs de toits sombres ; aucune fenêtre allumée. */
function toits(d: Pinceau) {
  for (const [r, base, ton] of [[0, 44, .5], [1, 30, .3]] as const) { const R = rng(610 + r); for (let x = C - 12; x < X0 + Q.w;) {
    const w = R.int(22, 40), h = base + R.int(-6, 9), pente = R.range(.3, .6), plat = R.chance(.25), chem = R.chance(.6) ? x + R.int(4, w - 8) : -99;
    for (let i = 0; i < w; i++) { const haut = Math.round(h + (plat ? 0 : (w / 2 - Math.abs(i - w / 2)) * pente)); for (let z = 0; z < haut + (x + i >= chem && x + i < chem + 4 ? 9 : 0); z++) if (x + i >= C - 4 && x + i < X0 + Q.w) d.put(x + i, Y - z, { ramp: TOITS, dither: .35, emit: .18 }, ton + (z > haut - 2 ? .22 : 0) + (z > h && z % 3 === 0 ? -.07 : 0) + (i === 0 ? -.1 : 0) + z / 420 + (noise(x + i, z * .4, r) - .5) * .08, 0, 0, z); }
    x += w - 2;
  } }
}
/** Le théâtre : un perron, six colonnes, un fronton, un dôme et son lanternon. La grande porte est ouverte, et tout ce qu'il a de lumière en sort. */
function theatre(d: Pinceau) {
  const { x: cx, z: z0 } = T, met = (x: number, z: number, m: Parameters<Pinceau['put']>[2], t: number) => { if (cx + x >= C - 4 && cx + x < X0 + Q.w) d.put(cx + x, Y - z0 - z, m, t, 0, 0, z0 + z); }, P = { ramp: ramp('2c2446 443458 644a6c 8c6678 b48a80 d6ac8a eccca0 faeac8'), dither: .35, emit: .3 };
  const chaud = (x: number, z: number) => Math.exp(-(((x) / 26) ** 2) - (((z - 14) / 24) ** 2)) * .34;
  // le corps, et ses deux ailes plus basses
  for (let x = -58; x <= 58; x++) for (let z = 0; z < (Math.abs(x) > 38 ? 30 : 42); z++) { const haut = Math.abs(x) > 38 ? 30 : 42; met(x, z, P, .34 + chaud(x, z) + (z > haut - 3 ? .2 : 0) - (z === haut - 4 ? .14 : 0) + (noise(x * .3, z * .3, 6) - .5) * .06 - (Math.abs(x) === 38 ? .12 : 0)); }
  for (const s of [-1, 1]) for (const a of [44, 52]) for (let z = 9; z < 22; z++) for (let i = -2; i <= 2; i++) if (z < 20 || Math.abs(i) < 2) met(s * a + i, z, CLAIR, .52 + (z - 9) * .012 - (i === 0 ? .16 : 0) - (z === 15 ? .16 : 0));
  // l'entrée : trois portes de lumière, un rideau rouge relevé dans celle du milieu
  for (const a of [-20, 0, 20]) for (let z = 3; z < (a ? 24 : 29); z++) for (let i = -(a ? 5 : 7); i <= (a ? 5 : 7); i++) { const l = a ? 5 : 7, h = a ? 24 : 29; if (z > h - 6 && Math.hypot(i, z - (h - 6)) > l + .4) continue; const r = !a && z > 13 && Math.abs(i) > (z - 13) * -.42 + 6.6 ; met(a + i, z, r ? ROUGE : CLAIR, r ? .56 - (i & 1) * .16 : .86 - Math.abs(i) / l * .22 - z * .006); }
  // les colonnes, devant
  for (const a of [-31, -11, 11, 31]) for (let z = 3; z < 34; z++) for (let i = -2; i <= 1; i++) met(a + i, z, P, (i === -2 ? .74 : i === -1 ? .84 : i === 0 ? .62 : .42) + (z < 5 || z > 31 ? .12 : 0));
  // le perron
  for (let k = 0; k < 3; k++) for (let x = -40 + k * 3; x <= 40 - k * 3; x++) met(x, k, P, .66 + (k & 1) * .1 + .24 * Math.exp(-((x / 16) ** 2)));
  // le fronton : un masque qui rit, à peine
  for (let k = 0; k < 13; k++) { const l = 40 - k * 3.1; for (let x = Math.ceil(-l); x <= l; x++) { const b = l - Math.abs(x) < 3 || k === 0; met(x, 42 + k, P, b ? .82 : .5 + chaud(x, 20)); } }
  for (const [x, k] of [[-3, 6], [3, 6], [-3, 3], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [3, 3]] as const) met(x, 42 + k, P, .16);
  // le tambour, le dôme à côtes, le lanternon : la flamme tout en haut
  for (let z = 50; z < 60; z++) for (let x = -21; x <= 21; x++) { if (z - 42 < 13 - Math.abs(x) / 3.1) continue; const f = (x + 21) % 6; met(x, z, f > 1 && f < 5 && z > 51 && z < 58 ? CLAIR : P, f > 1 && f < 5 && z > 51 && z < 58 ? .5 : .62 - Math.abs(x) * .008); }
  for (let j = 0; j < 19; j++) { const l = Math.sqrt(1 - (j / 19.5) ** 2) * 22; for (let x = Math.ceil(-l); x <= l; x++) { const u = Math.asin(Math.max(-1, Math.min(1, x / l))) * 4; met(x, 60 + j, { ramp: TOITS, dither: .3, emit: .3 }, .58 - x / l * .16 + (Math.abs(u - Math.round(u)) < .13 ? .24 : 0) + (j < 2 ? .2 : 0)); } }
  for (let j = 0; j < 8; j++) for (let x = -3; x <= 3; x++) if (j < 6 || Math.abs(x) < 9 - j) met(x, 78 + j, Math.abs(x) < 3 && j > 0 && j < 6 ? CLAIR : P, Math.abs(x) < 3 && j > 0 && j < 6 ? .96 : .7);
  for (let j = 0; j < 5; j++) met(0, 86 + j, P, .8);
}
function mur(d: Pinceau) {
  const R = rng(733); d.appareil(X0, C, Y, 0, Y, PIERRE, R, { bw: 34, bh: 13, base: .44 });
  // l'enduit, tombé par plaques en bas et vers le coin ; il reste entier là où l'on a dessiné
  for (let z = 0; z <= Y; z++) for (let x = X0; x < C; x++) {
    const D = G.dessins, garde = x > D.x0 - 8 && x < D.x1 + 8 && z > D.z0 - 7 && z < D.z1 + 14, nu = fbm(x * .03, z * .045, 71, 4) + (z < 9 ? .3 : 0) + smooth(C - 30, C, x) * .3; if (!garde && nu > .6) continue;
    const bord = !garde && nu > .575, t = .56 + (fbm(x * .05, z * .06, 17, 3) - .5) * .3 - (1 - smooth(0, 46, x - X0)) * .24 - smooth(70, 132, z) * .1 + (bord ? .16 : 0) - (fbm(x * .16, z * .02, 5) > .68 ? .07 : 0); d.put(x, Y - z, CREPI, t, 0, bord ? .3 : (noise(x * .12, z * .12, 3) - .5) * .08, z);
  }
  d.crack(X0 + 268, Y - 88, 34, -.4, R); d.crack(X0 + 40, Y - 96, 26, .5, R);
  // un volet clos, trop haut pour lui ; une descente d'eau
  for (let z = 78; z < 122; z++) for (let x = X0 + 176; x < X0 + 208; x++) { const i = x - X0 - 176, cadre = i < 2 || i > 29 || z < 80 || z > 119; d.put(x, Y - z, cadre ? PIERRE : M.boisGris, cadre ? .66 : .42 + ((z % 4 === 0) ? -.14 : .04) - (i === 15 || i === 16 ? .24 : 0) + (noise(i, z * .2, 4) - .5) * .14, 0, cadre && z > 119 ? .4 : 0, z); }
  for (let z = 6; z <= Y; z++) for (let i = 0; i < 4; i++) d.put(X0 + 24 + i, Y + 2 - z, M.fer, [.62, .74, .46, .28][i]! + (z % 38 < 3 ? .16 : 0), [-.6, -.1, .3, .7][i]!, 0, z);
}
/** Un clou, et sous lui ce qu'il a gravé : l'enduit frais au fond du trait, une ombre au bord. */
function dessins(d: Pinceau) {
  const D = G.dessins; for (const [n, { trait, fort }] of DESSINS.entries()) for (const tr of trait) for (let q = 1; q < tr.length; q++) {
    const [ax, az] = tr[q - 1]!, [bx, bz] = tr[q]!, m = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 1.2)); for (let i = 0; i <= m; i++) { const x = Math.round(D.x0 + ax + (bx - ax) * i / m), z = Math.round(D.z0 + az + (bz - az) * i / m), g = noise(x * .6, z * .6, n); d.shade(x, Y - z + 1, .74); d.tint(x, Y - z, [250, 240, 214], clamp01(fort * (.62 + .3 * g))); }
  }
  const { x, z } = D.clou; for (const [i, k, t] of [[0, 0, .9], [1, 0, .7], [0, 1, .5], [0, -1, .3], [1, -1, .3]] as const) d.put(x + i, Y + 2 - z - k, M.fer, t, i ? .5 : -.4, k > 0 ? .4 : 0, z + k); d.shade(x + 2, Y + 3 - z + 1, .6); d.shade(x + 2, Y + 3 - z + 2, .7);
}
/** L'épaisseur de la maison, vue de biais ; où passe le pied du muret : il part de derrière elle et vient vers nous, la rue tourne. */
const EP = 14, PENTE = .5, SOIR: [number, number, number] = [255, 176, 116], PIED = (x: number) => { const u = clamp01((x - C - EP) / (Q.w - 292 - EP)); return Math.round(Y - 8 + 20 * u * u * (1.6 - .6 * u) + Math.sin(u * 9) * .6); };
/** Le coin de la maison : des pierres d'angle, l'une longue, l'autre courte ; puis son côté, qui s'enfonce dans le noir. Le soir n'attrape que l'arête. */
function coin(d: Pinceau) {
  const H = 13, R = rng(417); for (let k = 0; k * H <= Y; k++) {
    const long = k % 2 === 0, l = (long ? 23 : 13) + R.int(-1, 1), c = long ? EP - 5 : EP, t0 = .6 + R.range(-.07, .07), dehors = R.chance(.4) ? 1 : 0;
    for (let q = 0; q < H; q++) { const z = k * H + q; if (z > Y) break; const joint = q === 0, haut = q === H - 1;
      // de face
      for (let i = 1; i <= l; i++) { const bord = i === l, u = noise((C - i) * .3, z * .3, 12) - .5; d.put(C - i, Y - z, PIERRE, joint ? .16 : t0 + u * .16 + (haut ? .14 : 0) - (bord ? .22 : 0) - (q === 1 ? .1 : 0) + (i < 5 ? .06 : 0), bord ? -.5 : i < 3 ? .4 : 0, haut ? .4 : 0, z); if (bord && !joint) d.shade(C - i - 1, Y - z, .62); }
      if (!joint) { const e = noise(z * .3, k, 3) > .62 ? .5 : 1; d.tint(C - 1, Y - z, SOIR, .8 * e); d.setMat(C - 1, Y - z, { emit: (.24 + .2 * smooth(0, 90, z)) * e }); d.tint(C - 2, Y - z, SOIR, .45 * e); d.setMat(C - 2, Y - z, { emit: .2 * e }); }
    }
    // de côté : les mêmes assises, qui fuient
    for (let i = 0; i < EP + (dehors && long ? 1 : 0); i++) for (let q = 0; q < H; q++) { const z = k * H + q; if (z > Y) break; const y = Y - z - Math.round(i * PENTE); if (y < 0) continue; d.put(C + i, y, PIERRE, q === 0 ? .03 : (i === c && c < EP ? .05 : .2 + (noise(i * .5, z * .25, 5) - .5) * .12 - i * .004), 0, 0, Y - y); }
  }
  // le bord du fond, à contre-jour
  for (let z = 2; z <= Y; z++) { const y = Y - z - Math.round((EP - 1) * PENTE); if (y >= 0 && z % 13) { d.tint(C + EP - 1, y, SOIR, .3 + .2 * noise(z * .2, 4, 6)); d.setMat(C + EP - 1, y, { emit: .3 }); } }
  // la lumière du ciel tourne un peu autour de l'angle, et se perd sur l'enduit
  for (let z = 0; z <= Y; z++) for (let x = C - 58; x < C - 2; x++) d.tint(x, Y - z, SOIR, .13 * smooth(C - 58, C, x) * (.6 + .4 * noise(x * .1, z * .1, 8)));
  for (let k = 0; k < 7; k++) for (let i = 0; i < EP; i++) d.shade(C + i, Y - Math.round(i * PENTE) + k, .46 + k * .075);
}
/** Le bas du toit dépasse du mur et du coin : des bouts de chevrons, une rangée de tuiles, et leur ombre sur l'enduit. */
function avantToit(d: Pinceau) {
  const B = Y - 122, X1 = C + EP + 15, T2 = { ramp: ramp('120e1e 24182c 402634 603a40 86564c a87660 cc9c7c ecc8a0'), dither: .3 };
  for (let z = 98; z < 122; z++) for (let x = X0; x < C + EP; x++) d.shade(x, Y - z, 1 - .5 * smooth(98, 118, z + (noise(x * .2, 1, 9) - .5) * 5));
  for (let x = X0; x < X1; x++) {
    const chevron = (x - X0) % 17 < 4 && x < X1 - 3, bout = x >= X1 - 2; for (let k = 0; k < 4; k++) d.put(x, B - k, M.boisGris, bout ? .5 : .1 + (k === 3 ? .06 : 0), 0, 0, 122 + k);
    if (chevron) for (let k = -2; k < 3; k++) d.put(x, B - k, M.boisGris, (x - X0) % 17 === 3 ? .2 : .42 - (k === -2 ? .12 : 0), 0, .1, 122 + k);
    // le bout rond de chaque tuile
    const u = ((x - X0) % 9 - 4) / 4.5, arc = Math.sqrt(Math.max(0, 1 - u * u)) * 4; for (let k = 4; k <= B; k++) { const f = k - 4; d.put(x, B - k, T2, f < arc ? (f < arc - 1.6 ? .08 : .56 - u * .12) : .34 - Math.abs(u) * .16 + (noise(x * .3, k, 6) - .5) * .1, u * .6, .3, 122 + k); }
    if (x > C - 26) d.tint(x, B - 3, SOIR, .4 * smooth(C - 26, C + 4, x)); // le soir passe dessous
  }
  for (let k = 0; k <= B; k++) { d.tint(X1 - 1, B - k, SOIR, .6); d.setMat(X1 - 1, B - k, { emit: .4 }); d.tint(X1 - 2, B - k, SOIR, .25); }
}
/** Le muret suit la rue : elle tourne, il tourne avec elle. Des pierres de dessus posées une à une, usées ; à contre-jour, il n'a de clair que son dos. */
function muret(d: Pinceau) {
  /** plus loin que le mur, il garde au moins la hauteur du ciel qu'il cache : sinon le pinceau le croit derrière */ const haut0 = (y: number, z: number) => Math.max(z, Y - y);
  const R = rng(91), h = Q.parapet - 5, x0 = C + EP - 2, x1 = X0 + Q.w; let n = 0;
  for (let y = Y - 9; y < Y; y++) for (let x = C; x < C + 90; x++) d.put(x, y, PIERRE, .34 + (noise(x * .3, y * .5, 3) - .5) * .16 - ((x + (y >> 2) * 5) % 13 === 0 || y % 5 === 0 ? .16 : 0), 0, 1, 0); // les pavés passent derrière le coin
  for (let x = x0; x < x1;) {
    const w = R.int(19, 31), haut = R.int(-1, 1) - (n === 3 ? 3 : 0), pente = R.range(-.05, .05), t = .3 + R.range(-.05, .05); n++;
    for (let i = 0; i < w && x + i < x1; i++) { const X = x + i, yb = PIED(X), H = h + haut + Math.round((i - w / 2) * pente), bord = i === 0 || i === w - 1;
      for (let z = 0; z < H - 4; z++) { const a = Math.floor(z / 8), dec = (a % 2) * 9, j = (X + dec) % 21 === 0 || z % 8 === 0; d.put(X, yb - z, PIERRE, j ? .1 : .27 + (noise(X * .22, z * .3, 21) - .5) * .16 + (z % 8 === 7 ? .06 : 0), 0, 0, haut0(yb - z, z)); }
      for (let k = 0; k < 4; k++) d.put(X, yb - (H - 4) - k, PIERRE, (bord ? .14 : t + [-.1, .06, .1, .2][k]!) + (noise(X * .2, k, 8) - .5) * .1, 0, k === 3 ? .4 : 0, haut0(yb - (H - 4) - k, H - 4 + k));
      for (let k = 1; k <= 5; k++) d.put(X, yb - H + 1 - k, PIERRE, (bord ? .3 : .62) + (fbm(X * .1, k * .4, 2) - .5) * .22, 0, .95, haut0(yb - H + 1 - k, H));
      if (!bord) { d.tint(X, yb - H - 4, SOIR, .55); d.setMat(X, yb - H - 4, { emit: .35 }); d.tint(X, yb - H - 3, SOIR, .25); }
      for (let k = 1; k < 12; k++) d.shade(X, yb + k, .5 + .5 * smooth(0, 12, k + (noise(X * .2, 2, 5) - .5) * 3)); }
    x += w;
  }
}
function sol(d: Pinceau) {
  const R = rng(1207); for (let y = Y, row = 0; y < Q.y0 + Q.h; row++) { const h = Math.min(R.int(7, 10), Q.y0 + Q.h - y); for (let x = X0 - (row % 2) * 7 - R.int(0, 4); x < X0 + Q.w;) { const w = R.int(11, 18); d.pierre(x, y, w, h, PIERRE, .42, R, (a, b) => a >= X0 && a < X0 + Q.w && b < Q.y0 + Q.h, (a, b) => 1 - smooth(6, 30, Math.abs(b - 196 - Math.sin(a * .02) * 8))); x += w; } y += h; }
  d.contact(X0, C, Y, 10, .5);
  // l'ombre de la maison des cloches mange le bas de l'image ; la lueur du bout de la rue touche les pavés à l'est
  for (let y = Y; y < Q.y0 + Q.h; y++) for (let x = X0; x < X0 + Q.w; x++) d.shade(x, y, 1 - .55 * smooth(214, 268, y) - .22 * smooth(80, 0, x - X0));
  // de la poussière d'enduit, tombée sous les dessins
  for (let k = 0; k < 150; k++) { const x = G.dessins.x0 + R.int(-4, G.dessins.x1 - G.dessins.x0 + 4), y = Y + 1 + Math.floor(R() ** 2 * 9); d.tint(x, y, CREPI.ramp[6]!, .3 + .4 * R()); }
}
/** Une flaque : le ciel dedans, un liseré, et rien d'autre. */
function flaque(d: Pinceau) {
  const { x: cx, y: cy, rx, ry } = G.flaque; for (let y = cy - ry - 3; y <= cy + ry + 3; y++) for (let x = cx - rx - 5; x <= cx + rx + 5; x++) {
    const q = Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * .09, y * .13, 44, 3) - .5) * .32; if (q > 1.1) continue; if (q > 1) { d.shade(x, y, .66); d.setMat(x, y, { wet: .5 }); continue; }
    d.put(x, y, { ramp: CIEL, dither: .5, wet: .7, emit: .1 }, q > .93 ? .2 : .36 + (y - cy) / ry * .16 + (fbm(x * .05, y * .2, 8) - .5) * .14, 0, 1, 0);
  }
}
/** Une latte, avec un seul dessin : l'oiseau. Le lieu la pose, et quelqu'un l'emporte. */
export function latte() {
  const s = LAMPES_SPRITES.latte, d = new Pinceau(s.w, s.h);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 18; i++) if (!((i === 0 && j % 3 === 0) || (i === 17 && j % 2))) d.put(1 + i, s.ay - 6 + j, M.bois, .46 + (noise(i * .1, j * .9, 3) - .5) * .24 + (j === 0 ? -.2 : j === 6 ? .16 : 0), 0, .95, 1);
  for (const [x, y] of [[4, 3], [5, 2], [6, 2], [7, 3], [8, 4], [9, 3], [10, 2], [11, 1], [12, 2], [13, 3], [8, 5], [9, 5]] as const) d.tint(1 + x, s.ay - 6 + y, M.paille.ramp[7]!, .95);
  return d.s;
}
