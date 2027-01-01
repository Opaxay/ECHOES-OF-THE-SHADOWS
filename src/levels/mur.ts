/**
 * AU MUR : le joueur dirige une ombre. Deux verbes, marcher et lever ; rien d'autre.
 *
 *   const m = new Mur(w, p, { x0, x1, vitesse });      dans init() ; `p` est une marionnette `passeur`
 *   m.update(dt);                                       à chaque update()
 *   m.entendre(id, evenement);                          dans onPuppetEvent : le bruit de ses pas
 *
 *   m.refuse('droite')        pousser de ce côté ne donne qu'un tressaillement ; `refuse(null)` : il obéit de nouveau
 *   m.faiblit(k)              1 : il répond ; 0 : plus rien. Glisse tout seul d'une valeur à l'autre
 *   m.lache() / m.reprend()   le script joue la marionnette / il la rend au joueur, là où elle est
 *   m.marche, m.repos         gestes du moment (`rampe` et `ne_bouge_plus`, par exemple)
 *   m.surSignal               appelé quand le bras est en haut pour la deuxième fois de suite
 *   m.espere                  vrai tant qu'un second lever ferait « deux fois » : bras encore en l'air la première fois, ou redescendu depuis peu
 *   m.autres = true           une touche sans geste, ou marcher contre une borne, lui fait frissonner l'épaule (`m.frisson()`) : rien n'est muet
 *   m.pousse, m.calme         ce que le joueur demande, même refusé ; secondes sans le moindre geste
 *
 * Il fige le héros. Tant que `vue` n'est pas null, il le cache, le garde sous l'ombre, et la caméra suit l'ombre.
 */
import type { Action, Puppet } from '../core/types';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import type { World } from './api';

export type Sens = 'gauche' | 'droite' | 'partout';
export interface MurOptions {
  /** jusqu'où il peut aller */
  x0: number; x1: number;
  /** px/s, stick à fond ; défaut : son pas naturel (15 à l'échelle 1, 23 à 1,5) */
  vitesse?: number;
  /** px/s en courant ; absent : il ne court pas. On court en tenant la course, ou en poussant assez longtemps du même côté */
  course?: number;
  marche?: string; repos?: string;
  /** cadre : milieu de l'image, y du monde ; `devant` : ce qu'on voit de plus du côté où il va ; `vers` : ou bien un décalage choisi. null : le niveau tient la caméra et le héros */
  vue?: { y: number; devant?: number; vers?: number } | null;
}
/**
 * Bras levé : temps le plus court en haut, puis en bas (deux appuis très vifs font quand même deux gestes entiers) ;
 * écart au-delà duquel ce ne sont plus « deux fois », compté du bras qui redescend : on peut l'avoir tenu aussi longtemps qu'on veut.
 */
export const BRAS = { haut: .5, bas: .3, deux: 7, atteint: .3 };
/** Ce qui n'a pas de geste au mur. */
const AUTRES: readonly Action[] = ['use', 'lantern', 'helmet', 'veil', 'rotL', 'rotR', 'flip', 'bell'];
/** Secondes entre deux tressaillements quand on pousse sans relâche, et entre deux poussées distinctes. */
const TRESSAILLE = { encore: 2.6, neuf: .5 };

export class Mur {
  x0: number; x1: number; vitesse: number | undefined; course: number | undefined; marche: string; repos: string; vue: MurOptions['vue'];
  /** le geste d'un refus : debout par défaut ; assis, `tressaille` ; et sa course */
  sursaut = 'tressaille_debout'; galop = 'court';
  surSignal: (() => void) | null = null; surRefus: ((n: number) => void) | null = null;
  /** px/s, signée ; ce que le joueur demande (-1..1), même refusé ; bras levé ; combien de refus depuis `refuse()` */
  v = 0; pousse = 0; leve = false; refus = 0;
  /** faux : `lever` ne répond pas */
  bras = true; autres = false;
  private refuseSens: Sens | null = null; private force = 1; private k = 1; private kVoulu = 1; private tenu = true;
  private tBras = 9; private encore = false; private premier = false; private dernier = -99; private attend = false; private t = 0;
  private tSursaut = 9; private poussait = false; private elan = 0; private regard: number;

