/**
 * LA PLANCHE : toute la cité vue d'en haut, dessinée à la plume et au lavis sur le papier du livre. Aucun mot.
 * Le nord est en haut, la lumière vient de la plaine : les façades qu'on voit sont à l'ombre, les toits sont clairs, les ombres s'ouvrent en éventail.
 * On dessine du fond vers l'avant ; chaque chose efface ce qu'elle cache. L'ordre des points est gardé, pour regarder la plume travailler.
 */
import { clamp, fbm, hash, noise, rng, type Ouvrage } from './gfx';
import { cross, Ink, oval, rect, soft, type PenOpts, type Pt, type Tone } from './ink';

export const CITE_W = 1356, CITE_H = 624;
/** d'où vient toute la lumière */
export const FOYER = { x: 700, y: 58 };
/** Repères de la planche, en px : ce que le trajet doit rejoindre. */
export const LIEU = {
  puits: { x: 338, y: 532 }, lavoir: { x: 524, y: 540 }, maison: { x: 690, y: 528 }, terrasse: { x: 808, y: 540 }, toits: { x: 938, y: 452 }, cour: { x: 806, y: 424 }, arche: { x: 584, y: 432 }, place: { x: 492, y: 408 },
  dortoir: { x: 398, y: 372 }, fonderie: { x: 330, y: 334 }, theatre: { x: 598, y: 344 }, grenier: { x: 836, y: 338 }, atelier: { x: 902, y: 352 }, porte: { x: 706, y: 276 }, eteignoir: { x: 634, y: 150 },
} as const;
const L = LIEU, F = FOYER;

/** Le fond du puits : d'où l'on part, où l'on revient, et ce qu'il y a à douze pas. */
export const TAS = { x: L.puits.x + 11, y: L.puits.y - 2 }, PETIT = { x: TAS.x - 21, y: TAS.y };

/**
 * LE CHEMIN, lieu après lieu. `rue` : les pas entre le lieu d'avant et celui-ci. `defaut` : ce qu'on y dessine si la partie n'en a rien gardé.
 * `carte` : px de la salle -> px de la planche. Sans elle, le trajet gardé est cadré tel quel dans `boite`.
 * `dos` : là où l'on s'arrête un moment, si la partie ne dit pas où. `id` est celui du niveau ; les passages sans niveau à eux n'ont jamais de trace.
 */
export interface Etape { id: string; rue: Pt[]; defaut: Pt[]; carte?: (x: number, y: number) => Pt; boite?: [number, number, number, number]; dos?: Pt }
export const ETAPES: Etape[] = [
  { id: 'puits', rue: [[TAS.x, TAS.y]], carte: (x, y) => [TAS.x + (x - 384) * .109, TAS.y + (y - 216) * .18], defaut: [[344, 536], [335, 538], [PETIT.x + 1, PETIT.y + 2], [324, 540], [338, 547], [356, 545], [366, 537], [369, 530]] },
  { id: 'lavoir', rue: [[371, 514], [398, 522], [418, 540], [446, 546], [472, 538]], carte: (x, y) => [474 + x * .1, 512 + y * .1], defaut: [[482, 531], [494, 541], [512, 536], [523, 545], [530, 538], [548, 542], [560, 534], [569, 528]] },
  { id: 'seuil', rue: [[590, 540], [612, 548], [640, 542], [668, 538]], carte: (x, y) => [656 + x * .078, 500 + y * .1], defaut: [[680, 530], [664, 526], [673, 519], [696, 521], [690, 528], [706, 524], [712, 517]] },
  { id: 'dehors', rue: [[718, 538], [736, 548]], carte: (x, y) => [736 + x * .14, 460 + y * .36], defaut: [[752, 547], [774, 541], [788, 537], [806, 545], [830, 547], [858, 541], [878, 545]] },
  { id: 'toits', rue: [[891, 528], [900, 504], [911, 476], [905, 464]], carte: (x, y) => [900 + x * .09, 428 + y * .1], defaut: [[916, 458], [928, 463], [940, 452], [954, 456], [966, 447], [950, 441], [934, 445]] },
  { id: 'cour', rue: [[906, 452], [880, 462], [838, 458], [790, 456], [768, 446]], carte: (x, y) => [766 + x * .1, 404 + y * .12], defaut: [[776, 436], [790, 432], [808, 438], [826, 435], [812, 430], [800, 434], [834, 428]], dos: [811, 434] },
  { id: 'arche', rue: [[850, 440], [846, 452], [800, 460], [740, 458], [708, 450]], carte: (x, y) => x > 1184 ? [492 + (1458 - x) * .12, 372 + y * .135] : [712 - x * .123, 412 + y * .085], defaut: [[690, 444], [672, 448], [650, 441], [628, 443], [606, 437], [584, 434], [560, 430], [530, 426], [500, 424], [492, 407]] },
  { id: 'dortoir', rue: [[470, 402], [450, 392], [428, 384]], boite: [370, 348, 428, 372], defaut: [[418, 376], [408, 366], [390, 364], [378, 368], [386, 357], [374, 353]] },
  { id: 'fonderie', rue: [[362, 350]], boite: [304, 314, 356, 336], defaut: [[350, 340], [338, 332], [322, 336], [310, 330], [324, 324], [342, 326], [352, 332]] },
  { id: 'lampes', rue: [[366, 336]], boite: [372, 316, 420, 336], defaut: [[380, 330], [394, 326], [406, 332], [416, 324]], dos: [406, 331] },
  { id: 'coulisses', rue: [[440, 330], [490, 338], [530, 342], [548, 330]], boite: [554, 308, 582, 326], defaut: [[562, 322], [572, 314], [580, 320]] },
  { id: 'salle', rue: [[586, 326]], boite: [576, 326, 622, 350], defaut: [[592, 334], [604, 344], [620, 338], [608, 330], [598, 324]], dos: [604, 340] },
  { id: 'dessous', rue: [[604, 318]], boite: [600, 306, 640, 322], defaut: [[616, 312], [630, 316], [640, 310]] },
  { id: 'grenier', rue: [[654, 330], [668, 351], [700, 346], [740, 341], [782, 346]], boite: [796, 308, 878, 340], defaut: [[800, 342], [818, 334], [806, 324], [832, 318], [856, 324], [848, 336], [872, 338]] },
  { id: 'atelier', rue: [[886, 346]], boite: [892, 336, 916, 354], defaut: [[896, 350], [908, 346], [900, 342], [912, 351]], dos: [903, 348] },
  { id: 'porte', rue: [[908, 362], [870, 356], [816, 352], [776, 336], [752, 312], [724, 304]], boite: [690, 272, 722, 300], defaut: [[712, 298], [698, 294], [716, 288], [706, 280], [706, 268]] },
  { id: 'route', rue: [[706, 262]], boite: [712, 186, 792, 256], defaut: [[724, 246], [752, 236], [744, 222], [772, 214], [788, 198], [766, 190], [742, 196]] },
  { id: 'attelage', rue: [[716, 190]], boite: [600, 104, 690, 182], defaut: [[690, 178], [672, 168], [674, 150], [664, 128], [676, 112]] },
  { id: 'fenetre', rue: [[688, 100]], boite: [676, 66, 724, 92], defaut: [[698, 96], [712, 90], [702, 82], [700, 74]] },
  // au retour, par l'autre côté de la ville
  { id: 'murs', rue: [[708, 84], [726, 104], [730, 150], [716, 206], [708, 262], [704, 292], [676, 300]], boite: [270, 292, 640, 330], defaut: [[628, 298], [560, 301], [500, 298], [430, 302], [376, 298], [300, 312], [272, 322]] },
  { id: 'gradins', rue: [[252, 348], [258, 392], [296, 428], [360, 444], [430, 450], [500, 452], [560, 448]], boite: [576, 434, 626, 470], defaut: [[584, 440], [598, 448], [612, 456], [620, 468]] },
  { id: 'foyer', rue: [[628, 488], [638, 520], [644, 540]], /* la rue devant la porte, puis la même salle que `seuil` */ carte: (x, y) => y > 400 ? [644 + x * .055, 534 + (y - 560) * .1] : [656 + x * .078, 500 + y * .1], defaut: [[676, 536], [688, 532], [690, 520], [672, 518], [702, 522], [694, 529]] },
  { id: 'retour', rue: [[676, 540], [640, 548], [600, 546], [574, 534]], boite: [482, 524, 568, 552], defaut: [[552, 538], [528, 541], [500, 535], [484, 538]] },
  { id: 'fond', rue: [[466, 544], [430, 548], [402, 534], [384, 520], [373, 515], [370, 528]], carte: (x, y) => [TAS.x + (x - 384) * .109, TAS.y + (y - 216) * .18], defaut: [[365, 534], [358, 535]] },
];
/** Tout ce qu'on parcourt sans rien savoir du joueur : on n'y bâtit pas. */
export const RUES: Pt[][] = [ETAPES.flatMap(e => [...e.rue, ...e.defaut])];

