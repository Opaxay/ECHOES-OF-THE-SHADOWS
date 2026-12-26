/**
 * LE FORGERON, et la règle de cette salle : quand il frappe, nos pas n'existent pas ; quand il écoute, on ne bouge plus.
 * Tout se lit sur lui. Trois coups ; le dernier est plus grave, il se redresse, et le métal chante encore un tiers de seconde : c'est le temps qu'on a pour s'arrêter.
 * Il n'a pas de cri. L'alarme, c'est le marteau qui ne retombe pas : il garde sa cloche tendue. Un pas de plus, il couche ses outils et vient voir.
 */
import type { DrawSprite, Vec2 } from '../core/types';
import { FORGE as F } from '../art/forge';
import type { Watcher, World } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';

const s = (image: number) => image / F.fps, T = { coup1: s(F.temps.coup1), coup2: s(F.temps.coup2), grand: s(F.temps.grand), ecoute: s(F.temps.ecoute), leve: s(F.temps.leve), couvre: s(F.couvre), fin: s(F.n), laisse: s(F.laisse.n - 1), pose: s(F.laisse.pose) };
/** L'instant du clip où il écoute, immobile : c'est là que toute alerte le ramène. */
const FIGE = s(F.temps.ecoute + 8);
/**
 * ouie : d'où il entend un pas, en part de ce que ce pas porte (100 px en marchant sur la pierre). terre : la terre battue, chez lui, porte autant que la pierre ; elle étouffait les pas, et l'on passait sans l'écouter. tendue : une fois alerté, il entend de plus loin ; sans quoi il suffisait de s'éloigner. marge : ce qu'on pardonne au pas qui devance le marteau, s.
 * grace : le temps de comprendre qu'il a entendu, s, et bien plus la toute première fois (neuf) ; ensuite, encore : ce qu'il faut de pas pour qu'il vienne. guette : combien de temps il attend, s.
 */
