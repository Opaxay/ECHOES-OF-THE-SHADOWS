/** Personne n'est jamais enfermé par ce qu'il porte : sac vide, ou plein de choses d'ailleurs, chaque lieu se finit, par ses deux issues. */
import { describe, expect, it } from 'vitest';
import type { ItemId } from '../src/core/types';
import { LEVELS } from '../src/levels/episodes';
import { finit } from '../tools/singe';

const AILLEURS: ItemId[] = ['pot', 'cage', 'branche', 'bois_cerf'], LIEUX = ['fonderie', 'coulisses', 'grenier', 'atelier', 'porte', 'route', 'attelage', 'fenetre', 'murs', 'foyer', 'fond'] as const;
describe('arriver avec le mauvais sac', { timeout: 120_000 }, () => {
  for (const lieu of LIEUX) it(lieu, () => { for (const [sac, voie] of [[[], 'douce'], [AILLEURS, 'dure']] as const) expect(finit(lieu, [...sac], voie), `${sac.length ? 'plein' : 'vide'}, ${voie}`).toBe(LEVELS[LEVELS.indexOf(lieu) + 1]); });
});
