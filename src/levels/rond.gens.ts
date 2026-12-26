/** Ceux qui sont venus. Une ligne par personne : où elle s'accoude, à quelle taille, quand on la voit. Le corps et le visage sont sculptés par tools/rooms/rond.gens.ts, dans le même ordre. */
export interface Place {
  id: string;
  /** angle autour du rond (degrés, 0 à droite, 90 en bas) ; recul du coude derrière le bord, px (négatif : penché dedans) ; hauteur d'une tête, px ; roulis en plus (radians) */
  a: number; recul: number; px: number; rot?: number;
  /** 0..1 : quand son visage sort de l'ombre. `fond` : jusqu'où on le verra (1 = autant qu'on verra jamais quelqu'un) */
  vu: number; fond: number;
  /** on voit son souffle dans le froid */ buee?: boolean;
  /** ce qu'il fait de temps en temps, quand personne ne fait rien d'autre */
  boucle?: boolean;
}
/** Une personne par ligne dans la planche : au repos, qui inspire, les douze images de son geste, les deux où elle s'incline, les dix de son départ. Le centre de la case est à PIED têtes au-dessus de la pierre. */
export const CASE = 96, IMAGES = 26, PIED = 1.05, SALUT = 14, DEPART = 16;
/** Sens de la personne dans l'image : le haut vers le milieu du ciel, un peu redressé sur les côtés, comme on se tient. */
export const sens = (q: { a: number; rot?: number }) => { const d = ((90 - q.a + 540) % 360) - 180; return -d * Math.PI / 180 * .92 + (q.rot ?? 0); };
/** Du plus loin au plus près : l'ordre où on les peint. Quatre groupes, quelqu'un seul, et du vide entre eux. */
export const PLACES: Place[] = [
  { id: 'loin', a: 148, recul: 2, px: 19, vu: .9, fond: .6 },
  { id: 'chignon', a: 131, recul: -4, px: 27, vu: .1, fond: 1, buee: true },
  { id: 'barbu', a: 109, recul: -3, px: 30, vu: .25, fond: 1.05 },
  { id: 'epaule', a: 88, recul: -2, px: 25, vu: .55, fond: .85 },
  { id: 'garcon', a: 66, recul: -8, px: 25, vu: 0, fond: 1.05, buee: true },
  { id: 'ronde', a: 18, recul: 3, px: 21, vu: .85, fond: .65 },
  { id: 'maigre', a: 43, recul: 2, px: 23, vu: .75, fond: .8, buee: true },
  { id: 'vieille', a: 30, recul: -6, px: 27, vu: .15, fond: 1.05 },
  { id: 'nu', a: 1, recul: -2, px: 26, vu: .6, fond: .95, boucle: true },
  { id: 'jeune', a: 222, recul: 0, px: 23, vu: .8, fond: .75 },
  { id: 'profil', a: 203, recul: 1, px: 25, vu: .5, fond: .9 },
  { id: 'ciel', a: 176, recul: -3, px: 25, vu: .4, fond: 1, buee: true },
  { id: 'face3', a: 285, recul: 4, px: 19, vu: 1, fond: .5 },
  { id: 'face2', a: 318, recul: 1, px: 20, vu: 1, fond: .45 },
  { id: 'face1', a: 301, recul: -2, px: 24, vu: .9, fond: .6 },
  { id: 'seul', a: 253, recul: 1, px: 21, vu: .95, fond: .7 },
];
/** Image, durée (s), part du chemin faite pendant ce temps (rien : il est sur place). */
export type Temps = readonly [number, number, number?];
/** Où l'on en est d'une suite après `u` secondes : l'image, et le chemin déjà fait ; null quand elle est finie. On n'avance pas d'un pas égal : le poids passe d'un pied sur l'autre. */
export function suivre(suite: readonly Temps[], u: number): [number, number] | null {
  let fait = 0; for (const [im, d, pas = 0] of suite) { if (u < d) { const k = Math.max(0, u / d); return [im, fait + pas * (.35 * k + .65 * k * k * (3 - 2 * k))]; } u -= d; fait += pas; } return null;
}
/**
 * S'EN ALLER. Images, à partir de DEPART : 0 il s'appuie, 1 il se redresse, 2 debout, 3 l'épaule tourne, 4 la tête aussi, 5 un dernier regard, 6 les paupières dessus, 7 le dos, 8 et 9 un pas, l'autre.
 * `de` : secondes après le premier départ ; `vers` : l'épaule par où il se tourne. Le corps et la tête vont ensemble, et personne ne s'en va comme un autre.
 */
