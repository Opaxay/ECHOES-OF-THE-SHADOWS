/** ASSEMBLAGE : chargement, titre, jeu, pause, erreurs. Tout le jeu vit dans World ; ici on ne fait que brancher. */
import { DT, type AudioEngine, type ItemId, type SaveData } from './core/types';
import type { LevelId } from './levels/api';
import { ACCUEIL } from './levels/accueil.room';
import { loadLevel } from './levels/registry';
import { loadChars } from './art/chars';
import { MODELS } from './art/models/index';
import { createInput } from './input/input';
import { createRenderer } from './render/index';
import { createUI, type UI } from './ui/index';
import { brightGain } from './ui/options';
import { createWorld, type GameWorld } from './world/index';
import { quietAudio } from './world/quiet';
import { prepareShapes } from './world/shadowmask';
import { Robot } from './world/robot';
import { clearGame, loadGame, saveGame } from './world/save';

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
class Game {
  phase: Phase = 'boot'; manual = false; ready = false;
  readonly input = createInput(); readonly renderer = createRenderer(); audio!: AudioEngine; ui!: UI; world!: GameWorld;
  private acc = 0; private last = 0; private idle = 0; private dark = false;

  async boot() {
    const [audio, chars] = await Promise.all([loadAudio(), loadChars()]); this.audio = audio;
    await this.renderer.init(canvas); this.renderer.registerModels(Object.values(MODELS)); prepareShapes();
    this.ui = createUI({ canvas: overlay, input: this.input, audio, chars }); this.input.attach(overlay, this.ui.toView);
    this.world = createWorld({ audio, input: this.input, models: MODELS, chars,
      onGoto: (l, c) => { void this.open(l, c); }, onSave: d => { if (!params.has('level')) saveGame(d); }, onHint: (id, at) => { if (!this.ui.blocking) this.ui.showHint(id, at); }, onDid: id => { this.ui.hints = [...this.ui.hints, id]; }, onEnd: () => { this.ui.endCard(); }, onFull: () => { this.ui.showBag(true); }, onShed: gone => { this.ui.shed(gone); } });
    this.ui.onEscape = () => { if (this.phase !== 'play' || !this.world.inEcho) return false; this.world.leaveEcho(); return true; };
    this.ui.onOptions = () => { this.layout(); };
    addEventListener('resize', () => { this.layout(); });
    // lien direct vers un lieu, pour les essais : ?level=lavoir&at=start
    const direct = params.get('level'); if (direct) await this.open(direct, params.get('at') ?? 'start', { bag: (params.get('bag')?.split(',') ?? []) as ItemId[], grace: 0, flags: {}, journal: [], playSeconds: 0 }); else await this.title();
    ember.classList.add('gone'); setTimeout(() => ember.remove(), 600); this.ready = true; requestAnimationFrame(t => { this.last = t; this.frame(t); });
  }
  private layout() {
    const dpr = devicePixelRatio || 1, r = this.ui.fit(innerWidth, innerHeight, dpr);
    Object.assign(canvas.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); this.renderer.resize(r.w, r.h, dpr); const k = brightGain(this.ui.options.bright); canvas.style.filter = overlay.style.filter = Math.abs(k - 1) < .01 ? '' : `brightness(${k.toFixed(2)})`; pointerCursor(Math.max(1, Math.round(r.w / 480)));
  }

  // ───── parties ─────
  private async title() { this.phase = 'load'; this.world.quiet(); await this.renderer.loadRoom(ACCUEIL.art); this.ui.openTitle({ canContinue: loadGame() !== null }); this.phase = 'title'; }
  private async start(d: SaveData | null) {
    if (!d) clearGame();
    await this.open(d?.level ?? 'puits', d?.checkpoint ?? 'start', d ?? { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 });
  }
  /** Charge un lieu pendant que l'écran est noir, puis y entre. Sans `keep`, la progression en cours continue. */
  async open(id: string, checkpoint: string, keep?: Pick<SaveData, 'bag' | 'grace' | 'flags' | 'journal' | 'playSeconds'>) {
    this.phase = 'load'; const level = await loadLevel(id); await this.renderer.loadRoom(level.room.art);
    this.world.enter(level, checkpoint, keep ?? this.world.progress()); this.ui.settle(); this.input.clear(); this.phase = 'play'; this.acc = 0;
  }