const K = { ouie: 1.5, terre: 1.8, tendue: 1.6, marge: .22, grace: .8, neuf: 2, encore: 1.2, guette: 2.6, eveille: 380, allure: 46 };
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export class Forge {
  readonly v: Watcher; /** où il en est de son ouvrage, s */ t = T.fin - .6;
  /** bat : il travaille. guette : la cloche tendue, il attend un second bruit. laisse : il couche ses outils. debout : le coeur le mène, il cherche. reprend : il est revenu, il les relève. */
  etat: 'bat' | 'guette' | 'laisse' | 'debout' | 'reprend' = 'bat';
  /** Il ne fait plus attention à nous. */ sourd = false;
  /** Il s'est arrêté pour autre chose que nous, et ne reprendra que quand on le lui dira. */ private tenu = false;
  private depuis = 0; private poids = 0; private alertes = 0; private bruit: Vec2 = { x: 0, y: 0 }; private lueur = 0; outils: DrawSprite | null = null;
  constructor(private w: World, /** le gain du marteau : la salle peut le faire taire */ private force: () => number) {
    this.v = { id: 'forgeron', pos: { ...G.forgeron }, facing: 1, state: 'script', path: [{ ...G.forgeron }], speed: K.allure, hearing: 1, heat: 0, target: null, anim: 'forge', animTime: this.t, standing: true, cap: 0 }; w.watchers.push(this.v);
  }
  /** Le métal chante : personne n'entend rien d'autre. */
  get couvre() { return this.etat === 'bat' && this.t >= T.coup1 - K.marge && this.t < T.couvre; }
  /** Il tend sa cloche, en ce moment même. */
  get ecoute() { return this.etat === 'guette' || (this.etat === 'bat' && this.t >= T.ecoute && this.t < T.leve); }
  get leve() { return this.etat !== 'bat' && this.etat !== 'guette'; }
  private joue(anim: string, t: number) { this.v.anim = anim; this.v.animTime = t; }

  /** Un bruit à nous : `porte`, jusqu'où il va, px. */
  entendre(at: Vec2, porte: number, pas = true) {
    if (this.sourd || this.couvre || this.tenu || this.w.inEcho || loin(at, this.v.pos) > (porte *= pas ? K.ouie * (this.w.floorAt(at.x, at.y) === 'dirt' ? K.terre : 1) : 1) * (this.etat === 'guette' ? K.tendue : 1)) return;
    this.bruit = { ...at };
    if (this.etat === 'bat') { this.alertes++; this.guetter(); this.w.audio.sfx('breath_giant', { ...this.v.pos, gain: .7 }); }
    else if (this.etat === 'guette') { if (this.depuis > (this.alertes > 1 || this.w.revenu ? K.grace : K.neuf)) this.poids += porte / (pas ? 100 * K.ouie : 100); if (this.poids > K.encore) this.laisser(); }
  }
  private guetter() { this.etat = 'guette'; this.depuis = this.poids = 0; }
  /** Il lève le nez pour autre chose : le corbeau, la porte. `jusqu` : tant qu'on ne le relâche pas. */
  tendre(jusqu = false) { if (this.etat !== 'bat' && this.etat !== 'guette') return; this.guetter(); this.tenu = jusqu; }
  relacher() { if (this.tenu) { this.tenu = false; this.depuis = K.guette; } }
  private laisser() { this.etat = 'laisse'; this.depuis = 0; this.joue('forge_laisse', 0); this.w.audio.sfx('watcher_alert', { ...this.v.pos, gain: .4, rate: .85 }); }
  /** Il n'a rien trouvé. */
  rentrer() { if (this.etat === 'debout') this.v.state = 'retour'; }

  private frapper(grand: boolean) {
    const w = this.w, at = { x: G.enclume.x, y: G.enclume.y }, k = this.force(); this.lueur = grand ? 1 : .7; w.ping({ ...at, z: 26 }, grand ? 1 : .8); if (k > 0) w.audio.sfx('forge', { ...at, gain: k * (grand ? 1.1 : .85), takes: grand ? [4, 5] : [1, 2, 3] });
    for (let i = 0; i < (grand ? 9 : 5); i++) w.burst('spark', { x: at.x + (i - 4) * 1.5, y: at.y + 2, z: G.enclume.h + 3 }, 1);
  }
  update(dt: number) {
    const w = this.w, v = this.v; this.depuis += dt; if (w.inEcho) dt *= .25; const avant = this.t;
    if (this.etat === 'bat') {
      this.t += dt; const passe = (q: number) => avant < q && this.t >= q; if (passe(T.coup1) || passe(T.coup2)) this.frapper(false); if (passe(T.grand)) this.frapper(true); if (this.t >= T.fin) this.t -= T.fin; this.joue('forge', this.t);
    } else if (this.etat === 'guette') {
      // il revient à sa pose d'écoute, d'où qu'il soit : le marteau redescend s'il montait
      this.t = this.t < FIGE ? Math.min(FIGE, this.t + dt * 1.7) : Math.max(FIGE, this.t - dt * 1.7); this.joue('forge', this.t); if (this.depuis > K.guette && !this.tenu) this.etat = 'bat';
    } else if (this.etat === 'laisse') {
      this.joue('forge_laisse', Math.min(this.depuis, T.laisse)); if (this.depuis >= T.laisse) { this.etat = 'debout'; v.state = 'ronde'; v.path = [{ ...G.forgeron }]; v.hearing = K.eveille; w.noise(this.bruit, 100); }
    } else if (this.etat === 'debout') { v.hearing = 100; if ((v.state === 'retour' && loin(v.pos, G.forgeron) < 2.5) || v.state === 'dort') { v.pos = { ...G.forgeron }; v.state = 'script'; v.cap = 0; v.anim = 'idle'; this.etat = 'reprend'; this.depuis = -.9; } }
    else { if (this.depuis >= 0) this.joue('forge_laisse', Math.max(0, T.laisse - this.depuis)); if (this.depuis >= T.laisse) { this.t = FIGE; this.guetter(); this.depuis = K.guette - .8; } }
    if (this.couvre && !this.sourd) w.cover(.05);
    this.lueur = Math.max(0, this.lueur - dt * 3.2); const l = w.lights.find(q => q.id === 'enclume'); if (l) { l.douce = this.sourdine * .5; l.intensity = this.sourdine * (.42 + .75 * this.lueur * this.lueur); }
    if (this.outils) this.outils.alpha = +(this.etat === 'debout' || (this.etat === 'laisse' && this.depuis > T.pose) || (this.etat === 'reprend' && this.depuis < T.laisse - T.pose));
  }
  /** ce que les souvenirs laissent de sa lumière */ sourdine = 1;
}
