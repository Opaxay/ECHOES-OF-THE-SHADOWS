/**
 * COMPOSITEUR du rond : une image de 480 × 270 refaite quelques fois par seconde, en couleurs à palette courte, posée devant la caméra comme un seul sprite lumineux.
 * Le mur vient cuit (tools/rooms/rond*.ts) avec sa clarté sous un ciel rond ; ici on lui donne la lumière de l'instant, on ouvre le ciel, on y met ce qui passe.
 * Aucun accès au navigateur : le même code dessine les aperçus dans Node.
 */
import type { DrawSprite, Frame, Pixels, Vec2 } from '../core/types';
import { AVANCEES, BORD, CENTRE, CLOCHE, PAS, VUES, axeVu, retrait, route, souffle, type Vue } from './rond.room';
import { ARRIVEES, CASE, CASE_MAIN, DEPART, DEPARTS, GUETTEURS, IMAGES, MAINS, PARTIR, PIED, PLACES, SALUT, sens, suivre, VEILLE, VEILLEE, VENIR } from './rond.gens';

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
export const R = { pierre: 1, mousse: 2, bois: 3, fer: 4, trou: 5, noir: 6, plein: 7, ciel: 8, ciel2: 9, bronze: 10, blanche: 11, bleue: 12, or: 13, eau: 14, peau: 15, cheveu: 16, clair: 17, cape: 18, bande: 19, cloche: 20, creux: 21, oeil: 22, cil: 23, lisere: 24, nuage: 25, dore: 26, dedans: 27 } as const;
const NR = 28;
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
  ciel: rampe('7a2c4c a8404c c8543c e07038 f08c3c fca648 ffbc58 ffd070 ffe08c ffeeb0 fff8d8'), bronze: rampe('0a0c18 101a26 172a32 1f3c40 2e5650 44705c 648a66 94a468 d0b868 f4d888 fff2c0'),
  dore: rampe('140c1a 2a1824 4c2c2c 7c4c34 b07c44 dcb468 f8e4a0 fff6d0'), dedans: rampe('06050c 0b0a16 141222 201c30 30283c 483a40 6a5444 947648'), bande: rampe('0a0814 18101e 2e1e2c 4c3238 70483e 98684c c49060 ecc488'), cape: rampe('06050c 0c0a18 161226 241c34 382a40 543c48 7c5848 b08450 e8c078'),
};
/** La nuit, quand l'oeil s'habitue : tout est bleu, sauf ce qui brille. */
const NUIT: Jeu = {
  pierre: rampe('04040c 070818 0b0e24 101632 172042 202c54 2c3c66 3c5078 52688a 6e849c 90a2b0'), mousse: rampe('04040c 060a18 0a1424 0f2032 162e40 20404c 305658 486e66 688a78'),
  bois: rampe('04040c 080818 10101f 1a182c 28223a 3a304a 50425a 6c5a6c 8c7884'), fer: rampe('04040c 080a18 101426 1c2438 2c384e 445468 647884 8c9ea4 bcc8c4'), trou: rampe('030309 05060f 080a18 0c1020'), eau: rampe('04040c 0a1024 14244a 28487a 4c78a4 84acc8 c4dce4 f4ffff'),
  ciel: rampe('04040e 070819 0b0c26 111236 191a48 24235a 34306c 483e7c 604c88 7c5c92 9a709a b88a9e d2a6a4 e6c4ae f4dec0 fff4dc'), ciel2: rampe('04040e 060a1c 08122c 0c1c40 122a54 1c3c68 2a547c 40708e 5e8e9e 84aeb0 accac4 d4e6da'),
  bronze: rampe('030308 05080f 081018 0c1a24 122832 1c3a40 305450 547870 90a898'), dore: rampe('04040c 0a0c1a 161a30 262e4a 3c4c68 60789a 94b0c4 d0e0e0'), dedans: rampe('020206 04040b 07070f 0b0c18 101324 181e34 243048'),
  // les vivants la nuit : tout est du ciel, à peine moins froid là où il y a de la peau
  peau: rampe('05050f 0a0a1a 121128 1d1936 2c2444 3e3050 503e5a 644e64 7a606e 907478 a68a84'), cheveu: rampe('04040d 060714 090a1c 0d0f26 131630 1a1e3a 222846 2c3452 38425e'), clair: rampe('06071a 0c1028 161c3c 242c50 364262 4a5a78 62748e 7e90a4 9cacb8'),
  cape: rampe('04040d 060817 0a0c22 10132e 171b3a 202648 2c3458 3c466c 505c82'), bande: rampe('06071a 0c1028 161c3a 24294a 363c5e 4c5270 646a84 7e8496 989ea8'), cloche: rampe('04060f 07101e 0b1c2c 10293a 173a48 224e58 32666a 4a807c 6c9c90'), creux: rampe('020208 04040e 070a1a 0c1226'),
  oeil: rampe('1c1a38 303a5c 4c6286 7494b0 a8c8d8'), cil: rampe('05050f 0a0a1c 121026 1a1732 241e3e 2e2648 382e52'), lisere: rampe('0a1230 14234c 23406e 3a6490 5c8cb0 88b4cc bcdce4'),
  nuage: rampe('080c20 0b1229 111a3a 19264e 243764 324c7c 4a6a96 7492b4 a8c2d4'),
};
/** Le premier matin : la pierre rosit, le ciel passe du bleu au pêche. */
const JOUR: Jeu = {
  pierre: rampe('0c0a1c 14122a 1e1a3a 2c244a 3c305a 50406a 685276 82667f 9c7c88 b69690 cfb09c e4ccae f4e4c8'), mousse: rampe('0a0c1c 101828 182838 223c44 30524c 466a54 648460 8a9e70 b4b888 dcd4a4'),
  bois: rampe('0c0a1a 181428 281e36 3c2c44 54404f 70565a 8e7066 ae8e76 cfae8a eccfa4'), fer: rampe('0c0a1a 181a2c 283044 404c60 60707c 8898a0 b4c0bc e0e4d4'), trou: rampe('080714 0e0c20 16142e 201c3c 2c264a'), eau: rampe('0c0a1c 1c2040 3c4470 706c94 b08ca0 e8b4a0 ffd8ac fff4d8'),
  ciel: rampe('2c5c9c 3a70ae 4e88be 6aa0ca 8cb6d2 aec8d4 ccd4d0 e4dac8 f4e0c0 fcecca fff8e0'), bronze: rampe('08070f 0e0c1a 161424 201e30 2e2a3a 443a40 645240 8c7044 bc9850 e4c46c fff0b0'),
  peau: rampe('141028 241c3c 3a2c50 563f60 765468 966c6c b48872 d0a480 e8c298 f8dcb8 fff0d8'), cheveu: rampe('0c0a1c 1a1228 2c1a32 462a3c 683c42 8a5248 aa6e52 ca9064 e6b888'), clair: rampe('1a1a34 2c2c4a 464664 646480 86869a a8a8ac c8c6ba e6decc fff4e0'),
  cape: rampe('0a0a1c 141228 201c38 302a4a 443a5c 5c4e6c 78667a 968088 b89e98'), bande: rampe('161630 2a2844 444058 625c6e 847c84 a89c94 c8b8a4 e6d4b8 fcecd0'), cloche: rampe('0a121e 122430 1e3a44 2e5254 4a6c66 6e887c 9ca48a c8c09c f0dcac'), creux: rampe('05060f 0a0c1a 121628 1e2438'),
  oeil: rampe('2c2036 4a3c50 7a6a72 b8a898 e8dcc8'), cil: rampe('0c0818 180f24 281a34 3e2a44'), lisere: rampe('3a2e58 6c4468 a86470 dc9078 f8bc88 ffdca4 fff0c8'),
  nuage: rampe('4a5888 66709c 8a86ac b498b4 d8acb4 f0c4b4 fbdcc0 fff0d8 fffcf0'),
};
/** Entre les deux, le quart d'heure rose : seulement ce qui ne passe pas en droite ligne de la nuit au jour. */
const ROSE: Jeu = {
  ciel: rampe('0a1a48 12285c 1e3c72 345488 58689a 846e9e b47898 d88a90 f0a488 fcc494 ffe2b0'), nuage: rampe('1a1a44 2e2656 4e3468 7c4676 b05a78 dc7874 f49c74 ffc488 ffe4ac'),
};

