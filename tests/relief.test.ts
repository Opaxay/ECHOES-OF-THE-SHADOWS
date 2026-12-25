import { describe, expect, it } from 'vitest';
import { reliefOf, RELIEF_LEVELS, type TallMap } from '../src/render/relief';

const vide = (w: number, h: number): TallMap => ({ w, h, z: new Uint8Array(w * h) });
/** Peint une façade de face : pied en y, haute de h. */
const facade = (t: TallMap, x0: number, x1: number, y: number, z0: number, z1: number) => { for (let x = x0; x < x1; x++) for (let z = z0; z <= z1; z++) t.z[(y - z) * t.w + x] = z; };
const at = (t: TallMap, x: number, y: number) => { const r = reliefOf(t), o = (y * r.w + x) * 2; return [r.levels[0]![o]!, r.levels[0]![o + 1]!]; };

describe('le relief du décor peint', () => {
  it('un sol nu ne dresse rien', () => { const r = reliefOf(vide(64, 64)); expect(r.levels.every(l => l.every((v, i) => (i % 2 ? v === 0 : v === 255)))).toBe(true); });
  it('une façade se retrouve à son pied, sur toute sa hauteur, avec un peu d\'épaisseur derrière elle et rien devant', () => {
    const t = vide(100, 120); facade(t, 20, 60, 90, 0, 40); expect(at(t, 30, 90)).toEqual([0, 40]); expect(at(t, 30, 84)[1]).toBe(40); expect(at(t, 30, 78)[1]).toBe(0); expect(at(t, 30, 91)[1]).toBe(0); expect(at(t, 62, 90)[1]).toBe(0);
  });
  it('ce qui pend ne touche pas le sol : la lumière passe dessous, et on ne l\'épaissit pas', () => { const t = vide(100, 120); facade(t, 20, 60, 90, 30, 34); expect(at(t, 30, 90)).toEqual([30, 34]); expect(at(t, 30, 88)[1]).toBe(0); });
  it('chaque étage contient celui du dessous : un saut ne traverse jamais rien', () => {
    const t = vide(150, 130); facade(t, 5, 9, 60, 0, 25); facade(t, 100, 141, 120, 10, 70); const r = reliefOf(t); expect(r.levels.length).toBe(RELIEF_LEVELS); expect(r.w % 32 + r.h % 32).toBe(0);
    for (let n = 1; n < RELIEF_LEVELS; n++) { const a = r.levels[n - 1]!, b = r.levels[n]!, W = r.w >> (n - 1), w = r.w >> n; for (let y = 0; y < r.h >> (n - 1); y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 2, o = ((y >> 1) * w + (x >> 1)) * 2; expect(b[o]! <= a[i]! && b[o + 1]! >= a[i + 1]!).toBe(true); } }
  });
});
