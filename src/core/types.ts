/**
 * CONTRATS PARTAGÉS. Tous les modules parlent à travers ces types.
 * Ne pas modifier sans prévenir : l'équipe entière en dépend.
 *
 * ── REPÈRE DU MONDE (en pixels du jeu, 1 unité = 1 pixel interne) ──
 *   x : vers la droite
 *   y : profondeur au sol, vers le BAS de l'écran (sud, vers la caméra)
 *   z : hauteur, vers le haut
 *   écran : sx = x - cam.x      sy = y - z - cam.y
 * Un mur regarde le sud : plan vertical à y = Y, occupant l'écran de sy = Y - hauteur à Y.
 * Pour deux surfaces au même pixel, celle qui a le plus grand y est devant.
 */

export const VIEW_W = 480;
export const VIEW_H = 270;
export const DT = 1 / 60;

export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; z: number }
export interface Rect { x: number; y: number; w: number; h: number }
export type RGB = [number, number, number]; // 0..1, peut dépasser 1 pour les lumières

/** Image CPU RGBA8. Utilisable côté Node (outils) comme navigateur. */
export interface Pixels { w: number; h: number; data: Uint8ClampedArray }

/**
 * SURFACE À 3 CANAUX, format unique des décors ET des sprites (mêmes dimensions pour les trois).
 *  albedo : RGB couleur NON éclairée (tons moyens, sans ombre portée peinte), A = opacité (0 ou 255)
 *  geo    : R = normale x (128 = 0), G = normale z « vers le haut » (128 = 0), B = hauteur z en px (0..255), A = 255
 *           la normale y (vers la caméra) se déduit, toujours >= 0. Sol = (128,255). Mur sud = (128,128).
 *           Pour un sprite, z est relatif à la base de l'entité.
 *  mat    : R = émissif (0..255), G = humidité/reflet, B = écran (255 = surface où vivent les habitants-ombres), A = 255
 */
export interface Surface { albedo: Pixels; geo: Pixels; mat: Pixels }

/** Image d'un sprite : surface + ancre (pixel qui se pose sur (x, y) du monde, z = 0). */
export interface Frame { surface: Surface; ax: number; ay: number; /** image repeinte sur place, de même taille : un autre nombre à chaque fois, et la carte la reprend */ vif?: number }
export interface Clip { frames: Frame[]; fps: number; loop: boolean; events?: Record<number, string> }
export type SpriteSet = Record<string, Clip>; // ex. "walk_e", "idle_s"

// ───────────────────────── OBJETS EN VOXELS ─────────────────────────
/** Côté de la grille d'un modèle. */
export const VOX = 32;
/** voxels[x + VOX * (y + VOX * z)] ; 0 = vide, sinon index de palette (1..255). x droite, y sud, z haut. */
export interface VoxelModel {
  id: ItemId | PropId;
  voxels: Uint8Array;
  /** couleurs albédo par index, [r,g,b] 0..255 ; index 0 ignoré */
  palette: [number, number, number][];
  emissive?: Record<number, number>;
  /** taille d'un voxel en px du monde. Défaut 1. */
  scale?: number;
  /** côté de la grille, défaut VOX */
  size?: number;
  /** le même objet deux fois plus fin (grille double, voxels de moitié), pour ceux de plus de 32 px : images et ombres le prennent, la physique se contente du gros */
  fine?: VoxelModel;
  /** ce qu'on en voit, quand son ombre raconte autre chose : les images le prennent, jamais les ombres ni la physique */
  dessin?: VoxelModel;
  /** peint à la main, au pixel : ce qu'on en voit de face, à cet instant. L'ombre et la physique gardent les voxels */
  peint?: () => Frame;
}
export type ItemId = 'balle' | 'chaise' | 'cerfvolant' | 'manteau' | 'seau' | 'pot' | 'bois_cerf' | 'cage' | 'chandelier' | 'branche'
  // épisode 2 : drap plié (il se tend sur une corde), manteau d'homme, chapeau à large bord
  | 'drap' | 'grand_manteau' | 'chapeau'
  // épisode 3 : petite robe sur un manche de balai
  | 'habit'
  // épisode 4, tous plats, à poser de face : pantin sur sa tige, lune de papier, cape ouverte, perche et sa frise
  | 'mannequin' | 'cerceau' | 'cape_theatre' | 'perche'
  // et son chapeau à lui, quand il n'est plus à personne
  | 'chapeau_plume'
  // épisode 5 : grand cerf-volant (à pendre de face), bobine de fil, petite lampe de veillée
  | 'grand_cerfvolant' | 'bobine' | 'veilleuse';
export type PropId = 'poupee' | 'panier' | 'patere' | 'tas_puits' | 'tas_puits_avant' | 'brasero' | 'roue' | 'cruche' | 'bougie'
  // épisode 2 : échelle de couvreur ; barque sur ses tréteaux ; les affaires d'un homme, assemblées debout ; lampe à huile d'appui de fenêtre ; grand manteau et écharpe à la corde à linge ; enseigne en forme de poisson ; portemanteau nu, à hauteur d'homme
  | 'echelle_toit' | 'barque' | 'tas_barque' | 'lampe_fenetre' | 'manteau_linge' | 'poisson_tole' | 'valet'
  // images de passage : le petit manteau qui se vide, la cruche qui bascule et roule (chute.ts)
  | `manteau_${1 | 2 | 3 | 4 | 5 | 6}` | 'pot_penche' | `pot_${1 | 2 | 3 | 4 | 5 | 6 | 7}`
  // le petit tas de la niche, dans la maison
  | 'tas_niche'
  // épisode 3 : la petite cloche ; châle sur un dossier (même place, même cran que la chaise) ; robe et cloche sur leur chariot ; râtelier à éteignoirs ; pans de grille (128 px, pour l'ombre seule)
  | 'cloche_petite' | 'chale' | 'chariot' | 'ratelier' | 'grille' | 'grille_trou' | 'grille_tordue'
  // deux tas : les affaires d'un lampiste (sans ombre à elles), celles d'un fondeur (place juste du tas du puits, mur à 22 px) ; épisode 4 : la lampe de rampe à ses trois hauteurs (flamme à 14, 38, 62)
  | 'tas_lampiste' | 'tas_fondeur' | 'lampe_rampe' | 'lampe_rampe_mi' | 'lampe_rampe_haut'
  // ses affaires sur leur portant : entières, sans le chapeau, le bois nu ; les mêmes tombées, la manche en arc autour de leur milieu ; et ses souliers, restés droits
  // le petit pantin, assis sur sa croix : il se relève en main
  | 'mannequin_assis'
  | 'porte_habit' | 'porte_habit_tete_nue' | 'porte_habit_nu' | 'habits_tombes' | 'souliers'
  // sous la scène : le géant de bois et ses ailes ; la petite maison sans façade, la même une figurine en moins, et ses deux ombres (habitée, vide)
  | 'geant_bois' | 'ailes_bois' | 'maison_poupee' | 'maison_sans_enfant' | 'maison_ombre' | 'maison_murs';
