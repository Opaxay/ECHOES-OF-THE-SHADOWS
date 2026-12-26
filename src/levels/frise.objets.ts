/**
 * CE QU'IL TIENT, de dos : l'objet du joueur relevé px par px, dans la même encre que lui, au bout de son bras (`Puppet.tenu`).
 * On ne voit jamais l'objet surgir ni sauter : il entre avec lui, il tourne d'un angle à l'autre, et un autre objet ne vient qu'une fois le bras ramené.
 */
import { MODELS } from '../art/models/index';
import { silhouette } from '../art/voxsprite';
import type { Flip, ItemId, Puppet, Tenu } from '../core/types';
import type { Script, World } from './api';
import { doux, pendant } from './frise.scene';

/** Une pose de l'objet, et combien de temps on l'a gardée, s. */
export interface Pose { objet: ItemId; flip: Flip; yaw: number; t: number }
/** Par où ça se prend : une anse ou un col, et ça pend ; une tige, à pleine main ; le reste, par le bord. */
const ANSE = new Set<ItemId>(['seau', 'cage', 'manteau', 'grand_manteau', 'habit', 'drap']), TIGE = new Set<ItemId>(['chandelier', 'branche', 'bois_cerf', 'cerfvolant']);
/** la main : px devant lui ; le bas de l'objet quand rien ne s'y oppose, et les hauteurs où va le bras, px au-dessus du sol */
const MAIN = { loin: 19, pres: 13, bas: 17, z: [29, 50] } as const;
/** secondes : d'un seizième de tour à l'autre, et pour ramener le bras avant de changer d'objet */
const CRAN = .2, RANGE = .16;

/** Un fil trop fin pour un pixel laissait la queue du cerf-volant toute seule : ce qui tient ensemble se touche. */
function relier(b: Uint8Array, w: number) {
  const vu = new Uint8Array(b.length), morceaux: number[][] = [];
  for (let n = 0; n < b.length; n++) { if (!b[n] || vu[n]) continue; const l = [n]; vu[n] = 1; for (const m of l) for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const q = m + d; if (b[q] && !vu[q] && Math.abs(q % w - m % w) < 2) { vu[q] = 1; l.push(q); } } morceaux.push(l); }
  const [corps, ...reste] = morceaux.sort((a, c) => c.length - a.length), xy = (n: number) => [n % w, Math.floor(n / w)] as const;
  for (const l of reste) {
    let m = 1e9, a = 0, c = 0; for (const p of corps!) for (const q of l) { const [x, y] = xy(p), [u, v] = xy(q), d = Math.hypot(x - u, y - v); if (d < m) { m = d; a = p; c = q; } }
    const [x, y] = xy(a), [u, v] = xy(c), n = Math.max(Math.abs(u - x), Math.abs(v - y)); for (let i = 1; i < n; i++) b[Math.round(y + (v - y) * i / n) * w + Math.round(x + (u - x) * i / n)] = 1; corps!.push(...l);
  }
}
function releve({ objet, flip }: Pose, yaw: number): Tenu {
  const { w, h, data } = silhouette(MODELS[objet]!, yaw, flip), bits = new Uint8Array(w * h); for (let n = 0; n < w * h; n++) if (data[((h - 1 - Math.floor(n / w)) * w + n % w) * 4 + 3]) bits[n] = 1; relier(bits, w);
  const lignes = Array.from({ length: h }, (_, r) => { const l = bits.subarray(r * w, r * w + w); return [l.indexOf(1), l.lastIndexOf(1)] as const; });
  const pend = !flip && ANSE.has(objet), tige = !flip && TIGE.has(objet), v = pend ? h - 2 : Math.round((h - 1) * (tige ? .3 : .45)), [a, b] = lignes[v]!;
  return { w, h, bits, u: pend || tige ? Math.round((a + b) / 2) : a + 2, v, x: pend || tige ? MAIN.loin : MAIN.pres, z: Math.max(MAIN.z[0], Math.min(MAIN.z[1], MAIN.bas + v)), pend };
}
/** les angles par où l'on passe de l'un à l'autre, au plus court */
const angles = (a: number, b: number) => { const d = (b - a + 24) % 16 - 8, n = Math.max(1, Math.min(8, Math.abs(d) * 4)); return Array.from({ length: n }, (_, i) => a + d * (i + 1) / n); };
const pareil = (a: Pose, b: Pose) => a.objet === b.objet && a.flip === b.flip;

/** Il l'a déjà en main ; les autres images se préparent une par une pendant qu'il arrive : les tailler toutes à la fois se verrait. */
export function prendre(w: World, n: Puppet, poses: readonly Pose[]) {
  n.tenu = poses[0] && releve(poses[0], poses[0].yaw);
  w.run((function* (): Script { for (const [k, p] of poses.entries()) { const a = poses[k - 1]; for (const y of a && pareil(a, p) ? angles(a.yaw, p.yaw) : [p.yaw]) { silhouette(MODELS[p.objet]!, y, p.flip); yield 0; } } })());
}
/** De la pose `a` à la pose `b` : il le tourne dans sa main ; ou il ramène le bras et le ressort avec autre chose. */
export function* passer(n: Puppet, a: Pose, b: Pose): Script {
  if (pareil(a, b)) { const l = angles(a.yaw, b.yaw), { x, z } = n.tenu!; for (const y of l) { n.tenu = { ...releve(b, y), x, z }; yield Math.max(CRAN / 4, CRAN / l.length); } return; }
  const o = n.tenu!, { x, z } = o, c = releve(b, b.yaw), but = { x: c.x, z: c.z }; yield* pendant(RANGE, k => { o.x = x - 11 * doux(0, 1, k); o.z = z - 9 * doux(0, 1, k); }); n.tenu = c; yield* pendant(RANGE, k => { c.x = but.x - 11 * (1 - doux(0, 1, k)); c.z = but.z - 9 * (1 - doux(0, 1, k)); });
}
