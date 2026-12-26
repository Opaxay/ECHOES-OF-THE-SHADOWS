/**
 * LA COLÈRE : ce que la ville a crié sur ses murs contre le géant. Rien n'y est écrit : on barre sa tête, on le chasse, on se cache de lui.
 * Trois peintures, donc trois foules : le rouge des furieux, la suie des peureux, la chaux de ceux qui sont venus après.
 */
import { MAISONS, PLAN } from '../../src/levels/arche.room';
import { hex } from '../paint/kit';
import type { Rng } from '../paint/kit';
import { geant } from './arche.geant';
import { Deco, noise, rng } from './seuil.brushes';

type P2 = readonly [x: number, z: number];
/** Où l'on peint : le pied du mur, là où il y a de quoi peindre, et ce qui est déjà noir (le rouge doit s'y voir). */
export interface Mur { n: number; ok(x: number, z: number): boolean; noir(x: number, z: number): boolean }
const ROUGE = ['7a1822', 'a8202a', 'd03a34'] as const, SUIE = ['0c0916', '140f22', '21182f'] as const, CHAUX = ['dcb8a0', 'f4dcbc', 'fbe8c8'] as const, OCRE = 'e89a48';
type Encre = readonly [string, string, string];

function pose(d: Deco, m: Mur, x: number, z: number, c: string, k: number) { x = Math.round(x); z = Math.round(z); if (z < 1 || !m.ok(x, z)) return; d.tint(x, m.n - z, hex(c), k); if (m.noir(x, z) && c !== SUIE[0]) d.setMat(x, m.n - z, { emit: .16 * k }); }
/** Un coup de brosse le long d'une ligne : des poils qui sèchent en route, un bord épais, et ce qui coule. */
function coup(d: Deco, m: Mur, l: readonly P2[], r: number, e: Encre, sd: number, o: { sec?: number; coule?: number; R?: Rng } = {}) {
  let long = 0; const seg = l.slice(1).map((b, i) => { const a = l[i]!, q = Math.hypot(b[0] - a[0], b[1] - a[1]), s = { a, b, q, d: long }; long += q; return s; }), sec = o.sec ?? .5;
  const x0 = Math.min(...l.map(p => p[0])) - r - 1, x1 = Math.max(...l.map(p => p[0])) + r + 1, z0 = Math.min(...l.map(p => p[1])) - r - 1, z1 = Math.max(...l.map(p => p[1])) + r + 1;
  for (let x = Math.floor(x0); x <= x1; x++) for (let z = Math.floor(z0); z <= z1; z++) {
    let best = 1e9, t = 0, cote = 0; for (const s of seg) { const ex = s.b[0] - s.a[0], ez = s.b[1] - s.a[1], u = Math.max(0, Math.min(1, ((x - s.a[0]) * ex + (z - s.a[1]) * ez) / (s.q * s.q || 1))), dx = x - s.a[0] - ex * u, dz = z - s.a[1] - ez * u, q = Math.hypot(dx, dz); if (q < best) { best = q; t = s.d + u * s.q; cote = (dx * ez - dz * ex) / (s.q || 1); } }
    const k = t / (long || 1), large = r * (.86 + noise(t * .12, sd, 3) * .3) * (k > .93 ? 1 - (k - .93) * 5 : 1); if (best > large) continue;
    const poil = noise(cote * .9 + 40, t * .035, sd), use = sec * (.18 + k * .75); if (r > 1.2 && poil < use * .62) continue;
    pose(d, m, x, z, poil > .72 ? e[2] : best > large - 1.1 && r > 2 ? e[0] : e[1], r > 1.2 ? .82 + poil * .18 : .9);
  }
  const R = o.R; if (R && o.coule) for (let i = 0; i < o.coule; i++) { const s = R.pick(seg), u = R(), x = s.a[0] + (s.b[0] - s.a[0]) * u + R.range(-r, r) * .6, z = s.a[1] + (s.b[1] - s.a[1]) * u - r * .5, h = R.range(5, 10 + r * 3); for (let q = 0; q < h; q++) pose(d, m, x, z - q, e[1], .9 - q / h * .35); pose(d, m, x, z - h, e[2], .9); if (h > 14) { pose(d, m, x + 1, z - h, e[1], .8); pose(d, m, x, z - h - 1, e[1], .8); } }
}
/** Sa tête, vite faite, et la croix sur sa figure ; les cornes dépassent, c'est à elles qu'on le reconnaît. Chacun la dessine à sa façon, tout le monde y met la même croix. `s` : hauteur, cornes comprises, px. */
export function barree(d: Deco, m: Mur, x: number, z: number, s: number, tete: 'suie' | 'rouge' | 'chaux', croix: 'rouge' | 'chaux' | 'suie', sd: number) {
  const R = rng(sd), enc = { suie: SUIE, rouge: ROUGE, chaux: CHAUX }, e = enc[tete], c = enc[croix], r = s * .25, h = r * 1.2, p = Math.max(1, s * .055), t = R.range(-.06, .06) * s, plein = tete !== 'chaux' || R.chance(.5);
  for (let i = -Math.ceil(r) - 1; i <= r + 1; i++) for (let j = -Math.ceil(h) - 1; j <= h; j++) { const q = Math.hypot(i / (r * (j < 0 ? 1 + j / h * .35 : 1)), j / h) + (noise(i * .6, j * .6, sd) - .5) * .22; if (plein ? q < 1 : q < 1 && q > 1 - p * 1.3 / r) pose(d, m, x + i, z + j, e[1], .95); }
  for (const q of [-1, 1]) for (const [k, g] of [[0, p * 1.5], [1, p * 1.05], [2, p * .6]] as const) { const l: P2[] = [[x + q * r * .6, z + h * .72], [x + q * r * 1.45, z + h * 1.0], [x + q * r * 1.85, z + h * 1.55 + t * q], [x + q * r * 1.62, z + h * 2.3 + t * q]]; coup(d, m, l.slice(k, k + 2), g, e, sd + q + k, { sec: .05 }); }
  const a = r * 1.35; coup(d, m, [[x - a, z + a * .95], [x + a * .1, z + a * .08], [x + a * 1.1, z - a * 1.15]], p, c, sd + 5, { sec: .3, coule: s > 22 ? 3 : 1, R }); coup(d, m, [[x + a * 1.05, z + a * .85], [x, z - a * .1], [x - a, z - a * 1.2]], p, c, sd + 6, { sec: .4, coule: s > 22 ? 2 : 1, R });
}

