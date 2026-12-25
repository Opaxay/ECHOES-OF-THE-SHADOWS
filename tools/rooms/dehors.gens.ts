/**
 * CEUX DE LA VILLE, peints un par un sur une planche : `public/art/rooms/dehors.gens.png`. Une ligne par personne (PASSANTS, src/levels/dehors.gens.ts).
 * Les postures communes viennent des marionnettes ; les trois autres sont modelées ici, membre par membre.
 */
import type { Puppet } from '../../src/core/types';
import { CASE, PASSANTS, type Passant } from '../../src/levels/dehors.gens';
import { peindre, updatePuppet } from '../../src/puppets/index';
import { hex } from '../paint/kit';
import type { Col } from '../paint/kit';
import type { Toile } from './dehors';

type V = readonly [number, number]; type Os = readonly [V, number, V, number];
/** Vers la droite, vers le haut, depuis les pieds. `yeux` : le milieu de chaque visage. `ajours` : les plis clairs qui séparent deux corps noirs. */
interface Corps { os: Os[]; pleins?: V[][]; yeux: V[]; ajours?: V[][] }
const { w: L, h: H, sol: SOL } = CASE, SOUS = 5;

const os = (a: V, ra: number, b: V, rb: number): Os => [a, ra, b, rb];
const chaine = (r: readonly number[], ...p: V[]): Os[] => p.slice(1).map((q, i) => os(p[i]!, r[i]!, q, r[i + 1]!));
const touche = ([a, ra, b, rb]: Os, x: number, y: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k) <= ra + (rb - ra) * k; };
function dedans(p: V[], x: number, y: number) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[i]!, [bx, by] = p[j]!; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) r = !r; } return r; }
/** Une tête : le crâne, la mâchoire ; de profil, un nez et un menton. `r` : son regard, -2 .. 2. */
const tete = ([x, y]: V, k: number, r: number): Os[] => { const s = Math.sign(r), a = Math.abs(r) / 2; return [os([x - s * a * .4, y + k * .25], k, [x, y], k * .96), os([x, y - k * .4], k * .72, [x + s * a * k * .5, y - k * .75], k * .5), ...a > .8 ? [os([x + s * k * .8, y], k * .3, [x + s * k * 1.3, y - k * .25], k * .2)] : []]; };

