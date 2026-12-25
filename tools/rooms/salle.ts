/**
 * LA SALLE : décor éclairé par le moteur, salle.{albedo,geo,mat,sun}.png. Cotes : src/levels/salle.room.ts.
 * `sun` : rouge = la lumière de derrière la toile, par ses trous d'épingle : un ciel au sol.
 * `npx tsx tools/rooms/salle.ts`
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { ETOILES, JOUR, LOIN, SALLE_GEO as G } from '../../src/levels/salle.room';
import { savePng, saveSurface } from '../paint/kit';
import { balcon } from './salle.balcon';
import { gradins } from './salle.gradins';
import { cadre, cotes, plancher, porte, rampe, toile, treuil, trou } from './salle.scene';
import { Deco, rng } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');
function masque(d: Deco): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, kx = JOUR.x / -JOUR.y, kz = JOUR.z / -JOUR.y;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4, z = d.zAt(x, y), wy = d.wyAt(x, y); out.data[i + 3] = 255; if (wy < G.nord + 1 || wy >= G.sud || x >= G.w || d.s.geo.data[i + 1]! < 150) continue; let r = 0;
    for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) { const q = wy + b - G.nord, X = x + a + kx * q - G.axe, Z = z + kz * q; if (ETOILES.some(e => Math.hypot(X - e.x, (Z - e.z) * .9) < e.r + .7)) r += .25; }
    out.data[i] = 255 * Math.min(1, r);
  }
  return out;
}
export function salle(): Deco { const d = new Deco(LOIN.x0 + LOIN.w, G.h); plancher(d, rng(23)); cotes(d); toile(d); treuil(d); porte(d); cadre(d); rampe(d); trou(d); gradins(d, rng(61)); balcon(d); return d; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const d = salle(); saveSurface(d.s, join(OUT, 'salle')); savePng(masque(d), join(OUT, 'salle.sun.png')); }
