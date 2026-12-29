/** Ceux qu'on retrouve dans la cour : ce qui manque à l'Acteur est ce qu'on ne lui a pas rapporté, rien de plus. */
import { describe, expect, it } from 'vitest';
import { Gens } from '../src/levels/murs.gens';
import murs from '../src/levels/murs';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';

const TETE = 1, BRAS = 2, CAPE = 4, CANNE = 8, CHAPEAU = 16;
function acteur(flags: Record<string, number>) {
  const w = createWorld({ audio: quietAudio([]), input: createInput(), models: MODELS }); w.enter(murs(), 'cour', { bag: [], grace: 0, flags, journal: [], playSeconds: 0 }); w.puppets.clear(); new Gens(w, false); return w.puppets.get('acteur');
}
describe('ceux qu\'on retrouve', () => {
  it('l\'Acteur : entier si on lui a rapporté son chapeau ; sinon tête nue, avec son bras, sa cape et sa canne', () => {
    expect(acteur({ salle: 1, acteur: 1 })!.forme ?? 0).toBe(0);
    for (const salle of [1, -1]) { const f = acteur({ salle })!.forme!; expect(f & CHAPEAU).toBe(CHAPEAU); expect(f & (TETE | BRAS | CAPE | CANNE)).toBe(0); }
    expect(acteur({})).toBeUndefined();
  });
});
