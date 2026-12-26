/**
 * LE VEILLEUR, AVANT ET APRÈS : au chevet d'un lit, puis sur celui qu'il vient de prendre.
 * Les deux scènes partagent les mêmes images clés (`BORDE`, `SALUE`) : ce qu'il fait au drap, il le refait à la cape, au pixel près. Ne pas les régler l'une sans l'autre.
 * Lui d'un côté, le lit ou le corps de l'autre, peints à part : l'étoffe est simulée avec SES doigts, et le jeu les remet ensemble par la profondeur.
 * Tout est ancré à ses pieds, tourné vers l'est ; vers l'ouest, le jeu retourne l'image.
 */
import { hex, noise, ramp } from '../paint/kit';
import { M as HM, type HeroPose, HeroSim, NU, REST, type Rig, buildHero, pinAt, rig } from './hero';
import { YAW, seq as heros } from './hero_clips';
import { lanternStamp } from './lantern';
import { type Bone, type V, add, aim, at, child, clamp, deg, dir, keys, lerp, mix, mul, smooth, sub, type Ease } from './math';
import { type CMat, Mesh } from './mesh';
import { type Capsule, Cloth, breeze } from './cloth';
import { KD, shoot, type Stamp } from './pixel';
import { STAND, VSim, bellBone, buildVeilleur, vrig, type VPose, type VRig } from './veilleur';
import { PRAY, type Act, bake, capOf, envers, seq } from './veilleur_clips';
import { torsoYaw } from '../../src/art/stride';
import type { Baked, Jobs, Shot } from './types';

const HZ = 240, YV = torsoYaw(capOf('e')) / deg, cy = Math.cos(YV * deg), sy = Math.sin(YV * deg);
/** Le milieu du lit, ou du corps : là où sa cloche touche le sol (BLOW, src/world/watcher.ts), en unités du modèle. Tête à l'ouest, vers lui. */
const C: V = [28, 18, 0];
/** Le bougeoir, sur sa caisse, au bord du lit. */
const MECHE: V = [14, 40, 10];

// ── son corps ──
/** Sa pose, plus l'endroit du monde que touchent les doigts de chaque main (a : la droite, vers nous ; b : la gauche). `va`, `vb` : 0, la main suit la pose ; 1, elle suit ce point. */
interface Pose extends VPose { ax: number; ay: number; az: number; bx: number; by2: number; bz2: number; va: number; vb: number }
type Cle = [number, Partial<Pose>, Ease?];
/** Le bout des doigts, au milieu de la main (même construction que `hand`, veilleur.ts). */
export function doigts(r: VRig, p: VPose, s: 0 | 1): V {
  const curl = s ? p.lc : p.rc, bend = s ? p.lb : p.rb, b: Bone = child({ ...aim(r.el[s], r.ha[s], dir(r.root, [0, 1, 0])), o: r.ha[s] }, [0, 0, 0], 0, -bend * deg, 0), a = curl * 54 * deg;
  const k = at(b, [0, 0, 7]), q = add(k, mul(dir(b, [0, -Math.sin(a), Math.cos(a)]), 5)); return add(q, mul(dir(b, [0, -Math.sin(2 * a), Math.cos(2 * a)]), 3.4));
}
/** Pose ses mains pour que les doigts soient exactement où il faut. */
function vise(p: Pose): VPose {
  const o: VPose = { ...p };
  for (const s of [0, 1] as const) {
    const v = s ? p.vb : p.va; if (v <= 0) continue; const but: V = s ? [p.bx, p.by2, p.bz2] : [p.ax, p.ay, p.az], q: VPose = { ...o };
    for (let i = 0; i < 9; i++) { const e = sub(but, doigts(vrig(q, YV), q, s)), x = e[0] * cy - e[1] * sy, y = e[0] * sy + e[1] * cy; if (s) { q.lx += x * .8; q.ly += y * .8; q.lz = Math.max(1.6, q.lz + e[2] * .8); } else { q.rx += x * .8; q.ry += y * .8; q.rz = Math.max(1.6, q.rz + e[2] * .8); } }
    for (const k of s ? ['lx', 'ly', 'lz'] as const : ['rx', 'ry', 'rz'] as const) o[k] = lerp(p[k], q[k], v);
  }
  return o;
}
const main = (x: number, y: number, z: number): Partial<Pose> => ({ ax: x, ay: y, az: z }), gauche = (x: number, y: number, z: number): Partial<Pose> => ({ bx: x, by2: y, bz2: z });
const deux = (x: number, z: number, e = 10.5): Partial<Pose> => ({ ...main(x, C[1] + e, z), ...gauche(x, C[1] - e, z) });
const depart = (o: Partial<Pose>): Pose => ({ ...STAND, ax: 20, ay: 34, az: 16, bx: 26, by2: 6, bz2: 16, va: 0, vb: 0, ...o });

