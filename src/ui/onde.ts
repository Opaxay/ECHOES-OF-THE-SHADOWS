/** L'ONDE DE LA CLOCHE, vue de nos yeux, la même partout hors du jeu : un front qui s'ouvre en boule autour de la main. Le dallage et le mur la coupent, chacun à sa place ; elle passe derrière lui. */
import { AMBER, bayer, type Buf, IVORY, smooth } from './gfx';

/** En pixels d'écran : ses pieds, le pied du mur, le haut du mur en x ; `z` : hauteur de la cloche ; `lui` : de dos, il la cache. Sans mur ni hauteur, un simple rond autour de (x, y). */
export interface Lieu { x: number; y: number; z?: number; mur?: { pied: number; haut: (x: number) => number }; lui?: { demi: number; haut: number } }
/** ce qui traîne derrière le front, px */
const TRAINE = 9;

/** `r` : chemin parcouru, px ; `portee` : elle y meurt ; `force` 0..1. */
export function dessineOnde(b: Buf, l: Lieu, r: number, portee: number, force = 1) {
  const z = l.z ?? 0, k = force * smooth(portee, portee * .3, r) * smooth(z - 2, z + 12, r); if (k <= 0) return; const { mur, lui } = l, pied = mur ? mur.pied : -1, prof = l.y - pied;
  for (let y = 0; y < b.h; y++) {
    // à cette ligne, la pierre est à `p` de la main dans le sens qu'on ne voit pas, et à `dy` dans l'autre
    const sol = y >= pied, p = sol ? z : prof, dy = sol ? y - l.y : y - (pied - z), c = p * p + dy * dy, bord = r * r - c; if (bord <= 0) continue;
    const a = Math.sqrt(bord), e = Math.sqrt(Math.max(0, (r - TRAINE) ** 2 - c)) * (r > TRAINE ? 1 : 0);
    for (const s of [-1, 1]) for (let i = Math.floor(e); i <= a; i++) {
      const x = Math.round(l.x + s * i); if (x < 0 || x >= b.w || (!sol && y < mur!.haut(x)) || (lui && i <= lui.demi && y > l.y - lui.haut && y <= l.y)) continue;
      const d = r - Math.sqrt(c + i * i); if (d < 0 || d >= TRAINE) continue; const front = d < 1.3;
      if ((front ? .95 : .5 * (1 - d / TRAINE) ** 1.6) * k > bayer(x, y)) b.set(x, y, front && k > .45 ? IVORY : AMBER);
    }
  }
}
