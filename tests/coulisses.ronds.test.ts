/** Les deux ronds du treuil, au calcul : ce qu'un oeil voit couvert l'est. */
import { expect, it } from 'vitest';
import { COULISSES_GEO as G } from '../src/levels/coulisses.room';
import { couvre, lireRonds, OEIL } from '../src/levels/coulisses.ronds';
const C = G.crochets, M = [{ x: C.x - C.ecart, y: C.z }, { x: C.x + C.ecart, y: C.z }], non = [false, false], o = (x: number, z: number, r: number, id = 'lanterne') => ({ x, z, r, id });
it('la part couverte : pleine, à moitié, nulle', () => {
  expect(couvre(o(M[0]!.x, C.z, C.r), M[0]!)).toBeCloseTo(1, 5); expect(couvre(o(M[0]!.x, C.z, C.r + 4), M[0]!)).toBe(1); expect(couvre(o(M[0]!.x + 27.1, C.z, C.r), M[0]!)).toBe(0);
  // comptée point par point, comme un oeil le ferait
  for (const [dx, dz, r] of [[6, 0, 13], [0, 9, 16], [14, 5, 12], [3, 3, 9]] as const) { let n = 0, k = 0; for (let x = -14; x <= 14; x += .2) for (let z = -14; z <= 14; z += .2) if (Math.hypot(x, z) <= C.r) { n++; if (Math.hypot(x - dx, z - dz) <= r) k++; } expect(couvre(o(M[0]!.x + dx, C.z + dz, r), M[0]!)).toBeCloseTo(k / n, 1); }
});
it('chaque ombre va au rond qui l\'attend, et chacun dit ce qui cloche', () => {
  const lit = (l: Parameters<typeof lireRonds>[0], monte = false) => lireRonds(l, M, non, () => monte);
  for (const l of [[o(618, 72, 13), o(664, 66, 14, 'b')], [o(664, 66, 14, 'b'), o(618, 72, 13)]]) expect(lit(l).map(q => q.juste)).toEqual([true, true]);
  // deux ombres sur le même rond n'en font pas deux
  expect(lit([o(618, 70, 13), o(622, 70, 13, 'b')]).filter(q => q.juste).length).toBe(1);
  expect(lit([o(618, 92, 21)])[0].tort).toBe('grand'); expect(lit([o(618, 56, 9)])[0].tort).toBe('petit'); expect(lit([o(618, 54, 13)], true)[0].tort).toBe('bas'); expect(lit([o(600, 70, 13)])[0].tort).toBe('cote');
  expect(lit([o(618, 70, C.r * (OEIL.large + .1))])[0].juste).toBe(false);
});
