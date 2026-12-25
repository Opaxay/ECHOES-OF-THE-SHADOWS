/** Pièces mobiles du dortoir : bandes d'images peintes avec le décor (tools/rooms/dortoir.objets.ts), et la cloche d'ombre du souvenir. */
import type { DrawSprite, Frame, Pixels, Surface } from '../core/types';
import { DORTOIR_SPRITES } from './dortoir.room';

export type Piece = keyof typeof DORTOIR_SPRITES;
export type Pieces = Record<Piece, Frame[]>;
async function pixels(url: string): Promise<OffscreenCanvasRenderingContext2D> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Image introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
}
async function bande(id: Piece): Promise<Frame[]> {
  const q = DORTOIR_SPRITES[id], [albedo, geo, mat] = await Promise.all([pixels(q.file + '.albedo.png'), pixels(q.file + '.geo.png'), pixels(q.file + '.mat.png')]);
  const coupe = (c: OffscreenCanvasRenderingContext2D, i: number): Pixels => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: coupe(albedo, i), geo: coupe(geo, i), mat: coupe(mat, i) }, ax: q.ax, ay: q.ay }));
}
let pieces: Promise<Pieces> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Pieces> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all((Object.keys(DORTOIR_SPRITES) as Piece[]).map(async n => [n, await bande(n)] as const)).then(l => Object.fromEntries(l) as Pieces));
}

/** La cloche qu'on lui pose sur la tête, vue sur le mur : une ombre parmi les ombres. */
export const CLOCHE_OMBRE: Frame = (() => {
  const w = 17, h = 17, toile = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: toile(), geo: toile(), mat: toile() }, R = [8, 7.6, 6.9, 6.3, 5.9, 5.7, 5.5, 5.4, 5.3, 5.1, 4.8, 4.1, 2.8, 1.2, 1.7, 1.7, .9];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const z = h - 1 - y, u = Math.abs(x - 8); if (u > R[z]! || (z === 14 && u < .5)) continue; const i = (y * w + x) * 4; s.albedo.data.set([18, 13, 30, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([0, 0, 0, 255], i); }
  return { surface: s, ax: 8, ay: h - 1 };
})();
