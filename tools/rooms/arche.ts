/**
 * L'ARCHE : npx tsx tools/rooms/arche.ts
 * Lointains : arche.lointain.ts ; la rue : arche.rue.ts ; la place et son mur : arche.fresque.ts, arche.geant.ts.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pixels } from '../../src/core/types';
import { PLAN, SOLEIL, nord } from '../../src/levels/arche.room';
import { savePng, saveSurface } from '../paint/kit';
import { place } from './arche.fresque';
import type { Relief } from './arche.fresque';
import { ciel, disque, loin, milieu } from './arche.lointain';
import { grille, rue, trouee } from './arche.rue';
import { Deco } from './seuil.brushes';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/art/rooms'), P = PLAN;

/** Contre-jour : ce qui dépasse devant le vide accroche un liseré du côté du soleil. */
function lisere(d: Deco): Set<number> {
  const bords = new Set<number>(), g = d.s.geo.data, a = d.s.albedo.data; for (let y = 1; y < d.h - 1; y++) for (let x = 1; x < d.w - 1; x++) {
    const i = y * d.w + x; if (!a[i * 4 + 3] || d.zAt(x, y) < 1 || g[i * 4 + 1]! > 230 || d.s.mat.data[i * 4]! > 90) continue; const w = d.wyAt(x, y), loin = (X: number, Y: number) => !a[(Y * d.w + X) * 4 + 3] || d.wyAt(X, Y) < w - 3;
    if (Math.hypot(x - P.oculus.x, P.place.n - y - P.oculus.z) < P.oculus.r + 1) continue; if (loin(x, y - 1) || (loin(x + 1, y) && (y & 3))) bords.add(i);
  }
  for (const i of bords) { g[i * 4] = 128; g[i * 4 + 1] = 250; } return bords;
}
/** Le soleil rase le sol. R : tel qu'on le trouve ; V : quand le petit passage est ouvert. */
function masque(d: Deco, bords: Set<number>, relief: Relief): Pixels {
  const out: Pixels = { w: d.w, h: d.h, data: new Uint8ClampedArray(d.w * d.h * 4) }, kx = -SOLEIL.x / SOLEIL.y, kz = -SOLEIL.z / SOLEIL.y, v = P.passage;
  const jour = (x: number, y: number, z: number, ouvert: boolean) => {
    if (x < P.place.x0) { // la rue : seul compte ce qui se trouve au pied des façades
      let X = x, Y = y, Z = z; while (Y > nord(Math.max(0, Math.min(1199, Math.round(X))))) { X += kx; Y--; Z += kz; } const q = Math.round(X);
      return trouee(q) ? !grille(q, Z) : ouvert && X > v.x0 + 4 && X < v.x1 - 4 && Z < v.z1 - 6;
    }
    for (let X = x, Y = y - 1, Z = z + kz + .4; Y > P.place.n - 12 && Z < 230; Y--, X += kx, Z += kz) if (relief[Math.round(Y) * d.w + Math.round(X)]! > Z) return false; return true;
  };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const i = (y * d.w + x) * 4; out.data[i + 3] = 255; if (!d.s.albedo.data[i + 3]) continue; if (bords.has(y * d.w + x)) { out.data[i] = out.data[i + 1] = 255; continue; }
    const z = d.zAt(x, y), wy = d.wyAt(x, y); for (const c of [0, 1]) { let n = 0; for (const [a, b] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]] as const) if (jour(x + a, wy + b, z, c === 1)) n++; out.data[i + c] = 255 * n / 4; }
  }
  return out;
}

savePng(ciel(), join(OUT, 'arche.sky.png')); savePng(disque(), join(OUT, 'arche.sun_disc.png')); savePng(loin(), join(OUT, 'arche.far.png')); savePng(milieu(), join(OUT, 'arche.mid.png'));
const d = new Deco(P.w, P.h), relief: Relief = new Float32Array(P.w * P.h); rue(d); place(d, relief);
const bords = lisere(d); saveSurface(d.s, join(OUT, 'arche')); savePng(masque(d, bords, relief), join(OUT, 'arche.sun.png'));
