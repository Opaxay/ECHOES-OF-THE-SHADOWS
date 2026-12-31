/** Lanterne et braseros : d'où vient la lumière, à quelle force, et comment elle vit. */
import type { Light, PropId, RGB, Vec3 } from '../core/types';
import type { BrazierState, Lantern } from '../levels/api';
import { damp, dist } from './geom';
import type { GameWorld } from './index';
import { facingVec } from './player';

/** Hauteurs de flamme. `south` : posée, la flamme éclaire de 10 px de haut mais on la voit à 4 ; ce décalage au sud ramène le halo sur le dessin. */
export const FLAME = { put: 10, carried: 18, raised: 36, south: 6 } as const;
/** Hauteur où la main l'atteint encore : plus haut, posée, il ne la reprendrait jamais. */
const PORTEE = 40;
export const LANTERN = { radius: 150, color: [1, .7, .36] as [number, number, number], takeReach: 34 };
/** Levée deux fois en moins de ce temps, s : c'est un signe. `up`, `down` : jusqu'où elle doit monter et redescendre pour que ce soient bien deux montées. */
const SIGN = { within: 2.2, up: .7, down: .45 };
/** hauteur de flamme des feux fixes */
const FIRE_Z: Partial<Record<PropId, number>> = { brasero: 21, bougie: 11, lampe_fenetre: 21, lampe_rampe: 14, lampe_rampe_mi: 38, lampe_rampe_haut: 62 };
export const fireZ = (b: BrazierState) => (b.z ?? 0) + (b.flameZ ?? FIRE_Z[b.model ?? 'brasero'] ?? 20);

/** Une flamme qu'on porte ou qu'on pose : la lanterne, et les lampes à pied (lampes.ts). Une seule tient dans la main. */
export abstract class Flamme {
  /** hauteur de flamme au-dessus des pieds, et puissance 0..1, toutes deux adoucies */
  h: number = FLAME.carried; power = 0;
  /** position de la flamme : `at` pour la reconnaissance (stable), `shown` pour l'image (balance avec la marche) */
  at: Vec3 = { x: 0, y: 0, z: 18 }; shown: Vec3 = { x: 0, y: 0, z: 18 }; prevShown: Vec3 = { x: 0, y: 0, z: 18 };
  private swing = 0; private swingV = 0; private lastVx = 0;
  /** glissement du poignet au sol quand on la pose ou la reprend */
  protected slide = 1; private from: Vec3 = { x: 0, y: 0, z: 18 };

  constructor(protected w: GameWorld) {}
  /** nom de sa lumière */
  abstract readonly id: string;
  abstract get state(): Lantern;
  /** où est la flamme une fois posée */
  protected abstract foot(): Vec3;
  /** hauteurs de la flamme : posée, portée, levée ; et la vitesse du bras */
  protected get heights(): readonly [number, number, number] { return [FLAME.put, FLAME.carried, FLAME.raised]; }
  protected get arm() { return 9; }
  /** ce qu'un mât ajoute sous la flamme, dans la main */
  protected get lift() { return 0; }
  /** peut-elle briller du tout ? */
  protected get fed() { return true; }
  /** place qu'il lui faut autour d'elle, px */
  protected readonly room: number = 3;
  get near() { const l = this.state, p = this.w.player; return !l.carried && !l.auBec && dist(l.pos, p.pos) < LANTERN.takeReach && Math.abs(l.pos.z - p.z) < PORTEE; }

