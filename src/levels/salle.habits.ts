/**
 * SES HABITS. Sur les planches, un portant ; sur la toile, lui. Une seule règle ici : quand il fait un geste, le vrai chapeau et la vraie veste font le même, à la même image. Elle ne se montre qu'à la fin ; et une fois, bien avant, sans y penser, quand on bouscule le portant.
 */
import type { DrawSprite, Frame, PlacedObject, Puppet } from '../core/types';
import { MODELS } from '../art/models/index';
import { portantSeul } from '../art/models/portant';
import { voxelFrame } from '../art/voxsprite';
import { attache } from '../puppets/index';
import type { Script, World } from './api';
import { basculer, seulement, tourner } from './salle.dessins';
import { pendant } from './seuil.echos';

/** Il bascule sur le bout d'un pied. Quand l'homme s'incline, le portant s'incline avec lui, vers la gauche ; quand il tombe, c'est vers le petit. */
const PIED = 10, INCLINE = [-3, -7, -12] as const;
/** degrés entre deux images du chapeau */
const CRAN = 15;
/** Ce que fait le portant qu'on a bousculé : [degrés, jusqu'à, s]. Son ombre en fait autant (`vacille`). */
const BALANCE = [[4, .1], [9, .38], [-9, .64], [6, .9], [-4, 1.15]] as const;

let couches: readonly Frame[] | null = null, inclines: readonly Frame[] = [], chapeaux: { f: Frame; haut: number; dx: number } | null = null; const tours = new Map<number, Frame>();
/** Le portant qui se couche, sans les souliers. Fait en entrant dans le lieu, avec tout ce qui paraît à ce moment-là : une image neuve coûte 50 ms, et rien ne doit accrocher quand il tombe. */
export const couche = (): readonly Frame[] => couches ??= (() => {
  for (const id of ['porte_habit_tete_nue', 'habits_tombes', 'chapeau_plume'] as const) voxelFrame(MODELS[id], 0, 0); chapeau(); for (let a = -180; a < 180; a += CRAN) tour(a);
  const f = voxelFrame(portantSeul(), 0, 0); inclines = INCLINE.map(a => { const q = basculer({ ...f, ax: f.ax - PIED }, a, 0); return { ...q, ax: q.ax + PIED }; }); return [4, 11, 21, 34, 49, 64, 78, 90].map(a => { const q = basculer({ ...f, ax: f.ax + PIED }, a, 0); return { ...q, ax: q.ax - PIED }; });
})();
/** Le chapeau tel qu'il est sur le portant, et rien d'autre. */
const chapeau = () => chapeaux ??= seulement(voxelFrame(MODELS.porte_habit, 0, 0), voxelFrame(MODELS.porte_habit_tete_nue, 0, 0));
const tour = (a: number) => { const k = ((Math.round(a / CRAN) * CRAN + 540) % 360) - 180; let f = tours.get(k); if (!f) tours.set(k, f = tourner(chapeau().f, k)); return f; };
/** Où est le chapeau de l'ombre, et comment il penche, en degrés. */
const la = (p: Puppet) => { const o = attache(p, 'chapeau')!, h = attache(p, 'calotte')!; return { x: o.x, z: o.z, a: Math.atan2(h.x - o.x, h.z - o.z) * 180 / Math.PI }; };

export class Habits {
  /** le vrai chapeau, quand il n'est plus sur sa patère */ hat: DrawSprite | null = null; private de = { x: 0, z: 0, a: 0 }; private k = 1; private cran = -1; private secoue = false;
  constructor(private w: World, private affaires: () => PlacedObject) {}
  /** À partir de maintenant ils ne font qu'un. À appeler quand il est droit, coiffé. */
  lier(p: Puppet) { const a = this.affaires(), c = chapeau(); this.de = la(p); this.k = c.haut / this.de.z; a.model = 'porte_habit_tete_nue'; this.hat = { frame: tour(0), x: a.pos.x + c.dx, y: a.pos.y + .4, z: c.haut }; this.w.extraSprites.push(this.hat); this.de.x -= p.x; }
  /** `p` lève son chapeau : le vrai monte ; il s'incline : le portant penche. `cran` : jusqu'où il est penché. */
  suivre(p: Puppet) {
    const s = this.hat; if (!s) return; const a = this.affaires(), c = chapeau(), q = la(p), n = attache(p, 'nuque')!; s.x = Math.round(a.pos.x + c.dx + (q.x - p.x - this.de.x) * this.k); s.z = Math.max(0, Math.round(q.z * this.k)); s.frame = tour(q.a - this.de.a); s.y = a.pos.y + .4 + 5 * (1 - Math.min(1, s.z / c.haut));
    if (p.forme === 15) return; const v = Math.atan2(Math.abs(n.x - p.x), n.z) * 180 / Math.PI, /* le bras se relève, avec le chapeau : le bois se redresse */ m = p.anim === 'dernier_salut' && p.animTime > 4.8 ? (p.animTime > 5.1 ? -1 : 0) : v > 40 ? 2 : v > 27 ? 1 : v > 16 ? 0 : -1; if (m !== this.cran) { this.cran = m; a.image = m < 0 ? undefined : inclines[m]!; }
  }
  /** Il a touché terre : le reste ne regarde plus que lui. */
  lacher() { const s = this.hat; this.hat = null; if (s) this.w.extraSprites = this.w.extraSprites.filter(q => q !== s); return s; }
  /** On l'a frôlé : il se balance sur son pied. */
  *balancer(cap: 1 | -1): Script {
    if (this.secoue) return; this.secoue = true; const a = this.affaires(), f = voxelFrame(MODELS.porte_habit, 0, 0), l = BALANCE.map(([d]) => basculer(f, d * cap, 7)); yield* pendant(1.15, k => { const n = BALANCE.findIndex(([, t]) => k * 1.15 <= t); a.image = l[Math.max(0, n)]!; }); a.image = undefined; this.secoue = false;
  }
}
