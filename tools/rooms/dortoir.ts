/**
 * DÉCOR DU DORTOIR. Lancer : npx tsx tools/rooms/dortoir.ts
 * Une seule image pour la nef et la rampe ; les cotes viennent de src/levels/dortoir.room.ts.
 * Le masque du jour est calculé, pas peint : chaque tache des soupiraux est projetée sur ce qu'elle touche, barreaux et ombres compris.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { JOUR, LITS, NEF, PLAN as P, TACHES } from '../../src/levels/dortoir.room';
import { savePng, saveSurface } from '../paint/kit';
import { BANDES } from './dortoir.bandes';
import { nef, passage } from './dortoir.nef';
import { Pinceau, fbm } from './dortoir.pinceaux';
import { rampe, soleil } from './dortoir.rampe';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms');

/** Un cadre, une corniche, un clou : pendu à la cloison, il ne barre pas le jour comme le ferait un mur de sa hauteur. */
const pendu = (x: number, wy: number) => wy > P.cloison.y && wy < P.petitLit.y0 + 1 && (x < P.cloison.x0 || x >= P.cloison.x1) && x < P.est;
/** Sur la cloison la tache s'étire en montant : son bord mangé et sa pénombre s'étiraient avec elle, en dents de scie et en rectangle pâle. On les y mesure à l'échelle de l'image. */
const mural = (x: number, z: number, wy: number) => z > 6 && wy >= P.cloison.y && wy < P.cloison.y + 6 && x < P.cloison.x0;
/** Hauteur du décor vue du dessus : ce qui arrête un rayon. */
function relief(d: Pinceau): Float32Array {
  const h = new Float32Array(d.w * d.h); for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const z = d.zAt(x, y), wy = Math.round(d.wyAt(x, y)); if (z > 0 && pendu(x, wy)) continue; if (z > 0 && wy >= 0 && wy < d.h && z > h[wy * d.w + x]!) h[wy * d.w + x] = z; } return h;
}
/** Une clarté plus faible tombe sur la tête de chaque lit, par des fentes trop hautes pour qu'on les voie : le linge plié revient, lit après lit, jusqu'au fond. */
function veille(x: number, y: number, z: number): number {
  if (z < 12) return 0; let v = 0;
  for (const l of LITS) {
    if (y < l.y0 - 2 || y > l.y1 + 2) continue; const u = l.cote < 0 ? x - l.x0 : l.x1 - x; if (u < -14 || u > P.lit.l) continue;
    v = Math.max(v, (.27 - Math.max(0, u - 30) * .0036 - Math.max(0, 6 - u) * .008) * (.82 + .18 * Math.sin(l.rang * 2.4 + (l.cote > 0 ? 1.7 : 0))));
  }
  return v;
}
/** La pierre polie par les pas rend un peu du ciel, de moins en moins loin de la fenêtre ; les joints, non. */
const accroche = (d: Pinceau, x: number, y: number) => { const k = passage(x, y); return k <= 0 || d.s.albedo.data[(y * d.w + x) * 4 + 1]! < 62 ? 0 : k * (.17 - Math.max(0, x - 120) * .0004); };
function jour(d: Pinceau): Pixels {
  const p: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, haut = relief(d), kx = JOUR.x / JOUR.z, ky = JOUR.y / JOUR.z;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4; p.data[i + 3] = 255; if (x >= NEF.w) continue; const z = d.zAt(x, y), wy = d.wyAt(x, y), fx = x - kx * z, fy = wy - ky * z; let v = Math.max(veille(x, wy, z), z ? 0 : accroche(d, x, y));
    for (const t of TACHES) {
      const u = (fx - t.x) / t.w + .5, w = (fy - t.y) / t.h + .5; if (u < -.06 || u > 1.06 || w < -.06 || w > 1.06) continue;
      const etire = mural(x, z, wy) ? 1 / ky : 1, bord = Math.min(u * t.w, (1 - u) * t.w, w * t.h * etire, (1 - w) * t.h * etire) + (fbm(fx * .2, fy * .2, 3) - .5) * 3, b = Math.abs((((u * (t.barres + 1)) % 1) + 1) % 1 - .5) * t.w / (t.barres + 1), barre = u > .1 && u < .9 && t.w / (t.barres + 1) / 2 - b < 1.7, trav = Math.abs(w - .5) * t.h < 1.6;
      if (bord < 0 || barre || trav) { if (bord > -4) v = Math.max(v, t.force * .16 * (etire > 1 && bord < 0 ? 1 + bord / 4 : 1)); continue; }
      let libre = true; for (let q = 3; q < 130 && libre; q += 1.5) { const X = Math.round(x + kx * q), Y = Math.round(wy + ky * q); if (X < 0 || Y < 0 || X >= P.est) break; if (haut[Y * d.w + X]! > z + q + 1.2) libre = false; }
      v = Math.max(v, t.force * (libre ? Math.min(1, .62 + bord / 9) : .1));
    }
    p.data[i] = v * 255;
  }
  return p;
}

const d = new Pinceau(P.w, P.h), t0 = Date.now();
nef(d); rampe(d);
const sol = jour(d); soleil(d, sol.data);
saveSurface(d.s, `${OUT}/dortoir`); savePng(sol, `${OUT}/dortoir.sun.png`);
for (const [file, b] of BANDES) saveSurface(b.s, `${OUT}/${file.split('/').pop()!}`);
console.log(`dortoir : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
