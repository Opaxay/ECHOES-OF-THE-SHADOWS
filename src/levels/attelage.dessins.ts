/** Petites choses du Grand Éteignoir : le levier et l'aiguille, ce que la masse écrase, une corde au sol. */
import type { DrawSprite, Frame, RGB, Vec2 } from '../core/types';
import { met, rampe, ton, vide } from './attelage.masse';

const FER = rampe('120c1c 282234 4a3e50 7c6a6c c0a48c'), CORDE = [[52, 34, 40], [122, 86, 66], [186, 140, 96]] as const, BOIS = rampe('1a1020 3a2430 64403c 966448 c89868'), OR: RGB = [250, 188, 104];
const segment = (s: ReturnType<typeof vide>, x0: number, y0: number, x1: number, y1: number, r: number, c: readonly RGB[], z: (y: number) => number, t = .55) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6) + 1; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + .4) met(s, x + a, y + b, ton(c, t - (a + b) * .12, Math.round(x + a), Math.round(y + b)), a * .4, .3 - b * .3, z(y + b)); } };

/** Le levier : la première image, penché vers la voie morte ; la dernière, basculé. Un contrepoids rond, une poignée usée. `PENTE` : son angle au repos, rad. */
const CRANS_LEVIER = 16, PENTE = .72;
export const LEVIER: readonly Frame[] = Array.from({ length: CRANS_LEVIER + 1 }, (_, k) => {
  const w = 72, h = 50, s = vide(w, h), a = PENTE * (2 * k / CRANS_LEVIER - 1), x = 36, y = 44, z = (v: number) => h - 1 - v; for (let i = -12; i <= 12; i++) for (let j = 0; j < 6; j++) met(s, x + i, h - 1 - j, ton(BOIS, .4 + (j === 5 ? .4 : 0) + ((i * 7) % 5) * .03, x + i, j), 0, j === 5 ? .9 : .1, j);
  for (let i = -5; i <= 5; i++) for (let j = 5; j < 12; j++) if (Math.abs(i) < 6 - (j - 5) * .4) met(s, x + i, h - 1 - j, ton(FER, .5 - i * .05, x + i, j), i / 6, .2, j);
  const bx = x + Math.sin(a) * 38, by = y - 6 - Math.cos(a) * 38; segment(s, x, y - 6, bx, by, 1, FER, z, .7); segment(s, x - Math.sin(a) * 4, y - 4, x - Math.sin(a) * 9 + 0, y - 6 + Math.cos(a) * 3, 3, FER, z, .5); segment(s, bx, by, bx + Math.sin(a) * 5, by - Math.cos(a) * 5, 2, BOIS, z, .9);
  return { surface: s, ax: x, ay: h - 1 };
});
/** Où sont ses mains sur le bois, image par image du geste (tools/chars, `roue_tourne`, la 13e à la 20e) : la gauche le pousse jusqu'à la verticale, la droite le reprend et l'accompagne. Une main tient la lampe : la gauche seule, et le contrepoids finit. */
const MAINS = [-.72, -.59, -.48, -.37, -.25, .45, .62, .72];
export const GESTE = { prise: 13, fin: 20 };
/** Où en est le levier (0..1) quand le geste en est à l'image `i`. */
export const levierA = (i: number) => { const u = Math.max(0, Math.min(MAINS.length - 1, i - GESTE.prise)), n = Math.min(MAINS.length - 2, Math.floor(u)); return (MAINS[n]! + (MAINS[n + 1]! - MAINS[n]!) * (u - n)) / (2 * PENTE) + .5; };
/** Les lames de l'aiguille, à plat : de la première, vers la voie morte, à la dernière, tout droit. `ax, ay` : la pointe, sur le rail sud. */
export const LAMES: readonly Frame[] = [0, .2, .42, .64, .84, 1].map(droit => { const w = 56, h = 34, s = vide(w, h); for (const [oy, pas] of [[4, 0], [22, 1]] as const) for (let x = 0; x < 52; x++) { const y = oy + x * x * .0036 * (1 - droit); for (let k = 0; k < 3; k++) met(s, x, y + k, k === 0 ? OR : ton(FER, .8 - k * .3, x, k), 0, k ? .3 : 1, 3 - k, k ? 0 : .12); void pas; } return { surface: s, ax: 0, ay: 22 }; });