/** 0 = debout, 1 = à l'envers, 2 = couché (haut du modèle vers +x local) */
export type Flip = 0 | 1 | 2;
/** Orientation : 16 pas de 22,5°, sens horaire vu de dessus. */
export interface PlacedObject { uid: number; model: ItemId | PropId; pos: Vec3; yaw: number; flip: Flip; castsShadow: boolean; visible: boolean; /** 0..1 : il laisse voir au travers ce qu'il cache, son ombre par exemple. Pour l'image seulement ; on le prend et on le pose comme avant */ trame?: number; /** son image du moment, quand il bouge sur place (une étoffe dans un souffle). Sa forme à l'ombre, elle, reste celle de son modèle */ image?: Frame; /** son ombre ne monte pas aux murs : quelqu'un y a pris sa place. Elle reste au sol et sur lui. Un nombre : elle y remonte, et n'en est qu'à cette hauteur, px ; pour le jeu elle n'y est pas encore (`remonter`, src/world/remonte.ts) */ auSol?: boolean | number }

// ───────────────────────── LUMIÈRES ─────────────────────────
export interface Light {
  /** un geste vient de la faire naître : elle a sa place dans l'image à l'instant, sans attendre qu'une autre s'éteigne (src/world/choix.ts) */
  vive?: boolean;
  /** le décor peint lui-même fait de l'ombre à cette lumière : tas, maisons, poteaux, sans rien déclarer. Pour l'image seulement : les formes à reconnaître n'en savent rien, ne pas s'en servir devant un écran où l'on compose */
  relief?: boolean;
  id: string;
  pos: Vec3;               // z = hauteur de la flamme
  radius: number;          // portée en px
  color: RGB;
  intensity: number;       // 0 = éteinte
  flicker: number; /** sa force quand les flashs sont réduits, si elle éclate en jouant (l'enclume) */ douce?: number;         // 0..1
  castsShadow: boolean;
  /** elle vient de trop loin pour qu'on en voie la source : elle éclaire, mais rien ne brille à l'endroit où on la pose, ni dans l'air, ni dans l'eau, ni sur le bronze */
  lointaine?: boolean;
}
/** Occulteurs analytiques du décor (piliers, blocs), en plus des voxels. Bas (z1 <= 24), ils servent aussi de table : on peut poser un objet dessus, sauf `noSupport`. */
export type Occluder =
  | { kind: 'box'; x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; noSupport?: boolean; /** une table où l'on compose : montrer son flanc, ou l'air juste au-dessus d'elle, c'est y poser */ aimant?: boolean }
  | { kind: 'cyl'; x: number; y: number; r: number; z0: number; z1: number; noSupport?: boolean };

/** Plan de projection : mur ou drap tendu. Les habitants-ombres y vivent, les ombres composées s'y lisent. */
export interface Screen { id: string; y: number; x0: number; x1: number; z0: number; z1: number; cloth?: boolean; /** montré de face, une main pleine, il ne laisse rien passer derrière lui : la chose se pose à son pied, de notre côté */ devant?: boolean; /** le soleil le frappe par derrière : les ombres du soleil s'y lisent (findShape avec `sun`) */ sunny?: boolean }

export interface Ambience {
  ambient: RGB; ambientGround: RGB;
  sunDir: Vec3; sunColor: RGB;         // sunDir pointe VERS le soleil
  /** canal du masque `sun` à lire (défaut 'r') : une salle peut peindre deux états de son soleil */
  sunChannel?: 'r' | 'g';
  /** force d'une lampe de face contre l'ombre que le soleil pose sur un drap (défaut 1) ; moins : en plein jour, elle ne l'efface que de tout près */
  sunWash?: number;
  /** ce que l'ombre d'une lampe de face retire au soleil sur un drap (défaut 0 : elle n'y laisse qu'un trou dans sa propre lumière) ; vers 1 : une ombre franche, qu'on lit comme celle d'une chose */
  lampShade?: number;
  fog: RGB; fogAmount: number;
  shafts: Shaft[];
  /** le grand soleil peint, en px d'ÉCRAN : il ne bouge pas quand on marche, sa taille est libre. Posé juste après le premier lointain (le ciel), derrière les autres. `horizon` : ligne d'écran sous laquelle on ne le voit plus. `spot` 0..1 : la tache, un neuvième de son rayon, d'un flou à une silhouette nette */
  disc?: { x: number; y: number; r: number; horizon?: number; spot?: number };
  /** ligne d'ÉCRAN où le sol s'arrête : au-dessus, le décor n'est plus là et l'on voit les lointains. Pour une plaine sans bout : la crête ne se rapproche jamais, l'herbe naît sur elle et vient vers nous */
  crest?: number;
  /** étalonnage : 0 = présent, 1 = écho (passé) */
  echo: number;
}
export interface Shaft { x0: number; x1: number; top: number; bottom: number; slant: number; strength: number }

