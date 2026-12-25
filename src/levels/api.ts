/**
 * CONTRAT entre le coeur du jeu (src/world/) et les niveaux (src/levels/*).
 * Le coeur implémente World ; chaque niveau implémente Level et ne touche qu'à World.
 */
import type {
  Action, AudioEngine, Flip, Input, ItemId, Light, PlacedObject, PropId, Puppet, Rect, RoomDef, Scene, ShapeMatch, Vec2, Vec3, ShadowQuery, ShadowMask, Particle, DrawSprite, Screen,
} from '../core/types';

export type LevelId = 'puits' | 'lavoir' | 'seuil' | 'dehors' | 'toits' | 'cour' | 'arche' | 'dortoir' | 'fonderie' | 'lampes'
  // aucun chapitre ni aucun lieu n'y mène encore : `?level=fond&at=start`
  | 'fond' | 'frise' | 'rond';
/** Silhouettes que quelqu'un sait reconnaître (gabarits dans src/world/templates.ts). */
export type ShapeId = 'disque' | 'echelle' | 'coupe' | 'cloche' | 'enfant' | 'enfant_sans_tete' | 'demon' | 'passeur'
  // épisode 2 : un homme en manteau et chapeau ; un homme portant un enfant sur ses épaules
  | 'homme' | 'pere_enfant'
  // épisode 3 : une petite robe sous une cloche ; la grande cloche et sa robe
  | 'petit_cloche' | 'ancien'
  // épisodes 4 et 5 : le pantin (sa tige ne compte pas) ; le cerf-volant en vol
  | 'marionnette' | 'cerf_volant';

