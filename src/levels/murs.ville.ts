/**
 * LA VILLE EN GRADINS, vue d'en bas : une image refaite quand la lampe ou les fenêtres changent.
 * Le peintre (tools/rooms/murs.ville.ts) donne à chaque pixel sa matière, sa clarté, son rang de maisons et la fenêtre la plus proche ; ici, on calcule où tombe l'ombre d'un rang
 * sur le suivant pour une lampe tenue à telle place et à telle hauteur. L'ombre des toits, des cheminées et des barreaux est donc juste à chaque pas, pour presque rien.
 * Aucun accès au navigateur : le même code dessine les aperçus dans Node.
 */
import type { DrawSprite, Pixels, Vec2 } from '../core/types';

export const VILLE = { w: 480, h: 206, rangs: 10, /** milieu de la colline */ cx: 250, /** la grille : son milieu, sa demi-largeur, un pilier, un barreau tous les `pas` */ grille: { x: 240, demi: 25, pilier: 15, pas: 7 } } as const;
const { w: W, h: H, rangs: RANGS } = VILLE, N = W * H, TONS = 16;
const BAYER = Float32Array.from([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], v => (v + .5) / 16 - .5);

/** Matières, dans l'ordre de RAMPES. */
export const Q = { ciel: 0, ocre: 1, rose: 2, bleu: 3, orange: 4, pierre: 5, tuile: 6, ardoise: 7, bois: 8, volet: 9, marche: 10, noir: 11, verre: 12, linge: 13, feuille: 14, vide: 15 } as const;
const RAMPES = [
  '08071a 0b0920 100c26 180f2c 221436 30193e 422044 582a48 70364a 8a464c a65c4e c07650 d49458 e4b066 f0cc80 f8e2a4',
  '0b0818 130e26 1c1534 281c42 38264e 4c3258 644060 7e5062 9a6262 b87a62 d09462 e4ae68 f0c678 f8da90 fcecb4 fff8d8',
  '0b0818 130d26 1d1334 2a1942 3c204e 522a56 6c365c 88445e a4545e c0685e d47e62 e4986c f0b27e f8ca98 fce0b8 fff4d8',
  '090818 100e28 181638 222048 2e2c58 3e3c66 525072 6a667e 847e88 a0968e baae94 d0c49c e2d6a8 f0e4ba f8f0d0 fffae8',
  '0b0818 140d24 201230 2e183c 442046 5e2a4a 7c384a 9a4848 b65a46 cc6e46 de864a eca054 f6ba68 fcd084 ffe4a8 fff4d0',
  '090818 100d26 181436 241e46 322a56 443864 5a4a70 725e7a 8c7684 a88f8c c2a894 d8c09e e8d4ac f4e4c0 fbf0d6 fffaec',
  '0a0716 120a22 1c0f2e 28143a 381a44 4c224c 622c50 7a3852 924652 aa5652 c06a54 d28258 e29c64 eeb678 f6ce94 fce4b8',
  '080816 0e0d22 151430 1e1e3e 282a4c 343858 424864 545a70 686e7c 808488 989a92 b0b09c c6c4a8 dad6b8 ece6cc faf6e4',
  '080614 0e0a1c 160e26 20132e 2c1a38 3a2240 4a2c46 5c384a 70464c 86564e 9c6852 b27e5a c69666 d8ae78 e8c890 f4e0b0',
  '070816 0b0f20 10172c 162138 1c2e46 223c52 2a4c5c 345e64 42726a 568670 709a76 8eae7e aec08a ccd29c e4e2b4 f6f0d0',
  '0a0919 130f2a 1e183c 2b234e 3c3060 50406e 68547a 826a84 9e828c b89a94 d0b29c e2c8a6 f0dab4 f8e8c8 fdf4de fffcf0',
  '050410 080616 0c081c 100b22 150e28 1a122e 201634 261a3a 2e2040 362746 40304c 4c3c52 5a4a5a 6c5c66 827276 9c8c8c',
  '06050f 160c1c 301624 52222a 7a342c a24c2e c66a32 e28a3c f4aa4c fcc662 ffda80 ffe8a0 fff2c0 fff8d8 fffcec ffffff',
  '0b0a1a 151230 221c46 32295a 463a6c 5e4f7c 78678a 948294 b09c9c c8b4a2 dccaaa eadcb6 f4e8c8 faf2dc fefaee ffffff',
  '060814 0a0e1c 0e1626 141f2e 1a2a36 22363c 2c4442 3a5446 4c664a 627850 7c8a58 989c64 b4ae76 ccc08e e0d4aa f2e8ca',
  '030209 040310 060415 08061a 0a071e 0c0922 0f0b27 120d2b 161030 1a1334 1f173a 241b3f 2a2046 31264c 392d53 42355a',
].map(s => s.split(' ').map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] as const));

