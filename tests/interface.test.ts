/** Les menus et les gestes maintenus, avec un vrai clavier : chaque ligne s'atteint par son nom, l'ordre peut changer. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action } from '../src/core/types';
import { createInput, type GameInput } from '../src/input/input';
import { Buf } from '../src/ui/gfx';
import { keyName } from '../src/ui/icons';
import { Journal } from '../src/ui/journal';
import { Livre } from '../src/ui/livre';
import { Menus, ROWS, rowY, type PageId } from '../src/ui/menus';
import { loadOptions, type Options } from '../src/ui/options';
import { tr } from '../src/ui/strings';
import { VIEW_H } from '../src/core/types';
import { quietAudio } from '../src/world/quiet';
import { play } from './world.kit';

/** Un navigateur réduit à ses évènements. */
let page: EventTarget, toile: { getBoundingClientRect(): object; contains(): boolean };
const evenement = (type: string, o: object) => { const e = new Event(type, { cancelable: true }); Object.defineProperty(e, 'target', { value: toile }); page.dispatchEvent(Object.assign(e, { key: '', clientX: 0, clientY: 0, movementX: 0, movementY: 0, ...o })); };
const touche = (code: string, bas: boolean) => { evenement(bas ? 'keydown' : 'keyup', { code }); };
beforeEach(() => {
  page = new EventTarget(); toile = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }), contains: () => false };
  vi.stubGlobal('window', Object.assign(page, { focus() { /* rien */ } })); vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true, fullscreenEnabled: true })); vi.stubGlobal('HTMLElement', class {}); vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal('innerWidth', 1440); vi.stubGlobal('innerHeight', 810); vi.stubGlobal('devicePixelRatio', 1);
});
afterEach(() => { vi.unstubAllGlobals(); });
const brancher = (): GameInput => { const i = createInput(); i.attach(toile as unknown as HTMLElement, (x, y) => ({ x, y })); return i; };

describe('le petit livre', () => {
  it('sa touche ne se montre que lorsqu\'elle peut l\'ouvrir', () => {
    const l = new Livre(brancher(), loadOptions(), () => true, () => true); let pris = true, pages: string[] = [], b = new Buf(); const va = (s: number) => { for (let i = 0; i < s * 60; i++) { l.watch(pages, pris, false); l.update(1 / 60); b.clear(); l.draw(b); } };
    /** ce qui est peint dans cette bande : le livre fermé est à droite, sa touche à gauche */
    const peint = (de: number, a: number) => { let n = 0; for (let y = 200; y < 270; y++) for (let x = de; x < a; x++) if (b.get(x, y)) n++; return n; };
    va(.1); pages = ['a']; va(1.6); expect(peint(442, 470)).toBeGreaterThan(200); va(3); expect(peint(400, 480)).toBe(0); va(20); expect(peint(400, 480)).toBe(0);
    pris = false; va(2); expect(peint(442, 470)).toBeGreaterThan(200); expect(peint(400, 438)).toBeGreaterThan(40); va(9); expect(peint(400, 438)).toBe(0); expect(peint(442, 470)).toBeGreaterThan(20);
  });
  it('le livre attend sans fin, sa touche non : elle s\'efface après un moment, et revient au dessin suivant', () => {
    const l = new Livre(brancher(), loadOptions(), () => true, () => false), b = new Buf(); let pages = ['a']; const va = (s: number) => { for (let i = 0; i < s * 60; i++) { l.watch(pages, false, false); l.update(1 / 60); b.clear(); l.draw(b); } }, peint = (de: number, a: number) => { let n = 0; for (let y = 200; y < 270; y++) for (let x = de; x < a; x++) if (b.get(x, y)) n++; return n; };
    va(6); expect(peint(400, 438)).toBeGreaterThan(40); va(20); expect(peint(400, 438)).toBe(0); expect(peint(442, 470)).toBeGreaterThan(20); pages = ['a', 'b']; va(5); expect(peint(400, 438)).toBeGreaterThan(40);
  });
});