// ───────────────────────── DÉCOR ─────────────────────────
export interface RoomArt {
  id: string; w: number; h: number;
  /** chemins (relatifs à public/) des PNG albedo/geo/mat produits par tools/ */
  albedo: string; geo: string; mat: string;
  /** masque du soleil direct (R), optionnel */
  sun?: string;
  /** couches de lointain déjà éclairées, visibles là où le décor est transparent, de la plus lointaine à la plus proche */
  layers?: BackLayer[];
}
/** À l'écran : sx = x - cam.x * vitesse, sy = y. `sun` : la couche suit l'éclat du soleil ; valeur de sunColor (plus fort canal) pour laquelle elle est peinte. */
export interface BackLayer { image: string; vitesse: number; x: number; y: number; sun?: number }
export interface RoomDef {
  id: string; art: RoomArt;
  screens: Screen[]; occluders: Occluder[];
  /** ce que le décor peint devant nous, en hauteur, et que ni plans ni blocs ne disent : un arc, une poutre. On ne se réveille pas derrière */
  devant?: { y: number; x0: number; x1: number; z0: number; z1: number }[];
  /** ombres du soleil peintes au sol dans l'image `sun`, en polygones : ce que `World.shade` ne peut pas deviner des blocs. Les dessiner et les lire d'ici, une seule fois */
  shades?: Vec2[][];
  /** polygones au sol infranchissables (coordonnées x,y monde) */
  solids: Vec2[][];
  /** zones de vide / eau noire : infranchissables sauf si une ombre crue les couvre */
  voids: Vec2[][];
  /** ses vides sont profonds et à sec : rien n'éclabousse, la chute s'entend plus tard, loin dessous */
  profond?: boolean;
  ambience: Ambience;
  lights: Light[];
  spawn: Record<string, Vec2>;
  /** un coin noir et perché (y : devant le mur, z : hauteur) où quelqu'un se tient sans jamais se montrer ; absent, le coeur en choisit un */
  guet?: Vec3;
  /** matière du sol pour les pas, par polygone ; sinon 'stone' */
  floors?: { poly: Vec2[]; mat: FloorMat }[];
  drips?: Vec3[]; motes?: number;
  /** portée de la lanterne dans ce lieu, px (défaut 150) : une scène a besoin de plus, l'ombre s'y écarte loin de la lampe */
  reach?: number;
  /** zones de silence : voir SilenceZone. Rares, sinon elles ne disent plus rien. */
  silences?: SilenceZone[];
  /** zones de cadrage : voir FrameZone. La première qui contient le héros l'emporte */
  frames?: FrameZone[];
  /** dans une nuit sans lampe, ses couleurs à lui sont multipliées d'autant, et sa trame derrière un drap est plus serrée (défaut 1) ; le lieu peut l'écrire à chaque update : voir src/levels/nuit.ts */
  clarte?: number;
  /** x du milieu du sac ouvert, px à l'image (défaut 240) : là où il ne couvre rien de ce que le lieu montre au bord bas */
  sac?: number;
}
/**
 * Tant que le héros est dans `rect`, la caméra vise `focus` (un seul axe donné : elle le suit sur l'autre) sans sortir de `bounds`, et l'air glisse vers `ambience`
 * (ce qui n'y est pas vient du lieu), le tout en `seconds` (défaut 1,4). `camera.focus` écrit par le niveau ou un souvenir passe avant ; `camera.snap()` après une téléportation tranche net.
 */
export interface FrameZone { id: string; rect: Rect; focus?: Partial<Vec2>; bounds?: Rect; ambience?: Partial<Omit<Ambience, 'echo'>>; seconds?: number }
export type FloorMat = 'stone' | 'water' | 'wood' | 'cloth' | 'dirt' | 'shadow';

// ───────────────────────── HABITANTS-OMBRES (marionnettes articulées) ─────────────────────────
export type PuppetKind = 'chien' | 'enfant' | 'mere' | 'gisant' | /** le même, debout */ 'alite' | 'eteigneur' | 'laveuse' | 'balle'
  // épisode 2 : la femme à la fenêtre, son fils, les gens de la rue (`forme` choisit lequel), une petite lampe que personne ne tient
  | 'vieille' | 'fils' | 'voisin' | 'lampe'
  /** ce que la rue a dressé en travers d'une cale, et qui bascule quand on défait la corde. Origine : le pied de la première porte */
  | 'barricade'
  // l'ombre de celui qui marchait la lampe à la main (`forme` : ce qu'il porte)
  | 'passeur'
  /** épisode 3 : un très vieil homme couché, le bras sur les yeux. `facing` : le côté de sa tête */
  | 'souffrant'
  /** épisode 4 : `forme` = la somme des morceaux qu'on lui a pris (1 tête, 2 bras, 4 cape, 8 canne) */
  | 'acteur' | 'machiniste' | 'souffleuse'
  /** épisode 5 : une petite fille couchée. `facing` : le côté de sa tête ; `forme` 1 : sans le lit */
  | 'derniere' | 'porteur' | 'garcon' | 'ancien'
  /** l'ombre du grand cerf-volant, qui s'envole seule. Origine : le noeud du fil, en l'air ; `lookAt` : l'autre bout du fil ; `patron` : sa forme au départ */
  | 'cerfvolant'
  /** épisode 6 : les gens de la rue (`forme` 10 à 19), de dos, et qui se retournent pour de vrai */
  | 'marcheur'
  /** un gardien, sa cloche sur la tête ; `forme` 0..1 : ce qui est gravé dessus */
  | 'geant';
