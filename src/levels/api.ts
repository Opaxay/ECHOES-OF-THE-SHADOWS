/**
 * CONTRAT entre le coeur du jeu (src/world/) et les niveaux (src/levels/*).
 * Le coeur implémente World ; chaque niveau implémente Level et ne touche qu'à World.
 */
import type {
  AudioEngine, Flip, Input, ItemId, Light, PlacedObject, PropId, Puppet, Rect, RoomDef, Scene, ShapeMatch, Vec2, Vec3, ShadowQuery, ShadowMask, Particle, DrawSprite,
} from '../core/types';

export type LevelId = 'puits' | 'lavoir' | 'seuil' | 'dehors';
/** Silhouettes que quelqu'un sait reconnaître (gabarits dans src/world/templates.ts). */
export type ShapeId = 'disque' | 'echelle' | 'coupe' | 'cloche' | 'enfant' | 'enfant_sans_tete' | 'demon' | 'passeur';

export interface Player {
  pos: Vec2; vel: Vec2; facing: 'n' | 's' | 'e' | 'w'; radius: number;
  /** z du sol sous le héros (échelle, plateforme) */
  z: number;
  bag: (ItemId | null)[]; slot: number;   // 4 emplacements
  hasLantern: boolean;                     // la porte sur lui
  hasBell: boolean;
  veiled: boolean; raised: boolean;
  frozen: boolean;                         // cinématique
  /** force une animation (ex. 'wake', 'climb', 'kneel', 'knock') ; null = automatique */
  anim: string | null;
  visible: boolean;
}
export interface Lantern { lit: boolean; carried: boolean; pos: Vec3 /* si posée */ }

export interface Hotspot { id: string; x: number; y: number; r: number; enabled: boolean; /** icône de touche montrée la première fois */ hint?: boolean }

export interface Watcher {
  id: string; pos: Vec2; facing: 1 | -1;
  state: 'dort' | 'ronde' | 'ecoute' | 'cherche' | 'charge' | 'eteint' | 'retour' | 'script';
  path: Vec2[]; speed: number;
  /** ouïe et sensibilité à la lumière : rayons en px */
  hearing: number; heat: number;
  target: Vec2 | null; anim: string; animTime: number;
}
export interface BrazierState { id: string; pos: Vec2; lit: boolean; radius: number }

/** Script en générateur : `yield 1.5` attend 1,5 s ; `yield () => cond` attend une condition ; `yield* autre()` enchaîne. */
export type Script = Generator<number | (() => boolean), void, void>;

/** Scène d'écho : jouée par des marionnettes pendant que le présent s'étouffe. */
export interface EchoScene { id: string; at: Vec2; r: number; once?: boolean; play(w: World): Script; /** croquis ajoutés au carnet à la fin */ sketches?: string[] }

export interface World {
  readonly level: Level; readonly room: RoomDef;
  readonly time: number;
  player: Player; lantern: Lantern;
  objects: PlacedObject[]; puppets: Map<string, Puppet>; watchers: Watcher[]; braziers: BrazierState[]; lights: Light[];
  hotspots: Hotspot[]; particles: Particle[]; extraSprites: DrawSprite[];
  flags: Record<string, number>;
  /** nature morale -1 (cruauté) .. +1 (compassion). Ne jamais l'afficher, ne jamais la nommer à l'écran. */
  grace: number;
  post: Scene['post'];
  ambience: RoomDef['ambience'];
  audio: AudioEngine; input: Input;

  // objets
  addObject(model: ItemId | PropId, pos: Vec3, yaw?: number, flip?: Flip, opts?: { pickable?: boolean; /** surface d'appui : hauteur du dessus */ top?: number }): PlacedObject;
  removeObject(uid: number): void;
  /** hauteur de l'appui le plus haut sous (x, y) : sol, table, objet plat */
  supportAt(x: number, y: number): number;

  // ombres
  /** lumière active la plus forte éclairant ce point, avec ombres (lanterne ou brasero) */
  mainLight(at: Vec3): Light | null;
  allLights(): Light[];
  mask(q: Omit<ShadowQuery, 'objects' | 'occluders'>): ShadowMask;
  /** meilleure correspondance d'une silhouette dans un rectangle d'écran (x, z), toutes lumières confondues. null si rien. */
  findShape(shape: ShapeId, screenId: string, rect: Rect): (ShapeMatch & { light: Light }) | null;
  /** part 0..1 du polygone de vide couverte de bord à bord par une ombre portée au sol, dans la direction dir */
  bridgeCoverage(corridor: Rect, dir: 'x' | 'y'): number;
  /** rend un corridor (sol) ou une échelle (mur) praticable tant que c'est vrai ; affiche la lisière et joue shadow_solid */
  setSolidShadow(id: string, on: boolean, rect: Rect, onFloor: boolean): void;
  setBelief(id: string, amount: number, rect: Rect, onFloor?: boolean): void;

  // mise en scène
  run(script: Script): () => void;         // renvoie l'arrêt
  playEcho(scene: EchoScene): void; readonly inEcho: boolean;
  puppet(id: string, init: Partial<Puppet> & Pick<Puppet, 'kind' | 'x' | 'screenId'>): Puppet;
  removePuppet(id: string): void;
  camera: { focus: Vec2 | null; bounds: Rect; shake(power: number, seconds: number): void; snap(): void };
  fade(to: number, seconds: number): Script;
  noise(at: Vec2, radius: number): void;   // bruit entendu par les veilleurs
  /** l'instant compte : silence de la musique, note grave, léger ralenti. Le jeu n'en dit pas plus. */
  weigh(delta: number): void;              // modifie grace de delta
  crow(at: Vec2, opts?: { carrying?: ItemId; seconds?: number }): void;
  sketch(id: string): void;                // ajoute un croquis au carnet
  checkpoint(id: string): void;
  snuff(by?: Watcher): void;               // mise à mort de la lanterne
  goto(level: LevelId, checkpoint: string): void;
}

export interface Level {
  id: LevelId; room: RoomDef; echoes: EchoScene[];
  init(w: World, checkpoint: string): void;
  update(w: World, dt: number): void;
  onUse?(w: World, hotspotId: string): void;
  onBell?(w: World, at: Vec2): void;
  onPick?(w: World, o: PlacedObject): void;
  onPlace?(w: World, o: PlacedObject): void;
  onSnuffed?(w: World): void;              // après le noir : remettre veilleurs et héros à une position juste
}
