/** LE GRAND, SUR LE SEUIL : on doit reconnaître le géant à cloche, trop grand pour la porte, et pas un homme en casque. */
import { describe, expect, it } from 'vitest';
import { grand_a_la_porte, TINTE } from '../src/puppets/grand_a_la_porte';

const W = 30, H = 72;
/** largeur de ce qui est noir, à la hauteur z, dans l'ouverture */
const large = (f: (x: number, z: number) => number, z: number) => { let n = 0; for (let x = 0; x < W; x++) if (f(x, z) > .5) n++; return n; };
const plein = (f: (x: number, z: number) => number, z0: number, z1: number) => { for (let z = z0; z < z1; z++) for (let x = -20; x < W + 20; x++) if (f(x, z) > .5) return true; return false; };

describe('le grand à la porte', () => {
  it('debout, sa cloche dépasse du linteau ; elle le touche encore quand elle tinte', () => { for (const b of [0, TINTE]) expect(plein(grand_a_la_porte(b), H, H + 20)).toBe(true); });
  it('il se baisse, et elle tient tout entière dans l\'ouverture, énorme', () => {
    const f = grand_a_la_porte(1); expect(plein(f, H, H + 20)).toBe(false); let max = 0; for (let z = 36; z < H; z++) max = Math.max(max, large(f, z)); expect(max).toBeGreaterThan(W * .7);
    for (let z = 45; z < H; z++) for (let x = W; x < W + 20; x++) expect(f(x, z)).toBeLessThan(.5);
  });
  it('de profil : il n\'est pas le même des deux côtés', () => { const f = grand_a_la_porte(1); let n = 0; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if ((f(x, z) > .5) !== (f(W - 1 - x, z) > .5)) n++; expect(n).toBeGreaterThan(300); });
});
