/**
 * GABARITS ET SEUILS : ce que chaque habitant sait reconnaître. Uniquement des données ; l'algorithme est dans shadowmatch.ts.
 * Un gabarit est une petite scène (lampe + objets, mur en y = 0) dont on prend l'ombre exacte : si un modèle change, le gabarit suit.
 */
import type { Flip, ItemId, PropId } from '../core/types';
import type { ShapeId } from '../levels/api';
import { NICHE, NICHE_FOOT } from '../art/models/tas';

export interface Scene3 { lamp: [x: number, y: number, z: number]; objects: [model: ItemId | PropId, x: number, y: number, z: number, yaw: number, flip: Flip][]; }
export interface SilhouetteDef {
  kind: 'silhouette'; scenes: Scene3[];
  /** score minimal (0..1) pour être reconnu */
  threshold: number;
  /** flou admis sur les contours, en fraction de la hauteur */
  slack: number;
  /** part du bas de la silhouette que le sol, ou l'ombre d'un appui large, a le droit de cacher */
  clip: number;
  /** hauteur minimale en px : plus petit, personne n'y reconnaît rien */
  minPx: number;
  /** doit se tenir debout sur le bas de l'écran ; sinon elle peut être posée sur l'ombre d'un appui */
  grounded: boolean;
  /** ombre étrangère collée à la silhouette et tolérée, en fraction de sa surface */
  company: number;
  /** limites de bandes horizontales notées à part (0 = pied, 1 = sommet) : la plus mauvaise pèse autant que l'ensemble */
  bands: number[];
}
export interface DiscDef { kind: 'disc'; threshold: number }
export interface LadderDef { kind: 'ladder'; threshold: number }

