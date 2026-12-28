/** III -> IV, ILLUSION. Il s'éloigne de la maison des cloches et longe un mur de vieilles affiches. Sur l'une d'elles, une salle pleine : on y entre, c'est un souvenir.
 *  Puis, sans que le cadre bouge, le temps passe sur la salle. Les mêmes têtes, les mêmes chapeaux, le même lustre ; et lui, qui arrive. */
import type { CharSet } from '../../art/chars';
import { dos, GENS } from '../../levels/salle.dos';
import { couler, Encre } from '../../puppets/encre';
import { Calque, poser } from '../../puppets/raster';
import { bayer, blendOpaque, Buf, clamp, expand, hash, mix, noise, ramp, rng, smooth, type Color } from '../gfx';
import { halo, Heros, type Jour } from './corps';
import { brume, Ciel, fonte, FONTE, GRAIN, grains, maisons, noir, Plan, poudre, SOIR, teinte, vignette, voltige, type Grain, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const W = 480, H = 270, SOL = 214, V = 72, FW = 580, OUEST = 40;
/** dehors : où il part, où il s'arrête ; l'affiche de la salle (l'image imprimée, sans sa marge) */
const DEPART = 36, ARRET = 296, AF = { x: 286, y: 118, w: 72, h: 40 }, CAM = AF.x + AF.w / 2 - 240;
const T = { arret: (ARRET - DEPART) / V, leve: 3.85, zoom: 4.5, la: 5.7, meurt: 8.9, boit: 10, passe: 10.7, fini: 12.5, entre: 12.2, craque: 11.9, halte: 14, nom: 14.4 };
/** dedans : la toile, le lustre, son pas dans l'allée ; les lampes des loges, dans l'ordre où elles meurent */
const TO = { x0: 104, x1: 376, y0: 42, y1: 128 }, LU = { x: 240, y: 23 }, PAS_N = 30, LAMPES: readonly Pt[] = [[453, 98], [27, 40], [27, 98], [453, 40]];
const pack = (r: number, g: number, b: number): Color => (0xff000000 | b << 16 | g << 8 | r) >>> 0;
/** quand meurt la bougie `i` */
const mort = (i: number) => T.meurt + .6 + hash(i, 6) * 1.1;
/** Les couleurs d'un souvenir, comme dans le jeu (src/render/shaders/post.ts) : bleus morts, ors délavés. `c` : la teinte qui en reste. */
const memoire = (c: readonly [number, number, number], part: number) => Uint32Array.from({ length: 48 }, (_, i) => { const l = i / 47, a = smooth(0, .42, l), b = smooth(.36, 1.02, l), g = (k: 0 | 1 | 2) => mix(mix([.075, .105, .165][k]!, [.40, .42, .43][k]!, a), [.99, .92, .74][k]!, b), q = (k: 0 | 1 | 2) => Math.round(255 * clamp(mix(g(k), Math.min(1, c[k] * l * 1.7), part))); return pack(q(0), q(1), q(2)); });
const MEM = [memoire([1, .93, .74], .26), memoire([1, .32, .24], .42), memoire([1, .76, .32], .38), memoire([.48, .62, 1], .34)] as const, FANE = expand(ramp('07060f 150c1b 291626 422236 5e3545 80525a a87c74 d0a890'), 3);
/** toutes les rampes de la salle bout à bout : 48 tons chacune ; 0 à 3 le souvenir, 4 le soir, 5 le velours fané, 6 la toile éclairée du souvenir */
const NT = 48, RAMPES = new Uint32Array(NT * 7), TOILE = memoire([1, .88, .62], .5); for (let r = 0; r < 7; r++) for (let i = 0; i < NT; i++) { const R = r < 4 ? MEM[r]! : r === 4 ? SOIR : r === 5 ? FANE : TOILE; RAMPES[r * NT + i] = R[Math.round(i / (NT - 1) * (R.length - 1))]!; }
const TRAME = Float32Array.from({ length: W * H }, (_, i) => bayer(i % W, i / W | 0) - .5);
/** ce que la lumière touche : 0 mur et bois, 1 velours, 2 or, 3 nuit peinte, 4 la toile */
type Matiere = 0 | 1 | 2 | 3 | 4;
interface Dos { w: number; h: number; ax: number; ay: number; /** ton, ou -1 */ t: Float32Array; bord: Uint8Array }
interface Quelquun { x: number; y: number; r: number; q: number; vues: readonly [Dos, Dos, Dos]; teinte: 0 | 1 | 3; /** 1 : il salue d'une main ; 2 : il bat des mains au-dessus de sa tête */ bras: 0 | 1 | 2; /** bas du corps, en rayons */ bas: number; dossier: boolean; petit?: Dos }
/** ton de l'étoffe, sa rampe, et le liseré que la toile éclaire */
type Point = (x: number, y: number, ton: number, rampe: number, bord: number) => void;
const VUES = new Map<string, Dos>();
const vue = (n: number, r: number, tour: -1 | 0 | 1, bas = 4.6): Dos => { const id = `${n}:${r}:${tour}:${bas}`; let d = VUES.get(id); if (!d) { const f = dos(GENS[n]!, r, tour, bas, n), a = f.surface.albedo; d = { w: a.w, h: a.h, ax: f.ax, ay: f.ay, t: new Float32Array(a.w * a.h).fill(-1), bord: new Uint8Array(a.w * a.h) }; for (let i = 0; i < d.t.length; i++) if (a.data[i * 4 + 3]) { d.t[i] = (a.data[i * 4]! * .34 + a.data[i * 4 + 1]! * .46 + a.data[i * 4 + 2]! * .2) / 255; } const plein = (x: number, y: number) => x >= 0 && y >= 0 && x < a.w && d!.t[y * a.w + x]! >= 0; for (let y = 0, i = 0; y < a.h; y++) for (let x = 0; x < a.w; x++, i++) if (d.t[i]! >= 0) d.bord[i] = !plein(x, y - 1) ? 3 : !plein(x - 1, y) || !plein(x + 1, y) ? 2 : 0; VUES.set(id, d); } return d; };
/** Un os : deux bouts ronds, un corps qui s'affine. */
const os = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): Pt[] => { const a = Math.atan2(y1 - y0, x1 - x0), l: Pt[] = []; for (let i = 0; i <= 5; i++) { const b = a + Math.PI / 2 + i / 5 * Math.PI; l.push([x0 + Math.cos(b) * r0, y0 + Math.sin(b) * r0]); } for (let i = 0; i <= 5; i++) { const b = a - Math.PI / 2 + i / 5 * Math.PI; l.push([x1 + Math.cos(b) * r1, y1 + Math.sin(b) * r1]); } return l; };
const oeuf = (x: number, y: number, rx: number, ry: number): Pt[] => Array.from({ length: 14 }, (_, i) => [x + Math.cos(i / 14 * 6.283) * rx, y + Math.sin(i / 14 * 6.283) * ry] as const);
/** La danseuse, en papier découpé : l'affiche et la toile montrent la même. Origine à ses pieds, `v` le temps de sa danse. */
function danseuse(v: number): Pt[][] {
  const w = v * 4.6, s = Math.sin(w), saut = Math.abs(s) * 5, pen = .13 * Math.cos(v * .9), P = (l: readonly Pt[]): Pt[] => l.map(([x, y]) => [x - y * pen, y - saut]), L = 14 + 4 * Math.abs(Math.sin(w * .5)), va = 3 * Math.sin(w - .9), ourlet = Array.from({ length: 9 }, (_, i): Pt => { const u = i / 4 - 1; return [-u * L + va, -12 - u * u * 3 + 1.5 * Math.sin(i * 2.1 + w)]; });
  const o = [[[-4.2, -28], [-2.8, -33.5], [-4.3, -41], [-5, -45.5], [-1.5, -47.2], [-1.4, -50.5], [1.5, -50.5], [1.5, -47.2], [5, -45.5], [4.3, -41], [2.8, -33.5], [4.2, -28]] as Pt[], oeuf(.5, -54.4, 3.7, 4.5), oeuf(-3.1, -58.6, 2.5, 2.3), [[-3, -34], [3, -34], [7.4 + va * .4, -23], ...ourlet, [-7.4 + va * .4, -23]] as Pt[]];
  for (const q of [-1, 1] as const) {
    const h = Math.max(0, q * s), g: Pt = [q * (3 + 6 * h), -14 - 3 * h], c: Pt = [q * (3 + 2 * h), -3.4 - 8 * h]; o.push(os(q * 2.4, -28, 2.6, ...g, 1.9), os(...g, 1.9, ...c, 1.2), [[c[0] - 1.1, c[1] - 1], [c[0] + 1.3, c[1] - 1], [c[0] + q * 1.8 + .5, c[1] + 3.4], [c[0] + q * 1.6 - .6, c[1] + 3.2]]);
    const e = .5 + .5 * Math.sin(v * 2.3 + (q > 0 ? 1.9 : 0)), k: Pt = [q * mix(11.5, 10, e), mix(-39, -51, e)], m: Pt = [k[0] + q * mix(6.4, -2.6, e), k[1] + mix(-1.5, -11, e)]; o.push(os(q * 4.4, -45, 1.8, ...k, 1.3), os(...k, 1.3, ...m, .9), oeuf(m[0] + q * mix(1.2, -.3, e), m[1] - mix(.2, 1.4, e), 1.2, 1.7));
  }
  return o.map(P);
}
/** l'oiseau qui lui tourne autour, de profil ; `bat` -1..1 : l'aile */
const oiseau = (bat: number, sens: number): Pt[][] => ([[[10, .2], [6.6, -1.6], [2, -2.2], [-4, -1.5], [-11, -2.2], [-9.4, 0], [-11, 2], [-4, 1.4], [2, 1.8], [6.4, 1]], [[4, -1], [-2.4, -.6], [-8, -10 * bat], [-3, -9.4 * bat], [1.4, -6 * bat]], [[5, -1], [0, -.8], [-2.6, -8.6 * bat - 1], [1.6, -7.4 * bat - 1]]] as Pt[][]).map(l => l.map(([x, y]) => [x * sens, y] as const));
/** ceux qui lèvent les bras, trois de chaque côté : côté, rang, place */
const DEBOUT: Record<string, 1 | 2> = { '-1:1:3': 1, '-1:3:2': 2, '-1:4:1': 1, '1:1:2': 2, '1:3:3': 1, '1:4:1': 2 };
const TEINTES = [1, 3, 1, 3, 1, 3, 0, 0, 3, 1, 3, 1] as const;