export class Planche extends Ink {
  /** 0 : papier nu, sinon ton + 1 */
  readonly encre = new Uint8Array(CITE_W * CITE_H);
  readonly lavis = new Uint8Array(CITE_W * CITE_H);
  /** rang du trait qui a posé ce point, et les points dans l'ordre */
  readonly rang = new Int32Array(CITE_W * CITE_H); readonly suite: number[] = [];
  override point(x: number, y: number, t: Tone) { if (x < 0 || y < 0 || x >= CITE_W || y >= CITE_H) return; const i = y * CITE_W + x; this.encre[i] = t + 1; this.rang[i] = this.suite.length; this.suite.push(i); }
  private lignes(poly: Pt[], f: (i: number, x: number, y: number) => void) {
    const ys = poly.map(p => p[1]); for (let y = Math.max(0, Math.round(Math.min(...ys))); y <= Math.min(CITE_H - 1, Math.max(...ys)); y++) { const xs = cross(poly, y + .5); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.round(xs[k]!)); x < Math.min(CITE_W, Math.round(xs[k + 1]!)); x++) f(y * CITE_W + x, x, y); }
  }
  /** Papier neuf dans cette forme : elle est devant. */
  gomme(poly: Pt[]) { this.lignes(poly, i => { this.encre[i] = 0; this.lavis[i] = 0; }); return this; }
  /** Encre diluée, 0..1 ; elle s'accumule. */
  laver(poly: Pt[], k: number) { this.lignes(poly, i => { this.lavis[i] = Math.min(255, this.lavis[i]! + k * 255); }); return this; }
  /** Les traits presque droits, des milliers de murs et de tuiles, prennent un chemin bien plus court. */
  override pen(pts: Pt[], o: PenOpts = {}) { if (o.straight && o.taper === false && (o.j ?? 1) < .3) { this.trait(pts, o); return this; } return super.pen(pts, o); }
  trait(pts: Pt[], o: PenOpts = {}) {
    const t = o.tone ?? 1, w = o.w ?? 1, s = ++this.brin; for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!, [bx, by] = pts[i]!, dx = bx - ax, dy = by - ay, l = Math.max(Math.abs(dx), Math.abs(dy)), n = Math.max(1, Math.ceil(l)), raide = Math.abs(dy) > Math.abs(dx);
      // la main dévie d'un cheveu sur les longs traits, jamais sur les courts
      for (let k = i === 1 ? 0 : 1; k <= n; k++) { const u = k / n, d = l > 9 ? (noise(k * .09, s, 3) - .5) * 1.5 * Math.min(1, k * .2, (n - k) * .2) : 0; if (o.dry && hash(k >> 2, s, 21) < o.dry) continue; this.nib(Math.round(ax + dx * u + (raide ? d : 0)), Math.round(ay + dy * u + (raide ? 0 : d)), w, t); }
    }
  }
  private brin = 0;
}

/** Les deux du fond, tournés l'un vers l'autre. `[image, colonne et rang qui tombent sur son point]` */
const GRAND = ['..........###', '........######', '.......########', '.......#..#####', '.......#...####', '.......##.#####', '........######', '.......#######', '..#############', '#####..########', '##.....########', '.......########', '......#########', '......##########', '......##########', '.....###########', '.....####.######', '......###..###', '.....####.####'];
const MENU = ['..#.#', '.####', '######', '######', '.####', '..##..##', '.######', '.####', '.####', '######', '.#..#', '##..#'];
const DEUX = ([[GRAND, TAS, 10], [MENU, PETIT, 3]] as const).flatMap(([l, q, c]) => l.flatMap((r, j) => [...r].flatMap((s, i): Pt[] => (s === '#' ? [[q.x + i - c, q.y + 3 + j - l.length]] : []))));
/** ce qu'aucun fil ne recouvre */
export const DEVANT: ReadonlySet<number> = new Set(DEUX.map(([x, y]) => y * CITE_W + x));

/** direction de l'ombre en un point : à l'opposé du foyer */
const ombre = (x: number, y: number): Pt => { const d = Math.hypot(x - F.x, y - F.y) || 1; return [(x - F.x) / d, (y - F.y) / d]; };
const FIN: PenOpts = { j: .22, straight: true, taper: false };
const trait = (p: Planche, pts: Pt[], o: PenOpts = {}) => { p.trait(pts, o); };

type Genre = 'tuile' | 'plat' | 'pignon' | 'dome' | 'tour' | 'ruine';
/** Une maison : façade à l'ombre, toit clair. (x, y) : milieu du pied de la façade. */
function maison(p: Planche, x: number, y: number, w: number, h: number, genre: Genre, s: number) {
  const x0 = Math.round(x - w / 2), x1 = Math.round(x + w / 2), haut = y - h, r = genre === 'tour' ? 3 : genre === 'plat' ? 4 + (s % 3) : 5 + (s % 3), [ox, oy] = ombre(x, y), l = h * .8 + 3;
  // l'ombre couchée au sol, puis la place qu'on prend
  const portee: Pt[] = [[x0, y], [x1, y], [x1 + ox * l, y + Math.max(2, oy * l)], [x0 + ox * l, y + Math.max(2, oy * l)]]; p.laver(portee, .2);
  const toit: Pt[] = genre === 'pignon' ? [[x0 - 1, haut + 1], [x, haut - r], [x1 + 1, haut + 1]] : genre === 'tuile' ? [[x0 - 1, haut], [x0 + 2, haut - r], [x1 - 2, haut - r], [x1 + 1, haut]] : genre === 'ruine' ? [[x0, haut], [x0, haut - 3], [x0 + w * .3, haut + 2], [x0 + w * .5, haut - 1], [x0 + w * .7, haut + 4], [x1, haut + 1], [x1, haut + 3]] : [[x0, haut], [x0, haut - r], [x1, haut - r], [x1, haut]];
  const facade = rect(x0, haut, x1, y); p.gomme(facade).gomme(toit); p.laver(facade, .3 + .1 * hash(s, 3));
  trait(p, [[x0, y], [x0, haut]], { tone: 0 }); trait(p, [[x1, haut], [x1, y]], { tone: 0 }); if (hash(s, 5) < .7) trait(p, [[x0, y], [x1, y]], { tone: 1, dry: .3 });
  trait(p, [...toit, toit[0]!], { tone: 0 });
  if (genre === 'tuile') for (let k = x0 + 3; k < x1 - 1; k += 2) if (hash(k, s) < .55) trait(p, [[k, haut - 1 - hash(k, s, 2) * 2], [k, haut - r + 2 + hash(k, s, 1)]], { tone: 3 });
  if (genre === 'plat' && hash(s, 8) < .5) trait(p, [[x0 + 2, haut - r + 2], [x1 - 2, haut - r + 2]], { tone: 3 });
  if (genre === 'dome') { const c = oval(x, haut - r + 1, w * .33, w * .36, 0, Math.PI, Math.PI * 2); p.gomme(c); trait(p, c, { tone: 0 }); p.laver(oval(x + w * .12 * Math.sign(ox), haut - r, w * .17, w * .3, 0, Math.PI, Math.PI * 2), .16); trait(p, [[x, haut - r - w * .36], [x, haut - r - w * .36 - 3]], { tone: 0 }); }
  if (genre === 'tour') { trait(p, [[x0 - 1, haut + 3], [x1 + 1, haut + 3]], { tone: 1 }); p.gomme([[x0 - 1, haut - r], [x, haut - r - 6], [x1 + 1, haut - r]]); trait(p, [[x0 - 1, haut - r], [x, haut - r - 6], [x1 + 1, haut - r]], { tone: 0 }); p.fill(rect(x - 1, haut + 5, x + 1, haut + 9), { rough: 0 }); }
  // fenêtres et porte
  const cols = Math.max(1, Math.floor((w - 3) / 5)), rangs = Math.max(1, Math.floor((h - 3) / 6)); for (let j = 0; j < rangs; j++) for (let i = 0; i < cols; i++) { if (hash(s + i * 7, j, 11) < .2) continue; const X = Math.round(x0 + (i + .5) * w / cols), Y = Math.round(haut + 3 + j * 6); p.line(X, Y, X, Y + 1, { ...FIN, j: 0, tone: 0 }); }
  if (h > 9 && hash(s, 21) < .6) { const X = Math.round(x0 + w * (.25 + .5 * hash(s, 22))); p.fill(rect(X - 1, y - 4, X + 1, y), { rough: 0 }); }
  // la façade la plus sombre reçoit quelques hachures
  if (hash(s, 9) < .4) p.hatch(rect(x0 + 1, haut + 1, x1, y), 90, 2.6, { tone: 3, j: .1, rag: 1.5, keep: .8 });
  if (genre === 'tuile' && hash(s, 14) < .35) { const X = Math.round(x0 + 3 + hash(s, 15) * (w - 6)); p.gomme(rect(X, haut - r - 3, X + 2, haut - r + 1)); trait(p, [[X, haut - r + 1], [X, haut - r - 3], [X + 2, haut - r - 3], [X + 2, haut - r + 1]], { tone: 0 }); }
}
function arbre(p: Planche, x: number, y: number, h: number, s: number, pointu = false) {
  const [ox, oy] = ombre(x, y); p.laver(oval(x + ox * 5, y + oy * 3, 6, 2), .18);
  const c = pointu ? soft([[x, y - h], [x + 2.4, y - h * .45], [x, y - 1], [x - 2.4, y - h * .45], [x, y - h]], 4) : oval(x, y - h * .62, h * .4, h * .38); p.gomme(c); p.pen(c, { j: .7, tone: 1, straight: true }); p.laver(pointu ? c.filter(q => q[0] >= x - .5) : oval(x + 1, y - h * .5, h * .28, h * .26), .22);
  p.hatch(c, 70, 2.2, { tone: 2, j: .2, keep: .55 }); if (!pointu) trait(p, [[x, y], [x, y - h * .3]], { tone: 0 }); if (hash(s, 2) < .5) trait(p, [[x - 2, y], [x + 3, y]], { tone: 3 });
}

