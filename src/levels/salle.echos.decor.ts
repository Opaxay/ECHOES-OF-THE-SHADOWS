/**
 * LE MUR DES COULISSES, posé dans un coin vide du décor de la salle : le contrechamp du dernier soir.
 * C'est le décor peint des coulisses lui-même, au pixel, dans le cadre où on l'a vu : on doit se dire « je suis déjà venu ici ».
 */
import type { DrawSprite, Pixels, Rect } from '../core/types';
import { CADRE, COULISSES_GEO as C } from './coulisses.room';
import { LOIN } from './salle.room';

/** Où il se pose : sous le tableau du balcon, là où l'image de la salle ne contient rien. */
export const LA_BAS: Rect = { x: LOIN.x0, y: 300, w: 480, h: 270 };
/** Le pied de ce mur-là, dans la salle. */
export const MUR = LA_BAS.y + C.nord - CADRE.y;

async function morceau(couche: string): Promise<Pixels> {
  const r = await fetch(`${import.meta.env.BASE_URL}art/rooms/coulisses.${couche}.png`); if (!r.ok) throw new Error(`Image introuvable : coulisses.${couche}`);
  const b = await createImageBitmap(await r.blob(), 0, CADRE.y, LA_BAS.w, LA_BAS.h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
let mur: Promise<DrawSprite | null> | null = null;
/** Demandé dès qu'on entre dans ce tableau, prêt bien avant le souvenir. null hors navigateur : le reste se joue sans. */
export const chargerMur = () => typeof createImageBitmap === 'undefined' ? null : (mur ??= Promise.all(['albedo', 'geo', 'mat'].map(morceau)).then(([albedo, geo, mat]) => ({ frame: { surface: { albedo: albedo!, geo: geo!, mat: mat! }, ax: 0, ay: 0 }, x: LA_BAS.x, y: LA_BAS.y, z: 0, mur: true, devant: 0 }), () => { mur = null; /* on redemandera ; sans lui, il reste le petit, la lampe et la porte */ return null; }));
