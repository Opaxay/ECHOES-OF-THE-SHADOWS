/** Ceux qui se penchent. Une ligne par personne : le peintre (tools/rooms/rond.tetes.ts) les sculpte, le compositeur les place autour de la margelle. */
export interface Tete {
  /** place : angle autour du rond (degrés, 0 à droite, 90 en bas), px entre le bord de la margelle et le milieu du visage, taille du visage en px */
  a: number; dans: number; px: number;
  /** quand son visage sort de l'ombre, 0 le premier .. 1 le dernier ; sinon au hasard */ ordre?: number;
  /** la tête dans l'image (radians, 0 = droite), tournée de côté, penchée vers l'avant */
  rot: number; lacet: number; tangage: number;
  graine: number; teint: 'clair' | 'rose' | 'hale' | 'brun'; poil: 'noir' | 'brun' | 'gris' | 'roux' | 'blond';
  coupe: 'nu' | 'ras' | 'colle' | 'recul' | 'couronne' | 'raie' | 'boucles' | 'noue'; epais: number; longs: number; meche: number; cote: 1 | -1;
  large: number; crane: number; machoire: number; menton: number; creux: number; arcade: number; orbite: number; ecart: number;
  nez: number; nezLong: number; nezLarge: number; nezTord: number; bouche: number; levre: number; sourire: number; ouvre: number; oreilles: number; epaules: number;
  /** 0..1 */ age: number; cernes: number; rase: number; barbe: number; moustache: number; sourcil: number;
  /** ouverture des yeux 0..1 */ oeil: number; clos?: boolean; /** où vont les yeux : 0 vers nous, 1 et -1 de côté */ regard: 0 | 1 | -1; /** de grands yeux d'enfant */ grands?: boolean; marque: boolean;
}
/** Des doigts nus refermés sur la pierre : leurs gants sont par terre, avec les cloches. */
export interface Main { a: number; dans: number; rot: number; teint: Tete['teint']; graine: number; ordre?: number }
export const MAINS: readonly Main[] = [
  { a: 87.5, dans: 1, rot: .1, teint: 'clair', graine: 1 }, { a: 107.5, dans: 1, rot: -.15, teint: 'rose', graine: 2, ordre: 1 }, { a: 132, dans: 1, rot: .2, teint: 'hale', graine: 3 }, { a: 64, dans: 1, rot: -.1, teint: 'clair', graine: 4 }, { a: 151, dans: 1, rot: 0, teint: 'brun', graine: 5 },
  { a: 172, dans: 1, rot: .15, teint: 'clair', graine: 6 }, { a: 210, dans: 1, rot: -.1, teint: 'clair', graine: 7 }, { a: 248, dans: 1, rot: .1, teint: 'hale', graine: 8 }, { a: 288, dans: 1, rot: 0, teint: 'brun', graine: 9 }, { a: 309, dans: 1, rot: .2, teint: 'rose', graine: 10 }, { a: 327.5, dans: 1, rot: -.1, teint: 'brun', graine: 11 }, { a: 21.5, dans: 1, rot: .1, teint: 'hale', graine: 12 }, { a: 41, dans: 1, rot: -.1, teint: 'rose', graine: 13 },
];
export const estTete = (q: Tete | Main): q is Tete => 'px' in q;
/** Côté d'une case de la planche. */
export const CASE = 56;
const T = (a: number, o: Partial<Tete> = {}): Tete => ({
  a, dans: 9, px: 23, rot: 0, lacet: 0, tangage: 0, graine: Math.round(a) + 3, teint: 'clair', poil: 'brun', coupe: 'colle', epais: .6, longs: 0, meche: 0, cote: 1,
  large: 1, crane: 1, machoire: 1, menton: 1, creux: 0, arcade: 1, orbite: 1, ecart: 1, nez: 1, nezLong: 1, nezLarge: 1, nezTord: 0, bouche: 1, levre: 1, sourire: 0, ouvre: 0, oreilles: .5, epaules: 1,
  age: 0, cernes: .5, rase: 0, barbe: 0, moustache: 0, sourcil: 0, oeil: .8, regard: 0, marque: true, ...o,
});
/** Sens de la tête dans l'image : le sommet du crâne vers le centre du rond, moins un peu, comme on se tord le cou pour mieux voir. */
export const sens = (t: { a: number; rot: number }) => { const d = ((90 - t.a + 540) % 360) - 180; return d * Math.PI / 180 * .86 + t.rot; };