/** L'étalonnage du jeu (src/render/shaders/post.ts, sans halo ni vignette), couleur émissive -> couleur vue. */
function etalonne(a: C3): C3 {
  const s = (x: number, y: number, v: number) => doux(x, y, v), I: C3 = [.051, .043, .118]; let c: C3 = [a[0] * 1.45, a[1] * 1.45, a[2] * 1.45]; const m = Math.max(...c), k = m > .7 ? (.7 + .36 * (1 - Math.exp(-(m - .7) / 1.05))) / m : 1, b = s(.95, 2.3, m) * .55, creme: C3 = [1, .92, .7];
  c = c.map((v, i) => v * k + (creme[i]! - v * k) * b) as C3; const y = .299 * c[0] + .587 * c[1] + .114 * c[2]; c = c.map((v, i) => y + (v - y) * 1.12 + I[i]! * (1 - s(0, .22, y)) * .62) as C3; const g = s(.04, .5, y);
  return [c[0] * (.92 + .11 * g), c[1] * (.9 + .1 * g), c[2] * (1.1 - .15 * g)];
}
/** Ce qu'il faut donner au rendu pour voir cette couleur-là. */
export function avant(r: number, g: number, b: number): C3 {
  const but: C3 = [r / 255, g / 255, b / 255], x: C3 = [but[0] / 1.45, but[1] / 1.45, but[2] / 1.45];
  for (let n = 0; n < 18; n++) { const v = etalonne(x); for (let i = 0; i < 3; i++) x[i] = serre(x[i]! + (but[i]! - v[i]!) * .7); }
  return x;
}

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
  /** ceux qui sont venus : y a-t-il quelqu'un, combien sont arrivés 0..1, à quel point l'oeil voit leurs visages (0 = des ombres), combien sont repartis 0..1 */
  tetes: boolean; venus: number; visages: number; partis: number;
  /** celui qui nous répond (rang dans PLACES, -1 personne), et depuis combien de secondes (négatif : bientôt) */
  salue: number; salut: number;
  /** les étoiles peintes par une petite main se ravivent 0..1 */
  ravive: number;
  /** une étoile qui file, 0..1 ; ailleurs, rien */
  filante: number;
  /** le premier matin 0..1 */
  aube: number;
  /** où en est le soleil autour de la margelle (radians), et sa force : sa tache glisse sur la pierre d'en face */
  soleil: { a: number; k: number };
}
export const ETAT = (vue: Vue['id'] = 'bas'): Etat => ({ vue, t: 0, jour: vue === 'bas' ? 1 : 0, treuil: false, corbeau: -1, cloches: 0, gant: 0, bronze: 0, nuit: 0, tetes: false, venus: 1, visages: 0, partis: 0, salue: -1, salut: 0, ravive: 0, filante: -1, aube: 0, soleil: { a: 0, k: 0 } });
/** L'heure (`t`) où le matin commence : les nuages partent de là. */
export const MATIN = 129;
/** Images cuites, l'une sous l'autre dans chaque planche. */
export interface Planches { bas: Pixels; haut: Pixels; treuil: Pixels; /** le même, d'aussi près que la vue `haut` */ treuilh: Pixels; ciel: Pixels; nuages: Pixels; gens: Pixels; /** la grande cloche : de loin, puis de près */ cloche: Pixels; clocheh: Pixels; mains: Pixels }

