/**
 * LES LAMPES À PIED : on les prend et on les pose comme la lanterne, avec la même touche, et on règle la hauteur de leur flamme, posées ou en main.
 * Une seule flamme dans la main. Une main pleine pose ; une main vide prend celle qui est cernée, sinon celle qu'il a devant lui.
 */
import type { PlacedObject, PropId, RGB, Vec2, Vec3 } from '../core/types';
import type { Lamp } from '../levels/api';
import { damp, dist } from './geom';
import { Flamme, LANTERN } from './lantern';
import { facingVec } from './player';
import type { GameWorld } from './index';

/** Hauteur de flamme et modèle à chaque cran du mât. */
export const NOTCH = [14, 38, 62] as const;
const MODEL: readonly PropId[] = ['lampe_rampe', 'lampe_rampe_mi', 'lampe_rampe_haut'];
/** Un peu plus pâle que la lanterne : deux ombres croisées se distinguent mieux. */
const GLOW: { color: RGB; intensity: number } = { color: [1, .76, .46], intensity: .9 };

export class Lampe extends Flamme {
  readonly id: string; /** hauteur du mât, qui coulisse */ mast: number = NOTCH[0]; /** l'objet dans le lieu ; null dans la main */ prop: PlacedObject | null = null;
  protected override readonly room = 6;
  override get near() { return !this.state.fixe && super.near; }
  constructor(w: GameWorld, readonly state: Lamp) { super(w); this.id = 'lampe:' + state.id; this.mast = NOTCH[state.notch]; this.power = state.lit ? 1 : 0; this.settleIn(); this.sync(); }
  /** En main elle garde sa hauteur : l'ombre qu'on voit en la portant est celle qu'elle fera posée. */
  protected override get lift() { return this.mast - NOTCH[0]; }
  /** le modèle du cran où elle est, même pendant que le mât coulisse */
  get model(): PropId { return MODEL[this.state.notch]!; }
  protected foot(): Vec3 { const { x, y, z } = this.state.pos; return { x, y, z: z + this.mast }; }
  protected glow() { const l = this.state; return { radius: l.radius ?? this.w.room.reach ?? LANTERN.radius, color: l.color ?? GLOW.color, intensity: l.intensity ?? GLOW.intensity }; }
  update(dt: number) { this.mast = damp(this.mast, NOTCH[this.state.notch], 11, dt); this.place(dt); this.sync(); }
  /** Le pied suit la flamme : il descend de la main au sol avec elle. */
  body(at: Vec3 = this.shown): Omit<PlacedObject, 'uid'> { const m = this.mast, i = NOTCH.reduce((b, h, k) => (Math.abs(h - m) < Math.abs(NOTCH[b]! - m) ? k : b), 0); return { model: MODEL[i]!, pos: { x: at.x, y: at.y, z: Math.max(0, at.z - m) }, yaw: 0, flip: 0, castsShadow: false, visible: true }; }
  private sync() {
    const w = this.w; if (this.state.carried) { if (this.prop) w.removeObject(this.prop.uid); this.prop = null; return; }
    this.prop ??= w.addObject('lampe_rampe', this.state.pos, 0, 0, { pickable: false }); Object.assign(this.prop, this.body());
  }
  drop() { if (this.prop) this.w.removeObject(this.prop.uid); this.prop = null; }
}

export class Lampes {
  private ctl = new Map<Lamp, Lampe>();
  constructor(private w: GameWorld) {}
  clear() { this.ctl.clear(); }
  get all(): Lampe[] { return [...this.ctl.values()]; }
  /** celle qu'il tient */
  get held(): Lampe | null { for (const c of this.ctl.values()) if (c.state.carried) return c; return null; }
  get(id: string) { return this.all.find(c => c.state.id === id) ?? null; }

