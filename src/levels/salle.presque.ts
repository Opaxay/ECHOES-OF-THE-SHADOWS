/**
 * CE QUI EST PRESQUE JUSTE. Une salle ne dit pas seulement oui ou non : elle se penche, elle retombe, et elle dit ce qui cloche.
 * Le petit sur ses épaules, la fenêtre, la flamme dedans : chaque fois une seule chose à lire, et c'est ici qu'on la juge.
 */
import type { Light, ShadowMask } from '../core/types';
import { flammeDans, jugerFenetre, ombreDuChassis, surSesEpaules, type Faute, type Ouverture } from '../world/shadowscene';
import type { World } from './api';
import { CADRE } from './salle.conte';
import { HOMME, SALLE_GEO as G } from './salle.room';

const CELL = 2;
/** Ce qu'une lampe montre à elle seule du petit, et sa netteté, 1 quand il y est. */
interface Lu { cle: string; net: number; x: number; z: number; w: number; h: number; juste?: boolean }
const RIEN = { net: 0, x: 0, z: 0, w: 0, h: 0 };
/** L'ombre du châssis, par la lampe qui la fait le mieux. */
export interface Vue extends Ouverture { faute: Faute | null; pres: number; lampe: string }
/** La flamme la plus proche des carreaux. `chaud` 0..1 : ce qu'ils en sentent. */
export interface Lueur { x: number; z: number; d: number; dedans: boolean; bas: boolean; chaud: number; lampe: string }

export class Presque {
  /** 0 rien .. 1 l'image entière */ note = 0;
  /** le petit, là où la meilleure lampe le jette ; `juste` : il est assis sur ses épaules */ petit: { x: number; z: number; w: number; h: number; juste: boolean } | null = null;
  private lus = new Map<string, Lu>(); private t = 0;
  constructor(private w: World) {}
  oublier() { this.note = 0; this.petit = null; this.lus.clear(); }
  /** Celles qui éclairent assez la toile pour y faire une ombre. */
  private lampes() { return this.w.allLights().filter(l => l.castsShadow && l.intensity >= .15 && Math.hypot(l.pos.y - G.nord, Math.max(0, G.toile.x0 - l.pos.x, l.pos.x - G.toile.x1)) < l.radius); }

  /** Vingt fois par seconde, une lampe à la fois : celle qui a changé. Un masque par lecture, et rien du tout tant que ni lampe ni objet n'ont bougé. */
  lire(dt: number) {
    if ((this.t -= dt) > 0) return; this.t = .05; const w = this.w, lampes = this.lampes(), choses = w.objects.map(o => (o.castsShadow ? `${o.uid},${Math.round(o.pos.x)},${Math.round(o.pos.y)},${o.pos.z},${o.yaw},${o.flip}` : '')).join(';');
    for (const k of this.lus.keys()) if (!lampes.some(l => l.id === k)) this.lus.delete(k);
    for (const l of lampes) {
      const cle = `${Math.round(l.pos.x)},${Math.round(l.pos.y)},${Math.round(l.pos.z)}|${choses}`; if (this.lus.get(l.id)?.cle === cle) continue;
      this.lus.set(l.id, { cle, ...this.perche(w.mask({ light: l, target: { kind: 'wall', y: G.nord, rect: CADRE }, cell: CELL }), l) }); break;
    }
    this.petit = null; this.note = 0; for (const q of this.lus.values()) if (q.net > this.note) { this.note = q.net; this.petit = { x: q.x, z: q.z, w: q.w, h: q.h, juste: !!q.juste }; }
  }
  /** Le petit, là où cette lampe le jette, et s'il est assis sur les épaules de l'homme (voir surSesEpaules : c'est large exprès, une joie, pas un examen). Dans la main ou posée, peu importe. */
  private perche(mask: ShadowMask, l: Light): Omit<Lu, 'cle'> {
    const o = this.w.objects.find(q => q.model === 'mannequin'), p = o && surSesEpaules(o, l, G.nord, { x: HOMME.x }, { mask, rect: CADRE, cell: CELL }); return p ? { net: p.juste ? 1 : .8 * p.pres, x: p.x, z: p.z, w: p.h * .6, h: p.h, juste: p.juste } : RIEN;
  }

  /** Premier temps : l'ombre du châssis autour de la marque pâle. null : il n'en fait pas, ou bien loin de là. */
  fenetre(): Vue | null {
    const o = this.w.objects.find(q => q.model === 'cape_theatre'), F = G.marque; let best: Vue | null = null; if (!o) return null;
    for (const l of this.lampes()) { const p = ombreDuChassis(o, l, G.nord); if (!p || Math.abs(p.x - F.x) > 74 + p.w / 2) continue; const j = jugerFenetre(p, F); if (!best || j.pres > best.pres) best = { ...p, ...j, lampe: l.id }; }
    return best;
  }
  /** Second temps : une flamme contre les carreaux. */
  lueur(): Lueur | null {
    let best: Lueur | null = null; for (const l of this.lampes()) { const q = flammeDans(l.pos, G.nord, G.marque); if (q.d < 70 && (!best || q.d < best.d)) best = { ...q, chaud: Math.max(0, 1 - q.d / 70), lampe: l.id }; } return best;
  }
}
