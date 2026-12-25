/** Petites images de la chambre des lampes : pièces peintes avec le décor (bandes), éteignoir, ce que la flaque veut bien rendre. */
import type { DrawSprite, Frame, Pixels, RGB, Surface } from '../core/types';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { LAMPES_SPRITES } from './lampes.room';

export type Piece = keyof typeof LAMPES_SPRITES;
export type Pieces = Record<Piece, Frame[]>;
async function pixels(url: string): Promise<OffscreenCanvasRenderingContext2D> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Image introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
}
async function bande(id: Piece): Promise<Frame[]> {
  const q = LAMPES_SPRITES[id], [albedo, geo, mat] = await Promise.all([pixels(q.file + '.albedo.png'), pixels(q.file + '.geo.png'), pixels(q.file + '.mat.png')]);
  const coupe = (c: OffscreenCanvasRenderingContext2D, i: number): Pixels => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: coupe(albedo, i), geo: coupe(geo, i), mat: coupe(mat, i) }, ax: q.ax, ay: q.ay }));
}
let pieces: Promise<Pieces> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Pieces> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all((Object.keys(LAMPES_SPRITES) as Piece[]).map(async n => [n, await bande(n)] as const)).then(l => Object.fromEntries(l) as Pieces));
}

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });

/** L'éteignoir de la nôtre : un petit cône de bronze et son anneau. Le même que mille autres, posé moins droit. */
export const ETEIGNOIR: Frame = (() => {
  const w = 9, h = 10, s = vide(w, h), R = [4, 3.6, 3.2, 2.8, 2.3, 1.8, 1.3, .4, 1.2, .4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, u = x - 4; if (Math.abs(u) > R[z]! || (z === 8 && !u)) continue; const i = (y * w + x) * 4, k = z === 0 ? 1.25 : 1 - .34 * ((u + 4) / 8);
    s.albedo.data.set([...[142, 104, 62].map(c => Math.min(255, c * k)), 255], i); s.geo.data.set([128 + u * 24, 170, z, 255], i); s.mat.data.set([0, 150, 0, 255], i);
  }
  return { surface: s, ax: 4, ay: h - 1 };
})();

/**
 * Un bras passé entre les barreaux, vu de dos, tendu vers le fond. Ils ne l'ont pas tous vide : certains ont pris de quoi couvrir une flamme.
 * [main ouverte, main qui se referme sur rien, main à l'éteignoir]. Ancre : là où le bras passe la grille.
 */
export const BRAS: readonly Frame[] = [0, 1, 2].map(genre => {
  const w = 20, h = 42, s = vide(w, h), doigts = genre === 0 ? [[-4, 5], [-1.6, 7.4], [1, 7.6], [3.6, 5.6]] : [[-3, 2.6], [-1, 3.4], [1.2, 3.4], [3, 2.6]];
  const met = (x: number, z: number, c: RGB, nx: number, haut: number, mouille = 0) => { if (x < 0 || x >= w || z < 0 || z >= h) return; const i = ((h - 1 - z) * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 70, haut, z, 255], i); s.mat.data.set([0, mouille, 0, 255], i); };
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const axe = 7 + Math.sin(z * .09) * 1.3, u = x - axe, manche = z < 9 + (x * 5 % 4), r = manche ? 4.3 - z * .06 : z < 23 ? 2.9 - (z - 9) * .05 : z < 28 ? 3.3 : 0;
    if (Math.abs(u) <= r) { const k = 1 - .42 * ((u + r) / (2 * r)), bande = !manche && z < 22 && (z + Math.round(u * .6)) % 5 === 0; met(x, z, (manche ? [74, 62, 92] : bande ? [88, 84, 100] : [148, 142, 146]).map(c => c * k) as RGB, u / r, 176); }
    else if (z >= 28 && doigts.some(([d, l]) => Math.abs(u - d! * (1 + (genre ? 0 : (z - 28) * .05))) < .75 && z < 28 + l!)) met(x, z, [128, 122, 130], u / 5, 196);
  }
  if (genre === 2) { for (let k = 0; k < 9; k++) met(9 + Math.round(k * .5), 27 + k, [120, 88, 54], 0, 200, 120); for (let z = 0; z < 9; z++) for (let x = -5; x <= 5; x++) if (Math.abs(x) <= 5 - z * .5) met(14 + x, 31 + z, ([176, 126, 70].map(c => c * (z ? 1 - .06 * (x + 5) : 1.2))) as RGB, x / 5, 190, 150); }
  return { surface: s, ax: 7, ay: h - 1 };
});

/**
 * Dans la flaque : la cloche, rien d'autre. Couchée au sol, la tête en bas ; `n` images où l'eau la fait à peine trembler.
 * Ancre : le bord de la cloche, là où l'image du front commence.
 */
export const reflets: Frame[] = Array.from({ length: 8 }, (_, n) => {
  const f = voxelFrame(MODELS.cloche_petite, 0, 0), a = f.surface.albedo, m = f.surface.mat, w = a.w + 4, s = vide(w, a.h);
  for (let y = 0; y < a.h; y++) {
    const d = Math.round(Math.sin(y * .9 + n * Math.PI / 4) * (.35 + y / a.h * .75));
    for (let x = 0; x < a.w; x++) {
      const de = ((a.h - 1 - y) * a.w + x) * 4; if (!a.data[de + 3]) continue; const i = (y * w + x + 2 + d) * 4, c = [0, 1, 2].map(k => a.data[de + k]! * .8 + [10, 16, 34][k]!) as RGB;
      s.albedo.data.set([...c, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data.set([Math.max(46, m.data[de]!), 200, 0, 255], i);
    }
  }
  return { surface: s, ax: f.ax + 2, ay: 0 };
});
export const reflet = (x: number, y: number): DrawSprite => ({ frame: reflets[0]!, x, y, alpha: 0 });
