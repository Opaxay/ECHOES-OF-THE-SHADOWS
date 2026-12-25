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
export interface Frame { surface: Surface; ax: number; ay: number }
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
}
export type ItemId = 'balle' | 'chaise' | 'cerfvolant' | 'manteau' | 'seau' | 'pot' | 'bois_cerf' | 'cage' | 'chandelier' | 'branche';
export type PropId = 'poupee' | 'panier' | 'patere' | 'tas_puits' | 'brasero' | 'roue' | 'cruche' | 'bougie';
/** 0 = debout, 1 = à l'envers, 2 = couché (haut du modèle vers +x local) */
export type Flip = 0 | 1 | 2;
/** Orientation : 16 pas de 22,5°, sens horaire vu de dessus. */
export interface PlacedObject { uid: number; model: ItemId | PropId; pos: Vec3; yaw: number; flip: Flip; castsShadow: boolean; visible: boolean }

// ───────────────────────── LUMIÈRES ─────────────────────────
export interface Light {
  id: string;
  pos: Vec3;               // z = hauteur de la flamme
  radius: number;          // portée en px
  color: RGB;
  intensity: number;       // 0 = éteinte
  flicker: number;         // 0..1
  castsShadow: boolean;
}
/** Occulteurs analytiques du décor (piliers, blocs), en plus des voxels. Bas (z1 <= 24), ils servent aussi de table : on peut poser un objet dessus, sauf `noSupport`. */
export type Occluder =
  | { kind: 'box'; x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; noSupport?: boolean }
  | { kind: 'cyl'; x: number; y: number; r: number; z0: number; z1: number; noSupport?: boolean };

/** Plan de projection : mur ou drap tendu. Les habitants-ombres y vivent, les ombres composées s'y lisent. */
export interface Screen { id: string; y: number; x0: number; x1: number; z0: number; z1: number; cloth?: boolean }

export interface Ambience {
  ambient: RGB; ambientGround: RGB;
  sunDir: Vec3; sunColor: RGB;         // sunDir pointe VERS le soleil
  /** canal du masque `sun` à lire (défaut 'r') : une salle peut peindre deux états de son soleil */
  sunChannel?: 'r' | 'g';
  fog: RGB; fogAmount: number;
  shafts: Shaft[];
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
  /** polygones au sol infranchissables (coordonnées x,y monde) */
  solids: Vec2[][];
  /** zones de vide / eau noire : infranchissables sauf si une ombre crue les couvre */
  voids: Vec2[][];
  ambience: Ambience;
  lights: Light[];
  spawn: Record<string, Vec2>;
  /** matière du sol pour les pas, par polygone ; sinon 'stone' */
  floors?: { poly: Vec2[]; mat: FloorMat }[];
  drips?: Vec3[]; motes?: number;
  /** zones de silence : voir SilenceZone. Rares, sinon elles ne disent plus rien. */
  silences?: SilenceZone[];
}
export type FloorMat = 'stone' | 'water' | 'wood' | 'cloth' | 'dirt' | 'shadow';

// ───────────────────────── HABITANTS-OMBRES (marionnettes articulées) ─────────────────────────
export type PuppetKind = 'chien' | 'enfant' | 'mere' | 'gisant' | 'eteigneur' | 'laveuse' | 'balle';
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
  /** glisse au sol au lieu du mur : l'ombre s'allonge vers (dx, dy) ; `nord` (y monde) : rien ne se peint au-delà, là où commence le mur */
  floor?: { y: number; dx: number; dy: number; nord?: number };
  /** appartient à un écho (contour doré) */
  echo?: boolean;
  /** point du mur (x, z) que la marionnette regarde, vise ou touche selon l'animation */
  lookAt?: { x: number; z: number };
  /** angle (rad) de ce qui roule */
  tour?: number;
}

