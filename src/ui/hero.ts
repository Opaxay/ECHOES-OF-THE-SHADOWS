/** PETITES FIGURES des menus : le héros à la lanterne (il sert de curseur), le corbeau, un veilleur au loin. */
import { Buf, hex, type Color } from './gfx';

const HERO = [
  '......kk........',
  '.....k43k.......',
  '....k4332k......',
  '...k433222k.....',
  '...k43kkkk1.....',
  '..k433kffffk....',
  '..k432kfffff....',
  '..k4322kfffk....',
  '..k43322kkk.....',
  '.rRRRRRRRRk.....',
  'rRr.rRRRRr......',
  'r..k3rrrr2k.....',
  '..k33222223k....',
  '..k332222233kkb.',
  '..k3322222233hb.',
  '..k332222221kkb.',
  '.k3322222211.gGg',
  '.k3322222211.GLG',
  '.k3322222211.GLG',
  '.k3322221111.gGg',
  '.k33222211111kk.',
  'k332222211111k..',
  'k332222211111k..',
  'k332222111111k..',
  'k332212111011k..',
  'k32.221.110.1k..',
  '.k..k.k..k..k...',
];
const KEY: Record<string, Color> = {
  k: hex('101430'), 0: hex('101430'), 1: hex('1e2a5c'), 2: hex('33479a'), 3: hex('5f7cc8'), 4: hex('a8b8e0'), f: hex('0d0b1e'),
  r: hex('a02438'), R: hex('e04440'), h: hex('c8bc88'), b: hex('5c6a68'), g: hex('8c9484'), G: hex('ffb45a'), L: hex('fff4d0'),
};
export const HERO_W = 16, HERO_H = HERO.length;
/** centre de la flamme, relatif au coin haut gauche du dessin */
export const FLAME = { x: 14, y: 17 };
/** (x, y) = pieds. La cape flotte et la lanterne balance ; `walk` 0..1 amplifie le mouvement. */
export function drawHero(b: Buf, x: number, y: number, time: number, walk = 0, o: { lit?: boolean; k?: number } = {}) {
  const bob = walk > .3 && Math.sin(time * 11) > 0 ? 1 : 0, x0 = Math.round(x) - 7, y0 = Math.round(y) - HERO_H + 1 - bob, swing = Math.round(Math.sin(time * 1.7) * .9);
  HERO.forEach((row, j) => {
    // le bas de l'étoffe suit avec retard, l'écharpe claque plus vite
    const cloth = j > 17 ? Math.round(Math.sin(time * (2.1 + walk * 6) - j * .55) * (j - 17) / 9 * (1 + walk)) : 0;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!; if (ch === '.') continue; let c = KEY[ch]!, X = x0 + i, Y = y0 + j;
      if (i >= 13 && j >= 13) { X += j > 15 ? swing : 0; if (o.lit === false && 'GL'.includes(ch)) c = KEY['1']!; }
      else if (j > 17) { X += cloth; if (bob && j === HERO_H - 1) Y++; }
      else if (i < 3 && j >= 9 && j <= 11) Y += Math.round(Math.sin(time * 5 - i) * .8);
      b.blend(X, Y, c, o.k ?? 1);
    }
  });
}

const CROW: Record<string, string[]> = {
  repos: ['...##...', '..#w###.', 'oo####..', '..#####.', '..######', '...#####', '....####', '....#.##', '....#...'],
  tourne: ['...##...', '.##w##..', '.#####..', '..####..', '..######', '...#####', '....####', '....#.##', '....#...'],
  vol1: ['#......##...', '##....####..', '.###.####...', '..########..', 'oo#######...', '...##..####.', '.........##.'],
  vol2: ['............', '............', '...######...', '..##########', 'oo#########.', '..####..####', '...##....##.'],
  vol3: ['............', '............', '....#####...', '..########..', 'oo########..', '..#########.', '..###.....##', '.###........', '.#..........'],
};
/** Silhouette du corbeau ; `carry` lui met quelque chose dans le bec. */
export function drawCrow(b: Buf, x: number, y: number, pose: 'repos' | 'tourne' | 'vol', time: number, flip = false, carry = false) {
  const rows = CROW[pose === 'vol' ? ['vol1', 'vol2', 'vol3', 'vol2'][Math.floor(time * 9) % 4]! : pose]!, key = { '#': hex('0d0b1e'), w: hex('f0a659'), o: hex('35244f') };
  x = Math.round(x); y = Math.round(y); b.art(rows, x, y, key, flip);
  if (carry) { const beak = pose === 'vol' ? 4 : 2, X = flip ? x + rows[0]!.length : x - 2; for (const [i, j] of [[0, 1], [1, 1], [0, 2], [1, 2], [2, 2], [1, 3]]) b.set(X + i!, y + beak + j! - 1, key['#']); }
}

const WATCHER = [['...##...', '..####..', '..####..', '.######.', '.######.', '########', '..####..', '.######.', '########', '########', '########', '.######.', '.######.', '.######.', '.######.', '.######.', '#######.', '#######.', '.##..##.', '.##...#.'],
  ['...##...', '..####..', '..####..', '.######.', '.######.', '########', '..####..', '.######.', '########', '########', '########', '.######.', '.######.', '.######.', '.######.', '.######.', '.######.', '.#######', '..####..', '..#.##..']];
/** Un veilleur tout au bout de la plaine, qui marche vers la lumière et n'arrive jamais. */
export function drawFarWatcher(b: Buf, x: number, y: number, time: number, c: Color) { b.art(WATCHER[Math.floor(time * .9) & 1]!, Math.round(x), Math.round(y) - 19, { '#': c }); }
