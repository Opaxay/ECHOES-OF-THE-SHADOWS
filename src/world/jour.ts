/**
 * LE PLEIN SOLEIL. Tant que le lieu l'a demandé (`sunHurts`), la lumière directe l'efface : il perd ses couleurs, on voit le sol au travers, puis il se défait en cendre claire
 * et se retrouve à la dernière ombre. Une seule règle, celle qu'on voit : ses pieds sont dans une ombre dessinée au sol, ou ils n'y sont pas.
 */
import { DT, type DrawSprite, type Light, type Rect, type Vec2 } from '../core/types';
import type { Script } from '../levels/api';
import { clamp, inPoly, smooth } from './geom';
import type { GameWorld } from './index';
import { castMask } from './shadowcast';
import { sunLight } from './soleil';

/** Ce que ses bottes couvrent de sol, px, et la finesse de lecture. */
const PIEDS = { w: 10, h: 5, cell: 2.5 };
/** À moins de tant de px d'une ombre franche, on n'est pas perdu : le doute est au joueur. */
const DOUTE = 7, AUTOUR: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => [x! * (DOUTE + PIEDS.w / 2), y! * (DOUTE + PIEDS.h / 2)]);
/** s pour redevenir tout entier à l'ombre ; en dessous de `seuil` on ne voit encore rien ; pâleur juste avant de se défaire */
const REPOS = 1.6, SEUIL = .1, FIN = .56;

export class Jour {
  /** 0 entier .. 1 il se défait */
  k = 0;
  /** il se défait, ou il revient */
  active = false;
  private pale = 0; private pas: Vec2[] = []; private tic = 0;
  /** ce qu'on en entend, 0..1 ; -1 : boucle éteinte. Le bord du soleil, un pas devant lui, regardé dix fois par seconde */
  private dit = -1; private bord = 0; private guet = 0;
  constructor(private w: GameWorld) {}
  clear() { this.k = this.pale = 0; this.active = false; this.pas = []; this.entend(-1); }

  /** Le danger s'entend avant de se voir : un filet dès le bord de l'ombre, franc au premier pas dehors (l'image, elle, attend `SEUIL`), puis plus fort et plus pressé jusqu'au bout. Muette, la boucle reste prête : relancée, elle arriverait en retard. */
  private entend(v: number) {
    if (Math.abs(v - this.dit) < .004 && (v > 0) === (this.dit > 0)) return; this.dit = v; this.w.audio.loop('plein_soleil', 'sun_pale', v < 0 ? null : { gain: v, rate: .84 + .3 * v });
  }
  private ecoute(dt: number, s: number, libre: boolean) {
    const { pos, vel, z } = this.w.player; if ((this.guet -= dt) <= 0) { this.guet = .1; this.bord = s > .5 && z <= 0 && Math.hypot(vel.x, vel.y) > 8 && this.shade({ x: pos.x + vel.x * .3, y: pos.y + vel.y * .3 }) < .5 ? 1 : 0; }
    const fort = .26 + .74 * this.k; this.entend(!libre ? 0 : s < .5 ? fort : Math.max(.16 * this.bord, this.k * fort));
  }

  /** Part du soleil cachée au sol, à cet endroit : 0 en pleine lumière, 1 à l'ombre (ou s'il n'y a pas de soleil). */
  shade(at: Vec2): number {
    const w = this.w, a = w.ambience; if (Math.max(...a.sunColor) < .02 || a.sunDir.z <= 0) return 1;
    const rect: Rect = { x: at.x - PIEDS.w / 2, y: at.y - PIEDS.h / 2, w: PIEDS.w, h: PIEDS.h }, k = 1e7 / Math.hypot(a.sunDir.x, a.sunDir.y, a.sunDir.z);
    const light: Light = { ...sunLight(a.sunDir, at.y, rect), pos: { x: at.x + a.sunDir.x * k, y: at.y + a.sunDir.y * k, z: a.sunDir.z * k } };
    const m = castMask({ light, objects: w.casters(), occluders: w.occluders, target: { kind: 'floor', rect }, cell: PIEDS.cell }), peintes = w.room.shades; let n = 0;
    for (let i = 0; i < m.bits.length; i++) if (m.bits[i] || peintes?.some(p => inPoly(p, rect.x + (i % m.w + .5) * PIEDS.cell, rect.y + (Math.floor(i / m.w) + .5) * PIEDS.cell))) n++;
    return n / m.bits.length;
  }