  /** Où elle se pose : exactement sous la main. L'ombre au mur ne saute pas, elle se couche. */
  protected spot(): Vec3 {
    const w = this.w, p = w.player, f = facingVec(p.facing);
    let x = Math.round(p.pos.x + w.hero.hand.x), y = Math.round(p.pos.y + w.hero.hand.y), z = p.z;
    // face à une table ou une chaise : elle se pose dessus
    for (const d of [6, 12, 18]) { const q = w.supportAt(x + f.x * d, y + f.y * d); if (q > 2 && q < PORTEE) { x = Math.round(x + f.x * d); y = Math.round(y + f.y * d); z = Math.max(z, q); break; } }
    if (z === p.z) { const q = w.clearSpot({ x, y }, this.room, w.lampes.feet(this)); x = q.x; y = q.y; const h = p.z ? 0 : w.supportAt(x, y); z = p.z + (h < PORTEE ? h : 0); } return { x, y, z };
  }
  put(at?: Vec3) {
    const w = this.w, l = this.state; this.glide(); const { x, y, z } = l.pos = at ? { ...at } : this.spot(); w.did('lantern'); w.noise(l.pos, 45);
    w.hero.play('put', .3, () => { w.sfx('lantern_put', { x, y }, { on: w.surfaceUnder({ uid: 0, pos: { x, y, z } }) }); w.burst('dust', { x, y, z: z + 1 }, 3); });
    l.carried = false;
  }
  take() { const w = this.w; w.did('lantern'); this.glide(); this.state.carried = true; w.hero.play('take', .28, () => { w.sfx('lantern_take', w.player.pos); }); if (!this.state.lit) this.light(); }
  light() { const w = this.w; if (this.state.lit || w.level.sansFlamme) return; this.state.lit = true; this.power = 0; w.sfx('lantern_light', this.state.carried ? w.player.pos : this.state.pos); w.burst('ember', this.at, 5); }
  protected glide() { this.from = { ...this.at }; this.slide = 0; }

  /** Après un saut (réveil, chargement) : la flamme est déjà à sa place, sans glissade. */
  settleIn() { this.h = this.heights[this.state.carried && this.w.player.raised ? 2 : 1]; this.slide = 1; this.swing = this.swingV = 0; this.place(0); this.prevShown = this.shown; }

  /** Le monde a glissé de `dy` : elle aussi, posée ou portée. */
  shift(dy: number) { const l = this.state; if (!l.carried) l.pos = { ...l.pos, y: l.pos.y + dy }; for (const k of ['at', 'shown', 'prevShown', 'from'] as const) this[k] = { ...this[k], y: this[k].y + dy }; }

  protected place(dt: number) {
    const w = this.w, p = w.player, l = this.state, hero = w.hero;
    this.h = damp(this.h, this.heights[l.carried && p.raised ? 2 : 1], this.arm, dt);
    // sous l'eau noire, plus rien ne brille, dès que l'image ne la montre plus ; elle se ranime avec lui en remontant
    const drowned = l.carried && hero.mode === 'plunge' && hero.coule && !hero.flamme, off = drowned || !l.lit || !this.fed;
    this.power = damp(this.power, off ? 0 : l.carried && p.veiled ? .1 : 1, off ? 26 : 9, dt);
    // bras levé, la main se rapproche de l'axe du corps
    const near = 1 - .4 * this.raise;
    const goal: Vec3 = l.carried ? { x: p.pos.x + hero.hand.x * near, y: p.pos.y + hero.hand.y, z: p.z + this.h + this.lift } : this.foot();
    if (!hero.taking) this.slide = Math.min(1, this.slide + dt / .16); // elle ne quitte le sol qu'avec la main
    const k = this.slide * this.slide * (3 - 2 * this.slide);
    this.at = k >= 1 ? goal : { x: this.from.x + (goal.x - this.from.x) * k, y: this.from.y + (goal.y - this.from.y) * k, z: this.from.z + (goal.z - this.from.z) * k };
    // pendule : l'anse retarde sur la main, la flamme finit de se balancer après l'arrêt
    const ax = (p.vel.x - this.lastVx) / Math.max(dt, 1e-3); this.lastVx = p.vel.x;
    this.swingV += (-ax * .012 - this.swing * 95 - this.swingV * 5) * dt; this.swing += this.swingV * dt;
    if (l.carried && hero.speed > 10) this.swingV += Math.sin(hero.phase * Math.PI * 4) * 34 * dt;
    const avant = this.shown; this.shown = l.carried ? { x: this.at.x + this.swing * 1.6, y: this.at.y, z: this.at.z - Math.abs(this.swing) * .3 } : this.at;
    this.prevShown = l.carried && hero.vire ? { x: this.shown.x - p.pos.x + hero.prev.x, y: this.shown.y - p.pos.y + hero.prev.y, z: this.shown.z } : avant; // au demi-tour elle change d'image en image avec la lanterne peinte, sans rien entre les deux
  }

