/**
 * LE CORBEAU : douze pixels, mais un vrai oiseau. Volume 3D pour le vol, oeil posé au pixel près.
 * L'ancre est le point du sol sous ses pattes, en vol aussi : aucun clip n'avance ni ne monte tout seul, c'est le jeu qui le porte (src/art/envol.ts).
 * Chaque clip commence là où finit celui qui le précède : takeoff -> fly -> plane -> land -> idle.
 */
import { hex, ramp } from '../paint/kit';
import { ALLURES, encore, INSTANTS as T, parti, RETOUR as R, SUSPENDU } from '../../src/art/envol';
import { Manteau, meler, miroir, peindre, type Pli, type Tenue } from './corbeau_manteau';
import { Bone, ROOT, V, add, at, child, clamp, deg, dir, dot, keys, lerp, norm, smooth, TAU, type Ease } from './math';
import { CMat, Mesh } from './mesh';
import { KD, shoot, type Stamp } from './pixel';
import type { Baked, Jobs, Shot } from './types';

const PLUME = ramp('0a0a16 14152a 232846 3a4670 6078a4'), BEC = ramp('12101c 2c2a38 5a5660 8c8684');
const M: Record<string, CMat> = {
  corps: { ramp: PLUME, base: .42, form: 1.2 }, tete: { ramp: PLUME, base: .5, form: 1.2 },
  aile: { ramp: PLUME, base: .55, form: 1, tex: (_u, v) => (Math.sin(v * 2.6 + 1) > .4 ? -.22 : .1), bias: .2 },
  // rémiges écartées au bout, comme des doigts
  voile: { ramp: PLUME, base: .5, form: .9, cut: (u, v) => u > .62 && v > .35 && Math.sin(u * 46) > .25 - (u - .62) * 2.2, tex: (u, v) => (v < .28 ? .32 : v > .7 ? -.2 : 0) + (Math.sin(u * 30) > .5 && v > .28 ? -.14 : 0), pri: 1.6 },
  queue: { ramp: PLUME, base: .34 }, bec: { ramp: BEC, base: .62, pri: 1.9 }, patte: { ramp: BEC, base: .62, pri: 1.6, noLine: true },
};
/** ox : tout l'oiseau, vers l'avant, le temps d'un petit saut ; y : le corps seul, les pattes restent où elles sont */
interface BPose { ox: number; z: number; y: number; pitch: number; hy: number; hz: number; hyaw: number; hpitch: number; hroll: number; open: number; spread: number; flap: number; sweep: number; leg: number; legb: number; tail: number; fan: number; blink: number; ryaw: number; /** en vol : de combien il se tourne vers nous, pour qu'on voie ses ailes */ face: number; /** il penche sur l'aile, vers nous */ roll: number }
const PERCH: BPose = { ox: 0, z: 5.2, y: 0, pitch: -26, hy: 3.3, hz: 2.7, hyaw: 0, hpitch: 4, hroll: 0, open: 0, spread: 0, flap: 0, sweep: 0, leg: 1, legb: 0, tail: 16, fan: 0, blink: 0, ryaw: 0, face: 0, roll: 0 };
const FLY: BPose = { ...PERCH, pitch: 2, hy: 4.4, hz: 1, hpitch: 4, spread: 1, leg: 0, tail: 0, fan: .5 };

