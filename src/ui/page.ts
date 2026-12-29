/**
 * UNE PAGE, GESTE PAR GESTE. Ici un dessin n'est pas une image mais la suite des traits qui l'ont fait : où la plume appuie, où elle court,
 * où elle s'arrête. registre.ts les rejoue sous nos yeux ; `peindre` les pose d'un coup, à n'importe quelle taille.
 */
import { clamp, dUnCoup, hash, noise, over, type Buf, type Ouvrage } from './gfx';
import { PAGE_H, PAGE_W, type Pt } from './ink';
import { curve } from './lettering';
import { COUPES, dechirure, INKS } from './reliure';

/** Un trait. Unités : points de page, secondes. */
export interface Geste {
  p: Pt[]; /** largeur, au début, au milieu, à la fin */ w: number | readonly [number, number, number]; /** allure, points/s */ v: number;
  /** plume en l'air avant ce trait */ avant?: number; /** ligne brisée : les coins restent des coins */ droit?: boolean; /** 0..1 : l'encre manque */ sec?: number;
  /** la plume s'arrête sans quitter le papier : où (0..1), combien de temps */ arret?: readonly (readonly [number, number])[]; /** le bec gratte au lieu d'écrire */ gratte?: boolean;
  /** elle est d'abord allée à l'encrier */ trempe?: boolean; /** tremblement de la main */ j?: number; /** descendue jusqu'au papier, elle n'a rien tracé */ vide?: boolean; /** ce n'est pas la plume qui descend : c'est l'encre */ goutte?: boolean;
}
/** Un trait échantillonné, prêt à être posé : `t` s depuis le début du geste. */
export interface Coulee { n: number; x: Float32Array; y: Float32Array; r: Float32Array; t: Float32Array; dt: number; g: Geste; charge: number }

const PAS = .34;
/** De la main au papier : allure freinée dans les coudes et aux bouts, pression, tremblement. `charge` : l'encre qui reste sur la plume. */
export function couler(g: Geste, graine: number, charge = 1): Coulee {
  const l = g.droit || g.p.length < 3 ? g.p : curve(g.p, 10), X: number[] = [], Y: number[] = []; let reste = 0;
  l.forEach((p, i) => { if (!i) return; const [ax, ay] = l[i - 1]!, d = Math.hypot(p[0] - ax, p[1] - ay); for (; reste < d; reste += PAS) { X.push(ax + (p[0] - ax) * reste / d); Y.push(ay + (p[1] - ay) * reste / d); } reste -= d; });
  if (X.length < 2) { X.push(l[0]![0], l.at(-1)![0]); Y.push(l[0]![1], l.at(-1)![1]); }
  const n = X.length, x = new Float32Array(n), y = new Float32Array(n), r = new Float32Array(n), t = new Float32Array(n), [w0, w1, w2] = typeof g.w === 'number' ? [g.w * .8, g.w, g.w * .55] : g.w, j = g.j ?? .32, L = n * PAS; let T = 0;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = Math.max(0, i - 7), b = Math.min(n - 1, i + 7), c = Math.min(i - a, b - i), ux = X[i]! - X[i - c]!, uy = Y[i]! - Y[i - c]!, vx = X[i + c]! - X[i]!, vy = Y[i + c]! - Y[i]!, coude = c ? clamp(1 - (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1), 0, 1) : 0;
    x[i] = X[i]! + (noise(i * .035, graine, 3) - .5) * 2 * j + (noise(i * .16, graine, 9) - .5) * j; y[i] = Y[i]! + (noise(i * .035, graine, 13) - .5) * 2 * j + (noise(i * .16, graine, 19) - .5) * j;
    let w = u < .5 ? w0 + (w1 - w0) * Math.sin(u * Math.PI) : w2 + (w1 - w2) * Math.sin(u * Math.PI); w *= .82 + .36 * noise(i * .03, graine, 5); t[i] = T;
    for (const [q, s] of g.arret ?? []) { const d = Math.abs(u - q) * L; if (d < 2.2) w *= 1 + .5 * Math.min(1.4, s) * (1 - d / 2.2); if (u >= q && (i - 1) / (n - 1) < q) T += s; }
    // l'attaque et la sortie d'un trait sont lentes, le milieu file
    r[i] = w / 2; T += PAS / (g.v * (.44 + .56 * Math.min(1, Math.min(i, n - 1 - i) * PAS / 5 + .1)) * (1 - (g.sec ? .3 : .66) * coude));
  }
  return { n, x, y, r, t, dt: T, g, charge };
}

