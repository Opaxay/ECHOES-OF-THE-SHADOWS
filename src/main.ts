/** ASSEMBLAGE : chargement, titre, jeu, pause, erreurs. Tout le jeu vit dans World ; ici on ne fait que brancher. */
import { DT, type AudioEngine, type ItemId, type SaveData, type Scene, type Vec2 } from './core/types';
import type { Level, LevelId } from './levels/api';
import { CACHES } from './levels/episodes';
import { EPISODES, episodeOf, LEVELS, loadLevel, neuf, opened, type Episode } from './levels/registry';
import { lateChars, loadChars } from './art/chars';
import { MODELS } from './art/models/index';
import { createInput } from './input/input';
import { createRenderer, devancer } from './render/index';
import { createUI, type UI } from './ui/index';
import { brightGain } from './ui/options';
import { createWorld, type GameWorld, type Progress } from './world/index';
import { quietAudio } from './world/quiet';
import { prepareShapes } from './world/shadowmask';
import { Robot } from './world/robot';
import { completer } from './levels/livre.depart';
import { ouverture } from './levels/ouverture';
import { chapitre, clearGame, garder, loadGame, reach, reached, saveGame } from './world/save';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game'), overlay = $<HTMLCanvasElement>('ui'), ember = $('ember'), fr = /^fr/i.test(navigator.language), params = new URLSearchParams(location.search);

/** Panne : on le dit simplement, la partie est déjà enregistrée au dernier point de passage. */
let broken = false;
function fail(e: unknown, fatal = true) {
  console.error(e); if (!fatal || broken) return; broken = true;
  $('oops-text').textContent = fr ? "La flamme s'est éteinte. Ta partie est gardée au dernier point de passage." : 'The flame went out. Your game is kept at the last checkpoint.';
  $('oops-go').textContent = fr ? 'Rallumer' : 'Light it again'; $('oops-go').onclick = () => location.reload(); $('oops-why').textContent = e instanceof Error ? `${e.message}` : String(e); $('oops').classList.add('on'); ember.remove(); $('oops-go').focus();
}
addEventListener('error', e => fail(e.error ?? e.message)); addEventListener('unhandledrejection', e => fail(e.reason));

type Phase = 'boot' | 'title' | 'load' | 'play';
const blank = (): Progress => ({ bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 });
class Game {
  phase: Phase = 'boot'; manual = false; ready = false;
  readonly input = createInput(); readonly renderer = createRenderer(); audio!: AudioEngine; ui!: UI; world!: GameWorld;
  private acc = 0; private last = 0; private idle = 0; private dark = false;
  /** épisode qui suit le carton de fin */
  private next: Episode | null = null; /** ce qu'il emporte s'il commence une partie, au lieu de la progression en cours */ private neuf: Progress | null = null;
  /** départ d'un chapitre ouvert depuis le titre : l'enregistrer effacerait la partie en cours pour rien */
  private visit: Episode | null = null;