// ───────────────────────── CE QUE LE RENDU REÇOIT CHAQUE IMAGE ─────────────────────────
export interface DrawSprite { frame: Frame; x: number; y: number; z?: number; flipX?: boolean; tint?: RGB; alpha?: number; /** caché par un pilier ou un drap, il se devine en trame au travers */ through?: boolean }
export interface Particle { x: number; y: number; z: number; size: number; color: RGB; alpha: number; glow: number }
export interface Scene {
  roomId: string;
  cam: Vec2;                   // coin haut-gauche, en px monde (peut être fractionnaire, le rendu arrondit)
  time: number;
  ambience: Ambience;
  lights: Light[];             // 6 au maximum
  objects: PlacedObject[];     // 16 au maximum
  occluders: Occluder[];       // 16 au maximum
  screens: Screen[];
  sprites: DrawSprite[];
  puppets: Puppet[];
  particles: Particle[];
  /** silhouette attendue qui « prend vie » : contour lumineux sur un écran ou au sol, 0..1 */
  belief: { amount: number; rect: Rect; onFloor: boolean }[];
  /** l'ombre naissante du héros : voir docs/SPOILERS.md. strength ~0..0.2, nature -1 (cornes) .. +1 (ailes) */
  heroShadow: { pos: Vec2; strength: number; nature: number };
  post: { fade: number; fadeColor: RGB; shake: number; jolt?: number; flash: number; vignette: number; snuff: number; echoWave: number; desat: number };
}

export interface Renderer {
  init(canvas: HTMLCanvasElement): Promise<void>;
  loadRoom(art: RoomArt): Promise<void>;
  registerModels(models: VoxelModel[]): void;
  render(scene: Scene): void;
  resize(cssW: number, cssH: number, dpr: number): void;
  /** convertit une position de la souris (px CSS relatifs au canvas) en px internes 480x270 */
  toView(cssX: number, cssY: number): Vec2;
}

// ───────────────────────── ENTRÉES ─────────────────────────
/**
 * Touches PHYSIQUES (KeyboardEvent.code) : marche en AZERTY comme en QWERTY.
 *  use      clic gauche / A            ramasser, actionner, poser l'objet tenu
 *  lantern  F / X                      poser / reprendre la lanterne
 *  bell     Espace / Y                 sonner la cloche
 *  veil     clic droit / LT            voiler la lanterne (maintenu)
 *  sprint   Maj maintenu / clic stick gauche   courir un peu : plus vite, plus bruyant
 *  raise    Ctrl ou clic milieu maintenu / RT   lever la lanterne (maintenu : lumière plus haute)
 *  rotL/R   molette, et rien d'autre / LB RB   tourner l'objet
 *  flip     T / clic stick droit       basculer l'objet
 *  cancel   Échap / B
 */
export type Action = 'use' | 'lantern' | 'bell' | 'veil' | 'raise' | 'sprint' | 'rotL' | 'rotR' | 'flip' | 'cancel'
  | 'journal' | 'pause' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slotNext' | 'slotPrev'
  | 'up' | 'down' | 'left' | 'right' | 'confirm';
export interface InputState {
  move: Vec2;                  // -1..1, normalisé
  aim: Vec2 | null;            // visée en px internes (souris), null à la manette
  aimStick: Vec2;              // stick droit -1..1
  held(a: Action): boolean;
  pressed(a: Action): boolean; // vrai une seule mise à jour
  released(a: Action): boolean;
  device: 'kbm' | 'pad';
}
export interface Input extends InputState {
  attach(canvas: HTMLElement, toView: (x: number, y: number) => Vec2): void;
  update(): void;              // une fois par pas de simulation
  rumble(strong: number, weak: number, ms: number): void;
  /** pour les tests et robots */
  inject(a: Action, down: boolean): void; injectMove(v: Vec2): void; injectAim(v: Vec2 | null): void;
}

// ───────────────────────── AUDIO ─────────────────────────
export type MusicId = 'menu' | 'puits' | 'lavoir' | 'maison' | 'theatre' | 'veilleur' | 'echo' | 'ciel' | 'silence';
export type SfxId =
  | 'step_stone' | 'step_water' | 'step_wood' | 'step_cloth' | 'step_dirt' | 'step_shadow'
  | 'lantern_light' | 'lantern_put' | 'lantern_take' | 'lantern_veil' | 'lantern_snuff'
  | 'bell' | 'echo_in' | 'echo_out'
  | 'item_take' | 'item_put' | 'item_rotate' | 'item_flip' | 'bag_full' | 'journal_open' | 'journal_page' | 'journal_sketch'
  | 'belief_rise' | 'belief_lock' | 'belief_break' | 'shadow_solid'
  | 'dog_whine' | 'dog_bark' | 'dog_happy' | 'dog_growl'
  | 'child_laugh' | 'child_cough' | 'child_call' | 'knock' | 'mother_voice' | 'mother_sob' | 'mother_scream' | 'mother_breath'
  | 'dying_murmur' | 'dying_terror' | 'dying_relief'
  | 'watcher_step' | 'watcher_toll' | 'watcher_alert' | 'watcher_slam'
  | 'crow' | 'crow_wings' | 'splash' | 'drip' | 'wheel' | 'chain' | 'gate' | 'shutter' | 'door_open' | 'brazier_light' | 'brazier_out'
  | 'choice_low' | 'ui_move' | 'ui_ok' | 'ui_back' | 'title_hit'
  // gestes du héros : lever et baisser la lanterne, sac, carnet, main posée sur une chose, prise d'un barreau, genou, relevé, réception, objet refusé ou lâché
  | 'lantern_raise' | 'lantern_lower' | 'bag_open' | 'bag_close' | 'journal_close' | 'touch' | 'grip' | 'kneel' | 'rise' | 'land' | 'item_refuse' | 'item_drop'
  // manteau d'un demi-tour vif ; anse et verre qui balancent au départ et à l'arrêt de la marche
  | 'cape' | 'lantern_swing';
