/** Le mur nord de la fonderie : appareil, mur de la veillée, planches à trousser, bas-relief, grande porte. */
import { ramp, rng } from '../paint/kit';
import { FONDERIE_GEO as G } from '../../src/levels/fonderie.room';
import { Atelier, CENDRE, M, SUIE, VERDIGRIS, clamp01, couper, dansPoly, fbm, hash, metal, mix, noise, seg, smooth, tram } from './fonderie.brushes';
import type { Mat } from './fonderie.brushes';

const W = G.wallY;
type P2 = readonly [number, number];

/** Rayon d'une cloche de hauteur 1 : la même courbe pour les planches, l'épure du sol et le chariot. */
const COURBE: P2[] = [[0, .52], [.05, .5], [.12, .44], [.25, .375], [.45, .325], [.68, .3], [.82, .27], [.91, .2], [.965, .11], [1, .02]];
export function profil(u: number) { for (let i = 1; i < COURBE.length; i++) { const a = COURBE[i - 1]!, b = COURBE[i]!; if (u <= b[0]) return mix(a[1], b[1], (u - a[0]) / (b[0] - a[0])); } return 0; }

/** Grandes pierres : chacune penche un peu, le joint est une marche entre deux inclinaisons. */
function pierres(p: Atelier, x0: number, x1: number, z0: number, z1: number, y: number, seed: number, o: { mw?: number; mh?: number; base?: number; m?: Mat; ok?: (x: number, z: number) => boolean } = {}) {
  const R = rng(seed), blocs = couper({ x: x0, y: z0, w: x1 - x0, h: z1 - z0 }, R, o.mw ?? 46, o.mh ?? 20);
  for (const b of blocs) {
    const t0 = (o.base ?? .42) + R.range(-.07, .07), a = R.range(0, 6.28), tx = Math.cos(a) * .3, tz = Math.sin(a) * .26, sd = R.int(0, 9999);
    for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
      const x = b.x + i, z = b.y + j + 1; if (o.ok && !o.ok(x, z)) continue;
      const bas = j === 0, dr = i === b.w - 1, haut = j === b.h - 1, coin = (i < 2 || i > b.w - 3) && (j < 2 || j > b.h - 3) && hash(x >> 1, z >> 1, sd) > .5;
      let t = t0 + (fbm(x * .1, z * .13, sd) - .5) * .34 + (hash(x, z, sd) > .95 ? -.1 : 0) + (i - b.w / 2) / b.w * tx * -.12;
      if (bas || dr || coin) t = .1 + noise(x * .3, z * .3, 4) * .1; else if (haut) t += .14; else if (i === 0) t += .08; else if (j === 1) t -= .08;
      p.pose(x, y, z, o.m ?? M.mur, t, tx, bas ? -.5 : tz);
    }
    if (R.chance(.2) && b.w > 24) p.crack(b.x + R.int(6, b.w - 6), y - b.y - b.h + 1, Math.min(b.h - 2, 14), R.range(-.4, .4), R, 0);
  }
}

/** Suie qui monte au-dessus d'un feu posé contre le mur. */
function suie(p: Atelier, x: number, k: number, larg: number) {
  for (let z = 14; z <= W; z++) for (let i = -60; i <= 60; i++) { const l = larg + z * .16, d = Math.abs(i + (noise(z * .05, x, 5) - .5) * 14) / l, v = (1 - d) * k * smooth(10, 60, z) + (fbm((x + i) * .07, z * .04, 8) - .5) * .3; if (d < 1 && v > 0) p.tint(x + i, W - z, SUIE, clamp01(v) * (tram(x + i, z, clamp01(v * 1.6)) ? .8 : .45)); }
}

function veillee(p: Atelier) {
  const V = G.veillee, R = rng(71);
  p.face(W, V.x0, V.x1, 0, V.z1, M.chaux, (x, z) => {
    const u = (x - V.x0) / (V.x1 - V.x0), passe = Math.sin(x * .06 + z * .11 + fbm(x * .03, z * .03, 6) * 7) * .035;
    let t = .66 + passe + (fbm(x * .045, z * .06, 12) - .5) * .26 + (noise(x * .5, z * .5, 3) - .5) * .05;
    t -= smooth(.78, 1.05, Math.abs(u - .5) * 2) * .14 + smooth(64, 96, z) * .16 + smooth(12, 0, z) * .2;
    return { t, nx: (noise(x * .05, z * .05, 21) - .5) * .12, nz: (noise(x * .05, z * .05, 22) - .5) * .12 };
  });
  // l'enduit est tombé dans deux angles : la pierre dessous
  const trous = [(x: number, z: number) => Math.hypot((x - V.x0) / 17, (z - 84) / 20) + (fbm(x * .13, z * .13, 31) - .5) * 1.1, (x: number, z: number) => Math.hypot((x - V.x1) / 15, z / 17) + (fbm(x * .15, z * .15, 32) - .5) * 1.1];
  for (const d of trous) { pierres(p, V.x0, V.x1, 0, V.z1, W, 44, { mw: 20, mh: 9, base: .36, ok: (x, z) => d(x, z) < 1 }); for (let z = 1; z < V.z1; z++) for (let x = V.x0; x < V.x1; x++) if (d(x, z) >= 1 && d(x, z - 1) < 1) p.pose(x, W, z, M.chaux, .86, 0, -.55); }
  for (let i = 0; i < 6; i++) p.crack(R.int(V.x0 + 20, V.x1 - 20), W - R.int(40, 88), R.int(12, 34), R.range(-.6, .6), R);
}

