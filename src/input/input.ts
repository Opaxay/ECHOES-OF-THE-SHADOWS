/**
 * ENTRÉES : clavier (touches physiques), souris, manettes, robots de test.
 *
 * Les événements du navigateur arrivent quand ils veulent ; le jeu avance par pas de 1/60 s. Chaque appui est donc
 * mis en file et rendu au pas suivant : même un clic plus court qu'une image, ou deux crans de molette dans la même
 * image, ne se perd jamais.
 *
 * Le contrat est `Input` (src/core/types.ts). `GameInput` y ajoute ce dont les menus ont besoin.
 */
import type { Action, Input, Vec2 } from '../core/types';
import { DT } from '../core/types';
import { DEPART, type Paire, RAPIDES } from './outils';
import { defaultBindings, family, FIXED, loadBindings, rebind as assign, saveBindings, type Bindings, type Family } from './bindings';

export type PadKind = 'xbox' | 'ps' | 'switch';
export interface Pointer {
  x: number; y: number;        // px internes (480x270)
  moved: boolean;              // depuis le dernier update
  down: boolean; click: boolean; // bouton gauche
  back: boolean;               // clic droit : « retour » dans les menus
  wheel: number;               // crans depuis le dernier update, + vers le bas
}
export interface GameInput extends Input {
  readonly pointer: Pointer;
  readonly padKind: PadKind;
  readonly bindings: Readonly<Bindings>;
  /** l'outil de chaque touche rapide */
  readonly outils: Paire;
  rumbleOn: boolean;
  /** Gestes maintenus : un appui les tient, le suivant les lâche. Ce second appui ne donne que `released`, jamais `pressed` : il ne compte pas pour un nouveau geste. */
  latch: boolean;
  /** Lâche ce qu'un appui tenait. */
  unlatch(): void;
  /** Vrai si l'action a été pressée il y a moins de `seconds` ; consomme l'appui. Pour pardonner un appui un peu trop tôt. */
  recent(a: Action, seconds?: number): boolean;
  /** Prochaine touche pressée, offerte à l'écran de réglage au lieu du jeu. */
  capture(done: ((code: string) => void) | null): void;
  rebind(a: Action, code: string): boolean;
  resetBindings(): void;
  /** Lettre réellement imprimée sur la touche du joueur, ou null si la touche se dessine (Maj, Tab, flèches...). */
  letter(code: string): string | null;
  /** Vrai une fois après une perte de focus ou un débranchement de manette : c'est le moment de mettre en pause. */
  takeBlur(): boolean;
  /** Oublie tout ce qui est enfoncé ou en attente. */
  clear(): void;
  detach(): void;
}

export const ACTIONS: Action[] = ['use', 'quick1', 'quick2', 'lantern', 'helmet', 'bell', 'veil', 'raise', 'sprint', 'rotL', 'rotR', 'flip', 'cancel', 'journal', 'pause',
  'slot1', 'slot2', 'slot3', 'slot4', 'slotNext', 'slotPrev', 'up', 'down', 'left', 'right', 'confirm', 'pageL', 'pageR'];
/** Actions qui se répètent si on les garde enfoncées : [attente, cadence] en secondes. */
const REPEAT: Partial<Record<Action, [number, number]>> = {
  up: [.36, .1], down: [.36, .1], left: [.36, .1], right: [.36, .1], rotL: [.3, .11], rotR: [.3, .11],
};
/** Gestes maintenus, que l'option « un appui » transforme en bascules. */
const HELD: Action[] = ['veil', 'raise'];
/** Ce qui passe pour un vrai geste : stick au-delà de ce seuil, souris déplacée d'autant de px en une seconde. */
const STILL = { stick: .28, mouse: 6 };
/** Répétitions possibles en file : la molette peut donner plusieurs crans d'un coup. */
const QUEUE_MAX = 4;

interface ActState { holders: Set<string>; queue: number; held: boolean; /** tenu par un appui déjà relâché */ latched: boolean; pressed: boolean; released: boolean; time: number; since: number }

