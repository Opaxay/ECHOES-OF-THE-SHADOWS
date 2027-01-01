/**
 * LE MONDE. Simulation à pas fixe (1/60 s), déterministe, sans rendu ni son obligatoires : elle tourne telle quelle dans Node.
 * Ce fichier tient l'état et l'ordre des choses ; chaque comportement vit dans son module.
 */
import { DT, VIEW_H, VIEW_W, type Action, type AudioEngine, type DrawSprite, type Flip, type FloorMat, type Input, type ItemId, type Light, type MusicId, type Occluder, type PlacedObject, type PropId, type Puppet, type Rect, type RoomDef, type SaveData, type Scene, type Screen, type SfxId, type SfxOpts, type SpriteSet, type Vec2, type Vec3 } from '../core/types';
import type { Appel, AttelageDef, BrazierState, BurstKind, CrowOpts, EchoScene, Hotspot, Lamp, Lantern, Level, LevelId, MarcheurDef, Player, RondeDef, Script, ShapeId, Watcher, World } from '../levels/api';
import type { CharId, CharSet } from '../art/chars';
import { PUPPET_ANIMS, updatePuppet } from '../puppets/index';
import { type Feuille, feuilleMuette } from '../ui/feuille';
import { registreMuet, type Registre, type ScenarioRegistre } from '../ui/registre';
import { paireDe } from '../input/outils';
import { Appuis } from './appuis';
import { Appels, Marcheur } from './appels';
import { Attelage, Blocs } from './blocs';
import { Beliefs, type Edge, type SceneOptions, type ShapeOptions } from './beliefs';
import { dessin, powerOf } from './bruits';
import { Camera } from './camera';
import { Cadres } from './cadres';
import { Casque } from './casque';
import { Choix, still } from './choix';
import { Crow } from './crow';
import { DOS, Derriere } from './derriere';
import { emprise } from './emprise';
import { Rand, clamp, damp, dist, inPoly, inRect, polyDist, pushOut, toward } from './geom';
import { Hushes } from './hushes';
import { Hand } from './hand';
import { bears, bodyRadius, shapeOf, topAt, topsOf, type Models } from './items';
import { Jour } from './jour';
import { Lampes } from './lampes';
import { LanternCtl, brazierLight, fireZ, smallFire, type Flamme } from './lantern';
import { Peur } from './peur';
import { Particles } from './particles';
import { Reprise } from './reprise';
import { Hero } from './player';
import { Gravures } from './gravures';
import { Sort } from './sort';
import { Ondes, type DefOnde } from './ondes';
import { Ronde } from './ronde';
import { buildScene } from './scene';
import { Scripts } from './scripts';
import { Semis } from './semis';
import type { SceneId } from './shadowscene';
import { Seuils } from './seuils';
import { Snuff } from './snuff';
import { OREILLE, reachOf, Sons, type Portee } from './son';
import { Traces } from './traces';
import { Watchers } from './watcher';

export type Chars = Record<CharId, CharSet>;
export interface WorldDeps {
  audio: AudioEngine; input: Input; models: Models;
  /** sprites des personnages ; absents des tests, la simulation s'en passe */
  chars?: Chars | null;
  /** le monde est au noir et demande un autre lieu : charger, puis appeler enter() */
  onGoto?: (level: LevelId, checkpoint: string) => void;
  /** charger ce lieu et son décor sans quitter celui-ci ; `ready` le rend une fois prêt à être dessiné, null d'ici là */
  onPrepare?: (level: LevelId, checkpoint: string) => void; ready?: (level: LevelId) => Level | null;
  /** ce lieu, tout neuf et tout de suite : après une mort il repart de zéro. Sans elle, le même niveau est relancé tel quel */
  neuf?: (level: LevelId) => Level | null;
  /** le générique, dessiné avec les traces de la partie */
  onCredits?: (traces: Record<string, number[]>) => void;
  /** le livre qui s'écrit sous nos yeux ; sans interface, chaque étape finit aussitôt */
  onRegistre?: (s: ScenarioRegistre) => Registre; onFeuille?: () => Feuille;
  onSave?: (d: SaveData) => void;
  /** touche à montrer au joueur ; appelé à chaque pas tant que c'est utile */
  /** sans `at` : l'invite est au héros, elle le suit */
  onHint?: (id: HintId, at?: Vec3) => void;
  /** ce que cette touche montrait n'est plus ce qu'elle ferait : qu'elle s'en aille tout de suite */
  onHintEnd?: (id: HintId) => void;
  /** geste réussi pour la première fois depuis le lancement : inutile de l'enseigner */
  onDid?: (id: HintId) => void;
  onEnd?: (next?: { level: LevelId; checkpoint: string }, soleil?: Vec2) => void;
  /** le sac déborde : l'interface le secoue */
  onFull?: () => void;
  /** un clic dans le vide : ce qu'on cherche est dans le sac, qu'il se montre */
  onSac?: () => void;
  /** ces objets viennent de quitter le sac pour toujours : l'interface les montre tomber en cendre */
  onShed?: (gone: Shed[]) => void;
}
/** 'notch' : celle qui tourne, sur une lampe à pied */
export type HintId = Action | 'move' | 'aim' | 'notch';
/** Objet qui a quitté le sac : sa poche, et comment il y était tourné. */
export interface Shed { pocket: number; id: ItemId; yaw: number; flip: Flip }
/** Progression passée d'un lieu à l'autre. */
export type Progress = Pick<SaveData, 'bag' | 'grace' | 'flags' | 'journal' | 'playSeconds' | 'traces' | 'salle'> & { /** la petite cloche reste sur la tête d'un lieu à l'autre */ helmet?: boolean };
interface Meta { pickable: boolean; top?: number }
/** Au pied de sa gravure, un souvenir répond toujours, même si son lieu est centré ailleurs : c'est elle qu'on voit, px. */
const PIED = 48;
/** Au-delà de cette hauteur, un bloc du décor est un mur ; en dessous, on peut poser dessus. */
const TABLE_MAX = 24;
type LoopId = Parameters<AudioEngine['loop']>[1];
/** Pousser contre le bord d'un souvenir pour en sortir, s : assez pour qu'un pas de trop ne le fasse pas perdre. */
const INSISTE = .9;
const newPost = (): Scene['post'] => ({ fade: 0, fadeColor: [0, 0, 0], shake: 0, flash: 0, vignette: .35, snuff: 0, echoWave: 0, desat: 0 });

