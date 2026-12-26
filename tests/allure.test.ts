import { describe, expect, it } from 'vitest';
import { Allure, PALIERS } from '../src/render/allure';

/** Joue `s` secondes ; `cout(palier)` = temps d'une image. Rend les paliers traversés. */
const jouer = (a: Allure, s: number, cout: (p: number) => number, carte?: (p: number) => number) => { const vus = [a.palier]; for (let t = 0; t < s;) { const ms = cout(a.palier); a.pas(ms, carte?.(a.palier) ?? 0); t += ms / 1000; if (a.palier !== vus.at(-1)) vus.push(a.palier); } return vus; };

describe('l\'allure', () => {
  it('ne bouge pas quand tout va bien, à 60 comme à 144 Hz', () => { for (const ms of [16.7, 6.9]) expect(jouer(new Allure(), 300, () => ms)).toEqual([0]); });
  it('des hoquets et des chargements ne sont pas une lenteur', () => { let i = 0; expect(jouer(new Allure(), 300, () => (++i % 400 === 0 ? 3000 : i % 25 === 0 ? 90 : 16.7))).toEqual([0]); });
  it('descend d\'un palier à la fois, et s\'arrête dès que ça tient', () => { const a = new Allure(); expect(jouer(a, 20, p => [33, 28, 16.7, 16.7][p]!)).toEqual([0, 1, 2]); });
  it('attend un retard durable', () => { const a = new Allure(); jouer(a, 1.2, () => 30); expect(a.palier).toBe(0); jouer(a, 2, () => 30); expect(a.palier).toBeGreaterThan(0); });
  it('remonte rarement : chaque échec double l\'attente', () => {
    const a = new Allure(), vus = jouer(a, 600, p => [30, 16.7, 16.7, 16.7][p]!), essais = vus.filter(p => p === 0).length - 1; expect(vus.slice(0, 2)).toEqual([0, 1]); expect(essais).toBeGreaterThan(0); expect(essais).toBeLessThan(5);
  });
  it('remonte pour de bon quand la lenteur était passagère', () => { const a = new Allure(); jouer(a, 10, p => (p > 1 ? 16.7 : 30)); expect(a.palier).toBe(2); jouer(a, 400, () => 16.7); expect(a.palier).toBe(0); });
  it('un écran à 50 ou 30 Hz : alléger ne sert à rien, l\'image entière revient et y reste', () => { for (const ms of [20, 33.4]) { const a = new Allure(), vus = jouer(a, 600, () => ms); expect(vus).toEqual([0, 1, 2, PALIERS, 0]); } });
  it('un ralentissement que rien n\'arrange n\'empêche pas d\'alléger plus tard', () => { const a = new Allure(); jouer(a, 60, () => 30); expect(a.palier).toBe(0); jouer(a, 60, () => 16.7); expect(jouer(a, 20, p => (p ? 16.7 : 28))).toEqual([0, 1]); });
  it('un allègement qui a servi n\'est pas défait par un pic de charge', () => { const a = new Allure(); jouer(a, 30, p => [90, 80, 60, 45][p]!); expect(a.palier).toBe(PALIERS); jouer(a, 30, () => 120); expect(a.palier).toBe(PALIERS); });
  it('si la carte se repose, le retard vient d\'ailleurs : rien ne change', () => expect(jouer(new Allure(), 100, () => 30, () => 3)).toEqual([0]));
  it('la carte encore chargée : on ne tente pas de remonter', () => { const a = new Allure(); jouer(a, 300, p => (p ? 16.7 : 30), p => (p ? 12 : 25)); expect(a.palier).toBe(1); });
  it('au lancement, le palier qui tient est choisi avant la première image, et on y reste', () => {
    for (const [cout, but] of [[[9, 8, 7, 6], 0], [[24, 18, 13, 11], 2], [[40, 34, 30, 26], PALIERS], [[60, 59, 58, 60], PALIERS]] as const) { const a = new Allure(); a.partir(cout[0], () => cout[a.palier]!); expect(a.palier).toBe(but); expect(jouer(a, 30, p => Math.max(16.7, cout[p]!), p => cout[p]!)).toEqual([but]); }
  });
  it('au lancement aussi, une lenteur passagère se rattrape', () => { const a = new Allure(); a.partir(30, () => 10); expect(a.palier).toBe(1); jouer(a, 60, () => 16.7, () => 5); expect(a.palier).toBe(0); });
});
