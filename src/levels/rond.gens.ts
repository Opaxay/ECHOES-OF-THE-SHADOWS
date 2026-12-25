/** Ceux qui sont venus. Une ligne par personne : où elle s'accoude, à quelle taille, quand on la voit. Le corps et le visage sont sculptés par tools/rooms/rond.gens.ts, dans le même ordre. */
export interface Place {
  id: string;
  /** angle autour du rond (degrés, 0 à droite, 90 en bas) ; recul du coude derrière le bord, px (négatif : penché dedans) ; hauteur d'une tête, px ; roulis en plus (radians) */
  a: number; recul: number; px: number; rot?: number;
  /** 0..1 : son tour d'arriver ; quand son visage sort de l'ombre ; son tour de repartir. `fond` : jusqu'où on le verra (1 = autant qu'on verra jamais quelqu'un) */
  vient: number; vu: number; part: number; fond: number;
  /** on voit son souffle dans le froid */ buee?: boolean;
  /** ce qu'il fait de temps en temps, quand personne ne fait rien d'autre */
  boucle?: boolean;
}
/** Une personne par ligne dans la planche : au repos, qui inspire, les six images de son geste, puis les deux où elle s'incline. Le centre de la case est à PIED têtes au-dessus de la pierre. */
export const CASE = 96, IMAGES = 10, PIED = 1.05, SALUT = 8;
/** Sens de la personne dans l'image : le haut vers le milieu du ciel, un peu redressé sur les côtés, comme on se tient. */
export const sens = (q: { a: number; rot?: number }) => { const d = ((90 - q.a + 540) % 360) - 180; return -d * Math.PI / 180 * .92 + (q.rot ?? 0); };
/** Du plus loin au plus près : l'ordre où on les peint. Quatre groupes, quelqu'un seul, et du vide entre eux. */
export const PLACES: Place[] = [
  { id: 'loin', a: 148, recul: 2, px: 19, vient: .8, vu: .9, part: .1, fond: .6 },
  { id: 'chignon', a: 131, recul: -4, px: 27, vient: 0, vu: .1, part: .8, fond: 1, buee: true },
  { id: 'barbu', a: 109, recul: -3, px: 30, vient: .36, vu: .25, part: .92, fond: 1.05 },
  { id: 'epaule', a: 88, recul: -2, px: 25, vient: .52, vu: .55, part: .7, fond: .85 },
  { id: 'garcon', a: 66, recul: -8, px: 25, vient: .44, vu: 0, part: 1, fond: 1.05, buee: true },
  { id: 'ronde', a: 18, recul: 3, px: 21, vient: .72, vu: .85, part: .2, fond: .65 },
  { id: 'maigre', a: 43, recul: 2, px: 23, vient: .5, vu: .75, part: .36, fond: .8, buee: true },
  { id: 'vieille', a: 30, recul: -6, px: 27, vient: .2, vu: .15, part: .76, fond: 1.05 },
  { id: 'nu', a: 1, recul: -2, px: 26, vient: .46, vu: .6, part: .62, fond: .95, boucle: true },
  { id: 'jeune', a: 222, recul: 0, px: 23, vient: .62, vu: .8, part: .28, fond: .75 },
  { id: 'profil', a: 203, recul: 1, px: 25, vient: .66, vu: .5, part: .46, fond: .9 },
  { id: 'ciel', a: 176, recul: -3, px: 25, vient: .4, vu: .4, part: .56, fond: 1, buee: true },
  { id: 'face3', a: 285, recul: 4, px: 19, vient: .88, vu: 1, part: 0, fond: .5 },
  { id: 'face2', a: 318, recul: 1, px: 20, vient: .76, vu: 1, part: .06, fond: .45 },
  { id: 'face1', a: 301, recul: -2, px: 24, vient: .58, vu: .9, part: .4, fond: .6 },
  { id: 'seul', a: 253, recul: 1, px: 21, vient: .28, vu: .95, part: .5, fond: .7 },
];
/** L'heure de l'image (`Etat.t`) où la nuit s'ouvre. */
export const VEILLE = 60;
/**
 * CE QUI SE PASSE pendant la veillée : un seul mouvement à la fois, et l'oeil sait toujours où aller. `de` : secondes depuis que la nuit s'est ouverte ; `suite` : image, durée.
 * `avant` : l'image tenue jusque-là, et à combien de px de sa place (vers sa droite) ; il la rejoint pendant le premier temps. Quand l'aube vient, tout le monde est au repos, à sa place.
 */
export interface Geste { id: string; de: number; suite: readonly (readonly [number, number])[]; avant?: { image: number; px: number; marche: number }; /** même quand il se tient immobile, personne d'autre ne bouge */ seul?: boolean }
export const VEILLEE: readonly Geste[] = [
  // elle s'essuie la joue
  { id: 'vieille', de: 30.5, suite: [[2, .22], [3, .3], [4, 1.1], [5, .5], [6, .9], [3, .3], [2, .25]] },
  // elle quittait des yeux le fond pour le ciel : elle les baisse vers nous, et reste
  { id: 'ciel', de: 35.2, suite: [[2, .3], [3, .24], [4, .24], [5, .3], [6, 4], [5, .3], [4, .3], [3, .3], [2, .35]] },
  // il serre sa cloche contre lui, deux fois
  { id: 'barbu', de: 42.6, suite: [[2, .28], [3, .3], [4, .45], [5, 1.3], [6, .5], [5, 1.2], [3, .35], [2, .35]] },
  // celui d'à côté vient poser la tête sur son épaule ; il n'en bougera plus
  { id: 'epaule', de: 47.9, suite: [[7, 2.2], [2, .3], [3, .3], [4, .35], [5, .4]], avant: { image: 7, px: 12, marche: 2.2 } },
  // une étoile file : un seul la voit
  { id: 'jeune', de: 54.4, suite: [[2, .2], [3, .2], [4, .3], [5, 2.6], [4, .35], [3, .35], [2, .35]] },
  // on soulève un petit pour qu'il voie ; il regarde le ciel, puis le fond
  { id: 'nu', de: 59.2, suite: [[3, .55], [4, .3], [5, .3], [6, 2], [7, 3.4], [5, .35], [4, .3], [3, .45]], seul: true },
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
