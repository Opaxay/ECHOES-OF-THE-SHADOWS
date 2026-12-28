/** Derrière un géant ou un arc, le héros se voit au travers, aussi vite quel que soit l'écran. */
import { expect, it } from 'vitest';
import type { DrawSprite, Frame } from '../src/core/types';
import { couvert, Trame } from '../src/render/trame';

const plein = (w: number, h: number): Frame => { const s = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4).fill(255) }); return { surface: { albedo: s(), geo: s(), mat: s() }, ax: w >> 1, ay: h - 1 }; };
const vide = { w: 200, h: 200, z: new Uint8Array(200 * 200) }, lui = (through: true | number): DrawSprite => ({ frame: plein(20, 44), x: 100, y: 100, through });
it('la trame met le même temps à 15, 30, 60 ou 144 images par seconde', () => {
  const apres = (ips: number) => { const t = new Trame(); let k = 0; for (let i = 0; i <= Math.round(.2 * ips); i++) k = t.update(1, 10 + i / ips); return k; };
  const vrai = (ips: number) => { const t = new Trame(); t.update(0, 10); let k = 0; for (let i = 1; i <= Math.round(.2 * ips); i++) k = t.update(1, 10 + i / ips); return k; };
  for (const ips of [15, 30, 144]) expect(vrai(ips)).toBeCloseTo(vrai(60), 1); expect(vrai(60)).toBeGreaterThan(.8); expect(apres(60)).toBeGreaterThan(.8);
});
it('dans une nuit sans lampe, un géant qui en couvre un tiers le fait déjà paraître au travers ; ailleurs, et derrière un meuble bas, rien ne change', () => {
  const geant = (x: number): DrawSprite => ({ frame: plein(40, 90), x, y: 106 }); // 40 px de large : à 116 son flanc gauche passe à 96
  expect(couvert(vide, lui(.8), [geant(140)])).toBe(0); expect(couvert(vide, lui(.8), [geant(122)])).toBeGreaterThan(.55); expect(couvert(vide, lui(true), [geant(122)])).toBeLessThan(.4); expect(couvert(vide, lui(.8), [geant(100)])).toBe(1);
  const banc: DrawSprite = { frame: plein(60, 24), x: 100, y: 106 }; expect(couvert(vide, lui(.8), [banc])).toBeLessThan(.4);
});
