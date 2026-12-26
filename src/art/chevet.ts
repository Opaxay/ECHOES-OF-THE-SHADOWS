/**
 * AU CHEVET DU PETIT LIT : ce que le jeu et le peintre (tools/chars/gardiens_lit.ts) doivent savoir l'un de l'autre. Il est à genoux à la tête du lit, tourné vers elle, et tout le lit reste visible devant lui.
 * Distances en px du monde depuis ses pieds (x vers l'est, y vers nous), hauteurs en px, instants en s depuis le début du clip.
 */
const doux = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
/** Le drap : d'où il part et où il s'arrête, le long du lit ; combien d'images entre les deux ; quand ses doigts le tirent. */
const DRAP = { de: 57, a: 39, n: 7, tire: .7, monte: 1.7 } as const;
export const CHEVET = {
  /** le côté où il regarde, rad (0 l'est, vers la droite sur l'image) */ cap: -.6,
  /** l'oreiller, le dessus du matelas, celui de l'oreiller */ oreiller: { x: 31, y: -11 }, matelas: 13, tete: 17, /** la petite cloche posée dessus : sa hauteur */ cloche: 12,
  /** il tâte : quand sa main se pose, sur l'oreiller, puis plus loin, puis au bout de son bras */ tate: [.6, 1.3, 2] as readonly number[],
  drap: DRAP, /** il remonte le drap, l'appuie, puis sa main se pose sur l'oreiller */ borde: { appuie: 2, pose: 2.9 },
  /** l'heure sonne : il lève la tête, une demi-seconde passe, puis il s'incline, sa main quitte l'oreiller, et y revient */ salue: { lache: .75, revient: 2.6 },
  fps: 10, n: { agenouille: 11, tate: 36, releve: 12, borde: 36, endort: 22, veille: 16, salue: 34, serre: 13 },
} as const;
/** Où en est le bord du drap `s` après le début de `chevet_borde` : 0 en bas, 1 au menton. Les doigts et l'étoffe lisent la même chose, image par image. */
export const drapA = (s: number) => doux((Math.floor(s * CHEVET.fps + 1e-6) / CHEVET.fps - DRAP.tire) / (DRAP.monte - DRAP.tire));
/** L'image du drap à cet instant, et sa place le long du lit. */
export const drapImage = (s: number) => Math.round(drapA(s) * (DRAP.n - 1));
export const drapX = (i: number) => DRAP.de + (DRAP.a - DRAP.de) * i / (DRAP.n - 1);