/** distance d'un point à une ligne brisée */
export function ecart(l: readonly Pt[], x: number, y: number) { let m = 1e9; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1]!, [bx, by] = l[i]!, dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)); m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return m; }

// ───── les lieux ─────
/** Le puits : des anneaux qui se resserrent, et tout au fond un peu de sol. */
function puits(p: Planche) {
  const { x, y } = L.puits, [ox, oy] = ombre(x, y), RX = 66, RY = 45; p.laver(oval(x + ox * 14, y + oy * 9, RX + 6, RY + 4), .16);
  p.gomme(oval(x, y, RX + 7, RY + 5)); p.pen(oval(x, y, RX + 7, RY + 5), { j: .5, straight: true, tone: 0, w: 1.4 });
  // la margelle, pierre par pierre
  for (let k = 0; k < 30; k++) { const a = k / 30 * 6.283 + .05; trait(p, [[x + Math.cos(a) * (RX + 1), y + Math.sin(a) * (RY + 1)], [x + Math.cos(a) * (RX + 6.5), y + Math.sin(a) * (RY + 4.6)]], { tone: 1 }); }
  // de haut en bas, chaque anneau un peu plus petit, un peu plus noir ; le fond, lui, est éclairé
  const N = 7; for (let k = 0; k <= N; k++) { const t = k / N, q = 1 - .38 * t ** .85, dy = t * 3; p.laver(oval(x, y + dy, RX * q, RY * q), k === N ? 0 : .085); p.pen(oval(x, y + dy, RX * q, RY * q), { j: .35, straight: true, tone: k % 2 ? 1 : 0, dry: k && k < N ? .24 : 0, w: k === N ? 1.4 : 1 });
    if (k < N) for (let i = 0; i < 26 - k; i++) { const a = (i + (k % 2) * .5) / (26 - k) * 6.283, q2 = 1 - .38 * ((k + 1) / N) ** .85, d2 = (k + 1) / N * 3; trait(p, [[x + Math.cos(a) * RX * q, y + dy + Math.sin(a) * RY * q], [x + Math.cos(a) * RX * q2, y + d2 + Math.sin(a) * RY * q2]], { tone: k > 3 ? 1 : 2, dry: .15 }); } }
  const fond = oval(x, y + 3, RX * .62, RY * .62); p.gomme(fond); p.pen(fond, { j: .3, straight: true, tone: 0, w: 1.5 }); p.laver(oval(x - ox * 4, y + 3 - 3, RX * .62, RY * .36, 0, Math.PI, Math.PI * 2), .3);
  for (let i = 0; i < 22; i++) { const a = p.rand(0, 6.283), d = p.rand(.5, .95); p.line(x + Math.cos(a) * RX * .56 * d, y + 3 + Math.sin(a) * RY * .5 * d, x + Math.cos(a) * RX * .56 * d + p.rand(2, 5), y + 3 + Math.sin(a) * RY * .5 * d, { ...FIN, tone: 3 }); }
  // un grand, un petit, l'un contre l'autre ou presque. Point par point : à cette taille, un trait de plume ne ferait qu'une tache
  for (const [q, k] of [[TAS, 1], [PETIT, .6]] as const) p.laver(oval(q.x + 2 + ox * 5 * k, q.y + 2, 10 * k, 2.6 * k), .3);
  for (const o of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const [x, y] of DEUX) p.gomme(rect(x + o[0], y + o[1], x + o[0] + 1, y + o[1] + 1)); for (const [x, y] of DEUX) p.point(x, y, 0);
  // l'échelle à laquelle il manque un barreau
  const e: Pt = [x + 36, y - 22]; trait(p, [[e[0], e[1] - 6], [e[0] - 7, e[1] + 12]], { tone: 0 }); trait(p, [[e[0] + 5, e[1] - 5], [e[0] - 3, e[1] + 14]], { tone: 0 }); for (let k = 0; k < 5; k++) if (k !== 2) trait(p, [[e[0] - k * 1.5, e[1] - 4 + k * 3.8], [e[0] + 4.6 - k * 1.5, e[1] - 3 + k * 3.8]], { tone: 0 });
}
/** Le lavoir : un toit ouvert sur deux bassins, des piliers, l'eau qui s'en va. */
function lavoir(p: Planche) {
  const { x, y } = L.lavoir, W = 56, x0 = x - W, x1 = x + W, h = 17; const [ox] = ombre(x, y); p.laver([[x0, y + 22], [x1, y + 22], [x1 + ox * 14, y + 33], [x0 + ox * 14, y + 33]], .2);
  p.gomme(rect(x0 - 2, y - 30, x1 + 2, y + 22));
  // toit en couronne
  const dehors: Pt[] = rect(x0 - 2, y - 30, x1 + 2, y + 6), dedans: Pt[] = rect(x0 + 15, y - 21, x1 - 15, y - 3); p.edge(dehors, { ...FIN, tone: 0, w: 1.4 }); p.edge(dedans, { ...FIN, tone: 0 }); [[0, 0], [1, 1], [2, 2], [3, 3]].forEach(([a, b]) => { trait(p, [dehors[a!]!, dedans[b!]!], { tone: 1 }); });
  for (let k = x0 + 2; k < x1; k += 3) { if (k > x0 + 15 && k < x1 - 15) trait(p, [[k, y - 29], [k, y - 22 - hash(k, 4) * 3]], { tone: 3 }); if (hash(k, 1) < .75) trait(p, [[k, y + 5], [k, y - 2 + hash(k, 2) * 4]], { tone: 3 }); }
  for (let k = y - 27; k < y + 4; k += 3) { trait(p, [[x0, k], [x0 + 8 + hash(k, 5) * 4, k]], { tone: 3 }); trait(p, [[x1, k], [x1 - 8 - hash(k, 6) * 4, k]], { tone: 3 }); }
  p.laver(dedans, .16); for (const [a, b] of [[x0 + 19, x - 5], [x + 5, x1 - 19]] as const) { const bassin = rect(a, y - 17, b, y - 7); p.edge(bassin, { ...FIN, tone: 0 }); p.laver(bassin, .22); for (let k = 0; k < 7; k++) { const X = p.rand(a + 2, b - 9), Y = y - 15 + Math.floor(p.rand(0, 7)); p.line(X, Y, X + p.rand(3, 8), Y, { ...FIN, tone: 2 }); } }
  // l'arcade
  p.laver(rect(x0, y + 6, x1, y + 6 + h - 1), .3); trait(p, [[x0, y + 6], [x0, y + 22], [x1, y + 22], [x1, y + 6]], { tone: 0, w: 1.4 });
  for (let k = 0; k < 7; k++) { const X = x0 + 8 + k * 16; p.fill([[X - 4, y + 21], [X - 4, y + 14], ...oval(X, y + 14, 4.5, 4.5, 0, Math.PI, Math.PI * 2), [X + 4, y + 14], [X + 4, y + 21]], { rough: 0, holes: .12 }); }
}
/** La maison, tout en haut, et sa terrasse. Deux losanges dans les volets. */
function demeure(p: Planche) {
  const { x, y } = L.maison, W = 38, x0 = x - W, x1 = x + W, h = 33, haut = y - h + 6, pied = y + 6, [ox] = ombre(x, y); p.laver([[x0, pied], [x1, pied], [x1 + ox * 20, pied + 20], [x0 + ox * 20, pied + 20]], .2);
  const toit: Pt[] = [[x0 - 4, haut], [x0 + 7, haut - 19], [x1 - 7, haut - 19], [x1 + 4, haut]]; p.gomme(rect(x0, haut, x1, pied)).gomme(toit); p.laver(rect(x0, haut, x1, pied), .3);
  trait(p, [[x0, haut], [x0, pied], [x1, pied], [x1, haut]], { tone: 0, w: 1.4 }); trait(p, [...toit, toit[0]!], { tone: 0, w: 1.4 });
  for (let j = 0; j < 4; j++) { const Y = haut - 3 - j * 4; for (let k = x0 - 1 + j * 2.6; k < x1 + 1 - j * 2.6; k += 3.4) if (hash(k * 3, j) < .8) p.pen([[k, Y], [k + 1.6, Y + 1.7], [k + 3.2, Y]], { ...FIN, tone: hash(k, j, 3) < .3 ? 2 : 3 }); }
  p.gomme(rect(x + 14, haut - 28, x + 21, haut - 14)); trait(p, [[x + 14, haut - 14], [x + 14, haut - 28], [x + 21, haut - 28], [x + 21, haut - 14]], { tone: 0 }); p.laver(rect(x + 18, haut - 28, x + 21, haut - 14), .3);
  for (const X of [x - 23, x + 23]) { p.edge(rect(X - 6, haut + 6, X + 6, haut + 17), { ...FIN, tone: 0 }); trait(p, [[X, haut + 6], [X, haut + 17]], { tone: 0 }); for (const k of [-3, 3]) for (const [u, v] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]] as const) p.line(X + k + u, haut + 11 + v, X + k + u, haut + 11 + v, { ...FIN, j: 0, tone: 0 }); }
  p.gomme([[x - 6, pied], [x - 6, haut + 15], [x, haut + 11], [x + 6, haut + 15], [x + 6, pied]]); p.pen([[x - 6, pied], [x - 6, haut + 15], [x, haut + 11], [x + 6, haut + 15], [x + 6, pied]], { ...FIN, tone: 0, w: 1.4 }); p.hatch(rect(x - 5, haut + 15, x + 6, pied), 90, 2.4, { tone: 1, j: .1, rag: .5 });
  p.hatch(rect(x0 + 1, haut + 1, x1, haut + 5), 0, 2, { tone: 2, j: .2, keep: .7 });
}
function terrasse(p: Planche) {
  const { x, y } = L.terrasse, x0 = x - 74, x1 = x + 78, y0 = y - 13, y1 = y + 16; p.gomme(rect(x0, y0 - 5, x1, y1 + 9)); p.laver(rect(x0, y1, x1, y1 + 9), .34); p.laver(rect(x0, y1 + 9, x1, y1 + 16), .12);
  // dalles
  p.clip(rect(x0 + 1, y0 + 2, x1 - 1, y1), () => { for (let j = 0; j < 4; j++) for (let k = x0 - 4 + j * 5; k < x1; k += 13) if (hash(k, j) < .75) p.pen([[k, y0 + 5 + j * 7], [k + 6, y0 + 4 + j * 7 + hash(k, 3) * 2], [k + 10, y0 + 8 + j * 7], [k + 8, y0 + 11 + j * 7]], { j: .5, tone: 3 }); });
  // balustrade, avec sa brèche
  for (let k = x0 + 1; k < x1; k += 4) { if (k > x - 22 && k < x - 9) continue; trait(p, [[k, y0 - 3], [k, y0 + 2]], { tone: 1 }); } for (const [a, b] of [[x0, x - 23], [x - 8, x1]] as const) { trait(p, [[a, y0 - 4], [b, y0 - 4]], { tone: 0 }); trait(p, [[a, y0 + 2], [b, y0 + 2]], { tone: 1 }); }
  trait(p, [[x0, y1], [x1, y1]], { tone: 0, w: 1.4 }); trait(p, [[x1, y0 - 4], [x1, y1 + 9]], { tone: 0 }); for (let j = 0; j < 2; j++) for (let k = x0 + j * 6; k < x1; k += 12) { trait(p, [[k, y1 + 1 + j * 4], [k, y1 + 4 + j * 4]], { tone: 2 }); trait(p, [[k, y1 + 4 + j * 4], [k + 11, y1 + 4 + j * 4]], { tone: 2, dry: .2 }); }
  // l'arbre aux lampes
  const X = x + 28, Y = y + 4; p.laver(oval(X + 12, Y + 7, 18, 4), .16); p.pen([[X, Y], [X - 1, Y - 10], [X + 1, Y - 17]], { w: 2, tone: 0, j: .3 });
  for (const [dx, dy, l] of [[-15, -30, 6], [-9, -37, 5], [1, -40, 0], [9, -36, 4], [17, -29, 7], [-18, -22, 4], [19, -20, 5]] as const) { p.pen([[X, Y - 13], [X + dx * .45, Y + dy * .62], [X + dx, Y + dy]], { tone: 0, j: .5 }); p.pen([[X + dx * .5, Y + dy * .66], [X + dx * .8 + 3, Y + dy * .6]], { tone: 1, j: .4 }); if (l) { trait(p, [[X + dx, Y + dy], [X + dx, Y + dy + l]], { tone: 2 }); p.fill(rect(X + dx - 1, Y + dy + l, X + dx + 2, Y + dy + l + 3), { rough: 0 }); } }
}
/** Des marches : deux rampes et des traits serrés. */
function marches(p: Planche, l: Pt[], w: number, pas = 3) {
  for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1]!, [bx, by] = l[i]!, n = Math.hypot(bx - ax, by - ay), nx = (by - ay) / n * w, ny = -(bx - ax) / n * w; p.gomme([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]);
    for (let d = 0; d < n; d += pas) { const t = d / n, X = ax + (bx - ax) * t, Y = ay + (by - ay) * t; trait(p, [[X - nx, Y - ny], [X + nx, Y + ny]], { tone: 1 }); } for (const s of [-1, 1]) trait(p, [[ax + nx * s, ay + ny * s], [bx + nx * s, by + ny * s]], { tone: 0 }); }
}
/** La cour : quatre murs, du linge, une barque au sec. */
function cour(p: Planche) {
  const { x, y } = L.cour; p.gomme(rect(x - 48, y - 16, x + 48, y + 20)); for (let i = 0; i < 26; i++) { const X = p.rand(x - 44, x + 40), Y = p.rand(y - 8, y + 17); p.pen([[X, Y], [X + 2, Y - 1], [X + 4, Y]], { ...FIN, tone: 3 }); }
  for (const [dx, w, g] of [[-37, 21, 'tuile'], [-15, 19, 'plat'], [8, 23, 'tuile'], [34, 24, 'tuile']] as const) maison(p, x + dx, y - 12, w, 19, g, 300 + dx);
  // le grand drap, une perche de chaque côté
  trait(p, [[x - 16, y + 12], [x - 16, y - 9]], { tone: 0 }); trait(p, [[x + 13, y + 12], [x + 13, y - 9]], { tone: 0 }); const drap: Pt[] = [[x - 15, y - 8], [x + 12, y - 8], [x + 12, y + 6], [x + 4, y + 8], [x - 6, y + 6], [x - 15, y + 8]]; p.gomme(drap); p.edge(drap, { ...FIN, tone: 0 }); for (const k of [-9, -2, 6]) p.line(x + k, y - 6, x + k - 1, y + 5, { ...FIN, tone: 3, dry: .2 });
  // la barque sur ses tréteaux
  const b: Pt[] = soft([[x + 20, y + 6], [x + 26, y + 11], [x + 38, y + 11], [x + 45, y + 4]], 5); p.gomme([...b, [x + 20, y + 6]]); p.pen([...b, [x + 20, y + 6]], { ...FIN, tone: 0, w: 1.4 }); p.laver([...b], .3); trait(p, [[x + 32, y + 6], [x + 33, y - 9]], { tone: 0 }); for (const k of [26, 38]) { trait(p, [[x + k, y + 11], [x + k - 2, y + 15]], { tone: 1 }); trait(p, [[x + k, y + 11], [x + k + 2, y + 15]], { tone: 1 }); }
}
/** L'arche et, derrière, une place semée de pierres devant un grand mur. */
function arche(p: Planche) {
  const { x, y } = L.arche, h = 30; p.gomme(rect(x - 17, y - h, x + 17, y + 2)); p.laver(rect(x - 17, y - h, x + 17, y + 2), .26); const o: Pt[] = [[x - 9, y + 2], [x - 9, y - 11], ...oval(x, y - 11, 9, 10, 0, Math.PI, Math.PI * 2), [x + 9, y - 11], [x + 9, y + 2]];
  p.gomme(o); p.pen(o, { ...FIN, tone: 0, w: 1.4 }); trait(p, [[x - 17, y + 2], [x - 17, y - h], [x + 17, y - h], [x + 17, y + 2]], { tone: 0, w: 1.4 }); for (let k = -17; k < 17; k += 5) { p.gomme(rect(x + k, y - h - 3, x + k + 3, y - h + 1)); p.edge(rect(x + k, y - h - 3, x + k + 3, y - h), { ...FIN, tone: 0 }); }
  for (let j = 0; j < 5; j++) for (const k of [-15, -12, 11, 14]) if (hash(k, j) < .7) trait(p, [[x + k, y - h + 5 + j * 5], [x + k + 3, y - h + 5 + j * 5]], { tone: 2 });
  p.line(x - 10, y - 5, x + 10, y - 6, { ...FIN, tone: 0, w: 1.8 });
}
function place(p: Planche) {
  const { x, y } = L.place, mur = y - 12; p.gomme(oval(x, y + 6, 58, 20)); for (let i = 0; i < 190; i++) { const a = p.rand(0, 6.283), d = Math.sqrt(p.rand()), X = x + Math.cos(a) * d * 54, Y = y + 7 + Math.sin(a) * d * 16; if (Math.abs(X - x) < 9 + (Y - y) * .2 && Y > y - 6) continue; p.line(X, Y, X + p.rand(0, 1.6), Y, { ...FIN, j: 0, tone: hash(i, 2) < .4 ? 1 : 2 }); }
  const pan: Pt[] = [[x - 36, mur], [x - 36, mur - 22], [x - 30, mur - 26], [x - 24, mur - 25], [x - 22, mur - 31], [x + 21, mur - 32], [x + 25, mur - 27], [x + 32, mur - 25], [x + 37, mur - 17], [x + 37, mur]]; p.gomme(pan); p.laver(pan, .1); p.pen([...pan, pan[0]!], { ...FIN, tone: 0, w: 1.4 });
  // la figure peinte à la suie : des cornes, un bras tendu, une lampe
  const g = (q: Pt[]): Pt[] => q.map(([a, b]) => [x - 4 + a, mur + b]); p.fill(g([[-10, 0], [-9, -4], [-6, -9], [-5, -15], [-3, -19], [2, -19], [4, -16], [5, -9], [8, -4], [9, 0], [6, -1], [3, 0], [0, -2], [-4, 0], [-7, -1]]), { tone: 0, holes: .07, rough: .3 }); p.fill(g([[-3, -19], [-2, -23], [0, -24], [2, -23], [3, -19]]), { tone: 0, rough: 0 });
  p.pen(g([[-2, -23], [-6, -24], [-9, -27], [-9, -30]]), { tone: 0, j: .1, w: 1.4, straight: true }); p.pen(g([[2, -23], [6, -24], [9, -27], [9, -30]]), { tone: 0, j: .1, w: 1.4, straight: true }); p.pen(g([[2, -17], [9, -15], [16, -18]]), { tone: 0, j: .1, w: 1.6, straight: true }); p.pen(g([[-3, -17], [-8, -12], [-11, -13]]), { tone: 0, j: .1, w: 1.4, straight: true });
  p.gomme(g(oval(19, -15, 2.8, 3.4))); p.pen(g(oval(19, -15, 2.8, 3.4)), { ...FIN, tone: 0 });
}
/** Un long bâtiment : toit à deux pans, fenêtres serrées. */
function halle(p: Planche, x: number, y: number, w: number, h: number, r: number, o: { baies?: number; cheminees?: number[]; sombre?: number } = {}) {
  const x0 = x - w / 2, x1 = x + w / 2, haut = y - h, [ox] = ombre(x, y), toit: Pt[] = [[x0 - 2, haut], [x0 + 5, haut - r], [x1 - 5, haut - r], [x1 + 2, haut]]; p.laver([[x0, y], [x1, y], [x1 + ox * 12, y + 11], [x0 + ox * 12, y + 11]], .2);
  for (const c of o.cheminees ?? []) { const X = x0 + c * w; p.gomme(rect(X - 3, haut - r - 20, X + 3, haut - r + 4)); p.laver(rect(X, haut - r - 20, X + 3, haut - r + 4), .3); trait(p, [[X - 3, haut - r + 4], [X - 2, haut - r - 20], [X + 2, haut - r - 20], [X + 3, haut - r + 4]], { tone: 0 }); trait(p, [[X - 3, haut - r - 17], [X + 3, haut - r - 17]], { tone: 1 }); for (let k = 0; k < 3; k++) p.pen([[X, haut - r - 22 - k * 3], [X + 5 + k * 2, haut - r - 27 - k * 3], [X + 11 + k * 4, haut - r - 25 - k * 5], [X + 19 + k * 5, haut - r - 32 - k * 4]], { tone: 3, j: .9, dry: .2 }); }
  p.gomme(rect(x0, haut, x1, y)).gomme(toit); p.laver(rect(x0, haut, x1, y), o.sombre ?? .32); trait(p, [[x0, haut], [x0, y], [x1, y], [x1, haut]], { tone: 0 }); trait(p, [...toit, toit[0]!], { tone: 0, w: 1.4 });
  for (let j = 1; j < r - 1; j += 3) trait(p, [[x0 + j * 5 / r, haut - j], [x1 - j * 5 / r, haut - j]], { tone: 3, dry: .3 }); for (let k = x0 + 3; k < x1; k += 4) if (hash(k, 7) < .5) trait(p, [[k, haut - 1], [k + (x - k) * .05, haut - 3 - hash(k, 8) * (r - 4)]], { tone: 3 });
  const n = o.baies ?? Math.floor(w / 7); for (let i = 0; i < n; i++) { const X = Math.round(x0 + (i + .5) * w / n); p.fill([[X - 1, y - 3], [X - 1, haut + 4], [X, haut + 3], [X + 2, haut + 4], [X + 2, y - 3]], { rough: 0 }); }
}
/** Le théâtre : un demi-cercle de gradins ouvert vers la plaine, un mur de scène. */
function theatre(p: Planche) {
  const { x, y } = L.theatre, RX = 45, RY = 27; p.laver(oval(x, y + 8, RX + 4, RY), .16); const tout: Pt[] = [...oval(x, y - 10, RX, RY + 5, 0, 0, Math.PI), [x - RX, y - 24], [x + RX, y - 24]]; p.gomme(tout); p.laver([...oval(x, y - 6, RX, RY + 1, 0, 0, Math.PI), ...oval(x, y - 13, RX, RY + 1, 0, 0, Math.PI).reverse()], .3);
  p.pen(oval(x, y - 13, RX, RY + 1, 0, 0, Math.PI), { ...FIN, tone: 0, w: 1.4 }); p.pen(oval(x, y - 6, RX, RY + 1, 0, 0, Math.PI), { ...FIN, tone: 0 }); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI; trait(p, [[x + Math.cos(a) * RX, y - 13 + Math.sin(a) * (RY + 1)], [x + Math.cos(a) * RX, y - 6 + Math.sin(a) * (RY + 1)]], { tone: 1 }); }
  for (let k = 1; k < 6; k++) { const q = 1 - k * .145; p.pen(oval(x, y - 13, RX * q, (RY + 1) * q, 0, 0, Math.PI), { ...FIN, tone: k % 2 ? 1 : 2, dry: .12 }); } for (const a of [.5, 1.05, 1.57, 2.1, 2.65]) trait(p, [[x + Math.cos(a) * RX * .26, y - 13 + Math.sin(a) * RY * .26], [x + Math.cos(a) * RX * .96, y - 13 + Math.sin(a) * RY * .96]], { tone: 1 });
  const scene = rect(x - RX - 2, y - 30, x + RX + 2, y - 14); p.gomme(scene); p.laver(scene, .32); p.edge(scene, { ...FIN, tone: 0, w: 1.4 }); const toit = rect(x - RX - 2, y - 38, x + RX + 2, y - 30); p.gomme(toit); p.edge(toit, { ...FIN, tone: 0 }); for (let k = -RX; k < RX; k += 4) trait(p, [[x + k, y - 31], [x + k, y - 34 - hash(k, 3) * 3]], { tone: 3 });
  const ecran = rect(x - 15, y - 28, x + 15, y - 14); p.gomme(ecran); p.edge(ecran, { ...FIN, tone: 0 }); for (const s of [-1, 1]) p.pen([[x + 15 * s, y - 28], [x + 11 * s, y - 22], [x + 15 * s, y - 16]], { tone: 1, j: .2 });
}
/** Le grenier : trois longs toits côte à côte. L'atelier contre lui, un cerf-volant au bout d'une perche. */
function grenier(p: Planche) {
  const { x, y } = L.grenier; for (let k = 0; k < 3; k++) halle(p, x + k * 5 - 5, y - 28 + k * 14, 84, k === 2 ? 14 : 13, 11, { baies: k === 2 ? 13 : 0 });
  const a = L.atelier; maison(p, a.x, a.y + 2, 24, 15, 'tuile', 77); trait(p, [[a.x + 8, a.y - 18], [a.x + 13, a.y - 36]], { tone: 1 }); const c: Pt[] = [[a.x + 13, a.y - 46], [a.x + 19, a.y - 38], [a.x + 14, a.y - 28], [a.x + 8, a.y - 37]]; p.gomme(c); p.edge(c, { ...FIN, tone: 0 }); trait(p, [c[0]!, c[2]!], { tone: 1 }); trait(p, [c[1]!, c[3]!], { tone: 1 });
}
/** Le rempart, ses tours, la porte. */
const rempart = (x: number) => 270 + ((x - 706) / 560) ** 2 * 42;
function enceinte(p: Planche) {
  const h = 13, x0 = 196, x1 = 1216; for (let x = x0; x < x1; x += 6) { if (Math.abs(x - L.porte.x) < 14) continue; const y = rempart(x), y2 = rempart(x + 6); p.gomme([[x, y - h], [x + 6, y2 - h], [x + 6, y2], [x, y]]); p.laver([[x, y - h + 3], [x + 6, y2 - h + 3], [x + 6, y2], [x, y]], .3); p.laver([[x, y], [x + 6, y2], [x + 6, y2 + 7], [x, y + 7]], .14); }
  for (const [a, b] of [[x0, L.porte.x - 13], [L.porte.x + 13, x1]] as const) for (const [dy, tone] of [[0, 0], [-h + 3, 1]] as const) for (let x = a; x < b; x += 60) trait(p, Array.from({ length: 7 }, (_, i): Pt => { const X = Math.min(b, x + i * 10); return [X, rempart(X) + dy]; }), { tone });
  for (let x = x0; x < x1; x += 4) { if (Math.abs(x - L.porte.x) < 14) continue; const y = rempart(x) - h; trait(p, x / 4 % 2 ? [[x, y + 3], [x, y], [x + 4, y], [x + 4, y + 3]] : [[x, y + 3], [x + 4, y + 3]], { tone: 0, j: .1 }); if (hash(x, 3) < .5) trait(p, [[x, rempart(x) - 3 - hash(x, 4) * 5], [x + 3, rempart(x) - 3 - hash(x, 4) * 5]], { tone: 3 }); }
  for (const x of [196, 290, 388, 486, 588, 824, 926, 1028, 1124, 1216]) maison(p, x, rempart(x) + 3, 11, 20, 'tour', x);
  const { x, y } = L.porte; for (const s of [-1, 1]) maison(p, x + s * 17, y + 2, 13, 27, 'tour', 40 + s); p.gomme(rect(x - 10, y - 20, x + 10, y)); p.laver(rect(x - 10, y - 20, x + 10, y), .24); const o: Pt[] = [[x - 7, y], [x - 7, y - 9], ...oval(x, y - 9, 7, 7, 0, Math.PI, Math.PI * 2), [x + 7, y - 9], [x + 7, y]]; p.gomme(o); p.pen(o, { ...FIN, tone: 0, w: 1.4 }); trait(p, [[x - 10, y - 20], [x + 10, y - 20]], { tone: 0 });
}

