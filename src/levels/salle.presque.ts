/**
 * CE QUI EST PRESQUE JUSTE. Une salle ne dit pas seulement oui ou non : elle se penche, elle retombe.
 * Aucune progression n'en dépend. `Conte.lire` reste seul juge ; ici on mesure de combien on en est loin.
 * Un seul masque par lecture, et rien du tout tant que ni lampe ni objet n'ont bougé.
 */
import type { Light, Rect, ShadowMask } from '../core/types';
import { rateShape } from '../world/shadowmask';
import { matchScene, onScreen, SCENES } from '../world/shadowscene';
import { SHAPES } from '../world/templates';
import type { World } from './api';
import { CADRE } from './salle.conte';
import { SALLE_GEO as G } from './salle.room';

export type Tableau = 'sur_les_epaules' | 'grand_et_petit' | 'fenetre_allumee';
const CELL = 2, borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** de combien `v` sort de l'intervalle */
const hors = (v: number, [a, b]: readonly [number, number]) => Math.max(0, a - v, v - b);
/** Ce qu'une lampe montre à elle seule : une figure (ou un jour) et sa netteté, 1 quand on la reconnaît. */
interface Lu { cle: string; net: number; x: number; z: number; w: number; h: number }
const RIEN = { net: 0, x: 0, z: 0, w: 0, h: 0 };

export class Presque {
  /** 0 rien .. 1 l'image entière */ note = 0; /** la moitié qui est faite, et tient toute seule ; sur la toile, px */ moitie: Rect | null = null;
  private lus = new Map<string, Lu>(); private t = 0; private id: Tableau | null = null;
  constructor(private w: World) {}
  oublier() { this.note = 0; this.moitie = null; this.lus.clear(); this.id = null; }
  /** Vingt fois par seconde, une lampe à la fois : celle qui a changé. */
  lire(dt: number, id: Tableau) {
    if ((this.t -= dt) > 0) return; this.t = .05; const w = this.w; if (this.id !== id) { this.lus.clear(); this.id = id; }
    const lampes = w.allLights().filter(l => l.castsShadow && l.intensity >= .15 && Math.hypot(l.pos.y - G.nord, Math.max(0, G.toile.x0 - l.pos.x, l.pos.x - G.toile.x1)) < l.radius), choses = w.objects.map(o => (o.castsShadow ? `${o.uid},${Math.round(o.pos.x)},${Math.round(o.pos.y)},${o.pos.z},${o.yaw},${o.flip}` : '')).join(';');
    for (const k of this.lus.keys()) if (!lampes.some(l => l.id === k)) this.lus.delete(k);
    for (const l of lampes) {
      const cle = `${Math.round(l.pos.x)},${Math.round(l.pos.y)},${Math.round(l.pos.z)}|${choses}`; if (this.lus.get(l.id)?.cle === cle) continue;
      const m = w.mask({ light: l, target: { kind: 'wall', y: G.nord, rect: CADRE }, cell: CELL }); this.lus.set(l.id, { cle, ...(id === 'fenetre_allumee' ? jour(m) : figure(m)) }); break;
    }
    if (id === 'fenetre_allumee') this.fenetre(lampes); else this.paire(id);
  }
  /** Deux figures : la première vaut la moitié ; la seconde, d'autant plus qu'elle est à sa place auprès de l'autre. */
  private paire(id: 'sur_les_epaules' | 'grand_et_petit') {
    const d = SCENES[id], l = [...this.lus].map(([lampe, q]) => ({ lampe, ...q })).sort((a, b) => b.net - a.net || b.h - a.h), [a, b] = l; this.note = a ? .5 * borne((a.net - .5) * 2) : 0;
    if (a && b && a.net >= 1 && b.net >= 1) { const [g, p] = a.h >= b.h ? [a, b] : [b, a], H = g.h; this.note = .7 + .3 * borne(1 - hors(p.h / H, d.size) / .4 - hors(Math.abs(p.x - g.x) / H, d.side) / .9 - hors((p.z - g.z) / H, d.foot) / .7); }
    else if (a && b && a.net >= 1) this.note += .2 * b.net;
    const pose = l.filter(q => q.net >= 1 && !this.portee(q.lampe)).sort((p, q) => q.h - p.h)[0]; this.moitie = pose ? { x: pose.x - pose.w / 2, y: pose.z, w: pose.w, h: pose.h } : null;
  }
  /** Un jour bien fermé vaut la moitié, même éteint ; le reste, c'est la flamme qui s'en approche. */
  private fenetre(lampes: readonly Light[]) {
    const debout = (id: string) => this.w.objects.find(o => o.model === id && o.castsShadow && o.flip === 0)?.pos, arche = debout('cape_theatre'), bas = debout('perche'), dans = (p: { x: number; y: number }, d: number) => !!arche && Math.abs(p.x - arche.x) < 16 && Math.abs(p.y - arche.y) < d;
    // l'idée compte avant l'ombre : une flamme dans la baie, un bas qui la ferme
    this.note = (lampes.some(l => dans(l.pos, 24)) ? .3 : 0) + (bas && dans(bas, 20) ? .12 : 0); this.moitie = null;
    for (const [lampe, q] of this.lus) {
      if (q.net <= 0) continue; const loin = Math.min(99, ...lampes.filter(l => l.id !== lampe).map(l => { const f = onScreen(l.pos, G.nord); return Math.hypot(Math.max(0, Math.abs(f.x - q.x) - q.w / 2), Math.max(0, q.z - f.z, f.z - q.z - q.h)); }));
      const n = .5 * q.net + (q.net >= 1 ? .5 : .25) * q.net * borne(1 - loin / 70); if (n > this.note) this.note = n;
      if (q.net >= 1 && !this.portee(lampe)) this.moitie = { x: q.x - q.w / 2 - 12, y: 0, w: q.w + 24, h: q.z + q.h + 14 };
    }
  }
  private portee(id: string) { const w = this.w; return id === 'lanterne' ? w.lantern.carried : w.lamps.some(l => l.carried && 'lampe:' + l.id === id); }
}

