/** CEUX QU'UN COUP RÉVEILLE. Un homme de la file ôte sa sangle et devient un vrai veilleur ; bredouille, il revient à sa place et la reprend. Son ombre, longue et droite, marche avec lui : on tient dedans. */
import type { DrawSprite, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import type { File, Homme } from './attelage.file';
import { FILE } from './attelage.room';
import { PHALENE } from './route.gens';

/** Il marche un peu moins vite que nous à pas de loup (31). `loin` : jamais celui qu'on touche ; `nuit` : ce qu'il sent d'une lanterne, en plein jour. */
const K = { allure: 28, ouie: 100, nuit: 58, loin: 104, max: 2, ombre: 15, detele: 1.7 };
export interface Garde { h: Homme; v: Watcher | null; t: number; ou: Vec2; mites: DrawSprite[]; k: number }

export class Gardes {
  readonly dehors: Garde[] = [];
  constructor(private w: World, private file: File) {}
  /** Le coup a sonné en `ou` : le plus proche l'a pris pour lui. */
  reveiller(ou: Vec2): Garde | null {
    if (this.dehors.length >= K.max) return null; const p = this.w.player.pos, d = (h: Homme) => { const q = this.file.place(h.i); return Math.hypot(q.x - p.x, q.y - p.y); };
    const h = this.file.hommes.filter(q => !q.parti && q.pose !== 'detele' && q.pose !== 'rattele' && q.i < FILE.sures - 2 && !(q.i & 1) && d(q) > K.loin).sort((a, b) => d(a) - d(b))[0]; if (!h) return null;
    this.file.joue(h, 'detele'); const g: Garde = { h, v: null, t: 0, ou: { ...ou }, mites: [], k: 0 }; this.dehors.push(g); this.w.audio.sfx('watcher_toll', { ...this.file.place(h.i), gain: .8 }); return g;
  }
  /** Tous rentrent, sans plus rien chercher. */
  rappeler() { for (const g of this.dehors) if (g.v && g.v.state !== 'dort') g.v.state = 'retour'; }
  private lacher(g: Garde) {
    const w = this.w, a = this.file.place(g.h.i); g.h.parti = true; g.v = { id: 'haleur' + g.h.i, pos: { ...a }, facing: 1, state: 'ronde', path: [{ ...a }], speed: K.allure, hearing: K.ouie, heat: K.nuit, target: null, anim: 'idle', animTime: 0, standing: true, cap: 0 };
    w.watchers.push(g.v); w.noise(g.ou, Math.hypot(g.ou.x - a.x, g.ou.y - a.y) + 60); w.audio.sfx('rope', { ...a, gain: .6, rate: .8 });
  }
  private rentrer(g: Garde) {
    const w = this.w, i = w.watchers.indexOf(g.v!); if (i >= 0) w.watchers.splice(i, 1); w.setBlock('garde' + g.h.i, null); for (const m of g.mites) w.extraSprites.splice(w.extraSprites.indexOf(m), 1);
    g.h.parti = false; this.file.joue(g.h, 'rattele'); w.audio.sfx('chain', { ...this.file.place(g.h.i), gain: .5 }); this.dehors.splice(this.dehors.indexOf(g), 1);
  }
  update(dt: number) {
    const w = this.w;
    for (const g of [...this.dehors]) {
      g.t += dt; if (!g.v) { if (g.t > K.detele) this.lacher(g); continue; }
      const v = g.v, a = this.file.place(g.h.i), x = v.path[0]!; x.x = a.x; x.y = a.y;
      if (v.state === 'dort') { if (Math.hypot(v.pos.x - a.x, v.pos.y - a.y) < 14) { this.rentrer(g); continue; } v.state = 'retour'; }
      w.setBlock('garde' + g.h.i, { kind: 'box', x0: v.pos.x - K.ombre, x1: v.pos.x + K.ombre, y0: v.pos.y - 3, y1: v.pos.y, z0: 0, z1: FILE.h - 6 });
      this.voleter(g, dt);
    }
    // qui revient reprend sa sangle, puis la même attente que les autres
    for (const h of this.file.hommes) if (h.pose === 'rattele' && h.t > 1.8) this.file.joue(h, 'repos');
  }
  /** De petites phalènes ne quittent pas l'ombre ; quand il repart, elles repartent avec la sienne. */
  private voleter(g: Garde, dt: number) {
    const w = this.w, v = g.v!, dir = w.ambience.sunDir; if (!g.mites.length) { g.mites = [46, 72, 98].map(() => ({ frame: PHALENE[0]!, x: v.pos.x, y: v.pos.y + 40, z: 12, alpha: 0 })); w.extraSprites.push(...g.mites); }
    g.k += ((v.state === 'retour' ? 1 : 0) - g.k) * Math.min(1, dt * 1.5);
    g.mites.forEach((m, i) => { const t = w.time * (1.3 + i * .17) + i * 2.1, d = 44 + i * 26 + 8 * Math.sin(t * .7), x = v.pos.x + dir.x / dir.y * d; m.frame = PHALENE[Math.floor(w.time * 11 + i) % 2]!; m.x = x + 7 * Math.sin(t * 1.9); m.y = v.pos.y + d; m.z = 13 + 5 * Math.sin(t * 2.7); m.alpha = g.k > .5 && w.shade({ x: m.x, y: m.y }) > .4 ? 1 : 0; });
  }
}
