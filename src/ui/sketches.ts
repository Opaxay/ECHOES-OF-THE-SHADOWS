/**
 * LES CROQUIS. Le héros dessine seul ce qu'il a vu : jamais un mot, jamais une solution.
 * Les ombres sont en aplats noirs, le monde réel au trait, la lumière à la sanguine.
 */
import { blob, Ink, oval, PAGE_H, PAGE_W, rect, soft, type Drawing, type Pt } from './ink';

/** Place une forme : échelle, rotation (degrés), miroir. */
export const at = (p: Pt[], x: number, y: number, s = 1, r = 0, flip = false): Pt[] => { const a = r * Math.PI / 180, c = Math.cos(a) * s, n = Math.sin(a) * s; return p.map(([u, v]) => { const X = flip ? -u : u; return [x + X * c - v * n, y + X * n + v * c]; }); };
/** bras ou membre : bande dont l'épaisseur change le long d'une ligne souple */
export const limb = (pts: Pt[], w0: number, w1: number): Pt[] => {
  const p = soft(pts, 5), l: Pt[] = [], r: Pt[] = [];
  p.forEach(([x, y], i) => { const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * i / (p.length - 1)) / 2; l.push([x - dy / m * w, y + dx / m * w]); r.push([x + dy / m * w, y - dx / m * w]); });
  return [...l, ...r.reverse()];
};

const DOG: Pt[] = blob([[31, 106], [22, 92], [15, 78], [16, 71], [21, 77], [28, 91], [38, 100], [54, 99], [70, 98], [84, 94], [91, 84], [96, 74], [97, 62], [103, 71], [112, 73], [121, 79], [129, 83], [129, 88], [119, 92], [110, 94], [106, 102], [104, 114], [104, 126], [106, 139], [108, 150], [113, 153], [111, 156], [102, 155], [99, 141], [95, 128], [92, 131], [92, 143], [93, 151], [97, 154], [95, 156], [86, 155], [85, 141], [83, 126], [70, 124], [57, 121], [52, 128], [54, 136], [50, 145], [51, 152], [54, 155], [44, 156], [42, 146], [45, 136], [38, 129], [35, 135], [31, 143], [33, 151], [37, 155], [27, 156], [24, 143], [28, 131], [27, 118], [28, 110]], 3);
const DOG_SIT: Pt[] = blob([[20, 0], [2, 0], [-2, -4], [2, -16], [7, -28], [9, -38], [6, -44], [2, -48], [-5, -52], [-6, -55], [2, -56], [8, -60], [11, -68], [15, -60], [21, -54], [22, -42], [26, -28], [32, -14], [33, -6], [40, -3], [48, -8], [54, -16], [56, -12], [50, -2], [40, 1]], 3);
const CHILD_BACK: Pt[] = blob([[0, -46], [5, -44], [7, -39], [6, -34], [3, -31], [8, -29], [12, -34], [14, -42], [17, -42], [17, -34], [13, -25], [9, -21], [10, -10], [12, -3], [11, 8], [12, 15], [6, 15], [6, 6], [3, -3], [-1, -4], [-3, 3], [-3, 12], [-2, 24], [-1, 29], [-7, 29], [-8, 14], [-10, 4], [-10, -8], [-9, -20], [-13, -28], [-16, -37], [-17, -46], [-13, -46], [-11, -38], [-7, -30], [-3, -31], [-6, -34], [-7, -39], [-5, -44]], 3);
/** main qui montre du doigt, bras compris ; le bout de l'index est en (0, 0), le bras part vers -x */
const POINTING: Pt[] = [...soft([[-150, -13], [-80, -10], [-46, -9], [-38, -11], [-30, -10], [-25, -6]], 4), [-12, -5], [-2, -3], [0, 0], [-2, 2.4], [-14, 2], [-24, 1.6], ...soft([[-22, 4], [-23, 8], [-26, 12], [-31, 14], [-37, 13], [-42, 9], [-50, 9], [-80, 11], [-150, 16]], 4)];
const BELL: Pt[] = [...soft([[-34, 0], [-31, -5], [-26, -14], [-23, -30], [-19, -42], [-11, -50], [-4, -53]], 5), [-4, -58], [4, -58], ...soft([[4, -53], [11, -50], [19, -42], [23, -30], [26, -14], [31, -5], [34, 0]], 5), ...soft([[34, 0], [20, 5], [0, 7], [-20, 5], [-34, 0]], 5)];
const PERSON = (h: number, w: number): Pt[] => blob([[0, -h], [h * .07, -h * .97], [h * .08, -h * .9], [h * .045, -h * .85], [w * .5, -h * .8], [w * .56, -h * .6], [w * .42, -h * .4], [w * .55, 0], [-w * .55, 0], [-w * .42, -h * .4], [-w * .56, -h * .6], [-w * .5, -h * .8], [-h * .045, -h * .85], [-h * .08, -h * .9], [-h * .07, -h * .97]], 3);

/** Quelqu'un de profil, tête baissée, tourné vers la droite ; pieds en (0, 0), 60 px de haut. */
const DEBOUT: Pt[] = blob([[-3, -49], [4, -47], [9, -38], [10, -25], [8, -12], [10, 0], [-9, 0], [-9, -14], [-11, -28], [-9, -41]], 4);
/** Un enfant de dos ou de profil : tête, épis, manteau, jambes ; 40 px de haut. */
const PETIT = (x: number, y: number, s = 1, flip = false): Pt[][] => [oval(0, -31, 7, 7.6), [[-6, -34], [-8, -39], [-4, -38], [-3, -41], [0, -38.6], [4, -41], [4, -38], [8, -38], [6, -34]] as Pt[], blob([[-4, -25], [4, -25], [7, -16], [9, -6], [-9, -6], [-7, -16]], 4), rect(-6, -7, -1.6, 0), rect(1.6, -7, 6, 0)].map(q => at(q, x, y, s, 0, flip));
/** L'homme au chapeau à plume, pieds en (0, 0), 66 px de haut sans la plume. Toujours debout, les deux jambes visibles : un monsieur. Sa plume retombe à droite. */
const CHAPEAU = (x: number, y: number, s = 1, r = 0): Pt[][] => [blob([[-14, 1], [-8, -1.6], [0, -1], [8, -2], [14, -4], [12, .6], [4, 2], [-6, 2.4]], 4), blob([[-6.4, -.6], [-5.8, -7], [-2, -10], [3, -9.6], [6, -6], [6.4, -.8]], 4), blob([[3.4, -2], [5, -11], [11, -17.4], [18, -18.6], [24.6, -14], [27.4, -6], [22, -11], [16.4, -12.8], [11, -10.4], [7.6, -2.4]], 4)].map(q => at(q, x, y, s, r));
const HOMME = (x: number, y: number, bras: Pt[][], chapeau: [x: number, y: number, r: number], s = 1): Pt[][] => [
  blob([[-6.4, -46], [6.4, -46], [7.8, -38], [5.6, -31], [9.6, -19], [3.4, -20.6], [0, -25], [-3.4, -20.6], [-9.6, -19], [-5.6, -31], [-7.8, -38]], 3), limb([[-3.4, -23], [-5, -12], [-6, -1.4]], 5.4, 3.2), limb([[3.4, -23], [5, -12], [6, -1.4]], 5.4, 3.2), blob([[-4.4, -3], [-4.2, .4], [-12, .6], [-11, -1.6]], 3), blob([[4.4, -3], [4.2, .4], [12, .6], [11, -1.6]], 3),
  oval(0, -51.6, 4.5, 5.4), [[-2.4, -48], [0, -42.6], [2.4, -48]] as Pt[], ...bras].map(q => at(q, x, y, s)).concat(CHAPEAU(x + chapeau[0] * s, y + chapeau[1] * s, s, chapeau[2]));
/** Le petit du conte sur sa tige : un vrai pantin de bois, donc au trait. Pied en (0, 0), 60 px de haut. */
const PANTIN = { corps: [oval(0, -46.4, 4.8, 5.2), blob([[-3.6, -41.4], [3.6, -41.4], [5, -35], [6.4, -29], [-6.4, -29], [-5, -35]], 3), limb([[-3.8, -40], [-8, -36], [-10.4, -31]], 3.2, 2.6), limb([[3.8, -40], [8, -36], [10.4, -31]], 3.2, 2.6), rect(-5, -29, -1.8, -22), rect(1.8, -29, 5, -22)] as Pt[][], pied: [rect(-.9, -30, .9, -3), blob([[-8, 0], [-7, -3], [0, -4.4], [7, -3], [8, 0]], 3)] as Pt[][] };
/** Une petite lampe allumée ; (x, y) : le milieu de son pied. */
const lampe = (k: Ink, x: number, y: number, s = 1, r = 24) => { k.edge(rect(x - 6 * s, y - 16 * s, x + 6 * s, y), { w: 1.4, tone: 0, j: .4 }); k.pen([[x - 6 * s, y - 16 * s], [x, y - 24 * s], [x + 6 * s, y - 16 * s]], { w: 1.3, tone: 0, j: .3 }); k.line(x - 7.5 * s, y + 1, x + 7.5 * s, y + 1, { w: 1.5, tone: 0, j: .3 }); k.chalk(blob([[x, y - 2.5 * s], [x + 3 * s, y - 7 * s], [x, y - 14 * s], [x - 3 * s, y - 7 * s]]), 1); k.glow(x, y - 9 * s, r, .5); };

/** Là où il s'est repris : x0, y0, x1, y1, nombre d'allers et retours. Le papier y a été gratté (contrejour.ts). */
export const RATURES: Record<string, readonly [number, number, number, number, number]> = {
  chien_balle: [108, 186, 128, 190, 9], enfant_tousse: [92, 186, 112, 192, 8], temoin: [136, 188, 158, 194, 9], laveuses: [103, 180, 123, 187, 8], enfant_doigt: [96, 88, 110, 94, 7], coups_porte: [81, 52, 103, 58, 9],
  geant_suie: [62, 28, 86, 46, 0], veillee: [134, 199, 156, 205, 8], lampe_scene: [56, 142, 74, 148, 7], coulisses_attente: [34, 193, 54, 200, 8], les_rangs: [92, 137, 108, 143, 7], lutrin: [90, 92, 100, 104, 0], main_tenue: [38, 172, 58, 179, 8], pas_sable: [84, 104, 98, 109, 6], mille_inclines: [80, 202, 98, 208, 7],
};
const rature = (k: Ink, id: string) => { const [x0, y0, x1, y1, n] = RATURES[id]!; k.scrub(x0, y0, x1, y1, n, { tone: 3 }); };
const ground = (k: Ink, y: number, x0 = 16, x1 = 162) => { k.pen([[x0, y + 1], [(x0 + x1) / 2, y - 1], [x1, y + 1]], { j: 1, dry: .3 }); return k; };
/** quelques briques seulement : l'oeil finit le mur */
const bricks = (k: Ink, x: number, y: number, cols: number, rows: number, keep = .5) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (k.rand() > keep) continue; const X = x + c * 17 + (r % 2) * 8, Y = y + r * 8; k.pen([[X, Y], [X + k.rand(9, 15), Y + k.rand(-.6, .6)]], { tone: 3, j: .5 }); if (k.rand() > .5) k.line(X, Y, X + .5, Y + 7, { tone: 3, j: .4 }); } };
const eyes = (k: Ink, x: number, y: number, gap = 5) => [oval(x, y, 1.1, 1.3), oval(x + gap, y, 1.1, 1.3)];
const candle = (k: Ink, x: number, y: number, h: number, lit: boolean, w = 5) => {
  const b = rect(x - w / 2, y - h, x + w / 2, y); k.edge(b, { j: .4 }); k.hatch(rect(x, y - h, x + w / 2, y), 80, 2, { rag: 0 }); k.pen([[x - w / 2, y - h + 2], [x - w / 2 - 1, y - h + 6], [x - w / 2, y - h + 8]], { j: .2 }); k.line(x, y - h, x, y - h - 3, { j: .2 });
  if (lit) { k.chalk(blob([[x, y - h - 3], [x + 2.6, y - h - 7], [x, y - h - 14], [x - 2.4, y - h - 7]]), 1); k.glow(x, y - h - 8, 15, .55); } else k.pen([[x, y - h - 4], [x + 2, y - h - 10], [x - 2, y - h - 17], [x + 2, y - h - 25], [x - 1, y - h - 33]], { tone: 3, j: .8, dry: .25 });
};

