/**
 * INTERFACE. Un seul canvas 2D (480x270) posé par-dessus le rendu du jeu.
 *
 * ── BRANCHEMENT (équipe coeur) ──
 *   const input = createInput(), ui = createUI({ canvas: uiCanvas, input, audio });     // uiCanvas est AU-DESSUS du canvas du jeu
 *   input.attach(uiCanvas, ui.toView);
 *   CADRAGE       ui.onOptions = layout (appelé aussitôt, puis à chaque réglage), et layout au redimensionnement de la fenêtre :
 *                 const r = ui.fit(innerWidth, innerHeight, devicePixelRatio)            place uiCanvas (en position: fixed) et rend
 *                 { x, y, w, h } en px CSS : donner la même place et la même taille au canvas du jeu, puis renderer.resize(r.w, r.h, dpr)
 *   ÉCRAN TITRE   d'abord : for (const a of ui.titleArt()) await renderer.loadRoom(a)     (une salle, deux tout au plus)
 *                 ui.openTitle({ canContinue, chapters })  une fois ; chapters : un booléen par épisode écrit, vrai s'il a déjà été atteint
 *                 à chaque pas : input.update(); const c = ui.updateTitle(DT)            -> 'continue' | 'new' | 'quit' | { chapter } | null
 *                 à chaque image : ui.drawTitle()          opaque : inutile de rendre le monde derrière
 *                 La réponse arrive quand l'écran est NOIR : charger alors le niveau, le jeu ouvre son propre fondu.
 *   EN JEU        à chaque pas : input.update(); const c = ui.update(DT)                 -> 'resume' | 'title' | 'next' | null
 *                 if (!ui.blocking) { world.update(DT); if (input.pressed('pause') || input.takeBlur()) ui.openPause();
 *                                     else if (input.pressed('journal')) ui.openJournal(journal); }
 *                 à chaque image : renderer.render(scene); ui.drawHud(world, scene.cam)  dessine aussi pause, carnet, carton de fin
 *   TOUCHES       ui.showHint('lantern', { x, y, z })      l'icône apparaît au-dessus du point (défaut : au-dessus du héros, qu'elle suit)
 *                 jusqu'à ce que le joueur fasse le geste ; ensuite l'action n'est plus jamais montrée. S'appelle à chaque pas tant que
 *                 c'est utile ; un seul appel tient 7 s. Vue 8 s en tout sans être suivie, elle se retire et attend une autre occasion.
 *                 Un noir, une prise, une scène qui commence ou un point hors de l'image l'effacent. 'move' et 'aim' dessinent la marche et la visée.
 *   FIN           ui.endCard({ episode, next, soleil })    le passage vers le chapitre suivant se joue, puis ui.update rend 'next' ; sans suite, un carton de fin, un geste, un court noir, et 'title'
 *   GÉNÉRIQUE     ui.openCredits(world.traces.data)        plein écran, opaque ; rien ne le passe. ui.update rend 'title' quand il est fini : l'écran
 *                 est noir et la musique s'est tue. L'interface retient seule, dans le navigateur, qu'on est allé jusqu'au bout.
 *   CONFORT       ui.options.reduceShake / reduceFlash : à respecter dans post.shake / post.flash.
 *   LIVRE         ui.drawHud(world) lit world.journal : à chaque croquis ajouté, le livre monte seul au bord de l'image avec sa touche,
 *                 puis son signet dépasse tant qu'un dessin n'a pas été regardé. On l'ouvre aussi depuis la pause.
 *   ROBOTS        input.inject('confirm' | 'up' | 'down' | 'cancel', ...) pilote tous les menus.
 *
 * L'interface s'occupe seule : des volumes audio, du plein écran, de la vibration, de l'enregistrement des options et des touches,
 * de ce que le joueur a déjà appris ou vu se dessiner (oublié par « Nouvelle partie »), et de réveiller l'audio au premier geste.
 * Quand un écran se ferme, l'appui qui l'a fermé est avalé : il ne peut pas en rouvrir un autre.
 * Le sac se montre tout seul quand `player.bag`, `player.slot` ou l'objet en main (`hand`) change ; `ui.showBag(true)` = sac plein.
 * Aucun mot n'est jamais dessiné pendant le jeu : le texte n'existe que dans le titre, la pause et le carton de fin.
 *
 * Croquis connus de `world.sketch(id)` : voir SKETCH_IDS (src/ui/sketches.ts). Un identifiant inconnu est ignoré sans bruit.
 */
