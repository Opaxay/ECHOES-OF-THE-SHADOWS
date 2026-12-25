/**
 * LES TAS (voir docs/SPOILERS.md §1). De face, des rebuts. Sous une seule lumière, une silhouette exacte. Méthode : de vrais
 * débris éparpillés en profondeur, rognés par l'ombre voulue, puis les manques comblés là où un débris existe déjà.
 * De tout autre angle, tout se défait.
 */
import type { VoxelModel } from '../../core/types';
import { noise3, Sculpt, type P3 } from './sculpt';

interface Vise {
  /** là où la matière au point (u, v, w) fait de l'ombre, dans le plan de la silhouette */ cast: (u: number, v: number, w: number) => [number, number];
  /** le rayon qui arrive au point (x, z) de la silhouette, t de 1 (côté ombre) à 0 (côté lumière) */ ray: (x: number, z: number, t: number) => P3; step: number;
  allowed: (x: number, z: number) => boolean; wanted: (x: number, z: number) => boolean; x0: number; x1: number; z1: number; /** pas de la recherche, px */ fin?: number;
}
/** Donne à un amas l'ombre voulue, exactement. */
function viser(s: Sculpt, o: Vise) {
  const C = s.N / 2, inside = (u: number, v: number, w: number) => { for (const a of [-.3, .3]) for (const b of [-.3, .3]) for (const c of [-.3, .3]) if (!o.allowed(...o.cast(u + a, v + b, w + c))) return false; return true; };
  // 1. rogner tout ce qui dépasse
  s.carve((u, v, w) => !inside(u, v, w));
  // 2. combler : là où la silhouette laisse passer la lumière, un débris voisin grossit d'un éclat, de proche en proche
  const fin = o.fin ?? .7; let open: [number, number][] = []; for (let z = .4; z < o.z1; z += fin) for (let x = o.x0; x < o.x1; x += fin) if (o.wanted(x, z)) open.push([x, z]);
  for (let pass = 0; pass < 6 && open.length; pass++) open = open.filter(([x, z]) => {
    let best: [number, number, number] | null = null, score = 0, last = -1;
    for (let t = 1; t > 0; t -= o.step) {
      const [u, v, w] = o.ray(x, z, t), i = Math.floor(u + C), j = Math.floor(v + C), k = Math.floor(w), n = i + s.N * (j + s.N * k); if (n === last || i < 0 || j < 0 || k < 0 || i >= s.N || j >= s.N || k >= s.N) continue;
      last = n; if (s.solid(i, j, k)) return false;
      let near = 0; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (s.solid(i + a, j + b, k + c)) near += 1 / (Math.abs(a) + Math.abs(b) + Math.abs(c));
      if (near > score && inside(i - C + .5, j - C + .5, k + .5)) { score = near; best = [i, j, k]; }
    }
    if (best) s.graft(...best); return true;
  });
}
/** distance d'un point à un segment */
const toSeg = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * q, z - az - dz * q); };

// ───────────────────────── LE TAS DU PUITS ─────────────────────────
// Pour une flamme posée en TAS_LAMP, avec un mur TAS_WALL px au nord, son ombre est exactement TAS_FIGURE.

/** Position de la flamme par rapport au centre du tas (yaw 0), et distance du mur. */
export const TAS_LAMP = { x: 24, y: 36, z: 10 }, TAS_WALL = 20;
const K = (TAS_LAMP.y + TAS_WALL) / TAS_LAMP.y;                      // agrandissement au centre du tas
const FOOT = TAS_LAMP.x - TAS_LAMP.x * K;                            // abscisse au mur de l'axe du tas

/** La silhouette voulue, en px au mur : x depuis l'axe, z depuis le sol. */
export function TAS_FIGURE(x: number, z: number): boolean {
  const seg = (ax: number, az: number, bx: number, bz: number, r: number) => toSeg(x, z, ax, az, bx, bz) <= r;
  // capuche : pointe qui retombe un peu en arrière, joues larges, cou pincé
  if (z > 23 && z <= 37) { const c = -.4 - Math.max(0, z - 30) * .34, h = z < 28 ? 6.3 - (28 - z) * .46 : 6.3 * Math.pow((37 - z) / 9, .72); if (Math.abs(x - c) <= h) return true; }
  // manteau évasé, ourlet traînant à gauche
  if (z <= 24) { const h = z > 20 ? 4 + (24 - z) * .8 : 7.2 + (20 - z) * .1; if (x >= -h - (z < 10 ? (10 - z) * .24 : 0) && x <= h) return true; }
  // bras tendu, anneau, lanterne à chapeau
  if (seg(4, 18.6, 14.4, 19, 1.9)) return true;
  if (seg(14.4, 19, 14.4, 14, 1)) return true;
  if (z > 12.4 && z < 15.4 && Math.abs(x - 14.4) < 1.6 + (15.4 - z) * 1.1) return true;
  return Math.abs(x - 14.4) < 3.9 && z > 3.4 && z <= 12.4;
}

