/** LE VEILLEUR : statue de deuil. Pierre fissurée, linceuls, et une cloche de bronze à la place de la tête. */
import { ramp, noise, fbm } from '../paint/kit';
import { Bone, ROOT, V, add, aim, at, child, clamp, deg, dir, ik, lerp, len, mad, mix, mul, smooth, sub } from './math';
import { CMat, Mesh } from './mesh';
import { Capsule, Cloth, ClothEnv, breeze } from './cloth';
import { REST_FEET } from '../../src/art/stride';

const R = {
  pierre: ramp('1a1a30 34364e 56586c 7e7e88 a8a49c d6ceb6'), linceul: ramp('0c0a18 1b172c 2e2742 4a405c 6e647a 9a92a0'), revers: ramp('0a0814 141022 211b32 322a46'),
  vert: ramp('0e1a26 18363e 28584e 47806a 7eaa84 b8cc9c'), bronze: ramp('1e1820 48322c 86603c c89a54 f6dc90'), creux: ramp('05060c 0a0a14 12141e'), mousse: ramp('12283a 1c4448 2f6650 62904e'),
};
/** fissure : ligne de niveau d'un bruit, donc continue et ramifiée */
const crack = (u: number, v: number, s: number, w = .075) => Math.abs(noise(u, v, s) - .5) < w && noise(u * .6 + 9, v * .6, s + 3) > .36;
export const stone = (su: number, sv: number, seed: number): CMat => ({ ramp: R.pierre, base: .58, form: 1.15, tex: (u, v, w) => (crack(u * su + w * .11, v * sv, seed) ? -.44 : 0) + (fbm(u * su * 1.3, v * sv * 1.3 + w * .2, seed + 5, 3) - .5) * .3, alt: { mat: { ramp: R.mousse, base: .5, form: .8 }, when: (u, v, w) => noise(u * su * 1.7 + 4, v * sv * 1.5 + w * .1, seed + 9) > .8 } });
export const M = {
  bras: stone(1.1, .16, 11), torse: { ...stone(1.2, .17, 23), base: .72 }, main: { ...stone(.4, .3, 5), alt: undefined, base: .62 } as CMat,
  /** relief forcé : à deux pixels de large, un doigt n'existe que par le creux qui le sépare du suivant */
  doigt: { ramp: R.pierre, base: .66, form: 2.4 } as CMat, jambe: stone(1.1, .16, 31),
  linceul: { ramp: R.linceul, base: .5, form: 1.15, cut: (u, v) => v > 1 - .15 * (noise(u * 2.6, 1, 3) * .6 + noise(u * 7, 2, 9) * .4) || (v > .62 && Math.abs(noise(u * 2.2, v * 1.2, 21) - .5) < .018 * (v - .5) * 4), tex: (u, v) => .12 * smooth(.66, .97, v) * noise(u * 4, v * 6, 8) - .06 + (noise(u * 5, v * 14, 2) - .5) * .07, back: { ramp: R.revers, base: .45 } } as CMat,
  jupe: { ramp: R.linceul, base: .4, form: 1.1, cut: (u, v) => v > 1 - .16 * (noise(u * 3.1, 1, 13) * .6 + noise(u * 8, 2, 19) * .4), tex: (u, v) => (noise(u * 5, v * 9, 12) - .5) * .08, back: { ramp: R.revers, base: .35 } } as CMat,
  bande: { ramp: R.linceul, base: .66, form: .8, pri: 1.5, cut: (u, v) => v > .97 - .12 * noise(u * 3, 1, 5), back: { ramp: R.linceul, base: .5 } } as CMat,
  creux: { ramp: R.creux, base: .4, form: .4 } as CMat,
  cloche: { ramp: R.vert, base: .56, form: 1.35, wet: .25, tex: (u, v) => (Math.abs(v - 4.4) < .55 || Math.abs(v - 16) < .55 ? .2 : Math.abs(v - 5.5) < .5 || Math.abs(v - 14.9) < .5 ? -.26 : 0) - .22 * smooth(.56, .74, fbm(u * 2.6, v * .09, 4, 3)) + .1 * (noise(u * 4, v * .5, 6) - .5) + (crack(u * 1.3, v * .13, 44, .04) && v < 12 ? -.4 : 0),
    // le bronze reste à nu là où l'on frotte : la lèvre, les filets, une épaule
    alt: { mat: { ramp: R.bronze, base: .56, form: 1.5, wet: .45 }, when: (u, v) => v < 1.7 || (Math.abs(v - 4.4) < .5 && noise(u * 2.2, 1, 3) > .45) || noise(u * 1.6 + 2, v * .2, 17) > .82 } } as CMat,
};