/** Ce que l'image montre à un instant : le lieu l'écrit, le compositeur le lit. */
export interface EtatVille {
  /** abscisse de la lampe dans l'image, 0 basse .. 1 levée, sa force 0..1 */
  x: number; leve: number; force: number;
  /** la grille : 1 fermée, 0 grande ouverte */
  grille: number;
  /** clarté 0..1 de chaque groupe de fenêtres, dans l'ordre où elles répondent ; 255, tout en haut, n'en est pas : dans `murs` elle ne répond jamais, il faut attendre `foyer` */
  fenetres: Float32Array;
  /** braises d'avant, derrière les volets pas encore tirés : 0..1 par rang */
  veille: Float32Array;
  /** 0..1 : l'air au-dessus des toits, quand toute la ville est allumée */
  air: number;
}
export const ETAT_VILLE = (): EtatVille => ({ x: 240, leve: 0, force: 1, grille: 1, fenetres: new Float32Array(256), veille: new Float32Array(RANGS), air: 0 });
/** Deux planches de W x H. `a` : clarté, matière + 16 × rang, fenêtre la plus proche, plein. `b` : ce qu'elle lui donne, 255 vitre ou 128 quelqu'un devant ou 64 bois du volet, proximité de la colline pour le ciel. */
export interface PlanchesVille { a: Pixels; b: Pixels }

/** Distance de chaque rang à la lampe, la grille étant à 1 : l'ombre d'un barreau s'élargit d'autant. Et ce qui reste de la lampe à cette distance, basse. */
const LOIN = [1.7, 2.3, 3, 3.8, 4.6, 5.5, 6.4, 7.3, 8.2, 9], RESTE = [.92, .84, .74, .64, .55, .47, .4, .34, .29, .26];