const CX = Math.cos(-.62), SX = Math.sin(-.62);
/** Le bec, large d'un côté, mince de l'autre : les pleins et les déliés viennent de là. Rend les points touchés. */
export function bec(S: number, x: number, y: number, r: number, sec: number, graine: number, poser: (X: number, Y: number, plein: number) => void) {
  const a = Math.max(.5, r * S * 1.26), b = Math.max(.42, r * S * .6), k = Math.ceil(a + .6), cx = x * S, cy = y * S; for (let Y = Math.floor(cy - k); Y <= cy + k; Y++) for (let X = Math.floor(cx - k); X <= cx + k; X++) {
    const dx = X + .5 - cx, dy = Y + .5 - cy, u = (dx * CX + dy * SX) / a, v = (dy * CX - dx * SX) / b, d = u * u + v * v; if (d > .74 + (S > 1 ? .5 * noise(X * .55, Y * .55, 4) : .3)) continue;
    if (sec && noise(X * .42 / S * 2, Y * .42 / S * 2, 71 + graine) * .7 + hash(X, Y, 5) * .3 < sec * (.55 + .5 * d)) continue; poser(X, Y, d);
  }
}
/** L'encre baisse avec la charge et la vitesse ; ce ton est celui du trait sec. */
export const ton = (c: Coulee, i: number, X: number, Y: number) => { const k = c.charge - i / c.n * .12 + (noise(X * .09, Y * .09, 6) - .5) * .5; return k > .55 ? 0 : k > .2 ? 1 : 2; };

/** Tous les traits d'un coup, sur une feuille de `S` pixels par point. */
export const peindre = (b: Buf, S: number, gestes: readonly Geste[], graine = 1): void => dUnCoup(fairePeindre(b, S, gestes, graine));
export function* fairePeindre(b: Buf, S: number, gestes: readonly Geste[], graine = 1): Ouvrage {
  for (const [q, c] of (yield* enchainer(gestes, graine)).entries()) {
    yield; if (c.g.vide) continue; if (c.g.gratte) { for (let i = 0; i < c.n; i += 2) bec(S, c.x[i]!, c.y[i]!, c.r[i]!, .1, q, (X, Y) => { const o = b.get(X, Y); if (o) b.set(X, Y, over(o, 0xffd4f0f8, hash(X, Y, 3) < .75 ? .8 : .5)); }); continue; }
    const pose = new Set<number>(); for (let i = 0; i < c.n; i++) bec(S, c.x[i]!, c.y[i]!, Math.max(c.r[i]!, .5 / S), c.g.sec ?? 0, q, (X, Y) => { const key = Y * 4096 + X; if (pose.has(key)) return; pose.add(key); const o = b.get(X, Y); if (o) b.set(X, Y, over(o, INKS[ton(c, i, X, Y)]!, .94)); });
  }
}
/** Les traits dans l'ordre, chacun avec ce qu'il reste d'encre depuis le dernier passage à l'encrier. */
export function* enchainer(gestes: readonly Geste[], graine = 1): Ouvrage<Coulee[]> {
  const l: Coulee[] = []; let charge = 1; for (const [q, g] of gestes.entries()) { if (g.trempe) charge = 1; const c = couler(g, graine * 100 + q, charge); if (!g.gratte && !g.vide) charge = Math.max(.12, charge - c.n * PAS / 620); l.push(c); if (q % 4 === 3) yield; } return l;
}

