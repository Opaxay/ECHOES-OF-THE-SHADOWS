/**
 * LES MARQUES. Là où un lieu se souvient, son mur est blessé, et chaque fois autrement : une fente, une brique partie, une planche cassée, des coups d'ongle. Rien n'est posé dessus, tout est pris dans la matière qu'il y a là : les cotes suivent ses joints et ses planches.
 * Chacune ressemble un peu à ce qu'on va voir, assez pour qu'on y repense après, pas assez pour qu'on le devine avant : c'est une blessure d'abord, une image ensuite.
 * Ce qu'elles ont en commun n'est pas un dessin : c'est qu'au fond, quelque chose luit. Voir gravures.ts.
 * Coordonnées : px depuis le milieu de la marque, x vers la droite, z vers le haut.
 */
type P = readonly [number, number];
export type Coup =
  /** une fente, large de `e` px à chaque bout et au milieu ; elle tremble un peu */
  | { f: readonly P[]; e: readonly [number, number, number]; droit?: true }
  /** ce qui manque jusqu'au noir */
  | { t: readonly P[] }
  /** la surface est tombée : on voit ce qu'il y avait dessous. `ton` : sa clarté ; `sous` : des pierres (largeur, hauteur, décalage) ou des lattes */
  | { p: readonly P[]; ton?: number; sous?: readonly ['pierre' | 'latte', number, number, number] }
  /** un éclat clair : bois frais, fil, plâtre soulevé */
  | { l: readonly P[]; e?: number };

const rond = (x: number, z: number, r: number, k = 1): P[] => Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2, q = r * (1 + .16 * Math.sin(a * 3 + x) + .1 * Math.sin(a * 2 + z)); return [x + q * Math.cos(a), z + q * k * Math.sin(a)] as const; });

