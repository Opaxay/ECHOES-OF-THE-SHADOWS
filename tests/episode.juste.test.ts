/** Une partie entière, du côté de la douceur. */
import { expect, it } from 'vitest';
import { dehorsJusquAuCarton, leLavoir, lePuits, partie, pose, sortDeLaMaison, sortDuLavoir, sortDuPuits } from './episode.kit';

it('l\'épisode entier, du réveil au carton : la voie douce', { timeout: 180_000 }, () => {
  const p = partie(), { w, r } = p; lePuits(p);
  expect(r.pick('balle')).toBe(true); expect(r.place('balle', 236, 222)).not.toBeNull(); expect(r.kindle('bougie')).toBe(true); r.wait(3); sortDuPuits(p); expect(w.grace).toBeCloseTo(.35); expect(p.sac().sort()).toEqual(['chaise', 'manteau']);
  leLavoir(p); expect(r.place('seau', 832, 231)).not.toBeNull(); r.kindle('B3'); expect(r.until(() => w.flags.lavoir_herse === 1, 14)).toBe(true); sortDuLavoir(p);
  r.use('volets'); r.wait(2); expect(r.pick('pot')).toBe(true); pose(p, 'manteau'); pose(p, 'pot', undefined, 4); r.putLantern(716, 252); r.wait(8); for (const c of ['porte', 'porte_e', 'porte']) { r.use(c); r.wait(.9); } expect(r.until(() => w.flags.seuil === 1, 6)).toBe(true);
  sortDeLaMaison(p); dehorsJusquAuCarton(p); expect(w.grace).toBe(1); console.info('voie douce', p.route.join(' '), JSON.stringify(p.temps), p.duree());
});