function os(p: BPose, yaw: number) {
  const cote = Math.sign(yaw), root = child(ROOT, [p.ox * cote, 0, 0], (yaw + p.ryaw - p.face * cote) * deg), b = child(root, [0, p.y, p.z], 0, p.pitch * deg, p.roll * cote * deg), hB: Bone = { ...child(root, [0, 0, 0], p.hyaw * deg, p.hpitch * deg, p.hroll * deg), o: at(b, [0, p.hy, p.hz]) }, tip = at(hB, [0, 4.7, -.35]);
  return { root, b, hB, tip, bec: add(tip, dir(hB, [0, -.6, -.3])) };
}
function bird(p: BPose, yaw: number, pli?: Pli): Shot {
  const m = new Mesh(), { root, b, hB, tip, bec } = os(p, yaw);
  m.ell(b, [0, 0, 0], [2.15, 3.7, 2.2], M.corps!); m.limb(at(b, [0, 1.6, .8]), hB.o, 2, 1.55, M.corps!); m.ell(hB, [0, .1, .2], [1.7, 1.95, 1.65], M.tete!);
  // bec fort et busqué ; il s'entrouvre pour croasser, pour prendre, pour lâcher
  m.limb(at(hB, [0, 1.3, .15]), tip, .66, .3, M.bec!, { seg: 7 }); if (p.open > .02) m.limb(at(hB, [0, 1.3, -.5]), at(hB, [0, 4.1, -.8 - p.open * 2.5]), .55, .35, M.bec!, { seg: 7 });
  const t = child(b, [0, -2.8, .3], 0, p.tail * deg), W = 1.1 + p.fan * 1.4; m.grid([0, 1, 2].map(i => [-1, 0, 1].map(j => at(t, [j * lerp(.9, W, i / 2), -i * 2.3, -.1 * Math.abs(j)]))), M.queue!, (i, j) => [j, i, 0]);
  const sol = p.leg >= 1 && p.z <= 5.8;
  for (const s of [-1, 1]) {
    if (p.spread < .5) m.ell(b, [s * 1.55, -1.3, .45], [.95, 4.3, 1.75], M.aile!); else {
      // aile battante : le bras commande, la main suit avec retard
      const SP = 10.5 * lerp(.4, 1, p.spread), rows: V[][] = []; for (let i = 0; i <= 10; i++) { const u = i / 10, a = (p.flap * (1 - .25 * u) + p.sweep * u * u) * deg, x = SP * (u - .1 * u * u), ch = 4.6 * (1 - .42 * u) + .6 * Math.sin(u * 3), back = -3.6 * u * u + 1.7 * Math.sin(u * Math.PI); const e: V = [s * (1.2 + x * Math.cos(a)), 1.7 + back, 1 + x * Math.sin(a)]; rows.push([0, .33, .66, 1].map(v => at(b, [e[0], e[1] - v * ch, e[2] - v * .5 + .5 * Math.sin(v * Math.PI)]))); }
      m.grid(rows, M.voile!, (i, j) => [i / 10, j / 3, 0]);
    }
    // posé, les pattes ne bougent plus : c'est le corps qui passe au-dessus
    if (p.leg > .05) { const h = at(b, [s * .95, -.2, -1.7]), f: V = add(root.o, dir(root, [s * 1.05, (sol ? 0 : p.y) - .2 + p.legb - s * 1.3, 0])), g: V = [f[0], f[1], sol ? 0 : Math.max(0, h[2] - 3.4 * p.leg)]; m.limb(h, g, .42, .42, M.patte!, { seg: 6 }); m.limb(g, add(g, dir(root, [0, 1.1, 0])), .4, .35, M.patte!, { seg: 6 }); }
  }
  // l'oeil ne se voit que s'il nous fait face
  const stamps: Stamp[] = [], VIEW = norm([0, 1, KD]);
  for (const s of [-1, 1]) { const n = dir(hB, norm([s, .55, .3])); if (dot(n, VIEW) > .3 && p.blink < .5) stamps.push({ rows: ['e'], key: { e: { c: hex('f2dca4') } }, at: at(hB, [s * 1.15, 1.05, .75]), ax: 0, ay: 0, bias: 4 }); }
  if (pli) peindre(m, pli);
  return { frame: shoot(m, { ...(pli ? { w: 100, h: 92, ax: 50, ay: 56 } : { w: 52, h: 48, ax: 26, ay: 33 }), ss: 8, stamps, cover: .4 }), hand: [bec[0], bec[1] * KD, bec[2]] };
}

