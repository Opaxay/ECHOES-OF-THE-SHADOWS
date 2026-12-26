/**
 * CEUX QUE LA LUMIÈRE TROUVE. Quelques-uns de la foule peinte, vivants, chacun à la place exacte où il marchait : le peintre (tools/rooms/fenetre.ts) ne laisse d'eux que leur relief, qui fait toujours tourner leur ombre.
 * Rien n'avait jamais bougé pour eux. Le talon retombe, la tête se lève et suit ; l'un met la main en visière, un petit recule en se cachant les yeux. Jamais tous ensemble : cela court dans la foule, du milieu vers les bords.
 */
import type { DrawSprite, Frame, Puppet } from '../core/types';
import { lookAt, setAnim, updatePuppet } from '../puppets/index';
import { FOULE } from './fenetre.room';
import { corps, type Decoupe, enMarche, naitre, saisir } from './plaine.corps';

export interface VivantDef { x: number; y: number; /** taille */ s: number; forme: number; face: 1 | -1; geste: 'leve_tete' | 'visiere' | 'cache_yeux'; /** s après que la lumière a bougé */ apres: number; /** px : il recule d'un bond */ bond?: number }
const la = (x: number, y: number) => ({ x: FOULE.x + 40 + x, y: FOULE.y + y });
/** Une place, une taille, une forme : celles que le peintre leur a tirées. */
export const VIVANTS: readonly VivantDef[] = [
  { ...la(276, 224), s: .932, forme: 10, face: -1, geste: 'leve_tete', apres: .08 },
  { ...la(242, 276), s: 1.234, forme: 15, face: 1, geste: 'leve_tete', apres: .2 },
  { ...la(295, 268), s: 1.187, forme: 19, face: -1, geste: 'visiere', apres: .3 },
  { ...la(359, 188), s: .722, forme: 13, face: 1, geste: 'leve_tete', apres: .26 },
  { ...la(390, 162), s: .567, forme: 10, face: 1, geste: 'leve_tete', apres: .4 },
  { ...la(111, 273), s: 1.219, forme: 12, face: -1, geste: 'cache_yeux', apres: .5, bond: 7 },
  { ...la(122, 172), s: .627, forme: 17, face: 1, geste: 'leve_tete', apres: .34 },
  { ...la(401, 250), s: 1.084, forme: 16, face: 1, geste: 'leve_tete', apres: .62 },
  { ...la(416, 191), s: .736, forme: 12, face: -1, geste: 'cache_yeux', apres: .55, bond: 4 },
  { ...la(425, 273), s: 1.219, forme: 15, face: 1, geste: 'leve_tete', apres: .7 },
  { ...la(55, 265), s: 1.173, forme: 13, face: -1, geste: 'visiere', apres: .66 },
  { ...la(29, 232), s: .979, forme: 10, face: 1, geste: 'leve_tete', apres: .8 },
];

/** Images par seconde d'un corps ; ce que dure le bond, s */
const CADENCE = 14, BOND = .3;
/** Le fil de feu que la lampe met au bord de chacun, comme sur ceux qui sont peints (tools/rooms/plaine.ts, `lisere`), et le vide autour rogné. */
function image(d: Decoupe): Frame {
  const { surface: s, ax } = corps(d), w = s.albedo.w, h = s.albedo.h, plein = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && s.albedo.data[(j * w + i) * 4 + 3]! > 0; let g = w, r = 0, t = h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (plein(i, j)) { g = Math.min(g, i); r = Math.max(r, i + 1); t = Math.min(t, j); }
  const W = Math.max(1, r - g), H = Math.max(1, h - t), coupe = (c: 'albedo' | 'geo' | 'mat') => { const data = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) data.set(s[c].data.subarray(((j + t) * w + g) * 4, ((j + t) * w + g + W) * 4), j * W * 4); return { w: W, h: H, data }; }, o = { albedo: coupe('albedo'), geo: coupe('geo'), mat: coupe('mat') };
  for (let j = 0; j < H - 3; j++) for (let i = 0; i < W; i++) {
    const X = i + g, Y = j + t; if (!plein(X, Y)) continue; const haut = !plein(X, Y - 1); if (!haut && plein(X - 1, Y) && plein(X + 1, Y)) continue;
    const k = (j * W + i) * 4; o.albedo.data.set(haut ? [255, 190, 96] : [224, 118, 52], k); o.mat.data[k] = 150 * (haut ? 1 : .62 * (1 - .35 * j / H));
  }
  return { surface: o, ax: ax - g, ay: H };
}

export class Vivant {
  readonly sprite: DrawSprite; private readonly p: Puppet; private t = -1; private du = 0;
  constructor(private readonly def: VivantDef) {
    this.p = naitre('voisin', def.forme, 1.25 * def.s, 'ecoute', 0, { facing: def.face }); this.sprite = { frame: image(this.vu(false)), x: def.x, y: def.y, /* éclairé comme ceux qui sont peints : l'ombre de son propre relief ne le noircit pas */ mur: true }; this.du = -(def.apres % (1 / CADENCE)); // jamais deux corps redessinés à la même image
  }
  private vu(pose: boolean) {
    const d = enMarche(saisir(this.p, 0), { talon: this.def.face, pose }), { noir, w } = d, vu = new Uint8Array(noir.length); // une mèche coupée de sa tête ferait une miette en l'air
    for (let i = 0; i < noir.length; i++) {
      if (!noir[i] || vu[i]) continue; const l = [i]; vu[i] = 1;
      for (let n = 0; n < l.length; n++) for (const o of [-w - 1, -w, 1 - w, -1, 1, w - 1, w, w + 1]) { const j = l[n]! + o; if (noir[j] && !vu[j]) { vu[j] = 1; l.push(j); } }
      if (l.length < 6) for (const j of l) noir[j] = 0;
    }
    return d;
  }
  /** `depuis` : s depuis que la lumière bouge ; `x` : où elle est, au-dessus de l'horizon. */
  update(dt: number, depuis: number, x: number) {
    const { def, p, sprite } = this, avant = this.t; this.t = depuis - def.apres; if (this.t < 0) return;
    if (avant < 0) setAnim(p, def.geste); if (def.geste !== 'cache_yeux') lookAt(p, { x: p.x + (x - def.x) * .8, z: 74 * def.s }); updatePuppet(p, dt);
    if (def.bond) { const k = Math.max(0, Math.min(1, (this.t - .14) / BOND)); sprite.y = def.y + def.bond * k; sprite.z = 3.4 * Math.sin(Math.PI * k); }
    if ((this.du += dt) < 1 / CADENCE) return; this.du %= 1 / CADENCE; sprite.frame = image(this.vu(this.t > .1));
  }
}
