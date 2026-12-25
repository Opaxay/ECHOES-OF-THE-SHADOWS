/**
 * COMPOSITEUR du rond : une image de 480 × 270 refaite quelques fois par seconde, en couleurs à palette courte, posée devant la caméra comme un seul sprite lumineux.
 * Le mur vient cuit (tools/rooms/rond*.ts) avec sa clarté sous un ciel rond ; ici on lui donne la lumière de l'instant, on ouvre le ciel, on y met ce qui passe.
 * Aucun accès au navigateur : le même code dessine les aperçus dans Node.
 */
import type { DrawSprite, Frame, Pixels, Vec2 } from '../core/types';
import { BORD, CENTRE, PAS, VUES, souffle, type Vue } from './rond.room';
import { CASE, IMAGES, PIED, PLACES, sens } from './rond.gens';

const W = 480, H = 270, N = W * H, TONS = 16, TAU = Math.PI * 2;
const serre = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const doux = (a: number, b: number, v: number) => { const t = serre((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const BAYER = Float32Array.from([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], v => (v + .5) / 16 - .5);
/** La trame, étalée une fois pour toutes sur l'image : elle ne bouge jamais. */
const TRAME = Float32Array.from({ length: N }, (_, i) => BAYER[((i / W | 0) & 3) * 4 + (i % W & 3)]!);
/** Tirage à graine : le même ciel pour tout le monde. */
function des(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ───────────────────────── COULEURS ─────────────────────────
type C3 = [number, number, number];
/** Rampe de 16 tons tirée de quelques couleurs. */
function rampe(s: string): Float32Array {
  const c = s.trim().split(/\s+/).map((h): C3 => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]), o = new Float32Array(TONS * 3);
  for (let i = 0; i < TONS; i++) { const u = i / (TONS - 1) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(u)), f = u - k; for (let b = 0; b < 3; b++) o[i * 3 + b] = c[k]![b]! + (c[k + 1]![b]! - c[k]![b]!) * f; }
  return o;
}
/** Emplacements de la palette. Les cinq premiers suivent MATIERE (rond.room.ts). */
export const R = { pierre: 1, mousse: 2, bois: 3, fer: 4, trou: 5, noir: 6, plein: 7, ciel: 8, ciel2: 9, bronze: 10, blanche: 11, bleue: 12, or: 13, eau: 14, peau: 15, cheveu: 16, clair: 17, cape: 18, bande: 19, cloche: 20, creux: 21, oeil: 22, cil: 23, lisere: 24, buee: 25 } as const;
const NR = 26;
/** Matières de rond.gens.png, dans l'ordre de tools/rooms/rond.gens.ts (Q). */
const MAT = [0, R.peau, R.cheveu, R.clair, R.cape, R.bande, R.cloche, R.creux, R.oeil, R.cil, R.cape];
type Jeu = Partial<Record<keyof typeof R, Float32Array>>;
const commun: Jeu = {
  noir: rampe('07060f 0c0a1a 14102a 241838 3c2444 5e3448 8a4c48 c07848 f0b060'),
  plein: rampe('14102a 35244f 5a3560 8f4a5c c9704f f0a659 ffd488 fff0c0'),
  blanche: rampe('0b0c24 1c2048 38407a 5c68a4 8894c4 b4c0dc dce4ee fffaf0'), bleue: rampe('080c26 12245a 224a8c 3c78b4 68a6d0 a0d0e4 d4f0f4 f8ffff'), or: rampe('0c0a22 2a1c40 5c3450 98583c d08a48 f0b868 ffe09c fff8dc'),
};
/** Le soir éternel. */
const SOIR: Jeu = {
  pierre: rampe('0a0818 120e28 1c1636 281c44 35244f 48305a 5a3560 743e60 8f4a5c ac5c56 c9704f de8a52 f0a659 f8c47c ffe0a0 fff4d0'),
  mousse: rampe('080816 0c1024 121a34 1a2a40 24404a 305444 446844 647e44 8a9248 b4a850 dcc068 f8e098'), bois: rampe('0a0816 140e24 221630 38203a 542c40 743c40 965040 b46c44 d08c50 ecb468 ffdc94'),
  fer: rampe('0a0816 141226 201e34 34303f 4e444a 70604e 988458 c4a868 ecd488 fff4c0'), trou: rampe('060510 0a0818 100c22 18122e 221a3a 302246'), eau: rampe('0c0a1c 1c1636 3a2850 6a3e64 a85a5c e08850 ffb860 ffe098 fff8d8'),
  ciel: rampe('7a2c4c a8404c c8543c e07038 f08c3c fca648 ffbc58 ffd070 ffe08c ffeeb0 fff8d8'), bronze: rampe('08070f 0e0c1a 161424 201e30 2e2a3a 443a40 645240 8c7044 bc9850 e4c46c fff0b0'),
};
/** La nuit, quand l'oeil s'habitue : tout est bleu, sauf ce qui brille. */
const NUIT: Jeu = {
  pierre: rampe('04040c 070818 0b0e24 101632 172042 202c54 2c3c66 3c5078 52688a 6e849c 90a2b0'), mousse: rampe('04040c 060a18 0a1424 0f2032 162e40 20404c 305658 486e66 688a78'),
  bois: rampe('04040c 080818 10101f 1a182c 28223a 3a304a 50425a 6c5a6c 8c7884'), fer: rampe('04040c 080a18 101426 1c2438 2c384e 445468 647884 8c9ea4 bcc8c4'), trou: rampe('030309 05060f 080a18 0c1020'), eau: rampe('04040c 0a1024 14244a 28487a 4c78a4 84acc8 c4dce4 f4ffff'),
  ciel: rampe('04040e 070819 0b0c26 111236 191a48 24235a 34306c 483e7c 604c88 7c5c92 9a709a b88a9e d2a6a4 e6c4ae f4dec0 fff4dc'), ciel2: rampe('04040e 060a1c 08122c 0c1c40 122a54 1c3c68 2a547c 40708e 5e8e9e 84aeb0 accac4 d4e6da'),
  bronze: rampe('030308 06060e 0a0a16 101222 181c30 263044 40505e 687a80 a0b0a8'),
  // les vivants la nuit : tout est du ciel, à peine moins froid là où il y a de la peau
  peau: rampe('05050f 0a0a1a 121128 1d1936 2c2444 3e3050 503e5a 644e64 7a606e 907478 a68a84'), cheveu: rampe('04040d 060714 090a1c 0d0f26 131630 1a1e3a 222846 2c3452 38425e'), clair: rampe('06071a 0c1028 161c3c 242c50 364262 4a5a78 62748e 7e90a4 9cacb8'),
  cape: rampe('04040d 060817 0a0c22 10132e 171b3a 202648 2c3458 3c466c 505c82'), bande: rampe('06071a 0c1028 161c3a 24294a 363c5e 4c5270 646a84 7e8496 989ea8'), cloche: rampe('04060f 07101e 0b1c2c 10293a 173a48 224e58 32666a 4a807c 6c9c90'), creux: rampe('020208 04040e 070a1a 0c1226'),
  oeil: rampe('1c1a38 3a4468 6c86a8 a4c4d8 d8eef4'), cil: rampe('05050f 0a0a1c 121026 1a1732 241e3e 2e2648 382e52'), lisere: rampe('0a1230 14234c 23406e 3a6490 5c8cb0 88b4cc bcdce4'), buee: rampe('0a1230 1a2850 34487a 566e9c 8098bc'),
};
/** Le premier matin : la pierre rosit, le ciel passe du bleu au pêche. */
const MATIN: Jeu = {
  pierre: rampe('0c0a1c 14122a 1e1a3a 2c244a 3c305a 50406a 685276 82667f 9c7c88 b69690 cfb09c e4ccae f4e4c8'), mousse: rampe('0a0c1c 101828 182838 223c44 30524c 466a54 648460 8a9e70 b4b888 dcd4a4'),
  bois: rampe('0c0a1a 181428 281e36 3c2c44 54404f 70565a 8e7066 ae8e76 cfae8a eccfa4'), fer: rampe('0c0a1a 181a2c 283044 404c60 60707c 8898a0 b4c0bc e0e4d4'), trou: rampe('080714 0e0c20 16142e 201c3c 2c264a'), eau: rampe('0c0a1c 1c2040 3c4470 706c94 b08ca0 e8b4a0 ffd8ac fff4d8'),
  ciel: rampe('181c4a 24285c 343670 484684 605694 7c689e 9c7ca2 bc90a0 d8a69a ecbc98 f8d29e ffe4b0 fff2cc'), ciel2: rampe('142850 1e3a64 2c4e78 40668a 5a809a 7a9aa6 9eb4ae c4ccb4 e4e0bc f8f0cc'), bronze: rampe('08070f 0e0c1a 161424 201e30 2e2a3a 443a40 645240 8c7044 bc9850 e4c46c fff0b0'),
  peau: rampe('141028 241c3c 3a2c50 563f60 765468 966c6c b48872 d0a480 e8c298 f8dcb8 fff0d8'), cheveu: rampe('0c0a1c 161228 241c36 382a42 50404e 6e5858 907460 b4946e d8b884'), clair: rampe('1a1a34 2c2c4a 464664 646480 86869a a8a8ac c8c6ba e6decc fff4e0'),
  cape: rampe('0a0a1c 141228 201c38 302a4a 443a5c 5c4e6c 78667a 968088 b89e98'), bande: rampe('161630 2a2844 444058 625c6e 847c84 a89c94 c8b8a4 e6d4b8 fcecd0'), cloche: rampe('0a121e 12242e 1c3a40 2a5450 407060 608c70 8ca878 bcc284 ecdc98'), creux: rampe('05060f 0a0c1a 121628 1e2438'),
  oeil: rampe('2c2440 5c5468 a09890 e8dcc8 fff8e8'), cil: rampe('0c0818 180f24 281a34 3e2a44'), lisere: rampe('24304e 3e4e6a 647084 9a9290 cfb08e f4d49c ffedbe'), buee: rampe('3a3c62 5c5c80 88809a b8a4a8 e4ccb8'),
};

/** L'étalonnage du jeu (src/render/shaders/post.ts, sans halo ni vignette), couleur émissive -> couleur vue. */
function etalonne(a: C3): C3 {
  const s = (x: number, y: number, v: number) => doux(x, y, v), I: C3 = [.051, .043, .118]; let c: C3 = [a[0] * 1.45, a[1] * 1.45, a[2] * 1.45]; const m = Math.max(...c), k = m > .7 ? (.7 + .36 * (1 - Math.exp(-(m - .7) / 1.05))) / m : 1, b = s(.95, 2.3, m) * .55, creme: C3 = [1, .92, .7];
  c = c.map((v, i) => v * k + (creme[i]! - v * k) * b) as C3; const y = .299 * c[0] + .587 * c[1] + .114 * c[2]; c = c.map((v, i) => y + (v - y) * 1.12 + I[i]! * (1 - s(0, .22, y)) * .62) as C3; const g = s(.04, .5, y);
  return [c[0] * (.92 + .11 * g), c[1] * (.9 + .1 * g), c[2] * (1.1 - .15 * g)];
}
/** Ce qu'il faut donner au rendu pour voir cette couleur-là. */
function avant(r: number, g: number, b: number): C3 {
  const but: C3 = [r / 255, g / 255, b / 255], x: C3 = [but[0] / 1.45, but[1] / 1.45, but[2] / 1.45];
  for (let n = 0; n < 18; n++) { const v = etalonne(x); for (let i = 0; i < 3; i++) x[i] = serre(x[i]! + (but[i]! - v[i]!) * .7); }
  return x;
}

/** Couleurs vues des vivants, pour les planches de critique. */
export function palette(matin = 0): Float32Array { const o = new Float32Array(NR * TONS * 3); for (const [n, r] of Object.entries(R) as [keyof typeof R, number][]) { const x = commun[n] ?? (matin ? MATIN : NUIT)[n]; if (x) o.set(x, r * TONS * 3); } return o; }

// ───────────────────────── ÉTAT ─────────────────────────
/** Tout ce que l'image montre à un instant. Le niveau l'écrit, le compositeur le lit. */
export interface Etat {
  vue: Vue['id'];
  /** secondes : souffle, scintillement, gouttes */
  t: number;
  /** éclat du ciel d'or ; il baisse deux fois, il s'éteint */
  jour: number;
  /** la poutre et la roue de l'épisode 1 sont-elles encore là ? */
  treuil: boolean;
  /** l'oiseau en travers du ciel (le corbeau le soir, un tout petit au matin), 0..1 d'un bord à l'autre ; ailleurs, personne */
  corbeau: number;
  /** ceux qui poussent le bronze regardent par-dessus la margelle 0..1 ; le gant de l'un d'eux, levé 0..1 */
  cloches: number; gant: number;
  /** avancée du bronze : 0 hors du rond, 1 fermé */
  bronze: number;
  /** la nuit : 0 rien, 1 l'oeil est habitué */
  nuit: number;
  /** ceux qui se penchent : sont-ils là, à quel point voit-on leurs visages (0 = des ombres), et combien sont repartis 0..1 */
  tetes: boolean; visages: number; partis: number;
  /** le premier matin 0..1 */
  aube: number;
  /** où en est le soleil autour de la margelle (radians), et sa force : sa tache glisse sur la pierre d'en face */
  soleil: { a: number; k: number };
}
export const ETAT = (vue: Vue['id'] = 'bas'): Etat => ({ vue, t: 0, jour: vue === 'bas' ? 1 : 0, treuil: false, corbeau: -1, cloches: 0, gant: 0, bronze: 0, nuit: 0, tetes: false, visages: 0, partis: 0, aube: 0, soleil: { a: 0, k: 0 } });
/** Images cuites, l'une sous l'autre dans chaque planche. */
export interface Planches { bas: Pixels; haut: Pixels; treuil: Pixels; /** le même, d'aussi près que la vue `haut` */ treuilh: Pixels; ciel: Pixels; gens: Pixels }

/** Touffes au bord : angle (degrés), brins, longueur (px). */
const TOUFFES = [[-62, 5, 9], [-118, 3, 6], [151, 6, 11], [178, 2, 6], [71, 3, 6], [5, 4, 8], [232, 4, 8]] as const;
/** Étoile : place autour du pôle, éclat 0..1, couleur, phase. */
interface Etoile { x: number; y: number; m: number; r: number; p: number; v: number }
/** Le pôle : le ciel tourne autour de lui, un peu à côté du centre. */
const POLE: Vec2 = { x: 17, y: -23 };
/** Les six étoiles peintes par une petite main sous un couvercle (tools/rooms/seuil.ts, `coffre`). */
const PEINTES = [[8, 13], [20, 18], [31, 11], [38, 19], [26, 6], [12, 5]] as const;

export class Toile {
  /** couleurs vues, pour les aperçus dans Node (sinon l'image part vers le rendu, qui les étalonne) */
  readonly vu = new Uint8ClampedArray(N * 4).fill(255);
  private readonly idx = new Uint8Array(N); private readonly rmp = new Uint8Array(N); private readonly pal = new Float32Array(NR * TONS * 3); private readonly cuite = new Uint8ClampedArray(NR * TONS * 3); private readonly finale = new Uint8ClampedArray(NR * TONS * 3);
  private readonly alb: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4).fill(255) }; private readonly geo: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) }; private readonly mat: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) };
  /** hauteur dans le puits et angle de chaque pixel, pour l'oeil au repos */
  private readonly vues: Record<Vue['id'], { z: Float32Array; a: Float32Array; h: Float32Array; /** clarté qui descend jusque-là, la nuit et le jour */ s: Float32Array; j: Float32Array }>;
  /** distance du centre au bord de la pierre, par degré, pour l'image 0 du souffle : la margelle est ébréchée */
  private readonly bords: Record<Vue['id'], Float32Array>;
  private readonly etoiles: Etoile[] = []; private cle = '';
  constructor(private readonly p: Planches, private readonly apercu = false) {
    for (let i = 0; i < N; i++) { this.geo.data.set([128, 128, 0, 255], i * 4); this.mat.data.set([255, 0, 0, 255], i * 4); }
    this.vues = { bas: this.arpenter(VUES.bas), haut: this.arpenter(VUES.haut) }; this.bords = { bas: this.border('bas'), haut: this.border('haut') }; this.pleins = this.detourer(); this.semer();
  }
  private border(v: Vue['id']) { const o = new Float32Array(360), d = this.p[v].data; for (let a = 0; a < 360; a++) { let q = VUES[v].r * .7; const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); while (q < 130 && !(d[(Math.floor(CENTRE.y + s * q) * W + Math.floor(CENTRE.x + c * q)) * 4 + 2]! >> 4)) q += .5; o[a] = q; } return o; }
  private arpenter(v: Vue) {
    const z = new Float32Array(N), a = new Float32Array(N), h = new Float32Array(N), s = new Float32Array(N), j = new Float32Array(N), r = des(5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const kx = (x + .5 - CENTRE.x) / v.r - v.ex, ky = (y + .5 - CENTRE.y) / v.r - v.ey, A = kx * kx + ky * ky, B = v.ex * kx + v.ey * ky, C = v.ex * v.ex + v.ey * v.ey - 1, q = (-B + Math.sqrt(B * B - A * C)) / A, i = y * W + x;
      z[i] = Math.min(1.4, q); a[i] = Math.atan2(v.ey + q * ky, v.ex + q * kx); h[i] = r(); s[i] = z[i]! ** 1.5; j[i] = z[i]! ** 1.2;
    }
    return { z, a, h, s, j };
  }

  // ───── ciel de nuit ─────
  /** Clarté de la grande traînée au point (x, y) autour du pôle, ciel non tourné : 0..1, et sa teinte. */
  private trainee(x: number, y: number): [number, number] {
    const c = this.p.ciel, u = x + 160, v = y + 160; if (u < 0 || v < 0 || u >= 319 || v >= 319) return [0, 0];
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = (j * c.w + i) * 4, d = c.data, w = c.w * 4, m = (b: number) => (d[k + b]! * (1 - f) + d[k + 4 + b]! * f) * (1 - g) + (d[k + w + b]! * (1 - f) + d[k + w + 4 + b]! * f) * g;
    return [m(0) / 255, m(1) / 255];
  }
  private semer() {
    const r = des(1904), ajouter = (x: number, y: number, m: number, c: number) => { this.etoiles.push({ x, y, m, r: c, p: r() * TAU, v: .6 + r() * 2.2 }); };
    // des milliers de poussières, plus serrées dans la traînée ; quelques centaines qu'on voit une par une ; une poignée qui brûlent
    for (let n = 0; n < 5200; n++) { const a = r() * TAU, d = Math.sqrt(r()) * 150, x = Math.cos(a) * d, y = Math.sin(a) * d, [l] = this.trainee(x, y); if (r() > .1 + l * 1.15) continue; ajouter(x, y, .16 + r() ** 2.4 * .34, r() < .55 ? R.blanche : r() < .6 ? R.bleue : R.or); }
    for (let n = 0; n < 420; n++) { const a = r() * TAU, d = Math.sqrt(r()) * 150, q = r(); ajouter(Math.cos(a) * d, Math.sin(a) * d, .42 + q ** 3 * .42, r() < .5 ? R.blanche : r() < .62 ? R.bleue : R.or); }
    for (let n = 0; n < 30; n++) { const a = r() * TAU, d = 12 + Math.sqrt(r()) * 130; ajouter(Math.cos(a) * d, Math.sin(a) * d, .88 + r() * .1, r() < .45 ? R.bleue : r() < .5 ? R.blanche : R.or); }
    for (const [x, z] of PEINTES) this.etoiles.push({ x: (x - 23) * 2.15 - POLE.x - 14, y: (12 - z) * 2.15 - POLE.y + 22, m: 1.02, r: R.or, p: r() * TAU, v: .8 });
  }

  /** Une couleur de palette par pixel. */
  private pose(i: number, r: number, t: number, tr = .8) { const k = t * (TONS - 1) + TRAME[i]! * tr + .5 | 0; this.rmp[i] = r; this.idx[i] = k < 0 ? 0 : k > TONS - 1 ? TONS - 1 : k; }

  /** L'image d'un coup. */
  composer(e: Etat): void { for (const _ of this.etapes(e)) void _; }
  /** La même en quatre morceaux, un par pas de jeu : jamais un pas trop long. `e` est lu au départ. */
  *etapes(e0: Etat): Generator<void, void, void> {
    const e: Etat = { ...e0, soleil: { ...e0.soleil } }, v = this.vues[e.vue], im = ((Math.floor(e.t * PAS / 21) % PAS) + PAS) % PAS, src = this.p[e.vue].data, base = im * N * 4 % src.length, tr = (e.vue === 'bas' ? this.p.treuil : this.p.treuilh).data, o = souffle(VUES[e.vue], im), rm = VUES[e.vue].r / (1 - o.h);
    this.melanger(e); this.rb = -1; this.ciel(e, rm); yield;
    this.herbes(e, rm); if (e.tetes && e.vue === 'haut') this.gens(e, rm, false); if (e.bronze > 0) this.bronze(e, rm);
    if (e.vue === 'bas' && e.cloches > 0) this.guetteurs(e, rm); yield;
    // la pierre recouvre tout ce qui se tient derrière la margelle
    const jour = e.jour * (.06 + .94 * (1 - doux(0, 1, e.bronze))), nuit = e.nuit, { a: sa, k: sk } = e.soleil, csa = Math.cos(sa), ssa = Math.sin(sa);
    for (let i = 0, k = base; i < N; i++, k += 4) {
      const m = src[k + 2]! >> 4; if (!m) continue;
      const l = src[k]! / 252, w = src[k + 1]! / 240, s = v.s[i]!; let t = jour * (l * 1.75 * v.j[i]! + .02) + nuit * (l * (.18 + .62 * s) + .02) + e.aube * (l * (.2 + .85 * s) + .03), r: number = m;
      if (w > .2) { const g = Math.max(0, Math.sin(e.t * (.5 + v.h[i]! * .9) + v.h[i]! * 40)), b = w * (.25 + .75 * g * g * g) * (jour * .5 + nuit * .3 + e.aube * .34) * s * (l > .2 ? 1 : .3); if (b > .05) { t += b; if (b > .13 && w > .5) r = R.eau; } }
      // la tache du soleil : un croissant sous la margelle, en face de lui
      if (sk > 0) { const z = v.z[i]!; if (z > .86 && z < 1.2) { const c = Math.cos(v.a[i]!) * csa + Math.sin(v.a[i]!) * ssa; if (c > 0 && z > 1 - .11 * c ** .8 * sk) { const q = (l * (1.1 + .5 * sk) + .1 + .13 * sk) * doux(0, .3, c) * Math.min(1, .3 + sk); if (q > t * .8) { r = R.plein; t = Math.max(q, t * .8); } } } }
      this.pose(i, r, t, .6);
    }
    yield;
    if (e.vue === 'bas') this.poussieres(e, v.z);
    if (e.treuil) { const q = im * N * 4 % tr.length; for (let i = 0; i < N; i++) if (tr[q + i * 4 + 3]) this.pose(i, R.noir, tr[q + i * 4]! / 252 * (.12 + jour * 1.28 + e.aube * .8), .4); }
    if (e.tetes && e.vue === 'haut') this.gens(e, rm, true);
    this.sortir();
  }

  /** Quelques brins au bord du vide ; l'air les remue à peine. */
  private herbes(e: Etat, rm: number) {
    const g = rm / VUES[e.vue].r, b = this.bords[e.vue], f = e.vue === 'bas' ? .62 : 1, r = des(77), clair = e.jour * (1 - e.bronze) * .13 + e.nuit * .1 + e.aube * .3;
    for (const [a0, n, l0] of TOUFFES) for (let k = 0; k < n; k++) {
      const a = (a0 + (r() - .5) * 9 + 360) % 360, l = l0 * f * (.55 + .6 * r()), pli = (r() - .5) * (e.vue === 'bas' ? .6 : 1.3), sens = r(), ra = a * Math.PI / 180, r0 = b[Math.floor(a)]! * g + 1, vent = Math.sin(e.t * (.7 + sens * .5) + a0) * .16; let x = CENTRE.x + Math.cos(ra) * r0, y = CENTRE.y + Math.sin(ra) * r0;
      for (let q = 0; q < l; q++) { const u = q / l, d = ra + Math.PI + (pli + vent) * u * 1.4; x += Math.cos(d); y += Math.sin(d); const i = Math.floor(y) * W + Math.floor(x), dore = e.soleil.k > 0 && Math.cos(ra - e.soleil.a) > .2 && u > .3; if (i > 0 && i < N) this.pose(i, dore ? R.plein : R.mousse, dore ? .35 + .4 * u * e.soleil.k : clair * (.5 + .9 * u), 0); }
    }
  }

  private ciel(e: Etat, rm: number) {
    const R1 = Math.ceil(rm * 1.12), cx = CENTRE.x, cy = CENTRE.y, c = this.p.ciel, x0 = cx - R1, x1 = cx + R1, y0 = Math.max(0, cy - R1), y1 = Math.min(H, cy + R1);
    if (e.nuit > 0 || e.aube > 0) {
      const a = e.t * .0065, ca = Math.cos(a), sa = Math.sin(a), pale = doux(0, .8, e.aube), csa = Math.cos(e.soleil.a), ssa = Math.sin(e.soleil.a), r2 = R1 * R1, tour = this.tour = (this.tour + 1) & 7, refaire = Math.abs(e.t - this.tVoie) > 2; this.tVoie = e.t; // le ciel tourne si lentement qu'on n'en refait qu'une ligne sur huit
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x, X0 = x - cx, Y0 = y - cy, d2 = X0 * X0 + Y0 * Y0; if (d2 > r2) continue; if (refaire || (y & 7) === tour) { const X = X0 - POLE.x, Y = Y0 - POLE.y; [this.voieL[i], this.voieT[i]] = this.trainee(X * ca + Y * sa, Y * ca - X * sa); } const l = this.voieL[i]!, h = this.voieT[i]!, d = Math.sqrt(d2) / rm;
        const n = (.07 + l * .8 + .05 * d) * e.nuit, vers = -(X0 * csa + Y0 * ssa) / rm, m = e.aube * (.34 + .3 * vers + .28 * e.aube + .1 * d);
        this.pose(i, (h * (1 - pale) + (.52 - .62 * vers) * pale) + TRAME[i]! * (.3 + .25 * pale) > .55 ? R.ciel2 : R.ciel, n * (1 - pale) + m, .9);
      }
      const seuil = 1 - e.nuit; for (const s of this.etoiles) {
        // les plus fortes percent d'abord ; le jour les reprend dans l'ordre inverse
        const f = serre((s.m - seuil * .9) * 3.2) * (1 - doux(s.m * .7 - .1, s.m * .7 + .25, e.aube)); if (f <= .02) continue;
        const x = Math.round(cx + POLE.x + s.x * ca - s.y * sa), y = Math.round(cy + POLE.y + s.x * sa + s.y * ca); if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const b = s.m * f * (.88 + .12 * Math.sin(e.t * s.v * 2 + s.p) + (s.m > .8 ? .06 * Math.sin(e.t * 9 * s.v + s.p * 3) : 0)), i = y * W + x; this.eclat(i, s.r, b, e.aube);
        if (s.m > .7) for (const d of [1, -1, W, -W]) this.eclat(i + d, s.r, b * (s.m > .87 ? .52 : .3), e.aube); if (s.m > .95) for (const d of [2, -2, 2 * W, -2 * W]) if (i + d > 0 && i + d < N) this.eclat(i + d, s.r, b * .3, e.aube);
      }
      if (e.corbeau > 0 && e.corbeau < 1) this.passereau(e, rm);
    } else for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = ((y - cy + 80) * c.w + (x - cx + 80)) * 4 + 2, t = x - cx + 80 >= 0 && x - cx + 80 < 160 && y - cy + 80 >= 0 && y - cy + 80 < 160 ? c.data[k]! / 255 : 0; this.pose(y * W + x, R.ciel, t * (.25 + .75 * e.jour), .8); }
    if (e.vue === 'bas' && e.corbeau > 0 && e.corbeau < 1) this.oiseau(e, rm);
  }
  private readonly voieL = new Float32Array(N); private readonly voieT = new Float32Array(N); private tVoie = -99; private tour = 0;
  private eclat(i: number, r: number, t: number, jour: number) { const k = Math.min(TONS - 1, Math.round(t * (TONS - 1))); if (this.rmp[i]! >= R.blanche && this.rmp[i]! <= R.or ? this.idx[i]! < k : k > this.idx[i]! * (.55 + jour)) { this.rmp[i] = r; this.idx[i] = k; } }

  // ───── ceux qui sont venus ─────
  /** Les corps sont derrière la margelle ; les avant-bras, les mains et les cloches posées, dessus. */
  private gens(e: Etat, rm: number, dessus: boolean) {
    const au = e.aube, g = rm / VUES.haut.r, bords = this.bords.haut;
    for (let n = 0; n < PLACES.length; n++) {
      const q = PLACES[n]!, h = (n * .618034) % 1, ph = q.groupe * .23 + h * .12, part = doux(ph * .8, ph * .8 + .38, e.partis); if (part >= 1 || (dessus && part > .03)) continue;
      const an = q.a * Math.PI / 180, rot = sens(q), haut = PIED * q.px, ray = bords[((Math.round(q.a) % 360) + 360) % 360]! * g + 1 + q.recul + part * q.px * 2.4, x0 = Math.round(CENTRE.x + Math.cos(an) * ray + Math.sin(rot) * haut) - CASE / 2, y0 = Math.round(CENTRE.y + Math.sin(an) * ray - Math.cos(rot) * haut) - CASE / 2;
      // l'oeil les trouve l'un après l'autre, et jamais tout à fait
      const k = doux(q.vu * .62, q.vu * .62 + .38, e.visages) * q.fond, T = 3.4 + h * 1.3, calme = q.geste ? this.geste(q.geste, e.t, h) : 0, im = calme || (Math.sin(e.t * TAU / T + h * 9) > .25 ? 1 : 0), vue = this.pleins[n * IMAGES + im]!, o = vue.length ? vue : this.pleins[n * IMAGES]!, clos = (e.t / (8.5 + 4 * h) + h * 5) % 1 < .018;
      const nu = 1 - au, lis = (.3 + .5 * e.nuit) * nu, ombre = (.05 + .1 * e.nuit + .52 * k) * nu;
      for (let j = 0; j < o.length; j += 6) {
        if ((o[j + 5] === 1) !== dessus && part <= .03) continue; const x = x0 + o[j]!, y = y0 + o[j + 1]!; if (x < 0 || y < 0 || x >= W || y >= H) continue;
        let r = o[j + 2]!; const li = (o[j + 3]! >> 4) / 15, pl = (o[j + 3]! & 15) / 15, ma = o[j + 4]! / 252; if (r === R.oeil && (clos || k < .35)) r = R.cil;
        const froid = doux(.12, .75, li) * lis, t = r === R.oeil ? .35 + .4 * k : pl * ombre + ma * .95 * au; if (froid > .16 && froid > t * .9 && r !== R.oeil && r !== R.creux) this.pose(y * W + x, R.lisere, froid * (q.lisere ?? 1), .5); else this.pose(y * W + x, r, t, .4);
      }
    }
  }
  /** Image du geste en cours, ou 0. */
  private geste(g: NonNullable<(typeof PLACES)[number]['geste']>, t: number, h: number): number { if (g.boucle) { const u = (t * .11 + h) % 1; return u < .5 ? 0 : 2 + (Math.floor(t * 1.1) % g.images); } const u = (t - g.quand) / g.dure; return u < 0 || u >= 1 ? 0 : 2 + Math.min(g.images - 1, Math.floor((u < .5 ? u * 2 : 2 - u * 2) * g.images)); }
  /** pixels pleins de chaque image : x, y, matière, liseré et plans, clarté du matin, devant la pierre */
  private readonly pleins: Uint8Array[];
  private detourer(): Uint8Array[] {
    const s = this.p.gens, l: Uint8Array[] = []; for (let n = 0; n < PLACES.length; n++) for (let c = 0; c < IMAGES; c++) { const o: number[] = []; if ((n + 1) * CASE <= s.h) for (let y = 0; y < CASE; y++) for (let x = 0; x < CASE; x++) { const j = ((n * CASE + y) * s.w + c * CASE + x) * 4; if (s.data[j + 3]) o.push(x, y, MAT[s.data[j + 2]! >> 3]!, s.data[j]!, s.data[j + 1]!, s.data[j + 3]! < 230 ? 1 : 0); } l.push(Uint8Array.from(o)); } return l;
  }

  /** Le bronze glisse sur la bouche du puits, on n'en voit que le dessous. */
  private bronze(e: Etat, rm: number) {
    const Rb = rm * 1.09, dep = (Rb + rm) * (1 - e.bronze), a = 2.45, bx = CENTRE.x + Math.cos(a) * dep, by = CENTRE.y + Math.sin(a) * dep, L = e.jour * (1 - e.bronze) ** .5; this.bx = bx; this.by = by; this.rb = Rb;
    for (let y = Math.max(0, Math.floor(CENTRE.y - rm - 4)); y < CENTRE.y + rm + 4; y++) for (let x = Math.floor(CENTRE.x - rm - 4); x < CENTRE.x + rm + 4; x++) {
      const X = x + .5 - bx, Y = y + .5 - by, d = Math.hypot(X, Y); if (d > Rb) continue; const an = Math.atan2(Y, X), u = d / Rb, bord = Rb - d;
      let t = .1 + .07 * Math.sin(an * 3 + 1); if (bord < 1.2) t = .95 * L; else if (bord < 2.4) t = .5 * L; else if (bord < 4) t = .07; else { t += .16 * L * Math.exp(-(bord - 4) / 7); if (Math.abs(u - .8) < .012 || Math.abs(u - .74) < .012 || Math.abs(u - .4) < .014) t += .13; if (u > .75 && u < .79 && Math.sin(an * 40) > .1) t += .1; }
      this.pose(y * W + x, R.bronze, t, .7);
    }
  }

  /** Peint une petite forme donnée par une distance (px, négative dedans), au neuvième de pixel. */
  private forme(x0: number, y0: number, l: number, f: (x: number, y: number) => number, peint: (i: number, d: number, x: number, y: number) => void) {
    for (let y = Math.max(0, Math.floor(y0 - l)); y < Math.min(H, y0 + l); y++) for (let x = Math.max(0, Math.floor(x0 - l)); x < Math.min(W, x0 + l); x++) {
      let n = 0, m = 0; for (let s = 0; s < 9; s++) { const d = f(x + (s % 3 + .5) / 3 - x0, y + (Math.floor(s / 3) + .5) / 3 - y0); if (d < 0) n++; m += d; } if (n >= 5) peint(y * W + x, m / 9, x, y);
    }
  }
  private oiseau(e: Etat, rm: number) {
    // par le côté libre du ciel, entre la roue et la pierre : deux coups d'aile, puis il plane
    const k = e.corbeau, bat = k < .5 ? Math.sin(k * 30) : .2 * Math.sin(k * 11), a = -1.2 + .22 * Math.sin(k * 3.4), x0 = CENTRE.x + rm * (.02 + 1.03 * k - .1 * k * k) + Math.sin(k * 5) * 1.5, y0 = CENTRE.y + rm * (1.4 - 2.75 * k), env = .8 - .2 * bat, fl = .6 * bat, c = Math.cos(a), s = Math.sin(a);
    const f = (X: number, Y: number) => {
      const u = X * c + Y * s, v = Math.abs(Y * c - X * s), w = v / env; // u vers le bec, v le long de l'aile
      const corps = (Math.hypot((u - .2) / 4.6, v / 1.5) - 1) * 1.5, tete = Math.hypot(u - 4.9, v) - 1.4, bec = Math.max(Math.abs(u - 7) - 1.6, v - .62 + (u - 6) * .16);
      // l'aile : le poignet en avant, la main qui fuit, un bord de fuite creusé, des doigts au bout
      const av = 1.5 + 2.6 * Math.sin(Math.min(1, w / 6) * 1.57) - Math.max(0, w - 6) ** 1.35 * .3 + fl, ch = w < 7 ? 3.4 + .25 * w : 5.2 - (w - 7) * .42 + (w > 9.5 ? Math.cos(w * 2.7) * 1.1 : 0), aile = Math.max(u - av, av - ch - u, w - 15), queue = Math.max(-u - 9.2 + v * .35, u + 3, v - .7 - (-u - 3) * .36);
      return Math.min(corps, tete, bec, aile, queue);
    };
    this.forme(x0, y0, 19, f, (i, d) => this.pose(i, R.noir, .08 + (d > -.6 ? .14 : 0), .2));
    // ce qu'il tient : du métal, qui accroche le soir une fois au milieu de sa course
    const bx = Math.round(x0 + c * 8.6 - .5), by = Math.round(y0 + s * 8.6 - .5), ec = Math.exp(-(((k - .6) / .05) ** 2)), i = by * W + bx; if (bx < 3 || by < 3 || bx > W - 4 || by > H - 4) return;
    for (const [d, t] of [[0, .6], [W, .35], [1, .42], [W + 1, .28], [-W, .3]] as const) this.pose(i + d, R.bronze, t + ec * .5, 0); if (ec > .35) for (const d of [-1, -W, 2, W, -2, -2 * W, 3, 2 * W].slice(0, ec > .75 ? 8 : 4)) this.pose(i + d, R.plein, .8 + ec * .2, 0);
  }

  /** Le premier oiseau du premier matin, très haut : trois battements, une chute, trois battements. */
  private passereau(e: Etat, rm: number) {
    const k = e.corbeau, x = Math.round(CENTRE.x + rm * (1 - 2 * k)), y = Math.round(CENTRE.y + rm * (-.1 - .5 * k) + 4 * Math.sin(k * 26)), bat = Math.cos(k * 26) > -.2 ? Math.sin(e.t * 30) : -.8;
    for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [-2, 0]] as const) this.point(x + dx, y + dy); for (const d of [1, 2, 3]) { this.point(x + (d > 1 ? 1 : 0), y - Math.round(d * bat)); if (d < 3) this.point(x - (d > 1 ? 0 : 1), y - Math.round(d * bat * .8)); }
  }
  private point(x: number, y: number) { if (x >= 0 && y >= 0 && x < W && y < H) this.pose(y * W + x, R.noir, .22, 0); }

  /** Des cloches penchées sur la margelle, à contre-jour. Celle du milieu est fêlée : on voit le soir au travers. */
  private guetteurs(e: Etat, rm: number) {
    const src = this.p.bas.data, clair = e.jour * (1 - e.bronze * .7), dehors = (i: number) => src[i * 4 + 2]! >> 4;
    const devant = (i: number, x: number, y: number) => { const X = x + .5 - this.bx, Y = y + .5 - this.by; return !dehors(i) && Math.hypot(X, Y) > this.rb; };
    for (const [an, r0, felee, retard] of [[-84, 1.12, 0, .25], [22, 1.02, 0, .35], [-43, 1.26, 1, 0]] as const) {
      const p = doux(retard, retard + .65, e.cloches); if (p <= 0) continue; const a = an * Math.PI / 180, ray = rm * BORD + 20 - p * 24.5 + Math.sin(e.t * .8 + an) * .4, x0 = CENTRE.x + Math.cos(a) * ray, y0 = CENTRE.y + Math.sin(a) * ray, ca = -Math.cos(a), sa = -Math.sin(a), k = 1 / r0, large = (v: number) => v < -3 ? 6 + (-3 - v) * 1.6 : v < -.4 ? 4.6 : v < 1.6 ? 8.4 - Math.max(0, v) * .35 : 4.6 + 3 * (1 - Math.min(1, (v - 1.6) / 8)) ** 2;
      // la lèvre évasée, la robe, l'épaule ronde, l'anse
      const f = (X: number, Y: number) => { const v = (X * ca + Y * sa) * k, u = Math.abs(-X * sa + Y * ca) * k; return Math.min(Math.max(u - large(v), v - 8, -6 - v), v > 7.5 ? (Math.hypot(u / 4.6, (v - 7.8) / 3.4) - 1) * 3 : 9, Math.max(Math.hypot(u, v - 12.2) - 1.7, .5 - Math.hypot(u, v - 12.4))); };
      this.forme(x0, y0, 21, f, (i, d, x, y) => { if (!devant(i, x, y)) return; const X = x + .5 - x0, Y = y + .5 - y0, v = (X * ca + Y * sa) * k, u = (-X * sa + Y * ca) * k, q = Math.abs(u) / large(Math.min(v, 9)); this.pose(i, R.bronze, .13 + clair * (d > -.9 ? .42 : .22 * q ** 3 + (Math.abs(v - 1.9) < .5 || Math.abs(v - 7.3) < .4 ? .12 : 0)), .3); if (felee && v < 7 && Math.abs(u - 1.9 + 1.1 * Math.sin(v * 1.7)) < .62) this.pose(i, R.ciel, (.5 + .05 * v) * clair, .2); });
    }
    if (e.gant <= 0) return;
    const g = doux(0, 1, e.gant), a = -14 * Math.PI / 180, ray = rm * BORD + 19 - g * 33, x0 = CENTRE.x + Math.cos(a) * ray, y0 = CENTRE.y + Math.sin(a) * ray, b = a + Math.PI - .5, c = Math.cos(b), s = Math.sin(b), cap = (u: number, v: number, ax: number, ay: number, bx: number, by: number, q: number) => { const dx = bx - ax, dy = by - ay, h = serre(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(u - ax - dx * h, v - ay - dy * h) - q; };
    // la paume ouverte, les doigts écartés ; un gant trop large au poignet
    const f = (X: number, Y: number) => { const v = X * c + Y * s, u = -X * s + Y * c; return Math.min(cap(u, v, -.5, .5, .5, 1.5, 3.5), cap(u, v, -2.6, 3, -5.4, 9, 1), cap(u, v, -.9, 4, -1.7, 11.2, 1.05), cap(u, v, 1.1, 4, 2, 10.8, 1.05), cap(u, v, 2.8, 3, 5.4, 8.4, .95), cap(u, v, 2.6, -.4, 7.2, 2.6, 1.1), cap(u, v, 0, -3, -.8, -20, 2.5), Math.max(Math.abs(u + .1) - 4, Math.abs(v + 4.6) - 1.3)); };
    this.forme(x0, y0, 24, f, (i, d, x, y) => { if (!devant(i, x, y)) return; const v = (x + .5 - x0) * c + (y + .5 - y0) * s; this.pose(i, R.noir, .1 + clair * ((d > -.7 ? .24 : 0) + (Math.abs(v + 4.6) < 1.3 ? .16 : 0)), .25); });
  }
  private bx = 0; private by = 0; private rb = -1;

  /** Des grains d'or qui dérivent dans la colonne de jour, une goutte de temps en temps. */
  private poussieres(e: Etat, z: Float32Array) {
    const j = e.jour * (1 - e.bronze); for (let n = 0; n < 26; n++) {
      const h = (n * .754877) % 1, g = (n * .569840) % 1, q = (h + e.t * (.006 + .008 * g)) % 1, zz = .26 + .74 * q, a = g * TAU + e.t * .03 * (n % 2 ? 1 : -1) + Math.sin(e.t * .21 + n) * .2, rr = (.15 + .6 * ((n * .3819) % 1)) * VUES.bas.r / zz, x = Math.round(CENTRE.x + Math.cos(a) * rr), y = Math.round(CENTRE.y + Math.sin(a) * rr); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (this.rmp[i]! >= R.ciel) continue;
      const b = j * (.3 + .4 * zz) * Math.sin(Math.PI * q) * (.6 + .4 * Math.sin(e.t * 1.3 + n * 2)); if (b > .12) this.pose(i, R.plein, b, 0);
    }
    for (let n = 0; n < 3; n++) { const T = 5.3 + n * 2.1, u = (e.t + n * 3.7) % T / 1.15; if (u >= 1) continue; const tour = Math.floor((e.t + n * 3.7) / T), a = (tour * 2.399 + n * 2) % TAU, zz = 1 - .86 * u * u, rr = .93 * VUES.bas.r / zz, l = Math.max(1, 5 * u * u); for (let k = 0; k < l; k++) { const x = Math.round(CENTRE.x + Math.cos(a) * (rr - k)), y = Math.round(CENTRE.y + Math.sin(a) * (rr - k)); if (x >= 0 && y >= 0 && x < W && y < H && z[y * W + x]! < 1.01) this.pose(y * W + x, R.eau, j * (.75 - .5 * k / l) * (1 - .4 * u), 0); } }
  }

  /** Palette de l'instant : les états glissent l'un dans l'autre, le tramage ne bouge pas. */
  private melanger(e: Etat) {
    const q = (v: number) => Math.round(v * 60) / 60, cle = `${e.vue}${q(e.aube)}`; if (cle === this.cle) return; this.cle = cle;
    const a = e.vue === 'bas' ? SOIR : NUIT, b = MATIN, k = e.vue === 'bas' ? 0 : doux(0, .9, q(e.aube)), pal = this.pal;
    for (const [n, r] of Object.entries(R) as [keyof typeof R, number][]) { const x = a[n] ?? commun[n] ?? NUIT[n], y = b[n] ?? commun[n] ?? x; if (!x || !y) continue; for (let i = 0; i < TONS * 3; i++) pal[r * TONS * 3 + i] = x[i]! + (y[i]! - x[i]!) * k; }
    for (let i = 0; i < NR * TONS; i++) { const c = avant(pal[i * 3]!, pal[i * 3 + 1]!, pal[i * 3 + 2]!); for (let j = 0; j < 3; j++) { this.cuite[i * 3 + j] = c[j]! * 255; this.finale[i * 3 + j] = pal[i * 3 + j]!; } }
  }
  private sortir() {
    const q = this.apercu ? this.finale : this.cuite, o = new Uint32Array((this.apercu ? this.vu : this.alb.data).buffer), l = this.lut; for (let k = 0; k < l.length; k++) l[k] = q[k * 3]! | q[k * 3 + 1]! << 8 | q[k * 3 + 2]! << 16 | 0xff000000;
    for (let i = 0; i < N; i++) o[i] = l[this.rmp[i]! * TONS + this.idx[i]!]!;
  }
  private readonly lut = new Uint32Array(NR * TONS);

  /** L'image, à pousser dans `extraSprites`. Pas `cloth` : le rendu retire aux corps une part du halo, et les contre-jours restent noirs. L'objet est neuf à chaque appel, c'est ce qui la fait reprendre par la carte. */
  sprite(cam: Vec2): DrawSprite { const frame: Frame = { surface: { albedo: this.alb, geo: this.geo, mat: this.mat }, ax: 0, ay: 0 }; return { frame, x: cam.x, y: cam.y }; }
}