import type { Action, AudioEngine, Flip, ItemId, RoomArt, Scene, Vec2, Vec3 } from '../core/types';
import type { CharId, CharSet } from '../art/chars';
import type { Shed } from '../world/index';
import { VIEW_H, VIEW_W } from '../core/types';
import { ACTIONS, type GameInput } from '../input/input';
import { bayer, Buf, clamp, easeOut, hex, INK, IVORY, smooth } from './gfx';
import { DISPLAY, drawText, TEXT, textWidth } from './font';
import { Hud } from './hud';
import { codeFor, drawIcon, iconWidth } from './icons';
import { Besace } from './besace';
import { DeuxPages } from './deuxpages';
import { Journal } from './journal';
import { Menus } from './menus';
import { canFull, fitView, lastFull, loadOptions, saveOptions, type Fit, type Options } from './options';
import { endOf, nomDe, ROMAN, tr, type Key } from './strings';
import { sketchId } from './sketches';
import { Accueil, type Acte } from './accueil';
import { Enseigne, flammeche } from './enseigne';
import { CartonDeFin } from './fin';
import { Entracte } from './passages';
import { Coups } from './coups';
import { Generique } from './generique';
import { ailleurs } from './ailleurs';
import { Relecture } from './relecture';
import { dessineAppel } from './appel';
import { dessineOnde } from './onde';
import { type Feuille, FeuillePleine } from './feuille';
import { RegistrePlein, type Registre, type ScenarioRegistre } from './registre';
import { ACCUEIL, DOS } from '../levels/accueil.room';
export { SKETCH_IDS } from './sketches';
export type { Fit, Options };

/** Action montrée au joueur ; 'move' et 'aim' dessinent l'ensemble de touches ou le stick. */
/** 'notch' : une touche déjà connue, qui s'apprend une seconde fois : celle qui tourne, devant une lampe à pied */
export type HintId = Action | 'move' | 'aim' | 'notch';
/** `chapter` : rang dans la liste donnée à openTitle */
export type TitleChoice = 'continue' | 'new' | 'quit' | { chapter: number; /** là où on l'avait laissé, et non son début */ enRoute?: boolean };
export type OverlayChoice = 'resume' | 'title' | 'next';
/** Ce que l'interface lit du monde : `World` convient tel quel. `hand` : objet sorti du sac et son orientation, par emplacement. */
export interface HudWorld { player: { pos: Vec2; z: number; bag: (ItemId | null)[]; slot: number; frozen?: boolean; /** ses outils, pour la barre rapide (src/ui/rapide.ts) et le sac */ hasLantern?: boolean; hasBell?: boolean; hasHelmet?: boolean; helmet?: boolean; visible?: boolean }; hand?: { out: boolean; pose?: { yaw: number; flip: Flip }[]; ghost?: Vec3 | null }; /** le sac s'efface devant elle, comme devant lui */ lantern?: { pos: Vec3; carried: boolean; lit?: boolean }; /** combien de fois il a failli partir sans elle */ rappel?: number; lamps?: readonly { pos: Vec3; carried: boolean }[]; /** écran pris, ou qui se ferme : aucune touche par-dessus */ inSnuff?: boolean; post?: { fade: number }; /** croquis du carnet, dans l'ordre */ journal?: readonly string[]; inEcho?: boolean; /** dans les derniers lieux, le livre qui attend ne dépasse plus du bord */ level?: { id: string }; /** où s'ouvre le sac dans ce lieu : voir RoomDef.sac */ room?: { sac?: number }; /** `fond_livre` : le lieu demande au livre de s'ouvrir seul (src/ui/relecture.ts) ; l'interface y répond */ flags?: Record<string, number> }

export interface UI {
  readonly options: Options;
  /** appelé dès qu'on l'affecte, puis à chaque réglage */
  onOptions: ((o: Options) => void) | null;
  readonly screen: 'title' | 'pause' | 'journal' | 'end' | 'credits' | null;
  /** en jeu, tout écran ouvert fige le monde */
  readonly blocking: boolean;
  openTitle(o: { canContinue: boolean; /** un par épisode écrit : déjà atteint ? */ chapters?: readonly boolean[]; /** un par épisode : laissé en route ? */ enRoute?: readonly boolean[] }): void;
  /** décors dont l'accueil aura besoin : à charger avant openTitle */
  titleArt(): RoomArt[];
  /** tout ce que l'accueil montrera : à dessiner une fois sous le noir du lancement (Renderer.roder), après titleArt() */
  titleTrial(chapters: number): Scene[];
  updateTitle(dt: number): TitleChoice | null;
  /** ce que le moteur doit peindre derrière l'accueil ; null quand un menu couvre tout */
  titleScene(): Scene | null;
  drawTitle(): void;
  openPause(): void;
  /** le sac et le carnet (src/ui/deuxpages.ts) : sur le carnet si une page neuve y attend, sinon sur la dernière page regardée, ou sur `page` */
  openJournal(sketches: readonly string[], page?: 'sac' | 'carnet'): void;
  /** le joueur vient de changer l'outil d'une touche rapide : à garder avec la partie */
  onOutils: (() => void) | null;
  /** `episode` : 1, 2… celui qui finit (0 : nouvelle partie, l'écran est déjà noir) ; `next` : la suite existe, son passage se joue (src/ui/passages) */
  endCard(o?: { episode?: number; next?: boolean; soleil?: Vec2; /** on vient du titre, l'écran est déjà noir */ couvert?: boolean }): void;
  /** Le registre (src/ui/registre.ts). N'ouvre rien : l'image se prépare pendant qu'on joue, `joue('ouvre')` la montre. Le monde continue dessous ; la pause se pose dessus et arrête tout. */
  openRegistre(s?: ScenarioRegistre): Registre;
  /** La feuille et le livre (src/ui/feuille.ts), à la même place et de la même manière que le registre. */
  openFeuille(): Feuille;
  /** l'interface cache tout le jeu : inutile de le peindre */
  readonly couvre: boolean; /** le passage entre deux chapitres, tant qu'il se joue */ readonly entracte: Entracte | null;
  /** `traces` : celles du monde (src/world/traces.ts). La planche se prépare pendant que l'écran est noir. */
  openCredits(traces: Readonly<Record<string, number[]>>): void;
  update(dt: number): OverlayChoice | null;
  drawHud(world: HudWorld | null, cam?: Vec2): void;
  showBag(full?: boolean): void;
  /** ces objets ont quitté le sac pour toujours : ils y tombent en cendre */
  shed(gone: readonly Shed[]): void;
  /** Échap a fait sortir du plein écran sans passer par le jeu : rendre vrai si le jeu s'en sert, sinon c'est la pause */
  onEscape: (() => boolean) | null;
  showHint(id: HintId, at?: Vec3): void;
  hideHint(id: HintId): void;
  /** gestes appris ; l'interface les garde seule, on ne les change que pour les essais */
  hints: string[];
  /** changement de lieu : range le sac et les touches sans les faire surgir */
  settle(): void;
  fit(winW: number, winH: number, dpr: number): Fit;
  /** px CSS relatifs au canvas -> px internes 480x270 */
  toView(cssX: number, cssY: number): Vec2;
}
export interface UIDeps { canvas: HTMLCanvasElement; input: GameInput; audio: AudioEngine; chars?: Record<CharId, CharSet> }

