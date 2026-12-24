/**
 * LE TAS DU PUITS (voir docs/SPOILERS.md §1). De face, des rebuts. Pour une flamme posée en TAS_LAMP, avec un mur
 * TAS_WALL px au nord, son ombre est exactement TAS_FIGURE. Méthode : de vrais débris éparpillés en profondeur,
 * rognés par le cône d'ombre voulu, puis les manques comblés là où un débris existe déjà. De tout autre angle, tout se défait.
 */
import type { VoxelModel } from '../../core/types';
import { Sculpt, type P3 } from './sculpt';

/** Position de la flamme par rapport au centre du tas (yaw 0), et distance du mur. */
export const TAS_LAMP = { x: 24, y: 36, z: 10 }, TAS_WALL = 20;
const K = (TAS_LAMP.y + TAS_WALL) / TAS_LAMP.y;                      // agrandissement au centre du tas
const FOOT = TAS_LAMP.x - TAS_LAMP.x * K;                            // abscisse au mur de l'axe du tas

/** La silhouette voulue, en px au mur : x depuis l'axe, z depuis le sol. */
export function TAS_FIGURE(x: number, z: number): boolean {
  const seg = (ax: number, az: number, bx: number, bz: number, r: number) => { const dx = bx - ax, dz = bz - az, q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * q, z - az - dz * q) <= r; };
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

export function tas_puits(): VoxelModel {
  const s = new Sculpt('tas_puits', 71);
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
  const or = s.material('3c2430 805030 c89040 f4cc60 fff4b0', { grain: .1, wear: .4 });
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
  s.lathe(bu, bv, 8, 12, w => w > 11 ? .9 : 2.6 - (w - 8) * .4, or, .7);

  // 1. rogner tout ce qui sort du cône d'ombre
  const inside = (u: number, v: number, w: number) => {
    for (const a of [-.3, .3]) for (const b of [-.3, .3]) for (const c of [-.3, .3]) { const [x, z] = cast(u + a, v + b, w + c); if (z < .5 ? x < -9.6 || x > 9.2 : !TAS_FIGURE(x, z)) return false; }
    return true;
  };
  s.carve((u, v, w) => !inside(u, v, w));
  // 2. combler : là où la silhouette laisse passer la lumière, un débris voisin grossit d'un éclat, de proche en proche
  for (let pass = 0; pass < 6; pass++) for (let z = .4; z < 38; z += .7) for (let x = -11; x < 19; x += .7) if (TAS_FIGURE(x, z)) {
    let best: [number, number, number] | null = null, score = 0, hit = false;
    for (let t = K; t > .3 && !hit; t -= .012) {
      const u = L.x + (x + FOOT - L.x) * t / K, v = L.y + (-TAS_WALL - L.y) * t / K, w = L.z + (z - L.z) * t / K;
      const i = Math.floor(u + 16), j = Math.floor(v + 16), k = Math.floor(w); if (i < 0 || j < 0 || k < 0 || i > 31 || j > 31 || k > 31) continue;
      if (s.solid(i, j, k)) { hit = true; break; }
      if (!inside(i - 15.5, j - 15.5, k + .5)) continue;
      let near = 0; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (s.solid(i + a, j + b, k + c)) near += 1 / (Math.abs(a) + Math.abs(b) + Math.abs(c));
      if (near > score) { score = near; best = [i, j, k]; }
    }
    if (!hit && best) s.graft(...best);
  }
  return s.build();
}