  /** 0 portée .. 1 levée à bout de bras */
  get raise() { const [, bas, haut] = this.heights; return Math.min(1, Math.max(0, (this.h - bas) / (haut - bas))); }
  /** Sa lumière ; null si éteinte. `shown` : version qui bouge, pour l'image. */
  lightOf(shown: boolean): Light | null {
    if (this.power < .012) return null; const { radius, color, intensity, flicker = .35, relief } = this.glow();
    return { id: this.id, pos: shown ? this.shown : this.at, radius: radius * (.45 + .55 * this.power) * (1 + .12 * this.raise), color, intensity: this.power * intensity * (this.w.player.veiled && this.state.carried ? .7 : 1), flicker, castsShadow: true, ...(relief ? { relief } : {}) };
  }
  protected abstract glow(): { radius: number; color: RGB; intensity: number; flicker?: number; relief?: boolean };
}

export class LanternCtl extends Flamme {
  readonly id = 'lanterne';
  get state() { return this.w.lantern; }
  protected foot(): Vec3 { const l = this.w.lantern.pos; if (this.w.lantern.auBec) return { x: l.x, y: l.y + 2, z: l.z + 5 }; // pendue, sa flamme est dans la cage qu'on voit
    return { x: l.x, y: l.y + FLAME.south, z: l.z + this.heights[0] }; }
  protected override get heights() { return this.w.carriedSun?.heights ?? super.heights; }
  /** le soleil est lourd au bout du bras : on voit les ombres partir */
  protected override get arm() { return this.w.carriedSun ? 5.5 : 9; }
  protected override get fed() { return !this.w.bare; }
  protected glow() { return this.w.carriedSun ? { flicker: .12, relief: true, ...this.w.carriedSun } : { radius: this.w.room.reach ?? LANTERN.radius, color: LANTERN.color, intensity: 1 }; }
  override put(at?: Vec3) { super.put(at); this.w.player.hasLantern = false; }
  override take() { this.w.lantern.auBec = false; this.w.player.hasLantern = true; super.take(); }

  update(dt: number) {
    const w = this.w; if (w.hero.canAct && w.input.pressed('lantern') && !w.inSnuff && !w.player.helmet && w.level.touchePrise?.() !== 'tout') w.lampes.key(); // la cloche sur la tête, la touche l'ôte d'abord
    this.creak(dt); this.place(dt); w.lampes.update(dt); this.sign();
  }
  /** Posée quelque part, elle se rappelle à lui : la flamme se redresse un instant, avec quelques étincelles. */
  sursaut() { const l = this.w.lantern; this.power = 2.1; this.w.sfx('lantern_light', l.pos, { gain: .4, rate: 1.25 }); this.w.burst('ember', this.at, 7); }
  private high = false; private rose = -9;
  /** Le niveau l'apprend ; le joueur, lui, n'en voit que la lumière qui monte. */
  private sign() {
    const w = this.w, k = w.inHand?.raise ?? 0; if (!w.canKindle) { this.high = false; this.rose = -9; return; }
    if (this.high) { if (k < SIGN.down) this.high = false; return; } if (k < SIGN.up) return; this.high = true;
    if (w.time - this.rose > SIGN.within) { this.rose = w.time; return; }
    this.rose = -9; if (!w.inEcho && !w.inSnuff) w.level.onSignal?.(w, { ...w.player.pos });
  }
  /** L'anse grince quand on se met en route et quand on s'arrête, jamais entre les deux. */
  private creak(dt: number) {
    const w = this.w, p = w.player, going = w.hero.mode === 'walk' && w.hero.speed > (this.going ? 6 : 26);
    this.still += dt; if (going === this.going) return; this.going = going;
    if (w.lantern.carried && p.hasLantern && this.still > 1.2) w.sfx('lantern_swing', p.pos, { gain: (going ? .6 : 1) * (p.veiled ? .45 : 1) }); this.still = 0;
  }
  private going = false; private still = 9;
}

/** Petite flamme nue : lumière plus jaune et plus douce qu'un brasero, presque pas de braises, feu discret. */
export const smallFire = (b: BrazierState) => b.model === 'bougie' || b.model === 'lampe_fenetre';
export const brazierLight = (b: BrazierState, power: number): Light => ({ id: 'feu:' + b.id, pos: { x: b.pos.x, y: b.pos.y, z: fireZ(b) }, radius: b.radius, color: smallFire(b) ? [1, .74, .42] : [1, .6, .28], intensity: power * (smallFire(b) ? .8 : 1.1), flicker: .5, castsShadow: true });
