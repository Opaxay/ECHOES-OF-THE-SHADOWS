/** LE HÉROS : corps articulé, capuche, cape et écharpe simulées. */
import { ramp, noise } from '../paint/kit';
import { Bone, ROOT, TAU, V, add, at, child, clamp, deg, dir, ik, lerp, mad, mix, norm, smooth, sub, mul, len } from './math';
import { CMat, Mesh } from './mesh';
import { DROP } from './lantern';
import { Capsule, Cloth, ClothEnv, breeze } from './cloth';

// ── matières ──
const R = {
  cape: ramp('101430 1e2a5c 2a3a7a 4058a8 6f8ad0 b4c4ea'),
  revers: ramp('0c0e24 171c44 222a5c 2e3a78'),
  tunique: ramp('14122c 2a2650 423e70 625e92'),
  echarpe: ramp('3c0e24 7a1a30 b42a3c e04440 ff8a58'),
  cuir: ramp('1a0f1c 3a2030 60343a 8a5040 b87850'),
  bande: ramp('2c2844 5a5478 88809a b8acb0'),
  bronze: ramp('2a1c24 6a4a38 b08848 f0d080 fff4c0'),
  vide: ramp('06060f 0a0a18'),
};
const hemNoise = (u: number) => noise(u * 1.1, 3.3, 41) * .6 + noise(u * 3.1, 1.7, 7) * .4;
/** u = angle (0 au dos, ± vers l'avant), v = 0 épaule .. 1 ourlet */
const torn = (u: number, v: number) => v > 1 - .16 * hemNoise(u * 2.2 + 5) - (Math.abs(((u * 1.9 + 9.3) % 1.7) - .85) < .1 ? .16 : 0);
export const M: Record<string, CMat> = {
  cape: { ramp: R.cape, base: .54, form: 1.1, cut: (u, v) => torn(u, v), tex: (u, v) => -.2 * smooth(.72, 1, v) + (noise(u * 3, v * 9, 5) - .5) * .06, back: { ramp: R.revers, base: .5 } },
  capuche: { ramp: R.cape, base: .55, form: 1.1, back: { ramp: R.vide, base: .4 } },
  camail: { ramp: R.cape, base: .56, form: 1.1, cut: (u, v) => v < 1.1 + 1.7 * noise(u * 2.4, 2, 77), back: { ramp: R.revers, base: .4 } },
  vide: { ramp: R.vide, base: .2, form: 0 },
  tunique: { ramp: R.tunique, base: .55, bias: -2 }, // en retrait : le corps ne perce jamais la cape
  manche: { ramp: R.tunique, base: .55 },
  echarpe: { ramp: R.echarpe, base: .7, form: 1, pri: 1.5 },
  pan: { ramp: R.echarpe, base: .74, form: .5, pri: 2.2 },
  cuir: { ramp: R.cuir, base: .5 },
  botte: { ramp: R.cuir, base: .4 },
  sangle: { ramp: R.cuir, base: .55, pri: 1.5, bias: 1.6 },
  sac: { ramp: R.cuir, base: .64, bias: 2.4 },
  bande: { ramp: R.bande, base: .56, pri: 1.2 },
  bronze: { ramp: R.bronze, base: .66, pri: 2.5, bias: .6 },
};

// ── pose ──
export interface HeroPose {
  /** bassin (repère du personnage : x gauche, y devant, z haut) */
  hx: number; hy: number; hz: number;
  /** bassin et buste, en degrés */
  hyaw: number; hpitch: number; hroll: number; lean: number; side: number; twist: number;
  /** tête */
  nyaw: number; npitch: number; nroll: number;
  /** mains, dans le repère du personnage */
  rx: number; ry: number; rz: number; lx: number; ly: number; lz: number;
  /** pieds + inclinaison */
  frx: number; fry: number; frz: number; frp: number; flx: number; fly: number; flz: number; flp: number;
  /** ouverture de la cape côté droit / gauche, 0..1 */
  openR: number; openL: number;
  /** lacet ajouté à la direction du clip */
  ryaw: number;
  /** la main gauche tient le bord de la cape (0..1) */
  grab: number;
}
export const REST: HeroPose = {
  hx: 0, hy: 0, hz: 14.2, hyaw: 0, hpitch: 0, hroll: 0, lean: 3, side: 0, twist: 0, nyaw: 0, npitch: 1, nroll: 0,
  rx: -4.4, ry: 1.6, rz: 13.6, lx: 4.4, ly: 1.4, lz: 13.4, frx: -2.1, fry: .4, frz: 0, frp: 0, flx: 2.1, fly: -.6, flz: 0, flp: 0, openR: .25, openL: .1, ryaw: 0, grab: 0,
};

