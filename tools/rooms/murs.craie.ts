/** LA SÉRIE À LA CRAIE : le même dessin, de la même main, dix fois. Le cerf-volant et le sourire ne changent jamais. */
import { DESSINS } from '../../src/levels/murs.room';
import type { Dessin } from '../../src/levels/murs.room';
import { Ink, oval, type Pt, type Tone } from '../../src/ui/ink';
import { Deco, hex, noise, rng } from './murs.pinceaux';

/** La craie accroche les bosses et saute les joints ; plus il en reste peu, plus le trait est maigre. */
class Craie extends Ink {
  private readonly traits = new Map<number, number>();
  constructor(private d: Deco, seed: number, private reste: number) { super(seed); }
  protected override point(x: number, y: number, t: Tone) {
    if (x < 0 || y < 0 || x >= this.d.w || !this.d.s.albedo.data[(y * this.d.w + x) * 4 + 3]) return; const us = 1 - this.reste; if (noise(x * .7, y * .7, 91) < (t === 0 ? .1 : t === 1 ? .26 : .48) + us * .2) return;
    const k = Math.min(1, (.8 + .5 * (noise(x * .08, y * .08, 92) - .5)) * (t === 0 ? 1.15 : t === 1 ? .85 : .5) * (1 - us * .22)); const i = y * this.d.w + x; this.traits.set(i, Math.max(k, this.traits.get(i) ?? 0));
  }
  /** Le mur est plus sombre au bord du trait : sans cela, une lampe toute proche avalerait la craie. */
  poser() {
    const { d, traits } = this, bord = new Set<number>(); for (const i of traits.keys()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]] as const) { const j = i + a + b * d.w; if (!traits.has(j)) bord.add(j); }
    for (const i of bord) d.shade(i % d.w, Math.floor(i / d.w), .6); for (const [i, k] of traits) { const x = i % d.w, y = Math.floor(i / d.w); d.tint(x, y, hex('fafaff'), Math.min(1, k * 1.15)); d.setMat(x, y, { emit: .12 * k }); }
  }
}
export function dessin(d: Deco, q: Dessin, sd: number) {
  const c = new Craie(d, sd, q.craie), a = q.age, H = q.h, r = 5.4 + a * .9, vieux = Math.max(0, a - .75) * 4, tr = { j: .3 + a * .12, taper: false, tone: 0 as Tone }, fin = { ...tr, tone: 1 as Tone };
  // le dos se courbe : tout ce qui est haut part vers le cerf-volant, donc vers la gauche
  const E = (l: readonly (readonly [number, number])[]): Pt[] => l.map(([u, z]) => [q.x + u - vieux * 11 * (z / H) ** 2, q.n - 1 - z]), cou = H - 2 * r - 2.6, ep = cou - 1.6, ourlet = Math.max(5.6, H * .15), le = 2.7 + a * 2.6, lo = 7.4 + a * 2.6, hz = H - r - 2.4;
  c.pen(E(oval(0, hz, r, r)), { ...tr, j: .1, straight: true }); // la tête
  for (const k of [-2, 2]) c.pen(E([[k - .4, hz + 2.2], [k - .4, hz + .8]]), { ...tr, j: 0 }); c.pen(E([[-2.7, hz - 1.4], [-1.6, hz - 2.5], [1.6, hz - 2.5], [2.6, hz - 1.4]]), { ...tr, j: 0, straight: true });
  if (vieux < .5) for (const [u, v, i, j] of [[-4.6, 3.4, -7, 5], [-2.6, 5, -4, 8], [0, 5.6, 0, 9], [2.4, 5, 4.4, 7.4], [4.8, 3, 7, 4]] as const) c.pen(E([[u, hz + v], [i, hz + j]]), { ...tr, j: 0 }); // les épis
  if (a > .15) { const l = (a - .1) * 17; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.pen(E([[s * (r - .4 + i * .7), hz + 2.4 - i], [s * (r + 1.2 + i * 1.1), hz - l * .5], [s * (r + .4 + i * 1.4), hz - l - i]]), { ...fin, j: .3 }); } // les cheveux
  if (a > .35) { const l = (a - .3) * 27; for (let i = -3; i <= 3; i++) c.pen(E([[i * 1.35, hz - r + .6 + Math.abs(i) * .5], [i * 1.2, hz - r - l * .5], [i * .55, hz - r - l + Math.abs(i) * 1.8]]), { ...tr, tone: i & 1 ? 1 : 0, j: .25 }); } // la barbe
  c.pen(E([[-le, ep], [-le - 2.2, ep * .66 + ourlet * .34], [-lo, ourlet], [-lo * .5, ourlet + .8], [0, ourlet], [lo * .5, ourlet + .8], [lo, ourlet], [le + 2.2, ep * .66 + ourlet * .34], [le, ep]]), { ...tr, j: .15, straight: true }); // le manteau
  c.hatch(E([[-le + .4, ep - 1], [-lo + 1, ourlet + 1], [lo - 1, ourlet + 1], [le - .4, ep - 1]]), 66, 2.6 + (1 - q.craie) * 1.6, { tone: 1, j: .1, rag: .6 });
  for (const s of [-1, 1]) c.pen(E([[s * 2.9, ourlet], [s * 3.1, .6], [s * 6.2, 0]]), { ...tr, j: .1, straight: true });
  // une main ouverte, du côté où il n'y a personne ; l'autre tient le fil
  const br = H * .27; c.pen(E([[le + .8, ep - 1.4], [le + br * .6, ep - br * .5], [le + br * 1.02, ep - br * .32]]), { ...tr, j: .1 }); const mx = le + br * 1.02, mz = ep - br * .32; c.pen(E([[mx, mz], [mx + 2.2, mz + .6]]), { ...tr, j: 0 }); c.pen(E([[mx, mz], [mx + 1, mz + 2.2]]), { ...tr, j: 0 });
  const bas = q.kz < H, px = bas ? -le - br * .8 : -le - br * .74, pz = bas ? ep - br * .75 : ep + br * .72; c.pen(E([[-le - .6, ep - 1], [-le - br * .5, bas ? ep - br * .5 : ep + br * .28], [px, pz]]), { ...tr, j: .1 });
  const [hx, hy] = E([[px, pz]])[0]!, kx = q.kx, ky = q.n - q.kz;
  if (!bas) c.pen([[hx, hy], [hx + (kx - hx) * .3 + 4, hy + (ky - hy) * .34], [hx + (kx - hx) * .66 + 3, hy + (ky - hy) * .7], [kx + 3, ky + 16]], { j: .4, tone: 1, taper: false }); else c.pen([[hx, hy], [kx + 6, ky - 12], [kx + 4, ky + 14]], { j: .4, tone: 1, taper: false });
  const L: Pt[] = [[kx - 5, ky - 15], [kx - 13, ky], [kx + 3, ky + 16], [kx + 11, ky + 1]]; c.edge(L, { ...tr, w: 1.4 }); c.line(kx - 5, ky - 15, kx + 3, ky + 16, fin); c.line(kx - 13, ky, kx + 11, ky + 1, fin); c.hatch([L[0]!, L[1]!, [kx - 1, ky + .5]], 40, 2.2, { tone: 1, j: .1 });
  if (!bas) { c.pen([[kx + 3, ky + 16], [kx - 4, ky + 25], [kx - 1, ky + 33], [kx - 10, ky + 41]], { j: .5, tone: 1, taper: false }); for (const [u, v] of [[-4, 25], [-1.5, 33]] as const) { c.line(kx + u - 3, ky + v - 2, kx + u + 3, ky + v + 2, tr); c.line(kx + u - 3, ky + v + 2, kx + u + 3, ky + v - 2, tr); } }
  c.poser();
  // au sol : la poussière, ce qu'il reste du bâton, et deux pieds tournés vers le mur ; le talon gauche a une encoche
  const R = rng(sd + 40); for (let i = 0; i < 70; i++) { const g = R.range(0, 6.28), e = R() ** .6; d.tint(Math.round(q.x + 5 + Math.cos(g) * e * 17), Math.round(q.n + 6 + Math.sin(g) * e * 5), hex('f4ece0'), .28); }
  const l = Math.max(1, Math.round(q.craie * 6)); for (let i = 0; i < l; i++) { d.tint(q.x + 12 + i, q.n + 6 - (i > 3 ? 1 : 0), hex('fffdf4'), 1); d.shade(q.x + 12 + i, q.n + 8 - (i > 3 ? 1 : 0), .55); }
  empreintes(d, q.x + 1, q.n + 14, .62);
}
/** Deux pieds côte à côte, les orteils au mur : creusés de `k`. */
export function empreintes(d: Deco, x: number, y: number, k: number, g = 1) {
  for (const s of [-1, 1]) for (let j = 0; j < 9 * g; j++) for (let i = -3 * g; i <= 3 * g; i++) { const v = j / g, u = i / g, w = v < 1 ? 1.4 : v < 4.5 ? 2.2 : v < 5.5 ? 1.2 : 1.7; if (Math.abs(u) > w || (v >= 5.4 && v < 6) || (s < 0 && v > 6.4 && u < -.2 && u > -1.3)) continue; d.shade(x + s * 4 * g + i, y + Math.round(j * .8), k); if (v < 1) d.shade(x + s * 4 * g + i, y + Math.round(j * .8) - 1, 1.16); }
}
export function serie(d: Deco) { DESSINS.forEach((q, i) => dessin(d, q, 3 + i)); }