export interface PuppetPose { [joint: string]: number }
export interface Puppet {
  kind: PuppetKind;
  /** position du point d'appui sur l'écran-mur : x monde, z = hauteur au-dessus du sol */
  x: number; z: number; screenId: string;
  scale: number; facing: 1 | -1;
  anim: string; animTime: number;
  alpha: number;               // 0..1
  /** lueur du regard 0..1 */
  eyes: number;
  /** torsion de peur 0..1 (l'ombre s'étire, tremble) */
  dread: number;
  /** px vers la droite, à hauteur de tête : tout le corps s'incline, les pieds restent où ils sont */
  penche?: number;
  /** glisse au sol au lieu du mur : l'ombre s'allonge vers (dx, dy) ; `nord` (y monde) : rien ne se peint au-delà, là où commence le mur */
  floor?: { y: number; dx: number; dy: number; nord?: number };
  /** appartient à un écho (contour doré) */
  echo?: boolean;
  /** hors d'un souvenir aussi, elle naît de l'encre quand `alpha` monte, et y retourne quand il descend (un souvenir le fait seul) ; `sol` : couchée, elle n'a pas de tête d'où descendre, elle sourd du plancher */
  coule?: boolean | 'sol';
  /** 0..1 : un contour de lumière au présent, pour qu'elle ne se perde pas, noire, devant du bois noir */
  lisere?: number;
  /** point du mur (x, z) que la marionnette regarde, vise ou touche selon l'animation */
  lookAt?: { x: number; z: number };
  /** 0..1 : un chapeau de feutre qui lui vient sur la tête (`voisin`) */
  chapeau?: number;
  /** angle (rad) de ce qui roule */
  tour?: number;
  /** px dont ce qui est mou s'aplatit : sur le sol, ou, négatif, contre ce qu'il a devant lui */
  ecrase?: number;
  /** px dont une balle s'allonge en filant, et vers où (rad, 0 = vers le haut) */
  etire?: number; vers?: number;
  /** quelqu'un la tient : elle est à (dx, dz) de ce point de lui (voir `attache`), à l'image même où il bouge. Elle doit naître après lui */
  dans?: { qui: Puppet; point: string; dx: number; dz: number };
  /** ce que ses mains tiennent est une ombre à part (`dans`) : ses gestes n'en dessinent pas une autre, et ses mains ne traînent pas dans l'encre */
  charge?: boolean;
  /** variante d'un personnage qui en a plusieurs (voisin) */
  forme?: number;
  /** ce que notre ombre porte sur la tête ou au dos, -1 (cornes) .. +1 (ailes), et qui tombe en cendre quand on revient à 0 */
  mue?: number;
  /** ses points exacts au départ, (u, v, grossissement) à la suite, à l'échelle 1 : pour prendre sans couture la place de l'ombre d'un vrai objet */
  patron?: readonly number[];
  /** allure du geste : 1 = normale, 0 = arrêté. Les étoffes, elles, gardent leur temps */
  allure?: number;
  /** la vue suit cette ombre (src/levels/mur.ts, qui tient `player.pos` sur elle) : elle avance au même pixel et à la même image que le décor, sans trembler */
  guide?: boolean;
  /** colonne entière où la peindre ; posée par la scène pour `guide` */
  px?: number;
  /** l'ouverture où elle se tient (une fenêtre), aux mesures de son écran : rien d'elle ne se peint au-delà */
  cadre?: { x0: number; x1: number; z0: number; z1: number };
  /** 0..255 : le fil de jour qui la détache de ceux devant qui elle passe */
  fil?: number;
  /** placée au quart de pixel : quand elle marche, le pied posé ne tremble plus sous elle */
  fin?: boolean;
  /** l'ombre d'objets dont elle sort : on ne voit qu'un seul contour, entre celui de cette ombre et le sien */
  quitte?: Quittee;
  /** ce qu'elle tient à bout de bras, dans la même encre qu'elle (`passeur`) */
  tenu?: Tenu;
}
/** Une chose relevée px par px (ligne 0 en bas), prise par son point (u, v) dans une main qui est à `x` px devant, `z` px au-dessus du sol. `pend` : elle s'y balance. */
export interface Tenu { readonly w: number; readonly h: number; readonly bits: Uint8Array; readonly u: number; readonly v: number; x: number; z: number; pend?: boolean }
/** Une ombre du mur relevée px par px (ligne 0 en bas, coin bas gauche en (x, z)). `tete`, `pieds` : à ces hauteurs du corps qui en sort, 0 = encore elle, 1 = déjà lui. */
export interface Quittee { readonly x: number; readonly z: number; readonly w: number; readonly h: number; readonly bits: Uint8Array; tete: number; pieds: number }

// ───────────────────────── CE QUE LE RENDU REÇOIT CHAQUE IMAGE ─────────────────────────
export interface DrawSprite { frame: Frame; x: number; y: number; z?: number; flipX?: boolean; tint?: RGB; alpha?: number; /** uid de l'objet (Scene.objects) dont cette image EST le corps, montré ailleurs ou en trame : il ne se fait pas d'ombre à lui-même */ corps?: number; /** rang d'une couche de lointain (RoomArt.layers) : l'image y est collée telle quelle, sans lumière, et avance avec elle ; x, y en px de cette couche */ loin?: number; /** caché par un pilier ou un drap, il se devine en trame au travers ; un nombre : la densité de cette trame, 0..1 (défaut .5) */ through?: boolean | number; /** drap tendu qu'on peut déplacer : sa matière est du tissu, les ombres s'y lisent comme sur un drap peint ; poser l'écran du même endroit avec World.setScreen */ cloth?: boolean; /** creusé dans le décor : l'image ne porte aucune couleur, elle dit ce qu'elle fait à la matière qui est dessous (voir src/world/gravures.ts) ; avec `mur` */ creux?: boolean; /** morceau du décor qui bouge (battant, volet) : éclairé comme le mur, et là où sa matière dit « écran » les ombres s'y lisent */ mur?: boolean; /** le son ne le dessine pas : sous la cloche, un vide à sa place (le héros) */ mute?: boolean; /** y du monde : aucun de ses pixels ne passe derrière ce plan (il recouvre pour de bon ce qui s'y tient) ; négatif : il recule de tant, sans changer de place ni de lumière */ devant?: number; /** 0..1 : le plein soleil le mange. Il perd ses couleurs, se creuse jusqu'à son contour, et à 1 il n'en reste presque rien */ pale?: number }
export interface Particle { x: number; y: number; z: number; size: number; color: RGB; alpha: number; glow: number }
/** Un bruit qui dessine. `pos` : d'où il part (jamais dans un mur). `r` : chemin fait par le front en px, sans plafond (r / age = sa vitesse). `power` 0..1. Rien au-delà de `reach` px. Voir src/world/son.ts, qui les fabrique. */
export interface SoundWave { pos: Vec3; r: number; power: number; age: number; reach: number }
/**
 * La vue sous la cloche : noir complet, et chaque bruit y trace les arêtes qu'il touche. Un bruit est une lampe : ce qui se dresse sur son chemin laisse un trou noir derrière lui.
 * `k` : 0 vue normale, 1 vue sous la cloche ; entre les deux, le bord du bronze passe devant les yeux.
 */
