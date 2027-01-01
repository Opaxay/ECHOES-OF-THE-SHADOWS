/**
 * CONTRAT entre le coeur du jeu (src/world/) et les niveaux (src/levels/*).
 * Le coeur implémente World ; chaque niveau implémente Level et ne touche qu'à World.
 */
import type { DefOnde, OndeVue } from '../world/ondes';
import type { Marque } from '../world/marques';
import type {
  Action, AudioEngine, Flip, Input, ItemId, Light, Occluder, PlacedObject, PropId, Puppet, Rect, RGB, RoomDef, Scene, ShapeMatch, Vec2, Vec3, ShadowQuery, ShadowMask, Particle, DrawSprite, Screen, Frame, FloorMat } from '../core/types';
import type { Feuille } from '../ui/feuille';
import type { Registre, ScenarioRegistre } from '../ui/registre';
import type { Look } from '../world/body';
import type { SceneId, SceneMatch } from '../world/shadowscene';

export type LevelId = 'puits' | 'lavoir' | 'seuil' | 'dehors' | 'toits' | 'cour' | 'arche' | 'dortoir' | 'fonderie' | 'lampes' | 'coulisses' | 'salle' | 'dessous'
  // aucun chapitre ni aucun lieu n'y mène encore : `?level=fond&at=start`
  | 'fond' | 'frise' | 'rond'
  // épisode 5, en chantier
  | 'grenier' | 'atelier' | 'porte'
  // épisode 6, en chantier
  | 'route' | 'attelage' | 'fenetre'
  // épisode 7, en chantier
  | 'murs' | 'foyer';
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
  /** il a cette cloche avec lui : elle se voit sur lui, et sa touche (`helmet`) la met et l'ôte, quoi qu'il porte ; faux, elle n'est nulle part sur lui. Faux à l'entrée d'un lieu : à redire dans init(). `helmet` passe d'un lieu à l'autre, pas d'une partie à l'autre */
  hasHelmet: boolean;
  frozen: boolean;                         // cinématique
  /** force une animation (ex. 'wake', 'climb', 'kneel', 'knock') ; null = automatique */
  anim: string | null;
  /** vitesse de l'animation forcée par `anim` : 1 par défaut, 0 = image figée (ex. tenir la première image de 'wake') ; remise à 1 à l'entrée d'un lieu */
  animSpeed?: number;
  /** ses deux mains tiennent une chose que le lieu dessine lui-même (à `World.paume`) : il marche, s'arrête et se tourne comme un homme qui porte. Remis à faux à l'entrée d'un lieu */
  charge?: boolean;
  /** la scène en cours dessine elle-même la petite cloche à sa main (elle se balance) : on ne la peint pas deux fois */
  montree?: boolean;
  visible: boolean;
}
export interface Lantern { lit: boolean; carried: boolean; pos: Vec3 /* si posée */; /** le corbeau l'a au bec : c'est lui qui la dessine, et elle n'est pas à prendre */ auBec?: boolean }

/**
 * Lampe à pied, qu'on prend et qu'on pose comme la lanterne : même touche, une seule flamme dans la main. À côté d'elle, les touches qui tournent haussent ou baissent la flamme d'un cran.
 * `pos` : son pied (dans la main, il suit). Posée, sa flamme est droit au-dessus, à 14, 38 ou 62 px ; portée, à la hauteur de la lanterne. Sa lumière s'appelle `lampe:<id>`. Son pied ne fait pas d'ombre.
 */
export interface Lamp { id: string; pos: Vec3; carried: boolean; lit: boolean; /** on ne la prend plus : elle n'est que du décor */ fixe?: boolean; notch: 0 | 1 | 2; /** défaut : la portée de la lanterne dans ce lieu */ radius?: number; intensity?: number; color?: RGB }

export interface Hotspot { id: string; x: number; y: number; r: number; enabled: boolean; /** icône de touche montrée la première fois */ hint?: boolean;
  /** au sol, tout ce qui le montre du doigt : une trappe est plus large que son milieu */ sol?: { x0: number; y0: number; x1: number; y1: number };
  /** geste qui DURE : après onUse, il reste là, tourné vers le point, tant que la touche est gardée. Le nom du clip tenu, `kneel` par exemple ; voir `World.holding` et `Level.onRelease` */ hold?: string;
  /** numéro de l'objet posé qu'on manie ici (un chariot, une machine) : on le montre du doigt sur n'importe quel point de son image, et c'est lui qui s'allume, pas une étincelle au-dessus du sol */ prop?: number;
  /** ce qu'on montre du doigt, quand c'est plus grand qu'une étincelle : demi-largeur et hauteur du dessin au-dessus du point, px (défaut 9 et 42) */ vise?: { l: number; h: number } }