// ───── la plaine ─────
/** L'herbe, couchée dans le sens de la lumière, et des sillons très longs qui partent tous du même point. */
function* plaine(p: Planche): Ouvrage {
  for (let k = 0; k < 96; k++) { if (k % 12 === 11) yield; const a = -.12 + (Math.PI + .24) * (k + p.rand(-.4, .4)) / 95, r0 = p.rand(46, 120), l = p.rand(120, 420), X = F.x + Math.cos(a) * r0 * 1.25, Y = F.y + Math.sin(a) * r0; for (let d = 0; d < l; d += 40) { const ax = X + Math.cos(a) * d * 1.25, ay = Y + Math.sin(a) * d, bx = X + Math.cos(a) * Math.min(l, d + 40) * 1.25, by = Y + Math.sin(a) * Math.min(l, d + 40); if (by > rempart(bx) - 18) break; p.line(ax, ay, bx, by, { ...FIN, tone: 3, dry: .42 + d / l * .2 }); } }
  for (let i = 0; i < 620; i++) { if (i % 100 === 99) yield; const x = p.rand(16, CITE_W - 16), y = p.rand(16, 262); if (y > rempart(x) - 20 || Math.hypot((x - F.x) / 1.25, y - F.y) < 40) continue; const [ox, oy] = ombre(x, y), l = p.rand(3, 7); if (hash(i, 6) < .35) p.pen([[x, y], [x - 1, y - 3]], { ...FIN, tone: 1 }); if (hash(i, 6) < .35) p.pen([[x + 1, y], [x + 3, y - 3]], { ...FIN, tone: 1 }); p.line(x, y, x + ox * l, y + oy * l, { ...FIN, tone: hash(i, 7) < .5 ? 2 : 3 }); }
}
/** Une foule arrêtée : des traits debout, et derrière chacun une ombre trois fois plus longue. */
function* foule(p: Planche): Ouvrage {
  for (let i = 0; i < 520; i++) {
    if (i % 90 === 89) yield;
    const a = Math.PI * (.1 + .8 * p.rand()), d = 62 + 128 * Math.sqrt(p.rand()), x = Math.round(F.x + Math.cos(a) * d * 1.9), y = Math.round(F.y + Math.sin(a) * d); if (y > rempart(x) - 26 || Math.abs(x - L.eteignoir.x) < 52 && Math.abs(y - L.eteignoir.y + 14) < 46 || ecart([[706, 262], [660, 210], [634, 160]], x, y) < 9 || noise(x * .02, y * .03, 5) < .42) continue;
    const [ox, oy] = ombre(x, y), l = 10 + 6 * p.rand(); p.laver([[x - 1, y], [x + 1.5, y], [x + 1.5 + ox * l, y + oy * l], [x - 1 + ox * l, y + oy * l]], .24); p.line(x, y, x + ox * l * .7, y + oy * l * .7, { ...FIN, tone: 2, dry: .2 }); p.line(x, y, x, y - 3, { ...FIN, j: 0, tone: 0 }); if (hash(i, 9) < .5) p.line(x + 1, y, x + 1, y - 2, { ...FIN, j: 0, tone: 0 });
  }
}
/** La grande cloche sur ses rails, et ceux qui y sont attelés. */
function eteignoir(p: Planche) {
  const { x, y } = L.eteignoir, voie: Pt[] = soft([[706, 258], [692, 236], [666, 206], [640, 176], [630, 150], [644, 118], [668, 88]], 8);
  for (let i = 0; i < voie.length; i += 1) { const [a, b] = voie[i]!; p.line(a - 6, b, a + 6, b + 1, { ...FIN, tone: 2 }); } for (const s of [-4, 4]) p.pen(voie.map(([a, b]): Pt => [a + s, b]), { ...FIN, tone: 0 });
  const [ox, oy] = ombre(x, y); p.laver([[x - 24, y + 6], [x + 24, y + 6], [x + 20 + ox * 62, y + oy * 58], [x - 20 + ox * 62, y + oy * 58]], .3);
  const c: Pt[] = [[x - 27, y + 8], ...soft([[x - 27, y + 8], [x - 21, y - 6], [x - 18, y - 24], [x - 8, y - 35], [x, y - 37], [x + 8, y - 35], [x + 18, y - 24], [x + 21, y - 6], [x + 27, y + 8]], 5), ...oval(x, y + 8, 27, 7, 0, 0, Math.PI)]; p.gomme(c); p.laver(c, .3); p.laver([[x + 4, y + 13], [x + 5, y - 35], [x + 18, y - 24], [x + 21, y - 6], [x + 27, y + 8], [x + 16, y + 13]], .2); p.pen(c, { ...FIN, tone: 0, w: 1.6 });
  p.pen(oval(x, y + 3, 24, 6, 0, .1, Math.PI - .1), { ...FIN, tone: 1 }); p.pen(oval(x, y - 20, 18.5, 5, 0, .1, Math.PI - .1), { ...FIN, tone: 1 }); p.clip(c, () => { for (let k = 6; k < 26; k += 3) p.pen([[x + k * .6, y - 34], [x + k * .82, y - 10], [x + k, y + 12]], { tone: 1, j: .2, dry: .12 }); for (let k = 8; k < 24; k += 6) p.pen([[x - k * .6, y - 30], [x - k * .82, y - 8], [x - k, y + 8]], { tone: 3, j: .2, dry: .3 }); });
  p.pen(oval(x, y - 40, 4, 3.6), { ...FIN, tone: 0, w: 1.4 });
  for (let i = 0; i < 34; i++) { const t = .1 + .9 * Math.sqrt(hash(i, 1)), X = x + 6 + 34 * t + (hash(i, 2) - .5) * 36 * t, Y = y - 34 - 34 * t + (hash(i, 3) - .5) * 14; if (hash(i, 4) < .3) p.line(x + 4, y - 40, X, Y, { ...FIN, tone: 3 }); p.fill([[X - 1.5, Y], [X, Y - 4.5], [X + 1.5, Y]], { rough: 0 }); }
}
/** Au bout de tout : quelque chose de très petit, et toute la lumière. */
function foyer(p: Planche) {
  const { x, y } = F; p.gomme(oval(x, y, 21, 17)); const cadre = rect(x - 7, y - 11, x + 7, y + 6); p.edge(cadre, { ...FIN, j: .1, tone: 0, w: 1.8 }); trait(p, [[x - 10, y + 7], [x + 10, y + 7]], { tone: 0, w: 1.4 }); trait(p, [[x - 6, y + 8], [x - 6, y + 13]], { tone: 0 }); trait(p, [[x + 6, y + 8], [x + 6, y + 13]], { tone: 0 });
  p.edge(rect(x - 2, y - 1, x + 2, y + 5), { ...FIN, j: 0, tone: 0 }); trait(p, [[x - 2, y - 2], [x, y - 5], [x + 2, y - 2]], { tone: 0, j: 0 });
  for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283, d = k % 2 ? 19 : 24, l = k % 2 ? 7 : 14; p.line(x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d, x + Math.cos(a) * (d + l) * 1.15, y + Math.sin(a) * (d + l), { ...FIN, tone: k % 2 ? 2 : 1 }); }
}

