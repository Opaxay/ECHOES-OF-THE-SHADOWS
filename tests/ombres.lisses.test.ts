import { expect, it } from 'vitest';
import type { ItemId, PropId, ShadowMask } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { LOIN, SEUIL, smoothField } from '../src/art/models/lisse';
import { distanceField } from '../src/art/models/ray';
import { castMask } from '../src/world/shadowmask';

/** Ombre au mur (y = 0) d'un objet posé en `oy`, flamme en `ly` : un voxel d'un px y fait ly / (ly - oy) px. */
const W = 260, H = 200;
const ombre = (model: ItemId | PropId, oy: number, lisse: boolean, yaw = 0, ly = 84): ShadowMask => castMask({
  light: { id: 'f', pos: { x: 0, y: ly, z: 10 }, radius: 900, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true }, occluders: [], cell: 1, lisse,
  objects: [{ uid: 1, model, pos: { x: 0, y: oy, z: 0 }, yaw, flip: 0, castsShadow: true, visible: true }], target: { kind: 'wall', y: 0, rect: { x: -W / 2, y: 0, w: W, h: H } },
});
const plein = (m: ShadowMask, c: number, r: number) => c >= 0 && r >= 0 && c < m.w && r < m.h && m.bits[r * m.w + c] === 1;
/** Le plus grand saut du bord gauche d'une ligne à la suivante, px. */
function marche(m: ShadowMask, bas: number, haut: number) { const bord = (r: number) => { let c = 0; while (c < m.w && !plein(m, c, r)) c++; return c; }; let pire = 0; for (let r = bas; r < haut; r++) pire = Math.max(pire, Math.abs(bord(r + 1) - bord(r))); return pire; }
/** Morceaux d'une ombre, un coin suffisant à tenir. */
function morceaux(m: ShadowMask) { const vu = new Uint8Array(m.bits.length); let n = 0; for (let s = 0; s < vu.length; s++) if (m.bits[s] && !vu[s]) { n++; const file = [s]; vu[s] = 1; while (file.length) { const k = file.pop()!, c = k % m.w, r = (k - c) / m.w; for (let q = 0; q < 9; q++) { const x = c + q % 3 - 1, y = r + (q / 3 | 0) - 1; if (plein(m, x, y) && !vu[y * m.w + x]) { vu[y * m.w + x] = 1; file.push(y * m.w + x); } } } } return n; }

it('lampe tout contre le cerf-volant : le bord de sa grande ombre est une pente, plus un escalier', () => {
  // six px par voxel ; la pente du bas avance de deux px toutes les trois lignes
  expect(marche(ombre('cerfvolant', 70, false), 15, 55)).toBeGreaterThanOrEqual(5); expect(marche(ombre('cerfvolant', 70, true), 15, 55)).toBeLessThanOrEqual(2);
});

it('l\'ombre reste celle de l\'objet : jamais plus d\'un voxel d\'écart, et rien de mince ne se coupe', () => {
  const s = 84 / (84 - 66), loin = Math.ceil(s * 1.5); // un voxel de biais fait 1,41
  for (const id of ['cerfvolant', 'bois_cerf', 'branche', 'chandelier', 'chaise', 'cage', 'cape_theatre', 'maison_ombre'] as const) for (const yaw of [0, 3]) {
    const brute = ombre(id, 66, false, yaw), lisse = ombre(id, 66, true, yaw); let ecart = 0;
    for (let r = loin; r < H - loin; r++) for (let c = loin; c < W - loin; c++) if (plein(brute, c, r) !== plein(lisse, c, r)) { const v = plein(lisse, c, r); let pres = false; for (let y = -loin; y <= loin && !pres; y++) for (let x = -loin; x <= loin && !pres; x++) pres = plein(brute, c + x, r + y) === v; if (!pres) ecart++; }
    expect(ecart / brute.bits.reduce((a, b) => a + b, 0), `${id} ${yaw}`).toBeLessThan(.02); // les bouts tournés vers la flamme sont agrandis bien plus que le pied
  }
  for (const id of ['bois_cerf', 'branche', 'chandelier'] as const) for (const yaw of [0, 2, 5]) expect(morceaux(ombre(id, 66, true, yaw)), `${id} ${yaw}`).toBeLessThanOrEqual(morceaux(ombre(id, 66, false, yaw)));
});

it('lampe loin de l\'objet : au pixel près, l\'ombre des voxels', () => { for (const id of ['cerfvolant', 'chaise', 'bois_cerf'] as const) expect(ombre(id, 20, true).bits).toEqual(ombre(id, 20, false).bits); });

it('le champ lissé garde les voxels : mêmes pleins, mêmes sauts dans le vide', () => {
  for (const m of [MODELS.chaise, MODELS.barque.fine!]) { const d = distanceField(m), f = smoothField(m); let faux = 0; for (let n = 0; n < d.length; n++) if ((d[n] === 0) !== f[n]! <= SEUIL || (d[n]! > 1 ? f[n] !== LOIN + d[n]! : f[n]! >= LOIN)) faux++; expect(faux).toBe(0); }
});