/** Squelette posé dans le monde. */
export interface Rig { root: Bone; hip: Bone; chest: Bone; head: Bone; shR: V; shL: V; elR: V; elL: V; haR: V; haL: V; hipR: V; hipL: V; knR: V; knL: V; anR: V; anL: V; footR: Bone; footL: Bone }
/** `way` : en marche, lacet des jambes, dans la direction exacte du déplacement ; le buste, lui, reste de trois quarts. */
export function rig(p: HeroPose, yaw: number, way?: number): Rig {
  const root = child(ROOT, [0, 0, 0], (yaw + p.ryaw) * deg);
  const hip = child(root, [p.hx, p.hy, p.hz], p.hyaw * deg, p.hpitch * deg, p.hroll * deg);
  const chest = child(hip, [0, 0, 1], p.twist * deg, p.lean * deg, p.side * deg);
  const head = child(chest, [0, .4, 10], p.nyaw * deg, p.npitch * deg, p.nroll * deg);
  const shR = at(chest, [-3.2, 0, 8.3]), shL = at(chest, [3.2, 0, 8.3]);
  // bras un peu élastiques : une main levée doit dépasser nettement la capuche
  const arm = (s: V, h: V, pole: V) => { const k = clamp(len(sub(h, s)) / 11.7, 1, 1.45); return ik(s, h, 5.8 * k, 6 * k, dir(root, pole)); };
  const armR = arm(shR, at(root, [p.rx, p.ry, p.rz]), [-.8, -.7, -.7]), armL = arm(shL, at(root, [p.lx, p.ly, p.lz]), [.8, -.7, -.7]);
  const hipR = at(hip, [-1.7, 0, 0]), hipL = at(hip, [1.7, 0, 0]);
  const legs = child(ROOT, [0, 0, 0], (way ?? yaw + p.ryaw) * deg), footR = child(legs, [p.frx, p.fry, p.frz], -.18, p.frp * deg), footL = child(legs, [p.flx, p.fly, p.flz], .18, p.flp * deg);
  const leg = (h: V, f: Bone, s: number) => { const a = at(f, [0, -.6, 2.4]), k = way === undefined ? 1 : clamp(len(sub(a, h)) / 12.8, 1, 1.5); return ik(h, a, 6.6 * k, 6.4 * k, dir(way === undefined ? hip : legs, [s * .2, 1, 0])); }, legR = leg(hipR, footR, -1), legL = leg(hipL, footL, 1);
  return { root, hip, chest, head, shR, shL, elR: armR.mid, elL: armL.mid, haR: armR.end, haL: armL.end, hipR, hipL, knR: legR.mid, knL: legL.mid, anR: legR.end, anL: legL.end, footR, footL };
}

// ── étoffes ──
export const NU = 46, NV = 21; const LEN = 21.5;
/** angle autour du corps : 0 = dos, +π = devant par la gauche, -π = devant par la droite */
const capeAngle = (j: number, p: HeroPose) => lerp(-(Math.PI - .12 - 1.5 * p.openR), Math.PI - .12 - 1.5 * p.openL, j / (NU - 1));
const back = (j: number) => .5 + .5 * Math.cos((j / (NU - 1) - .5) * TAU);   // 1 au dos, 0 devant
export const pinAt = (r: Rig, p: HeroPose, j: number): V => { const a = capeAngle(j, p); return at(r.chest, [Math.sin(a) * 5.1, -Math.cos(a) * 3.3, 8.7 - .7 * Math.abs(Math.sin(a))]); };

