/** CE QUE LE MUR FAIT À LA PEINTURE : lu sur le décor cuit de l'accueil (tools/rooms/accueil.ts), à rejouer s'il change. */
import { PAN, type Mur } from '../../src/ui/fresque.compo';
import { fbm, loadPng, noise, rng } from '../paint/kit';

const classer = (v: Float32Array) => { const o = [...v.keys()].sort((a, b) => v[a]! - v[b]!), r = new Uint8Array(v.length); o.forEach((i, k) => { r[i] = Math.floor(k / v.length * 64) * 4; }); return r; };

export function lireMur(): Mur {
  const A = loadPng('public/art/rooms/accueil.albedo.png'), G = loadPng('public/art/rooms/accueil.geo.png'), { x: X0, y: Y0, w, h } = PAN, n = w * h, lum = new Float32Array(n), R = rng(77);
  const ton = new Uint8Array(n), nx = new Int8Array(n), nz = new Int8Array(n), plein = new Uint8Array(n), joint = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, q = ((y + Y0) * A.w + x + X0) * 4; plein[i] = A.data[q + 3] ? 1 : 0; lum[i] = (A.data[q]! * .5 + A.data[q + 1]! * .8 + A.data[q + 2]! * .3) / 1.6; nx[i] = Math.round((G.data[q]! - 128) / 8) * 8; nz[i] = Math.round((G.data[q + 1]! - 128) / 8) * 8; }
  // le ton de la pierre, rapporté à ce qui l'entoure ; un pixel nettement plus sombre que ses voisins des deux côtés est un joint
  const at = (x: number, y: number) => lum[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, l = lum[i]!; if ((at(x, y - 2) - l > 20 && at(x, y + 2) - l > 20) || (at(x - 2, y) - l > 20 && at(x + 2, y) - l > 20)) joint[i] = 1; ton[i] = Math.max(0, Math.min(7, Math.round(4 + (l - 104) / 15))); if (joint[i]) ton[i] = 0; }
  // les briques, relevées entre les joints
  const id = new Int32Array(n).fill(-1); let nb = 0; for (let s = 0; s < n; s++) { if (id[s]! >= 0 || joint[s]) continue; const pile = [s]; id[s] = nb; while (pile.length) { const i = pile.pop()!, x = i % w; for (const k of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (k >= 0 && k < n && id[k]! < 0 && !joint[k]) { id[k] = nb; pile.push(k); } } nb++; }
  const sort = Array.from({ length: nb }, () => R()), use = Array.from({ length: nb }, () => R());
  const perte = new Float32Array(n), rang = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, b = id[i]!; let pres = 9; for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const X = x + k, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && joint[Y * w + X]) pres = Math.min(pres, Math.hypot(k, j)); }
    // elle part d'abord le long des joints et aux angles, par plaques ; une brique sur vingt l'a toute perdue
    perte[i] = fbm(x * .055, y * .075, 41, 4) * 1.25 + noise(x * .33, y * .33, 43) * .30 + (pres < 1 ? -.05 : pres < 2.5 ? .11 : pres < 3.6 ? .04 : 0) + (b >= 0 ? (use[b]! > .95 ? .5 : 0) + (use[b]! - .5) * .16 : 0) + (plein[i] ? 0 : 9);
    rang[i] = (h - 1 - y) / h * .66 + (b >= 0 ? sort[b]! : .5) * .20 + noise(x * .16, y * .16, 47) * .10 + noise(x * .9, y * .9, 49) * .06;
  }
  return { ton, ecaille: classer(perte), rang: classer(rang), nx, nz };
}
