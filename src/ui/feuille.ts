/**
 * LA FEUILLE, EN PLEIN ÉCRAN. Le héros la tient, puis il ouvre son livre dans l'herbe : ce qu'on voit est ce qu'il a sous les yeux. Le lieu commande et tient le reste, comme pour le registre.
 * Le dessin est dans page.ts, le livre dans reliure.ts, la lumière est celle du registre : toujours devant la feuille, jamais derrière.
 */
import type { AudioEngine } from '../core/types';
import { Buf, clamp, easeOut, fbm, hash, hex, mix, noise, ramp, smooth, tone, blendOpaque, type Ouvrage } from './gfx';
import { PAGE_H, PAGE_W } from './ink';
import { ENFANT, fairePeindre, feuilleArrachee } from './page';
import { entiers, NIVEAUX, relier, TRAME } from './registre';
import { dechirure, faireCouverture, faireFeuille, faireGarde } from './reliure';

export interface Feuille {
  /** `yield* f.joue()` : rend la main quand l'image s'est retirée */
  joue(): Generator<number | (() => boolean), void, void>;
  /** l'image cache tout ce qu'il y a dessous : c'est là que le lieu change ce qu'on ne doit pas voir changer */
  readonly plein: boolean;
  ferme(): void;
}
/** Sans interface (essais, lieu joué à blanc). */
export const feuilleMuette = (): Feuille => ({ *joue() { yield 0; }, plein: false, ferme() {} });

const VW = 480, VH = 270, GX = 240, TOP = 25, NUIT = hex('0c0716'), CHAUD = hex('ffd890'), HERBE = ramp('2a1630 4a2a3a 7c4e48 b4845e deb67c f6dca4');
/** s : on descend du cerf-volant au visage, on le regarde, on recule, le livre monte, elle va vers lui, elle y est, elle s'en décolle, elle s'en va, ce qui reste */
const T = { bas: .5, visage: 3.5, recule: 5.5, large: 7, livre: 6.3, ouvert: 7.7, vers: 7.9, la: 10.4, reflet: 10.7, decolle: 12.4, glisse: 13.3, partie: 14.6, fin: 16 };
/** Où est la feuille : son milieu à l'écran, pixels par point, angle. */
interface Pose { x: number; y: number; s: number; a: number }
const HAUT: Pose = { x: 224, y: 262, s: 2, a: -.02 }, FACE: Pose = { x: 206, y: 101, s: 2, a: 0 }, PRES: Pose = { x: 396, y: 143, s: 1, a: .075 }, LA: Pose = { x: GX + PAGE_W / 2, y: TOP + PAGE_H / 2, s: 1, a: 0 };
const entre = (a: Pose, b: Pose, k: number): Pose => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), s: mix(a.s, b.s, k), a: mix(a.a, b.a, k) });
let papier: { pres: Buf; loin: Buf; sol: Buf; cuir: Buf; garde: Buf; jour: Uint8Array } | null = null;

export class FeuillePleine implements Feuille {
  private readonly buf = new Buf(); private readonly chantier: Ouvrage; private pret = false; private livre!: Buf; private k = 0; private t = -1; private temps = 0;
  constructor(private readonly audio: AudioEngine, private readonly premiere: () => Buf) { this.chantier = this.batir(); }
  private *batir(): Ouvrage {
    papier ??= yield* fairePapier(); this.livre = yield* relier(papier.cuir, papier.garde, this.premiere(), c => c);
  }
  *joue(): Generator<number | (() => boolean), void, void> { yield () => this.pret; this.t = 0; yield () => this.t < 0; }
  get plein() { return this.k >= 1; }
  get visible() { return this.k > 0; }
  ferme() { this.t = -1; this.k = 0; }