// ───── ce qu'il dessine ─────
const rond = (x: number, y: number, rx: number, ry: number, de = -100, tour = 372, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i): Pt => { const a = (de + tour * i / n) * Math.PI / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
/** hachures d'une seule main, sans lever la plume */
const zig = (x0: number, y0: number, x1: number, y1: number, l: number, n: number, pente = 1): Pt[] => Array.from({ length: n * 2 }, (_, i): Pt => { const u = i / (n * 2 - 1), h = (i % 2 ? 1 : -1) * l * (.8 + .4 * hash(i, n, 2)) / 2; return [x0 + (x1 - x0) * u - h * .55 * pente, y0 + (y1 - y0) * u + h]; });
/** l'un des traits que la déchirure coupera : contre la couture, il suit exactement ce qu'il en reste au livre (reliure.ts) */
const coupe = (n: number, x: number): Pt => [x, COUPES[n]![0] + COUPES[n]![1] * x], large = (n: number) => COUPES[n]![2] * .66;

const T: Pt = [112, 9], D: Pt = [133, 41], B: Pt = [86, 83], G: Pt = [65, 29], C: Pt = [103, 35.5];
/** Les yeux : milieu de chacun. */
export const YEUX: readonly [Pt, Pt] = [[115.6, 125.2], [129, 125.2]];
const clos = ([x, y]: Pt, k: number): Pt[] => [[x - 3.3, y - .3], [x - 1, y + .9], [x + 1.2, y + .9], [x + 3.3, y - .3 + k]];

/** Ce qu'il connaît par coeur : la main va vite. */
const VETEMENT: Geste[] = [
  { p: [[113, 143], [108, 150], [104.5, 163], [101.5, 177], [100, 185]], w: [1.6, 2.1, 1.7], v: 101, avant: .5, trempe: true },
  { p: [[131, 143], [136, 150], [139, 164], [142.5, 177], [144, 184.5]], w: [1.5, 2.2, 1.8], v: 116, avant: .22 },
  { p: [[100, 185], [110, 187.5], [122, 186], [133, 187.8], [144, 184.5]], w: 1.7, v: 127, avant: .18 },
  { p: [[121.5, 144], [121, 158], [122.5, 172], [121.6, 186]], w: [1.3, 1.1, .7], v: 155, avant: .16 },
  ...[152, 162, 172].map((y): Geste => ({ p: rond(126, y, .8, .8, 0, 400, 7), w: 1.3, v: 36, avant: .13 })),
  { p: [[109, 187], [109.5, 194], [104, 198], [103.5, 200], [115, 200], [115.5, 188]], w: [1.5, 1.9, 1.3], v: 120, avant: .22 },
  { p: [[129, 188], [129.5, 194], [128.5, 200], [140, 200], [139.5, 197.5], [135, 194], [135, 187.5]], w: [1.5, 1.9, 1.3], v: 130, avant: .16 },
  { p: zig(136, 152, 139, 183, 9, 13, .8), w: 1, v: 284, avant: .14, sec: .16 },
  // l'autre bras pend, la main sort à peine de la manche
  { p: [[133, 146], [142, 153], [147.5, 162], [150, 171]], w: [1.7, 1.9, 1.5], v: 114, avant: .2 }, { p: [[150, 171], [145, 173.5], [141.5, 166], [138, 159]], w: 1.4, v: 120, avant: .07 }, { p: [[145.5, 173], [146, 177.5], [149, 178.5], [150.5, 174]], w: 1.4, v: 65, avant: .1 },
  // celui-ci monte
  { p: [[112, 146], [103, 142], [95, 133], [89.5, 122]], w: [1.7, 2, 1.5], v: 114, avant: .2 }, { p: [[108.5, 153], [98, 149], [88, 138], [83.5, 127]], w: [1.5, 1.8, 1.4], v: 127, avant: .12 }, { p: [[83.5, 127], [86, 124], [89.5, 122]], w: 1.4, v: 81, avant: .05 },
  { p: [[84.5, 125], [82, 120], [83.5, 115.5], [88, 115], [90, 118.5], [88.5, 122]], w: 1.5, v: 62, avant: .12 },
];
/** Ce qu'il est en train de fabriquer : la main joue. */
const CERF: Geste[] = [
  { p: [[86, 116], [88, 98], [94, 74], [99, 52], C], w: [.8, 1, .8], v: 202, avant: .3 },
  { p: [T, D, B], w: [2.1, 2.4, 2], v: 177, droit: true, avant: .62, trempe: true }, { p: [T, G, B], w: [2.1, 2.4, 2], v: 188, droit: true, avant: .14 },
  { p: [[112, 10], [103, 35], [86.6, 81]], w: 1.3, v: 226, avant: .12 }, { p: [[66, 29.5], [100, 34], [132, 41]], w: 1.3, v: 226, avant: .1 },
  { p: zig(111, 15, 123, 37, 12, 9, 1), w: .95, v: 319, avant: .12, sec: .15 }, { p: zig(75, 35, 86, 68, 9, 8, -.9), w: .9, v: 336, avant: .1, sec: .2 },
  // la queue : si longue qu'elle passe la couture, deux fois, et revient
  { p: [B, [80, 78], [66, 64], [48, 60.5], coupe(2, 26), coupe(2, 10), coupe(2, 1.5)], w: [1.5, large(2), large(2)], v: 215, avant: .12 },
  { p: [coupe(3, 1.5), coupe(3, 14), coupe(3, 28), [43, 101.6], [50.5, 104], [44, 107], coupe(4, 28), coupe(4, 14), coupe(4, 1.5)], w: [large(3), 1.7, large(4)], v: 208, avant: .16 },
  { p: [coupe(5, 1.5), coupe(5, 12), coupe(5, 24), [38, 158.5], [52, 160], [62, 153], [70, 155]], w: [large(5), 1.4, .8], v: 198, avant: .16 },
  ...([[66, 64, .5], [36, 62.5, .1], [47, 102, 1.2], [31, 157, .7], [58, 156, -.5]] as const).map(([x, y, a]): Geste => { const c = Math.cos(a), s = Math.sin(a), q = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c]; return { p: [q(-5, -3), q(5, 3), q(5, -3), q(-5, 3), q(-5, -3)], w: 1.4, v: 211, droit: true, avant: .1 }; }),
  // le vent, la pente
  { p: [coupe(0, 1.5), coupe(0, 14), coupe(0, 34)], w: [large(0), large(0), .8], v: 286, avant: .6, trempe: true }, { p: [coupe(1, 1.5), coupe(1, 14), coupe(1, 25)], w: [large(1), large(1), .6], v: 286, avant: .08 },
  { p: [coupe(6, 1.5), coupe(6, 16), coupe(6, 32), [58, 176], [82, 190], [102, 199]], w: [large(6), 2.6, 1.6], v: 252, avant: .14 }, { p: [coupe(7, 1.5), coupe(7, 14), coupe(7, 26)], w: [large(7), large(7), .7], v: 252, avant: .1 },
  { p: [[136, 201], [152, 199.5], [168, 202]], w: [1.7, 1.3, .7], v: 235, avant: .12 }, { p: zig(62, 184, 97, 203, 8, 7, 1.3), w: .9, v: 319, avant: .1, sec: .28 }, { p: zig(100, 205, 150, 205, 4, 10, 2.4), w: 1, v: 336, avant: .1, sec: .2 },
];
/** Puis la tête. Il ralentit : chaque trait attend un peu plus que le précédent. */
const TETE: Geste[] = [
  { p: [[107.5, 113], [104.6, 121], [105.6, 131], [111, 139.5], [118, 143.2]], w: [1.6, 2, 1.7], v: 54, avant: .7, trempe: true, arret: [[.62, .45]] },
  { p: [[137, 112.5], [140.4, 121], [139, 131.5], [133, 140], [125.5, 143.4], [118, 143.2]], w: [1.6, 2, 1.4], v: 43, avant: .42, arret: [[.5, .7]] },
  // les épis, qu'il a dû aplatir tant de fois
  { p: [[107.5, 113], [103, 108], [101, 101], [107, 104.5]], w: 1.6, v: 77, avant: .5, droit: true }, { p: [[107, 104.5], [107.5, 97], [114, 101.5]], w: 1.7, v: 90, avant: .2, droit: true }, { p: [[114, 101.5], [118.5, 93.5], [122, 100.5]], w: 1.8, v: 95, avant: .16, droit: true }, { p: [[122, 100.5], [130, 94.5], [130.5, 102]], w: 1.7, v: 86, avant: .2, droit: true }, { p: [[130.5, 102], [140, 99.5], [137, 107], [142.5, 109], [137, 112.5]], w: 1.6, v: 70, avant: .24, droit: true },
  { p: [[111, 111], [115, 114.5], [118, 110.5], [122, 114.6], [126.5, 110.8], [131, 114]], w: [1, 1.3, .9], v: 64, avant: .5 },
];
/** Comme toutes les autres pages : deux petits traits. */
const FERMES: Geste[] = [
  // la plume se pose, ne trace rien, s'écarte ; une goutte tombe
  { p: [[YEUX[0][0] - 3, YEUX[0][1]], YEUX[0]], w: 1, v: 6.6, avant: 1, vide: true }, { p: [[152, 131], [152.3, 131.2]], w: 4.6, v: 60, avant: .75, goutte: true },
  { p: clos(YEUX[0], .1), w: [1.7, 1.9, 1.3], v: 13, avant: 1.05, arret: [[.45, .45]], j: .16 }, { p: clos(YEUX[1], -.2), w: [1.7, 1.9, 1.1], v: 12, avant: .7, arret: [[.2, .3], [.7, .5]], j: .22 },
];
const gratter = ([x, y]: Pt, avant: number): Geste[] => [0, 1, 2].map(k => ({ p: Array.from({ length: 9 }, (_, i): Pt => [x + (i % 2 ? 4.3 : -4.3) * (1 - .1 * k), y - 1.6 + (i / 8) * 3.6 + (k - 1) * .5]), w: 2.1, v: 135, droit: true, gratte: true, avant: k ? .16 : avant }));
const oeil = ([X, Y]: Pt, k: number, avant: number): Geste[] => ([
  // la paupière, le rond, puis l'iris rempli en tournant : il laisse un point de lumière en haut à gauche
  { p: [[-5.4, .6], [-3.8, -3.4], [0, -5.4], [3.9, -3.6], [5.6, .2]], w: [1.3, 2.5, 1.5], v: 15 * k, avant, j: .12 }, { p: [[5.1, .2], [3.4, 3.9], [0, 5], [-3.4, 3.9], [-5.2, .6]], w: [.8, 1.1, .8], v: 19 * k, avant: .2, j: .12 },
  { p: [[1.2, -2.9], [3, -.6], [2.3, 2.2], [-.4, 3.1], [-2.6, 1.5], [-2.4, -.1], [-.3, 1.4], [1.3, .8], [1.4, -1], [.2, 0], [.5, 1.8]], w: [1.5, 2.3, 1.9], v: 24 * k, avant: .36, j: .06 },
] as Geste[]).map(g => ({ ...g, p: g.p.map(([u, v]): Pt => [X + u * .86, Y + v * .88]) }));
/** On enlève les deux petits traits. Puis ce qu'il met à la place. */
const OUVERTS: Geste[] = [...gratter(YEUX[0], 1.1), ...gratter(YEUX[1], .4), ...oeil(YEUX[0], 1.2, 1.35).map((g, i) => i ? g : { ...g, trempe: true }), ...oeil(YEUX[1], 1.5, .6)];
/** La même chose, quand on frappe à la porte : la main tremble, et n'attend plus. */
const pressee = (l: Geste[]): Geste[] => l.map(g => ({ ...g, v: g.v * 1.9, avant: Math.min(.34, (g.avant ?? 0) * .4), j: (g.j ?? .32) * 2.4 }));

