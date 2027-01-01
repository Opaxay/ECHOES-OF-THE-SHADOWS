/** L'OREILLE DE L'ALLÉE (allee.ts) : ce qu'elle décide à la place des dormeurs, et depuis quand l'on se tait ou l'on marche. Sans un geste, personne ne nous prend jamais ; sous l'heure, personne n'entend ; et l'on a toujours vu et entendu avant de payer. */
import type { SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import type { Dormeurs } from './dortoir.dormeurs';
import { atteint } from './geants';

/** Ce qu'elle décide à la place des dormeurs (dortoir.dormeurs.ts) : qui s'éveille, quand, et qui nous prend. */
export interface Juge {
  /** 0..1, pour l'image et le coeur */ readonly danger: number; /** tout dort */ readonly calme: boolean;
  /** `force` : ce que pèse le pas à cet instant, 0 s'il ne s'entend pas. Rend celui qui nous prend. */ update(dt: number, force: number, couvert: boolean): Watcher | null;
  /** l'heure sonne ; `pardon` : on s'était tu, ils oublient */ heure(pardon: boolean): void;
  /** un choc : gamelle, chaîne, clochette. `n` : combien il en éveille, 0 s'il ne fait que les remuer */ choc(at: Vec2, portee: number, n: number): void;
  /** son geste à lui, avant la prise */ prendre?(v: Watcher): Script;
  oublier(): void;
}
export const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** lance : qui marche sans s'arrêter depuis plus longtemps que cela, l'heure ne lui pardonne rien, s. arret : immobile depuis tant, on s'est arrêté, s. glas : le silence dû entre deux coups, s. */
const K = { lance: 1.15, arret: .3, glas: 1 };
/** Depuis combien de temps on se tait, et depuis combien de temps on marche sans s'arrêter. */
export abstract class Ecoute {
  /** s sans un bruit ; s à marcher d'une traite, heure comprise */ protected silence = 9; protected lance = 0; private pose = 9; private voix = 9;
  constructor(protected w: World, protected d: Dormeurs) {}
  protected get nous() { return this.w.player.pos; }
  /** sous la cape et sans un geste : pour eux il n'y a personne */ protected get cache() { const p = this.w.player; return p.veiled && Math.hypot(p.vel.x, p.vel.y) < 14; }
  protected suivre(dt: number, force: number) { const p = this.w.player, bouge = !p.frozen && Math.hypot(p.vel.x, p.vel.y) >= 14; this.voix += dt; this.silence = force > 0 ? 0 : this.silence + dt; this.pose = bouge ? 0 : this.pose + dt; if (bouge) this.lance += dt; else if (this.pose > K.arret) this.lance = 0; }
  /** L'heure pardonne à qui s'est arrêté, ne serait-ce qu'un peu avant elle. */
  protected pardonne(tus: boolean) { return tus || this.lance < K.lance; }
  /** Ceux qui dorment, du plus proche au plus loin ; `devant` : nul n'est à plus de tant de px dans notre dos. */
  protected dormeurs(r: number, devant = 1e9) { const h = this.nous; return this.d.tous.filter(v => v.state === 'dort' && v.anim !== 'reveil_debout' && loin(v.pos, h) < r && v.pos.y < h.y + devant && atteint(this.w, v)).sort((a, b) => loin(a.pos, h) - loin(b.pos, h)); }
  protected son(id: SfxId, at: Vec2, gain = 1, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }
  /** Une seule cloche à la fois : sinon on n'entend plus laquelle. */
  protected glas(v: Watcher, gain = .85, rate = 1, force = false) { if (this.voix < K.glas && !force) return; this.voix = 0; this.son('watcher_toll', v.pos, gain, rate); }
}