/** Sans `cloche` : le même tas, juste avant que le corbeau y lâche la sienne (src/levels/puits.cloche.ts). */
export function tas_puits(cloche = true): VoxelModel {
  const s = new Sculpt(cloche ? 'tas_puits' : 'tas_puits_avant', 71);
  const L = TAS_LAMP, len = Math.hypot(L.x, L.y), qx = L.x / len, qy = L.y / len;
  // repère de la lampe : e = vers la droite vue de la flamme, q = vers la flamme
  const P = (e: number, q: number, w: number): P3 => [e * qy + q * qx, -e * qx + q * qy, w];
  const E = (u: number, v: number) => u * qy - v * qx, Q = (u: number, v: number) => u * qx + v * qy;
  const cast = (u: number, v: number, w: number): [number, number] => { const k = (L.y + TAS_WALL) / (L.y - v); return [L.x + (u - L.x) * k - FOOT, L.z + (w - L.z) * k]; };

  const etoffe = s.material('121432 222e62 3c5296 6c86bc a8b8d8 e4e8f0', { grain: .16, wear: .25, dirt: .6 });
  const toile = s.material('2c2038 5a4250 8c6c68 bc9c84 e4cca4', { grain: .2, wear: .25 });
  const bois = s.material('1e1220 3a2030 60343a 8a5040 b87850 e0a870', { grain: .4, fiber: [.7, .7, .3], wear: .4 });
  const gris = s.material('1c1628 3c3044 64505a 92786c c0a48c', { grain: .5, fiber: [.9, .9, .3], wear: .3 });
  const fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c f0ecc0', { grain: .3, wear: .5 });
  const rouille = s.material('28142c 5c2834 944430 c87444 eca868', { grain: .3, wear: .4 });
  const or = s.material('3c2430 805030 c89040 f4cc60 fff4b0', { grain: .1, wear: .4, emissive: .24 }); // un reste d'éclat : on la retrouve dans le noir du puits
  const verre = s.material('1c3040 3c6470 7ca8a0 d4e8c8', { grain: .2 });
  const rouge = s.material('5c1430 a02438 e04440 ff8a58', { grain: .2 });

  // La moitié gauche de la figure vient du fond, la moitié droite du premier plan : hors de l'axe, elles se séparent.
  // Fond : un pieu et ses haillons, qui pendent en lanières
  s.tube([P(-.2, -10, 0), P(-1, -10.4, 14), P(-1.4, -10, 30)], .95, gris, .5, .8);
  s.fill([-16, -16, 9], [16, 16, 32], etoffe, (u, v, w) => {
    const e = E(u, v) + 1.8, q = Q(u, v) + 10.4, a = Math.atan2(q, e), low = 12 + Math.sin(a * 3 + 1) * 3, r = w > 21 ? 2.7 - (w - 21) * .1 : 2.7 + (21 - w) * .16;
    return Math.hypot(e, q * 1.2) < r && w > low ? .52 + Math.sin(a * 4 + w * .2) * .2 : -1;
  });
  // Fond droit : une caisse. Milieu : un sac de toile noué
  s.fill([-16, -16, 0], [16, 16, 13], bois, (u, v, w) => { const e = E(u, v) - .4, q = Q(u, v) + 5.4; return Math.abs(e) < 4.8 && Math.abs(q) < 3.4 && w < 10.4 ? (Math.abs(e) > 3.6 || Math.abs(q) > 2.4 ? .32 : w % 3.4 < .9 ? .16 : .6) : -1; });
  s.fill([-16, -16, 0], [16, 16, 16], toile, (u, v, w) => { const e = E(u, v) + 1.6, q = Q(u, v) - 1.4, r = w < 9 ? 4 - Math.abs(w - 4) * .1 : w < 11 ? 2 : 2.6; return Math.hypot(e, q) < r && w < 13 ? .58 + Math.sin(Math.atan2(q, e) * 5 + w * .3) * .13 - (w > 9 && w < 11 ? .34 : 0) : -1; });
  // Premier plan droit : une rame plantée, pelle en l'air, un linge accroché
  s.tube([P(2.4, 4.6, 0), P(1.8, 4.8, 18)], .95, bois, .74);
  s.fill([-16, -16, 15], [16, 16, 30], gris, (u, v, w) => { const e = E(u, v) - 1.4, q = Q(u, v) - 4.8; return Math.abs(e) < 2.6 && Math.abs(q) < .9 ? (Math.abs(e) < .7 ? .85 : .6) : -1; });
  s.fill([-16, -16, 8], [16, 16, 18], toile, (u, v, w) => { const e = E(u, v) - 2, q = Q(u, v) - 4.4, low = 10 + Math.sin(e * 2.2) * 1.6; return Math.abs(e) < 2.8 && Math.abs(q) < 1.5 - Math.abs(e) * .12 && w > low && w < 17.4 ? .8 + Math.sin(e * 3) * .14 : -1; });
  // Tout devant : le seau renversé, un linge trempé, et une houlette qui tend la vieille lanterne
  const [bu, bv] = P(-1.4, 10.6, 0);
  s.lathe(bu, bv, 0, 8, w => 4.6 - w * .2, rouille, (u, v, w) => w < 1 ? .8 : w > 4.4 && w < 5.4 ? .25 : .55);
  s.ellipsoid(P(2.4, 8, 1.4), [4.4, 4, 2.2], toile, .72);
  s.tube([P(2, 9.6, 0), P(1.8, 9.8, 13), P(3, 10.2, 14.6), P(6.6, 11, 14.4)], .95, bois, .6);
  s.tube([P(6.6, 11, 15), P(6.6, 11, 11)], .7, fer, .8);
  s.fill([-16, -16, 5], [16, 16, 14], fer, (u, v, w) => {
    const a = Math.abs(E(u, v) - 6.6), b = Math.abs(Q(u, v) - 11), d = Math.max(a, b); if (w > 11) return d < 1.1 + (13.4 - w) * .8 && w < 13.4 ? .85 : -1;
    return d < 2.4 && w > 5 ? (w < 6 || w > 10 || Math.min(a, b) > 1.4 ? .6 : -2) : -1;
  });
  s.fill([-16, -16, 6], [16, 16, 10], verre, (u, v, w) => Math.max(Math.abs(E(u, v) - 6.6), Math.abs(Q(u, v) - 11)) < 1.8 ? .55 : -1);
  // un bout d'écharpe, et la clochette que le corbeau vient de lâcher
  s.tube([P(-2.6, -9, 19), P(-3.4, -7, 15), P(-3.2, -4, 12), P(-3, -1, 11)], 1.05, rouge, .6);
  if (cloche) {
    // lèvre évasée, panse, épaule, et l'anse par où un bec la prend
    s.lathe(bu - .6, bv, 8, 13.4, w => w < 9 ? 3 : w < 12 ? 2.3 - (w - 9) * .12 : w < 12.8 ? 1.7 : .9, or, (u, _v, w) => { const k = u - bu + .6; return w < 8.7 ? .1 : (w < 9.6 ? .5 : .62) + (k > -1.6 && k < -.4 ? .34 : k > 1 ? -.34 : 0) - (w > 12.4 ? .3 : 0); });
    s.tube([[bu - 1.6, bv + .5, 13], [bu - 1.9, bv + .5, 14.6], [bu - .6, bv + .5, 15.8], [bu + .7, bv + .5, 14.6], [bu + .4, bv + .5, 13]], .5, or, .45);
  }

  viser(s, {
    cast, allowed: (x, z) => z < .5 ? x >= -9.6 && x <= 9.2 : TAS_FIGURE(x, z), wanted: TAS_FIGURE, x0: -11, x1: 19, z1: 38, step: .012 / K,
    ray: (x, z, t) => [L.x + (x + FOOT - L.x) * t, L.y + (-TAS_WALL - L.y) * t, L.z + (z - L.z) * t],
  });
  return s.build();
}