/** l'instant où l'oiseau passe derrière la danseuse, à son troisième tour */
const RENTRE = Math.PI * 3;

export class Quatre implements Passage {
  readonly dur = 16.2; readonly notes: Note[] = []; private t = 0; private vie = 0; private cam = 0; private readonly R = rng(77);
  private readonly dehors: Heros; private readonly lui: Heros; private readonly nom = new Nom('IV', 'ILLUSION', false, 12);
  // dehors
  private readonly ciel = new Ciel(-30, 176, 46); private readonly loin = maisons(700, 92, 31, [14, 32, 24, 74], { fen: 'points' }); private readonly mur = new Float32Array(FW * H); private readonly cloches = new Plan(106, 270); private readonly dalles = new Float32Array(1500 * (H - SOL));
  // dedans : de quoi c'est fait, ce que ça renvoie ; puis, par pixel, ce que chaque lumière y ajoute : `k` avant (l'air, les loges, le lustre, la toile), `n` maintenant (le jour, sa lampe, la toile qui en reçoit la lueur)
  private readonly m = new Uint8Array(W * H); private readonly a0 = new Float32Array(W * H); private readonly k = [0, 1, 2, 3].map(() => new Float32Array(W * H)); private readonly pr = new Uint8Array(W * H); private readonly n = [0, 1, 2].map(() => new Float32Array(W * H)); private readonly nr = new Uint8Array(W * H).fill(4); private readonly jour = new Float32Array(W * H);
  private readonly gens: Quelquun[] = []; private readonly S = new Buf(W, H); private imprime = false; private readonly poussiere: Grain[] = []; private vuePoussiere = 0; private readonly pellicule = Float32Array.from({ length: 8192 }, (_, i) => hash(i, 3) - .5); private readonly calque = new Calque(); private readonly encres = [new Encre(), new Encre()] as const; private readonly vu = new Uint8ClampedArray(W * H * 4);
  constructor(hero: CharSet) { this.dehors = new Heros(hero, DEPART, SOL + 6); this.lui = new Heros(hero, 240, 262 + 34, 'n'); this.facade(); this.salle(); this.public(); this.fige(); this.cam = -36; }

