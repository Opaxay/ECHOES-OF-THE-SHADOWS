/**
 * LE MANTEAU AU BEC : le même petit manteau que l'objet (src/art/models/items.ts), mais en étoffe simulée. Corps en tube, manches et bottines pendues,
 * et au fond ce qu'on y a mis, qui leste tout le paquet. Raidi par la boue : debout sur ses bottines il se tient, tenu par le col il pend.
 */
import { ramp } from '../paint/kit';
import { Cloth, type ClothEnv } from './cloth';
import { V, add, clamp, lerp, mix, mul, sub, TAU } from './math';
import type { CMat, Mesh } from './mesh';

const LAINE = ramp('3a2034 6c3c3c a86a38 dc9c3c f8c858 fff0a0'), COL = ramp('1c1230 38203e 5c3448 885458 b88a74'), CUIR = ramp('120c20 2c1a30 4e2c3a 7c4a48 b07c64');
const NR = 9, NC = 21, HAUT = 18.6, OURLET = 4.2, PAS_Z = (HAUT - OURLET) / (NR - 1);
/** demi-largeur et demi-épaisseur du tube debout, comme sur l'objet */
const large = (z: number) => z < 7 ? lerp(6.4, 5.5, (z - 4) / 3) : z < 11 ? lerp(5.5, 4.5, (z - 7) / 4) : z < 16.5 ? 4.5 : lerp(4.5, 3.4, clamp((z - 16.5) / 2)), epais = (z: number) => 1.9 + (z < 9 ? (9 - z) * .16 : 0) + (z > 17 ? .7 : 0);
const doublure: CMat = { ramp: COL, base: .22, form: .3 };
const M = {
  laine: { ramp: LAINE, base: .56, form: .55, back: doublure, alt: { when: (a, z) => { const u = Math.sin(a) * large(z); return Math.cos(a) > 0 && z > 6 && z < 9 && u > -4.6 && u < -1.8; }, mat: { ramp: COL, base: .72, form: .6 } }, tex: (a, z) => {
    // la fermeture, et les plis de l'évasé ; rien de plus : en mouvement, un détail d'un pixel clignote
    const u = Math.sin(a) * large(z); return Math.cos(a) > 0 && Math.abs(u - .1) < .55 ? -.34 : Math.sin(u * 2.1 + 1) * (z < 12 ? .13 : .03);
} } satisfies CMat as CMat,
  col: { ramp: COL, base: .68, form: .8, back: { ramp: COL, base: .02, form: 0 }, pri: 1.2 } satisfies CMat as CMat,
  manche: { ramp: LAINE, base: .56, form: 1, tex: (_a, i) => (i > 4 ? 0 : Math.sin(i * 3) * .05) } satisfies CMat as CMat,
  revers: { ramp: COL, base: .68, form: .9, pri: 1.5 } satisfies CMat as CMat, cuir: { ramp: CUIR, base: .74, form: 1, pri: 1.3 } satisfies CMat as CMat,
};
/** Où en est l'étoffe à une image : de quoi la peindre, dans un sens ou dans l'autre. */
export interface Pli { corps: V[][]; manches: V[][]; bottes: V[][]; /** 0 col ouvert et dressé, 1 pincé dans le bec */ col: number }