/** Les gens, à la suie ou au rouge. `o` : une flamme ; `x` : leur trait. Tous regardent vers la droite. */
const GENS = {
  lance: ['.........xx', '..xx.....xx', '.xxxx...xx.', '.xxxx..xx..', '..xx..xx...', '.xxxxxx....', 'xxxxxx.....', 'x.xxxx.....', 'x.xxxx.....', '..xxxx.....', '..xxxxx....', '.xxx.xxx...', '.xx....xx..', 'xx......xx.'],
  torche: ['........o..', '..xx...ooo.', '.xxxx..oOo.', '.xxxx...x..', '..xx....x..', '.xxxxx.xx..', 'xxxxxxxxx..', 'x.xxxx..x..', 'x.xxxx..x..', '..xxxx.....', '.xxxxxx....', '.xxx.xxx...', 'xx.....xx..', 'x.......xx.'],
  fourche: ['............x.x.x', '..xx........x.x.x', '.xxxx.......xxxxx', '.xxxx.........x..', '..xx........xx...', '.xxxxx.....xx....', 'xxxxxxxx.xxx.....', 'x.xxxx.xxx.......', '..xxxxxxx........', '..xxxx...........', '.xxxxxx..........', '.xx..xxx.........', 'xx.....xx........', 'x.......xx.......'],
  poing: ['.......xx..', '..xx...xx..', '.xxxx..xx..', '.xxxx.xx...', '..xx.xx....', '.xxxxx.....', 'xxxxxx.....', 'xxxxxxx....', '.xxxxxx....', '.xxxxxxx...', 'xxxxxxxx...', 'xxxxxxxxx..', '.xx...xx...'],
  /** le chassé : il court, tout seul, la lampe devant lui */
  chasse: ['....x.........x.......', '...xx.........xx......', '...xx.........xx......', '...xxx.......xxx......', '....xxx.xxx.xxx.......', '.....xxxxxxxxx........', '.......xxxxx..........', '.......xxxxx..........', '........xxx...........', '.....xxxxxxxxx........', '...xxxxxxxxxxxxx......', '..xxxxxxxxxxx.xxxxo...', '.xxxxxxxxxxxx...xoOo..', 'xxx.xxxxxxxxx....ooo..', 'xx..xxxxxxxxxx....o...', 'x..xxxxxxxxxxx........', '..xxxxxxxxxxxxx.......', '.xxxxxxxxxxxxxxx......', 'xxxxx.xxxx.xxxxxx.....', '.xx...xxx.....xxxx....', '.....xxx........xx....', '....xxx.........xxx...', '...xxx............xx..', '..xx..................', '.xxx..................'],
  /** ceux qui n'ont pas de pierre : ils s'enfuient, les bras en l'air, un petit de chaque âge derrière */
  fuit: ['.x......x..', '.xx.xx.xx..', '..xxxxxx...', '...xxxx....', '....xx.....', '...xxxx....', '...xxxxx...', '...xxxx....', '...xxxx....', '..xxxxxx...', '.xxxxxxx...', '.xx...xxx..', 'xx......xx.', 'x........x.'],
  petit: ['x....x.', 'xx.x.x.', '.xxxxx.', '..xxx..', '..xxx..', '.xxxxx.', '.xx.xx.', 'xx...x.', 'x....xx'],
} as const;
function gens(d: Deco, m: Mur, x: number, z: number, g: keyof typeof GENS, e: Encre, flip = false) { const r = GENS[g]; r.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const c = l[flip ? l.length - 1 - i : i]; if (c === '.') continue; if (c === 'x' && noise((x + i) * .8, (z - j) * .8, 7) < .1) continue; pose(d, m, x + i, z + r.length - 1 - j, c === 'O' ? CHAUX[2] : c === 'o' ? OCRE : e[1], .94); } }); }
/** Une main trempée dans le rouge, et ce que les doigts ont griffé en descendant. */
function griffe(d: Deco, m: Mur, x: number, z: number, h: number, sd: number) {
  const R = rng(sd); ['...x.x....', '.x.x.x.x..', '.x.x.x.x..', '.x.x.x.x..', '.xxxxxxx.x', '.xxxxxxxxx', '.xxxxxxxx.', '..xxxxxx..', '...xxxx...'].forEach((l, j) => { for (let i = 0; i < l.length; i++) if (l[i] === 'x' && noise(x + i * .9, z - j * .9, 5) > .14) pose(d, m, x + i, z - j, ROUGE[noise(i, j, sd) > .6 ? 2 : 1], .92); });
  for (const i of [1, 3, 5, 7]) { const l = h * R.range(.6, 1.1); for (let q = 0; q < l; q++) if (noise(q * .3, i, sd) > q / l * .8 - .1) pose(d, m, x + i + (q > l * .6 ? 1 : 0), z - 8 - q, ROUGE[1], .9 - q / l * .5); }
}
/** Un seau de peinture jeté à la volée. */
function eclabousse(d: Deco, m: Mur, x: number, z: number, r: number, e: Encre, sd: number) {
  const R = rng(sd); for (let i = -r * 2; i <= r * 2; i++) for (let j = -r * 2; j <= r * 2; j++) { const a = Math.atan2(j, i), q = Math.hypot(i, j), b = r * (.62 + noise(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9, sd) * .95); if (q < b) pose(d, m, x + i, z + j, q > b - 1.3 ? e[0] : noise(i * .4, j * .4, sd) > .66 ? e[2] : e[1], .95); }
  for (let i = 0; i < r * 3; i++) { const a = R.range(0, Math.PI * 2), q = r * R.range(1.1, 2.3); pose(d, m, x + Math.cos(a) * q, z + Math.sin(a) * q, e[1], .9); if (R.chance(.4)) pose(d, m, x + Math.cos(a) * q + 1, z + Math.sin(a) * q, e[1], .9); }
  for (let i = 0; i < 5; i++) { const X = x + R.range(-r * .7, r * .7), h = R.range(r, r * 3.4); for (let q = 0; q < h; q++) pose(d, m, X, z - r * .4 - q, e[1], .9 - q / h * .3); pose(d, m, X, z - r * .4 - h, e[2], .95); }
}
/** Une torche lancée : le mur en garde une langue de suie. */
function brulure(d: Deco, m: Mur, x: number, z: number, h: number, sd: number) { for (let j = 0; j < h; j++) { const w = (j < 4 ? 2 + j : 6 * (1 - j / h) + 1.5) * (1 + (noise(j * .2, sd, 3) - .5)); for (let i = -Math.ceil(w); i <= w; i++) { const k = (1 - Math.abs(i) / (w + 1)) * (1 - j / h * .7); if (noise((x + i) * .6, (z + j) * .3, sd) < k + .1) pose(d, m, x + i + Math.round(Math.sin(j * .16 + sd) * 1.6), z + j, SUIE[1], .35 + k * .5); } } }

