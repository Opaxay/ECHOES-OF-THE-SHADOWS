import { describe, expect, it } from 'vitest';
import type { Flip, ItemId, Light, PlacedObject, PropId } from '../src/core/types';
import type { ShapeId } from '../src/levels/api';
import { MODELS } from '../src/art/models';
import { BARQUE_FIGURE, NICHE, NICHE_FIGURE, NICHE_FOOT, SOLEIL_PENTE, TAS_LAMP } from '../src/art/models/tas';
import { SOLEIL_DEHORS } from '../src/levels/dehors.room';
import { topAt } from '../src/world/items';
import { castMask, matchShape } from '../src/world/shadowmask';
import { sunLight } from '../src/world/soleil';

type O = [model: ItemId | PropId, x: number, y: number, z?: number, yaw?: number, flip?: Flip];
let uid = 0;
const place = (l: O[]): PlacedObject[] => l.map(([model, x, y, z = 0, yaw = 0, flip = 0]) => ({ uid: ++uid, model, pos: { x, y, z }, yaw: (yaw + 16) % 16, flip, castsShadow: true, visible: true }));
const flame = (x: number, y: number, z: number): Light => ({ id: 'f', pos: { x, y, z }, radius: 150, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true });
const LAMP: [number, number, number] = [0, 96, 10];
const sees = (shape: ShapeId, lamp: [number, number, number], objects: O[]) => matchShape(castMask({ light: flame(...lamp), objects: place(objects), occluders: [], target: { kind: 'wall', y: 0, rect: { x: -80, y: 0, w: 160, h: 130 } }, cell: 2 }), shape, 2);
/** cellules d'un px où l'ombre contredit la figure voulue à plus d'un px de son contour */
const wrong = (light: Light, objects: O[], rect: { x: number; y: number; w: number; h: number }, wanted: (x: number, z: number) => boolean) => {
  const m = castMask({ light, objects: place(objects), occluders: [], target: { kind: 'wall', y: 0, rect }, cell: 1 }); let bad = 0;
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c++) { const x = rect.x + c + .5, z = rect.y + r + .5, f = wanted(x, z); if (f !== !!m.bits[r * m.w + c] && [-1, 0, 1].every(a => [-1, 0, 1].every(b => wanted(x + a, z + b) === f))) bad++; } return bad;
};

describe('grands objets', () => {
  it('le double fin et le grossier ont la même taille en px', () => { for (const m of Object.values(MODELS)) if (m.fine) { expect(m.fine.size, m.id).toBe(64); expect((m.fine.scale ?? 1) * 2, m.id).toBe(m.scale ?? 1); } });
  it('le chapeau tient sur le col du manteau, à tous les crans', () => { for (let yaw = 0; yaw < 16; yaw++) expect(topAt(MODELS, place([['grand_manteau', 0, 0, 0, yaw]])[0]!, 0, 0), `cran ${yaw}`).toBe(40); });
});

describe('les tas, sous leur seule lumière juste', () => {
  it('celui de la barque, au soleil : sa figure, à deux distances', () => {
    for (const d of [20, 60]) { const rect = { x: -30, y: 0, w: 60, h: 66 }, x = SOLEIL_PENTE.x * d, z = SOLEIL_PENTE.z * d; expect(wrong(sunLight(SOLEIL_DEHORS, 0, rect), [['tas_barque', 0, -d]], rect, (a, b) => BARQUE_FIGURE(a + x, b + z)), `${d} px`).toBe(0); }
  });
  const foot: O[] = [['tas_niche', 0, NICHE.wall, -NICHE_FOOT.z]], at = (dx = 0, dy = 0): [number, number, number] => [TAS_LAMP.x + dx, TAS_LAMP.y + NICHE.wall + dy, TAS_LAMP.z - NICHE.z - NICHE_FOOT.z];
  it('celui de la niche, lanterne au sol', () => {
    expect(wrong(flame(...at()), foot, { x: -20, y: 0, w: 32, h: 34 }, (x, z) => NICHE_FIGURE(x - NICHE_FOOT.x, z))).toBe(0);
    for (const [dx, dy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -3]] as const) expect(sees('pere_enfant', at(dx, dy), foot), `${dx},${dy}`).not.toBeNull();
    for (const [dx, dy] of [[-24, 0], [-48, 0], [24, -6]] as const) expect(sees('pere_enfant', at(dx, dy), foot), `${dx},${dy}`).toBeNull();
  });
});

describe('manteau et chapeau', () => {
  const H = (y = 28, dx = 0, yaw = 0, turn = 0): O[] => [['grand_manteau', 0, y, 0, yaw], ['chapeau', dx, y, 40, turn]];
  it('un homme, avec la marge d\'une main', () => { for (const o of [H(), H(10), H(50), H(28, 3), H(28, -3), H(28, 0, 1), H(28, 0, -1), H(28, 0, 2), H(28, 0, -2), H(28, 0, 8, 5)]) expect(sees('homme', LAMP, o), JSON.stringify(o)).not.toBeNull(); for (const z of [18, 28, 36]) expect(sees('homme', [0, 96, z], H()), `flamme ${z}`).not.toBeNull(); });
  it.each([['manteau seul', [['grand_manteau', 0, 28]]], ['chapeau seul', [['chapeau', 0, 28]]], ['chapeau sur un appui', [['chapeau', 0, 28, 22]]], ['chapeau à côté', [['grand_manteau', 0, 28], ['chapeau', 22, 28]]], ['manteau de profil', H(28, 0, 4)], ['balle à la place', [['grand_manteau', 0, 28], ['balle', 0, 28, 40]]],
    ['seau à la place', [['grand_manteau', 0, 28], ['seau', 0, 28, 40, 0, 1]]], ['chapeau retourné', [['grand_manteau', 0, 28], ['chapeau', 0, 28, 40, 0, 1]]], ['petit manteau et chapeau', [['manteau', 0, 28], ['chapeau', 0, 28, 20]]], ['petit manteau et balle', [['manteau', 0, 28], ['balle', 0, 28, 20]]]] as [string, O[]][])('pas un homme : %s', (_, o) => { for (const z of [10, 30]) expect(sees('homme', [0, 96, z], o)).toBeNull(); });
});