export class Ville {
  /** couleurs vues, pour les aperçus dans Node : dans le jeu, le rendu les étalonne et `cuire` en tient compte */
  readonly vu = new Uint8ClampedArray(N * 4);
  private readonly geo: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) }; private readonly mat: Pixels = { w: W, h: H, data: new Uint8ClampedArray(N * 4) };
  private readonly alb: Pixels = { w: W, h: H, data: this.vu };
  private readonly pal = new Uint8ClampedArray(16 * TONS * 3);
  /** par rang et par colonne : hauteur de sa silhouette au-dessus de son pied, et son pied (y image) */
  private readonly haut: Float32Array[]; private readonly pied = new Float32Array(RANGS); private readonly vue = new Float32Array(RANGS); private readonly moyen = new Float32Array(RANGS);
  constructor(private readonly p: PlanchesVille, cuire: (r: number, g: number, b: number) => readonly [number, number, number] = (r, g, b) => [r, g, b]) {
    RAMPES.forEach((r, m) => r.forEach((c, t) => this.pal.set(cuire(...c), (m * TONS + t) * 3)));
    const a = p.a.data; for (let i = 0; i < N; i++) { const plein = a[i * 4 + 3]! ? 255 : 0; this.geo.data.set([128, 128, H - 1 - (i / W | 0), plein], i * 4); this.mat.data.set([255, 0, 0, plein], i * 4); this.vu[i * 4 + 3] = plein; }
    const tetes = Array.from({ length: RANGS }, () => new Float32Array(W).fill(H)), bas = new Float32Array(RANGS), n = new Float32Array(RANGS);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = a[(y * W + x) * 4 + 1]!; if (!a[(y * W + x) * 4 + 3] || (q & 15) === Q.ciel) continue; const r = q >> 4; if (tetes[r]![x] === H) tetes[r]![x] = y; }
    // le pied d'un rang est caché par celui de devant : on le prend au milieu de ce qu'on en voit
    for (let r = 0; r < RANGS; r++) { for (let x = 0; x < W; x++) { const y = r ? tetes[r - 1]![x]! : H; if (tetes[r]![x]! < y) { bas[r]! += y; this.vue[r]! += y - tetes[r]![x]!; n[r]!++; } } this.pied[r] = bas[r]! / Math.max(1, n[r]!); this.vue[r]! /= Math.max(1, n[r]!); }
    this.haut = tetes.map((t, r) => t.map(y => Math.max(0, this.pied[r]! + (r ? this.vue[r - 1]! * .4 : 0) - y)));
    for (let r = 0; r < RANGS; r++) { let s = 0, k = 0; for (const v of this.haut[r]!) if (v > 0) { s += v; k++; } this.moyen[r] = s / Math.max(1, k); }
  }
  private readonly bord = Array.from({ length: RANGS }, () => new Float32Array(W)); private readonly barre = Array.from({ length: RANGS }, () => new Float32Array(W));
  /** Pour chaque rang et chaque colonne : jusqu'où monte l'ombre (y image), et d'où descend celle de la grille (H : elle n'y est pas). */
  private ombres(e: EtatVille) {
    // au repos, l'ombre de la grille monte jusqu'en haut de la ville ; lampe levée, elle passe sous le premier toit
    const g = VILLE.grille, k = 1 - e.leve * 1.35, seuil = 34 + (H + 30 - 34) * e.leve ** .8, ferme = g.demi * e.grille;
    for (let r = 0; r < RANGS; r++) for (let x = 0; x < W; x++) {
      let h = 0; for (const [j, m, f] of [[r - 1, .72, 1.02], [r - 2, .5, .62]] as const) if (j >= 0) { const q = Math.round(e.x + (x - e.x) * m), l = this.haut[j]!; if (q >= 0 && q < W) h = Math.max(h, l[q]! / this.moyen[j]! * f); }
      this.bord[r]![x] = this.pied[r]! - h * this.vue[r]! * k * .92 + (k < 0 ? 40 : 0);
      const u = Math.abs(e.x + (x - e.x) / LOIN[r]! - g.x), pil = u > g.demi && u < g.demi + g.pilier, bar = u <= g.demi && u > g.demi - ferme && (g.demi - u + .5) % g.pas < 1.9; this.barre[r]![x] = pil ? seuil - 16 : bar ? seuil - 7 * Math.cos(u / g.demi * 1.5) : H * 2;
    }
  }
  composer(e: EtatVille): void { for (const _ of this.etapes(e)) void _; }
  /** La même image en deux moitiés, une par pas de jeu. `e` est lu au départ. */
  *etapes(e0: EtatVille): Generator<void, void, void> {
    const e: EtatVille = { ...e0, fenetres: this.fen.fill(0) }; this.fen.set(e0.fenetres); this.ombres(e); const a = this.p.a.data, b = this.p.b.data, o = this.vu, pal = this.pal, leve = e.leve, haut = e.air * .5 + .16 * leve * e.force, veille = Float32Array.from(e.veille, v => v * .3);
    const clair = Float32Array.from(RESTE, v => (v + (1.02 - v) * .9 * leve) * e.force * (1 + .12 * leve) * .82), fond = Float32Array.from(RESTE, (_, r) => .13 + .02 * r / RANGS + e.air * .1);
    for (let y = 0; y < H; y++) {
      if (y === 108) yield;
      for (let x = 0; x < W; x++) {
        const c = (y * W + x) * 4, q = a[c + 1]!, tr = BAYER[(y & 3) * 4 + (x & 3)]!; let mat = q & 15, t: number; const r = q >> 4;
        if (mat === Q.ciel) t = .05 + b[c + 2]! / 255 * haut * (x < 70 ? x / 70 : 1) + tr * .075; // à gauche, l'image finit au bord de la nuit du lieu
        else {
          const f = a[c + 2]!, genre = b[c + 1]!; let w = e.fenetres[f]!; if (f !== 255 && f % 5 < 2 && veille[r]! > w) w = veille[r]!;
          let l = (1.6 - (y - this.bord[r]![x]! + tr * 1.5)) / 3.2; l = l < 0 ? 0 : l > 1 ? 1 : l; if (l > 0) { const s = (y - this.barre[r]![x]! + 2) / 4; if (s > 0) l *= s > 1 ? 0 : 1 - s; } l *= clair[r]!;
          if (genre === 255) { mat = Q.verre; t = w > 0 ? .12 + w * (.4 + .24 * a[c]! / 255) + tr * .05 : l * .24; }
          else if (genre === 128) { mat = w > .12 ? Q.noir : Q.verre; t = w > .12 ? .14 : l * .24; }
          else t = a[c]! / 255 * (fond[r]! + l + b[c]! / 255 * w * .62 * (1 - (l > 1 ? 1 : l) * .75)) + tr * .055;
        }
        const n = t * TONS | 0, k = (mat * TONS + (n < 0 ? 0 : n > 15 ? 15 : n)) * 3; o[c] = pal[k]!; o[c + 1] = pal[k + 1]!; o[c + 2] = pal[k + 2]!;
      }
    }
  }
  private readonly fen = new Float32Array(256);
  /** `at` : son coin bas-gauche, au sol. */
  sprite(at: Vec2): DrawSprite { return { frame: { surface: { albedo: this.alb, geo: this.geo, mat: this.mat }, ax: 0, ay: H - 1 }, x: at.x, y: at.y }; }
}
