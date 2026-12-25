/** Pièces mobiles du dortoir : bandes d'images peintes avec le décor (tools/rooms/dortoir.objets.ts), et la cloche d'ombre du souvenir. */
import { lateChars, loadChars } from '../art/chars';
import type { DrawSprite, Frame, Pixels } from '../core/types';
import { DORTOIR_SPRITES } from './dortoir.room';
import { souvenir } from './seuil.dessins';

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
  return (pieces ??= Promise.all([Promise.all((Object.keys(DORTOIR_SPRITES) as Piece[]).map(async n => [n, await bande(n)] as const)), lateChars().then(loadChars)]).then(([l, { hero }]) => {
    // rejetée, elle doit rester exactement telle que son geste l'a laissée : c'est la dernière image du héros qui se lève
    const p = Object.fromEntries(l) as Pieces, vide = hero.lit_vide_s?.frames[0]; if (vide) p.couverture[1] = vide; return p;
  }));
}

const PROFIL = [8, 7.6, 6.9, 6.3, 5.9, 5.7, 5.5, 5.4, 5.3, 5.1, 4.8, 4.1, 2.8, 1.2, 1.7, 1.7, .9];
/** La cloche qu'on lui pose sur la tête, vue sur le mur : une ombre parmi les ombres. */
export const CLOCHE_OMBRE: Frame = souvenir(17, 17, (x, z) => Math.abs(x - 8) <= PROFIL[z]! && !(z === 14 && x === 8));