  /** L'ombre est-elle à portée de botte ? */
  private frole(at: Vec2) { return AUTOUR.some(([x, y]) => this.shade({ x: at.x + x, y: at.y + y }) > .95); }

  update(dt: number) {
    const w = this.w, p = w.player; if (this.active) return; if (!w.sunHurts && this.k <= 0) { this.pale = 0; if (this.dit >= 0) this.entend(-1); return; }
    const s = w.sunHurts && p.z <= 0 ? this.shade(p.pos) : 1, libre = !p.frozen && !w.inEcho && !w.inSnuff;
    // dans une scène, le soleil attend ; l'ombre, elle, repose toujours. Au bord même, le compte s'arrête sans redescendre
    if (s < .5) { if (libre && !this.frole(p.pos)) this.k = Math.min(1, this.k + dt * (1 - s) / w.sunHurts); } else this.k = Math.max(0, this.k - dt * s / REPOS);
    this.ecoute(dt, s, libre); this.pale = clamp((this.k - SEUIL) / (1 - SEUIL), 0, 1) ** 1.3 * FIN;
    if ((this.tic -= dt) <= 0 && s > .95 && w.hero.canAct && p.z <= 0 && !w.nearVoid(p.pos.x, p.pos.y, 6)) { this.tic = .2; this.pas.push({ ...p.pos }); if (this.pas.length > 60) this.pas.shift(); }
    if (this.k >= 1 && libre) { this.active = true; w.system.run(this.defait()); }
  }

  /** La dernière ombre où il a marché et qui en est encore une : un abri qui avance a pu partir. */
  private abri(): Vec2 { for (let i = this.pas.length - 1; i >= 0; i--) if (this.shade(this.pas[i]!) > .95) return this.pas[i]!; return this.w.spawnOf(this.w.checkpointId) ?? this.w.player.pos; }

  private *defait(): Script {
    const w = this.w, p = w.player, post = w.post, encre = post.fadeColor;
    w.hand.reset(); w.hero.gesture = null; p.frozen = true; p.vel = { x: 0, y: 0 }; p.helmet = false; this.entend(0); w.audio.sfx('sun_fade');
    for (let t = 0, n = 0; t < .9; t += DT, n++) { this.pale = FIN + (1 - FIN) * smooth(t / .9); if (n % 5 === 0) w.burst('pale', { x: p.pos.x, y: p.pos.y, z: p.z + 34 - n * .55 }, 1); yield 0; }
    p.visible = false; post.fadeColor = CENDRE; for (let t = 0; t < .7; t += DT) { w.heroFade = smooth(t / .7); yield 0; } w.heroFade = 1; yield .35;
    w.hero.teleport(this.abri()); w.watcherAI.resetFar(p.pos); w.level.onFaded?.(w); w.hero.teleport(p.pos, p.z); w.inHand?.settleIn(); w.camera.snap();
    p.visible = true; p.anim = 'kneel'; w.hero.animate(0); w.hero.phase = .99; this.k = 0; w.audio.sfx('sun_wake'); yield .1; p.anim = 'rise';
    for (let t = 0; t < 1.1; t += DT) { const k = smooth(t / 1.1); w.heroFade = 1 - k; this.pale = FIN * (1 - k); yield 0; }
    w.heroFade = this.pale = 0; post.fadeColor = encre; p.anim = null; p.frozen = false; this.active = false;
  }

  /** Ce qu'il lui reste d'ombre au sol, 0..1 : elle s'use et s'en va avec lui, jamais après (même compte que `use` dans gbuffer.ts). */
  get ombre() { return 1 - .36 * smooth(clamp((this.pale - .12) / (FIN - .12), 0, 1)) - .64 * smooth(clamp((this.pale - FIN) / (1 - FIN), 0, 1)); }
  /** Ce que l'image en montre. */
  get paleur(): Pick<DrawSprite, 'pale'> { return this.pale > .01 ? { pale: this.pale } : {}; }
}
/** l'extinction finit dans le noir ; ici tout finit dans la lumière */
const CENDRE: [number, number, number] = [.93, .87, .76];
