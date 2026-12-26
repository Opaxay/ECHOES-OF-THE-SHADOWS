/**
 * L'EXTINCTION. Trois secondes et demie d'une violence d'exécution pour une lampe qu'on éteint.
 *   0,00  arrêt sur image : il est là, trop près, tout se fige
 *   0,13  il est saisi, soulevé de terre
 *   0,33  la lumière est aspirée, le bronze tombe (post.snuff 0 -> 0,34)
 *   0,63  choc, vibration, braises qui meurent (0,34 -> 1), plus aucun son
 *   1,95  noir complet : on est ailleurs, un peu plus tôt
 *   2,20  une braise
 *   2,75  un coup de cloche, très loin
 *   3,10  la mèche reprend, il se relève
 */
import { DT } from '../core/types';
import type { Script, Watcher } from '../levels/api';
import { couvert } from './couvert';
import { clamp, dist, smooth } from './geom';
import { BLOW } from './watcher';
import type { GameWorld } from './index';

/** Son pas pour se placer, s ; la part du chemin que fait celui qu'il a saisi, et l'instant où ses pieds quittent le sol. */
const PAS = .22, TIRE = .4, LEVE = .14;
/** Part du corps cachée au-delà de laquelle on ne se réveille pas là : au plus le bout d'une botte. */
const CACHE = .1;

export class Snuff {
  active = false;
  /** 0..1 : arrêt sur image, lu par le monde pour figer le temps */
  freeze = false;
  /** lueur de la braise, et noir du monde autour d'elle, 0..1 */
  ember = 0; dark = 0;
  /** lieux sûrs récemment traversés : c'est là qu'on se réveille */
  private trail: { x: number; y: number; z: number; t: number }[] = []; private tick = 0;
  constructor(private w: GameWorld) {}
  clear() { this.active = this.freeze = false; this.ember = this.dark = 0; this.trail = []; }

  /** Mémorise le chemin parcouru hors de portée des veilleurs, là où l'image montre le héros : il s'y relèvera sous nos yeux. */
  record(dt: number) {
    if ((this.tick -= dt) > 0) return; this.tick = .5; const w = this.w, p = w.player;
    if (!w.hero.canAct || p.z > 0 || w.nearVoid(p.pos.x, p.pos.y, 6) || w.watchers.some(v => dist(v.pos, p.pos) < 120 || v.state === 'charge') || couvert(w, p.pos) > CACHE) return;
    this.trail.push({ ...p.pos, z: p.z, t: w.time }); if (this.trail.length > 60) this.trail.shift();
  }
  private haven(): { x: number; y: number; z?: number } {
    const w = this.w, p = w.player.pos;
    for (let i = this.trail.length - 1; i >= 0; i--) { const q = this.trail[i]!; if (w.time - q.t > 6 && dist(q, p) > 90) return q; }
    return w.spawnOf(w.checkpointId) ?? this.trail[0] ?? p;
  }
  start(by?: Watcher) { if (this.active || this.w.jour.active) return; this.active = true; this.w.system.run(this.play(by)); }

