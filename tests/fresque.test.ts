/** La fresque de l'accueil, telle qu'elle est cuite, et telle que l'accueil la montre. */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Pixels } from '../src/core/types';
import { ACCUEIL_GEO as G, crete } from '../src/levels/accueil.room';
import { Accueil, type Acte } from '../src/ui/accueil';
import { ouvrir } from '../src/ui/fresque';
import { type Carton, PAN, rangees } from '../src/ui/fresque.compo';

const DT = 1 / 60, D = 'public/art/fresque/', lire = (f: string): Pixels => { const p = PNG.sync.read(readFileSync(D + f)); return { w: p.width, h: p.height, data: new Uint8ClampedArray(p.data) }; }, ACTES: Acte[] = ['continue', 'new', 'chapters', 'options', 'credits', 'quit'];
beforeAll(() => { ouvrir(lire('fresque.png'), lire('mur.png'), JSON.parse(readFileSync(D + 'fresque.json', 'utf8')) as Carton); });
const accueil = (ouverts = 3) => { const a = new Accueil(null); Object.assign(a, { intro: 1, retour: true, time: 2, power: 1, allumee: true, chapitres: 7, ouverts }); return a; };
/** l'image peinte sur le mur, à cet instant ; null : rien */
const vue = (a: Accueil) => { const s = a.scene(); expect(s.puppets.length, 'plus aucune ombre').toBe(0); const f = s.sprites.find(q => q.mur)?.frame; return f ? { alb: f.surface.albedo, vif: f.vif } : null; }, peints = (p: Pixels) => { let n = 0; for (let i = 3; i < p.data.length; i += 4) if (p.data[i]) n++; return n; };
const passe = (a: Accueil, s: number) => { for (let i = 0; i < Math.round(s * 60); i++) a.update(DT, null, false); };

