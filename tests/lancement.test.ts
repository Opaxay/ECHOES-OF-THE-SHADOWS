/** Le lancement : le son d'abord, une arrivée que rien ne coupe, un mur éteint qui attend la cloche, et un menu qui suit la souris dès sa première image. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action, AudioEngine } from '../src/core/types';
import { createInput } from '../src/input/input';
import { IVORY } from '../src/ui/gfx';
import { createUI } from '../src/ui/index';
import { quietAudio } from '../src/world/quiet';

const DT = 1 / 60, W = 480;
/** le navigateur, réduit à ce que le lancement en voit ; `permis` : le son peut sortir sans geste (programme Windows) */
function lancer({ permis = false, manette = false } = {}) {
  const page = new EventTarget(), toile = { width: 0, height: 0, style: {} as Record<string, string>, getContext: () => ({ putImageData: (i: { data: Uint8ClampedArray }) => { image = new Uint32Array(i.data.buffer); } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }), contains: () => false }; let image: Uint32Array = new Uint32Array(W * 270), partie: unknown = null;
  const active = { hasBeenActive: false }; vi.stubGlobal('window', Object.assign(page, { focus() { /* rien */ }, close() { /* rien */ } }, permis ? { bureau: {} } : {}));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true, fullscreenEnabled: false, fullscreenElement: null })); vi.stubGlobal('HTMLElement', class {}); vi.stubGlobal('ImageData', class { constructor(public data: Uint8ClampedArray) {} });
  const boutons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); vi.stubGlobal('navigator', { language: 'fr-FR', userActivation: active, getGamepads: () => manette ? [{ index: 0, id: 'xbox', connected: true, buttons: boutons, axes: [0, 0, 0, 0] }] : [] });
  // le contexte audio d'un navigateur : la demande reste en suspens tant que rien ne l'autorise
  const journal: string[] = []; let ouvert = permis, reveils: (() => void)[] = [];
  const audio: AudioEngine = { ...quietAudio(journal), get sonne() { return ouvert; }, unlock: () => { if (permis || active.hasBeenActive || boutons.some(b => b.pressed)) { ouvert = true; reveils.forEach(f => { f(); }); reveils = []; } return ouvert ? Promise.resolve() : new Promise<void>(ok => { reveils.push(ok); }); } };
  const input = createInput(), ui = createUI({ canvas: toile as unknown as HTMLCanvasElement, input, audio }); input.attach(toile as unknown as HTMLElement, (x, y) => ({ x, y }));
  const ev = (type: string, o: object = {}) => { const e = new Event(type, { cancelable: true }); Object.defineProperty(e, 'target', { value: toile }); page.dispatchEvent(Object.assign(e, { key: '', clientX: 240, clientY: 135, movementX: 5, movementY: 5, ...o })); };
  const pas = async (s = DT) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { input.update(); partie ??= ui.updateTitle(DT); if (i % 20 === 0) await Promise.resolve(); } ui.drawTitle(); };
  const souris = (x: number, y: number) => { ev('pointermove', { clientX: x, clientY: y }); };
  const clic = async (x = 240, y = 135, tenu = .1) => { active.hasBeenActive = true; const o = { clientX: x, clientY: y, button: 0 }; ev('pointerdown', o); ev('mousedown', o); await pas(tenu); ev('pointerup', o); ev('mouseup', o); await pas(); };
  const touche = async (code: string, tenue = .1) => { if (code !== 'Escape') active.hasBeenActive = true; ev('keydown', { code }); await pas(tenue); ev('keyup', { code }); await pas(); };
  /** l'invitation à sonner : des lettres là où viendra la première ligne, et rien en dessous */
  const appel = () => { let n = 0, bas = 0; for (let y = 146; y < 250; y++) for (let x = 47; x < 150; x++) if (image[y * W + x]! >>> 24) { if (y < 176) n++; else bas++; } return n > 150 && !bas; };
  /** le titre de la pause, en haut au milieu : il y a encore quelque chose de peint là où l'arrivée ne met rien */
  const murs = () => { let n = 0; for (let y = 150; y < 240; y++) for (let x = 300; x < 470; x++) if (image[y * W + x]! >>> 24) n++; return n > 1000; };
  /** ordonnée moyenne de la ligne allumée du menu ; null s'il n'y en a pas, ou si ce n'est que l'invitation ou l'onde qui passe (haute de tout le mur) */
  const ligne = () => { let s = 0, n = 0, haut = 999, bas = 0; for (let y = 146; y < 250; y++) for (let x = 47; x < 130; x++) if (image[y * W + x] === IVORY) { s += y; n++; haut = Math.min(haut, y); bas = y; } return n > 12 && bas - haut < 16 && !appel() ? s / n : null; };
  /** l'arrivée entière, la cloche, et le menu */
  const menu = async () => { await pas(LONG); await touche('Space'); await pas(1.3); };
  const ouvrir = () => { ui.openTitle({ canContinue: false, chapters: [true, true], enRoute: [] }); };
  return { murs, ui, input, journal, pas, souris, clic, touche, ligne, appel, menu, ouvrir, boutons, active, noir: () => ui.titleScene() === null, partie: () => partie, ouvert: () => ouvert };
}
/** milieu de la ligne `i` du menu (cinq lignes) */
const Y = (i: number) => 160 + i * 17 + 4;
const LONG = 3.6;
beforeEach(() => { vi.stubGlobal('localStorage', undefined); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('le son', () => {
  it('dans le programme, la musique et l\'arrivée partent seules : ni geste, ni attente', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(); expect(j.ouvert()).toBe(true); expect(j.noir()).toBe(false); await j.pas(LONG); expect(j.appel()).toBe(true); });
  it('dans un navigateur, rien ne se joue muet : l\'arrivée attend le premier geste, qui ouvre le son', async () => {
    const j = lancer(); j.ouvrir(); await j.pas(30); expect(j.noir()).toBe(true); expect(j.ouvert()).toBe(false); await j.clic(); expect(j.ouvert()).toBe(true); expect(j.noir()).toBe(false); expect(j.journal).toContain('ui_ok'); expect(j.appel()).toBe(false); await j.pas(LONG); expect(j.appel()).toBe(true);
  });
  it('Espace vaut comme premier geste, sans sonner pour autant', async () => { const j = lancer(); j.ouvrir(); await j.pas(1); await j.touche('Space'); expect(j.noir()).toBe(false); await j.pas(LONG + 2); expect(j.appel()).toBe(true); expect(j.journal).not.toContain('bell'); });
  it('Échap ne vaut pas un geste pour le navigateur : on attend toujours', async () => { const j = lancer(); j.ouvrir(); await j.pas(1); await j.touche('Escape'); await j.pas(1); expect(j.noir()).toBe(true); await j.touche('KeyE'); expect(j.noir()).toBe(false); });
  it('un bouton de manette ouvre aussi', async () => { const j = lancer({ manette: true }); j.ouvrir(); await j.pas(1); j.boutons[0]!.pressed = true; await j.pas(.1); j.boutons[0]!.pressed = false; await j.pas(.1); expect(j.noir()).toBe(false); });
});

describe('le retour au titre', () => {
  it('la pause d\'où l\'on vient s\'efface aussitôt : elle ne reste pas peinte sur l\'arrivée', async () => {
    const j = lancer({ permis: true }), pause = async () => { j.ui.openPause(); for (let i = 0; i < 30; i++) { j.input.update(); expect(j.ui.update(DT)).toBeNull(); } let r: string | null = null; j.input.inject('up', true); j.input.update(); j.ui.update(DT); j.input.inject('up', false); j.input.inject('confirm', true); j.input.update(); r = j.ui.update(DT); j.input.inject('confirm', false); expect(r).toBe('title'); };
    // le mur de la pause cachait tout jusqu'à la flamme : une seconde de trop d'habitude, et sans fin si l'accueil attendait la cloche
    await pause(); j.ouvrir(); await j.pas(.3); expect(j.noir()).toBe(false); expect(j.murs()).toBe(false);
  });
});

describe('l\'arrivée', { timeout: 60_000 }, () => {
  type Jeu = ReturnType<typeof lancer>;
  /** la vue, image par image, pendant que `geste` insiste ; l'instant où elle est posée */
  const arrivee = async (geste: (j: Jeu, i: number) => Promise<void>) => { const j = lancer({ permis: true }); j.ouvrir(); const vue: number[] = []; for (let i = 0; i < 260; i++) { await geste(j, i); await j.pas(); vue.push(j.ui.titleScene()!.cam.y); } return { j, vue }; };
  const presse = (a: Action) => (j: Jeu, i: number) => { j.input.inject(a, i > 20 && i < 170); return Promise.resolve(); };
  it('rien ne la coupe ni ne la presse : ni clic, ni touche, gardés ou répétés', async () => {
    const nue = (await arrivee(() => Promise.resolve())).vue;
    for (const a of ['cancel', 'confirm', 'use', 'bell', 'pause', 'lantern'] as Action[]) { const { j, vue } = await arrivee(presse(a)); expect(vue, a).toEqual(nue); expect(j.ligne(), a).toBeNull(); expect(j.journal, a).not.toContain('bell'); }
    const { j, vue } = await arrivee(async (j, i) => { if (i % 25 === 5) { j.active.hasBeenActive = true; j.input.inject('use', true); } if (i % 25 === 9) j.input.inject('use', false); await Promise.resolve(); }); expect(vue).toEqual(nue); expect(j.ligne()).toBeNull();
  });
  it('posée, elle attend sans fin, et ni clic, ni Entrée, ni A, ni Échap n\'y changent rien', async () => {
    const j = lancer({ permis: true, manette: true }); j.ouvrir(); await j.pas(LONG); await j.clic(80, Y(0)); await j.touche('Enter'); await j.touche('KeyF'); await j.touche('Escape', 1.5); j.boutons[0]!.pressed = true; await j.pas(.2); j.boutons[0]!.pressed = false; await j.pas(40); expect(j.appel()).toBe(true); expect(j.ligne()).toBeNull(); expect(j.journal).not.toContain('bell');
  });
  it('Espace : sa cloche sonne, une fois, seule ; puis la flamme, puis le menu', async () => {
    const j = lancer({ permis: true }); j.ouvrir(); await j.pas(LONG); const avant = j.journal.length; expect(j.ui.titleScene()!.lights.some(l => l.id === 'lanterne')).toBe(false); await j.touche('Space'); expect(j.journal.slice(avant)).toEqual(['bell']); expect(j.ui.titleScene()!.lights.some(l => l.id === 'onde')).toBe(true); expect(j.ligne()).toBeNull();
    await j.pas(1.3); expect(j.journal.slice(avant)).toEqual(['bell']); expect(j.ui.titleScene()!.lights.some(l => l.id === 'lanterne')).toBe(true); expect(Math.abs(j.ligne()! - Y(0))).toBeLessThan(6);
  });
  it('un second appui trop vif ne choisit rien dans le menu', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(LONG); for (let i = 0; i < 8; i++) await j.touche('Space', .05); expect(j.partie()).toBeNull(); });
  it('la touche choisie par le joueur, ou B à la manette', async () => {
    const j = lancer({ permis: true }); expect(j.input.rebind('bell', 'KeyG')).toBe(true); j.ouvrir(); await j.pas(LONG); await j.touche('Space'); await j.pas(1.5); expect(j.ligne()).toBeNull(); await j.touche('KeyG'); await j.pas(1.3); expect(j.ligne()).not.toBeNull();
    const k = lancer({ permis: true, manette: true }); k.ouvrir(); await k.pas(LONG); k.boutons[1]!.pressed = true; await k.pas(.1); k.boutons[1]!.pressed = false; await k.pas(1.4); expect(k.journal).toContain('bell'); expect(k.ligne()).not.toBeNull();
  });
  it('de retour du jeu, elle est courte, ne saute pas, et n\'attend pas la cloche', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.menu(); j.ouvrir(); await j.pas(); let y = j.ui.titleScene()!.cam.y, pire = 0, ondes = 0; for (let i = 0; i < 120; i++) { await j.pas(); ondes += +j.ui.titleScene()!.lights.some(l => l.id === 'onde'); const c = j.ui.titleScene()!.cam.y; pire = Math.max(pire, Math.abs(c - y)); y = c; } expect(pire).toBeLessThanOrEqual(2); expect(ondes).toBe(0); expect(j.ligne()).not.toBeNull(); expect(j.journal.filter(q => q === 'bell').length).toBe(1); });
});

