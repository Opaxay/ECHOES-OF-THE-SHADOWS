/**
 * L'INVITATION À SONNER : « Appuyez sur Espace ». Un seul geste continue, celui de la cloche : on nomme donc la vraie touche du joueur,
 * et on la dessine quand elle n'a pas de nom (flèches, souris, boutons de la manette qu'il tient).
 */
import type { GameInput } from '../input/input';
import { bayer, Buf, type Color, easeOut, INK, IVORY } from './gfx';
import { drawText, TEXT, textWidth } from './font';
import { codeFor, drawIcon, iconWidth, keyName } from './icons';
import type { Options } from './options';
import { tr } from './strings';

const H = 22, HAUT = 5, COUCHE = new Buf(260, H);

/** (x, y) : le haut des lettres, à gauche, au milieu ou à droite ; `k` 0..1 : elle vient en trame ; `vif` : sa force une fois là, pour qu'elle respire. */
export function dessineAppel(b: Buf, x: number, y: number, k: number, input: GameInput, o: Pick<Options, 'lang' | 'pad'>, { align = 'left', col = IVORY, vif = 1 }: { align?: 'left' | 'center' | 'right'; col?: Color; vif?: number } = {}) {
  if (k <= 0) return; const code = codeFor('bell', input) ?? codeFor('bell', input, input.device === 'pad' ? 'kbm' : 'pad'), kind = o.pad === 'auto' ? input.padKind : o.pad;
  if (!code) return; const nom = code === 'Space' ? tr(o.lang, 'space') : keyName(code, input), mots = tr(o.lang, 'ring').replace('{}', nom ?? '').trimEnd(), l = textWidth(TEXT, mots), w = l + (nom ? 0 : 5 + iconWidth(code, input, kind)), c = COUCHE; c.clear();
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) drawText(c, TEXT, mots, 2 + dx, HAUT + dy, INK); drawText(c, TEXT, mots, 2, HAUT, col);
  if (!nom) drawIcon(c, code, 2 + l + 5, HAUT - 3, input, {}, kind);
  const X = Math.round(x - (align === 'center' ? w / 2 : align === 'right' ? w : 0)) - 2, Y = y - HAUT, a = easeOut(k); for (let j = 0; j < H; j++) for (let i = 0; i < w + 6; i++) { const q = c.px[j * c.w + i]!; if (q && a > bayer(i, j) * .98) b.blend(X + i, Y + j, q, vif); }
}
