/** Petits dessins de la maison : pièces mobiles, meubles du passé, ce que la lumière laisse au mur. */
import type { DrawSprite, Frame, Pixels, Puppet, RGB, Surface } from '../core/types';
import { peindre } from '../puppets/index';
import { PIECES, PLAN, SEUIL } from './seuil.room';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** Image dressée face à nous ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => { c: RGB; e?: number } | null): Frame {
  const s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax: w >> 1, ay: h - 1 };
}
/** Une ombre du passé : noire, avec le liseré d'or des souvenirs. */
export function souvenir(w: number, h: number, plein: (x: number, z: number) => boolean): Frame {
  const dans = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && plein(x, z);
  return image(w + 2, h + 1, (X, z) => { const x = X - 1; return dans(x, z) ? { c: [8, 6, 20] } : dans(x - 1, z) || dans(x + 1, z) || dans(x, z - 1) || dans(x, z + 1) ? { c: [232, 206, 150], e: .3 } : null; });
}
/** La table telle qu'elle était : trois couverts, dont un que personne n'occupe. */
export const TABLE_OMBRE = souvenir(54, 26, (x, z) => (z >= 19 && z < 22) || (z < 19 && ((x >= 5 && x < 8) || (x >= 46 && x < 49))) || (z >= 22 && z < 25 && [9, 27].some(c => Math.abs(x - c) <= (z === 22 ? 2 : 4))));
export const BOL_OMBRE = souvenir(9, 3, (x, z) => Math.abs(x - 4) <= (z ? 4 : 2));
/** Sa petite lampe à huile, posée : le corps est une ombre, la flamme non. */
const LAMPE = ['.....i.....', '....iff....', '....fbf....', '....fbf....', '.....f.....', '....ooo....', '..ooxxxoo..', '..oxxxxxo..', '..ooxxxoo..', '....oxo....', '..ooxxxoo..', '..oxxxxxo..'];
export const LAMPE_OMBRE = image(11, 12, (x, z) => ({ x: { c: [8, 6, 20] }, o: { c: [232, 206, 150], e: .3 }, i: { c: [236, 140, 58], e: 1 }, f: { c: [255, 196, 96], e: 1 }, b: { c: [255, 246, 208], e: 1 } } as Record<string, { c: RGB; e?: number }>)[LAMPE[11 - z]![x]!] ?? null);
/** Le jour d'une lampe à travers un losange de volet. */
export const LOSANGE = image(9, 9, (x, z) => { const u = Math.abs(x - 4) + Math.abs(z - 4); return u <= 4 ? { c: u > 3 ? [226, 140, 62] : [255, 198, 104], e: 1 } : null; });

// ───── pièces mobiles du décor ─────
type NomPiece = keyof typeof PIECES;
async function pixels(url: string): Promise<Pixels> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Pièce introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
let pieces: Promise<Record<NomPiece, DrawSprite>> | null = null;
/** Volets et porte, chargés une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Record<NomPiece, DrawSprite>> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all((Object.keys(PIECES) as NomPiece[]).map(async n => {
    const p = PIECES[n], [albedo, geo, mat] = await Promise.all([pixels(p.base + '.albedo.png'), pixels(p.base + '.geo.png'), pixels(p.base + '.mat.png')]);
    return [n, { frame: { surface: { albedo, geo, mat }, ax: p.ax, ay: p.ay }, x: p.x, y: p.y }] as const;
  })).then(l => Object.fromEntries(l) as Record<NomPiece, DrawSprite>));
}

// ───── la trace ─────
const VUE = { w: 480, h: 270 };
/** Ce qui reste d'une ombre brûlée : sa dernière pose, prise dans la suie. */
export function empreinte(p: Puppet): DrawSprite | null {
  const e = SEUIL.screens.find(s => s.id === p.screenId)!, cam = { x: Math.round(p.x) - 240, y: e.y - 200 }, vu = new Uint8ClampedArray(VUE.w * VUE.h * 4);
  peindre({ cam, puppets: [{ ...p, alpha: 1, eyes: 0, echo: false }], screens: [e], time: 0 }, vu);
  const W = 90, H = 70, grain = (x: number, y: number) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };
  const f = image(W, H, (x, z) => { const X = x - W / 2 + 240, Y = 199 - z, i = (Y * VUE.w + X) * 4; return vu[i]! > 90 && grain(x, z) > .16 + .5 * (z / H) ** 2 ? { c: grain(z, x) > .7 ? [52, 34, 44] : [24, 16, 30] } : null; });
  return { frame: f, x: Math.round(p.x), y: e.y + .5, z: p.z };
}
export const PORTE_X = (PLAN.porte.x0 + PLAN.porte.x1) / 2;
