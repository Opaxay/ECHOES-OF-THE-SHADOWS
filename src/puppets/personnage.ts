/** Ce qu'un personnage doit fournir au théâtre (index.ts). */
import type { PuppetPose } from '../core/types';
import type { Anim } from './pose';
import type { Chaine, Lien, P } from './squelette';
import type { Plume } from './plume';

export interface Instant {
  q: PuppetPose; air: number; t: number; dt: number;
  /** déplacement de la marionnette pendant dt, en repère local */
  du: number; dv: number;
  /** cible du regard et des gestes (`lookAt`), en repère local ; null si aucune */
  cible: P | null;
  c: Record<string, Chaine>;
}
export interface Personnage<S = unknown> {
  base: PuppetPose; anims: Record<string, Anim>; liens: Record<string, Lien>;
  /** hauteur debout : sert à étirer l'ombre au sol */
  hauteur: number;
  /** amplitude du tremblement (peur, froid) par articulation */
  tremble: PuppetPose;
  /** oriente la pose vers la cible, k = 0..1. `retourne` : la cible est derrière, la tête peut faire demi-tour */
  regarder(q: PuppetPose, cible: P, tete: P, k: number, dos: number): void;
  poser(i: Instant): S;
  tete(s: S): P;
  dessiner(pl: Plume, s: S, i: Instant): void;
  /** où luit l'oeil */
  oeil(s: S): P[];
  articulations(s: S): P[];
}
