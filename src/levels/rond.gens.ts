/** Ceux qui sont venus. Une ligne par personne : où elle s'accoude, à quelle taille, quand on la voit. Le corps et le visage sont sculptés par tools/rooms/rond.gens.ts, dans le même ordre. */
export interface Place {
  id: string;
  /** angle autour du rond (degrés, 0 à droite, 90 en bas) ; recul du coude derrière le bord, px (négatif : penché dedans) ; hauteur d'une tête, px ; roulis en plus (radians) */
  a: number; recul: number; px: number; rot?: number;
  /** on vient et on repart ensemble ; `vu` 0..1 : quand son visage sort de l'ombre ; `fond` : jusqu'où (1 = autant qu'on verra jamais) */
  groupe: number; vu: number; fond: number; lisere?: number;
  /** ce qu'il fait de temps en temps, ou une seule fois (`quand`, `dure` : horloge de l'image) */
  geste?: { images: number; boucle: true } | { images: number; boucle: false; quand: number; dure: number };
}
/** Une personne par ligne dans la planche : au repos, qui inspire, puis son geste. Le centre de la case est à PIED têtes au-dessus de la pierre. */
export const CASE = 96, IMAGES = 4, PIED = 1.05;
/** Sens de la personne dans l'image : le haut vers le milieu du ciel, un peu redressé sur les côtés, comme on se tient. */
export const sens = (q: { a: number; rot?: number }) => { const d = ((90 - q.a + 540) % 360) - 180; return -d * Math.PI / 180 * .92 + (q.rot ?? 0); };
/** Du plus loin au plus près : l'ordre où on les peint. Quatre groupes, quelqu'un seul, et du vide entre eux. */
export const PLACES: Place[] = [
  { id: 'loin', a: 146, recul: 2, px: 19, groupe: 0, vu: .9, fond: .55 }, { id: 'chignon', a: 130, recul: -4, px: 27, groupe: 0, vu: .2, fond: 1 }, { id: 'epaule', a: 89, recul: -1, px: 25, groupe: 0, vu: .55, fond: .8 }, { id: 'barbu', a: 107, recul: -3, px: 30, groupe: 0, vu: .3, fond: 1 }, { id: 'garcon', a: 73, recul: -8, px: 25, groupe: 0, vu: 0, fond: 1 },
  { id: 'ronde', a: 21, recul: 3, px: 21, groupe: 1, vu: .85, fond: .6 }, { id: 'maigre', a: 47, recul: 2, px: 23, groupe: 1, vu: .75, fond: .75 }, { id: 'vieille', a: 34, recul: -6, px: 27, groupe: 1, vu: .15, fond: 1, geste: { images: 2, boucle: false, quand: 88, dure: 4.6 } }, { id: 'nu', a: 3, recul: -2, px: 26, groupe: 1, vu: .6, fond: .9, geste: { images: 1, boucle: true } },
  { id: 'jeune', a: 212, recul: 0, px: 22, groupe: 2, vu: .8, fond: .65 }, { id: 'profil', a: 197, recul: 1, px: 25, groupe: 2, vu: .5, fond: .85 }, { id: 'ciel', a: 178, recul: -3, px: 25, groupe: 2, vu: .4, fond: 1 },
  { id: 'face3', a: 286, recul: 4, px: 19, groupe: 3, vu: 1, fond: .45 }, { id: 'face2', a: 317, recul: 1, px: 20, groupe: 3, vu: 1, fond: .4 }, { id: 'face1', a: 300, recul: -2, px: 24, groupe: 3, vu: .9, fond: .5 },
  { id: 'seul', a: 250, recul: 1, px: 21, groupe: 4, vu: .95, fond: .6 },
];
