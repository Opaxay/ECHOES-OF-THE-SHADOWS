/**
 * DANS LA NEF, SANS ELLE. Rien ne nous retient plus au seuil : on peut sortir sans la petite cloche. Mais ici tout le monde en a une sur la tête, et c'est à cela qu'ils se reconnaissent.
 * Le dormeur le plus proche relève la tête, se tourne, vient, et son doigt cherche la nôtre : il touche le haut de notre tête, il retouche, il n'y a rien. Alors il nous prend. Ni la cape, ni l'immobilité, ni l'heure n'y changent rien ; revenir sur nos pas, si, tant qu'il ne nous a pas touchés.
 * On reprend dans la chambre, le lit fait, la cloche sur l'oreiller (le point `veille`) : il n'y a plus qu'elle à comprendre.
 */
import { TETE_NUE as T } from '../art/prise';
import type { Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import type { Dormeurs } from './dortoir.dormeurs';
import { atteint, ceder, face, Lueur, marcher, place } from './geants';
import { chemin, CORPS } from './voie';

const PAS = 1 / 60, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/**
 * avant : ce qu'on lui laisse toujours de pas après le seuil, s ; vu : le plus proche est à l'image, px ; tard : même s'il ne l'est pas, s.
 * tourne : il se tourne en se redressant, rad/s ; allure : il vient, px/s ; bras : à cette distance il nous tient, px ; seme : on l'a dépassé, un autre est plus près.
 */
const K = { avant: .8, vu: 156, tard: 2.4, glas: .4, tete: .7, debout: 1.6, tourne: 2.6, allure: 92, bras: 58, seme: 150, recule: 96 };

export class SansCloche {
  private nu = false; private t = 0; private lui: Watcher | null = null; /** ce qu'on a à craindre de lui, 0..1 */ danger = 0;
  constructor(private w: World, private geants: Dormeurs, private o: { /** une scène tient le héros */ tenir(): void; pris(v: Watcher): Script }) {}
  /** `nu` : il est dans la nef, et la petite cloche n'est ni sur lui ni à ses pieds. */
  update(dt: number, nu: boolean) {
    this.nu = nu; if (!this.lui) this.danger = Math.max(0, this.danger - dt / 2); if (!nu) { this.t = 0; return; } if (this.lui || this.w.player.frozen) return; this.t += dt; if (this.t < K.avant) return;
    const at = this.w.player.pos, v = this.geants.tous.filter(q => q.state === 'retour' || (q.state === 'dort' && q.anim !== 'reveil_debout')).sort((a, b) => loin(a.pos, at) - loin(b.pos, at))[0];
    // incliné pour l'heure, il finit de se relever d'abord
    if (v && v.anim !== 'salue' && (loin(v.pos, at) < K.vu || this.t > K.tard)) { this.lui = v; this.w.run(this.venir(v)); }
  }
  private son(id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }
  private vers(v: Watcher, pas: number) { const p = this.w.player.pos, cap = Math.atan2(p.y - v.pos.y, p.x - v.pos.x), d = Math.atan2(Math.sin(cap - v.cap!), Math.cos(cap - v.cap!)); v.cap = Math.abs(d) <= pas ? cap : v.cap! + Math.sign(d) * pas; v.facing = Math.cos(v.cap) < 0 ? -1 : 1; }

  /** Il relève la tête, se tourne vers nous, et vient. On est libre de ses pas jusqu'à ce qu'il soit à portée de bras. */
  private *venir(v: Watcher): Script {
    const w = this.w, p = w.player, dormait = v.state === 'dort'; v.state = 'script'; v.cap ??= v.facing < 0 ? Math.PI : 0;
    if (dormait) { v.anim = 'reveil_debout'; v.animTime = 0; for (let t = 0; t < K.debout; t += PAS) { if (t < K.glas && t + PAS >= K.glas) this.son('watcher_toll', v.pos, .8); if (t > K.tete) this.vers(v, K.tourne * PAS); this.danger = Math.max(this.danger, .35 * Math.min(1, t / .6)); yield 0; } }
    for (;;) {
      const d = loin(v.pos, p.pos), autre = this.geants.tous.some(q => q !== v && q.state === 'dort' && loin(q.pos, p.pos) < d - 40);
      // demi-tour : il ne nous suit pas chez nous ; ou nous l'avons semé, et un autre est plus près
      if (!this.nu || (d > K.seme && autre)) { this.geants.rentrer(v); this.lui = null; this.t = this.nu ? K.avant : 0; return; }
      this.danger = Math.max(.35, Math.min(.8, 1.1 - d / 240)); if (d <= K.bras && atteint(w, v) && !p.frozen) break;
      const q = chemin(w, v.pos, p.pos, CORPS.heros - 1)?.[0]; if (!q || d < 30) { v.anim = 'listen'; this.vers(v, K.tourne * PAS); yield 0; continue; }
      const u = loin(v.pos, q), k = Math.min(1, K.allure * PAS / Math.max(u, .01)); v.anim = 'walk'; v.cap = Math.atan2(q.y - v.pos.y, q.x - v.pos.x); v.pos.x += (q.x - v.pos.x) * k; v.pos.y += (q.y - v.pos.y) * k; yield 0;
    }
    yield* this.trouver(v);
  }
  /** Sa main sur notre tête : rien. */
  private *trouver(v: Watcher): Script {
    const w = this.w, p = w.player; this.o.tenir(); p.vel.x = p.vel.y = 0; this.danger = 1; const l = place(w, v, T.ecart, T.y, K.recule);
    if (l) {
      const lueur = new Lueur(w, l.s, l.nous, 1, .8), la = ceder(w, v, l, 70); w.audio.hush?.({ depth: .85, fade: .6, keep: ['breath_giant', 'touch', 'watcher_step', 'watcher_toll', 'cape', 'hour'] });
      try {
        const va = marcher(w, v, l.la, K.allure, l.s === 1 ? 0 : Math.PI, l.route); for (let n = va.next(); !n.done; n = va.next()) { lueur.update(true); yield n.value; }
        while (!la()) { v.anim = 'idle'; yield 0; } face(p, v.pos); v.anim = 'effleure_tete'; v.animTime = 0; let t = 0; const passe = (s: number) => t < s && v.animTime >= s;
        while (v.animTime < T.fin) {
          lueur.update(true); if (passe(T.penche)) { this.son('breath_giant', v.pos, .7); p.anim = 'look_up'; }
          if (passe(T.contact)) { this.son('touch', p.pos, .6, .9); w.ping({ ...p.pos, z: T.z }, .2); } if (passe(T.encore)) this.son('touch', p.pos, .75, 1.05); if (passe(T.compris)) this.son('breath_giant', v.pos, .9, .85); t = v.animTime; yield 0;
        }
      } finally { lueur.retirer(); w.audio.hush?.(null, .8); }
    }
    yield* this.o.pris(v);
  }
}
