/** La touche qui passe une scène déjà vue, au coin de l'image, et la braise qui court dessous tant qu'on la tient. Quand elle se montre : src/input/passe.ts. */
import type { GameInput } from '../input/input';
import { AMBER, bayer, Buf, easeOut, hex, INK, IVORY } from './gfx';
import { drawIcon, iconWidth } from './icons';
import type { Options } from './options';

/** ce qu'il faut savoir d'une `Passe` pour la montrer */
export interface Jauge { readonly k: number; readonly a: number }
const COIN = { x: 462, y: 244 }, BORD = 3, COUCHE = new Buf(40, 28);

export function dessinePasse(b: Buf, p: Jauge, input: GameInput, pad: Options['pad']) {
  if (p.a <= 0) return; const code = input.device === 'pad' ? 'Pad1' : 'Escape', kind = pad === 'auto' ? input.padKind : pad, w = iconWidth(code, input, kind), c = COUCHE; c.clear();
  drawIcon(c, code, BORD, BORD, input, { down: p.k > 0 }, kind);
  // le fil : éteint, puis pris de gauche à droite ; sa tête brille
  const y = BORD + 17, n = Math.round(w * p.k); c.rect(BORD - 1, y - 1, w + 2, 4, INK); c.rect(BORD, y, w, 2, hex('35244f')); if (n) { c.rect(BORD, y, n, 2, AMBER); c.rect(BORD + n - 1, y, 1, 2, IVORY); }
  const k = easeOut(p.a), X = COIN.x - w - BORD, Y = COIN.y - BORD; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const q = c.px[j * c.w + i]!; if (q && k > bayer(i, j) * .98) b.set(X + i, Y + j, q); }
}