  private *play(by?: Watcher): Script {
    const w = this.w, p = w.player, post = w.post, a = w.audio, lamp = w.inHand ?? w.lamp, had = w.inHand !== null;
    w.cancelEcho(); w.hand.reset(); p.helmet = false; w.casque.snap(); w.sons.clear(); p.frozen = true; p.vel = { x: 0, y: 0 };
    w.hushes.reset(); w.hero.gesture = null; const side = by && p.pos.x < by.pos.x ? 1 : -1, near = by ? { ...by.pos } : p.pos, ici = { ...p.pos };
    // sa cloche tombe à côté de sa proie : pour s'y placer il fait un vrai pas, et la main qui l'a saisie l'amène d'autant
    const ecart = by ? { x: ici.x + side * BLOW.x - near.x, y: ici.y - BLOW.y - near.y } : { x: 0, y: 0 }, vers = (k: number) => ({ x: near.x + ecart.x * k, y: near.y + ecart.y * k }), tire = (k: number) => ({ x: ici.x - ecart.x * k, y: ici.y - ecart.y * k });
    const part = w.watcherAI.libre(tire(TIRE)) ? TIRE : 0, pas = Math.hypot(ecart.x, ecart.y) > 3 ? PAS : 0;
    this.freeze = true; w.hushMusic(.05); a.tension(0); post.flash = .3; w.input.rumble(.2, 1, 120);
    yield .13; w.sfx('watcher_alert', p.pos, { gain: 1.2 }); // son choc arrive 0,5 s plus tard, avec celui du bronze
    // la cloche du veilleur et le héros touchent le sol 0,5 s après le début de leur geste : tout tombe ensemble, au même endroit
    // seuls lui et le veilleur bougent encore : saisi, soulevé, puis le bronze
    p.anim = 'snuffed'; let t0 = 0; const act = () => {
      w.hero.animate(DT); if (!by) return; t0 += DT; by.animTime += DT; const cap = side === 1 ? Math.PI : 0;
      p.pos = tire(part * smooth(clamp((t0 - LEVE) / .3, 0, 1)));
      if (t0 < pas) { by.anim = 'charge'; w.watcherAI.shift(by, vers((1 - part) * smooth(t0 / pas)), cap, DT); }
      else if (by.anim !== 'slam') { by.anim = 'slam'; by.animTime = t0; by.facing = side === 1 ? -1 : 1; w.watcherAI.shift(by, pas ? vers(1 - part) : near, cap, DT); }
    };
    for (let i = 0; i < 12; i++) { act(); yield 0; }
    for (let t = 0; t < 1; t += 1 / 18) { act(); post.snuff = Math.max(.001, .34 * t); yield 0; }
    post.snuff = .341; w.sfx('watcher_slam', p.pos, { gain: 1.5 }); w.sfx('lantern_snuff', p.pos, { gain: had && lamp.state.lit ? 1.3 : 0 }); /* sans flamme, rien ne s'éteint : il ne reste que le souffle coupé */ w.input.rumble(1, 1, 520); w.camera.shake(12, .55); const far = w.haltLoops();
    if (had) { lamp.state.lit = false; lamp.power = 0; }
    for (let t = 0; t < 1; t += 1 / 80) { yield 0; act(); post.snuff = .341 + .659 * t; }
    // tout se remet en place dans le noir
    this.dark = 1; post.snuff = 0; post.flash = 0; this.freeze = false;
    const at = this.haven(); p.facing = 's'; w.hero.teleport(at, at.z ?? 0); w.watcherAI.resetFar(p.pos); w.level.onSnuffed?.(w); w.hero.teleport(p.pos, p.z);
    w.camera.snap(); p.anim = 'kneel'; w.hero.animate(0); w.hero.phase = .99; w.hero.frame = -1; lamp.settleIn();
    yield .25;
    if (had) for (let t = 0; t < 1; t += 1 / 34) { this.ember = Math.sin(t * Math.PI * .5) * (.72 + .28 * Math.sin(t * 38)); yield 0; } else yield .55;
    w.sfx('watcher_toll', p.pos, { gain: .16, rate: .82 }); yield .35; far();
    if (had) { lamp.state.lit = lamp.state.carried = true; lamp.power = 0; w.sfx('lantern_light', p.pos, { gain: .5 }); }
    p.anim = 'rise';
    for (let t = 0; t < 1; t += 1 / 54) { this.dark = 1 - t * t * (3 - 2 * t); this.ember = had ? Math.max(0, 1 - t * 3) : 0; yield 0; }
    this.dark = this.ember = 0; w.wakeMusic(3.5);
    yield .25; p.anim = null; p.frozen = false; this.active = false; this.trail = [];
  }
}
