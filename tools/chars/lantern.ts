/** LA LANTERNE, dessinée à la main : trop petite pour survivre à une réduction de 3D. */
import type { Frame } from '../../src/core/types';
import { hex } from '../paint/kit';
import type { Stamp } from './pixel';
import { shoot } from './pixel';
import { Mesh } from './mesh';
import { V } from './math';

// k contour, b/B/H bronze, a ambre, y jaune, w coeur ; quatre flammes différentes
const TOP = ['...n...', '..n.n..', '..kBk..', '.kbHBk.', 'kbBHBbk'], FOOT = ['kbBHBbk', '.kkkkk.'];
const GLASS = [
  ['kaayaak', 'kaywyak', 'kaywyak', 'kayyyak'],
  ['kayaaak', 'kayyaak', 'kaywyak', 'kayyyak'],
  ['kaaaaak', 'kaayyak', 'kaywyak', 'kaywyak'],
  ['kaaayak', 'kaayyak', 'kaywyak', 'kayyyak'],
];
const COLD = ['kvvvvgk', 'kvvvvvk', 'kvvsvvk', 'kvvsvvk'];
const KEY: Stamp['key'] = {
  n: { c: hex('5c4438'), nz: .5 }, k: { c: hex('1c141c') }, b: { c: hex('5a3a30'), nx: -.3 }, B: { c: hex('94683c') }, H: { c: hex('d8a858'), nz: .5 },
  a: { c: hex('ff8a34'), emit: .85 }, y: { c: hex('ffc458'), emit: 1 }, w: { c: hex('fff2c8'), emit: 1 },
  v: { c: hex('1c2838') }, g: { c: hex('6c8494'), nx: .4 }, s: { c: hex('3a2c30') },
};
/** distance anneau -> flamme */
export const DROP = 6.5;
/** ring = position 3D de l'anneau ; lean = décalage horizontal du pied en px (balancement). */
export function lanternStamp(ring: V, o: { lit: boolean; flick: number; lean?: number; bias?: number; fallen?: boolean }): Stamp {
  const rows = [...TOP, ...(o.lit ? GLASS[o.flick & 3]! : COLD), ...FOOT], n = rows.length, L = o.lean ?? 0;
  // couchée sur le flanc : `ring` désigne alors le point du sol sous elle
  if (o.fallen) return { rows: Array.from({ length: 7 }, (_, j) => rows.map(r => r[j]!).join('')), key: KEY, at: ring, ax: 5, ay: 6, bias: o.bias ?? 1.5 };
  // le balancement décale les rangées par pixels entiers : pas de rotation, le trait reste net
  const sh = rows.map((_, j) => Math.round(L * j / (n - 1))), m = Math.min(0, ...sh);
  return { rows: rows.map((r, j) => '.'.repeat(sh[j]! - m) + r), key: KEY, at: ring, ax: 3 - m, ay: 0, bias: o.bias ?? 1.5 };
}
/** hauteur de la flamme quand la lanterne est posée */
export const LIT_Z = 10 - DROP + .5;
const stand = (lit: boolean, flick: number): Frame => shoot(new Mesh(), { w: 15, h: 18, ax: 7, ay: 15, stamps: [lanternStamp([0, 0, 10], { lit, flick })] });
export const lanternClips = () => ({ lantern_lit: [0, 1, 2, 3].map(i => stand(true, i)), lantern_out: [stand(false, 0)] });
