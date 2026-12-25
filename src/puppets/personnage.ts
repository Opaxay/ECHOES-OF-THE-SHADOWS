/** Ce qu'un personnage doit fournir au théâtre (index.ts). */
import type { PuppetPose } from '../core/types';
import type { Anim } from './pose';
import type { Chaine, Lien, P } from './squelette';
import type { Mue } from './mue';
import type { Plume } from './plume';

export interface Instant {
  q: PuppetPose; air: number; t: number; dt: number;
  /** déplacement de la marionnette pendant dt, en repère local */
  du: number; dv: number;
  /** cible du regard et des gestes (`lookAt`), en repère local ; null si aucune */
  cible: P | null;
  c: Record<string, Chaine>;
  /** variante du personnage, quand il en a (`Puppet.forme`) */
  forme?: number;
  /** celle d'avant, et depuis combien de secondes elle a changé */
  avant?: number; depuis?: number;
  /** les points de l'autre, dans un geste à deux, vus de mon repère */
  autre?: Record<string, P>;
  /** la pose avant ses dernières retouches : elles se refont à chaque calcul */
  brut?: PuppetPose;
  /** ce qu'il a posé par terre y reste, même quand il fait autre chose */
  laisse?: P;
  /** les points à prendre au départ, quand elle quitte l'ombre d'un vrai objet (`Puppet.patron`) */
  patron?: readonly number[];
  /** taille à laquelle on la montre (`Puppet.scale`) : la carrure peut en dépendre, pas seulement la grandeur */
  echelle?: number;
  /** ce que l'ombre porte malgré elle (`Puppet.mue`) : grandeur voulue, et ce qui en est montré */
  mueVoulue?: number; mue?: Mue;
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
  oeil(s: S, i: Instant): P[];
  /** ce qui brûle dans ses mains, et avec quelle force (0..1) */
  flamme?(s: S, i: Instant): { o: P; v: number } | null;
  articulations(s: S): P[];
  /** ce qu'un autre peut toucher ou tenir (gestes à deux) */
  points?(s: S, i: Instant): Record<string, P>;
  /** le geste joué pour de bon quand il dépend de `forme` ; `avant` : la forme d'avant */
  variante?(nom: string, forme: number, avant: number): string;
  /** il a de l'épaisseur : ses angles (0 de profil, 180 de l'autre côté), ses décalages dans l'image, et ce qui pend dans l'image. De quoi changer `facing` sans que rien ne bouge à l'écran. */
  volte?: { angles: readonly string[]; cotes: readonly string[]; chaines: readonly string[] };
  /** dessiné couché, la tête derrière : `facing` dit alors de quel côté est la tête */
  envers?: boolean;
  /** rend l'évènement 'souffle' au début de chaque expiration */
  expire?: boolean;
  /** éclat du contour dans un souvenir, 0..1. Défaut 1 */
  contour?: number;
}