/** Zone morte ronde (jamais en croix : les diagonales restent franches), puis courbe douce au centre. */
function stick(x: number, y: number, inner: number, curve: number): Vec2 {
  const m = Math.hypot(x, y); if (m <= inner) return { x: 0, y: 0 };
  const k = Math.min(1, (m - inner) / (.94 - inner)) ** curve / m;
  return { x: x * k, y: y * k };
}
const padKindOf = (id: string): PadKind =>
  /054c|sony|playstation|dualsense|dualshock|wireless controller/i.test(id) && !/xbox/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-con/i.test(id) ? 'switch' : 'xbox';

const AZERTY: Record<string, string> = { KeyQ: 'a', KeyW: 'z', KeyA: 'q', KeyZ: 'w', KeyM: ',', Semicolon: 'm', Comma: ';', Period: ':', Slash: '!' };
const QWERTY: Record<string, string> = { Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`', Backslash: '\\', Minus: '-', Equal: '=', IntlBackslash: '<' };

/** Une page qui encadre le jeu peut interdire les manettes : l'appel lève alors une erreur, et le clavier doit continuer. */
const gamepads = (): readonly (Gamepad | null)[] => { try { return navigator.getGamepads?.() ?? []; } catch { return []; } };

export function createInput(): GameInput {
  let binds = loadBindings(), outils: Paire = DEPART;
  let byCode = new Map<string, Action[]>();
  const index = () => {
    byCode = new Map();
    for (const a of ACTIONS) for (const c of [...binds[a], ...(FIXED[a] ?? [])]) { const l = byCode.get(c) ?? []; if (!l.includes(a)) l.push(a); byCode.set(c, l); }
    // la touche rapide est aussi la touche de l'outil qu'elle porte
    RAPIDES.forEach((q, i) => { for (const c of binds[q]) byCode.get(c)!.push(outils[i]!); });
  };
  index();

  const st = Object.fromEntries(ACTIONS.map(a => [a, { holders: new Set<string>(), queue: 0, held: false, latched: false, pressed: false, released: false, time: 0, since: 99 }])) as unknown as Record<Action, ActState>;
  /** source enfoncée -> actions qu'elle a déclenchées, figées à l'appui */
  const sources = new Map<string, Action[]>();
  const move: Vec2 = { x: 0, y: 0 }, aimStick: Vec2 = { x: 0, y: 0 };
  const pointer: Pointer = { x: 240, y: 135, moved: false, down: false, click: false, back: false, wheel: 0 };
  const next = { moved: false, click: false, back: false, wheel: 0 };
  let device: 'kbm' | 'pad' = 'kbm', padKind: PadKind = 'xbox', aim: Vec2 | null = null, blurred = false, rumbleOn = true;
  let capturing: ((code: string) => void) | null = null;
  let injMove: Vec2 | null = null, injAim: Vec2 | null = null;
  let canvas: HTMLElement | null = null, toView: (x: number, y: number) => Vec2 = (x, y) => ({ x, y });
  let wheelAcc = 0, latch = false, idle = 0;
  /** d'où part la souris, et depuis quand */
  const rest = { x: 240, y: 135, t: 0 };

  const hold = (a: Action, src: string) => { const s = st[a]; if (s.holders.has(src)) return; s.holders.add(src); s.queue = Math.min(QUEUE_MAX, s.queue + 1); };
  const drop = (a: Action, src: string) => { st[a].holders.delete(src); };

  function down(code: string) {
    idle = 0; if (sources.has(code)) return;
    if (capturing) { const f = capturing; capturing = null; sources.set(code, []); f(code); return; }
    const acts = byCode.get(code) ?? [];
    sources.set(code, acts);
    for (const a of acts) hold(a, code);
  }
  function up(code: string) { for (const a of sources.get(code) ?? []) drop(a, code); sources.delete(code); }
  const pulse = (code: string) => { down(code); up(code); };
  function releaseAll(match: (code: string) => boolean = () => true) {
    for (const code of [...sources.keys()]) if (match(code)) up(code);
  }

  // ───── clavier ─────
  const layout = new Map<string, string>();
  const guess = typeof navigator !== 'undefined' && /^fr(-FR|-BE)?$/i.test(navigator.language) ? AZERTY : {};
  const learn = (e: KeyboardEvent) => { if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !/^(Digit|Numpad)/.test(e.code)) layout.set(e.code, e.key.toLowerCase()); };
  const typing = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  const onKeyDown = (e: KeyboardEvent) => {
    if (typing(e)) return;
    // on laisse au navigateur ses outils (F5, F11, F12, Ctrl+Maj+I, Alt+...), on garde tout le reste : Maj et Ctrl tenus ensemble, il doit encore marcher
    if (/^F\d+$/.test(e.code) || e.altKey || (e.ctrlKey && e.shiftKey && !byCode.has(e.code))) return;
    if (byCode.has(e.code) || e.ctrlKey || capturing) e.preventDefault();
    if (e.repeat) return;
    learn(e); device = 'kbm'; down(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => { up(e.code); if (e.code.startsWith('Meta')) releaseAll(c => family(c) === 'key'); };

  // ───── souris ─────
  const locate = (e: MouseEvent) => {
    if (!canvas) return; const r = canvas.getBoundingClientRect(), v = toView(e.clientX - r.left, e.clientY - r.top);
    if (Math.abs(v.x - pointer.x) + Math.abs(v.y - pointer.y) >= 1) { next.moved = true; if (e.type !== 'pointermove' || Math.hypot(e.movementX, e.movementY) >= 1) device = 'kbm'; }
    pointer.x = v.x; pointer.y = v.y; aim = { x: v.x, y: v.y };
  };
  const onMove = (e: PointerEvent) => { if (e.target === canvas || canvas?.contains(e.target as Node) || pointer.down) locate(e); };
  // « mousedown » et non « pointerdown » : ce dernier ne signale que le premier bouton enfoncé, et l'annuler supprimerait tous les clics
  const onMouseDown = (e: MouseEvent) => {
    if (!canvas || !(e.target === canvas || canvas.contains(e.target as Node))) return;
    e.preventDefault(); if (!document.hasFocus()) window.focus(); locate(e); device = 'kbm'; const cap = capturing !== null;
    if (e.button === 0 && !cap) { next.click = true; pointer.down = true; }
    if (e.button === 2 && !cap) next.back = true;
    down('Mouse' + e.button);
  };
  const onMouseUp = (e: MouseEvent) => { if (e.button === 0) pointer.down = false; up('Mouse' + e.button); };
  const onWheel = (e: WheelEvent) => {
    if (typing(e) || !canvas || !(e.target === canvas || canvas.contains(e.target as Node))) return;
    e.preventDefault(); device = 'kbm';
    const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1);
    // une vraie molette envoie de gros crans, un pavé tactile une pluie de petits : on les additionne
    let n: number; if (Math.abs(d) >= 50) { n = Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / 120)); wheelAcc = 0; } else { if (Math.sign(d) !== Math.sign(wheelAcc)) wheelAcc = 0; wheelAcc += d; n = Math.trunc(wheelAcc / 50); wheelAcc -= n * 50; }
    if (!n) return; const code = n > 0 ? 'WheelDown' : 'WheelUp';
    if (!capturing) next.wheel += n;
    for (let i = 0; i < Math.min(QUEUE_MAX, Math.abs(n)); i++) pulse(code);
  };
  const noMenu = (e: Event) => { if (canvas && (e.target === canvas || canvas.contains(e.target as Node))) e.preventDefault(); };
  const onBlur = () => { releaseAll(c => family(c) !== 'pad'); pointer.down = false; blurred = true; };
  const onHide = () => { if (document.hidden) onBlur(); };
  /** Ctrl est une touche du jeu : Ctrl+W ne doit pas emporter la partie sans demander. */
  const onLeave = (e: BeforeUnloadEvent) => { if (sources.has('ControlLeft') || sources.has('ControlRight')) e.preventDefault(); };

  // ───── manettes ─────
  let active = -1; const prev = new Map<number, boolean[]>(), dirs = new Set<string>();
  const releasePad = () => { releaseAll(c => family(c) === 'pad'); dirs.clear(); move.x = move.y = aimStick.x = aimStick.y = 0; };
  function pollPads() {
    const pads = gamepads(); let pad: Gamepad | null = null;
    for (const p of pads) {
      if (!p?.connected) continue;
      const was = prev.get(p.index) ?? [], now: boolean[] = []; let touched = false;
      p.buttons.forEach((b, i) => { const trig = i === 6 || i === 7; now[i] = trig ? b.value > (was[i] ? .25 : .4) : b.pressed || b.value > .5; if (now[i] && !was[i]) touched = true; });
      if (Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > .4 || Math.hypot(p.axes[2] ?? 0, p.axes[3] ?? 0) > .4) touched = true;
      if (touched && (active !== p.index || device !== 'pad')) { if (active !== p.index) releasePad(); active = p.index; device = 'pad'; aim = null; }
      if (touched) padKind = padKindOf(p.id);
      if (p.index === active) now.forEach((on, i) => { if (on !== !!was[i]) { if (on) down('Pad' + i); else up('Pad' + i); } });
      prev.set(p.index, now); if (p.index === active) pad = p;
    }
    if (!pad) { if (active >= 0) { prev.delete(active); active = -1; releasePad(); if (device === 'pad') { device = 'kbm'; blurred = true; } } return null; }
    // le stick sert aussi de croix dans les menus, avec un seuil de sortie plus bas pour ne pas trembler
    const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0, big = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
    for (const [code, v, ax] of [['PadLLeft', -x, 'x'], ['PadLRight', x, 'x'], ['PadLUp', -y, 'y'], ['PadLDown', y, 'y']] as const) {
      const on = dirs.has(code) ? v > .4 : v > .6 && ax === big; if (on === dirs.has(code)) continue;
      if (on) { dirs.add(code); if (!capturing) down(code); } else { dirs.delete(code); up(code); }
    }
    return pad;
  }
  /** Une touche gardée enfoncée est un geste qui dure. */
  function rested(pad: Gamepad | null) {
    idle += DT; rest.t += DT; const far = Math.hypot(pointer.x - rest.x, pointer.y - rest.y) > STILL.mouse, a = pad?.axes ?? [];
    if (far || rest.t >= 1) Object.assign(rest, { x: pointer.x, y: pointer.y, t: 0 });
    if (far || sources.size || injMove || Math.hypot(a[0] ?? 0, a[1] ?? 0) > STILL.stick || Math.hypot(a[2] ?? 0, a[3] ?? 0) > STILL.stick) idle = 0;
  }

  const input: GameInput = {
    move, aimStick, pointer,
    get aim() { return injAim ?? (device === 'pad' ? null : aim); }, set aim(_v) { /* lecture seule pour le jeu */ },
    get device() { return device; }, set device(v) { device = v; },
    get padKind() { return padKind; }, get bindings() { return binds; },
    get outils() { return outils; }, porter(p) { if (p[0] === outils[0] && p[1] === outils[1]) return; outils = [p[0], p[1]]; index(); },
    get rumbleOn() { return rumbleOn; }, set rumbleOn(v) { rumbleOn = v; }, get idle() { return idle; },
    get latch() { return latch; }, set latch(v) { latch = v; if (!v) input.unlatch(); }, unlatch() { for (const a of HELD) st[a].latched = false; },
    held: a => st[a].held, pressed: a => st[a].pressed, released: a => st[a].released,
    recent(a, seconds = .12) { if (st[a].since > seconds) return false; st[a].since = 99; return true; },

    attach(el, view) {
      input.detach(); canvas = el; toView = view;
      window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('mousedown', onMouseDown); window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('wheel', onWheel, { passive: false }); window.addEventListener('contextmenu', noMenu);
      window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', onHide); window.addEventListener('beforeunload', onLeave);
      // la vraie lettre de chaque touche, quand le navigateur sait la donner (sinon on l'apprend en la voyant taper)
      const kb = (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
      kb?.getLayoutMap?.().then(m => m.forEach((ch, code) => { if (!/^(Digit|Numpad)/.test(code)) layout.set(code, ch); }), () => { /* refusé dans une iframe : tant pis */ });
    },
    detach() {
      if (!canvas) return; canvas = null;
      window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('mousedown', onMouseDown); window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel); window.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('beforeunload', onLeave);
      input.clear();
    },

    update() {
      const pad = typeof navigator !== 'undefined' ? pollPads() : null; rested(pad);
      for (const a of ACTIONS) {
        const s = st[a], rep = REPEAT[a]; s.pressed = s.released = false; s.since += DT;
        if (s.queue > 0 && s.latched) { s.queue--; s.latched = s.held = false; s.released = true; }
        else if (s.queue > 0) { s.queue--; s.pressed = true; s.held = true; s.time = 0; s.since = 0; if (latch && HELD.includes(a) && !s.holders.has('robot')) { input.unlatch(); s.latched = true; } }
        else if (s.held && !s.holders.size && !s.latched) { s.held = false; s.released = true; }
        else if (s.held && rep) { s.time += DT; if (s.time >= rep[0]) { s.time -= rep[1]; s.pressed = true; } }
      }
      // déplacement : clavier (jamais la croix, qui sert au sac), puis stick, puis robot
      const on = (a: Action) => { for (const h of st[a].holders) if (family(h) !== 'pad') return 1; return st[a].pressed && st[a].time === 0 && !st[a].holders.size && device === 'kbm' ? 1 : 0; };
      let x = on('right') - on('left'), y = on('down') - on('up'); const n = Math.hypot(x, y) || 1; x /= n; y /= n;
      if (pad && device === 'pad' && !x && !y) { const v = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, .2, 1.3); x = v.x; y = v.y; }
      if (injMove) { x = injMove.x; y = injMove.y; }
      move.x = x; move.y = y;
      const r = pad && device === 'pad' ? stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0, .24, 1.6) : { x: 0, y: 0 }; aimStick.x = r.x; aimStick.y = r.y;
      Object.assign(pointer, next); next.moved = next.click = next.back = false; next.wheel = 0;
    },

    rumble(strong, weak, ms) {
      if (!rumbleOn || device !== 'pad' || active < 0) return;
      const p = gamepads()[active] as (Gamepad & { hapticActuators?: { pulse?(v: number, ms: number): Promise<unknown> }[] }) | null;
      const k = (v: number) => Math.max(0, Math.min(1, v));
      if (p?.vibrationActuator?.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: k(strong), weakMagnitude: k(weak) }).catch(() => { /* moteur occupé */ });
      else void p?.hapticActuators?.[0]?.pulse?.(k(Math.max(strong, weak)), ms);
    },

    inject(a, isDown) { idle = 0; const i = RAPIDES.indexOf(a as 'quick1'); for (const q of i < 0 ? [a] : [a, outils[i]!]) if (isDown) hold(q, 'robot'); else drop(q, 'robot'); }, // une touche rapide simulée porte son outil, comme la vraie
    injectMove(v) { idle = 0; injMove = v.x || v.y ? { x: v.x, y: v.y } : null; },
    injectAim(v) { idle = 0; injAim = v ? { ...v } : null; if (v) { pointer.x = v.x; pointer.y = v.y; next.moved = true; } },

    capture(done) { capturing = done; },
    rebind(a, code) { const ok = assign(binds, a, code); if (ok) { saveBindings(binds); index(); } return ok; },
    resetBindings() { binds = defaultBindings(); saveBindings(binds); index(); },
    letter(code) {
      const known = layout.get(code) ?? guess[code as keyof typeof guess] ?? QWERTY[code]; if (known) return known.toUpperCase();
      const m = /^(?:Key|Digit|Numpad)(.)$/.exec(code); return m ? m[1]! : null;
    },
    takeBlur() { const b = blurred; blurred = false; return b; },
    clear() {
      releaseAll(); idle = 0; injMove = null; injAim = null; pointer.down = false; next.moved = next.click = next.back = false; next.wheel = 0;
      for (const a of ACTIONS) Object.assign(st[a], { queue: 0, held: false, latched: false, pressed: false, released: false, time: 0, since: 99 }), st[a].holders.clear();
    },
  };
  return input;
}
export type { Family };
