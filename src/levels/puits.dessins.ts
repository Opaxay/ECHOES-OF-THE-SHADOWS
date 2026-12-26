/** Petits dessins que seul le puits emploie : la vraie échelle, les ombres du passé. */
import type { DrawSprite, Frame, RGB, Surface } from '../core/types';
import { PUITS_GEO as G } from './puits.room';

interface Point { c: RGB; /** émission */ e?: number; /** normale x */ nx?: number }
/** Image dressée face à nous ; z = 0 en bas. */
export function image(w: number, h: number, peint: (x: number, z: number) => Point | null): Frame {
  const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s: Surface = { albedo: p(), geo: p(), mat: p() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128 + (q.nx ?? 0) * 100, 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax: w >> 1, ay: h - 1 };
}

const BOIS: RGB[] = [[56, 32, 46], [92, 54, 54], [133, 80, 64], [172, 116, 76], [208, 156, 100]], FER: RGB[] = [[36, 28, 38], [92, 62, 54], [142, 98, 74]];
/**
 * L'ÉCHELLE DU PUITS : une seule, dessinée ici pour tout le monde. Ce qui en reste au mur est peint avec elle (tools/rooms/puits.ts), celle de la galerie aussi, avant, pendant et après sa chute.
 * `y` : le plan où elle se tient une fois tombée, juste devant le rebord de la galerie. Ses barreaux tombent alors sur ceux du mur, et la cachent toute.
 */
export const ECHELLE = { large: G.ladder.half * 2 + 2, haut: 107, montant: 5, pas: 13, bas: 7, y: G.wallY + 6 } as const;
const { large: LARGE, montant: MONTANT } = ECHELLE, HAUT = G.ladder.z0 + 3;
const grain = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Un point du bois : `x` depuis le montant gauche, `k` px au-dessus du pied. */
export function bois(x: number, k: number): Point | null {
  if (x < 0 || x >= LARGE || k < 0 || k >= ECHELLE.haut) return null;
  const gauche = x < LARGE / 2, i = gauche ? x : x - LARGE + MONTANT, rang = (k - ECHELLE.bas + ECHELLE.pas) % ECHELLE.pas;
  if (i >= 0 && i < MONTANT) { // un montant : sabot et colliers de fer, une cheville à chaque barreau
    const nx = [-.7, -.35, 0, .35, .7][i]!; if (k < 3 || (k > 51 && k < 55) || (k > 90 && k < 94)) return { c: FER[i === 0 || i === 4 ? 0 : k % 13 === 2 || k === 2 ? 2 : 1]!, nx };
    if (i === 2 && rang === 2) return { c: BOIS[0]! };
    const ton = [0, 3, 3, 2, 0][i]!; return { c: BOIS[ton && ton - (grain(i, Math.floor(k / 5)) > .72 ? 1 : 0)]!, nx };
  }
  if (rang > 3) return null; // un barreau, usé au milieu par les pieds
  const use = Math.abs(x + .5 - LARGE / 2) < 6; return { c: BOIS[rang === 3 ? (use ? 4 : 3) : rang === 2 ? (use || grain(x, k - rang) > .3 ? 3 : 2) : rang * 2]! };
}
const levees = new Map<string, Frame>();
/** La même, le pied à (y, z) : dans la galerie, l'arc de pierre cache ce qui dépasse. `penche` : le montant gauche (ou le droit, si c'est négatif) décollé d'autant de px. */
export function echelle(z: number, y: number = ECHELLE.y, penche = 0): DrawSprite {
  const { half, top } = G.gallery, base = z + G.wallY - 1 - y, sous = base + ECHELLE.haut + 2 > top - half, cle = `${sous ? base : ''},${penche}`, leve = (x: number) => Math.round(Math.abs(penche) * (penche > 0 ? LARGE - 1 - x : x) / (LARGE - 1));
  let f = levees.get(cle); if (!f) levees.set(cle, f = image(LARGE, ECHELLE.haut + 2, (x, k) => { const u = (x + .5 - LARGE / 2) / half; return sous && base + k > top - half + half * Math.sqrt(1 - u * u) ? null : bois(x, k - leve(x)); }));
  return { frame: f, x: G.ladder.x, y, z, mur: true }; // éclairée comme ce qui reste au mur : un corps, lui, aurait un liseré
}

/** Une ombre du passé : noire, avec le liseré d'or des souvenirs. */
function souvenir(w: number, h: number, plein: (x: number, z: number) => boolean): Frame {
  const dans = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && plein(x, z);
  return image(w + 2, h + 2, (X, Z) => { const x = X - 1, z = Z - 1; return dans(x, z) ? { c: [8, 6, 20] } : dans(x - 1, z) || dans(x + 1, z) || dans(x, z - 1) || dans(x, z + 1) ? { c: [255, 190, 96], e: .5 } : null; });
}
/** L'échelle d'autrefois : montants d'ombre, barreaux d'un seul trait, pour voir l'enfant passer derrière eux. */
export const ECHELLE_OMBRE = image(LARGE, HAUT, (x, z) => { const m = Math.min(x, LARGE - 1 - x); return m > 0 && m < MONTANT - 1 ? { c: [8, 6, 20] } : m === 0 || m === MONTANT - 1 || (z + 11) % 13 === 1 ? { c: [255, 190, 96], e: .5 } : null; });

/** Sous le chien, contre la pierre : de l'humidité, dirait-on. Bords rongés, à peine plus sombre que le mur. */
const PETIT = ['...xxx...', '..xxxxx..', '.xxxxxx..', '.xxxxxxx.', '.xxxxxx..', '..xxxx...', '..xxxxx..', '.xxxxxxx.', '.xxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', '.xxxxxxxx', '.xxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx'];
export const TACHE = image(9, 17, (x, z) => {
  const plein = (i: number, j: number) => PETIT[16 - j]?.[i] === 'x'; if (!plein(x, z)) return null; const bord = !plein(x - 1, z) || !plein(x + 1, z) || !plein(x, z + 1);
  return bord && (x + z) % 2 ? null : { c: bord ? [84, 72, 98] : (x * 3 + z * 5) % 7 ? [66, 55, 82] : [76, 64, 92] };
});