describe('le menu et la souris', () => {
  it('la ligne sous une souris immobile est allumée dès que les lignes se montrent, et le clic marche aussitôt', async () => {
    const j = lancer({ permis: true }); j.ouvrir(); await j.pas(1); j.souris(80, Y(2)); await j.pas(LONG); await j.touche('Space'); let t = 0; while (j.ligne() === null && t++ < 300) await j.pas(); expect(j.ligne()!).toBeGreaterThan(Y(2) - 6); expect(j.ligne()!).toBeLessThan(Y(2) + 6); await j.clic(80, Y(2)); expect(j.journal).toContain('ui_ok');
  });
  it('un mouvement se voit à l\'image suivante, du premier au dernier instant', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.menu(); for (let n = 0; n < 40; n++) { const i = n * 7 % 5; j.souris(70 + n % 3, Y(i)); await j.pas(); expect(Math.abs(j.ligne()! - Y(i)), `${n}`).toBeLessThan(6); } });
  it('au clavier, une souris oubliée sur une ligne ne reprend pas la main', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.menu(); j.souris(80, Y(4)); await j.pas(); for (let i = 0; i < 3; i++) await j.touche('ArrowDown'); expect(Math.abs(j.ligne()! - Y(2))).toBeLessThan(6); await j.touche('Enter'); await j.pas(.5); await j.touche('Escape'); await j.pas(.6); expect(Math.abs(j.ligne()! - Y(2))).toBeLessThan(6); });
});

