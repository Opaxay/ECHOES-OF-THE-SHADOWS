/**
 * LE PLUS PROCHE TEND LE BRAS. Celui qui dormait relève la tête, fait un grand pas hors du rang, et son bras barre l'allée, la main ouverte ; elle cherche, et se referme ou s'en va.
 * Une seule scène, peinte d'un bloc avec ses pieds (chambre_scene.ts) : elle part du sommeil et y revient. Écrite pour le rang de l'ouest ; celui de l'est est son miroir. Les instants que le jeu connaît : src/art/allee.ts.
 */
import { BRAS as B } from '../../src/art/allee';
import { cuire, fil, lacetDe, repos, versCorps, type Appui, type Fil, type Racine, type Scene } from './chambre_scene';
import { dort } from './gardiens';
import { TAU, lerp, smooth } from './math';
import type { Jobs } from './types';
import { bell, type VPose } from './veilleur';
import { envers } from './veilleur_clips';

const L0 = lacetDe(0), DORT = dort(0, 0);
/** Les instants de la grande scène, s : il tend le bras à T, et la main se ferme ou s'en va à R. */
const T = B.leve.n, R = T + B.tend.n;
type Main = { k: number; x: number; y: number; z: number };
/** Réveillé : droit, plus haut que dans son sommeil, la cloche tournée vers nous. */
const GUETTE: Partial<VPose> = { hz: 34.6, hpitch: 2, hroll: 0, hx: 0, lean: 11, side: -2, twist: -6, bp: 1, br: 8, by: -26, up: 3, rx: -17, ry: 9, rz: 30, lx: 17, ly: 8, lz: 29, rc: .15, lc: .15, rb: 0, lb: 0, elb: .6 };
/** Le bras dehors : tout son poids sur la jambe avant. */
const FENTE: Partial<VPose> = { hz: 25.5, hpitch: 14, hroll: 0, lean: 41, side: 7, twist: -22, bp: 20, br: 6, by: -4, up: 0, rx: -17, ry: -6, rz: 30, rc: .5, rb: 6, lc: 0, lb: -50, elb: .25 };
const LEVE: Fil<VPose> = [[0, {}], [.07, { hz: 30.6, bp: 43, lean: 29 }], [.24, { hz: 35.6, lean: 7, bp: -9, br: 0, by: -8, up: 4, hpitch: 1, hroll: 0, side: 0, hx: 0, rx: -18, rz: 32, lx: 18, lz: 31, rc: .05, lc: .05, elb: .75 }, 'stop'], [B.leve.vu, GUETTE, 'stop'], [.9, { br: 11, by: -28, lean: 12 }], [1.25, { br: 11.5, by: -28.5 }], [T, { ...GUETTE, br: 9 }, 'stop']];
const TEND: Fil<VPose> = [[T, {}], [T + .1, { hz: 32.6, lean: 5, bp: -6, by: -14, br: 2, twist: 8, rx: -19, ry: 12, rz: 33, lc: .5 }], [T + .26, { hz: 30, hpitch: 8, lean: 26, twist: -8, bp: 2, up: 1, lc: .1 }], [T + .42, { ...FENTE, hz: 24.2, lean: 43, bp: 30 }], [T + .56, { ...FENTE, hz: 26, bp: 15 }], [T + .7, FENTE],
  // la main cherche, la cloche l'écoute
  [T + 1.05, { bp: 25, br: 15, by: -16, lean: 43, lc: .22 }], [T + B.tend.frole, { bp: 27, br: 19, by: -20, lean: 44, hz: 24.8, lc: .04 }, 'stop'], [T + 1.7, { bp: 26, br: 18, by: -19, lc: .1 }], [R, FENTE, 'stop']];
const M_TEND: Fil<Main> = [[T, {}], [T + .1, { k: .2, x: 10, y: 2, z: 38 }], [T + .24, { k: 1, x: 34, y: 8, z: 47 }], [T + .4, { x: 82, y: 27, z: 38 }], [T + B.tend.dehors, { x: 88, y: 31, z: 32 }, 'stop'], [T + B.tend.tate, { x: B.main.x, y: B.main.y, z: B.main.z }, 'stop'], [T + 1, { x: 83, y: 23, z: 28 }], [T + B.tend.frole, { x: 79, y: 37, z: 30 }, 'stop'], [T + 1.7, { x: 80, y: 36, z: 31 }], [R, { x: B.main.x, y: B.main.y, z: B.main.z }, 'stop']];
const X: Fil<{ x: number; y: number }> = [[T + .04, {}], [T + .12, { x: -2, y: 0 }], [T + .4, { x: 35, y: 11 }], [T + .56, { x: 39, y: 12 }, 'stop'], [T + .8, { x: 38, y: 12 }], [T + B.tend.frole, { x: 39, y: 13.5 }], [R, { x: 38, y: 12 }, 'stop']];

interface Acte { /** il reste sur place : l'air ne le prend pas */ calme?: boolean; corps: Fil<VPose>; main: Fil<Main>; x: Fil<{ x: number; y: number }>; droit: Appui[]; gauche: Appui[] }
const pied = (i: 0 | 1, x: number, y: number, t0: number, t1: number, o: Partial<Appui> = {}): Appui => repos(i, x, y, L0, t0, t1, o);
const base: Acte = { corps: [...LEVE, ...TEND.slice(1)], main: [[0, {}], ...M_TEND], x: [[0, {}], ...X],
  droit: [repos(0, 0, 0, L0, -9, -9), { t0: T + .1, t1: T + B.tend.pas, x: 52, y: 19, lacet: 74, leve: 7 }], gauche: [repos(1, 0, 0, L0, -9, -9), { t0: T + .44, t1: T + .68, x: 15, y: 1, lacet: 56, leve: 2 }] };
