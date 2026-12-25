/** Petites images de la frise : une fenêtre qui s'allume, une porte qui s'ouvre, le jour entre deux planches. */
import type { DrawSprite, RGB } from '../core/types';
import { PLAN } from './frise.room';
import { image } from './puits.dessins';
import { PUITS_GEO as G } from './puits.room';

const S = PLAN.soir, FACADE = PLAN.haut - S.recul;
const mel = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => a[i]! + (b[i]! - a[i]!) * k) as RGB;
const ORNUIT: RGB = [96, 44, 40], OR: RGB = [240, 158, 74], CLAIR: RGB = [255, 214, 138];
/** Une lueur de chandelle sur un mur du fond : en paliers francs, plus claire près de (u, v). */
const lueur = (d: number): RGB => { const k = Math.max(0, 1 - d), n = Math.floor(k * 5) / 5; return n > .5 ? mel(OR, CLAIR, (n - .5) * 2) : mel(ORNUIT, OR, n * 2); };

/** Les vitres de l'étage, éclairées du dedans : l'ombre d'une lampe s'y lit. `n` : lequel des deux soirs. */
const VITRES = image(37, 46, (x, z) => (x === 18 || x === 19 || z === 28 ? { c: [58, 32, 40] } : { c: lueur(Math.hypot((x - 18) / 34, (z - 20) / 44)), e: .42 }));
export const vitres = (n: 0 | 1): DrawSprite => ({ frame: VITRES, x: S.x[n] + 95, y: FACADE + 1, z: 127, alpha: 0, cloth: true });
/** La porte du palier, ouverte vers l'intérieur : le battant de chant, un mur chaud, un plancher. */
const OUVERTE = image(46, 70, (x, z) => {
  if (x < 6) return { c: x === 5 ? [40, 20, 30] : z % 23 < 3 ? [70, 72, 84] : [104, 58, 48] }; if (z > 67 || x > 44) return { c: [46, 26, 34] };
  if (z < 7) return { c: mel([120, 62, 44], OR, z % 3 === 0 ? .2 : .55), e: .3 }; return { c: lueur(Math.hypot((x - 27) / 40, (z - 26) / 54)), e: z % 17 === 0 && x > 34 ? .3 : .42 };
});
export const porteOuverte = (n: 0 | 1): DrawSprite => ({ frame: OUVERTE, x: S.x[n] + 203, y: FACADE + 1, z: S.palier + 1, alpha: 0, cloth: true });
/** Quelqu'un tient une lampe derrière notre porte : le jour passe sous elle, et entre deux planches. */
const RAIS = image(46, 64, (x, z) => (z < 1 ? { c: mel(OR, CLAIR, Math.abs(x - 26) < 12 ? 1 : .3), e: 1 } : (x === 28 && z > 2 && z < 61 && z % 19 !== 4) || (x === 37 && z > 9 && z < 40 && z % 7 !== 0) ? { c: x === 28 ? OR : mel(ORNUIT, OR, .5), e: .9 } : null));
export const rais = (): DrawSprite => ({ frame: RAIS, x: PLAN.maison.porte + 23, y: PLAN.haut + 1, z: 0, alpha: 0 });
/** La gueule de la galerie quand une lampe y est posée : sans cette lueur, celui qui descend n'y serait que du noir sur du noir. */
const { half: DEMI, top: CLEF, z: SEUIL } = G.gallery;
const GUEULE = image(DEMI * 2, CLEF - SEUIL, (x, z) => { const u = (x + .5 - DEMI) / DEMI; return SEUIL + z > CLEF - DEMI + DEMI * Math.sqrt(1 - u * u) ? null : { c: mel([26, 12, 30], lueur(.12 + Math.hypot((x - DEMI - 14) / 52, (z - 4) / 46)), .86), e: .3 }; });
export const gueule = (): DrawSprite => ({ frame: GUEULE, x: PLAN.galerie.x, y: PLAN.bas + 1, z: SEUIL, cloth: true });