export interface Sonar {
  k: number;
  waves: SoundWave[];          // 8 au maximum
  /** points tièdes et flous, vus à travers tout : braises, lampes, géants. `plat` : une lueur au ras du sol, un trait couché qui ne bat pas */
  heat: { pos: Vec3; r: number; k: number; plat?: boolean }[]; // 12 au maximum
  /** nous : où sont nos pieds, et la force 0..1 de la marque froide qui nous suit, par-dessus tout. Autour, un fil de décor reste tracé dans le noir */
  moi?: { pos: Vec3; k: number };
  /** « réduire les flashs » : le front ne claque plus, il monte */
  soft?: boolean;
}

export interface Scene {
  /** nom du DÉCOR (RoomArt.id), pas du lieu : deux lieux peuvent partager les mêmes images */
  roomId: string;
  cam: Vec2;                   // coin haut-gauche, en px monde (peut être fractionnaire, le rendu arrondit)
  time: number;
  ambience: Ambience;
  lights: Light[];             // 6 au maximum
  objects: PlacedObject[];     // 16 au maximum
  occluders: Occluder[];       // 32 au maximum
  screens: Screen[];
  sprites: DrawSprite[];
  puppets: Puppet[];
  particles: Particle[];
  /** silhouette attendue qui « prend vie » : contour lumineux sur un écran ou au sol, 0..1 */
  /** `trouble` : 0 = calme, 1 = le contour se brise et tremble (presque juste). `pale` : une lumière gêne ; u 0..1 : sa place sur la largeur du rectangle, k 0..1 : combien le bord y pâlit. `vide` : au contraire, l'ombre du soleil s'est décrochée de ce tissu, qui la perd d'autant */
  belief: { amount: number; rect: Rect; onFloor: boolean; trouble?: number; pale?: { u: number; k: number }; vide?: boolean; /** 0..1 : l'encre la remplit, et à 1 elle a durci */ prise?: number; /** 0..1 : son bord, à l'instant où elle a durci */ eclat?: number; /** `amount` est ce dont elle est pleine : elle se remplit, franche, des pieds à la tête */ jauge?: boolean }[];
  /** absent : on ne porte pas la cloche */
  sonar?: Sonar;
  /** l'ombre du héros : voir docs/SPOILERS.md. strength : ~0..0.2 naissante, .5 à .9 elle devient franche, noire jusqu'au bout, ses cornes ou ses ailes grandes ouvertes ; nature -1 (cornes) .. +1 (ailes). `crew` : ceux qui voyagent dedans, au soleil ; un par entrée, sa taille (1 = adulte), 8 au maximum */
  heroShadow: { pos: Vec2; strength: number; nature: number; crew?: readonly number[] };
  /** 0..1, absents = 0. `peur` : tout passe au gris, seul ce qui est rouge le reste, les bords se ferment ; `battement` : ils se serrent un instant ; `brule` : un silence si fort que l'image sature */
  post: { fade: number; fadeColor: RGB; shake: number; jolt?: number; flash: number; vignette: number; snuff: number; echoWave: number; /** d'où part cette onde (défaut : le héros) */ echoAt?: Vec3; desat: number; peur?: number; battement?: number; brule?: number };
}

export interface Renderer {
  init(canvas: HTMLCanvasElement): Promise<void>;
  loadRoom(art: RoomArt): Promise<void>;
  registerModels(models: VoxelModel[]): void;
  render(scene: Scene): void;
  resize(cssW: number, cssH: number, dpr: number): void;
  /** `ms` depuis l'image précédente, à chaque image jouée en vrai : si elles tardent durablement le rendu s'allège sans que ça se voie (src/render/allure.ts). Jamais appelé, il reste entier */
  pace(ms: number): void;
  /** au lancement, dessine une fois tout ce qui va servir (des scènes fondues au noir), puis choisit le palier que cette carte tient : la première image visible est déjà fluide */
  roder(scenes: readonly Scene[]): Promise<void>;
  /** relevé : temps moyens en ms (entre deux images ; sur la carte, 0 si inconnu), palier d'allègement 0..3, nom de la carte */
  readonly measure: { frame: number; gpu: number; level: number; card: string };
  /** convertit une position de la souris (px CSS relatifs au canvas) en px internes 480x270 */
  toView(cssX: number, cssY: number): Vec2;
}

// ───────────────────────── ENTRÉES ─────────────────────────
/**
 * Touches PHYSIQUES (KeyboardEvent.code) : marche en AZERTY comme en QWERTY.
 *  use      clic gauche / A            ramasser, actionner, poser l'objet tenu
 *  quick1   F / X                      première touche rapide : l'outil qu'elle porte (la lanterne au départ)
 *  quick2   R / Y                      seconde touche rapide (au départ, la petite cloche qu'on met sur la tête)
 *  lantern  poser / reprendre la lanterne ; helmet : mettre / ôter la petite cloche. Aucune touche à eux : celle des deux qui les porte (src/input/outils.ts)
 *  bell     Espace / B                 sonner la clochette (B : quand il n'y a rien à annuler, src/world/appuis.ts)
 *  veil     clic droit / LT            voiler la lanterne (maintenu)
 *  sprint   Maj maintenu / clic stick gauche   courir un peu : plus vite, plus bruyant
 *  raise    Ctrl ou clic milieu maintenu / RT   lever la lanterne (maintenu : lumière plus haute)
 *  rotL/R   molette, et rien d'autre / LB RB   tourner l'objet
 *  flip     T / clic stick droit       basculer l'objet
 *  cancel   Échap / B
 */