/** Une lampe portée par personne qui suit un chemin : vraie lumière, vraies ombres. Nom de sa lumière : `ronde:<id>`. */
export interface RondeDef {
  id: string; /** points au sol, dans l'ordre */ path: Vec2[];
  /** px/s, défaut 34 (le héros marche à 78) */ speed?: number;
  /** arrêts, au point de rang `at` ; `bend` : elle s'y penche */ pauses?: { at: number; seconds: number; bend?: boolean }[];
  /** déjà allumée, et en route à tant de px du début ; défaut : elle s'allume au départ */ from?: number;
  /** au bout, elle s'éteint et reprend du début après `rest` s (1,5) ; `loop: false`, elle s'éteint pour de bon ; `stay`, elle y reste allumée */ rest?: number; loop?: boolean; stay?: boolean;
  /** sonner la fait repartir du début ; défaut : oui */ bell?: boolean;
  /** flamme : hauteur (18), portée (170), force (.85), couleur */ height?: number; radius?: number; intensity?: number; color?: RGB;
  /** le décor peint lui fait de l'ombre aussi (image seulement : findShape n'en sait rien) ; défaut non */ relief?: boolean;
  /** traces de pas mouillées, bruit des pas ; défaut : oui */ prints?: boolean; sound?: boolean;
  /** elle passe au point de rang i du chemin */ onReach?(i: number): void; /** elle est au bout */ onEnd?(): void; /** elle vient de repartir du début, cloche ou boucle */ onRestart?(): void;
}
export interface Ronde {
  readonly id: string; readonly light: string; /** ses pieds, et la flamme telle qu'on la reconnaît */ readonly at: Vec2; readonly pos: Vec3; /** direction de sa marche, longueur 1 */ readonly dir: Vec2;
  /** 0 éteinte .. 1 */ readonly power: number; /** 0 .. 1 penchée */ readonly bent: number; /** px parcourus, sur `length` */ readonly travelled: number; readonly length: number;
  /** arrêtée, à un arrêt ou par `halted` */ readonly waiting: boolean; speed: number; /** le lieu la retient sur place */ halted: boolean;
  /** la place à tant de px du début, sans fondu */ seek(px: number): void; restart(): void; /** elle s'éteint et disparaît */ remove(): void;
}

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
  /** rayon de ce sur quoi on bute quand il dort debout, px ; défaut 9. 0 : adossé à un mur, il ne gêne personne, on glisse contre son manteau */
  corps?: number;
  /** après le coup, il revient sur celui qu'il a pris (src/world/veille.ts) */
  veille?: boolean;
  /** nous, immobiles sous la cape : pour lui il n'y a personne, il fait le tour au lieu de buter contre nous (src/levels/cape.ts) */
  evite?: Vec2 | null;
  /** tout à ce qu'il fait : il ne nous voit pas, et rien ne se tend autour de lui */
  occupe?: boolean;
  /** ce qu'on voit de lui à la place de son corps ordinaire, quand une scène peinte d'un bloc le tient (src/levels/dortoir.gestes.ts). `at` : où l'image se pose */
  vue?: (Look & { at: Vec2 }) | null;
  /** celui à l'oiseau gravé : mêmes gestes, sa cloche, et une seconde petite note à chaque coup (src/world/oiseau.ts) */
  oiseau?: boolean;
  /** 0..1, défaut 1 : il s'efface le temps d'un souvenir, pour ne pas en cacher les ombres */
  alpha?: number;
}
/** Brasero (ou bougie). Le coeur pose l'objet, la flamme et la lumière ; « use » avec la lanterne allumée l'allume, un veilleur l'éteint. */
export interface BrazierState { id: string; pos: Vec2; lit: boolean; radius: number; /** défaut 'brasero' */ model?: PropId; /** hauteur de flamme, défaut selon le modèle */ flameZ?: number; /** hauteur de l'appui, défaut 0 */ z?: number }
export type BurstKind = 'dust' | 'ember' | 'drop' | /** une seule, lourde : elle tombe de 124 px en 1,11 s */ 'goutte' | 'splash' | 'ash' | /** cendre claire, qui monte */ 'pale' | 'feather' | 'spark' | /** une larme d'ombre : claire, comme le trait qui la dessine */ 'larme';

/** Script en générateur : `yield 1.5` attend 1,5 s ; `yield () => cond` attend une condition ; `yield* autre()` enchaîne. */
export type Script = Generator<number | (() => boolean), void, void>;