  /** Suit la liste du niveau, qui ajoute et retire des lampes quand il veut. */
  sync() { const l = this.w.lamps; for (const s of l) if (!this.ctl.has(s)) this.ctl.set(s, new Lampe(this.w, s)); for (const [s, c] of this.ctl) if (!l.includes(s)) { c.drop(); this.ctl.delete(s); } }
  update(dt: number) { this.sync(); for (const c of this.ctl.values()) c.update(dt); }

  /** Pieds des lampes déjà posées, contre lesquels une autre ne se pose pas. Ni notre lanterne derrière une lampe à pied, ni l'une devant l'autre : on ne la verrait plus. */
  feet(but: Flamme) {
    const la = this.w.lamp, cache = (c: Flamme) => (but === la ? -1 : c === la ? 1 : 0);
    return [la, ...this.all].filter(c => c !== but && !c.state.carried && c.state.pos.z < 4 && this.ctl.size > 0).flatMap(c => { const { x, y } = c.state.pos, s = cache(c); return [{ x, y, r: 5 }, ...(s ? [{ x, y: y + s * 8, r: 6 }, { x, y: y + s * 16, r: 5 }] : [])]; });
  }
  /** La lampe à pied la plus proche devant lui, pour la main. */
  get pres(): { kind: 'lamp'; id: string } | null { const p = this.w.player, f = facingVec(p.facing), l = this.all.filter(c => c.near).sort((a, b) => front(p.pos, f, a.state.pos) - front(p.pos, f, b.state.pos))[0]; return l ? { kind: 'lamp', id: l.state.id } : null; }
  /** Celle que la touche prendrait : celle qu'on montre ; sinon la nôtre, si elle est à portée ; sinon la plus proche devant lui. */
  get next(): Flamme | null {
    const w = this.w, t = w.hand.target, p = w.player, f = facingVec(p.facing), aimed = t?.kind === 'lamp' ? this.get(t.id) : null; if (aimed?.near && (w.hand.montree || !w.lamp.near || w.hand.dosA(w.lantern.pos, aimed.state.pos))) return aimed; if (w.lamp.near) return w.lamp;
    let best: Flamme | null = null, bs = Infinity; for (const c of this.all) { if (!c.near) continue; const s = front(p.pos, f, c.state.pos); if (s < bs) { bs = s; best = c; } } return best;
  }
  key() { const had = this.w.inHand; if (had) had.put(); else this.next?.take(); }
  /** « Use » sur une lampe cernée : on la prend, en posant d'abord ce qu'on tient ; éteinte, on l'allume à la flamme qu'on porte. */
  use(id: string) { const w = this.w, c = this.get(id); if (!c) return; if (!c.state.lit && w.canKindle) { w.hero.play('use', .35, () => { c.light(); }); return; } w.inHand?.put(); c.take(); }
  /** Un cran de manivelle, vers le haut ou vers le bas ; en main aussi, d'un tour de poignet. */
  turn(id: string, d: number) {
    const w = this.w, c = this.get(id); if (!c) return; const n = c.state.notch + d, at = c.state.carried ? w.player.pos : c.state.pos; if (!c.state.carried) w.hero.play('push_rotate', .25);
    if (n < 0 || n > 2) { w.sfx('item_refuse', at, { of: 'lampe_rampe', gain: .4 }); return; } c.state.notch = n as Lamp['notch']; w.sfx('item_rotate', at, { of: 'lampe_rampe', rate: .9 + n * .12 }); w.noise(at, 18);
  }
}
/** Ce que veut un tour, pour un mât : la molette poussée vers le haut (rotL) le monte, vers le bas (rotR) le descend ; à la manette, RB (rotR) le monte et LB le descend. */
export const hausse = (turn: number, dev: 'kbm' | 'pad') => (dev === 'pad' ? turn : -turn);
/** Écart au héros, plus petit pour ce qu'il a devant lui. */
export const front = (from: Vec2, f: Vec2, at: Vec2) => { const dx = at.x - from.x, dy = at.y - from.y, d = dist(from, at) || 1; return d * (1.3 - .5 * ((dx * f.x + dy * f.y) / d)); };
