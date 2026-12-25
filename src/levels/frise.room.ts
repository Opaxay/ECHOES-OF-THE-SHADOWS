/**
 * LA FRISE : un seul mur, très long, qui part de la pierre du puits et y revient.
 * Deux bandes dans la même image : celle du haut va de gauche à droite et s'éteint ; celle du bas la reprend dans le noir.
 * Le peintre (tools/rooms/frise*.ts), le niveau et les essais lisent CETTE géométrie.
 */
import type { RoomDef } from '../core/types';
import { PUITS, PUITS_GEO } from './puits.room';

/** pied du mur de chaque bande ; sur l'écran il tombe où il tombe au puits quand la vue est tout en haut */
const HAUT = PUITS_GEO.wallY, BAS = HAUT + 366;
/** Le même escalier, deux soirs : cotes prises depuis le bord gauche du tableau. La porte et la fenêtre gardent entre elles l'écart de la maison. */
const SOIR = { pas: 270, x: [680, 950], marches: { x: 52, giron: 11, h: 8, n: 10 }, palier: 80, recul: 12, porte: 180 } as const;

export const PLAN = {
  w: 2330, h: 636, haut: HAUT, bas: BAS,
  /** trois morceaux du vrai puits, recopiés au pixel près : `dx`, `dy` = décalage, `x0`..`x1` = part copiée, en coordonnées du puits */
  depart: { dx: -100, dy: 0, x0: 100, x1: 646 },
  chute: { dx: 0, dy: 366, x0: 0, x1: 760 },
  retour: { dx: 1450, dy: 366, x0: 36, x1: 760 },
  /** au départ et au retour, tant que la vue du puits commence entre ces deux x, l'image est la même des deux côtés du passage */
  vue: { depart: [100, 146], retour: [44, 146] },
  soir: SOIR,
  /** la grande salle du lavoir, sans son eau : `dx` ramène l'écho de l'épisode 1 (src/levels/lavoir.ts) à sa place ici */
  lavoir: { dx: 1045, dy: 40, x0: 1240, x1: 1704 },
  /** notre porte, de dehors : bord gauche de l'ouverture */
  maison: { x0: 1610, porte: 1803, x1: 1880 },
  bois: { x0: 1856, x1: 2060 },
  /** le bas : la galerie d'où l'on descend (hauteur du puits), puis le mur noir, un tableau tous les `pas` */
  galerie: { x: PUITS_GEO.gallery.x, z: PUITS_GEO.gallery.z },
  nuit: { x0: 760, x1: 1486, pas: 178, x: [812, 990, 1168, 1346] },
} as const;

export const FRISE: RoomDef = {
  id: 'frise',
  art: { id: 'frise', w: PLAN.w, h: PLAN.h, albedo: 'art/rooms/frise.albedo.png', geo: 'art/rooms/frise.geo.png', mat: 'art/rooms/frise.mat.png' },
  screens: [{ id: 'haut', y: HAUT, x0: 0, x1: PLAN.w, z0: 0, z1: 196 }, { id: 'bas', y: BAS, x0: 0, x1: PLAN.w, z0: 0, z1: 196 }],
  occluders: [], solids: [], voids: [], lights: [], motes: 0,
  // l'air du puits au moment où l'on en part : le niveau le fait glisser d'un mur à l'autre
  ambience: { ...PUITS.ambience, sunDir: { x: 0, y: 0, z: 1 }, sunColor: [0, 0, 0], shafts: [] },
  spawn: { start: { x: 284, y: HAUT + 40 }, soirs: { x: 700, y: HAUT + 40 }, lavoir: { x: 1330, y: HAUT + 40 }, porte: { x: 1720, y: HAUT + 40 }, chute: { x: 572, y: BAS + 40 }, reveil: { x: 384, y: BAS + 40 }, dos: { x: 800, y: BAS + 40 } },
};
