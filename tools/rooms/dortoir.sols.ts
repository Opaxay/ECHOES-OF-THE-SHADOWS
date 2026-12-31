/** LE PLANCHER DU DORTOIR : un seul sol, du fond de la nef au mur du sud ; il passe sous les lits, dans l'ouverture et dans la petite chambre sans changer d'échelle ni de matière. */
import { PLAN as P } from '../../src/levels/dortoir.room';
import type { Rng } from '../paint/kit';
import { M, clamp01, fbm, noise, type Pinceau } from './dortoir.pinceaux';

type Champ = (x: number, y: number) => number;
const dedans = (x: number, y: number) => x >= P.ouest && x < P.est && y >= P.nord - 2 && y < P.sud;

/** De longues lames grises qui filent du sud au nord et passent la porte ; de la pierre seulement là où il en faut : le seuil, le pied du mur du fond, le foyer du poêle. */
const LAME = 15;
export function plancher(d: Pinceau, R: Rng, usure: Champ) {
  for (let x0 = P.ouest, n = 0; x0 < P.est; x0 += LAME, n++) for (let y0 = P.nord - 2 - R.int(0, 120); y0 < P.sud;) {
    const h = R.int(96, 170), g = R.int(0, 9999), base = .43 + R.range(-.07, .07), neuve = R.chance(.05), noeud = R.chance(.45) ? { x: x0 + R.int(4, LAME - 4), y: y0 + R.int(14, h - 14) } : null;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < Math.min(P.est, x0 + LAME); x++) {
      if (!dedans(x, y)) continue; const i = x - x0, j = y - y0, k = usure(x, y), q = noeud ? Math.hypot((x - noeud.x) / 2.6, (y - noeud.y) / 4.2) : 9, veine = noise((x + (noeud ? 5 * Math.exp(-(((y - noeud.y) / 14) ** 2)) * Math.sign(x - noeud.x) : 0)) * .62, y * .022, g);
      let t = base + (neuve ? .1 : 0) + (veine - .5) * .2 * (1 - k * .4) + (fbm(x * .09, y * .02, g + 3, 2) - .5) * .16 + k * .13, nx = 0, nz = 1;
      if (i === 0 || j === 0) { t = .1 + k * .05; nx = i === 0 ? -.3 : 0; nz = .95; } else if (i === 1) t += .09; else if (i === LAME - 1) t -= .07; else if (j === h - 1) t -= .08;
      else if (q < 1) t -= .2 * (1.1 - q); else if ((j === 4 || j === h - 5) && (i === 4 || i === LAME - 4)) t = .16; else if ((j === 3 || j === h - 6) && (i === 4 || i === LAME - 4)) t += .12;
      d.put(x, y, { ...M.boisGris, wet: k * .22 }, clamp01(t), nx, nz, 0);
    }
    y0 += h;
  }
  const c = P.cloison, pierre = (x0: number, x1: number, y0: number, y1: number, l: number) => { for (let x = x0; x < x1; x += l) d.pierre(x, y0, Math.min(l, x1 - x), y1 - y0, M.taille, .43, R, (X, Y) => dedans(X, Y) && X < x1, usure); for (let x = x0; x < x1; x++) { if (dedans(x, y1)) d.put(x, y1, M.boisGris, .08, 0, .92, 0); if (dedans(x, y0 - 1)) d.put(x, y0 - 1, M.boisGris, .1, 0, .92, 0); } };
  pierre(c.x0, c.x1, c.y - c.ep - 2, c.y + 3, 40); pierre(P.ouest, P.est, P.nord - 2, P.nord + 12, 36);
  const f = P.poele; pierre(f.x - 42, f.x + 42, f.y - 24, f.y - 1, 28); pierre(f.x - 42, f.x + 42, f.y - 1, f.y + 27, 42); for (let y = f.y - 24; y < f.y + 27; y++) for (const x of [f.x - 43, f.x + 42]) d.put(x, y, M.boisGris, .08, 0, .92, 0);
}