/** À genoux au bord, un pied devant, comme après son coup : ces pieds-là ne bougent plus. */
const GENOU: Partial<Pose> = { frx: -7, fry: 13, frz: 0, frp: 0, flx: 7, fly: -17, flz: 1.5, flp: 60, elb: 1 };
/** Penché dessus, la cloche basse. */
const PENCHE: Partial<Pose> = { ...GENOU, hx: 0, hz: 17.6, hy: -1, hpitch: 26, lean: 35, bp: 40, br: 0, by: 0, up: 0, bz: 0, side: 0, twist: 0, hyaw: 0, hroll: 0 };
const OURLET = 40, EPAULES = 25;
/**
 * LE GESTE. Il prend l'ourlet des deux mains, le soulève, le ramène jusqu'aux épaules, le pose, et l'y laisse un instant sous ses paumes. Secondes, depuis `t`.
 */
const BORDE = (t: number): Cle[] => [
  [t, { ...PENCHE, hy: 1.5, hz: 16.6, lean: 40, va: 1, vb: 1, ...deux(OURLET, 5), rc: .2, lc: .2, rb: -46, lb: -46 }],
  [t + .16, { rc: .75, lc: .75, ...deux(OURLET, 5.4) }],
  [t + .62, { hy: 0, hz: 18.4, lean: 34, bp: 34, ...deux(33, 14.5) }, 'in'],
  [t + 1.12, { ...PENCHE, hy: -2.6, hz: 18, lean: 33, bp: 39, ...deux(EPAULES + 1.5, 10.6), rb: -38, lb: -38 }, 'out'],
  [t + 1.34, { hz: 17, lean: 36, bp: 43, ...deux(EPAULES, 5.8), rc: .5, lc: .5 }],
  [t + 1.5, { rc: .1, lc: .1, rb: -58, lb: -58, ...deux(EPAULES + 2.5, 7) }],
  [t + 1.74, { bp: 45 }],
];
const BORDE_S = 1.74;
/** LE SALUT. Les mains se retirent d'abord ; puis tout le poids de la cloche descend, et reste. */
const SALUE = (t: number): Cle[] => [
  [t, {}], [t + .34, { va: 0, vb: 0, rx: -13, ry: 17, rz: 17, lx: 13, ly: 15, lz: 17, rc: .4, lc: .4, rb: -6, lb: -6, hz: 18.4, hy: -3.4, lean: 27, bp: 22 }],
  [t + 1.02, { hz: 17.4, hy: -4, lean: 35, bp: 58, rx: -12, ry: 18, rz: 14, lx: 12, ly: 16, lz: 14 }], [t + 1.3, { bp: 55, lean: 34.4 }],
];