  constructor(private w: World, readonly p: Puppet, o: MurOptions) {
    this.x0 = o.x0; this.x1 = o.x1; this.vitesse = o.vitesse; this.course = o.course; this.marche = o.marche ?? 'marche'; this.repos = o.repos ?? 'debout'; this.vue = o.vue === undefined ? { y: this.pied - 61 } : o.vue; this.regard = p.facing;
    // elle marchait déjà dans le lieu d'avant : elle est lancée, le passage ne la fait pas hésiter
    if (p.anim === this.marche) this.v = p.facing * (this.vitesse ?? (PUPPET_ANIMS[p.kind][this.marche]!.vitesse ?? 15) * p.scale);
    w.player.frozen = true; this.suivre();
  }
  private get pied() { return this.w.room.screens.find(s => s.id === this.p.screenId)?.y ?? 0; }

  /** Pousser de ce côté ne donne rien, qu'une épaule qui tressaille. `force` < 1 : il y va quand même, d'autant moins. */
  refuse(sens: Sens | null, force = 1) { if (sens !== this.refuseSens) { this.refus = 0; this.tSursaut = 9; } this.refuseSens = sens; this.force = force; }
  faiblit(k: number) { this.kVoulu = Math.max(0, Math.min(1, k)); }
  /** Le script a la main : ni marche ni bras. La vue suit toujours, l'immobilité se compte toujours. */
  lache() { this.tenu = false; this.v = 0; this.leve = this.attend = this.premier = false; this.p.allure = undefined; }
  reprend(repos = this.repos, fondu?: number) { this.tenu = true; this.repos = repos; this.tBras = 9; this.poussait = false; setAnim(this.p, repos, { fondu }); }
  get libre() { return this.tenu; }
  get espere() { return this.attend || (this.premier && (this.leve || this.t - this.dernier < BRAS.deux)); }
  frisson() { if (!this.leve && this.tSursaut > TRESSAILLE.neuf) { this.tSursaut = 0; setAnim(this.p, this.sursaut, { relance: true, fondu: .12 }); } }
  /** secondes depuis le dernier vrai geste du joueur, quel qu'il soit */
  get calme() { return this.w.input.idle; }

  update(dt: number) {
    const x = this.w.input.move.x; this.t += dt; this.tSursaut += dt; this.pousse = Math.abs(x) > .25 ? x : 0; this.k += Math.max(-dt * .8, Math.min(dt * .8, this.kVoulu - this.k));
    if (this.tenu) { this.lever(dt); this.marcher(dt); if (this.autres && (AUTRES.some(a => this.w.input.pressed(a)) || (!this.bras && this.w.input.pressed('raise')))) this.frisson(); }
    this.regard += (this.p.facing - this.regard) * (1 - Math.exp(-dt * 1.4)); this.suivre();
  }
  /** Rend vrai si c'était un bruit de pas, et le joue : un pas long, un pas court qui claque un peu. */
  entendre(id: string, e: string): boolean {
    if (this.w.puppets.get(id) !== this.p || (e !== 'pas' && e !== 'pas_court')) return false; const court = e === 'pas_court';
    this.w.audio.sfx('step_shadow', { x: this.p.x, y: this.pied, gain: court ? .5 : .42, rate: court ? 1.08 : .94 }); return true;
  }