type Draw = (k: Ink) => void;
const SKETCH: Record<string, Draw> = {
  // le chien attend que la balle retombe
  chien_balle(k) {
    bricks(k, 24, 30, 8, 10, .3);
    k.pen([[12, 66], [40, 34], [78, 30], [108, 56], [124, 98], [131, 128]], { tone: 3, dry: .42, j: .6 }); k.pen([[131, 130], [139, 116], [148, 117], [153, 134]], { tone: 3, dry: .36, j: .5 });
    k.edge(at(DOG, -1, 2), { tone: 3, j: 1.6 }); k.outside([oval(107, 80, 1.3, 1.5)], () => k.fill(DOG, { rough: .6 }));
    k.pen([[62, 98], [60, 94], [66, 97], [65, 93], [72, 97]], { tone: 0 }); k.pen([[24, 104], [20, 99], [26, 101]], { tone: 0 });
    const ball = oval(153, 146, 10, 10); k.edge(ball, { w: 1.4, tone: 0 }); k.pen([[144, 142], [152, 146], [162, 142]]); k.pen([[143, 148], [152, 152], [163, 148]]); k.hatch(oval(156, 150, 6, 5), 35, 2, { tone: 1 });
    ground(k, 156, 14, 168); k.hatch([[20, 158], [118, 158], [96, 172], [6, 172]], 4, 3, { rag: 8, tone: 2 }); k.hatch([[146, 158], [165, 158], [156, 165], [138, 165]], 4, 2.6, { rag: 2, tone: 1 });
    rature(k, 'chien_balle'); k.blot(36, 190, 2.4);
  },

  // l'enfant descend vers le chien, le jour est loin
  enfant_echelle(k) {
    const mouth = oval(92, 25, 44, 11); k.chalk(mouth, .5); k.edge(mouth, { w: 1.3 }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; k.line(92 + Math.cos(a) * 46, 25 + Math.sin(a) * 12, 92 + Math.cos(a) * 53, 25 + Math.sin(a) * 16, { j: .4, tone: i % 3 ? 2 : 1 }); }
    // le puits : deux flancs qui s'assombrissent en descendant
    for (let y = 48, i = 0; y < 196; y += 5, i++) { const d = i / 30, w = 10 + d * 26; k.pen([[14, y], [14 + w * .6, y + 2], [14 + w, y + 5]], { tone: d > .4 ? 1 : 2, j: .7, dry: .15 }); k.pen([[166, y], [166 - w * .6, y + 2], [166 - w, y + 5]], { tone: d > .4 ? 1 : 2, j: .7, dry: .15 }); if (i % 3 === 1) { k.line(18 + d * 12, y, 18 + d * 12, y + 6, { tone: 2, j: .3 }); k.line(160 - d * 14, y, 160 - d * 14, y + 6, { tone: 2, j: .3 }); } }
    const body = at(CHILD_BACK, 92, 112, 1.02);
    k.outside([body], () => { k.pen([[80, 28], [78, 100], [75, 182]], { w: 1.7, tone: 0, j: .6 }); k.pen([[104, 28], [107, 100], [110, 182]], { w: 1.7, tone: 0, j: .6 }); for (let i = 0; i < 13; i++) { const y = 38 + i * 11.4, s = (y - 28) / 154; k.pen([[80 - s * 5, y + k.rand(-.8, .8)], [104 + s * 6, y + k.rand(-.8, .8)]], { w: 1.4, tone: 0, j: .4 }); } });
    k.fill(body, { rough: .5 }); k.chalk([[62, 40], [122, 40], [112, 60], [74, 60]], .16, 5);
    k.fill(at(DOG_SIT, 128, 186, .56), { rough: .4 }); ground(k, 187, 30, 154); k.hatch(rect(60, 188, 150, 196), 3, 2.6, { rag: 9 });
  },

  // il n'en reste que le haut
  echelle_cassee(k) {
    const ledge: Pt[] = [[92, 30], [168, 28], [168, 44], [96, 45]]; k.edge(ledge, { w: 1.3 }); k.hatch(ledge, 62, 3); bricks(k, 98, 50, 4, 16, .4); bricks(k, 18, 40, 5, 15, .22);
    const hole: Pt[] = soft([[120, 28], [120, 14], [128, 6], [142, 5], [154, 12], [156, 28]], 5); k.fill(hole, { holes: .2 });
    k.pen([[104, 26], [105, 60], [104, 92]], { w: 2.2, tone: 0 }); k.pen([[126, 26], [127, 58], [126, 84]], { w: 2.2, tone: 0 });
    for (let i = 0; i < 5; i++) k.pen([[104, 38 + i * 11], [127, 37.4 + i * 11]], { w: 1.7, tone: 0, j: .5 });
    // les montants ont éclaté
    for (const [x, y] of [[104, 92], [126, 84]] as const) { k.line(x - 1, y, x - 3, y + 8, { tone: 0, j: .3 }); k.line(x + 1, y, x + 1, y + 11, { tone: 0, j: .3 }); k.line(x + 2, y - 2, x + 5, y + 5, { tone: 1, j: .3 }); }
    k.pen([[104, 93], [111, 95], [117, 99]], { w: 1.6, tone: 0 });
    for (let i = 0; i < 5; i++) k.line(70 + i * 17, 108 + (i % 2) * 7, 70 + i * 17 + k.rand(-1, 1), 122 + (i % 3) * 8, { tone: 3, dry: .3 });
    // le reste est en bas, depuis longtemps
    ground(k, 184, 14, 166); k.pen([[28, 182], [66, 168], [98, 158]], { w: 2.2, tone: 0 }); k.pen([[44, 186], [92, 180], [140, 178]], { w: 2.2, tone: 0 }); for (const [x, y, r] of [[60, 171, 70], [84, 164, 76], [116, 186, 8], [36, 190, -12], [142, 172, 40]] as const) k.pen(at([[-9, 0], [9, 0]], x, y, 1, r), { w: 1.6, tone: 0 });
    k.hatch([[24, 186], [146, 182], [160, 194], [14, 198]], 5, 2.8, { rag: 10 }); k.blot(150, 118, 1.8);
  },

  // elles donnent à boire à ceux qui ne se lèveront plus
  laveuses(k) {
    // draps tendus
    k.pen([[10, 24], [60, 31], [112, 28], [170, 22]], { j: .5 });
    for (const [x, w, h] of [[20, 44, 62], [74, 34, 50], [118, 42, 70]] as const) { k.pen([[x, 29], [x + 1, 29 + h * .6], [x - 2, 29 + h]], { tone: 1 }); k.pen([[x + w, 28], [x + w - 1, 28 + h * .6], [x + w + 2, 26 + h]], { tone: 1 }); k.pen([[x - 2, 29 + h], [x + w * .3, 26 + h], [x + w * .6, 30 + h], [x + w + 2, 26 + h]], { tone: 1 }); for (let i = 1; i < 5; i++) k.pen([[x + w * i / 5, 32], [x + w * i / 5 + 2, 30 + h * .4], [x + w * i / 5 - 1, 30 + h * k.rand(.6, .9)]], { tone: 3 }); }
    // la dalle, le corps couché, la tête qui se soulève
    const slab: Pt[] = [[62, 158], [166, 158], [166, 174], [70, 174]]; k.edge(slab, { w: 1.3 }); k.hatch(slab, 86, 4); k.line(74, 174, 74, 192); k.line(160, 174, 160, 192);
    // un corps qui n'a plus que les os, et le bras qui se tend quand même
    const lying = [oval(89, 125, 7.4, 8.4, -.7), limb([[93, 131], [100, 136]], 5, 6), limb([[98, 135], [110, 144], [127, 152]], 13, 10), limb([[126, 151], [138, 142], [146, 136]], 8, 6), limb([[146, 136], [154, 146], [161, 155]], 6, 4), limb([[161, 156], [165, 146]], 4, 3), limb([[126, 154], [148, 154], [166, 156]], 8, 4)];
    for (const p of lying) k.outside([oval(85.4, 121, 1.2, 1.3)], () => k.fill(p, { rough: .4 })); k.fill(limb([[102, 138], [90, 141], [79, 124]], 5.4, 3), { rough: .3 }); for (const d of [-3, 0, 3]) k.line(79, 124, 74 + Math.abs(d) * .4, 119 + d * .8, { tone: 0, w: 1.3, j: .3 });
    for (const x of [104, 109, 114]) k.pen([[x, 139 + (x - 104) * .5], [x - 2, 144 + (x - 104) * .5]], { tone: 3, j: .2 });
    // la laveuse penchée, le bol entre les mains
    const wash = blob([[14, 194], [20, 168], [20, 146], [16, 128], [20, 110], [30, 98], [42, 90], [48, 82], [56, 78], [64, 82], [66, 91], [61, 98], [53, 98], [50, 104], [54, 116], [50, 130], [46, 150], [50, 172], [58, 194]], 4);
    k.fill(wash, { rough: .6 }); k.fill(limb([[44, 104], [54, 114], [66, 114]], 8, 4), { rough: .4 }); const bowl: Pt[] = [[64, 110], [82, 110], [79, 117], [73, 119], [67, 117]]; k.fill(bowl); k.line(63, 109, 83, 109, { tone: 0, w: 1.4, j: .2 });
    k.pen([[48, 84], [56, 88], [66, 86]], { tone: 3 }); for (let i = 0; i < 4; i++) k.line(80 + i, 121 + i * 5, 80 + i, 123 + i * 5, { tone: 2, j: 0 });
    // une autre, plus loin, déjà repartie
    k.hatch(at(PERSON(56, 24), 146, 134, 1, 8), 68, 2.2, { tone: 1, rag: .6 }); ground(k, 194, 8, 170); rature(k, 'laveuses');
  },

  // il passe de lit en lit, il couvre les flammes
  eteigneur_bougie(k) {
    const body = blob([[168, 206], [166, 168], [164, 130], [158, 98], [144, 80], [126, 72], [112, 76], [104, 88], [106, 108], [112, 128], [108, 160], [98, 190], [94, 206]], 5), bell = at(BELL, 101, 74, .92, -24);
    k.outside([bell], () => { k.fill(body, { rough: .7 }); }); k.edge(bell, { w: 1.7, tone: 0 }); k.hatch(at([[2, 2], [32, 0], [26, -14], [21, -34], [10, -48], [2, -50]], 101, 74, .92, -24), 58, 2.1, { tone: 0, rag: .5 });
    k.pen(at([[-26, -13], [0, -9], [26, -13]], 101, 74, .92, -24), { j: .3 }); k.pen(at([[-21, -36], [0, -33], [21, -36]], 101, 74, .92, -24), { j: .3 });
    // le bras, la petite cloche au bout, la flamme dessous
    k.fill(limb([[116, 100], [92, 108], [72, 118], [58, 116]], 12, 5), { rough: .5 }); k.edge(at(BELL, 54, 141, .34), { w: 1.4, tone: 0 }); k.hatch(at(BELL, 54, 141, .34), 60, 1.8, { tone: 0, rag: .2 }); k.line(56, 116, 54, 122, { tone: 0, w: 1.6 });
    k.edge(rect(51, 143, 57, 166), { j: .4 }); k.hatch(rect(54, 143, 57, 166), 80, 2, { rag: 0 }); k.pen([[44, 144], [38, 138], [40, 130], [34, 122]], { tone: 3, j: .8 });
    candle(k, 18, 166, 20, true); candle(k, 35, 166, 15, true, 4); k.edge([[8, 167], [70, 167], [70, 173], [8, 173]], { w: 1.2 }); k.hatch(rect(8, 174, 70, 186), 86, 4.4, { rag: 4 });
    // dans le lit, quelqu'un a cessé de respirer pour ne pas être vu
    k.edge(blob([[6, 186], [30, 181], [60, 183], [84, 188], [86, 204], [6, 204]]), { tone: 1 }); k.outside([oval(27, 184, 1.4, 1.8), oval(33, 184, 1.4, 1.8)], () => k.fill(blob([[30, 174], [37, 178], [38, 186], [33, 192], [26, 192], [22, 186], [23, 178]]), { rough: .3 })); k.hatch(rect(44, 188, 84, 202), 24, 3.6, { rag: 3 });
    ground(k, 206, 6, 172);
  },

  // tous les doigts, un seul enfant
  enfant_doigt(k) {
    const child = at(PERSON(34, 14), 86, 124), dog = at(DOG_SIT, 98, 125, .4), hands = [at(POINTING, 66, 104, 1, 12), at(POINTING, 112, 88, .95, 152, false), at(POINTING, 108, 138, .9, 205), at(POINTING, 62, 144, .8, -36), at(POINTING, 84, 66, .85, 84)];
    const clear = blob([[86, 70], [118, 84], [126, 112], [112, 140], [84, 150], [56, 138], [46, 112], [56, 82]]);
    k.outside([clear, ...hands], () => { k.hatch(rect(8, 10, 170, 206), 38, 4.4, { rag: 12, tone: 2 }); k.hatch(rect(8, 10, 170, 206), -34, 6.4, { rag: 14, tone: 2, keep: .75 }); });
    for (const h of hands) { k.edge(h, { tone: 0, w: 1.4, j: .5 }); k.fill(h, { rough: .5 }); }
    k.edge(at(PERSON(36, 16), 86, 125), { tone: 3, j: 1.2 }); k.outside([oval(84.4, 94, .9, 1), oval(88, 94, .9, 1)], () => k.fill(child, { rough: .3 })); k.fill(dog, { rough: .3 }); k.pen([[90, 112], [97, 108]], { w: 2, tone: 0 }); k.pen([[72, 126], [92, 127], [116, 126]], { tone: 1, dry: .2 });
    k.blot(146, 186, 3); rature(k, 'enfant_doigt');
  },

  // une cloche à la place du visage ; après, elle s'incline
  veilleur(k) {
    const bell = at(BELL, 86, 78, 1.06, -17), robe = blob([[70, 78], [54, 88], [46, 108], [48, 132], [42, 160], [34, 188], [32, 204], [140, 204], [138, 186], [128, 158], [124, 130], [128, 106], [120, 88], [104, 78]], 5);
    // la cloche d'abord : au premier trait, on sait qui c'est. La robe seule passait pour une jupe
    k.edge(bell, { w: 2, tone: 0, j: .5 }); const B = (p: Pt[]) => at(p, 86, 78, 1.06, -17); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 }); k.pen(B([[-27, -12], [0, -7], [27, -12]])); k.pen(B([[-21, -36], [0, -32], [21, -36]]));
    k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 1.9, { tone: 0, rag: .8 }); k.hatch(B([[-6, 0], [6, 2], [6, -48], [-2, -44]]), 66, 3.2, { rag: 2 }); k.pen(B([[-14, -44], [-18, -30], [-21, -16]]), { tone: 3, w: 2 });
    k.fill(B(oval(0, 3.6, 25, 2.6)), { rough: .2 }); k.pen(B([[0, 2], [1, 11]]), { w: 2.4, tone: 0, j: .2 });
    k.outside([bell], () => {
      k.edge(robe, { w: 1.6, tone: 0 }); k.pen([[72, 84], [66, 110], [68, 150], [58, 202]], { j: 1 }); k.pen([[84, 84], [86, 120], [80, 160], [84, 203]], { j: 1 }); k.pen([[100, 84], [106, 116], [102, 160], [112, 203]], { j: 1 });
      k.hatch([[104, 84], [122, 92], [124, 130], [136, 190], [138, 204], [112, 204], [103, 160], [107, 116]], 74, 2.4, { tone: 0, rag: 2 }); k.hatch([[68, 90], [82, 88], [84, 130], [78, 160], [64, 180], [68, 150]], 82, 4, { rag: 4 }); k.hatch([[34, 190], [60, 186], [84, 203], [32, 204]], 64, 2.6, { tone: 1, rag: 2 });
    });
    // ses bras descendent trop bas
    k.pen([[50, 96], [38, 124], [36, 150]], { w: 1.4, tone: 0 }); k.pen([[60, 104], [50, 128], [46, 150]], { w: 1.4, tone: 0 }); for (const [x, l] of [[36, 17], [39.5, 21], [43, 20], [46, 14]] as const) k.pen([[x, 149], [x - 1, 149 + l * .6], [x + 1, 149 + l]], { w: 1.5, tone: 0, j: .5 });
    k.pen([[126, 100], [138, 126], [139, 152]], { w: 1.4, tone: 0 }); for (const [x, l] of [[131, 14], [134.5, 20], [138, 21], [141, 15]] as const) k.pen([[x, 150], [x, 150 + l * .6], [x - 1, 150 + l]], { w: 1.5, tone: 0, j: .5 });
    // la lanterne, à ses pieds
    k.edge(rect(150, 192, 158, 203), { j: .4 }); k.pen([[151, 192], [154, 187], [157, 192]], { j: .2 }); k.pen([[154, 186], [157, 176], [151, 166], [156, 154], [152, 144]], { tone: 3, dry: .2 }); ground(k, 204, 10, 170); k.hatch([[30, 205], [142, 205], [150, 212], [20, 212]], 3, 2.4, { rag: 8 });
  },

  // mise pour trois
  table_trois(k) {
    const top: Pt[] = [[36, 92], [142, 90], [162, 130], [16, 133]];
    k.pen([[88, 8], [88, 34]], { j: .3 }); k.edge([[76, 48], [80, 35], [96, 35], [100, 48]], { w: 1.2 }); k.hatch([[88, 36], [96, 35], [100, 48], [88, 48]], 70, 2.2, { rag: .4 }); k.chalk([[78, 50], [98, 50], [128, 88], [50, 90]], .2, 5);
    // les deux grandes chaises
    for (const f of [1, -1]) { const X = (x: number) => 89 + f * x; const back: Pt[] = [[X(62), 60], [X(76), 57], [X(80), 104], [X(66), 106]]; k.outside([top], () => { k.edge(back, { w: 1.4 }); k.line(X(66), 72, X(78), 70); k.line(X(66), 84, X(79), 82); k.pen([[X(80), 104], [X(82), 150], [X(81), 172]], { w: 1.6, tone: 0 }); k.pen([[X(66), 134], [X(66), 160]], { w: 1.4 }); }); }
    // la petite, à barreaux
    k.pen([[72, 116], [71, 150], [70, 196]], { w: 1.8, tone: 0 }); k.pen([[106, 116], [107, 150], [108, 196]], { w: 1.8, tone: 0 }); for (let i = 0; i < 4; i++) k.pen([[72, 121 + i * 9], [106, 120.5 + i * 9]], { w: 1.5, tone: 0, j: .5 }); k.edge([[71, 158], [107, 158], [112, 168], [66, 168]], { w: 1.4, tone: 0 }); k.line(66, 168, 65, 200, { w: 1.5, tone: 0 }); k.line(112, 168, 113, 200, { w: 1.5, tone: 0 });
    const chair = rect(70, 116, 108, 158);
    k.outside([chair], () => { k.edge(top, { w: 1.6, tone: 0 }); k.pen([[16, 134], [16, 140], [162, 137], [162, 131]], { w: 1.2 }); k.hatch([[17, 134], [161, 131], [161, 137], [17, 140]], 80, 2.6, { rag: .4 }); for (const y of [101, 113, 123]) k.pen([[36 - (y - 92) * .5, y], [89, y - 1], [142 + (y - 92) * .5, y - 2]], { tone: 3, dry: .3 }); k.line(26, 140, 28, 188, { w: 2.2, tone: 0 }); k.line(152, 138, 150, 186, { w: 2.2, tone: 0 }); });
    const bowl = (x: number, y: number) => { k.edge(oval(x, y, 9, 3.2), { tone: 0 }); k.pen([[x - 9, y], [x - 6, y + 6], [x + 6, y + 6], [x + 9, y]], { tone: 0 }); k.hatch([[x, y + 1], [x + 8, y + 1], [x + 5, y + 6], [x, y + 6]], 60, 1.8, { rag: .2 }); };
    bowl(50, 105); bowl(128, 103); k.line(63, 102, 65, 112, { tone: 1 }); k.line(114, 100, 112, 110, { tone: 1 });
    // le troisième bol est retourné
    k.pen([[80, 111], [82, 104], [96, 104], [98, 111]], { tone: 0, w: 1.3 }); k.pen([[79, 111], [89, 113], [99, 111]], { tone: 0, w: 1.3 }); k.hatch([[89, 105], [96, 104], [98, 111], [89, 112]], 64, 1.7, { rag: 0, tone: 1 });
    k.hatch([[30, 190], [150, 186], [166, 202], [14, 204]], 4, 3, { rag: 12 }); k.spots(20, 20, 30, 20, 4, 2);
  },

  // il tousse ; elle recule d'un pas
  enfant_tousse(k) {
    const child = blob([[18, 200], [20, 176], [18, 158], [24, 142], [38, 132], [46, 126], [44, 118], [36, 112], [34, 100], [38, 88], [50, 82], [64, 84], [72, 92], [75, 102], [79, 107], [75, 110], [75, 116], [70, 122], [60, 124], [62, 132], [72, 142], [74, 160], [72, 182], [76, 200]], 4);
    k.edge(at(child, 1, -2), { tone: 3, j: 1.6, dry: .2 }); k.outside([soft([[62, 100], [66, 102], [70, 100], [66, 104]], 3)], () => k.fill(child, { rough: .6 })); k.fill(limb([[62, 150], [78, 144], [82, 128], [78, 117]], 12, 6), { rough: .5 }); for (const d of [0, 3, 6]) k.pen([[78, 116 + d], [74, 113 + d], [72, 116 + d]], { w: 1.8, tone: 0, j: .3 });
    for (let i = 0; i < 4; i++) k.pen([[42 + i * 6, 84 - (i % 2) * 3], [44 + i * 6, 79 - (i % 2) * 3], [48 + i * 6, 82]], { tone: 0, w: 1.3 });
    // la toux : des points noirs
    for (let i = 0; i < 46; i++) { const a = k.rand(-.42, .5), d = k.rand(8, 50) ; k.spots(82 + Math.cos(a) * d, 110 + Math.sin(a) * d, 1, 1, 1, d > 34 ? 2 : 0); }
    for (const r of [14, 21, 28]) k.pen(soft([[82 + r * .8, 104 - r * .5], [84 + r, 110], [82 + r * .8, 117 + r * .4]], 5), { tone: 3, dry: .2 });
    // elle
    const mother = blob([[176, 204], [122, 204], [128, 170], [136, 140], [140, 112], [146, 88], [150, 72], [146, 62], [143, 48], [148, 36], [160, 31], [172, 36], [176, 48]], 4); k.outside([oval(151, 49, 1.6, 2)], () => k.fill(mother, { rough: .7 }));
    k.fill(limb([[146, 96], [132, 84], [138, 64], [146, 58]], 11, 5), { rough: .4 }); k.fill(limb([[142, 128], [128, 140], [122, 154]], 10, 5), { rough: .4 }); for (const d of [-3, 0, 3]) k.line(122 + d * .4, 154, 118 + d, 163, { w: 1.6, tone: 0, j: .3 });
    ground(k, 202, 8, 172); rature(k, 'enfant_tousse');
  },

  // le noir est monté des ongles
  mains_noires(k) {
    const hand = (x: number, y: number, flip: boolean, r: number) => {
      const P = (p: Pt[]) => at(p, x, y, 1.12, r, flip), palm = P(blob([[-17, 2], [-18, -16], [-14, -30], [0, -33], [15, -30], [19, -18], [16, 4], [11, 22], [12, 44], [-12, 44], [-11, 22]], 5));
      const f = ([[[-13, -26], [-16, -44], [-18, -60]], [[-5, -29], [-6, -50], [-7, -70]], [[4, -29], [6, -50], [6, -67]], [[12, -26], [17, -42], [19, -55]], [[15, -10], [28, -20], [35, -33]]] as Pt[][]).map(p => limb(p, 9.4, 6.4)).map((p, i) => { const e = ([[-18, -60], [-7, -70], [6, -67], [19, -55], [35, -33]] as Pt[])[i]!; return P([...p.slice(0, p.length / 2), ...oval(e[0], e[1], 3.3, 3.6, 0, i === 4 ? 2.4 : 3.1, i === 4 ? 5.8 : 6.28).slice(2, -2), ...p.slice(p.length / 2)]); });
      f.forEach(p => k.outside([palm], () => k.edge(p, { w: 1.3, tone: 0, j: .4 }))); k.outside(f, () => k.edge(palm, { w: 1.3, tone: 0, j: .4 }));
      const tip = ([[-18, -60], [-7, -70], [6, -67], [19, -55], [35, -33]] as Pt[]);
      f.forEach((p, i) => { const t = tip[i]!, len = [24, 30, 27, 20, 17][i]!, zone = i === 4 ? P([[t[0] - 16, t[1] - 10], [t[0] + 8, t[1] - 10], [t[0] + 8, t[1] + 7], [t[0] - 7, t[1] + 15]]) : P(rect(t[0] - 9, t[1] - 9, t[0] + 9, t[1] + len - 8)); k.clip(zone, () => k.fill(p, { rough: .2 })); const mid = i === 4 ? P([[t[0] - 24, t[1] - 4], [t[0] - 10, t[1] - 10], [t[0], t[1] + 14], [t[0] - 16, t[1] + 24]]) : P(rect(t[0] - 9, t[1] + len - 10, t[0] + 9, t[1] + len + 8)); k.clip(mid, () => k.hatch(p, 50, 1.9, { tone: 0, rag: .4 })); });
      k.pen(P([[-12, -12], [0, -16], [12, -22]]), { tone: 2 }); k.pen(P([[-14, -3], [-2, -5], [9, -12]]), { tone: 2 }); k.pen(P([[12, -14], [4, -4], [2, 14]]), { tone: 2 });
      // les veines suivent
      k.pen(P([[-7, -36], [-8, -20], [-4, -2], [-5, 20], [-3, 42]]), { tone: 1, j: 1 }); k.pen(P([[6, -36], [5, -18], [-3, -2]]), { tone: 1, j: 1 }); k.pen(P([[14, -28], [9, -12], [-2, 6]]), { tone: 1, j: 1 }); k.pen(P([[-4, 22], [3, 34], [2, 43]]), { tone: 1, j: .8 });
      k.pen(P([[-14, 44], [-8, 47], [0, 45], [8, 48], [14, 44]]), { w: 1.4 }); k.pen(P([[-16, 48], [-15, 62], [-18, 74]]), { w: 1.3 }); k.pen(P([[16, 48], [17, 62], [20, 74]]), { w: 1.3 }); k.hatch(P([[2, 48], [16, 48], [19, 74], [3, 74]]), 76, 2.8, { rag: 2 });
    };
    hand(48, 118, false, -7); hand(130, 126, true, 6); k.spots(74, 40, 30, 120, 7, 1); k.blot(90, 186, 2.6);
  },

  // quand la cloche est passée sous la fenêtre
  lit_ombre(k) {
    const win: Pt[] = [[78, 22], [156, 20], [157, 92], [79, 94]]; k.chalk(win, .5); const bell = at(BELL, 116, 66, .5), body = blob([[106, 66], [97, 74], [92, 96], [142, 96], [136, 74], [126, 66]]);
    k.clip(win, () => { k.fill(bell, { rough: .3 }); k.fill(body, { rough: .4 }); }); k.edge(win, { w: 2.2, tone: 0 }); k.pen([[117, 21], [118, 93]], { w: 1.8, tone: 0 }); k.pen([[78, 56], [157, 55]], { w: 1.8, tone: 0 }); k.pen([[72, 97], [164, 95]], { w: 2, tone: 0 }); bricks(k, 14, 24, 4, 9, .34);
    // le lit d'enfant et la bosse sous la couverture
    const cover = blob([[28, 156], [38, 144], [52, 134], [68, 132], [84, 141], [104, 146], [132, 150], [140, 158], [140, 176], [28, 178]], 5);
    k.outside([cover], () => { k.edge([[16, 116], [26, 114], [28, 194], [18, 196]], { w: 1.5, tone: 0 }); k.pen([[16, 116], [20, 108], [27, 114]], { w: 1.4 }); k.edge([[140, 134], [149, 133], [150, 194], [141, 195]], { w: 1.5, tone: 0 }); }); k.edge(cover, { w: 1.5, tone: 0, j: 1 }); k.pen([[28, 184], [140, 182]], { w: 1.8, tone: 0 }); k.pen([[28, 180], [140, 178]], {});
    k.pen([[66, 134], [70, 150], [66, 176]], { tone: 1, j: 1 }); k.pen([[82, 143], [88, 158], [84, 177]], { tone: 1, j: 1 }); k.pen([[108, 147], [104, 162], [112, 177]], { tone: 1, j: 1 });
    k.hatch([[66, 134], [82, 144], [86, 177], [66, 177]], 64, 2.4, { rag: 1.5 }); k.hatch([[108, 150], [139, 156], [139, 176], [112, 177]], 64, 3.4, { rag: 3 });
    // elle est couchée sur lui, elle le cache avec tout son corps
    const back = [soft([[30, 170], [22, 146], [22, 122], [32, 104], [48, 97], [62, 101], [68, 112], [62, 126], [54, 134], [40, 150], [30, 170]], 5), oval(73, 116, 7.6, 9, .9), oval(66, 105, 4.4, 4)]; k.outside([[...cover], rect(14, 108, 28, 196)], () => back.forEach(m => k.fill(m, { rough: .6 }))); k.outside([rect(14, 108, 28, 196)], () => k.fill(oval(74, 118, 7.6, 9, .9), { rough: .4 }));
    for (const [p, x, y, f] of [[[[58, 112], [82, 128], [92, 146]], 92, 146, 1], [[[38, 122], [44, 142], [54, 154]], 54, 154, 1]] as const) { k.fill(limb(p as unknown as Pt[], 11, 6), { rough: .4 }); for (const d of [-3, 0, 3, 6]) k.pen([[x, y], [x + f * 3 + d, y + 6 - Math.abs(d) * .3], [x + f * 3 + d * 1.3, y + 10 - Math.abs(d) * .4]], { w: 1.7, tone: 0, j: .3 }); }
    k.hatch([[24, 196], [148, 194], [160, 206], [14, 208]], 3, 2.6, { rag: 10, tone: 1 });
  },

  // tout, dans le puits
  jouets_jetes(k) {
    // la margelle, elle penchée dessus
    const rim = oval(88, 74, 70, 17); k.edge(rim, { w: 1.7, tone: 0 }); k.edge(oval(88, 71, 78, 21), { w: 1.2 }); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283; k.line(88 + Math.cos(a) * 70, 74 + Math.sin(a) * 17, 88 + Math.cos(a) * 78, 71 + Math.sin(a) * 21, { tone: 1, j: .3 }); }
    const mother = [[[-4, 82], [2, 62], [8, 48], [20, 42], [32, 50], [34, 64], [28, 82]] as Pt[], limb([[18, 52], [30, 38], [44, 30]], 19, 15), oval(56, 23, 7, 8.4, .6), oval(49, 13, 4.4, 4), limb([[44, 30], [52, 26]], 6, 5), limb([[42, 30], [60, 38], [76, 42]], 8, 4), limb([[38, 36], [50, 52], [64, 60]], 8, 4)]; for (const m of mother) k.fill(m, { rough: .5 });
    for (const [x, y, a] of [[76, 42, 0], [64, 60, 10]] as const) for (const d of [-26, -4, 18, 40]) k.pen(at([[0, 0], [4, .6], [8, 0]], x, y, 1, a + d), { w: 1.5, tone: 0, j: .2 });
    k.pen([[18, 76], [20, 140], [30, 204]], { tone: 1 }); k.pen([[158, 76], [156, 140], [146, 204]], { tone: 1 });
    const stuff: Pt[][] = []; const keep = (p: Pt[]) => { stuff.push(p); return p; };
    // cerf-volant, balle, chaise, manteau, cheval de bois : ils tombent encore
    const kite = keep(at([[0, -20], [13, -2], [0, 22], [-13, -2]], 112, 104, 1, 34)); k.edge(kite, { w: 1.4, tone: 0 }); k.line(kite[0]![0], kite[0]![1], kite[2]![0], kite[2]![1]); k.line(kite[1]![0], kite[1]![1], kite[3]![0], kite[3]![1]); k.hatch([kite[0]!, kite[1]!, kite[2]!], 20, 2.6); k.pen([kite[2]!, [92, 116], [98, 106], [84, 100], [90, 90]], { tone: 1 }); for (const [x, y] of [[96, 112], [90, 102]] as const) { k.line(x - 3, y - 2, x + 3, y + 2, { tone: 0 }); k.line(x - 3, y + 2, x + 3, y - 2, { tone: 0 }); }
    const ball = keep(oval(52, 112, 9, 9)); k.edge(ball, { w: 1.4, tone: 0 }); k.pen([[44, 108], [52, 112], [61, 108]]); k.hatch(oval(55, 115, 5, 5), 40, 2, { tone: 1 });
    const C = (p: Pt[]) => at(p, 62, 156, 1, -38); keep(C(rect(-12, -28, 12, 24))); for (const x of [-10, 10]) k.pen(C([[x, -27], [x, 22]]), { w: 1.6, tone: 0, j: .4 }); for (const y of [-24, -16, -8]) k.line(...C([[-10, y]])[0]!, ...C([[10, y]])[0]!, { w: 1.4, tone: 0 }); k.edge(C([[-11, 2], [11, 2], [16, 9], [-6, 9]]), { w: 1.3, tone: 0 }); k.line(...C([[16, 9]])[0]!, ...C([[16, 26]])[0]!, { w: 1.4, tone: 0 }); k.line(...C([[-6, 9]])[0]!, ...C([[-6, 26]])[0]!, { w: 1.4, tone: 0 });
    const M = (p: Pt[]) => at(p, 121, 156, 1.12, 20), coat = keep(M([[-8, -15], [-5, -19], [5, -19], [8, -15], [21, 1], [15, 6], [9, -3], [13, 21], [4, 23], [-5, 21], [-13, 22], [-9, -3], [-15, 6], [-21, 1]])), hood = keep(M(oval(0, -21, 8, 7))); k.edge(coat, { w: 1.5, tone: 0 }); k.outside([coat], () => k.edge(hood, { w: 1.4, tone: 0 })); k.pen(M([[0, -18], [1, 0], [-1, 22]]), { tone: 0 }); for (const y of [-11, -3, 5, 13]) k.fill(M(oval(3.4, y, 1, 1)), { rough: 0 }); k.hatch(M([[1, -17], [7, -14], [9, -3], [13, 21], [1, 22]]), 58, 3, { rag: .6 }); k.hatch(M([[9, -8], [21, 1], [15, 6], [9, -2]]), 20, 2.4, { rag: .2 });
    k.outside(stuff, () => { k.hatch([[20, 116], [156, 116], [152, 150], [24, 150]], 88, 6, { rag: 14, keep: .7 }); k.hatch([[22, 142], [154, 142], [146, 206], [30, 206]], 88, 3.4, { rag: 12, tone: 1 }); k.hatch([[24, 166], [152, 166], [146, 206], [30, 206]], 60, 3, { rag: 6, tone: 0 }); k.fill(blob([[34, 192], [88, 186], [144, 192], [146, 208], [30, 208]]), { holes: .32, rough: 2 }); });
    for (const [x, y] of [[112, 78], [52, 96], [60, 122], [124, 128]] as const) k.line(x, y, x + k.rand(-1, 1), y - 9, { tone: 3 });
  },

  // elle est contre la porte
  mere_porte(k) {
    const door: Pt[] = [[36, 206], [36, 54], ...soft([[36, 54], [44, 30], [66, 17], [90, 13], [114, 17], [136, 30], [144, 54]], 5), [144, 206]];
    // de biais, tout son poids dans les bras : on ne sait pas encore si elle attend ou si elle retient
    const mother = [soft([[92, 122], [104, 132], [103, 150], [96, 172], [92, 207], [78, 207], [80, 186], [72, 207], [34, 207], [46, 186], [58, 160], [68, 134], [78, 122]], 4), limb([[86, 136], [94, 112], [106, 88]], 25, 23), limb([[106, 90], [110, 78]], 9, 8), oval(113, 70, 8.6, 10.4, .5), oval(102, 62, 5.4, 4.8)], arms = [limb([[98, 92], [80, 78], [79, 54]], 11, 6), limb([[114, 92], [132, 82], [130, 58]], 11, 6)], hands = [[79, 53], [130, 57]] as const;
    k.outside([...mother, ...arms], () => { for (const x of [54, 72, 90, 108, 126]) k.pen([[x, 24 + Math.abs(x - 90) * .4], [x + k.rand(-1, 1), 110], [x, 204]], { tone: 1, dry: .12 }); for (const y of [66, 168]) { k.edge([[38, y], [142, y - 1], [142, y + 7], [38, y + 8]], { w: 1.2 }); k.hatch([[38, y], [142, y], [142, y + 7], [38, y + 8]], 80, 3, { rag: .4 }); } k.hatch(rect(38, 60, 142, 204), 86, 7, { rag: 30, keep: .5 }); });
    k.edge(door, { w: 2, tone: 0 }); k.edge(at(door, -5.4, -5, 1.06), { tone: 1 }); for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; k.line(90 + Math.cos(a) * 58, 56 + Math.sin(a) * 46, 90 + Math.cos(a) * 66, 54 + Math.sin(a) * 54, { tone: 2 }); }
    for (const m of [...mother, ...arms]) k.fill(m, { rough: .5 }); hands.forEach(([x, y]) => { for (const d of [-6, -2, 2, 6]) k.pen([[x, y], [x + d * .8, y - 6], [x + d, y - 12 + Math.abs(d) * .5]], { w: 2, tone: 0, j: .3 }); });
    k.pen([[70, 140], [62, 168], [52, 200]], { tone: 3 }); k.pen([[84, 134], [84, 160], [80, 182]], { tone: 3 }); k.pen([[106, 66], [100, 74], [101, 84]], { tone: 0 }); k.pen([[90, 104], [96, 118]], { tone: 3 });
    k.chalk([[37, 206], [143, 206], [150, 211], [30, 211]], .75); ground(k, 212, 12, 168); bricks(k, 6, 70, 2, 14, .4); bricks(k, 152, 70, 1, 14, .5);
  },

  // en bas de la porte, à hauteur d'enfant : trois, trois, deux, un
  coups_porte(k) {
    for (const x of [16, 46, 78, 110, 142, 165]) k.pen([[x, 10], [x + k.rand(-1.4, 1.4), 90], [x, 178]], { w: 1.4, tone: 0, j: .9 }); for (const [x0, x1] of [[16, 46], [46, 78], [78, 110], [110, 142], [142, 165]] as const) for (let i = 0; i < 4; i++) { const x = k.rand(x0 + 4, x1 - 4); k.pen([[x, k.rand(12, 40)], [x + k.rand(-3, 3), k.rand(60, 110)], [x, k.rand(130, 174)]], { tone: 3, dry: .3, j: 1 }); }
    k.edge([[14, 24], [167, 22], [167, 38], [14, 40]], { w: 1.5, tone: 0 }); k.hatch([[14, 32], [167, 30], [167, 38], [14, 40]], 82, 2.6, { rag: 1 }); for (const x of [30, 62, 94, 126, 154]) { k.fill(oval(x, 31, 2.4, 2.4), { rough: .1 }); }
    // chaque coup : une marque, son tremblement ; ils faiblissent
    const knock = (x: number, y: number, f: number) => {
      for (let i = 0; i < 4; i++) k.fill(oval(x - 6 + i * 4, y - (i === 1 || i === 2 ? 2 : 0), 1.1 + f * .7, 1.3 + f * .8), { rough: 0, tone: f > .6 ? 0 : 1 });
      // le bois tremble de chaque côté
      for (const m of [0, 1, 2]) if (f > m * .3 + .2) for (const d of [-1, 1]) { const r = 3.4 + m * 1.5, X = x + d * (8.6 + m * 2.7); k.pen([[X, y - r], [X + d * 1.4, y - 1], [X, y + r - 1]], { tone: f > .7 && m < 2 ? 1 : 2, j: .3 }); }
    };
    for (const [x, y] of [[62, 74], [92, 70], [121, 76]] as const) knock(x, y, 1); for (const [x, y] of [[66, 103], [93, 100], [118, 105]] as const) knock(x, y, .82); for (const [x, y] of [[80, 129], [104, 131]] as const) knock(x, y, .64); knock(93, 153, .46);
    // le jour sous la porte, et deux petits pieds qui l'arrêtent
    k.pen([[12, 179], [90, 180], [168, 178]], { w: 2, tone: 0 }); const gap: Pt[] = [[12, 182], [168, 181], [168, 189], [12, 190]], feet = [rect(76, 180, 86, 191), rect(97, 180, 107, 191)]; k.outside(feet, () => k.chalk(gap, .95)); feet.forEach(f => k.fill(f, { rough: .5 }));
    k.outside(feet, () => k.chalk([[14, 191], [166, 190], [174, 210], [4, 210]], .3, 5)); k.fill([[76, 190], [86, 190], [84, 210], [70, 210]], { rough: .6, holes: .2 }); k.fill([[97, 190], [107, 190], [113, 210], [99, 210]], { rough: .6, holes: .2 }); rature(k, 'coups_porte');
  },

  // il était déjà là
  corbeau(k) {
    const body = blob([[38, 70], [46, 58], [60, 52], [74, 56], [84, 68], [98, 80], [116, 94], [132, 112], [150, 134], [164, 154], [158, 156], [144, 146], [138, 150], [126, 142], [120, 146], [104, 140], [86, 138], [72, 130], [62, 116], [58, 98], [52, 86], [44, 78]], 5), beak: Pt[] = [...soft([[42, 64], [30, 64], [18, 70], [13, 77]], 4), ...soft([[13, 77], [26, 76], [42, 78]], 4)];
    k.edge(at(body, 2, -2), { tone: 3, j: 1.6 }); k.outside([oval(56, 66, 3, 3)], () => k.fill(body, { rough: .7, holes: .13 })); k.fill(oval(56, 66, 1.5, 1.6), { rough: 0 }); k.fill(beak, { rough: .3 }); k.pen([[14, 74], [28, 72], [42, 71]], { tone: 3, j: .2 });
    for (let i = 0; i < 6; i++) k.pen([[74 + i * 12, 82 + i * 9], [84 + i * 12, 96 + i * 9], [98 + i * 11, 104 + i * 8.6]], { tone: 3, j: .4 }); for (let i = 0; i < 5; i++) k.pen([[60 + i * 5, 90 + i * 7], [66 + i * 6, 98 + i * 7], [74 + i * 6, 101 + i * 7]], { tone: 3, j: .4 });
    for (const x of [86, 104]) { k.pen([[x, 136], [x - 2, 152], [x + 1, 163]], { w: 2, tone: 0 }); for (const d of [-8, -2, 5]) k.pen([[x + 1, 163], [x + d, 167], [x + d - 1, 171]], { w: 1.6, tone: 0, j: .3 }); }
    // ce qu'il a au bec : un bout de ficelle, et quelque chose au bout
    k.pen([[17, 78], [14, 92], [20, 106], [17, 118]], { tone: 1, j: .8 }); k.pen([[20, 78], [26, 90], [21, 100], [18, 118]], { tone: 1, j: .8 }); k.edge(blob([[17, 118], [24, 122], [25, 132], [17, 137], [10, 132], [10, 122]]), { w: 1.3, tone: 0 }); k.hatch(blob([[18, 120], [24, 124], [24, 132], [18, 136]]), 50, 2, { rag: 0, tone: 1 });
    // la pierre où il se tient
    k.edge([[58, 170], [140, 169], [146, 178], [140, 204], [60, 205], [52, 180]], { w: 1.4 }); k.hatch([[96, 172], [140, 171], [145, 180], [139, 203], [100, 204]], 62, 3, { rag: 4, tone: 1 }); k.pen([[72, 172], [78, 186], [74, 204]], { tone: 2 }); k.pen([[52, 180], [96, 183], [146, 179]], { tone: 2, dry: .2 });
    k.pen([[132, 40], [138, 33], [144, 39], [150, 32], [157, 38]], { tone: 1 }); k.pen([[112, 26], [116, 22], [120, 26], [124, 21], [129, 25]], { tone: 2 });
  },

  // toutes tournées vers nous
  cite_soleil(k) {
    const sun = oval(90, 70, 46, 46); k.clip(rect(6, 6, 172, 72), () => { k.chalk(sun, .95); k.edge(sun, { tone: 4, j: .6 }); }); k.outside([sun], () => k.clip(rect(4, 4, 174, 72), () => { for (let i = 0; i < 44; i++) { const a = Math.PI + (i + .5) / 44 * Math.PI, r0 = k.rand(50, 56), r1 = k.rand(70, 104); k.line(90 + Math.cos(a) * r0, 70 + Math.sin(a) * r0, 90 + Math.cos(a) * r1, 70 + Math.sin(a) * r1, { tone: i % 2 ? 5 : 2, j: .4, dry: .25 }); } }));
    k.pen([[6, 73], [90, 72], [172, 73]], { w: 1.2 });
    // la cité en gradins, dessinée du plus proche au plus lointain : ce qui est devant cache le reste
    const tiny = (x: number, y: number, h: number) => { k.fill([[x - h * .13, y], [x - h * .2, y - h * .56], [x - h * .08, y - h * .74], [x + h * .08, y - h * .74], [x + h * .2, y - h * .56], [x + h * .13, y]], { rough: 0 }); k.fill(oval(x, y - h * .86, h * .12, h * .15), { rough: 0 }); };
    const front: Pt[][] = [], street = (y: number) => 10 + (y - 74) * .2;
    for (const [y, h, w, tone] of [[212, 46, 42, 0], [178, 34, 33, 0], [150, 27, 27, 1], [127, 21, 21, 1], [108, 17, 17, 2], [94, 13, 14, 2]] as const) for (const side of [-1, 1]) {
      let d = street(y); while (d < 92) {
        const bw = w * k.rand(.75, 1.2), a = 90 + side * d, b = 90 + side * (d + bw), x0 = Math.min(a, b), x1 = Math.max(a, b), t = y - h - k.rand(0, h * .4), kind = k.rand(), top: Pt[] = kind < .3 ? [[x0, t], [(x0 + x1) / 2, t - h * .32], [x1, t]] : kind < .55 ? soft([[x0, t], [x0 + bw * .2, t - h * .24], [(x0 + x1) / 2, t - h * .36], [x1 - bw * .2, t - h * .24], [x1, t]], 4) : [[x0, t], [x1, t]], house: Pt[] = [...top, [x1, y], [x0, y]];
        k.outside(front.slice(), () => {
          k.pen([[x0, y], ...top, [x1, y]], { straight: true, tone: tone as 0 | 1 | 2, w: tone === 0 ? 1.3 : 1, j: .5, taper: false }); if (kind >= .55) k.line(x0 - 1, t + 3, x1 + 1, t + 3, { tone: 2, j: .3 });
          const far = side < 0 ? [x0, x0 + bw * .3] : [x1 - bw * .3, x1]; k.hatch([[far[0]!, t + 3], [far[1]!, t + 3], [far[1]!, y], [far[0]!, y]], side < 0 ? 66 : 114, tone === 0 ? 3.4 : 2.6, { rag: .6, tone: 2 });
          const rows = tone === 0 ? 2 : 1, s = Math.max(6, h * (rows === 2 ? .38 : .5)), n = Math.max(1, Math.round(bw / (s * .56)));
          for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) if (k.rand() < .9) tiny(x0 + (i + .5) * bw / n + k.rand(-.8, .8), t + 4 + s + r * h * .46 + k.rand(-1, 1), s * k.rand(.72, 1));
        });
        front.push(house); d += bw + k.rand(-1, 1.5);
      }
    }
    k.outside(front, () => { k.chalk([[80, 74], [100, 74], [122, 212], [58, 212]], .3, 5); for (const y of [84, 97, 114, 136, 164, 198]) k.pen([[90 - street(y), y], [90, y + 1], [90 + street(y), y]], { tone: 3, dry: .3 }); });
  },

  // ce qu'il vient de vivre, dans l'ordre : une flamme, une chose, son ombre, et quelqu'un pour la regarder
  temoin(k) {
    const disc = oval(124, 70, 29, 29), ball = oval(112, 156, 8, 8), dog = at(DOG_SIT, 60, 126, .88, 0, true), eye = oval(53, 79, 1.3, 1.4);
    bricks(k, 20, 22, 8, 12, .3); ground(k, 127, 8, 172);
    // la lumière passe de chaque côté de la balle et s'ouvre jusqu'au mur
    k.outside([ball, disc], () => { k.chalk([[101, 190], [104, 157], [95, 72], [153, 70], [120, 156], [106, 190]], .16, 5); k.pen([[102, 184], [98, 128], [95, 76]], { tone: 3, dry: .42, j: .5 }); k.pen([[106, 184], [129, 128], [152, 76]], { tone: 3, dry: .42, j: .5 }); });
    k.fill(disc, { rough: .7 }); k.pen([[108, 60], [124, 66], [140, 60]], { tone: 3, dry: .5, j: .4 });
    k.edge(ball, { w: 1.4, tone: 0 }); k.pen([[105, 152], [112, 156], [119, 152]]); k.pen([[104, 158], [112, 161], [119, 158]]); k.hatch(oval(114, 151, 5, 4), 35, 2, { tone: 1 });
    // la lanterne, à même le sol
    k.edge(rect(97, 181, 111, 198), { w: 1.4, tone: 0 }); k.line(96, 199, 112, 199, { tone: 0, w: 1.6, j: .3 }); k.pen([[98, 181], [104, 173], [110, 181]], { tone: 0, w: 1.3 }); k.chalk(blob([[104, 195], [107, 190], [104, 183], [101, 190]]), 1); k.glow(104, 188, 24, .55);
    // lui, il ne la quitte pas des yeux : c'est de là que tout vient
    k.outside([eye], () => k.fill(dog, { rough: .5 })); k.pen([[69, 76], [80, 74], [91, 72]], { tone: 1, dry: .45, j: .3 }); k.pen([[24, 112], [18, 106], [24, 104]], { tone: 1 }); k.pen([[14, 118], [9, 110], [15, 106]], { tone: 2 });
    k.hatch([[14, 129], [66, 129], [56, 138], [6, 138]], 4, 2.8, { rag: 6, tone: 2 }); rature(k, 'temoin');
  },
  // deux portes, et personne ; rien ne brûle nulle part
  portes_eteintes(k) {
    const kid = PETIT(148, 172, 1.05), arm = limb([[151, 148], [160, 146], [168, 141]], 4, 3), doors = [[24, 60], [84, 120]] as const, all = [...kid, arm];
    // le soir entre les toits
    k.outside(all, () => { k.hatch([[2, 4], [176, 4], [176, 26], [118, 22], [116, 16], [66, 18], [64, 28], [2, 24]], 24, 2.6, { rag: 4, tone: 1 }); });
    k.pen([[4, 26], [64, 29], [66, 19], [116, 17], [119, 23], [175, 27]], { straight: true, w: 1.3, tone: 0, j: .5 }); k.pen([[72, 30], [73, 100], [72, 170]], { tone: 2, dry: .25 });
    doors.forEach(([x0, x1], i) => {
      // la lampe vient d'être soufflée derrière les volets : il n'en reste qu'un fil
      const w0 = x0 + 4, w1 = x1 - 4, m = (x0 + x1) / 2; k.edge(rect(w0, 48, w1, 78), { w: 1.4, tone: 0 }); k.line(m, 48, m, 78, { tone: 0, w: 1.4 }); for (let y = 52; y < 77; y += 3.4) { k.line(w0 + 3, y, m - 3, y + .4, { tone: 0, j: .3 }); k.line(m + 3, y, w1 - 3, y + .4, { tone: 0, j: .3 }); } k.pen([[w0 - 3, 80], [w1 + 3, 80]], { w: 1.6, tone: 0 });
      k.pen([[m + 5, 46], [m + 9, 40], [m + 3, 34], [m + 8, 27], [m + 5, 20]], { tone: 3, j: .8, dry: .2 });
      const door: Pt[] = i ? [[x0, 170], [x0, 118], ...soft([[x0, 118], [x0 + 6, 106], [m, 101], [x1 - 6, 106], [x1, 118]], 4), [x1, 170]] : [[x0, 170], [x0, 104], [x1, 104], [x1, 170]];
      k.edge(door, { w: 2, tone: 0 }); k.clip(door, () => { for (let x = x0 + 6; x < x1; x += 6.4) k.pen([[x, 100], [x + .6, 170]], { tone: 1, dry: .1, j: .4 }); k.hatch(rect(x0, 100, x1, 170), 84, 3.2, { rag: 14, tone: i ? 1 : 2, keep: .85 }); }); k.fill(oval(x1 - 6, 140, 1.8, 1.8)); k.edge(rect(x0 - 3, 170, x1 + 3, 175), {});
    });
    // il a frappé, trois fois, trop bas pour une grande personne
    for (const [x, y] of [[40, 142], [101, 143]] as const) for (const [r, a] of [[5, .5], [8, .4]] as const) { k.pen(Array.from({ length: 5 }, (_, i): Pt => { const u = -a + a * i / 2; return [x + Math.cos(u) * r, y + Math.sin(u) * r]; }), { tone: 1, j: .3 }); k.pen(Array.from({ length: 5 }, (_, i): Pt => { const u = 3.1416 - a + a * i / 2; return [x + Math.cos(u) * r, y + Math.sin(u) * r]; }), { tone: 1, j: .3 }); }
    k.outside(all, () => { bricks(k, 126, 40, 3, 15, .4); bricks(k, 4, 88, 1, 9, .5); k.hatch(rect(4, 84, 72, 100), 86, 4, { rag: 6, tone: 3, keep: .6 }); });
    for (const q of all) k.fill(q, { rough: .3 }); ground(k, 173, 6, 172); k.hatch([[10, 176], [168, 176], [150, 190], [2, 190]], 3, 3, { rag: 12 }); for (const x of [128, 112, 98, 79, 62]) k.pen([[x, 180], [x + 3, 181]], { tone: 1, j: .2 });
  },

  // il rentre, là-haut on l'attendait
  deux_lampes(k) {
    const loge: Pt[] = [[18, 48], [82, 46], [82, 112], [18, 113]], elle = [blob([[34, 113], [32, 96], [34, 82], [42, 74], [52, 75], [58, 86], [58, 100], [60, 113]], 4), oval(50, 68, 7, 8, .2), oval(43, 63, 4.6, 4.2), limb([[54, 82], [64, 76], [69, 64]], 7, 4)];
    k.outside([], () => k.chalk(loge, .56)); k.glow(70, 58, 15, .8);
    k.clip(loge, () => { for (const q of elle) k.fill(q, { rough: .4 }); }); k.edge(rect(66, 54, 74, 64), { w: 1.4, tone: 0 }); k.pen([[66, 54], [70, 49], [74, 54]], { tone: 0, w: 1.2, j: .2 });
    k.edge(loge, { w: 2.2, tone: 0 }); k.pen([[12, 45], [50, 36], [88, 43]], { straight: true, w: 1.6, tone: 0 }); k.hatch([[12, 45], [50, 36], [88, 43], [82, 46], [18, 48]], 70, 2.6, { rag: 1, tone: 1 }); k.edge([[14, 113], [86, 112], [84, 119], [17, 120]], { w: 1.4, tone: 0 }); k.hatch([[17, 120], [84, 119], [74, 130], [28, 131]], 82, 3, { rag: 1 });
    // les autres dorment déjà
    for (const [x, y] of [[104, 34], [130, 32], [156, 31], [104, 72], [130, 71], [156, 70], [24, 140], [52, 141]] as const) { k.edge(rect(x, y, x + 13, y + 20), { tone: 1, w: 1.2, j: .5 }); k.line(x + 6.5, y, x + 6.5, y + 20, { tone: 1, j: .3 }); k.hatch(rect(x, y, x + 13, y + 20), 2, 2.8, { rag: .4, tone: 2 }); }
    bricks(k, 92, 100, 4, 5, .34); bricks(k, 8, 14, 9, 2, .3); k.pen([[94, 16], [95, 90], [94, 150]], { tone: 2, dry: .3 });
    // en bas, la rame sur l'épaule, le bras levé
    const lui = [at(DEBOUT, 138, 190, .92, 0, true), oval(134, 139, 6.4, 7.4), [[126, 137], [142, 138], [139, 133], [137, 129], [131, 129], [129, 133]] as Pt[], limb([[132, 150], [122, 138], [118, 122]], 6, 4)];
    const rame = limb([[176, 118], [150, 143], [128, 163]], 2.4, 2.4), pale = blob([[176, 112], [172, 126], [160, 138], [156, 134], [164, 120]], 3);
    k.fill(rame, { rough: .1 }); k.fill(pale, { rough: .3 }); for (const q of lui) k.fill(q, { rough: .4 }); for (const d of [-2.4, 0, 2.4]) k.line(118 + d * .4, 122, 117 + d, 116, { tone: 0, w: 1.3, j: .2 });
    k.chalk([[30, 122], [78, 122], [150, 190], [96, 192]], .13, 5); ground(k, 191, 8, 172); k.hatch([[14, 193], [166, 193], [150, 206], [6, 206]], 3, 2.9, { rag: 12 });
  },

  // la lampe brûle encore, derrière
  rideau_tire(k) {
    const win: Pt[] = [[44, 26], [138, 24], [139, 126], [43, 128]], kid = PETIT(91, 200, .95), bras = limb([[95, 180], [103, 168], [104, 154]], 4, 3), all = [...kid, bras];
    k.outside([win, ...all], () => { k.hatch(rect(4, 4, 174, 200), 52, 3, { rag: 10, tone: 1 }); k.hatch(rect(4, 4, 174, 200), -48, 7, { rag: 16, tone: 2, keep: .7 }); });
    // elle, à travers l'étoffe ; ses doigts tiennent le bord
    const ombre = [blob([[62, 128], [62, 108], [68, 92], [80, 84], [92, 87], [98, 100], [100, 128]], 4), oval(84, 74, 10, 11.5, .2), oval(74, 66, 6, 5.6)];
    k.chalk(win, .5); k.clip(win, () => { for (const q of ombre) k.fill(q, { rough: 1.1, holes: .22 }); for (let i = 0; i < 10; i++) { const x = 48 + i * 8.4; k.pen([[x, 26], [x + k.rand(-2, 2), 74], [x + k.rand(-1, 3), 127]], { tone: i % 3 ? 1 : 0, j: .9, w: i % 3 ? 1 : 1.4 }); } k.hatch(rect(44, 26, 58, 128), 86, 2.2, { tone: 0, rag: 6 }); });
    k.edge(win, { w: 2.4, tone: 0 }); k.pen([[36, 22], [146, 19]], { w: 2.2, tone: 0 }); for (let i = 0; i < 9; i++) k.edge(oval(50 + i * 10.6, 22, 2, 2.2), { tone: 0, j: .2 }); k.edge([[36, 129], [146, 127], [148, 134], [34, 136]], { w: 1.6, tone: 0 });
    k.chalk([[131, 28], [137, 28], [138, 125], [130, 125]], 1); k.pen([[130, 27], [128, 70], [131, 126]], { w: 1.8, tone: 0, j: .8 }); for (const d of [0, 3, 6, 9]) k.pen([[122, 84 + d], [128, 83 + d], [133, 84.6 + d]], { w: 2, tone: 0, j: .2 });
    for (const q of all) k.fill(q, { rough: .3 }); for (const d of [-2, 0, 2]) k.line(104 + d * .4, 154, 104 + d, 149, { tone: 0, w: 1.2, j: .2 }); k.pen([[60, 201], [92, 202], [126, 201]], { w: 1.3, tone: 0, dry: .15 }); k.hatch(rect(56, 203, 128, 211), 3, 2.6, { rag: 8 });
  },

  // il cache le soleil avec sa main ; quelqu'un lui a gratté le visage
  geant_suie(k) {
    const X = 74, trou = oval(142, 82, 25, 27), corps = blob([[60, 54], [88, 54], [98, 66], [98, 104], [104, 138], [108, 158], [98, 152], [94, 164], [84, 156], [76, 166], [64, 158], [54, 165], [44, 154], [36, 160], [42, 134], [48, 104], [46, 68]], 3);
    const bras = limb([[90, 62], [112, 54], [132, 44], [148, 48]], 19, 12), pend = limb([[54, 64], [40, 86], [28, 112]], 15, 9), jambes = [limb([[62, 154], [61, 180]], 15, 14), limb([[86, 154], [87, 180]], 15, 14), blob([[50, 184], [54, 177], [70, 177], [71, 184]], 3), blob([[78, 184], [79, 177], [95, 177], [100, 184]], 3)], tete = blob([[X - 12, 44], [X - 13, 32], [X - 7, 23], [X, 21], [X + 7, 23], [X + 13, 32], [X + 12, 44], [X + 5, 54], [X - 5, 54]], 4), face = blob([[X - 7, 44], [X - 8, 34], [X, 29], [X + 8, 35], [X + 6, 45], [X, 50]], 4);
    const cornes = [-1, 1].map(s => limb([[X + s * 9, 26], [X + s * 22, 24], [X + s * 28, 14], [X + s * 24, 4]], 7, 2));
    const noir = [corps, bras, pend, tete, ...cornes, ...jambes], nous = [blob([[84, 212], [85, 200], [89, 194], [93, 194], [97, 200], [98, 212]], 3), oval(91, 191, 4, 4.4)];
    // le mur, ses vieilles fenêtres murées, le jour qui passe quand même
    k.outside([...noir, trou], () => { bricks(k, 10, 34, 10, 17, .22); for (const [x, y] of [[8, 64], [8, 126], [122, 128]] as const) { k.edge(rect(x, y, x + 20, y + 26), { tone: 2 }); k.hatch(rect(x, y, x + 20, y + 26), 2, 4, { rag: .4, tone: 2 }); } k.pen([[4, 48], [22, 30], [44, 26], [110, 24], [148, 20], [174, 40]], { straight: true, tone: 1, dry: .1, w: 1.2 }); });
    k.outside(noir, () => { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, l = i % 2 ? 9 : 15; k.line(142 + Math.cos(a) * 31, 82 + Math.sin(a) * 33, 142 + Math.cos(a) * (31 + l), 82 + Math.sin(a) * (33 + l), { tone: i % 2 ? 5 : 4, j: .4 }); } k.edge(trou, { w: 2, tone: 0 }); k.edge(oval(142, 82, 28.6, 30.6), { tone: 1 }); });
    k.clip(trou, () => { k.outside([oval(142, 72, 26, 30), ...noir], () => k.chalk(trou, .95)); k.outside(noir, () => { k.pen([[142, 54], [142, 110]], { tone: 1 }); k.pen([[128, 58], [122, 82], [128, 106]], { tone: 1 }); k.pen([[156, 58], [162, 82], [156, 106]], { tone: 1 }); k.pen([[117, 82], [167, 82]], { tone: 1 }); }); });
    // de la suie, à pleines mains
    k.outside([face], () => { for (const q of noir) k.fill(q, { rough: 1.4, holes: .1 }); }); for (const d of [-7, -3.4, 0, 3.4]) { k.pen([[150, 48 + d * .6], [157, 47 + d], [162, 49 + d * 1.3]], { w: 2.2, tone: 0, j: .3 }); k.pen([[28 + d * .7, 110], [25 + d, 119], [24 + d * 1.3, 126]], { w: 2, tone: 0, j: .3 }); }
    for (let i = 0; i < 13; i++) k.line(X - 8 + k.rand(0, 14), 30 + k.rand(0, 16), X - 4 + k.rand(0, 14), 34 + k.rand(0, 16), { tone: 3, j: .4, dry: .3 }); k.pen([[62, 55], [74, 58], [86, 55]], { w: 2.2, tone: 4 }); k.pen([[66, 57], [64, 66], [66, 73]], { w: 2, tone: 4 });
    for (const [x, y, s] of [[12, 104, 1], [116, 118, .8], [130, 146, 1], [20, 150, .7], [160, 128, .8], [112, 30, .8], [30, 44, .7]] as const) { k.outside(noir, () => { k.fill(oval(x, y, 3.4 * s, 3.8 * s), { rough: .5, holes: .2, tone: 1 }); for (const d of [-3.4, -1.2, 1.1, 3.2]) k.line(x + d * s * .8, y - 3 * s, x + d * s * 1.3, y - 8 * s, { tone: 1, w: 1.3, j: .2 }); k.line(x + 3 * s, y, x + 7 * s, y - 3 * s, { tone: 1, w: 1.3, j: .2 }); }); }
    ground(k, 185, 4, 172); k.outside(nous, () => { k.hatch([[6, 187], [172, 187], [164, 204], [12, 204]], 3, 3.2, { rag: 10 }); }); for (const q of nous) k.fill(q, { rough: .2 });
  },

  // on lui met la nuit sur la tête, tout doucement
  voeu(k) {
    const tete = blob([[74, 106], [73, 92], [79, 82], [89, 79], [99, 82], [105, 92], [104, 106], [98, 116], [89, 120], [80, 116]], 4), torse = blob([[80, 122], [98, 122], [110, 128], [115, 146], [118, 170], [116, 184], [62, 184], [60, 170], [63, 146], [68, 128]], 4), B = (q: Pt[]) => at(q, 89, 76, .82), bell = B(BELL);
    const mains = [limb([[10, 4], [28, 24], [50, 38]], 22, 13), limb([[168, 6], [148, 26], [128, 40]], 22, 13), blob([[46, 32], [56, 34], [62, 44], [62, 56], [56, 60], [50, 50], [44, 44]], 4), blob([[132, 34], [122, 36], [116, 46], [116, 58], [122, 62], [128, 52], [134, 46]], 4)];
    // plus rien au mur derrière lui
    k.outside([bell, tete, torse, ...mains], () => { k.hatch(rect(6, 20, 172, 184), 40, 5.6, { rag: 16, tone: 3, keep: .7 }); });
    k.outside([bell], () => { k.edge(tete, { w: 1.5, tone: 0 }); for (const x of [81, 95]) { k.fill(oval(x, 101, 1.6, 2.1), { rough: .1 }); k.pen([[x - 3, 97.6], [x, 96.8], [x + 3, 97.6]], { tone: 1, j: .2 }); } k.pen([[84, 111], [89, 111.6], [94, 111]], { tone: 0, j: .2 }); k.pen([[89, 103], [87.4, 107], [90, 107.4]], { tone: 1, j: .2 }); for (const x of [77, 82, 88, 94, 100]) k.pen([[x, 80], [x + k.rand(-1, 3), 86], [x + k.rand(0, 4), 91]], { tone: 0, w: 1.3 }); });
    // une chemise trop grande, les bras le long du corps
    k.edge(torse, { w: 1.5, tone: 0 }); k.pen([[83, 121], [89, 128], [95, 121]], { tone: 0 }); k.pen([[89, 128], [89, 184]], { tone: 1, j: .4 }); for (const y of [138, 152, 166]) k.fill(oval(91.6, y, 1.1, 1.1)); k.pen([[72, 142], [70, 160], [73, 178]], {}); k.pen([[106, 142], [108, 160], [105, 178]], {}); k.hatch([[106, 130], [114, 146], [117, 182], [104, 182]], 76, 2.6, { rag: 1.5 }); for (const [x, f] of [[62, -1], [116, 1]] as const) { k.edge(oval(x + f, 188, 4.4, 5.6), { tone: 0 }); k.line(x, 190, x, 194, { tone: 0, j: .2 }); }
    for (const x of [78, 100]) { k.edge(rect(x - 6, 184, x + 6, 203), { w: 1.3, tone: 0, j: .4 }); k.fill(blob([[x - 8, 206], [x - 7, 200], [x + 7, 200], [x + 8, 206]], 3)); }
    // la cloche descend encore un peu
    k.edge(bell, { w: 1.9, tone: 0 }); k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 1.9, { tone: 0, rag: .8 }); k.hatch(B([[-6, 0], [6, 2], [6, -48], [-2, -44]]), 66, 3.4, { rag: 2 }); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 }); k.pen(B([[-21, -36], [0, -32], [21, -36]]));
    for (const m of mains) k.fill(m, { rough: .4 }); for (const [x, f] of [[59, 1], [119, -1]] as const) for (const d of [0, 4, 8, 12]) k.pen([[x, 40 + d], [x + f * 7, 41 + d], [x + f * 12, 45 + d * 1.02]], { w: 2.6, tone: 0, j: .3 });
    // à côté, la lampe, coiffée elle aussi
    k.edge(at(BELL, 148, 182, .4), { w: 1.4, tone: 0 }); k.hatch(at(BELL, 148, 182, .4), 62, 2, { tone: 0, rag: .3 }); k.edge(rect(141, 184, 155, 202), { w: 1.4, tone: 0, j: .4 }); k.line(138, 204, 158, 204, { w: 1.8, tone: 0, j: .3 }); k.line(146, 186, 146, 201, { tone: 0, j: .2 }); k.line(150, 186, 150, 201, { tone: 0, j: .2 }); k.pen([[160, 180], [165, 172], [161, 164], [166, 155], [162, 146]], { tone: 3, dry: .2, j: .7 }); ground(k, 206, 8, 172); k.hatch([[56, 207], [160, 207], [168, 212], [48, 212]], 3, 2.4, { rag: 8 });
  },

  // chacun son geste, une fois ; après, on baisse la tête
  veillee(k) {
    const Y = 128, tas = [blob([[82, 160], [84, 152], [92, 149], [102, 151], [106, 160]], 4), blob([[89, 151], [92, 144], [100, 146], [101, 152]], 3)], G = (x: number, h: number, flip = false, l = 1): Pt[] => at(DEBOUT.map(([u, v]): Pt => [u * l, v]), x, Y, h / 60, 0, flip), tete = (x: number, y: number, r: number, f = 1) => oval(x, y, r * .92, r, f * .35);
    // le mur ne s'éclaire que d'en bas
    k.chalk([[4, 60], [174, 58], [174, 128], [4, 128]], .2, 5); k.chalk([[58, 78], [158, 76], [150, 128], [70, 128]], .22, 5);
    k.hatch([[2, 6], [176, 6], [176, 48], [120, 40], [60, 42], [2, 50]], 12, 3.4, { rag: 12, tone: 1 }); k.hatch([[2, 6], [176, 6], [176, 28], [2, 30]], -30, 5, { rag: 10, tone: 2 });
    // un gros homme et sa petite cloche
    k.fill(G(15, 61, false, 1.5), { rough: .4 }); k.fill(tete(24, 77, 7)); k.fill(limb([[20, 90], [30, 97], [35, 102]], 6, 4), { rough: .2 }); k.fill(at(BELL, 36, 112, .14), { rough: .1 });
    // une moustache, une planche
    k.fill(G(46, 62, false, .95), { rough: .4 }); k.fill(tete(54, 76, 6.4)); k.pen([[57, 81], [61, 82], [62, 86]], { w: 2, tone: 0, j: .2 }); k.fill([[59, 99], [63, 98], [65, 128], [61, 128]], { rough: .3 }); k.fill(limb([[49, 90], [60, 100]], 5, 4), { rough: .2 });
    // un fichu
    k.fill(G(74, 57), { rough: .4 }); k.fill(blob([[73, 86], [71, 77], [76, 71], [84, 73], [87, 81], [82, 88]], 3)); k.fill([[72, 80], [65, 88], [74, 86]], { rough: .2 });
    // et lui, qui n'est plus que son ombre : le dos rond, le bonnet, la canne
    k.fill(blob([[89, 128], [88, 113], [88, 102], [92, 93], [100, 91], [105, 96], [104, 108], [104, 128]], 4), { rough: .5, holes: .16 }); k.fill(tete(106, 90, 5.6), { holes: .12 }); k.fill(blob([[99, 88], [101, 82], [108, 82], [112, 87]], 3), { holes: .1 }); k.pen([[104, 103], [111, 108], [112, 128]], { w: 1.8, tone: 0, j: .2 }); k.pen([[108, 107], [112, 106], [113, 109]], { w: 1.6, tone: 0, j: .2 });
    // celui qui éteint, une tête de plus que les autres ; un chapeau
    k.fill(blob([[137, 128], [138, 104], [138, 84], [142, 72], [149, 70], [154, 78], [155, 102], [156, 128]], 4), { rough: .5 }); k.fill(at(BELL, 139, 74, .36, -20), { rough: .2 }); k.fill(G(168, 58, true, .85), { rough: .4 }); k.fill(tete(162, 81, 5.8, -1)); k.fill([[153, 80], [170, 75], [168, 73], [165, 73], [163, 67], [157, 69], [158, 75], [152, 78]], { rough: .2 });
    k.pen([[4, 129], [90, 130], [174, 128]], { w: 1.3, tone: 0, j: .8 });
    // le tas : un tablier roulé, des gants, des sabots
    for (const q of tas) k.edge(q, { w: 1.4, tone: 0 }); k.hatch(tas[0]!, 28, 2.6, { rag: 1, tone: 1 }); k.pen([[85, 156], [93, 153], [103, 156]], { tone: 0 }); k.pen([[91, 150], [95, 147], [99, 149]], { tone: 0 }); k.edge(blob([[108, 161], [110, 155], [116, 156], [121, 161]], 3), { w: 1.4, tone: 0 }); k.edge(blob([[78, 162], [74, 157], [67, 158], [64, 163]], 3), { w: 1.4, tone: 0 }); k.hatch(oval(115, 159, 5, 2.4), 80, 2, { rag: .2 });
    // la lampe, posée plus près de nous
    k.edge(rect(117, 181, 130, 197), { w: 1.5, tone: 0 }); k.pen([[117, 181], [123.5, 173], [130, 181]], { w: 1.4, tone: 0 }); k.line(115, 198, 132, 198, { w: 1.6, tone: 0, j: .3 }); k.chalk(blob([[123.5, 194], [126.6, 189], [123.5, 182], [120.4, 189]]), 1); k.glow(123, 187, 27, .5); k.outside([...tas, rect(115, 172, 132, 199)], () => { k.hatch([[10, 134], [170, 134], [174, 206], [4, 206]], 2, 6.4, { rag: 22, tone: 2, keep: .75 }); k.hatch([[88, 163], [114, 164], [84, 170], [66, 168]], 3, 2.2, { rag: 4, tone: 1 }); });
  },

  // quelqu'un de très grand a remonté la couverture
  borde(k) {
    const drap = blob([[14, 172], [18, 158], [34, 152], [60, 153], [86, 158], [108, 160], [116, 170], [114, 186], [16, 188]], 4), capuche = blob([[19, 158], [17, 145], [23, 135], [33, 132], [43, 137], [47, 149], [42, 160], [28, 162]], 4), bell = at(BELL, 88, 92, 1, -30), B = (q: Pt[]) => at(q, 88, 92, 1, -30);
    const dos = blob([[104, 74], [122, 62], [144, 62], [162, 78], [170, 108], [172, 150], [175, 206], [112, 206], [120, 178], [122, 150], [116, 122], [104, 98]], 5), bras = limb([[136, 84], [116, 118], [94, 138], [77, 150]], 21, 8);
    k.outside([dos, bell, bras, drap, capuche], () => { k.hatch(rect(4, 6, 174, 196), 78, 5, { rag: 20, tone: 2, keep: .62 }); k.hatch(rect(4, 6, 174, 70), 20, 4.4, { rag: 18, tone: 2, keep: .8 }); });
    // le lit, si petit
    k.outside([drap, capuche, dos], () => { k.edge([[8, 128], [14, 127], [15, 204], [9, 205]], { w: 1.6, tone: 0 }); k.edge([[116, 158], [122, 158], [123, 203], [117, 204]], { w: 1.6, tone: 0 }); k.pen([[14, 192], [117, 190]], { w: 1.8, tone: 0 }); k.pen([[14, 196], [117, 194]], {}); }); k.outside([drap], () => { k.edge(blob([[14, 160], [16, 148], [30, 146], [50, 149], [54, 158]], 3), { tone: 1 }); k.outside([oval(29, 147, 1.5, 1.9), oval(38, 147, 1.5, 1.9)], () => k.fill(capuche, { rough: .4 })); });
    k.edge(drap, { w: 1.6, tone: 0, j: .9 }); k.pen([[16, 161], [32, 157], [50, 160]], { w: 1.4, tone: 0 }); k.outside([bras], () => { k.hatch([[52, 158], [86, 160], [108, 163], [112, 184], [60, 186]], 66, 3.2, { rag: 3 }); k.pen([[58, 158], [62, 170], [56, 186]], { tone: 1 }); k.pen([[92, 162], [88, 174], [94, 186]], { tone: 1 }); });
    // il se penche ; sa main fait le tour du lit
    k.outside([bell, bras], () => { k.edge(dos, { w: 1.9, tone: 0 }); k.hatch([[142, 64], [162, 80], [172, 150], [174, 205], [146, 205], [150, 150], [146, 104]], 80, 2.3, { tone: 0, rag: 2 }); k.pen([[128, 76], [134, 120], [128, 160], [130, 205]], { j: 1 }); k.pen([[142, 72], [148, 120], [142, 164], [148, 205]], { j: 1 }); k.hatch([[112, 206], [120, 178], [150, 180], [150, 206]], 70, 3, { rag: 3, tone: 1 }); });
    const n = bras.length / 2; k.outside([bell], () => { k.pen(bras.slice(3, n), { w: 1.8, tone: 0, straight: true, taper: false }); k.pen(bras.slice(n, -3), { w: 1.8, tone: 0, straight: true, taper: false }); k.hatch(bras.slice(4, -4), 78, 2.6, { rag: .8, tone: 1 }); }); for (const [d, l] of [[-7, 16], [-2, 21], [3, 22], [8, 17]] as const) k.pen([[76 + d * .3, 150 + d * .3], [70 + d - l * .3, 155 + d * .2], [66 + d - l * .5, 160 + d * .35]], { w: 2, tone: 0, j: .3 });
    k.edge(bell, { w: 2, tone: 0, j: .5 }); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 }); k.pen(B([[-27, -12], [0, -7], [27, -12]])); k.pen(B([[-21, -36], [0, -32], [21, -36]])); k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 1.9, { tone: 0, rag: .8 }); k.hatch(B([[-6, 0], [6, 2], [6, -48], [-2, -44]]), 66, 3.2, { rag: 2 }); k.fill(B(oval(0, 3.6, 25, 2.6)), { rough: .2 });
    ground(k, 206, 4, 174); k.hatch([[20, 206], [110, 206], [116, 212], [12, 212]], 3, 2.4, { rag: 8, tone: 1 });
  },

  // il s'est mis le bras sur les yeux ; en face, personne n'est assis
  chaise_vide(k) {
    const lui = [oval(38, 104, 8, 7.4, -.3), limb([[45, 107], [64, 112], [92, 112]], 13, 11), limb([[88, 112], [104, 104], [118, 114]], 9, 6), limb([[88, 114], [110, 116], [132, 117]], 8, 5), limb([[128, 117], [134, 109]], 5, 4)], bras = limb([[56, 108], [52, 94], [38, 97], [29, 101]], 6.4, 4.4), lit: Pt[] = [[20, 118], [140, 118], [141, 125], [19, 126]];
    // son mur, trop clair depuis trop longtemps
    k.chalk([[10, 58], [160, 52], [158, 118], [12, 118]], .3, 5); k.chalk([[40, 78], [150, 72], [146, 117], [34, 117]], .22, 4); k.outside([...lui, bras], () => { bricks(k, 12, 40, 9, 9, .26); });
    k.hatch([[2, 4], [176, 4], [176, 44], [120, 36], [60, 38], [2, 48]], 14, 3.2, { rag: 12, tone: 1 }); k.hatch([[2, 4], [176, 4], [176, 24], [2, 26]], -32, 5, { rag: 10, tone: 2 });
    for (const q of [...lui, bras]) k.fill(q, { rough: .5 }); k.fill(lit, { rough: .5 }); for (const x of [30, 128]) k.fill(rect(x - 2, 124, x + 2, 136), { rough: .3 }); k.pen([[6, 137], [80, 138], [172, 136]], { w: 1.3, tone: 0, dry: .1 });
    // la dernière qui brûle, entre eux deux
    k.edge(rect(66, 172, 77, 187), { w: 1.4, tone: 0 }); k.pen([[66, 172], [71.5, 165], [77, 172]], { w: 1.3, tone: 0 }); k.line(64, 188, 79, 188, { w: 1.6, tone: 0, j: .3 }); k.chalk(blob([[71.5, 185], [74.4, 180], [71.5, 173], [68.6, 180]]), 1); k.glow(71, 178, 25, .55);
    // la chaise, et son châle sur le dossier
    const chale = blob([[122, 140], [130, 136], [146, 135], [155, 139], [158, 152], [154, 164], [150, 176], [145, 166], [139, 172], [133, 164], [127, 170], [122, 156]], 4);
    k.outside([chale], () => { k.pen([[124, 134], [125, 172], [123, 206]], { w: 2, tone: 0 }); k.pen([[153, 133], [153, 172], [156, 206]], { w: 2, tone: 0 }); for (const y of [142, 152, 162]) k.pen([[125, y], [153, y - 1]], { w: 1.5, tone: 0 }); });
    k.edge([[123, 176], [153, 175], [146, 186], [108, 187]], { w: 1.7, tone: 0 }); k.hatch([[123, 176], [153, 175], [146, 186], [108, 187]], 12, 2.6, { rag: 1 }); k.pen([[109, 187], [108, 211]], { w: 2, tone: 0 }); k.pen([[145, 187], [146, 211]], { w: 2, tone: 0 }); k.pen([[109, 199], [146, 198]], { w: 1.3, tone: 0 });
    k.edge(chale, { w: 1.6, tone: 0 }); k.clip(chale, () => { k.hatch(chale, 58, 3.4, { rag: .4, tone: 1 }); k.hatch(chale, -52, 3.4, { rag: .4, tone: 1 }); }); for (const [x, y] of [[150, 176], [139, 172], [127, 170]] as const) for (const d of [-2, 0, 2]) k.line(x + d, y - 1, x + d * 1.5, y + 6, { tone: 0, j: .3 });
    k.outside([rect(64, 164, 80, 190), chale], () => { k.hatch([[8, 142], [168, 142], [172, 210], [6, 210]], 2, 7, { rag: 24, tone: 2, keep: .6 }); }); k.hatch([[106, 206], [160, 206], [170, 213], [112, 213]], 3, 2.4, { rag: 6, tone: 1 });
  },

  // elle est à la bonne taille
  petite_cloche(k) {
    const eau = blob([[20, 128], [34, 104], [66, 94], [104, 92], [140, 100], [160, 120], [158, 146], [138, 166], [98, 176], [56, 172], [28, 154]], 5), B = (q: Pt[]) => at(q, 89, 111, .92, 172), bell = B(BELL);
    // les dalles, jusqu'au bord ; et au bord, rien
    k.outside([eau], () => { for (const [y, a] of [[22, 9], [44, 6], [72, 4], [186, -3], [206, -5]] as const) k.pen([[4, y + a], [90, y], [174, y - a]], { tone: 1, dry: .12 }); for (const [x0, y0, x1, y1] of [[46, 24, 38, 48], [112, 22, 116, 44], [160, 18, 170, 40], [18, 50, 6, 78], [78, 46, 76, 72], [138, 42, 150, 70], [40, 78, 28, 104], [116, 72, 120, 92], [30, 166, 20, 188], [84, 178, 82, 187], [142, 168, 154, 184], [58, 188, 50, 208], [118, 187, 124, 206]] as const) k.line(x0, y0, x1, y1, { tone: 1, j: .6 }); k.hatch(rect(4, 6, 174, 40), 28, 4.6, { rag: 16, tone: 2, keep: .7 }); });
    k.outside([bell, B(oval(0, -62, 5, 5))], () => { k.hatch(eau, 2, 2.2, { rag: 3, tone: 1 }); k.hatch([[96, 94], [142, 100], [160, 122], [158, 146], [138, 166], [110, 174], [128, 140], [122, 110]], 4, 2.4, { rag: 5, tone: 0 }); }); k.edge(eau, { w: 2, tone: 0, j: 1 }); k.edge(at(eau, -1.8, -1.6, 1.02), { tone: 2, j: .8 });
    // dans l'eau, la cloche, la tête en bas ; et sous elle, personne
    k.edge(B(oval(0, -62, 5, 5)), { w: 1.8, tone: 0, j: .4 }); k.fill(B([[-7, -55], [7, -55], [8, -51], [-8, -51]]), { rough: .3 });
    k.edge(bell, { w: 1.9, tone: 0, j: .9 }); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 }); k.pen(B([[-27, -12], [0, -7], [27, -12]])); k.pen(B([[-21, -36], [0, -32], [21, -36]])); k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 2.1, { tone: 0, rag: 1 }); k.fill(B(oval(0, 3.6, 25, 2.6)), { rough: .3 });
    for (const [r, y] of [[44, 122], [52, 134], [40, 150], [26, 166]] as const) { k.pen([[90 - r, y], [90 - r * .7, y + 1.4], [90 - r * .52, y]], { tone: 3 }); k.pen([[90 + r * .52, y], [90 + r * .7, y + 1.4], [90 + r, y]], { tone: 3 }); } k.blot(34, 196, 1.8);
  },

  // la nuit monte, à la force des bras ; et lui passe dessous, le chapeau levé
  coulisses_toile(k) {
    const homme = [blob([[140, 176], [138, 158], [131, 144], [126, 130], [130, 121], [140, 119], [150, 126], [155, 142], [156, 160], [158, 176]], 4), oval(126, 113, 6.6, 7.2, -.3), blob([[119, 110], [121, 104], [130, 103], [134, 109], [129, 109]], 3), limb([[134, 128], [122, 137], [108, 141]], 7, 4.4), limb([[138, 134], [126, 146], [112, 152]], 7, 4.4), blob([[140, 176], [136, 181], [147, 181], [147, 175]], 3), blob([[153, 176], [150, 181], [163, 181], [160, 175]], 3)];
    const toile: Pt[] = [[8, 30], [112, 26], [113, 108], [8, 112]], lui = HOMME(56, 186, [limb([[-6, -44], [-14, -49], [-16, -58]], 6, 3.6), limb([[6, -44], [12.4, -36], [11.6, -28]], 6, 3.6)], [-18, -60, -14], .88), canne: Pt[] = [[66.4, 161], [70, 185]];
    // les cintres, les cordes
    k.pen([[4, 14], [174, 10]], { w: 2, tone: 0 }); k.pen([[4, 19], [174, 15]], {}); for (const x of [22, 60, 98]) { k.edge(oval(x, 17, 3.4, 3.4), { w: 1.3, tone: 0, j: .2 }); k.pen([[x, 21], [x + .6, 29]], { w: 1.3, tone: 0, j: .3 }); } k.edge(oval(158, 15, 5, 5), { w: 1.5, tone: 0, j: .3 }); k.pen([[62, 14], [110, 11], [155, 10.6]], { tone: 1 }); k.outside(homme, () => { k.pen([[161, 19], [128, 92], [111, 134]], { w: 1.4, tone: 0, j: .3 }); });
    // la grande toile : un soir sans rien dessus, encore lourd du bas
    k.hatch(toile, 78, 3, { rag: 1, tone: 1 }); k.hatch([[8, 30], [112, 26], [112, 66], [8, 70]], 14, 3.6, { rag: 2, tone: 1 }); k.edge(toile, { w: 1.8, tone: 0, j: .8 }); k.pen([[6, 113], [60, 111.6], [115, 109]], { w: 3, tone: 0, j: .4 }); for (const x of [28, 52, 80, 98]) k.pen([[x, 34], [x + 2, 72], [x, 107]], { tone: 2, dry: .2 });
    // le jour de la scène passe dessous
    k.outside([...lui, ...homme], () => { k.chalk([[8, 116], [114, 112], [150, 186], [2, 190]], .3, 5); k.chalk([[8, 116], [114, 112], [118, 130], [6, 134]], .6); });
    // le treuil
    k.outside(homme, () => { k.edge(oval(105, 146, 13, 14), { w: 1.8, tone: 0 }); k.edge(oval(105, 146, 4, 4.4), { w: 1.4, tone: 0 }); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3; k.line(105 + Math.cos(a) * 5, 146 + Math.sin(a) * 5, 105 + Math.cos(a) * 12, 146 + Math.sin(a) * 13, { w: 1.3, tone: 0, j: .2 }); } k.pen([[96, 158], [90, 184]], { w: 2, tone: 0 }); k.pen([[114, 158], [119, 184]], { w: 2, tone: 0 }); k.pen([[86, 184], [124, 184]], { w: 1.6, tone: 0 }); });
    for (const q of [...homme, ...lui]) k.fill(q, { rough: .4 }); k.pen(canne, { w: 1.8, tone: 0, j: .2 }); ground(k, 186, 4, 174); k.hatch([[60, 188], [172, 188], [164, 204], [40, 204]], 3, 3, { rag: 12 }); k.outside(homme, () => bricks(k, 122, 34, 3, 16, .3));
  },

  // on lui a dit d'attendre là. La lumière s'en va, et lui ne bouge pas
  coulisses_attente(k) {
    const X = 104, Y = 187, Z = 1.42, corps = PANTIN.corps.map(q => at(q, X, Y, Z)), pied = PANTIN.pied.map(q => at(q, X, Y, Z)), petit = CHAPEAU(X, Y - 50.2 * Z, .5 * Z), noir = [...corps, ...pied, ...petit];
    // son ombre sur les lattes, plus grande que lui : la lampe est basse
    const O = (q: Pt[][]) => q.map(p => p.map(([u, v]): Pt => [X + 38 + (u - X) * 1.12 + (Y - v) * .06, 165 - (Y - v - 24) * 1.22])), ombre = O([...corps, ...petit]);
    // le mur : deux marques pâles, un grand chapeau, un tout petit à hauteur d'enfant
    const grand = CHAPEAU(56, 62, 1.25), menu = CHAPEAU(90, 84, .62), marques = [...grand, ...menu], devant = [...noir, ...ombre, ...marques];
    for (let i = 0; i < 15; i++) { const x = 8 + i * 11.6; k.outside(devant, () => { k.pen([[x, 26], [x + .8, 90], [x - .4, 160]], { tone: 1, j: .5, dry: .08 }); k.pen([[x + 5, 28], [x + 5.6, 90], [x + 5, 158]], { tone: 2, j: .5, dry: .2 }); if (i > 4) k.hatch(rect(x + .6, 28, x + 11, 158), 88, 2.6, { tone: 2, rag: 12, keep: .4 + i * .035 }); }); }
    k.pen([[4, 25], [174, 22]], { w: 1.8, tone: 0 }); k.outside(devant, () => { k.pen([[4, 160], [174, 159]], { w: 1.4, tone: 0 }); }); for (const m of [grand, menu]) for (const q of m) k.outside(m.filter(o => o !== q), () => k.edge(q, { tone: 3, j: .3, dry: .25 })); for (const q of marques) k.chalk(q, .55, 5);
    // la lampe s'en va par la gauche, à hauteur de main ; personne ne la porte
    k.outside(devant, () => { k.chalk([[2, 60], [40, 70], [96, 120], [112, 190], [2, 190]], .2, 5); }); lampe(k, 18, 134, .82, 27); k.pen([[18, 114], [18, 109], [22, 107]], { w: 1.2, tone: 0, j: .2 });
    for (const q of ombre) k.fill(q, { rough: .3 });
    // lui, au trait : du bois peint, et la plume de l'autre en tout petit
    k.pen([[X, Y - 30 * Z], [X, Y - 4 * Z]], { w: 2.4, tone: 0, j: .2 }); k.edge(pied[1]!, { w: 1.5, tone: 0, j: .2 }); k.hatch(pied[1]!, 20, 2, { tone: 1 });
    for (const q of [corps[2]!, corps[3]!, corps[4]!, corps[5]!, corps[1]!, corps[0]!]) { k.chalk(q, .5, 5); k.edge(q, { w: 1.5, tone: 0, j: .15 }); } k.hatch(corps[1]!, 80, 2, { tone: 1, rag: 0 }); for (const u of [-2.6, 2.6]) k.fill(oval(X + u, Y - 45.6 * Z, 1, 1.4)); k.pen([[X - 2, Y - 43 * Z], [X, Y - 42.6 * Z], [X + 2, Y - 43 * Z]], { tone: 1, j: .1 }); k.edge(oval(X, Y - 40.6 * Z, 1.8, 1.8), { w: 1.2, tone: 0, j: .1 }); for (const q of petit.slice(0, 2)) k.fill(q, { rough: 0 }); k.chalk(petit[2]!, 1, 5); k.edge(petit[2]!, { w: 1.3, tone: 0, j: .1 });
    // deux croix de craie : la sienne, et la grande, vide
    ground(k, 187, 6, 172); k.outside(noir, () => { for (const [x, y, r] of [[72, 196, 12], [X, 196, 7]] as const) for (const f of [-1, 1]) { k.pen([[x - r, y - f * r * .4], [x + r, y + f * r * .4]], { w: 1.3, tone: 1, j: .3 }); } });
    k.hatch([[122, 189], [172, 189], [176, 200], [130, 200]], 3, 2.8, { rag: 10 }); rature(k, 'coulisses_attente');
  },

  // il est resté, les bras ouverts ; et de dos, tout le monde attend avec lui
  lampe_scene(k) {
    const Y = 150, nuques: Pt[][] = []; for (const [x, y, r] of [[14, 204, 15], [48, 208, 16], [82, 203, 15], [118, 208, 16.5], [152, 204, 15.5], [31, 184, 9], [62, 186, 9.4], [99, 184, 9], [134, 186, 9.6], [168, 185, 9]] as const) { nuques.push(oval(x, y - r * .5, r * .56, r * .66)); nuques.push(blob([[x - r * 1.05, y + r], [x - r, y + r * .5], [x - r * .5, y + r * .14], [x + r * .5, y + r * .14], [x + r, y + r * .5], [x + r * 1.05, y + r]], 3)); }
    const lui = HOMME(118, Y - 14, [limb([[-6, -44], [-16, -46], [-26, -50]], 6, 3.4), limb([[6, -44], [16, -46], [26, -50]], 6, 3.4), oval(-28, -51, 2.6, 2), oval(28, -51, 2.6, 2), blob([[-4, -46], [-12, -45], [-15, -36], [-14.6, -24], [-12.6, -9], [-7, -8], [-4, -24]], 3)], [0, -56, 0], 1.08);
    // le cadre, deux grands rideaux
    for (const f of [-1, 1]) { const X = (u: number) => f < 0 ? u : 178 - u; k.pen([[X(22), 14], [X(26), 60], [X(20), 110], [X(27), 166]], { w: 1.8, tone: 0 }); for (const u of [3, 8, 13, 18]) k.pen([[X(u), 16], [X(u + 2), 70], [X(u - 1), 166]], { tone: u % 2 ? 1 : 0, w: 1.3, j: .8 }); k.hatch([[X(1), 14], [X(21), 14], [X(25), 166], [X(1), 166]], 86, 2.8, { tone: 1, rag: 8 }); }
    k.pen([[2, 12], [46, 17], [89, 12], [132, 17], [176, 12]], { w: 2, tone: 0 }); for (let i = 0; i < 12; i++) k.pen([[6 + i * 14.6, 14], [8 + i * 14.6, 20], [6 + i * 14.6, 26]], { tone: 1, j: .4 }); k.hatch([[2, 4], [176, 4], [176, 12], [2, 12]], 4, 2.2, { tone: 0, rag: 2 });
    // la toile du fond est claire ; son ombre y tient toute la place
    k.outside(lui, () => k.chalk([[28, 28], [150, 28], [150, Y - 14], [28, Y - 14]], .3, 5)); k.edge([[28, 28], [150, 27], [150, Y - 14], [28, Y - 13]], { tone: 2, j: .8 }); for (const q of lui) k.fill(q, { rough: .3 });
    // les planches
    k.pen([[22, Y - 14], [156, Y - 14]], { w: 1.4, tone: 0 }); k.pen([[20, 167], [158, 166]], { w: 2, tone: 0 }); for (const u of [-3, -2, -1, 0, 1, 2, 3]) k.pen([[89 + u * 17, Y - 13], [89 + u * 21.4, 166]], { tone: 2, j: .4 });
    lampe(k, 77, 122, .8, 26); k.pen([[77, 102.6], [77, 98], [73, 96]], { w: 1.2, tone: 0, j: .2 }); k.chalk([[52, 140], [104, 140], [116, 160], [40, 160]], .3, 5); rature(k, 'lampe_scene');
    for (const q of nuques) k.fill(q, { rough: .4 });
  },

  // une seule salle ; on a mis des planches au milieu
  deux_moities(k) {
    const gens: Pt[][] = [], cerne: Pt[][] = [], rang: number[] = [], cloison: Pt[] = [[80, 26], [98, 26], [103, 212], [75, 212]];
    for (const [y, r, n] of [[110, 8, 3], [144, 11, 2], [196, 15.5, 2]] as const) for (let i = 0; i < n; i++) for (const f of [-1, 1]) {
      const X = 89 + f * (21 + r * .5 + i * r * (n > 2 ? 2.5 : 2.9)), q = (p: Pt[]) => { const place = (e: number) => p.map(([u, v]): Pt => [X + f * u * (r + e), y + v * r + (v + .9) * e]); gens.push(place(0)); cerne.push(place(2.4)); rang.push(r); };
      // nuque, épaules, un peu de joue ; bonnet d'un côté, chapeau de l'autre
      q(oval(.08, -.86, .5, .58)); q(blob([[-1.05, 1.5], [-1, .2], [-.4, -.3], [.5, -.3], [1.05, .3], [1.1, 1.5]], 3)); q(blob([[.5, -1], [.78, -.8], [.6, -.6]], 2));
      if (f < 0) { q(blob([[-.56, -1.06], [-.5, -1.6], [-.1, -1.95], [.5, -2.2], [1, -1.96], [1.16, -1.5], [.86, -1.66], [.62, -1.5], [.6, -1.06]], 3)); q(oval(1.14, -1.34, .2, .2)); } else { q([[-1.04, -1.16], [1.12, -1.3], [1.14, -1.14], [-1.02, -.98]]); q([[-.5, -1.1], [-.46, -2.02], [.52, -2.1], [.58, -1.2]]); }
    }
    // la scène au loin, coupée elle aussi
    k.outside([cloison], () => { k.chalk([[20, 40], [158, 38], [158, 86], [20, 88]], .34, 5); k.pen([[18, 89], [160, 87]], { w: 1.8, tone: 0 }); k.pen([[20, 40], [158, 38]], { w: 1.4, tone: 0 }); for (const f of [-1, 1]) { const X = (u: number) => f < 0 ? u : 178 - u; for (const u of [6, 12, 18]) k.pen([[X(u), 20], [X(u + 2), 60], [X(u), 96]], { tone: 0, w: 1.4, j: .7 }); k.hatch([[X(2), 20], [X(20), 20], [X(20), 96], [X(2), 96]], 86, 2.8, { tone: 1, rag: 6 }); } });
    k.hatch([[2, 4], [176, 4], [176, 22], [2, 22]], 10, 3, { rag: 10, tone: 1 }); k.outside([cloison, ...gens], () => { k.hatch([[2, 98], [176, 98], [176, 210], [2, 210]], 2, 5, { rag: 14, tone: 2, keep: .7 }); });
    // des planches mal jointes, clouées en travers
    k.edge(cloison, { w: 2, tone: 0 }); for (const u of [.25, .5, .75]) k.pen([[80 + 18 * u, 27], [75 + 28 * u, 211]], { w: 1.3, tone: 0, j: .5 }); k.clip(cloison, () => { k.hatch([[88, 26], [98, 26], [103, 212], [90, 212]], 88, 2.4, { tone: 1, rag: 10 }); }); for (const [y, a] of [[52, 2], [110, -2], [168, 3]] as const) { const w = 10 + y * .036; k.edge([[89 - w, y - a], [89 + w, y + a], [89 + w, y + 7 + a], [89 - w, y + 7 - a]], { w: 1.4, tone: 0 }); for (const f of [-1, 1]) k.fill(oval(89 + f * (w - 4), y + 3.4 + a * f * .7, 1.1, 1.1)); }
    // un cerne de papier autour de ceux de devant
    gens.forEach((q, i) => k.outside(cerne.filter((_, j) => rang[j]! > rang[i]!), () => k.fill(q, { rough: .4 })));
  },

  // tout le monde est rentré ; la nuit est restée
  etoiles(k) {
    const ciel: Pt[] = [[30, 22], [148, 21], [148, 112], [30, 113]], pts: [number, number, number][] = [[44, 36, 2], [58, 58, 1.4], [70, 32, 1.4], [84, 47, 2.4], [97, 30, 1.4], [108, 62, 1.6], [120, 38, 2], [136, 52, 1.4], [132, 80, 1.8], [94, 76, 1.4], [72, 84, 2], [48, 88, 1.4], [112, 94, 1.4], [142, 100, 1.3], [40, 66, 1.3], [60, 102, 1.3], [88, 100, 1.6], [122, 104, 1.2], [104, 45, 1.1], [52, 45, 1.1]];
    const trous = pts.map(([x, y, r]) => oval(x, y, r + 1.4, r + 1.4));
    k.outside(trous, () => { k.hatch(ciel, 74, 1.7, { tone: 0, rag: 1 }); k.hatch(ciel, 12, 2.6, { tone: 0, rag: 2 }); k.hatch([[30, 22], [148, 21], [148, 60], [30, 62]], -34, 2.4, { tone: 0, rag: 3 }); });
    for (const [x, y, r] of pts) { k.chalk(oval(x, y, r, r), 1, 5); if (r > 1.7) for (const [u, v] of [[1, 0], [0, 1]] as const) k.pen([[x - u * r * 2.2, y - v * r * 2.2], [x + u * r * 2.2, y + v * r * 2.2]], { tone: 5, j: .1 }); }
    k.edge(ciel, { w: 1.8, tone: 0 }); for (const f of [-1, 1]) { const X = (u: number) => f < 0 ? u : 178 - u; k.pen([[X(28), 12], [X(25), 60], [X(29), 118]], { w: 1.6, tone: 0 }); for (const u of [5, 11, 17, 23]) k.pen([[X(u), 14], [X(u + 1), 60], [X(u - 1), 118]], { tone: 1, w: 1.2, j: .8 }); }
    k.pen([[4, 11], [89, 8], [174, 11]], { w: 1.8, tone: 0 }); k.pen([[20, 119], [160, 118]], { w: 2, tone: 0 }); k.pen([[30, 113], [20, 119]], {}); k.pen([[148, 112], [160, 118]], {});
    // les sièges, relevés, rang après rang
    for (const [y, s, n] of [[148, .72, 7], [172, .94, 6], [204, 1.24, 5]] as const) for (let i = 0; i < n; i++) {
      const x = 89 + (i - (n - 1) / 2) * 25.4 * s, w = 9.4 * s, dos = blob([[x - w, y], [x - w, y - 17 * s], [x - w * .6, y - 22 * s], [x + w * .6, y - 22 * s], [x + w, y - 17 * s], [x + w, y]], 3); if (x < -6 || x > 184) continue;
      k.edge(dos, { w: 1.5, tone: 0, j: .4 }); k.edge(rect(x - w * .74, y - 13 * s, x + w * .74, y - 1), { tone: 1, w: 1.2, j: .4 }); k.hatch(rect(x - w * .74, y - 13 * s, x + w * .74, y - 1), 84, 2.4, { rag: .8, tone: 1 }); k.pen([[x - w * 1.2, y - 10 * s], [x - w * 1.2, y + 3 * s]], { w: 1.4, tone: 0, j: .3 });
    }
  },

  // sur l'affiche il a des ailes ; les petits marchent dessus
  affiche_ailee(k) {
    const X = 76, B = (q: Pt[]) => at(q, X, 60, .62), cloche = B(BELL), robe = blob([[X - 10, 62], [X + 10, 62], [X + 17, 78], [X + 17, 116], [X + 24, 168], [X, 172], [X - 24, 168], [X - 17, 116], [X - 17, 78]], 4), bras = [limb([[X - 14, 72], [X - 23, 94], [X - 26, 116]], 9, 6), limb([[X + 14, 72], [X + 22, 92], [X + 24, 112]], 9, 6)];
    const G: Pt[] = blob([[X - 8, 70], [X - 26, 60], [X - 44, 34], [X - 52, 12], [X - 62, 22], [X - 66, 48], [X - 60, 78], [X - 44, 98], [X - 20, 98]], 4), D: Pt[] = [...soft([[X + 10, 74], [X + 30, 84], [X + 50, 110], [X + 70, 142], [X + 97, 168]], 6), ...soft([[X + 97, 174], [X + 72, 176], [X + 42, 158], [X + 14, 112]], 6)], corps = [robe, cloche, ...bras];
    const gosses = [PETIT(116, 97, .62), PETIT(133, 122, .66), PETIT(153, 151, .7)].flat(), vide = blob([[104, 176], [122, 168], [140, 178], [164, 182], [170, 200], [160, 210], [108, 210], [98, 194]], 3);
    // le papier se décolle
    k.pen([[4, 8], [90, 5], [168, 8], [174, 14], [172, 120], [175, 208], [90, 211], [5, 208], [7, 100], [4, 8]], { w: 1.3, tone: 1, j: .8, straight: true }); k.pen([[160, 7], [164, 17], [174, 18]], { tone: 1, j: .3 }); k.hatch([[160, 8], [174, 18], [164, 17]], 40, 2, { rag: 0 });
    // du noir sous l'aile
    k.fill(vide, { rough: 1.2, holes: .06 }); k.hatch([[96, 170], [172, 180], [172, 210], [90, 210]], 60, 3, { rag: 6, tone: 0, keep: .7 });
    k.outside(corps, () => {
      for (const [q, dir] of [[G, -1], [D, 1]] as const) { k.edge(q, { w: 1.8, tone: 0 }); k.clip(q, () => { k.outside([], () => { for (let i = 0; i < 9; i++) { const u = i / 8; if (dir < 0) k.pen([[X - 14 - u * 34, 68 - u * 44 + u * u * 6], [X - 30 - u * 26, 78 - u * 30], [X - 36 - u * 30, 100 - u * 40]], { w: 1.3, tone: 0, j: .5 }); else k.pen([[X + 18 + u * 70, 78 + u * 86], [X + 18 + u * 66, 98 + u * 74], [X + 12 + u * 62, 116 + u * 62]], { w: 1.3, tone: 0, j: .5 }); } }); }); }
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; k.line(X + Math.cos(a) * 27, 40 + Math.sin(a) * 27, X + Math.cos(a) * (i % 2 ? 33 : 38), 40 + Math.sin(a) * (i % 2 ? 33 : 38), { tone: 4, j: .3 }); }
    });
    k.outside(bras, () => { k.edge(robe, { w: 1.7, tone: 0 }); for (const u of [-10, -3, 4, 11]) k.pen([[X + u * .7, 80], [X + u, 120], [X + u * 1.5, 168]], { tone: 1, j: .7 }); k.hatch([[X + 4, 74], [X + 17, 78], [X + 17, 116], [X + 24, 168], [X + 8, 171]], 82, 2.8, { tone: 1, rag: 2 }); });
    for (const q of bras) { k.edge(q, { w: 1.5, tone: 0 }); } for (const f of [-1, 1]) for (const d of [-3, -1, 1, 3]) k.line(X + f * 25 + d, 116, X + f * 25.6 + d * 1.7, 123, { w: 1.4, tone: 0, j: .2 });
    k.edge(cloche, { w: 1.9, tone: 0 }); k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 2, { tone: 0, rag: .6 }); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 });
    for (const q of gosses) k.fill(q, { rough: .2 }); k.pen([[20, 172], [54, 175], [98, 172]], { w: 1.4, tone: 0, dry: .1 });
  },

  // tout y est, en petit ; une chaise n'est pas finie
  petite_maison(k) {
    const S = 126, bois = { w: 1.5, tone: 0 as const, j: .4 };
    // un coin de pénombre, un établi étroit
    k.hatch([[2, 4], [176, 4], [176, 40], [2, 52]], 30, 3.8, { rag: 14, tone: 2, keep: .7 }); k.edge([[12, S], [166, S - 1], [169, S + 7], [9, S + 8]], { w: 1.8, tone: 0 }); k.hatch([[12, S + 1], [166, S], [169, S + 7], [9, S + 8]], 2, 2.2, { rag: 2 }); for (const x of [22, 156]) { k.pen([[x - 3, S + 8], [x - 5, 192]], { w: 1.8, tone: 0 }); k.pen([[x + 3, S + 8], [x + 2, 192]], { w: 1.8, tone: 0 }); k.hatch([[x - 3, S + 8], [x + 3, S + 8], [x + 2, 192], [x - 5, 192]], 84, 2, { rag: 1, tone: 1 }); }
    // la maison, ouverte devant ; à droite, le mur manque encore
    k.edge([[16, 62], [84, 24], [158, 60], [152, 66], [84, 33], [22, 68]], { w: 1.6, tone: 0 }); k.hatch([[16, 62], [84, 24], [158, 60], [152, 66], [84, 33], [22, 68]], 62, 2.6, { rag: .6, tone: 1 }); k.pen([[36, 50], [36, 32], [47, 32], [47, 44]], { w: 1.6, tone: 0, straight: true }); k.pen([[33, 31], [50, 30]], { w: 1.8, tone: 0 });
    k.pen([[24, 67], [24, S]], { w: 2.2, tone: 0 }); k.pen([[28, 67], [28, S]], { tone: 1 }); k.pen([[24, 68], [150, 67]], { w: 1.5, tone: 0 }); k.pen([[150, 66], [150, 74]], { w: 2, tone: 0 }); k.edge(oval(84, 50, 6, 6), { w: 1.3, tone: 0 }); k.line(78, 50, 90, 50, { j: .2 }); k.line(84, 44, 84, 56, { j: .2 }); k.hatch([[29, 70], [148, 69], [148, 90], [29, 96]], 88, 5, { rag: 8, tone: 3, keep: .6 });
    const chaise = (x: number, f: number, s = 1) => { k.pen([[x, S - 30 * s], [x, S]], bois); k.pen([[x, S - 15 * s], [x + f * 11 * s, S - 15 * s], [x + f * 11 * s, S]], { ...bois, straight: true }); k.pen([[x, S - 26 * s], [x + f * 2, S - 26 * s]], bois); };
    // elle, assise ; sa table ; une chaise ; lui, et son cerf-volant ; le chien ; et la troisième
    chaise(36, 1); k.edge(oval(44, S - 40, 5, 5.6), bois); k.fill(blob([[49, S - 44], [44, S - 47], [38, S - 44], [35, S - 39], [37, S - 34], [40, S - 36], [41, S - 41]], 3), { rough: .2 }); k.edge(blob([[40, S - 34], [47, S - 33], [51, S - 22], [58, S - 15], [57, S - 1], [44, S - 1], [39, S - 16]], 3), bois); k.pen([[46, S - 29], [54, S - 23], [61, S - 22]], bois); k.hatch([[40, S - 32], [46, S - 14], [46, S - 2], [41, S - 12]], 80, 2, { rag: .6 }); k.fill(oval(46, S - 40.6, .9, .9));
    k.pen([[60, S - 20], [80, S - 20]], { w: 2, tone: 0 }); k.pen([[63, S - 19], [63, S]], bois); k.pen([[77, S - 19], [77, S]], bois); k.edge(blob([[67, S - 21], [66, S - 25], [73, S - 25], [72, S - 21]], 2), { tone: 0, j: .2 }); chaise(95, -1);
    k.edge(oval(110, S - 31, 4.8, 5.2), bois); k.pen([[105, S - 34], [103, S - 39], [107, S - 37], [109, S - 41], [111, S - 37], [115, S - 39], [115, S - 34]], { ...bois, straight: true }); k.edge(blob([[106, S - 25], [114, S - 25], [117, S - 9], [103, S - 9]], 3), bois); k.pen([[107, S - 9], [107, S]], bois); k.pen([[113, S - 9], [113, S]], bois); k.pen([[107, S - 22], [102, S - 28], [101, S - 34]], bois); k.fill(oval(108.6, S - 31, .8, .8)); k.fill(oval(112.2, S - 31, .8, .8));
    k.edge([[98, S - 52], [106, S - 44], [99, S - 34], [91, S - 45]], bois); k.line(98, S - 52, 99, S - 34, { j: .2 }); k.line(91, S - 45, 106, S - 44, { j: .2 });
    k.edge(blob([[122, S], [122, S - 8], [124, S - 15], [121, S - 17], [121, S - 20], [125, S - 21], [127, S - 25], [130, S - 21], [131, S - 13], [135, S - 5], [135, S]], 2), { ...bois, w: 1.3, j: .1 }); k.pen([[135, S - 1], [139, S - 4], [140, S - 8]], { ...bois, w: 1.2, j: .1 }); chaise(161, -1, 1.12); k.edge([[149, S - 18], [150, S - 41], [158, S - 42], [158, S - 18]], bois); k.pen([[152, S - 38], [154, S - 30], [153, S - 20]], { tone: 1, j: .3 }); k.pen([[156, S - 40], [155.4, S - 26]], { tone: 1, j: .3 });
    // la lampe est restée par terre
    lampe(k, 89, 194, 1, 34); k.chalk([[52, 194], [126, 194], [140, 206], [38, 206]], .24, 5); ground(k, 196, 6, 172); k.outside([rect(80, 168, 98, 197)], () => k.hatch([[10, 197], [168, 197], [160, 209], [18, 209]], 3, 3.4, { rag: 10 }));
  },

  // une lampe passe entre les rangs, et ils se lèvent
  les_rangs(k) {
    const L = { x: 88, y: 124 }, murs: [number, number, number, number][] = [[-4, 58, 182, 36], [-6, 112, 184, 84], [-8, 168, 186, 128]], ombres: Pt[][] = [];
    // debout près d'elle, de plus en plus couchés plus loin
    for (const [x, h, a, f] of [[72, 45, -4, 1], [50, 45, -13, 1], [28, 44, -27, 1], [106, 45, 5, -1], [129, 44, 15, -1], [152, 42, 30, -1]] as const) { const y = 112 - (x + 6) / 190 * 28 + 2; ombres.push(at(DEBOUT, x, y, h / 60, a, f < 0)); ombres.push(at(oval(5.4 * f, -57, 6.8, 7.8, f * .3), x, y, h / 60, a)); ombres.push(at(limb([[6 * f, -38], [15 * f, -28], [18 * f, -22]], 6, 4), x, y, h / 60, a)); }
    k.hatch([[2, 4], [176, 4], [176, 24], [2, 38]], -8, 2.6, { rag: 12, tone: 0, keep: .9 }); k.hatch([[2, 4], [176, 4], [176, 20], [2, 24]], 34, 3.4, { rag: 12, tone: 1 }); k.chalk([[14, 66], [164, 46], [166, 88], [14, 110]], .3, 5); k.outside(ombres, () => k.chalk([[52, 62], [124, 53], [126, 96], [50, 106]], .4));
    murs.forEach(([x0, y0, x1, y1], n) => { const h = [12, 47, 46][n]!, Y = (x: number) => y0 + (y1 - y0) * (x - x0) / (x1 - x0); if (n === 2) return; k.outside(ombres, () => { k.pen([[x0, y0 - h], [x1, y1 - h]], { w: 1.5, tone: 0 }); k.pen([[x0, y0 - h + 3], [x1, y1 - h + 3]], { tone: 1 }); k.pen([[x0, y0], [x1, y1]], { tone: 1, dry: .1 }); for (let i = 0; i < 22; i++) { const x = k.rand(4, 170); k.line(x, Y(x) - k.rand(4, h - 5), x + 9, Y(x + 9) - k.rand(4, h - 5) * .2 - h * .4, { tone: 2, dry: .4 }); } }); });
    for (const q of ombres) k.fill(q, { rough: .3 });
    // les tas, un par personne ; au pied, un point qui ne brûle plus
    const tas = (x: number, y: number, s: number) => { const q = blob([[x - 11 * s, y], [x - 9 * s, y - 6 * s], [x - 3 * s, y - 9 * s - k.rand(0, 3) * s], [x + 4 * s, y - 8 * s], [x + 9 * s, y - 5 * s], [x + 11 * s, y]], 3); k.edge(q, { w: 1.4, tone: 0, j: .5 }); k.hatch(q, 30, 2.6, { rag: .6, tone: 1 }); k.pen([[x - 6 * s, y - 5 * s], [x, y - 8 * s], [x + 6 * s, y - 5 * s]], { tone: 0, j: .5 }); };
    for (let i = 0; i < 8; i++) { const x = 12 + i * 22 + k.rand(-3, 3); tas(x, 58 - x * .118 + 2, .46); } for (let i = 0; i < 6; i++) { const x = 14 + i * 31 + k.rand(-4, 4); if (Math.abs(x - L.x) > 15) tas(x, 118 - x * .15 + 6, .82); } for (const [x, y] of [[24, 176], [74, 166], [128, 154], [172, 146]] as const) tas(x, y, 1.36);
    for (let i = 0; i < 15; i++) { const x = k.rand(8, 170), y = [84, 130, 182][i % 3]! - x * [.1, .15, .2][i % 3]! + k.rand(-2, 4); if (Math.hypot(x - L.x, y - L.y) > 20) k.fill(oval(x, y, 1.5, 1.3), { tone: 2, rough: .6, holes: .3 }); }
    lampe(k, L.x, L.y, .62, 30); k.pen([[L.x, L.y - 15], [L.x, L.y - 19], [L.x + 3, L.y - 20]], { w: 1.2, tone: 0, j: .2 }); k.chalk([[56, 132], [120, 122], [136, 138], [62, 150]], .26, 5); rature(k, 'les_rangs');
    k.hatch([[4, 186], [174, 158], [176, 212], [4, 212]], -8, 3.2, { rag: 16, tone: 1 }); k.hatch([[4, 196], [174, 176], [176, 212], [4, 212]], 24, 3, { rag: 12, tone: 0, keep: .8 });
  },

  // la lampe est passée derrière la page ; il y avait quelqu'un
  lutrin(k) {
    const g: Pt[] = [...soft([[89, 52], [62, 44], [30, 46], [14, 52]], 5), [14, 140], ...soft([[14, 140], [36, 134], [64, 134], [89, 142]], 5)], d: Pt[] = [...soft([[89, 52], [116, 44], [148, 46], [164, 52]], 5), [164, 140], ...soft([[164, 140], [142, 134], [114, 134], [89, 142]], 5)];
    const lui = [blob([[117, 128], [116, 108], [113, 92], [116, 80], [126, 76], [136, 80], [139, 92], [137, 108], [137, 128]], 4), oval(126, 68, 7.4, 8.4), limb([[137, 84], [146, 94], [150, 106]], 6, 4)], halo = [blob([[108, 131], [107, 100], [106, 82], [115, 62], [126, 55], [138, 60], [145, 80], [154, 98], [154, 112], [146, 131]], 4)];
    // derrière, la nuit, et ce qui l'éclaire
    k.outside([g, d], () => { k.hatch(rect(4, 6, 174, 176), 58, 3.4, { rag: 16, tone: 1, keep: .8 }); k.hatch(rect(4, 6, 174, 60), -30, 4, { rag: 16, tone: 0, keep: .6 }); for (let i = 0; i < 22; i++) { const a = -2.7 + i * .11; k.line(126 + Math.cos(a) * 60, 92 + Math.sin(a) * 56, 126 + Math.cos(a) * (i % 2 ? 68 : 76), 92 + Math.sin(a) * (i % 2 ? 64 : 72), { tone: 4, j: .4 }); } });
    k.edge(g, { w: 1.8, tone: 0 }); k.edge(d, { w: 1.8, tone: 0 }); for (const o of [3, 5.5]) { k.pen([[14, 140 + o], [36, 134 + o], [64, 134 + o], [89, 142 + o]], { tone: 1, j: .3 }); k.pen([[164, 140 + o], [142, 134 + o], [114, 134 + o], [89, 142 + o]], { tone: 1, j: .3 }); } k.pen([[89, 52], [88, 96], [89, 146]], { w: 1.6, tone: 0 });
    // ce qui est dessiné ne se lit plus
    k.clip(g, () => { for (let i = 0; i < 11; i++) { const y = 58 + i * 7; k.pen([[22, y], [36, y + k.rand(-2, 2)], [52, y + k.rand(-2, 2)], [k.rand(66, 82), y]], { tone: 2, j: 1.4, dry: .25 }); } k.hatch([[70, 48], [89, 52], [89, 140], [74, 134]], 86, 2.6, { rag: 4, tone: 1 }); });
    k.clip(d, () => { k.outside(lui, () => { k.chalk(d, .5, 5); k.chalk([[98, 52], [156, 52], [158, 134], [96, 134]], .62); }); k.outside(halo, () => { for (let i = 0; i < 9; i++) k.scrub(96 + k.rand(0, 8), 54 + i * 9, 158 - k.rand(0, 8), 60 + i * 9, 13, { tone: 1, j: 1.6, dry: .3 }); }); });
    // le pied
    k.edge([[10, 150], [168, 150], [164, 158], [14, 158]], { w: 1.7, tone: 0 }); k.hatch([[10, 150], [168, 150], [164, 158], [14, 158]], 2, 2.2, { rag: 2, tone: 1 }); k.pen([[82, 158], [80, 198]], { w: 2, tone: 0 }); k.pen([[96, 158], [98, 198]], { w: 2, tone: 0 }); k.hatch([[88, 158], [96, 158], [98, 198], [88, 198]], 84, 2.2, { tone: 0, rag: 1 }); k.pen([[54, 206], [68, 198], [110, 198], [124, 206]], { w: 2, tone: 0, straight: true }); ground(k, 207, 18, 160);
  },

  // une main se lève, et ne retombe pas
  main_tenue(k) {
    const lit: Pt[] = [[52, 128], [170, 126], [171, 134], [52, 136]], drap = blob([[56, 128], [58, 117], [76, 111], [100, 110], [122, 112], [132, 119], [134, 128]], 4), tete = oval(150, 111, 8.4, 7.4, .12), oreiller = blob([[137, 126], [138, 115], [150, 113], [168, 114], [171, 124], [160, 127]], 3), bras = limb([[124, 114], [112, 104], [100, 92], [93, 78]], 7.4, 4.6);
    k.hatch([[2, 4], [176, 4], [176, 50], [2, 60]], 20, 3.6, { rag: 14, tone: 1, keep: .8 }); k.hatch(rect(2, 4, 176, 30), -32, 5, { rag: 10, tone: 2 }); k.outside([tete, bras, drap, oreiller], () => bricks(k, 60, 56, 7, 7, .26)); k.chalk([[14, 78], [96, 66], [120, 126], [10, 150]], .2, 5);
    // un lit de camp, une couverture trop courte
    k.edge(lit, { w: 1.7, tone: 0 }); for (const x of [66, 156]) { k.pen([[x - 10, 136], [x + 10, 180]], { w: 1.8, tone: 0 }); k.pen([[x + 10, 136], [x - 10, 180]], { w: 1.8, tone: 0 }); } k.outside([tete, bras], () => { k.edge(oreiller, { w: 1.4, tone: 0 }); k.edge(drap, { w: 1.6, tone: 0 }); k.hatch([[96, 111], [122, 113], [133, 127], [100, 127]], 70, 2.8, { rag: 1.4 }); k.pen([[68, 116], [82, 120], [96, 118]], {}); k.pen([[60, 124], [90, 125], [128, 123]], { tone: 1 }); });
    // les yeux fermés, deux petits traits
    k.edge(tete, { w: 1.5, tone: 0 }); k.pen([[146, 106.4], [147.4, 109]], { w: 1.4, tone: 0, j: .1 }); k.pen([[146.4, 112.4], [147.6, 115]], { w: 1.4, tone: 0, j: .1 }); k.pen([[141.6, 109], [140, 111], [142, 112]], { tone: 0, j: .1 }); k.pen([[152, 104], [158, 105], [159, 112], [156, 118]], { tone: 1, j: .4 }); k.hatch([[152, 104], [159, 106], [158, 117], [153, 118]], 20, 1.8, { tone: 0, rag: .8 });
    // le bras, la main ouverte
    k.edge(bras, { w: 1.5, tone: 0 }); k.hatch(bras, 40, 3, { rag: .4 }); for (const [u, v] of [[-7, -3], [-6, -8], [-2, -11], [3, -10], [6, -5]] as const) k.pen([[92 + u * .3, 77 + v * .3], [92 + u, 77 + v]], { w: 2, tone: 0, j: .2 });
    lampe(k, 74, 178, .9, 30); k.chalk([[30, 178], [118, 178], [132, 192], [16, 192]], .26, 5); ground(k, 181, 6, 174); k.outside([rect(66, 154, 82, 180)], () => k.hatch([[56, 183], [172, 183], [176, 198], [66, 198]], 3, 2.8, { rag: 12 })); rature(k, 'main_tenue');
  },

  // il n'est pas fini
  cerfvolant_pas_fini(k) {
    const T: Pt = [66, 28], D: Pt = [118, 86], B: Pt = [70, 182], G: Pt = [16, 90], C: Pt = [67, 87], cv: Pt[] = [T, D, B, G], porte: Pt[] = [[10, 200], [10, 24], [124, 22], [124, 200]], oeil = oval(91, 72, 7.4, 5);
    // la porte, derrière, reste fermée
    k.edge(porte, { w: 2, tone: 0 }); k.outside([cv], () => { for (const x of [29, 48, 67, 86, 105]) k.pen([[x, 24], [x + .6, 199]], { tone: 1, j: .5 }); k.hatch(porte, 88, 3, { rag: 14, tone: 1, keep: .8 }); for (const y of [40, 176]) { k.pen([[12, y], [122, y - 1]], { w: 2.4, tone: 0 }); } }); k.fill(oval(116, 118, 2.4, 2.6));
    // quatre morceaux ; l'un d'eux vient d'un livre
    k.pen([[66, 12], T], { w: 1.4, tone: 4, j: .4 }); k.fill(oval(66, 11, 1.8, 1.8)); k.edge(cv, { w: 2.4, tone: 0, j: .5 }); k.pen([T, [68, 90], B], { w: 1.8, tone: 0, j: .5 }); k.pen([G, [66, 87], D], { w: 1.8, tone: 0, j: .5 });
    k.hatch([T, C, G], 58, 3.4, { rag: 1, tone: 1 }); k.hatch([C, D, B], 24, 2.6, { rag: 1, tone: 1 }); k.clip([[62, 92], [20, 93], [68, 176]], () => { for (let i = 0; i < 9; i++) k.pen([[22 + i * 2, 99 + i * 8], [36, 98 + i * 8 + k.rand(-1, 1)], [64, 99 + i * 8]], { tone: 2, j: 1, dry: .22 }); });
    k.outside([], () => { k.edge(oeil, { w: 2.2, tone: 0, j: .5 }); k.fill(oval(91.6, 72, 2.8, 3.4), { rough: .5 }); k.scrub(82, 62, 101, 65, 7, { tone: 1, dry: .3 }); });
    // un morceau n'est tenu que par deux points ; la queue pend, trop courte
    for (const [x, y] of [[80, 122], [86, 110], [100, 97]] as const) { k.line(x - 3, y - 2, x + 3, y + 2, { w: 1.3, tone: 0, j: .2 }); k.line(x - 3, y + 2, x + 3, y - 2, { w: 1.3, tone: 0, j: .2 }); } k.pen([B, [74, 190], [68, 197], [73, 205]], { w: 1.4, tone: 0 }); k.edge([[62, 193], [74, 201], [74, 194], [62, 200]], { w: 1.3, tone: 0, j: .3 });
    // à droite, sur le mur, il avait pris ses mesures sur quelqu'un
    k.pen([[150, 74], [170, 112], [152, 172], [132, 114], [150, 74]], { straight: true, w: 1.4, tone: 4, j: .5, dry: .06 }); for (const q of PETIT(151, 172, 1.32).slice(0, 3)) k.edge(q, { tone: 4, w: 1.1, j: .4, dry: .1 }); for (const x of [146, 156]) k.pen([[x - 2.6, 164], [x - 3, 173], [x + 3, 173], [x + 2.6, 164]], { tone: 4, j: .3 }); bricks(k, 130, 30, 2, 5, .5); bricks(k, 134, 180, 2, 2, .6);
    k.pen([[4, 201], [174, 200]], { w: 1.5, tone: 0 }); k.hatch([[8, 203], [126, 203], [120, 212], [4, 212]], 3, 2.8, { rag: 8 });
  },

  // il l'accroche, un peu de travers
  clou_fil(k) {
    const porte: Pt[] = [[182, 178], [182, 38], [138, 38], [138, 178]], C = [15, 39, 63, 87, 111], K = (u: number, v: number): Pt => { const a = .2, c = Math.cos(a), n = Math.sin(a); return [87 + u * c - v * n, 74 + u * n + v * c]; }, cerf = [K(0, 0), K(19, 21), K(0, 66), K(-20, 23)];
    // un grand mur, et rien dessus
    k.outside([cerf], () => { bricks(k, 4, 76, 6, 5, .2); bricks(k, 98, 34, 3, 3, .2); bricks(k, 4, 130, 11, 4, .18); });
    // la porte de la plaine, fermée
    k.fill(porte, { rough: .8, holes: .05 }); k.edge([[134, 178], [134, 34], [184, 34]], { w: 1.8, tone: 0 }); for (const y of [64, 112, 158]) k.pen([[139, y + .6], [178, y]], { w: 1.6, tone: 3, dry: .3 });
    // cinq cordes tombent du plafond, un crochet au bout de chacune
    C.forEach((x, n) => { k.pen([[x + 1, 2], [x - .6, 30], [x, 58]], { w: 1.2, tone: n === 3 ? 0 : 1, j: .5 }); k.pen([[x, 58], [x + 3, 62], [x + 1.4, 66], [x - 2.4, 65.4], [x - 3, 62.4]], { w: 1.4, tone: 0, j: .15 }); });
    // le fil rouge
    k.pen([[86, 63], [84, 70], [87, 74]], { w: 1.4, tone: 4, j: .3 }); k.pen([[87, 64], [91, 72], [89, 82], [92, 90]], { w: 1.3, tone: 4, j: .4 }); k.outside([cerf], () => k.pen([[88, 65], [100, 94], [113, 130], [122, 160]], { w: 1.3, tone: 4, j: .5 }));
    k.edge(cerf, { w: 2.1, tone: 0, j: .4 }); k.pen([K(0, 0), K(0, 66)], { w: 1.4, tone: 0 }); k.pen([K(-20, 23), K(19, 21)], { w: 1.4, tone: 0 }); k.hatch([K(0, 0), K(19, 21), K(0, 22)], 30, 2.6, { rag: .6 }); k.hatch([K(-20, 23), K(0, 22), K(0, 66)], 70, 2.8, { rag: .6 }); k.edge(oval(K(9, 14)[0], K(9, 14)[1], 2.6, 1.8), { tone: 0, j: .1 });
    { const [x, y] = K(0, 66); k.pen([[x, y], [x + 4, y + 12], [x + 13, y + 19], [x + 5, y + 27]], { w: 1.3, tone: 0 }); for (const [u, v] of [[5, 12], [11, 20]] as const) k.edge([[x + u - 5, y + v - 3], [x + u + 5, y + v + 3], [x + u + 5, y + v - 3], [x + u - 5, y + v + 3]], { w: 1.2, tone: 0, j: .2 }); }
    // la bobine, sur son piquet
    k.edge(rect(116, 158, 130, 161), { w: 1.4, tone: 0, j: .2 }); k.edge(rect(116, 170, 130, 173), { w: 1.4, tone: 0, j: .2 }); for (let y = 162; y < 170; y += 2) k.line(118, y, 128, y + 1, { tone: 4, w: 1.3, j: .2 }); k.edge(rect(120.6, 174, 125.4, 182), { w: 1.4, tone: 0, j: .2 });
    ground(k, 181, 4, 176); k.hatch([[52, 184], [174, 184], [164, 200], [40, 200]], 3, 3.2, { rag: 14 }); k.hatch([[6, 186], [40, 186], [30, 194], [4, 194]], 3, 3.2, { rag: 6 });
  },

  // il courait ; un talon est usé
  pas_sable(k) {
    const baie: Pt[] = [[48, 128], [48, 40], ...soft([[48, 40], [58, 24], [90, 16], [122, 24], [132, 40]], 5), [132, 128]], sable = blob([[50, 128], [38, 146], [30, 170], [44, 192], [80, 204], [118, 200], [142, 184], [146, 160], [134, 142], [130, 128]], 4);
    k.outside([baie, sable], () => { bricks(k, 4, 10, 11, 18, .34); k.hatch(rect(2, 4, 176, 130), 62, 5, { rag: 16, tone: 2, keep: .5 }); });
    // les deux battants, ouverts sur la plaine
    for (const f of [-1, 1]) { const X = (u: number) => 90 + f * u, q: Pt[] = [[X(42), 36], [X(66), 26], [X(66), 158], [X(42), 128]]; k.fill(q, { rough: .7, holes: .06 }); for (const y of [58, 92, 124]) k.pen([[X(43), y], [X(65), y + 4]], { w: 1.4, tone: 3, dry: .3 }); }
    k.edge(baie, { w: 2, tone: 0 }); k.clip(baie, () => { k.chalk([[48, 14], [132, 14], [132, 98], [48, 98]], .4, 5); k.chalk(oval(90, 62, 15, 15), 1); k.edge(oval(90, 62, 16, 16), { w: 1.3, tone: 4, j: .6 }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; k.line(90 + Math.cos(a) * 21, 62 + Math.sin(a) * 21, 90 + Math.cos(a) * (i % 2 ? 27 : 33), 62 + Math.sin(a) * (i % 2 ? 27 : 33), { tone: 4, j: .4 }); } k.pen([[48, 98], [74, 95], [104, 98], [132, 96]], { w: 1.4, tone: 0 }); for (let i = 0; i < 22; i++) { const x = k.rand(50, 130), y = k.rand(97, 104); k.pen([[x, y], [x + 1, y - 4], [x + 3, y - 7]], { tone: 1, j: .3 }); } });
    // une langue de sable entre dans la salle
    k.pen(sable.slice(0, Math.round(sable.length * .92)), { w: 1.4, tone: 0, dry: .16, j: .8 }); k.spots(48, 134, 84, 60, 60, 2); k.spots(26, 176, 126, 28, 34, 1); for (const [x, y] of [[44, 160], [104, 192], [124, 156]] as const) k.pen([[x, y], [x + 9, y - 2], [x + 18, y + 1]], { tone: 2, j: .5 });
    // ses pas, du fond vers le soleil : la pointe marque, le talon à peine
    const pas = (x: number, y: number, s: number, f: number) => { k.fill(at(blob([[-3, -7], [0, -10], [3.4, -7], [3.2, -1], [1.6, 2], [-1.8, 2], [-3, -2]], 3), x, y, s, f * 7), { rough: .4, holes: .06 }); const talon = at(oval(0, 7, 2.6, 3), x, y, s, f * 7); if (f < 0) k.outside([at([[-4, 6], [1, 7.6], [-4, 9.4]], x, y, s, f * 7)], () => k.fill(talon, { rough: .2 })); else k.fill(talon, { rough: .2 }); };
    for (const [x, y, s, f] of [[70, 192, 1.5, -1], [98, 173, 1.24, 1], [79, 153, 1, -1], [97, 138, .82, 1], [84, 126, .66, -1], [95, 117, .52, 1]] as const) pas(x, y, s, f); rature(k, 'pas_sable');
  },

  // tous ceux de la file, jusqu'au bout de la plaine, ont baissé la tête
  mille_inclines(k) {
    const V: Pt = [160, 80], F: Pt = [20, 172], ou = (z: number): Pt => [V[0] + (F[0] - V[0]) / z, V[1] + (F[1] - V[1]) / z], robe: Pt[] = [[-13, 0], ...soft([[-13, 0], [-10, -14], [-11, -28], [-8, -40], [0, -47], [9, -47]], 4), [11, -40], [6, -30], [5, -18], [9, -2], [6, 1], [4, -3], [0, 2], [-3, -2], [-7, 2], [-9, -2]], cloche: Pt[] = [...soft([[-2, -21], [-5.6, -19.6], [-6.6, -13], [-7.6, -6], [-12, 0]], 4), ...soft([[12, 0], [7.6, -6], [6.6, -13], [5.6, -19.6], [2, -21]], 4)], anneau: Pt[] = oval(0, -23.4, 2.4, 2.4);
    const file = Array.from({ length: 13 }, (_, i) => 1 + i * .62 + i * i * .045).map((z, i) => { const [x, y] = ou(z), s = 1.5 / z; return { x, y, s, r: at(robe, x, y, s), c: at(at(cloche, 10, -45, .88, 152 + (i * 7) % 11 - 5), x, y, s), o: at(at(anneau, 10, -45, .88, 152 + (i * 7) % 11 - 5), x, y, s) }; }), tous = file.flatMap(f => [f.r, f.c]), sol = (x: number) => 80 + (178 - x) * .03;
    // le soleil, au ras de la terre
    k.outside(tous, () => { k.chalk([[60, 10], [177, 10], [177, 80], [60, 82]], .3, 5); k.clip([[90, 20], [178, 20], [178, 80], [90, 80]], () => { k.chalk(oval(134, 74, 20, 20), 1); k.edge(oval(134, 74, 21, 21), { w: 1.3, tone: 4, j: .6 }); for (let i = 0; i < 13; i++) { const a = Math.PI + (i + .5) / 13 * Math.PI; k.line(134 + Math.cos(a) * 26, 74 + Math.sin(a) * 26, 134 + Math.cos(a) * (i % 2 ? 34 : 42), 74 + Math.sin(a) * (i % 2 ? 34 : 42), { tone: 4, j: .4 }); } });
      k.pen([[2, sol(2)], [60, sol(60) - 1.4], [120, sol(120) + .6], [176, 80]], { w: 1.4, tone: 0, j: .5 });
      // deux rails, et l'herbe
      for (const d of [-9, 17]) k.pen([[F[0] - 18 + d, F[1] + 12 + d * .5], ou(1.6).map((v, i) => v + (i ? d * .3 : d * .5)) as Pt, ou(4).map((v, i) => v + (i ? d * .1 : d * .2)) as Pt, V], { w: 1.4, tone: 0, j: .3 });
      for (let i = 0; i < 60; i++) { const y = 84 + 118 * k.rand() ** 1.5, x = k.rand(4, 174), h = 1 + (y - 80) * .05; k.line(x, y, x + k.rand(-1, 1.6), y - h, { tone: 2, j: .2 }); } });
    // ceux qu'on ne compte plus
    for (let i = 0; i < 9; i++) { const [x, y] = ou(15 + i * 3); k.fill(oval(x, y - 3.4, 1, 3.2 - i * .16), { rough: .2, tone: 0 }); }
    for (let i = file.length - 1; i >= 0; i--) { const { x, y, s, r, c, o } = file[i]!, devant = tous.slice(0, i * 2); k.outside(devant, () => {
      if (s < .42) { k.fill(r, { rough: .3, tone: 0 }); k.fill(c, { rough: .3, tone: 0 }); return; }
      k.outside([c], () => { k.edge(r, { w: 1 + s * .7, tone: 0, j: .4 }); k.hatch(r, 84, 2.3, { rag: 1, tone: 0 }); k.hatch(at([[-13, 0], [-10, -14], [-11, -28], [-8, -40], [-1, -46], [-2, -26], [-4, 0]], x, y, s), 66, 2.2, { rag: 1, tone: 0 }); for (const u of [-3, 2]) k.pen(at([[u + 3, -42], [u, -22], [u + 1, 0]], x, y, s), { w: 1.2, tone: 0, j: .5 }); });
      k.edge(c, { w: 1 + s * .8, tone: 0, j: .3 }); k.edge(o, { w: 1 + s * .4, tone: 0, j: .1 }); k.hatch(at(at([[-7, -6], [-5.6, -19], [-1, -20], [-1, -2], [-10, -1]], 10, -45, .88, 152), x, y, s), 62, 2, { rag: .6, tone: 0 }); k.pen(at(at([[-9, -3.6], [9, -3.6]], 10, -45, .88, 152 + (i * 7) % 11 - 5), x, y, s), { w: 1.3, tone: 0, j: .2 }); }); }
    // la chaîne, de l'un à l'autre
    file.slice(0, 5).forEach((f, i) => { const g = file[i + 1]!, a: Pt = [f.x + 5 * f.s, f.y - 20 * f.s], b: Pt = [g.x - 10 * g.s, g.y - 20 * g.s]; k.outside([g.r], () => k.pen([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 7 * g.s], b], { w: 1.3 + f.s * .5, tone: 0, j: .2, dry: .14 })); });
    // devant, un seul couché ; sa cloche est posée à côté
    const corps = blob([[112, 196], [116, 188], [128, 185], [142, 187], [156, 190], [166, 196], [140, 199]], 4); k.edge(corps, { w: 1.6, tone: 0, j: .4 }); k.hatch(corps, 12, 3, { rag: 1, tone: 1 }); k.pen([[122, 187], [134, 192], [152, 194]], { tone: 0, j: .5 }); k.edge(oval(108, 193, 5, 4.6), { w: 1.5, tone: 0, j: .3 });
    k.edge(at(cloche, 160, 184, .74), { w: 1.5, tone: 0, j: .3 }); k.edge(at(anneau, 160, 184, .74), { tone: 0, j: .1 }); k.pen(at([[-9, -4], [9, -4]], 160, 184, .74), { tone: 0, j: .2 }); lampe(k, 132, 180, .56, 26); ground(k, 200, 84, 174); rature(k, 'mille_inclines');
  },
};

