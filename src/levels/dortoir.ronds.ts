/**
 * CE QUE FONT NOS PAS. Tête nue aussi, un pas qu'on entend laisse un rond dans la poussière, grand comme le bruit : large quand on marche, à peine plus qu'une botte sous la cape.
 * Sous l'heure, il n'y en a pas : rien ne s'entend. Sous la cloche, le son les dessine déjà (src/render/shaders/son.ts).
 */
import type { DrawSprite, Vec2 } from '../core/types';
import type { World } from './api';
import { rond } from './dortoir.dessins';

/** part : rayon (px) pour une portée de 100 ; vie : le temps de s'ouvrir, s ; voix : sa force à la naissance */
const K = { part: .52, vie: .6, voix: .95 };

export class Ronds {
  private l: { s: DrawSprite; r: number; t: number; vie: number }[] = [];
  constructor(private w: World) {}
  pas(at: Vec2, portee: number) { this.onde(at, portee * K.part, K.vie); }
  /** N'importe quel bruit : `r` jusqu'où il s'ouvre, px ; `vie`, en combien de temps, s. */
  onde(at: Vec2, r: number, vie: number) { if (this.l.length > 6) return; const s: DrawSprite = { frame: rond(4), x: Math.round(at.x), y: Math.round(at.y), alpha: K.voix }; this.l.push({ s, r, t: 0, vie }); this.w.extraSprites.push(s); }
  update(dt: number) {
    if (!this.l.length) return;
    for (const q of this.l) { q.t += dt; const k = Math.min(1, q.t / q.vie); q.s.frame = rond(4 + Math.round((Math.max(5, q.r) - 4) * k * (2 - k) / 2) * 2); q.s.alpha = K.voix * (1 - k * k); }
    const finis = this.l.filter(q => q.t >= q.vie).map(q => q.s); if (!finis.length) return; this.l = this.l.filter(q => q.t < q.vie); this.w.extraSprites = this.w.extraSprites.filter(s => !finis.includes(s));
  }
}