export interface Depart { de: number; vers: 1 | -1; suite: readonly Temps[] }
/** Quatre pas (ou `n`) pour passer derrière la pierre. */
const pas = (d: number, n = 4, chemin = 1, premier = 8): Temps[] => Array.from({ length: n }, (_, i) => [i % 2 ? 17 - premier : premier, d, chemin / n]);
export const DEPARTS: Record<string, Depart> = {
  // ceux d'en face, qu'on voyait mal : ils ne s'attardent pas
  face3: { de: 0, vers: 1, suite: [[0, .35], [1, .3], [2, .5], [4, .35], [7, .25], ...pas(.42)] },
  face2: { de: .8, vers: -1, suite: [[0, .3], [1, .3], [2, .3], [5, .8], [7, .25], ...pas(.4)] },
  loin: { de: 1.5, vers: 1, suite: [[1, .3], [2, .6], [3, .4], [4, .3], [7, .2], ...pas(.44, 3)] },
  ronde: { de: 2.3, vers: 1, suite: [[0, .4], [1, .4], [2, .3], [5, .9], [6, .2], [7, .25], ...pas(.4)] },
  // il est déjà parti, et il se retourne
  jeune: { de: 3.1, vers: -1, suite: [[1, .25], [2, .3], [4, .25], [7, .2], ...pas(.36, 2, .3), [5, 1], [7, .25], ...pas(.36, 3, .7)] },
  // lui regarde longtemps, debout, et ne se retourne pas
  maigre: { de: 3.9, vers: -1, suite: [[0, .35], [1, .35], [2, 1.3], [3, .3], [4, .3], [7, .25], ...pas(.42)] },
  face1: { de: 4.7, vers: -1, suite: [[0, .3], [1, .35], [2, .4], [3, .35], [5, .7], [4, .2], [7, .2], ...pas(.42, 4, 1, 9)] },
  // le vieux s'y reprend à deux fois pour se lever
  profil: { de: 4.9, vers: 1, suite: [[0, .5], [1, .25], [0, .4], [1, .5], [2, .5], [5, .8], [7, .35], ...pas(.5)] },
  seul: { de: 6, vers: 1, suite: [[1, .3], [2, .7], [5, .8], [6, .5], [7, .25], ...pas(.42)] },
  // son dernier regard est pour le ciel
  ciel: { de: 6.6, vers: 1, suite: [[0, .35], [1, .4], [2, .35], [3, .25], [5, 1.3], [6, .4], [4, .25], [7, .25], ...pas(.42)] },
  nu: { de: 7.6, vers: 1, suite: [[0, .35], [1, .35], [2, .45], [5, .9], [6, .22], [5, .35], [7, .3], ...pas(.42)] },
  // il se réveille, regarde celui qui l'a porté, puis nous
  epaule: { de: 7.9, vers: -1, suite: [[0, .7], [1, .4], [2, .4], [4, .8], [5, .8], [7, .25], ...pas(.4, 4, 1, 9)] },
  chignon: { de: 8.6, vers: -1, suite: [[0, .4], [1, .35], [2, .4], [3, .3], [5, 1.1], [6, .25], [4, .2], [7, .25], ...pas(.4)] },
  vieille: { de: 8.9, vers: 1, suite: [[0, .55], [1, .5], [2, .4], [5, 1], [6, .35], [7, .35], ...pas(.5)] },
  barbu: { de: 10, vers: -1, suite: [[0, .35], [1, .4], [2, .4], [5, .8], [6, .22], [7, .3], ...pas(.42)] },
  // le petit dormait : il voit qu'il est seul, reste encore, et court
  garcon: { de: 9.6, vers: 1, suite: [[0, .5], [1, .5], [4, .5], [5, 1.9], [6, .16], [5, .7], [7, .18], ...pas(.24)] },
};
/** Combien de temps ils mettent tous à venir, puis à partir, s. */
export const VENIR = 15, PARTIR = 15;
/**
 * VENIR, dans le noir : les mêmes images à l'envers. Il marche vers le bord, face à nous, s'arrête, pose sa cloche et s'accoude. `de` : secondes après `ETOILES.venus`, pour que sa tête passe la pierre à son heure ; `vers` : l'épaule du côté d'où il vient.
 */