describe('le livre ouvert', () => {
  it('au bout, la page se soulève, on l\'entend, puis l\'autre coin répond : les pages sont de ce côté-là', () => {
    const sons: string[] = [], i = brancher(), j = new Journal(i, quietAudio(sons), () => {}); const dessins = ['temoin', 'echelle', 'veilleur', 'laveuses']; for (const d of dessins) j.known.add(d); j.show(dessins); const va = (s: number) => { for (let k = 0; k < s * 60; k++) { i.update(); j.update(1 / 60); } };
    const etat = j as unknown as { spread: number; last: number; nudge: number }; va(1); const droite = () => { touche('ArrowRight', true); va(.05); touche('ArrowRight', false); }; for (let k = 0; k < 4 && etat.spread < etat.last; k++) { droite(); va(1); }
    expect(etat.spread).toBe(etat.last); expect(etat.last).toBeGreaterThan(0); const n = sons.length; droite(); expect(etat.nudge).toBeGreaterThan(.4); expect(sons.slice(n)).toEqual(['touch']); let gauche = 0; for (let k = 0; k < 40; k++) { va(1 / 60); gauche = Math.min(gauche, etat.nudge); } expect(gauche).toBeLessThan(-.5); va(1.5); expect(Math.abs(etat.nudge)).toBeLessThan(.05);
  });
  it('la touche du livre se lit par son nom', () => { expect(keyName('Tab', brancher())).toBe('Tab'); });
});

describe('les menus', () => {
  const ouvrir = (id: PageId) => {
    const input = brancher(), options: Options = loadOptions(), changes: Options[] = [], m = new Menus(input, quietAudio(), options, () => { changes.push({ ...options }); });
    const pas = (n = 1) => { let r: string | null = null; for (let i = 0; i < n; i++) { input.update(); r = m.update(1 / 60) ?? r; } return r; };
    const appui = (code: string) => { touche(code, true); const r = pas(2); touche(code, false); return pas(2) ?? r; };
    const aller = (id: string, de = 0) => { const rang = ROWS[m.page!].findIndex(l => l.id === id); expect(rang, id).toBeGreaterThanOrEqual(0); for (let i = de; i < rang; i++) appui('ArrowDown'); return rang; };
    m.push(id); pas(3); return { m, input, options, changes, appui, aller, pas };
  };
  it('de chaque ligne des options, Échap revient en arrière sans rien changer', () => {
    for (const l of ROWS.options) { const { m, changes, appui, aller } = ouvrir('pause'); aller('options'); appui('Enter'); expect(m.page).toBe('options'); aller(l.id); appui('Escape'); expect(m.page, l.id).toBe('pause'); expect(changes, l.id).toEqual([]); }
  });
  it('chaque réglage change, et lui seul', () => {
    for (const l of ROWS.options) {
      const nom = l.slider ?? l.toggle ?? l.choice; if (!nom) continue;
      const { options, appui, aller } = ouvrir('options'), avant = { ...options }; aller(l.id); appui('ArrowRight'); const apres = { ...options };
      expect(apres[nom], l.id).not.toEqual(avant[nom]); expect({ ...apres, [nom]: null }).toEqual({ ...avant, [nom]: null });
    }
  });
  it('un curseur se règle à la souris, et le suit quand elle glisse', () => {
    const { options, pas } = ouvrir('options'), y = rowY('options', ROWS.options.findIndex(l => l.id === 'music')) + 5, va = (x: number, type = 'pointermove') => { evenement(type, { clientX: x, clientY: y, movementX: 5, button: 0 }); pas(); };
    va(300); va(300, 'mousedown'); va(272); const bas = options.music; expect(bas).toBeLessThan(.4); va(335); expect(options.music).toBeGreaterThan(bas); va(335, 'mouseup'); const v = options.music; va(272); expect(options.music).toBe(v);
  });
  it('toutes les pages tiennent dans l\'image, et tous leurs mots existent dans les deux langues', () => {
    for (const p of Object.keys(ROWS) as PageId[]) ROWS[p].forEach((l, i) => { expect(rowY(p, i), `${p}/${l.id}`).toBeLessThan(VIEW_H - 12); if (i) expect(rowY(p, i) - rowY(p, i - 1)).toBeGreaterThanOrEqual(14); for (const g of ['fr', 'en'] as const) expect(tr(g, l.label), l.label).toBeTruthy(); });
  });
});