/** Une masse tirée par une foule. `blocks` : ses blocs, autour de (0, 0) ; `stops` : ses arrêts, le premier est le départ. */
export interface AttelageDef {
  id: string; stops: readonly Vec2[]; blocks: readonly Occluder[]; from?: number; /** s pour un pas ; défaut 1,5, après ,35 s où les chaînes se tendent */ seconds?: number;
  /** on bute dessus ; défaut oui */ solid?: boolean; /** la cloche les fait tirer ; défaut oui */ bell?: boolean; /** jusqu'où ils l'entendent, px ; défaut : partout */ reach?: number;
  /** ils se penchent (arrêt où ils sont) ; la masse part vers cet arrêt ; elle y est ; elle est retenue ou au bout, et rien ne bouge */
  onStrain?(index: number): void; onMove?(to: number): void; onStop?(index: number): void; onHeld?(index: number): void;
}
export interface Attelage { readonly id: string; readonly at: Vec2; /** dernier arrêt atteint */ readonly index: number; readonly moving: boolean; /** 0..1, pour les poses de la foule */ readonly effort: number; /** retenue (aiguillage, cale) : ils tirent, rien ne bouge */ held: boolean; /** un pas, comme un coup de cloche */ pull(): void; remove(): void }
/** Les quatre manières d'appeler. */
export type Appel = 'raise' | 'veil' | 'bell' | 'knock';
export interface MarcheurDef { id: string; at: Vec2; call: Appel; /** combien de fois de suite ; défaut 1 */ times?: number; /** jusqu'où il l'entend ou le voit, px ; défaut 130 */ reach?: number; /** s pour se retourner ; défaut 1,2 */ turn?: number; /** s avant qu'il ne reprenne sa route ; défaut 12, 0 = jamais */ hold?: number; onTurn?(): void; onBack?(): void; /** un autre geste que le sien */ onMiss?(how: Appel): void }
export interface Marcheur { readonly id: string; at: Vec2; /** 0 de dos .. 1 face à nous */ readonly turned: number; readonly facing: boolean; /** retourné, voit-il cet endroit du sol (x, y) ? */ sees(r: Rect): boolean; /** qu'il regarde encore au moins ce temps, s */ stay(seconds: number): void; remove(): void }

/** Scène d'écho : jouée par des marionnettes pendant que le présent s'étouffe. */
/** Où le mur porte la marque d'un souvenir : son milieu (x, y du mur, hauteur), et laquelle. Elle suit les joints, les briques et les planches de cet endroit : la déplacer, c'est la redessiner. Voir src/world/gravures.ts. */
export interface GravureAt { x: number; y: number; z: number; /** la blessure de ce mur-là, à lui seul (src/world/marques.ts) */ m: Marque }
export interface EchoScene { /** même la première fois, on peut y marcher : ce lieu le demande */ libre?: true; id: string; at: Vec2; r: number; once?: boolean; /** déjà vu, il ne revient qu'à qui sonne tout contre sa gravure, à tant de px d'elle ; et jamais dans la foulée. Absent : partout où on l'a entendu */ revoir?: number; /** le signe creusé dans le mur : ici dort un souvenir */ gravure?: GravureAt; play(w: World): Script; /** croquis ajoutés au carnet à la fin */ sketches?: string[] }

/** Ce que le lieu met lui-même au bec du corbeau : appelé après chaque pas de l'oiseau, avec la pointe du bec au pixel où elle est peinte. */
export type Held = (bec: Vec3, dt: number) => DrawSprite | DrawSprite[] | null;
/**
 * LE CORBEAU. Il entre par le bord le plus proche, se pose là, reste `seconds`, repart droit devant lui. Rappelé pendant qu'il est là, il vole jusqu'à la nouvelle place ; à la même place, il change seulement d'avis (seconds: .05 = pars).
 * 'manteau' est lourd : il vole plus lentement, et tout se fait avec de vrais gestes.
 */
export interface CrowOpts {
  carrying?: ItemId; /** au bec, dessiné par le lieu */ held?: Held; seconds?: number; /** il ne perd pas de temps : il prend et repart */ presse?: boolean; /** hauteur du perchoir */ z?: number; /** déjà posé, sans arrivée */ perched?: boolean; /** dans quel sens il arrive */ facing?: 1 | -1;
  /** il vient le prendre par terre, en `at` : `carrying` ou `held` n'est à lui qu'à 'prise', où la chose doit quitter le monde (le manteau s'en va tout seul). Avant, pour le manteau : 'mord' la manche, 'cede' */ take?: (quand: 'mord' | 'cede' | 'prise') => void;
  /** lâche ce qu'il tient, tout de suite ou tant de secondes après s'être posé. Le manteau, il le pose en vol, debout, en `at` */ drop?: boolean | number; /** le bec vient de s'ouvrir */ onDrop?: (bec: Vec3) => void; /** soulagé, il va se percher là */ then?: Vec3;
  /** il ne se pose pas : arrivé là, on ne le voit plus (un trou noir) */ vanish?: boolean; /** posé, il fixe ce point et plus jamais nous */ stare?: Vec2; /** ce qu'il a au bec (`held`), c'est la lanterne du héros : il vole lentement, se pose, et la garde jusqu'à ce qu'on la lui demande (oubli.corbeau.ts) */ lanterne?: boolean; /** il la prend tourné de ce côté, et repart par là */ sort?: 1 | -1; /** il y vole de là où il est (c'est aussi ce qu'il fait sans qu'on le dise) */ hop?: boolean;
}