// ── AVANT : son métier ──
/** La bouche de la cloche juste au-dessus de la mèche, puis posée autour (angles cherchés par le calcul). */
const AU_DESSUS: Partial<Pose> = { ...GENOU, hx: -7.7, hy: 9.8, hz: 16.5, hpitch: 36.6, hyaw: -31.4, hroll: -1.4, lean: 46.7, twist: -19.9, side: 2, bz: -4.4, bp: 0, br: 0, by: 0, up: 0 };
const COUVRE: Partial<Pose> = { ...AU_DESSUS, hx: -8, hy: 9.6, hz: 15.6, hpitch: 44, hyaw: -29, hroll: -1.6, lean: 54.8, twist: -19.8, side: 1.8, bz: -5 };
const T_LIT = 8.8, LIT_BORDE = 1.2, LIT_COUVRE = 3.05, LIT_SALUE = 5.95;
const LIT = keys<Pose>(depart({}), [
  [0, {}], [.18, { hz: 32, lean: 22, bp: 14 }],
  // un pas vers le lit, puis il descend sur un genou
  [.42, { hz: 31, frx: -7, fry: 9, frz: 4.4, frp: -10, lean: 26, bp: 20 }], [.6, { ...GENOU, flp: 30, fly: -12, flz: 0, hz: 26.6, hpitch: 10, lean: 30, bp: 26 }, 'in'], [.95, { ...PENCHE, va: 1, vb: 1, ...deux(OURLET - 4, 12), rc: .1, lc: .1, rb: -36, lb: -36 }],
  ...BORDE(LIT_BORDE),
  // la flamme, maintenant : il se tourne vers elle, une main la garde du vent, et la cloche vient par-dessus sans la toucher
  [LIT_COUVRE + .55, { ...PENCHE, hx: -5, hy: 3, hz: 19, hpitch: 22, lean: 30, hyaw: -22, twist: -16, bp: 22, by: -8, ...main(27, 36, 13), rc: .55, rb: -10, vb: 0, lx: 15, ly: 13, lz: 15, lb: -30, lc: .3 }],
  [LIT_COUVRE + .85, { bp: 26 }],
  [LIT_COUVRE + 1.4, { ...AU_DESSUS, ...main(30, 30, 9), rc: .2, rb: -44, lx: 3.6, ly: 34, lz: 7.4, lb: -46, lc: .1 }], [LIT_COUVRE + 1.55, {}],
  [LIT_COUVRE + 2.1, { ...COUVRE, ...main(31, 29, 6.4) }], [LIT_COUVRE + 2.45, {}],
  [LIT_SALUE, { ...PENCHE, hx: 0, hz: 19.4, hy: -3.4, hpitch: 16, lean: 30, bp: 24, va: 0, vb: 0, rx: -15, ry: 16, rz: 18, lx: 13.6, ly: 15, lz: 17, rc: .4, rb: -8, lc: .4, lb: -8 }],
  ...SALUE(LIT_SALUE - .34).slice(2),
  // il se relève
  [7.85, { ...PENCHE, hz: 24, hy: 0, hpitch: 10, lean: 33, bp: 26, flp: 30, fly: -12, flz: 0 }, 'in'], [8.2, { ...STAND, hz: 32, lean: 24, bp: 17, frx: -7, fry: 9, frz: 3.6, flx: 5.4, fly: -5, flp: 8 }], [8.4, { ...STAND, hz: 32.4, lean: 20 }], [T_LIT, STAND],
]);
/** On l'a dérangé : la flamme éteinte, il relève la tête, écoute, une main encore sur le lit, puis se met debout. Secondes, depuis `QUITTE`. */
const QUITTE = 5.25, T_QUITTE = 2.2;
const DERANGE = keys<Pose>(LIT(QUITTE), [
  [.12, {}], [.4, { ...PENCHE, hx: -4, hy: 3, hz: 19.6, hpitch: 20, lean: 26, hyaw: -12, twist: -8, bp: 10, bz: 0, va: 0, rx: -14, ry: 22, rz: 16, rc: .3, rb: -20, lx: 6, ly: 30, lz: 9, lb: -40, lc: .15 }],
  [.72, { hx: 0, hy: -2, hz: 20.6, hpitch: 6, hyaw: 0, twist: 6, lean: 13, bp: -5, by: 16, br: 9, ry: 17, rz: 20, lx: 12, ly: 22, lz: 15, lb: -24 }, 'out'], [1.2, { by: 18, br: 10, bp: -4 }],
  [1.5, { hz: 24, hpitch: 10, lean: 30, bp: 16, by: 6, br: 3, twist: 0, flp: 30, fly: -12, flz: 0, lx: 13, ly: 14, lz: 18, lb: -8 }, 'in'], [1.86, { ...STAND, hz: 32, lean: 23, bp: 16, frx: -7, fry: 9, frz: 3.6, flx: 5.4, fly: -5, flp: 8 }], [2.02, { ...STAND, hz: 32.5, lean: 20 }], [T_QUITTE, STAND],
]);
/** Il retourne à sa place et s'y remet à genoux, l'un après l'autre : la première image est `idle`, la dernière `sleep`. */
const AGENOUILLE: Act = { n: 27, fps: 10, legs: true, events: { 9: 'genou', 14: 'genou', 18: 'main' }, pose: seq(27, STAND, [
  [3, { hz: 32, lean: 23, bp: 15 }], [6, { hz: 27, hy: -1, hpitch: 5, lean: 28, bp: 20, frx: -6.4, fry: 8, flx: 6, fly: -10, flz: .6, flp: 26, ry: 18, rz: 22, ly: 17, lz: 21 }, 'in'], [9, { hz: 19.6, hy: -2, hpitch: 9, lean: 33, bp: 27, fry: 8, fly: -16.6, flz: 1.5, flp: 60, ry: 21, rz: 15, ly: 20, lz: 14 }, 'in'],
  [10.4, { hz: 20.2, bp: 23 }, 'out'], [12, { hz: 19, lean: 35, frz: 2.2, fry: -4, frp: 18, bp: 25 }], [14, { hz: 16.2, hy: -3.4, hpitch: 13, lean: 37, frx: -6, fry: -17, frz: 1.5, frp: 62, fly: -18, flp: 62, bp: 30, rz: 11, lz: 12 }, 'in'],
  [15.4, { hz: 16.6, bp: 27 }, 'out'], [18, { ...PRAY, hz: 14.6, bp: 28, lean: 38 }], [22, { ...PRAY, hz: 13.6, lean: 40.6, bp: 32 }], [26, PRAY]]) };

