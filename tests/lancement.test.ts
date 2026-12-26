/** Le lancement : le son d'abord, une arrivée qu'un clic ne coupe pas, et un menu qui suit la souris dès sa première image. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../src/core/types';
import { createInput } from '../src/input/input';
import { oublier, PASSE, retenir } from '../src/input/passe';
import { IVORY } from '../src/ui/gfx';
import { createUI } from '../src/ui/index';
import { quietAudio } from '../src/world/quiet';

const DT = 1 / 60, W = 480;
/** le navigateur, réduit à ce que le lancement en voit ; `permis` : le son peut sortir sans geste (programme Windows) */
function lancer({ permis = false, manette = false } = {}) {
  const page = new EventTarget(), toile = { width: 0, height: 0, style: {} as Record<string, string>, getContext: () => ({ putImageData: (i: { data: Uint8ClampedArray }) => { image = new Uint32Array(i.data.buffer); } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }), contains: () => false }; let image: Uint32Array = new Uint32Array(W * 270);
  const active = { hasBeenActive: false }; vi.stubGlobal('window', Object.assign(page, { focus() { /* rien */ }, close() { /* rien */ } }, permis ? { bureau: {} } : {}));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true, fullscreenEnabled: false, fullscreenElement: null })); vi.stubGlobal('HTMLElement', class {}); vi.stubGlobal('ImageData', class { constructor(public data: Uint8ClampedArray) {} });
  const boutons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); vi.stubGlobal('navigator', { language: 'fr-FR', userActivation: active, getGamepads: () => manette ? [{ index: 0, id: 'xbox', connected: true, buttons: boutons, axes: [0, 0, 0, 0] }] : [] });
  // le contexte audio d'un navigateur : la demande reste en suspens tant que rien ne l'autorise
  const journal: string[] = []; let ouvert = permis, reveils: (() => void)[] = [];
  const audio: AudioEngine = { ...quietAudio(journal), get sonne() { return ouvert; }, unlock: () => { if (permis || active.hasBeenActive || boutons.some(b => b.pressed)) { ouvert = true; reveils.forEach(f => { f(); }); reveils = []; } return ouvert ? Promise.resolve() : new Promise<void>(ok => { reveils.push(ok); }); } };
  const input = createInput(), ui = createUI({ canvas: toile as unknown as HTMLCanvasElement, input, audio }); input.attach(toile as unknown as HTMLElement, (x, y) => ({ x, y }));
  const ev = (type: string, o: object = {}) => { const e = new Event(type, { cancelable: true }); Object.defineProperty(e, 'target', { value: toile }); page.dispatchEvent(Object.assign(e, { key: '', clientX: 240, clientY: 135, movementX: 5, movementY: 5, ...o })); };
  const pas = async (s = DT) => { for (let i = 0; i < Math.max(1, Math.round(s * 60)); i++) { input.update(); ui.updateTitle(DT); if (i % 20 === 0) await Promise.resolve(); } ui.drawTitle(); };
  const souris = (x: number, y: number) => { ev('pointermove', { clientX: x, clientY: y }); };
  const clic = async (x = 240, y = 135, tenu = .1) => { active.hasBeenActive = true; const o = { clientX: x, clientY: y, button: 0 }; ev('pointerdown', o); ev('mousedown', o); await pas(tenu); ev('pointerup', o); ev('mouseup', o); await pas(); };
  const touche = async (code: string, tenue = .1) => { if (code !== 'Escape') active.hasBeenActive = true; ev('keydown', { code }); await pas(tenue); ev('keyup', { code }); await pas(); };
  /** ordonnée moyenne de la ligne allumée du menu, null s'il n'y en a pas */
  const ligne = () => { let s = 0, n = 0; for (let y = 146; y < 250; y++) for (let x = 47; x < 130; x++) if (image[y * W + x] === IVORY) { s += y; n++; } return n > 12 ? s / n : null; };
  /** la touche qui passe, au coin de l'image */
  const coin = () => { let n = 0; for (let y = 240; y < 262; y++) for (let x = 430; x < 470; x++) if (image[y * W + x]! >>> 24) n++; return n > 100; };
  const ouvrir = () => { ui.openTitle({ canContinue: false, chapters: [true, true], enRoute: [] }); };
  return { ui, input, journal, pas, souris, clic, touche, ligne, coin, ouvrir, boutons, active, noir: () => ui.titleScene() === null, ouvert: () => ouvert };
}
/** milieu de la ligne `i` du menu (cinq lignes) */
const Y = (i: number) => 160 + i * 17 + 4;
const LONG = 3.6;
beforeEach(() => { oublier(); vi.stubGlobal('localStorage', undefined); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('le son', () => {
  it('dans le programme, tout part seul : ni geste, ni attente', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(); expect(j.ouvert()).toBe(true); expect(j.noir()).toBe(false); await j.pas(LONG); expect(j.ligne()).not.toBeNull(); expect(j.journal).toContain('lantern_light'); });
  it('dans un navigateur, rien ne se joue muet : l\'arrivée attend le premier geste, qui ouvre le son', async () => {
    const j = lancer(); j.ouvrir(); await j.pas(30); expect(j.noir()).toBe(true); expect(j.ouvert()).toBe(false); await j.clic(); expect(j.ouvert()).toBe(true); expect(j.noir()).toBe(false); expect(j.journal).toContain('ui_ok'); expect(j.ligne()).toBeNull(); await j.pas(LONG); expect(j.ligne()).not.toBeNull();
  });
  it('Échap ne vaut pas un geste pour le navigateur : on attend toujours', async () => { const j = lancer(); j.ouvrir(); await j.pas(1); await j.touche('Escape'); await j.pas(1); expect(j.noir()).toBe(true); await j.touche('KeyE'); expect(j.noir()).toBe(false); });
  it('un bouton de manette ouvre aussi', async () => { const j = lancer({ manette: true }); j.ouvrir(); await j.pas(1); j.boutons[0]!.pressed = true; await j.pas(.1); j.boutons[0]!.pressed = false; await j.pas(.1); expect(j.noir()).toBe(false); });
});

describe('l\'arrivée', () => {
  /** secondes jusqu'au menu, `geste` répété toutes les demi-secondes */
  const duree = async (geste: (j: ReturnType<typeof lancer>) => Promise<void>) => { const j = lancer({ permis: true }); j.ouvrir(); let t = 0; j.ui.titleScene(); while (j.ligne() === null && t < 8) { await geste(j); await j.pas(.1); t += .1; } return { t, j }; };
  it('ni clic, ni touche, ni clic gardé ne la raccourcit, vue ou non', async () => {
    for (const vue of [false, true]) { oublier(); if (vue) retenir('accueil'); const nu = (await duree(async () => {})).t; oublier(); if (vue) retenir('accueil'); expect(nu).toBeGreaterThan(3);
      const pas = 7; for (const g of [(j: ReturnType<typeof lancer>) => j.clic(240, 135, DT), (j: ReturnType<typeof lancer>) => j.touche('Space', DT), (j: ReturnType<typeof lancer>) => j.touche('Enter', DT), (j: ReturnType<typeof lancer>) => j.touche('Escape', DT)]) { if (!vue) oublier(); let n = 0; const { t } = await duree(async j => { if (n++ % pas === 0) await g(j); }); expect(t).toBeGreaterThan(nu - .5); } }
  });
  it('Échap gardée une seconde la passe, seulement si elle a déjà été vue ; la touche se montre alors', async () => {
    const j = lancer({ permis: true }); j.ouvrir(); await j.pas(.2); await j.touche('Escape', 1.6); await j.pas(.4); expect(j.ligne()).toBeNull(); expect(j.coin()).toBe(false);
    oublier(); retenir('accueil'); const k = lancer({ permis: true }); k.ouvrir(); await k.pas(.2); await k.clic(); await k.pas(.3); expect(k.coin()).toBe(true); await k.touche('Escape', PASSE.tenir + .05); await k.pas(.8); expect(k.ligne()).not.toBeNull();
  });
  it('passée, la vue descend vite mais sans saut', async () => { retenir('accueil'); const j = lancer({ permis: true }); j.ouvrir(); await j.pas(.2); let y = j.ui.titleScene()!.cam.y, pire = 0; const t = j.touche('Escape', 1.6); await t; const k = lancer({ permis: true }); k.ouvrir(); await k.pas(.3); y = k.ui.titleScene()!.cam.y; k.input.inject('cancel', true); for (let i = 0; i < 130; i++) { await k.pas(); const c = k.ui.titleScene()!.cam.y; pire = Math.max(pire, Math.abs(c - y)); y = c; } expect(pire).toBeLessThanOrEqual(5); expect(y).toBeGreaterThan(55); });
  it('de retour du jeu, elle est courte, et ne saute pas non plus', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(LONG); j.ouvrir(); await j.pas(); let y = j.ui.titleScene()!.cam.y, pire = 0; for (let i = 0; i < 100; i++) { await j.pas(); const c = j.ui.titleScene()!.cam.y; pire = Math.max(pire, Math.abs(c - y)); y = c; } expect(pire).toBeLessThanOrEqual(2); expect(j.ligne()).not.toBeNull(); });
});