// ───────────────────────── LE TAS DE LA BARQUE ─────────────────────────
/** Pente du soleil dehors, en px par px de profondeur : une ombre glisse de X vers l'ouest et descend de Z. */
export const SOLEIL_PENTE = { x: .1036, z: .2487 };
/**
 * Son ombre au soleil (yaw 0), en px : x depuis l'axe, z depuis le bas, dans le plan vertical qui passe par l'objet. 54 px au chapeau, 60 au bout
 * de la rame. Sur un drap tendu D px au sud : x - SOLEIL_PENTE.x·D, z - SOLEIL_PENTE.z·D.
 */
export function BARQUE_FIGURE(x: number, z: number): boolean {
  if (z < 0) return false;
  const q = x - (z - 46) * .06;                                                                     // la tête penche un peu
  // chapeau : calotte basse, large bord qui retombe aux bouts
  if (z > 46 && z < 54.4 && Math.abs(q) < (z > 53 ? 3.4 : 4.8 - (z - 48) * .08)) return true;
  if (Math.abs(x + .1) < 10.6 && Math.abs(z - 47.4 + (x / 10.6) ** 2 * 1.6) < 1.9 - Math.abs(x) * .07) return true;
  // mâchoire, cou
  if (z > 40.6 && z <= 47 && Math.abs(x) < (z > 43.4 ? 3.6 : 2.4 + (z - 40.6) * .43)) return true;
  if (z > 37 && z <= 41 && Math.abs(x) < 2.6) return true;
  // épaules carrées, taille, long ciré à peine évasé
  if (z > 8 && z <= 39.4) { const h = z > 35.4 ? 3 + Math.pow((39.4 - z) / 4, .55) * 6.2 : z > 23 ? 6.6 + (z - 23) * .21 : 6.6 + (23 - z) * .1; if (Math.abs(x) < h) return true; }
  // bras gauche pendant, un jour entre lui et le corps
  if (toSeg(x, z, -8, 35.4, -10.7, 28) < 2.1 || toSeg(x, z, -10.7, 28, -10.6, 19.4) < 1.8) return true;
  // bras droit plié, la main sur la rame
  if (toSeg(x, z, 8, 35.4, 12, 28) < 2.1 || toSeg(x, z, 12, 28, 16.2, 31.4) < 1.8 || Math.hypot(x - 16.4, z - 32) < 2.4) return true;
  // la rame, pelle en haut
  if (Math.abs(x - 16.6) < 1.05 && z < 50) return true;
  if (z >= 44 && z < 60.4 && Math.abs(x - 16.6) < Math.min(2.7, 1 + (z - 44) * .32, 1.2 + (60.4 - z) * .9)) return true;
  // bottes serrées : le bord de la barque les cache
  return z <= 8 && Math.abs(x) < (z < 3 ? 7 : 6.3);
}