const MEMORY = 'echoes.interface';
/** '1' : le générique s'est ouvert. '2' : l'accueil en a tenu compte (src/ui/coups.ts). */
const FINI = 'echoes.fini';
/** Accueil : le titre et le menu à gauche, dans l'ombre du mur ; la scène vit à droite */
const TITRE = { x: 30, y: 44 }, MENU = { x: 47, y: 160, pitch: 17 };
/** noir du jeu, le même que ses fondus */
const NOIR = hex('05040b');

export function createUI({ canvas, input, audio, chars }: UIDeps): UI {
  let again = lastFull() && canFull();
  const options = loadOptions(), buf = new Buf(), ctx = canvas.getContext('2d')!;
  const image = new ImageData(new Uint8ClampedArray(buf.px.buffer as ArrayBuffer), VIEW_W, VIEW_H);
  let onOptions: ((o: Options) => void) | null = null, screen: UI['screen'] = null, stale = true, zoom = 1, small: HTMLCanvasElement | null = null;
  canvas.width = VIEW_W; canvas.height = VIEW_H; canvas.style.imageRendering = 'pixelated';

  // ───── mémoire et réglages ─────
  const hud = new Hud(input, options, all => all.some(s => { const id = sketchId(s); return !!id && !journal.known.has(id); }));
  const remember = () => { try { localStorage.setItem(MEMORY, JSON.stringify({ keys: 3, hints: [...hud.learned], seen: [...journal.known] })); } catch { /* navigation privée */ } };
  const journal = new Journal(input, audio, remember), besace = new Besace(input, audio, options, () => { ui.onOutils?.(); }), deux = new DeuxPages(input, audio, options, journal, besace); let known = 0;
  try { const m = JSON.parse(localStorage.getItem(MEMORY) ?? '{}') as { keys?: number; hints?: HintId[]; seen?: string[] };
    // ces gestes ont changé de touche : on les remontre une fois à qui les avait appris avant
    m.hints?.forEach(h => { if (m.keys === 3 || !(m.keys === 2 ? ['bell', 'helmet', 'journal'] : ['use', 'veil', 'rotR', 'bell', 'helmet', 'journal']).includes(h)) hud.learned.add(h); }); m.seen?.forEach(x => journal.known.add(x)); known = hud.learned.size; } catch { /* abîmée : on réapprend */ }
  const apply = () => { audio.volumes({ master: options.master, music: options.music, sfx: options.sfx }); input.rumbleOn = options.rumble; input.latch = options.latch; };
  const relecture = new Relecture(audio, { appeler: () => { hud.livre.appeler(); }, rendre: () => { hud.livre.rendre(); for (const s of drawn) journal.known.add(sketchId(s) ?? s); } }, ailleurs);
  const changed = () => {
    apply(); saveOptions(options);
    const full = !!document.fullscreenElement;
    if (options.fullscreen !== full) {
      if (options.fullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        // en plein écran, on peut enfin garder pour le jeu les touches que le navigateur se réserve
        void (navigator as { keyboard?: { lock?: (k: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape', 'KeyW', 'KeyT', 'KeyN', 'KeyR', 'KeyQ'])?.catch(() => { /* refusé */ });
      }, () => { options.fullscreen = false; saveOptions(options); }); else void document.exitFullscreen().catch(() => { /* déjà sorti */ });
    }
    onOptions?.(options);
  };
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement, left = !on && options.fullscreen; options.fullscreen = on; saveOptions(options); onOptions?.(options);
    // Échap a fait sortir du plein écran sans prévenir le jeu : le joueur voulait la pause, il l'a
    if (left && screen === null) { if (!ui.onEscape?.()) ui.openPause(); input.clear(); }
  });
  // il jouait en plein écran la dernière fois : son premier geste l'y ramène
  const back = () => { for (const g of ['pointerdown', 'keydown']) window.removeEventListener(g, back); if (again) { options.fullscreen = true; changed(); } again = false; };
  if (again) for (const g of ['pointerdown', 'keydown']) window.addEventListener(g, back);
  // le navigateur n'autorise le son qu'après un geste : on insiste jusqu'à ce qu'il accepte
  // à la manette, aucun évènement du navigateur : c'est à nous de le demander. Et l'écran titre attend ce premier geste, pour que la musique soit là dès le menu.
  // Dans le programme Windows, le son est permis d'avance : rien n'attend.
  let begun = 'bureau' in window, awake = false;
  const gestures = ['pointerdown', 'pointerup', 'keydown'] as const, ouvrir = () => audio.unlock().then(() => { begun = awake = true; gestures.forEach(g => window.removeEventListener(g, wake)); }, () => { /* au prochain geste */ });
  // Échap ne vaut pas un geste pour le navigateur : le son resterait fermé, on attend le suivant
  const wake = (e?: Event) => { if (awake || (e && navigator.userActivation?.hasBeenActive === false)) return; const attendait = !begun; begun = true; void ouvrir().then(() => { if (attendait) audio.sfx('ui_ok'); }); };
  const padWake = () => { if (!awake && input.device === 'pad' && ACTIONS.some(a => input.pressed(a))) wake(); };
  gestures.forEach(g => window.addEventListener(g, wake)); void ouvrir();
  /** n'importe quelle touche, même une qui ne sert à rien dans le jeu */
  let touche = false; for (const g of gestures) window.addEventListener(g, () => { touche = true; });
  apply();
  const menus = new Menus(input, audio, options, changed), T = (k: Key) => tr(options.lang, k);

  /** jusqu'où l'on est allé ; gardé aussi ici, pour qui joue en navigation privée */
  let fini = ''; try { fini = localStorage.getItem(FINI) ?? ''; } catch { /* navigation privée */ }
  const finir = (v: '1' | '2') => { if (fini >= v) return; fini = v; try { localStorage.setItem(FINI, v); } catch { /* navigation privée */ } };
  const coups = new Coups(audio, input, () => { finir('2'); }); let generique: Generique | null = null, /** son morceau est parti */ sonne = false, registre: RegistrePlein | FeuillePleine | null = null;
  /** le curseur aussi disparaît, et revient tel qu'il était */
  let souris = ''; const cache = (on: boolean) => { const c = canvas.style; if (on && c.cursor !== 'none') { souris = c.cursor; c.cursor = 'none'; } else if (!on && c.cursor === 'none') c.cursor = souris; };

  const flush = () => {
    stale = false;
    if (zoom === 1) { ctx.putImageData(image, 0, 0); return; }
    small ??= Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H }); small.getContext('2d')!.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  };

  // ───── écran titre ─────
  const accueil = new Accueil(chars ?? null), enseigne = new Enseigne();
  let scene: Accueil | null = null, items: Key[] = [], sel = 0, leaving: TitleChoice | null = null, dark = 0, struck = false;
  /** l'arrivée ne se joue en entier qu'au lancement ; rien ne la coupe */
  let premiere = true;
  /** le navigateur garde le son fermé jusqu'à un geste : l'arrivée l'attend, dans le noir, au lieu de se jouer muette ; `attente` : depuis quand */
  let waiting = true, attente = 0;
  /** la ligne sous la souris s'allume sans attendre qu'elle bouge : à l'instant où les lignes se montrent, et si c'est elle qui sert */
  let neuf = true, aSouris = true;
  /** la braise qui marque la ligne choisie : elle glisse d'une ligne à l'autre */
  const braise = { x: MENU.x, y: MENU.y, k: 0 };
  // six lignes : on serre un peu
  const rowY = (i: number) => items.length > 5 ? MENU.y - 8 + i * (MENU.pitch - 1) : MENU.y + i * MENU.pitch;
  /** Chapitres : leur liste, à la place du menu ; la braise se pose sur celui qu'on désigne. `k` 0..1 : le menu lui cède la place. */
  let chapters: readonly boolean[] = [], enRoute: readonly boolean[] = [], asked: TitleChoice = 'new';
  const liste = { on: false, k: 0, n: 0, back: false };
  const RANG = { y: 149, pas: 13, nom: MENU.x + 24 }, rangY = (i: number) => RANG.y + i * RANG.pas, retourY = () => rangY(chapters.length) + 4;
  const ask = (q: Key, c: TitleChoice) => { audio.sfx('ui_ok'); asked = c; menus.ask(q); };
  const leave = (c: TitleChoice) => { leaving = c; dark = 0; accueil.partir(accueil.dos ? 'nuit' : typeof c === 'string' ? c : 'continue'); if (c !== 'quit') audio.sfx('title_hit'); audio.music('silence', c === 'quit' ? .3 : 1.2); };

  // ───── carton de fin ─────
  let entracte: Entracte | null = null, end: { scene: CartonDeFin; t: number; episode: number; next: boolean; /** le geste est fait : vers où, et part de noir 0..1 */ vers: 'next' | 'title' | null; noir: number } | null = null, final: CartonDeFin | null = null;

  /** ce que le joueur a déjà dans le carnet, pour l'ouvrir depuis la pause */
  let drawn: readonly string[] = [], /** le monde tel qu'on l'a dessiné la dernière fois : le sac y lit ce qu'on porte */ monde: HudWorld | null = null;

  const ui: UI = {
    options, onEscape: null, onOutils: null,
    get onOptions() { return onOptions; }, set onOptions(f) { onOptions = f; f?.(options); },
    get screen() { return screen; }, get blocking() { return screen !== null; }, get couvre() { return screen === 'credits' || !!registre?.plein || !!entracte?.plein; }, get entracte() { return entracte; },

    openTitle({ canContinue, chapters: list = [], enRoute: laisses = [] }) {
      registre = null; chapters = list; enRoute = laisses; Object.assign(liste, { on: false, k: 0, n: Math.max(0, list.lastIndexOf(true)), back: false }); accueil.chapitres = list.length; accueil.ouverts = list.filter(Boolean).length;
      accueil.dos = fini === '2'; coups.rendre(); coups.reset(); cache(false); scene = accueil; scene.reset(!premiere); items = [...(canContinue ? ['continue' as const] : []), 'new', ...(list.length > 1 ? ['chapters' as const] : []), 'options', 'credits', 'quit']; sel = fini === '1' ? items.length - 1 : 0; leaving = null; dark = 0; struck = false; waiting = premiere && !begun; attente = 0; premiere = false; neuf = true; end = null; screen = 'title';
      menus.close(); menus.warm(); hud.forget(); stale = true; braise.x = MENU.x; braise.y = rowY(sel); braise.k = 0; audio.music('menu', 1.5); audio.tension(0); audio.echo(0);
    },
    titleArt: () => fini === '1' ? [DOS.art, ACCUEIL.art] : [fini === '2' ? DOS.art : ACCUEIL.art],
    titleTrial: n => { accueil.dos = fini === '2'; accueil.chapitres = n; return accueil.repetition(); },
    updateTitle(dt) {
      if (!scene) return null; const s = scene, p = input.pointer; stale = true; padWake(); s.reduceFlash = options.reduceFlash;
      // la pause d'où l'on vient finit de s'effacer pendant l'arrivée ; sinon elle restait peinte par-dessus tant que rien n'était allumé
      if (!menus.open && menus.visible && !struck) menus.update(dt);
      if (waiting) { attente += dt; if (begun) { waiting = false; input.clear(); } return null; }
      const any = p.moved || p.click || input.device === 'pad' && Math.hypot(input.move.x, input.move.y) > .3 || (['confirm', 'cancel', 'up', 'down', 'pause', 'left', 'right'] as const).some(a => input.pressed(a));
      s.update(dt, p.moved && !menus.open && !leaving ? p : null, any);
      if (coups.t >= 0) { const rouvrir = coups.update(dt, touche || ACTIONS.some(a => input.pressed(a))); touche = false; if (rouvrir) { ui.openTitle({ canContinue: items.includes('continue'), chapters, enRoute }); input.clear(); } return null; }

      if (leaving) {
        const was = dark; menus.update(dt); dark += dt / 1.7;
        if (leaving === 'quit' && !s.dos && was < .5 / 1.7 && dark >= .5 / 1.7) { audio.sfx('watcher_slam', { gain: 1.1 }); audio.sfx('lantern_snuff'); input.rumble(1, 1, 420); }
        if (s.rebond) audio.sfx('item_put', { of: 'balle', on: 'stone', gain: s.rebond, rate: 1.5 });
        if (dark < 1.02) return null;
        const c = leaving; if (c === 'quit') { if (dark < 9) { dark = 9; window.close(); return 'quit'; } if ((any && !p.moved) || dark > 10.2) ui.openTitle({ canContinue: items.includes('continue'), chapters, enRoute }); return null; } // l'onglet est resté ouvert : un geste, ou deux secondes de noir, et tout se rallume
        if (c === 'new') { hud.learned.clear(); journal.known.clear(); known = 0; remember(); }
        leaving = null; screen = null; scene = null; input.clear(); journal.warm(); besace.warm(); return c;
      }
      // l'arrivée se regarde. En bas, plus rien ne bouge : il faut sonner, et rien d'autre ne répond. Sa cloche, puis la flamme, puis le menu. De retour du jeu, il sort sa lanterne tout seul
      if (!struck) {
        if (s.attend && input.pressed('bell')) s.sonner(); if (s.coup) { audio.sfx('bell'); input.rumble(0, .35, 160); }
        if (s.dos && s.arrive) { s.allumer(); audio.sfx('title_hit', { gain: .5 }); } if (!s.eclaire) return null;
        struck = true; if (s.retour && !s.dos) audio.sfx('lantern_light', { gain: 1.2 });
      }

      braise.k = Math.min(1, braise.k + dt / .5);
      liste.k = clamp(liste.k + (liste.on ? dt : -dt) / .24);
      if (p.moved || p.click || p.back) aSouris = true; else if (ACTIONS.some(a => input.pressed(a))) aSouris = false;
      if (menus.open) { const r = menus.update(dt); if (r === 'yes' || r === 'debut') { menus.close(); leave(asked); } else if (r === 'ici' && typeof asked === 'object') { menus.close(); leave({ ...asked, enRoute: true }); } else if (r === 'no') menus.close(); }
      else if (liste.on) { menus.update(dt); choisir(p); }
      else {
        menus.update(dt); const n = items.length, step = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0); let hit = -1;
        if (p.moved || p.click || (neuf && aSouris)) items.forEach((it, i) => { if (p.x >= MENU.x - 16 && p.x < MENU.x + Math.max(96, textWidth(TEXT, T(it)) + 10) && p.y >= rowY(i) - 4 && p.y < rowY(i + 1) - 4) hit = i; });
        if (step) { sel = (sel + step + n) % n; audio.sfx('ui_move'); } else if (hit >= 0 && hit !== sel) { sel = hit; audio.sfx('ui_move', { gain: .6 }); }
        // une ligne encore invisible ne répond pas ; et Espace, qui vient de sonner, valide aussi : un second appui trop vif ne doit rien choisir
        neuf = false; const ok = (input.pressed('confirm') && braise.k >= 1) || (p.click && hit === sel && braise.k > .12 + .12 * sel); if (fini === '1') { if (coups.veille(dt, any, ok)) { s.partir('nuit'); cache(true); } }
        else if (ok) {
          const k = items[sel]!; if (k === 'options' || k === 'credits') { audio.sfx('ui_ok'); menus.push(k); } else if (k === 'chapters') { audio.sfx('ui_ok'); liste.on = true; liste.back = false; } else if (k === 'new' && items.includes('continue')) ask('overwrite', 'new'); else leave(k as TitleChoice);
        }
      }
      if (menus.open || liste.on) neuf = true; s.montrer(items[sel] as Acte); s.choix = liste.on && !liste.back ? liste.n : null;
      const bx = MENU.x, by = !liste.on ? rowY(sel) : liste.back ? retourY() : rangY(liste.n), q = Math.min(1, dt * 16); braise.x += (bx - braise.x) * q; braise.y += (by - braise.y) * q; return null;
    },
    titleScene() { return scene && !waiting && !coups.noir && !(menus.open && menus.full) ? scene.scene() : null; },
    drawTitle() {
      const s = scene; if (!s || !stale) return; if (coups.noir) { buf.clear(NOIR); flush(); return; } if (menus.open && menus.full) { menus.draw(buf, true); flush(); return; }
      buf.clear(); if (s.onde) dessineOnde(buf, s.onde.lieu, s.onde.r, s.onde.portee, options.reduceFlash ? .55 : 1); const f = s.flamme, out = coups.t >= 0 ? clamp(1 - coups.t / 1.2) : leaving ? clamp(1 - dark * (leaving === 'quit' ? 3.6 : 1.9)) : 1;
      enseigne.draw(buf, TITRE.x, TITRE.y + Math.round((1 - smooth(.35, 1, s.intro)) * 14), s.time, smooth(.45, .95, s.intro) * out, f, s.choc);
      const line = (font: typeof TEXT, text: string, x: number, y: number, col: number, k: number) => { if (k <= 0) return; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) drawText(buf, font, text, x + dx, y + dy, INK, { k: k * .8 }); drawText(buf, font, text, x, y, col, { k }); };
      // avant le premier geste : du noir, une braise qui vit, et de quoi savoir que rien n'a commencé. Le geste fait, elles s'effacent dans le ciel qui s'ouvre
      const seuil = waiting ? smooth(.25, .9, attente) : attente > 0 ? smooth(.45, 0, s.time) : 0; if (seuil > 0) { if (waiting) buf.clear(NOIR); flammeche(buf, 240, 139, attente + s.time, seuil); drawText(buf, TEXT, T('begin'), 240, 158, IVORY, { align: 'center', k: seuil * (.8 + .2 * Math.cos((attente + s.time) * 2.4)) }); if (waiting) { flush(); return; } }
      dessineAppel(buf, MENU.x, MENU.y, s.appel * out, input, options, { vif: .82 + .18 * Math.cos(s.time * 2.4) });
      if (struck) {
        const L = liste, cede = 1 - smooth(0, .6, L.k), vient = smooth(.4, 1, L.k) * out;
        items.forEach((it, i) => { const hot = i === sel, a = smooth(.12 * i, .5 + .12 * i, braise.k) * out * cede; line(TEXT, T(it), MENU.x + (hot ? 3 : 0) - Math.round((1 - a) * 8), rowY(i), hot ? IVORY : hex('a08c98'), a); });
        if (vient > 0) {
          // un chapitre jamais atteint tait son nom : on ne voit que son numéro, et on peut quand même l'ouvrir
          line(TEXT, T('back'), MENU.x + (L.back ? 3 : 0), retourY(), L.back ? IVORY : hex('a08c98'), vient);
          chapters.forEach((su, i) => { const hot = i === L.n && !L.back, x = hot ? 3 : 0, c = su ? hot ? IVORY : hex('b89a90') : hex(hot ? '947a90' : '62506a'); line(TEXT, ROMAN[i]!, MENU.x + x, rangY(i), c, vient); if (su) line(TEXT, nomDe(options.lang, i), RANG.nom + x, rangY(i), c, vient); });
        }
        flammeche(buf, Math.round(braise.x) - 9, Math.round(braise.y) + 9, s.time, braise.k * out);
      }
      if (menus.visible) menus.draw(buf, true);
      flush();
    },

    openPause() { if (screen) return; screen = 'pause'; menus.push('pause'); audio.sfx('ui_ok', { rate: .8 }); },
    openRegistre(s = {}) { const r = new RegistrePlein(audio, input, s, () => journal.premiere(drawn)); registre = r; return r; }, openFeuille() { const f = new FeuillePleine(audio, () => journal.premiere(drawn)); registre = f; return f; },
    openJournal(sketches, page) { if (screen || registre?.visible || relecture.visible) return; screen = 'journal'; input.unlatch(); hud.livre.opened(); hud.learned.add('journal'); deux.show(sketches, page); },
    endCard({ episode = 1, next = false, soleil, couvert = !episode } = {}) { if (next && chars && Entracte.existe(episode)) { hud.forget(); input.unlatch(); entracte = new Entracte(episode, { chars, input, audio, options, couvert }); screen = 'end'; return; } final ??= new CartonDeFin(); final.reset(soleil); end = { scene: final, t: 0, episode, next, vers: null, noir: 0 }; screen = 'end'; },

    openCredits(traces) { finir('1'); menus.close(); generique = new Generique({ ...traces }, T, ailleurs); screen = 'credits'; input.unlatch(); cache(true); sonne = false; audio.musicReady?.('generique'); },

    update(dt) {
      stale = true; padWake();
      if (screen === 'credits' && generique) {
        if (!sonne && generique.musique) { sonne = true; audio.music('generique', 0); } generique.update(dt, sonne ? audio.musicTime?.() ?? null : null); if (!generique.fini) return null;
        audio.music('silence', 1); generique = null; screen = null; buf.clear(NOIR); flush(); input.clear(); return 'title';
      }
      if (screen === 'pause') {
        const r = menus.update(dt); if (r === 'resume' || r === 'title') { menus.close(); screen = null; input.clear(); return r; }
        if (r === 'journal') { menus.close(); screen = null; input.clear(); ui.openJournal(drawn); }
      } else menus.update(dt);
      const shut = deux.update(dt, monde); if (screen === 'journal' && shut) { deux.close(); screen = null; input.clear(); return 'resume'; }
      if (entracte) { if (!entracte.update(dt)) return null; entracte.draw(buf); flush(); entracte = null; screen = null; input.clear(); return 'next'; } // sa dernière image reste pendant que le chapitre se charge
      if (screen === 'end' && end) {
        end.t += dt; end.scene.reduceFlash = options.reduceFlash; end.scene.update(dt); const t = end.t; if (t > 4.2 && t - dt <= 4.2) audio.sfx('title_hit', { gain: .6 });
        if (end.vers) {
          // un court noir ; il reste sur l'écran pendant que la suite se charge
          end.noir += dt / .7; if (end.noir < 1) return null; const vers = end.vers; screen = null; end = null; buf.clear(NOIR); flush(); input.clear(); return vers;
        }
        // entre deux épisodes, seule la cloche ouvre la suite, et rien ne part tout seul ; on ne repasse jamais par l'accueil
        const geste = end.next ? input.pressed('bell') : (['confirm', 'cancel', 'pause', 'use'] as const).some(a => input.pressed(a)) || input.pointer.click;
        if (t > (end.next ? 5.4 : 6) && geste) { audio.sfx(end.next ? 'bell' : 'ui_ok'); end.vers = end.next ? 'next' : 'title'; }
      }
      if (!screen) { registre?.update(dt); relecture.update(dt); } if (!screen && !registre?.visible) { hud.update(dt); if (hud.learned.size !== known) { known = hud.learned.size; remember(); } }
      return null;
    },

    drawHud(world, cam = { x: 0, y: 0 }) {
      if (world) monde = world; if (world?.journal) drawn = world.journal; if (world?.flags) { const v = world.flags.fond_livre ?? 0, r = relecture.suivre(v, drawn); if (r !== v) world.flags.fond_livre = r; }
      if (screen && !stale) return; // écran fixe ou navigateur plus rapide que le pas du jeu : l'image est déjà là
      if (generique) { generique.draw(); buf.px.set(generique.buf.px); flush(); return; }
      if (entracte) { entracte.draw(buf); flush(); return; }
      buf.clear();
      if (end) drawEnd(end); else if (deux.visible) deux.draw(buf, monde, options.reduceFlash); else if (registre?.visible) { registre.draw(buf); if (menus.visible) menus.draw(buf, false); } else if (relecture.visible) { relecture.draw(buf, options.reduceFlash); hud.livre.draw(buf); if (menus.visible) menus.draw(buf, false); } else { hud.draw(buf, world, cam, menus.visible); if (menus.visible) menus.draw(buf, false); }
      flush();
    },
    showBag: full => hud.showBag(full), shed: gone => hud.shed(gone), showHint: (id, at) => hud.show(id, at ?? null), hideHint: id => hud.hide(id), get hints() { return [...hud.learned]; }, set hints(done) { hud.learned.clear(); for (const h of done) hud.learned.add(h); }, settle: () => { if (screen === 'title') { screen = null; scene = null; } /* un lieu ouvert sans passer par le menu (essais) : le titre resté ouvert gèlerait le registre et la feuille, et le héros avec eux */ hud.forget(); relecture.oublier(); if (registre?.visible) registre = null; /* celui du lieu qu'on quitte ; le nouveau n'a encore rien montré */ },

    fit(winW, winH, dpr) {
      const r = fitView(winW, winH, dpr || 1, options.scale), whole = Number.isInteger(r.scale), z = whole ? 1 : Math.ceil(r.scale);
      // facteur entier : le navigateur agrandit net. Sinon on agrandit net au-dessus, et il réduit en douceur.
      if (z !== zoom || canvas.width !== VIEW_W * z) { zoom = z; canvas.width = VIEW_W * z; canvas.height = VIEW_H * z; stale = true; }
      Object.assign(canvas.style, { imageRendering: whole ? 'pixelated' : 'auto', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); return r;
    },
    toView(x, y) { const r = canvas.getBoundingClientRect(); return { x: x * VIEW_W / (r.width || VIEW_W), y: y * VIEW_H / (r.height || VIEW_H) }; },
  };

  /** Dans la liste des chapitres : haut et bas (ou gauche et droite) d'un chapitre à l'autre, Retour au bout, Échap referme. */
  function choisir(p: GameInput['pointer']) {
    const L = liste, was = L.back ? -1 : L.n, N = chapters.length + 1, side = (input.pressed('right') || input.pressed('down') ? 1 : 0) - (input.pressed('left') || input.pressed('up') ? 1 : 0); let hit = false;
    if (p.moved || p.click) { const i = Math.floor((p.y - RANG.y + 3) / RANG.pas); if (p.x >= MENU.x - 16 && p.x < MENU.x + 110) { if (i >= 0 && i < chapters.length) { L.n = i; L.back = false; hit = true; } else if (i >= 0 && p.y < retourY() + 14) L.back = hit = true; } }
    if (side) { const i = ((L.back ? N - 1 : L.n) + side + N) % N; L.back = i === N - 1; if (!L.back) L.n = i; }
    if ((L.back ? -1 : L.n) !== was) audio.sfx('ui_move', { gain: hit ? .6 : 1 });
    const ok = input.pressed('confirm') || (p.click && hit);
    if (input.pressed('cancel') || p.back || (ok && L.back)) { audio.sfx('ui_back'); L.on = false; }
    else if (ok) { const c = { chapter: L.n }; if (enRoute[L.n]) ask('midway', c); else if (!chapters[L.n]) ask('unseen', c); else leave(c); } // rien à demander d'autre : aucun chapitre n'en efface un autre
  }
  function drawEnd(e: NonNullable<typeof end>) {
    e.scene.draw(); const k = smooth(0, 2.2, e.t), a = smooth(2.6, 3.8, e.t), z = smooth(4.2, 5.4, e.t), px = e.scene.buf.px;
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const i = y * VIEW_W + x; if (k > bayer(x, y) * .98) buf.px[i] = px[i]!; }
    drawText(buf, TEXT, endOf(options.lang, e.episode), 240, 199, hex('e6d6b8'), { align: 'center', k: a, shadow: hex('0d0b1e') }); drawText(buf, DISPLAY, e.next ? ROMAN[e.episode]! : T('soon'), 240, 216, hex('ffe0a0'), { align: 'center', k: easeOut(z), shadow: hex('0d0b1e') });
    const pret = e.next ? 5.4 : 6; if (e.t > pret) { const code = e.next ? codeFor('bell', input) ?? 'Space' : input.device === 'pad' ? 'Pad0' : 'Enter', kind = options.pad === 'auto' ? input.padKind : options.pad, w = iconWidth(code, input, kind), l = T(e.next ? 'next' : 'toTitle'), W = w + 6 + textWidth(TEXT, l), q = smooth(pret, pret + .6, e.t); if (q >= 1) drawIcon(buf, code, 240 - (W >> 1), 246, input, { down: e.t % 1.6 > 1.2 }, kind); drawText(buf, TEXT, l, 240 - (W >> 1) + w + 6, 249, hex('b0a0a4'), { shadow: hex('0d0b1e'), k: q }); }
    if (e.noir > 0) buf.veil(NOIR, smooth(0, 1, e.noir));
  }
  return ui;
}