export class HeroSim {
  cape: Cloth; tails: Cloth[]; t = 0; /** la cape retombe par-dessus ses bras : le temps qu'elle y passe, ils ne la retiennent plus */ passe = false;
  /** lanterne : pendule accroché à la main */
  bob: V; private bv: V = [0, 0, 0];
  constructor(p: HeroPose, yaw: number, readonly env: { gust: number; period: number; wind: V; ground: V; tail: V; tailGust: number }, readonly way?: number) {
    const r = rig(p, yaw, way); this.bob = add(r.haR, [0, 0, -DROP]);
    const ln = (j: number) => LEN * (1 + .34 * back(j) ** 2.2);
    this.cape = new Cloth(NV, NU, (i, j) => { const q = pinAt(r, p, j), k = i / (NV - 1), a = capeAngle(j, p); return add(q, dir(r.chest, [Math.sin(a) * k * 3, -Math.cos(a) * k * 3, -k * ln(j) * .96])); },
      { width: i => lerp(.62, 1.02, (i / (NV - 1)) ** .8), height: j => ln(j) / (NV - 1), bend: .1 });
    this.tails = [[15, 1.2], [11, 0]].map(([L, dx]) => new Cloth(13, 3, (i, j) => { const q = at(r.chest, [1.6 + dx!, -2.6, 9.6]); return add(q, add(mul(norm(env.tail), i / 12 * L!), [0, 0, -(j - 1) * 1.1])); }, { width: () => 1.15, height: () => L! / 12, bend: .3 }));
  }
  caps(r: Rig): Capsule[] {
    return [
      { a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: 3.3, rb: 3.7 }, { a: at(r.hip, [-1.6, 0, -.5]), b: at(r.hip, [1.6, 0, -.5]), ra: 3, rb: 3 },
      { a: r.hipR, b: r.knR, ra: 2.7, rb: 2.2 }, { a: r.knR, b: r.anR, ra: 2.2, rb: 1.6 }, { a: r.hipL, b: r.knL, ra: 2.7, rb: 2.2 }, { a: r.knL, b: r.anL, ra: 2.2, rb: 1.6 },
      { a: r.shR, b: r.elR, ra: 1.9, rb: 1.6 }, { a: r.elR, b: r.haR, ra: 1.6, rb: 1.3 }, { a: r.shL, b: r.elL, ra: 1.9, rb: 1.6 }, { a: r.elL, b: r.haL, ra: 1.6, rb: 1.3 },
    ];
  }
  step(p: HeroPose, yaw: number, dt: number, extra: Capsule[] = []) {
    const r = rig(p, yaw, this.way), e = this.env; this.t += dt;
    for (let j = 0; j < NU; j++) this.cape.pin(0, j, pinAt(r, p, j));
    for (const i of [8, 9, 10]) for (const j of [NU - 1, NU - 2, NU - 3]) { if (p.grab > .5) this.cape.pin(i, j, add(r.haL, dir(r.chest, [(NU - 1 - j) * .8, .6, (9 - i) * 1.1]))); else this.cape.free(i, j); }
    const env: ClothEnv = { gravity: 230, drag: 5, wind: breeze(e.wind, e.gust, e.period), ground: e.ground, friction: .3 };
    this.cape.step(dt, this.t, env, [...this.caps(r).slice(0, this.passe ? 6 : undefined), ...extra]);
    const neck = at(r.chest, [1.2, -2.6, 9.7]), sd = dir(r.chest, [0, 0, 1]);
    // à plat ventre, les pans restent couchés le long du dos, où on les voit partir du cou : tombés d'un côté, son bras les coupait en deux
    const plat = smooth(48, 74, p.hpitch), le = mix(e.tail, dir(r.chest, [5, 0, -26]), plat);
    this.tails.forEach((c, k) => { for (let j = 0; j < 3; j++) c.pin(0, j, mad(add(neck, dir(r.chest, [k * .9, 0, -k * .8])), sd, -(j - 1) * .8)); c.step(dt, this.t, { gravity: 110, drag: 7, wind: breeze(le, e.tailGust * (1 - .7 * plat), e.period, k * 1.3 + 1), ground: e.ground, grip: .9 * plat }, [{ a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 7]), ra: 4.6, rb: 4.9 }, { a: at(r.head, [0, 0, 2]), b: at(r.head, [0, 0, 5]), ra: 4.4, rb: 4.4 }]); });
    // pendule de la lanterne : l'inertie vient toute seule des gestes de la main
    this.bv = mul(add(this.bv, [0, 0, -620 * dt]), 1 - 4 * dt); const q = add(this.bob, mul(this.bv, dt)), d = norm(sub(q, r.haR)), b = add(r.haR, mul(d, DROP));
    this.bv = mul(sub(b, this.bob), 1 / dt); this.bob = b;
    return r;
  }
}

