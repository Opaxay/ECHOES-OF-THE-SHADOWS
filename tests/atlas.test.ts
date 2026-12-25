import { expect, it } from 'vitest';
import type { VoxelModel } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { ATLAS_TILES, packModels } from '../src/render/voxels';

it('l\'atlas des volumes garde de la marge : au moins un quart libre. S\'il échoue, ne charger que les modèles du lieu', () => { expect(packModels(Object.values(MODELS)).tiles).toBeLessThan(ATLAS_TILES * .75); });
it('grands et petits ne se marchent pas dessus, même serrés', () => {
  const small = { size: 32 } as VoxelModel, large = { size: 64 } as VoxelModel, l = Array.from({ length: 200 }, (_, i) => (i % 5 === 0 ? large : small)), { at, big, tiles } = packModels(l); expect(tiles).toBe(160 + 40 * 8); const seen = new Set<number>();
  at.forEach((p, n) => { const k = big[n] ? 2 : 1; for (let c = 0; c < k; c++) for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const x = p % 8 + a, y = Math.floor(p / 8) % 8 + b, z = Math.floor(p / 64) + c; expect(Math.max(x, y, z)).toBeLessThan(8); seen.add(x + 8 * y + 64 * z); } }); expect(seen.size).toBe(tiles);
  expect(() => packModels(Array.from({ length: 65 }, () => large))).toThrow();
});