export interface World {
  readonly level: Level; readonly room: RoomDef;
  readonly time: number;
  /** lantern.pos : son pied. Posée, sa flamme (celle qui fait les ombres) est en pos + (0, 6, 10). */
  player: Player; lantern: Lantern;
  objects: PlacedObject[]; puppets: Map<string, Puppet>; watchers: Watcher[]; braziers: BrazierState[]; lights: Light[]; /** lampes à pied : à remplir dans init(), à remettre en place à chaque reprise */ lamps: Lamp[];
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
  unload(quiet?: boolean, /** ce que le lieu attend, qui reste dans le sac */ sauf?: readonly ItemId[]): void;
  /** a-t-il encore cet objet, ou l'avait-il gardé jusqu'à ce que le sac se vide ? */
  kept(id: ItemId): boolean;
  /** hauteur de l'appui le plus haut sous (x, y) : sol, table, objet plat */
  supportAt(x: number, y: number): number;
  /** le point libre le plus proche de `p` pour un corps de rayon `r` : ni mur, ni meuble, ni `round` */ clearSpot(p: Vec2, r: number, round?: { x: number; y: number; r: number }[]): Vec2;

  // ombres
  /** lumière active la plus forte éclairant ce point, avec ombres (lanterne ou brasero) */
  mainLight(at: Vec3): Light | null;
  allLights(): Light[];
  /** ombre brute sur un mur ou un sol ; `aimed` compte aussi l'objet encore en main, là où on le poserait */
  mask(q: Omit<ShadowQuery, 'objects' | 'occluders'>, aimed?: boolean): ShadowMask;
  /** meilleure correspondance d'une silhouette dans un rectangle d'écran (x, z), toutes lumières confondues. null si rien. x = milieu, z = pied, en coordonnées du monde. */
  findShape(shape: ShapeId, screenId: string, rect: Rect, /** tailles imposées, sévérité, raccord à une échelle réelle (bords des montants et bas, coordonnées du monde) ; loose : sans seuil, pour les réactions intermédiaires */
    o?: { minH?: number; maxH?: number; strict?: number; fit?: { x0: number; x1: number; top: number; tol?: number }; loose?: boolean; /** ne rien montrer quand c'est presque ça (un secret) : voir `almost` */ quiet?: boolean; /** compte aussi l'objet encore en l'air, là où on le poserait (défaut : non) */ aimed?: boolean; /** lit l'ombre du SOLEIL sur un écran `sunny`, moins ce qu'une lampe efface en éclairant le tissu de face */ sun?: boolean; /** lit le trou que l'objet laisse dans le dessin du dernier coup de cloche du héros (origine : sa tête, là où il était). null tant que le son n'a pas atteint l'écran, et quand le dessin s'est effacé */ sound?: boolean }): (ShapeMatch & { widthPx: number; light: Light }) | null;
  /**
   * L'image que DEUX lampes composent sur un écran, ou null si on ne la verrait pas : `a` le grand (ou l'ouverture), `b` le petit (ou la flamme), en coordonnées du monde ; `lamp` : laquelle dessine quoi.
   * Lanterne posée ou portée, lampes à pied, feux : tout ce qui éclaire l'écran compte. Pour une ombre qui doit VOLER, nourrir `flight` (world/shadowscene.ts) avec findShape à chaque update ; pour une ombre qui doit GRANDIR, voir `Grandir` (salle.presque.ts).
   */
  findScene(id: SceneId, screenId: string, rect: Rect, o?: { /** sévérité, voir threshold */ strict?: number; aimed?: boolean }): SceneMatch | null;
  /** part 0..1 du polygone de vide couverte de bord à bord par une ombre portée au sol, dans la direction dir */
  bridgeCoverage(corridor: Rect, dir: 'x' | 'y', /** corridor mobile : un nom, pour que ce soit toujours la même question */ id?: string): number;
  /** où tombe l'ombre de cet objet à cet instant, sans attendre le calcul étalé : rectangle (x, z) sur l'écran, ou (x, y) au sol sans `screenId`. null si elle n'y tombe pas. À lire dans update() pour suivre une lampe qui marche : findShape et bridgeCoverage disent si l'on y croit, elle dit où c'est */
  shadowRect(o: PlacedObject, lightId: string, screenId?: string): Rect | null;
  /** rend un corridor (sol) ou une échelle (mur) praticable tant que c'est vrai ; affiche la lisière et joue shadow_solid. Le rectangle peut bouger à chaque update : l'ombre emporte alors le héros qui marche dessus, ou qui y grimpe */
  setSolidShadow(id: string, on: boolean, rect: Rect, onFloor: boolean, /** mur : écran porteur ; défaut, le plus proche du héros */ screenId?: string): void;
  setBelief(id: string, amount: number, rect: Rect, onFloor?: boolean, /** le bord tremble (`trouble`), ou pâlit du côté d'une lumière qui gêne (`pale`), ou l'ombre a quitté le tissu (`vide`), ou elle se remplit d'autant que `amount` (`jauge`) : voir Scene.belief */ edge?: { trouble?: number; pale?: { u: number; k: number }; vide?: boolean; jauge?: boolean; /** elle est devenue réelle : l'encre la remplit et elle durcit (setSolidShadow le fait seul) ; un nombre : elle se tient là ces secondes, puis s'efface seule. Seulement une fois le joueur juste, jamais pendant qu'il compare */ reelle?: boolean | number }): void;
  /**
   * L'ombre qui répond presque à une question `findShape` du lieu, posée à chaque update : `k` 0..1, `dim` la lampe qui l'efface. Le coeur en fait déjà trembler le bord, et regarder celui que le lieu ne fait rien regarder ; au lieu d'en faire plus, un geste, un regard de foule.
   * null si rien n'en approche, si une lisière du lieu est déjà là, ou pendant une scène. Pas pour les questions `loose`, `aimed`, `sound` ou `quiet`.
   */
  readonly almost: { readonly shape: ShapeId; readonly screen: string; readonly x: number; readonly z: number; readonly w: number; readonly h: number; readonly k: number; readonly dim: { x: number; k: number } | null } | null;