const debout = (i: number, j: number): V => { const a = j / (NC - 1) * TAU, z = HAUT - i * PAS_Z; return [Math.sin(a) * large(z), Math.cos(a) * epais(z), z]; };
const BRAS: V[] = [[3.4, 0, 16.6], [5.2, .1, 14.6], [6.5, .2, 12.6], [7.6, .4, 10.6], [8.6, .6, 8.6]], PIED: V[] = [[2.6, .1, 4.6], [2.6, .1, 2.6], [2.6, .1, .8]];
/** colonnes du tube : la nuque, le devant */
const NUQUE = (NC - 1) / 2, PINCE = [[NUQUE - 1, .5, -.3], [NUQUE, 0, -.3], [NUQUE + 1, -.5, -.3], [0, 0, .3], [NC - 1, 0, .3], [1, .5, .3], [NC - 2, -.5, .3]] as const;
export interface Tenue {
  /** la pointe du bec, s'il tient le col ; `serre` 0..1 : à quel point le col y est déjà monté */ col?: V | null; serre?: number;
  /** la pointe du bec, s'il tient une manche : -1 la gauche à l'image */ manche?: V | null;
  /** 0..1 : à quel point la boue le raidit dans sa forme debout, et où elle est */ raide?: number; forme?: (p: V) => V;
  /** pas de sol sous un perchoir */ sol?: number;
}
export class Manteau {
  private corps: Cloth; private manches: Cloth[]; private bottes: Cloth[]; private t = 0; private lest: V; private vl: V = [0, 0, 0]; private bec: V | null = null; private tenu = 0;
  constructor(at: (p: V) => V) {
    this.corps = new Cloth(NR, NC, (i, j) => at(debout(i, j)), { width: () => 1, height: () => 1, own: true, bend: .2 });
    this.manches = [-1, 1].map(s => new Cloth(BRAS.length, 2, (i, j) => { const p = BRAS[i]!; return at([p[0] * s, p[1] + j * .9, p[2]]); }, { width: () => 1, height: () => 1, own: true, bend: .3 }));
    this.bottes = [-1, 1].map(s => new Cloth(PIED.length, 2, (i, j) => { const p = PIED[i]!; return at([p[0] * s, p[1] + j * .9, p[2]]); }, { width: () => 1, height: () => 1, own: true, bend: .5 })); this.lest = at([0, 0, 9]);
  }
  step(dt: number, o: Tenue) {
    this.t += dt; const c = this.corps, t = this.t, /** par terre, personne ne le tient : il ne bouge plus */ couche = o.sol !== undefined && !o.col && !o.raide, env: ClothEnv = { gravity: 235, drag: 1.5, wind: p => [5 * Math.sin(t * 6.1 + p[2] * .3), 6 * Math.sin(t * 4.3 + p[2] * .22 + p[0] * .2), 0], ground: [0, 0, 0], floor: o.sol ?? -1e4, friction: couche ? .95 : .5 };
    // ── ce qui est au fond : un poids au bout du tissu, toujours en retard, qui le gonfle ──
    const l = this.lest, vl = this.vl; for (let k = 0; k < 3; k++) vl[k] = (vl[k]! + (-vl[k]! * .5 - (k === 2 ? 235 : 0)) * dt); const av: V = [...l]; for (let k = 0; k < 3; k++) l[k] = l[k]! + vl[k]! * dt;
    const haut = c.get(0, NUQUE), d = sub(l, haut), L = Math.hypot(...d); if (L > 10.2) { const q = add(haut, mul(d, 10.2 / L)); l[0] = q[0]; l[1] = q[1]; l[2] = q[2]; } if (o.sol !== undefined && l[2] < o.sol + 2.6) l[2] = o.sol + 2.6;
    for (let k = 0; k < 3; k++) vl[k] = clamp((l[k]! - av[k]!) / dt, -300, 300);
    const caps = couche ? [] : [{ a: l, b: add(l, [0, 0, .3]), ra: 2.5, rb: 2.5 }];
    for (const [q] of PINCE) c.free(0, q);
    // il pince la nuque et le devant du col ensemble : tout le manteau pend de là, manches de chaque côté
    if (o.col) for (const [q, x, y] of PINCE) { const e = add(o.col, [x, y, 0]), n = c.id(0, q) * 3, k = o.serre ?? 1; c.pin(0, q, k < 1 ? mix([c.p[n]!, c.p[n + 1]!, c.p[n + 2]!], e, k) : e); }
    c.step(dt, t, env, caps); this.fermer();
    if (couche) for (const q of [c, ...this.manches, ...this.bottes]) for (let e = 0; e < q.v.length; e++) q.v[e] = q.v[e]! * (1 - 9 * dt);
    // l'étoffe mouillée s'amortit vite autour de ce qui la tient
    if (o.col && this.bec) { const b = sub(o.col, this.bec), k = Math.min(1, 2.6 * dt); for (const q of [c, ...this.manches, ...this.bottes]) for (let e = 0; e < q.v.length; e++) q.v[e] = lerp(q.v[e]!, b[e % 3]! / dt, k); for (let e = 0; e < 3; e++) vl[e] = lerp(vl[e]!, b[e]! / dt, k); } this.bec = o.col ?? null; this.tenu = clamp(this.tenu + (o.col ? 10 : -6) * dt);
    this.manches.forEach((m, k) => { const s = k ? 1 : -1, e = c.get(1, k ? Math.round((NC - 1) * .25) : Math.round((NC - 1) * .75)); for (const j of [0, 1]) { m.pin(0, j, add(e, [-s * .5, (j - .5) * .9, 0])); if (o.manche && !k) m.pin(BRAS.length - 1, j, add(o.manche, [0, (j - .5) * .6, 0])); else m.free(BRAS.length - 1, j); } m.step(dt, t + k, { ...env, drag: 2.4 }, []); });
    this.bottes.forEach((m, k) => { const q = Math.round((NC - 1) * (k ? .07 : .93)), e = mix(c.get(NR - 1, q), c.get(NR - 1, Math.round((NC - 1) * (k ? .43 : .57))), .45); for (const j of [0, 1]) m.pin(0, j, add(e, [0, (j - .5) * .9, .3])); m.step(dt, t, { ...env, gravity: 300, drag: 1 }, []); });
    if (o.raide) this.raidir(Math.min(1, o.raide), o.forme ?? (p => p), !!o.manche);
  }
  /** Le tube se referme : sa première et sa dernière colonne sont la même couture. */
  private fermer() { const c = this.corps; for (let i = 0; i < NR; i++) { const a = c.id(i, 0) * 3, b = c.id(i, NC - 1) * 3; for (const l of [c.p, c.v]) for (let k = 0; k < 3; k++) l[a + k] = l[b + k] = (l[a + k]! + l[b + k]!) / 2; } }
  private raidir(k: number, f: (p: V) => V, tenue: boolean) {
    const tire = (c: Cloth, i: number, j: number, p: V, q = k) => { const e = c.id(i, j), n = e * 3; if (!c.inv[e]) return; const w = f(p); for (let a = 0; a < 3; a++) { c.p[n + a] = lerp(c.p[n + a]!, w[a]!, q); c.v[n + a] = c.v[n + a]! * (1 - q); } };
    for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) tire(this.corps, i, j, debout(i, j));
    this.manches.forEach((m, n) => BRAS.forEach((p, i) => { for (const j of [0, 1]) tire(m, i, j, [p[0] * (n ? 1 : -1), p[1] + j * .9, p[2]], tenue && !n ? k * .15 : k); })); this.bottes.forEach((m, n) => PIED.forEach((p, i) => { for (const j of [0, 1]) tire(m, i, j, [p[0] * (n ? 1 : -1), p[1] + j * .9, p[2]]); }));
    const w = f([0, 0, 9]); this.lest = mix(this.lest, w, k);
  }
  pli(o: V): Pli { const l = (c: Cloth) => c.rowsOf().map(r => r.map(p => sub(p, o))); return { corps: l(this.corps), manches: this.manches.map(m => l(m).map(r => mix(r[0]!, r[1]!, .5))), bottes: this.bottes.map(m => l(m).map(r => mix(r[0]!, r[1]!, .5))), col: this.tenu }; }
}
export const meler = (a: Pli, b: Pli, k: number): Pli => { const l = (p: V[][], q: V[][]) => p.map((r, i) => r.map((v, j) => mix(v, q[i]![j]!, k))); return { corps: l(a.corps, b.corps), manches: l(a.manches, b.manches), bottes: l(a.bottes, b.bottes), col: lerp(a.col, b.col, k) }; };
/** Vu dans une glace : l'autre sens de vol. */
export const miroir = (p: Pli): Pli => { const f = (v: V): V => [-v[0], v[1], v[2]]; return { corps: p.corps.map(r => r.map(f).reverse()), manches: p.manches.map(r => r.map(f)).reverse(), bottes: p.bottes.map(r => r.map(f)).reverse(), col: p.col }; };