export type Action = 'use' | 'quick1' | 'quick2' | 'lantern' | 'helmet' | 'bell' | 'veil' | 'raise' | 'sprint' | 'rotL' | 'rotR' | 'flip' | 'cancel'
  | 'journal' | 'pause' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slotNext' | 'slotPrev'
  | 'up' | 'down' | 'left' | 'right' | 'confirm' | /** d'une page de menu à l'autre : Q et E, LB et RB */ 'pageL' | 'pageR';
export interface InputState {
  move: Vec2;                  // -1..1, normalisé
  aim: Vec2 | null;            // visée en px internes (souris), null à la manette
  aimStick: Vec2;              // stick droit -1..1
  held(a: Action): boolean;
  pressed(a: Action): boolean; // vrai une seule mise à jour
  released(a: Action): boolean;
  device: 'kbm' | 'pad';
  /** secondes depuis le dernier vrai geste ; un stick qui dérive ou une souris qui tremble sur la table n'en sont pas */
  readonly idle: number;
}
export interface Input extends InputState {
  attach(canvas: HTMLElement, toView: (x: number, y: number) => Vec2): void;
  update(): void;              // une fois par pas de simulation
  rumble(strong: number, weak: number, ms: number): void;
  /** ce que portent les deux touches rapides */
  porter?(p: readonly ['lantern' | 'helmet', 'lantern' | 'helmet']): void;
  /** pour les tests et robots */
  inject(a: Action, down: boolean): void; injectMove(v: Vec2): void; injectAim(v: Vec2 | null): void;
}