/** Une fois lancée, la main court : le milieu de la page va plus vite que ses bords, et le visage plus lentement que tout le reste. Elle garde le temps d'aller à l'encrier. `v` : l'allure ; `a` : ce qu'il reste des attentes. On regarde, on ne patiente pas. */
const courir = (l: Geste[], v: number, a: number, de = 0): Geste[] => l.map((g, i) => (i < de ? g : { ...g, v: g.v * v, avant: (g.avant ?? 0) * (g.trempe ? Math.max(a, .9) : a) }));

export const ENFANT = { trace: [...courir(VETEMENT, 2.3, .45, 1), ...courir(CERF, 2.2, .5, 1), ...courir(TETE, 1.65, .6), ...FERMES], yeux: OUVERTS, peur: pressee(OUVERTS) };

/** Deux pages d'avant : les yeux fermés, eux aussi, et un coin de papier usé. */
const tete = (x: number, y: number, rx: number, ry: number): Geste => ({ p: rond(x, y, rx, ry), w: [1.6, 2, 1.4], v: 60 });
const paupieres = (x: number, y: number, e: number): Geste[] => [-1, 1].map(s => ({ p: [[x + s * e - 3.4, y], [x + s * e, y + 1.1], [x + s * e + 3.4, y]], w: 1.8, v: 30 }));
const usure = (x: number, y: number): Geste => ({ p: Array.from({ length: 9 }, (_, i): Pt => [x + i * 2.4, y + (i % 2 ? 6 : 0) + hash(i, 3) * 2]), w: 1, v: 100, sec: .5 });
export const AUTRES: readonly [Geste[], Geste[]] = [
  [ // un vieux batelier, son chapeau, sa rame
    tete(118, 88, 17, 19), ...paupieres(118, 88, 6.6), { p: [[92, 76], [106, 71], [130, 70.5], [145, 75]], w: [1.6, 2.6, 1.4], v: 60 }, { p: [[103, 71.5], [105, 57], [117, 53], [131, 57], [133, 71]], w: 2, v: 60 }, { p: zig(108, 66, 130, 65, 9, 9, .6), w: 1.1, v: 100, sec: .1 },
    { p: [[104, 96], [104, 112], [112, 122], [119, 125], [126, 121], [133, 111], [133, 96]], w: [1.2, 1.9, 1.2], v: 60 }, ...[109, 114, 119, 124, 129].map((x): Geste => ({ p: [[x, 102 + Math.abs(x - 119) * .2], [x + 1, 110], [x - .5, 119 - Math.abs(x - 119) * .6]], w: 1, v: 60 })),
    { p: [[104, 113], [88, 121], [80, 140], [76, 172], [74, 206]], w: [1.6, 2.3, 1.7], v: 60 }, { p: [[133, 113], [149, 121], [157, 140], [160, 172], [162, 206]], w: [1.6, 2.3, 1.7], v: 60 }, { p: [[119, 126], [118, 160], [119.5, 206]], w: 1.1, v: 60 }, { p: zig(150, 130, 156, 200, 14, 22, .8), w: 1, v: 100, sec: .12 }, { p: [[92, 136], [95, 170], [93, 206]], w: 1, v: 60, sec: .2 },
    { p: [[166, 24], [165, 120], [163, 208]], w: 2.2, v: 60 }, { p: [[166, 24], [160, 30], [159.5, 52], [165.6, 62]], w: 1.5, v: 60 }, { p: [[166, 24], [171.5, 31], [171.5, 52], [165.6, 62]], w: 1.5, v: 60 }, usure(40, 182),
  ],
  [ // une petite fille, sa bobine de fil
    tete(66, 104, 17.5, 18.5), ...paupieres(66, 107, 6.4), { p: [[49, 101], [53, 90], [66, 94], [79, 90], [83, 101]], w: 1.6, v: 60 }, { p: [[66, 85.5], [65.5, 90], [66, 94]], w: 1.1, v: 60 }, { p: zig(54, 92, 78, 92, 8, 11, .3), w: 1, v: 100, sec: .16 },
    ...[-1, 1].flatMap((s): Geste[] => [{ p: [[66 + s * 17, 104], [66 + s * 23, 114], [66 + s * 20, 124], [66 + s * 24, 134], [66 + s * 21, 143]], w: [1.6, 2.6, 1.6], v: 60 }, { p: [[66 + s * 18, 112], [66 + s * 25, 118], [66 + s * 18, 124], [66 + s * 25, 130], [66 + s * 19, 137]], w: 1.2, v: 60 }, { p: [[66 + s * 18, 143], [66 + s * 24, 144.5]], w: 2, v: 60 }]),
    { p: [[56, 122], [50, 132], [44, 156], [38, 186]], w: [1.5, 2, 1.6], v: 60 }, { p: [[76, 122], [82, 132], [88, 156], [94, 186]], w: [1.5, 2, 1.6], v: 60 }, { p: [[38, 186], [52, 189], [66, 187], [80, 189.5], [94, 186]], w: 1.7, v: 60 }, { p: zig(82, 146, 88, 184, 10, 12, .8), w: 1, v: 100, sec: .14 },
    { p: [[54, 188], [54, 200], [48, 203], [58, 203.5]], w: 1.6, v: 60 }, { p: [[78, 188], [78, 200], [74, 203], [84, 203.5]], w: 1.6, v: 60 }, { p: [[52, 138], [58, 148], [64, 151]], w: 1.7, v: 60 }, { p: [[80, 138], [75, 148], [69, 151]], w: 1.7, v: 60 },
    { p: [[61, 147], [71, 147]], w: 2, v: 60 }, { p: [[61, 157], [71, 157]], w: 2, v: 60 }, { p: zig(63, 149, 69, 155, 5, 5, .1), w: 1.3, v: 60 }, usure(112, 186),
  ],
];
/** Le bout de fil de la bobine : quand on arrive, la plume est en train de le finir. */
export const FIL: Geste = { p: [[71, 154], [84, 162], [98, 158], [112, 168], [127, 163]], w: 1.1, v: 74 };

/** La feuille arrachée, seule : `S` pixels par point, vide là où le livre en a gardé un lambeau. Pour qui veut la montrer ailleurs. */
export function feuilleArrachee(papier: Buf, S = 1): Buf {
  const b = papier; for (let Y = 0; Y < PAGE_H * S; Y++) { const w = Math.round(dechirure(Y / S) * S); for (let X = 0; X < w && X < PAGE_W * S; X++) b.px[Y * b.w + X] = 0; for (let k = 0; k < 2 * S; k++) if (b.get(w + k, Y)) b.set(w + k, Y, hash(w + k, Y) > .3 ? 0xffd4f0f8 : 0xffbae0ef); }
  return b;
}