  async boot() {
    const [audio, chars] = await Promise.all([loadAudio(), loadChars()]); this.audio = audio; void lateChars(); // elles arrivent derrière le titre
    await this.renderer.init(canvas); this.renderer.registerModels(Object.values(MODELS)); prepareShapes();
    this.ui = createUI({ canvas: overlay, input: this.input, audio, chars }); this.input.attach(overlay, this.ui.toView);
    this.world = createWorld({ audio, input: this.input, models: MODELS, chars,
      onGoto: (l, c) => { void this.open(l, c); }, onPrepare: (l, c) => { this.prepare(l, c); }, ready: l => this.take(l), neuf, onSave: d => { this.save(d); }, onHint: (id, at) => { if (!this.ui.blocking) this.ui.showHint(id, at); }, onHintEnd: id => { this.ui.hideHint(id); }, onDid: id => { this.ui.hints = [...this.ui.hints, id]; }, onEnd: (next, soleil) => { this.end(next, soleil); }, onFull: () => { this.ui.showBag(true); }, onSac: () => { this.ui.showBag(); }, onShed: gone => { this.ui.shed(gone); }, onRegistre: s => this.ui.openRegistre(s), onFeuille: () => this.ui.openFeuille(), onCredits: t => { this.ui.openCredits(t); } });
    this.ui.onEscape = () => { if (this.phase !== 'play' || !this.world.inEcho) return false; this.world.leaveEcho(); return true; };
    // l'outil d'une touche rapide : gardé tout de suite, sans attendre le prochain point de passage
    this.ui.onOutils = () => { const d = loadGame(), { vu_outils: v } = this.world.flags; if (!d || !v || this.visit || params.has('level')) return; d.flags.vu_outils = v; saveGame(d); };
    this.ui.onOptions = () => { this.layout(); };
    addEventListener('resize', () => { this.layout(); });
    // lien direct vers un lieu, pour les essais : ?level=lavoir&at=start
    const direct = params.get('level'); if (direct) await this.open(direct, params.get('at') ?? 'start', { ...blank(), bag: (params.get('bag')?.split(',') ?? []) as ItemId[] }); else await this.title();
    ember.classList.add('gone'); setTimeout(() => ember.remove(), 600); this.ready = true; requestAnimationFrame(t => { this.last = t; this.frame(t); });
  }
  private layout() {
    const dpr = devicePixelRatio || 1, r = this.ui.fit(innerWidth, innerHeight, dpr);
    Object.assign(canvas.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); this.renderer.resize(r.w, r.h, dpr); const k = brightGain(this.ui.options.bright); canvas.style.filter = overlay.style.filter = Math.abs(k - 1) < .01 ? '' : `brightness(${k.toFixed(2)})`; pointerCursor(Math.max(1, Math.round(r.w / 480)));
  }