  update(dt: number) {
    if (!this.pret) { const t = performance.now(); while (performance.now() - t < 4) if (this.chantier.next().done) { this.pret = true; break; } }
    this.temps += dt; if (this.t < 0) return; const de = this.t, passe = (a: number) => de <= a && this.t > a; this.t += dt; this.k = Math.min(clamp(this.t / T.bas), clamp((T.fin + .7 - this.t) / .7));
    if (passe(.05)) this.audio.sfx('page_tourne', { dry: true, gain: .6, rate: .92 }); if (passe(T.livre)) this.audio.sfx('livre_leve', { dry: true, gain: .7 }); if (passe(T.vers + .5)) this.audio.sfx('page_tourne', { dry: true, gain: .5, rate: .82 }); if (passe(T.glisse - .1)) this.audio.sfx('page_tourne', { dry: true, gain: .55, rate: 1.06 });
    if (this.t >= T.fin + .7) { this.t = -1; this.k = 0; }
  }
  private pose(): Pose {
    const t = this.t; if (t < T.recule) return entre(HAUT, FACE, smooth(T.bas, T.visage, t)); if (t < T.vers) return entre(FACE, PRES, smooth(T.recule, T.large, t));
    // elle ralentit à mesure qu'elle approche ; puis elle glisse d'elle-même, de son propre poids
    if (t < T.decolle) return entre(PRES, LA, easeOut((t - T.vers) / (T.la - T.vers))); const d = smooth(T.decolle, T.decolle + .35, t) * 1.4 + smooth(T.decolle + .5, T.glisse, t) * 3, g = Math.max(0, (t - T.glisse) / (T.partie - T.glisse));
    return { x: LA.x + d + 34 * g + 120 * g * g, y: LA.y + d * .7 + 14 * g + 270 * g ** 2.2, s: 1, a: .012 * d / 4.4 + .1 * g + .3 * g * g };
  }
  draw(out: Buf) {
    if (this.k <= 0 || !papier) return; const t = this.t, b = this.buf, P = papier, p = this.pose(); b.px.set(P.sol.px);
    if (t > T.livre) { const y = Math.round((1 - easeOut((t - T.livre) / (T.ouvert - T.livre))) * 256), x = GX - PAGE_W - 9; for (let j = 0; j < 5; j++) for (let X = x + 6; X < x + this.livre.w + 7; X++) b.blend(X, TOP - 7 + y + this.livre.h - 5 + j, NUIT, .4 - .07 * j); b.blit(this.livre, x, TOP - 7 + y); }
    this.poser(b, p); if (t > T.reflet && t < T.reflet + 1.3) this.reflet(b, (t - T.reflet) / 1.1);
    this.eclairer(b, P.jour); const { px } = b, k = this.k; if (k >= 1) { out.px.set(px); return; } for (let y = 0, i = 0; y < VH; y++) for (let x = 0; x < VW; x++, i++) if (k * 64 > TRAME[((y & 7) << 3) | (x & 7)]!) out.px[i] = px[i]!;
  }
  /** La feuille et son ombre. De travers ou en chemin, chaque pixel est la moyenne de ce qu'il couvre ; à plat, c'est le trait lui-même. */
  private poser(b: Buf, p: Pose) {
    const { pres, loin } = papier!, out = entiers(b), q = entiers(pres), l = entiers(loin), c = Math.cos(p.a) / p.s, n = Math.sin(p.a) / p.s, haut = 3 + 9 * smooth(0, .07, Math.abs(p.a)) + 8 * (p.s - 1), W = PAGE_W * 2, plat = p.s < 1.001 ? 64 * (1 - smooth(0, .012, Math.abs(p.a))) : p.s > 1.999 && Math.abs(p.a) < 1e-4 ? -1 : 0;
    const lit = (u: number, v: number) => (u < 0 || v < 0 || u >= PAGE_W || v >= PAGE_H ? 0 : q[((v * 2) | 0) * W + ((u * 2) | 0)]!), X0 = Math.round(p.x), Y0 = Math.round(p.y), e = .5 / p.s;
    for (let y = 0, i = 0; y < VH; y++) for (let x = 0; x < VW; x++, i++) {
      const dx = x - X0, dy = y - Y0, u = PAGE_W / 2 + dx * c + dy * n, v = PAGE_H / 2 + dy * c - dx * n; if (u < -20 || v < -20 || u > PAGE_W + 20 || v > PAGE_H + 20) continue;
      if (plat > TRAME[((y & 7) << 3) | (x & 7)]!) { const U = Math.round(u), V = Math.round(v), h = U < 0 || V < 0 || U >= PAGE_W || V >= PAGE_H ? 0 : l[V * PAGE_W + U]!; if (h) { out[i] = h; continue; } }
      else { const h = lit(u, v); if (h) { if (plat < 0) { out[i] = h; continue; } const h2 = lit(u + e, v) || h, h3 = lit(u, v + e) || h, h4 = lit(u + e, v + e) || h; out[i] = -16777216 | (((((h & 0xff00ff) >>> 2) & 0x3f003f) + (((h2 & 0xff00ff) >>> 2) & 0x3f003f) + (((h3 & 0xff00ff) >>> 2) & 0x3f003f) + (((h4 & 0xff00ff) >>> 2) & 0x3f003f)) & 0xff00ff) | ((((h >>> 8) & 255) + ((h2 >>> 8) & 255) + ((h3 >>> 8) & 255) + ((h4 >>> 8) & 255)) >> 2) << 8; continue; } }
      const o = haut / p.s; if (lit(u - o * .55, v - o)) out[i] = blendOpaque(out[i]!, NUIT, 104);
    }
  }
  /** Un même reflet descend le long de la déchirure : les huit traits passent d'un bord à l'autre. */
  private reflet(b: Buf, k: number) { const f = mix(-24, PAGE_H + 24, k); for (let y = 2; y < PAGE_H - 2; y++) { const d = 1 - Math.abs(y - f) / 24; if (d <= 0) continue; const w = Math.round(dechirure(y)); for (let i = -2; i <= 2; i++) b.blend(GX + w + i, TOP + y, CHAUD, d * (i ? .34 : .8)); } }
  /** La lampe est au-dessus de nous, un peu à gauche. Elle respire. */
  private eclairer(b: Buf, jour: Uint8Array) {
    const px = entiers(b), N = NIVEAUX, vif = Math.round(256 * (1 + (noise(this.temps * 4.3, 2, 9) - .5) * .13)); for (let y = 0, i = 0; y < VH; y++) for (let x = 0; x < VW; x++, i++) {
      const g = TRAME[((y & 7) << 3) | (x & 7)]!, d = px[i]!, l = ((jour[i]! * vif) >> 8) + ((g * 11) >> 5) - 11, n = (l < 0 ? 0 : Math.min(16, l >> 4)) * 3; px[i] = -16777216 | (((Math.imul(d & 0xff00ff, N[n]!) + N[n + 1]!) >>> 8) & 0xff00ff) | ((((d >>> 8) & 255) * N[n]! + N[n + 2]!) & 0xff00);
    }
  }
}
function* fairePapier(): Ouvrage<NonNullable<typeof papier>> {
  const l: Buf[] = []; for (const s of [2, 1]) { const f = yield* faireFeuille(0, s, true); yield* fairePeindre(f, s, [...ENFANT.trace, ...ENFANT.yeux], 1); yield; l.push(feuilleArrachee(f, s)); yield; }
  // l'herbe morte, couchée vers nous
  const sol = new Buf(); for (let y = 0; y < VH; y++) { for (let x = 0; x < VW; x++) sol.px[y * VW + x] = tone(HERBE, .42 + (fbm(x * .02, y * .035, 5, 3) - .5) * .5, x, y); if (y % 12 === 11) yield; }
  for (let i = 0; i < 9000; i++) { const x = hash(i, 1) * VW, y = hash(i, 2) * (VH + 14) - 14, n = 6 + hash(i, 3) * 9, p = (hash(i, 4) - .5) * .9 + (x - 200) / 900, c = HERBE[2 + Math.floor(hash(i, 5) * 3.99)]!; for (let k = 0; k < n; k++) { const X = Math.round(x + p * k), Y = Math.round(y + k * .8); b(sol, X + 1, Y, HERBE[1]!); if (X >= 0 && X < VW && Y >= 0 && Y < VH) sol.px[Y * VW + X] = c; } if (i % 300 === 299) yield; }
  const jour = Uint8Array.from({ length: VW * VH }, (_, i) => Math.round(255 * clamp(1.16 * Math.exp(-((Math.hypot(i % VW - 214, Math.floor(i / VW) + 26) / 285) ** 2)) + .1)));
  return { pres: l[0]!, loin: l[1]!, sol, cuir: yield* faireCouverture(), garde: yield* faireGarde(), jour };
}
const b = (s: Buf, x: number, y: number, c: number) => { if (hash(x, y, 7) < .5) s.set(x, y, c); };