/** Un porte-rames, un ciré qui sèche, un filet, un panier, des bottes : ce qu'un homme a laissé là. Sous le soleil, c'est lui. */
export function tas_barque(): VoxelModel {
  const s = new Sculpt('tas_barque', 79, 64), { x: SX, z: SZ } = SOLEIL_PENTE;
  /** point placé pour que son ombre tombe en (x, z), à la profondeur v */
  const P = (x: number, z: number, v: number): P3 => [x - SX * v, v, z - SZ * v];
  const X = (u: number, v: number) => u + SX * v, Z = (v: number, w: number) => w + SZ * v;
  const all = (v0: number, v1: number): [P3, P3] => [[-20, v0, 0], [24, v1, 64]];

  const bois = s.material('221626 46303a 74503e a07850 c8a46c ecd49c', { grain: .3, fiber: [.6, .6, .09], wear: .3, dirt: .5 });
  const rame = s.material('2a2030 54404a 8a6a5c b8967c dcc4a0 f4e8cc', { grain: .26, fiber: [.7, .7, .08], wear: .3, dirt: .4 });
  const peint = s.material('123044 1f5468 3c8490 74b4b0 b8dcc8', { grain: .4, fiber: [.6, .6, .1], wear: .4 });
  const cire = s.material('0e2028 183c3c 2c6050 548660 90b078 d4dca0', { grain: .1, wear: .3, dirt: .7 });
  const paille = s.material('4a2c28 86582e bc8840 e0b860 f8e09c fff6cc', { grain: .14, wear: .24, dirt: .5 });
  const ruban = s.material('1c1830 3a3458 645c84 9890ac', { grain: .2 });
  const corde = s.material('1e1626 3e2c38 644a4c 8c7064 b49c84', { grain: .1, wear: .3, dirt: .8 });
  const verre = s.material('0c2434 1c5060 3c8c8c 84c8b4 e4fce4', { grain: .04, wear: .1, dirt: .3 });
  const filet = s.material('1a1a30 343650 586078 8c98a0', { grain: .5, wear: .2 });
  const liege = s.material('4c2028 8c4030 c86c3c f0a45c', { grain: .24, wear: .3 });
  const osier = s.material('2c1a28 5a3834 8c5c40 bc8850 e4b870 ffe0a0', { grain: .16, wear: .2 });
  const linge = s.material('5a5474 8c84a0 c0b8c0 ece4d8 fffaf0', { grain: .14, wear: .2 });
  const cuir = s.material('0e0c1e 201c34 3c3048 64505c 98806c', { grain: .16, wear: .5 });

  // tout au fond, haut perché : le râtelier et le chapeau sur sa cheville
  for (const x of [-7.4, 7.4]) s.tube([P(x, 0, -9), P(x, 36.4, -9)], 1.5, bois, .5);
  s.tube([P(-9, 35.6, -9), P(9, 35.6, -9)], 1.4, bois, .62);
  s.tube([P(0, 20, -9), P(0, 53, -9)], 1.3, bois, .5);
  s.fill(...all(-20, 3), paille, (u, v, w) => {
    const x = X(u, v), h = w - (46 + SZ * 9), d = Math.hypot(x, (v + 9) * 1.02); // bord, puis calotte
    if (d < 10.8 && Math.abs(h + (d / 11) ** 2 * 1.6 - .8) < .95) return .6 + Math.sin(d * 2.6) * .16;
    return d < 5 && h > 0 && h < 7.4 ? .66 + Math.sin(h * 3 + Math.atan2(v + 9, x) * 2) * .12 : -1;
  });
  s.paint((u, v, w, m, t) => { const h = w - (46 + SZ * 9), d = Math.hypot(X(u, v), v + 9); return m !== paille ? null : h > .9 && h < 3 && d < 5.6 && d > 4 ? [ruban, .4] : d > 7 && noise3(u * .5, v * .5, w * .3, 4) > .74 ? t - .3 : null; });
  // sous le chapeau mais bien plus en avant, un flotteur de verre dans son filet
  s.ellipsoid(P(0, 42, 7), [4.7, 4.4, 5], verre, (u, v, w) => { const x = X(u, v), z = Z(v, w) - 42; return Math.hypot(x + 1.8, z - 1.8) < 1.5 ? .95 : .52 - z * .03 + (z < -2.6 ? .2 : 0); });
  s.paint((u, v, w, m) => { if (m !== verre) return null; const a = (X(u, v) + Z(v, w) + 60) % 4, b = (X(u, v) - Z(v, w) + 100) % 4; return a < .9 || b < .9 ? [corde, .7] : null; });
  s.tube([P(-.6, 46, 6), P(-.4, 38, 9)], .8, corde, .8);
  // le ciré, jeté sur le râtelier : il pend au premier plan, une manche vide de chaque côté
  s.fill(...all(-6, 8), cire, (u, v, w) => {
    const x = X(u, v), z = Z(v, w), low = 11 + Math.sin(x * .7) * 1.6; if (z < low || z > 39.4 || Math.abs(x) > 10) return -1;
    const fold = Math.sin(x * 1.05 + Math.sin(z * .12) * 1.4), mid = 1 + fold * .9 + (z < 22 ? (22 - z) * .12 : 0); return Math.abs(v - mid) < 1.3 ? .56 + fold * .2 : -1;
  });
  s.tube([P(-7, 35.6, 1), P(-10.4, 28, 3), P(-10.6, 19, 4)], 2.5, cire, .5, 2.3);
  s.paint((u, v, w, m, t) => { const x = X(u, v), z = Z(v, w); return m !== cire ? null : Math.abs(x - 1.2) < .7 && v > 1 ? [cire, .12] : Math.abs(x + 1) < .8 && v > 1 && (z | 0) % 6 === 0 ? [liege, .8] : z < 14 && x < -5 ? t - .1 : null; });
  // à droite : un filet lâché du râtelier jusqu'à la rame, ses lièges
  s.fill(...all(-10, 2), filet, (u, v, w) => {
    const x = X(u, v), z = Z(v, w), y = z - (34 - Math.sin(Math.max(0, Math.min(1, (x - 7) / 9.6)) * Math.PI) * 5.6); if (x < 6 || x > 18.6 || Math.abs(y) > 3.2 || Math.abs(v + 4 + Math.sin(x) * .6) > 1.3) return -1;
    return ((x * .9 + z * .9 | 0) % 3 === 0 || (x * .9 - z * .9 + 60 | 0) % 3 === 0) ? .85 : .3;
  });
  for (const [x, z] of [[9.6, 31.4], [12.4, 28.4], [15.8, 32]] as const) s.ball(P(x, z, -2.4), 1.7, liege, .72);
  // la rame, debout dans sa fourche ; la pelle a gardé un peu de couleur
  s.tube([P(16.6, 0, 3), P(16.6, 50, 3)], 1.5, rame, .62);
  s.fill(...all(0, 6), rame, (u, v, w) => { const x = X(u, v) - 16.6, z = Z(v, w); return z > 43 && Math.abs(x) < 3.4 && Math.abs(v - 3) < (Math.abs(x) < .8 ? 1.3 : .9) ? .72 : -1; });
  s.paint((u, v, w, m, t) => { const z = Z(v, w); return m === rame && z > 51 && z < 57.6 && noise3(u, v, w * .3, 6) < .72 ? [peint, .56] : m === rame && z > 29 && z < 35 && v > 2 ? t - .22 : null; });
  // par terre : le panier devant, une botte debout derrière, une autre tombée contre
  s.lathe(...(([a, b]) => [a, b] as const)(P(-1.2, 0, 5.4)), 0, 9, w => 4.4 + w * .17, osier, (u, v, w) => { const a = Math.floor(Math.atan2(v - 5.4, u + 1.8) * 4.4); return w > 7.6 ? .74 : (a + Math.floor(w / 1.8)) & 1 ? .62 : .32; }, w => w > 1.6 ? 3.2 + w * .17 : -1);
  s.fill([-9, -2, 6], [6, 12, 12], linge, (u, v, w) => { const d = Math.hypot(u + 1.8, v - 5.4); return d < 4.7 && w < 9.4 + noise3(u * .3, v * .3, 0, 3) * 3 - d * .2 ? .62 + Math.sin(u * 1.1 + v * .6) * .14 : -1; });
  for (const [x, v0] of [[-4.2, -8], [3.8, -7]] as const) s.fill(...all(-14, 4), cuir, (u, v, w) => { const dx = X(u, v) - x, q = v - v0, z = Z(v, w); return z < 12.6 && (w > 3.4 ? Math.hypot(dx, q) < 2.7 : Math.abs(dx) < 2.7 && q > -2.4 && q < 5.6 - (w > 2 ? 1.6 : 0)) ? (w > 9.6 ? .8 : w < 1 ? .2 : .5) : -1; });

  viser(s, {
    cast: (u, v, w) => [X(u, v), Z(v, w)], allowed: BARQUE_FIGURE, wanted: BARQUE_FIGURE, x0: -14, x1: 21, z1: 61, step: .012,
    ray: (x, z, t) => P(x, z, -16 + t * 32),
  });
  return s.build();
}