  // ───── parties ─────
  private async title() {
    this.phase = 'load'; this.world.quiet(); for (const a of this.ui.titleArt()) await this.renderer.loadRoom(a);
    // au lancement, encore sous la braise : ce que l'accueil dessinera se prépare, et sa musique arrive avant l'image ; si le navigateur garde le son fermé, inutile de l'attendre
    if (!this.ready) { await this.renderer.roder(this.ui.titleTrial(EPISODES.length)); if (this.audio.sonne || 'bureau' in window) await Promise.race([this.audio.musicReady?.('menu'), new Promise(r => { setTimeout(r, 2500); })]); }
    const d = loadGame(), ou = d ? episodeOf(d.level) : 0, far = Math.max(reached(), ou);
    if (d && !chapitre(ou, 'depart') && !chapitre(ou, 'ici') && d.checkpoint !== EPISODES[ou]!.checkpoint) garder(ou, 'ici', this.entier(d)); // une partie d'avant que chaque chapitre ait sa place
    this.ui.openTitle({ canContinue: d !== null, chapters: EPISODES.map((_, i) => i <= far), enRoute: EPISODES.map((_, i) => chapitre(i, 'ici') !== null) }); this.phase = 'title';
  }
  private async start(d: SaveData | null) {
    this.visit = null; if (d) { d = this.entier(d); await this.open(d.level, d.checkpoint, d); return; }
    clearGame(); await this.passer(0, blank());
  }
  /** Depuis le titre, déjà au noir : le passage qui mène au chapitre `n`, puis son premier lieu, avec ce qu'on y emporte. */
  private async passer(n: number, avec: Progress) { this.phase = 'load'; await lateChars(); this.next = EPISODES[n]!; this.neuf = avec; this.derriere(this.next); this.ui.endCard({ episode: n, next: true, couvert: true }); this.phase = 'play'; }
  /** Une partie commencée au milieu du jeu, du temps où un chapitre s'ouvrait sur un livre vide, retrouve les pages d'avant. */
  private entier(d: SaveData): SaveData { const n = episodeOf(d.level); return n && !chapitre(n, 'depart') ? { ...d, journal: completer(n, d.journal) } : d; }
  /** Un épisode choisi au titre : son passage et son début, avec le livre qu'on avait en y arrivant ; ou là où on l'avait laissé. « Continuer » n'y perd rien tant qu'il n'a pas passé un point de passage plus loin. */
  private async chapter(n: number, enRoute = false) {
    const o = ouverture(n, enRoute); this.visit = EPISODES[n]!; if (!o.reprise) { await this.passer(n, o.avec); return; }
    const d = this.entier(o.reprise); await this.open(d.level, d.checkpoint, d);
  }
  private save(d: SaveData) {
    if (params.has('level') || (this.visit?.level === d.level && this.visit.checkpoint === d.checkpoint)) return;
    this.visit = null; saveGame(d); const n = episodeOf(d.level), debut = EPISODES[n]!.level === d.level && EPISODES[n]!.checkpoint === d.checkpoint; reach(n);
    // mort dans la première salle : l'épisode est à refaire, il n'en reste rien en route
    if (debut) { const { salle, ...neuve } = d; garder(n, 'depart', neuve); if (salle?.morts) garder(n, 'ici', null); } else garder(n, 'ici', d);
  }
  /** Fin d'un épisode. Le début du suivant est enregistré tout de suite : fermer l'onglet devant le carton ne perd rien. */
  private end(next?: Episode, soleil?: Vec2) {
    this.next = next && opened(next.level) ? next : null; const n = this.next;
    garder(episodeOf(this.world.level.id), 'ici', null); // fini : le rouvrir, c'est le rejouer
    if (n) { this.save({ version: 1, ...n, ...this.world.progress() }); this.derriere(n); } this.world.quiet();
    this.ui.endCard({ episode: episodeOf(this.world.level.id) + 1, next: n !== null, soleil });
  }
  /** Le décor du chapitre se charge pendant son passage : le noir sera court. */
  private derriere(n: Episode) { loadLevel(n.level).then(l => this.renderer.loadRoom(l.room.art)).catch(() => { /* open() réessaiera, et le dira */ }); }
  /** Lieu chargé d'avance, où l'on passera sans noir. Un seul : la carte graphique garde deux salles, celle qu'on voit et celle-là. */
  private early: { id: LevelId; level: Level | null } | null = null; private loading: Promise<unknown> = Promise.resolve();
  private prepare(id: LevelId, checkpoint: string) {
    if (this.early?.id === id) return; const e: { id: LevelId; level: Level | null } = this.early = { id, level: null };
    this.loading = this.loading.then(async () => {
      if (this.early !== e) return; const l = await loadLevel(id); await this.renderer.loadRoom(l.room.art); await lateChars();
      await this.warm(id, checkpoint); await this.renderer.loadRoom(this.world.room.art); if (this.phase === 'play') this.draw(1); e.level = l; // celle qu'on voit redevient la courante : rien ne la jettera
    }).catch(() => { if (this.early === e) this.early = null; }); // le monde renoncera au passage net et le rechargera derrière un noir
  }
  /**
   * La première image d'un lieu coûte cher (sprites taillés, textures envoyées). On la dessine donc une fois d'avance, dans un monde à part, sans son ni sauvegarde ;
   * celle qu'on joue la recouvre avant que l'écran ne change.
   */
  private async warm(id: LevelId, checkpoint: string) {
    const l = await loadLevel(id), w = this.world; try {
      const g = createWorld({ audio: quietAudio(), input: createInput(), models: MODELS, chars: w.chars }); g.enter(l, checkpoint, w.progress()); g.step(); g.post.fade = 0; this.renderer.render(g.scene(1));
    } catch (e) { console.warn(e); } // tant pis : la première image sera seulement plus longue
  }
  private take(id: LevelId): Level | null { const l = this.early?.id === id ? this.early.level : null; if (l) { this.early = null; void this.renderer.loadRoom(l.room.art); } return l; }
  /** Charge un lieu pendant que l'écran est noir, puis y entre. Sans `keep`, la progression en cours continue. */
  async open(id: string, checkpoint: string, keep?: Progress) {
    this.phase = 'load'; this.early = null; const level = await loadLevel(id); await this.renderer.loadRoom(level.room.art); await lateChars();
    this.world.enter(level, checkpoint, keep ?? this.world.progress()); this.ui.settle(); this.input.clear(); this.phase = 'play'; this.acc = 0;
    // une fois installé, les images du lieu suivant arrivent en douce
    clearTimeout(this.suite); const n = LEVELS[LEVELS.indexOf(id as LevelId) + 1]; if (n && !CACHES.includes(n)) this.suite = window.setTimeout(() => { loadLevel(n).then(l => { devancer(l.room.art); }).catch(() => { /* open() réessaiera, et le dira */ }); }, 6000);
  }
  private suite = 0;

