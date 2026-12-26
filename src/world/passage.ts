/** Passer par une ouverture du mur, en haut d'une échelle : le corps est peint avec le rebord (tools/chars/hero_trappe.ts), le jeu n'a qu'à le tenir au bon endroit. */
import type { Script, World } from '../levels/api';

/** De ses pieds au rebord quand ses deux mains s'y ferment, px. Un tour de barreaux en fait 12 : ouvrir le rebord à 20 + un multiple de 12 px du pied de l'échelle, et la main qui montait trouve la pierre. */
export const REBORD = 20;
/** Images par seconde du geste, et où il en est quand il ne reste plus rien de lui de ce côté. */
const FPS = 16, FIN = 37, MONTE = 38;

/** Il est sur l'échelle, ses mains arrivent au rebord. */
export const auRebord = (w: World, rebord: number) => w.player.z >= rebord - REBORD - 4;
/**
 * Il finit sa montée, prend le rebord, se hisse, enjambe, et se laisse descendre derrière ; on ne le voit plus. Il garde ce qu'il a. Au lieu de dire ce qu'il y trouve.
 * `x` : le milieu de l'ouverture ; `mur` : le y du mur ; `rebord` : sa hauteur. `quand` : la main sur la pierre, le corps qui se hisse, la botte posée, et lui passé.
 */
export function* franchir(w: World, o: { x: number; mur: number; rebord: number }, quand?: (e: 'rebord' | 'hisse' | 'botte' | 'derriere') => void): Script {
  const p = w.player, haut = o.rebord - REBORD, z = p.z, d = Math.max(0, haut - z) / MONTE, x = p.pos.x, y = p.pos.y; p.frozen = true; p.vel.x = p.vel.y = 0; p.facing = 'n'; let t = 0;
  while (t < d) { t += 1 / 60; const k = Math.min(1, t / d); p.z = z + (haut - z) * k; p.pos.x = x + (o.x - x) * k; p.pos.y = y + (o.mur + 2 - y) * k; yield 0; }
  p.z = haut; p.pos.x = o.x; p.pos.y = o.mur + 2; p.anim = 'franchit'; p.animSpeed = 1; t = 0;
  for (const [i, e] of [[5, 'rebord'], [13, 'hisse'], [18, 'botte'], [30, 'derriere']] as const) { yield i / FPS - t; t = i / FPS; quand?.(e); }
  yield FIN / FPS - t; p.visible = false;
}
