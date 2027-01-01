/** Le mur de la chambre : au milieu, un écran clair, uni et vide, qui reçoit les ombres ; autour, un bord qui se lit. */
import { expect, it } from 'vitest';
import { DORTOIR, PLAN as P } from '../src/levels/dortoir.room';
import { loadPng } from '../tools/paint/kit';

const lire = (f: string) => loadPng(`public/${f}`), lum = (a: ReturnType<typeof lire>, x: number, y: number) => { const i = (y * a.w + x) * 4; return a.data[i]! * .3 + a.data[i + 1]! * .59 + a.data[i + 2]! * .11; };

it('le mur de la chambre reste un écran clair et vide', () => {
  const b = lire(DORTOIR.art.albedo), mat = lire(DORTOIR.art.mat);
  for (const [x0, x1] of [[60, 232], [406, 430]] as const) { let min = 999, max = 0; for (let y = P.cloison.y - 88; y < P.cloison.y - 30; y++) for (let x = x0; x < x1; x++) { if (Math.abs(x - P.petitCrochet.x) < 5) continue; const l = lum(b, x, y); min = Math.min(min, l); max = Math.max(max, l); expect(mat.data[(y * mat.w + x) * 4 + 2]).toBe(255); } expect(min).toBeGreaterThan(130); expect(max - min).toBeLessThan(70); }
});