export const TETES: readonly Tete[] = [
  // ── ceux du second rang, d'abord : ils passent la tête entre deux épaules ──
  T(87, { px: 26, dans: 6, coupe: 'recul', poil: 'gris', teint: 'hale', age: .6, nezLong: 1.1, rot: -.12, oeil: .6, moustache: .6 }),
  T(108, { px: 26, dans: 7, coupe: 'raie', cote: -1, longs: .5, poil: 'noir', teint: 'brun', machoire: .9, oeil: .8, rot: .1, arcade: .4 }),
  T(131, { px: 25, dans: 6, coupe: 'nu', teint: 'rose', large: 1.04, creux: .5, oeil: .5, rot: -.14, age: .5 }),
  T(65, { px: 26, dans: 6, coupe: 'boucles', poil: 'noir', epais: 1, teint: 'hale', barbe: .4, oeil: .7, rot: .1 }),
  T(43, { px: 25, dans: 5, coupe: 'ras', poil: 'brun', teint: 'brun', machoire: 1.1, oeil: .8, nezLarge: 1.3, rot: -.1 }),
  T(171, { px: 25, dans: 5, coupe: 'colle', poil: 'brun', teint: 'clair', meche: 1, oeil: .7, rot: .12 }),
  T(208, { px: 25, dans: 6, coupe: 'couronne', poil: 'gris', teint: 'rose', age: .9, oeil: .4, rot: -.1 }),
  T(247, { px: 26, dans: 6, coupe: 'noue', poil: 'roux', teint: 'clair', machoire: .85, oeil: .8, rot: .1, arcade: .4 }),
  T(287, { px: 26, dans: 6, coupe: 'recul', poil: 'noir', teint: 'hale', barbe: .6, oeil: .7, rot: -.12 }),
  T(326, { px: 25, dans: 5, coupe: 'nu', teint: 'clair', oreilles: 1, oeil: .6, rot: .1 }),
  // ── le premier rang ──
  // un tout jeune garçon, qui était parti tête nue
  T(98, { px: 24, dans: 14, rot: .1, teint: 'rose', poil: 'brun', coupe: 'colle', epais: 1.3, meche: .7, large: 1.06, crane: 1.14, machoire: .86, menton: .74, arcade: .35, orbite: .7, ecart: 1.1, nez: .35, nezLong: .6, nezLarge: .8, levre: .9, bouche: .75, ouvre: .3, oreilles: 1.4, epaules: .6, cernes: .1, sourcil: .8, oeil: 1, grands: true, marque: false, tangage: .1, ordre: 1 }),
  // le vieux à côté de lui, long et maigre
  T(77, { px: 32, dans: 15, rot: .2, lacet: -.22, teint: 'clair', poil: 'gris', coupe: 'couronne', epais: 1, large: .95, machoire: .84, menton: 1.06, creux: 1, arcade: 1.3, orbite: 1.3, nez: 1.3, nezLong: 1.22, nezTord: .8, levre: .5, age: 1, cernes: 1, rase: .5, oeil: .55, sourire: .15 }),
  // une armoire, le nez cassé
  T(120, { px: 33, dans: 13, rot: -.1, lacet: .15, teint: 'hale', poil: 'noir', coupe: 'ras', epais: .3, large: 1.08, machoire: 1.3, arcade: 1.5, nezLarge: 1.4, nezLong: .95, nezTord: -1.2, levre: 1.2, bouche: 1.15, rase: 1, oeil: .6, epaules: 1.2, oreilles: .8 }),
  // celle qui n'a pas dormi
  T(54, { px: 28, dans: 13, rot: -.18, lacet: .28, teint: 'clair', poil: 'brun', coupe: 'raie', longs: .9, large: .96, machoire: .8, menton: .9, nez: .8, nezLong: .9, nezLarge: .8, levre: 1.4, cernes: 1, sourcil: .5, oeil: .75, epaules: .85, arcade: .4 }),
  // le barbu
  T(143, { px: 32, dans: 14, rot: .08, teint: 'brun', poil: 'noir', coupe: 'recul', large: 1.02, machoire: 1.05, barbe: 1, moustache: 1, nezLarge: 1.2, oeil: .75, arcade: 1.2 }),
  // une très vieille femme qui sourit les yeux fermés
  T(31, { px: 26, dans: 10, rot: .16, lacet: .1, teint: 'rose', poil: 'gris', coupe: 'noue', cote: -1, large: .98, crane: .97, machoire: .82, menton: 1.08, creux: .9, bouche: 1.1, levre: .4, sourire: 1, age: 1, clos: true, nezLong: 1.1, arcade: .4 }),
  // le rouquin, bouche bée
  T(160, { px: 28, dans: 12, rot: -.12, lacet: -.15, teint: 'rose', poil: 'roux', coupe: 'boucles', epais: 1, large: .96, machoire: .9, ouvre: 1, bouche: .85, nez: .8, oreilles: 1, oeil: 1, sourcil: 1, cernes: .2 }),
  // chauve, la moustache tombante
  T(183, { px: 32, dans: 14, rot: .15, teint: 'clair', poil: 'gris', coupe: 'nu', large: 1.05, crane: 1.03, machoire: 1.02, moustache: 1.5, age: .7, oreilles: 1, nezLarge: 1.2, oeil: .6, cernes: .8 }),
  // tondue
  T(200, { px: 26, dans: 13, rot: -.1, lacet: .2, teint: 'hale', poil: 'brun', coupe: 'ras', epais: .1, large: .95, crane: 1.03, machoire: .78, menton: .9, levre: 1.5, nez: .8, nezLong: .9, oeil: .95, oreilles: .7, epaules: .85, arcade: .4 }),
  // tout en os
  T(220, { px: 30, dans: 15, rot: .1, lacet: -.1, teint: 'clair', poil: 'noir', coupe: 'colle', longs: .7, large: .9, machoire: .8, menton: 1.1, creux: 1.2, arcade: 1.2, orbite: 1.4, nezLong: 1.2, cernes: 1, oeil: .7, rase: .7 }),
  // rond, les yeux fermés, il respire
  T(237, { px: 32, dans: 12, rot: -.12, teint: 'rose', poil: 'brun', coupe: 'ras', epais: .2, large: 1.12, machoire: 1.4, menton: .85, nezLarge: 1.3, nezLong: .85, levre: 1.1, clos: true, ouvre: .3, epaules: 1.25 }),
  // le blond, une barbe de huit jours
  T(259, { px: 29, dans: 14, rot: .12, lacet: .2, teint: 'hale', poil: 'blond', coupe: 'raie', cote: -1, meche: .8, barbe: .25, rase: 1, oeil: .85, machoire: 1.05 }),
  // la grande barbe blanche
  T(274, { px: 30, dans: 15, rot: -.1, teint: 'brun', poil: 'gris', coupe: 'couronne', barbe: 1.5, moustache: 1.2, age: 1, large: 1, nezLarge: 1.15, oeil: .5, arcade: 1.3 }),
  // les cheveux jusqu'aux épaules
  T(301, { px: 28, dans: 13, rot: .1, lacet: -.25, teint: 'clair', poil: 'noir', coupe: 'colle', longs: 1.1, large: .95, machoire: .82, levre: 1.3, nez: .9, oeil: .85, cernes: .7, epaules: .85, arcade: .4 }),
  // le grand nez
  T(317, { px: 30, dans: 14, rot: -.14, lacet: .35, teint: 'rose', poil: 'brun', coupe: 'recul', large: .97, machoire: .95, nez: 2, nezLong: 1.4, nezLarge: 1.15, menton: .85, oeil: .7, age: .5, regard: 1 }),
  // une grande fille
  T(338, { px: 25, dans: 13, rot: .1, lacet: -.1, teint: 'brun', poil: 'noir', coupe: 'noue', large: .97, machoire: .8, menton: .85, nez: .7, nezLong: .8, levre: 1.5, oeil: 1, cernes: .3, epaules: .75, arcade: .4 }),
  // celui qui baisse les yeux
  T(12, { px: 30, dans: 14, rot: -.1, lacet: .1, teint: 'hale', poil: 'brun', coupe: 'colle', meche: 1, cote: -1, barbe: .5, moustache: .5, large: 1.02, machoire: 1.08, oeil: .4, cernes: 1 }),
];
