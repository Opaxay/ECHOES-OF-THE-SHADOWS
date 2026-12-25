/**
 * LA CAPE DEVANT DES AVEUGLES. Une seule règle, au dortoir comme à la forge : voilé ET immobile, on n'est plus là.
 * Celui qui nous cherche vient jusqu'à nous, se penche, écoute, ne trouve rien, et rentre. Un pas, ou la cape lâchée sous sa main, et il nous tient.
 * Voilé en marchant, on n'est que discret : le pas pèse trois fois moins, partout pareil (PAS dans dortoir.dormeurs.ts, `step` dans src/world/player.ts).
 */
import type { SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { pendant } from './seuil.echos';

const PAS = 1 / 60;
/** bras : jusqu'où il étend la main quand il se penche (`penche_ecoute`), px. pres : d'où il sent qu'il y a peut-être quelqu'un. ecoute : combien de temps il reste au-dessus de nous, s. bouge : au-delà on n'est plus immobile, px/s. */
export const CAPE = { bras: 42, pres: 54, ecoute: 2.7, bouge: 14 } as const;
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Il vient se mettre à portée de main, du côté où il est déjà. */
export function* venir(w: World, v: Watcher, at: Vec2, allure = 80): Script {
  const cote = at.x < v.pos.x ? 1 : -1, de = { ...v.pos }, but = { x: at.x + cote * CAPE.bras, y: at.y + 2 }, d = loin(de, but); v.state = 'script'; v.cap = cote === 1 ? Math.PI : 0;
  if (d > 4) { v.anim = 'walk'; w.audio.sfx('watcher_step', { ...but, gain: .8 }); yield* pendant(Math.max(.25, d / allure), k => { v.pos.x = de.x + (but.x - de.x) * k; v.pos.y = de.y + (but.y - de.y) * k; }); }
}

export class Cape {
  private sur: Watcher | null = null;
  /** `pris` : sa main s'est refermée. `rentre` : il n'a rien trouvé. */
  constructor(private w: World, private o: { pris(v: Watcher): void; rentre(v: Watcher): void }) {}
  /** Voilé, sans un geste : pour eux, personne. */
  get tient() { const p = this.w.player; return p.veiled && Math.hypot(p.vel.x, p.vel.y) < CAPE.bouge; }
  /** Ce que l'image en montre, y compris la première fois. */
  get fondu() { return this.tient || this.w.player.anim === 'veiled'; }
  private son(id: SfxId, at: Vec2, gain: number) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain }); }

  /** À chaque pas du lieu, avec ceux qui sont debout. Celui qui cherche vient voir ; celui dont la ronde passe sur nous s'arrête aussi. Un seul se penche, les autres le laissent faire et rentrent. */
  update(geants: readonly Watcher[]) {
    if (!this.tient || this.w.inEcho) return;
    for (const v of geants) { const d = loin(v.pos, this.w.player.pos); if (v.state === 'cherche' ? d > CAPE.pres : v.state !== 'ronde' || d > CAPE.bras) continue; if (this.sur) v.state = 'retour'; else { this.sur = v; this.w.run(this.pencher(v)); } }
  }
  private *pencher(v: Watcher): Script {
    const w = this.w; let perdu = false; const tenu = () => { perdu ||= !this.tient; return perdu; };
    const vient = venir(w, v, { ...w.player.pos }); for (let n = vient.next(); !n.done && !tenu(); n = vient.next()) yield n.value;
    if (!perdu) { v.anim = 'penche_ecoute'; v.animTime = 0; this.son('breath_giant', v.pos, .8); for (let t = 0; t < CAPE.ecoute && !tenu(); t += PAS) yield 0; }
    this.sur = null; if (v.state !== 'script') return; // une autre scène l'a repris
    if (perdu) { v.state = 'cherche'; this.o.pris(v); return; }
    v.anim = 'idle'; yield .9; if (v.state === 'script') this.o.rentre(v);
  }
  /**
   * La première fois, c'est lui qui la tire sur lui, d'instinct : on voit ce qu'elle fait avant d'en avoir besoin. Le lieu tient le héros, et le rend après.
   * Il ne la lâche qu'une fois le géant rendormi : ça aussi, on le voit.
   */
  *montrer(v: Watcher): Script {
    const w = this.w, p = w.player; this.sur = v; v.state = 'script'; v.anim = 'remue'; v.animTime = 0; yield .5; this.son('watcher_toll', v.pos, .5); yield .5;
    p.facing = Math.abs(v.pos.x - p.pos.x) > 12 ? (v.pos.x > p.pos.x ? 'e' : 'w') : v.pos.y > p.pos.y ? 's' : 'n'; w.audio.hush?.({ depth: .85, fade: .8, keep: ['breath_giant', 'cape', 'watcher_step', 'watcher_toll', 'hour'] });
    try {
      const vient = venir(w, v, { ...p.pos }, 58); let t = 0; for (let n = vient.next(); !n.done; n = vient.next()) { if (t < .3 && (t += PAS) >= .3) { p.anim = 'veiled'; this.son('cape', p.pos, 1); } yield n.value; }
      p.anim = 'veiled'; v.anim = 'penche_ecoute'; v.animTime = 0; yield 1.2; this.son('breath_giant', v.pos, .9); yield CAPE.ecoute - .7; v.anim = 'idle'; yield .6; this.o.rentre(v); t = 0; yield () => v.state === 'dort' || (t += PAS) > 4;
    } finally { p.anim = null; this.sur = null; w.audio.hush?.(null, 1.2); }
  }
}