  // ───── dehors ─────
  /** La maison des cloches, qu'il quitte ; le mur du théâtre, ses affiches, sa porte entrouverte. */
  private facade() {
    const p = this.cloches; for (let y = 0; y < 270; y++) for (let x = 0; x < 96 + (y > 222 ? 8 : 0) + (y < 10 ? 6 : 0); x++) { const r = Math.floor(y / 15), q = x + (r % 2) * 12; p.pix(x, y, (hash(Math.floor(q / 25), r, 3) - .5) * .04 - (q % 25 < 1 || y % 15 < 1 ? .035 : 0)); }
    for (let j = 0; j < 5; j++) for (const cx of [10, 34, 58, 82]) { const y0 = 18 + j * 38; for (let y = 0; y < 30; y++) for (let x = -9; x <= 9; x++) { const d = y < 9 ? Math.hypot(x, y - 9) : Math.abs(x); if (d < 9) p.pix(cx + x, y0 + y, -.1); if (y === 29) p.pix(cx + x, y0 + y, .07); const w = y < 8 ? 0 : y < 12 ? 2.4 + (y - 8) * .9 : 5.4 + (y - 12) * .1 + (y > 21 ? (y - 21) * .7 : 0); if (Math.abs(x) < w && y < 25) p.pix(cx + x, y0 + y, .05 + (x > 1 && x < 4 ? .2 : x > 3 ? .1 : 0) + (y === 24 ? .08 : 0)); if (y >= 25 && y < 27 && Math.abs(x) < 1.5) p.pix(cx + x, y0 + y, .06); if (x === 0 && y < 9) p.pix(cx, y0 + y, .06); } }
    const M = this.mur.fill(-1), X0 = 116, met = (x: number, y: number, t: number) => { x = Math.round(x); y = Math.round(y); if (x >= X0 && x < FW && y >= 0 && y < SOL) M[y * FW + x] = t; };
    for (let y = 0; y < SOL; y++) for (let x = X0; x < FW; x++) { const r = Math.floor(y / 13), q = x + (r % 2) * 11, bas = y > SOL - 26, tache = noise(x * .035, y * .03, 8); let t = bas ? .17 + (hash(Math.floor((x + (y > SOL - 13 ? 0 : 14)) / 28), y > SOL - 13 ? 1 : 0, 5) - .5) * .06 - ((x + (y > SOL - 13 ? 0 : 14)) % 28 < 1 || y === SOL - 13 ? .06 : 0) + (y === SOL - 26 ? .1 : 0) : .2 + (tache - .5) * .1 + (noise(x * .4, y * .4, 2) - .5) * .03; if (!bas && tache < .38) t += (hash(Math.floor(q / 22), r, 6) - .5) * .06 - (q % 22 < 1 || y % 13 < 1 ? .07 : 0) - .03; if (x < X0 + 9) t = .24 + (y % 26 < 1 ? -.08 : 0) + (x === X0 ? .3 : x === X0 + 8 ? -.08 : 0); if (y < 7) t = .27 - y * .012; else if (y < 10) t -= .08; M[y * FW + x] = t; }
    // les affiches, l'une sur l'autre, passées, déchirées
    const papier = (x: number, y: number, w: number, h: number, g: number, motif?: (u: number, v: number) => number) => { for (let j = -1; j < h + 1; j++) for (let i = -1; i < w + 1; i++) { const c = Math.min(i + noise(j * .3, g, 1) * 3, w - 1 - i + noise(j * .3, g, 2) * 3), l = Math.min(j + noise(i * .3, g, 3) * 3, h - 1 - j + noise(i * .3, g, 4) * 3), coin = (w - i) + (h - j) * 1.3 - 9 - 10 * hash(g, 1) + noise(i * .4, j * .4, g) * 6; if (c < 1 || l < 1 || coin < 0) { if (c > -1 && l > -1 && coin > -4) met(x + i, y + j, M[(y + j) * FW + x + i]! - .05); continue; } const use = noise(i * .11, j * .13, g + 7), trou = use > .84; if (trou) continue; let t = .42 + (noise(i * .7, j * .7, g) - .5) * .05 - .1 * smooth(.45, .75, use) - (j % Math.round(h / 3) === 0 ? .04 : 0); const e = motif ? motif((i + .5) / w, (j + .5) / h) : 0; t -= .3 * e * (1 - .55 * smooth(.62, .84, use)); met(x + i, y + j, t); } };
    const motif = (w: number, h: number, formes: readonly (readonly Pt[])[]) => { const q = new Plan(w, h); for (const f of formes) q.poly(f); q.rect(6, h - 6, w - 12, 1); q.rect(10, h - 4, w - 20, 1); return (u: number, v: number) => q.m[Math.max(0, Math.min(h - 1, Math.floor(v * h))) * w + Math.max(0, Math.min(w - 1, Math.floor(u * w)))]!; }, en = (l: readonly (readonly Pt[])[], x: number, y: number, e: number) => l.map(f => f.map(([a, c]) => [x + a * e, y + c * e] as const));
    papier(144, 104, 20, 44, 1); papier(128, 82, 44, 64, 2, motif(44, 64, en(danseuse(.42), 21, 55, .84)));
    papier(180, 112, 40, 46, 3); papier(178, 74, 48, 66, 4, motif(48, 66, [[[9, 42], [39, 42], [34, 50], [14, 50]], [[23, 10], [25, 10], [25, 42], [23, 42]], [[26, 13], [40, 37], [26, 39]], [[22, 16], [22, 39], [10, 36]], [[4, 53], [10, 51.4], [16, 53.4], [22, 51.6], [28, 53.4], [34, 51.4], [44, 53], [44, 55], [4, 55]]]));
    papier(233, 88, 44, 56, 5, motif(44, 56, en([[[-15, 2], [-6, -1.6], [2, -3], [8, -4.6], [11, -4], [14.4, -2.4], [10.6, -1], [6, 3], [-3, 4.6]], [[3, -2], [-4, -2], [-13, -16], [-5, -13.6], [0, -9]], [[6, -3], [2, -3], [1.6, -17], [6, -12]]], 22, 32, 1.2))); papier(240, 152, 28, 24, 6);
    papier(AF.x - 5, AF.y - 5, AF.w + 10, AF.h + 22, 9); for (let i = 8; i < AF.w - 8; i++) if (i % 9 > 1) { met(AF.x + i, AF.y + AF.h + 6, .24); if (i > 18 && i < AF.w - 18) met(AF.x + i, AF.y + AF.h + 10, .28); }
    // la porte : deux marches, un fronton, un battant ouvert sur le noir
    const P0 = 398, P1 = 452; for (let y = 78; y < SOL; y++) for (let x = P0 - 12; x < P1 + 12; x++) { const c = (P0 + P1) / 2, dd = Math.abs(x - c), arc = y < 108 ? Math.hypot(dd, (y - 108) * .92) : dd; if (arc > 38) continue; if (arc > 28) { met(x, y, .3 + (Math.floor(y < 108 ? Math.atan2(y - 108, x - c) * 5 : y / 14) % 2 ? .03 : -.03) + (arc > 37 ? .1 : arc < 29 ? -.12 : 0)); continue; } const u = x - (c - 28); met(x, y, y < 108 ? (Math.abs(((Math.atan2(y - 108, x - c) * 3) % 1 + 1) % 1 - .5) < .08 || arc > 26 ? .24 : .05) : u < 34 ? .2 + (u % 8 < 1 ? -.08 : 0) + (noise(u * .4, y * .06, 4) - .5) * .06 + (Math.abs(y - 132) < 2 || Math.abs(y - 190) < 2 ? .07 : 0) + (u > 32 ? .12 : 0) : .03); }
    for (let x = P0 - 16; x < P1 + 16; x++) for (let y = 66; y < 74; y++) met(x, y, y < 68 ? .42 : .24 - (y - 68) * .02); for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) for (let q = 0; q < 5; q++) if (Math.hypot(j - 2, q - 2) < 2.4) met(P0 - 11 + i * 12 + j, 74 + q, i === 2 || i === 5 ? .1 : .3 - q * .03);
    for (let d = 0; d < H - SOL; d++) { const r = Math.floor(Math.log(1 + d / 13) * 7); for (let i = 0; i < 1500; i++) { const wx = i / 2 - 100, q = wx + (r * 23 % 40), c = Math.floor(q / 40); this.dalles[d * 1500 + i] = .15 + (hash(c, r, 9) - .5) * .05 + (noise(wx * .25, d * .8, 4) - .5) * .05 - (Math.floor(Math.log(1 + (d + 1) / 13) * 7) !== r ? .05 : ((q % 40) + 40) % 40 < 1 ? .06 : 0) - d * .0012; } }
  }
  private readonly soir = new Float64Array(W);
  private laRue(b: Buf, cam: number) {
    const vie = this.vie; this.ciel.draw(b, cam * .02, 0); this.loin.draw(b, cam * .3 + 20, SOL - 92, { R: SOIR, fond: .24, voile: .3, fil: .5, sx: -40, sy: 150, portee: 120, fen: () => ({ k: .9, ouvert: 1 }) });
    const n = SOIR.length - 1, f = this.dehors, fl = f.flamme(cam), vac = 1 + .05 * Math.sin(vie * 9) + .03 * Math.sin(vie * 23), M = this.mur;
    // la flamme, puis le mur : `soir` est le couchant qui file le long de la rue, le même à chaque rangée
    const R = SOIR, px = b.px, soir = this.soir, x0 = Math.max(0, 116 - cam); for (let x = x0; x < W; x++) soir[x] = 1.05 + .5 * fonte((x + cam - 116) / 150);
    for (let y = 0; y < SOL; y++) { const o = y * W, r = y * FW + cam, G = (y & 7) << 3, dy2 = fl ? (y - fl.y) * (y - fl.y) : 0; for (let x = x0; x < W; x++) { const a = M[r + x]!; let k = a * soir[x]! + .02; if (fl) { const dx = x - fl.x, d = Math.sqrt(dx * dx + dy2) / 40; if (d < 8) k += a * 1.15 * vac * FONTE[(d * 128 + .5) | 0]!; } const v = k * n + GRAIN[G | (x + cam & 7)]! | 0; px[o + x] = R[v < 0 ? 0 : v > n ? n : v]!; } }
    for (let y = SOL; y < H; y++) { const d = y - SOL, z = (1 + d / 40) / (1 + 6 / 40), l = .2 * Math.exp(-d / 40), D = this.dalles, r = d * 1500, o = y * W, G = (y & 7) << 3; for (let x = 0; x < W; x++) { const v = (D[r + Math.round(((x - 240) / z + 340 + cam) * 2)]! + l * fonte((x + cam) / 170) - (d < 2 && x + cam > 116 ? .06 : 0)) * n + GRAIN[G | (x + cam & 7)]! | 0; px[o + x] = R[v < 0 ? 0 : v > n ? n : v]!; } }
    // un coin décollé, que le vent soulève
    { const x = 212 - cam, y = 134, w = .5 + .5 * Math.sin(vie * 2.3 + Math.sin(vie * .9) * 2), e = 3 + 8 * w; for (let j = 0; j < 11; j++) for (let i = 0; i < 11 - j; i++) { const X = Math.round(x - i * e / 11), Y = y - j - Math.round(i * .25 * w); if (X >= 0 && X < W) b.px[Y * W + X] = teinte(SOIR, .5 - .02 * i - .1 * w, X, Y); } }
    this.cloches.draw(b, cam + OUEST, 0, { R: SOIR, fond: .15, fil: .45, voile: .1, sx: 100 - cam, sy: 130, portee: 200 });
    const X = Math.round(f.x) - cam, jour: Jour = { ramp: SOIR, vers: [-1, -.5], fil: .46, fond: .24, rouge: 1.08, ...(fl ? { lampe: { ...fl, k: .8 * vac, r: 26 } } : {}) }; for (let i = -11; i < 12; i++) for (let j = 0; j < 5; j++) if (Math.hypot(i / 11, (j - 2) / 2.6) < 1 && bayer(X + i, j) < .7) b.set(X + i, SOL + 4 + j, SOIR[1]!);
    if (fl) halo(b, fl.x, fl.y, 44 * vac, .34); f.draw(b, cam, jour); if (fl) { b.set(fl.x, fl.y, SOIR[n]!); b.set(fl.x, fl.y - 1, SOIR[n]!); }
  }

  // ───── la salle ─────
  private salle() {
    const { m, a0, k, n, nr, pr } = this, met = (i: number, q: Matiere, t: number) => { m[i] = q; a0[i] = t; }, B = brume();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, X = Math.abs(x + .5 - 240), pli = (q: number, s = 0) => Math.sin(x * q + s); met(i, 3, .3 + (B[(y * 3 & 255) << 8 | x * 2 & 255]! - .5) * .1 + (hash(x >> 1, y >> 1, 9) > .995 ? .35 : 0));
      if (X > 186) { // les loges : deux balcons, des arcs noirs, des colonnes
        const u = X - 186, r1 = 62 + u * .2, r2 = 116 + u * .12, pt = u % 27; met(i, 0, .1); if (y < 14) met(i, 3, .26); for (const r of [r1, r2]) { const d = y - r; if (d > -42 && d <= 0 && (pt < 3 || Math.hypot((pt - 15) / 12, Math.min(0, d + 28) / 13) > 1)) met(i, 1, .36 + .06 * Math.sin(u * .9)); if (d > 0 && d < 13) met(i, d < 2.4 || d > 11 ? 2 : 1, d < 2.4 ? .74 : d > 11 ? .55 : .42 + .1 * Math.sin(u * .8)); } if (y > r2 + 13) met(i, 0, .2 + (u % 27 < 1 ? -.08 : 0) + (noise(x * .1, y * .1, 4) - .5) * .06); if (u < 5) met(i, 2, .5 + .16 * Math.sin(u * 1.4)); }
      else if (y < 150 && X > 134) { // les grands rideaux, retenus par une embrasse
        const dedans = 142 + 26 * smooth(30, 96, y) - 12 * smooth(100, 148, y); met(i, 0, .06); if (X >= dedans) { const v = (X - dedans) / (187 - dedans); met(i, 1, .44 + .2 * Math.sin(v * 17 + y * .012) + .08 * Math.sin(v * 31) - .1 * smooth(.2, 0, v)); if (Math.abs(y - 97 - v * 5) < 2.4) met(i, 2, .7); } if (y > 146) met(i, 0, .1); }
      const arc = (X / 150) ** 2 * 20; if (X < 150 && y >= 6 && y < 26 && y > 6 + arc) met(i, y < 8.5 + arc ? 2 : 3, y < 8.5 + arc ? .66 : .3 + .05 * Math.sin(X * .5));
      if (X <= 145 && y >= 26 && y < 34) met(i, 2, .6 + .18 * Math.sin((x + y * 2) * .7) + (y === 26 ? .2 : y > 32 ? -.2 : 0));
      if (X > 136 && X <= 145 && y >= 34 && y < 130) met(i, 2, .58 + .2 * Math.sin((y * .9 + X) * .75) + (X > 144 ? -.2 : 0));
      if (X <= 136 && y >= 34 && y < TO.y1) { const f = 43 + 6 * Math.abs(Math.sin((x - 240) * Math.PI / 34)); if (y < f) met(i, 1, .5 + .16 * pli(.55) + .07 * pli(1.3) - .12 * smooth(38, 34, y)); else if (y < f + 2) met(i, 2, .78); else met(i, 4, .92 + (noise(x * .5, y * .5, 6) - .5) * .05 - .14 * smooth(5, 0, y - f)); }
      if (X <= 150 && y >= TO.y1 && y < 142) met(i, 0, .5 + (noise(x * .03, y * 1.3, 5) - .5) * .16 - ((y - 128) % 5 === 4 ? .12 : 0) - (y === TO.y1 ? .2 : 0));
      if (X <= 188 && y >= 142 && y < 151) met(i, y < 144 ? 2 : 1, y < 144 ? .7 : .24 + .05 * pli(.4)); if (X <= 142 && y >= 137 && y < 143) { const q = ((X + 14) % 28) - 14; if (Math.hypot(q / 5, (y - 142) / 5) < 1) met(i, 2, .5 + (y < 138 ? .3 : 0)); }
      if (y >= 151 && (X <= 188 || y > 142 + (X - 186) * .4 + 8)) { const w = 5 + (y - 150) * .235; if (X < w) met(i, 1, .34 + (noise(x * .4, y * .4, 7) - .5) * .06 + (X > w - 1.6 ? .22 : 0)); else met(i, 0, .22 + (noise(x * .08, y * .5, 8) - .5) * .08); }
      const q = m[i] as Matiere, a = a0[i]!, toile = q === 4; pr[i] = toile ? 6 : q;
      let l = 0; for (const [lx, ly] of LAMPES) l += Math.exp(-Math.hypot(x - lx, y - ly) / 34); const ex = Math.max(0, X - 136), ey = Math.max(0, y - TO.y1, TO.y0 - y), loin = Math.exp(-Math.hypot(ex, ey) / 64), large = Math.exp(-Math.hypot(ex, ey) / 105), lustre = Math.exp(-Math.hypot(x - LU.x, (y - LU.y) * .9) / 190);
      k[0]![i] = toile ? .1 : .27; k[1]![i] = toile ? 0 : .56 * Math.min(1, l); k[2]![i] = (toile ? .2 : .86) * lustre; k[3]![i] = toile ? .9 * (1 - .26 * Math.min(1, Math.hypot((x - 240) / 150, (y - 100) / 70))) : .74 * large;
      // maintenant : la poussière, les accrocs ; un jour gris tombe du plafond crevé, de biais
      const sale = noise(x * .03, y * .035, 21), usure = noise(x * .12, y * .12, 22); let v = a * (.84 - .3 * smooth(.4, .75, sale)); if (q === 2) v *= .78 - .3 * smooth(.5, .7, usure); if (q === 1 && usure > .74) v *= .5; if (toile) { v = .5 - .15 * smooth(.42, .7, sale) - .06 * smooth(.5, .7, usure); const dech = Math.abs(x - 333 - 5 * Math.sin(y * .16)) - 2.6 * smooth(52, 96, y) * smooth(127, 104, y); if (dech < 0) v = .06; else if (dech < 1.2) v += .1; for (const [px, py, r] of [[141, 66, 2.6], [152, 74, 1.4], [288, 112, 2]] as const) if (Math.hypot(x - px, y - py) < r) v = .06; }
      const u = x - (24 + (y + 30) * .78), larg = 26 + y * .14, j = this.jour[i] = .5 * smooth(larg, larg * .3, Math.abs(u)) * (1 - y / 420) * (.84 + .16 * Math.sin(u * .22));
      nr[i] = q === 1 ? 5 : 4; n[0]![i] = v * (.48 + 1.6 * j) + .02; n[1]![i] = v * 1.25; n[2]![i] = toile ? .32 * fonte((((x - 240) / 118) ** 2 + ((y - 92) / 46) ** 2) * .8) : v * .3 * loin; this.ligne[i] = y + 46 * (.65 * B[(y * 2 & 255) << 8 | x * 2 & 255]! + .35 * hash(x, y, 12));
    }
  }
  /** la ligne où le temps doit descendre pour changer ce pixel */
  private readonly ligne = new Float32Array(W * H);
  /** Du fond de la salle : ceux des loges, des rangs de nuques, puis ceux qui sont restés debout. Toujours les mêmes. */
  private public() {
    const ajoute = (x: number, y: number, r: number, n: number, q: number, bas: number, o: Partial<Quelquun> = {}) => { this.gens.push({ x: Math.round(x), y: Math.round(y), r, q, bas, vues: [vue(n, r, 0, bas), vue(n, r, -1, bas), vue(n, r, 1, bas)], teinte: TEINTES[n]!, bras: 0, dossier: false, ...o }); };
    for (const cote of [-1, 1] as const) for (const X of [201, 228]) for (const [e, r] of [62 + (X - 186) * .2, 116 + (X - 186) * .12].entries()) { const h = hash(X, e, cote + 5); ajoute(240 + cote * X - (cote < 0 ? 1 : 0) + (h - .5) * 5, r - 5, 3.4, Math.floor(h * 11.9), h, 1.5); }
    [3.4, 4.3, 5.4, 6.8, 8.4].forEach((r, rang) => { const y = [158, 167, 179, 194, 214][rang]!; for (const cote of [-1, 1] as const) for (let k = 0; k < 14; k++) { const x = 240 + cote * r * (4.5 + (rang % 2) * 1.7 + k * 4.75), q = hash(rang * 31 + k, cote, 5); if (Math.abs(x - 240) > (y < 175 ? 186 : 250)) break; if (q > .95) continue; ajoute(x, y, r, (cote < 0 ? 0 : 6) + (q < .72 ? Math.floor(q / .18) : q < .84 ? 4 : 5), hash(k, rang, cote + 9), 4.6, { bras: DEBOUT[`${cote}:${rang}:${k}`] ?? 0, dossier: true }); } });
    for (const [x, n, p] of [[34, 6, -1], [96, 3, 4], [158, 1, -1], [330, 9, 11], [396, 7, -1], [452, 2, 5]] as const) ajoute(x, p < 0 ? 244 + (n % 3) * 3 : 236, 11, n, hash(x, 4), 6, { ...(p >= 0 ? { petit: vue(p, 9.4, 0, 4.7) } : {}) });
  }
  /** ce qu'il reste de fête dans les corps */
  private get joie() { return 1 - smooth(T.meurt + .4, T.passe, this.t); }
  /** Les gens, du plus loin au plus près ; devant chacun, son dossier. Sans `joie`, plus rien ne bouge. */
  private foule(pixel: Point, joie: number) {
    const { vie } = this;
    for (const p of this.gens) {
      const w = 5.2 + 3.4 * p.q, rit = joie * Math.max(0, Math.sin(vie * (.7 + p.q) + p.q * 40)), saut = Math.round(Math.abs(Math.sin(vie * w + p.q * 9)) * (.35 + rit) * p.r * .22 * joie), Y = p.y - saut, tour = joie > .5 ? Math.sin(vie * .8 + p.q * 50) > .72 ? 1 : Math.sin(vie * .7 + p.q * 80) > .78 ? 2 : 0 : 0, ra = p.teinte;
      if (p.bras) { const k = joie * smooth(-.5, .1, Math.sin(vie * .8 + p.q * 60)); for (const c of [-1, 1] as const) if (p.bras > 1 || c < 0 === p.q < .5) this.bras(pixel, p.x, Y, p.r, c, k, vie * (p.bras > 1 ? 11 : 4.4) + p.q * 40, p.bras > 1, ra); }
      this.nuque(pixel, p.vues[tour], p.x, Y + Math.round(p.r * p.bas), ra);
      if (p.petit) { const X = p.x + Math.round(joie * 1.4 * Math.sin(vie * 3.1 + p.q)), rp = ra === 1 ? 0 : 1; for (const c of [-1, 1] as const) this.bras(pixel, X, Y - 31, 9.4, c, joie * (.75 + .25 * Math.sin(vie * 2.1 + p.q * 9 + c)), vie * 5.2 + p.q * 9 + c, false, rp, 1); this.nuque(pixel, p.petit, X, Y + 13, rp); }
      if (p.dossier) this.siege(pixel, p.x, p.y + p.r * 1.9, p.r);
    }
  }
  private nuque(pixel: Point, d: Dos, x: number, y: number, ra: number) { const X = Math.round(x) - d.ax, Y = y - d.ay; for (let j = 0, o = 0; j < d.h; j++) for (let i = 0; i < d.w; i++, o++) { const t = d.t[o]!; if (t >= 0) pixel(X + i, Y + j, t * 1.75 + .06, ra, d.bord[o]!); } }
  /** un dossier de velours, vu de derrière */
  private siege(pixel: Point, x: number, y: number, r: number) { const w = Math.round(r * 1.95), h = Math.round(r * 2.9); y = Math.round(y); for (let i = -w; i <= w; i++) { const a = Math.abs(i), pli = .32 + .05 * Math.sin(i * 5 / r), filet = a >= w - (r > 6 ? 1 : 0); for (let j = 0; j < h; j++) { if (j < r * .5 && a > w - r * .5 + j) continue; const or = j === 0 || (filet && j < h * .6); pixel(x + i, y + j, or ? .62 : pli - .1 * j / h, or ? 2 : 1, or ? 1 : 0); } } }
  /** Un bras levé : l'épaule, le coude plié au-dehors, la main. `k` 0..1 : il se lève ; `ph` : où il en est de son balancement. */
  private bras(pixel: Point, x: number, y: number, r: number, c: -1 | 1, k: number, ph: number, bat: boolean, ra: number, haut = 0) {
    if (k < .04) return; const s = Math.sin(ph), ex = x + c * r * mix(2, 2.55, k), ey = y + r * mix(3.2, .9 - haut * .3, k), mx = x + c * r * (bat ? mix(1.9, .34 + .5 * Math.abs(s), k) : mix(1.9, 2 + .42 * s, k)), my = y + r * mix(3.6, (bat ? -1.75 : -1.5) - haut * .35 - (bat ? 0 : .12 * Math.abs(s)), k), f = Math.max(.8, r * .3);
    this.membre(pixel, x + c * r * 1.55, y + r * 2.35, ex, ey, f * 1.15, ra, .36); this.membre(pixel, ex, ey, mx, my, f * .9, ra, .4); this.membre(pixel, mx, my, mx + (bat ? 0 : c * r * .12 * s), my - r * .34, Math.max(.9, r * .36), ra, .62);
  }
  private membre(pixel: Point, x0: number, y0: number, x1: number, y1: number, r: number, ra: number, t: number) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, r2 = r * r; for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y++) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x++) { const u = clamp(((x - x0) * dx + (y - y0) * dy) / l), ex = x - x0 - dx * u, ey = y - y0 - dy * u; if (ex * ex + ey * ey <= r2) pixel(x, y, ey < -r * .45 ? t + .14 : t, ra, 0); } }
  /** La salle de maintenant ne bouge plus : on la peint une fois. */
  private fige() {
    const { n, nr, jour, k } = this; this.foule((x, y, ton, rampe, bord) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x, j = jour[i]!; nr[i] = rampe === 1 ? 5 : 4; n[0]![i] = .03 + ton * (.1 + .16 * j) + (bord > 1 ? .07 : bord * .05) + bord * .05 * j; n[1]![i] = ton * .5 + bord * .17; n[2]![i] = ton * .1 + (bord === 3 ? .42 : bord * .1) * k[3]![i]!; }, 0);
  }
  /** Le souvenir : les couleurs passées, la pellicule qui grouille. */
  private jadis(b: Buf) {
    const { t, vie, a0, pr, pellicule: G } = this, [k0, k1, k2, k3] = this.k as [Float32Array, Float32Array, Float32Array, Float32Array], vac = (s: number) => 1 + .05 * Math.sin(vie * 11 + s) + .04 * Math.sin(vie * 23 + s * 3), g1 = (1 - smooth(T.meurt, T.meurt + .9, t)) * vac(1), g2 = (1 - smooth(T.meurt + .6, T.meurt + 1.7, t)) * vac(2), g3 = (1 - smooth(T.meurt + 1.35, T.passe + .4, t)) * vac(3), o0 = Math.floor(vie * 14) * 2711 & 8191, P = b.px, nm = NT - 1;
    const met = (i: number, a: number, rampe: number) => { const v = (a * (k0[i]! + g1 * k1[i]! + g2 * k2[i]! + g3 * k3[i]!) + G[o0 + i * 7 & 8191]! * .055) * nm + TRAME[i]! * 1.4 + .5; P[i] = RAMPES[rampe * NT + (v < 0 ? 0 : v > nm ? nm : v | 0)]!; };
    // toute la salle : le même calcul que `met`, sans l'appel ; une lampe morte ne se compte plus
    const TR = TRAME, RP = RAMPES; for (let i = 0, g = o0; i < W * H; i++, g = g + 7 & 8191) { const v = (a0[i]! * (k0[i]! + g1 * k1[i]! + g2 * k2[i]! + g3 * k3[i]!) + G[g]! * .055) * nm + TR[i]! * 1.4 + .5; P[i] = RP[pr[i]! * NT + (v < 0 ? 0 : v > nm ? nm : v | 0)]!; }
    if (g3 > .02) this.danse(b, Math.min(1, g3 * 1.6)); this.foule((x, y, ton, rampe) => { if (x >= 0 && y >= 0 && x < W && y < H) met(y * W + x, ton, rampe); }, this.joie);
  }
  /** Maintenant : le jour gris, et ce que sa lanterne éclaire. */
  private present(b: Buf) {
    const { t, vie, nr } = this, [n0, n1, n2] = this.n as [Float32Array, Float32Array, Float32Array], fl = t > T.entre ? this.lui.flamme(0) : null, haut = smooth(T.halte + .3, T.halte + 1.5, t), P = 1 / mix(34, 66, haut), F = (.4 + .6 * smooth(T.entre, T.entre + .8, t)) * (1 + .035 * Math.sin(vie * 9) + .025 * Math.sin(vie * 23)), lueur = haut * F, nm = NT - 1;
    const TR = TRAME, RP = RAMPES, px = b.px, fx = fl ? fl.x : 0;
    for (let y = 0, i = 0; y < H; y++) { const dy = fl ? (y - fl.y) * 1.15 : 0, dy2 = dy * dy; for (let x = 0; x < W; x++, i++) { let l = n0[i]! + n2[i]! * lueur; if (fl) { const dx = x - fx, d = Math.sqrt(dx * dx + dy2) * P; if (d < 8) l += n1[i]! * F * FONTE[(d * 128 + .5) | 0]!; } const v = l * nm + TR[i]! * 1.7 + .5; px[i] = RP[nr[i]! * NT + (v < 0 ? 0 : v > nm ? nm : v | 0)]!; } }
  }
  /** 0..1 : ce qui brûle encore, globes et bougies. La salle se tait avec eux, un par un. */
  static feux(t: number) { let n = 0; for (let i = 0; i < 4; i++) if (t < T.meurt + i * .22) n++; for (let i = 0; i < 12; i++) if (t < mort(i)) n++; return n / 16; }
  /** la ligne jusqu'où le temps est descendu */
  private get temps() { return mix(-4, 322, clamp((this.t - T.passe) / (T.fini - T.passe))); }
  private dedans(b: Buf) {
    const { t, ligne } = this, fr = t < T.passe ? -1 : t >= T.fini ? 999 : this.temps; if (fr < 900) this.jadis(b); if (fr >= 900) this.present(b); else if (fr >= 0) { this.present(this.S); const s = this.S.px; for (let i = 0; i < W * H; i++) if (ligne[i]! < fr) b.px[i] = s[i]!; }
    this.lampes(b, fr); this.lustre(b, fr);
    // la poussière tombe avec le temps
    if (fr > -1 && t < T.fini + .5) { const f = mix(-4, 322, (t - T.passe) / (T.fini - T.passe)); for (let i = 0; i < 340; i++) { const h = hash(i, 2, 8), y = f + 14 - h * h * 150, x = hash(i, 1, 8) * W + 5 * Math.sin(this.vie * 2 + i); if (y > 0) b.blend(Math.round(x), Math.round(y), SOIR[SOIR.length - 5]!, .25 + .5 * (1 - h) * hash(i, 3, 8)); } }
  }
  /** Une ombre danse sur la toile, un oiseau lui tourne autour. On ne voit pas qui les montre. */
  private danse(b: Buf, k: number) {
    const v = this.vie, { calque, vu } = this, X = 240 + 44 * Math.sin(v * .9), a = v * 1.5, cache = (x: number, y: number) => this.m[y * W + x] !== 4;
    // chacun son encre : un geste vif traîne un peu. L'oiseau revient derrière elle ; puis la lumière qui la porte faiblit, elle s'affaisse, et la toile la boit
    const pose = (n: 0 | 1, l: Pt[][], x: number, y: number, r = 1) => { if (r <= 0) return; for (const f of l) calque.remplir(f.flatMap(([p, q]) => [x + p, y + q])); const e = this.encres[n]; e.souple.allure = 99; e.passer(calque, v, 0, 0, x, n ? y + 12 : 126.5, 1, !n); if (r < 1) couler(calque, r, true, 0, 0, v, 1); poser(vu, calque.detacher(0, 0, 0), 0, 0, 1, cache); };
    pose(0, danseuse(v), X, 126.5, 1 - (v - T.boit) / .7); if (v < RENTRE) { const q = smooth(RENTRE - .8, RENTRE, v); pose(1, oiseau(Math.sin(v * 15) * (1 - .45 * q), -Math.sin(a) > 0 ? 1 : -1), X + 66 * Math.cos(a), mix(78 + 13 * Math.sin(a * 1.3), 109, q)); } const C = RAMPES[2 * NT + 5]!; for (let y = TO.y0; y < TO.y1; y++) for (let x = Math.max(TO.x0, Math.floor(X - 84)); x < Math.min(TO.x1, X + 84); x++) { const o = (y * W + x) * 4; if (vu[o]) { b.px[y * W + x] = blendOpaque(b.px[y * W + x]!, C, Math.round(vu[o]! * k * .94)); vu[o] = vu[o + 1] = vu[o + 2] = 0; } }
  }
  /** un point de cuivre : dans le souvenir ou maintenant, selon où le temps est descendu */
  private cuivre(b: Buf, x: number, y: number, a: number, fr: number, feu: number) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x, now = this.ligne[i]! < fr; b.px[i] = RAMPES[(now ? 4 : 2) * NT + Math.round(clamp(now ? a * .34 + .03 : a * (.4 + .55 * feu)) * (NT - 1))]!; }
  /** Les globes des loges. Ils meurent l'un après l'autre. */
  private lampes(b: Buf, fr: number) {
    for (const [n, [x, y]] of LAMPES.entries()) { const e = this.t - T.meurt - n * .22, feu = e < 0 ? 1 : e < .3 ? .35 + .65 * Math.abs(Math.cos(e * 24)) * (1 - e / .3) : 0; for (let j = 4; j < 9; j++) this.cuivre(b, x, y + j, .7, fr, feu); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j); if (d < 4.2) this.cuivre(b, x + i, y + j, feu > 0 ? 1.1 : d > 3.2 ? .75 : .3 + (i < 0 && j < 0 ? .25 : 0), fr, feu); } if (feu > 0) halo(b, x, y, 26, .5 * feu, MEM[2][40]!); }
  }
  /** Le lustre : douze bougies sur deux couronnes. Un maillon a cédé : il penche. */
  private lustre(b: Buf, fr: number) {
    const { t, vie } = this, q = t - T.craque, casse = q > 0 ? 1 - Math.exp(-q * 3.2) * Math.cos(q * 6.4) : 0, th = .13 * casse + .012 * Math.sin(vie * .83) * (q > 0 ? 1 : .6), cx = LU.x + 5 * casse, cy = LU.y + 7 * casse, c = Math.cos(th), s = Math.sin(th), at = (u: number, v: number): Pt => [cx + u * c - (v + 40) * s + 40 * s, cy + u * s + (v + 40) * c - 40 * c], g = 1 - smooth(T.meurt + .6, T.meurt + 1.7, t);
    const met = (x: number, y: number, a: number) => this.cuivre(b, x, y, a, fr, g), trait = (p: Pt, r: Pt, a: number) => { const N = Math.ceil(Math.max(Math.abs(p[0] - r[0]), Math.abs(p[1] - r[1]))) || 1; for (let i = 0; i <= N; i++) met(mix(p[0], r[0], i / N), mix(p[1], r[1], i / N), a); };
    for (let y = -2; y < cy - 14; y++) met(mix(LU.x, at(0, -14)[0], (y + 2) / (cy - 12)), y, y % 4 < 2 ? .8 : .4); const cour = (rx: number, ry: number, v: number) => { for (let i = 0; i < 160; i++) { const a = i / 160 * 6.283, p = at(Math.cos(a) * rx, v + Math.sin(a) * ry); met(p[0], p[1], Math.sin(a) > 0 ? 1 : .5); if (Math.sin(a) > 0) { met(p[0], p[1] + 1, .7); if (i % 8 < 2) met(p[0], p[1] + 2, .5); if (i % 16 === 8) for (let j = 3; j < 7; j++) met(p[0], p[1] + j, j === 5 ? 1 : .6); } } }; cour(46, 5, 0); cour(24, 3, -9);
    trait(at(0, -14), at(0, 9), .8); for (const u of [-46, 46]) trait(at(u, 0), at(u * .1, 9), .6); for (const u of [-24, 24]) trait(at(u, -9), at(0, -14), .6); { const p = at(0, 11); for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (Math.hypot(i, j) < 2.4) met(p[0] + i, p[1] + j, .8); }
    for (let i = 0; i < 12; i++) { const bas = i < 8, a = (bas ? i / 8 : (i - 8) / 4) * 6.283 + .4, p = at(Math.cos(a) * (bas ? 46 : 24), (bas ? 0 : -9) + Math.sin(a) * (bas ? 5 : 3)); if (Math.sin(a) > -.2) trait([p[0], p[1] + 2], [p[0], p[1] + 5], .7); for (let j = 1; j < 4; j++) met(p[0], p[1] - j, .75); if (t < mort(i)) { const x = Math.round(p[0]), y = Math.round(p[1] - 5 - .5 * Math.sin(vie * 13 + i * 3)), l = MEM[2][47]!; halo(b, x, y, (bas ? 15 : 11) + Math.sin(vie * 17 + i * 5), .62, MEM[2][44]!); b.set(x, y, l); b.set(x, y - 1, l); if (bas) b.set(x, y - 2, l); b.set(x, y + 1, MEM[2][38]!); } }
  }

  // ───── le jeu ─────
  get coeur(): Pt { return [Math.round(this.lui.x), Math.round(this.lui.y) - 24]; }
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.dehors, l = this.lui, marque = (a: number) => t >= a && t0 < a;
    if (t < T.la) { if (t < T.arret) { if (h.marche(V * dt, 'walk_l_e')) this.note('step_stone', .3, .95, h.x - this.cam); } else if (t < T.arret + .3) { if (h.arrete('arret_l_e', dt)) this.note('step_stone', .16, .9, h.x - this.cam); } else if (t < T.leve) h.tient('idle_l_n', dt); else if (t < T.leve + .46) h.tient('raise_l_n', dt); else h.tient('raised_l_n', dt); this.cam = mix(-36, CAM, smooth(.9, T.arret + .5, t)); }
    if (t > T.entre) { if (t < T.halte) { l.marche(PAS_N * dt, 'walk_l_n'); } else if (t < T.halte + .3) l.tient('idle_l_n', dt); else if (t < T.halte + .76) l.tient('raise_l_n', dt); else l.tient('raised_l_n', dt); }
    if (marque(T.leve)) this.note('lantern_raise', .4, 1, 250); if (marque(T.zoom)) this.note('echo_in', .4); if (marque(T.la + .6)) this.note('child_laugh', .4, 1, 120); if (marque(T.la + 2.1)) this.note('child_laugh', .3, 1.06, 350); if (marque(T.meurt + .7)) this.note('blow_out', .16, .9, 200);
    if (marque(T.craque)) { this.note('beam', .34, .9); poudre(this.poussiere, LU.x + 6, LU.y + 12, 90, 26, this.R, .35); }
  }
  draw(b: Buf) {
    const { t, vie } = this, z = smooth(T.zoom, T.la, t);
    if (z < 1) { const cam = Math.round(this.cam); if (z <= 0 || !this.gele || (z < .35 && this.tour++ % 2)) { this.laRue(b, cam); if (z > 0) { this.agrandi.set(b.px); this.gele = true; } } this.affiche(b, cam, z); vignette(b, .7 * (1 - z)); }
    else {
      this.dedans(b); if (t > T.entre) { const f = this.lui, fl = f.flamme(0), k = 1 + .035 * Math.sin(vie * 9) + .025 * Math.sin(vie * 23); for (let i = -12; i < 13; i++) for (let j = -3; j < 5; j++) if (Math.hypot(i / 12, (j - .5) / 3.4) < 1 && bayer(Math.round(f.x) + i, j + 8) < .75) b.set(f.x + i, Math.round(f.y) + j - 1, SOIR[1]!); if (fl) halo(b, fl.x, fl.y, 34 * k, .4); f.draw(b, 0, { ramp: SOIR, vers: [.5, -1], fil: .26, fond: .34, rouge: 1.15, ...(fl ? { lampe: { ...fl, k: .85 * k, r: 28 } } : {}) }); if (fl) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); } }
      const n = smooth(T.passe, T.fini, t); if (n > 0) voltige(b, vie, Math.round(70 * n), 180, 150, 150, 110, SOIR[17]!, .5, 11); grains(b, this.poussiere, vie - this.vuePoussiere, 0, SOIR, 240, 60); this.vuePoussiere = vie; vignette(b, .5 + .3 * n); this.nom.draw(b, 240, 79, smooth(T.nom, T.nom + 1.6, t), { x: 250, y: 220 }, vie);
    }
    noir(b, 1 - smooth(0, .9, t));
  }
  /** en s'approchant, la rue sort du cadre : on n'en repeint plus qu'une image sur deux, puis plus rien */
  private gele = false; private tour = 0;
  /** L'image imprimée sur l'affiche. En s'approchant, ses points s'affinent, et elle se met à vivre. */
  private readonly loupe = new Uint32Array(W * H); private readonly agrandi = new Uint32Array(W * H);
  private affiche(b: Buf, cam: number, z: number) {
    const e = mix(1, W / AF.w, z * z * (3 - 2 * z)), cx = AF.x + AF.w / 2 - cam, cy = AF.y + AF.h / 2, ox = mix(cx, 240, z), oy = mix(cy, 135, z), q = Math.max(1, Math.round(W / AF.w / e)), w = Math.ceil(W / q), M = this.loupe;
    // les gros points d'imprimerie : la moyenne de q x q pixels. Tant qu'elle n'est qu'imprimée, elle ne change pas
    if (z > 0 || !this.imprime) { this.dedans(this.S); this.imprime = true; const S = this.S.px; for (let j = 0; j * q < H; j++) for (let i = 0; i < w; i++) { let r = 0, g = 0, u = 0, n = 0; for (let y = j * q; y < Math.min(H, j * q + q); y++) for (let x = i * q; x < Math.min(W, i * q + q); x++) { const c = S[y * W + x]!; r += c & 255; g += c >>> 8 & 255; u += c >>> 16 & 255; n++; } const p = .34 * (1 - z); M[j * w + i] = pack(Math.round(mix(r / n, 150, p)), Math.round(mix(g / n, 104, p)), Math.round(mix(u / n, 92, p))); } }
    const D = this.agrandi; if (z > 0) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.floor((x - ox) / e + cx), Y = Math.floor((y - oy) / e + cy); b.px[y * W + x] = X >= 0 && Y >= 0 && X < W && Y < H ? D[Y * W + X]! : SOIR[1]!; } }
    const hw = AF.w / 2 * e, hh = AF.h / 2 * e; for (let y = Math.max(0, Math.ceil(oy - hh)); y < Math.min(H, oy + hh); y++) for (let x = Math.max(0, Math.ceil(ox - hw)); x < Math.min(W, ox + hw); x++) { const U = (x - ox + hw) / (2 * hw), V1 = (y - oy + hh) / (2 * hh), u = Math.floor(U * W / q), v = Math.floor(V1 * H / q); if (z < .5 && noise((x - ox) / e * .13 + 40, (y - oy) / e * .15, 9) > .52 + 1.3 * Math.min(U, 1 - U, V1, 1 - V1) + z) continue; b.px[y * W + x] = M[Math.min(v, Math.ceil(H / q) - 1) * w + Math.min(u, w - 1)]!; }
  }
}