// ── PENDANT : c'est la lampe qu'il veut ──
/** Ses deux mains autour d'un point à hauteur `z`, à l'aplomb de là où sa cloche tombera, `e` px de part et d'autre. */
const autour = (z: number, e: number): Partial<Pose> => ({ ...main(C[0] - 1, C[1] + e, z), ...gauche(C[0] + 1, C[1] - e, z), va: 1, vb: 1 });
const ELANCE: Partial<VPose> = { hz: 29, hpitch: 10, lean: 32, bp: 24, elb: .8 };
const cote = (pose: (t: number) => Pose): Act['pose'] => (t, cap) => { const p = vise(pose(t)); return Math.cos(cap) < 0 ? envers(p) : p; };
/** Le temps de son petit pas (src/world/snuff.ts, PAS), sans ses jambes : ses mains vont à la lampe, se referment autour comme autour d'une bougie, et la suivent quand le héros la lève. */
const VERS = keys<Pose>(depart({ ...ELANCE, ...main(23, 28, 32), ...gauche(27, 10, 32), va: 1, vb: 1, rc: .1, lc: .1, rb: -20, lb: -20 }), [[.05, {}], [.15, { ...autour(37, 6), lean: 33, bp: 20, rc: .45, lc: .45, rb: -4, lb: -4 }], [.25, { ...autour(41, 4.6), rc: .6, lc: .6, bp: 8, lean: 29 }]]);
/** Il la tient, il la tire à lui ; elle lui échappe, et ce sont les bras de son coup qui montent. Finit sur les bras levés de `slam`. */
const ARRACHE = keys<Pose>(VERS(.22), [[.03, { fry: 13, fly: -13, flp: 26, frp: 0 }], [.11, { ...autour(47, 5.6), hz: 31, lean: 16, bp: -14, hy: -2, rc: .5, lc: .5 }],
  [.24, { hz: 33.6, hy: -4, hpitch: -3, lean: -7, bp: -50, up: 4, va: 0, vb: 0, rx: -24, ry: 10, rz: 80, lx: 19, ly: 16, lz: 84, rc: .1, lc: .1, rb: -20, lb: -20, elb: 1, fry: 7, fly: -9, flp: 6 }], [.4, { hz: 35.6, lean: -15, bp: -58, up: 6, rx: -27, ry: -2, rz: 87, lx: 20, ly: 8, lz: 93, rc: 0, lc: 0, fry: 5, fly: -8, flp: 0 }]]);
export const GESTES: Record<string, Act> = {
  vers: { n: 6, fps: 20, flow: () => 50, pose: cote(t => VERS(t * .25)) },
  arrache: { n: 9, fps: 20, legs: true, quand: [1, 2, 3, 4, 5, 6, 7], flow: i => Math.max(20, 60 - i * 10), grip: .12, pose: cote(t => ARRACHE(t * .4)) },
  agenouille: AGENOUILLE,
};

// ── APRÈS ──
const T_APRES = 7, MAIN_SUR = 1.72, CAPE = 3.3, APRES_SALUE = 5.1;
/** La lampe éteinte, tombée hors de sa main ; l'endroit de son bras où la main de pierre se pose. */
const LAMPE: V = [46, 47, 0], BRAS: V = [29, 25, 7.6];
/** La cloche au sol : la dernière image de son coup, avant qu'il se relève. */
const FRAPPE: Partial<Pose> = { ...GENOU, hz: 14, hy: 2, hpitch: 36, lean: 46, bz: -12.5, bp: 0, rx: -17, ry: 31, rz: 6, lx: 17, ly: 33, lz: 6, rc: .1, lc: .1, rb: -70, lb: -70 };
/** Il a touché quelque chose. Tout recule d'un bloc, la main contre lui ; la cloche, trop lourde, arrive après. */
const RETIRE = (t: number): Cle[] => [
  [t, { ...PENCHE, hz: 16.4, hy: 1, lean: 40, bp: 34, twist: -8, va: 1, ...main(...BRAS), rc: .3, rb: -50, lx: 14, ly: 22, lz: 9, lc: .2, lb: -40, vb: 0 }],
  [t + .13, { rc: .42, bp: 35 }],
  [t + .26, { hz: 20.6, hy: -6.5, hpitch: 4, lean: 12, twist: 10, side: 3, bp: 2, va: 0, rx: -13, ry: 7, rz: 41, rc: 1.05, rb: 18, lx: 16, ly: 8, lz: 20, lc: .5, lb: -6 }, 'out'],
  [t + .42, { hz: 20, bp: 12, lean: 14 }], [t + .62, { bp: 10 }],
];
const APRES = keys<Pose>(depart(FRAPPE), [
  [0, {}], [.3, {}],
  // elle pèse, puis cède
  [.5, { hz: 14.6, lean: 45, bz: -11.6, bp: -3 }, 'in'], [.92, { ...PENCHE, hz: 19.6, hy: -3, hpitch: 14, lean: 32, bz: 0, bp: 25, rx: -15, ry: 24, rz: 12, lx: 14, ly: 24, lz: 10, rb: -30, lb: -30, rc: .2, lc: .2 }, 'out'],
  // elle ne voit rien, il cherche la lampe : deux tapes sur la pierre, de plus en plus près
  [1.06, { va: 1, ...main(16, 41, 6.4), hz: 18.4, lean: 36, twist: -9, bp: 30, by: -14, br: -8, rb: -44 }], [1.16, { ...main(18, 42, 1.2) }, 'in'], [1.27, { ...main(23, 43, 5) }, 'out'], [1.38, { ...main(27, 41, 1.2), twist: -7 }, 'in'], [1.54, { ...main(28, 34, 9.5), by: -6, br: -4 }, 'out'],
  ...RETIRE(MAIN_SUR).map(([t, p, e], i): Cle => (i ? [t, p, e] : [t, { by: 0, br: 0, ...p }, 'in'])),
  // rien ne bouge : c'est là qu'on comprend, ne pas l'écourter
  [2.98, { bp: 10.6 }],
  // puis il revient, très lentement, les deux mains ouvertes
  [CAPE, { hz: 19, hy: -2.4, hpitch: 14, lean: 28, twist: 0, side: 0, bp: 30, rx: -14, ry: 22, rz: 17, rc: .15, rb: -24, lx: 14, ly: 22, lz: 16, lc: .15, lb: -24 }],
  ...BORDE(CAPE + .2).map(([t, p, e], i): Cle => (i ? [t, p, e] : [t, p, 'io'])),
  ...SALUE(APRES_SALUE + .04), [T_APRES, { bp: 57, lean: 34.8 }],
]);
/** Les fois suivantes : la main, déjà sur nous, se retire ; il s'incline. */
const T_COURT = 2.5;
const COURT = keys<Pose>(depart({ ...PENCHE }), [...RETIRE(.42).map(([t, p, e]): Cle => [t, p, e]), [1.3, {}], ...SALUE(1.12).slice(1).map(([t, p, e]): Cle => [t, { ...PENCHE, ...p }, e])]);