/** Les planches à trousser : le demi-profil d'une cloche, en creux. De la plus grande à la plus petite. */
function planches(p: Atelier) {
  const Z = 146; // la tringle
  for (const [n, [X, h]] of G.gabarits.entries()) {
    const w = Math.round(h * .56 + 4), z0 = Z - 5 - h, dedans = (x: number, z: number) => { const u = (z - z0) / h; return x >= X - w && x < X && z > z0 && z <= Z - 4 && (u >= 1 || X - x > profil(clamp01(u)) * h); };
    for (let z = z0 - 3; z <= Z - 5; z++) for (let x = X - w + 2; x < X + 3; x++) if (dedans(x - 2, z + 3) && !dedans(x, z)) p.shade(x, W - z, .5);
    for (let z = z0; z <= Z - 4; z++) for (let x = X - w; x < X; x++) {
      if (!dedans(x, z)) continue; const lame = !dedans(x + 1, z) || !dedans(x + 1, z - 1) || !dedans(x, z - 1) && z > z0 + 1, g = x === X - w, dr = x === X - 1;
      const lat = Math.floor((z - z0) / 13) & 1, t = .62 + (fbm(x * .5, z * .06, n + 5) - .5) * .46 + (lat ? .05 : 0) + (z === Z - 4 ? .2 : 0) - ((z - z0) % 13 === 0 ? .2 : 0) + (g ? .16 : 0);
      if (lame && !dr) p.pose(x, W + 1, z + 1, M.fer, .86, .7, -.5); else p.pose(x, W + 1, z + 1, M.bois, t, g ? -.7 : dr ? .6 : 0, 0);
    }
    for (const q of [X - w + 4, X - 5]) if (h > 24 || q > X - 8) { for (let k = 0; k < 6; k++) p.pose(q + (k < 3 ? 0 : 1), W + 1, Z - 3 + k, M.fer, .7 - k * .05, k & 1 ? .6 : -.6, 0); }
  }
  // tringle de fer portée par des corbeaux
  p.face(W + 2, 130, 391, Z - 1, Z + 2, M.fer, (x, z) => ({ t: z === Z + 2 ? .72 : z === Z + 1 ? .5 : .16, nz: z === Z + 2 ? .75 : z === Z ? -.75 : 0 }));
}

// ───────────── BAS-RELIEF ─────────────
/** Distance signée à un membre effilé. */
const os = (x: number, z: number, a: P2, b: P2, ra: number, rb: number) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp01(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - mix(ra, rb, t); };
/** Distance signée à un polygone. */
const pan = (x: number, z: number, q: readonly P2[]) => { let d = 1e9; q.forEach((a, i) => { d = Math.min(d, seg(x, z, a, q[(i + 1) % q.length]!)); }); return dansPoly(x, z, q) ? -d : d; };
/** Distance à une cloche posée sur une tête : base (x, z), axe penché de `a`, hauteur h. */
const cloche = (x: number, z: number, c: P2, a: number, h: number) => { const dx = x - c[0], dz = z - c[1], v = dx * Math.sin(a) + dz * Math.cos(a), u = dx * Math.cos(a) - dz * Math.sin(a); return Math.max(Math.abs(u) - profil(clamp01(v / h)) * h * 1.02, -v, v - h); };