export interface Player {
  pos: Vec2; vel: Vec2; facing: 'n' | 's' | 'e' | 'w'; radius: number;
  /** z du sol sous le héros (échelle, plateforme) */
  z: number;
  bag: (ItemId | null)[]; slot: number;   // 4 emplacements
  /** la porte sur lui. Faux avec `lantern.carried` vrai (sa valeur à l'entrée) : il n'a plus de lanterne du tout, ni lumière, ni son, ni touche. À redire dans init(), reprises comprises */
  hasLantern: boolean;
  hasBell: boolean;
  veiled: boolean; raised: boolean;
  /** la petite cloche est sur sa tête : noir complet, chaque bruit dessine (Scene.sonar) */
  helmet: boolean;
  /** il a cette cloche avec lui : sans lanterne du tout, la touche de la lanterne la met et l'ôte. Faux à l'entrée d'un lieu : à redire dans init(). `helmet` passe d'un lieu à l'autre, pas d'une partie à l'autre */
  hasHelmet: boolean;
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
  /**
   * Dort debout. En état 'dort' : `dort_debout`, ou la pose que le niveau lui donne (remue, salue, penche_ecoute, tord, sonneur_…) ; `animTime` règle sa phase.
   * On bute contre lui. Réveillé, il cherche, et s'il n'a qu'un point de ronde il y retourne et se rendort. Le coeur fait entendre les souffles.
   */
  standing?: boolean;
  /** où il regarde quand il dort debout ou qu'un script le tient, rad : 0 = est, puis dans le sens des aiguilles */
  cap?: number;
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
    o?: { minH?: number; maxH?: number; strict?: number; fit?: { x0: number; x1: number; top: number; tol?: number }; loose?: boolean; /** compte aussi l'objet encore en l'air, là où on le poserait (défaut : non) */ aimed?: boolean; /** lit l'ombre du SOLEIL sur un écran `sunny`, moins ce qu'une lampe efface en éclairant le tissu de face */ sun?: boolean; /** lit le trou que l'objet laisse dans le dessin du dernier coup de cloche du héros (origine : sa tête, là où il était). null tant que le son n'a pas atteint l'écran, et quand le dessin s'est effacé */ sound?: boolean }): (ShapeMatch & { widthPx: number; light: Light }) | null;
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
  noise(at: Vec2, radius: number): void;   // bruit entendu par les veilleurs ; sous la cloche, il dessine aussi
  /** l'instant compte : silence de la musique, note grave, léger ralenti. Le jeu n'en dit pas plus. */
  weigh(delta: number): void;              // modifie grace de delta
  crow(at: Vec2, opts?: { /** 'bronze' : un éclat au bec, peint avec lui */ carrying?: ItemId | 'bronze'; seconds?: number; /** hauteur du perchoir */ z?: number; /** déjà posé, sans arrivée */ perched?: boolean; /** lâche l'objet en se posant */ drop?: boolean }): void;
  sketch(id: string): void;                // ajoute un croquis au carnet
  checkpoint(id: string): void;
  snuff(by?: Watcher): void;               // mise à mort de la lanterne
  /**
   * Un fondu au noir, puis l'autre lieu. `net` : pas de noir, pas une image perdue. Le lieu a été préparé avant (`prepare`), on y entre entre deux images ;
   * la musique, le silence demandé et les boucles continuent (celles que son init() ou son premier update() ne redemande pas sous la même clé s'éloignent en une seconde),
   * et c'est à init() de placer la caméra (`camera.focus`) et de reprendre `arrival`. `post` n'est pas remis à zéro.
   */
  goto(level: LevelId, checkpoint: string, o?: { net?: boolean }): void;
  /** charge un lieu et son décor pendant qu'on joue ici, et dessine d'avance son image de départ, pour un `goto(…, { net: true })`. Un seul lieu d'avance à la fois. Appelle-le plusieurs secondes avant, à un moment calme ; son init() est jouée une première fois à blanc, `arrival` à null */
  prepare(level: LevelId, checkpoint?: string): void;
  /** pendant l'init() d'une arrivée `net`, et seulement là : le lieu quitté, ses marionnettes telles qu'elles étaient, le coin haut-gauche de sa caméra */
  readonly arrival: { level: LevelId; puppets: ReadonlyMap<string, Puppet>; camera: Vec2 } | null;
  /** le générique, avec les traces de la partie, puis le titre */
  credits(): void;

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
  /** fin de l'épisode : carton de fin, puis l'épisode suivant (`next`), ou le titre s'il n'y en a pas encore */
  endEpisode(next?: { level: LevelId; checkpoint: string }): void;

  // ── épisode 2 et suivants ──
  /** ajoute (un drap au soleil par défaut), déplace (partiel) ou retire (null) un écran, pour cette partie seulement ; le drap qu'on voit est un DrawSprite `cloth` ajouté à `extraSprites` (images toutes faites : src/art/drap.ts) */
  setScreen(id: string, s: Partial<Screen> | null): void;
  /** de l'ombre du soleil tombée dans ce rectangle (x, z) d'un écran `sunny`, la part 0..1 qui se voit encore, aucune lampe ne l'effaçant de face ; 0 s'il n'y tombe aucune ombre */
  sunSeen(screenId: string, rect: Rect): number;
  /**
   * « Derrière toi » (docs/SPOILERS_HISTOIRE.md) : de petits coups sur du bois dans le dos du héros, une ombre d'enfant au bord de la lumière.
   * Une seule fois par `id` et par partie. Rien ne le signale. Ce que faisait le joueur est gardé dans les traces. Laisse `flags['dos_' + id]` : 1 s'il s'est approché, -1 sinon.
   */
  behind(id: string, o: { knocks: number; /** où se tient l'enfant ; défaut : au sud du héros, au bord de l'image */ at?: Vec2 }): void;
  /** ajoute des nombres à la suite de ce nom (positions, instants) : ils partent dans la sauvegarde, donc courts */
  trace(name: string, values: number[]): void;
  // ── épisode 3 ──
  /** un bruit qui dessine, sous la cloche : le monde s'y trace depuis ce point. `power` 0..1 : .2 un pas, 1 la cloche (toute la salle). N'alerte personne : voir `noise`.
   * Inutile après `noise` ou `audio.sfx(id, { x, y })` : pas, chocs, portes, chaînes, voix et veilleurs dessinent déjà (src/world/bruits.ts) ; au même endroit au même instant, une seule onde, celle qui va le plus loin.
   * Sous .35, un bruit ne remplit pas les surfaces : il souligne. `o` : portée (px) et vitesse (px/s) à la main, pour une salle plus longue que ce que porte la cloche (560 px, 480 px/s) */
  ping(at: Vec3, power: number, o?: { reach?: number; speed?: number }): void;
  /** pendant ce temps, un bruit plus fort couvre tous les autres : aucun veilleur n'entend rien. Appelé dans onBell, il couvre aussi ce coup de cloche */
  cover(seconds: number): void;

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
  /** le joueur a levé la lanterne deux fois de suite, lanterne en main, allumée et non voilée ; jamais pendant un souvenir. `at` : ses pieds */
  onSignal?(w: World, at: Vec2): void;
  /** évènement franchi par l'animation d'une marionnette (voir PUPPET_ANIMS) : à caler avec les sons */
  onPuppetEvent?(w: World, id: string, event: string): void;
  /** un veilleur vient de le toucher. Rendre `true` : le niveau s'en charge (geler le héros tout de suite), pas d'extinction */
  onCaught?(w: World, by: Watcher): boolean;
  onSnuffed?(w: World): void;              // après le noir : remettre veilleurs et héros à une position juste
}