/** Le jour qui passe par la tranchée : tout ce que les talus n'arrêtent pas, plein au fond, tramé en montant. `haut(u)` : la ligne du sol, à `u` px du milieu ; ancre au fond. */
export function jour(haut: (u: number) => number, l: number, fond: number): Frame {
  const H = 74, w = l * 2 + 1, s = vide(w, H); for (let i = 0; i < w; i++) for (let j = 0; j < H; j++) { const u = i - l, y = fond - (H - 1 - j); if (y >= haut(u)) continue; const z = H - 1 - j, k = 1.16 - Math.hypot(u / (l + 5), Math.max(0, z - 12) / 46) ** 1.3 * 1.1 + (z < 24 ? 1 : 0), tr = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][j & 3]![i & 3]! / 16; if (k > tr + .02) met(s, i, j, [255, 236, 160], 0, .2, z, .95); }
  return { surface: s, ax: l, ay: H - 1 };
}

const dessin = (l: readonly string[], T: Record<string, readonly number[]>, plat = false): Frame => { const w = l[0]!.length, h = l.length, s = vide(w, h); l.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = T[r[x]!]; if (c) met(s, x, y, c, 0, plat ? .9 : .2, plat ? 2 : h - y, c[3] ?? 0); } }); return { surface: s, ax: w >> 1, ay: h - 1 }; };
const B = { b: [40, 24, 36], m: [92, 56, 52], M: [140, 92, 66], o: [255, 190, 100, .5] };
/** Ce que quelqu'un avait posé là, et ce qu'il en reste. */
export const ECRASES: readonly { x: number; cran: number; debout: Frame; plat: Frame }[] = [
  { x: 452, cran: 1, debout: dessin(['oooooooo....', 'mbbbbbbm....', 'mbmmmmbm....', 'mb....bm....', 'mbbbbbbm....', 'mbmmmmbm....', 'mb....bm....', 'mb....bm....', 'oooooooooooo', 'mMMMMMMMMMMb', 'mbbbbbbbbbbb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb....bm..mb', 'mb........mb', 'mb........mb'], B), plat: dessin(['..o.....oo......o...', 'mMMb.mMMMMMb..mMb.mb', '.bmMMMb.bmMMMMb.bMMb', 'bb..bbbb....bbbbb...'], B, true) },
];
/** Une corde au sol, en petits bouts : chacun se range à sa place, on marche dessus. */
export function corde(l: readonly Vec2[]): DrawSprite[] {
  const pts: Vec2[] = []; for (let i = 1; i < l.length; i++) { const a = l[i - 1]!, b = l[i]!, n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.5); for (let k = 0; k < n; k++) pts.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); }
  const out: DrawSprite[] = [], N = 14; for (let i = 0; i < pts.length; i += N) { const q = pts.slice(i, i + N + 2), x0 = Math.min(...q.map(p => p.x)) - 2, y0 = Math.min(...q.map(p => p.y)) - 2, s = vide(Math.ceil(Math.max(...q.map(p => p.x)) - x0) + 4, Math.ceil(Math.max(...q.map(p => p.y)) - y0) + 5); for (const p of q) for (const e of [0, 1]) met(s, p.x - x0 + 1 + e, p.y - y0 + 2, [34, 20, 34], 0, .9, 0); q.forEach((p, k) => { const c = CORDE[(i + k) % 5 < 2 ? 1 : 2]!; met(s, p.x - x0 + 1, p.y - y0, CORDE[0]!, .4, .7, 1); met(s, p.x - x0, p.y - y0 + 1, CORDE[0]!, 0, .7, 1); met(s, p.x - x0, p.y - y0, c, -.2, .9, 2); }); out.push({ frame: { surface: s, ax: 0, ay: 0 }, x: x0, y: y0 }); }
  return out;
}