// ───────────────────────── LE TAS DE LA NICHE ─────────────────────────
/**
 * Même place juste que les autres : 24 px à droite, 36 devant, lanterne au sol. Mais ce tas est posé en hauteur (NICHE.z) et le fond est tout près :
 * son ombre monte. Le bord de la tablette (NICHE.edge px devant le tas) en cache le bas ; NICHE_FIGURE se tient debout sur cette ligne.
 */
export const NICHE = { z: 48, wall: 10, edge: 4 };
const NL = { x: TAS_LAMP.x, y: TAS_LAMP.y, z: TAS_LAMP.z - NICHE.z }, nicheK = (v: number) => (NL.y + NICHE.wall) / (NL.y - v);
/** Au fond de la niche, depuis le centre du tas (x) et depuis la tablette (z) : le pied de la silhouette. */
export const NICHE_FOOT = { x: NL.x - NL.x * nicheK(0), z: NL.z - NL.z * nicheK(NICHE.edge) };

/** La silhouette voulue, en px au fond de la niche, 29 px de haut. */
export function NICHE_FIGURE(x: number, z: number): boolean {
  if (z < 0) return false;
  const X = Math.abs(x), seg = (ax: number, az: number, bx: number, bz: number, r: number) => toSeg(X, z, ax, az, bx, bz) <= r;
  // le grand : jambes, veste, épaules, et les deux bras levés
  if (z < 5 && X > .9 && X < 3.9) return true;
  if (z >= 4 && z < 12.4 && X < (z < 8 ? 4.6 - (z - 4) * .22 : z < 11 ? 3.7 + (z - 8) * .55 : 5.4 - (z - 11) * 1.8)) return true;
  if (seg(4.4, 11.2, 8.8, 14.4, 1.25) || seg(8.8, 14.4, 8.4, 20.4, 1.1)) return true;
  // sa tête, entre deux cous étroits : c'est elle qu'il faut lire
  if ((X < 1.3 && z >= 12 && z < 24.4) || (x / 3.4) ** 2 + ((z - 16.2) / 3.1) ** 2 <= 1) return true;
  // le petit, qui lui tient les mains
  if (z > 19.8 && z < 23 && X < (z < 21 ? 2.6 : 1.9)) return true;
  return seg(1.4, 22, 8, 21.2, 1) || Math.hypot(x, z - 25.9) < 2.95;
}

/** Une veillée de maison, bien faite : un coffret, du linge plié noué de bleu, un pot, une fiasque, un bougeoir, un fuseau et ses aiguilles. Aucun rouge. */
export function tas_niche(): VoxelModel {
  // sculpté en demi-pixels : les bras du petit font 2 px, un voxel entier les mangerait
  const s = new Sculpt('tas_niche', 107, 64), W = NICHE.wall, all: [P3, P3] = [[-32, -16, 0], [32, 12, 64]];
  /** point placé pour que son ombre tombe en (x, z) de la silhouette, à la profondeur v (px) */
  const P = (x: number, z: number, v: number): P3 => { const t = 2 / nicheK(v); return [NL.x * 2 + (x + NICHE_FOOT.x - NL.x) * t, v * 2, NL.z * 2 + (z + NICHE_FOOT.z - NL.z) * t]; };
  const cast = (u: number, v: number, w: number): [number, number] => { const k = nicheK(v / 2); return [NL.x + (u / 2 - NL.x) * k - NICHE_FOOT.x, NL.z + (w / 2 - NL.z) * k - NICHE_FOOT.z]; };

  const chene = s.material('241828 4a3034 744a3c 9c6c48 c89c64', { grain: .16, fiber: [.1, .3, .3], wear: .3 });
  const lin = s.material('5a4c60 8c8088 bcb0a4 e4dac4 faf4e4', { grain: .04, wear: .2 });
  const bleu = s.material('141c40 263a70 44629c 7494c0 b4cce0', { grain: .04, wear: .25 });
  const ruban = s.material('1c4460 3484a4 84ccd8', { grain: 0, wear: .1 });
  const terre = s.material('38202c 6c3c34 a06444 cc9464 ecc494', { grain: .06, wear: .3 });
  const osier = s.material('2c1e2c 5c4238 947048 c8a468', { grain: .06, wear: .3 });
  const cuivre = s.material('3c1c2c 743c34 b46c40 eca85c ffe0a0', { grain: .04, wear: .4 });
  const laine = s.material('342c48 5c5070 8c8098 bcb0b8 e4dcd4', { grain: .04, wear: .2 });
  const verre = s.material('10242c 1c4440 34705c 6ca07c c8e4b4', { grain: .02, wear: .5 });
  const cire = s.material('8c7068 c4a888 ecd8ac fff4d4', { grain: .06, wear: .2 });

  // au fond : un coffret, dessus le linge plié, clair puis bleu, serré d'un ruban
  s.box([-17, -14, 0], [9, -1, 15], chene, .56);
  s.paint((u, v, w) => w > 10.4 && w < 12 ? [chene, .1] : w < 1.6 ? [chene, .24] : Math.abs(u + 4) < 1.8 && w > 6.4 && w < 13 && v > -3 ? [cuivre, .8] : null);
  s.fill([-18, -14, 14.6], [14, .6, 40], bleu, (u, v, w) => { const [x, z] = cast(u, v, w); return Math.abs(x) < 5.4 && z < 12 ? ((w - 14.6) % 5.2 < 1.4 ? .24 : .6) : -1; });
  s.paint((u, v, w, m, t) => m !== bleu ? null : w < 24.8 ? [lin, t + .14] : w < 28.4 ? [ruban, .6] : null);
  // un pot rond à col étroit, posé sur le linge
  s.fill(...all, terre, (u, v, w) => { const [x, z] = cast(u, v, w), q = Math.hypot(x / 3.7, (z - 16.2) / 3.4, (v / 2 - .1) / 3); return q < 1 ? (z > 18 ? .86 : z > 15 ? .6 : z > 14 ? .3 : .5) : -1; });
  s.tube([P(0, 10, 0), P(0, 13.4, 0)], 2.8, terre, .3); s.tube([P(0, 18, .2), P(0, 20.2, .2)], 2.4, chene, .4);
  // devant : une fiasque à anse d'osier, une bougie neuve dans son bougeoir de cuivre
  s.fill(...all, verre, (u, v, w) => { const [x, z] = cast(u, v, w), R = z < 6 ? 1.6 : z < 9 ? 1.6 - (z - 6) * .28 : z < 11 ? .76 : 1; return z < 11.6 && Math.hypot(x + 2.4, v / 2 - 1.7) < R ? (z > 11 ? .8 : x < -2.8 ? .72 : .4) : -1; });
  s.tube([P(-3.2, 9.8, 1.4), P(-4.8, 11.2, .8), P(-8.8, 14.4, .6), P(-8.4, 20.6, .8), P(-6, 21.4, 1)], 2, osier, .6, 1.8);
  s.fill(...all, cire, (u, v, w) => { const [x, z] = cast(u, v, w); return w > 4 && z < 10.6 && Math.hypot(x - 2.4, v / 2 - 1.8) < 1.5 ? (z > 9.6 ? .9 : .62) : -1; });
  s.lathe(P(2.4, 0, 1.8)[0], 3.6, 0, 4.4, w => w < 1.4 ? 5 : w < 2.6 ? 3 : 3.8, cuivre, (u, v, w) => w < 1.4 ? .7 : .5);
  s.tube([P(3.4, 9.2, 1.8), P(5, 11.2, 1.8), P(8.8, 14.4, 2.2), P(8.4, 20.6, 2.6)], 2, cuivre, .66, 1.8);
  // dedans, un fuseau : sa bobine, une pelote, deux aiguilles piquées en travers
  s.tube([P(2.4, 6, 2.2), P(.2, 20, 3.4)], 1.5, chene, .74);
  s.fill(...all, laine, (u, v, w) => { const [x, z] = cast(u, v, w), d = Math.abs(v / 2 - 3.3); return z > 19.6 && z < 24 && Math.abs(x) < 2.8 && d < 1.6 ? ((z * 1.1) % 2 < .8 ? .3 : .6) : Math.hypot(x, z - 25.9) < 3.1 && d < 2.2 ? .6 + (Math.sin(x * 2.2 + z * 1.6) > .3 ? -.2 : .1) : -1; });
  s.tube([P(0, 22, 3), P(-6.4, 21.4, 2.4)], 1.4, cuivre, .9); s.tube([P(0, 22, 3), P(8.2, 21.2, 2.8)], 1.4, cuivre, .9);

  viser(s, {
    cast, allowed: (x, z) => z < 0 || NICHE_FIGURE(x, z), wanted: NICHE_FIGURE, x0: -11, x1: 11, z1: 30, step: .008, fin: .4,
    ray: (x, z, t) => P(x, z, -W + t * (W + NICHE.edge)),
  });
  return s.build(.5);
}