/**
 * SILENCE VOULU : le monde se coupe pour faire ressentir. `depth` 1 = plus rien du tout. `fade` en s, 0 = coupure nette, queue de réverbération comprise.
 * `keep` : ce qui reste audible ; 'corps' = pas, manteau, anse de la lanterne, gestes des mains.
 */
export interface Silence { depth: number; fade: number; keep?: readonly (SfxId | 'corps')[] }
/** Le silence tient tant que le héros est dans `rect` ; `back` = temps du retour des sons (s) ; `once` : ne sert qu'une fois par partie ; `after` : secondes à y rester d'abord, pour qu'un simple passage n'éteigne rien. */
export interface SilenceZone extends Silence { id: string; rect: Rect; back: number; once?: boolean; after?: number }
export interface SfxOpts { /** surface touchée : un objet posé ou lâché sonne aussi selon elle */ on?: FloorMat; x?: number; y?: number; gain?: number; rate?: number; delay?: number; /** prises permises (1..n), quand elles n'ont pas toutes la même humeur : mother_voice 1-2 tendre, 3-4 inquiète, 5-6 suppliante */ takes?: readonly number[]; /** objet manipulé : item_take, item_put, item_rotate, item_flip sonnent selon sa matière */ of?: ItemId | PropId }
export interface AudioEngine {
  unlock(): Promise<void>;     // au premier geste du joueur
  music(id: MusicId, fade?: number): void;
  /** tension 0..1 : ajoute les couches de danger par-dessus la musique du lieu ; `from` = le veilleur éveillé le plus proche, d'où vient le battement */
  tension(v: number, from?: Vec2 | null): void;
  /** silence voulu ; null = le monde revient en `back` secondes. Passe au-dessus de la musique, des fonds, des boucles et des effets. */
  hush?(s: Silence | null, back?: number): void;
  /** 0 = présent, 1 = souvenir : étouffe et désaccorde le présent */
  echo(v: number): void;
  sfx(id: SfxId, o?: SfxOpts): void;
  /** boucles spatialisées : flamme, eau, vent, souffle... */
  loop(key: string, id: SfxId | 'fire' | 'water' | 'wind' | 'hum' | 'crowd', o: SfxOpts | null): void;
  listener(x: number, y: number): void;
  volumes(v: { master: number; music: number; sfx: number }): void;
  update(dt: number): void;
  /** entrée dans un lieu (LevelId) : réverbération et fonds sonores. Sans cet appel, le lieu se devine à la musique demandée. */
  place?(level: string): void;
}

// ───────────────────────── RECONNAISSANCE DES OMBRES (CPU) ─────────────────────────
/** Masque binaire d'ombre échantillonné sur un rectangle d'un écran ou du sol. */
export interface ShadowMask { w: number; h: number; bits: Uint8Array; /** 1 = ombre effacée parce que la lampe ne porte pas jusque-là ; absent si rien n'est coupé */ faded?: Uint8Array }
export interface ShadowQuery { light: Light; objects: PlacedObject[]; occluders: Occluder[];
  /** mur : rect en (x, z) avec y = plan ; sol : rect en (x, y) avec z = 0 */
  target: { kind: 'wall'; y: number; rect: Rect } | { kind: 'floor'; rect: Rect }; cell: number }
/** x = milieu, z = pied visible (relatifs au rectangle dans matchShape, au monde dans World.findShape) ; tailles visibles en px */
export interface ShapeMatch { score: number; scale: number; x: number; z: number; heightPx: number; widthPx?: number }

// ───────────────────────── NIVEAUX ─────────────────────────
export interface SaveData { version: 1; level: string; checkpoint: string; bag: ItemId[]; grace: number; flags: Record<string, number>; journal: string[]; playSeconds: number }