function relief(p: Atelier) {
  const r = G.relief, cx0 = r.x0 + 7, cx1 = r.x1 - 7, cz0 = r.z0 + 7, cz1 = r.z1 - 7, y = W + 1, sol = cz0 + 9;
  // cadre mouluré
  for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x < r.x1; x++) {
    const dl = x - r.x0, dr = r.x1 - 1 - x, db = z - r.z0, dt = r.z1 - z, e = Math.min(dl, dr, db, dt); if (e >= 7) continue;
    const s: P2 = e === dl ? [-1, 0] : e === dr ? [1, 0] : e === db ? [0, -1] : [0, 1], n = [.75, .75, 0, 0, -.75, .55, -.8][e]!, perle = (e === 2 || e === 3) && ((e === dl || e === dr ? z : x) % 6 < 3);
    p.pose(x, y, z, M.bronze, .4 + n * (s[1] * .26 - s[0] * .16) + (perle ? .22 : 0) + (noise(x * .2, z * .2, 2) - .5) * .12 - (e === 6 ? .2 : 0), s[0] * n + (perle ? (((e === dl || e === dr ? z : x) % 6) - 1) * .5 * (s[1] ? 1 : 0) : 0), s[1] * n);
  }
  // champ : la plaine en sillons qui fuient, le ciel martelé
  const FX = 528, FZ = sol + 12;
  for (let z = cz0; z <= cz1; z++) for (let x = cx0; x < cx1; x++) {
    if (z < FZ) { const q = (x - FX) / (FZ - z + 2.5), k = Math.floor(q * 2.2 + .5), up = ((k % 2) + 2) % 2; p.pose(x, W, z, M.bronze, .27 + up * .07 + (FZ - z) * .008 + (z === FZ - 1 ? .2 : 0), up ? .28 : -.28, z === FZ - 1 ? .5 : 0); }
    else { const n = noise(x * .3, z * .3, 9); p.pose(x, W, z, n > .72 ? M.vert : M.bronze, .22 + n * .14 + smooth(FZ + 30, FZ, z) * .1, 0, 0); }
  }
  // un tout petit disque à l'horizon, et ses traits
  for (let z = FZ; z <= FZ + 34; z++) for (let x = cx0; x < cx1; x++) { const d = Math.hypot(x + .5 - FX, z - FZ), a = Math.atan2(z - FZ, x + .5 - FX); if (d < 5.2) p.pose(x, W, z, M.bronze, .92 - d * .03, d > 4 ? (x < FX ? -.7 : .7) : 0, d > 4 ? .4 : 0); else if (d > 7 && d < 30 + 4 * Math.sin(a * 20)) { const k = a / Math.PI * 17, f = Math.abs(k - Math.round(k)); if (f * d * .185 < .55) p.pose(x, W, z, M.bronze, .56 - d * .008, 0, .6); } }
  const bosse = p.bosse.bind(p), X0 = cx0, X1 = cx1, Z0 = cz0, Z1 = cz1, plis = (q: number, l: number, base: number, hi = .15) => { const k = ((q / l) % 1 + 1) % 1; return k < .7 ? { t: base + hi * (1 - k * .8), nx: -.34 + k * .5 } : { t: base - hi * 1.3, nx: .72 }; };
  // ceux qui restent : trois verticales
  for (const [x, h, dz] of [[430, 52, 3], [447, 56, 1], [465, 50, 4]] as const) {
    const b = sol + dz, robe: P2[] = [[x - 8, b], [x + 8, b], [x + 6, b + h * .5], [x + 5, b + h * .68], [x - 5, b + h * .68], [x - 6, b + h * .5]];
    bosse(X0, X1, Z0, Z1, W, M.bronze, (u, z) => pan(u, z, robe), (u, z) => plis(u - x + (z - b) * .02 * (u - x), 4, .34, .1));
    bosse(X0, X1, Z0, Z1, W, M.bronze, (u, z) => Math.min(os(u, z, [x + 4, b + h * .62], [x + 12, b + h * .66], 2.6, 2), os(u, z, [x + 12, b + h * .66], [x + 17, b + h * .72], 2, 1.4)), () => ({ t: .5 }));
    bosse(X0, X1, Z0, Z1, W, M.bronze, (u, z) => cloche(u, z, [x, b + h * .66], 0, h * .34), (u, z) => { const k = (u - x) / 9; const l = z - b - h * .66; return { t: .06 + metal(clamp01(k * .5 + .5) * 2 - 1) * .8 + (l < 3 ? .2 : l < 4.2 ? -.2 : 0), nx: k * .8, nz: l > 3 && l < 4.2 ? .6 : 0 }; });
  }
  // celui qui court : tout en obliques
  const robe: P2[] = [[491, 92], [500, 84], [499, 66], [507, 57], [494, 56], [486, 60], [476, 50], [470, 57], [457, 48], [458, 58], [445, 56], [454, 66], [442, 70], [462, 78], [476, 90]], y1 = W + 1;
  const jambes = (u: number, z: number) => Math.min(os(u, z, [489, 64], [507, 60], 6.5, 5), os(u, z, [507, 60], [503, 40], 4.6, 2.8), os(u, z, [502, 39], [510, 38], 2.8, 1.6), os(u, z, [480, 62], [468, 47], 6, 4), os(u, z, [468, 47], [451, 43], 3.8, 2.4), os(u, z, [451, 44], [448, 50], 2.4, 1.5));
  const ourlet = (d: (u: number, z: number) => number, k: number, l = 1.8) => { for (let z = Z0; z <= Z1; z++) for (let u = X0; u < X1; u++) { const e = d(u + .5, z - .5); if (e > 0 && e < l) p.shade(u, W - z, k); } };
  const tete = (u: number, z: number) => cloche(u, z, [491, 92], .36, 22), bras = (u: number, z: number) => Math.min(os(u, z, [494, 86], [506, 80], 4.4, 3.6), os(u, z, [506, 80], [518, 87], 3.4, 2.4));
  ourlet((u, z) => Math.min(jambes(u, z), pan(u, z, robe), tete(u, z), bras(u, z)), .5);
  bosse(X0, X1, Z0, Z1, y1, M.bronze, jambes, (u, z) => ({ t: .6 + (z - 50) * .005 }));
  bosse(X0, X1, Z0, Z1, y1 + 1, M.bronze, (u, z) => pan(u, z, robe), (u, z) => plis((z - 60) * .86 - (u - 470) * .52 + Math.sin(u * .13) * 2.4, 7, .62, .16));
  const sur = (d: (u: number, z: number) => number) => { for (let z = Z0; z <= Z1; z++) for (let u = X0; u < X1; u++) { const e = d(u + .5, z - .5); if (e > 0 && e < 1.6) p.shade(u, y1 + 1 - z, .38); } };
  sur(bras); bosse(X0, X1, Z0, Z1, y1 + 2, M.bronze, bras, () => ({ t: .74 }));
  sur(tete); bosse(X0, X1, Z0, Z1, y1 + 2, M.bronze, tete, (u, z) => { const dx = u - 491, dz = z - 92, k = (dx * Math.cos(.36) - dz * Math.sin(.36)) / 10, v = dx * Math.sin(.36) + dz * Math.cos(.36), filet = v < 3.4 || v > 13 && v < 14.6; return { t: .24 + metal(Math.max(-.95, Math.min(.95, k))) * .8 + (filet ? .24 : v < 4.8 ? -.22 : 0), nx: Math.max(-.6, Math.min(.6, k * .6)), nz: v < 1.6 ? -.5 : v > 3.4 && v < 4.8 ? .6 : 0 }; });
  { const a = .36, cx = 491 + Math.sin(a) * 23.5, cz = 92 + Math.cos(a) * 23.5; bosse(X0, X1, Z0, Z1, y1 + 2, M.bronze, (u, z) => Math.abs(Math.hypot(u - cx, z - cz) - 1.9) - 1, () => ({ t: .8 })); }
  // la coupe et la flamme : polies par les doigts, plus claires que tout le reste
  bosse(X0, X1, Z0, Z1, y1 + 2, M.bronze, (u, z) => Math.max(Math.hypot((u - 521), (z - 92)) - 5.4, z - 91), () => ({ t: .74 }));
  bosse(X0, X1, Z0, Z1, y1 + 2, M.bronze, (u, z) => { const v = (z - 91) / 20; return v < 0 || v > 1 ? 9 : Math.abs(u - 521 + v * v * 6) - (Math.sin(Math.pow(1 - v, 1.5) * Math.PI) * 4.8 + .4); }, (u, z) => ({ t: .97, nx: u < 519 ? -.24 : .24 }));
  // vert-de-gris dans les creux, coulures sous le cadre
  for (let z = r.z0 - 16; z <= r.z1; z++) for (let x = r.x0; x < r.x1; x++) { const n = fbm(x * .16, z * .05, 77); if (z < r.z0 ? n > .56 && z > r.z0 - (n - .5) * 90 : n > .62 && Math.hypot(x - 512, z - 90) > 24) if (tram(x, z, .6)) p.tint(x, y - z, VERDIGRIS, .3); }
  p.contact(r.x0, r.x1 + 2, W - r.z0 + 1, 5, .45);
}

