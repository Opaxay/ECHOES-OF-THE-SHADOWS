/**
 * UN CORPS QUI TOURNE. Le profil découpé dit, à chaque hauteur, ce qu'il a devant et derrière lui. On lui prête une largeur, et il devient une pile de tranches ovales,
 * chacune tournée de son propre angle : l'épaule en avance, l'ourlet en retard, et l'étoffe se vrille toute seule.
 * Angles en degrés : 0 de profil (exactement le découpage habituel), 90 face à nous, 180 de profil, de l'autre côté.
 */
import type { Calque } from './raster';
import { Plume } from './plume';
import { p, RAD, type P } from './squelette';

/** Un point de son plan de profil, une fois tourné. `r` : de combien il est à sa droite. */
export const tourner = (a: P, y: number, r = 0): P => p(a.u * Math.cos(y * RAD) - r * Math.sin(y * RAD), a.v);

const PAS = 0.5, N = 180;
/** On y dessine le profil avec `pl` comme sur le mur ; il n'en garde que les bords. */
export class Moule {
  private lo = new Float32Array(N); private hi = new Float32Array(N); private g = new Float32Array(N); private d = new Float32Array(N);
  readonly pl = new Plume({ remplir: (l: ArrayLike<number>) => this.prendre(l), ajour() {}, galon() {} } as unknown as Calque);
  vider() { this.lo.fill(1e3); this.hi.fill(-1e3); return this.pl; }
  private prendre(l: ArrayLike<number>) {
    const n = l.length; for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, a = -l[i + 1]! / PAS, b = -l[j + 1]! / PAS, x = l[i]!, dx = l[j]! - x, plat = Math.abs(b - a) < 1e-3;
      for (let k = Math.max(0, plat ? Math.round(a) : Math.ceil(Math.min(a, b))); k <= Math.min(N - 1, plat ? Math.round(a) : Math.floor(Math.max(a, b))); k++) for (const u of plat ? [x, x + dx] : [x + dx * (k - a) / (b - a)]) { this.lo[k] = Math.min(this.lo[k]!, u); this.hi[k] = Math.max(this.hi[k]!, u); }
    }
  }
  /** L'avant du profil à cette hauteur. */
  avant(v: number) { return this.hi[Math.max(0, Math.min(N - 1, Math.round(v / PAS)))]!; }
  /** Les deux bords, une fois tourné. */
  bords(v: number): [number, number] { const k = Math.max(0, Math.min(N - 1, Math.round(v / PAS))); return [this.g[k]!, this.d[k]!]; }
  /** Peint la pile. `large` : demi-largeur vue de face ; `ample` : ce que l'étoffe s'écarte en plus ; `cote` : décalage de la tranche ; `leve` : l'ourlet soulevé à gauche et à droite. */
  peindre(pl: Plume, o: { angle(v: number): number; large(v: number): number; ample?(v: number): number; cote?(v: number): number; leve?: readonly [number, number] }, lisere = 0) {
    const gauche: P[] = [], droite: P[] = [];
    for (let k = 0; k < N; k++) {
      const a = (this.hi[k]! - this.lo[k]!) / 2; if (a < 0) continue; const v = k * PAS, y = o.angle(v) * RAD, c = Math.cos(y), x = (this.hi[k]! + this.lo[k]!) / 2 * c + (o.cote?.(v) ?? 0), l = Math.hypot(a * c, o.large(v) * Math.sin(y)) + (o.ample?.(v) ?? 0);
      this.g[k] = x - l; this.d[k] = x + l; if (v >= (o.leve?.[0] ?? 0)) gauche.push(p(x - l, v)); if (v >= (o.leve?.[1] ?? 0)) droite.push(p(x + l, v));
    }
    if (gauche.length > 1 && droite.length > 1) pl.plein([...gauche, ...droite.reverse()], lisere);
  }
}