type K = [number, Partial<BPose>, Ease?][];
const seq = (base: BPose, l: K) => { const k = keys<BPose>(base, [[0, {}], ...l]); return (i: number) => k(i); };
/** Battement : la descente est franche, la remontée plus brève et repliée. La boucle finit ailes en bas : c'est de là que partent les autres clips. */
const beat = (t: number, amp = 1): Partial<BPose> => { const a = Math.sin(TAU * t + .6 * Math.sin(TAU * t)); return { flap: 10 + 46 * a * amp, sweep: -30 * Math.cos(TAU * t) * amp, z: 5.2 - 1.3 * Math.sin(TAU * (t - .12)) * amp, pitch: 2 - 4 * Math.cos(TAU * t) }; };
const VOL = (i: number): BPose => ({ ...FLY, ...beat((i + 7) / 8) });
/** Chargé : le nez relevé, la tête tirée vers le bas, l'aile plus ample. */
const PEINE = (i: number): BPose => { const b = beat((i + 7) / 8, 1.14); return { ...FLY, ...b, pitch: b.pitch! - 17, hpitch: 13, hz: .5, tail: -8, fan: 1 }; };
/** Un oiseau ne tourne pas la tête, il la change de place : saccades, puis immobilité. */
const IDLE = seq(PERCH, [[4, {}, 'hold'], [5, { hyaw: 34, hpitch: -4 }, 'out'], [10, {}, 'hold'], [11, { hroll: 22, hyaw: 26 }, 'out'], [16, {}, 'hold'], [17, { hyaw: -30, hroll: 0, hpitch: 14 }, 'out'], [21, {}, 'hold'], [22, { hyaw: 0, hpitch: 4 }, 'out'], [27, {}]]);
interface Act { n: number; fps: number; loop?: boolean; events?: Record<number, string>; pose: (i: number, yaw: number) => BPose }
const FRONT = (yaw: number): Partial<BPose> => ({ hyaw: -yaw, hpitch: -2, hroll: 0 }); // la tête seule nous fait face
const POUSSE = Math.round(T.pousse * 15), TOUCHE = Math.round(T.touche * 15);
const TAKEOFF: K = [[1, { z: 4.1, pitch: -16, hz: 2.4 }], [2, { z: 3.7, pitch: -22, tail: 24 }], [POUSSE, { z: 5.7, pitch: -46, spread: .8, flap: 60, sweep: 10, tail: 6, fan: .8 }, 'in'], [4, { spread: 1, flap: 18, sweep: 10, leg: .95, legb: -1.6, hy: 3.8, hz: 1.9, face: 22 }], [5, { flap: -40, sweep: 26, pitch: -34, leg: .8, legb: -3 }], [6, { flap: 10, sweep: -22, leg: .5 }], [7, { flap: 58, sweep: -10, pitch: -20, leg: .3, face: 14 }], [8, { flap: 16, sweep: 8, pitch: -8, leg: .1 }], [9, { ...FLY, ...beat(6 / 8) }]];
const PLANE: K = [[2, { flap: 24, sweep: -14, pitch: 0 }], [4, { flap: 14, sweep: 2, z: 5.2, pitch: -2, fan: .8 }], [7, { flap: 11, sweep: 6, pitch: -4 }]];
const LAND: K = [[2, { flap: 34, sweep: -12, pitch: -20, leg: .45, legb: 1.4, fan: 1.2, tail: -6, face: 14 }], [4, { flap: 60, sweep: -18, pitch: -46, leg: .9, legb: 2.6, fan: 1.6, hpitch: 14, hz: 1.6, face: 34 }], [6, { flap: -30, sweep: 26, pitch: -52 }], [8, { flap: 54, sweep: -16, pitch: -42, hz: 2.2, face: 24 }], [9, { flap: 6, sweep: 14, pitch: -36, legb: 1.2, face: 8 }], [TOUCHE, { z: 4.5, flap: 40, sweep: 4, pitch: -28, leg: 1, legb: 0, face: 0, hy: 3.3, hz: 2.6, hpitch: 8 }, 'in'], [11, { z: 3.8, flap: 60, pitch: -20, tail: 4 }], [12, { z: 4.2, flap: 66, sweep: 34, spread: .62, fan: .6 }], [13, { spread: 0, z: 4.9, fan: .2, tail: 20 }], [15, { ...PERCH, z: 5.4 }], [16, PERCH]];
const hop = (ox: number, z: number): Partial<BPose> => ({ ox, z, leg: .8, tail: 2, hz: 3 });
const breathe = (i: number, n: number): Partial<BPose> => ({ z: 5.2 + .25 * Math.sin(TAU * i / n) });
/** Un petit saut, et il est de l'autre côté : il se tourne en passant face à nous. */
const TURN = (yaw: number) => { const d = -2 * yaw, k = (q: number) => ({ ryaw: d * q }); return seq(PERCH, [[1, { z: 4, pitch: -18, hyaw: d * .12 }], [2, { ...hop(0, 7.4), pitch: -30, ...k(.3), hyaw: d * .16 }, 'out'], [3, { ...k(.62), z: 8, hyaw: d * .14 }, 'lin'], [4, { ...k(.92), z: 6.4, hyaw: 0 }, 'lin'], [5, { ...PERCH, ...k(1), z: 4 }, 'in'], [7, { ...PERCH, ...k(1) }]]); };
/** Penché, le bec au sol. */
const BAS: Partial<BPose> = { pitch: 16, y: .6, z: 4.7, hy: 4, hz: -.4, hpitch: 52, tail: 4 };