/** Sur le grand mur. Avant les pierres et le couteau : ils sont venus cogner par-dessus. */
export function colere(d: Deco, ok: Mur['ok']) {
  const G = PLAN.geant, O = PLAN.oculus, R = rng(77), m: Mur = { n: PLAN.place.n, ok: (x, z) => ok(x, z) && Math.hypot(x - O.x, z - O.z) > O.r + 5, noir: (x, z) => geant(x - G, z) < 0 };
  // la grande croix, à deux, avec des balais : d'une épaule au bas du manteau
  coup(d, m, [[G - 60, 172], [G - 40, 142], [G - 4, 102], [G + 26, 68], [G + 50, 34]], 6.6, ROUGE, 11, { sec: .78, coule: 11, R }); coup(d, m, [[G + 54, 158], [G + 30, 138], [G + 2, 98], [G - 28, 66], [G - 60, 46]], 6.2, ROUGE, 12, { sec: .85, coule: 9, R });
  for (const [x, z, r, s] of [[G - 8, 58, 6, 21], [G + 84, 178, 5, 22]] as const) eclabousse(d, m, x, z, r, ROUGE, s);
  for (const [x, z, h, s] of [[G - 72, 84, 20, 31], [G + 100, 108, 20, 32], [G + 30, 66, 18, 33], [G - 44, 52, 16, 34]] as const) griffe(d, m, x, z, h, s);
  for (const [x, z, h, s] of [[1312, 74, 34, 41], [1640, 74, 38, 42], [1548, 82, 14, 43]] as const) brulure(d, m, x, z, h, s);
  // sa tête, barrée, par tous ceux qui passaient
  for (const [x, z, s, t, c, q] of [[1350, 146, 40, 'suie', 'rouge', 51], [1375, 104, 28, 'chaux', 'rouge', 53], [1311, 104, 27, 'suie', 'rouge', 54], [1503, 92, 32, 'suie', 'rouge', 57], [1630, 76, 32, 'suie', 'rouge', 55], [1306, 42, 20, 'rouge', 'suie', 52]] as const) barree(d, m, x, z, s, t, c, q);
  // à droite, sous le jour rond : toute la rue le met dehors
  gens(d, m, 1588, 32, 'chasse', SUIE); for (const [x, z, g, e] of [[1568, 34, 'lance', ROUGE], [1550, 31, 'fourche', ROUGE], [1537, 35, 'torche', SUIE], [1525, 31, 'poing', ROUGE], [1512, 34, 'lance', SUIE], [1499, 32, 'torche', ROUGE]] as const) gens(d, m, x, z, g, e);
  for (const [x, z] of [[1582, 55], [1590, 60], [1597, 62], [1575, 60], [1606, 60], [1600, 54]] as const) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) pose(d, m, x + i, z + j, ROUGE[2], .95);
  // à gauche, ceux qui n'ont que leur peur : ils s'enfuient de lui
  gens(d, m, 1372, 30, 'fuit', SUIE, true); gens(d, m, 1361, 29, 'petit', SUIE, true); gens(d, m, 1349, 31, 'fuit', SUIE, true);
}
/** Dans la rue qui y mène, la même tête barrée, avant qu'on sache de qui : la ruine, puis la grande porte, fermée contre lui. Jamais sur une maison où il faut frapper : elle passerait pour une consigne. */
export function avertir(d: Deco) {
  const sur = (n: number): Mur => ({ n, ok: (x, z) => Math.abs(d.wyAt(x, n - z) - n) < 6, noir: () => false }), m3 = MAISONS[2]!.n, A = PLAN.arche;
  barree(d, sur(m3), 438, 86, 30, 'chaux', 'rouge', 61); barree(d, sur(A.n), A.axe, 58, 44, 'chaux', 'rouge', 64);
}