describe('le menu et la souris', () => {
  it('la ligne sous une souris immobile est allumée dès que les lignes se montrent, et le clic marche aussitôt', async () => {
    const j = lancer({ permis: true }); j.ouvrir(); await j.pas(1); j.souris(80, Y(2)); await j.pas(1); let t = 0; while (j.ligne() === null && t++ < 300) await j.pas(); expect(j.ligne()!).toBeGreaterThan(Y(2) - 6); expect(j.ligne()!).toBeLessThan(Y(2) + 6); await j.clic(80, Y(2)); expect(j.journal).toContain('ui_ok');
  });
  it('un mouvement se voit à l\'image suivante, du premier au dernier instant', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(LONG); await j.pas(.2); for (let n = 0; n < 40; n++) { const i = n * 7 % 5; j.souris(70 + n % 3, Y(i)); await j.pas(); expect(Math.abs(j.ligne()! - Y(i)), `${n}`).toBeLessThan(6); } });
  it('au clavier, une souris oubliée sur une ligne ne reprend pas la main', async () => { const j = lancer({ permis: true }); j.ouvrir(); await j.pas(LONG); j.souris(80, Y(4)); await j.pas(); for (let i = 0; i < 3; i++) await j.touche('ArrowDown'); expect(Math.abs(j.ligne()! - Y(2))).toBeLessThan(6); await j.touche('Enter'); await j.pas(.5); await j.touche('Escape'); await j.pas(.6); expect(Math.abs(j.ligne()! - Y(2))).toBeLessThan(6); });
});
