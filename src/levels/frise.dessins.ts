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
/** La porte du palier, qui s'ouvre vers l'intérieur : le battant, de moins en moins large jusqu'à n'être plus que sa tranche, ses pentures, puis un mur chaud, un plancher. */
const OUVERTE = [35, 24, 13, 6].map(l => image(46, 70, (x, z) => {
  if (x < l) { const u = x / l * 46, f = u % 9.2, fer = (z > 11 && z < 18) || (z > 55 && z < 62); return { c: x === l - 1 || z > 68 ? [40, 20, 30] : fer && u < 40 ? (z % 11 === 6 ? [104, 106, 112] : [64, 65, 79]) : f < 46 / l ? [54, 32, 44] : (x * 5 + z * 3) % 7 < 3 ? [94, 54, 54] : [122, 70, 60] }; } if (z > 67 || x > 44) return { c: [46, 26, 34] };
  if (z < 7) return { c: mel([120, 62, 44], OR, z % 3 === 0 ? .2 : .55), e: .3 }; return { c: lueur(Math.hypot((x - 27) / 40, (z - 26) / 54)), e: z % 17 === 0 && x > 34 ? .3 : .42 };
}));
/** `k` 0 : à peine entrouverte, 1 : grande ouverte */
export const battant = (k: number) => OUVERTE[Math.min(3, Math.floor(k * 4))]!;
export const porteOuverte = (n: 0 | 1): DrawSprite => ({ frame: battant(0), x: S.x[n] + 203, y: FACADE + 1, z: S.palier + 1, alpha: 0, cloth: true });
/** Quelqu'un tient une lampe derrière notre porte : le jour passe sous elle, et entre deux planches. C'est la face du bois : qui s'y appuie le bouche. */
const RAIS = image(46, 64, (x, z) => (z < 1 ? { c: mel(OR, CLAIR, Math.abs(x - 26) < 12 ? 1 : .3), e: 1 } : (x === 28 && z > 2 && z < 61 && z % 19 !== 4) || (x === 37 && z > 9 && z < 40 && z % 7 !== 0) ? { c: x === 28 ? OR : mel(ORNUIT, OR, .5), e: .9 } : null));
export const rais = (): DrawSprite => ({ frame: RAIS, x: PLAN.maison.porte + 23, y: PLAN.haut + 1, z: 0, alpha: 0, cloth: true });
/** Le dernier barreau de l'échelle, en trois états : entier, ce qui en reste au montant, et le bout qui tombe, d'un huitième de tour en huitième. Au point près, le moignon est celui du puits. */
const E = G.ladder, BOIS: RGB[] = [[92, 54, 54], [172, 116, 76], [208, 156, 100]], veine = (x: number, k: number): RGB => mel(BOIS[k]!, BOIS[0]!, (x * 7) % 5 === 0 ? .3 : 0);
const ENTIER = image(E.half * 2 - 4, 3, (x, z) => ({ c: veine(x, z) }));
const MOIGNONS = [.1, .42, .14, .28, .22].map(p => image(15, 10, (x, z) => { const k = z - 7 + Math.round((x + 2) * p); return k < 0 || k > 2 || (x > 12 && k !== 14 - x) ? null : { c: veine(x, k) }; }));
const BOUTS = [0, 1, 2, 3].map(n => image(13, 13, (x, z) => { const c = Math.cos(n * Math.PI / 4), s = Math.sin(n * Math.PI / 4), u = (x - 6) * c + (z - 6) * s, v = (z - 6) * c - (x - 6) * s; return Math.abs(u) > 5.6 || Math.abs(v) > 1.4 ? null : { c: veine(Math.round(u) + 6, Math.max(0, Math.min(2, Math.round(v) + 1))) }; }));
const pose = (frame: DrawSprite['frame'], x: number, z: number): DrawSprite => ({ frame, x: E.x + PLAN.chute.dx + x, y: PLAN.bas + 4, z, cloth: true });
export const barreau = () => pose(ENTIER, 0, E.z0 + 6);
/** `n` : 0 à l'instant où il casse, 4 quand il ne bouge plus */
export const moignon = (n: number) => MOIGNONS[n]!;
export const bout = (n: number) => BOUTS[n % 4]!;
export const debris = (): [DrawSprite, DrawSprite] => [pose(MOIGNONS[0]!, -6, E.z0 - 1), pose(BOUTS[0]!, 7, E.z0 + 1)];
/** La gueule de la galerie quand une lampe y est posée : sans cette lueur, celui qui descend n'y serait que du noir sur du noir. */
const { half: DEMI, top: CLEF, z: SEUIL } = G.gallery;
const GUEULE = image(DEMI * 2, CLEF - SEUIL, (x, z) => { const u = (x + .5 - DEMI) / DEMI; return SEUIL + z > CLEF - DEMI + DEMI * Math.sqrt(1 - u * u) ? null : { c: mel([26, 12, 30], lueur(.12 + Math.hypot((x - DEMI - 14) / 52, (z - 4) / 46)), .86), e: .3 }; });
export const gueule = (): DrawSprite => ({ frame: GUEULE, x: PLAN.galerie.x, y: PLAN.bas + 1, z: SEUIL, cloth: true });
