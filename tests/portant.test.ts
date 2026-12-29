/** Le portant : ce qu'on voit (des vêtements sur du bois, personne dedans) et ce que la lampe en fait (un monsieur). Et ce qui se peint pendant qu'on joue : plus vite, au point près la même image. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { PAIRE, portantSeul } from '../src/art/models/portant';
import { voxelFrame } from '../src/art/voxsprite';
import type { Frame, VoxelModel } from '../src/core/types';
import { ombreDebout, type Tenue } from '../src/levels/dessous.dessins';
import { dos, GENS, type Bras } from '../src/levels/salle.dos';
import { SOULIERS } from '../src/levels/salle.dessins';

const sha = (...l: (Uint8Array | Uint8ClampedArray | string)[]) => { const h = createHash('sha1'); for (const d of l) h.update(d); return h.digest('hex').slice(0, 12); };
const plein = (f: Frame, x: number, z: number) => { const a = f.surface.albedo, X = x + f.ax, Y = f.ay - z; return X >= 0 && Y >= 0 && X < a.w && Y < a.h && a.data[(Y * a.w + X) * 4 + 3]! > 0; };
/** Largeur de ce qui touche l'axe du bois, à cette hauteur de l'image. */
const large = (f: Frame, z: number) => { let a = 0, b = 0; if (!plein(f, 0, z)) return 0; while (plein(f, a - 1, z)) a--; while (plein(f, b + 1, z)) b++; return b - a + 1; };

describe('le portant', () => {
  it('son ombre est celle d\'un monsieur, à la case près : les lectures de la salle sont réglées sur elle', () => {
    const cases = (m: VoxelModel) => sha(m.fine!.voxels.map(v => (v ? 1 : 0))); expect(cases(MODELS.porte_habit)).toBe('fd728041b018'); expect(cases(MODELS.porte_habit_tete_nue)).toBe('6c8fea1b2d3a'); expect(cases(MODELS.porte_habit_nu)).toBe('8eb53af2e209');
  });
  it('il n\'y a personne dedans : rien que le mât entre le col et le chapeau, et sous la veste', () => {
    for (const id of ['porte_habit', 'porte_habit_tete_nue'] as const) {
      const f = voxelFrame(MODELS[id], 0, 0), nus = (de: number, a: number) => { let n = 0, mieux = 0; for (let z = de; z <= a; z++) { n = large(f, z) > 0 && large(f, z) <= 6 ? n + 1 : 0; mieux = Math.max(mieux, n); } return mieux; };
      expect(nus(40, 54), `${id}, le cou`).toBeGreaterThanOrEqual(3); expect(nus(8, 24), `${id}, le mât`).toBeGreaterThanOrEqual(3);
    }
  });
  it('les souliers du dessin sont ceux qui resteront par terre, à la même place ; il se couche sans eux', () => {
    const f = voxelFrame(MODELS.porte_habit_tete_nue, 0, 0), seul = voxelFrame(portantSeul(), 0, 0), s = SOULIERS.surface.albedo; let n = 0, tient = 0, reste = 0;
    for (let y = 0; y < s.h - 1; y++) for (let x = 0; x < s.w; x++) if (s.data[(y * s.w + x) * 4 + 3]) { const X = x - SOULIERS.ax - PAIRE, z = SOULIERS.ay - y; n++; if (plein(f, X, z)) tient++; if (X < -12 && plein(seul, X, z)) reste++; }
    expect(tient / n).toBeGreaterThan(.95); expect(reste).toBe(0);
  });
});

/** Relevé sur l'ancien calcul, plus lent (29/12). Changer un dessin change ces lignes ; un calcul plus rapide, jamais. */
const ATTENDU = {
  nous: ['fcb42f471346', '405f4b28e0db', 'be74a2b98c63', 'fea3683328bb', '9c7346ce51b4', 'cf561a2a918b'],
  gens: ['5d9d1992e921', 'aaed5ad21d83', 'b6ba1e13d1e0', 'e8d2395947e0', 'd61d4f9f730b', 'b8f802673742', 'f61fdbf1d57a', '963e3c1cc307', 'f1f1a4cdb9cd', '14cddcf86ddf', 'a841f68856af', 'e62ebea60c7c'],
};
describe('ce qui se peint pendant qu\'on joue', () => {
  const image = (f: Frame) => sha(f.surface.albedo.data, f.surface.geo.data, f.surface.mat.data, [f.ax, f.ay, f.surface.albedo.w].join());
  it('notre ombre au mur, debout, à genoux, le petit dans les bras', () => {
    const p = (u: number, v: number, serre: number, jambes: number) => ({ u, v, serre, jambes }), t = (genou = 0, bras = 0, recul = 0, petit: Tenue['petit'] = null): Tenue => ({ genou, bras, recul, petit });
    expect([[2.9, 0, 0, 0, t()], [6.4, 12, 4, 0, t()], [2.5, 0, 3, 3, t(.5, .2)], [2.5, 0, 1, 3, t(1, 1, 0, p(-22, 12, 0, 0))], [2.5, 0, 2, 3, t(1, 1, 2.2, p(-8.8, 8.4, 1, 1.4))], [2.7, 0, 5, 3, t(1, 1, -.4, p(-9.6, 9.1, .8, -.6))]].map(a => image(ombreDebout(...a as Parameters<typeof ombreDebout>)))).toEqual(ATTENDU.nous);
  });
  it('les gens vus de dos', () => { expect(GENS.map((g, n) => image(dos(g, [2.6, 4.5, 8, 17.9][n % 4]!, n % 3 - 1, 4.6, n, n % 5 === 0, (n % 3 === 1 ? n % 5 : 0) as Bras)))).toEqual(ATTENDU.gens); });
});
