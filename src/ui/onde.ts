/** L'ONDE DE LA CLOCHE, vue de nos yeux, la même partout hors du jeu : un seul rond net qui s'ouvre autour d'elle. Le sol et le mur ne le cassent pas : l'œil doit suivre le son, pas la pierre. */
import { AMBER, bayer, type Buf, IVORY, smooth } from './gfx';

/** En pixels d'écran. (x, y) : la cloche ; `haut` : le haut du mur en x, au-dessus il n'y a que du ciel ; `lui` : le corps qui la cache, vu de dos. */
export interface Lieu { x: number; y: number; haut?: (x: number) => number; lui?: { x: number; y: number; w: number; h: number } }
/** ce qui traîne derrière le front, px */
const TRAINE = 9;

/** `r` : chemin parcouru, px ; `portee` : elle y meurt ; `force` 0..1. */
export function dessineOnde(b: Buf, { x: cx, y: cy, haut, lui }: Lieu, r: number, portee: number, force = 1) {
  const k = force * smooth(portee, portee * .3, r) * smooth(-2, 12, r); if (k <= 0) return;
  for (let y = Math.max(0, Math.ceil(cy - r)); y < b.h && y <= cy + r; y++) {
    const c = (y - cy) ** 2, a = Math.sqrt(Math.max(0, r * r - c)), e = r > TRAINE ? Math.sqrt(Math.max(0, (r - TRAINE) ** 2 - c)) : 0;
    for (const s of [-1, 1]) for (let i = Math.floor(e); i <= a; i++) {
      const x = Math.round(cx + s * i); if (x < 0 || x >= b.w || (haut && y < haut(x)) || (lui && x >= lui.x && x < lui.x + lui.w && y >= lui.y && y < lui.y + lui.h)) continue;
      const d = r - Math.sqrt(c + i * i); if (d < 0 || d >= TRAINE) continue; const front = d < 1.3;
      if ((front ? .95 : .5 * (1 - d / TRAINE) ** 1.6) * k > bayer(x, y)) b.set(x, y, front && k > .45 ? IVORY : AMBER);
    }
  }
}