// ── ce que ses mains tiennent ──
const lin = ramp('2c2c48 5a5a78 8c8a9c b8b2b4 dcd4c8 f4ecd8');
const LIN: CMat = { ramp: lin, bias: .5, base: .66, form: 1.05, tex: (u, v) => (noise(u * .5, v * .7, 7) - .5) * .12 - (v < 1.6 ? .2 : 0), back: { ramp: lin, base: .5 } };
const PAILLE: CMat = { ramp: ramp('1c1828 3c3040 6a5648 947a58 bca070'), base: .5, form: .8, tex: (u, v) => (noise(u * .9, v * 2.4, 3) - .5) * .4 };
const OREILLER: CMat = { ramp: lin, base: .6, form: 1.1 }, BOIS: CMat = { ramp: ramp('140e1c 2c1e2c 4c3438 70503e 94724c'), base: .5, tex: (u, v) => (noise(u * .4, v * 2, 5) - .5) * .3 }, CIRE: CMat = { ramp: ramp('4a3a3c 94806a d8c8a0 fff4d4'), base: .66, noLine: false };
/** La cape rabattue sur lui : la même étoffe que la sienne, son ourlet déchiré devant. */
const CAPE_M: CMat = { ...HM.cape!, bias: .8, cut: (u, v) => v < .6 + 1.5 * noise(u * .24, 2, 41), tex: (u, v) => -.14 * smooth(5, 0, v) + (noise(u * .3, v * .4, 5) - .5) * .06 };

/** Une étoffe posée à plat sur un lit ou sur un corps, dont l'ourlet (ligne 0) a été rabattu vers les pieds. */
class Pan extends Cloth {
  constructor(readonly nx: number, readonly ny: number, readonly pas: number, x0: number, z: number) { super(nx, ny, (i, j) => [x0 + i * pas, C[1] + (j - (ny - 1) / 2) * pas, z], { width: () => pas, height: () => pas, bend: .09 }); }
  y(j: number) { return C[1] + (j - (this.ny - 1) / 2) * this.pas; }
  /** l'ourlet entier au point x, z : pour le rabattre avant que la scène commence */
  rabat(x: number, z: number) { for (let j = 0; j < this.ny; j++) this.pin(0, j, [x, this.y(j), z]); }
  lache() { for (let j = 0; j < this.ny; j++) this.free(0, j); }
  /** ce que chaque main pince : trois points de l'ourlet, et ceux juste derrière */
  prend(a: V, b: V) { for (const m of [a, b]) { const j0 = Math.round((m[1] - C[1]) / this.pas + (this.ny - 1) / 2); for (let j = j0 - 1; j <= j0 + 1; j++) for (const i of [0, 1]) this.pin(i, j, [m[0] + i * this.pas * .8, m[1] + (j - j0) * this.pas * .8, m[2] - i * .5]); } }
  libere() { for (let i = 0; i < 2; i++) for (let j = 0; j < this.ny; j++) this.free(i, j); }
  peint(m: Mesh, mat: CMat, sol: number) { const g = this.rowsOf(); m.grid(g, mat, (i, j) => [j * this.pas, i * this.pas, 0], (i, j) => { const q = (a: number, b: number) => g[clamp(a, 0, this.nx - 1)]![clamp(b, 0, this.ny - 1)]![2]; return clamp((g[i]![j]![2] - (q(i - 2, j) + q(i + 2, j) + q(i, j - 2) + q(i, j + 2)) / 4) * .17, -.26, .18) + clamp((g[i]![j]![2] - sol) * .012, 0, .1); }); }
}
/** Ce qui est dessous retient l'étoffe : le bloc du lit, ou le sol. */
function repose(c: Cloth, b: { x0: number; x1: number; y0: number; y1: number; h: number }, frein: number) {
  for (let k = 0; k < c.p.length; k += 3) { if (!c.inv[k / 3]) continue; const x = c.p[k]!, y = c.p[k + 1]!, z = c.p[k + 2]!; if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || z > b.h) continue; c.p[k + 2] = b.h; c.v[k + 2] = Math.max(0, c.v[k + 2]!); c.v[k] = c.v[k]! * frein; c.v[k + 1] = c.v[k + 1]! * frein; }
}
const rien = (): V => [0, 0, 0];
const prise = (t: number, de: number): boolean => t >= de + .14 && t < de + 1.42;