const ACTS: Record<string, Act> = {
  idle: { n: 28, fps: 9, loop: true, pose: i => IDLE(i) },
  look: { n: 12, fps: 14, pose: (i, y) => seq(PERCH, [[1, { hpitch: 9 }], [2, FRONT(y), 'out'], [6, {}, 'hold'], [7, { hroll: 14 }, 'out'], [11, {}]])(i) },
  stare: { n: 24, fps: 8, loop: true, pose: (i, y) => ({ ...PERCH, ...FRONT(y), ...breathe(i, 24), hroll: i >= 12 && i < 20 ? 12 : 0, blink: i === 8 ? 1 : 0 }) },
  croak: { n: 9, fps: 13, events: { 3: 'croak' }, pose: seq(PERCH, [[2, { hpitch: 12, hz: 2.4, z: 4.6 }], [3, { hpitch: -16, open: 1, hy: 4, hz: 3.2, pitch: -20, tail: -4 }, 'out'], [5, { open: .9, hpitch: -10 }], [8, PERCH]]) },
  turn: { n: 8, fps: 15, events: { 5: 'land' }, pose: (i, y) => TURN(y)(i) },
  takeoff: { n: 10, fps: 15, events: { [POUSSE]: 'pousse' }, pose: seq(PERCH, TAKEOFF) },
  fly: { n: 8, fps: 14, loop: true, events: { 1: 'wings' }, pose: VOL },
  plane: { n: 8, fps: 15, pose: seq(VOL(0), PLANE) },
  land: { n: 17, fps: 15, events: { 4: 'wings', [TOUCHE]: 'land' }, pose: seq({ ...FLY, flap: 11, sweep: 6, fan: .8, pitch: -4 }, LAND) },
  // il se penche, ouvre, ferme, tient bon ; il éprouve le poids en se reculant sur ses pattes, puis seulement il relève la tête
  pince: { n: 20, fps: 14, events: { [Math.round(T.pince * 14)]: 'prise' }, pose: seq(PERCH, [[2, { hpitch: 20, z: 5 }], [4, { ...BAS, open: .7 }], [5, {}, 'hold'], [Math.round(T.pince * 14), { open: 0, hpitch: 58 }, 'in'], [8, {}, 'hold'], [10, { hpitch: 44, y: -.4, pitch: 4, hz: .6, tail: 14 }], [11, {}, 'hold'], [14, { hpitch: 18, y: -.8, z: 4.8, pitch: -20, hy: 3.6, hz: 2.2, tail: 20 }, 'out'], [16, { hpitch: -4, y: -.2, z: 5.5, pitch: -26 }], [19, PERCH]]) },
  drop: { n: 14, fps: 11, events: { [Math.round(T.lache * 11)]: 'lache' }, pose: seq(PERCH, [[3, { hpitch: 40, hy: 3.8, hz: 1.4, pitch: -16, z: 4.4 }], [5, { hpitch: 50, hz: .6 }], [6, { open: .8, hpitch: 44 }, 'out'], [8, { open: 0, hpitch: 30, hz: 1.4, hroll: 16 }], [11, { ...PERCH, hroll: 14 }], [13, PERCH]]) },
};
const YAW: Record<string, number> = { e: 68, w: -68 };