const marche = (d: number, n = 3, chemin = 1, autre = 2): Temps[] => Array.from({ length: n }, (_, i) => [i % 2 ? autre : 3, d, chemin / n]);
/** Avec une cloche au bout du bras : elle ne sort de derrière la pierre qu'au dernier moment, quand il la hisse. */
const charge = (d: number): Temps[] => marche(d, 3, 1, 4);
export const ARRIVEES: Record<string, Depart> = {
  // la première : on ne l'attendait pas, elle non plus
  chignon: { de: 0.8, vers: -1, suite: [...marche(.5, 2, .72), [2, .4], [3, .4, .28], [2, .3], [1, .35], [0, .35]] },
  // de petits pas, et du mal à se pencher
  vieille: { de: 3.05, vers: 1, suite: [...marche(.42, 5), [2, .3], [1, .55], [0, .55]] },
  // à l'écart : il s'arrête avant le bord, hésite, puis vient
  seul: { de: 4.45, vers: 1, suite: [...marche(.45, 2, .6), [2, .9], ...marche(.45, 2, .4), [1, .35], [0, .3]] },
  barbu: { de: 5.05, vers: -1, suite: [...marche(.52), [2, .25], [1, .4], [0, .35]] },
  ciel: { de: 5.75, vers: 1, suite: [...marche(.44), [4, .3], [2, .35], [1, .3], [0, .35]] },
  // il arrive en courant, et s'endort
  garcon: { de: 6.5, vers: 1, suite: [...marche(.2, 6), [2, .3], [4, .4], [1, .35], [0, .7]] },
  nu: { de: 6.35, vers: 1, suite: [...charge(.42), [2, .4], [1, .3], [0, .4]] },
  maigre: { de: 6.7, vers: 1, suite: [...marche(.4, 4), [2, .5], [1, .3], [0, .3]] },
  epaule: { de: 7.2, vers: 1, suite: [...charge(.46), [2, .4]] },
  face1: { de: 7.8, vers: 1, suite: [...charge(.42), [2, .3], [1, .3], [0, .25]] },
  jeune: { de: 8.5, vers: -1, suite: [...marche(.3, 4), [2, .3], [1, .25], [0, .3]] },
  // le vieux cherche où s'asseoir
  profil: { de: 8.6, vers: 1, suite: [...charge(.5), [4, .4], [2, .35], [1, .4], [0, .45]] },
  ronde: { de: 9.55, vers: 1, suite: [...charge(.42), [2, .35], [1, .25], [0, .35]] },
  face2: { de: 10.15, vers: -1, suite: [...marche(.34, 4), [1, .35], [0, .3]] },
  loin: { de: 10.5, vers: 1, suite: [...marche(.46, 3), [2, .4], [1, .3], [0, .25]] },
  face3: { de: 11.3, vers: 1, suite: [...marche(.42), [2, .3], [1, .3], [0, .3]] },
};
/** L'heure de l'image (`Etat.t`) où la nuit s'ouvre. */
export const VEILLE = 60;
/**
 * CE QUI SE PASSE pendant la veillée : un seul mouvement à la fois, et l'oeil sait toujours où aller. `de` : secondes depuis que la nuit s'est ouverte.
 * `avant` : l'image tenue jusque-là, et à combien de px de sa place (vers sa droite) ; `suite` l'y ramène. Quand l'aube vient, tout le monde est au repos, à sa place.
 */