function figure(m: ShadowMask): Omit<Lu, 'cle'> { const r = rateShape(m, 'marionnette', CELL); return r ? { net: borne(r.score / SHAPES.marionnette.threshold), x: CADRE.x + r.x, z: r.z, w: r.widthPx, h: r.heightPx } : RIEN; }
/** Le plus grand jour que l'ombre entoure. Fermé de tous côtés et à la bonne taille : 1. Ouvert par le bas, ou trop petit : moitié au plus. */
function jour(m: ShadowMask): Omit<Lu, 'cle'> {
  const { w, h, bits } = m, haut = new Int16Array(w).fill(-1), gauche = new Int16Array(h).fill(w), droite = new Int16Array(h).fill(-1);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (bits[r * w + c]) { haut[c] = r; gauche[r] = Math.min(gauche[r]!, c); droite[r] = c; }
  // à l'abri : de l'ombre au-dessus, à gauche et à droite
  let best = RIEN, c0 = -1, n = 0, r0 = h, r1 = 0; const fin = (c1: number) => { if (n * CELL * CELL > 48 && c1 - c0 > 3) { const q = { x: CADRE.x + (c0 + c1) / 2 * CELL, z: r0 * CELL, w: (c1 - c0) * CELL, h: (r1 - r0 + 1) * CELL }; if (q.w * q.h > best.w * best.h) best = { net: .25 + .25 * borne(n * CELL * CELL / (24 * 18)), ...q }; } c0 = -1; n = 0; r0 = h; r1 = 0; };
  for (let c = 0; c < w; c++) { let k = 0; for (let r = 0; r < haut[c]!; r++) if (!bits[r * w + c] && gauche[r]! < c && droite[r]! > c) { k++; r0 = Math.min(r0, r); r1 = Math.max(r1, r); } if (k > 3) { if (c0 < 0) c0 = c; n += k; } else if (c0 >= 0) fin(c); } if (c0 >= 0) fin(w - 1);
  if (!best.net) return best;
  // le même oeil que celui qui jugera, avec une flamme supposée au milieu
  const x = best.x, z = best.z + best.h / 2, vu = [z, z + 8, z + 16].map(q => matchScene('fenetre_allumee', { rect: CADRE, cell: CELL, lamps: [{ id: 'a', mask: m, flame: { x: -99, z: -99 } }, { id: 'b', mask: { w, h, bits: new Uint8Array(w * h) }, flame: { x, z: q } }] })).find(Boolean);
  return vu ? { net: 1, x: vu.a.x, z: vu.a.z, w: vu.a.w, h: vu.a.h } : best;
}