/** Les matières d'un corps : un gardien plus vieux n'a pas la même pierre. */
export type Peau = typeof M;

export interface VPose {
  hx: number; hy: number; hz: number; hpitch: number; hroll: number; hyaw: number; lean: number; side: number; twist: number;
  /** cloche : angles VOULUS dans le monde ; l'inertie fait le reste. up = se dresse hors des épaules */
  bp: number; br: number; by: number; up: number;
  /** la cloche glisse le long du cou, à la verticale du monde (elle s'abat) */
  bz: number;
  rx: number; ry: number; rz: number; lx: number; ly: number; lz: number; rc: number; lc: number; rb: number; lb: number;
  frx: number; fry: number; frz: number; frp: number; flx: number; fly: number; flz: number; flp: number;
  /** coudes vers l'extérieur 0..1 */
  elb: number;
  /** lacet ajouté à la direction du clip (demi-tour) */
  ryaw: number;
  /** il ne reste que l'étoffe : 0 = un corps, 1 = à plat */
  plat?: number;
  /** le dos de sa main tourné vers le ciel 0..1, où que soit son bras : elle se pose, elle prend, sans jamais se retourner */
  rh?: number; lh?: number;
  /** une main qui se pose : doigts serrés 0..1 ; coude tenu haut 0..1 */
  joint?: number; coude?: number;
  /** le corps entier s'est déplacé de tant (unités du modèle, au sol) ; lacet de chaque pied posé, en plus de celui des jambes, rad (tools/chars/chambre_scene.ts) */
  tx?: number; ty?: number; frw?: number; flw?: number;
}
export const STAND: VPose = { hx: 0, hy: 0, hz: 33, hpitch: 3, hroll: 0, hyaw: 0, lean: 18, side: 0, twist: 0, bp: 9, br: 0, by: 0, up: 0, bz: 0, rx: -16.5, ry: 13, rz: 27, lx: 16.5, ly: 11, lz: 24.5, rc: .35, lc: .35, rb: 4, lb: 4,
  frx: REST_FEET[0][0], fry: REST_FEET[0][1], frz: 0, frp: 0, flx: REST_FEET[1][0], fly: REST_FEET[1][1], flz: 0, flp: 0, elb: .4, ryaw: 0 };

export interface VRig { root: Bone; hip: Bone; chest: Bone; neck: V; sh: [V, V]; el: [V, V]; ha: [V, V]; hj: [V, V]; kn: [V, V]; an: [V, V]; foot: [Bone, Bone] }
/** `way` : lacet des jambes, dans la direction exacte du déplacement, quand le buste, lui, reste de trois quarts. */
export function vrig(p: VPose, yaw: number, way = yaw + p.ryaw): VRig {
  const sol: V = [p.tx ?? 0, p.ty ?? 0, 0], root = child(ROOT, sol, (yaw + p.ryaw) * deg), hip = child(root, [p.hx, p.hy, p.hz], p.hyaw * deg, p.hpitch * deg, p.hroll * deg), chest = child(hip, [0, 0, 5], p.twist * deg, p.lean * deg, p.side * deg);
  if (p.plat) for (const b of [hip, chest]) b.y = mul(b.y, 1 - p.plat);
  const neck = at(chest, [0, 2.2, 27 + p.up]), sR = at(chest, [-11, .5, 21.5]), sL = at(chest, [11, .5, 21.5]);
  const o = lerp(-.1, 1, p.elb), h = -.3 + 1.1 * (p.coude ?? 0), aR = ik(sR, at(root, [p.rx, p.ry, p.rz]), 18, 19, dir(root, [-o, -.8, h])), aL = ik(sL, at(root, [p.lx, p.ly, p.lz]), 18, 19, dir(root, [o, -.8, h]));
  const legs = child(ROOT, sol, way * deg), fR = child(legs, [p.frx, p.fry, p.frz], -.2 + (p.frw ?? 0), p.frp * deg), fL = child(legs, [p.flx, p.fly, p.flz], .2 + (p.flw ?? 0), p.flp * deg), jR = at(hip, [-5, 0, 0]), jL = at(hip, [5, 0, 0]);
  // vers le haut et le bas de l'image, un pas visible est un pas immense : la jambe s'étire un peu, sous la robe
  const leg = (h: V, f: Bone, s: number) => { const a = at(f, [0, -2.8, 5.4]), k = clamp(len(sub(a, h)) / 30.6, 1, 1.3); return ik(h, a, 16 * k, 15 * k, dir(legs, [s * .25, 1, .1])); }, lR = leg(jR, fR, -1), lL = leg(jL, fL, 1);
  return { root, hip, chest, neck, sh: [sR, sL], el: [aR.mid, aL.mid], ha: [aR.end, aL.end], hj: [jR, jL], kn: [lR.mid, lL.mid], an: [lR.end, lL.end], foot: [fR, fL] };
}