export const SHAPES: Record<ShapeId, SilhouetteDef | DiscDef | LadderDef> = {
  disque: { kind: 'disc', threshold: .78 },
  echelle: { kind: 'ladder', threshold: .6 },
  coupe: {
    kind: 'silhouette', threshold: .82, slack: .035, clip: .15, minPx: 28, grounded: false, company: .06, bands: [0, .22, .6, 1],
    scenes: [
      { lamp: [0, 96, 24], objects: [['seau', 0, 48, 22, 0, 0]] },
      { lamp: [0, 96, 10], objects: [['seau', 0, 48, 12, 0, 0]] },
      { lamp: [0, 96, 10], objects: [['seau', 0, 28, 12, 0, 0]] },
    ],
  },
  cloche: {
    kind: 'silhouette', threshold: .86, slack: .035, clip: .16, minPx: 28, grounded: false, company: .06, bands: [0, .35, .7, 1],
    scenes: [
      { lamp: [0, 96, 24], objects: [['seau', 0, 48, 22, 0, 1]] },
      { lamp: [0, 96, 10], objects: [['seau', 0, 60, 12, 0, 1]] },
    ],
  },
  enfant: {
    kind: 'silhouette', threshold: .88, slack: .035, clip: .16, minPx: 22, grounded: true, company: .55, bands: [0, .2, .45, .66, 1],
    scenes: [
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['balle', 0, 10, 20, 0, 0]] },
      // tête un peu de travers : la main du joueur n'est pas parfaite
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['balle', 2.4, 10, 20, 0, 0]] },
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['balle', -2.4, 10, 20, 0, 0]] },
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['pot', 0, 10, 20, 4, 1]] },
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['pot', 0, 10, 20, 4, 0]] },
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['pot', 2.4, 10, 20, 4, 1]] },
      { lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0], ['pot', -2.4, 10, 20, 4, 1]] },
    ],
  },
  enfant_sans_tete: {
    kind: 'silhouette', threshold: .84, slack: .035, clip: .2, minPx: 16, grounded: true, company: .1, bands: [0, .5, 1],
    scenes: [{ lamp: [0, 90, 10], objects: [['manteau', 0, 10, 0, 0, 0]] }],
  },
  demon: {
    kind: 'silhouette', threshold: .72, slack: .03, clip: .25, minPx: 34, grounded: true, company: .12, bands: [0, .3, .52, .74, 1],
    // les bois se déforment vite quand on les tourne : un gabarit par cran voisin
    scenes: [0, 1, 15].map(yaw => ({ lamp: [0, 96, 10], objects: [['manteau', 0, 50, 0, yaw, 0], ['bois_cerf', 0, 50, 20, yaw, 0]] })),
  },
  homme: {
    kind: 'silhouette', threshold: .925, slack: .035, clip: .16, minPx: 34, grounded: false, company: .1, bands: [0, .4, .64, .8, 1],
    scenes: [
      // une flamme basse voit le bord du chapeau par-dessous : il s'épaissit. Lanterne au sol, puis à hauteur de table ou de main
      ...([[96, 10, 14], [96, 10, 44], [96, 28, 40]] as const).map(([d, z, y]): Scene3 => ({ lamp: [0, d, z], objects: [['grand_manteau', 0, y, 0, 0, 0], ['chapeau', 0, y, 40, 0, 0]] })),
      // chapeau un peu de travers, manteau un peu de biais : la main du joueur n'est pas parfaite
      ...[-2.4, 2.4].map((x): Scene3 => ({ lamp: [0, 96, 10], objects: [['grand_manteau', 0, 28, 0, 0, 0], ['chapeau', x, 28, 40, 0, 0]] })),
      ...[-2, 2].map((yaw): Scene3 => ({ lamp: [0, 96, 10], objects: [['grand_manteau', 0, 28, 0, yaw, 0], ['chapeau', 0, 28, 40, 0, 0]] })),
    ],
  },
  // au fond de la niche : petite, tout près du mur. Le bord de la tablette lui coupe les pieds, son ombre lui sert de sol
  pere_enfant: {
    kind: 'silhouette', threshold: .84, slack: .035, clip: .16, minPx: 22, grounded: false, company: .1, bands: [0, .42, .7, 1],
    scenes: [{ lamp: [24, 36 + NICHE.wall, 10 - NICHE.z - NICHE_FOOT.z], objects: [['tas_niche', 0, NICHE.wall, -NICHE_FOOT.z, 0, 0]] }],
  },
  // la lampe est un coup de cloche donné par le héros (z = 26), d'où qu'il soit : la robe et le seau sont ronds, la même ombre de tous les côtés
  petit_cloche: {
    kind: 'silhouette', threshold: .885, slack: .035, clip: .26, minPx: 30, grounded: false, company: .1, bands: [0, .25, .5, .72, 1],
    scenes: [
      ...([[0, 100, 38, 15], [0, 110, 20, 0], [55, 100, 38, 15], [-55, 100, 38, 15]] as const).map(([x, d, y, z]): Scene3 => ({ lamp: [x, d, 26], objects: [['habit', 0, y, z, 0, 0], ['seau', 0, y, z + 19, 0, 1]] })),
      // le seau de travers, jusqu'au bord de l'épaule
      ...[-4, -2, 2, 4].map((x): Scene3 => ({ lamp: [0, 100, 26], objects: [['habit', 0, 38, 15, 0, 0], ['seau', x, 38, 34, 0, 1]] })),
    ],
  },
  // de face ou de biais ; le sol lui mange les roues, parfois le bas de la robe
  ancien: {
    kind: 'silhouette', threshold: .84, slack: .035, clip: .3, minPx: 60, grounded: false, company: .12, bands: [0, .35, .6, 1],
    scenes: ([[0, 126, 28], [0, 96, 52], [50, 126, 28], [-50, 126, 28]] as const).map(([x, d, y]): Scene3 => ({ lamp: [x, d, 26], objects: [['chariot', 0, y, 0, 0, 0]] })),
  },
  // lampe réglée pour que la tige tombe juste sous le sol : le gabarit est le pantin seul. Plat et de face, il fait la même ombre à toutes les tailles.
  // Bandes : jambes, blouse, tête, chapeau. Un manteau et une balle, le plus ressemblant des autres, n'atteignent que .73
  marionnette: {
    kind: 'silhouette', threshold: .78, slack: .035, clip: .12, minPx: 30, grounded: false, company: .12, bands: [0, .22, .52, .78, 1],
    scenes: [{ lamp: [0, 52, 66], objects: [['mannequin', 0, 26, 0, 0, 0]] }],
  },
  // vu d'une lampe qui passe : de face, puis sous trois angles de chaque côté. Assez haut pour voler, plus grand que lui
  cerf_volant: {
    kind: 'silhouette', threshold: .84, slack: .04, clip: .06, minPx: 60, grounded: false, company: .2, bands: [0, .3, .6, 1],
    scenes: [-90, -60, -30, 0, 30, 60, 90].map((x): Scene3 => ({ lamp: [x, 110, 18], objects: [['grand_cerfvolant', 0, 34, 14, 0, 0]] })),
  },
  passeur: {
    kind: 'silhouette', threshold: .9, slack: .03, clip: .15, minPx: 26, grounded: true, company: .06, bands: [0, .4, .64, 1],
    scenes: [{ lamp: [24, 56, 10], objects: [['tas_puits', 0, 20, 0, 0, 0]] }],
  },
};
