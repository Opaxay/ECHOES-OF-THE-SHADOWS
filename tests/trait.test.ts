import { describe, expect, it } from 'vitest';
import { Beliefs } from '../src/world/beliefs';

/** Un trait franc veut dire « c'est vrai » : une ombre à demi crue ne doit jamais avoir l'air réussie. */
describe('le trait des ombres', () => {
  const trait = (amount: number, edge?: Parameters<Beliefs['glow']>[4]) => {
    const b = Object.create(Beliefs.prototype) as Beliefs, r = { x: 0, y: 0, w: 10, h: 10 };
    Object.assign(b, { glows: new Map([['x', { id: 'x', amount, want: amount, rect: r, onFloor: false, edge, prise: 0, eclat: 0 }]]), near: { glow: () => null } });
    return b.scene()[0]!.trouble;
  };
  it('est brisé à mi-chemin, se calme en montant, franc au bout', () => { expect(trait(.5)).toBe(1); const m = trait(.8)!; expect(m).toBeGreaterThan(0); expect(m).toBeLessThan(1); expect(trait(1)).toBe(0); });
  it('un lieu peut dire autre chose, et une ombre réelle ou qui se remplit garde son bord', () => { expect(trait(.5, { trouble: 0 })).toBe(0); expect(trait(.5, { reelle: true })).toBeUndefined(); expect(trait(.5, { jauge: 1 } as never)).toBeUndefined(); });
});