/** Un père, et sur ses épaules un petit qui lui tient le front. Il lui tient les chevilles. `montre` : le petit nous a vus, il tend le bras. */
function pere(r: number, montre: number): Corps {
  const t: V = [0, 24.4], e: V = [1.4 + r * .2, 37.8];
  return {
    os: [...chaine([1.2, 1.7, 2.1], [-3.4, 1.2], [-2.7, 7], [-2, 13]), os([-3.3, .8], 1, [-4.9, .6], .8), ...chaine([1.2, 1.7, 2.1], [2.4, 1.2], [2.7, 7], [1.9, 13]), os([2.4, .8], 1, [4.2, .6], .8),
      ...chaine([1.7, 1.3, 1.1], [-4.6, 19.6], [-7.6, 15.8], [-3.4, 17.6]), ...chaine([1.7, 1.3, 1.1], [4.6, 19.6], [7.6, 16], [3.6, 17.8]), ...tete(t, 2.75, r),
      ...chaine([1.6, 1.4, 1, .9], [-1.4, 27], [-4, 24.6], [-3.7, 19.4], [-4.4, 18.4]), ...chaine([1.6, 1.4, 1, .9], [2.2, 27], [4.3, 24.6], [4, 19.6], [4.8, 18.6]),
      os([.5, 28.4], 2, [1, 32.4], 1.7), ...tete(e, 2.8, r), os([1.1, 34.4], .9, [1, 33], 1), ...chaine([1.1, .9, .8], [-.8, 32.6], [-3.6, 30.4], [-2, 27.6]), ...chaine([1.1, .9, .75], [2.6, 32.6], [5 + .6 * montre, 30.2 + 3.4 * montre], [2.6 + 6.6 * montre, 27.6 + 7.6 * montre]),
      ...[[-1.8, 2.2, -2.8, 3.2], [0, 2.9, -.4, 4.3], [1.8, 2.3, 2.6, 3.4]].map(([a, b, c, d]) => os([e[0] + a!, e[1] + b!], .7, [e[0] + c!, e[1] + d!], .3))],
    pleins: [[[-4.4, 9.4], [-3.9, 14], [-5.4, 19.8], [-3, 21.8], [3, 21.8], [5.4, 19.8], [3.9, 14], [4.5, 9.4]]], yeux: [t, e],
    ajours: [[[-2.9, 26.4], [-1.8, 27.8], [0, 28.2], [1.8, 27.8], [2.9, 26.4]], [[0, 11], [0, 1]], [[-1.6, 20.6], [0, 18.6], [1.6, 20.6]], [[0, 18], [0, 12]]],
  };
}
/** Le vent lui prend son drap. Un bras sur la corde, l'autre dans la toile. `tire` 0..1 : elle le ramène à elle. */
function lavandiere(r: number, tire: number): Corps {
  const p = tire * 1.4, t: V = [1 + p + r * .1, 24.4], ch: V = [t[0] - r * .9 + (r === 0 ? 1 : 0), 27.6];
  return {
    os: [...tete(t, 2.6, r), os(ch, 1.5, [ch[0] - Math.sign(r) * .5, ch[1] - .6], 1.4), os([.8 + p, 21.8], 1, [.5 + p, 20.4], 1.3),
      ...chaine([1.5, 1.2, .9], [-2 + p, 19.8], [-5.2 + p * .5, 23], [-5, 28.4]), ...chaine([1.5, 1.2, .9], [1.4 + p, 19], [-3 + p * 1.6, 15.6 + tire], [-7.8 + p * 1.8, 16.4 + tire * 2]), os([-1.6, 1], 1, [-3, .7], .8), os([2.2, 1], 1, [.9, .7], .8)],
    pleins: [[[-3.2 + p, 20.4], [-1 + p, 21.6], [2.2 + p, 21.6], [3.7 + p, 19.8], [3 + p, 15.4], [2.6 + p * .8, 13.2], [3.8 + p * .5, 8], [4, 1.4], [1.2, 1.8], [-1.6, 1.2], [-4.4, 2.2], [-7, 1.4], [-4.8, 7.4], [-2 + p * .8, 13.2], [-2.4 + p, 15.6]]], yeux: [t],
    ajours: [[[-2 + p * .8, 13.6], [2.6 + p * .8, 13.6]], [[-1.4, 11], [-3.8, 3.4]], [[1.2, 11], [1, 3.6]]],
  };
}
/** Assis au bord du balcon, les jambes dans le vide, une main sur chaque barreau. `b` : le balancement de ses jambes. */
function perche(r: number, b: number): Corps {
  const t: V = [r * .15, 8.8];
  return {
    os: [...tete(t, 2.75, r), ...[[-1.9, 2.3, -3, 3.1], [-.2, 3, -.8, 4.4], [1.7, 2.5, 2.4, 3.8]].map(([a, d, c, e]) => os([t[0] + a!, t[1] + d!], .7, [t[0] + c!, t[1] + e!], .3)), os([0, 5.6], 1, [0, 4.8], 1.6), os([0, 4], 2.2, [0, .8], 3),
      ...chaine([1.1, .9, 1], [-1.8, 4.4], [-3.8, 3], [-2.4, 5.8]), ...chaine([1.1, .9, 1], [1.8, 4.4], [3.8, 3], [2.4, 5.8]),
      ...chaine([1.6, 1.3, 1], [-1.7, .8], [-1.9, -2], [-2 - b * .9, -5.6 + Math.abs(b) * .5]), ...chaine([1.6, 1.3, 1], [1.7, .8], [1.9, -2], [2 - b * .9, -5.6 + Math.abs(b) * .5]), os([-2.1 - b, -6.2 + Math.abs(b) * .5], 1, [-3.2 - b, -6.4 + Math.abs(b) * .7], .8), os([2.1 - b, -6.2 + Math.abs(b) * .5], 1, [3.2 - b, -6.4 + Math.abs(b) * .7], .8)],
    yeux: [t], ajours: [[[0, .5], [0, -5]]],
  };
}

/**
 * Un enfant derrière le parapet. À cette taille chaque pixel compte : il est dessiné à la main, en pièces qui bougent l'une sur l'autre.
 * `#` le corps, `+` un pli, `h` un bord que le soleil frôle. La dernière ligne de chaque pièce est à la hauteur donnée à `poser`, sa colonne du milieu sur l'axe.
 */
