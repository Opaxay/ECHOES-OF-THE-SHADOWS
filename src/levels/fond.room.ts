/** LE FOND : la même salle que le puits, la dernière fois. Plus de jour qui tombe d'en haut : la seule lampe du monde est dans notre main. */
import type { RoomDef } from '../core/types';
import { PUITS, PUITS_GEO as G } from './puits.room';

/** Mesuré dans le vrai moteur : flamme en (408, 252), l'ombre du tas fait 37 px, celle du petit 33. */
export const PLACE = {
  tas: { x: 384, y: 216 }, /** pied de la lampe */ lampe: { x: 408, y: 246 }, /** manteau, tête posée dessus */ enfant: { x: 402, y: 202 }, tete: 20,
  /** où naît la marionnette pour recouvrir l'ombre du tas au pixel près */
  pere: 371, /** le petit, debout, face à la pierre du contrefort */ pierre: G.butL.x1 + 9,
  /** matin : la flamme de l'éclat de miroir, puis une main plus près du tas ; de là, l'ombre du tas a la taille d'un homme (56 px) */
  eclat: { x: 408, y: 252, z: 10 }, matin: { x: 416, y: 231, z: 10 },
} as const;

export const FOND: RoomDef = {
  ...PUITS, id: 'fond', reach: 430,
  // le contrefort de l'ouest ne fait plus d'ombre au mur : le petit s'y tient, et on doit le voir
  occluders: PUITS.occluders.filter(o => o.kind !== 'box' || o.x0 !== G.butL.x0),
  lights: PUITS.lights.map(l => ({ ...l, intensity: .34 })),
  ambience: { ...PUITS.ambience, ambient: [.15, .13, .29], ambientGround: [.12, .1, .24], sunColor: [0, 0, 0], shafts: [], fog: [.08, .07, .17], fogAmount: .3 },
  spawn: {
    ...PUITS.spawn, start: PUITS.spawn.galerie!, pret: { x: 430, y: 236 },
    manteau: { x: 216, y: 238 }, tete: { x: 242, y: 246 }, cerfvolant: { x: 270, y: 234 }, bonnet: { x: 166, y: 229 }, dessin: { x: 180, y: 238 }, poupee: { x: 218, y: 214 }, bobine: { x: 160, y: 217 }, corbeau: { x: 131, y: 224 },
  },
};