  private refuser(s: number) { return s !== 0 && (this.refuseSens === 'partout' || this.refuseSens === (s > 0 ? 'droite' : 'gauche')); }
  private lever(dt: number) {
    const i = this.w.input, veut = this.bras && (i.held('raise') || i.pressed('raise')); this.tBras += dt;
    if (this.bras && i.pressed('raise') && (this.leve || this.tBras < BRAS.bas)) this.encore = true; if (!this.bras) this.encore = false;
    const haut = this.leve ? this.tBras < BRAS.haut || (veut && !this.encore) : this.tBras >= BRAS.bas && (veut || this.encore);
    if (haut !== this.leve) {
      const deux = this.espere; this.leve = haut; this.tBras = 0;
      if (haut) { this.encore = false; this.attend = deux; this.premier = !deux; setAnim(this.p, 'leve', { relance: true, depuis: .3, fondu: .26 }); this.p.allure = 1; }
      else { this.dernier = this.t; setAnim(this.p, this.repos, { fondu: .3 }); }
    }
    if (this.attend && this.leve && this.tBras >= BRAS.atteint) { this.attend = false; this.surSignal?.(); }
  }
  private marcher(dt: number) {
    const p = this.p, anims = PUPPET_ANIMS[p.kind], a = anims[this.marche]!, naturel = (a.vitesse ?? 15) * p.scale, plein = this.vitesse ?? naturel, s = Math.sign(this.pousse), non = this.refuser(s), bute = this.autres && s !== 0 && (s > 0 ? p.x >= this.x1 : p.x <= this.x0), k = this.k * (non ? 1 - this.force : 1);
    // un refus : l'épaule, rien d'autre. Elle répond à chaque poussée, puis de loin en loin tant qu'on insiste
    if ((non || bute) && !this.leve && this.k > .05 && this.tSursaut > (this.poussait ? TRESSAILLE.encore : TRESSAILLE.neuf)) { if (non) { this.refus++; this.surRefus?.(this.refus); } this.tSursaut = 0; if (!non || this.force >= 1) setAnim(p, this.sursaut, { relance: true, fondu: .12 }); }
    this.poussait = s !== 0;
    // tenir la même direction, c'est vouloir courir
    this.elan = s && s === Math.sign(this.v || s) ? this.elan + dt : 0; const court = this.course !== undefined && !non && k > .8 && (this.w.input.held('sprint') || this.elan > .9);
    const but = this.leve || !s ? 0 : s * (.35 + .65 * Math.min(1, (Math.abs(this.pousse) - .25) / .6)) * (court ? this.course! : plein) * k, plus = Math.abs(but) > Math.abs(this.v) && but * this.v >= 0;
    // il se lance en un pas et s'arrête plus vite qu'il ne part : l'ombre ne patine jamais, c'est son allure qui suit la vitesse
    const tau = plus ? .16 : .09; this.v += (but - this.v) * (1 - Math.exp(-dt / tau)); if (Math.abs(but - this.v) < .4) this.v = but;
    const x = Math.max(this.x0, Math.min(this.x1, p.x + this.v * dt)); if (x === p.x && (x === this.x0 || x === this.x1)) this.v = 0; p.x = x; const vite = Math.abs(this.v);
    if (vite > .6) {
      p.facing = this.v > 0 ? 1 : -1; const nom = this.course !== undefined && vite > naturel * 1.7 ? this.galop : this.marche; if (p.anim !== nom) setAnim(p, nom, { fondu: .3 }); p.allure = vite / ((anims[nom]!.vitesse ?? 15) * p.scale);
    } else if (!this.leve) { p.allure = 1; if (p.anim === this.marche || p.anim === this.galop || (p.anim === this.sursaut && this.tSursaut > anims[this.sursaut]!.duree) || p.anim === 'leve') setAnim(p, this.repos, { fondu: .35 }); }
  }
  /** Le héros invisible reste sous l'ombre : l'oreille, la vue et la grille des pixels le suivent. */
  private suivre() {
    const w = this.w, p = this.p, v = this.vue; p.guide = !!v; if (!v) return;
    w.player.visible = false; w.player.pos = { x: p.x, y: this.pied + 40 }; w.player.vel = { x: 0, y: 0 }; w.camera.focus = { x: p.x + (v.vers ?? this.regard * (v.devant ?? 26)), y: v.y };
  }
}