// ── le lit ──
const GRABAT = { x0: 9, x1: 57, y0: 7, y1: 29, h: 4 };
export class Couchette {
  drap = new Pan(24, 19, 1.5, EPAULES - 2, GRABAT.h + 1); t = 0; tenu = false;
  constructor() { for (let k = 0; k < 1.2 * HZ; k++) { this.drap.rabat(lerp(EPAULES - 2, OURLET, smooth(0, .8, k / HZ)), GRABAT.h + .6 + 5 * Math.sin(Math.PI * smooth(0, .8, k / HZ))); this.pas(1 / HZ, null); } this.drap.lache(); for (let k = 0; k < .8 * HZ; k++) this.pas(1 / HZ, null); }
  pas(dt: number, m: [V, V] | null) {
    this.t += dt; if (m) { this.drap.prend(...m); this.tenu = true; } else if (this.tenu) { this.drap.libere(); this.tenu = false; }
    // le bout du drap est pris sous la paille
    for (let j = 0; j < this.drap.ny; j++) this.drap.pin(this.drap.nx - 1, j, [GRABAT.x1 + .5, clamp(this.drap.y(j), GRABAT.y0, GRABAT.y1), GRABAT.h - 1]);
    this.drap.step(dt, this.t, { gravity: 210, drag: 6, wind: rien, ground: [0, 0, 0], friction: .7 }, []); repose(this.drap, { ...GRABAT, h: GRABAT.h + .9 }, .72);
  }
  peint(m: Mesh) {
    const g = GRABAT, r: Bone = { o: [(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
    m.box(r, [0, 0, g.h / 2], [(g.x1 - g.x0) / 2, (g.y1 - g.y0) / 2, g.h / 2], PAILLE, .96); m.ell(r, [g.x0 + 6 - r.o[0], 0, g.h + 1.2], [5, 8.6, 2.3], OREILLER, 14);
    this.drap.peint(m, LIN, g.h);
    const b: Bone = { ...r, o: [MECHE[0], MECHE[1], 0] }; m.box(b, [0, 0, 2.8], [4.6, 4, 2.8], BOIS, .94); m.lathe(b, [[3, 5.6], [3.2, 6.2], [1.6, 6.6], [1.5, 9.4], [.4, 9.7]], CIRE, { seg: 10 });
  }
}
/** La petite flamme : quatre images, et plus rien quand la cloche l'a prise. */
const F: Stamp['key'] = { a: { c: hex('ff8a34'), emit: .85 }, y: { c: hex('ffc458'), emit: 1 }, w: { c: hex('fff2c8'), emit: 1 } };
const FLAMMES = [['.a.', '.y.', 'aya', 'ywa', '.w.'], ['...', 'a..', 'ay.', 'ywa', '.w.'], ['.a.', '.a.', '.ya', 'awy', '.w.'], ['...', '..a', '.ya', 'ayw', '.w.']];
export const vueLit = (c: Couchette, i: number, flamme: boolean): Shot => { const m = new Mesh(); c.peint(m); return { frame: shoot(m, { w: 96, h: 60, ax: 14, ay: 34, stamps: flamme ? [{ rows: FLAMMES[i & 3]!, key: F, at: [MECHE[0], MECHE[1], MECHE[2] + 3.6], ax: 1, ay: 0, bias: .5 }] : [] }), ...(flamme ? { flame: [MECHE[0], MECHE[1] * KD, MECHE[2] + 2] as V } : {}) }; };

// ── le corps ──
interface Gisant extends HeroPose { px: number; py: number }
/** Sur le dos, là où le bronze l'a laissé, les bras tombés ; la capuche un peu tournée vers nous. */
export const TOMBE: Gisant = { ...REST, px: 37, py: C[1], ryaw: 104, hx: 0, hy: 0, hz: 2.7, hpitch: -85, lean: 0, side: 5, twist: 0, npitch: 6, nyaw: -60, nroll: 20, rx: -8.2, ry: -3.4, rz: 1, lx: 8.6, ly: -7, lz: 1, frx: -4.2, fry: 15.2, frz: .4, frp: -52, flx: 3.2, fly: 16, flz: .4, flp: -30, openR: 1, openL: .9 };
const glisse = (r: Rig, d: V): Rig => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Array.isArray(v) ? add(v as V, d) : { ...(v as Bone), o: add((v as Bone).o, d) }])) as unknown as Rig;
export const corps = (p: Gisant) => glisse(rig(p, YAW.s), [p.px, p.py, 0]);
export class Etendu extends HeroSim {
  pan = new Pan(18, 21, 1.4, EPAULES, 8); tenu = false;
  constructor(readonly d0: Gisant = TOMBE) {
    super(d0, YAW.s, { gust: 0, period: 3, wind: [0, 0, 0], ground: [0, 0, 0], tail: [-8, 26, 0], tailGust: 0 }); const d: V = [d0.px, d0.py, 0]; for (const c of [this.cape, ...this.tails]) for (let k = 0; k < c.p.length; k++) c.p[k]! += d[k % 3]!;
    for (let k = 0; k < 1.2 * HZ; k++) { this.pan.rabat(lerp(EPAULES, OURLET - 1, smooth(0, .8, k / HZ)), 7.4 + 5 * Math.sin(Math.PI * smooth(0, .8, k / HZ))); this.pas(d0, 1 / HZ, null); } this.pan.lache(); for (let k = 0; k < .8 * HZ; k++) this.pas(d0, 1 / HZ, null);
    // le bas de la cape est pris sous ses jambes
    for (let j = 0; j < this.pan.ny; j++) this.pan.pin(this.pan.nx - 1, j, this.pan.get(this.pan.nx - 1, j));
  }
  pas(p: Gisant, dt: number, m: [V, V] | null): Rig {
    const r = corps(p), caps = this.caps(r); this.t += dt; const e = { gravity: 230, drag: 6, wind: rien, ground: [0, 0, 0] as V, friction: .75 };
    for (let j = 0; j < NU; j++) this.cape.pin(0, j, add(pinAt(rig(p, YAW.s), p, j), [p.px, p.py, 0])); this.cape.step(dt, this.t, e, caps);
    const cou = at(r.chest, [1.2, -2.6, 9.7]); this.tails.forEach((c, k) => { for (let j = 0; j < 3; j++) c.pin(0, j, add(cou, [k * .8 - 1, 2 + (j - 1) * .8, 1])); c.step(dt, this.t, { ...e, gravity: 120, wind: breeze([-4, 16, 0], 0, 3) }, caps.slice(0, 2)); });
    if (m) { this.pan.prend(...m); this.tenu = true; } else if (this.tenu) { this.pan.libere(); this.tenu = false; }
    const sous: Capsule[] = [...caps.map(c => ({ ...c, ra: c.ra + .8, rb: c.rb + .8 })), ...[r.footR, r.footL].map(f => ({ a: at(f, [0, -.6, 1]), b: at(f, [0, 2.6, 1]), ra: 2, rb: 1.8 }))]; this.pan.step(dt, this.t, { ...e, grip: .25 }, sous); return r;
  }
}
const CLOCHETTE: Stamp['key'] = { d: { c: hex('3a2420') }, b: { c: hex('8a5c34') }, B: { c: hex('d09a48'), nz: .3 }, H: { c: hex('fff0b0'), nz: .6 } };
export const vueCorps = (s: Etendu, r: Rig): Shot => { const m = new Mesh(); buildHero(m, r, s); s.pan.peint(m, CAPE_M, 3); return { frame: shoot(m, { w: 96, h: 60, ax: 14, ay: 34, stamps: [lanternStamp(LAMPE, { lit: false, flick: 0, fallen: true }), { rows: ['.d.', 'dHb', 'dBb'], key: CLOCHETTE, at: add(r.hip.o, dir(r.hip, [-2.4, 3.6, .6])), ax: 1, ay: 0, bias: .1 }] }) }; };
/** Sa main de pierre se pose sur lui, puis le quitte : le bras s'enfonce à peine, et remue quand elle s'arrache. */
const sousLaMain = (de: number) => heros(100, TOMBE, [[de * 10 - .6, {}], [de * 10, { hz: 2.4, rz: .8, nyaw: -58 }], [de * 10 + 1.4, {}], [de * 10 + 2.6, { hz: 2.8, rx: -9.2, ry: -2.6, rz: 1.6, nyaw: -65 }, 'out'], [de * 10 + 5, { hz: 2.7, rz: 1, nyaw: -62 }]] as Parameters<typeof heros>[2]) as unknown as (t: number) => Gisant;

