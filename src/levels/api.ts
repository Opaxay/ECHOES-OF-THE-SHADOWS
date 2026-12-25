/**
 * CONTRAT entre le coeur du jeu (src/world/) et les niveaux (src/levels/*).
 * Le coeur implémente World ; chaque niveau implémente Level et ne touche qu'à World.
 */
import type {
  Action, AudioEngine, Flip, Input, ItemId, Light, PlacedObject, PropId, Puppet, Rect, RoomDef, Scene, ShapeMatch, Vec2, Vec3, ShadowQuery, ShadowMask, Particle, DrawSprite,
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
  /** vitesse de l'animation forcée par `anim` : 1 par défaut, 0 = image figée (ex. tenir la première image de 'wake') ; remise à 1 à l'entrée d'un lieu */
  animSpeed?: number;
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
/** Brasero (ou bougie). Le coeur pose l'objet, la flamme et la lumière ; « use » avec la lanterne allumée l'allume, un veilleur l'éteint. */
export interface BrazierState { id: string; pos: Vec2; lit: boolean; radius: number; /** défaut 'brasero' */ model?: PropId; /** hauteur de flamme, défaut selon le modèle */ flameZ?: number; /** hauteur de l'appui, défaut 0 */ z?: number }
export type BurstKind = 'dust' | 'ember' | 'drop' | 'splash' | 'ash' | 'feather' | 'spark';

/** Script en générateur : `yield 1.5` attend 1,5 s ; `yield () => cond` attend une condition ; `yield* autre()` enchaîne. */
export type Script = Generator<number | (() => boolean), void, void>;

/** Scène d'écho : jouée par des marionnettes pendant que le présent s'étouffe. */
export interface EchoScene { id: string; at: Vec2; r: number; once?: boolean; play(w: World): Script; /** croquis ajoutés au carnet à la fin */ sketches?: string[] }

export interface World {
  readonly level: Level; readonly room: RoomDef;
  readonly time: number;
  /** lantern.pos : son pied. Posée, sa flamme (celle qui fait les ombres) est en pos + (0, 6, 10). */
  player: Player; lantern: Lantern;
  objects: PlacedObject[]; puppets: Map<string, Puppet>; watchers: Watcher[]; braziers: BrazierState[]; lights: Light[];
  hotspots: Hotspot[]; particles: Particle[]; extraSprites: DrawSprite[];
  /** Sauvés avec la partie. Une zone de silence `once` qui a servi y laisse `silence_<id>`. */
  flags: Record<string, number>;
  /** nature morale -1 (cruauté) .. +1 (compassion). Ne jamais l'afficher, ne jamais la nommer à l'écran. */
  grace: number;
  post: Scene['post'];
  ambience: RoomDef['ambience'];
  audio: AudioEngine; input: Input;

  // objets
  addObject(model: ItemId | PropId, pos: Vec3, yaw?: number, flip?: Flip, opts?: { pickable?: boolean; /** surface d'appui : hauteur du dessus */ top?: number }): PlacedObject;
  removeObject(uid: number): void;
  /** l'énigme est finie et plus aucun objet ne servira, ni ici ni plus loin : le sac se vide sous les yeux du joueur (`quiet` : sans rien montrer), et rien dans le lieu ne se ramasse plus */
  unload(quiet?: boolean): void;
  /** a-t-il encore cet objet, ou l'avait-il gardé jusqu'à ce que le sac se vide ? */
  kept(id: ItemId): boolean;
  /** hauteur de l'appui le plus haut sous (x, y) : sol, table, objet plat */
  supportAt(x: number, y: number): number;

  // ombres
  /** lumière active la plus forte éclairant ce point, avec ombres (lanterne ou brasero) */
  mainLight(at: Vec3): Light | null;
  allLights(): Light[];
  /** ombre brute sur un mur ou un sol ; `aimed` compte aussi l'objet encore en main, là où on le poserait */
  mask(q: Omit<ShadowQuery, 'objects' | 'occluders'>, aimed?: boolean): ShadowMask;
  /** meilleure correspondance d'une silhouette dans un rectangle d'écran (x, z), toutes lumières confondues. null si rien. x = milieu, z = pied, en coordonnées du monde. */
  findShape(shape: ShapeId, screenId: string, rect: Rect, /** tailles imposées, sévérité, raccord à une échelle réelle (bords des montants et bas, coordonnées du monde) ; loose : sans seuil, pour les réactions intermédiaires */
    o?: { minH?: number; maxH?: number; strict?: number; fit?: { x0: number; x1: number; top: number; tol?: number }; loose?: boolean; /** compte aussi l'objet encore en l'air, là où on le poserait (défaut : non) */ aimed?: boolean }): (ShapeMatch & { widthPx: number; light: Light }) | null;
  /** part 0..1 du polygone de vide couverte de bord à bord par une ombre portée au sol, dans la direction dir */
  bridgeCoverage(corridor: Rect, dir: 'x' | 'y'): number;
  /** rend un corridor (sol) ou une échelle (mur) praticable tant que c'est vrai ; affiche la lisière et joue shadow_solid */
  setSolidShadow(id: string, on: boolean, rect: Rect, onFloor: boolean, /** mur : écran porteur ; défaut, le plus proche du héros */ screenId?: string): void;
  setBelief(id: string, amount: number, rect: Rect, onFloor?: boolean): void;

  // mise en scène
  run(script: Script): () => void;         // renvoie l'arrêt
  /** Échap (ou B) fait sortir le joueur d'un souvenir à tout instant : une scène rend dans un `finally` tout ce qu'elle emprunte au lieu */
  playEcho(scene: EchoScene): void; readonly inEcho: boolean;
  puppet(id: string, init: Partial<Puppet> & Pick<Puppet, 'kind' | 'x' | 'screenId'>): Puppet;
  removePuppet(id: string): void;
  camera: { focus: Vec2 | null; bounds: Rect; shake(power: number, seconds: number): void; snap(): void };
  fade(to: number, seconds: number): Script;
  noise(at: Vec2, radius: number): void;   // bruit entendu par les veilleurs
  /** l'instant compte : silence de la musique, note grave, léger ralenti. Le jeu n'en dit pas plus. */
  weigh(delta: number): void;              // modifie grace de delta
  crow(at: Vec2, opts?: { /** 'bronze' : un éclat au bec, peint avec lui */ carrying?: ItemId | 'bronze'; seconds?: number; /** hauteur du perchoir */ z?: number; /** déjà posé, sans arrivée */ perched?: boolean; /** lâche l'objet en se posant */ drop?: boolean }): void;
  sketch(id: string): void;                // ajoute un croquis au carnet
  checkpoint(id: string): void;
  snuff(by?: Watcher): void;               // mise à mort de la lanterne
  goto(level: LevelId, checkpoint: string): void;

  // ── outils ajoutés par le coeur ──
  /** vraie prise d'escalade : grimpable, sans lisière ni son d'ombre. Se raccorde bout à bout avec une échelle d'ombre (rect en x, z). */
  setLadder(id: string, on: boolean, rect: Rect, screenId?: string): void;
  /** vraie passerelle au-dessus d'un vide : corridor praticable, sans lisière ni son d'ombre */
  setWalkway(id: string, on: boolean, rect: Rect): void;
  /** sol en hauteur : le héros y marche, confiné au rectangle (x, y) à la hauteur z ; on y monte et on en redescend par une échelle */
  setPlatform(id: string, on: boolean, rect: Rect, z: number): void;
  /** allume ou éteint un brasero avec son, braises et bruit */
  setBrazier(id: string, lit: boolean, loud?: boolean): void;
  burst(kind: BurstKind, at: Vec3, n?: number): void;
  /** rond dans l'eau */
  ripple(at: Vec2, k?: number): void;
  /** seuil de reconnaissance corrigé par la nature du héros (docs/SPOILERS.md §4) : à utiliser pour tout seuil de score,
   *  et comme sévérité : findShape('coupe', id, rect, { strict: w.threshold(1, 'confiance') }) */
  threshold(base: number, feeling: 'peur' | 'confiance'): number;
  /** montre l'icône de la touche au-dessus d'un point (défaut : le héros). Une seule fois par partie : sans effet dès que le geste a été fait. Le coeur montre déjà marcher, prendre, tourner, basculer, poser et reprendre la lanterne. */
  hint(id: Action | 'move' | 'aim', at?: Vec3): void;
  /** fin de l'épisode : carton de fin, puis retour au titre */
  endEpisode(): void;
  /** le corbeau est-il encore là ? */
  readonly crowAlive: boolean;
  /** où il est en ce moment, en vol ou posé ; null s'il n'est pas là */
  readonly crowAt: (Vec3 & { facing: 1 | -1; /** ce qu'il a au bec */ carrying: ItemId | 'bronze' | null }) | null;
  /** objet tenu devant une lanterne posée : son ombre compte déjà dans la reconnaissance ; sert à cadrer un petit rectangle de recherche. null lanterne en main */
  readonly held: PlacedObject | null;
  /** l'objet là où « use » le poserait à cet instant (son fantôme), null si la place manque ou si rien n'est en main */
  readonly aimed: PlacedObject | null;
  /** où l'image montre l'objet visé : il glisse vers `aimed` au lieu de sauter */
  readonly aimedShown: Vec3 | null;
}

/**
 * Un module de niveau (src/levels/<id>.ts) exporte par défaut une FABRIQUE `() => Level` : l'état interne repart à zéro à chaque chargement.
 * Ce que le coeur fait seul, sans que le niveau s'en occupe : bruits de pas, cloche (elle lance d'elle-même l'EchoScene de `echoes` dont le cercle
 * contient le héros, puis appelle onBell), allumage des braseros, bruit et lumière pour les veilleurs, chute dans le vide, escalade, contact mortel.
 * `hearing` = distance (px) à laquelle le veilleur entend un pas normal sur la pierre ; `noise(at, r)` est entendu si distance <= r * hearing / 100
 * (r = 100 : un pas ; 25 : un pas voilé ; 520 : la cloche). `heat` = distance à laquelle il sent une lanterne portée normalement.
 * À l'arrivée, l'écran est noir : le coeur ouvre seul le fondu, SAUF si init() lance w.fade(...) ou gèle le héros (cinématique : à vous d'éclaircir).
 * findShape / bridgeCoverage : à appeler à chaque update ; le coeur étale le calcul et ne recalcule que si quelque chose a bougé.
 */
export interface Level {
  id: LevelId; room: RoomDef; echoes: EchoScene[];
  init(w: World, checkpoint: string): void;
  update(w: World, dt: number): void;
  onUse?(w: World, hotspotId: string): void;
  onBell?(w: World, at: Vec2): void;
  onPick?(w: World, o: PlacedObject): void;
  onPlace?(w: World, o: PlacedObject): void;
  /** évènement franchi par l'animation d'une marionnette (voir PUPPET_ANIMS) : à caler avec les sons */
  onPuppetEvent?(w: World, id: string, event: string): void;
  onSnuffed?(w: World): void;              // après le noir : remettre veilleurs et héros à une position juste
}
