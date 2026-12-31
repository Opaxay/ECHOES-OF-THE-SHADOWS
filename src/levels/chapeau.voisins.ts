/**
 * SON OMBRE COIFFE LES VOISINS. Le chapeau reste sur le portemanteau ; la lanterne qu'on promène dessous fait monter son ombre sur le mur. Là où elle touche une tête, à une fenêtre, l'ombre du chapeau y reste.
 * On retire le chapeau : les leurs s'en vont avec lui. Toutes les têtes coiffées : ils saluent ensemble.
 */
import type { PlacedObject } from '../core/types';
import type { World } from './api';
import type { Foule } from './foule';

/** px : ce que l'ombre peut manquer de la tête ; s : ce qu'il faut qu'elle y reste ; s : le temps d'arriver sur la tête, et d'en repartir. */
const TOLERE = 14, RESTE = .05, VIENT = .28, PART = .4;

export class Coiffeur {
  private readonly pose = new Map<number, { k: number; but: 0 | 1; dans: number; t: number }>(); private sur = new Map<number, number>(); private fete = 0; private suite: { s: number; fait: () => void }[] = [];
  constructor(private readonly w: World, private readonly rue: Foule, /** ceux que son ombre peut atteindre */ private readonly qui: readonly number[]) {}
  private get chapeau(): PlacedObject | undefined { return this.w.objects.find(o => o.model === 'chapeau'); }
  private dans(s: number, fait: () => void) { this.suite.push({ s, fait }); }
  /** On vient de le prendre : celui du dessus le montre du doigt ; ceux qui étaient coiffés ne le sont plus. */
  pris() {
    const la = this.qui.filter(i => this.pose.get(i)?.but === 1); la.forEach((i, n) => { const q = this.pose.get(i)!; q.but = 0; q.dans = .12 + .3 * n; this.dans(q.dans + .15, () => this.geste(i, 'essaie', 2.4)); });
    const libre = this.qui.find(i => !la.includes(i)); if (libre !== undefined) this.dans(.35, () => this.geste(libre, 'montre_du_doigt', 2.4)); this.fete = 0; this.sur.clear();
  }
  private geste(i: number, g: 'essaie' | 'salue' | 'montre_du_doigt', s: number) { const q = this.rue.gens[i]!; if (q.parti) return; this.rue.geste(i, g); this.dans(s, () => { if (q.geste === g) this.rue.geste(i, null); }); }
  update(dt: number, libre: boolean) {
    const { w, rue } = this, l = this.suite.filter(q => (q.s -= dt) <= 0); if (l.length) { this.suite = this.suite.filter(q => q.s > 0); for (const q of l) q.fait(); }
    for (const [i, q] of this.pose) { if ((q.dans -= dt) > 0) continue; q.k = Math.max(0, Math.min(1, q.k + (q.but ? dt / VIENT : -dt / PART))); rue.gens[i]!.p.chapeau = q.k * q.k * (3 - 2 * q.k); if (!q.but && !q.k) { rue.gens[i]!.p.chapeau = undefined; this.pose.delete(i); } }
    const o = this.chapeau; if (!o || !libre) { this.sur.clear(); return; }
    for (const i of this.qui) {
      const q = rue.gens[i]!, r = q.parti || q.geste === 'se_retire' ? null : w.shadowRect(o, 'lanterne', q.place.screen), z = q.mur - q.oeil.y, touche = !!r && w.lantern.lit && !w.player.veiled && Math.abs(r.x + r.w / 2 - q.oeil.x) < TOLERE && r.y < z + 9 && r.y + r.h > z - 3;
      if (!touche) { this.sur.delete(i); continue; } const t = (this.sur.get(i) ?? 0) + dt; this.sur.set(i, t); if (t < RESTE || this.pose.get(i)?.but === 1) continue;
      this.pose.set(i, { k: this.pose.get(i)?.k ?? 0, but: 1, dans: 0, t: 0 }); w.audio.sfx('item_put', { x: q.place.x, y: q.mur, gain: .5, rate: 1.4 }); this.geste(i, 'essaie', 3);
      if (this.qui.every(n => this.pose.get(n)?.but === 1)) { this.fete++; this.qui.forEach((n, k) => this.dans(2.2 + .22 * k, () => { this.geste(n, 'salue', 2.6); w.audio.sfx('cape', { x: rue.gens[n]!.place.x, y: rue.gens[n]!.mur, gain: .3, rate: 1.4 }); })); }
    }
  }
}
