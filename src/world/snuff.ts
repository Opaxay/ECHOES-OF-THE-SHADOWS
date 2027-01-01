/**
 * L'EXTINCTION. Trois secondes et demie d'une violence d'exécution pour une lampe qu'on éteint.
 *   0,00  arrêt sur image : il est là, trop près, tout se fige
 *   0,13  il est saisi, soulevé de terre
 *   0,33  la lumière est aspirée et le son avec elle, le bronze tombe (post.snuff 0 -> 0,34)
 *   0,63  il est écrasé, vibration, braises qui meurent (0,34 -> 1), plus aucun son
 *   1,95  noir complet : la salle recommence, on est à son entrée (reprise.ts)
 *   2,20  une braise
 *   2,75  un coup de cloche, très loin
 *   3,10  la mèche reprend, il se relève
 * Le gardien du lavoir, lui, revient sur celui qu'il a pris (veille.ts) : la suite se joue entre 0,95 et le noir complet.
 * Toute capture finit couché : `reveil`. Une chute dans le vide garde `lever`.
 */
import { DT, type Light, type Vec2, type Vec3 } from '../core/types';
import type { Script, Watcher } from '../levels/api';
import { clamp, pushOut, smooth } from './geom';
import { place, veiller } from './veille';
import { BLOW } from './watcher';
import type { GameWorld } from './index';

/** Son pas pour se placer, s ; la part du chemin que fait celui qu'il a saisi, et l'instant où ses pieds quittent le sol. */
const PAS = .22, TIRE = .4, LEVE = .14;
/** `revient` (tools/chars/hero_releve.ts) : où est sa lanterne par terre, depuis lui, px ; quand il la relève, la clochette, et qu'on lui rend la main, s. `noir` : ce qu'on attend avant de le voir ; `ouvre` : le temps d'y voir. */
const SOL = { lampe: { x: -12, y: 7, z: 3 }, allume: 13 / 12, tinte: 15 / 12, fin: 2, noir: .08, ouvre: .7 };
/** part du noir après laquelle on n'y voit plus rien : c'est là qu'il change de place, s'il le faut */
const NOIR = .25;

export class Snuff {
  active = false;
  /** 0..1 : arrêt sur image, lu par le monde pour figer le temps */
  freeze = false;
  /** lueur de la braise, et noir du monde autour d'elle, 0..1 */
  ember = 0; dark = 0; /** où elle luit, si ce n'est pas dans sa main */ braise: Vec3 | null = null;
  /** il revient sur celui qu'il a pris : le temps du lieu est arrêté, mais l'image a quitté le rouge et le gris */ veille = false;
  constructor(private w: GameWorld) {}
  clear() { this.active = this.freeze = this.veille = false; this.ember = this.dark = 0; this.braise = null; }

  start(by?: Watcher) { if (this.active || this.w.jour.active) return; this.active = true; this.w.system.run(this.play(by)); }

