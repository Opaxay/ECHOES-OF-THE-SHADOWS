/**
 * Rien ne glisse, ne marche à reculons, ne se téléporte ni ne pivote comme un carton dans l'épisode 1.
 * Même oeil que `npx tsx tools/allures.ts <lieu>`, qui donne le détail (où, quand, de combien) et regarde aussi ce qui surgit, tremble ou flotte.
 */
import { describe, expect, it } from 'vitest';
import { dire, LIEUX, parcours, souvenir, type Regle } from '../tools/allures';

const INTERDIT = new Set<Regle>(['recule', 'saute', 'glisse', 'coupe', 'carton']);
const vu = (p: ReturnType<typeof parcours>) => dire(p.g.liste().filter(d => INTERDIT.has(d.regle)));

describe('l\'épisode 1 marche pour de vrai', () => {
  for (const lieu of ['puits', 'lavoir', 'seuil', 'dehors']) {
    it(`${lieu}, du début à la sortie`, () => { const p = parcours(lieu); expect(p.fini(), 'la sortie').toBe(true); expect(vu(p)).toBe(''); }, 180000);
    const l = LIEUX[lieu]!.make().echoes; if (l.length) it(`${lieu}, ses souvenirs`, () => { for (const e of l) expect(vu(souvenir(lieu, e.id))).toBe(''); }, 180000);
  }
});
