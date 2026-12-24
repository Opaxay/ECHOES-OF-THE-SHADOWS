import { describe, expect, it } from 'vitest';
import type { Flip, ItemId, Light, PlacedObject, PropId, ShadowMask, ShadowQuery } from '../src/core/types';
import { castMask } from '../src/world/shadowmask';

let uid = 0;
export const obj = (model: ItemId | PropId, x: number, y: number, z = 0, yaw = 0, flip: Flip = 0): PlacedObject => ({ uid: ++uid, model, pos: { x, y, z }, yaw, flip, castsShadow: true, visible: true });
export const flame = (x: number, y: number, z: number, radius = 400): Light => ({ id: 'f', pos: { x, y, z }, radius, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true });
/** boîte englobante de l'ombre, en px monde */
function bounds(m: ShadowMask, q: ShadowQuery) {
  let c0 = 1e9, c1 = -1, r0 = 1e9, r1 = -1; for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) if (m.bits[r * m.w + c]) { c0 = Math.min(c0, c); c1 = Math.max(c1, c + 1); r0 = Math.min(r0, r); r1 = Math.max(r1, r + 1); }
  const R = q.target.rect; return { x0: R.x + c0 * q.cell, x1: R.x + c1 * q.cell, lo: R.y + r0 * q.cell, hi: R.y + r1 * q.cell };
}
const wall = (light: Light, objects: PlacedObject[], cell = 1, rect = { x: -100, y: 0, w: 200, h: 160 }): ShadowQuery => ({ light, objects, occluders: [], target: { kind: 'wall', y: 0, rect }, cell });

describe('projection au mur', () => {
  // s = (Ly - M) / (Ly - Oy) ; hauteur = Lz + (Oz - Lz)·s
  it.each([[96, 48, 10, 12], [100, 60, 24, 30], [120, 80, 5, 20]])('la balle suit les formules : lampe à %i, balle à %i, flamme %i, balle posée à %i', (Ly, Oy, Lz, z) => {
    const q = wall(flame(0, Ly, Lz), [obj('balle', 0, Oy, z)]), b = bounds(castMask(q), q), s = Ly / (Ly - Oy);
    expect(Math.abs((b.x1 - b.x0) - 10.2 * s)).toBeLessThan(1.5 + s * .5);
    expect(Math.abs((b.lo + b.hi) / 2 - (Lz + (z + 5 - Lz) * s))).toBeLessThan(1.5 + s * .5);
    expect(Math.abs((b.x0 + b.x1) / 2)).toBeLessThanOrEqual(1);
  });
  it('décaler l\'objet de d déplace l\'ombre de d·s ; décaler la lampe la renvoie de l\'autre côté', () => {
    const mid = (lx: number, ox: number) => { const q = wall(flame(lx, 90, 10), [obj('balle', ox, 60, 12)]), b = bounds(castMask(q), q); return (b.x0 + b.x1) / 2; };
    expect(mid(0, 6) - mid(0, 0)).toBeCloseTo(18, -.5); expect(mid(6, 0) - mid(0, 0)).toBeCloseTo(-12, -.5);
  });
  it('un objet posé au sol ne monte jamais plus haut que la flamme s\'il est plus bas qu\'elle', () => { const q = wall(flame(0, 60, 10), [obj('balle', 0, 40)]); expect(bounds(castMask(q), q).hi).toBeLessThanOrEqual(11); });
  it('de profil, le manteau n\'est presque plus qu\'un trait', () => {
    const w = (yaw: number) => { const q = wall(flame(0, 90, 10), [obj('manteau', 0, 20, 0, yaw)]), b = bounds(castMask(q), q); return b.x1 - b.x0; };
    expect(w(4)).toBeLessThan(w(0) * .5);
  });
});

describe('projection au sol', () => {
  it('l\'ombre s\'allonge à l\'opposé de la lampe : portée = d·Lz / (Lz - z)', () => {
    const q: ShadowQuery = { light: flame(0, 0, 20), objects: [obj('balle', 30, 0)], occluders: [], target: { kind: 'floor', rect: { x: 0, y: -40, w: 160, h: 80 } }, cell: 1 }, b = bounds(castMask(q), q);
    // bord lointain : rayon tangent à la sphère (r 5,1, centre z 5) vu depuis la flamme
    const down = Math.atan2(15, 30) - Math.asin(5.12 / Math.hypot(15, 30)); expect(Math.abs(b.x1 - 20 / Math.tan(down))).toBeLessThan(3); expect(b.x0).toBeGreaterThan(24);
  });
});

describe('qui fait de l\'ombre', () => {
  const lit = (o: PlacedObject) => castMask(wall(flame(0, 90, 10), [o])).bits.some(b => b === 1);
  it('castsShadow seul décide : la visibilité n\'y change rien', () => { expect(lit(obj('chaise', 0, 40))).toBe(true); expect(lit({ ...obj('chaise', 0, 40), castsShadow: false })).toBe(false); expect(lit({ ...obj('chaise', 0, 40), visible: false })).toBe(true); });
  it('rien derrière la lampe, rien hors de sa portée, rien si elle est éteinte', () => {
    expect(lit(obj('chaise', 0, 120))).toBe(false);
    expect(castMask(wall(flame(0, 90, 10, 60), [obj('chaise', 0, 40)])).bits.some(b => b === 1)).toBe(false);
    expect(castMask(wall({ ...flame(0, 90, 10), intensity: 0 }, [obj('chaise', 0, 40)])).bits.some(b => b === 1)).toBe(false);
  });
  it('un meuble projette aussi ; l\'intérieur d\'un contrefort adossé au mur ne compte pas', () => {
    const q = wall(flame(0, 90, 10), []); q.occluders = [{ kind: 'box', x0: -10, x1: 10, y0: 40, y1: 50, z0: 0, z1: 12 }]; expect(castMask(q).bits.some(b => b === 1)).toBe(true);
    q.occluders = [{ kind: 'box', x0: -10, x1: 10, y0: 0, y1: 10, z0: 0, z1: 200 }]; const m = castMask(q); expect(m.bits[5 * m.w + 100]).toBe(0);
  });
});

describe('coût', () => {
  it('8 objets, rectangle 160 x 120, cellule 2 : moins de 2 ms', () => {
    const o = [obj('manteau', 0, 40), obj('balle', 0, 40, 20), obj('chaise', 40, 40, 0, 3), obj('cage', -40, 45), obj('bois_cerf', -60, 30), obj('seau', 60, 30), obj('branche', 20, 60), obj('chandelier', -20, 60)];
    const q = wall(flame(0, 90, 10), o, 2, { x: -80, y: 0, w: 160, h: 120 }); for (let i = 0; i < 30; i++) castMask(q);
    // la meilleure de plusieurs mesures : la machine est partagée
    let best = 1e9; for (let k = 0; k < 40; k++) { const t = performance.now(); castMask(q); best = Math.min(best, performance.now() - t); } expect(best).toBeLessThan(2);
  });
});
