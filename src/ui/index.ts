/**
 * INTERFACE. Un seul canvas 2D (480x270) posé par-dessus le rendu du jeu.
 *
 * ── BRANCHEMENT (équipe coeur) ──
 *   const input = createInput(), ui = createUI({ canvas: uiCanvas, input, audio });     // uiCanvas est AU-DESSUS du canvas du jeu
 *   input.attach(uiCanvas, ui.toView);
 *   CADRAGE       ui.onOptions = layout (appelé aussitôt, puis à chaque réglage), et layout au redimensionnement de la fenêtre :
 *                 const r = ui.fit(innerWidth, innerHeight, devicePixelRatio)            place uiCanvas (en position: fixed) et rend
 *                 { x, y, w, h } en px CSS : donner la même place et la même taille au canvas du jeu, puis renderer.resize(r.w, r.h, dpr)
 *   ÉCRAN TITRE   ui.openTitle({ canContinue })            une fois
 *                 à chaque pas : input.update(); const c = ui.updateTitle(DT)            -> 'continue' | 'new' | 'quit' | null
 *                 à chaque image : ui.drawTitle()          opaque : inutile de rendre le monde derrière
 *                 La réponse arrive quand l'écran est NOIR : charger alors le niveau, le jeu ouvre son propre fondu.
 *   EN JEU        à chaque pas : input.update(); const c = ui.update(DT)                 -> 'resume' | 'title' | null
 *                 if (!ui.blocking) { world.update(DT); if (input.pressed('pause') || input.takeBlur()) ui.openPause();
 *                                     else if (input.pressed('journal')) ui.openJournal(journal); }
 *                 à chaque image : renderer.render(scene); ui.drawHud(world, scene.cam)  dessine aussi pause, carnet, carton de fin
 *   TOUCHES       ui.showHint('lantern', { x, y, z })      l'icône apparaît au-dessus du point (défaut : au-dessus du héros) et reste
 *                 jusqu'à ce que le joueur fasse le geste ; ensuite l'action n'est plus jamais montrée. Peut être appelé à chaque pas
 *                 tant que c'est utile ; un seul appel tient 7 s. 'move' et 'aim' dessinent les touches de marche et de visée.
 *   FIN           ui.endCard()                             carton de fin d'épisode, puis ui.update rend 'title'
 *   CONFORT       ui.options.reduceShake / reduceFlash : à respecter dans post.shake / post.flash.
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
import type { Action, AudioEngine, Flip, ItemId, Vec2, Vec3 } from '../core/types';
import { VIEW_H, VIEW_W } from '../core/types';
import { ACTIONS, type GameInput } from '../input/input';
import { bayer, Buf, clamp, easeOut, hex, smooth } from './gfx';
import { DISPLAY, drawText, TEXT, textWidth } from './font';
import { drawHero, FLAME } from './hero';
import { Hud } from './hud';
import { drawIcon, iconWidth } from './icons';
import { Journal } from './journal';
import { Menus } from './menus';
import { canFull, fitView, lastFull, loadOptions, saveOptions, type Fit, type Options } from './options';
import { tr, type Key } from './strings';
import { TitleScene } from './title';
export { SKETCH_IDS } from './sketches';
export type { Fit, Options };

/** Action montrée au joueur ; 'move' et 'aim' dessinent l'ensemble de touches ou le stick. */
export type HintId = Action | 'move' | 'aim';
export type TitleChoice = 'continue' | 'new' | 'quit';
export type OverlayChoice = 'resume' | 'title';
/** Ce que l'interface lit du monde : `World` convient tel quel. `hand` : objet sorti du sac et son orientation, par emplacement. */
export interface HudWorld { player: { pos: Vec2; z: number; bag: (ItemId | null)[]; slot: number }; hand?: { out: boolean; pose?: { yaw: number; flip: Flip }[] } }

