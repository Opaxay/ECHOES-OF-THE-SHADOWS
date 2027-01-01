/**
 * TOUCHES DESSINÉES : clavier (avec la vraie lettre du joueur), souris, boutons de manette.
 * Des jetons d'os et d'encre, cernés de noir : lisibles sur la pierre comme dans la lumière.
 */
import type { Action } from '../core/types';
import type { GameInput, PadKind } from '../input/input';
import { family, FIXED } from '../input/bindings';
import { estOutil, RAPIDES } from '../input/outils';
import { Buf, hex, type Color } from './gfx';
import { eachPixel, TEXT, textWidth } from './font';

const EDGE = hex('0d0b1e'), BONE = hex('e6d6b8'), LIGHT = hex('fffaf0'), LIP = hex('978a98'), DEEP = hex('6f6882'), INKED = hex('2a1c34'), NIGHT = hex('1c1636'), HOT = hex('e04440');
export const ICON_H = 14;

/** Signes gravés sur les touches sans lettre. */
const SIGN: Record<string, string[]> = {
  // flèche CREUSE, comme sur un vrai clavier : pleine, on la prendrait pour la flèche haut
  Shift: ['....#....', '...#.#...', '..#...#..', '.#.....#.', '###...###', '..#...#..', '..#...#..', '..#...#..', '..#####..'],
  Enter: ['.......##', '.......##', '..#....##', '.##....##', '#########', '#########', '.##......', '..#......', '.........'],
  Backspace: ['.........', '...#.....', '..##.....', '.########', '#########', '.########', '..##.....', '...#.....', '.........'],
  Space: ['...............', '...............', '...............', '...............', '##...........##', '##...........##', '###############', '###############', '...............'],
  ArrowUp: ['.......', '...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..', '.......'],
  ArrowDown: ['.......', '..###..', '..###..', '..###..', '#######', '.#####.', '..###..', '...#...', '.......'],
  ArrowLeft: ['.......', '...#...', '..##...', '.######', '#######', '.######', '..##...', '...#...', '.......'],
  ArrowRight: ['.......', '...#...', '...##..', '######.', '#######', '######.', '...##..', '...#...', '.......'],
};
const NAMES: Record<string, string> = { ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Escape: 'Esc', CapsLock: 'Caps', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', /* son nom, pas la double flèche des vrais claviers : on la lisait « passer » */ Tab: 'Tab' };

const PS: Record<string, { rows: string[]; c: Color }> = {
  Pad0: { rows: ['##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'], c: hex('7aa0f0') },
  Pad1: { rows: ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'], c: hex('ff7060') },
  Pad2: { rows: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'], c: hex('e890c8') },
  Pad3: { rows: ['...#...', '..#.#..', '..#.#..', '.#...#.', '.#...#.', '#.....#', '#######'], c: hex('7ae0c0') },
};
const FACE: Record<PadKind, Record<string, [string, Color]>> = {
  xbox: { Pad0: ['A', hex('b8d060')], Pad1: ['B', hex('ff7060')], Pad2: ['X', hex('7aa0f0')], Pad3: ['Y', hex('ffc860')] }, ps: {},
  switch: { Pad0: ['B', BONE], Pad1: ['A', BONE], Pad2: ['Y', BONE], Pad3: ['X', BONE] },
};
const SHOULDER: Record<PadKind, Record<string, string>> = {
  xbox: { Pad4: 'LB', Pad5: 'RB', Pad6: 'LT', Pad7: 'RT' }, ps: { Pad4: 'L1', Pad5: 'R1', Pad6: 'L2', Pad7: 'R2' }, switch: { Pad4: 'L', Pad5: 'R', Pad6: 'ZL', Pad7: 'ZR' },
};

function word(b: Buf, s: string, x: number, y: number, c: Color) { eachPixel(TEXT, s, x, y, (X, Y) => b.set(X, Y, c)); }

function keycap(b: Buf, x: number, y: number, w: number, down: boolean) {
  const h = ICON_H - 1, d = down ? 2 : 0; // la touche s'enfonce dans son socle
  for (let j = 0; j < h + 1; j++) for (let i = 0; i < w; i++) {
    const corner = (i === 0 || i === w - 1) && (j <= d || j === h); if (corner || j < d) continue;
    const edge = i === 0 || i === w - 1 || j === d || j === h, lip = j > h - 3 + d;
    b.set(x + i, y + j, edge ? EDGE : lip ? (j === h - 1 ? DEEP : LIP) : j === d + 1 ? LIGHT : BONE);
  }
}

const MOUSE = ['..#######..', '.#...#...#.', '#....#....#', '#....#....#', '#....#....#', '#....#....#', '###########', '#.........#', '#.........#', '#.........#', '#.........#', '#.........#', '.#.......#.', '..#######..'];
function mouse(b: Buf, x: number, y: number, code: string, down: boolean, t: number) {
  MOUSE.forEach((r, j) => { for (let i = 0; i < 11; i++) { const c = r[i]!; if (c === '#') b.set(x + i, y + j, EDGE); else if (i > 0 && i < 10 && j > 0 && (j < 12 || (i > 1 && i < 9))) b.set(x + i, y + j, j === 1 || i === 1 ? LIGHT : BONE); } });
  const press = (x0: number, x1: number) => { for (let j = 1; j < 6; j++) for (let i = x0; i <= x1; i++) if (b.get(x + i, y + j) !== EDGE && MOUSE[j]![i] === '.' && !(j === 1 && (i === 1 || i === 9) && MOUSE[j]![i] === '#')) b.set(x + i, y + j, down ? hex('a02438') : HOT); };
  if (code === 'Mouse0') press(1, 4); else if (code === 'Mouse2') press(6, 9);
  // molette
  const roll = code.startsWith('Wheel') ? Math.floor(t * 7) % 3 : 0, wheel = code === 'Mouse1' || code.startsWith('Wheel');
  for (let j = 2; j < 6; j++) for (let i = 4; i < 7; i++) b.set(x + i, y + j, i === 5 ? (wheel ? (roll === (code === 'WheelUp' || code === 'Wheel' && Math.floor(t * 2) % 2 === 0 ? 5 - j : j - 2) ? LIGHT : down && code === 'Mouse1' ? hex('a02438') : HOT) : DEEP) : EDGE);
  // dans les deux sens : une flèche en haut, une en bas, chacune à son tour
  if (code === 'Wheel') { const k = Math.floor(t * 2) % 2; for (let n = 0; n < 3; n++) for (let i = -n; i <= n; i++) { b.set(x + 15 + i, y + 2 + n - (k ? 0 : 1), BONE); b.set(x + 15 + i, y + 11 - n + (k ? 1 : 0), BONE); } }
  else if (code.startsWith('Wheel')) { const up = code === 'WheelUp', k = Math.floor(t * 3) % 2; for (let n = 0; n < 3; n++) for (let i = -n; i <= n; i++) { const Y = up ? y + 2 + n - k : y + 11 - n + k; b.set(x + 15 + i, Y, BONE); } for (let j = 0; j < 5; j++) b.set(x + 15, up ? y + 5 + j - k : y + 8 - j + k, BONE); }
  if (/Mouse[3-9]/.test(code)) { b.rect(x, y + 6, 2, 4, HOT); }
}

/** jeton rond de 15 px */
const DISC = [4, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 4];
function disc(b: Buf, x: number, y: number, down: boolean) {
  for (let j = 0; j < 15; j++) for (let i = DISC[j]!; i < 15 - DISC[j]!; i++) {
    const e = i === DISC[j] || i === 14 - DISC[j]! || (j > 0 && i < DISC[j - 1]!) || (j > 0 && i > 14 - DISC[j - 1]!) || (j < 14 && (i < DISC[j + 1]! || i > 14 - DISC[j + 1]!)) || j === 0 || j === 14;
    b.set(x + i, y + j, e ? EDGE : (j <= 2 || (j === 3 && (i < 4 || i > 10))) && !down ? hex('5a4a70') : hex('2a2740'));
  }
}
const ARROW: Record<string, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function chevron(b: Buf, x: number, y: number, dir: string, c: Color) { const [dx, dy] = ARROW[dir]!; for (let n = 0; n < 3; n++) for (let i = -n; i <= n; i++) b.set(x + (dx ? -dx * n : i), y + (dy ? -dy * n : i), c); }
function stick(b: Buf, x: number, y: number, side: 'L' | 'R', t: number, click: boolean, arrow: boolean) {
  disc(b, x + 5, y, false); const a = t * 2.2, ox = click ? 0 : Math.round(Math.cos(a) * 1.6), oy = click ? (Math.floor(t * 1.4) % 2) : Math.round(Math.sin(a) * 1.6);
  for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) { const d = Math.hypot(i - 5, j - 5); if (d < 5.6) b.set(x + 7 + i + ox, y + 2 + j + oy, d > 4.6 ? EDGE : j < 2 ? LIGHT : BONE); }
  b.art(side === 'L' ? ['##..', '##..', '##..', '##..', '####'] : ['###.', '#.##', '###.', '#.#.', '#.##'], x + 11 + ox, y + 5 + oy, { '#': INKED });
  if (!click) for (const [d, X, Y] of [['left', x + 1, y + 7], ['right', x + 23, y + 7]] as const) chevron(b, X, Y, d, BONE);
  else if (arrow) for (let i = 0; i < 3; i++) for (let n = -i; n <= i; n++) b.set(x + 12 + n, y - 3 - i - oy, BONE);
}

/** `t` : temps, pour les icônes animées ; sans lui, l'icône est au repos et ne déborde pas de sa ligne. */
export interface IconOpts { down?: boolean; t?: number }
type Keys = Pick<GameInput, 'letter' | 'padKind'>;

/** Largeur occupée, pour centrer ou aligner. */
export function iconWidth(code: string, k: Keys, kind: PadKind = k.padKind): number {
  const f = family(code);
  if (f === 'mouse') return code.startsWith('Wheel') ? 19 : 11;
  if (f === 'pad') { const n = SHOULDER[kind][code]; return n ? Math.max(18, textWidth(TEXT, n) + 9) : code === 'PadL' || code === 'PadR' || code === 'Pad10' || code === 'Pad11' ? 25 : 15; }
  const base = code.replace(/(Left|Right)$/, ''); const s = SIGN[code] ?? SIGN[base]; if (s) return s[0]!.length + 6;
  return Math.max(14, textWidth(TEXT, label(code, k)) + 6);
}
/** Le nom écrit d'une touche ; null : elle n'a qu'un dessin (flèche, Maj, souris, manette). */
export const keyName = (code: string, k: Keys) => family(code) !== 'key' || SIGN[code] || SIGN[code.replace(/(Left|Right)$/, '')] ? null : label(code, k);
const label = (code: string, k: Keys) => k.letter(code) ?? NAMES[code] ?? code.replace(/^(Key|Numpad|Digit)/, '').slice(0, 5);

/** Dessine le code `code` avec son coin haut gauche en (x, y). Renvoie sa largeur. */
export function drawIcon(b: Buf, code: string, x: number, y: number, k: Keys, o: IconOpts = {}, kind: PadKind = k.padKind): number {
  const down = !!o.down, t = o.t ?? 0, w = iconWidth(code, k, kind);
  const f = family(code);
  if (f === 'mouse') { mouse(b, x, y, code, down, t); return w; }
  if (f === 'pad') {
    const sh = SHOULDER[kind][code];
    if (sh) {
      const trig = code === 'Pad6' || code === 'Pad7', left = code === 'Pad4' || code === 'Pad6', d = down ? 1 : 0;
      for (let j = d; j < 14; j++) for (let i = 0; i < w; i++) {
        // la gâchette a l'épaule ronde vers l'extérieur, la tranche est plate
        const io = left ? i : w - 1 - i, cut = trig ? Math.max(0, 4 - (j - d)) : Math.max(0, 2 - (j - d)), inn = Math.max(0, 1 - (j - d)), bot = Math.max(0, j - 12); if (io < cut + bot || w - 1 - io < inn + bot) continue;
        const e = j === d || j === 13 || io === cut + bot || (j < d + 6 && io < cut + 2) || w - 1 - io === inn; b.set(x + i, y + j, e ? EDGE : j > 11 - d ? LIP : j === d + 1 ? LIGHT : BONE);
      }
      word(b, sh, x + Math.floor((w - textWidth(TEXT, sh)) / 2) + (left ? 1 : 0), y + 2 + d, INKED); return w;
    }
    if (code === 'PadL' || code === 'Pad10') { stick(b, x, y, 'L', t, code === 'Pad10', o.t !== undefined); return w; }
    if (code === 'PadR' || code === 'Pad11') { stick(b, x, y, 'R', t, code === 'Pad11', o.t !== undefined); return w; }
    const dpad = ({ Pad12: 'up', Pad13: 'down', Pad14: 'left', Pad15: 'right' } as Record<string, string>)[code];
    if (dpad) {
      for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const a = i > 3 && i < 11, c = j > 3 && j < 11; if (!a && !c) continue; const e = (a && (j === 0 || j === 14)) || (c && (i === 0 || i === 14)) || (a && !c && (i === 4 || i === 10)) || (c && !a && (j === 4 || j === 10)) || ((i === 4 || i === 10) && (j === 4 || j === 10)); b.set(x + i, y + j, e ? EDGE : hex('5a4a70')); }
      const [dx, dy] = ARROW[dpad]!; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) b.set(x + 7 + dx * 4 + i, y + 7 + dy * 4 + j, down ? HOT : BONE); return w;
    }
    disc(b, x, y, down);
    const d = down ? 1 : 0;
    if (kind === 'ps' && PS[code]) { b.art(PS[code]!.rows, x + 4, y + 4 + d, { '#': PS[code]!.c }); return w; }
    const l = FACE[kind][code]; if (l) { word(b, l[0], x + Math.floor((15 - textWidth(TEXT, l[0])) / 2), y + 3 + d, l[1]); return w; }
    // Select / Start : deux fenêtres, trois lignes (ou - et + chez Nintendo)
    const start = code === 'Pad9', c = BONE;
    if (kind === 'switch') { b.rect(x + 4, y + 7, 7, 1, c); if (start) b.rect(x + 7, y + 4, 1, 7, c); }
    else if (start || kind === 'ps') { for (let j = 0; j < 3; j++) b.rect(x + 4, y + 4 + j * 3, 7, 1, c); if (!start) { b.rect(x + 4, y + 4, 7, 7, hex('2a2740')); for (let i = -1; i <= 1; i++) b.line(x + 7 + i * 2, y + 6, x + 7 + i * 3, y + 3, c); b.rect(x + 5, y + 8, 5, 3, c); } }
    else { for (const [X, Y] of [[4, 4], [6, 6]] as const) { b.rect(x + X, y + Y, 6, 5, c); b.rect(x + X + 1, y + Y + 1, 4, 3, NIGHT); } }
    return w;
  }
  keycap(b, x, y, w, down);
  const d = down ? 2 : 0, base = code.replace(/(Left|Right)$/, ''), s = SIGN[code] ?? SIGN[base];
  if (s) b.art(s, x + 3, y + 1 + d, { '#': INKED }); else { const l = label(code, k); word(b, l, x + Math.floor((w - textWidth(TEXT, l)) / 2), y + 2 + d, INKED); }
  return w;
}

/** Code à montrer pour une action, selon ce que le joueur tient en main. */
export function codeFor(action: Action, input: GameInput, dev: 'kbm' | 'pad' = input.device): string | null {
  if (action === 'rotR' && dev === 'kbm') return 'Wheel'; if (estOutil(action)) { const i = input.outils.indexOf(action); if (i < 0) return null; action = RAPIDES[i]!; }
  const l = [...input.bindings[action], ...(FIXED[action] ?? [])]; return (dev === 'pad' ? l.find(c => family(c) === 'pad') : l.find(c => family(c) === 'key') ?? l.find(c => family(c) === 'mouse')) ?? null;
}
