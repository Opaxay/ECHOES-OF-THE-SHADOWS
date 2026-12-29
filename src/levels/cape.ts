/**
 * LA CAPE DEVANT DES AVEUGLES. Une seule règle, au dortoir comme à la forge : voilé ET immobile, on n'est plus là.
 * Celui qui nous cherche vient tout près, se penche, et son doigt touche la petite cloche qui dépasse de la cape : elle tinte, il écoute, et rentre. Un pas, ou la cape lâchée pour de bon sous sa main, et il nous tient.
 * Ce qu'on voit de lui, son doigt, sa cloche qui tombe : geants.ts.
 * Voilé en marchant, on n'est que discret : le pas pèse trois fois moins, partout pareil (PAS dans dortoir.dormeurs.ts, `step` dans src/world/player.ts).
 */
import type { SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { atteint, effleurer } from './geants';

const PAS = 1 / 60, /** près du but, il ralentit d'autant (K.grope, src/world/watcher.ts) */ TATE = .8;
/** bras : jusqu'où il étend la main, px. pres : d'où il sent qu'il y a peut-être quelqu'un. bouge : au-delà on n'est plus immobile, px/s. sursis : la cape retombe, s ; un doigt qui glisse et se rattrape sans un pas ne perd pas la partie, comme au dortoir quand l'heure tombe. */
export const CAPE = { bras: 42, pres: 62, bouge: 14, sursis: .35 } as const;
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export class Cape {
  private sur: Watcher | null = null; /** ceux qui se tiennent devant nous, la main tendue : le chemin qu'ils auraient encore, px, et leur allure */ private retenus = new Map<Watcher, { reste: number; allure: number }>();
  /** là où chacun a déjà touché, et n'a trouvé personne : sa ronde n'y revient pas ; un bruit, si */ private vus = new Map<Watcher, Vec2>();
  /** `pris` : sa main s'est refermée. `rentre` : il n'a rien trouvé. */
  constructor(private w: World, private o: { pris(v: Watcher): void; rentre(v: Watcher): void }) {}
  /** Voilé, sans un geste : pour eux, personne. */
  get tient() { const w = this.w, p = w.player; if (Math.hypot(p.vel.x, p.vel.y) >= CAPE.bouge) return false; if (p.veiled) { this.tenue = w.time; return true; } return !p.frozen && w.time - this.tenue < CAPE.sursis; }
  /** quand on l'a tenue pour la dernière fois */ private tenue = -9;
  /** Ce que l'image en montre, y compris la première fois. */
  get fondu() { return this.tient || this.w.player.anim === 'veiled'; }
  private son(id: SfxId, at: Vec2, gain: number) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain }); }

  /** À chaque pas du lieu, avec ceux qui sont debout. Celui qui cherche vient voir ; celui dont la ronde passe sur nous s'arrête aussi. Un seul se penche, les autres le laissent faire et rentrent. */
  update(geants: readonly Watcher[]) {
    this.retenir(geants);
    const la = this.tient ? { ...this.w.player.pos } : null; for (const v of geants) v.evite = la;
    if (!this.tient || this.w.inEcho) return;
    for (const v of geants) { const d = loin(v.pos, this.w.player.pos); if (d > CAPE.pres || (v.state !== 'cherche' && v.state !== 'ronde') || !atteint(this.w, v)) continue; const vu = v.state === 'ronde' && this.vus.get(v); if (vu && loin(vu, this.w.player.pos) < CAPE.bouge) continue; if (this.sur) v.state = 'retour'; else { this.sur = v; this.w.run(this.pencher(v)); } }
  }
  /**
   * Sans un geste mais à découvert, là où il a entendu : il allait nous marcher dessus. Il s'arrête à longueur de bras, et ne nous prend qu'à l'instant où il nous aurait touchés :
   * une heure qui sonne entre-temps nous sauve comme avant. Bouger ne sauve que s'il lui restait du chemin (`touche`, dans src/world/watcher.ts).
   */
  private retenir(geants: readonly Watcher[]) {
    const w = this.w, p = w.player, d = (v: Watcher) => loin(v.pos, p.pos), calme = !this.tient && !p.frozen && !w.inEcho && p.z < 30, bouge = Math.hypot(p.vel.x, p.vel.y) >= CAPE.bouge;
    for (const [v, r] of this.retenus) {
      r.reste -= r.allure * TATE * PAS; const pris = calme && v.state === 'cherche' && r.reste <= (bouge ? 26 : 8), fini = pris || bouge || !calme || v.state !== 'cherche';
      if (fini) { this.retenus.delete(v); if (!v.speed) v.speed = r.allure; } if (pris) return this.o.pris(v);
    }
    if (calme && !bouge) for (const v of geants) if (v.state === 'cherche' && v.speed && v.target && loin(v.target, p.pos) < 8 && d(v) <= CAPE.bras + 12 /* son élan */ && atteint(w, v)) { this.retenus.set(v, { reste: d(v), allure: v.speed }); v.speed = 0; }
  }
  private *pencher(v: Watcher): Script {
    const trouve = yield* this.examiner(v); if (v.state !== 'script') return; // une autre scène l'a repris
    if (trouve) { v.state = 'cherche'; this.o.pris(v); } else { this.vus.set(v, { ...this.w.player.pos }); this.o.rentre(v); }
  }
  /** Il se penche sur nous et touche. Rend `true` si l'on a bougé avant qu'il retire sa main. */
  *examiner(v: Watcher): Generator<number | (() => boolean), boolean, void> {
    let perdu = false; this.sur = v; try { yield* effleurer(this.w, v, () => (perdu ||= !this.tient)); } finally { this.sur = null; }
    if (!perdu && v.state === 'script') { v.anim = 'idle'; yield .3; } return perdu;
  }
  /**
   * La première fois, c'est lui qui la tire sur lui, d'instinct : on voit ce qu'elle fait avant d'en avoir besoin. Le lieu tient le héros, et le rend après.
   * Il ne la lâche qu'une fois le géant rendormi : ça aussi, on le voit.
   */
  *montrer(v: Watcher): Script {
    const w = this.w, p = w.player; this.sur = v; v.state = 'script'; v.anim = 'remue'; v.animTime = 0; yield .5; this.son('watcher_toll', v.pos, .5); yield .92; // sa main est redescendue
    p.facing = Math.abs(v.pos.x - p.pos.x) > 12 ? (v.pos.x > p.pos.x ? 'e' : 'w') : v.pos.y > p.pos.y ? 's' : 'n'; w.audio.hush?.({ depth: .85, fade: .8, keep: ['breath_giant', 'cape', 'bell', 'touch', 'watcher_step', 'watcher_toll', 'hour'] });
    try {
      const vient = effleurer(w, v, () => false, 58); let t = 0; for (let n = vient.next(); !n.done; n = vient.next()) { if (t < .3 && (t += PAS) >= .3) { p.anim = 'veiled'; this.son('cape', p.pos, 1); } yield n.value; }
      v.anim = 'idle'; yield .3; this.o.rentre(v); t = 0; yield () => v.state === 'dort' || (t += PAS) > 4;
    } finally { p.anim = null; this.sur = null; w.audio.hush?.(null, 1.2); }
  }
}
