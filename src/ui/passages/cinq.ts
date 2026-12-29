/** IV -> V. De dessous la scène jusque sous les toits, par l'échelle. Sa lampe passe d'un étage à l'autre : partout, les affaires de quelqu'un. Et sur les murs, leurs ombres se lèvent quand il passe. */
import type { CharSet } from '../../art/chars';
import { bayer, Buf, clamp, fbm, hash, mix, noise, rng, smooth } from '../gfx';
import { corps, halo, image, type Jour } from './corps';
import { FONTE, fonte, FORMES, GRAIN, grains, noir, poudre, SOIR, teinte, tourner, vignette, voltige, type Grain, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const W = 480, HT = 650, X = 112, V = 45;
/** chaque étage, du bas vers le haut : le mur, le plancher, la tranche coupée. `trappe` : par où passe l'échelle. */
interface Etage { mur: number; sol: number; bas: number; coupe: number; trappe: number }
const ET: readonly Etage[] = [{ mur: 514, sol: 592, bas: 650, coupe: 650, trappe: 700 }, { mur: 392, sol: 470, bas: 500, coupe: 514, trappe: 485 }, { mur: 270, sol: 348, bas: 378, coupe: 392, trappe: 363 }, { mur: 0, sol: 206, bas: 256, coupe: 270, trappe: 230 }];
/** les rangs du grenier s'éloignent vers ce point */
const FX = 262, FY = 98, RANGS = 11, rang = (r: number) => 1 / (1 + .27 * r);
const DEPART = 604, ARRIVEE = 231, T0 = (DEPART - ARRIVEE) / V, T = { debout: T0 + .35, leve: T0 + 1.15 };
/** La réponse des petites lampes : elle part de lui quand la sienne est en haut, et gagne le fond rang par rang. `PAS` : la distance d'un rang au suivant. */
const VAGUE = T.leve + .7, COURSE = 2.6, PAS = 56.7, repond = (z: number, dx: number) => VAGUE + COURSE * (z / PAS + Math.abs(dx) * .0042) / RANGS;
interface Verre { x: number; y: number; z: number; g: number; s: number }
export class Cinq implements Passage {
  readonly dur = 15.6; readonly notes: Note[] = []; doux = false; private t = 0; private vie = 0; private cy = HT - 270; private z = DEPART; private readonly R = rng(15); private readonly poussiere: Grain[] = []; private prise = 0;
  /** ce dont chaque point est fait : combien il renvoie de lumière ; mur 0, objet 1, objet d'un rang du fond 2, bois devant l'échelle 3 ; sa distance derrière l'échelle ; ses bords */
  private readonly A = new Float32Array(W * HT); private readonly q = new Uint8Array(W * HT); private readonly loin = new Uint16Array(W * HT); private readonly B = new Uint8Array(W * HT);
  private readonly onde = new Float32Array(1024); private readonly verres: Verre[] = []; private readonly nom = new Nom('V', 'VESTIGES', false, 12);
  constructor(private readonly set: CharSet) { this.murs(); this.theatre(); this.vestiaire(); this.meubles(); this.grenier(); this.echelle(); for (let y = 1; y < HT; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = this.q[i]!; if (a) this.B[i] = (this.q[i - W]! !== a ? 1 : 0) | (this.q[i - 1]! !== a ? 2 : 0) | (this.q[i + 1]! !== a ? 4 : 0) | (y < HT - 1 && this.q[i + W]! !== a ? 8 : 0); } }

  // ───── ce qu'il y a à chaque étage ─────
  private pix(x: number, y: number, a: number, q = 1, z = 26) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= HT) return; const i = y * W + x; this.A[i] = a; this.q[i] = q; this.loin[i] = z; }
  private rect(x: number, y: number, w: number, h: number, a: number, q = 1, z = 26) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.pix(x + i, y + j, a + (noise((x + i) * .4, (y + j) * .11, 3) - .5) * .12, q, z); }
  private murs() {
    for (let y = 0; y < HT; y++) for (let x = 0; x < W; x++) {
      const n = ET.findIndex(e => y >= e.mur && y < e.coupe), e = ET[n]!, i = y * W + x; let a: number, z = 38; const tache = fbm(x * .03, y * .04 + n * 9, 5, 3);
      if (y >= e.bas) { a = y === e.bas ? .7 : y > e.coupe - 3 ? .12 : .34 + (noise(x * .02, y * .5, 7) - .5) * .3; if (y > e.bas + 3 && y < e.coupe - 3 && x % 46 < 14) a = x % 46 < 1 || x % 46 > 12 ? .16 : .5 + .14 * Math.sin(Math.hypot(x % 46 - 6, (y - e.bas - 7) * 1.2) * 1.6); this.q[i] = 3; z = 8; }
      else if (y >= e.sol) { const d = y - e.sol, H = e.bas - e.sol, r = Math.floor(d / H * 5 * (1 - .25 * d / H) * (H > 40 ? 1.5 : 1)), c = Math.floor((x + r * 61 % 97) / 97); a = .56 + (hash(c, r, n) - .5) * .16 + (noise(x * .04, d * 1.1, n) - .5) * .2; if (Math.floor((d + 1) / H * 5 * (1 - .25 * (d + 1) / H) * (H > 40 ? 1.5 : 1)) !== r) a -= .22; if ((x + r * 61 % 97) % 97 === 0) a -= .24; z = Math.round(26 - 26 * d / H); }
      else if (n === 0) { const r = Math.floor(y / 9), Q = x + (r % 2) * 9; a = .56 + (hash(Math.floor(Q / 18), r, 4) - .5) * .22 - (Q % 18 < 1 || y % 9 < 1 ? .22 : 0) + (tache - .5) * .3; }
      else if (n === 1) { a = .56 + (hash(Math.floor(x / 15), 1, 5) - .5) * .12 - (x % 15 < 1 ? .2 : x % 15 === 1 ? -.06 : 0) + (noise(x * .3, y * .03, 6) - .5) * .16; }
      else if (n === 2) { a = .66 + (tache - .5) * .24 + (Math.floor(x / 12) % 2 ? .03 : -.03); if (tache > .6) a = .42 + (noise(x * .1, y * .7, 9) - .5) * .2; if (y > e.sol - 8) a = .34 + (y === e.sol - 8 ? .3 : 0); }
      else { a = .3 + (tache - .5) * .1; z = 420; }
      this.A[i] = clamp(a, .06, 1); this.loin[i] = z;
    }
  }
  /** Tout en bas : la grande roue, et un costume qui pend, avec ses ailes. */
  private theatre() {
    const s = ET[0]!.sol; this.forme(tourner(FORMES.roue!, .3), 204, s - 21, 1.45); for (const x of [180, 225]) { this.rect(x, s - 46, 4, 54, .5); this.pix(x + 1, s - 47, .5); } this.rect(174, s + 6, 62, 4, .5); for (let y = ET[0]!.mur; y < s - 44; y++) for (const x of [196, 213]) this.pix(x, y, .34 + (y % 4 < 2 ? .14 : 0));
    for (const [x, w, h] of [[286, 40, 50], [434, 34, 44]] as const) { const y = ET[0]!.mur + 14; this.rect(x, y, w, h, .5); for (let j = 3; j < h - 3; j++) for (let i = 3; i < w - 3; i++) this.pix(x + i, y + j, .22 + .16 * noise(i * .2, j * .2, w) + (Math.hypot(i - w * .6, j - h * .35) < 6 ? .3 : 0)); }
    const C = 372, y0 = ET[0]!.mur; for (let y = y0; y < y0 + 16; y++) for (const x of [C - 13, C + 13]) this.pix(x, y, .3); this.rect(C - 15, y0 + 15, 31, 2, .55); this.manteau(C, y0 + 17, 32, 58, 3); for (const c of [-1, 1]) for (let p = 0; p < 6; p++) for (let l = 0; l < 26 - p * 2.4; l++) { const a = .1 + p * .22; for (let e = -1; e < 2; e++) this.pix(C + c * (10 + Math.cos(a) * l), y0 + 26 + Math.sin(a) * l + e + p * 1.5, .86 - .07 * p - (e > 0 ? .3 : 0)); }
  }
  private forme(p: ReturnType<typeof tourner>, x: number, y: number, k = 1, a = .56) { for (let j = 0; j < p.h * k; j++) for (let i = 0; i < p.w * k; i++) { const m = p.m[Math.floor(j / k) * p.w + Math.floor(i / k)]!; if (m) this.pix(x + i - p.ax * k, y + j - p.ay * k, m === 2 ? a * .5 : a); } }
  /** Un vêtement pendu : 0 manteau, 1 robe, 2 veste, 3 tunique. Les manches tombent, l'étoffe fait des plis. */
  private manteau(x: number, y: number, w: number, h: number, g: number) {
    const c = .46 + .34 * hash(x, g, 1); for (let j = 0; j < h; j++) { const u = j / h, ep = Math.min(1, (j / 5) ** .7), taille = g === 1 ? mix(.36, .24, smooth(0, .35, u)) + .28 * smooth(.35, 1, u) : g === 2 ? .37 : .36 + .1 * smooth(.3, 1, u), L = w * taille * ep; for (let i = -Math.ceil(L); i <= L; i++) { const v = L ? i / L : 0, pli = Math.sin(v * 7 + x + u * 1.4) * .5 + Math.sin(v * 15 + x * 2) * .3; if (j > h - 3 && pli < -.35) continue; this.pix(x + i, y + j, c + .15 * pli * smooth(.05, .4, u) - (Math.abs(i) < .6 && g !== 1 && j > 3 ? .16 : 0) - (Math.abs(v) > .86 ? .08 : 0)); } }
    if (g !== 1 || w > 24) for (const s of [-1, 1]) { const l = h * (g === 2 ? .8 : .62), e = Math.max(3, w * .15); for (let j = 0; j < l; j++) { const o = w * .36 + e * .5 + 1.5 * smooth(0, .5, j / l) + 1; for (let i = -e; i <= e; i++) { const X0 = x + s * o + i * .8; this.pix(X0, y + 2 + j + Math.abs(i) * .5, c - .02 + .1 * Math.sin(j * .3 + x) - (s * i < -e * .5 ? .22 : 0) - (j > l - 4 ? .1 : 0)); } } }
  }
  /** Les chapeaux : melon, large, casquette, bonnet, haut, capeline. (x, y) : leur bas. */
  private chapeau(x: number, y: number, g: number, k = 1, q = 1, z = 26) {
    const c = .42 + .34 * hash(x, y, 2), f = (w: number, h: number, dy: number, rond: number, a = 0) => { w *= k; h *= k; for (let j = 0; j < h; j++) { const v = Math.max(0, 1 - j / h), L = w / 2 * (rond ? Math.sqrt(Math.max(0, 1 - (rond * v) ** 2)) : 1); for (let i = -L; i <= L; i++) this.pix(x + i, y - dy * k - h + j + .5, c + a + (i < 0 ? .04 : -.05), q, z); } };
    if (g === 0) { f(11, 7, 2, .96); f(11, 1.6, 2, 0, -.2); f(17, 2, 0, 0, .05); } else if (g === 1) { f(10, 6, 2, .7); f(10, 1.6, 2, 0, -.2); f(23, 2, 0, 0, .05); } else if (g === 2) { f(14, 6, 1, .95); f(8, 2, 0, 0, -.1); } else if (g === 3) { f(11, 10, 0, .98); f(12, 3, 0, 0, .12); f(3, 3, 9, .9, .2); } else if (g === 4) { f(10, 11, 2, 0); f(10, 2, 2, 0, -.2); f(17, 2, 0, 0, .05); } else { f(9, 5, 2, .9); f(26, 2.4, 0, .5, .08); }
  }
  /** Le vestiaire : chacun son crochet, son chapeau au-dessus, ses souliers dessous. Un crochet, plus bas, n'a rien. */
  private vestiaire() {
    const e = ET[1]!, y = e.mur + 27; this.rect(150, y - 3, 316, 4, .62); this.rect(18, y - 3, 66, 4, .62); this.rect(150, y - 1, 316, 1, .3); this.rect(18, y - 1, 66, 1, .3); const G = [[34, 2, 24, 34, 2], [66, 0, 27, 44, 0], [203, 1, 25, 45, 5], [235, 2, 27, 35, 2], [266, 0, 30, 48, 4], [300, 1, 22, 38, 3], [331, 0, 27, 45, 0], [396, 0, 29, 47, 1], [428, 1, 25, 44, 5], [456, 2, 26, 34, 2]] as const;
    for (const [x, g, w, h, c] of G) { this.rect(x - 1, y, 2, 4, .8); this.manteau(x, y + 4, w, h, g); this.chapeau(x, y - 3, c); for (const s of [-1, 1]) { const X0 = x + s * 4; for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) if (j > 2 || (s < 0 ? i > 2 : i < 3) || (j === 2 && i > 0 && i < 5)) this.pix(X0 + i - 3, e.sol + 5 + j, .34 + (j === 4 ? -.14 : j ? 0 : .2)); } }
    for (let j = 0; j < 7; j++) this.pix(170 + (j > 4 ? 1 : 0), y + j, .9); this.pix(172, y + 6, .9); this.pix(173, y + 5, .9); this.marque(168, y - 4);
    this.rect(362, e.mur + 50, 3, 4, .85); this.pix(363, e.mur + 54, .85); this.pix(364, e.mur + 54, .85);
  }
  /** Une patère vide, et au-dessus, le bois resté clair : un grand chapeau à plume a pendu là. Sa lampe passe, les autres ombres se lèvent ; ici, rien ne se lève. */
  private marque(cx: number, bas: number) {
    const plume = (x: number, z: number) => { for (let i = 0; i <= 24; i++) { const t = i / 24, a = 2.5 - 3.5 * t; if (Math.hypot(x - 9.5 - 8.4 * Math.cos(a), z - 8 - 8.4 * Math.sin(a)) < .7 + 2.4 * Math.sin(Math.PI * Math.min(1, .1 + .86 * t))) return true; } return false; };
    const forme = (x: number, z: number) => x > -14 && x < 12.5 && Math.abs(z + .4 - .011 * x * x) < 1.7 - Math.abs(x) * .055 || z > .9 && z < 9.6 - .05 * (x + 1.5) ** 2 && x > -7.4 + z * .16 && x < 4.6 - z * .12 || plume(x, z);
    for (let z = -4; z < 20; z++) for (let x = -17; x < 24; x++) { const i = (bas - z) * W + cx + x; if (forme(x, z)) this.A[i] = .92; else if (forme(x + 1, z) || forme(x - 1, z) || forme(x, z + 1) || forme(x, z - 1)) this.A[i] = this.A[i]! * .5; }
  }
  /** Les meubles sous leurs draps ; des cadres retournés contre le mur. */
  private meubles() {
    // un drap : il tient à quelques pointes, pend entre elles, tombe droit sur les bords, et ses plis descendent de chaque pointe
    const e = ET[2]!, s = e.sol + 9, drap = (x: number, w: number, P: readonly Pt[], creux = 3, c = .8) => {
      const haut = (u: number) => { let n = 0; while (n < P.length - 2 && u > P[n + 1]![0]) n++; const [a, h] = P[n]!, [b, k] = P[n + 1]!, q = clamp((u - a) / (b - a)), bord = Math.min(u, 1 - u) * w; return mix(h, k, q) - creux * 4 * q * (1 - q) * (b - a) * 1.6 - (bord < 5 ? 5 - Math.sqrt(Math.max(0, 25 - (5 - bord) ** 2)) : 0); }, H = Math.max(...P.map(q => q[1]));
      for (const u of [.1, .9]) for (let j = -3; j < 3; j++) for (let i = 0; i < 3; i++) this.pix(x + u * w + i - 1, s + j, .3);
      for (let y = s - H; y < s; y++) { const v = (y - s + H) / H, l = w * (1 + .1 * v * v); for (let i = 0; i < l; i++) { const u = i / (l - 1); if (y < s - haut(u)) continue; let pic = P[0]!; for (const q of P) if (Math.abs(q[0] - u) < Math.abs(pic[0] - u)) pic = q; const d = (u - pic[0]) * w, g = clamp((y - s + pic[1]) / pic[1]), pli = Math.sin(d / (.55 + g * 1.5) + pic[0] * 9) * .6 + Math.sin(d * .34 + x) * .4; if (y > s - 3 && pli * 2.4 < y - s + 1) continue; this.pix(x + i - (l - w) / 2, y, c + .17 * pli * smooth(.04, .4, g) - .2 * smooth(.55, 1, g) + (y - s + haut(u) < 1.2 ? .1 : 0) - (u > .8 ? .1 * (u - .8) * 5 : 0)); } }
    };
    for (const [x, w, h, a] of [[306, 44, 34, .12], [326, 34, 44, -.1]] as const) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const b = i < 3 || j < 3 || i > w - 4 || j > h - 4 || Math.abs(i / w - j / h) < .03; this.pix(x + i + (h - j) * a, e.sol - h + j + 3, b ? .56 : .3 + (noise(i * .3, j * .06, x) - .5) * .1); }
    drap(162, 46, [[.06, 62], [.5, 66], [.94, 62]], 2); drap(220, 42, [[.05, 37], [.3, 43], [.52, 40], [.66, 24], [.95, 23]], 2); drap(272, 26, [[.08, 47], [.5, 58], [.92, 47]], 4); drap(372, 70, [[.03, 21], [.12, 26], [.5, 31], [.88, 26], [.97, 21]], 3); drap(448, 30, [[.05, 21], [.5, 22], [.68, 46], [.94, 44]], 2); drap(20, 54, [[.04, 25], [.42, 27], [.5, 41], [.58, 27], [.96, 25]], 5);
  }
  /** Le grenier : des rangs, jusqu'au bout. Sur chaque banc un ballot, son chapeau, et devant, une petite lampe. */
  private grenier() {
    for (let y = 0; y < 206; y++) for (let x = 0; x < W; x++) { const a = Math.atan2(y - FY + 6, x - FX), d = Math.hypot(x - FX, (y - FY) * 1.4), i = y * W + x; if (y < FY + 26) { let v = .3 + (noise(a * 30, 3, 5) - .5) * .12 + (noise(d * .09, a * 3, 8) - .5) * .1; const ch = 60 / (1 + d * .02); if (((Math.log(1 + d) * 9) % 5 + 5) % 5 < .5) v += .16; if (Math.abs(((a * 8) % 1 + 1) % 1 - .5) < .05) v += .1; this.A[i] = clamp(v - ch * .001, .05, 1); this.loin[i] = clamp(Math.round(420 - d * 1.5), 70, 420); } else { const s = (y - FY) / (206 - FY); this.A[i] = .5 + (noise((x - FX) / s * .03, 1 / s * 14, 6) - .5) * .3; this.loin[i] = Math.min(600, Math.round((1 / s - 1) * 210)); } }
    for (let r = RANGS - 1; r >= 0; r--) {
      const s = rang(r), y = FY + (206 - FY) * s, z = Math.round((1 / s - 1) * 210) + 14, q = r ? 2 : 1; for (let P = -7; P < 9; P++) { const x = FX + (P * 132 - 30) * s; for (let j = 0; j < 150 * s + 8; j++) for (let i = 0; i < Math.max(1, 6 * s); i++) this.pix(x + i, y - 5 * s - j, .4 - (i > 3 * s ? .14 : 0), q, z + 8); }
      for (let x = 0; x < W; x++) for (let j = 0; j < Math.max(1, 6 * s); j++) this.pix(x, y - 5 * s + j, j < 1.5 ? .66 : .3, q, z);
      for (let n = -32; n < 34; n++) { const x = FX + (n * 44 + (r % 2) * 14 - 8) * s; if (x < -20 || x > W + 20) continue; if (!r && Math.abs(x - X) < 30) continue; const g = Math.floor(hash(n, r, 3) * 6), l = 11 + 3 * hash(n, r, 4), h = 8 + 4 * hash(n, r, 5), c = .4 + .36 * hash(n, r, 6); for (let j = 0; j < h * s; j++) { const v = 1 - j / (h * s), L = l * s * Math.sqrt(1 - (v * .92) ** 2); for (let i = -L; i <= L; i++) this.pix(x + i, y - 5 * s - h * s + j, c + .12 * Math.sin(i / s * .7 + j / s * .5 + n) - (Math.floor((j / s + i / s * .2) / 4) % 2 ? .1 : 0), q, z); } this.chapeau(x + (hash(n, r, 7) - .5) * 4 * s, y - 5 * s - h * s + 2.4 * s, g, s, q, z); this.fanal(x + 15 * s, y + 1, s, q, z); }
    }
  }
  /** une petite lampe éteinte : son anse, sa cage, son verre */
  private fanal(x: number, y: number, s: number, q: number, z: number) { const w = Math.max(1, Math.round(5 * s)), h = Math.max(2, Math.round(8 * s)); x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.pix(x + i, y - h + j, j === 0 || j === h - 1 ? .6 : i === 0 || i === w - 1 ? .5 : .14, q, z); if (s > .6) { this.pix(x + (w >> 1), y - h - 2, .6, q, z); this.pix(x + (w >> 1) - 1, y - h - 1, .6, q, z); this.pix(x + (w >> 1) + 1, y - h - 1, .6, q, z); } this.verres.push({ x: x + (w > 2 ? 1 : 0), y: y - Math.max(1, Math.round(h * .5)), z, g: hash(x, y, 5), s }); }
  private echelle() {
    for (const [n, e] of ET.entries()) if (n) { const y = e.trappe; for (let j = -8; j <= 4; j++) for (let x = X - 15; x <= X + 15; x++) { const b = j === -8 || Math.abs(x - X) === 15; this.pix(x, y + j, b ? .5 : .05, 0, 20); } for (let x = X - 15; x <= X + 15; x++) this.pix(x, y + 5, .8, 3, 6); }
    // la rampe : derrière lui, devant les murs ; cachée par les planchers qu'elle traverse
    for (let y = 200; y < 626; y++) { if (this.cache(y)) continue; for (const c of [-9, 7]) { this.pix(X + c, y, .72, 1, 6); this.pix(X + c + 1, y, .56, 1, 6); } if ((y - ARRIVEE + 600) % 6 === 0) for (let i = -7; i < 7; i++) this.pix(X + i, y, .74, 1, 6); }
  }
  /** cette ligne de l'échelle est-elle derrière un plancher ? */
  private cache(y: number) { for (const e of ET) if (y > e.trappe + 4 && y < e.coupe) return true; return false; }

  // ───── le jeu ─────
  private note(nom: string, gain = .5, rate = 1, x = X) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  private get geste(): readonly [string, number] { const t = this.t; return t < T0 ? ['climb_l_n', 0] : t < T.debout ? ['enjambe_l_n', t - T0] : t < T.leve ? ['idle_l_n', t - T.debout] : t < T.leve + .5 ? ['raise_l_n', t - T.leve] : ['raised_l_n', this.vie - T.leve - .5]; }
  private get corpsVu() { const [a, q] = this.geste, c = this.set[a]!; if (a !== 'climb_l_n') return image(c, q); const p = (DEPART - this.z) / (c.stride ?? 12); return c.frames[Math.floor((((p % 1) + 1) % 1) * c.frames.length)]; }
  get coeur(): Pt { return [X, Math.round(this.z - this.cy) - 24]; }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), passe = (a: number) => t >= a && t0 < a;
    if (t < T0) { this.z = Math.max(ARRIVEE, DEPART - V * t); const p = Math.floor((DEPART - this.z) / 6); if (p > this.prise) { this.prise = p; if (p % 2 === 0) { this.note('grip', .3, .92 + this.R() * .12); if (this.R() < .7) poudre(this.poussiere, X + (this.R() < .5 ? -8 : 8), this.z - 30, 5, 1, this.R, .25); } } } else this.z = mix(ARRIVEE, 219, smooth(T0, T.debout, t));
    if (passe(T.debout)) this.note('step_wood', .4, .9); if (passe(T.leve)) this.note('lantern_raise', .45); for (const [r, g, x] of [[0, .3, 130], [4, .19, 220], [8, .11, 262]] as const) if (passe(repond(r * PAS, 0))) this.note('lamp_tick', g, 1.1, x);
    const but = clamp(this.z - mix(172, 219, smooth(330, 240, this.z)), 0, HT - 270); this.cy += (but - this.cy) * Math.min(1, dt * 4);
  }
  private readonly vers = new Int16Array(W);
  draw(b: Buf) {
    const t = this.t, cy = Math.round(this.cy), { A, q, loin, B } = this, f = this.corpsVu, z = Math.round(this.z), vie = this.vie, vac = 1 + .035 * Math.sin(vie * 9) + .025 * Math.sin(vie * 23), fl = f?.flame ? { x: X + f.flame.x, y: z + f.flame.y - f.flame.z } : { x: X, y: z - 16 };
    // sa lampe éclaire l'étage où il est ; dans les autres, elle n'entre que par la trappe
    const haut = smooth(T.leve + .1, T.leve + 2.4, t), P = 1 / mix(104, 235, haut), N = SOIR.length - 1, K = .8;
    // la vague passe sur les bancs, les ballots, la charpente ; derrière elle il reste un peu de sa clarté
    const onde = this.onde, vague = t > VAGUE; if (vague) for (let z = 0; z < onde.length; z++) { const a = vie - repond(z, 0); onde[z] = a < -.12 ? 0 : (a < 0 ? 1 + a / .12 : .2 + .8 * Math.exp(-a * 4.2)) * .42; }
    // vu de la flamme, ce qui cache chaque colonne est à cette place-ci
    const R = SOIR, px = b.px, SX = this.vers; for (let x = 0; x < W; x++) SX[x] = Math.round(fl.x + (x - fl.x) * K);
    for (let y = 0; y < 270; y++) {
      const Y = y + cy, r = Y * W, dy = Y - fl.y, n = ET.findIndex(e => Y >= e.mur && Y < e.coupe), e = ET[n]!; let ouvre = 999, force = 1.3 * vac;
      if (Y >= e.bas) force *= fl.y < e.trappe && fl.y >= e.mur ? 1 : 0; else if (fl.y > e.trappe) { ouvre = Y < e.trappe && fl.y < ET[n - 1]!.sol ? 13 * -dy / (fl.y - e.trappe) : 0; force *= smooth(120, 30, fl.y - e.trappe); } else if (fl.y < e.mur) { ouvre = fl.y > ET[n + 1]!.trappe - 34 ? 13 * dy / (e.mur - fl.y) : 0; force *= smooth(60, 20, e.mur - fl.y); }
      if (Y >= e.sol && Y < e.bas) force *= smooth(-2, 16, e.trappe - fl.y); // une flamme au ras du plancher ne l'éclaire pas encore
      const y2 = Math.round(fl.y + dy * K), ombre = Y < e.sol && n < 3 && y2 >= e.mur, clair = force > .01 && ouvre > 1, passe = vague && n === 3 && Y < e.bas, o = y * W, G = (Y & 7) << 3, dy2 = dy * dy, h = y2 * W;
      for (let x = 0; x < W; x++) {
        const i = r + x, a = A[i]!; let k = .03 + .15 * a; if (clair) { const dx = x - fl.x, bord = ouvre - (dx < 0 ? -dx : dx); if (bord > -2) {
          const zz = loin[i]!, d = Math.sqrt(dx * dx + dy2 + zz * zz) * P; if (d < 8) {
            const m = q[i]!; let l = force * FONTE[(d * 128 + .5) | 0]!; if (bord < 2) l *= (bord + 2) / 4;
            if (!m) { if (ombre && (dx > 18 || dx < -18) && q[h + SX[x]!] === 1) l *= .12; } else { const c = B[i]!; if (c && ((c & 2 && dx > 0) || (c & 4 && dx < 0) || (c & 1 && dy > 0) || (c & 8 && dy < 0))) l *= 1.5; else if (m === 3) l *= .6; } k += l * a;
          }
        } }
        if (passe) k += onde[Math.min(1023, loin[i]! + (Math.abs(x - fl.x) * .238 | 0))]! * (.1 + a);
        const v = k * N + GRAIN[G | (x & 7)]! | 0; px[o + x] = R[v < 0 ? 0 : v > N ? N : v]!;
      }
    }
    // chaque verre éteint rend un point de sa flamme
    const en = ET[3]!, seuil = smooth(en.trappe + 4, en.trappe - 8, fl.y) * vac; if (seuil > 0) for (const v of this.verres) {
      const a = vie - repond(v.z, v.x - fl.x), y = v.y - cy; if (a < 0) { const l = seuil * fonte(Math.hypot(v.x - fl.x, v.y - fl.y, v.z) * P); if (l > .3) b.set(v.x, y, SOIR[Math.round((.3 + l * .4) * N)]!); continue; }
      const vif = Math.exp(-a * 2.4), q = Math.min(1, .74 + .1 * v.g + .4 * vif + .05 * Math.sin(vie * (2 + 3 * v.g) + v.g * 40)), c = SOIR[Math.round(q * N)]!, r = v.s > .55 ? 2 : 1; if (vif > .12 || v.s > .5) halo(b, v.x, y, (4 + 12 * v.s) * (.7 + .5 * vif), .26 + .46 * vif); b.set(v.x, y, c); if (r > 1) { b.set(v.x, y + 1, c); b.set(v.x + 1, y, c); b.set(v.x + 1, y + 1, SOIR[Math.round(q * .8 * N)]!); }
      if (vif > .35) for (let i = 1; i <= r + 1; i++) { const d = SOIR[Math.round(N * (1 - .16 * i))]!; b.set(v.x - i, y, d); b.set(v.x + r - 1 + i, y, d); b.set(v.x, y - i, d); b.set(v.x, y + r - 1 + i, d); }
    }
    // dans la charpente, quelqu'un regarde
    { const k = smooth(T.leve + 2.3, T.leve + 2.4, t) * (1 - smooth(T.leve + 3, T.leve + 3.1, t)); if (k > .5) for (const x of [402, 405]) b.set(x, 84 - cy, SOIR[N - 2]!); }
    const jour: Jour = { ramp: SOIR, vers: [0, -1], fil: .12, fond: .3, rouge: 1.1, lampe: { x: fl.x, y: fl.y - cy, k: .85 * vac, r: 30 } };
    if (f) { const pieds = z, y0 = pieds - f.ay, plancher = t < T0 + .2 ? ET.find(o => pieds > o.trappe + 4 && y0 < o.coupe) : undefined; if (plancher) this.masque(b, f, X, z, cy, plancher, jour); else corps(b, f, X, z - cy, jour); }
    if (!ET.some(e => fl.y > e.trappe + 4 && fl.y < e.coupe)) { halo(b, fl.x, fl.y - cy, 30 * vac, .3); b.set(fl.x, fl.y - cy, SOIR[N]!); b.set(fl.x, fl.y - cy - 1, SOIR[N]!); }
    voltige(b, vie, 30, fl.x + 20, fl.y - cy, 120, 60, SOIR[17]!, .4, 3); grains(b, this.poussiere, 1 / 60, 0, SOIR, fl.x, fl.y - cy); vignette(b, .75); this.nom.draw(b, 240, 46, smooth(VAGUE + COURSE + .1, VAGUE + COURSE + 1.8, t), { x: fl.x + 40, y: 190 }, vie); noir(b, 1 - smooth(0, .9, t));
  }
  /** Il passe derrière un plancher : ce qui est derrière ne se dessine pas. */
  private readonly garde = new Uint32Array(W * 64);
  private masque(b: Buf, f: NonNullable<ReturnType<typeof image>>, x: number, z: number, cy: number, e: Etage, j: Jour) {
    const y0 = e.trappe + 5 - cy, y1 = e.coupe - cy, a = Math.max(0, y0), c = Math.min(270, y1); if (c > a) this.garde.set(b.px.subarray(a * W, c * W)); corps(b, f, x, z - cy, j); if (c > a) b.px.set(this.garde.subarray(0, (c - a) * W), a * W);
  }
}