  // ───── temps ─────
  tick() {
    const { input, ui, world } = this; input.update();
    if (this.phase === 'title') { const c = ui.updateTitle(DT); if (c === 'new') void this.start(null); else if (c === 'continue') void this.start(loadGame()); else if (c === 'quit') window.close(); return; }
    if (this.phase !== 'play') return;
    const c = ui.update(DT); if (c === 'title') { void this.title(); return; }
    // un lieu ouvert directement (essais) laisse le titre ouvert derrière lui : il ne fige rien
    if (ui.blocking && ui.screen !== 'title') return;
    // Échap fait d'abord sortir d'un souvenir, puis range l'objet en main ; la pause vient à l'appui suivant
    const handy = (world.inEcho || world.hand.item !== null) && input.pressed('cancel'), lost = input.takeBlur();
    if ((input.pressed('pause') && !handy) || (lost && !this.manual)) { ui.openPause(); return; }
    if (input.pressed('journal') && !world.player.frozen && !world.inSnuff) { ui.openJournal(world.journal); return; }
    world.step(); if (world.inSnuff !== this.dark) { this.dark = world.inSnuff; if (this.dark) ui.settle(); } // rien ne se lit par-dessus l'extinction
  }
  draw(alpha = 1) {
    const { ui, world } = this;
    if (this.phase === 'title') { const s = ui.titleScene(); if (s) this.renderer.render(s); ui.drawTitle(); return; }
    if (this.phase !== 'play') return;
    const s = world.scene(alpha), o = ui.options; if (o.reduceShake) s.post.shake = s.post.jolt = 0; if (o.reduceFlash) { s.post.flash = 0; s.lights = s.lights.map(l => ({ ...l, flicker: l.flicker * .25 })); }
    this.renderer.render(s); ui.drawHud(world, s.cam);
  }
  private frame = (t: number) => {
    if (broken) return; requestAnimationFrame(this.frame);
    const dt = Math.min(.1, (t - this.last) / 1000); this.last = t; if (this.manual) return;
    try {
      this.acc += dt; let n = 0; while (this.acc >= DT - 1e-4 && n++ < 6) { this.tick(); this.acc -= DT; } if (n >= 6) this.acc = 0;
      this.audio.update(dt); this.draw(Math.min(1, Math.max(0, this.acc / DT)));
      // la souris s'efface quand elle ne sert pas
      this.idle = this.input.pointer.moved || this.input.pointer.down ? 0 : this.idle + dt; overlay.classList.toggle('still', this.input.device === 'pad' || this.idle > 3);
    } catch (e) { fail(e); }
  };
}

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
  load: async (level: LevelId | 'sandbox', checkpoint = 'start', keep?: Partial<SaveData>) => { game.manual = true; await game.open(level, checkpoint, { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0, ...keep }); },
  step: (n = 1) => { robot.step(n); }, wait: (s: number) => { robot.wait(s); }, until: robot.until.bind(robot), hold: robot.hold.bind(robot), tap: robot.tap.bind(robot), press: robot.press.bind(robot), aim: robot.aim.bind(robot),
  walkTo: robot.walkTo.bind(robot), pick: robot.pick.bind(robot), place: robot.place.bind(robot), orient: robot.orient.bind(robot), putLantern: robot.putLantern.bind(robot), takeLantern: robot.takeLantern.bind(robot), kindle: robot.kindle.bind(robot), use: robot.use.bind(robot), ring: robot.ring.bind(robot), echo: robot.echo.bind(robot),
  state: () => robot.state(), renderOnce: () => { game.draw(1); },
  /** Image du jeu et de l'interface, en PNG (data URL), agrandie k fois. */
  shot: (k = 2) => { game.draw(1); const c = document.createElement('canvas'); c.width = 480 * k; c.height = 270 * k; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; for (const s of [canvas, overlay]) g.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL('image/png'); },
};
export type GameApi = typeof api;
declare global { interface Window { __game: GameApi } }
window.__game = api;
game.boot().catch(fail);