// ───────────── GRANDE PORTE ─────────────
/** Un ton et une normale pour chaque point du battant : x monde (porte fermée), z. Sert aussi aux images de l'ouverture. */
export function battant(x: number, z: number): { m: Mat; t: number; nx: number; nz: number } {
  const P = G.porte, dx = x + .5 - P.cx, ax = Math.abs(dx), s = Math.sign(dx), r = Math.hypot(ax, z), th = Math.atan2(z, ax), rx = ax / (r || 1) * s, rz = z / (r || 1), tx = -rz * s, tz = ax / (r || 1);
  const poli = smooth(62, 10, ax) * smooth(6, 20, z) * smooth(78, 40, z), haut = smooth(80, 160, z) * .1, use = usure(x, z);
  if (z <= 2) return { m: M.nuit, t: .1, nx: 0, nz: 0 };
  if (ax < 1) return { m: M.nuit, t: .15, nx: 0, nz: 0 };
  if (ax < 7) { const clou = z % 11 === 5 && ax > 3 && ax < 5.5, k = ax < 2 || ax > 6; return { m: M.bronze, t: (k ? .28 : .5) + poli * .3 + (clou ? .3 : 0) + (noise(x * .3, z * .12, 6) - .5) * .16, nx: ax < 2 ? -.7 * s : ax > 6 ? .75 * s : clou ? (ax > 4 ? .5 : -.5) * s : 0, nz: 0 }; }
  const bord = Math.min(x - P.x0, P.x1 - 1 - x); if (bord < 5) return { m: M.fer, t: bord === 0 ? .2 : bord === 2 ? .66 : .44, nx: (bord < 2 ? .7 : bord > 3 ? -.7 : 0) * s, nz: 0 };
  if (z < 9) return { m: M.fer, t: (z === 8 ? .74 : z === 3 ? .2 : .44) + (x % 13 === 4 && z === 6 ? .3 : 0), nx: 0, nz: z >= 8 ? .75 : z === 3 ? -.6 : 0 };
  // rangs en arcs : une lentille au ras du sol, puis quatre rangs d'écailles, un jonc, et ainsi de suite
  const L = 22, e = 9, jonc = 6, pas = e * 4 + jonc;
  if (r < L) { const k = Math.floor(th / Math.PI * 22), up = k & 1; return { m: M.bronze, t: (r < 10 ? .8 : up ? .66 : .42) + poli * .1, nx: r < 10 ? 0 : (up ? .5 : -.5) * tx, nz: r < 10 ? 0 : (up ? .5 : -.5) * tz }; }
  const q = r - L, g = Math.floor(q / pas), v = q - g * pas, c = L + g * pas;
  if (v < jonc) { const n = v < 2 ? -.8 : v < 4 ? 0 : .8, N = Math.max(6, Math.round((c + 3) * Math.PI / 15)), f = Math.abs(((th / Math.PI * N) % 1) - .5) * (c + 3) * Math.PI / N, clou = v >= 1.6 && v < 4.4 && f < 1.5; return lisse(use * .85, { m: M.bronze, t: .5 + n * (rz * .2 - rx * .16) + (clou ? .34 : 0) - haut + poli * .15, nx: rx * n, nz: rz * n }, x, z); }
  let w = v - jonc, k = 0; const rang = (i: number) => { const m = c + jonc + (i + .5) * e, N = Math.round(m * Math.PI / 9.6); const a = th / Math.PI * N + (i & 1 ? .5 : 0), col = Math.floor(a); return { u: a - col - .5, col, N }; };
  while (k < 3 && w > (k + 1) * e - 4.6 * (2 * rang(k).u) ** 2) k++;
  const o = rang(k), u = o.u, tip = (k + 1) * e - 4.6 * (2 * u) ** 2 - w, id = hash(o.col + (s > 0 ? 500 : 0), g * 4 + k, 91), vert = hash(o.col + (s > 0 ? 500 : 0), g * 4 + k, 14);
  if (id > .988 && r > 60 && !use) return { m: M.bois, t: .2 + noise(x * .8, z * .1, 4) * .2, nx: 0, nz: 0 }; // une écaille manque
  const nt = u * 1.5, nr = tip < 1.5 ? .55 : 0, nx = nt * tx + nr * rx, nz = nt * tz + nr * rz, clou = Math.abs(u) < .1 && tip > 4 && tip < 5.6;
  return lisse(use, { m: vert > .86 && use < .3 ? M.vert : M.bronze, t: .3 + (id - .5) * .2 + (-nx * .5 + nz * .5) * .24 + (tip < 1.2 ? .22 : 0) + (tip > 6.5 ? -.12 : 0) + (clou ? .3 : 0) - haut + poli * .26, nx, nz }, x, z);
}
/** Autour de la planche aux encoches, le bronze est usé jusqu'à être lisse : tant de dos s'y sont tenus. C'est le seul calme de cette porte, et l'oeil y va. */
const usure = (x: number, z: number) => smooth(1, .62, Math.hypot((x + .5 - 741) / 47, Math.max(0, z - 40) / 62) + (fbm(x * .06, z * .06, 33) - .5) * .22);
const lisse = (k: number, q: { m: Mat; t: number; nx: number; nz: number }, x: number, z: number) => k <= 0 ? q : { m: q.m, t: q.t * (1 - k) + k * (.3 + (fbm(x * .05, z * .09, 12) - .5) * .16 + smooth(70, 10, z) * .06), nx: q.nx * (1 - k), nz: q.nz * (1 - k) };
function porte(p: Atelier) {
  const P = G.porte;
  for (let z = 1; z <= W; z++) for (let x = P.x0; x < P.x1; x++) { const b = battant(x, z); p.pose(x, W, z, b.m, b.t, b.nx, b.nz); }
  // coulures de vert-de-gris
  for (let z = 10; z <= W; z++) for (let x = P.x0 + 5; x < P.x1 - 5; x++) { const n = fbm(x * .11, z * .022, 63); if (n > .6 && tram(x, z, (n - .6) * 7)) p.tint(x, W - z, VERDIGRIS, .28); }
  anneaux(p, 0, 0); encoches(p);
}
/** Une planche de bois clair, rapportée : la seule chose de cette porte qui ne soit pas du bronze. Cinq encoches ; la dernière a encore son bois neuf. */
function encoches(p: Atelier) {
  const e = G.porte.encoches, w = e.x1 - e.x0, fin = e.z.at(-1)!;
  for (let z = 4; z <= e.z1 + 1; z++) p.shade(e.x1, W - z + 1, .5);
  for (let z = 4; z <= e.z1; z++) for (let i = 0; i < w; i++) {
    const x = e.x0 + i, gauche = i === 0, droite = i === w - 1, n = e.z.findIndex(q => Math.abs(q - z) <= 1 && i < 6 + (q === fin ? 2 : 0)), clou = (z === 8 || z === e.z1 - 4) && (i === 2 || i === w - 3), main = Math.exp(-(((z - fin) / 12) ** 2)) * .1;
    if (n >= 0) { const d = z - e.z[n]!, neuf = e.z[n] === fin; p.pose(x, W + 1, z, neuf ? CLAIR : BOIS, d === 0 ? (neuf ? .16 : .06) : d < 0 ? (neuf ? 1 : .86) : .3, 0, d < 0 ? .9 : d > 0 ? -.9 : 0); continue; }
    p.pose(x, W + 1, z, clou ? M.fer : BOIS, clou ? .3 : .62 + main + (noise(i * .7, z * .06, 21) - .5) * .4 + (gauche ? .16 : droite ? -.24 : 0) + (z === e.z1 ? .2 : z === 4 ? -.2 : 0) + (Math.abs(noise(i * .5, z * .05, 8) - .5) < .035 ? -.2 : 0), gauche ? -.6 : droite ? .6 : 0, z === e.z1 ? .6 : 0);
  }
}
const BOIS: Mat = { ramp: ramp('2a1c26 4a3336 6e4e46 92705a b3916f cfb088 e6cfa6 f6e8c8'), dither: .2 }, CLAIR: Mat = { ramp: ramp('3a241e 7a5238 b8885a dcb47c f0d6a0 fbecc6 fff8e0'), dither: 0 };
/** Deux anneaux à hauteur de géant. Un troisième, tout petit et tout bas, poli par une main, puis terni : il manque quelqu'un à cette porte. Il se devine ; rien n'y brille, il n'attend pas la nôtre. `ox` : bord ouest de l'image, `d` : course des battants. */
function anneaux(p: Atelier, ox: number, d: number) {
  const P = G.porte;
  for (const [cx, az, ro, use] of [...P.anneaux.map(x => [x, 62, 13, 0]), [P.petit.x, P.petit.z, 5.4, 1]] as [number, number, number, number][]) {
    const ax = ox + cx + (cx < P.cx ? -d : d), k0 = ro / 13, R = 8 * (use ? .5 : 1), e = use ? 1.5 : 2;
    for (let z = Math.floor(az - 22 * k0); z <= az + 10 * k0 + 1; z++) for (let x = Math.floor(ax - 18 * k0 - 1); x <= ax + 18 * k0 + 1; x++) {
      const c = Math.hypot(x + .5 - ax, z - .5 - az), a = Math.hypot(x + .5 - ax, z - .5 - (az - ro + 1)) - ro;
      if (c > R && c < R * 1.38 || Math.abs(a - 1) < e + .6 && z < az - 1) p.shade(x + 1, W - z + 2, .55);
      if (c < R) { const nx = (x + .5 - ax) / (R + .5), nz = (z - .5 - az) / (R + .5); p.pose(x, W + 1, z, M.bronze, .5 - use * .06 + nz * .3 - nx * .2 + (c < 3 ? .2 : 0) - (c > R - 1.5 ? .1 : 0), nx, nz); }
      if (Math.abs(a) < e && z < az + 1) { const k = a / e, nx = (x + .5 - ax) / ro * k, nz = (z - .5 - az + ro - 1) / ro * k; p.pose(x, W + 2, z, use ? M.bronze : M.fer, .62 - use * .08 - Math.abs(k) * .3 + nz * .3 - nx * .15 + (z < az - ro * 1.45 ? .2 : 0), nx * .95, nz * .95); }
    }
  }
}

