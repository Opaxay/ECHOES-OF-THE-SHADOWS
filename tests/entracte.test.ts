/** Entre deux chapitres : le passage va jusqu'au bout, son image attend, et seule la cloche ouvre la suite. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action } from '../src/core/types';
import { BANK } from '../src/audio/bank';
import { ACTIONS, createInput } from '../src/input/input';
import { Buf } from '../src/ui/gfx';
import { createUI, type UI } from '../src/ui/index';
import { loadOptions } from '../src/ui/options';
import { Entracte, FICHES } from '../src/ui/passages';
import { griser } from '../src/ui/passages/corps';
import { GRAIN, SOIR, teinte } from '../src/ui/passages/decor';
import { Sept } from '../src/ui/passages/sept';
import { Six } from '../src/ui/passages/six';
import { livreDe } from '../src/levels/livre.depart';
import { ouverture } from '../src/levels/ouverture';
import { EPISODES } from '../src/levels/registry';
import { quietAudio } from '../src/world/quiet';
import { garder } from '../src/world/save';
import { bodies } from './world.kit';

/** les corps livrés, chacune de leurs images réduite à un point : de quoi peindre sans charger les planches */
const POINT = { w: 1, h: 1, data: new Uint8ClampedArray([0, 0, 0, 255]) }, chars = bodies(); for (const c of Object.values(chars)) for (const l of Object.values(c)) for (const f of l!.frames) Object.assign(f, { surface: { albedo: POINT, geo: POINT, mat: POINT }, ax: 0, ay: 0 });
const DT = 1 / 60, AUTRES = ACTIONS.filter(a => a !== 'bell');
/** Un passage, son clavier, et tout ce qu'il fait entendre. */
function passage(n: number) {
  const input = createInput(), sons: { t: number; id: string }[] = [], musique: string[] = []; let t = 0;
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push({ t, id }); }, music: (id: string) => { musique.push(id); } } as unknown as ConstructorParameters<typeof Entracte>[1]['audio'];
  const e = new Entracte(n, { chars, input, audio, options: { ...loadOptions(), lang: 'fr' }, couvert: true });
  const pas = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); t += DT; if (e.update(DT)) return true; } return false; };
  const appuie = (a: Action, s = .1) => { input.inject(a, true); const parti = pas(s); input.inject(a, false); return pas(.05) || parti; };
  return { e, input, sons, musique, pas, appuie, get t() { return t; } };
}

describe.each(FICHES.map((_, n) => n))('le passage %i', n => {
  it('aucune touche ne le coupe ni ne le presse, et rien n\'est retenu de ce qu\'on a appuyé avant la fin', () => {
    const p = passage(n); p.pas(.1); const dur = p.e.passage!.dur; expect(dur).toBeGreaterThan(8); expect(dur).toBeLessThan(18);
    for (let i = 0; p.t < dur - 1.6; i++) expect(p.appuie(ACTIONS[i % ACTIONS.length]!, i % 4 ? .1 : 1.3), `à ${p.t.toFixed(1)} s`).toBe(false);
    expect(p.e.attend).toBe(false); expect(p.sons.some(s => s.id === 'bell')).toBe(false); expect(p.pas(4)).toBe(false); expect(p.e.attend).toBe(true); expect(p.t).toBeGreaterThan(dur);
  });
  it('au bout il attend, une minute s\'il le faut ; il n\'y a que la cloche', () => {
    const p = passage(n); p.pas(p.e.passage?.dur ?? 0); p.pas(20); expect(p.e.attend).toBe(true); const dur = p.e.passage!.dur; expect(p.pas(60)).toBe(false);
    for (const a of AUTRES) expect(p.appuie(a), a).toBe(false); expect(p.appuie('cancel', 1.5)).toBe(false); expect(p.e.attend).toBe(true);
    // pendant l'attente, aucun geste : au plus ce qui bat et s'éteint
    expect(p.sons.filter(s => s.t > dur + .5 && s.id !== 'coeur_bronze')).toEqual([]); expect(p.sons.filter(s => s.t > dur + 8)).toEqual([]);
    const avant = p.t; expect(p.appuie('bell')).toBe(false); expect(p.sons.filter(s => s.id === 'bell')).toHaveLength(1); expect(p.e.attend).toBe(false); expect(p.appuie('bell')).toBe(false); expect(p.pas(4)).toBe(true); expect(p.t - avant).toBeLessThan(3); expect(p.sons.filter(s => s.id === 'bell')).toHaveLength(1);
  });
  it('aucun point ne reste percé : rien du chapitre d\'avant ne se voit au travers', () => {
    const p = passage(n), b = new Buf(); p.pas(1.2); for (let s = 0; s < 18; s += 1.5) { p.e.draw(b); expect(b.px.reduce((a, c) => a + (c >>> 24 < 255 ? 1 : 0), 0), `à ${p.t.toFixed(1)} s`).toBe(0); p.pas(1.5); }
    // et dans la mémoire du décor, aucun ton n'est resté sans valeur
    const nus = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v instanceof Float32Array || v instanceof Float64Array) && v.some(q => q !== q) ? [k] : []); expect(nus(p.e.passage!)).toEqual([]);
  });
  it('tous ses sons existent, et ils se suivent', () => {
    const p = passage(n); p.pas(20); const notes = p.e.passage!.notes; expect(notes.length).toBeGreaterThan(3); for (const [, id] of notes) expect(BANK, id).toHaveProperty(id); expect(notes.map(x => x[0])).toEqual([...notes.map(x => x[0])].sort((a, b) => a - b));
  });
});

