/**
 * LE GÉANT DU CHAMP, tant qu'on ne l'a pas appelé : ce que notre lumière et nos gestes lui font. Sens et solution : docs/SPOILERS_HISTOIRE.md, épisode 6, lieu 1.
 * Tout passe par une seule balance (marionnette `eteigneur`, `balance_dos`) : 0 ébloui, 1 rien, 2 penché sur nous. Il n'y a donc jamais deux réponses contraires, et chaque geste pousse du même côté que la lumière qu'il laisse.
 */
import type { Appel, World } from './api';
import type { Vivant } from './route.gens';

const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = (k: number) => k * k * (3 - 2 * k);
/** D'où il nous sent, px : tout à fait, puis plus du tout ; et tout contre lui, où il réessaie aussitôt. Plus loin que là où il nous entend : le presque vient avant. */
const PRES = 180, LOIN = 255, CONTRE = 115;
/** Il veut venir, et notre lumière l'arrête : il se penche, elle le touche, il se couvre. Durées, s ; puis le temps qu'il lui faut pour réessayer. */
const VERS = 2, RECUL = 1.2, REPOS = 5.5;
/** Deux bruits de lui ne se suivent pas de plus près, s. */
const SILENCE = 2.4;
/** Le plus vite qu'il aille sur la balance, par s : si haut, on ne passe pas de penché à détourné en trois images. */
const POIDS = 2;

export class Humeur {
  /** où il en est de son essai, s ; négatif : il attend */
  private essai = -1.2; private elan = .72; /** un geste l'a tiré vers nous : jusqu'où, et pour combien de temps encore */ private tire = 0; private reste = 0;
  private but = 1; private muet = 0; private echo = 0; private contre = false; private encore = false;
  constructor(private w: World, private g: Vivant) {}

  /** Jusqu'où il est concerné, 0..1. */
  private get la() { return lisse(borne((LOIN - this.loin) / (LOIN - PRES))); }
  private get loin() { const p = this.w.player.pos, a = this.g.at; return Math.hypot(p.x - a.x, p.y - a.y); }
  /** Ce qu'il reçoit de notre flamme, 0..1. */
  private get lumiere() {
    const l = this.w.lantern, a = this.g.at; if (!l.lit) return .1; if (!l.carried) return .33 - .15 * borne((Math.hypot(l.pos.x - a.x, l.pos.y - a.y) - 50) / 130);
    return this.w.player.veiled ? .08 : .55 + .45 * this.w.raise;
  }
  /** Un geste qu'il a vu ou entendu. Ce n'est pas le bon, mais il l'attire ; ce que notre lumière en fait, on le voit ensuite. */
  dit(quoi: Appel | 'cloche' | 'touche' | 'livre') {
    if (this.la < .2) return; const porte = this.w.player.hasLantern;
    if (quoi === 'bell' || quoi === 'cloche') this.echo = .5; // sa cloche répond à la nôtre
    if (quoi === 'touche') this.bruit('cape', 1.2, .8);
    if (quoi === 'livre') { this.g.balance = this.but = 1 + .72 * this.la; } // on a lu longtemps : quand on relève la tête, il lisait par-dessus notre épaule
    if (quoi === 'raise' || quoi === 'veil') return; // ceux-là, c'est la lumière elle-même qui les dit
    this.elan = quoi === 'touche' || quoi === 'livre' ? .85 : .76; if (porte) this.essai = 0; else { this.tire = quoi === 'cloche' ? .97 : .84; this.reste = 1.6; }
  }
  update(dt: number) {
    const { w, g } = this, p = w.player, pres = this.la, l = this.lumiere; this.muet -= dt; this.reste -= dt; const contre = this.loin < CONTRE; if (contre && !this.contre) { if (this.essai < 0) this.essai = Math.max(this.essai, -.6); else this.encore = true; } this.contre = contre;
    let vers = l > .6 ? (.6 - l) / .4 : .95 - 1.7 * (l - .08), vif = l > .6 ? 3.7 : 1.9;
    // portée à la main, elle est trop vive pour lui et pas assez pour le chasser : il essaie quand même, dès la première fois
    if (p.hasLantern && !p.veiled && w.raise < .3 && pres > .35) {
      if ((this.essai += dt) > VERS + RECUL) { this.essai = this.encore ? -1.8 : -REPOS; this.elan = .72; this.encore = false; }
      if (this.essai > 0) { if (this.essai < VERS) vers = Math.max(vers, this.elan); else { vers = -.74; vif = 3.4; } }
    } else this.essai = Math.min(this.essai, -.8);
    if (this.reste > 0 && !p.hasLantern) vers = Math.max(vers, this.tire);
    // la cible elle-même arrive en douceur : il ne fait rien d'un coup, même se couvrir : un corps si haut met une demi-seconde à se détourner
    this.but += (1 + vers * pres - this.but) * (1 - Math.exp(-vif * 1.8 * dt)); const avant = g.balance; g.balance = avant + borne((this.but - avant) * (1 - Math.exp(-vif * 1.8 * dt)), -POIDS * dt, POIDS * dt);
    if (avant >= .62 && g.balance < .62) this.bruit('cape', 1.6, .7); else if (avant <= 1.78 && g.balance > 1.78) this.bruit('touch', .5, .62);
    if (this.echo > 0 && (this.echo -= dt) <= 0) this.bruit('touch', .9, .74);
  }
  private bruit(id: 'cape' | 'touch', gain: number, rate: number) { if (this.muet > 0) return; this.muet = SILENCE; this.w.audio.sfx(id, { x: this.g.at.x, y: this.g.at.y, gain, rate }); }
}