// ───────────────────────── AVEC LA LANTERNE ─────────────────────────
/** Elle pend au bec, le jeu la dessine (src/levels/oubli.corbeau.ts) ; ici, son poids : la tête tirée vers le bas, le nez relevé pour la porter devant lui, l'aile ample et lente. */
const PORTE = (t: number, amp = 1): BPose => { const b = beat(t, amp); return { ...FLY, ...b, pitch: b.pitch! - 9, hpitch: 14, hz: .7, tail: -4, fan: .8, face: 10 }; };
/** Perché avec elle. */
const TIENT: Partial<BPose> = { hpitch: 10, hz: 2.4, pitch: -28, tail: 18 };
const G = (p: Partial<BPose> = {}): Partial<BPose> => ({ flap: 13, sweep: 9, z: 5.2, pitch: -5, hpitch: 11, hz: .9, tail: -2, fan: .9, face: 18, ...p });
/** Le retour, image par image. Les battements sont écrits comme la boucle les écrit ; entre eux, des planés où rien ne bouge que l'air. */
const VIENT = (() => {
  const Q = R.touche, b0 = 13, b1 = b0 + R.bat, plane = seq(PORTE(0), [[2, G()], [5, G({ flap: 10, sweep: 11, roll: 7 })], [9, G({ flap: 12, sweep: 8, pitch: -7, roll: 4 })], [11, G({ flap: 10, sweep: 0, roll: 0 })], [b0, PORTE(0, 1.16)]]);
  const pose = seq(PORTE(0, 1.16), [[2, G()], [5, G({ flap: 11, sweep: 11, pitch: -9, leg: .12 })],
    // il se cabre : les ailes prennent l'air de face, les pattes passent devant
    [7, { flap: 30, sweep: -14, pitch: -20, leg: .35, legb: 1, fan: 1.3, face: 26, hpitch: 16 }], [9, { flap: 62, sweep: -20, pitch: -38, leg: .7, legb: 2, fan: 1.7, face: 34, hz: 1.5 }], [11.5, { flap: -26, sweep: 28, pitch: -48, leg: .9, legb: 2.8 }], [14, { flap: 60, sweep: -18, pitch: -50, leg: .95, legb: 3, hz: 1.9, face: 32 }], [16.5, { flap: -18, sweep: 24, pitch: -44, legb: 2.6, face: 24 }],
    [Q - b1, { z: 4.7, flap: 34, sweep: 2, pitch: -32, leg: 1, legb: 0, hy: 3.5, hz: 2.2, face: 8, tail: 4 }, 'in'],
    // les pattes ont le bois : le corps arrive après elles, plie, passe un peu devant, se rattrape
    [Q - b1 + 1.6, { z: 3.3, y: .8, flap: 58, sweep: 10, pitch: -10, hpitch: 22, hz: 1.7, tail: -6, fan: 1.2, face: 4 }, 'out'], [Q - b1 + 4, { z: 4.8, y: -.6, flap: 34, sweep: 16, pitch: -36, hpitch: 8, hz: 2.6, tail: 14 }], [Q - b1 + 6, { z: 5, y: -.1, flap: 64, sweep: 30, spread: .66, pitch: -30, fan: .5, face: 0 }],
    [Q - b1 + 7.4, { spread: .5, flap: 70, sweep: 40 }, 'lin'], [Q - b1 + 7.5, { ...PERCH, ...TIENT, z: 4.6 }, 'lin'], [Q - b1 + 10, { z: 5.4, tail: 22 }], [Q - b1 + 12, { z: 5.2, tail: 16 }], [R.n - 1 - b1, { ...PERCH, ...TIENT }]]);
  return (i: number): BPose => (i < b0 ? plane(i) : i < b1 ? PORTE((i - b0) / R.bat, 1.16) : pose(i - b1));
})();
/** Il attend, elle au bec : il souffle, change d'appui, et regarde venir. */
const GARDE = (i: number): BPose => ({ ...seq({ ...PERCH, ...TIENT }, [[9, {}, 'hold'], [10.5, { hyaw: -16, hpitch: 6 }, 'out'], [20, {}, 'hold'], [21.5, { hyaw: 0, hpitch: 12, hroll: 10 }, 'out'], [30, {}, 'hold'], [32, { hroll: 0, hpitch: 10 }], [39, {}]])(i), z: 5.1 + .25 * Math.sin(TAU * i / 20) });
/** Penché par-dessus le bord, le cou tendu : elle pend devant lui, à portée d'une main. */
const OFFRE: Partial<BPose> = { pitch: 4, y: 1.5, z: 4.5, hy: 4.3, hz: .4, hpitch: 26, tail: 8 };
const TEND = seq({ ...PERCH, ...TIENT }, [[2, { pitch: -34, z: 4.9, hz: 2.8, hpitch: 4, y: -.4 }], [6, { pitch: -8, y: .9, z: 4.4, hy: 4, hz: 1.2, hpitch: 20, tail: 4 }], [R.au, { ...OFFRE, pitch: 7, hz: 0, hpitch: 30, z: 4.2 }, 'out'], [R.tend - 1, OFFRE]]);
const TENDU = (i: number): BPose => { const s = Math.sin(TAU * i / R.offre); return { ...PERCH, ...OFFRE, z: OFFRE.z! + .2 * s, pitch: OFFRE.pitch! - 1.4 * s, hpitch: OFFRE.hpitch! + 2 * Math.sin(TAU * i / R.offre - .8), hroll: i >= 13 && i < 20 ? 9 : 0, blink: i === 6 ? 1 : 0 }; };
/** Haussé sur ses pattes, le cou tendu vers l'anneau d'une lanterne posée. */
const HAUSSE: Partial<BPose> = { pitch: -44, z: 5.9, hy: 4.3, hz: 3.4, hpitch: 2, tail: 26, y: .3 };
const SAISIT = seq(PERCH, [[3, { hyaw: 20, hz: 3 }], [5, { ...HAUSSE, hyaw: 0, open: .8 }, 'out'], [R.prise, { ...HAUSSE, open: 0, y: .9 }, 'in'], [9, { ...HAUSSE, y: -.3, pitch: -50 }], [R.prend - 1, HAUSSE]]);
/** Il ne se tasse presque pas : la tête reste où est l'anneau, et ce sont les ailes qui l'enlèvent. */
const ENLEVE = seq({ ...PERCH, ...HAUSSE }, [[2, { spread: .7, flap: 52, sweep: 8, fan: .8, z: 5.2 }], [R.pousse, { z: 5.6, spread: 1, flap: 64, sweep: -6, pitch: -48, fan: 1.4, face: 14 }], [R.pousse + 3, { flap: -40, sweep: 28, leg: .9, legb: -1.6, pitch: -40, hz: 2.4, hpitch: 8 }], [R.pousse + 6, { flap: 62, sweep: -14, leg: .6, legb: -2.6, pitch: -30, hy: 4.4 }], [R.pousse + 9, { flap: -38, sweep: 27, leg: .3, pitch: -24 }], [R.emporte - 1, PORTE(.8)]]);
Object.assign(ACTS, {
  prend_lanterne: { n: R.prend, fps: R.fps, events: { [R.prise]: 'prise' }, pose: SAISIT }, emporte_lanterne: { n: R.emporte, fps: R.fps, events: { [R.pousse]: 'pousse' }, pose: ENLEVE },
  fly_lanterne: { n: R.bat, fps: R.fps, loop: true, pose: i => PORTE(i / R.bat) }, vient_lanterne: { n: R.n, fps: R.fps, events: { [R.touche]: 'land' }, pose: VIENT },
  garde_lanterne: { n: R.garde, fps: R.fps, loop: true, pose: GARDE }, tend_lanterne: { n: R.tend, fps: R.fps, events: { [R.au]: 'tend' }, pose: TEND }, offre_lanterne: { n: R.offre, fps: R.fps, loop: true, pose: TENDU },
} satisfies Record<string, Act>);