// ───────────────────────── AUDIO ─────────────────────────
export type MusicId = 'generique' | 'coulisses' | 'salle' | 'dessous' | 'grenier' | 'atelier' | 'porte' | 'route' | 'attelage' | 'dortoir' | 'fonderie' | 'lampes' | 'toits' | 'cour' | 'arche' | 'matin' | 'menu' | 'puits' | 'lavoir' | 'maison' | 'theatre' | 'veilleur' | 'echo' | 'ciel' | 'silence';
export type SfxId =
  | 'step_stone' | 'step_water' | 'step_wood' | 'step_cloth' | 'step_dirt' | 'step_shadow'
  | 'lantern_light' | 'lantern_put' | 'lantern_take' | 'lantern_veil' | 'lantern_snuff'
  | 'bell' | 'echo_in' | 'echo_out'
  | 'item_take' | 'item_put' | 'item_rotate' | 'item_flip' | 'bag_full' | 'journal_open' | 'journal_page' | 'journal_sketch'
  | 'belief_rise' | 'belief_lock' | 'belief_break' | 'shadow_solid'
  | 'dog_whine' | 'dog_bark' | 'dog_happy' | 'dog_growl'
  | 'child_laugh' | 'child_cough' | /** tout bas, seul : 1 deux hoquets et une plainte, 2 l'air qui sort en tremblant, 3 il se retient */ 'child_sob' | 'child_call' | 'knock' | 'mother_voice' | 'mother_sob' | 'mother_scream' | 'mother_breath' | 'mother_hum'
  | 'dying_murmur' | 'dying_terror' | 'dying_relief'
  | 'watcher_step' | 'watcher_toll' | 'watcher_alert' | 'watcher_slam'
  // la cloche tombe sur quelqu'un : une seule prise, sans métal. `delay` : le vide qu'elle fait avant de frapper, s
  | 'capture_ecrase'
  | 'crow' | 'crow_wings' | 'splash' | 'drip' | 'wheel' | 'chain' | 'gate' | 'shutter' | 'door_open' | 'brazier_light' | 'brazier_out'
  | 'choice_low' | 'ui_move' | 'ui_ok' | 'ui_back' | 'title_hit'
  // gestes du héros : lever et baisser la lanterne, sac, carnet, main posée sur une chose, prise d'un barreau, genou, relevé, réception, objet refusé ou lâché
  | 'lantern_raise' | 'lantern_lower' | 'bag_open' | 'bag_close' | 'journal_close' | 'touch' | 'grip' | 'kneel' | 'rise' | 'land' | 'item_refuse' | 'item_drop'
  // manteau d'un demi-tour vif ; anse et verre qui balancent au départ et à l'arrêt de la marche
  | 'cape' | 'lantern_swing'
  // cuillère contre un bol ; cloche fêlée, une note fausse ; coup d'adulte sur du bois
  | 'spoon' | 'bell_cracked' | 'knock_loud'
  // la rue : drap qu'on tend et qu'on décroche, corde qui file, volets qui claquent de proche en proche, volet qui s'ouvre, lampe qu'on souffle, poutre qu'on lève, girouette, pierres sous le pied, foule qui retient son souffle
  | 'sheet_on' | 'sheet_off' | 'rope' | 'shutters' | 'shutter_open' | 'blow_out' | 'beam' | 'vane' | 'pebbles' | 'gasp'
  // la femme à la fenêtre (1-2 attente, 3 surprise, 4 inquiète) et son fils (1-2 appel, 3 content) : choisir avec `takes`
  | 'old_voice' | 'old_joy' | 'man_call'
  // la laveuse du souvenir : un cri à elle
  | 'washer_scream'
  // l'enfant appelle, toujours les deux mêmes notes. Prises 1-2 joyeux, 3-4 derrière une porte, 5-6 tout bas, 7-8 dehors, tout près : choisir avec `takes`
  | 'child_two'
  // l'étage : jeune garçon (souffle retenu : 1-2 il attend, 3 deux prises d'air, 4 il lâche tout ; rire étouffé ; cri : 1 bref, 2 long), celui qui souffre (souffle : 1-2 qui coûte, 3-4 apaisé ; plainte ; soulagement),
  // l'ancien (toux ; grognement : 1 « va, va », 2 il approuve, 3 il réfléchit), une respiration entière de géant endormi
  | 'boy_breath' | 'boy_laugh' | 'boy_cry' | 'sufferer_breath' | 'sufferer_moan' | 'sufferer_relief' | 'elder_cough' | 'elder_grunt' | 'breath_giant'
  // le bronze : mettre et ôter la petite cloche ; l'onde qui revient de la pierre ; la cloche de l'heure (couvre tout 1,7 s, puis une main l'étouffe) ; braises (boucle) ; porte de bronze poussée (1-2 elle cède d'un pas, 3 elle va au bout) ;
  // fer qu'on tord (1-2 effort sans effet, 3 il cède à .6 s) ; lampe froide (1-6 une seule, 7-8 tout le mur en cinq secondes)
  | 'helm_on' | 'helm_off' | 'ping' | 'hour' | 'coals' | 'bronze_push' | 'iron_bend' | 'lamp_tick'
  // le rond : coeur et sommeil (boucles : `rate` change le pas, pas la hauteur ; trois battements par souffle quand le coeur est à .7), bronze qui glisse (boucle), grande cloche (trois prises, une seule sert), souffles, cloches posées, oiseau, manteau qui s'affaisse
  | 'heart' | 'sleep_breath' | 'bronze_slide' | 'great_bell' | 'breaths_out' | 'bells_down' | 'dawn_bird' | 'crumple'
  // la plume et le grand livre : trait (1-4 bref, 5-9 moyen, 10-12 long), encrier, goutte sur la feuille, bec qui appuie, plume qui tombe ; page déchirée (1 elle résiste, 2 elle reprend, 3 elle vient), page tournée, livre soulevé. À jouer avec `dry`
  | 'plume_trait' | 'plume_trempe' | 'plume_goutte' | 'plume_gratte' | 'plume_tombe' | 'page_dechire' | 'page_tourne' | 'livre_leve'
  // le plein soleil (src/world/jour.ts) : il pâlit (boucle : `gain` et `rate` suivent le danger), il se défait en cendre claire, il revient à l'ombre
  | 'sun_pale' | 'sun_fade' | 'sun_wake'
  // la plaine : un bout de toile qui claque mollement ; une foule immense et presque muette qui passe (une seule prise, 6 s)
  | 'chiffon' | 'foule_ombres'
  // le théâtre : une salle qui applaudit (boucle), sa vraie fin, une paire de mains ; cent vingt personnes qui se taisent (boucle), quelqu'un qui tousse ; strapontin qui se relève ;
  // rideau de velours (touche le plancher à .78 s ; remonte en 1,25 s) ; la souffleuse : elle inspire, puis à 1 s tout l'air s'en va jusqu'à 2,9 s
  | 'applause' | 'applause_end' | 'clap' | 'audience' | 'audience_cough' | 'seat_up' | 'curtain_fall' | 'curtain_rise' | 'prompter_breath'
  // le grelot du petit (1-4 un tintement, 5-6 il court, 7 un seul, tout bas) ; un chapeau qui roule sur les planches et se couche à 2,55 s ; une veste vide qui s'affaisse (à .5 s), puis une manche qui se pose (1,4 s) ;
  // l'air du conte à la petite boîte, arrêté une note trop tôt (1 aujourd'hui, 12 s ; 2 dans un souvenir, 27 s, coupé à 26,8) ; et cette note, dans le ton du grelot
  | 'grelot' | 'chapeau_roule' | 'souffle_manches' | 'air_conte' | 'note_finale'
  // une planche qui tombe à plat ; la salle qui applaudit encore, entendue sous le plancher (boucle)
  | 'marteau' | 'plank_fall' | 'applause_below'
  // le marteau d'un géant sur l'enclume : 1 à 3 un coup franc, 4 et 5 le dernier de la série, plus grave et plus long. Choisir avec `takes`
  | 'forge'
  // les murs : du fer qui roule à des lieues (4 prises) ; toute la ville qui rouvre (1 : 5,6 s ; 2 : 7,5 s, clairsemée) ; une grille mince ; un bout de craie ; toutes les ombres (1 descendent, 2 remontent) ; deux mains
  | 'rails_loin' | 'mille_volets' | 'grille_claque' | 'craie' | 'ombres_plongent' | 'mains_prises'
  // quelqu'un pèse de tout son poids contre une vieille porte, entendu de l'autre côté : 1 la plus forte .. 3 la plus faible
  | 'door_push'
  // la masse et ceux qui la tirent d'un pas : les chaînes, son départ, son arrêt, ce qui la retient, leurs pieds, leur souffle quand c'est fini
  // celui qui nous cherche, quand la peur couvre tout le reste : ce qui bat dans sa poitrine de bronze, et son souffle. Toujours situés sur lui, jamais sur le héros
  | 'coeur_bronze' | 'souffle_bronze'
  | 'chaines_tendues' | 'masse_glisse' | 'masse_arrete' | 'masse_retenue' | 'foule_pas' | 'foule_souffle';
/**
 * SILENCE VOULU : le monde se coupe pour faire ressentir. `depth` 1 = plus rien du tout. `fade` en s, 0 = coupure nette, queue de réverbération comprise.
 * `keep` : ce qui reste audible ; 'corps' = pas, manteau, anse de la lanterne, gestes des mains.
 */
