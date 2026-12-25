/** Le livre qui s'ouvre seul : ses pages, son drapeau, et le passage d'une image à l'autre. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ailleurs } from '../src/ui/ailleurs';
import { LUEURS } from '../src/ui/contrejour';
import { Buf } from '../src/ui/gfx';
import { plier } from '../src/ui/reliure';
import { cadence, pagesRelues, Relecture } from '../src/ui/relecture';
import { PAGE_H, PAGE_W } from '../src/ui/ink';
import { SKETCH_IDS, sketchId } from '../src/ui/sketches';
import { quietAudio } from '../src/world/quiet';

const ouvrir = (vus: readonly string[]) => {
  const faits: string[] = [], sons: string[] = [], audio = quietAudio(); audio.sfx = n => { sons.push(n); };
  const r = new Relecture(audio, { appeler: () => faits.push('appelle'), rendre: () => faits.push('rend') }); let f = 0;
  /** `s` secondes de jeu ; `vu` à chaque image */
  const va = (s: number, vu: () => void = () => {}) => { for (let i = 0; i < s * 60; i++) { r.update(1 / 60); f = r.suivre(f, vus); vu(); } return f; };
  return { r, faits, sons, va, poser: (v: number) => { f = r.suivre(v, vus); return f; } };
};
const attendre = (p: ReturnType<typeof ouvrir>, quoi: () => boolean, max = 60) => { for (let i = 0; i < max * 60 && !quoi(); i++) p.va(1 / 60); expect(quoi()).toBe(true); };

describe('les pages', () => {
  it('chaque croquis demandé par un lieu existe', () => {
    const noms = readdirSync('src/levels').filter(f => f.endsWith('.ts') && f !== 'sandbox.ts').flatMap(f => { const s = readFileSync(`src/levels/${f}`, 'utf8'); return [...s.matchAll(/\.sketch\('(\w+)'/g), ...s.matchAll(/sketches: \[([^\]]*)\]/g)].flatMap(m => m[0].startsWith('sketches') ? [...m[1]!.matchAll(/'(\w+)'/g)].map(q => q[1]!) : [m[1]!]).map(n => [f, n] as const); });
    expect(noms.length).toBeGreaterThan(20); expect(noms.filter(([, n]) => !sketchId(n))).toEqual([]);
  });
  it('tout est là, une seule fois, et la première ne bouge pas', () => {
    const tout = pagesRelues(SKETCH_IDS); expect(tout.map(p => p.id).sort()).toEqual([...SKETCH_IDS].sort()); expect(tout.every(p => p.vu)).toBe(true); expect(tout[0]!.id).toBe('chien_balle');
    expect(tout.findIndex(p => p.id === 'temoin')).toBe(tout.findIndex(p => p.id === 'echelle_cassee') + 1);
  });
  it('ce qu\'on a manqué reste blanc, et n\'y est que s\'il y avait quelqu\'un', () => {
    const rien = pagesRelues([]); expect(rien[0]).toEqual({ id: 'chien_balle', vu: false }); expect(rien.length).toBeGreaterThan(8); expect(rien.slice(1).every(p => LUEURS[p.id] && !p.vu)).toBe(true);
    const un = pagesRelues(['etoiles']); expect(un.find(p => p.id === 'etoiles')?.vu).toBe(true); expect(un).toHaveLength(rien.length + 1);
  });
  it('les pages tournent dans l\'ordre, et un gros livre ne dure pas beaucoup plus', () => {
    const duree = (n: number) => { const l = cadence(n, () => false); for (let i = 1; i < l.length; i++) expect(l[i]!.de).toBeGreaterThan(l[i - 1]!.de); const d = l.at(-1); return d ? d.de + d.dure : 0; };
    expect(duree(0)).toBe(0); expect(duree(1)).toBeGreaterThan(1); expect(duree(19)).toBeLessThan(duree(6) + 6);
  });
  it('un souffle sur celles qui comptent, et la dernière avant la première garde son temps', () => {
    const libre = cadence(20, () => false), l = cadence(20, i => [0, 2, 6, 10, 18, 19].includes(i)), nette = (i: number) => l[i]!.de - l[i - 1]!.de - l[i - 1]!.dure, tient = (q: typeof l, i: number) => q[i]!.de - q[i - 1]!.de;
    for (const i of [2, 6, 10, 18]) expect(nette(i)).toBeGreaterThan(.9); for (const i of [4, 8, 14]) expect(tient(l, i)).toBeLessThan(.45);
    expect(l[0]).toEqual(libre[0]); expect(tient(l, 19)).toBeCloseTo(tient(libre, 19)); expect(l[19]!.dure).toBeCloseTo(libre[19]!.dure);
  });
});

