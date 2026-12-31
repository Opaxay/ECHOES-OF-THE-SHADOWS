/**
 * LE SON D'UNE GRANDE CLOCHE, SUR UN MUR. Un souvenir le lance, il s'ouvre et s'éteint ; `front` dit jusqu'où il est allé, pour que ce qu'il touche y réponde à cet instant.
 */
import type { Particle, RGB, Vec3 } from '../core/types';

/** `v` : px par seconde ; `cernes`, à `ecart` px l'un de l'autre ; `haut` : au-dessus, il n'y a plus de mur */
export interface DefOnde { at: Vec3; portee: number; v: number; cernes?: number; ecart?: number; force?: number; color?: RGB; haut?: number; }
export interface OndeVue { readonly front: number; readonly fini: boolean }
const PALE: RGB = [1, .93, .7], EAU: RGB = [.45, .9, .92];
class Onde implements OndeVue {
  t = 0; constructor(readonly d: DefOnde) {}
  get front() { return this.t * this.d.v; } get fini() { return this.front > this.d.portee + (this.d.cernes ?? 1) * (this.d.ecart ?? 10); }
}
export class Ondes {
  private l: Onde[] = [];
  lancer(d: DefOnde): OndeVue { const o = new Onde(d); this.l.push(o); return o; }
  finir() { this.l = []; }
  update(dt: number) { for (const o of this.l) o.t += dt; this.l = this.l.filter(o => !o.fini); }
  points(): Particle[] {
    const l: Particle[] = []; for (const o of this.l) { const { at, portee, cernes = 1, ecart = 10, force = 1, color, haut = 1e9 } = o.d; for (let c = 0; c < cernes; c++) {
      const r = o.front - c * ecart, u = r / portee; if (r < 3 || u >= 1) continue; const a = force * Math.min(1, (r - 3) / 8) * (1 - u) ** .7 * (1 - .22 * c);
      const T = Math.PI * 2, n = Math.ceil(T * r / 1.25); for (let i = 0; i < n; i++) { if ((a < .55 && (i & 1)) || (a < .28 && (i & 2))) continue; const q = i / n * T; for (const e of c ? [0] : [0, -1.2]) { const x = at.x + (r + e) * Math.cos(q), z = at.z + (r + e) * Math.sin(q); if (z > haut || z < 0) continue; l.push({ x, y: at.y, z, size: 1, color: color ?? (e || c ? EAU : PALE), alpha: Math.min(1, a * 1.25) * (e ? .6 : 1), glow: .9 }); } }
    } } return l;
  }
}