export class GameWorld implements World {
  level!: Level; room!: RoomDef;
  time = 0; tick = 0;
  /** temps de l'image : continue pendant les ralentis, se fige à l'arrêt sur image */
  clock = 0;
  player: Player = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, facing: 's', radius: 6, z: 0, bag: [null, null, null, null], slot: 0, hasLantern: true, hasBell: true, veiled: false, raised: false, helmet: false, hasHelmet: false, frozen: false, anim: null, visible: true };
  lantern: Lantern = { lit: true, carried: true, pos: { x: 0, y: 0, z: 0 } };
  objects: PlacedObject[] = []; puppets = new Map<string, Puppet>(); watchers: Watcher[] = []; braziers: BrazierState[] = []; lights: Light[] = []; lamps: Lamp[] = []; rondes: Ronde[] = []; private attelages: Attelage[] = []; private marcheurs: Marcheur[] = [];
  sunHurts = 0; ownShadow: number | null = null; crew: number[] = []; private crewShown: number[] = []; endless: World['endless'] = null; carriedSun: World['carriedSun'] = null; warm: World['warm'] = null;
  hotspots: Hotspot[] = []; extraSprites: DrawSprite[] = []; flags: Record<string, number> = {};
  grace = 0; post = newPost(); ambience!: RoomDef['ambience'];
  readonly audio: AudioEngine; readonly input: Input; readonly models: Models; readonly chars: Chars | null;

  // ── rouages (publics pour les modules voisins et les tests) ──
  readonly rand = new Rand(20260);
  readonly hero = new Hero(this); readonly hand = new Hand(this); readonly lamp = new LanternCtl(this); readonly lampes = new Lampes(this); readonly beliefs = new Beliefs(this);
  readonly watcherAI = new Watchers(this); readonly snuffing = new Snuff(this); readonly crowBird = new Crow(this); readonly camera = new Camera();
  readonly hushes: Hushes; readonly traces = new Traces(this); readonly back = new Derriere(this); readonly semis = new Semis(this); readonly gravures = new Gravures(this); /** ce que la cloche lance quand elle sonne */ readonly sort = new Sort(this); /** le son d'une grande cloche, sur un mur, dans un souvenir */ readonly ondes = new Ondes();
  readonly peur: Peur; readonly casque: Casque; /** les bruits qui dessinent */ readonly sons = new Sons();
  readonly cadres = new Cadres(this); readonly choix = new Choix(this); readonly jour = new Jour(this); readonly blocs = new Blocs(this); private appels = new Appels(this);
  readonly dots = new Particles(this.rand); readonly scripts = new Scripts();
  readonly reprise = new Reprise(this);
  /** scripts du coeur, sur le temps réel : ni ralentis ni figés */
  readonly system = new Scripts();
  journal: string[] = []; playSeconds = 0; checkpointId = 'start';
  /** secousse, voile noir de la noyade, réveil : effets du coeur ajoutés à `post` sans écraser ceux du niveau */
  heroFade = 0; sleeping = false;
  /** visuel d'un objet qu'on vient de lâcher : décalage de hauteur qui retombe */
  readonly lifts = new Map<number, number>();
  /** ceux qui tombent pour de bon, au lieu d'être posés */
  private falling = new Set<number>();
  private meta = new Map<number, Meta>(); private uid = 1; private fires = new Map<string, number>(); private fireProps = new Map<BrazierState, PlacedObject>();
  private echoOf: { scene: EchoScene; stop: () => void; vignette: number } | null = null; private echoRuns: (() => void)[] = []; private echoOwn = new Set<string>(); private echoScripting = false; private echoGone = new Map<string, number>(); echoAmount = 0;
  private bellCool = 0; private heavy = 0; leaving: { level: LevelId; checkpoint: string; /** passage sans noir : pas attendus jusqu'ici */ wait?: number } | null = null; private fadeRuns = 0; private heroGlow = 0;
  private musicId: MusicId = 'silence'; private hushed = false; private lightsCache: Light[] | null = null; private castersCache: PlacedObject[] | null = null; private loops = new Map<string, { id: LoopId; o: SfxOpts }>();

  constructor(private deps: WorldDeps) {
    const a = deps.audio; this.appuis = new Appuis(this, deps.input); this.input = this.appuis.input; this.models = deps.models; this.chars = deps.chars ?? null;
    // on retient la musique demandée pour pouvoir la faire taire un instant puis la rendre
    this.audio = { unlock: () => a.unlock(), music: (id, f) => { this.musicId = id; if (!this.hushed) a.music(id, f); }, tension: (v, from) => a.tension(v, from), echo: v => a.echo(v), sfx: (id, o) => { a.sfx(id, o); this.draws(id, o); }, loop: (k, id, o) => this.setLoop(k, id, o), listener: (x, y) => a.listener(x, y), volumes: v => a.volumes(v), update: dt => a.update(dt), hush: (s, back) => this.hushes.ask(s, back), place: l => a.place?.(l), musicReady: id => a.musicReady?.(id), musicTime: () => a.musicTime?.() ?? null, musicPart: n => a.musicPart?.(n) };
    this.hushes = new Hushes(this, a); this.casque = new Casque(this, a); this.peur = new Peur(this, a);
  }

  // ═════════ entrée dans un lieu ═════════
  /** `net` : passage sans noir. L'image, la musique, les boucles et le silence en cours continuent ; à init() de placer la caméra et de reprendre ce qui sonnait. */
  enter(level: Level, checkpoint: string, keep?: Progress, net = false, /** la même salle, refaite après une mort : ce qui sonnait et sonne encore ne se coupe pas */ encore = false) {
    const seen = net ? { ...this.camera.pos } : null, running = [...this.loops]; if (net) { this.cancelEcho(); this.arrival = { level: this.level.id, puppets: new Map(this.puppets), camera: { ...this.camera.pos } }; }
    this.forget(); this.system.clear(); this.scripts.clear(); this.seuils.clear(); this.snuffing.clear(); this.beliefs.clear(); this.watcherAI.clear(); this.hand.reset(); if (!net) this.dots.clear(); this.crowBird.clear(); this.back.clear(); this.sons.clear(); this.covered = 0;
    if (net) { this.hushes.cross(); this.loops.clear(); } else if (encore) { if (this.hushes.depth) this.hushes.reset(); else this.hushes.cross(); this.loops.clear(); } else this.quiet(); this.tu = false;
    if (keep) { this.player.bag = [0, 1, 2, 3].map(i => keep.bag[i] ?? null); this.grace = keep.grace; this.flags = { ...keep.flags }; this.journal = [...keep.journal]; this.playSeconds = keep.playSeconds; this.traces.load(keep.traces); this.player.helmet = !!keep.helmet; }
    this.reprise.entre(level.id, checkpoint, keep?.salle);
    this.blocs.clear(); this.attelages = []; this.marcheurs = []; this.jour.clear(); this.appels.clear(); this.sunHurts = 0; this.ownShadow = this.endless = this.warm = this.carriedSun = null; this.crew = []; this.laps = 0;
    this.leans.clear(); this.level = level; this.room = { ...level.room, screens: level.room.screens.map(q => ({ ...q })), ...(level.room.frames ? { frames: level.room.frames.map(q => ({ ...q })) } : {}) }; this.checkpointId = checkpoint; this.leaving = null; this.echoOf = null; this.echoRuns = []; this.left = false; this.echoOwn.clear(); this.echoGone.clear(); this.echoAmount = 0; this.sleeping = false; this.heroFade = 0; this.heavy = 0; if (!net && !encore) this.hushed = false;
    this.objects = []; this.platforms.clear(); this.meta.clear(); this.lifts.clear(); this.falling.clear(); this.puppets.clear(); this.watchers = []; this.braziers = []; this.lamps = []; this.rondes = []; this.lampes.clear(); this.fires.clear(); this.fireProps.clear(); this.hotspots = []; this.extraSprites = [];
    // copies : un niveau peut moduler lumières et ambiance sans abîmer la définition de la salle
    this.lights = structuredClone(this.room.lights); this.ambience = structuredClone(this.room.ambience); if (!net) this.post = newPost(); this.lightsCache = this.castersCache = null;
    Object.assign(this.player, { frozen: false, anim: null, animSpeed: 1, charge: false, montree: false, visible: true, veiled: false, raised: false, facing: 's', hasBell: true, hasHelmet: false }); Object.assign(this.lantern, { lit: true, carried: true, auBec: false }); this.player.hasLantern = true;
    this.hero.teleport(this.spawnOf(checkpoint) ?? { x: this.room.art.w / 2, y: this.room.art.h / 2 });
    if (!net) this.peur.clear(); this.camera.focus = null; this.camera.frame(null, 0); this.cadres.clear(); this.camera.bounds = { x: 0, y: 0, w: this.room.art.w, h: this.room.art.h }; this.camera.snap();
    if (!net) this.audio.musicPart?.(0); this.deps.audio.place?.(level.id); this.hushes.settle(); this.traces.enter(); this.semis.enter(); this.gravures.enter(); this.sort.finir(); this.ondes.finir();
    if (!net) this.post.fade = 1; const runs = this.fadeRuns; this.entrant = true; level.init(this, checkpoint); this.entrant = false; this.arrival = null;
    // un niveau qui s'ouvre sur une cinématique (héros gelé) ou lance son propre fondu garde la main sur le noir
    if (!net && !encore && this.fadeRuns === runs && !this.player.frozen) this.system.run(this.fade(0, 1.1));
    this.hero.prev = { ...this.player.pos }; this.lamp.power = this.lantern.lit && !this.bare ? 1 : 0; this.syncFires(0); this.lampes.sync(); this.lamp.settleIn(); this.crewShown = this.crew.slice(0, PASSAGERS); if (!this.player.hasHelmet) this.player.helmet = false; this.casque.snap();
    this.cadres.update(0); this.camera.update(DT, this.player.pos, this.player.z, this.player.vel, { x: 0, y: 0 }); this.lightsCache = null; this.choix.reset();
    if (encore) for (const [k, q] of running) if (!this.loops.has(k)) this.orphans.set(k, { ...q, t: 0 });
    if (!seen) return; const dx = this.camera.pos.x - seen.x, dy = this.camera.pos.y - seen.y;
    this.dots.shift(dx, dy); // la poussière reste où l'oeil la voyait, et ce qui sonne là où l'oreille l'entendait
    for (const [k, { id, o }] of running) if (!this.loops.has(k)) this.orphans.set(k, { id, o: o.x === undefined || o.y === undefined ? o : { ...o, x: o.x + dx, y: o.y + dy }, t: 0 });
  }
  /** pendant l'init d'une arrivée sans noir : ce qu'on vient de quitter, pour que rien ne saute */
  arrival: World['arrival'] = null;
  /** boucles d'un lieu quitté sans noir : le nouveau les reprend sous la même clé, sinon elles s'éloignent */
  private orphans = new Map<string, { id: LoopId; o: SfxOpts; t: number }>();
  spawnOf(id: string): Vec2 | null { const s = this.room.spawn; return s[id] ?? s.start ?? Object.values(s)[0] ?? null; }
  progress(): Progress { return { bag: this.player.bag.filter((b): b is ItemId => b !== null), grace: this.grace, flags: { ...this.flags }, journal: [...this.journal], playSeconds: this.playSeconds, traces: structuredClone(this.traces.data), ...(this.player.helmet ? { helmet: true } : {}) }; }

  /** docs/SPOILERS.md §4 : les ombres s'inclinent d'un rien vers nous, ou loin de nous. Leurs pieds ne bougent pas. Retiré avant que le niveau ne règle leur pose. */
  private leans = new Map<Puppet, number>();
  private unlean() { for (const [p, d] of this.leans) p.penche = (p.penche ?? 0) - d; }
  private lean(dt: number) {
    const h = this.player.pos, g = Math.abs(this.grace) < .12 ? 0 : this.grace, avant = this.leans; this.leans = new Map();
    for (const p of this.puppets.values()) {
      if (p.echo || p.floor) continue; const y = this.screen(p.screenId)?.y ?? -999, dx = h.x - p.x, d = Math.hypot(dx, h.y - y), vers = !g || d > 80 || h.y < y ? 0 : clamp(dx / 10, -1, 1) * g * 3 * (1 - d / 80);
      const k = damp(avant.get(p) ?? 0, vers, 4, dt); if (Math.abs(k) > .02) { p.penche = (p.penche ?? 0) + k; this.leans.set(p, k); }
    }
  }

  // ═════════ un pas ═════════
  step() {
    if (!this.level) return;
    this.deps.input.porter?.(paireDe(this.flags)); this.appuis.avant(DT); this.unlean(); this.tick++; this.playSeconds += DT; this.lightsCache = this.castersCache = null;
    this.system.update(DT);
    const dt = DT * this.timeScale(); this.time += dt; if (!this.snuffing.freeze || this.post.snuff > 0 || this.snuffing.veille) this.clock += DT;
    if (dt > 0) {
      this.left = this.inEcho && (this.input.pressed('cancel') || this.bute > INSISTE); if (this.left) this.leaveEcho(); if (!this.inEcho) this.bute = 0;
      this.bellCool = Math.max(0, this.bellCool - dt); if (!this.inEcho) this.depuisEcho += dt; if (!this.player.frozen && !this.hero.busy && this.input.pressed('bell')) this.ring();
      this.hero.update(dt); if (this.endless || this.laps) this.wrap(); this.lightsCache = null; this.lamp.update(dt); this.lightsCache = null; this.casque.update(dt); this.sons.update(dt);
      this.hand.update(dt); this.castersCache = null; this.syncFires(dt); if (this.rondes.length) { for (const q of [...this.rondes]) q.update(dt); this.rondes = this.rondes.filter(q => !q.dead || q.power > 0); }
      for (const q of [...this.attelages]) q.update(dt); for (const q of [...this.marcheurs]) q.update(dt); this.attelages = this.attelages.filter(q => !q.dead); this.marcheurs = this.marcheurs.filter(q => !q.dead); this.appels.update();
      this.watcherAI.update(dt); this.covered = Math.max(0, this.covered - dt); this.lightsCache = null;
      this.scripts.update(dt); this.level.update(this, dt);
      this.updatePuppets(dt); this.lightsCache = this.castersCache = null; this.beliefs.update(dt); this.jour.update(dt); this.embark(dt); this.crowBird.update(dt); this.back.update(dt); this.traces.update(dt);
      for (const [k, v] of this.lifts) { const n = v - (60 + (6 - Math.min(6, v)) * 10) * dt; if (n <= 0) { this.lifts.delete(k); const o = this.object(k); if (o) this.landed(o); } else this.lifts.set(k, n); }
      this.dots.update(dt, this.time, this.room, { ...this.camera.pos, w: VIEW_W, h: VIEW_H }, (at, mat) => this.drip(at, mat), (x, y) => this.floorAt(x, y));
    }
    else if (this.snuffing.veille) { this.updatePuppets(DT); this.dots.update(DT, this.clock, this.room, { ...this.camera.pos, w: VIEW_W, h: VIEW_H }, () => {}, (x, y) => this.floorAt(x, y)); } // tout s'est tu, mais ce qui respire respire encore
    this.updateEcho(DT); this.peur.update(DT); this.updateMood(DT); this.semis.update(DT); this.sort.update(DT); this.ondes.update(DT); this.gravures.update(DT); this.lean(DT); this.cadres.update(DT);
    const vue = this.camera.focus; if (this.seuils.vise) this.camera.focus = this.seuils.vise;
    this.camera.souvenir = this.inEcho; this.camera.update(DT, this.player.pos, this.player.z, this.snuffing.active ? { x: 0, y: 0 } : this.player.vel, { x: 0, y: 0 }); this.camera.focus = vue;
    this.choix.update(DT); this.hushes.update(DT); this.teach(); this.audio.listener(this.player.pos.x, this.player.pos.y); this.syncLoops();
    this.appuis.apres(); if (this.leaving?.wait !== undefined) this.cross();
    this.reprise.apres();
  }
  // ═════════ plein soleil, foule en marche ═════════
  get occluders() { return this.blocs.all; }
  get raise() { return this.inHand?.raise ?? 0; }
  shade(at: Vec2) { return this.jour.shade(at); }
  setBlock(id: string, o: Occluder | null, solid = false) { this.blocs.set(id, o, solid); }
  attelage(def: AttelageDef) { this.attelages.find(q => q.id === def.id)?.remove(); const a = new Attelage(this, def); this.attelages = [...this.attelages.filter(q => !q.dead), a]; return a; }
  marcheur(def: MarcheurDef) { const m = new Marcheur(this, def); this.marcheurs = [...this.marcheurs.filter(q => q.id !== def.id), m]; return m; }
  call(how: Appel, at: Vec2 = this.player.pos) { const p = { ...at }; for (const m of this.marcheurs) m.hear(how, p); this.level.onCall?.(this, how, p); }
  /** Combien de fois la même bande d'herbe est repassée sous ses pieds. */
  laps = 0;
  /** Il marche et n'arrive pas : la bande franchie, tout ce qui l'accompagne recule d'autant, entre deux images. En revenant sur ses pas on la remonte : la lanterne posée est là où on l'a laissée. */
  private wrap() {
    const e = this.endless ?? this.bande, y = this.player.pos.y; if (!e) return; this.bande = e;
    const n = this.endless && y < e.y ? 1 : this.laps > 0 && y > e.y + e.by + 24 ? -1 : 0; if (!n) return;
    this.laps += n; const dy = n * e.by; this.hero.shift(dy); this.camera.shift(dy); this.dots.shift(0, dy); for (const f of this.flames) f.shift(dy); this.lightsCache = null; this.level.onLap?.(this, this.laps);
  }
  private bande: World['endless'] = null;

  private appuis: Appuis;
  /** Un menu s'est ouvert : l'appui en attente ne le traverse pas. */
  forget() { this.appuis.oublie(); }
  /** Passage sans noir : le lieu quitté continue de vivre jusqu'à ce que l'autre soit prêt, puis l'image suivante est la sienne. */
  private cross() {
    const { level, checkpoint, wait = 0 } = this.leaving!, next = this.deps.ready?.(level) ?? null; if (next) { this.enter(next, checkpoint, undefined, true); return; }
    this.leaving!.wait = wait + DT; if (wait > 6) { this.leaving = null; this.goto(level, checkpoint); } // il ne viendra peut-être pas : mieux vaut un noir qu'un joueur figé
  }
  /** le joueur vient de sortir d'un souvenir : ce même appui ne range pas en plus ce qu'il tient */
  left = false;
  /** Toutes les gouttes se voient, quelques-unes s'entendent : une proche, et pas avant que la précédente soit oubliée. */
  private drip(at: Vec2, mat: FloorMat) {
    // sous la cloche on n'a qu'elles pour voir : on les entend de plus loin, et plus souvent
    const under = this.casque.worn; if (this.time < this.dripAt - (under ? 6 : 0) || dist(at, this.player.pos) > (under ? 300 : 170)) return; this.dripAt = this.time + this.rand.range(7, 15); this.sfx('drip', at, { gain: mat === 'water' ? .9 : .6 });
  }
  private dripAt = 0;
  private timeScale() { return this.snuffing.freeze ? 0 : this.heavy > 0 ? .45 + .55 * clamp(1 - this.heavy / 1.1, 0, 1) : 1; }
  private updateMood(dt: number) {
    this.heavy = Math.max(0, this.heavy - dt); this.post.flash = Math.max(0, this.post.flash - dt * 2.4);
    // docs/SPOILERS.md §4 : monte en plusieurs minutes, jamais d'un coup
    const early: Partial<Record<LevelId, number>> = { puits: 0, lavoir: .35, seuil: .75 }, far = early[this.level.id] ?? 1; this.heroGlow = damp(this.heroGlow, Math.abs(this.grace) * .16 * far, .03, dt);
  }
  /** nature affichée de l'ombre du héros : signe franc, passage lent */
  private natureShown = 0;
  heroShadow(): Scene['heroShadow'] { this.natureShown = clamp(this.grace * 1.8, -1, 1); return { pos: this.player.pos, strength: this.player.visible ? (this.ownShadow ?? Math.min(.16, this.heroGlow)) * this.jour.ombre : 0, nature: this.natureShown, ...(this.crewShown.length ? { crew: this.crewShown } : {}) }; }
  /** Ceux qui voyagent dans son ombre y montent et s'en vont sans hâte, chacun à sa place. */
  private embark(dt: number) { const n = Math.min(PASSAGERS, Math.max(this.crew.length, this.crewShown.length)); if (!n) return; const l = Array.from({ length: n }, (_, i) => toward(this.crewShown[i] ?? 0, this.crew[i] ?? 0, dt * .8)); while (l.length && l[l.length - 1]! <= 0 && l.length > this.crew.length) l.pop(); this.crewShown = l; }

  // ═════════ sol, obstacles, appuis ═════════
  floorAt(x: number, y: number): FloorMat {
    const c = this.beliefs.corridor(x, y); if (c && this.overVoidRaw(x, y)) return c.shadow ? 'shadow' : 'wood';
    const f = this.room.floors; if (f) for (let i = f.length - 1; i >= 0; i--) if (inPoly(f[i]!.poly, x, y)) return f[i]!.mat;
    return 'stone';
  }
  overVoidRaw(x: number, y: number) { return this.room.voids.some(v => inPoly(v, x, y)); }
  /** Ce sur quoi il est debout vient de bouger : il part avec, à la même place dessus. Un saut n'emporte personne. */
  carry(from: Rect, to: Rect) {
    const p = this.player, x = to.x + (p.pos.x - from.x) * (to.w / (from.w || 1)), y = to.y + (p.pos.y - from.y) * (to.h / (from.h || 1)); if (Math.hypot(x - p.pos.x, y - p.pos.y) > CARRY) return;
    p.pos = pushOut({ x, y }, p.radius, this.room.solids);
  }
  overVoid(x: number, y: number) { return this.overVoidRaw(x, y) && !this.beliefs.corridor(x, y); }
  nearVoid(x: number, y: number, r: number) { return this.room.voids.some(v => polyDist(v, x, y) < r); }
  openCorridor(x: number, y: number, pad: number) { return this.beliefs.corridor(x, y, pad) !== null; }
  ladderAt(x: number, y: number | null, z: number, slack: number) { return this.beliefs.ladder(x, y === null ? null : y - 6, z, slack); }
  onShadowLadder(z: number) { return this.beliefs.onShadow(z, this.player.pos.x); }
  private platforms = new Map<string, { rect: Rect; z: number }>();
  setPlatform(id: string, on: boolean, rect: Rect, z: number, carries = false) {
    const was = this.platforms.get(id), p = this.player; if (carries && on && was && was.rect !== rect && this.hero.mode === 'walk' && this.platformUnder(p.pos, p.z) === was) this.carry(was.rect, rect);
    if (on) this.platforms.set(id, { rect, z }); else this.platforms.delete(id);
  }
  platformUnder(p: Vec2, z: number) { if (z <= 0) return null; for (const f of this.platforms.values()) if (Math.abs(f.z - z) < 1 && inRect(f.rect, p.x, p.y, 2)) return f; return null; }
  platformNear(x: number, z: number) { for (const f of this.platforms.values()) if (Math.abs(f.z - z) < 9 && x >= f.rect.x && x <= f.rect.x + f.rect.w) return f; return null; }
  /** corps ronds contre lesquels le héros bute ; ce qui est mou ou minuscule s'enjambe */
  bodies() {
    const out = this.objects.map(o => ({ x: o.pos.x, y: o.pos.y, r: o.pos.z < 16 && !STEP.has(o.model) && !this.level.frole?.(o) ? bodyRadius(this.models, o) : 0 })).filter(c => c.r > 0);
    if (!this.lantern.carried && !this.lantern.auBec && this.lantern.pos.z < 4) out.push({ x: this.lantern.pos.x, y: this.lantern.pos.y, r: 1.5 });
    for (const v of this.watchers) if (still(v) && v.corps !== 0) out.push({ x: v.pos.x, y: v.pos.y, r: v.corps ?? 9 }); return out;
  }
  clearSpot(p: Vec2, r: number, round: { x: number; y: number; r: number }[] = []): Vec2 { const q = pushOut(p, r, [...this.room.solids, ...this.room.voids], round); return { x: Math.round(q.x), y: Math.round(q.y) }; }
  /** Même règle que tools/solve.ts : un plateau sur pieds porte aussi, même si l'occulteur commence au-dessus du sol. */
  private low(o: Occluder) { return o.z1 <= TABLE_MAX && !o.noSupport; }
  supportAt(x: number, y: number): number { return this.supportFor(x, y, null); }
  private supportFor(x: number, y: number, skip: PlacedObject | null): number {
    let z = 0;
    for (const o of this.occluders) if (this.low(o) && (o.kind === 'box' ? x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 : Math.hypot(x - o.x, y - o.y) <= o.r)) z = Math.max(z, o.z1);
    for (const o of this.objects) {
      if (o === skip || !o.visible || (skip && o.pos.z >= skip.pos.z + 1)) continue; const top = this.meta.get(o.uid)?.top, s = shapeOf(this.models, o.model, o.flip);
      z = Math.max(z, top !== undefined ? (Math.hypot(x - o.pos.x, y - o.pos.y) < s.r ? o.pos.z + top : 0) : (h => (h ? o.pos.z + h : 0))(bears(this.models, o) ? topAt(this.models, o, x, y) : 0));
    }
    return Math.round(z);
  }
  /** Points du dessus de cet objet où l'on peut en poser un autre, en coordonnées du monde. */
  tops(o: PlacedObject): Vec3[] {
    const top = this.meta.get(o.uid)?.top, { x, y, z } = o.pos; if (top === undefined) return !bears(this.models, o) ? [] : topsOf(this.models, o).map(q => ({ x: x + q.x, y: y + q.y, z: z + q.z }));
    const r = Math.floor(shapeOf(this.models, o.model, o.flip).r - .1), l: Vec3[] = []; for (let b = -r; b <= r; b += 2) for (let a = -r; a <= r; a += 2) if (Math.hypot(a, b) <= r) l.push({ x: x + a, y: y + b, z: z + top }); return l;
  }
  /** hauteurs d'appui à portée de regard autour d'un point de l'écran */
  supportHeights(v: Vec2): number[] {
    const s = new Set<number>(); for (const o of this.occluders) if (this.low(o)) s.add(o.z1);
    for (const o of this.objects) if (Math.abs(o.pos.x - v.x) < 24 && Math.abs(o.pos.y - v.y) < 60) { const h = this.supportAt(o.pos.x, o.pos.y); if (h > 0) s.add(h); const t = this.meta.get(o.uid)?.top; if (t) s.add(o.pos.z + t); }
    return [...s];
  }

  // ═════════ objets ═════════
  addObject(model: ItemId | PropId, pos: Vec3, yaw = 0, flip: Flip = 0, opts: { pickable?: boolean; top?: number } = {}): PlacedObject {
    const o: PlacedObject = { uid: this.uid++, model, pos: { ...pos }, yaw: ((yaw % 16) + 16) % 16, flip, castsShadow: true, visible: true };
    this.objects.push(o); this.meta.set(o.uid, { pickable: opts.pickable ?? !PROPS.has(model), top: opts.top }); this.castersCache = null; return o;
  }
  removeObject(uid: number) { const i = this.objects.findIndex(o => o.uid === uid); if (i < 0) return; this.objects.splice(i, 1); this.meta.delete(uid); this.lifts.delete(uid); this.falling.delete(uid); this.castersCache = null; this.settle(); }
  object(uid: number) { return this.objects.find(o => o.uid === uid) ?? null; }
  pickable(o: PlacedObject) { return o.visible && (this.meta.get(o.uid)?.pickable ?? false); }
  /** Ce qui porte ombre pour la reconnaissance ; `aimed` y ajoute l'objet là où on le poserait. */
  casters(aimed = false): PlacedObject[] {
    if (!this.castersCache) { this.castersCache = this.objects.filter(o => o.castsShadow); const h = this.hand.held(); if (h) this.castersCache.push(h); }
    const g = aimed && !this.hand.held() ? this.hand.aimed() : null; return g ? [...this.castersCache, g] : this.castersCache;
  }
  montreSac() { this.deps.onSac?.(); }
  bagFull() { this.sfx('bag_full', this.player.pos); this.deps.onFull?.(); }
  drop(o: PlacedObject, from: number) { this.lifts.set(o.uid, from); if (from > PUT_DOWN) this.falling.add(o.uid); }
  /** Matière sous un objet, pour le son : ce qui le porte (meuble, bloc, autre objet), sinon le sol. */
  surfaceUnder(o: { uid: number; pos: Vec3 }): FloorMat {
    const { x, y, z } = o.pos, floor = this.floorAt(x, y); if (z < 2) return floor;
    const under = this.objects.find(q => q.uid !== o.uid && q.pos.z < z - 1 && Math.hypot(q.pos.x - x, q.pos.y - y) < shapeOf(this.models, q.model, q.flip).reach && Math.abs(q.pos.z + shapeOf(this.models, q.model, q.flip).height - z) < 14);
    if (under) return SOFT.has(under.model) ? 'cloth' : HARD.has(under.model) ? 'stone' : 'wood';
    // un plateau sur pieds est un meuble ; un bloc plein est de la pierre, sauf dans une maison de bois
    const block = this.occluders.find(q => this.low(q) && Math.abs(q.z1 - z) < 2 && (q.kind === 'box' ? x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1 : Math.hypot(x - q.x, y - q.y) <= q.r));
    return block && block.z0 < 2 && floor !== 'wood' ? 'stone' : 'wood';
  }
  landed(o: PlacedObject) { this.sfx(this.falling.delete(o.uid) ? 'item_drop' : 'item_put', o.pos, { of: o.model, on: this.surfaceUnder(o) }); this.burst('dust', { ...o.pos, z: o.pos.z + 1 }, 4); }
  stackedOn(o: PlacedObject) { const s = shapeOf(this.models, o.model, o.flip); return this.objects.filter(q => q !== o && q.pos.z > o.pos.z + 1 && q.pos.z <= o.pos.z + s.height + 1 && Math.hypot(q.pos.x - o.pos.x, q.pos.y - o.pos.y) < s.reach); }
  /** Ce qui n'est plus soutenu tombe, du plus bas au plus haut. */
  settle() { for (const o of [...this.objects].sort((a, b) => a.pos.z - b.pos.z)) { if (o.pos.z < 1 || !this.meta.get(o.uid)?.pickable) continue; const z = this.supportFor(o.pos.x, o.pos.y, o); if (z < o.pos.z - 1) { this.drop(o, o.pos.z - z); o.pos.z = z; } } }

  // ═════════ lumières ═════════
  private syncFires(dt: number) {
    for (const b of this.braziers) {
      if (!this.fireProps.has(b)) this.fireProps.set(b, this.objects.find(o => o.model === (b.model ?? 'brasero') && dist(o.pos, b.pos) < 3) ?? this.addObject(b.model ?? 'brasero', { x: b.pos.x, y: b.pos.y, z: b.z ?? 0 }));
      const p = this.fires.get(b.id) ?? (b.lit ? 1 : 0), n = dt ? damp(p, b.lit ? 1 : 0, b.lit ? 5 : 22, dt) : b.lit ? 1 : 0; this.fires.set(b.id, n);
      if (b.lit && this.rand.chance(dt * (smallFire(b) ? .5 : 3.2))) this.burst('ember', { x: b.pos.x, y: b.pos.y + 1, z: fireZ(b) + 3 }, 1);
    }
    for (const [b, o] of this.fireProps) if (!this.braziers.includes(b)) { this.fireProps.delete(b); this.removeObject(o.uid); }
  }
  setBrazier(id: string, lit: boolean, loud = false) {
    const b = this.braziers.find(q => q.id === id); if (!b || b.lit === lit) return; b.lit = lit; this.lightsCache = null; const at = { x: b.pos.x, y: b.pos.y, z: fireZ(b) };
    this.sfx(lit ? 'brazier_light' : 'brazier_out', b.pos); this.burst(lit ? 'ember' : 'ash', at, lit ? 14 : 12); if (!lit) this.burst('ember', at, 8); this.noise(b.pos, loud ? 0 : lit ? 70 : 60);
  }
  /** Il n'a plus de lanterne : ni sur lui, ni posée quelque part. */
  get bare() { return !this.player.hasLantern && this.lantern.carried && !this.lampes.held; }
  /** la flamme qu'il tient, lanterne ou lampe */
  get inHand(): Flamme | null { return this.player.hasLantern && this.lantern.carried ? this.lamp : this.lampes.held; }
  get flames(): Flamme[] { return [this.lamp, ...this.lampes.all]; }
  get canKindle() { return !!this.inHand?.state.lit && !this.player.veiled; }
  allLights(): Light[] { return (this.lightsCache ??= this.collectLights(false)); }
  collectLights(shown: boolean): Light[] {
    const out: Light[] = []; for (const f of this.flames) { const l = f.lightOf(shown); if (l) out.push(l); }
    for (const b of this.braziers) { const p = this.fires.get(b.id) ?? 0; if (p > .02) out.push(brazierLight(b, p)); }
    for (const q of this.rondes) { const l = q.lightOf(shown); if (l) out.push(l); }
    for (const q of this.lights) if (q.intensity > 0) out.push(q); return out;
  }
  mainLight(at: Vec3): Light | null {
    let best: Light | null = null, bs = 0; for (const l of this.allLights()) { if (!l.castsShadow) continue; const k = 1 - Math.hypot(l.pos.x - at.x, l.pos.y - at.y, l.pos.z - at.z) / l.radius, s = k > 0 ? l.intensity * k * k : 0; if (s > bs) { bs = s; best = l; } } return best;
  }

  // ═════════ ombres ═════════
  screen(id: string): Screen | null { return this.room.screens.find(s => s.id === id) ?? null; }
  /** Les écrans d'une partie sont des copies (voir enter) : un drap tendu ici ne reste pas dans la définition du lieu. Un écran nouveau est un drap au soleil, sauf avis contraire. */
  setScreen(id: string, s: Partial<Screen> | null) {
    const l = this.room.screens, i = l.findIndex(q => q.id === id), was = l[i];
    if (!s) { if (!was) return; l.splice(i, 1); } else if (was) { if ((Object.keys(s) as (keyof Screen)[]).every(k => was[k] === s[k])) return; Object.assign(was, s, { id }); } else l.push({ y: 0, x0: 0, x1: 0, z0: 0, z1: 0, cloth: true, sunny: true, ...s, id });
    this.beliefs.moves++;
  }
  sunSeen(screenId: string, rect: Rect) { return this.beliefs.sunSeen(screenId, rect); }
  mask(q: Parameters<World['mask']>[0], aimed = false) { return this.beliefs.mask(q, aimed); }
  findShape(shape: ShapeId, screenId: string, rect: Rect, o?: ShapeOptions) { return this.beliefs.shape(shape, screenId, rect, o); }
  findScene(id: SceneId, screenId: string, rect: Rect, o?: SceneOptions) { return this.beliefs.composed(id, screenId, rect, o); }
  bridgeCoverage(corridor: Rect, dir: 'x' | 'y', id?: string) { return this.beliefs.bridge(corridor, dir, id); }
  shadowRect(o: PlacedObject, lightId: string, screenId?: string) { const l = this.allLights().find(q => q.id === lightId), s = screenId === undefined ? null : this.screen(screenId); return l && (s || screenId === undefined) ? emprise(this.models, o, l, s ? s.y : null) : null; }
  /** La même lampe repart sur un autre chemin : elle garde sa flamme, jamais deux lampes à la fois au même endroit. */
  ronde(def: RondeDef) {
    const o = [...this.rondes].reverse().find(q => q.id === def.id), r = new Ronde(this, def);
    if (o) { if (r.relaie(o)) this.rondes = this.rondes.filter(q => q !== o); else o.remove(); }
    this.rondes.push(r); this.lightsCache = null; return r;
  }
  get holding() { return this.hand.holding; }
  setSolidShadow(id: string, on: boolean, rect: Rect, onFloor: boolean, screenId?: string) { this.beliefs.solid(id, on, rect, onFloor, true, screenId); }
  setLadder(id: string, on: boolean, rect: Rect, screenId?: string) { this.beliefs.solid(id, on, rect, false, false, screenId); }
  setWalkway(id: string, on: boolean, rect: Rect) { this.beliefs.solid(id, on, rect, true, false); }
  setBelief(id: string, amount: number, rect: Rect, onFloor = false, edge?: Edge) { this.beliefs.glow(id, amount, rect, onFloor, edge); }
  get almost() { return this.beliefs.near.now; }
  threshold(base: number, feeling: 'peur' | 'confiance') { const g = this.grace; return base * (feeling === 'peur' ? 1 + (g < 0 ? .1 : .08) * g : 1 - (g < 0 ? .08 : .1) * g); }

  // ═════════ mise en scène ═════════
  get particles() { return this.dots.list; }
  get inEcho() { return this.echoOf !== null; }
  /** depuis combien de temps il pousse contre le bord d'un souvenir, s */ private bute = 0;
  /** UN SOUVENIR TIENT L'IMAGE : elle ne suit plus le héros, il ne la quitte donc pas, sinon l'on mènerait quelqu'un qu'on ne voit pas. S'il insiste contre le bord, c'est qu'il s'en va : le souvenir se dissipe, comme avec Échap. */
  retenir(to: Vec2, de: Vec2): Vec2 {
    const c = this.inEcho ? this.camera.place : null; if (!c) return to;
    // déjà au-delà (il a sonné de loin) : il peut revenir, pas s'éloigner
    const q = { x: clamp(to.x, Math.min(c.x, de.x), Math.max(c.x + c.w, de.x)), y: clamp(to.y, Math.min(c.y, de.y), Math.max(c.y + c.h, de.y)) }; this.bute = Math.hypot(to.x - q.x, to.y - q.y) > .01 ? this.bute + DT : 0; return q;
  }
  /** le souvenir qui se joue en ce moment */
  get echoId(): string | null { return this.echoOf?.scene.id ?? null; }
  /** La première fois qu'un souvenir se joue, il le regarde : tourné vers lui, sans un pas ni un geste. Déjà vu, il va où il veut. Échap en sort toujours. */
  get captif() { const e = this.echoOf?.scene; return !!e && !e.libre && !this.flags['echo_' + e.id]; }
  onde(d: DefOnde) { return this.ondes.lancer(d); }
  get inSnuff() { return this.snuffing.active; }
  get crowAlive() { return this.crowBird.alive; }
  get crowAt() { const { alive, x, y, z, facing, carrying, bec } = this.crowBird; return alive ? { x, y, z, facing, carrying, bec } : null; }
  get held() { return this.hand.held(); }
  get aimed() { return this.hand.aimed(); }
  get aimedShown() { return this.hand.shown; }
  get cameraPos(): Vec2 { return this.camera.pos; }
  get objectInHand() { return this.hand.item ? this.hand.pose[this.player.slot]! : undefined; }
  get leavingTo() { return this.leaving; }
  /** Un geste lancé par un souvenir lui appartient : il s'arrête avec lui si le joueur en sort. */
  run(script: Script) { if (!this.echoScripting) return this.scripts.run(script); const stop = this.scripts.run(this.echoed(script)); this.echoRuns.push(stop); return stop; }
  /** Déroule une part de souvenir : ce qu'elle crée est à lui, et ce qu'elle a emprunté est rendu même si on l'interrompt. */
  private *echoed(gen: Script): Script {
    try { for (;;) { const was = this.echoScripting; this.echoScripting = true; let n; try { n = gen.next(); } finally { this.echoScripting = was; } if (n.done) return; yield n.value; } } finally { gen.return(); }
  }
  /** Le dernier fondu demandé l'emporte sur celui en cours. */
  *fade(to: number, seconds: number): Script { const run = ++this.fadeRuns, from = this.post.fade, n = Math.max(1, Math.round(seconds / DT)); for (let i = 1; i <= n && run === this.fadeRuns; i++) { this.post.fade = from + (to - from) * (i / n); yield 0; } }
  sfx(id: SfxId, at?: Vec2, o: SfxOpts = {}) { this.audio.sfx(id, at ? { x: at.x, y: at.y, ...o } : o); }
  burst(kind: BurstKind, at: Vec3, n?: number) { this.dots.burst(kind, at, n); }
  ripple(at: Vec2, k?: number) { this.dots.ripple(at, k); }
  noise(at: Vec2, radius: number) { if (radius <= 0) return; this.watcherAI.hear(at, radius); this.ping({ x: at.x, y: at.y, z: 2 }, powerOf(radius)); }
  ping(at: Vec3, power: number, o?: Portee) {
    if (power <= 0) return; const l = this.sons.waves, reach = o?.reach ?? reachOf(power), same = l.find(q => q.age === 0 && q !== this.sons.bell && Math.hypot(q.pos.x - at.x, q.pos.y - at.y) < 16);
    if (same && reach <= same.reach) return; if (same) l.splice(l.indexOf(same), 1); this.sons.ping(at, Math.min(1, power), o);
  }
  /** Tout son placé quelque part dessine, s'il en a la force. Celui qui part d'un mur ou d'un meuble en sort d'abord, sinon il n'éclairerait que lui. */
  private draws(id: SfxId, o?: SfxOpts) {
    if (o?.x === undefined || o.y === undefined || o.delay || !this.room) return; const d = dessin(id, o.gain); if (!d) return; const at = { x: o.x, y: o.y };
    this.ping({ ...(this.room.solids.some(s => inPoly(s, at.x, at.y)) ? pushOut(at, 2, this.room.solids) : at), z: d.z }, d.power);
  }
  cover(seconds: number) { this.covered = Math.max(this.covered, seconds); }
  /** temps pendant lequel un bruit plus fort couvre tout */
  covered = 0;
  /** Secousse atténuée par la distance au héros. */
  shakeAt(power: number, seconds: number, at?: Vec2) { const k = at ? clamp(1.15 - dist(at, this.player.pos) / 260, 0, 1) : 1; if (power * k > .3) this.camera.shake(power * k, seconds); }

  private ring() {
    const p = this.player; if (!p.hasBell || p.frozen || this.inEcho || this.inSnuff || this.hero.busy || this.hand.holding) return;
    // le bronze vibre encore : il ne donne qu'un tintement étouffé, que personne n'entend, mais l'appui a répondu
    if (this.bellCool > 0) { this.sfx('bell', p.pos, { gain: .1, rate: 1.9 }); return; }
    this.did('bell'); this.bellCool = 1.1; const at = { ...p.pos }; this.watcherAI.hear(at, 520);
    const e = this.level.echoes.filter(s => s.r > 0 && (dist(s.at, at) <= s.r || (s.gravure && Math.hypot(s.gravure.x - at.x, s.gravure.y - at.y) <= PIED)) && !(s.once && this.flags['echo_' + s.id]) && this.revient(s, at)).sort((a, b) => dist(a.at, at) - dist(b.at, at))[0];
    // la première fois, il se tourne vers ce qui l'attend avant même de sonner
    if (e && !this.flags['echo_' + e.id]) this.hero.versLe(e.gravure ?? e.at); let frappe = false;
    this.hero.play('bell', .7, () => {
      const g = this.hero.grelot ?? { x: 0, y: 0, z: 26 }; frappe = true; this.sort.lancer({ x: p.pos.x + g.x, y: p.pos.y + g.y, z: p.z + g.z }, e ? { x: (e.gravure ?? e.at).x, y: (e.gravure ?? e.at).y, z: e.gravure?.z ?? 34 } : null);
      this.hushes.lift(); this.sfx('bell', at); this.sons.ring({ ...p.pos, z: p.z + OREILLE }); for (const q of this.rondes) if (q.def.bell !== false) q.restart(); for (const q of this.attelages) if (q.def.bell !== false) q.hear(at); this.call('bell', at); this.input.rumble(0, .35, 160);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; this.burst('spark', { x: at.x + Math.cos(a) * 7, y: at.y + Math.sin(a) * 4, z: p.z + 20 }, 1); }
    });
    const w = this; if (e) this.system.run((function* (): Script { let n = 0; yield () => frappe || ++n > 120; yield .12; if (!w.inSnuff) w.playEcho(e); })());
    this.level.onBell?.(this, at);
  }
  /** depuis la fin du dernier souvenir, s : on en revient, et rien ne nous prend pendant ce temps-là */ depuisEcho = 99;
  /** Déjà vu : il faut sonner tout contre sa gravure, et l'avoir voulu. Au bord de l'eau, la cloche qui appelle le géant n'y ramenait que trop. */
  private revient(s: EchoScene, at: Vec2) { return !s.revoir || !this.flags['echo_' + s.id] || (dist(s.gravure ?? s.at, at) <= s.revoir && this.depuisEcho > 8); }
  playEcho(scene: EchoScene) {
    if (this.inEcho || this.inSnuff) return;
    const w = this, gen = scene.play(this); this.hushes.lift();
    this.echoOf = { scene, stop: () => {}, vignette: this.post.vignette }; this.sfx('echo_in', this.player.pos); let regarde = false;
    // tout ce que l'écho crée lui appartient : contour doré, et disparition avec lui
    const body = (function* (): Script {
      // le passé gagne l'image depuis la marque que le sort a touchée ; d'autour de lui, si aucune cloche ne l'a appelé
      yield () => w.sort.arrive; const f = w.sort.foyer; w.post.echoAt = f ? { ...f } : undefined; w.post.echoWave = .001;
      yield .5; yield* w.echoed(gen);
      for (const s of scene.sketches ?? []) w.sketch(s);
      w.flags['echo_' + scene.id] = 1; w.endEcho();
    })();
    this.echoOf.stop = this.scripts.run(body);
    // il regarde ce qui se joue, dès que l'image s'y pose
    if (this.captif) this.echoRuns.push(this.scripts.run((function* (): Script { yield () => !w.captif || w.camera.focus !== null; if (w.captif && !regarde) { regarde = true; w.hero.versLe({ x: w.camera.focus!.x, y: w.camera.focus!.y - 24 }); } })()));
  }
  private endEcho() { if (!this.echoOf) return; this.echoOf = null; this.sort.finir(); this.depuisEcho = 0; this.sfx('echo_out', this.player.pos); this.post.echoWave = 0; for (const id of this.echoOwn) this.echoGone.set(id, 1); this.echoOwn.clear(); this.echoRuns = []; }
  /** Arrête la scène et tous les gestes qu'elle avait lancés. Chacun rend ce qu'il avait emprunté au lieu. */
  private haltEcho() { this.echoOf!.stop(); for (const stop of this.echoRuns) stop(); this.camera.focus = null; }
  /**
   * Le joueur sort du souvenir avant la fin : l'image se dissipe comme à la fin, rien ne se dessine dans le carnet,
   * et le même coup de cloche le rappellera, depuis le début, quand il voudra.
   */
  leaveEcho() {
    const e = this.echoOf; if (!e) return; const w = this, had = [...this.extraSprites], dark = this.post.vignette; this.echoAmount = Math.max(this.echoAmount, this.post.echoWave * .8);
    this.haltEcho(); this.endEcho();
    // les petits dessins posés au mur s'en vont avec les ombres, sans sauter
    const left = had.filter(s => !this.extraSprites.includes(s)).map(s => ({ s: { ...s }, a: s.alpha ?? 1 })); this.extraSprites.push(...left.map(q => q.s));
    this.system.run((function* (): Script { for (let t = 0; t < 1; t += DT / .6) { for (const q of left) q.s.alpha = q.a * (1 - t); w.post.vignette = dark + (e.vignette - dark) * t; yield 0; } w.post.vignette = e.vignette; w.extraSprites = w.extraSprites.filter(s => !left.some(q => q.s === s)); })());
  }
  /** Coupe net un souvenir en cours (extinction, changement de lieu). */
  cancelEcho() { const e = this.echoOf; if (!e) return; this.haltEcho(); this.endEcho(); this.post.vignette = e.vignette; for (const id of this.echoGone.keys()) this.puppets.delete(id); this.echoGone.clear(); this.echoAmount = 0; this.ambience.echo = 0; this.audio.echo(0); }
  private updateEcho(dt: number) {
    const p = this.post; if (p.echoWave > 0) { p.echoWave += dt / 1.05; if (p.echoWave >= 1) { p.echoWave = 0; if (this.inEcho) this.echoAmount = 1; } }
    if (!this.inEcho && this.echoAmount > 0) this.echoAmount = Math.max(0, this.echoAmount - dt / .9);
    this.ambience.echo = this.echoAmount * this.echoAmount * (3 - 2 * this.echoAmount); this.audio.echo(Math.max(this.ambience.echo, p.echoWave));
    for (const [id, a] of this.echoGone) { const q = this.puppets.get(id), n = a - dt / .7; if (!q || n <= 0) { this.puppets.delete(id); this.echoGone.delete(id); } else { q.alpha = Math.min(q.alpha, n); this.echoGone.set(id, n); } }
  }
  puppet(id: string, init: Partial<Puppet> & Pick<Puppet, 'kind' | 'x' | 'screenId'>): Puppet {
    const p: Puppet = { z: 0, scale: 1, facing: 1, anim: Object.keys(PUPPET_ANIMS[init.kind] ?? {})[0] ?? 'debout', animTime: 0, alpha: 1, eyes: 0, dread: 0, ...init };
    if (this.echoScripting) { p.echo = true; this.echoOwn.add(id); this.echoGone.delete(id); }
    this.puppets.set(id, p); return p;
  }
  removePuppet(id: string) { this.puppets.delete(id); this.echoOwn.delete(id); this.echoGone.delete(id); }
  private updatePuppets(dt: number) {
    for (const [id, p] of this.puppets) {
      // le temps de ce pas seulement : le lieu reste maître de ses regards
      const vers = this.beliefs.near.gaze(p); if (vers) p.lookAt = vers; const l = updatePuppet(p, p.echo ? dt : dt * (1 - .7 * this.echoAmount)); if (vers) p.lookAt = undefined;
      for (const e of l) if (id !== DOS) this.level.onPuppetEvent?.(this, id, e);
    }
  }

  hushMusic(fade: number) { this.hushed = true; this.deps.audio.music('silence', fade); }
  wakeMusic(fade: number) { if (!this.hushed) return; this.hushed = false; this.deps.audio.music(this.musicId, fade); }
  weigh(delta: number) {
    this.grace = clamp(this.grace + delta, -1, 1); this.heavy = 1.6; this.sfx('choice_low'); this.input.rumble(.25, 0, 500);
  }
  hint(id: HintId, at?: Vec3) { if (!this.level.sansAide) this.deps.onHint?.(id, at); }
  endEpisode(next?: { level: LevelId; checkpoint: string }, soleil?: Vec2) { this.player.frozen = true; this.deps.onEnd?.(next, soleil); }
  behind(id: string, o: { knocks: number; at?: Vec2 }) { this.back.ask(id, o); }
  trace(name: string, values: number[]) { this.traces.add(name, values); }
  private done = new Set<HintId>(); private stroll = 0; private nudge = 0; private surMat = false;
  /** Le joueur vient de réussir ce geste : on ne lui en montrera plus la touche. */
  did(id: HintId) { if (this.done.has(id)) return; this.done.add(id); this.deps.onDid?.(id); }
  /** Gestes de base, chacun à sa première utilité. L'interface n'en montre qu'un à la fois et oublie ceux déjà faits. */
  private teach() {
    const p = this.player, h = this.hand, l = this.lantern;
    if (this.hero.speed > 30) this.did('move'); if (p.veiled) this.did('veil'); if (p.raised) this.did('raise'); if (p.helmet) this.did('helmet'); if (this.hero.running) this.did('sprint');
    if (this.echoOf && this.post.echoWave > 0 && this.flags['echo_' + this.echoOf.scene.id]) this.hint('cancel'); // un souvenir déjà vu en entier : on montre comment en sortir
    if (p.frozen || this.inEcho || this.inSnuff || this.hero.busy) return;
    if (this.time > 1.5 && this.hero.speed < 1) this.hint('move');
    if (p.hasHelmet && this.bare && !p.helmet && this.hero.speed < 40 && !this.level.touchePrise?.('helmet')) this.hint('helmet');
    const mat = h.target?.kind === 'lamp' ? this.lampes.get(h.target.id) : null; if (mat) this.hint('notch', { ...mat.at, z: mat.at.z + 14 }); else if (this.lampes.held && !h.item) this.hint('notch');
    // la molette règle ce que la bulle montre : dès qu'on montre autre chose, la bulle quitte la lampe
    else if (this.surMat) this.deps.onHintEnd?.('notch'); this.surMat = !!mat;
    if (!l.carried && this.lamp.near && this.hero.speed < 40) this.hint('lantern', { ...l.pos, z: l.pos.z + 18 });
    if (h.item && h.ghost?.ok) { const g = { ...h.ghost, z: h.ghost.z + 34 };
      this.hint('rotR', g); if (!this.level.droits?.includes(h.item) || h.pose[p.slot]?.flip) this.hint('flip', g); this.hint('use', g); return; }
    const t = h.target, o = t?.kind === 'object' ? this.object(t.uid) : null; if (o) this.hint('use', { ...o.pos, z: o.pos.z + shapeOf(this.models, o.model, o.flip).height + 4 });
    if (t?.kind === 'hotspot') { const k = this.hotspots.find(q => q.id === t.id); if (k?.hint) this.hint('use', { x: k.x, y: k.y, z: p.z + 40 }); }
    if (t?.kind === 'brazier' && this.canKindle) { const b = this.braziers.find(q => q.id === t.id); if (b) this.hint('use', { x: b.pos.x, y: b.pos.y, z: fireZ(b) + 14 }); }
    if (p.hasLantern && l.lit && this.watchers.some(v => v.state !== 'dort' && v.state !== 'script' && dist(v.pos, p.pos) < 210)) { this.hint('veil'); return; }
    // une longue marche tranquille : le moment de montrer qu'on peut courir. Deux fois au plus dans toute la partie ; jamais à portée d'un gardien, où l'on lirait « cours ! »
    if (this.watchers.some(v => dist(v.pos, p.pos) < 280)) { this.stroll = this.nudge = 0; return; }
    if (this.hero.running) this.stroll = this.nudge = 0; else if (this.hero.speed > 60) this.stroll += DT;
    if (this.stroll > 9 && !this.done.has('sprint') && (this.flags.vu_course ?? 0) < 2) { this.stroll = 0; this.nudge = 5; this.flags.vu_course = (this.flags.vu_course ?? 0) + 1; }
    if (this.nudge > 0) { this.nudge -= DT; this.hint('sprint'); }
  }
  crow(at: Vec2 | null, opts: CrowOpts = {}) { if (at) this.crowBird.summon(at, opts); else this.crowBird.clear(); }
  sketch(id: string) { if (this.journal.includes(id)) return; this.journal.push(id); this.sfx('journal_sketch', undefined, { gain: .6 }); }
  /**
   * Plus rien de ce qu'il porte ne servira : le sac se vide, et ce qui reste dans le lieu n'est plus que du décor.
   * La suite se souvient de ce qu'il avait gardé jusque-là (`kept`). `quiet` : sans rien montrer, pour une partie qu'on reprend ; `sauf` : ce que le lieu attend, qui reste dans le sac.
   */
  unload(quiet = false, sauf: readonly ItemId[] = []) {
    const p = this.player, gone = p.bag.flatMap((id, pocket): Shed[] => id && !sauf.includes(id) ? [{ pocket, id, ...this.hand.pose[pocket]! }] : []), held = this.hand.carried();
    for (const m of this.meta.values()) m.pickable = false; this.hand.reset(); if (!gone.length) return;
    for (const g of gone) { this.flags['garde_' + g.id] = 1; p.bag[g.pocket] = null; }
    if (quiet) return; this.deps.onShed?.(gone); this.sfx('bag_open', p.pos, { gain: .8 }); this.sfx('cape', p.pos, { gain: .5, rate: .8, delay: .7 }); if (held) this.burst('ash', held.pos, 10);
  }
  kept(id: ItemId) { return this.player.bag.includes(id) || !!this.flags['garde_' + id]; }
  checkpoint(id: string, salle = false) { this.checkpointId = id; if (salle && !this.entrant) this.reprise.ouvre(id); this.enregistre({ version: 1, level: this.level.id, checkpoint: id, ...this.progress(), salle: this.reprise.salle ?? undefined }); }
  enregistre(d: SaveData) { this.deps.onSave?.(d); }
  /** init() est en cours : la salle est déjà ouverte, telle qu'on y est entré ou qu'on la reprend */
  private entrant = false;
  recommencer(lever?: (w: GameWorld) => Script) { if (!this.leaving) this.reprise.demande(lever); }
  get revenu() { return (this.reprise.salle?.morts ?? 0) > 0; }
  /** Voir reprise.ts, qui seul l'appelle. */
  /** ne pas sortir sans la lampe (seuils.ts) ; `rappel` compte les fois où elle l'a rappelé, pour la barre à l'écran */
  private seuils = new Seuils(this); rappel = 0;
  retient(sens?: Player['facing']) { return this.seuils.retient(sens); }
  rappeler() { return this.seuils.rappeler(); }
  refaire(checkpoint: string, keep: Progress) { this.enter(this.deps.neuf?.(this.level.id) ?? this.level, checkpoint, keep, false, true); }
  snuff(by?: Watcher) { if (by && this.level.onCaught) { by.facing = this.player.pos.x < by.pos.x ? -1 : 1; if (this.level.onCaught(this, by)) return; } if (!this.inSnuff && !this.leaving) this.reprise.inscrit(); this.snuffing.start(by); }
  prepare(level: LevelId, checkpoint = 'start') { this.deps.onPrepare?.(level, checkpoint); }
  get paume() { return this.hero.paume; }
  heroFrame(clip: string) { const f = this.chars?.hero[clip]?.frames; return f?.[f.length - 1] ?? null; }
  credits() { this.player.frozen = true; this.deps.onCredits?.(this.traces.data); }
  registre(s: ScenarioRegistre = {}): Registre { return this.deps.onRegistre?.(s) ?? registreMuet(s); }
  feuille(): Feuille { return this.deps.onFeuille?.() ?? feuilleMuette(); }
  goto(level: LevelId, checkpoint: string, o: { net?: boolean } = {}) {
    if (this.leaving) return; if (o.net) { this.leaving = { level, checkpoint, wait: 0 }; this.traces.mark(); this.prepare(level, checkpoint); return; }
    this.leaving = { level, checkpoint }; this.player.frozen = true; this.traces.mark(); const w = this;
    this.system.run((function* (): Script { yield* w.fade(1, .8); yield .15; w.deps.onGoto?.(level, checkpoint); })());
  }

  // ═════════ ambiances sonores ═════════
  /** Le monde s'est tu jusqu'au prochain lieu : un chapitre finit au milieu d'un pas, et la fin de ce pas ne doit rien rallumer sous le carton. */
  private tu = false;
  /** Plus aucun son tenu ni aucun silence en cours, ceux du niveau compris : changement de lieu, retour au titre. */
  quiet() { this.tu = true; this.hushes.reset(); this.deps.audio.helm?.(0); for (const [k, { id }] of [...this.loops, ...this.orphans]) this.deps.audio.loop(k, id, null); this.loops.clear(); this.orphans.clear(); }
  private setLoop(k: string, id: LoopId, o: SfxOpts | null) { if (o && this.tu) return; if (o) { this.loops.set(k, { id, o }); this.orphans.delete(k); this.deps.audio.loop(k, id, o); } else if (this.loops.delete(k)) this.deps.audio.loop(k, id, null); }
  private syncLoops() {
    for (const [k, q] of this.orphans) { q.t += DT / 1.4; if (q.t >= 1) this.orphans.delete(k); this.deps.audio.loop(k, q.id, q.t >= 1 ? null : q.id === 'note' ? q.o : { ...q.o, gain: (q.o.gain ?? 1) * (1 - q.t) }); } // la note tenue, elle, ne s'éloigne pas : elle est rendue à elle-même
    const l = this.lamp, lit = !this.sleeping && l.power > .05; this.setLoop('lanterne', 'fire', lit ? { x: l.at.x, y: l.at.y, gain: .13 * l.power, rate: 1.35 } : null);
    for (const b of this.braziers) { const p = this.fires.get(b.id) ?? 0; this.setLoop('feu:' + b.id, 'fire', !this.sleeping && p > .05 ? { x: b.pos.x, y: b.pos.y, gain: (smallFire(b) ? .2 : .5) * p } : null); }
  }
  /** Silence total ; la fonction rendue ramène les bruits du lieu. */
  haltLoops() { this.sleeping = true; this.syncLoops(); return () => { this.sleeping = false; }; }

  // ═════════ image ═════════
  scene(alpha = 1): Scene { return buildScene(this, alpha); }
}
/** Au-delà de cette chute (px), l'objet n'est plus posé : il tombe. */
const PUT_DOWN = 6;
/** px : au-delà, le sol n'a pas glissé, il a sauté */
const CARRY = 14;
/** Dans son ombre, au plus : ce que le rendu dessine. */
const PASSAGERS = 8;
const STEP = new Set<ItemId | PropId>(['balle', 'manteau', 'cerfvolant', 'poupee', 'tas_puits', 'bougie', 'drap', 'grand_manteau', 'chapeau', 'chapeau_plume', 'habits_tombes', 'souliers', 'lampe_fenetre', 'cloche_petite', 'habit', 'chale', 'bobine', 'veilleuse']);
const SOFT = new Set<ItemId | PropId>(['manteau', 'poupee', 'cerfvolant', 'tas_puits', 'drap', 'grand_manteau', 'chapeau', 'chapeau_plume', 'habits_tombes', 'habit', 'chale', 'cape_theatre', 'grand_cerfvolant']), HARD = new Set<ItemId | PropId>(['seau', 'cruche', 'pot', 'cage']);
const PROPS = new Set<ItemId | PropId>(['poupee', 'panier', 'patere', 'tas_puits', 'tas_puits_avant', 'brasero', 'roue', 'cruche', 'bougie', 'echelle_toit', 'barque', 'tas_barque', 'lampe_fenetre', 'tas_niche', 'cloche_petite', 'chale', 'chariot', 'ratelier', 'grille', 'grille_trou', 'grille_tordue', 'tas_lampiste', 'tas_fondeur', 'lampe_rampe', 'lampe_rampe_mi', 'lampe_rampe_haut', 'geant_bois', 'ailes_bois', 'maison_poupee', 'maison_sans_enfant', 'maison_ombre', 'maison_murs', 'porte_habit', 'porte_habit_tete_nue', 'porte_habit_nu', 'habits_tombes', 'souliers', 'mannequin_assis']);

export const createWorld = (deps: WorldDeps) => new GameWorld(deps);
