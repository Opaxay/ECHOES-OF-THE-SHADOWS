/**
 * LA MUE : ce que notre ombre porte sans l'avoir choisi, des cornes ou des ailes. Fines, posées, jamais fières.
 * Quand elle retombe à zéro, elles se détachent, s'émiettent en tombant, et la cendre met longtemps à toucher le sol.
 */
import { bruit, lisse, mel } from './pose';
import type { Plume } from './plume';
import { hacher } from './raster';
import { dans, entre, p, va, type Corps, type P } from './squelette';

interface Grain { o: P; v: P; /** instant où il quitte la pièce */ part: number; /** instant où il s'efface une fois à terre */ fin: number; piece: number }
/** courbe d'une corne, dans le repère de la tête : la base, le galbe, la pointe */
const CORNES = [[p(1.6, 5.4), p(3.6, 9.4), p(1.2, 14.2)], [p(-2.6, 7.4), p(-3, 11.2), p(-6.4, 14.6)]] as const;
/** aile repliée, dans le repère du dos : l'épaulure, puis les pennes, de la plus haute à la plus basse */
const EPAULURE = [p(-3.4, -1), p(-6, 2.6), p(-8.6, 3), p(-10.2, 0.6)] as const, PENNES = [p(-12, -5), p(-11.4, -9.4), p(-9.6, -13), p(-7.4, -15.6)] as const;
const courbe = (a: P, b: P, c: P, t: number) => entre(entre(a, b, t), entre(b, c, t), t);

export class Mue {
  /** grandeur montrée, signée */
  k = 0;
  /** taille de la tête qui la porte */
  tete = 1;
  /** ce que le manteau ajoute dans son dos : l'aile naît par-dessus */
  dos = 0;
  private grains: Grain[] = []; private t = 0; private corps: Corps | null = null;
  /** `du`, `dv` : ce que la marionnette a bougé, que la cendre ne suit pas */
  avancer(voulu: number, c: Corps, dt: number, du: number, dv: number) {
    this.corps = c; if (dt <= 0) { if (!this.k) this.k = voulu; return; }
    // une nature qui change lentement se suit ; une nature qui tombe se détache
    if (this.k && (voulu * this.k <= 0 || Math.abs(voulu) < Math.abs(this.k) * 0.4)) this.detacher(c);
    else this.k = Math.abs(voulu) > Math.abs(this.k) ? voulu : mel(this.k, voulu, Math.min(1, dt * 0.8));
    if (!this.grains.length) return; this.t += dt;
    for (const g of this.grains) {
      g.o = p(g.o.u - du, g.o.v - dv); if (g.o.v <= 0.3) { g.o.v = 0.3; continue; }
      const libre = this.t > g.part, h = hacher(g.piece, Math.round(g.part * 997), 3);
      // tant qu'elle tient ensemble, la pièce tombe d'un bloc ; émiettée, l'air la porte
      if (!libre) g.v.v -= 95 * dt; else { const f = 1 - Math.exp(-dt * 5); g.v.v = mel(g.v.v, -9 - 9 * h, f); g.v.u = mel(g.v.u, 7 * bruit(this.t * 1.3 + h * 40, 6) - 2, f); }
      g.o.u += g.v.u * dt; g.o.v += g.v.v * dt;
    }
    this.grains = this.grains.filter(g => this.t < g.fin); if (!this.grains.length) this.t = 0;
  }
  private detacher(c: Corps) {
    const s = Math.sign(this.k), n = this.pieces(c); this.t = 0;
    n.forEach((l, piece) => l.forEach((o, i) => { const h = hacher(i, piece, 11), part = 0.16 + 0.5 * h; this.grains.push({ o, v: p(s < 0 ? (piece ? -5 : 4) : -6, 3), part, fin: 2.2 + 2.6 * hacher(i, piece, 17), piece }); }));
    this.k = 0;
  }
  /** les points qui remplissent chaque pièce, serrés d'un pixel */
  private pieces(c: Corps): P[][] {
    if (this.k < 0) return CORNES.map((_, n) => { const l: P[] = []; for (let t = 0; t <= 1; t += 0.07) { const o = this.corne(c, n, t); l.push(o, va(o, p(0.7 * (1 - t), 0.3))); } return l; });
    const l: P[] = []; const [e, f] = this.aile(c); for (let j = 0; j < f.length; j++) for (let t = 0; t <= 1; t += 0.09) l.push(entre(e[Math.min(3, j)]!, f[j]!, t), va(entre(e[Math.min(3, j)]!, f[j]!, t), p(0.9, 0.5))); return [l];
  }
  private corne(c: Corps, n: number, t: number): P { const [a, b, d] = CORNES[n]!, k = Math.abs(this.k), q = courbe(a, b, d, t * k), g = this.tete; return dans(c.crane, c.aTete, q.u * g, q.v * g, c.tf); }
  /** elle tient au dos : quand il se retourne, on la voit de tranche, puis de l'autre bord ; à plat ventre, elle se couche sur lui au lieu de se dresser */
  private aile(c: Corps): [P[], P[]] { const k = lisse(0, 1, this.k), d = this.dos, f = (o: P) => dans(c.nuque, Math.min(26, c.aBuste * 0.7), mel(-3, o.u - d, k), mel(-3, o.v + d * 0.9, k), c.tb); return [EPAULURE.map(f), PENNES.map(f)]; }

  /** à peindre avant la capuche */
  dessous(pl: Plume, c: Corps) {
    if (this.k < -0.03) for (let n = 0; n < 2; n++) for (let j = 0; j < 6; j++) { const a = j / 6, b = (j + 1) / 6; pl.membre(this.corne(c, n, a), mel(1.25, 0.5, a), this.corne(c, n, b), mel(1.25, 0.5, b)); }
    if (this.k > 0.03) { const [e, f] = this.aile(c); pl.plein([...e, f[0]!, entre(f[0]!, e[2]!, 0.42), f[1]!, entre(f[1]!, e[1]!, 0.36), f[2]!, entre(f[2]!, e[1]!, 0.32), f[3]!, va(e[0]!, p((0.4 + this.dos) * c.tb, -5))]); if (this.k > 0.5) for (const [j, m] of [[0, 0.5], [1, 0.44], [2, 0.4]] as const) for (const t of [0.55, 0.7, 0.85]) pl.ajour(entre(entre(e[2 - (j > 1 ? 1 : 0)]!, e[1]!, m), entre(f[j]!, f[j + 1]!, 0.5), t), 150); }
    for (const g of this.grains) if (this.t <= g.part) pl.rond(g.o, 0.75); else pl.point(g.o);
  }
}