// ───────────────────────── LES AFFAIRES DU LAMPISTE ─────────────────────────
/**
 * 36 px de large, 14 de haut, étendu d'ouest en est. Lui ne projette rien : c'est une marionnette qui se lève au mur (`castsShadow = false`).
 * Mais il est rangé comme elle : une pelote à l'est pour la tête, le tablier roulé pour le corps, deux burettes au long bec pour les jambes.
 */
export function tas_lampiste(): VoxelModel {
  const s = new Sculpt('tas_lampiste', 167, 64);
  const cuir = s.material('1c1220 3c2430 6c4038 a06a4c d0a070', { grain: .16, wear: .3, dirt: .4 }), lien = s.material('8c6c50 d4b484', { grain: .1, wear: 0 }), coton = s.material('54485c 8c7c80 c8b8a4 f0e4c8', { grain: .14, wear: 0, dirt: .3 });
  const cuivre = s.material('2c1420 6c3030 b05c3c e89c5c ffd894', { grain: .06, wear: .3, dirt: .3 }), fer = s.material('141828 2c3448 4c5a68 7c8c88 b8bc9c', { grain: .2, wear: .5 }), verre = s.material('1c3040 4c7c84 a4d4cc f4fcec', { grain: 0, wear: 0, dirt: 0 });
  const laine = s.material('142c38 285058 4c8080 8cb8a8', { grain: .2, wear: .1 }), suie = s.material('0a0814 1c1624', { grain: .3, wear: 0, dirt: 0 });
  // le chiffon noir de suie sur lequel tout est posé
  s.fill([-19, -7, 0], [19, 8, 1], suie, (u, v) => Math.abs(v - .5 + Math.sin(u * .5) * .8) < 6.4 - Math.max(0, Math.abs(u) - 13) * .9 ? .6 : -1);
  // le tablier, roulé serré autour de son cordon ; un pan s'est rouvert devant
  s.fill([-5, -5, .6], [9, 6, 11], cuir, (u, v, w) => { const d = Math.hypot(v, (w - 5.6) * 1.05), r = 4.9 + Math.sin(u * .6) * .2; return d < r ? .54 + (Math.sin(d * 2.6 + Math.atan2(w - 5.6, v)) > .5 ? .16 : 0) : v > 2 && w < 2 && v < 5.8 + Math.sin(u) * .3 ? .5 : -1; });
  s.paint((u, v, w, m) => m === cuir && Math.hypot(v, w - 5.6) > 3.4 && (Math.abs(u + 1.4) < .7 || Math.abs(u - 5.6) < .7) ? [lien, .7] : null);
  // la mèche en pelote, et ses lunettes posées dessus, tournées vers le ciel
  s.ball([13, 0, 5], 4.6, coton, .62); s.paint((u, v, w, m, t) => { if (m !== coton) return null; const q = (u - 13) * .8 + (w - 5) * .9 + Math.sin(v * .7) * 1.4; return [coton, t + ((q + 40) % 2.2 < .9 ? -.24 : .08)]; });
  s.tube([[15.4, 3.6, 2.4], [17.4, 5, 1.2], [15.6, 6.6, .8], [12.6, 6, .8]], .7, coton, .8);
  for (const x of [11, 15.4]) s.fill([x - 3, 2.4, 5], [x + 3, 5.6, 11], fer, (u, v, w) => { const d = Math.hypot(u - x, w - 7.2); return Math.abs(v - 4 + (w - 7.2) * .3) < .7 && d < 2.3 && d > 1.3 ? .86 : -1; });
  for (const x of [11, 15.4]) s.fill([x - 2, 2.4, 5], [x + 2, 5.6, 10], verre, (u, v, w) => Math.abs(v - 3.8 + (w - 7.2) * .3) < .6 && Math.hypot(u - x, w - 7.2) < 1.4 ? .6 + (u < x && w > 7 ? .4 : 0) : -1);
  s.tube([[12.6, 4.2, 7.4], [13.8, 4.2, 7.4]], .6, fer, .9);
  // deux burettes couchées, bec vers l'ouest ; la troisième debout derrière
  for (const [v0, z0, m] of [[2.6, 3, cuivre], [-3, 2.8, fer]] as const) {
    s.fill([-13, v0 - 4, 0], [-5, v0 + 4, 8], m, (u, v, w) => { const r = u > -7 ? 3 : 3 - (-7 - u) * .4; return Math.hypot(v - v0, w - z0) < r ? .56 + (Math.abs(u + 7) < .5 ? .24 : 0) : -1; });
    s.tube([[-12, v0, z0], [-16, v0 + .4, z0 - .4], [-18.6, v0 + .8, z0 + 1]], .8, m, .7);
  }
  s.lathe(1, -6, 0, 9, w => w < 5 ? 3.4 : Math.max(.9, 3.4 - (w - 5) * .9), cuivre, .5); s.tube([[1, -6, 8], [2, -6, 11.4], [4.6, -5.6, 14]], .7, cuivre, .7); s.tube([[-2, -6, 2], [-4.6, -6, 4], [-3, -6, 6.4], [0, -6, 6.6]], .6, cuivre, .6);
  // le gant, paume ouverte, sur le tablier
  s.fill([-2, -1, 9], [6, 5, 13], laine, (u, v, w) => { const top = 10.7 - Math.max(0, v) * .16, q = v - 1.4; if (Math.abs(w - top - .7) > .8) return -1; return (u < 2.4 && Math.abs(q) < 1.9) || (u >= 2.4 && u < 5.4 - Math.abs(q) * .5 && ((q + 8) % 1.3) < .9 && Math.abs(q) < 2) ? .6 : -1; });
  s.tube([[.2, 3, 11], [1, 4.8, 9.8]], .8, laine, .6);
  // le trousseau : trois petites clés sur leur anneau, mangées par le chiffon
  for (let a = 0; a < 6.28; a += .5) s.ball([-1.6 + Math.cos(a) * 1.7, 6.6 + Math.sin(a) * 1, 1.2], .5, fer, .8);
  for (const [x, y] of [[-6.4, 6], [-5.6, 7.4], [-4, 8]] as const) s.tube([[-3, 6.8, 1.2], [x, y, 1]], .5, fer, .7);
  return s.build();
}

