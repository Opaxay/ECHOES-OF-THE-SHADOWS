/**
 * APRÈS UNE CAPTURE. Il est couché sous sa cape, sa lanterne et sa clochette par terre à côté de lui ; il les reprend en se relevant.
 * Le réveil du tout début (`wake`, hero_clips.ts) en plus court : on l'a déjà vu, et l'on attend de rejouer.
 */
import { REST, type HeroPose, rig } from './hero';
import { YAW, attendL, attendNu, bake, gisant, held, seq, type Act } from './hero_clips';
import { type V, lerp, smooth, sub } from './math';
import type { Jobs } from './types';

/** Où elles sont tombées, en unités du modèle ; les images où ses mains se referment dessus. Une image plus tard, elles ont quitté le sol. */
const LAMPE: V = [-12, 13, 0], GRELOT: V = [7, 14, 0], N = 27, FPS = 12, PREND = { lampe: 12, grelot: 14 };
/** La main `s` (0 droite, 1 gauche) exactement sur ce point du monde, à la mesure de `v`. */
function tend(p: HeroPose, s: 0 | 1, but: V, v: number): HeroPose {
  if (v <= 0) return p; const q = { ...p }, y = (YAW.s + (p.ryaw ?? 0)) * Math.PI / 180, c = Math.cos(y), n = Math.sin(y);
  for (let i = 0; i < 6; i++) { const r = rig(q, YAW.s), e = sub(but, s ? r.haL : r.haR), x = e[0] * c - e[1] * n, z = e[0] * n + e[1] * c; if (s) { q.lx += x * .8; q.ly += z * .8; q.lz += e[2] * .8; } else { q.rx += x * .8; q.ry += z * .8; q.rz += e[2] * .8; } }
  return s ? { ...p, lx: lerp(p.lx, q.lx, v), ly: lerp(p.ly, q.ly, v), lz: lerp(p.lz, q.lz, v) } : { ...p, rx: lerp(p.rx, q.rx, v), ry: lerp(p.ry, q.ry, v), rz: lerp(p.rz, q.rz, v) };
}
/** `lampe` : il l'a perdue, il la reprend. `grelot` : la clochette aussi est tombée. */
const releve = (lampe: boolean, grelot: boolean): Act => {
  const fin = lampe ? held('s') : REST, corps = seq(N, gisant().pose(0, 's'), [
    [1, {}], [3.4, { npitch: -10, lean: -3, hz: 3, rx: -5, ry: 13 }, 'out'], [6, { rx: -5, ry: 7, lx: 5, ly: 6, npitch: 12, lean: 2 }], [8.6, { hz: 5.4, hy: -4, hpitch: 58, lean: 0, npitch: -4, fry: -13, fly: -12.4, nyaw: 8, ryaw: -60 }],
    [PREND.lampe, { hz: 6.6, hy: -2.6, hpitch: 34, lean: 28, npitch: 14, nyaw: 4, fry: -9, fly: -9, frp: 64, flp: 64, ryaw: -34, ry: 5, ly: 4, rz: 3, lz: 3 }],
    [PREND.grelot + .6, { hz: 7, hy: -2.4, hpitch: 8, lean: 24, npitch: 22, nyaw: 0, fry: -6, fly: -5, ryaw: -10, rx: -5, ry: 6, rz: 8, lx: 4, ly: 5, lz: 5 }],
    [18, { hz: 8, hpitch: 0, lean: 16, npitch: 10, ryaw: 0, frx: -2.4, fry: -5.4, frp: 58, flx: 2.6, fly: 3.2, flz: 0, flp: 0, rx: lampe ? -8.4 : -4, ry: 6, rz: lampe ? 15 : 9, lx: 3.4, ly: 3.4, lz: 9 }],
    [20, { hz: 9.6, lean: 24, npitch: 8 }], [23.4, { ...fin, hz: 13.7, lean: 8, npitch: 9, fly: 1.4 }], [N - 1, fin]]);
  return { n: N, fps: FPS, gust: 3, apres: gisant, suite: lampe ? attendL : attendNu, events: { 3: 'stir', 8: 'push', ...(lampe ? { [PREND.lampe]: 'lampe' } : {}), ...(grelot ? { [PREND.grelot]: 'grelot' } : {}), 23: 'stand' },
    lan: t => (lampe && t * (N - 1) >= PREND.lampe + .99 ? 1 : 0), bell: t => (grelot && t * (N - 1) >= PREND.grelot + .99 && t * (N - 1) < 19 ? 0 : null),
    sol: t => ({ ...(lampe && t * (N - 1) < PREND.lampe + .99 ? { lampe: LAMPE } : {}), ...(grelot && t * (N - 1) < PREND.grelot + .99 ? { grelot: GRELOT } : {}) }),
    pose: t => {
      const i = t * (N - 1); let p = corps(t);
      // l'anneau est au bout de la lanterne couchée : il le prend, et elle se redresse sous sa main ; la clochette, sous ses doigts
      if (lampe) p = tend(p, 0, [LAMPE[0] - 2, LAMPE[1], lerp(3, 12, smooth(PREND.lampe + .2, PREND.lampe + 1, i))], smooth(8.6, PREND.lampe - .4, i) * smooth(PREND.lampe + 5, PREND.lampe + 1, i)); if (grelot) p = tend(p, 1, [GRELOT[0], GRELOT[1], 2.6], smooth(10.6, PREND.grelot - .2, i) * smooth(PREND.grelot + 4, PREND.grelot + .8, i)); return p;
    } };
};
/** SA TÊTE EST NUE. Il allait partir sans sa petite cloche : les deux mains montent où elle devrait être, comme pour la mettre (`mise`, hero_cloche.ts), et se referment sur rien ; elles tapent deux fois dans l'étoffe, et restent là. Écartées du corps : à cette taille, des mains contre la capuche ne se voient pas. */
const deux = (x: number, y: number, z: number): Partial<HeroPose> => ({ rx: -x, ry: y, rz: z, lx: x, ly: y, lz: z });
const tete_nue = (): Act => ({ n: 16, fps: 14, suite: attendNu, events: { 5: 'tape', 8: 'tape' }, pose: seq(16, REST, [
  [1.5, { hz: 13.4, lean: 5, npitch: 8, ...deux(8, 8, 20), openR: .6, openL: .6 }], [3, { hz: 14.6, lean: -3, npitch: -6, ...deux(8.4, 4, 35) }, 'out'], [5, { hz: 13.2, lean: 2, npitch: 8, ...deux(6.2, 2.6, 31.4) }, 'in'], [6.5, { hz: 14, npitch: 0, ...deux(8.2, 3, 34.6) }], [8, { hz: 13, npitch: 12, ...deux(6, 2.4, 31) }, 'in'],
  [12, { hz: 13.2, npitch: 9, ...deux(6.2, 2.6, 31.2) }], [13.5, { ...deux(8.4, 6.6, 21), npitch: 5 }], [15, REST]]) });
export const releveJobs = (): Jobs => ({ ...Object.fromEntries((['s', 'n', 'e', 'w'] as const).map(d => [`tete_nue_${d}`, () => bake(tete_nue(), d)])), revient_s: () => bake(releve(false, true), 's'), revient_l_s: () => bake(releve(true, true), 's'), revient_seul_s: () => bake(releve(false, false), 's'), revient_seul_l_s: () => bake(releve(true, false), 's') });