/** Noms que les niveaux peuvent employer aussi. */
const ALIAS: Record<string, string> = { chien: 'chien_balle', balle: 'chien_balle', echelle: 'enfant_echelle', gisants: 'laveuses', eteigneur: 'eteigneur_bougie', doigt: 'enfant_doigt', table: 'table_trois', toux: 'enfant_tousse', mains: 'mains_noires', lit: 'lit_ombre', jouets: 'jouets_jetes', porte: 'mere_porte', mere: 'mere_porte', coups: 'coups_porte', cite: 'cite_soleil', soleil: 'cite_soleil' };
export const SKETCH_IDS = Object.keys(SKETCH);
export const sketchId = (id: string): string | null => SKETCH[id] ? id : ALIAS[id] ?? null;

const drawn = new Map<string, Drawing>();
/** Déjà dessiné ? Un croquis coûte plusieurs dizaines de ms : on n'en fait qu'un à la fois. */
export const drawnYet = (id: string, life: 0 | 1 | 2) => drawn.has(id + life);
export function sketch(id: string, life: 0 | 1 | 2): Drawing {
  const key = id + life; let d = drawn.get(key); if (!d) { const k = new Ink(SKETCH_IDS.indexOf(id) + 1, life); SKETCH[id]!(k); drawn.set(key, d = k.done()); } return d;
}
export { PAGE_H, PAGE_W };
