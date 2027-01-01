/** Ce qu'un personnage doit fournir au théâtre (index.ts). */
import type { PuppetPose, Tenu } from '../core/types';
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
  /** voir `Puppet.chapeau` */
  chapeau?: number;
  /** variante du personnage, quand il en a (`Puppet.forme`) */
  forme?: number;
  /** celle d'avant, et depuis combien de secondes elle a changé */
  avant?: number; depuis?: number;
  /** 1 : montré du côté `facing` ; -1 : un geste l'a retourné (`cap`), et ce qui n'est pas lui doit rester où c'était */
  bord?: number;
  /** de combien ses pieds passent sous le bord de l'écran : ce qui est posé par terre reste, lui, au bord */
  bas?: number;
  /** les points de l'autre, dans un geste à deux, vus de mon repère */
  autre?: Record<string, P>;
  /** la pose avant ses dernières retouches : elles se refont à chaque calcul */
  brut?: PuppetPose;
  /** ce qu'il a posé par terre y reste, même quand il fait autre chose */
  laisse?: P;
  /** les points à prendre au départ, quand elle quitte l'ombre d'un vrai objet (`Puppet.patron`) */
  patron?: readonly number[];
  /** ce qu'elle tient à bout de bras (`Puppet.tenu`) */
  tenu?: Tenu;
  /** taille à laquelle on la montre (`Puppet.scale`) : la carrure peut en dépendre, pas seulement la grandeur */
  echelle?: number;
  /** ce que l'ombre porte malgré elle (`Puppet.mue`) : grandeur voulue, et ce qui en est montré */
  mueVoulue?: number; mue?: Mue;
}
/** Il a de l'épaisseur : de quoi changer `facing` sans que rien ne bouge à l'écran. Le corps fait ensuite le tour, au lieu de passer par la tranche comme un carton. */
export interface Volte {
  /** ses angles (0 de profil, 180 de l'autre côté), ses décalages dans l'image, ce qui pend dans l'image */
  /** paires de clés qui s'échangent : sa main gauche, vue de l'autre bord, est à la place de la droite */
  echange?: readonly (readonly [string, string])[];
  angles: readonly string[]; cotes: readonly string[]; chaines: readonly string[];
  /** ses pieds, dans l'ordre où il les déplace (`<pied>x`, `<pied>y`) ; défaut f1 f2 */
  pieds?: readonly string[];
  /** secondes, quand aucun geste ne s'en charge. Défaut 0.46 */
  duree?: number;
  /** ce qui tourne plus vite que le reste, en part de la durée. Défaut : la tête aux trois quarts */
  parts?: Readonly<Record<string, number>>;
  /** ce que les clés ne disent pas : la peau, les os déjà posés */
  bord?(c: Record<string, Chaine>, s: unknown): void;
  /** ce que le corps fait en tournant, u = 0..1 */
  plus?(u: number, q: PuppetPose): void;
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
  /** ce qui n'est pas son corps : la peur ne le hérisse pas */
  meuble?(pl: Plume, s: S, i: Instant): void;
  /** où luit l'oeil */
  oeil(s: S, i: Instant): P[];
  /** ce qui brûle dans ses mains, et avec quelle force (0..1) */
  flamme?(s: S, i: Instant): { o: P; v: number } | null;
  articulations(s: S, i: Instant): P[];
  /** la matière de chacune, dans le même ordre (encre.ts) : ce qu'elle cède au mouvement, 0 un pied posé ou une main qui tient, 1 un coude ; ce qui, autour d'elle, ne se déforme pas */
  matiere?(s: S, i: Instant): readonly (readonly [cede: number, bloc: number])[];
  /** c'est une petite chose ronde : où, de quels rayons, et le jour de sa couture. Son bord est doux (voir `perle`, raster.ts), et `dessiner` ne sert plus qu'au carnet */
  perle?(s: S, i: Instant): { o: P; rx: number; ry: number; /** rad : où pointe `ry`, 0 = vers le haut */ vers?: number; couture: P; jour: number };
  /** 0..1 : de combien elle coule d'une pose à l'autre. Défaut 0 : une chose, ou une forme que le joueur doit reconnaître, garde son trait */
  encre?: number;
  /** dans cette forme ce n'est plus un corps mais une chose : elle ne coule pas */
  objet?(forme: number): boolean;
  /** ce qu'un autre peut toucher ou tenir (gestes à deux) */
  points?(s: S, i: Instant): Record<string, P>;
  /** le geste joué pour de bon quand il dépend de `forme` ; `avant` : la forme d'avant */
  variante?(nom: string, forme: number, avant: number, facing: 1 | -1): string;
  volte?: Volte;
  /** dessiné couché, la tête derrière : `facing` dit alors de quel côté est la tête */
  envers?: boolean;
  /** rend l'évènement 'souffle' au début de chaque expiration */
  expire?: boolean;
  /** éclat du contour dans un souvenir, 0..1. Défaut 1 */
  contour?: number;
}
