/** La nuit d'en face, par des soupiraux trop hauts pour qu'on les voie : des taches coupées de barreaux, projetées sur tout ce qu'elles rencontrent, râteliers, mur et niche. Masque `sun` de la salle. */
import type { Pixels } from '../../src/core/types';
import { JOUR } from '../../src/levels/dortoir.room';
import { LAMPES_GEO as G, LUNES } from '../../src/levels/lampes.room';
import { clamp01, fbm, noise, smooth, type Pinceau } from './lampes.pinceaux';

const KX = JOUR.x / JOUR.z, KY = JOUR.y / JOUR.z, E = G.ruelle.x0, TRAME = [0, .5, .125, .625, .75, .25, .875, .375, .1875, .6875, .0625, .5625, .9375, .4375, .8125, .3125];
export function lune(d: Pinceau): Pixels {
  const p: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, haut = new Float32Array(d.w * d.h);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < E; x++) { const z = d.zAt(x, y), wy = y + Math.round(z); if (z > 0 && wy < d.h && z > haut[wy * d.w + x]!) haut[wy * d.w + x] = z; }
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4; p.data[i + 3] = 255; if (x >= E) continue; const z = d.zAt(x, y), wy = y + z, fx = x - KX * z, fy = wy - KY * z; let v = 0;
    for (const t of LUNES) {
      const w = (fy - t.y) / t.h, u = (fx + (fy - t.y) * .3 - t.x) / t.w; if (Math.abs(u) > .6 || Math.abs(w) > .6) continue;
      const pas = t.w / (t.barres + 1), q = (u + .5) * (t.barres + 1), fer = Math.abs(q - Math.round(q)) * pas < 1.8 && Math.round(q) > 0 && Math.round(q) <= t.barres, flou = (fbm(fx * .16, fy * .16, 3) - .5) * .1;
      let k = fer || Math.abs(w - .04) * t.h < 1.2 ? .14 : (1 - smooth(.42, .54, Math.abs(u) + flou)) * (1 - smooth(.4, .54, Math.abs(w) + flou)); if (k <= 0) continue;
      for (let s = 3; s < 120; s += 1.5) { const X = Math.round(x + KX * s), Y = Math.round(wy + KY * s); if (X >= E || Y >= d.h) break; if (haut[Y * d.w + X]! > z + s + 1.4) { k *= .08; break; } }
      v = Math.max(v, t.force * k);
    }
    p.data[i] = clamp01(Math.floor(v * 6 + TRAME[(y & 3) * 4 + (x & 3)]! + (noise(x * .1, y * .1, 7) - .5) * .3) / 6) * 255;
  }
  return p;
}