it('une page à peine levée, ou presque posée, est déjà à sa place au pixel près', () => {
  const page = (g: number) => { const b = new Buf(PAGE_W, PAGE_H); for (let i = 0; i < b.px.length; i++) b.px[i] = (0xff000000 | (g << 8) | (i % PAGE_W)) >>> 0; return b; }, devant = page(80), dos = page(160);
  for (const [t, src, x0] of [[1e-4, devant, 240], [1 - 1e-4, dos, 240 - PAGE_W]] as const) { const b = new Buf(); plier(b, 240, devant, dos, 25, t); for (let x = 0; x < PAGE_W; x++) expect(b.get(x0 + x, 120)).toBe(src.get(x, 95)); }
});

describe('le drapeau', () => {
  it('on se prépare, on commence, on rend la main ; et l\'image ne saute pas quand la première page arrive', () => {
    const p = ouvrir(['echelle_cassee', 'veillee']); p.poser(-1); attendre(p, () => !!(p.r as unknown as { livre: unknown }).livre); expect(p.r.visible).toBe(false); expect(p.faits).toEqual([]);
    expect(p.poser(1)).toBe(1.5); expect(p.faits).toEqual(['appelle']); attendre(p, () => p.r.visible, 3); expect(p.faits).toEqual(['appelle', 'rend']);
    const arrive = (p.r as unknown as { livre: { arrive: number } }).livre.arrive, a = new Buf(), b = new Buf(); p.va(arrive - .02); p.r.draw(a, true); p.va(.04); p.r.draw(b, true);
    // clarté et nuit, par carreaux : la feuille se pose au point près, la trame peut bouger, rien d'autre
    const carreaux = (q: Buf) => { const l = new Float32Array(30 * 18 * 2); q.px.forEach((c, k) => { const n = Math.floor(k % 480 / 16) + Math.floor(k / 480 / 15) * 30; l[n * 2]! += (c >>> 8 & 255) / 240; l[n * 2 + 1]! += (c >>> 24) / 240; }); return l; }, A = carreaux(a), B = carreaux(b);
    expect(Math.max(...A)).toBeGreaterThan(60); expect(Math.max(...A.map((v, k) => Math.abs(v - B[k]!)))).toBeLessThan(6);
    // le livre est redescendu un moment avant qu'on ne rende la main : on revoit le mur
    let cache = 0; for (let i = 0; i < 30 * 60 && p.va(1 / 60) !== 2; i++) if (!p.r.visible) cache++; expect(p.va(0)).toBe(2); expect(cache).toBeGreaterThan(60); expect(p.sons.filter(s => s === 'journal_open')).toHaveLength(1);
  }, 20000);
  it('un geste : il se referme tout de suite, et recommence du début au silence suivant', () => {
    const p = ouvrir([]); p.poser(1); attendre(p, () => p.r.visible); p.va(11); p.poser(0); expect(p.r.visible).toBe(true); p.va(.55); expect(p.r.visible).toBe(false); expect(p.sons.at(-1)).toBe('journal_close');
    p.poser(-1); p.va(1); expect(p.r.visible).toBe(false); p.poser(1); p.va(1.4); expect(p.r.visible).toBe(true); expect(p.sons.filter(s => s === 'journal_open')).toHaveLength(2); p.r.oublier(); expect(p.r.visible).toBe(false);
  }, 20000);
  it('un geste avant que le grand livre ne monte : le petit s\'en va, rien d\'autre', () => { const p = ouvrir([]); p.poser(1); p.va(.3); p.poser(0); expect(p.faits).toEqual(['appelle', 'rend']); p.va(3); expect(p.r.visible).toBe(false); expect(p.sons).toEqual([]); }, 20000);
});

it('sans autre fil, le même travail se fait ici', () => {
  const t = ailleurs({ quoi: 'planche', traces: {} }, function* () { yield; yield; return { n: 3 }; }); let r: { n: number } | null = null; for (let i = 0; i < 9 && !r; i++) r = t.avance(8); expect(r).toEqual({ n: 3 });
});