const TETE = `
...######...
..#########.
.##########.
############
.##########.
############
.##########.
.##########.
..########..
...######...`, PENCHEE = `
....###.....
.########...
.#########..
###########.
.###########
.###########
.###########
..#########.
...######...`, EPAULES = `
......####......
....########....
..############..
.##############.
################`, BRAS = `
...+++++++++++++++....
.+#######+############
######+++#############
.+++++##############+.`, POINGS = `
.##.........##.
####.......####
####.......####`, TRONC = [...Array(12).fill('.########.'), ...Array(7).fill('.###..###.')].join('\n');
/** `leve` 0..3 : les doigts, les cheveux, les yeux, les épaules. Puis les bras croisés : `regard` -2..2, `souffle`, `joue` 0..1 : posée sur le bras. */
interface Guet { leve?: number; regard?: number; souffle?: number; joue?: number }
const GUET: readonly Guet[] = [{ leve: 0 }, { leve: 1 }, { leve: 2 }, { leve: 3 }, { joue: 1 }, { joue: 1, souffle: 1 }, ...[0, 1].flatMap(souffle => [-2, -1, 0, 1, 2].map(regard => ({ regard, souffle }))), { joue: .5 }];
function guetteur({ leve = 4, regard = 0, souffle = 0, joue = 0 }: Guet, px: (x: number, z: number, c: Col) => void) {
  const [noir, pli, , haut] = TEINTES.pres.map(c => hex(c)) as [Col, Col, Col, Col], bas = [-19, -13, -10, -5, 0][leve]! + souffle, tour = Math.trunc(regard / 2), poser = (piece: string, x: number, z: number) => {
    const l = piece.trim().split('\n'); l.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') px(x + i - (r.length >> 1), z + l.length - 1 - j, c === '+' ? pli : c === 'h' ? haut : noir); }));
  };
  poser(TRONC, 0, -6); if (leve > 2) poser(EPAULES, 0, 16 + bas); if (joue === 1) poser(PENCHEE, -3, 19 + souffle); else if (leve) poser(TETE, joue ? -2 : tour, (joue ? 20 : 21) + bas);
  if (leve < 4) poser(POINGS, 0, 14); else poser(BRAS, 0, 14);
  if (leve) for (const [x, z] of joue === 1 ? [[-5, 24], [-2, 23]] as const : joue ? [[-4, 24], [-1, 24]] as const : [[-2, 25], [1, 25]] as const) px(x + (joue ? 0 : tour + regard), z + (joue ? souffle : bas), CYAN);
}

/** Plus haut dans la ville, l'air les éclaircit et les plis s'effacent. */
const TEINTES = { pres: ['100a22', '3a1a48', 'ec8a50', '74305a'], loin: ['2a1540', '2a1540', 'cc6450', '4a1f52'] } as const, CYAN = hex('62c8d6');
/** Ce qu'on garde d'un corps : du vide, du noir, un pli clair, un oeil. */
type Grille = Uint8Array; const NOIR = 1, PLI = 2, OEIL = 3;
function modeler(c: Corps, r: number): Grille {
  const g = new Uint8Array(L * H), pose = (x: number, y: number, v: number) => { const X = Math.round(x) + L / 2, Y = SOL - 1 - Math.round(y - .5); if (X >= 0 && X < L && Y >= 0 && Y < H && g[Y * L + X]) g[Y * L + X] = v; };
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { let n = 0; for (let a = 0; a < SOUS; a++) for (let b = 0; b < SOUS; b++) { const x = i - L / 2 + (a + .5) / SOUS - .5, y = SOL - 1 - j + (b + .5) / SOUS; if (c.os.some(o => touche(o, x, y)) || c.pleins?.some(p => dedans(p, x, y))) n++; } if (n * 2 >= SOUS * SOUS) g[j * L + i] = NOIR; }
  for (const l of c.ajours ?? []) for (let k = 1; k < l.length; k++) { const [ax, ay] = l[k - 1]!, [bx, by] = l[k]!, n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))); for (let i = 0; i <= n; i++) pose(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, PLI); }
  if (Number.isInteger(r)) for (const [x, y] of c.yeux) for (const u of r === 0 ? [-1, 1] : Math.abs(r) === 1 ? [r - 1, r + 1] : [r]) pose(x + u, y + .4, OEIL);
  return g;
}