describe('la fresque de l\'accueil', { timeout: 60_000 }, () => {
  it('chaque ligne a sa scène, et aucune ne se peint dans le ciel', () => {
    const vues = ACTES.map(q => { const a = accueil(); a.montrer(q); passe(a, 1.5); const p = vue(a)!.alb; expect(peints(p), q).toBeGreaterThan(9000); for (let y = 0; y < PAN.h; y++) for (let x = 0; x < PAN.w; x++) if (p.data[(y * PAN.w + x) * 4 + 3]) expect(G.wallY - (y + PAN.y), `${q} ${x},${y}`).toBeLessThanOrEqual(crete(x + PAN.x)); return Buffer.from(p.data).toString('latin1'); }); expect(new Set(vues).size).toBe(6);
  });
  it('aussi vite qu\'on parcoure le menu, rien ne saute et le mur n\'est jamais vide', () => {
    for (const pas of [2, 7, 20, 60]) {
      const a = accueil(); a.montrer('new'); passe(a, 1.5); let avant = new Uint8ClampedArray(vue(a)!.alb.data);
      for (const q of ACTES) { a.montrer(q); for (let i = 0; i < pas; i++) { a.update(DT, null, false); const d = vue(a)!.alb.data; let change = 0, n = 0; for (let k = 0; k < d.length; k += 4) { if (d[k + 3]) n++; if (Math.abs(d[k]! - avant[k]!) + Math.abs(d[k + 1]! - avant[k + 1]!) > 90 || d[k + 3] !== avant[k + 3]) change++; } expect(n, `${q}, image ${i}`).toBeGreaterThan(7000); expect(change, `${q}, ${pas} images par ligne, image ${i}`).toBeLessThan(PAN.w * PAN.h * .2); avant = new Uint8ClampedArray(d); } }
    }
  });
  it('elle sort des pieds vers le haut', () => {
    const a = accueil(); a.montrer('quit'); passe(a, .4); const p = vue(a)!.alb, bande = (y0: number, y1: number) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < PAN.w; x++) if (p.data[(y * PAN.w + x) * 4 + 3]) n++; return n; }; expect(bande(PAN.h - 30, PAN.h)).toBeGreaterThan(2000); expect(bande(0, 40)).toBe(0);
  });
  it('autant de niches que de chapitres ouverts, et rien qui dise qu\'il y en a d\'autres', () => {
    for (let n = 1; n <= 7; n++) { const r = rangees(n); expect(r.length).toBe(n); for (const q of r) expect(q.x).toBeGreaterThan(-6); }
    /** au-dessus d'elles, quelqu'un lit : il est là quel que soit leur nombre */ const SOUS = 53 * PAN.w * 4, aire = [1, 2, 3].map(n => { const a = accueil(n); a.montrer('chapters'); passe(a, 1.5); const p = vue(a)!.alb; return peints({ ...p, data: p.data.subarray(SOUS) }); }); expect(aire[1]! / aire[0]!).toBeGreaterThan(1.9); expect(aire[2]! / aire[0]!).toBeGreaterThan(2.8); expect(aire[2]! / aire[0]!).toBeLessThan(3.2);
    const a = accueil(3), clair = () => { const p = vue(a)!.alb; return [0, 1, 2].map(k => { const x0 = rangees(3)[k]!.x + 5; let s = 0; for (let y = 60; y < 150; y++) for (let x = x0; x < x0 + 62; x++) s += p.data[(y * PAN.w + x) * 4]!; return s; }); }; a.montrer('chapters'); passe(a, 1.5); const tous = clair(); a.choix = 1; passe(a, 1); const un = clair(); expect(un[0]! / tous[0]!).toBeLessThan(.6); expect(un[1]! / tous[1]!).toBeGreaterThan(.9); a.choix = 5; passe(a, 1); expect(Math.max(...clair().map((v, i) => v / tous[i]!)), 'un chapitre qu\'on n\'a pas atteint n\'allume rien').toBeLessThan(.6);
  });
  it('chaque départ va au bout, et personne ne touche à rien : quelqu\'un passe', () => {
    for (const [q, vers] of [['continue', 'continue'], ['new', 'new'], ['quit', 'quit'], ['chapters', 'continue'], ['continue', 'nuit']] as const) { const a = accueil(); a.montrer(q); passe(a, 1.7); a.partir(vers); const t0 = Buffer.from(vue(a)!.alb.data).toString('latin1'); passe(a, 1.3); expect(Buffer.from(vue(a)!.alb.data).toString('latin1') !== t0).toBe(true); passe(a, 1); }
    const a = accueil(); a.montrer('new'); passe(a, 24); const f = (a as unknown as { fresque: { passe: boolean } }).fresque; expect(f.passe).toBe(false); passe(a, 4); expect(f.passe).toBe(true); a.update(DT, null, true); passe(a, .6); expect(f.passe, 'un geste, et il s\'efface').toBe(false); passe(a, 30); expect(f.passe).toBe(false);
  });
  it('au départ, le chien frappe sa balle, et ils sont passés la porte avant le noir', () => {
    // à n'importe quel instant de sa boucle : rien ne saute, la balle sonne à chaque rebond, et il ne reste qu'une porte allumée
    const S = (d: Uint8ClampedArray, x0: number, x1: number) => { let n = 0; for (let y = 78; y < 156; y++) for (let x = x0; x < x1; x++) if (d[(y * PAN.w + x) * 4 + 3]) n += d[(y * PAN.w + x) * 4]!; return n; }, vides = new Set<number>();
    for (const t of [1.1, 2, 2.9, 3.1, 3.9, 4.6, 5.4]) {
      const a = accueil(); a.montrer('continue'); passe(a, t); a.partir('continue'); let sons = 0, avant = new Uint8ClampedArray(vue(a)!.alb.data);
      for (let i = 0; i < 96; i++) { a.update(DT, null, false); if (a.rebond) sons++; const d = vue(a)!.alb.data; let change = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k]! - avant[k]!) + Math.abs(d[k + 1]! - avant[k + 1]!) > 90) change++; expect(change, `à ${t} s, image ${i}`).toBeLessThan(3200); avant = new Uint8ClampedArray(d); }
      expect(sons, `à ${t} s`).toBe(4); vides.add(S(avant, 24, 126));
    } expect(vides.size, 'devant la porte, plus personne').toBe(1);
  });
  it('un retour au menu repart d\'un mur nu', () => { const a = accueil(); a.montrer('new'); passe(a, 1); a.reset(true); expect(vue(a)).toBeNull(); });
});