export interface Silence { depth: number; fade: number; keep?: readonly (SfxId | 'corps')[]; /** l'image sature avec lui, jusqu'au bout en tant de secondes, et revient net avec le son. À garder pour les rares silences qui comptent : un par épisode au plus */ brule?: number }
/** Le silence tient tant que le héros est dans `rect` ; `back` = temps du retour des sons (s) ; `once` : ne sert qu'une fois par partie ; `after` : secondes à y rester d'abord, pour qu'un simple passage n'éteigne rien. */
export interface SilenceZone extends Silence { id: string; rect: Rect; back: number; once?: boolean; after?: number }
export interface SfxOpts { /** surface touchée : un objet posé ou lâché sonne aussi selon elle */ on?: FloorMat; x?: number; y?: number; gain?: number; rate?: number; delay?: number; /** prises permises (1..n), quand elles n'ont pas toutes la même humeur : mother_voice 1-2 tendre, 3-4 inquiète, 5-6 suppliante */ takes?: readonly number[]; /** tel quel, contre l'oreille : ni salle, ni souvenir, ni distance ; aucun silence voulu ne le retient */ dry?: boolean; /** `note` seulement, et posée quelque part : la boussole. Une seconde voix à `beat` Hz de la première ; 0 = à l'unisson */ beat?: number; /** objet manipulé : item_take, item_put, item_rotate, item_flip sonnent selon sa matière */ of?: ItemId | PropId }
export interface AudioEngine {
  /** demande au son de sortir : au lancement, puis au premier geste du joueur. La promesse ne finit que lorsqu'il sort (ou qu'il n'y en aura pas) */
  unlock(): Promise<void>;
  /** le son sort vraiment ; absent : moteur muet */
  readonly sonne?: boolean;
  music(id: MusicId, fade?: number): void;
  /** prépare un morceau (chargé, décodé) sans le jouer, pour qu'il parte à l'instant où on le demandera ; la promesse finit quand il est prêt */
  musicReady?(id: MusicId): Promise<void> | void;
  /** secondes écoulées dans le morceau en cours, null si rien ne sonne */
  musicTime?(): number | null;
  /** morceau à couplets : quitte le couplet en cours pour le couplet `n` (0 au départ) à la fin de la phrase qui sonne. Sans effet sur les autres morceaux */
  musicPart?(n: number): void;
  /** le jeu est arrêté (menu de pause, carnet) : un morceau calé sur l'image (`Track.once`) s'arrête avec elle et reprend à la même seconde ; tout le reste continue */
  pause?(v: boolean): void;
  /** tension 0..1 : ajoute les couches de danger par-dessus la musique du lieu ; `from` = le veilleur éveillé le plus proche, d'où vient le battement */
  tension(v: number, from?: Vec2 | null): void;
  /** silence voulu ; null = le monde revient en `back` secondes. Passe au-dessus de la musique, des fonds, des boucles et des effets. */
  hush?(s: Silence | null, back?: number): void;
  /** 0 = présent, 1 = souvenir : étouffe et désaccorde le présent */
  echo(v: number): void;
  /** la peur, 0..1 : le monde s'étouffe comme sous l'eau et s'éloigne ; ce qui vient du veilleur reste plus près, son coeur et son souffle passent devant. Appelé seulement quand elle change */
  peur?(k: number): void;
  /** la petite cloche sur la tête : 0 tête nue, 1 dessous. Appelé seulement quand il change ; de l'un à l'autre en 0,35 s */
  helm?(k: number): void;
  sfx(id: SfxId, o?: SfxOpts): void;
  /** boucles spatialisées : flamme, eau, vent, souffle... */
  loop(key: string, id: SfxId | 'fire' | 'water' | 'wind' | 'hum' | 'crowd' | 'note', o: SfxOpts | null): void;
  listener(x: number, y: number): void;
  volumes(v: { master: number; music: number; sfx: number }): void;
  update(dt: number): void;
  /**
   * entrée dans un lieu (LevelId) : réverbération et fonds sonores. Sans cet appel, le lieu se devine à la musique demandée.
   * `place('frise/lavoir')` : un pan de décor qui a l'air d'un autre lieu. L'air y glisse en quatre secondes ; silences, boucles et musique ne bougent pas.
   */
  place?(level: string): void;
}

// ───────────────────────── RECONNAISSANCE DES OMBRES (CPU) ─────────────────────────
/** Masque binaire d'ombre échantillonné sur un rectangle d'un écran ou du sol. */
export interface ShadowMask { w: number; h: number; bits: Uint8Array; /** 1 = ombre effacée parce que la lampe ne porte pas jusque-là ; absent si rien n'est coupé */ faded?: Uint8Array }
export interface ShadowQuery { /** portée infinie (radius: Infinity) : le soleil, posé très loin dans sa direction */ light: Light; objects: PlacedObject[]; occluders: Occluder[];
  /** mur : rect en (x, z) avec y = plan ; sol : rect en (x, y) avec z = 0 */
  target: { kind: 'wall'; y: number; rect: Rect } | { kind: 'floor'; rect: Rect }; cell: number;
  /** pour une ombre qu'on DESSINE, jamais pour en reconnaître une : bords lissés, comme à l'écran (src/art/models/lisse.ts) */
  lisse?: boolean }
/** x = milieu, z = pied visible (relatifs au rectangle dans matchShape, au monde dans World.findShape) ; tailles visibles en px */
export interface ShapeMatch { score: number; scale: number; x: number; z: number; heightPx: number; widthPx?: number }

// ───────────────────────── NIVEAUX ─────────────────────────
export interface SaveData { version: 1; level: string; checkpoint: string; bag: ItemId[]; grace: number; flags: Record<string, number>; journal: string[]; playSeconds: number;
  /** petits enregistrements de la partie, relus bien plus tard : suites de nombres, une par nom. Voir src/world/traces.ts */
  traces?: Record<string, number[]>;
  /** la salle où l'on est, telle qu'on y est entré : la mort y ramène (src/world/reprise.ts). Absente des vieilles parties */
  salle?: Salle }
/** Ce qu'on avait en entrant dans une salle, et par où. `morts` : combien de fois on y est mort depuis. */
export interface Salle extends Pick<SaveData, 'level' | 'checkpoint' | 'bag' | 'grace' | 'flags' | 'journal' | 'traces'> { helmet?: boolean; morts: number }