/** linceul et jupe s'arrêtent au-dessus des chevilles : un pas qu'on ne voit pas est un pas qui glisse. Seule la traîne touche le sol. */
const NU = 42, NV = 38, SU = 34, SV = 14, LEN = 49, HEM = 27;
const ang = (j: number, n: number, open: number) => lerp(-open, open, j / (n - 1)); // 0 = dos
const pinS = (r: VRig, j: number): V => { const a = ang(j, NU, 1.42); return at(r.chest, [Math.sin(a) * 12.6, -Math.cos(a) * 7.4 + .8, 23.6 - 1.2 * Math.abs(Math.sin(a)) ** 3]); };
const pinJ = (r: VRig, j: number): V => { const a = ang(j, SU, Math.PI - .1); return at(r.hip, [Math.sin(a) * 8.6, -Math.cos(a) * 6.2, 4]); };
export interface VEnv { wind: V; gust: number; period: number; ground: V; grip?: number; /** air plus épais : l'étoffe suit sans flotter */ drag?: number }

export class VSim {
  shroud: Cloth; skirt: Cloth; bands: Cloth[]; t = 0;
  /** angles réels de la cloche (tangage, roulis, lacet) et leurs vitesses : un ressort lourd accroché au cou */
  b: V; bz: number; private bv: V = [0, 0, 0]; private pn: V; private vn: V = [0, 0, 0];
  constructor(p: VPose, yaw: number, readonly env: VEnv) {
    const r = vrig(p, yaw), trail = (j: number) => LEN * (1 + .85 * (.5 + .5 * Math.cos(ang(j, NU, Math.PI))) ** 1.6); this.b = [p.bp, p.br, p.by]; this.bz = p.bz; this.pn = r.neck;
    const down = (q: V, out: V, k: number, L: number, sp: number): V => { const e = add(q, [out[0] * k * sp, out[1] * k * sp, -k * L]); if (e[2] < 0) return [e[0] + out[0] * -e[2] * .8, e[1] + out[1] * -e[2] * .8, .3]; return e; };
    this.shroud = new Cloth(NV, NU, (i, j) => { const q = pinS(r, j), a = ang(j, NU, 1.42); return down(q, dir(r.root, [Math.sin(a), -Math.cos(a), 0]), i / (NV - 1), trail(j), 8); }, { width: i => lerp(1.12, 1.75, i / (NV - 1)), height: j => trail(j) / (NV - 1), bend: .16 });
    this.skirt = new Cloth(SV, SU, (i, j) => { const q = pinJ(r, j), a = ang(j, SU, Math.PI - .1); return down(q, dir(r.root, [Math.sin(a), -Math.cos(a), 0]), i / (SV - 1), HEM, 6); }, { width: i => lerp(1.45, 2.3, i / (SV - 1)), height: () => HEM / (SV - 1), bend: .14 });
    this.bands = [0, 1, 2, 3].map(k => new Cloth(15, 4, (i, j) => add(this.bandPin(r, k, j), [0, -.4, -i * [1.7, 1.35, 1.5, 1.8][k]!]), { width: () => .95, height: () => [1.7, 1.35, 1.5, 1.8][k]!, bend: .22 }));
  }
  /** deux bandes aux avant-bras, deux à la ceinture */
  private bandPin(r: VRig, k: number, j: number): V { const s = (j - 1.5) * .95; if (k < 2) { const b = aim(r.el[k]!, r.ha[k]!, dir(r.root, [0, 1, 0])); return at(b, [(k ? 1 : -1) * 2.6, s, 9]); } return at(r.hip, [(k === 2 ? -3.6 : 3) + s, 6.6, 3.4]); }
  caps(r: VRig): Capsule[] {
    const c: Capsule[] = [{ a: at(r.hip, [0, 0, 0]), b: at(r.chest, [0, 0, 12]), ra: 7.8, rb: 7.8 }, { a: at(r.chest, [-5, 0, 17]), b: at(r.chest, [5, 0, 17]), ra: 7, rb: 7 }, { a: at(r.hip, [-3, 0, -1]), b: at(r.hip, [3, 0, -1]), ra: 6.4, rb: 6.4 }];
    for (const s of [0, 1] as const) c.push({ a: r.hj[s], b: r.kn[s], ra: 5.6, rb: 4.8 }, { a: r.kn[s], b: r.an[s], ra: 4.8, rb: 3.6 }, { a: r.sh[s], b: r.el[s], ra: 5, rb: 3.6 }, { a: r.el[s], b: r.ha[s], ra: 3.4, rb: 3 });
    const b = bellBone(r, this.b, this.bz); c.push({ a: at(b, [0, 0, 2]), b: at(b, [0, 0, 18]), ra: 12, rb: 8 }); // la cloche fend le linceul
    return c;
  }
  step(p: VPose, yaw: number, dt: number, way?: number) {
    const r = vrig(p, yaw, way), e = this.env; this.t += dt;
    for (let j = 0; j < NU; j++) this.shroud.pin(0, j, pinS(r, j)); for (let j = 0; j < SU; j++) this.skirt.pin(0, j, pinJ(r, j));
    const env: ClothEnv = { gravity: 250, drag: e.drag ?? 3, wind: breeze(e.wind, e.gust, e.period), ground: e.ground, friction: .35, grip: e.grip }, caps = this.caps(r);
    this.shroud.step(dt, this.t, env, caps); this.skirt.step(dt, this.t, env, caps);
    this.bands.forEach((b, k) => { for (let j = 0; j < 4; j++) b.pin(0, j, this.bandPin(r, k, j)); b.step(dt, this.t, { ...env, drag: 4 }, caps); });
    // inertie de la cloche : ce que le cou accélère, elle le contredit
    const vn = mul(sub(r.neck, this.pn), 1 / dt), ac = mul(sub(vn, this.vn), 1 / dt); this.pn = r.neck; this.vn = this.t < dt * 1.5 ? [0, 0, 0] : vn;
    const fw = dot2(ac, r.root.y), sd = dot2(ac, r.root.x), T: V = [p.bp, p.br, p.by], K = [95, 95, 120], D = [9, 9, 14], F = [-fw * .55, -sd * .55, 0];
    this.bz = p.bz; for (let k = 0; k < 3; k++) { this.bv[k] = this.bv[k]! + ((T[k]! - this.b[k]!) * K[k]! - this.bv[k]! * D[k]! + clamp(F[k]!, -900, 900)) * dt; this.b[k] = this.b[k]! + this.bv[k]! * dt; }
    return r;
  }
}
const dot2 = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];

