/**
 * TOUCHES : qui commande quoi, comment on le change, comment on l'enregistre.
 *
 * Un « code » est une touche PHYSIQUE : KeyboardEvent.code ('KeyE', 'ShiftLeft'), un bouton de souris
 * ('Mouse0', 'WheelUp') ou un bouton de manette standard ('Pad0'). 'Shift+KeyR' est la seule forme combinée.
 */
import type { Action } from '../core/types';

export type Bindings = Record<Action, string[]>;
export type Family = 'key' | 'mouse' | 'pad';
export const family = (code: string): Family => code.startsWith('Pad') ? 'pad' : /^(Mouse|Wheel)/.test(code) ? 'mouse' : 'key';

/** Ce que le joueur peut changer, dans l'ordre d'affichage. */
export const REMAPPABLE: Action[] = ['up', 'left', 'down', 'right', 'use', 'lantern', 'bell', 'veil', 'raise', 'rotR', 'rotL', 'flip', 'journal'];

/**
 * Toujours actives, quoi que fasse le joueur : on ne doit jamais pouvoir s'enfermer hors des menus.
 */
export const FIXED: Partial<Bindings> = {
  up: ['ArrowUp', 'Pad12', 'PadLUp'], down: ['ArrowDown', 'Pad13', 'PadLDown'],
  left: ['ArrowLeft', 'Pad14', 'PadLLeft'], right: ['ArrowRight', 'Pad15', 'PadLRight'],
  confirm: ['Enter', 'NumpadEnter', 'Space', 'KeyE', 'Pad0'],
  cancel: ['Escape', 'Backspace', 'Pad1'],
  pause: ['Escape', 'Pad9'],
};

/**
 * `raise` : C passe AVANT Ctrl. En QWERTY, Ctrl + W (monter la lanterne en marchant vers le nord) ferme l'onglet
 * et aucun site ne peut l'empêcher. Ctrl reste actif, mais c'est C que l'on montre au joueur.
 */
const DEFAULTS: Bindings = {
  up: ['KeyW'], left: ['KeyA'], down: ['KeyS'], right: ['KeyD'],
  use: ['KeyE', 'Mouse0', 'Pad0'], lantern: ['KeyF', 'Pad2'], bell: ['Space', 'Pad3'],
  veil: ['ShiftLeft', 'ShiftRight', 'Mouse2', 'Pad6'], raise: ['KeyC', 'ControlLeft', 'Mouse1', 'Pad7'],
  rotR: ['KeyR', 'WheelDown', 'Pad5'], rotL: ['Shift+KeyR', 'KeyQ', 'WheelUp', 'Pad4'], flip: ['KeyT', 'Pad11'],
  journal: ['Tab', 'Pad8'], pause: [], cancel: [], confirm: [],
  slot1: ['Digit1', 'Numpad1'], slot2: ['Digit2', 'Numpad2'], slot3: ['Digit3', 'Numpad3'], slot4: ['Digit4', 'Numpad4'],
  slotNext: ['Pad15'], slotPrev: ['Pad14'],
};
export const defaultBindings = (): Bindings => structuredClone(DEFAULTS);

const STORE = 'echoes.touches';
export function loadBindings(): Bindings {
  const b = defaultBindings();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, unknown>;
    for (const a of REMAPPABLE) { const v = saved[a]; if (Array.isArray(v) && v.every(c => typeof c === 'string')) b[a] = v as string[]; }
  } catch { /* stockage interdit ou abîmé : on garde les touches d'origine */ }
  return b;
}
export function saveBindings(b: Bindings) {
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(REMAPPABLE.map(a => [a, b[a]])))); } catch { /* navigation privée */ }
}

/** Codes qu'on refuse d'attribuer : ils servent à sortir des menus. */
const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'Pad9', 'Pad12', 'Pad13', 'Pad14', 'Pad15', 'Pad16', 'MetaLeft', 'MetaRight', 'ContextMenu', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/**
 * Attribue `code` à `action`. Seule la même famille est remplacée (changer la touche ne touche ni la souris ni la manette).
 * Si le code servait ailleurs, l'autre action reçoit l'ancien : rien ne reste jamais sans commande.
 */
export function rebind(b: Bindings, action: Action, code: string): boolean {
  if (RESERVED.has(code)) return false;
  const fam = family(code), old = b[action].filter(c => family(c) === fam);
  if (old.includes(code) && old.length === 1) return true;
  for (const other of REMAPPABLE) {
    if (other === action || !b[other].includes(code)) continue;
    const kept = b[other].filter(c => c !== code), swap = old.find(c => c !== code);
    b[other] = kept.some(c => family(c) === fam) || !swap ? kept : [swap, ...kept];
  }
  // l'ordre clavier, souris, manette compte : la première touche est celle que l'on dessine
  const rank = { key: 0, mouse: 1, pad: 2 };
  b[action] = [code, ...b[action].filter(c => family(c) !== fam)].sort((x, y) => rank[family(x)] - rank[family(y)]);
  return true;
}