describe('le calcul allégé des passages', () => {
  it('la trame toute faite donne la même case que `teinte`, bornes comprises', () => {
    const n = SOIR.length - 1; for (let i = 0; i < 6000; i++) { const t = i / 5000 - .1, x = i % 8, y = (i >> 3) % 8, v = t * n + GRAIN[y << 3 | x]! | 0; expect(SOIR[v < 0 ? 0 : v > n ? n : v]).toBe(teinte(SOIR, t, x, y)); }
  });
  it('le gris gardé en mémoire est celui qu\'on calculerait, et le rouge reste rouge', () => {
    const a = new Buf(), b = new Buf(); for (let i = 0; i < a.px.length; i++) a.px[i] = b.px[i] = (0xff000000 | Math.imul(i, 2654435761) >>> 8) >>> 0; griser(a, 1); griser(b, 1); expect(a.px).toEqual(b.px);
    for (let i = 0; i < 4000; i++) { const u = new Buf(1, 1); u.px[0] = (0xff000000 | Math.imul(i, 2654435761) >>> 8) >>> 0; griser(u, 1); expect(a.px[i]).toBe(u.px[0]); } const r = new Buf(1, 1); r.px[0] = 0xff2020e0; griser(r, 1); expect(r.px[0]).toBe(0xff2020e0);
  });
});

describe('ce qui bouge ne saute pas', () => {
  it('le corbeau du sixième entre par le bord de l\'image', () => {
    const p = new Six(chars.hero, chars.corbeau!) as unknown as { vol(t: number): { x: number } | null }; let t = 0; while (!p.vol(t)) t += DT; let x = p.vol(t)!.x; expect(x).toBeLessThan(-20);
    for (; t < 6; t += DT) { const v = p.vol(t)!; expect(v.x - x, `à ${t.toFixed(2)} s`).toBeLessThan(6); x = v.x; }
  });
  it('la lampe du septième bat sans que toute l\'image s\'allume d\'un coup', () => {
    const p = new Sept(chars.hero, chars.corbeau!), b = new Buf(), clair = () => { p.draw(b); let n = 0; for (const c of b.px) n += c >>> 8 & 255; return n / b.px.length; }; for (let t = 0; t < 5; t += DT) p.step(DT);
    for (let i = 0, a = clair(); i < 75; i++) { p.step(DT); const c = clair(); expect(Math.abs(c - a), `image ${i}`).toBeLessThan(2.5); a = c; }
  });
});

