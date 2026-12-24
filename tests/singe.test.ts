/** Un joueur qui fait n'importe quoi ne doit rien casser : ni plantage, ni objet perdu, ni son en rafale, ni rien qui bouge tout seul. Plus long à la main : npx tsx tools/singe.ts */
import { expect, it } from 'vitest';
import { singe } from '../tools/singe';

for (const [lieu, graine] of [['puits', 4], ['lavoir', 5], ['seuil', 1], ['dehors', 2]] as const)
  it(`${lieu} : deux minutes de n'importe quoi`, { timeout: 60_000 }, () => { const { trouve, t } = singe(lieu, graine, 2); expect([...trouve].map(([genre, v]) => `${genre} (${v.quand})`)).toEqual([]); expect(t).toBeGreaterThan(20); });