  // ───── temps ─────
  tick() {
    const { input, ui, world } = this; input.update();
    if (this.phase === 'title') { const c = ui.updateTitle(DT); if (c === 'new') void this.start(null); else if (c === 'continue') void this.start(loadGame()); else if (c === 'quit') window.close(); else if (c) void this.chapter(c.chapter, c.enRoute); return; }
    if (this.phase !== 'play') return;
    const c = ui.update(DT); if (c === 'title') { void this.title(); return; } if (c === 'next') { const k = this.neuf; this.neuf = null; void this.open(this.next!.level, this.next!.checkpoint, k ?? undefined); return; }
    // un lieu ouvert directement (essais) laisse le titre ouvert derrière lui : il ne fige rien
    if (ui.blocking && ui.screen !== 'title') { world.forget(); return; }
    // Échap fait d'abord sortir d'un souvenir, puis range l'objet en main ; la pause vient à l'appui suivant
    const handy = (world.inEcho || world.hand.item !== null) && input.pressed('cancel'), lost = input.takeBlur();
    if ((input.pressed('pause') && !handy) || (lost && !this.manual)) { ui.openPause(); return; }
    if (input.pressed('journal') && !world.player.frozen && !world.inSnuff) { world.level.onBook?.(world); ui.openJournal(world.journal); return; }
    const lieu = world.level; world.step(); const parti = world.inSnuff || world.jour.active; if ((parti && !this.dark) || (world.level !== lieu && world.revenu)) ui.settle(); this.dark = parti; // rien ne se lit par-dessus une extinction, ni quand il se défait ; et le sac d'avant la mort revient sans surgir
  }
  draw(alpha = 1) {
    const { ui, world } = this;
    if (this.phase === 'title') { const s = ui.titleScene(); if (s) this.renderer.render(s); ui.drawTitle(); return; }
    if (this.phase !== 'play') return; if (ui.screen === 'end' && ui.couvre) { ui.drawHud(null); return; } // un passage : le monde d'avant est parti, celui d'après n'est pas là
    const s = world.scene(alpha), o = ui.options; if (o.reduceShake) { s.post.shake = s.post.jolt = 0; calmer(s.post); } if (o.reduceFlash) { s.post.flash = 0; calmer(s.post); for (const b of s.belief) b.eclat = 0; s.lights = s.lights.map(l => ({ ...l, intensity: l.douce ?? l.intensity, flicker: l.flicker * .25 })); if (s.sonar) s.sonar.soft = true; }
    if (!ui.couvre) this.renderer.render(s); ui.drawHud(world, s.cam);
  }
  private frame = (t: number) => {
    if (broken) return; requestAnimationFrame(this.frame);
    const ms = t - this.last, dt = Math.min(.1, ms / 1000); this.last = t; if (this.manual) return;
    try {
      this.renderer.pace(this.phase === 'load' ? 0 : ms);
      this.acc += dt; let n = 0; while (this.acc >= DT - 1e-4 && n++ < 6) { this.tick(); this.acc -= DT; } if (n >= 6) this.acc = 0;
      this.audio.pause?.(this.phase === 'play' && (this.ui.screen === 'pause' || this.ui.screen === 'journal')); this.audio.update(dt); this.draw(Math.min(1, Math.max(0, this.acc / DT)));
      // la souris s'efface quand elle ne sert pas
      this.idle = this.input.pointer.moved || this.input.pointer.down ? 0 : this.idle + dt; overlay.classList.toggle('still', this.input.device === 'pad' || this.idle > 3);
    } catch (e) { fail(e); }
  };
}