describe('gestes maintenus', () => {
  const HELD = ['veil', 'raise'] as const, suite = (i: GameInput, a: Action, n = 1) => { let r = ''; for (let k = 0; k < n; k++) { i.update(); r += i.pressed(a) ? 'P' : i.released(a) ? 'R' : i.held(a) ? 'h' : '.'; } return r; };
  it('« tenir » : le geste dure ce que dure l\'appui', () => { const i = brancher(); touche('KeyC', true); expect(suite(i, 'raise', 4)).toBe('Phhh'); touche('KeyC', false); expect(suite(i, 'raise', 3)).toBe('R..'); });
  it('« un appui » : le premier tient, le second lâche et ne compte pour rien d\'autre', () => {
    const i = brancher(); i.latch = true; for (const [bref, dur] of [[1, 1], [4, 9]]) { touche('KeyC', true); const a = suite(i, 'raise', bref); touche('KeyC', false); expect(a + suite(i, 'raise', 5)).toMatch(/^Ph+$/); touche('KeyC', true); const b = suite(i, 'raise', dur); touche('KeyC', false); expect(b + suite(i, 'raise', 5)).toMatch(/^R\.+$/); }
  });
  it('voiler lâche ce qui était levé, et l\'inverse ; courir reste un geste tenu', () => {
    const i = brancher(); i.latch = true; const tape = (c: string) => { touche(c, true); i.update(); touche(c, false); i.update(); i.update(); return HELD.filter(a => i.held(a)); };
    i.rebind('veil', 'KeyV'); expect(tape('KeyC')).toEqual(['raise']); expect(tape('KeyV')).toEqual(['veil']); expect(tape('KeyC')).toEqual(['raise']); expect(tape('KeyC')).toEqual([]);
    touche('ShiftLeft', true); i.update(); expect(i.held('sprint')).toBe(true); touche('ShiftLeft', false); i.update(); expect(i.held('sprint')).toBe(false);
  });
  it('rien ne reste tenu après un écran, ni si l\'on revient à « tenir »', () => { const i = brancher(); i.latch = true; touche('KeyC', true); i.update(); touche('KeyC', false); i.clear(); i.update(); expect(i.held('raise')).toBe(false); touche('KeyC', true); i.update(); touche('KeyC', false); i.latch = false; i.update(); expect(i.held('raise')).toBe(false); });
  it('les robots gardent leurs gestes', () => { const i = brancher(); i.latch = true; i.inject('raise', true); i.update(); expect(i.held('raise')).toBe(true); i.inject('raise', false); i.update(); expect(i.held('raise')).toBe(false); });
  it('en jeu : une montée par premier appui, jamais une de plus en baissant', () => {
    const signes: unknown[] = [], g = play({ level: { onSignal: () => { signes.push(1); } } }), i = g.input as GameInput; i.attach(toile as unknown as HTMLElement, (x, y) => ({ x, y })); i.latch = true;
    const tape = (n: number) => { touche('KeyC', true); g.robot.step(3); touche('KeyC', false); g.robot.step(n); };
    tape(90); expect(g.world.player.raised).toBe(true); tape(150); expect(g.world.player.raised).toBe(false); expect(signes.length).toBe(0);
    for (let k = 0; k < 4; k++) tape(26); g.robot.step(60); expect(signes.length).toBe(1); expect(g.world.player.raised).toBe(false);
  });
});

describe('ne plus toucher à rien', () => {
  const attendre = (i: GameInput, s: number, f?: (k: number) => void) => { for (let k = 0; k < s * 60; k++) { f?.(k); i.update(); } return i.idle; };
  it('compte les secondes, et repart de zéro à chaque vrai geste', () => { const i = brancher(); expect(attendre(i, 5)).toBeCloseTo(5, 1); touche('KeyW', true); expect(attendre(i, 3)).toBe(0); touche('KeyW', false); expect(attendre(i, 2)).toBeCloseTo(2, 1); evenement('mousedown', { button: 0 }); evenement('mouseup', { button: 0 }); expect(attendre(i, 1)).toBeCloseTo(1, 1); });
  it('une souris qui tremble ne compte pas, une souris qu\'on bouge si', () => {
    const i = brancher(); attendre(i, 2); expect(attendre(i, 6, k => { evenement('pointermove', { clientX: 241 + k % 3, clientY: 135 + k % 2, movementX: 1 }); })).toBeGreaterThan(5);
    expect(attendre(i, 1, k => { evenement('pointermove', { clientX: 240 + k, clientY: 135, movementX: 1 }); })).toBeLessThan(.3);
  });
  it('un stick qui dérive ne compte pas, un stick poussé si', () => {
    const pad = { id: 'x', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; vi.stubGlobal('navigator', { language: 'fr', getGamepads: () => [pad] });
    const i = brancher(); pad.axes[0] = .9; attendre(i, .1); expect(i.device).toBe('pad'); pad.axes[0] = .2; pad.axes[3] = -.15; expect(attendre(i, 6)).toBeCloseTo(6, 1); pad.axes[1] = .4; expect(attendre(i, 1)).toBe(0);
  });
  it('un robot qui agit compte pour un geste', () => { const i = brancher(); attendre(i, 2); i.inject('raise', true); i.inject('raise', false); expect(attendre(i, .1)).toBeLessThan(.2); });
});