/** Repère de la cloche : l'origine est au milieu de sa bouche. Elle est tenue haut, pour que la lèvre se détache des épaules. */
export const bellBone = (r: VRig, b: V, bz = 0): Bone => { const q = child({ ...r.root, o: add(r.neck, [0, 0, bz]) }, [0, 0, 0], b[2] * deg, b[0] * deg, b[1] * deg); return { ...q, o: at(q, [0, 0, -1.5]) }; };
export const PROFILE: [number, number][] = [[11.2, 1.6], [12.7, 0], [12.9, 1.1], [12.1, 2.8], [11, 4.8], [10, 7.4], [9.2, 10.4], [8.7, 13.4], [8.4, 16], [7.7, 18.2], [5.8, 19.7], [3, 20.3], [0, 20.4]];
export function bell(m: Mesh, b: Bone, K: Peau) {
  m.lathe(b, PROFILE, K.cloche, { seg: 30, warp: (a, i, p) => { const k = 1 + (noise(a * 1.3, i * .4, 8) - .5) * .05 - .07 * Math.max(0, Math.cos(a - 2.2)) ** 8 * (i > 5 && i < 9 ? 1 : 0); return [p[0] * k, p[1] * k, p[2]]; } });
  m.lathe(b, [[11.5, .9], [9.2, 5], [7.4, 11], [5, 16], [0, 18]], M.creux, { seg: 20 });
  // anses : c'est par là qu'une main géante pourrait tenir l'éteignoir
  for (const s of [0, Math.PI / 2]) { const pts: V[] = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; pts.push(at(b, [Math.cos(a) * 3.8 * Math.cos(s), Math.cos(a) * 3.8 * Math.sin(s), 19.2 + Math.abs(Math.sin(a)) ** .6 * 5])); } m.tube(pts, .95, K.cloche, 6); }
}
/** De quel côté est le dos de cette main. */
export const dosDe = (r: VRig, p: VPose, s: 0 | 1): V => { const k = (s ? p.lh : p.rh) ?? 0, a = dir(r.root, [0, 1, 0]); return k > 0 ? mix(a, [0, 0, 1], k) : a; };
function hand(m: Mesh, el: V, w: V, s: 1 | -1, curl: number, bend: number, fwd: V, K: Peau, joint = 0) {
  const b0 = aim(el, w, fwd), b = child({ ...b0, o: w }, [0, 0, 0], 0, -bend * deg, 0); // z = doigts, y = dos de la main tourné vers l'avant
  m.box(b, [0, 0, 3.4], [3.9, 1.8, 3.9], K.main, .96);
  for (let f = 0; f < 4; f++) { const x = (f - 1.5) * (2.25 - .5 * joint), e = 1 - joint, L = [4.4, 5.3, 5.1, 3.9][f]!, c1 = curl * (50 + f * 4), k = at(b, [x, 0, 7]), d1 = dir(b, [x * .06 * e, -Math.sin(c1 * deg), Math.cos(c1 * deg)]), q = mad(k, d1, L), d2 = dir(b, [x * .03 * e, -Math.sin(c1 * 2 * deg), Math.cos(c1 * 2 * deg)]); m.limb(k, q, .95, .85, M.doigt, { seg: 8 }); m.limb(q, mad(q, d2, L * .85), .85, .6, M.doigt, { seg: 8 }); }
  const t = at(b, [-s * 3.6, -.4, 2]), u = add(t, dir(b, [-s * 2.6, -1.2, 3])); m.limb(t, u, 1.25, 1, M.doigt, { seg: 8 }); m.limb(u, add(u, dir(b, [-s * .5, -1.4 * curl, 3.4])), 1, .7, M.doigt, { seg: 8 });
}
const cavity = (g: V[][], i: number, j: number, k: number, c0: V) => { const C = g[0]!.length, a = g[i]![Math.max(0, j - 2)]!, b = g[i]![Math.min(C - 1, j + 2)]!, c = g[i]![j]!, o = sub(c, mix(a, b, .5)), out = Math.sign(o[0] * (c[0] - c0[0]) + o[1] * (c[1] - c0[1])); return clamp(len(o) * out * k, -.3, .2); };
const rough = (seed: number, k = .22) => (z: number, a: number) => (noise(z * .32, Math.sin(a) * 1.6 + 3, seed) - .5) * k + (noise(z * .8, Math.cos(a) * 2.2 + 8, seed + 1) - .5) * k * .5;