  // mise en scène
  run(script: Script): () => void;         // renvoie l'arrêt
  /** Échap (ou B) fait sortir le joueur d'un souvenir à tout instant : une scène rend dans un `finally` tout ce qu'elle emprunte au lieu */
  playEcho(scene: EchoScene): void; readonly inEcho: boolean;
  puppet(id: string, init: Partial<Puppet> & Pick<Puppet, 'kind' | 'x' | 'screenId'>): Puppet;
  removePuppet(id: string): void;
  camera: { focus: Vec2 | null; bounds: Rect; shake(power: number, seconds: number): void; snap(): void };
  fade(to: number, seconds: number): Script;
  noise(at: Vec2, radius: number): void;   // bruit entendu par les veilleurs ; sous la cloche, il dessine aussi
  /** sur quoi l'on marche, ici */ floorAt(x: number, y: number): FloorMat;
  /** l'instant compte : silence de la musique, note grave, léger ralenti. Le jeu n'en dit pas plus. */
  weigh(delta: number): void;              // modifie grace de delta
  /** null : il n'est plus là, d'un coup (écran noir, trou noir) */
  crow(at: Vec2 | null, opts?: CrowOpts): void;
  sketch(id: string): void;                // ajoute un croquis au carnet
  /** un point de passage : quitter et revenir ramène ici. `salle` : une nouvelle salle y commence, et mourir ensuite n'ira pas plus loin en arrière ; init() doit savoir s'ouvrir à ce point comme à l'entrée du lieu */
  checkpoint(id: string, salle?: boolean): void;
  /**
   * LA MORT. À appeler une fois l'image noire (ou blanche) : la salle repart de zéro à son entrée, avec exactement ce qu'on avait en y entrant (src/world/reprise.ts), dans un niveau tout neuf.
   * Rien à remettre en place, et plus rien à faire après : le script qui l'appelle s'arrête là. `init()` est rejouée au point d'entrée de la salle, `revenu` à vrai ; puis il se relève dans le noir, sauf si init() garde le héros figé ou lance son propre fondu.
   * Le coeur l'appelle déjà après une extinction, une chute dans le vide et le plein soleil.
   */
  recommencer(): void;
  /** Un lieu qui a sa propre capture appelle `inscrit()` dès l'instant où l'on est pris, avant toute image : fermer le jeu n'y échappe pas. */
  readonly reprise: { inscrit(): void };
  /** on est mort dans cette salle : init() met tout en place d'un coup et rend la main, sans rejouer une longue entrée */
  readonly revenu: boolean;
  snuff(by?: Watcher): void;               // mise à mort de la lanterne
  /**
   * Un fondu au noir, puis l'autre lieu. `net` : pas de noir, pas une image perdue. Le lieu a été préparé avant (`prepare`), on y entre entre deux images ;
   * la musique, le silence demandé et les boucles continuent (celles que son init() ou son premier update() ne redemande pas sous la même clé s'éloignent en une seconde),
   * et c'est à init() de placer la caméra (`camera.focus`) et de reprendre `arrival`. `post` n'est pas remis à zéro.
   */
  goto(level: LevelId, checkpoint: string, o?: { net?: boolean }): void;
  /** À demander à chaque pas, au moment où le héros va prendre un passage vers la suite, du côté `sens` (nord d'office). Vrai : sa lanterne n'est pas dans sa main, il ne passe pas ; il s'arrête et se retourne vers elle (src/world/seuils.ts). */
  retient(sens?: Player['facing']): boolean;
  /** Le milieu de cette scène, pour un lieu qui retient le héros à sa façon : il se retourne, l'image va la trouver, sa flamme monte. Ne touche pas à `frozen`. */
  rappeler(): Script;
  /** charge un lieu et son décor pendant qu'on joue ici, et dessine d'avance son image de départ, pour un `goto(…, { net: true })`. Un seul lieu d'avance à la fois. Appelle-le plusieurs secondes avant, à un moment calme ; son init() est jouée une première fois à blanc, `arrival` à null */
  prepare(level: LevelId, checkpoint?: string): void;
  /** pendant l'init() d'une arrivée `net`, et seulement là : le lieu quitté, ses marionnettes telles qu'elles étaient, le coin haut-gauche de sa caméra */
  readonly arrival: { level: LevelId; puppets: ReadonlyMap<string, Puppet>; camera: Vec2 } | null;
  /** dernière image d'un geste du héros (noms de src/art/chars.ts) : ce qu'il en reste quand il n'est plus là. null sans images (essais) */
  heroFrame(clip: string): Frame | null;
  /** le point que serrent ses deux mains dans l'image montrée, depuis ses pieds ; null quand elle ne le montre pas porter, prendre ou poser */
  readonly paume: Vec3 | null;
  /** le générique, avec les traces de la partie, puis le titre */
  credits(): void;
  /** 0..1 : le grain et l'or d'un souvenir, sans en ouvrir un. Il se perd en une seconde : à redonner à chaque update */
  echoAmount: number;