export interface Geste { id: string; de: number; suite: readonly Temps[]; avant?: { image: number; px: number }; /** même quand il se tient immobile, personne d'autre ne bouge */ seul?: boolean }
export const VEILLEE: readonly Geste[] = [
  // elle s'essuie la joue
  { id: 'vieille', de: 30.5, suite: [[2, .22], [3, .3], [4, 1.1], [5, .5], [6, .9], [3, .3], [2, .25]] },
  // elle quittait des yeux le fond pour le ciel : elle les baisse vers nous, et reste
  { id: 'ciel', de: 35.2, suite: [[2, .3], [3, .24], [4, .24], [5, .3], [6, 4], [5, .3], [4, .3], [3, .3], [2, .35]] },
  // il serre sa cloche contre lui, deux fois
  { id: 'barbu', de: 42.6, suite: [[2, .28], [3, .3], [4, .45], [5, 1.3], [6, .5], [5, 1.2], [3, .35], [2, .35]] },
  // celui d'à côté vient poser la tête sur son épaule ; il n'en bougera plus
  { id: 'epaule', de: 47.9, suite: [[7, .2], [8, .2], ...[6, 8, 6, 8].map((i): Temps => [i, .38, .25]), [7, .28], [2, .3], [3, .3], [4, .35], [5, .4]], avant: { image: 7, px: 12 } },
  // une étoile file : un seul la voit
  { id: 'jeune', de: 54.4, suite: [[2, .2], [3, .2], [4, .3], [5, 2.6], [4, .35], [3, .35], [2, .35]] },
  // on soulève un petit pour qu'il voie : pris sous les bras, l'effort, il est assis ; il regarde le ciel, puis le fond. On ne bouge plus, mais on respire
  { id: 'nu', de: 59, suite: [[3, .3], [4, .42], [5, .4], [6, .24], [7, .22], [8, .8], [9, .9], [8, .4], [10, .2], [11, .9], [12, 1], [11, .4], [13, .2], [11, .5], [7, .26], [6, .26], [5, .3], [4, .3], [3, .3]], seul: true },
];
/** Quelqu'un fait-il déjà quelque chose de lui-même entre `a` et `b` ? Une pose tenue ne compte pas. */
export const occupe = (a: number, b: number) => VEILLEE.some(g => { let u = g.de; const change = [u, ...g.suite.map(([, d]) => (u += d))]; return g.seul || g.avant ? a < u && b > g.de : change.some(q => q > a && q < b); });
/** Est-ce lui ? On ne lui demande rien de plus. */
export const enTrain = (id: string, t: number) => VEILLEE.some(g => g.id === id && t > g.de - 3 && t < g.de + g.suite.reduce((s, [, d]) => s + d, 0));
/** À qui de répondre quand on fait un geste : de ceux qu'on voit le mieux, chacun son tour. */
export const REPONDENT = ['chignon', 'vieille', 'nu', 'barbu', 'ciel', 'profil', 'maigre', 'jeune'] as const;
/** Ceux du soir, qui tirent le bronze : on ne voit d'eux que le contre-jour. À la suite dans la même planche, au bord de l'autre vue. */
export const GUETTEURS: { id: string; a: number; recul: number; px: number; rot?: number; vient: number }[] = [
  { id: 'fele', a: -106, recul: 0, px: 12.5, vient: 0 }, { id: 'guet1', a: -17, recul: 0, px: 11.5, vient: .2 }, { id: 'guet2', a: 33, recul: 0, px: 12, vient: .35 },
];
/** Leurs mains, quand la lèvre arrive : `a` place autour du rond, `px` longueur de la main, `cote` quel pouce, `ouvre` doigts écartés, `tourne` radians. La dernière est celle qui dit d'attendre. */
export const CASE_MAIN = 64;
export const MAINS: { a: number; px: number; cote: 1 | -1; ouvre: number; tourne?: number }[] = [
  { a: -121, px: 13, cote: 1, ouvre: .7 }, { a: -90, px: 13, cote: -1, ouvre: .8, tourne: .1 }, { a: -31, px: 13, cote: 1, ouvre: .75 }, { a: -3, px: 13, cote: -1, ouvre: .7 }, { a: 20, px: 13, cote: 1, ouvre: .8 }, { a: 47, px: 13, cote: -1, ouvre: .7 },
  { a: -88, px: 15, cote: -1, ouvre: 1.2, tourne: .12 },
];
