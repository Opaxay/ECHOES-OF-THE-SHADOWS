/**
 * CE QUI TOMBE. Le petit manteau quand il n'y a plus personne dedans, et la cruche qui roule : des images de passage, jamais des objets à prendre.
 */
import type { PropId, VoxelModel } from '../../core/types';
import { voxelBounds } from './pose';
import { noise3, Sculpt } from './sculpt';

const mel = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

/** Le manteau à mi-chute : `k` 0 = il tient debout tout seul, 1 = un tas de laine autour de deux bottines. Mêmes matières que `manteau` (items.ts). */
function vide(id: PropId, k: number): VoxelModel {
  const s = new Sculpt(id, 11);
  const laine = s.material('3a2034 6c3c3c a86a38 dc9c3c f8c858 fff0a0', { grain: .16, wear: .22, dirt: .4 }), col = s.material('1c1230 38203e 5c3448 885458 b88a74', { grain: .2 });
  const bois = s.material('1e1220 3a2030 60343a 8a5040 b87850 e0a870', { grain: .3 }), cuir = s.material('120c20 2c1a30 4e2c3a 7c4a48 b07c64', { grain: .2, wear: .5 });
  // le bas touche terre d'abord, puis tout ce qui était au-dessus vient se plier dessus
  const T = mel(20, 5, k), B = mel(4, 0, k * 1.5), bas = mel(6.4, 9, k), haut = mel(4.6, 5, k), fond = mel(1.9, 4.8, k), dos = mel(1.6, 3.4, k), bras = k ** 1.4;
  for (const x of [-1, 1]) {
    // une manche s'étale, l'autre revient devant : un tas n'est pas symétrique
    const loin = x < 0 ? 11 : 8, pres = x < 0 ? 1.6 : 5.2;
    s.tube([[x * (haut - 1.2), 0, T - 3.4], [x * mel(6.2, 8.6, bras), mel(.2, pres * .5, bras), mel(13, 2.8, bras)], [x * mel(8.6, loin, bras), mel(.6, pres, bras), mel(8.6, 1.5, bras)]], 1.75, laine, .5, mel(1.6, 1.3, k));
    s.paint((u, v, w, m) => m === laine && Math.sign(u) === x && (x < 0 || k < .6 ? Math.abs(u) > mel(7.4, 9.8, x < 0 ? bras : 0) : v > 4.4 && u > 5) ? [col, .5] : null);
    s.fill([-5, -2, 0], [5, 6, 4], cuir, (u, v, w) => { const d = Math.abs(u - x * 2.6); return d < 1.6 && (w > 2 ? v > -1.6 && v < 1.4 : v > -1.6 && v < 3.4 - (w > 1 ? 1 : 0) + k * 1.8) ? (w < 1 ? .2 : .55) : -1; });
  }
  s.fill([-10, -6, B], [10, 6, T - 1], laine, (u, v, w) => {
    const r = Math.max(0, (w - B) / (T - 1 - B)), pli = Math.sin(w * 1.9 + Math.sin(u * .7) * 1.1 + v * .3) * k, h = mel(bas, haut, r ** .8) + pli * .5, d = mel(fond, dos, r) + pli * .3;
    if ((Math.abs(u) / h) ** 2.4 + (Math.abs(v) / (d + .25)) ** 2 > 1) return -1;
    return .62 + pli * .2 + Math.sin(u * 1.55 + (w - 12) * .06 * u) * mel(.12, .05, k) - (w < 2 ? .1 : 0);
  });
  // le col garde sa forme plus longtemps que le reste, et bascule vers nous : il est vide
  const cv = mel(0, 2.4, k), pente = mel(0, .8, k);
  s.fill([-4, -4, T - 4], [4, 6, T + 1], col, (u, v, w) => { const y = v - cv, z = w + y * pente, d = Math.max(Math.abs(u) / 3.6, Math.abs(y) / 3.1, (Math.abs(u) + Math.abs(y)) / 5.9); return z > T - 3 && z < T && d <= 1 && (d > .6 || z < T - 1) ? (z > T - 1 ? .75 : .55) : -1; });
  s.paint((u, v, w, m) => m === col && w + (v - cv) * pente > T - 3 && Math.abs(u) < 2.2 && Math.abs(v - cv) < 1.9 ? [col, -.6] : null);
  s.tube([[0, 0, T - 7], [mel(0, 2.6, k), mel(0, -1.6, k), T + mel(0, 1.8, k)]], .7, bois, .7);
  s.paint((u, v, w, m) => {
    if (m !== laine) return null; const d = mel(fond, dos, (w - B) / (T - 1 - B));
    if (v > d - 1.2 && Math.abs(u - .5) < .6) return (w | 0) % 3 === 0 ? [bois, .95] : [laine, .22];
    return w < B + 2 && noise3(u * .5, v * .5, w * .4, 4) > .56 ? [cuir, .6] : null;
  });
  return s.build();
}

/** Le même objet, tourné dans sa propre grille autour d'un axe qui passe par son milieu : `axe` 2 = il roule, 1 = il penche. */
function tourne(m: VoxelModel, id: PropId, axe: 1 | 2, angle: number): VoxelModel {
  const N = 32, C = N / 2, b = voxelBounds(m), mid = (b.w0 + b.w1) / 2, c = Math.cos(angle), n = Math.sin(angle), voxels = new Uint8Array(N ** 3); let bas = N;
  const lire = (u: number, v: number, w: number) => { const i = Math.floor(u + C), j = Math.floor(v + C), k = Math.floor(w); return i < 0 || j < 0 || k < 0 || i >= N || j >= N || k >= N ? 0 : m.voxels[i + N * (j + N * k)]!; };
  for (let k = 0, q = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
    const u = i - C + .5, v = j - C + .5, w = k + .5 - mid, x = axe === 2 ? lire(u * c + v * n, v * c - u * n, w + mid) : lire(u * c - w * n, v, w * c + u * n + mid); if (x) { voxels[q] = x; bas = Math.min(bas, k); }
  }
  if (axe === 1 && bas) voxels.copyWithin(0, bas * N * N);
  return { ...m, id, voxels };
}

/** Six images, de la première épaule qui lâche au tas de laine. */
export const manteauQuiTombe = () => Object.fromEntries(([.14, .34, .56, .78, .92, 1] as const).map((k, i) => { const id = `manteau_${i + 1}` as PropId; return [id, vide(id, k)]; })) as Record<`manteau_${1 | 2 | 3 | 4 | 5 | 6}`, VoxelModel>;
/** Couchée, elle roule par huitièmes de tour ; `pot_penche` : entre debout et couchée. */
export const potQuiRoule = (pot: VoxelModel) => ({ pot_penche: tourne(pot, 'pot_penche', 1, Math.PI / 4), ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(n => { const id = `pot_${n}` as PropId; return [id, tourne(pot, id, 2, n * Math.PI / 4)]; })) }) as Record<'pot_penche' | `pot_${1 | 2 | 3 | 4 | 5 | 6 | 7}`, VoxelModel>;