  // ── outils ajoutés par le coeur ──
  /** vraie prise d'escalade : grimpable, sans lisière ni son d'ombre. Se raccorde bout à bout avec une échelle d'ombre (rect en x, z). */
  setLadder(id: string, on: boolean, rect: Rect, screenId?: string): void;
  /** vraie passerelle au-dessus d'un vide : corridor praticable, sans lisière ni son d'ombre */
  setWalkway(id: string, on: boolean, rect: Rect): void;
  /** sol en hauteur : le héros y marche, confiné au rectangle (x, y) à la hauteur z ; on y monte et on en redescend par une échelle */
  setPlatform(id: string, on: boolean, rect: Rect, z: number, /** il bouge vraiment, et emporte celui qui s'y tient ; sinon le lieu ne fait que le retailler */ carries?: boolean): void;
  /** allume ou éteint un brasero avec son, braises et bruit */
  setBrazier(id: string, lit: boolean, loud?: boolean): void;
  burst(kind: BurstKind, at: Vec3, n?: number): void;
  /** rond dans l'eau */
  ripple(at: Vec2, k?: number): void;
  /** seuil de reconnaissance corrigé par la nature du héros (docs/SPOILERS.md §4) : à utiliser pour tout seuil de score,
   *  et comme sévérité : findShape('coupe', id, rect, { strict: w.threshold(1, 'confiance') }) */
  threshold(base: number, feeling: 'peur' | 'confiance'): number;
  /** montre l'icône de la touche au-dessus d'un point (défaut : le héros). Une seule fois par partie : sans effet dès que le geste a été fait. Le coeur montre déjà marcher, prendre, tourner, basculer, poser et reprendre la lanterne. */
  hint(id: Action | 'move' | 'aim' | 'notch', at?: Vec3): void;
  /** fin de l'épisode : carton de fin, puis l'épisode suivant (`next`), ou le titre s'il n'y en a pas encore. `soleil` : le centre du grand soleil qu'on voit, à l'écran ; celui du carton naît alors sur lui */
  endEpisode(next?: { level: LevelId; checkpoint: string }, soleil?: Vec2): void;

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
  /** celles de la partie, à relire : formats dans src/world/traces.ts */
  readonly traces: { readonly data: Readonly<Record<string, number[]>> };
  // ── épisode 3 ──
  /** un bruit qui dessine, sous la cloche : le monde s'y trace depuis ce point. `power` 0..1 : .2 un pas, 1 la cloche (toute la salle). N'alerte personne : voir `noise`.
   * Inutile après `noise` ou `audio.sfx(id, { x, y })` : pas, chocs, portes, chaînes, voix et veilleurs dessinent déjà (src/world/bruits.ts) ; au même endroit au même instant, une seule onde, celle qui va le plus loin.
   * Sous .35, un bruit ne remplit pas les surfaces : il souligne. `o` : portée (px) et vitesse (px/s) à la main, pour une salle plus longue que ce que porte la cloche (560 px, 480 px/s) */
  ping(at: Vec3, power: number, o?: { reach?: number; speed?: number }): void;
  /** le son d'une grande cloche qui passe sur un mur, dans un souvenir : on le voit s'ouvrir et s'éteindre (src/world/ondes.ts) */
  onde(d: DefOnde): OndeVue;
  /** pendant ce temps, un bruit plus fort couvre tous les autres : aucun veilleur n'entend rien. Appelé dans onBell, il couvre aussi ce coup de cloche */
  cover(seconds: number): void;
  /** le dernier coup de sa petite cloche, tant qu'il se voit : d'où il part, son âge (s) ; et combien il en a donné ici */ readonly sons: { readonly bell: { readonly pos: Vec3; readonly age: number } | null; readonly strikes: number };