// ───────────────────────── LE TAS DU FONDEUR ─────────────────────────
/** Même place juste que le tas du puits (TAS_LAMP) ; ici le mur est à 22 px. */
export const FONDEUR_WALL = 22;
const FK = (TAS_LAMP.y + FONDEUR_WALL) / TAS_LAMP.y, FF = TAS_LAMP.x - TAS_LAMP.x * FK;
/** La silhouette voulue, en px au mur : un vieil homme de face, 46 px, la tête dans les épaules, de grands gants, une canne. x depuis l'axe, z depuis le sol. */
export function FONDEUR_FIGURE(x: number, z: number): boolean {
  if (z < 0) return false; const seg = (ax: number, az: number, bx: number, bz: number, r: number) => toSeg(x, z, ax, az, bx, bz) <= r, q = x + 1.4;
  // bonnet mou et son revers, joues, barbe qui descend sur la poitrine
  if (z > 40 && Math.hypot(q / 4.7, (z - 40) / 6.2) < 1) return true; if (Math.abs(z - 39.6) < 1.3 && Math.abs(q) < 5.6) return true;
  if (z > 31 && z <= 40 && Math.abs(q) < 4.5 - Math.max(0, 34 - z) * .3) return true;
  // dos rond : les épaules montent de chaque côté de la barbe, puis le tablier tombe droit
  if (z > 26 && z < 35 && Math.abs(x) < 10.6 * Math.sqrt(1 - ((z - 26) / 9) ** 2)) return true;
  if (z > 5 && z <= 27 && Math.abs(x) < (z > 17 ? 7.6 + (z - 17) * .1 : 7.6 + (17 - z) * .16)) return true;
  // bras écartés, un jour entre eux et le corps ; gants de fondeur
  if (seg(-9, 27.6, -13.4, 20, 2.2) || seg(9, 27.6, 13.2, 21, 2.2) || seg(-13.4, 20, -13, 13, 2) || seg(13.2, 21, 13.8, 15, 2)) return true;
  if (Math.hypot((x + 13) / 2.9, (z - 11) / 3.6) < 1 || Math.hypot((x - 13.9) / 2.9, (z - 13) / 3.2) < 1) return true;
  if (Math.abs(x - 14.2) < 1.15 && z < 13) return true;
  // jambes courtes, sabots tournés vers dehors
  return Math.abs(Math.abs(x) - 4.3) < 2.6 && z <= 6 || (Math.abs(x) > 1.8 && Math.abs(x) < 8.8 - z * .5 && z < 3.4);
}

