/** CEUX QU'UN COUP RÉVEILLE. Un homme de la file ôte sa sangle et devient un vrai veilleur ; bredouille, il revient à sa place et la reprend. Son ombre, longue et droite, marche avec lui : on tient dedans. */
import type { DrawSprite, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import type { File, Homme } from './attelage.file';
import { FILE, PAS } from './attelage.room';
import { PHALENE } from './route.gens';

/** `retour` : un peu moins vite que nous à pas de loup (31) ; `vient` : bien moins vite que nous en marchant. `loin` : jamais celui qu'on touche ; `nuit` : ce qu'il sent d'une lanterne, en plein jour ; `h` : ce qui fait son ombre ; `bas` : il reste près du rail, et son ombre couvre tout le passage. */
const K = { retour: 28, bas: 248, vient: 36, ouie: 100, nuit: 58, loin: 104, max: 2, ombre: 15, h: 78, detele: 3 };
export interface Garde { h: Homme; v: Watcher | null; t: number; ou: Vec2; mites: DrawSprite[]; k: number; /** s passées à reprendre sa place, une fois devant */ rentre: number }

export class Gardes {
  readonly dehors: Garde[] = [];
  constructor(private w: World, private file: File) {}
  /** Le coup a sonné en `ou` : le plus proche l'a pris pour lui. */
  reveiller(ou: Vec2): Garde | null {
    if (this.dehors.length >= K.max) return null; const p = this.w.player.pos, d = (h: Homme) => { const q = this.file.place(h.i); return Math.hypot(q.x - p.x, q.y - p.y); };
    const h = this.file.hommes.filter(q => !q.parti && q.pose !== 'detele' && q.pose !== 'rattele' && q.i < FILE.sures - 2 && !(q.i & 1) && d(q) > K.loin).sort((a, b) => d(a) - d(b))[0]; if (!h) return null;
    this.file.joue(h, 'detele'); const g: Garde = { h, v: null, t: 0, ou: { ...ou }, mites: [], k: 0, rentre: 0 }; this.dehors.push(g); return g;
  }
  /** Tous rentrent, sans plus rien chercher. */
  rappeler() { for (const g of this.dehors) if (g.v && g.v.state !== 'dort' && g.v.state !== 'script') g.v.state = 'retour'; }
  private lacher(g: Garde) {
    const w = this.w, a = this.file.place(g.h.i); g.ou.y = Math.min(g.ou.y, K.bas); g.h.parti = true; g.v = { id: 'haleur' + g.h.i, pos: { ...a }, facing: 1, state: 'ronde', path: [{ ...a }], speed: K.vient, hearing: K.ouie, heat: K.nuit, target: null, anim: 'idle', animTime: 0, standing: true, cap: 0 };
    w.watchers.push(g.v); w.noise(g.ou, Math.hypot(g.ou.x - a.x, g.ou.y - a.y) + 60);
  }
  private rentrer(g: Garde) {
    const w = this.w, i = w.watchers.indexOf(g.v!); if (i >= 0) w.watchers.splice(i, 1); w.setBlock('garde' + g.h.i, null); for (const m of g.mites) w.extraSprites.splice(w.extraSprites.indexOf(m), 1);
    g.h.parti = false; g.h.pas = this.file.dx; this.file.joue(g.h, 'rattele'); this.dehors.splice(this.dehors.indexOf(g), 1);
  }
  /** Devant sa place : deux pas, il se retourne vers les autres, et sa main cherche la sangle. */
  private reprendre(g: Garde, a: Vec2, dt: number) {
    const v = g.v!, x = a.x - v.pos.x, y = a.y - v.pos.y, l = Math.hypot(x, y); v.state = 'script';
    if (l > .8) { const q = Math.min(1, K.retour * dt / l); v.anim = 'walk'; v.cap = l > 5 ? Math.atan2(y, x) : v.cap; v.pos.x += x * q; v.pos.y += y * q; g.rentre = 0; return; }
    v.pos.x = a.x; v.pos.y = a.y; if (v.anim !== 'idle') { v.anim = 'idle'; v.animTime = 0; } v.cap = 0; g.rentre += dt; if (g.rentre > .55 && Math.abs(this.file.dx % PAS) < .01) this.rentrer(g);
  }
  update(dt: number) {
    const w = this.w;
    for (const g of [...this.dehors]) {
      g.t += dt; if (!g.v) { if (g.t > K.detele) this.lacher(g); continue; }
      const v = g.v, a = this.file.attache(g.h.i), x = v.path[0]!; x.x = a.x; x.y = a.y; v.speed = v.state === 'retour' ? K.retour : K.vient;
      if (v.state === 'script' || ((v.state === 'retour' || v.state === 'dort') && Math.abs(v.pos.x - a.x) < 9 && Math.abs(v.pos.y - a.y) < 26)) this.reprendre(g, a, dt); else if (v.state === 'dort') v.state = 'retour';
      if (!g.v || !this.dehors.includes(g)) continue; w.setBlock('garde' + g.h.i, { kind: 'box', x0: v.pos.x - K.ombre, x1: v.pos.x + K.ombre, y0: v.pos.y - 3, y1: v.pos.y, z0: 0, z1: K.h });
      this.voleter(g, dt);
    }
  }
  /** De petites phalènes ne quittent pas l'ombre ; quand il repart, elles repartent avec la sienne. */
  private voleter(g: Garde, dt: number) {
    const w = this.w, v = g.v!, dir = w.ambience.sunDir; if (!g.mites.length) { g.mites = [46, 72, 98].map(() => ({ frame: PHALENE[0]!, x: v.pos.x, y: v.pos.y + 40, z: 12, alpha: 0 })); w.extraSprites.push(...g.mites); }
    g.k += ((v.state === 'retour' || v.state === 'script' ? 1 : 0) - g.k) * Math.min(1, dt * 1.5);
    g.mites.forEach((m, i) => { const t = w.time * (1.3 + i * .17) + i * 2.1, d = 44 + i * 26 + 8 * Math.sin(t * .7), x = v.pos.x + dir.x / dir.y * d; m.frame = PHALENE[Math.floor(w.time * 11 + i) % 2]!; m.x = x + 7 * Math.sin(t * 1.9); m.y = v.pos.y + d; m.z = 13 + 5 * Math.sin(t * 2.7); m.alpha = g.k > .5 && w.shade({ x: m.x, y: m.y }) > .4 ? 1 : 0; });
  }
}