export const MARQUES = {
  // ── I ──
  /** trois éclats de moins en moins gros, et entre eux un cheveu de fente en arc, qui ne les touche pas : quelque chose de rond a rebondi là */
  rebonds: [{ p: rond(-10, 5, 8), ton: .82 }, { t: rond(-10, 5, 5.4, .96) }, { f: [[-3, 11.6], [.6, 12.4], [3.6, 8]], e: [.5, .7, .5] }, { p: rond(5, -3, 5.4), ton: .84 }, { t: rond(5, -3, 3.4, .96) }, { f: [[9, 2.6], [11, 2.4], [12.6, -2.6]], e: [.5, .7, .5] }, { t: rond(14, -10, 2.2, .96) }],
  /** deux longues fentes debout, des joints partis entre elles ; en bas il en manque, et un montant s'arrête avant l'autre */
  barreaux: [{ f: [[-6, 18], [-6.8, 8], [-5.8, 0], [-6.8, -9], [-6, -17]], e: [1, 2.6, .8] }, { f: [[6, 19], [5.6, 9], [6.6, 1], [6, -4]], e: [1, 2.6, .8] }, { f: [[-6, 12], [0, 12.6], [6, 12]], e: [2, 2.4, 2] }, { f: [[-6, 5], [0, 4.4], [6, 5]], e: [2, 2.4, 2] }, { f: [[-6, -2.4], [-2, -3.4]], e: [2.4, 1.8, .8] }, { f: [[6.4, -2.2], [3, -3.6]], e: [2.2, 1.7, .8] }, { t: [[1, -14], [5, -11.6], [5.6, -13], [2, -15.6]] }],
  /** un creux usé en forme d'écuelle, dans la lèvre du tambour ; il en coule encore une goutte */
  ecuelle: [{ p: [[-12, 5], [12, 5], [10.6, 1], [-10.6, 1]], ton: 1.22 }, { t: [[-10, 2.4], [10, 2.4], [8.4, -2.4], [4, -6.4], [-4, -6.4], [-8.4, -2.4]] }, { f: [[7.6, 0], [9.4, -5], [9, -10]], e: [1.8, 1.1, .7] }, { t: rond(9, -12.6, 1.8) }],
  /** le plâtre est parti en cloche, et dessous un petit creux en goutte, pointe en l'air */
  eteignoir: [{ p: [[-8.4, 1], [-6, 4], [-4.8, 10], [-2.4, 13.6], [2.2, 13.8], [4.6, 10], [6, 4], [8.6, 1.4]], ton: .7 }, { f: [[-8.8, 1.4], [-1, .4], [9, 1.6]], e: [.8, 2.4, .8] }, { t: [[.4, -3], [3, -8], [2.2, -11.4], [0, -12.6], [-2.2, -11.4], [-2.8, -8]] }, { f: [[0, -12], [.8, -18]], e: [1.2, 1, .6] }],
  /** trois écuelles sur une même fente ; la dernière a versé */
  couverts: [{ f: [[-17, -4], [0, -3.4], [13, -4.2]], e: [1, 2, .9], droit: true }, { t: [[-15.6, 3], [-6.6, 3], [-8.4, -3], [-13.6, -3]] }, { t: [[-4.4, 3.2], [4.6, 3.2], [2.8, -3], [-2.6, -3]] }, { p: [[6, 7], [14, 9], [15, -3], [7, -3]], ton: .74 }, { t: [[6.4, 5], [8.6, -2.6], [13.6, .4], [12, 6.6]] }],
  /** une fente debout, une plus courte en face, et entre les deux un creux qui ploie, comme on use un lit ; un rond, là où va la tête */
  chevet: [{ f: [[-13, 11], [-13.4, 1], [-13, -11]], e: [1, 2.6, .8] }, { f: [[-13, -2.4], [-1, -5], [12, -2.8]], e: [2.2, 4.4, 2.2] }, { f: [[12, 2], [12.4, -4], [12.8, -9]], e: [.8, 2, .6] }, { t: rond(-7.6, 1, 2.7) }, { l: [[-4, -1.4], [6, -1.4]] }],
  /** le plâtre a cuit et s'est soulevé en langues */
  langues: [{ p: [[-8, -10], [-11.4, -4], [-9.6, 5], [-7, 0], [-4.4, 6], [-1.6, 16], [1, 7], [3.4, 3], [6.4, 8], [9.6, 1], [10, -6], [6.4, -11]], ton: .54 }, { t: [[-4, -9], [-5.4, -3], [-2.6, 1], [-1.2, 8], [1.4, 0], [4.6, -3], [3.6, -9]] }, { l: [[-10, 3], [-9.4, 6.4]] }, { f: [[-1.6, 15], [0, 19], [-1, 23]], e: [1.2, .8, .5] }],
  /** un creux de la taille d'une paume, et ce que des doigts ont usé autour : on a poussé là, longtemps */
  paume: [{ p: rond(0, -4.6, 7), ton: .84 }, { t: rond(0, -5, 4.4) }, { f: [[-3.4, -2], [-6.4, 3], [-8, 6]], e: [2.2, 1.6, .6], droit: true }, { f: [[-1.6, -1], [-2.8, 5], [-3.4, 10]], e: [2.2, 1.8, .6], droit: true }, { f: [[1, -1], [1.4, 6], [1.8, 11.6]], e: [2.2, 1.8, .6], droit: true }, { f: [[3, -1.6], [5, 4], [6.2, 8]], e: [2.2, 1.6, .6], droit: true }, { f: [[4, -6], [7.6, -4], [9, -2.4]], e: [2.2, 1.6, .6], droit: true }],
  // ── II ──
  /** l'enduit s'est fendu en arc, autour d'une ancienne porte murée ; à hauteur de poing, un éclat */
  muree: [{ p: [[-6, -13], [-6.4, 4], [-3.6, 8], [0, 9.6], [3.6, 8], [6.4, 4], [6, -13]], ton: .84, sous: ['pierre', 6, 4, 2] }, { f: [[-7.4, -13], [-7.8, -2], [-6, 6.4], [0, 11], [6, 6.4], [7.8, -2], [7.4, -13]], e: [1.4, 3, 1.4] }, { t: rond(2.8, -1.6, 2) }, { f: [[-11, -13.4], [0, -13], [11, -13.6]], e: [.8, 2, .8], droit: true }],
  /** trois briques parties, large en haut, étroit en bas ; une fente en travers, qui plonge */
  barque: [{ t: [[-15, 5], [7.6, 5], [7.6, 0], [3.4, 0], [3.4, -4.6], [-10, -4.6], [-10, .2], [-15, .2]] }, { f: [[-2, 7], [6, 1.6], [14, -4.4]], e: [1.6, 1.8, 1.4], droit: true }, { t: [[12, -2], [17, -4.4], [15.4, -7.4], [11, -5]] }],
  /** un carré d'enduit tombé, une croix dedans, un seul carreau noir */
  croisee: [{ p: [[-9.4, 11], [9, 11.6], [9.4, -9], [-9, -9.6]], ton: .8 }, { f: [[0, 11], [-.4, 0], [.2, -9]], e: [1.6, 2.4, 1.6], droit: true }, { f: [[-9, 2], [0, 1.4], [9, 2.2]], e: [1.6, 2.4, 1.6], droit: true }, { t: [[1.6, 10], [8, 10.2], [8, 3.4], [1.6, 3.2]] }, { f: [[5, -9], [6.6, -14], [4, -19]], e: [2, 1.4, .7] }],
  /** un seul coup, et la fente qui en descend, de plus en plus mince */
  faible: [{ p: rond(0, 9, 7), ton: .8 }, { t: rond(0, 9, 4.2) }, { f: [[0, 6], [2, -1], [-1.4, -8], [.8, -18]], e: [3.4, 2, .5] }, { f: [[4, 11], [9, 14]], e: [1.6, 1.1, .6] }],
  // ── III ──
  /** des traits au couteau : trois grands serrés, qu'un trait barre, et un petit, à l'écart */
  ecart: [...[-15, -10, -5].map((x, i): Coup => ({ f: [[x + .5, 10 - (i % 2)], [x, 0], [x - .4, -8 + (i % 2)]], e: [1, 2.2, .9], droit: true })), { f: [[-19, -4], [-10, 1.6], [-1, 6.6]], e: [.9, 1.9, .8], droit: true }, { f: [[11, 1], [10.8, -4], [10.6, -8.6]], e: [1.1, 2.4, .9], droit: true }],
  /** le plâtre a lâché en tas ; dans le tas, des trous de toutes les tailles ; au-dessus, un creux en goutte, pointe en l'air */
  tas: [{ p: [[-17, -10], [-14, -6], [-11, -6.4], [-9, -1], [-5, 2.4], [-1, 1], [2, 2], [5, -3], [9, -3.4], [11, -7], [17, -10]], ton: .72 }, { t: rond(-4, -4, 3.2) }, { t: [[2.6, -9], [6, -3.8], [9.6, -9]] }, { t: [[-13, -9.4], [-12.4, -7], [-9, -7.4], [-8.6, -9.6]] }, { f: [[-17, -10.6], [0, -10], [17, -10.8]], e: [.8, 1.6, .8] }, { t: [[1.6, 19], [4.4, 13], [3.4, 9.6], [1, 8.4], [-1.4, 9.6], [-1.8, 13]] }],
  /** des crans au couteau dans la pierre, l'un au-dessus de l'autre ; le plus haut est le plus long */
  crans: [{ f: [[-7, 17], [-6.4, 2], [-7, -16]], e: [1, 2, .9], droit: true }, { f: [[-7, 9], [0, 9.2], [7, 9]], e: [3, 3, 1.2], droit: true }, { f: [[-7, 1], [-1, 1.2], [4, 1]], e: [2.4, 2.2, 1], droit: true }, { f: [[-7, -5], [-2, -5], [2, -5.2]], e: [2.4, 2, 1], droit: true }, { f: [[-7, -11], [-3, -11], [0, -11]], e: [2.2, 1.8, 1], droit: true }, { l: [[-5, 11.4], [6, 11.2]] }],
  /** deux fentes qui s'arrondissent autour d'un creux en goutte, comme deux mains ou deux pans qui le cachent */
  pans: [{ p: [[-3, 13], [-9, 8], [-12, -2], [-11, -12], [-5, -7.6], [0, -8.6], [5, -7.6], [11, -11], [12, -2], [9, 8], [3, 13]], ton: .8 }, { f: [[-2.4, 14], [-9.4, 7], [-12, -3], [-10.4, -15]], e: [1, 3.2, .8] }, { f: [[2.8, 13.4], [9.6, 7], [12, -3], [11, -13]], e: [1, 3.2, .8] }, { t: [[.3, 5], [3.4, -1], [2.7, -5], [0, -6.6], [-2.7, -5], [-3.3, -1]] }],
  // ── IV ──
  /** les planches ont cassé en croix */
  croix: [{ f: [[-13, 9.6], [-5, 3.4], [0, 0], [6, -5], [13, -10]], e: [1.4, 5, 1.4] }, { f: [[12, 10.4], [5, 4], [0, 0], [-6, -4.4], [-12, -10]], e: [1.4, 5, 1.4] }, { l: [[-9, 9], [-4, 5.4]] }, { l: [[4, 6.6], [9, 10]] }, { l: [[7, -3], [12, -6.6]] }],
  /** la toile s'est ouverte en deux bras et un corps ; à côté, quelques points d'une couture sans rien autour */
  accroc: [{ f: [[-17, 10], [-8, 6.6], [0, 5], [8, 6.8], [17, 11]], e: [1.2, 4.6, 1.2] }, { f: [[0, 5], [.8, -5], [0, -17]], e: [4.8, 3.8, 1.4] }, { l: [[-2.6, 0], [3.4, .8]] }, { l: [[-2.4, -7], [2.8, -6.2]] }, { l: [[12, -1], [14.6, -1]] }, { l: [[12.4, -5], [15, -5]] }, { l: [[12, -9], [14.6, -9]] }, { l: [[12.4, -13], [15, -13]] }],
  /** deux fentes se rejoignent en haut, comme une charpente ; dessous, au milieu, un petit creux debout */
  pignon: [{ f: [[-17, -6], [-11, 1], [-5, 6], [.6, 12]], e: [.7, 2.8, 2.4] }, { f: [[-1.4, 14], [1, 10.6], [6, 6], [11, 3]], e: [.8, 2.8, .7] }, { p: [[-4, -10], [-5, -4], [-1, -1], [3.6, -3], [4.6, -9.4]], ton: .8 }, { t: [[-2, -9], [-2.4, -4.4], [.2, -3], [2.4, -5], [2, -9.4]] }, { f: [[0, -9], [-1, -13], [1, -17]], e: [1.4, 1, .5] }],
  // ── plus loin ──
  /** des noeuds de bois partis, l'un après l'autre, en montant : un long, un court, un long */
  noeuds: [{ t: rond(-7, -7, 3, .62) }, { t: rond(-1.4, 0, 1.9, .8) }, { t: rond(5.4, 7, 3, .62) }, { f: [[-11, -8.6], [-7, -7], [-3, -8]], e: [.7, 1.4, .7] }, { f: [[1, 5.8], [5.4, 7], [10, 6]], e: [.7, 1.4, .7] }, { l: [[-9, -4.4], [-5, -4.2]] }, { l: [[3.4, 9.8], [7.4, 9.6]] }],
} satisfies Record<string, readonly Coup[]>;
export type Marque = keyof typeof MARQUES;