  // ── épisode 5 ──
  /** lance une lampe qui marche sans nous ; le même `id` remplace la précédente */
  ronde(def: RondeDef): Ronde;
  /** le geste tenu en ce moment (Hotspot.hold), et depuis combien de secondes */
  readonly holding: { id: string; seconds: number } | null;
  /** le registre qui s'écrit en plein écran (src/ui/registre.ts). À demander dans init() : rien ne s'ouvre, l'image se prépare pendant qu'on joue ; `yield* r.joue('ouvre', …)` la montre. Le monde continue dessous : au lieu de figer le héros. Un nouvel appel remplace le précédent */
  registre(s?: ScenarioRegistre): Registre;

  // ── épisode 6 ──
  /** s de plein soleil avant qu'il ne se défasse (l'idée : 3,5) ; 0, par défaut : le soleil ne lui fait rien. À poser dans init(). La petite cloche n'en protège pas : c'est au lieu de remettre 0 s'il le veut. Chaque point de reprise doit être à l'ombre */
  sunHurts: number;
  /** part 0..1 du soleil cachée au sol à cet endroit : blocs, objets, blocs mobiles, et ombres peintes (`RoomDef.shades`). 1 sans soleil */
  shade(at: Vec2): number;
  /** ajoute, déplace (à chaque update si l'on veut) ou retire (null) un bloc mobile : il fait de l'ombre au soleil et aux lampes ; `solid` : on bute dessus */
  setBlock(id: string, o: Occluder | null, solid?: boolean): void;
  /** une masse que la cloche fait avancer d'un arrêt au suivant ; le même `id` remplace la précédente */
  attelage(def: AttelageDef): Attelage;
  /** quelqu'un qui nous tourne le dos, et qu'un seul geste fait se retourner ; le même `id` remplace le précédent. Le lieu dessine sa marionnette d'après `turned` */
  marcheur(def: MarcheurDef): Marcheur;
  /** un appel. Le coeur le fait seul pour lever, voiler et sonner ; le lieu, pour frapper : `w.call('knock')` */
  call(how: Appel, at?: Vec2): void;
  /** force 0..1 de notre ombre, quand le lieu la veut franche ; null, par défaut : le coeur en décide */
  ownShadow: number | null;
  /** ceux qui voyagent dans notre ombre, au soleil et au sol : un nombre par personne, sa taille (1 adulte, .6 enfant), 8 au plus. Chacun monte ou s'en va doucement à sa place ; ce que pose init() y est déjà. Se vide en changeant de lieu */
  crew: number[];
  /** marcher n'avance plus : au nord de `y`, la même bande de sol de `by` px repasse sous ses pieds (le décor doit s'y répéter tous les `by` px, et couvrir l'image au-dessus et au-dessous). null : la route redevient droite */
  endless: { y: number; by: number } | null;
  /** un point tiède de plus sous la cloche, jamais écarté faute de place */
  warm: { pos: Vec3; r: number; k: number } | null;
  /** la feuille et le livre, en plein écran (src/ui/feuille.ts) : à demander dans init(), comme le registre */
  feuille(): Feuille;