/** Une image par colonne : quatre de ce qu'il faisait avant nous, deux où il se tourne, puis ses trois regards. */
const AVANT = 4, REGARDS = [-1, 0, 1], VERS = AVANT + CASE.passage, MODELES: Record<string, (r: number, k: number) => Corps> = { pere, lavandiere, perche };
const GESTE: Record<string, readonly number[]> = { lavandiere: [0, .35, .8, 1, .5, .2, 0, 0, 0], perche: [-1, -.3, .5, 1, .4, .1, 0, 0, 0], pere: [0, 0, 0, 0, .3, .75, 1, 1, 1] };
/** Où il regarde dans cette colonne ; en se tournant, il est entre les deux. */
const regard = (c: number, avant: number) => c < AVANT ? avant : c >= VERS ? REGARDS[c - VERS]! : avant + (Math.sign(avant) - avant) * (c - AVANT + 1) / (CASE.passage + 1);
function troupe(elan = 40): Map<string, Grille> {
  const l: { cle: string; x: number; y: number; p: Puppet }[] = []; let n = 0;
  for (const q of PASSANTS) for (const c of q.marionnettes ? [0, 4, 5, 6, 7, 8] : []) {
    const x = 30 + (n % 8) * 60, y = 62 + Math.floor(n / 8) * 66; n++;
    for (const m of q.marionnettes!) { const k = c < VERS ? (c ? c - AVANT + 1 : 0) / (CASE.passage + 1) : 1, r = m.avant * 45 * (1 - k) + (c < VERS ? Math.sign(q.avant) : REGARDS[c - VERS]!) * 16 * k, p: Puppet = { kind: 'voisin', forme: m.forme, x: x + m.dx, z: 0, screenId: `r${y}`, scale: m.s, facing: 1, anim: m.anim, animTime: m.t, alpha: 1, eyes: .9, dread: 0, lookAt: { x: x + m.dx + r, z: 40 * m.s } }; for (let i = 0; i < elan; i++) updatePuppet(p, 1 / 60); l.push({ cle: q.id + c, x, y, p }); }
  }
  const vu = new Uint8ClampedArray(480 * 270 * 4), out = new Map<string, Grille>(); peindre({ cam: { x: 0, y: 0 }, puppets: l.map(q => q.p), screens: [...new Set(l.map(q => q.y))].map(y => ({ id: `r${y}`, y, x0: 0, x1: 480, z0: 0, z1: 60 })), time: 0 }, vu);
  for (const { cle, x, y } of l) { const g = new Uint8Array(L * H); for (let j = 0; j < SOL; j++) for (let i = 0; i < L; i++) { const X = x - L / 2 + i, Y = y - SOL + j, k = (Y * 480 + X) * 4; if (X >= 0 && X < 480 && Y >= 0) g[j * L + i] = vu[k + 1]! > 90 ? OEIL : vu[k]! > 200 ? NOIR : vu[k]! > 70 ? PLI : 0; } out.set(cle, g); }
  return [...out].every(([cle, g]) => +cle.slice(-1) < VERS || g.includes(OEIL)) ? out : troupe(elan + 7); // l'un d'eux clignait : un peu plus tard
}