/**
 * Les battants une fois mis de côté (le jeu les fait glisser devant, src/levels/fonderie.porte.ts) : le mur nu qu'ils longent, et entre les jambages la voie qui continue dans le noir.
 * Son sol est un vrai sol : on y marche, on n'y disparaît pas.
 */
export function derriere(p: Atelier) {
  const P = G.porte, d = P.course, fuite = 46; p.carve(P.x0, 0, P.x1, W);
  for (let z = 1; z <= W; z++) for (let x = P.x0; x < P.x1; x++) {
    const dx = x + .5 - P.cx; if (Math.abs(dx) > d) { p.pose(x, W, z, M.nuit, .08, 0, 0); continue; }
    const k = clamp01(z / fuite), rail = Math.min(Math.abs(Math.abs(dx) - 15 * (1 - k)), 9), loin = Math.hypot(dx * 1.6, (z - fuite - 3) * 1.1);
    if (z < fuite) { const fer = rail < 1.3 - k * .6; p.pose(x, W - z, 0, fer ? M.fer : M.dalle, fer ? .72 - k * .4 : .3 - k * .3 + ((Math.floor(9 / (1.04 - k)) & 1) ? .05 : 0), 0, .9); continue; }
    const e = Math.max(Math.abs(dx) / d, (z - fuite) / 104), j = (2.2 / Math.max(.05, e)) % 1; let m: Mat = M.pierre, t = Math.max(.02, e * .42 - .06) * (j < .16 ? .3 : 1), nx = Math.abs(dx) / d > (z - fuite) / 104 ? -Math.sign(dx) * .6 : 0, nz = j < .16 ? -.5 : 0;
    // très loin, l'autre bout : un peu de pierre pâle. Rien qui brille : une braise y gardait son rouge quand les couleurs s'en vont, et on la prenait pour un signe
    if (loin < 12 && tram(x, z, (1 - loin / 12) * .9)) { t = .16 + (1 - loin / 12) * .3; nx = nz = 0; }
    p.pose(x, W - fuite, z - fuite, m, t, nx, nz);
  }
}

