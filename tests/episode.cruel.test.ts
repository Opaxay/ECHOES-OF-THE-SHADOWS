/** Une partie entière, du côté de la force, en quittant et reprenant le jeu dans chaque lieu. */
import { expect, it } from 'vitest';
import { dehorsJusquAuCarton, leLavoir, lePuits, partie, pose, sortDeLaMaison, sortDuLavoir, sortDuPuits } from './episode.kit';

it('l\'épisode entier, du réveil au carton : la voie dure, en reprenant la partie à chaque lieu', { timeout: 180_000 }, () => {
  const p = partie(), { w, r } = p; lePuits(p); expect(r.pick('balle')).toBe(true); r.wait(3); sortDuPuits(p); expect(w.grace).toBeCloseTo(-.3); p.reprend(); expect(p.sac().sort()).toEqual(['balle', 'chaise', 'manteau']);
  leLavoir(p); expect(r.place('seau', 836, 231, 0, 1)).not.toBeNull(); r.putLantern(836, 262); expect(r.until(() => w.flags.lavoir_herse === 2, 14)).toBe(true); r.wait(1.5); expect(r.takeLantern() && r.pick('seau')).toBe(true); sortDuLavoir(p); p.reprend(); expect(w.grace).toBeCloseTo(-.6);
  r.use('volets'); r.wait(2); pose(p, 'seau', { x: 658, y: 206 }, 8, 1); r.putLantern(662, 238); expect(r.until(() => !!w.flags.seuil_fuite, 16)).toBe(true); expect(r.until(() => !w.player.frozen, 80)).toBe(true); p.reprend();
  expect(r.use('porte')).toBe(true); expect(r.until(() => w.flags.seuil === -1, 30)).toBe(true); sortDeLaMaison(p); p.reprend(); dehorsJusquAuCarton(p); expect(w.grace).toBe(-1); console.info('voie dure', p.route.join(' '), JSON.stringify(p.temps), p.duree());
});