/** la main se referme, et tout le bras tire : il se redresse avec nous, prêt à faire son pas */
const ferme: Acte = { ...base, corps: [...base.corps, [R + .07, { lc: .1, lb: -60, lean: 45, bp: 24 }], [R + B.ferme.serre, { lc: 1, lb: -30, hz: 24, bp: 31 }, 'choc'], [R + .3, { lean: 35, bp: 23, twist: -12, hz: 26.5 }], [R + B.ferme.n, { hz: 32, hpitch: 6, lean: 19, side: 1, twist: -3, bp: 12, br: 0, by: -4, rx: -18, ry: 6, rz: 30, elb: .5 }]], main: [...base.main, [R + .07, { x: 88, y: 32, z: 24 }], [R + B.ferme.serre, { x: 85, y: 31, z: 22 }], [R + .3, { x: 75, y: 27, z: 27 }], [R + B.ferme.n, { x: 58, y: 19, z: 30 }]] };
/** elle n'a rien trouvé : il ramène le bras, puis le pied, puis le sommeil le reprend */
const rentre: Acte = { ...base, corps: [...base.corps, [R + .2, { lean: 36, bp: 16, lc: .4, hz: 26 }], [R + .5, { hz: 31, hpitch: 5, lean: 20, twist: -4, side: 0, bp: 12, br: 3, by: -8, rx: -16, ry: 10, rz: 28, elb: .4 }], [R + .8, { hz: 33, lean: 17, bp: 14 }], [R + 1.1, { ...DORT, bp: DORT.bp + 4, hz: DORT.hz - .8 }], [R + B.rentre.n, DORT, 'stop']],
  main: [...base.main, [R + .22, { x: 66, y: 24, z: 32 }], [R + .55, { k: .5, x: 30, y: 9, z: 30 }], [R + .75, { k: 0 }]], x: [...base.x, [R + .1, { x: 37 }], [R + .62, { x: 4, y: 1 }], [R + .85, { x: 0, y: 0 }, 'stop']],
  droit: [...base.droit, pied(0, 0, 0, R + .3, R + .62, { leve: 4 })], gauche: [...base.gauche, pied(1, 0, 0, R + .64, R + .84)] };
const recouche: Acte = { ...base, calme: true, corps: [...LEVE, [T + .25, { lean: 15, bp: 9, by: -10, br: 3, up: 1 }], [T + .66, { ...DORT, bp: DORT.bp + 4, hz: DORT.hz - .8 }], [T + B.recouche.n, DORT, 'stop']], main: [[0, {}]], x: [[0, {}]], droit: base.droit.slice(0, 1), gauche: base.gauche.slice(0, 1) };

/** `o` : le rang de l'est, en miroir. */
function scene(a: Acte, o: boolean): Scene {
  const s = o ? -1 : 1, x = fil({ x: 0, y: 0 }, a.x), c = fil<VPose>(DORT, a.corps), m = fil<Main>({ k: 0, x: 14, y: 4, z: 24 }, a.main), racine = (t: number): Racine => { const q = x(t); return { x: s * q.x, y: q.y, lacet: s * L0, jambes: s * L0 }; };
  const pieds = (l: readonly Appui[]) => l.map(q => ({ ...q, x: s * q.x, lacet: s * q.lacet }));
  return { avant: 1.6, racine, pieds: o ? [pieds(a.gauche), pieds(a.droit)] : [a.droit, a.gauche], souffle: 2, // le linceul s'envole avec le pas ; l'air l'épaissit quand il s'arrête, sinon il passerait par-dessus sa cloche
    env: t => { const k = a.calme ? 0 : smooth(T + .06, T + .2, t) * (1 - smooth(T + .9, T + 1.5, t)), r = a.calme ? 0 : smooth(R, R + .2, t); return { epais: 3 + 9 * k + 6 * r, vent: [-s * 150 * k, -40 * k, -210 * k - 120 * r] }; }, tinte: t => (t > B.leve.glas && t < B.leve.glas + .22 ? (Math.floor(t * 30) & 1 ? 1 : -1) * 1.1 : 0),
    corps: t => { const u = Math.max(0, t), p = c(u), q = m(u), h = versCorps({ x: x(u).x, y: x(u).y, lacet: L0, jambes: 0 }, q.x, q.y, q.z), k = q.k, v = .5 * Math.sin(TAU * u / 2.4) * smooth(.5, .9, u), r: VPose = { ...p, hz: p.hz + .3 * v, bp: p.bp + .8 * v, lx: lerp(p.lx, h[0], k), ly: lerp(p.ly, h[1], k), lz: lerp(p.lz, h[2], k) }; return o ? envers(r) : r; } };
}
const CADRE = { w: 300, h: 190, ax: 150, ay: 130 };
export function brasJobs(): Jobs {
  const out: Jobs = {}; for (const [d, o] of [['e', false], ['w', true]] as const) {
    const va = (a: Acte, de: number, fin: number) => () => cuire(scene(a, o), de, fin, B.fps, { cadre: CADRE, tete: bell });
    out[`bras_leve_${d}`] = va(base, 0, T); out[`bras_tend_${d}`] = va(base, T, R); out[`bras_ferme_${d}`] = va(ferme, R, R + B.ferme.n); out[`bras_rentre_${d}`] = va(rentre, R, R + B.rentre.n); out[`bras_recouche_${d}`] = va(recouche, T, T + B.recouche.n);
  } return out;
}