/** Tablier de cuir sur sa potence, louche debout coiffée du bonnet, tenailles, gants, sabots : le coin d'un vieux fondeur. */
export function tas_fondeur(): VoxelModel {
  const s = new Sculpt('tas_fondeur', 173);
  const L = TAS_LAMP, len = Math.hypot(L.x, L.y), qx = L.x / len, qy = L.y / len;
  // repère de la lampe, comme pour le tas du puits : e = vers la droite vue de la flamme, q = vers la flamme
  const P = (e: number, q: number, w: number): P3 => [e * qy + q * qx, -e * qx + q * qy, w], E = (u: number, v: number) => u * qy - v * qx, Q = (u: number, v: number) => u * qx + v * qy;
  const cast = (u: number, v: number, w: number): [number, number] => { const k = (L.y + FONDEUR_WALL) / (L.y - v); return [L.x + (u - L.x) * k - FF, L.z + (w - L.z) * k]; };
  const cuir = s.material('1a1018 32202a 563a38 7c5a4e a48470 ccb098', { grain: .14, wear: .3, dirt: .5 }), gant = s.material('34262c 64504a 9c8068 d0b48c', { grain: .16, wear: .3, dirt: .3 });
  const fer = s.material('10121e 242a36 424c58 6c7880 a0a8a0 d0ccb8', { grain: .2, wear: .5, dirt: .3 }), rouille = s.material('28142c 5c2834 944430 c87444', { grain: .3, wear: .3 });
  const bois = s.material('1c1420 362630 583c3e 7e5c4c a88464 d0b088', { grain: .3, fiber: [.6, .6, .2], wear: .4 }), laine = s.material('1c1c34 34385c 585c84 8c8cac', { grain: .18, wear: .1, dirt: .3 }), braise = s.material('1a1018 34242c 5c4c4c', { grain: .5, wear: 0 });
  const all: [P3, P3] = [[-16, -16, 0], [16, 16, 32]];
  // fond : la potence, et le tablier pendu par ses bretelles, raide de brûlures
  s.tube([P(0, -10, 0), P(0, -10, 27)], .95, bois, .5, .8); s.tube([P(-5.6, -10, 24.6), P(5.6, -10, 24.6)], .9, bois, .66);
  s.fill(...all, cuir, (u, v, w) => { const e = E(u, v), q = Q(u, v) + 9, pli = Math.sin(e * 1.1 + .6), h = w > 19 ? 5.4 - (w - 19) * .34 : 6.6; return Math.abs(e) < h && w > 3 + Math.abs(e) * .1 && w < 25 && Math.abs(q - pli * .5) < .95 ? .54 + pli * .16 + (w < 5 ? .12 : 0) : -1; });
  s.paint((u, v, w, m, t) => m === cuir && noise3(u * .5, v * .5, w * .4, 7) > .7 ? t - .34 : null);
  // les tenailles, ouvertes, appuyées à gauche ; un gant enfilé sur une branche
  s.tube([P(-9.4, -5, 0), P(-8.6, -5.6, 12), P(-6.6, -6.4, 23)], .9, fer, .6); s.tube([P(-7, -4, 0), P(-8.6, -5.4, 12), P(-9.8, -6.2, 19)], .9, fer, .7); s.ball(P(-8.6, -5, 12), 1.5, rouille, .8);
  s.ellipsoid(P(-8.8, -4, 11), [2.2, 2.2, 3.4], gant, .64);
  // milieu : un billot, la louche à long manche plantée dedans, le bonnet jeté dessus
  s.fill(...all, bois, (u, v, w) => { const d = Math.hypot(E(u, v) - .4, Q(u, v) - 1.6); return d < 4.2 && w < 9.4 ? (w > 8.6 ? .84 - (d % 1.6 < .5 ? .2 : 0) : .42 + Math.sin(Math.atan2(Q(u, v) - 1.6, E(u, v) - .4) * 7) * .1) : -1; });
  s.tube([P(-.4, 4.6, 7), P(-.8, 5.2, 27)], .95, fer, .62); s.fill(...all, fer, (u, v, w) => { const d = Math.hypot(E(u, v) - 1.4, Q(u, v) - 5.4, (w - 15) * 1.1); return d < 3.6 && w < 16.4 ? (d < 2.6 && w > 14.6 ? .1 : .6) : -1; });
  s.fill(...all, laine, (u, v, w) => { const d = Math.hypot(E(u, v) + .8, Q(u, v) - 5.2), h = w - 22.6; return h > 0 && h < 7 && d < (h < 1.6 ? 3.4 : 2.9 - Math.max(0, h - 3) * .4) ? (h < 1.6 ? .8 : .5 + Math.sin(Math.atan2(v, u) * 8) * .12) : -1; });
  s.fill(...all, gant, (u, v, w) => { const e = E(u, v) + .6, q = Q(u, v) - 5.4; return w > 17 && w < 23 && Math.hypot(e, q) < 2.6 - (w - 17) * .05 ? .5 : -1; });
  // devant : un sabot debout, l'autre couché au fond, un creuset de scories, le second gant sur un ringard
  for (const [e0, q0] of [[-1.8, 10.4], [2.6, -5.6]] as const) s.fill(...all, bois, (u, v, w) => { const e = E(u, v) - e0, q = Q(u, v) - q0, d = Math.hypot(e, q * .62); return d < 2.5 && w < (q > 0 ? 3.4 : 4.4) ? (d < 1.5 && w > 2.6 && q < .6 ? .06 : .74) : -1; });
  s.lathe(...(([a, b]) => [a, b] as const)(P(2.6, 9, 0)), 0, 6, w => 2.4 + w * .26, rouille, (_u, _v, w) => w > 5 ? .8 : .44); s.ellipsoid(P(2.6, 9, 5.6), [3, 3, 1.4], braise, .6);
  s.tube([P(6.6, 9.8, 0), P(6.4, 10, 15.4)], .9, fer, .7); s.ellipsoid(P(6.4, 10, 12.4), [2, 2, 2.6], gant, .7); s.tube([P(5, 8, 17), P(6.4, 9.6, 14.6)], 1.2, gant, .6);
  // une couverture roulée entre la potence et le billot : de face, elle fait un dos
  s.tube([P(-5.4, -2.6, 20), P(0, -2.2, 21.6), P(5.6, -2.6, 20)], 2.2, laine, .6);  s.paint((u, v, w, m, t) => m === laine && Q(u, v) < 0 && (E(u, v) + 20) % 3.4 < .8 ? [gant, t] : null);

  viser(s, {
    cast, allowed: (x, z) => z < .5 ? Math.abs(x) <= 15.4 : FONDEUR_FIGURE(x, z), wanted: FONDEUR_FIGURE, x0: -17, x1: 18, z1: 47, step: .012 / FK,
    ray: (x, z, t) => [L.x + (x + FF - L.x) * t, L.y + (-FONDEUR_WALL - L.y) * t, L.z + (z - L.z) * t],
  });
  return s.build();
}