// ───────────────────────── AVEC LE MANTEAU ─────────────────────────
/** Un pas de l'histoire : où est l'oiseau, comment il se tient, ce qui tient l'étoffe. `i` compte les images, à 15 par seconde. */
interface Pas { pose: BPose; ancre: V; tenue: (bec: V) => Tenue }
const FPS = 15, SOUS = 14, BOUCLE = 16, C = ALLURES.charge;
class Film {
  m: Manteau;
  constructor(at: (p: V) => V) { this.m = new Manteau(at); }
  /** joue `n` images et les rend, l'étoffe dans le repère de l'ancre. Rien ne la repousse du corps : en tube, elle l'enfilerait */
  joue(n: number, f: (i: number) => Pas): { poses: BPose[]; plis: Pli[] } {
    const poses: BPose[] = [], plis: Pli[] = [];
    for (let i = 0; i < n; i++) { const p = f(i); poses.push(p.pose); plis.push(this.m.pli(p.ancre)); for (let k = 1; k <= SOUS; k++) { const q = f(i + k / SOUS); this.m.step(1 / FPS / SOUS, q.tenue(add(q.ancre, os(q.pose, YAW.e!).bec))); } }
    return { poses, plis };
  }
}
type Clip = { poses: BPose[]; plis: Pli[]; loop?: boolean; events?: Record<number, string> };
let film: Record<string, Clip> | null = null;
const pend = (bec: V): Tenue => ({ col: bec }), sur = (bec: V): Tenue => ({ col: bec, sol: 0 });
/** Les dernières images rejoignent la boucle qui suit : rien ne saute d'un clip à l'autre. */
const rejoint = (c: Clip, b: Pli[], n: number, de = 0) => { const L = c.plis.length; for (let i = L - n; i < L; i++) c.plis[i] = meler(c.plis[i]!, b[(((i - L + de) % b.length) + b.length) % b.length]!, smooth(L - n - 1, L, i)); return c; };
function chaine(): Record<string, Clip> {
  if (film) return film; const vol = (x0: number, h = 200) => (i: number): Pas => ({ pose: PEINE(i), ancre: [x0 + C.vite * i / FPS, 0, h], tenue: pend });
  // ── en vol : quelques secondes pour que l'étoffe prenne son pli, puis deux battements en boucle ──
  const lance = (h = 200) => { const f = new Film(p => add(p, [os(PEINE(0), YAW.e!).bec[0], 2, h - 12])); f.joue(BOUCLE * 5, vol(0, h)); return f; }, X = C.vite * BOUCLE * 5 / FPS, fly: Clip = { ...lance().joue(BOUCLE, vol(X)), loop: true, events: { 1: 'wings', 9: 'wings' } };
  // ── il se pose sur un perchoir : freine, touche, et l'étoffe arrive après lui ──
  const TC = Math.round(T.toucheCharge * FPS), D = encore(C, TC / FPS), arrive = (i: number) => { const r = Math.max(0, TC - i) / FPS; return { x: X + D - encore(C, r), r }; };
  const LANDC = seq(PEINE(0), [[2, { flap: 60, sweep: -8, pitch: -16 }], [5, { flap: -40, sweep: 24, pitch: -26, leg: .3, legb: 1 }], [8, { flap: 60, sweep: -14, pitch: -40, leg: .8, legb: 2.4, fan: 1.6 }], [10, { flap: -34, sweep: 26, pitch: -52 }], [12, { flap: 58, sweep: -14, pitch: -50, leg: .95 }], [TC - 1, { flap: -6, sweep: 16, pitch: -40, legb: 1.2, hy: 3.6, hz: 1.8 }], [TC, { z: 4.4, flap: 36, sweep: 4, pitch: -30, leg: 1, legb: 0, hpitch: 14 }, 'in'], [TC + 2, { z: 3.6, flap: 64, pitch: -20, tail: 2 }], [TC + 4, { z: 4.6, flap: 30, sweep: 14, pitch: -34 }], [TC + 6, { z: 4.6, flap: 62, sweep: 30, spread: .62, fan: .6 }], [TC + 7, { spread: 0, z: 4.7, pitch: -26, tail: 18, fan: 0 }], [TC + 10, { ...PERCH, ...LAS }]]);
  const g = lance(200 + C.perchoir(1)), land: Clip = { ...g.joue(TC + 15, i => { const { x, r } = arrive(i); return { pose: LANDC(i), ancre: [x, 0, 200 + C.perchoir(r)], tenue: pend }; }), events: { 2: 'wings', 8: 'wings', [TC]: 'land' } };
  const pose = (n: number) => (i: number): Pas => ({ pose: REPOS(i % n), ancre: [X + D, 0, 200], tenue: pend }), IDL = 40; g.joue(IDL, pose(IDL)); const idle: Clip = { ...g.joue(IDL, pose(IDL)), loop: true }; rejoint(land, idle.plis, 8); rejoint(idle, idle.plis.slice(0, 1), 6);
  // ── il repart du perchoir : le poids l'emporte d'abord vers le bas ──
  const PC = Math.round(T.pousseCharge * FPS), LONG = PC + 24, part = (haut: (t: number) => number, x0: number, h: number, base: Partial<BPose>, tenue: (b: V) => Tenue) => (i: number): Pas => { const t = Math.max(0, i - PC) / FPS; return { pose: DEPART({ ...PERCH, ...LAS, ...base })(i), ancre: [x0 + parti(C, t), 0, h + haut(t)], tenue }; };
  const takeoff: Clip = rejoint({ ...g.joue(LONG, part(C.plonge, X + D, 200, {}, pend)), events: { [PC]: 'pousse', [PC + 8]: 'wings', [PC + 16]: 'wings' } }, fly.plis, 9);
  // ── par terre : le manteau est debout. Il mord la manche, tire, recommence, le fait tomber, prend le col ──
  const s = new Film(p => add(p, [T_X, 0, 0])), th = keys<{ a: number; k: number }>({ a: 0, k: .3 }, [[4, {}], [8, { a: 11 }], [10, { a: -4 }], [11.5, { a: 1 }], [15, { a: 20 }], [17, { a: 36 }, 'in'], [19.5, { a: 72, k: .2 }, 'in'], [21, { a: 84, k: 0 }]]);
  const forme = (i: number) => (p: V): V => { const a = th(i).a * deg, x = p[0] + 3; return [T_X - 3 + x * Math.cos(a) - p[2] * Math.sin(a), p[1], x * Math.sin(a) + p[2] * Math.cos(a)]; };
  const prend: Clip = { ...s.joue(36, i => ({ pose: PREND(i), ancre: [0, 0, 0], tenue: bec => {
    const mord = i >= 4 && i < 16.6; return i < 29 ? { sol: 0, manche: mord ? bec : null, raide: th(i).k, forme: forme(i) } : { sol: 0, col: bec, serre: i < 30.5 ? .05 : 1 };
  } })), events: Object.fromEntries((['mord', 'cede', 'tombe', 'prise'] as const).map(e => [Math.round(T[e] * FPS), e])) };
  const emporte: Clip = rejoint({ ...s.joue(LONG, part(C.monte, -T.recul, 0, {}, sur)), events: { [PC]: 'pousse', [PC + 8]: 'wings', [PC + 16]: 'wings' } }, fly.plis, 9);
  // ── il le rapporte : les bottines touchent, le bec s'ouvre, le manteau tient debout tout seul ──
  const LC = Math.round(T.lacheCharge * FPS), d = lance(SUSPENDU + C.sol(1)), DEPOSE = seq(PEINE(0), [[2, { flap: 60, sweep: -8, pitch: -16 }], [5, { flap: -40, sweep: 24, pitch: -28 }], [8, { flap: 60, sweep: -14, pitch: -44, leg: .4, legb: 1, fan: 1.6 }], [11, { flap: -36, sweep: 26, pitch: -54 }], [14, { flap: 60, sweep: -14, pitch: -54 }], [16, { flap: -30, sweep: 24, pitch: -50, hpitch: 20 }], [LC, { flap: 40, sweep: -14, pitch: -46, open: .7 }]]);
  const pied = { x: 0 }, sway = (t: number) => 10 * Math.exp(-3.2 * t) * Math.cos(9 * t), plante = (t: number) => (p: V): V => { const a = -sway(t) * deg; return [pied.x + p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1] + 3.6, Math.abs(p[0]) * Math.abs(Math.sin(a)) * .4 + p[2] * Math.cos(a)]; };
  const haut = (r: number) => SUSPENDU + C.sol(r); pied.x = X + D + os(DEPOSE(LC), YAW.e!).bec[0];
  const depose: Clip = { ...d.joue(LC + 1, i => { const { x, r } = arrive(i); return { pose: DEPOSE(i), ancre: [x, 0, haut(r)], tenue: bec => ({ col: i < LC ? bec : null, sol: 0, raide: .03 * smooth(TC - 2, LC, i), forme: plante(0) }) }; }), events: { 2: 'wings', 8: 'wings', 14: 'wings', [LC]: 'lache' } };
  const tombe = d.joue(18, i => ({ pose: PERCH, ancre: [pied.x, 0, 0], tenue: () => ({ sol: 0, raide: .03 + .2 * smooth(0, 9, i), forme: plante(i / FPS) }) }));
  return (film = { fly, land, idle, takeoff, prend, emporte, depose, tombe });
}
/** Le poids lui tire la tête. */
const LAS: Partial<BPose> = { hpitch: 14, hz: 2.1, pitch: -30, tail: 20 };
/** Perché avec sa charge : il souffle, change d'appui, et nous regarde un temps. */
const REPOS = (i: number): BPose => ({ ...seq({ ...PERCH, ...LAS }, [[13, {}, 'hold'], [15, { hyaw: -52, hpitch: 5 }], [25, {}, 'hold'], [27, { hyaw: 0, hpitch: 14 }], [39, {}]])(i), z: 5 + .35 * Math.sin(TAU * i / 20) });
const DEPART = (de: BPose) => { const P = Math.round(T.pousseCharge * FPS); return seq(de, [[2, { z: 3.6, pitch: -20, tail: 24 }], [P - 1, { z: 3.6, pitch: -26, spread: .7, flap: 64, sweep: 6 }], [P + 1, { z: 5.4, pitch: -36, spread: 1, flap: 40, sweep: 2, tail: 0, fan: 1.4, leg: .98, face: 12 }, 'lin'], [P + 2, { flap: -38, sweep: 28, leg: .95, legb: -2, hy: 4, hz: 1.4, pitch: -42 }], [P + 5, { flap: 64, sweep: -16, pitch: -40, leg: .8 }], [P + 8, { flap: -42, sweep: 28, pitch: -44 }], [P + 11, { flap: 64, sweep: -14, pitch: -30, leg: .5, face: 8 }], [P + 15, { flap: -42, sweep: 26, pitch: -34, leg: .2 }], [P + 19, { flap: 62, sweep: -10, pitch: -18, leg: 0 }], [P + 23, PEINE(-1)]]); };
/** Où le manteau est debout, devant lui, quand il le mord. */
const T_X = T.devant;
const PREND = seq(PERCH, [[1.5, { hz: 3, hpitch: -6, pitch: -30 }], [3, { hy: 3.9, hz: 2.4, hpitch: 4, pitch: -16, y: .5, open: .8 }, 'out'], [4, { open: 0, hy: 4.1, y: .8 }, 'in'], [8, { y: -2.4, z: 4.4, pitch: -40, hpitch: -4, hy: 3.8, tail: 24 }], [10, { y: .4, z: 5, pitch: -20, hpitch: 6 }], [11.5, { y: .8, z: 5.2 }],
  [12.5, { spread: .8, flap: 50, sweep: 6, fan: .8 }], [14, { y: -2.8, z: 4.6, pitch: -46, flap: -20, sweep: 26 }], [15.5, { flap: 56, sweep: -12, y: -3.4, pitch: -52 }], [17, { flap: -34, sweep: 26, z: 6.4, leg: .9, open: .5, ox: -1 }], [19, { ...hop(-6, 10.5), y: 0, pitch: -30, flap: 52, sweep: -12, spread: 1, open: 0 }, 'lin'], [21, { ox: -T.recul, z: 4.2, leg: 1, flap: 30, sweep: 10, pitch: -22 }, 'lin'], [22, { z: 3.7, flap: 60, spread: .62, sweep: 30 }], [23, { ...PERCH, ox: -T.recul, hpitch: 16 }], [25, {}, 'hold'],
  [27, { ...BAS, open: .8 }], [28, {}, 'hold'], [29, { open: 0, hpitch: 58 }, 'in'], [30.5, { hpitch: 50 }], [33, { ...PERCH, ...LAS, ox: -T.recul, y: -1.6, pitch: -40, z: 4.6 }], [36, { y: 0, z: 5.2, pitch: LAS.pitch! }]]);