/** Les terrasses, en éventail autour de la porte. */
const RANGS = 11, RX = (k: number) => 150 + k * 35, RY = (k: number) => 60 + k * 24.5, anneau = (k: number, a: number): Pt => [706 + Math.cos(a) * RX(k), 292 + Math.sin(a) * RY(k)];
/** Un oiseau noir, haut dans la plaine, et son ombre bien loin de lui. */
function corbeau(p: Planche) {
  const x = 208, y = 122, aile = (s: number): Pt[] => soft([[x, y], [x + 9 * s, y - 9], [x + 20 * s, y - 11], [x + 31 * s, y - 5], [x + 24 * s, y - 5], [x + 21 * s, y - 1], [x + 16 * s, y - 2], [x + 12 * s, y + 3], [x + 6 * s, y + 2], [x, y + 5]], 3); p.fill(aile(1), { tone: 0, rough: .5 }); p.fill(aile(-1).map(([a, b]): Pt => [a, b + 2]), { tone: 0, rough: .5 });
  p.fill(soft([[x - 3, y - 2], [x + 1, y - 9], [x + 4, y - 12], [x + 9, y - 13], [x + 4, y - 8], [x + 4, y + 2], [x - 1, y + 10], [x - 6, y + 14], [x - 5, y + 6], [x - 3, y - 2]], 3), { tone: 0, rough: .4 }); const [ox, oy] = ombre(x, y); p.laver(oval(x + ox * 66, y + oy * 92, 26, 5), .16);
}
/** Autour : des champs, des cyprès, le flanc de la colline en hachures. */
function* campagne(p: Planche): Ouvrage {
  const R = rng(77), libre = (x: number, y: number) => Math.hypot((x - 706) / 540, (y - 280) / 344) > 1.02 && Math.hypot((x - L.puits.x) / 100, (y - L.puits.y) / 70) > 1;
  // le socle de la ville : un mur épais, des contreforts
  for (let i = 0; i < 90; i++) { if (i % 15 === 14) yield; const a = .03 + (Math.PI - .06) * i / 90, b = .03 + (Math.PI - .06) * (i + 1) / 90, u = anneau(RANGS + .45, a), v = anneau(RANGS + .45, b), h = 4 + 9 * Math.sin(a); if (!libre(u[0] * 1.02 - 14, u[1] + 10) && i < 45) continue; const mur: Pt[] = [u, v, [v[0], v[1] + h], [u[0], u[1] + h]]; p.gomme(mur); p.laver(mur, .3); p.laver([[u[0], u[1] + h], [v[0], v[1] + h], [v[0], v[1] + h + 7], [u[0], u[1] + h + 7]], .15); trait(p, [u, v], { tone: 0 }); trait(p, [mur[3]!, mur[2]!], { tone: 0 }); trait(p, [u, mur[3]!], { tone: i % 4 ? 2 : 0, w: i % 4 ? 1 : 1.4 }); if (h > 7) trait(p, [[u[0], u[1] + h * .5], [v[0], v[1] + h * .5]], { tone: 3, dry: .2 }); }
  // flanc : des hachures qui descendent, plus serrées au pied des maisons
  for (let k = 0; k < 240; k++) { if (k % 80 === 79) yield; const a = Math.PI * R(), e = 1.06 + R() * .05, x = 706 + Math.cos(a) * 540 * e, y = 280 + Math.sin(a) * 338 * e, l = 7 + R() * 9; if (!libre(x, y)) continue; p.line(x, y, x + Math.cos(a) * l * 1.3, y + Math.sin(a) * l, { ...FIN, tone: R() < .4 ? 1 : 2, dry: .15 }); }
  // les mêmes terrasses, plus bas : des murets, des rangs de vigne
  for (let k = RANGS + 1; k < RANGS + 9; k++) for (let i = 0; i < 40; i++) {
    if (i % 10 === 9) yield;
    const a = -.05 + (Math.PI + .1) * i / 40, l = Array.from({ length: 5 }, (_, j) => anneau(k + .3 + noise(i * .2, k, 3) * .5, a + (Math.PI / 40) * j / 4)), [x, y] = l[2]!; if (!libre(x, y) || y > CITE_H - 4 || y < 300 || noise(i * .33, k * .9, 8) < .44) continue;
    trait(p, l, { tone: k < RANGS + 3 ? 2 : 3, dry: .2 }); for (let q = 0; q < 4; q++) trait(p, [l[q]!, [l[q]![0], l[q]![1] + 3]], { tone: 3 }); p.laver([...l, ...l.slice().reverse().map(([u, v]): Pt => [u, v + 4])], .14);
    if (noise(i * .33, k * .9, 8) > .5) for (let q = 0; q < 9; q++) { const t = q / 8, [u, v] = anneau(k - .12, a + (Math.PI / 40) * t); p.spots(u - 1, v - 2, 2, 2, 3, 1); p.line(u, v, u, v + 2, { ...FIN, j: 0, tone: 2 }); }
  }
  const bois: [number, number][] = []; for (let i = 0; i < 260; i++) { const x = 14 + R() * (CITE_W - 28), y = 306 + R() * 312; if (libre(x, y) && noise(x * .014, y * .02, 9) > .45) bois.push([x, y]); } bois.sort((a, b) => a[1] - b[1]); for (const [i, [x, y]] of bois.entries()) { arbre(p, x, y, 8 + R() * 7, i, R() < .55); if (i % 12 === 11) yield; }
}
/** Le canal : du lavoir à la plaine, sous les ponts. */
const CANAL: Pt[] = soft([[580, 548], [628, 582], [760, 596], [900, 586], [990, 540], [1016, 476], [980, 420], [900, 400], [800, 396], [740, 402], [690, 412], [664, 396], [660, 340], [672, 300], [676, 262], [610, 236], [470, 226], [300, 232], [120, 214], [0, 220]], 10);
function canal(p: Planche) {
  const n = CANAL.map((c, i): Pt => { const a = CANAL[Math.max(0, i - 1)]!, b = CANAL[Math.min(CANAL.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), bord = (s: number, i0: number, i1: number) => CANAL.slice(i0, i1).map((c, i): Pt => [c[0] + n[i0 + i]![0] * s, c[1] + n[i0 + i]![1] * s * .8]);
  for (let i = 0; i < CANAL.length - 1; i += 6) { const g = bord(-5, i, i + 7), d = bord(5, i, i + 7), eau = [...g, ...d.slice().reverse()]; p.gomme(eau); p.laver(eau, .17); p.pen(g, { ...FIN, tone: 0 }); p.pen(d, { ...FIN, tone: 0 }); for (const s of [-2, 1.4]) if (hash(i, s * 10) < .8) p.pen(bord(s, i + 1, i + 5), { j: .4, tone: 2, dry: .25 }); }
}
function pont(p: Planche, x: number, y: number, w: number, vertical = false) {
  const c = vertical ? rect(x - 5, y - w, x + 5, y + w) : rect(x - w, y - 5, x + w, y + 4); p.gomme(c); if (vertical) { for (const s of [-5, 5]) trait(p, [[x + s, y - w], [x + s, y + w]], { tone: 0, w: 1.4 }); for (let k = -w + 2; k < w; k += 3) trait(p, [[x - 4, y + k], [x + 4, y + k]], { tone: 3 }); } else { trait(p, [[x - w, y - 5], [x + w, y - 5]], { tone: 0 }); trait(p, [[x - w, y + 4], [x + w, y + 4]], { tone: 0, w: 1.4 }); for (let k = -w + 2; k < w; k += 3) trait(p, [[x + k, y - 4], [x + k, y + 3]], { tone: 3 }); }
}


/** Toute la planche. Rend la main entre deux morceaux : on la dessine pendant que l'écran est noir. */
export function* dessiner(p: Planche): Ouvrage {
  yield* plaine(p); yield; yield* foule(p); corbeau(p); yield; yield* campagne(p); yield;
  for (let k = 0; k <= RANGS; k++) for (let i = 0; i < 26; i++) { if (i === 25) yield; const a = .02 + (Math.PI - .04) * i / 26, b = .02 + (Math.PI - .04) * (i + 1) / 26, q = Array.from({ length: 5 }, (_, j) => anneau(k + .3, a + (b - a) * j / 4)); trait(p, q, { tone: 1, dry: .1 }); p.laver([...q, ...q.slice().reverse().map(([x, y]): Pt => [x, y + 5])], .16); if (hash(k, i) < .75) for (let j = 0; j < 4; j++) { const [x, y] = q[j]!, [ox, oy] = [Math.cos(a), Math.sin(a)]; trait(p, [[x, y], [x - ox * 4, y - oy * 3 + 1]], { tone: 3 }); } }
  yield; canal(p); yield; eteignoir(p); foyer(p); yield;

  // tout ce qui se dresse, du plus loin au plus proche
  const R = rng(4242), choses: { y: number; f: () => void }[] = [], put = (y: number, f: () => void) => { choses.push({ y, f }); };
  put(L.porte.y + 3, () => { enceinte(p); }); put(L.theatre.y + 14, () => { theatre(p); }); put(L.grenier.y + 6, () => { grenier(p); });
  put(L.dortoir.y, () => { halle(p, L.dortoir.x, L.dortoir.y - 4, 74, 15, 10); }); put(L.fonderie.y + 1, () => { halle(p, L.fonderie.x, L.fonderie.y, 62, 18, 11, { cheminees: [.22, .7], baies: 6, sombre: .4 }); });
  put(L.place.y - 8, () => { place(p); }); put(L.arche.y, () => { arche(p); }); put(L.cour.y + 10, () => { cour(p); });
  put(L.terrasse.y + 6, () => { terrasse(p); }); put(L.maison.y + 7, () => { demeure(p); }); put(L.lavoir.y + 16, () => { lavoir(p); }); put(L.puits.y + 30, () => { puits(p); });
  put(500, () => { marches(p, [[888, 530], [900, 504], [912, 474]], 6); }); put(496, () => { marches(p, [[622, 474], [632, 500], [640, 526]], 7); });
  for (const [x, y, w, v] of [[706, 412, 10, true], [664, 352, 9, false], [1004, 446, 9, false], [780, 398, 9, true], [672, 296, 9, false], [900, 402, 9, true], [940, 566, 10, true]] as const) put(y + 6, () => { pont(p, x, y, w, v); });
  const pris: [number, number, number, number][] = [[L.puits.x - 78, 480, L.puits.x + 78, 590], [L.lavoir.x - 62, 508, L.lavoir.x + 64, 570], [L.maison.x - 44, 480, L.maison.x + 44, 540], [L.terrasse.x - 78, 520, L.terrasse.x + 82, 570], [L.terrasse.x + 2, 498, L.terrasse.x + 54, 522], [L.cour.x - 50, 392, L.cour.x + 50, 450], [L.arche.x - 20, 400, L.arche.x + 20, 438], [L.place.x - 62, 364, L.place.x + 60, 436], [L.theatre.x - 50, 304, L.theatre.x + 50, 372], [L.grenier.x - 50, 296, L.grenier.x + 84, 356], [L.dortoir.x - 40, 342, L.dortoir.x + 40, 376], [L.fonderie.x - 34, 286, L.fonderie.x + 36, 340], [L.porte.x - 26, 262, L.porte.x + 26, 300]];
  const genre = (): Genre => { const v = R(); return v < .4 ? 'tuile' : v < .7 ? 'plat' : v < .83 ? 'pignon' : v < .93 ? 'dome' : v < .97 ? 'ruine' : 'tour'; }, bati: Pt[] = [];
  for (let k = -1; k <= RANGS; k += .5) {
    // un rang sur deux est plus clairsemé, sauf sur les flancs, où les terrasses s'écartent
    const flanc = k % 1 !== 0; let a = .02 + R() * .03;
    for (let e = 1; a < Math.PI - .02; e++) {
      if (e % 4 === 0) yield;
      const w = 11 + R() * 8, [x, y0] = anneau(k, a), y = Math.round(y0 + (R() - .5) * 4), h = 9 + R() * 6 + (R() < .14 ? 6 : 0); a += (w * .92 + (R() < .12 ? 7 : 0)) / Math.hypot(Math.sin(a) * RX(k), Math.cos(a) * RY(k) * 1.25);
      if (flanc && Math.abs(Math.cos(a)) < .62 && R() < .45) continue;
      if (y < rempart(x) + 21 || pris.some(q => x + w / 2 > q[0] && x - w / 2 < q[2] && y > q[1] && y - h - 4 < q[3]) || RUES.some(l => ecart(l, x, y - 1) < 6 || ecart(l, x - w / 2, y - 1) < 5 || ecart(l, x + w / 2, y - 1) < 5 || ecart(l, x, y - h) < 4) || ecart(CANAL, x, y - 3) < 11 || ecart(CANAL, x, y - h) < 8 || bati.some(b => Math.abs(b[0] - x) < 9 && Math.abs(b[1] - y) < 8)) continue;
      const g = genre(), s = Math.floor(R() * 1e6); bati.push([x, y]); if (R() < .05) put(y, () => { arbre(p, x, y, 11, s, R() < .5); }); else put(y, () => { maison(p, Math.round(x), y, Math.round(g === 'tour' ? 9 : w), Math.round(g === 'tour' ? h + 9 : h), g, s); });
    }
  }
  choses.sort((a, b) => a.y - b.y); let n = 0; for (const c of choses) { c.f(); if (++n % 6 === 0) yield; }
}

/** Le papier : fibres, taches, un cerne d'eau. `t` clair de 0 à 1, avant le lavis. */
export function fibre(x: number, y: number) {
  let t = .8 + (fbm(x * .02, y * .02, 61, 4) - .5) * .26 + (hash(x, y, 5) - .5) * .05 + (noise(x * .05, y * .8, 6) - .5) * .035;
  const d = Math.hypot(x - 1210, (y - 110) * 1.1) + (fbm(x * .03, y * .03, 12, 3) - .5) * 70; if (d < 150) t -= .035; if (Math.abs(d - 150) < 1.6) t -= .11; if (noise(x * .3, y * .3, 60) > .92) t -= .13; return t;
}
