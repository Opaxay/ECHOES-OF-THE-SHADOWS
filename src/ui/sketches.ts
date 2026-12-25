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

/** Là où il s'est repris : x0, y0, x1, y1, nombre d'allers et retours. Le papier y a été gratté (contrejour.ts). */
export const RATURES: Record<string, readonly [number, number, number, number, number]> = {
  chien_balle: [108, 186, 128, 190, 9], enfant_tousse: [92, 186, 112, 192, 8], temoin: [136, 188, 158, 194, 9], laveuses: [103, 180, 123, 187, 8], enfant_doigt: [96, 88, 110, 94, 7], coups_porte: [81, 52, 103, 58, 9],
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
    k.outside([bell], () => {
      k.edge(robe, { w: 1.6, tone: 0 }); k.pen([[72, 84], [66, 110], [68, 150], [58, 202]], { j: 1 }); k.pen([[84, 84], [86, 120], [80, 160], [84, 203]], { j: 1 }); k.pen([[100, 84], [106, 116], [102, 160], [112, 203]], { j: 1 });
      k.hatch([[104, 84], [122, 92], [124, 130], [136, 190], [138, 204], [112, 204], [103, 160], [107, 116]], 74, 2.4, { tone: 0, rag: 2 }); k.hatch([[68, 90], [82, 88], [84, 130], [78, 160], [64, 180], [68, 150]], 82, 4, { rag: 4 }); k.hatch([[34, 190], [60, 186], [84, 203], [32, 204]], 64, 2.6, { tone: 1, rag: 2 });
    });
    // ses bras descendent trop bas
    k.pen([[50, 96], [38, 124], [36, 150]], { w: 1.4, tone: 0 }); k.pen([[60, 104], [50, 128], [46, 150]], { w: 1.4, tone: 0 }); for (const [x, l] of [[36, 17], [39.5, 21], [43, 20], [46, 14]] as const) k.pen([[x, 149], [x - 1, 149 + l * .6], [x + 1, 149 + l]], { w: 1.5, tone: 0, j: .5 });
    k.pen([[126, 100], [138, 126], [139, 152]], { w: 1.4, tone: 0 }); for (const [x, l] of [[131, 14], [134.5, 20], [138, 21], [141, 15]] as const) k.pen([[x, 150], [x, 150 + l * .6], [x - 1, 150 + l]], { w: 1.5, tone: 0, j: .5 });
    k.edge(bell, { w: 2, tone: 0, j: .5 }); const B = (p: Pt[]) => at(p, 86, 78, 1.06, -17); k.pen(B([[-29, -8], [0, -3], [29, -8]]), { tone: 0 }); k.pen(B([[-27, -12], [0, -7], [27, -12]])); k.pen(B([[-21, -36], [0, -32], [21, -36]]));
    k.hatch(B([[4, 2], [32, -1], [26, -14], [22, -34], [12, -48], [3, -51]]), 66, 1.9, { tone: 0, rag: .8 }); k.hatch(B([[-6, 0], [6, 2], [6, -48], [-2, -44]]), 66, 3.2, { rag: 2 }); k.pen(B([[-14, -44], [-18, -30], [-21, -16]]), { tone: 3, w: 2 });
    k.fill(B(oval(0, 3.6, 25, 2.6)), { rough: .2 }); k.pen(B([[0, 2], [1, 11]]), { w: 2.4, tone: 0, j: .2 });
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