/** « Réduire les flashs », « réduire les secousses » : le bord de l'image ne bat presque plus, et un silence qui brûle ne fait que chauffer. Le gris de la peur, lui, ne clignote pas : il reste. */
const calmer = (q: Scene['post']) => { q.battement = Math.min(q.battement ?? 0, .25); q.brule = Math.min(q.brule ?? 0, .35); };

/** Curseur : un losange de braise dessiné à la taille des pixels du jeu. */
function pointerCursor(k: number) {
  const art = ['...d...', '..dad..', '.da.ad.', 'da...ad', '.da.ad.', '..dad..', '...d...'], c = document.createElement('canvas'), s = Math.min(4, k); c.width = c.height = 7 * s; const g = c.getContext('2d')!;
  art.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; g.fillStyle = q === 'a' ? '#ffd08a' : '#0d0b1e'; g.fillRect(x * s, y * s, s, s); })); overlay.style.cursor = `url(${c.toDataURL()}) ${3.5 * s} ${3.5 * s}, crosshair`;
}

/** Le jeu se joue sans son si le navigateur le refuse. */
async function loadAudio(): Promise<AudioEngine> {
  const m = Object.values(import.meta.glob<{ createAudio(): AudioEngine }>('./audio/index.ts'))[0]; if (!m || params.has('mute')) return quietAudio();
  try { return (await m()).createAudio(); } catch (e) { fail(e, false); return quietAudio(); }
}
const game = new Game();

/**
 * API DE TEST (docs/TEAM.md) : `await __game.whenReady(); __game.load('lavoir')`, puis des gestes de joueur.
 * Dès le premier appel à step() ou load(), le temps n'avance plus que par step() : le robot est maître de l'horloge.
 */
const robot = new Robot({ get world() { return game.world; }, input: game.input, step: () => { game.manual = true; game.tick(); } });
const api = {
  get ready() { return game.ready; }, get world() { return game.world; }, get ui() { return game.ui; }, get phase() { return game.phase; }, get manual() { return game.manual; }, set manual(v: boolean) { game.manual = v; }, input: game.input, robot,
  whenReady: async () => { while (!game.ready && !broken) await new Promise(r => setTimeout(r, 30)); if (broken) throw new Error('le jeu n\'a pas démarré'); },
  load: async (level: LevelId | 'sandbox', checkpoint = 'start', keep?: Partial<SaveData>) => { game.manual = true; await game.open(level, checkpoint, { ...blank(), ...keep }); },
  step: (n = 1) => { robot.step(n); }, wait: (s: number) => { robot.wait(s); }, until: robot.until.bind(robot), hold: robot.hold.bind(robot), tap: robot.tap.bind(robot), press: robot.press.bind(robot), aim: robot.aim.bind(robot),
  walkTo: robot.walkTo.bind(robot), pick: robot.pick.bind(robot), place: robot.place.bind(robot), orient: robot.orient.bind(robot), putLantern: robot.putLantern.bind(robot), takeLantern: robot.takeLantern.bind(robot), kindle: robot.kindle.bind(robot), use: robot.use.bind(robot), ring: robot.ring.bind(robot), echo: robot.echo.bind(robot),
  /** Aisance sur cette machine : temps moyen d'une image et part de la carte (ms), palier d'allègement (0 = image entière), nom de la carte. */
  get mesure() { return game.renderer.measure; },
  /** Le son sort-il vraiment, et où en est la musique (s) ? */
  get son() { return { ouvert: game.audio.sonne ?? false, musique: game.audio.musicTime?.() ?? null }; },
  state: () => robot.state(), renderOnce: () => { game.draw(1); },
  /** Image du jeu et de l'interface, en PNG (data URL), agrandie k fois. */
  shot: (k = 2) => { game.draw(1); const c = document.createElement('canvas'); c.width = 480 * k; c.height = 270 * k; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; for (const s of [canvas, overlay]) g.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL('image/png'); },
};
export type GameApi = typeof api;
declare global { interface Window { __game: GameApi } }
window.__game = api;
game.boot().catch(fail);