export function murs(p: Atelier) {
  const e = G.entree, V = G.veillee, P = G.porte, arc = (x: number, z: number) => { const c = (e.x0 + e.x1) / 2, r = (e.x1 - e.x0) / 2; return z <= e.h - r ? Math.abs(x + .5 - c) - r : Math.hypot(x + .5 - c, z - e.h + r) - r; };
  pierres(p, 0, P.x0, 0, W, W, 5, { ok: (x, z) => arc(x, z) >= 0 && !(x >= V.x0 && x < V.x1 && z <= V.z1) });
  pierres(p, P.x1, G.w, 0, W, W, 6);
  // baie : claveaux, intrados, nuit
  for (let z = 1; z <= e.h + 12; z++) for (let x = e.x0 - 12; x < e.x1 + 12; x++) { const d = arc(x, z); if (d < 0 || d >= 9) continue; const c = 72, a = z > e.h - 26 ? Math.atan2(z - e.h + 26, x + .5 - c) * 30 : (x < c ? -1 : 1) * (z + 60), k = Math.floor(a / 13), j = ((a / 13) % 1 + 1) % 1 < .08; p.pose(x, W + 1, z, M.pierre, j ? .14 : .54 + (hash(k, 3, 8) - .5) * .16 + (d >= 8 ? .16 : 0) - (d < 1 ? .2 : 0) + (fbm(x * .2, z * .2, 5) - .5) * .2, k & 1 ? .3 : -.3, d >= 8 ? .6 : 0); }
  p.flat(0, e.x0, e.x1, W - e.depth, W + 1, M.dalle, (x, y) => ({ t: .34 - (W - y) / e.depth * .3 + ((y - W + 30) % 9 === 0 ? -.1 : 0), nz: (y - W + 30) % 9 === 0 ? .8 : 1 }));
  // deux battants de chêne clos : planches, pentures de fer, une barre d'usure où l'on pousse ; un trait de noir entre eux
  p.face(W - e.depth, e.x0, e.x1, 0, e.h - e.depth + 24, M.bois, (x, z) => {
    const v = arc(x, z + e.depth); if (v >= 0) return null; const c = (e.x0 + e.x1) / 2, i = x + .5 - c, l = Math.floor(Math.abs(i) / 6.5), j = Math.abs(i) % 6.5 < 1, fil = (fbm(x * .55, z * .06, 31 + l) - .5) * .42;
    if (Math.abs(i) < 1) return { m: M.nuit, t: .12 }; const fer = [15, 46].some(q => Math.abs(z - q) < 2.5) && Math.abs(i) > 5; if (fer) { const clou = Math.abs(Math.abs(i) % 7 - 3.5) < .8 && [15, 46].includes(z); return { m: M.fer, t: clou ? .8 : .42 + ((z - 15) % 31 === 2 ? .22 : 0) - (Math.abs(i) > 21 ? .1 : 0), nz: (z - 15) % 31 === 2 ? .6 : 0 }; }
    return { t: (j ? .14 : .4 + (l & 1 ? .05 : 0)) + fil * (j ? .2 : 1) - smooth(50, 90, z) * .12 - (v > -3 ? .16 : 0) - smooth(6, 0, z) * .12 + (Math.abs(z - 30) < 7 && Math.abs(i) < 14 ? .08 : 0), nx: j ? (i < 0 ? -.5 : .5) : 0 };
  });
  veillee(p); suie(p, 146, 1, 20); suie(p, 384, 1, 20); planches(p); relief(p); porte(p);
  // corniche sous les planches : une planche de chêne sur corbeaux
  p.face(W + 3, 129, 391, 91, 96, M.bois, (x, z) => ({ t: .46 + (fbm(x * .05, z * .7, 4) - .5) * .4 + (z === 96 ? .26 : z === 92 ? -.2 : 0) - ((x - 129) % 87 === 0 ? .3 : 0), nz: z === 96 ? .8 : z === 92 ? -.6 : 0, nx: (x - 129) % 87 === 0 ? .6 : 0 }));
  for (let x = V.x0; x < V.x1; x++) for (let d = 0; d < 5; d++) if (tram(x, d, 1 - d / 5)) p.shade(x, W - 90 + d, .55);
  // pilastres
  for (const x of G.pilastres) {
    const h = G.pilastreHalf, y = W + 7;
    p.face(y, x - h, x + h, 0, y + 1, M.pierre, (u, z) => {
      const i = u - x + h, soc = z < 14, l = 2 * h; if (soc) return { t: .46 + (fbm(u * .2, z * .2, x) - .5) * .24 + (z === 13 ? .26 : z === 1 ? -.2 : 0) + (i === 0 ? .12 : i === l - 1 ? -.12 : 0), nz: z >= 13 ? .7 : 0, nx: i === 0 ? -.7 : i === l - 1 ? .7 : 0 };
      if (i < 2 || i >= l - 2) return null; const as = (z + (x & 7)) % 31, f = (i - 2) % 3; if (as === 0) return { t: .12, nz: -.5 };
      return { t: .44 + (f === 0 ? .16 : f === 2 ? -.14 : 0) + (fbm(u * .2, z * .1, x) - .5) * .26 + (as === 1 ? -.08 : as === 30 ? .1 : 0) - smooth(90, 160, z) * .14, nx: f === 0 ? -.6 : f === 2 ? .6 : 0 };
    });
    for (let z = 14; z <= y; z++) for (const q of [x - h, x - h + 1]) { p.shade(q, W - z, .6); p.shade(q + 2 * h - 1, W - z, .4); }
    for (let z = 14; z < 100; z++) p.shade(x + h, W - z, .7);
  }
  for (const b of G.braises.slice(2, 4)) suie(p, b.x < 700 ? 566 : 1014, .5, 12);
  // le noir de cent mille coulées, en haut
  for (let z = 100; z <= W; z++) for (let x = 0; x < G.w; x++) if (tram(x, z, smooth(96, 190, z) * .9 + (fbm(x * .03, z * .05, 40) - .5) * .4)) p.shade(x, W - z, .72);
  for (let x = 0; x < G.w; x++) { const n = noise(x * .12, 1, 6); for (let z = 1; z < 6 + n * 8; z++) if (tram(x, z, .5) && !(x >= P.x0 && x < P.x1) && p.zAt(x, W - z) === z) p.tint(x, W - z, CENDRE, .14); }
}