describe('dans le jeu', () => {
  /** Une toile qui ne garde que la dernière image. */
  let vu: Uint32Array; const image = class { constructor(readonly data: Uint8ClampedArray) { /* la mémoire de l'interface */ } };
  beforeEach(() => { vi.stubGlobal('ImageData', image); vi.stubGlobal('window', new EventTarget()); vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, documentElement: {} })); vi.stubGlobal('localStorage', undefined); }); afterEach(() => { vi.unstubAllGlobals(); });
  const ouvrir = () => {
    const input = createInput(), canvas = { style: {}, addEventListener() { /* sans souris */ }, getContext: () => ({ putImageData: (i: { data: Uint8ClampedArray }) => { vu = new Uint32Array(i.data.buffer); } }) } as unknown as HTMLCanvasElement, ui: UI = createUI({ canvas, input, audio: quietAudio(), chars });
    const pas = (s: number, f: () => unknown) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); const r = f(); if (r) return r; } return null; }, appuie = (a: Action, f: () => unknown) => { input.inject(a, true); const r = pas(.1, f); input.inject(a, false); return pas(.1, f) ?? r; };
    return { ui, pas, appuie };
  };
  it('une nouvelle partie, puis la fin de chaque chapitre, mènent au passage de celui qui arrive ; on sonne, et la suite s\'ouvre', () => {
    for (let n = 0; n < FICHES.length; n++) {
      const { ui, pas, appuie } = ouvrir(), va = () => ui.update(DT); ui.endCard({ episode: n, next: true }); expect(ui.screen).toBe('end'); expect(ui.entracte!.n).toBe(n); expect(pas(24, va)).toBeNull(); expect(ui.entracte!.attend).toBe(true); expect(ui.couvre).toBe(true);
      expect(appuie('bell', va) ?? pas(3, va)).toBe('next'); expect(ui.entracte).toBeNull(); expect(ui.screen).toBeNull(); expect(ui.couvre).toBe(false);
    }
  });
  it('un chapitre choisi au titre joue son passage, sur le noir déjà fait ; repris en route, il n\'en joue pas', () => {
    const garde = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => garde.get(k) ?? null, setItem: (k: string, v: string) => { garde.set(k, v); }, removeItem: (k: string) => { garde.delete(k); } });
    for (let n = 0; n < FICHES.length; n++) {
      const neuf = ouverture(n), jamais = ouverture(n, true); expect(neuf.reprise).toBeNull(); expect(jamais.reprise).toBeNull(); if (!neuf.reprise) expect(neuf.avec.journal).toEqual(livreDe(n));
      const e = EPISODES[n]!; garder(n, 'depart', { version: 1, ...e, bag: [], grace: .2, flags: {}, journal: ['chien_balle'], playSeconds: 9 }); garder(n, 'ici', { version: 1, level: e.level, checkpoint: 'plus_loin', bag: [], grace: 0, flags: {}, journal: [], playSeconds: 30 });
      const debut = ouverture(n), route = ouverture(n, true); expect(debut.reprise === null && debut.avec.journal).toEqual(['chien_balle']); expect(route.reprise?.checkpoint).toBe('plus_loin');
      // du titre, l'image n'a pas à s'éteindre une seconde fois : rien du menu ne se revoit
      const { ui, pas } = ouvrir(), va = () => ui.update(DT); ui.endCard({ episode: n, next: true, couvert: true }); expect(ui.couvre).toBe(true); pas(.1, va); expect(ui.entracte!.passage).not.toBeNull(); expect(ui.entracte!.n).toBe(n);
    }
  });
  it('après le dernier, rien ne passe : le carton de fin, et le titre', () => {
    const { ui, pas, appuie } = ouvrir(), va = () => ui.update(DT); ui.endCard({ episode: FICHES.length, next: false }); expect(ui.entracte).toBeNull(); expect(ui.screen).toBe('end'); pas(8, va); expect(appuie('confirm', va) ?? pas(3, va)).toBe('title');
  });
  it('au menu, un chapitre jamais atteint tait son nom', () => {
    const lire = (atteints: number) => {
      const { ui, pas, appuie } = ouvrir(), va = () => { ui.updateTitle(DT); return null; }; ui.openTitle({ canContinue: false, chapters: FICHES.map((_, i) => i < atteints) }); window.dispatchEvent(new Event('keydown')); pas(5, va); /* l'arrivée finie, la cloche allume le menu */ appuie('bell', va); pas(2, va); appuie('down', va); appuie('confirm', va); pas(1, va); ui.drawTitle();
      return FICHES.map((_, i) => { let n = 0; for (let y = 150 + i * 13; y < 160 + i * 13; y++) for (let x = 74; x < 170; x++) if (vu[y * 480 + x]! >>> 24) n++; return n > 0; });
    };
    for (const n of [1, 3, FICHES.length]) expect(lire(n)).toEqual(FICHES.map((_, i) => i < n));
  });
});
