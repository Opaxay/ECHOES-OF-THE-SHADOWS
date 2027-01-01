/**
 * CE QUE LE MUR MONTRE DE SA MAIN. Le jour tombé au pied du petit lit remonte sur l'enduit, et ce qui est sur l'oreiller s'y découpe en grand.
 * Tant que sa main est sur la petite cloche, le bronze est éteint, et il n'y a là-haut qu'une seule ombre : la main. L'heure sonne, elle se lève : le jour touche la cloche, qui s'allume et tinte, et son ombre à elle reste seule sur le mur. Quand la main redescend, c'est son ombre qui arrive la première.
 * Ces ombres sont celles du moteur : la cloche est un vrai objet, la main est découpée en petits blocs (`setBlock`) que rien d'autre ne voit.
 */
import { MAIN as M } from '../art/lit';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import type { Frame, Light, Vec2 } from '../core/types';
import { smooth } from '../world/geom';
import type { World } from './api';

/** devance : l'ombre revient d'autant avant la main, s. */
const K = { devance: .35, tinte: 1.02 };
/** La lueur du sol, au pied du lit, du côté du géant : ce qui est bas sur l'oreiller monte haut sur le mur, et glisse vers la tache de jour. `dort`, `jour` : sa force, main posée, main levée. */
const SOL = { x: 60, y: 1140, z: 8, r: 140, color: [.5, .74, 1] as [number, number, number], dort: .62, jour: 1.1 };
/** Le bronze sous sa main, et au jour : six images entre les deux, du froid et du sombre au doré. */
const PAS_BRONZE = 6, SOMBRE = [.2, .22, .34] as const, CLAIR = [1.34, 1.24, 1.04] as const;
let bronzes: Frame[] | null = null;
const bronze = (k: number): Frame => { bronzes ??= Array.from({ length: PAS_BRONZE }, (_, n) => {
  const f = voxelFrame(MODELS.cloche_petite!, 0, 0), a = f.surface.albedo, m = f.surface.mat, u = n / (PAS_BRONZE - 1), data = a.data.slice(), mat = m.data.slice();
  for (let i = 0; i < data.length; i += 4) { for (const c of [0, 1, 2] as const) data[i + c] = a.data[i + c]! * (SOMBRE[c] + (CLAIR[c] - SOMBRE[c]) * u); mat[i] = Math.max(mat[i]!, 26 * u * u); } return { ...f, surface: { albedo: { ...a, data }, geo: f.surface.geo, mat: { ...m, data: mat } } };
}); return bronzes[Math.round(k * (PAS_BRONZE - 1))]!; };

type Trait = readonly [number, number, number, number, number]; // x0 z0 x1 z1 épaisseur
/** Sa main de profil, les doigts vers la droite : `o` 0 arrondie sur la cloche .. 1 ouverte, levée. En px depuis le poignet ; l'avant-bras descend vers lui. */
const main = (o: number): Trait[] => { const m = (a: number, b: number) => a + (b - a) * o, d = (a: number, l: number, x: number, z: number): Trait => { const r = a * Math.PI / 180; return [x, z, x + Math.cos(r) * l, z + Math.sin(r) * l, 1.5]; };
  return [[0, 0, m(6.5, 6), m(.6, 1), 4.6], d(m(-28, 64), 7, m(6, 4.6), m(1, 2.6)), d(m(-38, 33), 8.4, m(6.4, 6), m(0, 2.2)), d(m(-50, 5), 8.4, m(6, 6.4), m(-1, .6)), d(m(-64, -24), 7, m(5, 5.8), m(-1.6, -1)), d(m(-84, -72), 5, m(2.6, 1.6), m(-1.6, -2))]; };

export class JourLit {
  private l: Light = { id: 'jour_lit', pos: { x: SOL.x, y: SOL.y, z: SOL.z }, radius: SOL.r, color: SOL.color, intensity: 0, flicker: 0, castsShadow: true, lointaine: true, vive: true }; private la = false; private vu = 0; private t0 = 0; private n = 0;
  constructor(private w: World, private oreiller: Vec2, private tete: number, private tinter: () => void) {}
  /** `t` : où en est le geste, s ; null : sa main est sur la cloche. `veille` : il est à genoux, endormi dessus. */
  update(dt: number, t: number | null, veille: boolean) {
    const w = this.w, l = this.l; this.vu = Math.max(0, Math.min(1, this.vu + (veille && !w.inEcho ? dt : -dt) / .8)); if (!this.vu) { this.ranger(); return; } if (!this.la) { this.la = true; w.lights.push(l); }
    const s = t ?? 0, D = K.devance, k = smooth((s - M.lache) / (M.loin - M.lache)) * (1 - smooth((s - M.revient + D) / (M.pose - M.revient))), g = smooth((k - .2) / .6), souffle = k * .7 * Math.sin(s * 2.6);
    l.intensity = this.vu * (SOL.dort + (SOL.jour - SOL.dort) * g);
    // elle ne tinte que si elle est encore sur l'oreiller
    const c = w.objects.find(q => q.model === 'cloche_petite'), la = !!c && c.pos.z > 4; if (la && this.t0 < K.tinte && s >= K.tinte) this.tinter(); this.t0 = s; if (c && la) { c.image = bronze(g); const e = s - K.tinte; if (e > 0 && e < .9) c.pos.x = this.oreiller.x + Math.round(1.3 * Math.exp(-3 * e) * Math.sin(e * 26)); } const sol = w.lights.find(q => q.id === 'cloche_sol'); if (sol && c && c.pos.z > 4) sol.intensity = .04 + 1.1 * g + .8 * Math.max(0, 1 - Math.abs(s - K.tinte - .1) / .35);
    // le poignet : sur la cloche ; puis haut, et vers le lit, pour que son ombre entre dans la tache de jour. L'avant-bras redescend derrière lui
    const x = this.oreiller.x - 6 + 19 * k, z = this.tete + 14 + (3 + souffle) * k, y = this.oreiller.y + 3, traits: Trait[] = [...main(k).map(([a, b, c1, d, e]): Trait => [x + a, z + b, x + c1, z + d, e]), [x + 1, z - .4, x - 10 - 9 * k, z - 11 - 3 * k, 3]];
    let n = 0; for (const [x0, z0, x1, z1, e] of traits) { const m = Math.max(1, Math.round(Math.abs(z1 - z0) / 2.5)); for (let i = 0; i < m && n < 15; i++) { const a = Math.min(x0 + (x1 - x0) * i / m, x0 + (x1 - x0) * (i + 1) / m), b = Math.max(x0 + (x1 - x0) * i / m, x0 + (x1 - x0) * (i + 1) / m), h = z0 + (z1 - z0) * (i + .5) / m; w.setBlock(`main${n++}`, { kind: 'box', x0: a - .3, x1: Math.max(b, a + e * .7) + .3, y0: y - .6, y1: y + .6, z0: h - e / 2, z1: h + e / 2, noSupport: true }); } }
    for (let i = n; i < this.n; i++) w.setBlock(`main${i}`, null); this.n = n;
  }
  private ranger() { if (!this.la) return; this.la = false; const w = this.w; w.lights = w.lights.filter(q => q !== this.l); for (let i = 0; i < this.n; i++) w.setBlock(`main${i}`, null); this.n = 0; }
}
