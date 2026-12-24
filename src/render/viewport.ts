import { VIEW_H, VIEW_W } from '../core/types';

/** Zone d'affichage dans le tampon du canvas, en pixels physiques. */
export interface Viewport { x: number; y: number; w: number; h: number; scale: number; integer: boolean }

/**
 * Multiple entier tant qu'il remplit au moins 88 % de la place (bandes discrètes) ; sinon on remplit au facteur
 * exact et le dernier passage adoucit le seul bord de chaque pixel, pour éviter une petite image cernée de noir.
 */
export function fitViewport(bufW: number, bufH: number, out: Viewport = { x: 0, y: 0, w: 0, h: 0, scale: 1, integer: true }): Viewport {
  const k = Math.min(bufW / VIEW_W, bufH / VIEW_H), n = Math.floor(k + 1e-4);
  out.integer = n >= 1 && n / k >= 0.88; out.scale = out.integer ? n : k;
  out.w = Math.round(VIEW_W * out.scale); out.h = Math.round(VIEW_H * out.scale);
  out.x = Math.floor((bufW - out.w) / 2); out.y = Math.floor((bufH - out.h) / 2);
  return out;
}