/** Jambe et pied de pierre. En marche ils sont peints à part du corps : le jeu les pose lui-même sur le sol. */
export function buildLeg(m: Mesh, r: VRig, s: 0 | 1, K: Peau = M) {
  m.limb(r.hj[s], r.kn[s], 4.8, 4.2, K.jambe, { rough: rough(3 + s) }); m.limb(r.kn[s], r.an[s], 4.4, 3.3, K.jambe, { rough: rough(7 + s) }); const f = r.foot[s];
  m.box(f, [0, .4, 2.3], [4, 6, 2.4], M.main, .8); for (let t = 0; t < 4; t++) m.ell(f, [(t - 1.5) * 1.95, 6.8, 1.3], [1.05, 1.9, 1.4], M.main, 7);
}
export function buildVeilleur(m: Mesh, r: VRig, sim: VSim, p: VPose, ring = 0, legs = true, K: Peau = M, tete = bell) {
  if (legs) { buildLeg(m, r, 0, K); buildLeg(m, r, 1, K); }
  // buste : dalle creusée, ventre maigre, côtes
  m.lathe(r.chest, [[6, -7], [5.6, -2], [6, 4], [8, 11], [9.6, 17], [9.2, 21], [6, 25], [3.6, 28]], { ...K.torse, tex: (u, v, w) => K.torse.tex!(u, v, w) - (v > 5 && v < 17 && Math.abs(((v + Math.abs(Math.sin(u)) * 3) % 3.2) - 1.6) < .45 && Math.cos(u) > -.2 ? .24 : 0) - (Math.abs(Math.sin(u)) < .08 && Math.cos(u) > 0 ? .2 : 0) }, { seg: 24, sy: .7, warp: (a, _i, q) => { const k = 1 + rough(15, .16)(q[2], a); return [q[0] * k, q[1] * k, q[2]]; } });
  // bras trop longs
  for (const s of [0, 1] as const) {
    m.ell({ ...r.chest, o: r.sh[s] }, [0, 0, 0], [5, 4.8, 5], K.bras, 12); m.limb(r.sh[s], r.el[s], 4, 2.8, K.bras, { rough: rough(21 + s, .3), bulge: .5 }); m.limb(r.el[s], r.ha[s], 3, 2.2, K.bras, { rough: rough(25 + s, .3), bulge: .8, u0: 20 });
    const wr = aim(r.el[s], r.ha[s], [0, 1, 0]); m.lathe(wr, [[3.2, 8], [3.6, 9], [3.5, 10.4], [3.1, 11.4]], M.bande, { seg: 12 });
    hand(m, r.el[s], r.ha[s], s ? 1 : -1, s ? p.lc : p.rc, s ? p.lb : p.rb, dosDe(r, p, s), K, p.joint);
  }
  // linceuls
  const g = sim.shroud.rowsOf(), h = sim.skirt.rowsOf(), o = r.chest.o;
  m.grid(g, K.linceul, (i, j) => [ang(j, NU, 1.42), i / (NV - 1), 0], (i, j) => cavity(g, i, j, .26, o)); m.grid(h, K.jupe, (i, j) => [ang(j, SU, Math.PI), i / (SV - 1), 0], (i, j) => cavity(h, i, j, .24, r.hip.o));
  for (const b of sim.bands) { const q = b.rowsOf(); m.grid(q, M.bande, (i, j) => [j, i / 14, 0], i => -.1 * i / 14); }
  // mantelet d'épaules, sous la cloche
  m.lathe(r.chest, [[17.2, 15.6], [16.8, 19], [14.6, 22.6], [9.6, 25], [5, 26.6]], { ...K.linceul, base: .56, cut: (u, v) => v < 16.4 + 4.4 * noise(u * 2.6, 3, 31) + 1.6 * noise(u * 8, 3, 3), tex: (u, v) => (noise(u * 5, v * .5, 12) - .5) * .12 }, { sy: .52, seg: 40, warp: (a, _i, q) => [q[0], q[1] + .8 + Math.sin(a * 9) * .5, q[2] + (noise(a * 2, 1, 6) - .5) * 1.6] });
  const b = bellBone(r, sim.b, sim.bz); if (ring) b.o = add(b.o, mul(b.x, ring)); tete(m, b, K); return b;
}