const GLACE = (p: BPose): BPose => ({ ...p, hyaw: -p.hyaw, hroll: -p.hroll, ryaw: -p.ryaw });
export function corbeauJobs(): Jobs {
  const out: Jobs = {}; for (const [n, a] of Object.entries(ACTS)) for (const d of ['e', 'w']) out[`${n}_${d}`] = (): Baked => ({ fps: a.fps, loop: !!a.loop, events: a.events, shots: Array.from({ length: a.n }, (_, i) => bird(a.pose(i, YAW[d]!), YAW[d]!)) });
  for (const n of ['fly', 'land', 'idle', 'takeoff', 'prend', 'emporte', 'depose', 'tombe']) for (const d of ['e', 'w']) out[`${n}_manteau_${d}`] = (): Baked => {
    const c = chaine()[n]!, w = d === 'w'; return { fps: FPS, loop: !!c.loop, events: c.events, shots: c.poses.map((p, i) => { const pli = w ? miroir(c.plis[i]!) : c.plis[i]!; return n === 'tombe' ? seul(pli) : bird(w ? GLACE(p) : p, YAW[d]!, pli); }) };
  };
  return out;
}
/** Le manteau, sans personne : il tient debout. */
function seul(pli: Pli): Shot { const m = new Mesh(); peindre(m, pli); return { frame: shoot(m, { w: 60, h: 48, ax: 30, ay: 36, ss: 8, cover: .4 }) }; }