  // ── épisode 7 ──
  /** la lanterne EST le soleil : portée, posée, voilée, levée et reprise comme d'habitude, mais sa lumière emplit la ville (rayon 900 : les ombres vont jusque-là). null, par défaut : la lanterne de toujours. À poser dans init(), avec `ambience.sunColor` à 0 */
  carriedSun: { radius: number; color: RGB; intensity: number; /** 0..1 ; défaut .12 */ flicker?: number; /** le décor peint fait de l'ombre à cette lumière (image seulement : findShape n'en sait rien) ; défaut oui, à couper devant un écran où l'on compose */ relief?: boolean; /** hauteurs de la lumière, px : posée, portée, levée ; défaut 10, 18, 36. Plus l'écart est grand, plus les ombres plongent quand on la lève */ heights?: readonly [number, number, number] } | null;
  /** 0 portée .. 1 levée à bout de bras : ce que les lointains peints doivent suivre */
  readonly raise: number;

  /** le corbeau est-il encore là ? */
  readonly crowAlive: boolean;
  /** où il est en ce moment, en vol ou posé ; null s'il n'est pas là */
  readonly crowAt: (Vec3 & { facing: 1 | -1; /** ce qu'il a au bec */ carrying: ItemId | null; /** la pointe de son bec, au pixel */ bec: Vec3 }) | null;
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
/**
 * LA PEUR DE FOND d'un lieu où l'on se cache : l'image tire vers le gris, le son s'étouffe, et cela tient tant qu'on n'est pas tiré d'affaire (src/world/peur.ts).
 * Les veilleurs qui cherchent d'eux-mêmes la font monter sans qu'on ait rien à écrire ; `danger` ne dit que ce que le coeur du jeu ne voit pas.
 */
export interface PeurDuLieu {
  /** ce qu'il en reste quand rien ne bouge. 0 rien, 1 autant qu'une poursuite ; on cherche encore son chemin avec .5 */
  fond: number;
  /** lu à chaque pas : null, rien à craindre ici (accueil, salle ouverte, scène qu'on nous joue) ; 0, tout dort ; 1, on nous cherche partout. Absent : toujours 0 */
  danger?(w: World): number | null;
}
export interface Level {
  id: LevelId; room: RoomDef; echoes: EchoScene[];
  /** murs dont le souvenir ne viendra que plus tard : leur gravure est déjà là, comblée, et se rouvrira */
  gravures?: GravureAt[];
  peur?: PeurDuLieu;
  /** aucune aide de touche ne s'affiche ici : le joueur sait tout, et rien ne doit passer devant l'image */
  sansAide?: boolean;
  /** plus rien ne s'allume ici : une lampe éteinte se prend sans un bruit de flamme */
  sansFlamme?: boolean;
  /** ce qui n'a qu'un sens ici : la touche qui retourne ne se montre que s'il est déjà à l'envers */
  droits?: readonly ItemId[];
  /** ici, et maintenant, la touche de cet outil fait autre chose que d'habitude, et le lieu s'en charge : elle ne pose ni ne prend la lanterne, ou ne met pas la petite cloche */
  touchePrise?(outil: 'lantern' | 'helmet'): boolean;
  init(w: World, checkpoint: string): void;
  update(w: World, dt: number): void;
  onUse?(w: World, hotspotId: string): void;
  /** fin d'un geste qui dure (Hotspot.hold) : la touche est lâchée, ou le lieu l'a interrompu */
  onRelease?(w: World, hotspotId: string, seconds: number): void;
  onBell?(w: World, at: Vec2): void;
  /** une de ses bottes vient de se poser ; `radius` : ce qu'on en entend, comme `noise` (100 : un pas, 25 : un pas voilé) */
  onStep?(w: World, at: Vec2, radius: number): void;
  onPick?(w: World, o: PlacedObject): void;
  onPlace?(w: World, o: PlacedObject): void;
  /** cet objet, là où il est, barrerait un chemin qu'il ouvre : on le frôle au lieu d'y buter */
  frole?(o: PlacedObject): boolean;
  /** le joueur a levé la lanterne deux fois de suite, lanterne en main, allumée et non voilée ; jamais pendant un souvenir. `at` : ses pieds */
  onSignal?(w: World, at: Vec2): void;
  /** évènement franchi par l'animation d'une marionnette (voir PUPPET_ANIMS) : à caler avec les sons */
  onPuppetEvent?(w: World, id: string, event: string): void;
  /** un veilleur vient de le toucher. Rendre `true` : le niveau s'en charge (geler le héros tout de suite), pas d'extinction */
  onCaught?(w: World, by: Watcher): boolean;
  /** un appel vient de partir (voir World.call), que quelqu'un l'ait entendu ou non */
  onCall?(w: World, how: Appel, at: Vec2): void;
  /** il vient d'ouvrir son livre. Le lieu ne bouge plus tant qu'il lit : ce qu'on y change se voit quand il relève la tête */
  onBook?(w: World): void;
  /** `endless` : la bande vient de repasser (`laps` fois en tout) ; à lui de faire glisser ses propres figurants de `by` px */
  onLap?(w: World, laps: number): void;
}