describe('le générique de fin', { timeout: 60_000 }, () => {
  it('aucune touche, aucun clic ne le passe ni ne l\'abrège', async () => {
    const j = lancer({ permis: true }), duree = (geste: (i: number) => void) => { j.ui.openCredits({}); for (let i = 0; i < 60 * 300; i++) { geste(i); j.input.update(); if (j.ui.update(DT) === 'title') return i; } return -1; };
    const TOUT = ['cancel', 'pause', 'confirm', 'use', 'bell'] as Action[], seul = duree(() => { /* on regarde */ }); expect(seul).toBeGreaterThan(60 * 60);
    const presse = duree(i => { for (const a of TOUT) j.input.inject(a, i % 40 > 30); }); await j.touche('Escape'); expect(Math.abs(presse - seul)).toBeLessThan(90);
  });
});

describe('un lieu ouvert sans passer par le menu', { timeout: 60_000 }, () => {
  // il restait « titre » pour toujours : le registre n'avançait plus, et la scène qui l'attend tenait le héros figé
  it('ferme l\'accueil, et ce qui s\'écrit dans le livre avance', () => {
    const j = lancer({ permis: true }); j.ouvrir(); j.ui.settle(); expect(j.ui.screen).toBeNull(); const attend = j.ui.openRegistre().joue('ouvre').next().value as () => boolean; let n = 0; while (!attend() && n++ < 60 * 40) { j.input.update(); j.ui.update(DT); } expect(attend()).toBe(true);
  });
});