export interface UI {
  readonly options: Options;
  /** appelé dès qu'on l'affecte, puis à chaque réglage */
  onOptions: ((o: Options) => void) | null;
  readonly screen: 'title' | 'pause' | 'journal' | 'end' | null;
  /** en jeu, tout écran ouvert fige le monde */
  readonly blocking: boolean;
  openTitle(o: { canContinue: boolean }): void;
  updateTitle(dt: number): TitleChoice | null;
  drawTitle(): void;
  openPause(): void;
  openJournal(sketches: readonly string[]): void;
  endCard(): void;
  update(dt: number): OverlayChoice | null;
  drawHud(world: HudWorld | null, cam?: Vec2): void;
  showBag(full?: boolean): void;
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
export interface UIDeps { canvas: HTMLCanvasElement; input: GameInput; audio: AudioEngine }

const MEMORY = 'echoes.interface';
const MENU_Y = 191, MENU_PITCH = 15;
/** Plein écran, en bas à droite du titre : quatre coins et deux mots */
const FULL = { right: 470, y: 251, icon: 9 };

export function createUI({ canvas, input, audio }: UIDeps): UI {
  let again = lastFull() && canFull();
  const options = loadOptions(), buf = new Buf(), ctx = canvas.getContext('2d')!;
  const image = new ImageData(new Uint8ClampedArray(buf.px.buffer as ArrayBuffer), VIEW_W, VIEW_H);
  let onOptions: ((o: Options) => void) | null = null, screen: UI['screen'] = null, stale = true, zoom = 1, small: HTMLCanvasElement | null = null;
  canvas.width = VIEW_W; canvas.height = VIEW_H; canvas.style.imageRendering = 'pixelated';

  // ───── mémoire et réglages ─────
  const hud = new Hud(input, options);
  const remember = () => { try { localStorage.setItem(MEMORY, JSON.stringify({ hints: [...hud.learned], seen: [...journal.known] })); } catch { /* navigation privée */ } };
  const journal = new Journal(input, audio, remember); let known = 0;
  try { const m = JSON.parse(localStorage.getItem(MEMORY) ?? '{}') as { hints?: HintId[]; seen?: string[] }; m.hints?.forEach(h => hud.learned.add(h)); m.seen?.forEach(x => journal.known.add(x)); known = hud.learned.size; } catch { /* abîmée : on réapprend */ }
  const apply = () => { audio.volumes({ master: options.master, music: options.music, sfx: options.sfx }); input.rumbleOn = options.rumble; };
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
    if (left && screen === null) { ui.openPause(); input.clear(); }
  });
  // il jouait en plein écran la dernière fois : son premier geste l'y ramène
  const back = () => { for (const g of ['pointerdown', 'keydown']) window.removeEventListener(g, back); if (again) { options.fullscreen = true; changed(); } again = false; };
  if (again) for (const g of ['pointerdown', 'keydown']) window.addEventListener(g, back);
  // le navigateur n'autorise le son qu'après un geste : on insiste jusqu'à ce qu'il accepte
  // à la manette, aucun évènement du navigateur : c'est à nous de le demander. Et l'écran titre attend ce premier geste, pour que la musique soit là dès le menu.
  let begun = false, awake = false;
  const gestures = ['pointerdown', 'keydown'] as const, wake = () => { begun = true; if (!awake) audio.unlock().then(() => { awake = true; gestures.forEach(g => window.removeEventListener(g, wake)); }, () => { /* au prochain geste */ }); };
  const padWake = () => { if (!awake && input.device === 'pad' && ACTIONS.some(a => input.pressed(a))) wake(); };
  gestures.forEach(g => window.addEventListener(g, wake));
  apply();
  const menus = new Menus(input, audio, options, changed), T = (k: Key) => tr(options.lang, k);

  const flush = () => {
    stale = false;
    if (zoom === 1) { ctx.putImageData(image, 0, 0); return; }
    small ??= Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H }); small.getContext('2d')!.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  };

  // ───── écran titre ─────
  let set: TitleScene | null = null; const stage = (ghost: boolean) => { set ??= new TitleScene(); set.reset(ghost); return set; };
  let scene: TitleScene | null = null, items: Key[] = [], sel = 0, leaving: TitleChoice | null = null, dark = 0, idle = 0, struck = false, waiting = true;
  const hero = { x: 150, y: 220, walk: 0 };
  const fullW = () => FULL.icon + 5 + textWidth(TEXT, T('fullscreen')), onFull = () => canFull() && !options.fullscreen && input.pointer.x >= FULL.right - fullW() - 6 && input.pointer.y >= FULL.y - 5;
  const menuX = () => 240 - Math.max(...(waiting ? ['begin' as const] : items).map(i => textWidth(TEXT, T(i)))) / 2 - 24;
  const leave = (c: TitleChoice) => { leaving = c; dark = 0; if (c === 'quit') audio.sfx('lantern_snuff'); else audio.sfx('title_hit'); audio.music('silence', 1.2); };

  // ───── carton de fin ─────
  let end: { scene: TitleScene; t: number } | null = null;

  const ui: UI = {
    options,
    get onOptions() { return onOptions; }, set onOptions(f) { onOptions = f; f?.(options); },
    get screen() { return screen; }, get blocking() { return screen !== null; },

    openTitle({ canContinue }) {
      scene = stage(false); items = [...(canContinue ? ['continue' as const] : []), 'new', 'options', 'credits', 'quit']; sel = 0; leaving = null; dark = 0; struck = false; waiting = !begun; idle = 0; end = null; screen = 'title';
      menus.close(); menus.warm(); hud.forget(); stale = true; hero.x = menuX(); hero.y = MENU_Y + 13; audio.music('menu', 1.5); audio.tension(0); audio.echo(0);
    },
    updateTitle(dt) {
      if (!scene) return null; const s = scene, p = input.pointer; stale = true; padWake(); s.reduceFlash = options.reduceFlash;
      const any = p.moved || p.click || input.device === 'pad' && Math.hypot(input.move.x, input.move.y) > .3 || (['confirm', 'cancel', 'up', 'down', 'pause', 'left', 'right'] as const).some(a => input.pressed(a));
      idle = any ? 0 : idle + dt; s.update(dt, idle < 3 || menus.open);
      if (!struck && s.intro > .55) { struck = true; audio.sfx('title_hit', { gain: .8 }); }
      // l'arrivée se laisse regarder, ou se passe d'un geste
      const ready = s.intro >= .9; if (!ready && !leaving && any && !p.moved) { s.intro = .9; input.clear(); }
      if (waiting && begun) { waiting = false; if (s.intro < .9) s.intro = .9; if (p.click && onFull()) { options.fullscreen = true; changed(); } input.clear(); s.lamp.k = 1; return null; }

      if (leaving) {
        menus.update(dt); dark += dt / (leaving === 'quit' ? 1.3 : 1.7); if (leaving !== 'quit') s.swallow = dark; s.lamp.k = clamp(1 - dark * (leaving === 'quit' ? 5 : 1.6)); if (dark < 1.02) return null;
        const c = leaving; if (c === 'quit') { if (dark < 9) { dark = 9; window.close(); return 'quit'; } if ((any && !p.moved) || dark > 10.5) ui.openTitle({ canContinue: items.includes('continue') }); return null; } // l'onglet est resté ouvert : un geste, ou deux secondes de noir, et tout se rallume
        if (c === 'new') { hud.learned.clear(); journal.known.clear(); known = 0; remember(); }
        leaving = null; screen = null; scene = null; input.clear(); journal.warm(); return c;
      }
      if (menus.open) { const r = menus.update(dt); if (r === 'yes') { menus.close(); leave('new'); } else if (r === 'no') menus.close(); }
      else {
        menus.update(dt);
        if (ready && !waiting) {
          if (p.click && onFull()) { options.fullscreen = true; changed(); audio.sfx('ui_ok'); }
          const n = items.length, step = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0); let hit = -1; if (p.moved || p.click) items.forEach((_, i) => { if (Math.abs(p.x - 240) < 72 && p.y >= MENU_Y - 3 + i * MENU_PITCH && p.y < MENU_Y - 3 + (i + 1) * MENU_PITCH) hit = i; });
          if (step) { sel = (sel + step + n) % n; audio.sfx('ui_move'); } else if (hit >= 0 && hit !== sel) { sel = hit; audio.sfx('ui_move', { gain: .6 }); }
          if (input.pressed('confirm') || (p.click && hit === sel)) {
            const k = items[sel]!; if (k === 'options' || k === 'credits') { audio.sfx('ui_ok'); menus.push(k); } else if (k === 'new' && items.includes('continue')) { audio.sfx('ui_ok'); menus.push('confirm'); } else leave(k as TitleChoice);
          }
        }
      }
      // le héros va se placer devant la ligne choisie
      const tx = menuX(), ty = MENU_Y + 13 + sel * MENU_PITCH, dy = ty - hero.y, go = Math.sign(dy) * Math.min(Math.abs(dy), 78 * dt); hero.y += go; hero.x += (tx - hero.x) * Math.min(1, dt * 6); hero.walk += ((Math.abs(dy) > .5 ? 1 : 0) - hero.walk) * Math.min(1, dt * 12);
      s.lamp.x = hero.x + FLAME.x - 7; s.lamp.y = hero.y - 1; s.lamp.k = smooth(.62, .9, s.intro); return null;
    },
    drawTitle() {
      const s = scene; if (!s || !stale) return; if (menus.open && menus.full) { menus.draw(buf, true); flush(); return; }
      s.draw(); buf.px.set(s.buf.px); const k = smooth(.7, .95, s.intro) * (leaving ? clamp(1 - dark * 2.4) : 1), hk = smooth(.5, .7, s.intro) * (leaving === 'quit' ? clamp(1 - dark * 1.4) : leaving ? clamp(1.6 - dark * 1.9) : 1);
      if (hk > 0) drawHero(buf, hero.x, hero.y, s.time, hero.walk, { lit: s.lamp.k > .1, k: hk });
      if (k > 0) (waiting ? ['begin' as const] : items).forEach((it, i) => { const y = MENU_Y + i * MENU_PITCH, hot = i === sel, c = hot ? hex('ffe0a0') : hex('b0a0a4'); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 2], [1, 1], [-1, 1]]) drawText(buf, TEXT, T(it), 240 + dx!, y + dy!, hex('0d0b1e'), { align: 'center', k: k * .8 }); drawText(buf, TEXT, T(it), 240, y, c, { align: 'center', k }); });
      if (k > 0 && canFull() && !options.fullscreen) {
        const x = FULL.right - fullW(), y = FULL.y, n = FULL.icon - 1, c = onFull() ? hex('ffe0a0') : hex('b0a0a4'), ink = hex('0d0b1e'), tx = x + FULL.icon + 5;
        const corners = (dx: number, dy: number, col: number, a: number) => { for (let i = 0; i < 3; i++) for (const [u, v] of [[i, 0], [0, i], [n - i, 0], [n, i], [i, n], [0, n - i], [n - i, n], [n, n - i]] as const) if (i || u === v || u + v === n) buf.blend(x + u + dx, y + 1 + v + dy, col, a); };
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { corners(dx, dy, ink, k * .8); drawText(buf, TEXT, T('fullscreen'), tx + dx, y + dy, ink, { k: k * .8 }); }
        corners(0, 0, c, k); drawText(buf, TEXT, T('fullscreen'), tx, y, c, { k });
      }
      if (menus.visible) menus.draw(buf, true);
      if (leaving === 'quit') { const q = smooth(.25, 1, dark); for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) if (q > bayer(x, y) * .98) buf.px[y * VIEW_W + x] = 0xff000000; }
      flush();
    },

    openPause() { if (screen) return; screen = 'pause'; menus.push('pause'); audio.sfx('ui_ok', { rate: .8 }); },
    openJournal(sketches) { if (screen) return; screen = 'journal'; journal.show(sketches); },
    endCard() { end = { scene: stage(true), t: 0 }; screen = 'end'; },

    update(dt) {
      stale = true; padWake();
      if (screen === 'pause') {
        const r = menus.update(dt); if (r === 'resume' || r === 'title') { menus.close(); screen = null; input.clear(); return r; }
      } else menus.update(dt);
      const shut = journal.update(dt); if (screen === 'journal' && shut) { journal.close(); screen = null; input.clear(); return 'resume'; }
      if (screen === 'end' && end) {
        end.t += dt; end.scene.reduceFlash = options.reduceFlash; end.scene.update(dt, false); const t = end.t; if (t > 4.2 && t - dt <= 4.2) audio.sfx('title_hit', { gain: .6 });
        if (t > 6 && (input.pressed('confirm') || input.pressed('cancel') || input.pressed('pause') || input.pointer.click)) { audio.sfx('ui_ok'); screen = null; end = null; input.clear(); return 'title'; }
      }
      if (!screen) { hud.update(dt); if (hud.learned.size !== known) { known = hud.learned.size; remember(); } }
      return null;
    },

    drawHud(world, cam = { x: 0, y: 0 }) {
      if (screen && !stale) return; // écran fixe ou navigateur plus rapide que le pas du jeu : l'image est déjà là
      buf.clear();
      if (end) drawEnd(end); else if (journal.visible) journal.draw(buf, options.reduceFlash); else { hud.draw(buf, world, cam); if (menus.visible) menus.draw(buf, false); }
      flush();
    },
    showBag: full => hud.showBag(full), showHint: (id, at) => hud.show(id, at ?? null), hideHint: id => hud.hide(id), get hints() { return [...hud.learned]; }, set hints(done) { hud.learned.clear(); for (const h of done) hud.learned.add(h); }, settle: () => hud.forget(),

    fit(winW, winH, dpr) {
      const r = fitView(winW, winH, dpr || 1, options.scale), whole = Number.isInteger(r.scale), z = whole ? 1 : Math.ceil(r.scale);
      // facteur entier : le navigateur agrandit net. Sinon on agrandit net au-dessus, et il réduit en douceur.
      if (z !== zoom || canvas.width !== VIEW_W * z) { zoom = z; canvas.width = VIEW_W * z; canvas.height = VIEW_H * z; stale = true; }
      Object.assign(canvas.style, { imageRendering: whole ? 'pixelated' : 'auto', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); return r;
    },
    toView(x, y) { const r = canvas.getBoundingClientRect(); return { x: x * VIEW_W / (r.width || VIEW_W), y: y * VIEW_H / (r.height || VIEW_H) }; },
  };

  function drawEnd(e: { scene: TitleScene; t: number }) {
    e.scene.draw(); const k = smooth(0, 2.2, e.t), a = smooth(2.6, 3.8, e.t), z = smooth(4.2, 5.4, e.t), px = e.scene.buf.px;
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const i = y * VIEW_W + x; if (k > bayer(x, y) * .98) buf.px[i] = px[i]!; }
    drawText(buf, TEXT, T('end'), 240, 199, hex('e6d6b8'), { align: 'center', k: a, shadow: hex('0d0b1e') }); drawText(buf, DISPLAY, T('soon'), 240, 216, hex('ffe0a0'), { align: 'center', k: easeOut(z), shadow: hex('0d0b1e') });
    if (e.t > 6) { const code = input.device === 'pad' ? 'Pad0' : 'Enter', kind = options.pad === 'auto' ? input.padKind : options.pad, w = iconWidth(code, input, kind), l = T('toTitle'), W = w + 6 + textWidth(TEXT, l), q = smooth(6, 6.6, e.t); if (q >= 1) drawIcon(buf, code, 240 - (W >> 1), 246, input, { down: e.t % 1.6 > 1.2 }, kind); drawText(buf, TEXT, l, 240 - (W >> 1) + w + 6, 249, hex('b0a0a4'), { shadow: hex('0d0b1e'), k: q }); }
  }
  return ui;
}