export function peindre(m: Mesh, p: Pli) {
  const c = p.corps.map(r => [...r].reverse()), uv = (i: number, j: number): V => [TAU - j / (NC - 1) * TAU, HAUT - i * PAS_Z, i]; m.grid(c, M.laine, uv);
  // le col, un anneau de drap épais qui prolonge le tube
  const n = NC - 1, mid = mul(c[0]!.slice(0, n).reduce((a, b) => add(a, b), [0, 0, 0] as V), 1 / n), bas = mul(c[2]!.slice(0, n).reduce((a, b) => add(a, b), [0, 0, 0] as V), 1 / n), up = sub(mid, bas), L = Math.hypot(...up) || 1, h = mul(up, 1 / L);
  m.grid([2, 1, 0].map(k => c[0]!.map(q => add(add(mid, mul(sub(q, mid), [1.16, 1.2, .86][2 - k]!)), mul(h, lerp([0, 1.2, 2.6][2 - k]!, [-2.6, -1.3, -.1][2 - k]!, p.col))))).reverse(), M.col, (i, j) => [j, i, 0]);
  for (const s of p.manches) { m.tube(s, k => lerp(1.75, 1.55, k), M.manche, 8); const a = s[s.length - 2]!, b = s[s.length - 1]!, d = sub(b, a), l = Math.hypot(...d) || 1; m.limb(mix(a, b, .5), add(b, mul(d, .3 / l)), 1.75, 1.6, M.revers, { seg: 8 }); }
  for (const s of p.bottes) { const a = s[0]!, b = s[s.length - 1]!; m.limb(a, b, 1.6, 1.75, M.cuir, { seg: 8 }); m.limb(b, add(b, [0, 1.7, -.1]), 1.6, 1.35, M.cuir, { seg: 8 }); }
}