/** La fileuse, un poing sur la hanche : la taille et la jupe la disent mieux qu'un châle. Haute de 50. */
const FILEUSE: Corps = {
  os: [os([.4, 44.4], 4, [.2, 42.6], 3.6), os([3.4, 47], 2.3, [2.6, 45.6], 2), os([0, 39.6], 1.8, [0, 37], 2.4), ...chaine([2.5, 2, 1.7], [-5.4, 35], [-10.6, 28], [-4.6, 24.4]), ...chaine([2.4, 2, 1.7, 1.9], [5.4, 35], [7.6, 27.6], [8.6, 20.4], [8.8, 18.6]), os([-3.4, 1.4], 1.7, [-5.4, 1.2], 1.4), os([3.4, 1.4], 1.7, [5.4, 1.2], 1.4)],
  pleins: [[[-5.8, 36.6], [-2, 38.4], [2, 38.4], [5.8, 36.6], [4.6, 29], [3.4, 25.4], [6, 18], [9, 3], [-9, 3], [-6, 18], [-3.4, 25.4], [-4.6, 29]]], yeux: [],
};
/** Une marionnette, seule, posée dans une case. Elle ne cligne pas. */
const moules = new Map<string, Grille>();
function mouler(kind: 'voisin' | 'marcheur', forme: number, s: number, anim: string, vers = 0): Grille {
  const cle = [kind, forme, s, anim, vers].join(), deja = moules.get(cle); if (deja) return deja; let g = new Uint8Array(L * H);
  for (let elan = 40; elan < 90; elan += 9) {
    const p: Puppet = { kind, forme, x: 240, z: 0, screenId: 'm', scale: s, facing: 1, anim, animTime: 3, alpha: 1, eyes: .9, dread: 0, ...(vers ? { lookAt: { x: 240 + vers, z: 40 * s } } : {}) }, vu = new Uint8ClampedArray(480 * 270 * 4); for (let i = 0; i < elan; i++) updatePuppet(p, 1 / 60);
    peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: 'm', y: 200, x0: 0, x1: 480, z0: 0, z1: 60 }], time: 0 }, vu); g = new Uint8Array(L * H); for (let j = 0; j < SOL; j++) for (let i = 0; i < L; i++) { const k = ((200 - SOL + j) * 480 + 240 - L / 2 + i) * 4; g[j * L + i] = vu[k + 1]! > 90 ? OEIL : vu[k]! > 200 ? NOIR : vu[k]! > 70 ? PLI : 0; }
    if (kind === 'marcheur' || g.includes(OEIL)) break;
  }
  moules.set(cle, g); return g;
}
/** Quelqu'un, debout sur un mur, tourné vers nous. Il ne déborde pas du mur : sans mur, pas d'ombre. */
export function quelquun(t: Toile, x: number, y: number, forme: number, o: { s?: number; cote?: number; yeux?: boolean; vers?: number } = {}) {
  const s = o.s ?? .44, cote = o.cote ?? 1, g = mouler('voisin', forme, s, 'ecoute', o.vers), T = TEINTES[s < .5 ? 'loin' : 'pres'].map(c => hex(c)) as Col[], v = (i: number, j: number) => i < 0 || j < 0 || i >= L || j >= H ? 0 : g[j * L + i]!;
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const k = v(i, j), X = x - L / 2 + i, Y = y - SOL + 1 + j; if (!k || !t.plein(X, Y)) continue; const flanc = !v(i + cote, j) && v(i - cote, j) && v(i - 2 * cote, j), haut = !v(i, j - 1) && v(i, j + 1); t.px(X, Y, k === OEIL ? o.yeux === false ? T[0]! : CYAN : flanc && (haut || (j * 5 + i) % 7 > 1) ? T[2]! : haut ? T[3]! : k === PLI ? T[1]! : T[0]!); }
}
/** Des yeux dans une fenêtre noire. Le nombre, ce sont eux qui le disent. */
export function yeux(t: Toile, x: number, y: number) { t.px(x, y, CYAN); t.px(x + 2, y, CYAN); }
/** Une rue presque vide : quelqu'un, puis longtemps personne. Jamais deux fois le même d'affilée. */
const PASSAGE = [13, 17, 18, 11, 14, 10, 19, 12, 16, 15]; let passe = 0;
export function rue(t: Toile, R: () => number, x0: number, x1: number, y: (x: number) => number, sx: number, pas = 120) { for (let x = x0 + (.25 + R() * .5) * pas; x < x1 - 10; x += pas * (.7 + R() * .7)) quelquun(t, Math.round(x), Math.round(y(x)), PASSAGE[passe++ % PASSAGE.length]!, { cote: x < sx ? 1 : -1, yeux: R() < .75, vers: x < sx ? 16 : -16 }); }
/** Quelqu'un qui s'en va, de dos, `h` px de haut (un enfant : moins) : `x` son corps, `.` le jour. */
export function deDos(forme: number, h: number): string[] {
  const g = mouler('marcheur', forme, h / 58, 'de_dos'), l = Array.from({ length: SOL }, (_, j) => Array.from({ length: L }, (_, i) => g[j * L + i] ? 'x' : '.').join('')).filter(r => r.includes('x')), a = Math.min(...l.map(r => r.indexOf('x'))), b = Math.max(...l.map(r => r.lastIndexOf('x')));
  return l.map(r => r.slice(a, b + 1));
}