// ── maillage ──
const HA = 12, HB = 26;
/** Forme de la capuche, en anneaux autour de l'ouverture : du bord (ligne 0) à la nuque. */
export function hoodShape(h: Bone): V[][] {
  const c: V = [0, 0, 3.7], f = norm([0, 1, .1]), up: V = [0, 0, 1], pts: V[][] = [], A = HA, B = HB;
  for (let i = 0; i <= A; i++) { const row: V[] = [], k = i / A, al = lerp(58 * deg, Math.PI, k); for (let j = 0; j <= B; j++) {
    const b = j / B * TAU, s = Math.sin(al); const d: V = [Math.sin(b) * s, f[1] * Math.cos(al) + up[1] * Math.cos(b) * s, f[2] * Math.cos(al) + up[2] * Math.cos(b) * s];
    // faîte pincé, pointe qui retombe dans le dos, nuque tendue vers les épaules : une étoffe usée, ni casque ni cône
    const ridge = Math.max(0, d[2]) ** 3, tip = Math.max(0, d[2] * .72 - d[1] * .69) ** 6, brow = Math.max(0, Math.cos(b)) ** 2 * (1 - k) ** 4, nape = Math.max(0, -d[1]) * Math.max(0, -d[2] + .2), chin = Math.max(0, -Math.cos(b)) * (1 - k) ** 3;
    row.push(at(h, [c[0] + d[0] * (3.9 - .75 * ridge), c[1] + d[1] * 3.7 - tip * 2 + brow * .9 + nape * 1.5, c[2] + d[2] * 4.1 * (1 - .24 * Math.max(0, d[1]) * Math.max(0, d[2])) + tip * .45 - brow * .7 - chin * .8 - nape * 1.2]));
  } pts.push(row); } return pts;
}
export const hoodMesh = (m: Mesh, pts: V[][], mat: CMat = M.capuche!) => { m.grid(pts, mat, (i, j) => [j / HB, i / HA, 0], (i, j) => (i === 0 ? .24 : i === 1 ? .08 : 0) + (i > 5 && (j < 2 || j > HB - 2) ? .06 : 0)); };
function hood(m: Mesh, h: Bone) {
  hoodMesh(m, hoodShape(h));
  m.ell(h, [0, .5, 3.6], [3.5, 3, 3.6], M.vide!, 14);
}
export const cavity = (g: V[][], i: number, j: number, k: number) => { // creux sombres, crêtes claires
  const C = g[0]!.length, a = g[i]![Math.max(0, j - 2)]!, b = g[i]![Math.min(C - 1, j + 2)]!, c = g[i]![j]!, mid = mix(a, b, .5), o = sub(c, mid), out = Math.sign(o[0] * c[0] + o[1] * c[1]);
  return clamp(len(o) * out * k, -.3, .13);
};
/** Un ruban vu de profil perd son relief : on éclaire selon la pente, crête claire et creux sombre. */
export const ribbonLight = (q: V[][], i: number) => { const a = q[Math.max(0, i - 2)]![1]!, b = q[Math.min(q.length - 1, i + 2)]![1]!, c = q[i]![1]!; return clamp((c[2] - (a[2] + b[2]) / 2) * 1.4, -1, 1); };
/** Jambe et botte. En marche elles sont peintes à part du corps : le jeu les pose lui-même sur le sol. */
export function buildLeg(m: Mesh, h: V, k: V, a: V, f: Bone) {
  m.limb(h, k, 1.9, 1.5, M.tunique!); m.limb(k, a, 1.5, 1.2, M.tunique!);
  m.limb(at(f, [0, -.7, 4.6]), at(f, [0, -.7, 1.4]), 1.6, 1.35, M.botte!); m.ell(f, [0, .5, 1.1], [1.4, 2.4, 1.2], M.botte!, 10);
}
export function buildHero(m: Mesh, r: Rig, sim: HeroSim, legs = true) {
  if (legs) { buildLeg(m, r.hipR, r.knR, r.anR, r.footR); buildLeg(m, r.hipL, r.knL, r.anL, r.footL); }
  // tunique
  m.lathe(r.hip, [[3.7, -6.6], [3.5, -3], [3.1, 1], [3.2, 4]], M.tunique!, { sy: .72 }); m.lathe(r.chest, [[3.1, 1], [3.5, 5], [3.4, 8], [1.6, 10]], M.tunique!, { sy: .75 });
  m.lathe(r.hip, [[3.35, .6], [3.6, 1.2], [3.35, 1.9]], M.cuir!, { sy: .85 });
  // bras
  for (const [s, e, h] of [[r.shR, r.elR, r.haR], [r.shL, r.elL, r.haL]] as const) { m.limb(s, e, 1.7, 1.4, M.manche!); m.limb(e, h, 1.45, 1, M.manche!); m.limb(mix(e, h, .66), mix(e, h, .84), 1.25, 1.2, M.bande!); m.ell({ ...ROOT, o: h }, [0, 0, 0], [1.15, 1.15, 1.2], M.cuir!, 8); }
  // étoffes
  const g = sim.cape.rowsOf(); m.grid(g, M.cape!, (i, j) => [(j / (NU - 1) - .5) * TAU, i / (NV - 1), 0], (i, j) => cavity(g, i, j, .38));
  m.lathe(r.chest, [[6.1, 4.9], [5.9, 6.7], [5.2, 8.5], [3.8, 9.9], [2.4, 10.4]], M.camail!, { sy: .74, seg: 26, tone: i => i === 0 ? -.12 : i === 2 ? .06 : 0 });
  // écharpe
  m.lathe(r.chest, [[2.6, 8.7], [3.7, 9.1], [4, 9.9], [3.5, 10.7], [2.6, 11.2]], M.echarpe!, { sy: .86, warp: (a, _i, p) => [p[0], p[1], p[2] - .5 * Math.cos(a) + .25 * Math.sin(a * 3)], tone: i => i === 0 ? -.25 : i === 3 ? .1 : 0 });
  for (const c of sim.tails) { const q = c.rowsOf(); m.grid(q, M.pan!, (i, j) => [j, i, 0], (i, j) => cavity(q, i, j, 0) - .1 * (i / 12) + .22 * ribbonLight(q, i)); }
  hood(m, r.head);
  // sac en bandoulière, à gauche
  const s = at(r.hip, [5.2, -.4, -1.4]), sb: Bone = { o: s, x: r.hip.x, y: r.hip.y, z: r.hip.z };
  // la sangle passe par-dessus la cape, de l'épaule droite à la hanche gauche, devant puis dans le dos
  for (const side of [1, -1]) m.tube([[-2.6, 2.2, 8.9], [-.6, 3.9, 6.2], [2.2, 4, 2.6], [4.9, 1.6, -.6]].map(q => at(r.chest, [q[0]!, q[1]! * side - .3, q[2]!])), .5, M.sangle!, 5); m.box(sb, [0, 0, -.6], [1.2, 2.2, 1.7], M.sac!, .92); m.box(sb, [.25, 0, .8], [1.25, 2.35, .7], { ...M.sac!, base: .82 });
}
