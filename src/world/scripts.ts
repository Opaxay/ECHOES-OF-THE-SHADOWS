import type { Script } from '../levels/api';

interface Running { gen: Script; wait: number | (() => boolean); dead: boolean; busy: boolean }

/** Un script peut s'arrêter lui-même : on ne ferme pas un générateur en cours d'exécution. */
const kill = (r: Running) => { if (r.dead) return; r.dead = true; if (!r.busy) r.gen.return(); };

/** Fait avancer les scripts en générateurs : `yield 1.5` attend, `yield () => cond` guette, `yield* autre()` enchaîne. */
export class Scripts {
  private list: Running[] = [];
  get count() { return this.list.length; }

  run(gen: Script): () => void {
    const r: Running = { gen, wait: 0, dead: false, busy: false };
    this.list.push(r);
    this.advance(r, 0);          // le premier geste part dans l'image même, sinon une cinématique « clignote »
    return () => kill(r);
  }
  update(dt: number) {
    for (const r of [...this.list]) if (!r.dead) this.advance(r, dt);
    this.list = this.list.filter(r => !r.dead);
  }
  clear() { for (const r of this.list) kill(r); this.list = []; }

  private advance(r: Running, dt: number) {
    let left = dt;
    // le reliquat d'attente se reporte : dix `yield 0.1` durent bien une seconde
    for (let guard = 0; guard < 1000; guard++) {
      if (typeof r.wait === 'function') { if (!r.wait()) return; }
      else if (r.wait > left + 1e-9) { r.wait -= left; return; }
      else left -= r.wait;
      r.busy = true;
      let n; try { n = r.gen.next(); } finally { r.busy = false; }
      if (n.done) { r.dead = true; return; }
      if (r.dead) { r.gen.return(); return; }
      if (typeof n.value === 'function') { r.wait = n.value; if (!n.value()) return; }
      else r.wait = Math.max(0, n.value);
      if (r.wait === 0) { r.wait = 1e-6; return; }  // `yield 0` rend la main jusqu'à l'image suivante
    }
  }
}