// ── cuisson ──
interface Scene { /** seconde d'où l'on commence à peindre ; ce qui précède est joué pour l'étoffe */ de?: number; T: number; fps: number; pose: (t: number) => Pose; borde: number | null; corps?: (t: number) => Gisant; flamme?: number; /** vitesse de l'air qui le prend de face, par instant */ air?: (t: number) => number; events: Record<number, string> }
/** Joue la scène d'un bout à l'autre. Lui, et ce qu'il touche, image par image. `quand` : les seules images à peindre. */
export function joue(s: Scene, quand?: (i: number) => boolean): { lui: Shot[]; reste: Shot[]; ecart: string[] } {
  const p0 = vise(s.pose(0)), sim = new VSim({ ...p0, hpitch: 0, lean: 0 }, YV, { gust: 4, period: 4, wind: [0, 0, 0], ground: [0, 0, 0], grip: .12 }), lit = s.corps ? null : new Couchette(), mort = s.corps ? new Etendu() : null, ecart: string[] = [];
  // on l'habille debout, puis il prend sa pose
  for (let k = 0; k < HZ * .6; k++) { const u = k / (HZ * .6); sim.step({ ...p0, hpitch: p0.hpitch * u, lean: p0.lean * u }, YV, 1 / HZ); } for (let k = 0; k < HZ * 1.5; k++) sim.step(p0, YV, 1 / HZ);
  const n = Math.round(s.T * s.fps) + 1, i0 = Math.round((s.de ?? 0) * s.fps), lui: Shot[] = [], reste: Shot[] = []; let r = mort && corps(s.corps!(0));
  for (let i = 0; i < n; i++) {
    const t = i / s.fps, brut = s.pose(t), p = vise(brut), v = vrig(p, YV);
    if (i >= i0 && (!quand || quand(i - i0))) {
      const m = new Mesh(), b = buildVeilleur(m, v, sim, p, 0, true); lui.push({ frame: shoot(m, { w: 230, h: 160, ax: 115, ay: 120, ss: 4, crumb: 30 }), hand: ((q: V) => [q[0], q[1] * KD, q[2]] as V)(doigts(v, p, 0)), bell: [b.o[0], b.o[1] * KD, b.o[2]] });
      reste.push(lit ? vueLit(lit, i >> 1, t < (s.flamme ?? 0)) : vueCorps(mort!, r!));
      const d = (k: 0 | 1, but: V, va: number) => (va > .99 ? Math.hypot(...sub(doigts(v, p, k), but)).toFixed(1) : '-'); ecart.push(`${t.toFixed(2)}:${d(0, [brut.ax, brut.ay, brut.az], brut.va)}/${d(1, [brut.bx, brut.by2, brut.bz2], brut.vb)}`);
    }
    if (i < n - 1) for (let q = 0; q < HZ / s.fps; q++) {
      const u = t + q / HZ, w = vise(s.pose(u)), g = vrig(w, YV); Object.assign(sim.env, { wind: mul([1, 0, 0], -(s.air?.(u) ?? 8)) }); sim.step(w, YV, 1 / HZ);
      const m: [V, V] | null = s.borde !== null && prise(u, s.borde) ? [doigts(g, w, 0), doigts(g, w, 1)] : null; if (lit) lit.pas(1 / HZ, m); else r = mort!.pas(s.corps!(u), 1 / HZ, m);
    }
  }
  return { lui, reste, ecart };
}
export const SCENES = {
  chevet: { T: T_LIT, fps: 12, pose: LIT, borde: LIT_BORDE, flamme: LIT_COUVRE + 1.8, events: { 7: 'genou', 16: 'prise', 61: 'couvre', 80: 'salue' } },
  quitte: { de: QUITTE, T: QUITTE + T_QUITTE, fps: 12, pose: t => (t < QUITTE ? LIT(t) : DERANGE(t - QUITTE)), borde: LIT_BORDE, events: { 9: 'ecoute', 19: 'pas' } },
  apres: { T: T_APRES, fps: 15, pose: APRES, borde: CAPE + .2, corps: sousLaMain(MAIN_SUR), air: t => (t < .3 ? 60 : 8), events: { 17: 'tape', 21: 'tape', 26: 'touche', 30: 'retire', 55: 'prise', 92: 'salue' } },
  court: { T: T_COURT, fps: 15, pose: COURT, borde: null, corps: sousLaMain(.42), events: { 10: 'retire', 32: 'salue' } },
} satisfies Record<string, Scene>;

/** Une seule partie joue pour les deux planches : on ne la rejoue pas dans le même processus. */
const DEJA = new Map<string, ReturnType<typeof joue>>(), une = (k: keyof typeof SCENES) => { let r = DEJA.get(k); if (!r) DEJA.set(k, (r = joue(SCENES[k]))); return r; };
export const veilleJobs = (): Jobs => Object.fromEntries((Object.keys(SCENES) as (keyof typeof SCENES)[]).flatMap(k => { const s: Scene = SCENES[k]; return [[`${k}_lui`, (): Baked => ({ fps: s.fps, loop: false, events: s.events, shots: une(k).lui })], [`${k}_reste`, (): Baked => ({ fps: s.fps, loop: false, shots: une(k).reste })]]; }).concat(Object.entries(GESTES).flatMap(([k, a]) => (['e', 'w'] as const).map(d => [`${k}_${d}`, (): Baked => bake(a, capOf(d))]))));
export { bellBone, mix };
