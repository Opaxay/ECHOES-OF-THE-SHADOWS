/**
 * LES MARQUES. Là où un lieu se souvient, son mur est blessé, et chaque fois autrement : une fente, une brique partie, une planche cassée, des coups d'ongle. Rien n'est posé dessus, tout est pris dans la matière qu'il y a là : les cotes suivent ses joints et ses planches.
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
  /** la pierre s'est fendue d'un joint à l'autre */
  fente: [{ f: [[-2, 24], [-1, 17], [-4, 12], [0, 8], [-2, 3], [2, -1], [-3, -5], [-2, -11], [0, -17]], e: [1, 5.4, 1] }, { f: [[0, 8], [6, 6], [9, 7]], e: [2.4, 1.6, .8] }, { f: [[2, -1], [7, -3], [10, -8]], e: [2.6, 1.6, .8] }],
  /** un coin de bloc a sauté, sous le joint */
  coin: [{ p: [[-3, 12], [13, 12], [11, 6], [13, 1], [6, -4], [0, -1], [-3, 0]], ton: 1.22 }, { t: [[-2, 11], [9, 11], [7, 7], [8.5, 3.5], [3, .6], [1, 3.6], [-2, 3]] }, { f: [[3, 1], [5, -5], [2, -9], [4, -15]], e: [2.4, 1.8, .8] }],
  /** la lèvre d'un tambour de colonne, usée puis cassée */
  croissant: [{ p: [[-11, -3], [-6, 1], [-1, 4], [5, 3.4], [10, 0], [12, -4], [5, -7], [-4, -7.4]], ton: 1.2 }, { t: [[-9, -3], [-5, -.6], [-1, 1.8], [4, 1.4], [8, -1], [10, -3.6], [5, -5.6], [-3, -5.8]] }, { f: [[1, 1], [2, 7], [0, 12]], e: [2.2, 1.6, .8] }],
  /** un anneau de fer qu'on a arraché : son trou, le plâtre parti avec, et la griffe qu'il a laissée en tombant */
  applique: [{ p: [[-12, 8], [-7, 10], [-1, 7], [1, 2], [-3, -3], [-9, -2], [-12, 2]], ton: .78 }, { t: rond(-5.6, 3.2, 4) }, { f: [[-3, 2.4], [2, 0], [6, -5], [11, -7], [13, -12]], e: [2, 1.5, .6] }, { f: [[-7, 1], [-9, -4], [-8, -8]], e: [1.4, 1, .6] }],
  /** le plâtre est tombé : on voit les lattes */
  lattes: [{ p: [[-9, 10], [2, 12], [10, 5], [7, -2], [3, -6], [1, -13], [-4, -6], [-8, -1], [-7, 4]], ton: .62, sous: ['latte', 0, 4, 1] }, { t: [[-5, 5.4], [5, 5.6], [6, 3.6], [1, 2.6], [-4, 3]] }, { t: [[-4, 1.4], [3, 1.4], [2, -.6], [-3, -.6]] }],
  /** quatre ongles, de haut en bas */
  ongles: [{ f: [[-7.4, 9], [-8.4, 1], [-10, -7]], e: [1, 3, .7], droit: true }, { f: [[-2.6, 11.5], [-3.2, 1], [-4.6, -10]], e: [1.2, 3.4, .7], droit: true }, { f: [[2.4, 11], [2.2, 0], [1.2, -11]], e: [1.2, 3.4, .7], droit: true }, { f: [[7.4, 8.4], [7.2, 1], [6.8, -6]], e: [1, 2.8, .7], droit: true }],
  /** un clou tiré : le trou, et la langue de plâtre qu'il a emportée */
  clou: [{ p: [[-5, 11], [3, 11], [6.4, 4], [4, -4], [0, -13], [-3, -5], [-7, 3]], ton: .78 }, { t: [[-3, 9], [2, 9], [4, 5], [1.6, 1], [0, -6], [-1.6, 0], [-4, 4]] }, { f: [[-5, 9], [-10, 12]], e: [1.8, 1.3, .7] }],
  /** le mur s'est ouvert à partir du cadre de la porte */
  cadre: [{ f: [[9, 11], [4, 8], [1, 3], [-4, 2], [-7, -3], [-13, -5]], e: [5, 4, .8] }, { f: [[1, 3], [2, -4], [-1, -9], [0, -14]], e: [3, 2, .7] }, { l: [[8, 7.4], [4, 5]], e: 1 }],
  // ── II ──
  /** un trou de boulin : la poutre d'un échafaudage est restée là, puis on l'a retirée */
  boulin: [{ p: [[-8, 8], [0, 7], [8, 9], [9, 0], [7, -7], [0, -6], [-9, -8], [-8, 0]], ton: 1.2 }, { t: [[-5, 5], [5.4, 5.4], [5, -4.6], [-5.4, -4.4]] }],
  /** deux briques parties, l'une sur l'autre */
  briques: [{ t: [[.8, 7], [11.6, 7], [11.6, 2], [7.6, 2], [7.6, -3], [-6, -3], [-6, 1.8], [.8, 1.8]] }],
  /** une peau d'enduit tombée ; la pluie a creusé un joint */
  enduit: [{ p: [[-10, 5], [-6, 10], [1, 9], [6, 12], [10, 5], [8, -2], [11, -7], [3, -9], [-3, -6], [-9, -8], [-8, -1]], ton: .8, sous: ['pierre', 8, 4, 3] }, { t: [[-4, 3.2], [3.6, 3.2], [3.6, -.6], [-4, -.6]] }, { f: [[4, -8], [6, -13], [3, -17]], e: [2, 1.4, .7] }],
  /** entre deux plaies du mur, une déchirure les relie */
  suture: [{ f: [[4, 10], [0, 5], [6, 1], [1, -4], [5, -10]], e: [2.2, 4.4, 2.2] }, { f: [[6, 1], [11, 2], [15, 0]], e: [1.6, 1.1, .6] }, { f: [[1, -4], [-5, -5], [-9, -3]], e: [1.6, 1.1, .6] }],
  // ── III ──
  /** des traits comptés, le cinquième en travers */
  compte: [...[-14, -9.6, -5.2, -.8].map((x, i): Coup => ({ f: [[x + .5, 7 - (i % 2)], [x, 0], [x - .4, -7 + (i % 3)]], e: [.9, 1.9, .8], droit: true })), { f: [[-16.6, -5], [-7.4, .6], [2.4, 6]], e: [.9, 1.9, .8], droit: true }, { f: [[7.4, 6.4], [7, 0], [6.8, -6]], e: [.9, 1.9, .8], droit: true }, { f: [[12, 7], [11.8, 1], [11.4, -5]], e: [.9, 1.9, .8], droit: true }],
  /** le plâtre a lâché, les pierres d'avant regardent */
  pierres: [{ p: [[-12, 4], [-8, 9], [-1, 8], [5, 10], [12, 6], [11, -1], [13, -6], [5, -9], [-2, -7], [-9, -10], [-10, -3]], ton: .7, sous: ['pierre', 10, 6, 4] }, { t: [[-3, 4], [5, 4.4], [4.4, 0], [1, -1.4], [-3.4, -.6]] }],
  /** un pan de pilastre emporté, en travers des cannelures */
  cannelure: [{ p: [[-9, 10], [-2, 11], [5, 6], [3, 1], [7, -5], [1, -12], [-5, -10], [-9, -14]], ton: 1.25 }, { t: [[-9, 7], [-3, 8], [2, 4], [0, 0], [3.6, -4], [-1, -8.6], [-6, -7], [-9, -10]] }],
  /** le dossier d'une chaise a cogné là, deux fois, trois fois */
  dossier: [{ p: [[-10, 6], [0, 7], [10, 6.6], [9, 1.6], [-9, .6]], ton: 1.16 }, { f: [[-9, 3], [0, 4.2], [8.4, 4]], e: [1.8, 4.4, 1.4], droit: true }, { f: [[-7, -3.4], [1, -2.8], [9, -2.4]], e: [1.4, 3.8, 1.6], droit: true }, { f: [[2, -4], [3, -9], [1, -12]], e: [1.8, 1.4, .7] }],
  // ── IV ──
  /** deux planches cassées */
  planches: [{ t: [[-11, 5], [-7, 5.3], [8, 5.3], [6.4, 3.6], [10, 2.4], [7, .6], [13, -.6], [11, -3], [14, -5.6], [-1, -5.8], [1.6, -3.6], [-2.6, -2], [0, -.4], [-9, .2], [-6.4, 2], [-12, 3.4]] }, { l: [[7, 3], [12.6, 2.3]] }, { l: [[-13, 1.6], [-8, 1.2]] }, { l: [[-6, -3], [-1.6, -3.7]] }, { l: [[11.6, -2], [16, -1.6]] }],
  /** la couture d'une toile peinte s'est ouverte ; trois fils tiennent encore */
  couture: [{ t: [[.4, 16], [2, 9], [3.6, 2], [3, -5], [1.4, -11], [.4, -16], [-1, -10], [-3, -4], [-2.8, 3], [-1, 10]] }, { l: [[-3, 6], [2.6, 7.4]] }, { l: [[-3.4, -.6], [4, .6]] }, { l: [[-3, -7.4], [2.6, -6.4]] }, { l: [[4.4, 6], [5, 0], [4, -6]] }],
  /** quelque chose a frappé là, très fort, une fois */
  choc: [{ p: rond(0, 0, 7), ton: .8 }, { t: rond(0, 0, 3.7) }, ...([[14, 7], [4, 15], [-9, 12], [-15, -2], [-6, -13], [8, -12]] as const).map(([x, z], i): Coup => ({ f: [[x * .22, z * .22], [x * .6 + (i % 2 ? 1.4 : -1.4), z * .6], [x, z]], e: [2, 1.2, .6] })), { f: [[8, 4], [5, 8], [2, 9]], e: [.7, 1, .6] }, { f: [[-9, -1], [-8, -6], [-4, -8]], e: [.7, 1, .6] }],
  // ── plus loin ──
  /** un noeud de bois parti, et le fil qui a suivi */
  noeud: [{ t: rond(-1, 0, 4, .72) }, { f: [[-11, 1], [-5, .4], [-1, 0]], e: [.8, 1.8, 3] }, { f: [[-1, 0], [5, -.6], [10, .4]], e: [3, 1.8, .8] }, { l: [[-9, 2.6], [-4, 3.4]] }, { l: [[3, -3], [8, -2.4]] }],
} satisfies Record<string, readonly Coup[]>;
export type Marque = keyof typeof MARQUES;