/** L'ombre de quelqu'un debout, de la taille `h` : vrai à l'intérieur ; u depuis son axe, v depuis ses pieds. */
export function silhouette(g: 'fichu' | 'homme' | 'enfant', h: number): (u: number, v: number) => boolean {
  if (g === 'fichu') return (u, v) => { const x = u * 50 / h, y = v * 50 / h; return FILEUSE.os.some(o => touche(o, x, y)) || FILEUSE.pleins!.some(p => dedans(p, x, y)); };
  const s = h / (g === 'enfant' ? 32 : 50), p: Puppet = { kind: 'voisin', forme: g === 'homme' ? 13 : 12, x: 240, z: 0, screenId: 'm', scale: s, facing: 1, anim: 'ecoute', animTime: 3, alpha: 1, eyes: 0, dread: 0 }; for (let i = 0; i < 40; i++) updatePuppet(p, 1 / 60);
  const vu = new Uint8ClampedArray(480 * 270 * 4); peindre({ cam: { x: 0, y: 0 }, puppets: [p], screens: [{ id: 'm', y: 200, x0: 0, x1: 480, z0: 0, z1: 120 }], time: 0 }, vu); return (u, v) => v >= 0 && v < 120 && Math.abs(u) < 60 && vu[((199 - Math.floor(v)) * 480 + Math.round(240 + u)) * 4]! > 60;
}

const DRAP = ['ffdc94', 'ffb566', 'ec8a50', 'cc6450'].map(c => hex(c));
export function planche(): { w: number; h: number; data: Uint8ClampedArray } {
  const W = L * CASE.colonnes, rangs = PASSANTS.length + 1 + Math.ceil(GUET.length / CASE.colonnes), out = { w: W, h: H * rangs, data: new Uint8ClampedArray(W * H * rangs * 4) }, px = (x: number, y: number, c: Col) => out.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4), poses = troupe();
  const habiller = (g: Grille, q: Passant, X: number, Y: number) => {
    const [noir, pli, bord, haut] = TEINTES[q.loin ? 'loin' : 'pres'].map(c => hex(c)) as [Col, Col, Col, Col], v = (x: number, y: number) => x < 0 || y < 0 || x >= L || y >= H ? 0 : g[y * L + x]!;
    // le soleil est derrière eux : il ne leur donne qu'un bord, du côté où il est
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const k = v(x, y); if (!k) continue; if (q.id === 'perche' && y < SOL - 1 && y > SOL - 7 && Math.abs(x - L / 2) === 2) { px(X + x, Y + y, hex('4a1f52')); continue; } const flanc = !v(x + q.cote, y) && v(x - q.cote, y) && v(x - 2 * q.cote, y), h = !v(x, y - 1) && v(x, y + 1); px(X + x, Y + y, k === OEIL ? CYAN : flanc && (h || (y * 5 + x) % 7 > 1) ? bord : h ? haut : k === PLI ? pli : noir); }
  };
  PASSANTS.forEach((q, n) => { for (let c = 0; c < CASE.colonnes; c++) { const f = MODELES[q.id], r = regard(c, q.avant), g = f ? modeler(f(r, GESTE[q.id]?.[c] ?? 0), r) : poses.get(q.id + (c < AVANT ? 0 : c)); if (!g) throw new Error(q.id); habiller(g, q, c * L, n * H); } });
  GUET.forEach((q, n) => { const X = n % CASE.colonnes * L, Y = (PASSANTS.length + 1 + Math.floor(n / CASE.colonnes)) * H; guetteur(q, (x, z, c) => px(X + L / 2 + x, Y + SOL - 1 - z, c)); });
  // le drap que le vent emporte : il tient par le haut, et par le coin qu'elle a rattrapé
  for (let k = 0; k < 6; k++) for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
    const a = k * Math.PI / 3, u = x / 29, v = y / 24, onde = Math.sin(u * 7 + a + v * 2.2), fin = 22 + onde * 1.8 + (1 - u) * 3 - (u > .8 ? (u - .8) * 34 : 0), gauche = 6 - v * 6 + Math.sin(v * 5 + a) * 1.2;
    if (x >= gauche && y <= fin) px(k * L + x, H * PASSANTS.length + y, DRAP[Math.max(0, Math.min(3, Math.round(1.35 - onde * 1.1 + (y > fin - 1.4 ? .9 : 0) + ((x + y) & 1 ? .22 : -.22))))]!);
  }
  return out;
}
