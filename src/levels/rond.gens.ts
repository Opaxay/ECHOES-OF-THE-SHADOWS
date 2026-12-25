/** Ceux qui sont venus. Une ligne par personne : où elle s'accoude, à quelle taille, quand on la voit. Le corps et le visage sont sculptés par tools/rooms/rond.gens.ts, dans le même ordre. */
export interface Place {
  id: string;
  /** angle autour du rond (degrés, 0 à droite, 90 en bas) ; recul du coude derrière le bord, px (négatif : penché dedans) ; hauteur d'une tête, px ; roulis en plus (radians) */
  a: number; recul: number; px: number; rot?: number;
  /** 0..1 : son tour d'arriver ; quand son visage sort de l'ombre ; son tour de repartir. `fond` : jusqu'où on le verra (1 = autant qu'on verra jamais quelqu'un) */
  vient: number; vu: number; part: number; fond: number;
  /** on voit son souffle dans le froid */ buee?: boolean;
  /** ce qu'il fait de temps en temps, ou une seule fois (`quand`, `dure` : horloge de l'image) */
  geste?: { boucle: true } | { boucle: false; quand: number; dure: number };
}
/** Une personne par ligne dans la planche : au repos, qui inspire, puis les deux images de son geste. Le centre de la case est à PIED têtes au-dessus de la pierre. */
export const CASE = 96, IMAGES = 4, PIED = 1.05;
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
  { id: 'vieille', a: 30, recul: -6, px: 27, vient: .2, vu: .15, part: .76, fond: 1.05, geste: { boucle: false, quand: 105, dure: 5 } },
  { id: 'nu', a: 1, recul: -2, px: 26, vient: .46, vu: .6, part: .62, fond: .95, geste: { boucle: true } },
  { id: 'jeune', a: 222, recul: 0, px: 23, vient: .62, vu: .8, part: .28, fond: .75, geste: { boucle: false, quand: 114.6, dure: 11 } },
  { id: 'profil', a: 203, recul: 1, px: 25, vient: .66, vu: .5, part: .46, fond: .9 },
  { id: 'ciel', a: 176, recul: -3, px: 25, vient: .4, vu: .4, part: .56, fond: 1, buee: true },
  { id: 'face3', a: 285, recul: 4, px: 19, vient: .88, vu: 1, part: 0, fond: .5 },
  { id: 'face2', a: 318, recul: 1, px: 20, vient: .76, vu: 1, part: .06, fond: .45 },
  { id: 'face1', a: 301, recul: -2, px: 24, vient: .58, vu: .9, part: .4, fond: .6 },
  { id: 'seul', a: 253, recul: 1, px: 21, vient: .28, vu: .95, part: .5, fond: .7 },
];
/** Ceux du soir, qui poussent le bronze : on ne voit d'eux que le contre-jour. À la suite dans la même planche, au bord de l'autre vue. */
export const GUETTEURS: { id: string; a: number; recul: number; px: number; rot?: number; vient: number }[] = [
  { id: 'fele', a: -106, recul: 0, px: 11, vient: 0 }, { id: 'guet1', a: -17, recul: 0, px: 10, vient: .2 }, { id: 'guet2', a: 33, recul: 0, px: 10.5, vient: .35 },
];