/** Touffes au bord : angle (degrés), brins, longueur (px), et de quel côté elles penchent. Les trois premières se voient aussi de loin. */
const TOUFFES = [[78, 5, 10, .2], [112, 4, 8, -.25], [-97, 3, 8, .2], [-55, 5, 11, -.25], [150, 4, 9, -.2], [186, 3, 8, .25], [12, 4, 8, .2]] as const;
/** Étoile : place autour du pôle, éclat 0..1, couleur, phase. */
interface Etoile { x: number; y: number; m: number; r: number; p: number; v: number; peinte?: boolean }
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
    this.vues = { bas: this.arpenter(VUES.bas), haut: this.arpenter(VUES.haut) }; this.bords = { bas: this.border('bas'), haut: this.border('haut') }; this.pleins.push(...this.detourer()); this.semer();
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
    for (const [x, z] of PEINTES) this.etoiles.push({ x: (x - 23) * 2.15 - POLE.x - 14, y: (12 - z) * 2.15 - POLE.y + 22, m: 1.02, r: R.or, p: r() * TAU, v: .8, peinte: true });
  }

  /** Une couleur de palette par pixel. */
  private pose(i: number, r: number, t: number, tr = .8) { const k = t * (TONS - 1) + TRAME[i]! * tr + .5 | 0; this.rmp[i] = r; this.idx[i] = k < 0 ? 0 : k > TONS - 1 ? TONS - 1 : k; }

  /** L'image d'un coup. */
  composer(e: Etat): void { for (const _ of this.etapes(e)) void _; }
  /** La même en quatre morceaux, un par pas de jeu : jamais un pas trop long. `e` est lu au départ. */
  *etapes(e0: Etat): Generator<void, void, void> {
    // le souffle remonte le long du puits : chaque anneau glisse à son tour, du plus proche au plus haut, au lieu que toute l'image saute d'un coup
    const e: Etat = { ...e0, soleil: { ...e0.soleil } }, v = this.vues[e.vue], phase = e.t * PAS / 21, reste = phase - Math.floor(phase), tourne = (k: number) => ((k % PAS) + PAS) % PAS, im = tourne(Math.floor(phase) - 1), src = this.p[e.vue].data, n0 = src.length / (N * 4), apres = tourne(Math.floor(phase)) % n0 * N * 4, avant_ = im % n0 * N * 4, tr = (e.vue === 'bas' ? this.p.treuil : this.p.treuilh).data, rm = VUES[e.vue].r / (1 - souffle(VUES[e.vue], phase - 1).h);
    this.melanger(e); this.ciel(e, rm); yield;
    this.herbes(e, rm); if (e.tetes && e.vue === 'haut') this.gens(e, rm, false); if (e.bronze > 0) this.bronze(e, rm);
    if (e.vue === 'bas' && (e.cloches > 0 || e.bronze > .5)) this.guetteurs(e, rm); yield;
    // la pierre recouvre tout ce qui se tient derrière la margelle
    const jour = e.jour * (.06 + .94 * (1 - doux(0, 1, e.bronze))), nuit = e.nuit, { a: sa, k: sk } = e.soleil, csa = Math.cos(sa), ssa = Math.sin(sa);
    for (let i = 0; i < N; i++) {
      const k = (v.z[i]! < reste ? apres : avant_) + i * 4, m = src[k + 2]! >> 4; if (!m) continue;
      const l = src[k]! / 252, w = src[k + 1]! / 240, s = v.s[i]!; let t = jour * (l * 1.75 * v.j[i]! + .02) + nuit * (l * (.18 + .62 * s) + .02) + e.aube * (l * (.2 + .85 * s) + .03), r: number = m;
      if (w > .2) { const g = Math.max(0, Math.sin(e.t * (.5 + v.h[i]! * .9) + v.h[i]! * 40)), b = w * (.25 + .75 * g * g * g) * (jour * .5 + nuit * .3 + e.aube * .34) * s * (l > .2 ? 1 : .3); if (b > .05) { t += b; if (b > .13 && w > .5) r = R.eau; } }
      // la tache du soleil : un croissant sous la margelle, en face de lui
      if (sk > 0) { const z = v.z[i]!; if (z > .86 && z < 1.2) { const c = Math.cos(v.a[i]!) * csa + Math.sin(v.a[i]!) * ssa; if (c > 0 && z > 1 - .11 * c ** .8 * sk) { const q = (l * (1.1 + .5 * sk) + .1 + .13 * sk) * doux(0, .3, c) * Math.min(1, .3 + sk); if (q > t * .8) { r = R.plein; t = Math.max(q, t * .8); } } } }
      this.pose(i, r, t, .6);
    }
    yield;
    if (e.vue === 'bas') this.poussieres(e, v.z);
    if (e.treuil) {
      const q = im * N * 4 % tr.length, k = .12 + jour * 1.28 + e.aube * .8, h = e.vue === 'haut', roue = h ? this.roue(e, im, k) : null; for (let i = 0; i < N; i++) if (tr[q + i * 4 + 3] && !roue?.(i)) this.pose(i, R.noir, tr[q + i * 4]! / 252 * k, .4);
      if (h) this.filet(e, im);
    }
    if (e.tetes && e.vue === 'haut') this.gens(e, rm, true);
    this.sortir();
  }

  /** Personne au bord : le vent, toutes les dix ou douze secondes. Ce qu'il y a depuis la dernière risée (s), son numéro. */
  private vent(t: number): [number, number] { const T = 11.3, n = Math.floor(t / T); return [t - (n + .1 + .25 * ((n * .618034 + .3) % 1)) * T, n]; }
  /** Où se voit un point du conduit, vu de tout en haut (mêmes mesures que tools/rooms/rond.ts). */
  private voir(im: number, X: number, Y: number, z: number): [number, number] { const o = souffle(VUES.haut, im), r = VUES.haut.r; return [CENTRE.x + r * ((X - o.ex) / (z - o.h) + o.ex), CENTRE.y + r * ((Y - o.ey) / (z - o.h) + o.ey)]; }
  /** Une risée pousse la roue d'un cran, elle revient ; le reste du temps elle tremble à peine. Peint ses rayons, et dit lesquels ne plus prendre dans l'image cuite. */
  private roue(e: Etat, im: number, k: number): (i: number) => boolean {
    const [u, n] = this.vent(e.t), tourne = u > 0 ? .27 * doux(0, .5, u) * Math.exp(-u / 2.4) * Math.cos((u - .55) * 2.7) * (n % 2 ? 1 : -1) : 0, a = .5 + 3 * (tourne + .008 * Math.sin(e.t * .8));
    const [cx, cy] = this.voir(im, -.1, -.15, .955), g = VUES.haut.r / .955, R0 = .386 * g, moyeu = .078 * g, dans = (x: number, y: number) => { const r = Math.hypot(x + .5 - cx, y + .5 - cy); return r < R0 && r > moyeu; };
    for (let y = Math.floor(cy - R0); y <= cy + R0; y++) for (let x = Math.floor(cx - R0); x <= cx + R0; x++) {
      if (!dans(x, y)) continue; let m = 0; for (let q = 0; q < 4; q++) { const X = x + .25 + .5 * (q & 1) - cx, Y = y + .25 + .5 * (q >> 1) - cy; if (Math.abs(Math.sin(Math.atan2(-Y, X) * 3 + a)) * Math.hypot(X, Y) / 3 < .0145 * g) m++; } if (m > 1) this.pose(y * W + x, R.noir, .12 * k, .4);
    }
    return i => dans(i % W, i / W | 0);
  }
  /** Ce que la risée a décollé de la poutre : les grains tombent vers nous l'un derrière l'autre, donc s'écartent du milieu, et s'étirent. */
  private filet(e: Etat, im: number) {
    const [u] = this.vent(e.t); for (let q = 0; q < 22; q++) {
      const v = u - .3 - q * .11 - (q * .37 % .25), l = v / (2.7 + .9 * (q * .618 % 1)); if (v <= 0 || l >= 1) continue; const f = l * l, t = (.42 + .34 * (q * .43 % 1)) * Math.min(1, v * 4) * (1 - doux(.75, 1, l));
      for (let d = 0; d < 1 + 3 * f; d++) { const [x, y] = this.voir(im, -.12 + .05 * (q * .618 % 1) + .06 * l * Math.sin(l * 4 + q * .4), .37 + .02 * (q % 3), .915 - .5 * f - .004 * d), i = Math.floor(y) * W + Math.floor(x); if (x > 0 && x < W && i > 0 && i < N) this.pose(i, R.lisere, t * (1 - .2 * d), 0); }
    }
  }

  /** Quelques brins au bord du vide, en éventail ; l'air les remue à peine. Un trait d'un pixel, sans escalier double. */
  private herbes(e: Etat, rm: number) {
    const g = rm / VUES[e.vue].r, b = this.bords[e.vue], bas = e.vue === 'bas', r = des(77), clair = e.jour * (1 - e.bronze) * .06 + e.nuit * .1 + e.aube * .3;
    for (const [a0, n, l0, penche] of bas ? TOUFFES.slice(0, 3) : TOUFFES) for (let k = 0; k < n; k++) {
      const ev = n > 1 ? k / (n - 1) * 2 - 1 : 0, l = l0 * (bas ? .95 : 1.3) * (1 - .35 * Math.abs(ev)) * (.8 + .4 * r()), a = (a0 + ev * n * (bas ? 1.15 : .6) + 360) % 360, ra = a * Math.PI / 180, vent = Math.sin(e.t * .9 + a0 + ev) * .07, pli = penche - ev * .55 + (r() - .5) * .12 + vent, r0 = b[Math.floor(a)]! * g + 1.5, dx = -Math.cos(ra), dy = -Math.sin(ra), dore = e.soleil.k > 0 && Math.cos(ra - e.soleil.a) > .2;
      const pts: number[] = []; for (let q = 0; q <= l * 2; q++) { const u = q / (l * 2), x = Math.floor(CENTRE.x - dx * r0 + dx * l * u - dy * pli * l * u * u), y = Math.floor(CENTRE.y - dy * r0 + dy * l * u + dx * pli * l * u * u), i = y * W + x; if (pts[pts.length - 1] !== i) pts.push(i); }
      for (let q = 0; q < pts.length; q++) { const i = pts[q]!, p = pts[q - 1], s = pts[q + 1]; if (p !== undefined && s !== undefined && Math.abs(p % W - s % W) === 1 && Math.abs(Math.floor(p / W) - Math.floor(s / W)) === 1) { pts.splice(q--, 1); continue; } const u = q / pts.length; if (i > 0 && i < N) this.pose(i, bas ? R.noir : dore && u > .3 ? R.plein : R.mousse, bas ? .1 + clair : dore && u > .3 ? .35 + .4 * u * e.soleil.k : clair * (.5 + .9 * u), 0); }
    }
  }

  private ciel(e: Etat, rm: number) {
    const R1 = Math.ceil(rm * 1.12), cx = CENTRE.x, cy = CENTRE.y, c = this.p.ciel, x0 = cx - R1, x1 = cx + R1, y0 = Math.max(0, cy - R1), y1 = Math.min(H, cy + R1);
    if (e.nuit > 0 || e.aube > 0) {
      const a = e.t * .0065, ca = Math.cos(a), sa = Math.sin(a), pale = doux(.02, .5, e.aube), montee = doux(.1, 1, e.aube), csa = Math.cos(e.soleil.a), ssa = Math.sin(e.soleil.a), r2 = R1 * R1, tour = this.tour = (this.tour + 1) & 7, refaire = Math.abs(e.t - this.tVoie) > 2; this.tVoie = e.t; // le ciel tourne si lentement qu'on n'en refait qu'une ligne sur huit
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * W + x, X0 = x - cx, Y0 = y - cy, d2 = X0 * X0 + Y0 * Y0; if (d2 > r2) continue; if (refaire || (y & 7) === tour) { const X = X0 - POLE.x, Y = Y0 - POLE.y; [this.voieL[i], this.voieT[i]] = this.trainee(X * ca + Y * sa, Y * ca - X * sa); } const l = this.voieL[i]!, h = this.voieT[i]!, d = Math.sqrt(d2) / rm;
        const n = (.07 + l * .8 + .05 * d) * e.nuit, vers = -(X0 * csa + Y0 * ssa) / rm;
        // au matin les deux teintes de la nuit deviennent la même : le jour vient d'un côté, et le bleu tient de l'autre
        this.pose(i, h + TRAME[i]! * .3 > .55 ? R.ciel2 : R.ciel, n * (1 - pale) + pale * serre(.36 + .4 * vers + .1 * (d * d - .4) + .08 * montee, .02, .98), .9);
      }
      const seuil = 1 - e.nuit; for (const s of this.etoiles) {
        // les plus fortes percent d'abord ; le jour les reprend dans l'ordre inverse
        const f = serre((s.m - seuil * .9) * 3.2) * (1 - doux(s.m * .7 - .1, s.m * .7 + .25, e.aube)); if (f <= .02) continue;
        const x = Math.round(cx + POLE.x + s.x * ca - s.y * sa), y = Math.round(cy + POLE.y + s.x * sa + s.y * ca); if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const b = s.m * f * (.88 + .12 * Math.sin(e.t * s.v * 2 + s.p) + (s.m > .8 ? .06 * Math.sin(e.t * 9 * s.v + s.p * 3) : 0)), i = y * W + x; this.eclat(i, s.r, b, e.aube);
        if (s.peinte && e.ravive > 0) for (let d = 1; d < 2 + 4 * e.ravive; d++) for (const j of [d, -d, d * W, -d * W]) if (i + j > 0 && i + j < N) this.eclat(i + j, R.or, (.95 - d * .13) * e.ravive, e.aube);
        if (s.m > .7) for (const d of [1, -1, W, -W]) this.eclat(i + d, s.r, b * (s.m > .87 ? .52 : .3), e.aube); if (s.m > .95) for (const d of [2, -2, 2 * W, -2 * W]) if (i + d > 0 && i + d < N) this.eclat(i + d, s.r, b * .3, e.aube);
      }
      if (e.aube > 0) this.nuages(e, rm);
      if (e.filante > 0 && e.filante < 1) this.filer(e.filante);
      if (e.corbeau > 0 && e.corbeau < 1) this.passereau(e, rm);
    } else for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = ((y - cy + 80) * c.w + (x - cx + 80)) * 4 + 2, t = x - cx + 80 >= 0 && x - cx + 80 < 160 && y - cy + 80 >= 0 && y - cy + 80 < 160 ? c.data[k]! / 255 : 0; this.pose(y * W + x, R.ciel, t * (.25 + .75 * e.jour), .8); }
    if (e.vue === 'bas' && e.corbeau > 0 && e.corbeau < 1) this.oiseau(e, rm);
  }
  /** Les nuages du matin : deux étages qui ne vont pas à la même vitesse. D'abord un voile bleu nuit, le bord pris par les étoiles, puis le feu par en dessous, puis de la crème. */
  private nuages(e: Etat, rm: number) {
    const c = this.p.nuages, S = c.w, d = c.data, R1 = Math.ceil(rm * 1.02), la = doux(0, .22, e.aube), bas = doux(2.75, 1.7, e.soleil.a), csa = Math.cos(e.soleil.a), ssa = Math.sin(e.soleil.a), feu = doux(.16, .62, e.aube), net = doux(.6, 1, la), flou = .04 + .2 * (1 - la);
    for (let n = 0; n < 2; n++) {
      const v = n ? .62 : .2, ox = Math.round(160 - (e.t - MATIN) * v * .9), oy = Math.round(160 + (e.t - MATIN) * v * .36), force = n ? 1 : .92, premier = doux(n ? .24 : .1, n ? .72 : .5, e.aube);
      for (let Y = -R1; Y <= R1; Y++) { const y = CENTRE.y + Y, V = Y + oy; if (y < 0 || y >= H || V < 0 || V >= S) continue; for (let X = -R1; X <= R1; X++) {
        const U = X + ox; if (U < 0 || U >= S || X * X + Y * Y > R1 * R1) continue; const k = ((n * S + V) * S + U) * 4, m = d[k]! / 255; if (m < .1) continue; const i = y * W + CENTRE.x + X, tr = TRAME[i]!, f = m * force * la, c = serre((f - .34) / (2 * flou) + .5);
        // en naissant, il voile : le ciel et ses étoiles rejoignent peu à peu le bleu du nuage, qui ne prend leur place qu'une fois du même ton, grain après grain. Tramé d'emblée, il trouait la nuit de noir
        if (c <= 0) continue; if (c < .95 + (tr - .45) * net || f < .4 + .26 * tr - net) { if (net < 1) { const k = this.idx[i]!; this.idx[i] = serre(k + (3 - k) * c * (1 - net) + tr * .8 * c + .5 | 0, 0, TONS - 1); } continue; }
        const l = (d[k + 1]! * (1 - bas) + d[k + 2]! * bas) / 255, vers = -(X * csa + Y * ssa) / rm, nuit = (1 - premier) * (.7 + .3 * la) * (.13 + .2 * l + .4 * la * (1 - serre((m * force - .36) / .16)) ** 2);
        this.pose(i, R.nuage, serre((.1 + .16 * feu) + nuit + premier * (l ** .8 * (.62 + .16 * vers) + .1 * vers + (1 - m) * .12) - (n ? .05 : 0), .02, 1), .5);
      } }
    }
  }
  /** Une seule étoile qui file, longue et fine, et la trace qu'elle laisse un instant. */
  private filer(k: number) {
    const u = Math.min(1, k * 1.7), mort = doux(.55, 1, k); for (let q = 0; q < 46; q++) { const s = u - q / 74; if (s < 0) break; const x = Math.round(CENTRE.x - 34 + 74 * s), y = Math.round(CENTRE.y - 71 + 27 * s); this.eclat(y * W + x, q < 2 ? R.blanche : R.bleue, (1 - q / 46) ** 1.3 * (1 - mort) * (q < 2 ? 1 : .82), 0); }
  }
  private readonly voieL = new Float32Array(N); private readonly voieT = new Float32Array(N); private tVoie = -99; private tour = 0;
  private eclat(i: number, r: number, t: number, jour: number) { const k = Math.min(TONS - 1, Math.round(t * (TONS - 1))); if (this.rmp[i]! >= R.blanche && this.rmp[i]! <= R.or ? this.idx[i]! < k : k > this.idx[i]! * (.55 + jour)) { this.rmp[i] = r; this.idx[i] = k; } }

  // ───── ceux qui sont venus ─────
  /** Les corps sont derrière la margelle ; les avant-bras, les mains et les cloches posées, dessus. */
  private gens(e: Etat, rm: number, dessus: boolean) {
    const au = e.aube, g = rm / VUES.haut.r, bords = this.bords.haut, nu = 1 - au, clarte = .94 * doux(.08, .72, au);
    for (let n = 0; n < PLACES.length; n++) {
      const q = PLACES[n]!, h = (n * .618034) % 1, [pose, ote, cote] = this.trajet(n, e, h); if (ote >= 1) continue;
      const an = q.a * Math.PI / 180, rot = sens(q), haut = PIED * q.px, bord = bords[((Math.round(q.a) % 360) + 360) % 360]! * g + 1, ray = bord + q.recul + ote * q.px * 2.4, X0 = CENTRE.x + Math.cos(an) * ray + Math.sin(rot) * haut, Y0 = CENTRE.y + Math.sin(an) * ray - Math.cos(rot) * haut;
      // l'oeil trouve d'abord le bronze, puis les visages l'un après l'autre, et jamais tout à fait
      const k = doux(q.vu * .62, q.vu * .62 + .38, e.visages) * q.fond, kc = doux(q.vu * .3, q.vu * .3 + .3, e.visages) * q.fond, T = 3.4 + h * 1.3, im = pose || (Math.sin(e.t * TAU / T + h * 9) > .25 ? 1 : 0), vue = this.pleins[n * IMAGES + im]!, o = vue.length ? vue : this.pleins[n * IMAGES]!, clos = (e.t / (8.5 + 4 * h) + h * 5) % 1 < .018, x0 = Math.round(X0 + Math.cos(rot) * cote) - CASE / 2, y0 = Math.round(Y0 + Math.sin(rot) * cote) - CASE / 2;
      // le liseré vient des étoiles, puis du côté d'où monte le jour
      const lis = Math.max((.3 + .5 * e.nuit) * (1 - doux(0, .5, au)), (.3 + .62 * doux(-.7, .9, Math.cos(an - e.soleil.a))) * doux(.22, .55, au)), o0 = .05 + .1 * e.nuit;
      for (let j = 0; j < o.length; j += 6) {
        if (dessus && o[j + 5] !== 1) continue; const x = x0 + o[j]!, y = y0 + o[j + 1]!; if (x < 0 || y < 0 || x >= W || y >= H) continue;
        let r = o[j + 2]!; const li = (o[j + 3]! >> 4) / 15, pl = (o[j + 3]! & 15) / 15, ma = o[j + 4]! / 252; if (r === R.oeil && (clos || k < .35)) r = R.cil;
        const froid = doux(.12, .75, li) * lis, t = r === R.oeil ? (.35 + .4 * k) * (1 - .5 * au) : pl * (o0 + .54 * (r === R.cloche ? kc : k)) * nu + Math.min(ma * clarte, r === R.peau ? .8 : 1);
        if (froid > .16 && froid > t * (.9 - .5 * au) && r !== R.oeil && r !== R.creux) this.pose(y * W + x, R.lisere, froid, .5); else this.pose(y * W + x, r, t, .4);
      }
      const b = this.bouches[n]; if (dessus && q.buee && pose < DEPART && b) this.buee(e, x0 + b[0], y0 + b[1], rot, h);
    }
  }
  /** Où il en est : image, à quelle distance du bord (0 : à sa place, 1 : derrière la pierre), à combien de px de côté. On n'avance qu'en marchant, le poids d'un pied sur l'autre. */
  private trajet(n: number, e: Etat, h: number): [number, number, number] {
    const q = PLACES[n]!, a = ARRIVEES[q.id]!, d = DEPARTS[q.id]!, u = e.venus * VENIR - a.de, s = e.partis * PARTIR - d.de, large = q.px * .6; if (u <= 0) return [0, 1, 0];
    if (s > 0) { const p = suivre(d.suite, s); return p ? [DEPART + p[0], p[1], p[1] * large * d.vers] : [0, 1, 0]; }
    const [pose, cote] = this.geste(n, e, h), p = suivre(a.suite, u); if (!p) return [pose, 0, cote];
    const loin = 1 - p[1], pas = a.suite.filter(t => t[2]).length; return [DEPART + p[0], loin, cote + loin * large * a.vers + 1.4 * Math.sin(Math.PI * p[1] * pas)];
  }
  /** Un souffle dans le froid : il éclaire à peine ce qu'il y a derrière. */
  private buee(e: Etat, x: number, y: number, rot: number, h: number) {
    const T = 6.4 + h * 2.6, u = ((e.t + h * 17) % T) / 2.1; if (u >= 1) return; const r = 1.4 + 3.4 * u, d = 1 + 8 * u ** .8, a = rot - .5 + h * .5, cx = x + Math.sin(a) * d, cy = y - Math.cos(a) * d, f = Math.sin(Math.PI * u ** .7) * .85;
    for (let Y = Math.floor(cy - r); Y <= cy + r; Y++) for (let X = Math.floor(cx - r); X <= cx + r; X++) { const i = Y * W + X, q = 1 - Math.hypot(X + .5 - cx, Y + .5 - cy) / r; if (q <= 0 || i < 0 || i >= N) continue; const k = q * f * 2.6 + TRAME[i]! * 1.1; if (k > .5) this.idx[i] = Math.min(TONS - 3, this.idx[i]! + (k > 1.4 ? 2 : 1)); }
  }
  /** Image du geste en cours (0 : il ne fait que respirer), et de combien il est à côté de sa place. Un seul bouge à la fois : le geste d'habitude attend que les autres aient fini. */
  private geste(n: number, e: Etat, h: number): [number, number] {
    const q = PLACES[n]!, s = e.t - VEILLE, i = VEILLEE.findIndex(g => g.id === q.id), g = VEILLEE[i]; if (e.salue === n) return [e.salut < 0 ? 0 : e.salut > .13 && e.salut < 1.25 ? SALUT + 1 : SALUT, g?.avant && s < g.de ? g.avant.px : 0];
    if (g && e.aube <= 0) { const a = g.avant; if (a && s < g.de) return [a.image, a.px]; const p = s >= g.de && suivre(g.suite, s - g.de); if (p) return [p[0], a ? a.px * (1 - p[1]) : 0]; }
    if (!q.boucle || e.salue >= 0 || e.aube <= 0 && VEILLEE.some(v => s >= v.de && s < v.de + v.suite.reduce((a, [, d]) => a + d, 0))) return [0, 0]; return [(e.t * .083 + h) % 1 > .62 && Math.floor(e.t * 1.3) % 2 ? 2 : 0, 0];
  }
  /** pixels pleins de chaque image : x, y, matière, liseré et plans, clarté du matin, devant la pierre */
  private readonly pleins: Uint8Array[] = [];
  private readonly bouches: [number, number][] = [];
  private detourer(): Uint8Array[] {
    const s = this.p.gens, l: Uint8Array[] = []; for (let n = 0; n < PLACES.length + GUETTEURS.length; n++) for (let c = 0; c < IMAGES; c++) { const o: number[] = []; if ((n + 1) * CASE <= s.h) for (let y = 0; y < CASE; y++) for (let x = 0; x < CASE; x++) { const j = ((n * CASE + y) * s.w + c * CASE + x) * 4; if (!c && (s.data[j + 3] === 254 || s.data[j + 3] === 193)) this.bouches[n] = [x, y]; if (s.data[j + 3]) o.push(x, y, MAT[s.data[j + 2]! >> 3]!, s.data[j]!, s.data[j + 1]!, s.data[j + 3]! < 230 ? 1 : 0); } l.push(Uint8Array.from(o)); } return l;
  }

  /** La grande cloche avance sur la bouche du puits. De loin, on la voit arriver couchée, puis se redresser ; la nuit, de près, seulement s'écarter. */
  private bronze(e: Etat, rm: number) {
    const bas = e.vue === 'bas', p = bas ? this.p.cloche : this.p.clocheh, C = p.w, k = e.bronze; let n = 0, dx: number, dy: number;
    if (bas) { while (n < CLOCHE.images - 1 && AVANCEES[n + 1]! < k) n++; if (n < CLOCHE.images - 1 && k - AVANCEES[n]! > AVANCEES[n + 1]! - k) n++; const u = axeVu(route(k), .6), v = axeVu(route(AVANCEES[n]!), .6); dx = Math.round((u.x - v.x) * rm); dy = Math.round((u.y - v.y) * rm); }
    else { n = Math.round(k * (CLOCHE.imagesH - 1)); const u = axeVu(retrait(k), 0); dx = Math.round(u.x * rm); dy = Math.round(u.y * rm); }
    // le bronze reste un métal tant qu'il reste du ciel ; il ne s'éteint qu'avec le dernier croissant
    // le battant s'efface avant la lèvre : la dernière chose qu'on voit, c'est le croissant, pas une pastille au milieu du noir
    const L = e.jour * (.16 + .84 * (1 - k) ** .55), battant = bas ? 1 - .72 * doux(.66, .9, k) : 1, nuit = bas ? 0 : e.nuit, x0 = CENTRE.x - C / 2 + dx, y0 = CENTRE.y - C / 2 + dy, d = p.data, R0 = rm * .98;
    for (let y = Math.max(0, -y0, Math.floor(CENTRE.y - R0) - y0); y < C && y0 + y < Math.min(H, CENTRE.y + R0); y++) for (let x = Math.max(0, Math.floor(CENTRE.x - R0) - x0); x < C && x0 + x < CENTRE.x + R0; x++) {
      const j = ((n * C + y) * C + x) * 4; if (!d[j + 3]) continue; const fil = d[j]! / 255, v = d[j + 1]! / 255, m = d[j + 2]! >> 4;
      this.pose((y0 + y) * W + x0 + x, m === 2 ? R.dore : m === 3 ? R.dedans : m === 4 ? R.fer : R.bronze, bas ? (v * 1.12 + fil * .5) * L * (m === 4 ? battant : 1) : .05 + (v * .34 + fil * .4) * nuit, .55);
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

  /** Ceux du soir, penchés sur la margelle à contre-jour. Ils tirent la cloche par les anses, une main puis l'autre ; quand elle se redresse, ils lâchent la corde et tendent les mains pour recevoir sa lèvre. L'une de leurs cloches est fêlée, on voit le ciel au travers. */
  private guetteurs(e: Etat, rm: number) {
    const src = this.p.bas.data, k = e.bronze, clair = e.jour * (1 - k * .55), g = rm / VUES.bas.r, bords = this.bords.bas, libre = (i: number) => !(src[i * 4 + 2]! >> 4), bout = axeVu(route(k), 2.02), tx = CENTRE.x + bout.x * rm, ty = CENTRE.y + bout.y * rm;
    const jete = doux(.02, .07, k), lache = doux(.54, .585, k), tire = Math.hypot(bout.x, bout.y) * rm * (bout.x * Math.cos(CLOCHE.cap) + bout.y * Math.sin(CLOCHE.cap) < 0 ? -1 : 1);
    GUETTEURS.forEach((q, n) => {
      const p = doux(q.vient, q.vient + .6, e.cloches); if (p <= 0) return; const an = q.a * Math.PI / 180, rot = sens(q), cr = Math.cos(rot), sr = Math.sin(rot), ray = bords[(Math.round(q.a) + 360) % 360]! * g + 1 + q.recul + (1 - p) * q.px * 2.6, px = CENTRE.x + Math.cos(an) * ray, py = CENTRE.y + Math.sin(an) * ray, x0 = Math.round(px + sr * PIED * q.px) - CASE / 2, y0 = Math.round(py - cr * PIED * q.px) - CASE / 2, o = this.pleins[(PLACES.length + n) * IMAGES + (Math.sin(e.t * 1.5 + n * 2) > .2 ? 1 : 0)]!;
      for (let j = 0; j < o.length; j += 6) {
        const x = x0 + o[j]!, y = y0 + o[j + 1]!, i = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || !libre(i)) continue; const r = o[j + 2]!, li = (o[j + 3]! >> 4) / 15, pl = (o[j + 3]! & 15) / 15;
        if (r === R.creux && q.id === 'fele') this.pose(i, R.ciel, .62 * clair, .2); else if (li > .25) this.pose(i, r === R.cloche ? R.dore : R.cape, .3 + clair * .5 * li, .2); else this.pose(i, r === R.cloche ? R.bronze : R.cape, r === R.cloche ? .1 + clair * .5 * pl : .08 + clair * .3 * pl, .2);
      }
      if (p < .6 || jete <= 0 || lache >= 1 || k > .6) return;
      // sa corde, de la hanche aux anses ; lancée au début, reprise à la fin
      const ici = (u: number, v: number): [number, number] => [px + (u * cr + v * sr) * q.px, py + (u * sr - v * cr) * q.px], [hx, hy] = ici(0, .3), lx = tx - hx, ly = ty - hy, l = Math.hypot(lx, ly), ux = lx / l, uy = ly / l, long = l * jete * (1 - lache), mou = (e.gant > 0 ? 3 * Math.min(1, e.gant * 2) : 0) + 6 * lache;
      for (let s = 0; s < long; s += .5) { const c = mou * Math.sin(Math.PI * s / l), i = Math.round(hy + uy * s + c * .6) * W + Math.round(hx + ux * s - c * .3); if (libre(i)) this.pose(i, R.dore, (Math.floor(s + tire) % 4 < 2 ? .34 : .16) + .1 * clair, 0); }
      // deux poings : l'un vient avec la corde pendant que l'autre va la reprendre plus loin
      const pas = 1.05 * q.px; for (const [b, cote] of [[0, -1], [1, 1]] as const) {
        if (n === 0 && b === 1 && e.gant > 0) continue; const f = (((tire / pas + n * .37) * .5 + b * .5) % 1 + 1) % 1, prend = f < .5, d = Math.min(l - 3, (1.75 - (prend ? f * 2 : 1 - (f - .5) * 2) * 1.05) * q.px), leve = prend ? 0 : Math.sin((f - .5) * TAU) * 2.4 * cote, fx = hx + ux * d - uy * leve, fy = hy + uy * d + ux * leve, [ex, ey] = ici(cote * .62, .62);
        this.trait(ex, ey, fx - ux * 2.5, fy - uy * 2.5, 3, R.cape, .16 + .2 * clair, libre); this.poing(Math.round(fx), Math.round(fy), clair, libre);
      }
    });
    // la lèvre arrive : des mains ouvertes l'attendent, la touchent, et reculent avec elle
    const { d, tau } = route(k), cx = Math.cos(CLOCHE.cap), cy = Math.sin(CLOCHE.cap), petit = Math.cos(tau); if (k > .56) MAINS.slice(0, -1).forEach((m, n) => {
      const an = m.a * Math.PI / 180, vx = Math.cos(an), vy = Math.sin(an), bord = bords[(m.a + 360) % 360]! * g; let r = bord; for (; r > 0; r -= .5) { const X = vx * r / rm, Y = vy * r / rm, le = X * cx + Y * cy + d * .97, tr = -X * cy + Y * cx; if ((le / petit) ** 2 + tr * tr < .97) break; }
      const vient = doux(.56 + n * .006, .6 + n * .008, k), tend = Math.min(bord - r + 2.5, 21), part = doux(8, 3.5, bord - r), avance = tend * vient * (1 - part) - 5 * part; if (avance < -4) return; this.main(n, CENTRE.x + vx * (bord - avance), CENTRE.y + vy * (bord - avance), clair, libre);
    });
    // celle qui dit d'attendre
    if (e.gant > 0) { const n = MAINS.length - 1, m = MAINS[n]!, an = m.a * Math.PI / 180, bord = bords[(m.a + 360) % 360]! * g, r = bord - 29 * doux(0, 1, e.gant) - (e.gant >= 1 && Math.sin(e.t * 1.5) > .2 ? 1 : 0); this.main(n, CENTRE.x + Math.cos(an) * r, CENTRE.y + Math.sin(an) * r, clair, libre); }
  }
  /** Une main cuite, le bout des doigts en (x, y), cernée d'ombre pour se détacher du bronze comme du ciel. */
  private main(n: number, x: number, y: number, clair: number, libre: (i: number) => boolean) {
    const p = this.p.mains, C = CASE_MAIN, d = p.data, x0 = Math.round(x) - C / 2, y0 = Math.round(y) - C / 2, plein = (u: number, v: number) => u >= 0 && v >= 0 && u < C && v < C && d[((n * C + v) * C + u) * 4 + 3]! > 0;
    for (let v = 0; v < C; v++) for (let u = 0; u < C; u++) {
      const X = x0 + u, Y = y0 + v, i = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || !libre(i)) continue; const j = ((n * C + v) * C + u) * 4;
      if (!d[j + 3]) { if (plein(u - 1, v) || plein(u + 1, v) || plein(u, v - 1) || plein(u, v + 1)) this.pose(i, R.noir, .06, 0); continue; }
      const li = (d[j]! >> 4) / 15, pl = (d[j]! & 15) / 15; this.pose(i, d[j + 2] === 2 ? R.cape : R.bande, d[j + 2] === 2 ? .1 + clair * (.3 * pl + .3 * li) : .14 + clair * (.42 * pl + .3 * li), .2);
    }
  }
  private poing(x: number, y: number, clair: number, libre: (i: number) => boolean) {
    ['.oo..', '#++#.', '+#+#o', '#+#+.', '.##..'].forEach((l, b) => { for (let a = 0; a < 5; a++) { const c = l[a]!, i = (y + b - 2) * W + x + a - 2; if (c !== '.' && i > 0 && i < N && libre(i)) this.pose(i, R.bande, c === '#' ? .16 : (c === 'o' ? .4 : .28) + .3 * clair, 0); } });
  }
  /** Une manche : un trait large, clair d'un côté. */
  private trait(x0: number, y0: number, x1: number, y1: number, l: number, r: number, t: number, libre: (i: number) => boolean) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2), dx = (x1 - x0) / (n || 1), dy = (y1 - y0) / (n || 1), m = Math.hypot(dx, dy) || 1; for (let s = 0; s <= n; s++) for (let c = 0; c < l * 2; c++) { const q = (c + .5) / 2 - l / 2, i = Math.floor(y0 + dy * s + dx / m * q) * W + Math.floor(x0 + dx * s - dy / m * q); if (i > 0 && i < N && libre(i)) this.pose(i, r, t * (c < 2 ? 1.7 : 1), 0); }
  }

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
    const a = e.vue === 'bas' ? SOIR : NUIT, b = JOUR, au = e.vue === 'bas' ? 0 : q(e.aube), k = doux(0, .9, au), pal = this.pal, k1 = doux(.04, .5, au), k2 = doux(.55, 1, au);
    for (const [n, r] of Object.entries(R) as [keyof typeof R, number][]) {
      const x = a[n] ?? commun[n] ?? NUIT[n], n2 = n === 'ciel2' ? 'ciel' : n, y = b[n2] ?? commun[n] ?? x, m = ROSE[n2]; if (!x || !y) continue;
      for (let i = 0; i < TONS * 3; i++) pal[r * TONS * 3 + i] = m ? x[i]! + (m[i]! - x[i]!) * k1 + (y[i]! - m[i]!) * k2 : x[i]! + (y[i]! - x[i]!) * k;
    }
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