  private *play(by?: Watcher): Script {
    const w = this.w, p = w.player, post = w.post, a = w.audio, lamp = w.inHand ?? w.lamp, had = w.inHand !== null;
    w.cancelEcho(); w.hand.reset(); p.helmet = false; w.casque.snap(); w.sons.clear(); p.frozen = true; p.vel = { x: 0, y: 0 };
    w.hushes.reset(); w.hero.gesture = null; const side = by && p.pos.x < by.pos.x ? 1 : -1, near = by ? { ...by.pos } : p.pos, ici = { ...p.pos };
    // c'est la lampe qu'il veut : ses mains y vont, et la cloche tombe dessus ; lui, il est dessous
    const images = w.chars?.veilleur, poing = by && had && images?.vers_e ? w.chars?.hero[`snuffed_${p.facing}`]?.frames[3]?.hand : undefined, but = poing ? { x: ici.x + poing.x, y: ici.y + poing.y } : ici;
    // sa cloche tombe à côté de sa proie : pour s'y placer il fait un vrai pas, et la main qui l'a saisie l'amène d'autant
    const ecart = by ? { x: but.x + side * BLOW.x - near.x, y: but.y - BLOW.y - near.y } : { x: 0, y: 0 }, vers = (k: number) => ({ x: near.x + ecart.x * k, y: near.y + ecart.y * k }), tire = (k: number) => ({ x: ici.x - ecart.x * k, y: ici.y - ecart.y * k });
    const part = w.watcherAI.libre(tire(TIRE)) ? TIRE : 0, pas = poing || Math.hypot(ecart.x, ecart.y) > 3 ? PAS : 0;
    this.freeze = true; w.hushMusic(.05); a.tension(0); post.flash = .3; w.input.rumble(.2, 1, 120);
    yield .13;
    // la cloche du veilleur et le héros touchent le sol 0,5 s après le début de leur geste : tout tombe ensemble, au même endroit
    // seuls lui et le veilleur bougent encore : saisi, soulevé, puis le bronze
    p.anim = 'snuffed'; let t0 = 0; const act = () => {
      w.hero.animate(DT); if (!by) return; t0 += DT; by.animTime += DT; const cap = side === 1 ? Math.PI : 0;
      p.pos = tire(part * smooth(clamp((t0 - LEVE) / .3, 0, 1)));
      if (poing) w.watcherAI.vise(by, t0);
      if (t0 < pas) { by.anim = 'charge'; w.watcherAI.shift(by, vers((1 - part) * smooth(t0 / pas)), cap, DT); }
      else if (by.anim !== 'slam') { by.anim = 'slam'; by.animTime = t0; by.facing = side === 1 ? -1 : 1; w.watcherAI.shift(by, pas ? vers(1 - part) : near, cap, DT); }
    };
    for (let i = 0; i < 12; i++) { act(); yield 0; }
    // le son s'éteint avec la lumière ; le corps écrasé tombe dans ce vide, sur l'image du choc. Aucun métal, et rien ne roule après
    w.sfx('capture_ecrase', p.pos, { delay: 18 * DT });
    for (let t = 0; t < 1; t += 1 / 18) { act(); post.snuff = Math.max(.001, .34 * t); yield 0; }
    post.snuff = .341; w.input.rumble(1, 1, 520); w.camera.shake(12, .55); w.haltLoops(); w.watcherAI.tension = 0;
    if (had) { lamp.state.lit = false; lamp.power = 0; }
    const la = by?.veille && (!images || images.apres_lui) ? place(w, by) : null;
    for (let t = 0; t < (la ? NOIR : 1); t += 1 / (la ? 58 : 80)) { yield 0; act(); post.snuff = .341 + .659 * t; }
    if (by && la) { this.dark = 1; this.veille = true; post.snuff = post.flash = 0; w.peur.clear(); yield* veiller(w, by, la); this.veille = false; }
    // tout se remet en place dans le noir : la salle recommence, et `reveil` la rouvre
    this.dark = 1; post.snuff = 0; post.flash = 0; this.freeze = false; w.watcherAI.tension = w.watcherAI.pale = 0; a.tension(0); w.recommencer(q => q.snuffing.reveil());
  }
  /** Pris, on se réveille par terre sous sa cape, à l'entrée de la salle refaite ; la lanterne et la clochette ont roulé à côté : il les reprend en se relevant. Là où la petite cloche est au sol, elle y reste (src/levels/petite_cloche.ts), et la clochette à sa ceinture. */
  *reveil(): Script {
    const w = this.w, p = w.player, lamp = w.inHand ?? w.lamp, had = w.inHand !== null && lamp.state.lit, clip = w.hotspots.some(h => h.id === 'casque') ? 'revient_seul' : 'revient', set = w.chars?.hero;
    const lit = this.couche(); if ((set && !set[`${clip}_s`]) || !lit || p.z > 0) { yield* this.lever(); return; } if (lit.x !== p.pos.x || lit.y !== p.pos.y) w.hero.teleport(lit);
    const far = w.haltLoops(); this.active = true; this.dark = 1; w.hushMusic(.05); p.frozen = true; p.facing = 's'; if (had) { lamp.state.lit = false; lamp.power = 0; this.braise = { x: p.pos.x + SOL.lampe.x, y: p.pos.y + SOL.lampe.y, z: p.z + SOL.lampe.z }; }
    // un peu de nuit bleue sur lui : on doit le voir se réveiller, pas seulement sa braise
    const nuit: Light = { id: 'reveil', pos: { x: p.pos.x + 4, y: p.pos.y + 24, z: p.z + 46 }, radius: 96, color: [.74, .81, 1], intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; w.lights.push(nuit);
    p.anim = clip; p.animSpeed = 0; w.hero.animate(0);
    for (let t = 0, u = -SOL.noir; u < SOL.fin; t += DT, u += DT) {
      const vient = (a: number) => u >= a && u - DT < a; p.animSpeed = u >= 0 ? 1 : 0; this.dark = 1 - smooth(clamp(u / SOL.ouvre, 0, 1));
      this.ember = had && u < SOL.allume ? Math.min(1, t / .25) * (.72 + .28 * Math.sin(t * 22)) * (1 - .55 * smooth(u / SOL.allume)) : 0;
      nuit.intensity = (w.bare ? 0 : .6) * (1 - smooth(clamp((u - SOL.allume) / .4, 0, 1))); if (vient(0)) w.sfx('watcher_toll', p.pos, { gain: .16, rate: .82 }); if (vient(.35)) { far(); w.sfx('step_cloth', p.pos, { gain: .3 }); }
      if (vient(SOL.allume) && had) { lamp.state.lit = true; lamp.power = 0; w.sfx('lantern_light', p.pos, { gain: .5 }); } if (vient(SOL.tinte) && clip === 'revient') w.sfx('bell', p.pos, { gain: .1, rate: 1.7 });
      yield 0;
    }
    w.lights.splice(w.lights.indexOf(nuit), 1); this.dark = this.ember = 0; this.braise = null; w.wakeMusic(3.5); p.anim = null; p.animSpeed = 1; p.frozen = false; this.active = false;
  }
  /** Où il y a assez de sol nu pour être couché : là où il est, sinon à un pas de là ; null : nulle part. */
  private couche(): Vec2 | null {
    const w = this.w, p = w.player.pos, nu = (q: Vec2) => { const o = pushOut(q, 1, w.room.solids); return Math.hypot(o.x - q.x, o.y - q.y) < .2 && !w.overVoid(q.x, q.y); };
    for (const y of [0, 8, 16]) for (const x of [0, -8, 8, -16, 16, -24, 24]) { const at = { x: p.x + x, y: p.y + y }; if (nu({ x: p.x + x / 2, y: p.y + y / 2 }) && [-16, -8, 0, 8, 15].every(a => [-5, 0, 7].every(b => nu({ x: at.x + a, y: at.y + b }))) && w.objects.every(o => o.visible === false || (o.pos.z ?? 0) > 40 || Math.hypot(o.pos.x - at.x, (o.pos.y - at.y) * 1.6) > 24)) return at; } return null;
  }
  /** Dans le noir, à l'entrée de la salle refaite : une braise, une cloche au loin, la mèche reprend, il se relève. Toute mort finit ainsi, sauf avis contraire. `vite` : on l'a déjà vu, la mèche reprend tout de suite. */
  *lever(vite = false): Script {
    const w = this.w, p = w.player, lamp = w.inHand ?? w.lamp, had = w.inHand !== null && lamp.state.lit, far = w.haltLoops(); this.active = true; this.dark = 1; w.hushMusic(.05); p.frozen = true;
    if (had) { lamp.state.lit = false; lamp.power = 0; }
    p.anim = 'kneel'; w.hero.animate(0); w.hero.phase = .99; w.hero.frame = -1;
    yield vite ? .1 : .25;
    if (vite) { if (had) this.ember = .8; } else if (had) for (let t = 0; t < 1; t += 1 / 34) { this.ember = Math.sin(t * Math.PI * .5) * (.72 + .28 * Math.sin(t * 38)); yield 0; } else yield .55;
    w.sfx('watcher_toll', p.pos, { gain: .16, rate: .82 }); yield vite ? .12 : .35; far();
    if (had) { lamp.state.lit = true; lamp.power = 0; w.sfx('lantern_light', p.pos, { gain: .5 }); }
    p.anim = 'rise';
    for (let t = 0; t < 1; t += 1 / 54) { this.dark = 1 - t * t * (3 - 2 * t); this.ember = had ? Math.max(0, 1 - t * 3) : 0; yield 0; }
    this.dark = this.ember = 0; w.wakeMusic(3.5);
    yield .25; p.anim = null; p.frozen = false; this.active = false;
  }
}
