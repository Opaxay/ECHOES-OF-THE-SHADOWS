/**
 * LE FORGERON, et la règle de cette salle : quand il frappe, nos pas n'existent pas ; quand il écoute, on ne bouge plus.
 * Tout se lit sur lui. Trois coups ; le dernier est plus grave, il se redresse, et le métal chante encore un tiers de seconde : c'est le temps qu'on a pour s'arrêter.
 * Une cloche, elle, passe par-dessus le marteau, et il vient au premier coup.
 * Il n'a pas de cri. L'alarme, c'est le marteau qui remonte et ne retombe pas, la cloche tournée vers le bruit : une pose qu'il n'a jamais quand il travaille. Un pas de plus, il couche ses outils et vient voir.
 */
import type { DrawSprite, Vec2 } from '../core/types';
import { FORGE as F } from '../art/forge';
import type { Watcher, World } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';

const s = (image: number) => image / F.fps, T = { coup1: s(F.temps.coup1), coup2: s(F.temps.coup2), grand: s(F.temps.grand), ecoute: s(F.temps.ecoute), leve: s(F.temps.leve), couvre: s(F.couvre), fin: s(F.n), laisse: s(F.laisse.n - 1), pose: s(F.laisse.pose), haut: s(F.guette.haut), tient: s(F.guette.tient), face: s(F.guette.n - 1), prete: s(F.temps.leve + 10) };
/** L'instant du clip où il écoute, immobile : c'est de là qu'il relève son marteau quand il nous a entendus. S'il le relevait déjà (T.leve), il finit son geste. */
const FIGE = s(F.temps.ecoute + 8);
/**
 * ouie : d'où il entend un pas, en part de ce que ce pas porte (100 px en marchant sur la pierre). terre : la terre battue, chez lui, porte autant que la pierre ; elle étouffait les pas, et l'on passait sans l'écouter. tendue : une fois alerté, il entend de plus loin ; sans quoi il suffisait de s'éloigner. marge : ce qu'on pardonne au pas qui devance le marteau, s.
 * grace : le temps de comprendre qu'il a entendu, s, et bien plus la toute première fois (neuf) ; ensuite, encore : ce qu'il faut de pas pour qu'il vienne. guette : combien de temps il attend, s. vif : à quelle allure il lâche son ouvrage. signe : le temps qu'on a pour voir ce marteau en l'air avant que le lieu lui-même prenne peur (`alarme`), s ; appel : et avant qu'il vienne, quand c'est une cloche.
 */
const K = { ouie: 1.5, terre: 1.8, tendue: 1.6, marge: .22, grace: .8, neuf: 2.4, encore: 1.2, guette: 2.6, vif: 4, signe: 1, appel: 1.15, eveille: 380, allure: 46 };
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export class Forge {
  readonly v: Watcher; /** où il en est de son ouvrage, s */ t = T.fin - .6;
  /** bat : il travaille. guette : la cloche tendue, il attend un second bruit. laisse : il couche ses outils. debout : le coeur le mène, il cherche. reprend : il est revenu, il les relève. */
  etat: 'bat' | 'guette' | 'laisse' | 'debout' | 'reprend' = 'bat';
  /** Il ne fait plus attention à nous. */ sourd = false;
  /** Il s'est arrêté pour autre chose que nous, et ne reprendra que quand on le lui dira. */ private tenu = false;
  private depuis = 0; private poids = 0; private alertes = 0; private bruit: Vec2 = { x: 0, y: 0 }; private lueur = 0; /** de quel côté il s'est tourné ; où il en est de ce geste, s (-1 : il finit d'abord le sien) ; et depuis quand le marteau est en l'air */ private cote: '' | '_s' = ''; private leve_ = -1; private signe = 0; /** on l'arrête en plein coup : il va au bout, et c'est le marteau levé qui ne retombe pas */ private prevu: Vec2 | null = null; /** c'est un bruit à nous qui l'a arrêté, pas le corbeau ni la porte */ private nous = false; /** il a entendu une cloche : il viendra */ private appele = false; /** redressé, le marteau en l'air, la barre l'éclaire de face : on le voit entier */ private montre = 0; outils: DrawSprite | null = null;
  constructor(private w: World, /** le gain du marteau : la salle peut le faire taire */ private force: () => number) {
    this.v = { id: 'forgeron', pos: { ...G.forgeron }, facing: 1, state: 'script', path: [{ ...G.forgeron }], speed: K.allure, hearing: 1, heat: 0, target: null, anim: 'forge', animTime: this.t, standing: true, cap: 0 }; w.watchers.push(this.v);
  }
  /** Le métal chante : personne n'entend rien d'autre. */
  get couvre() { return this.etat === 'bat' && this.t >= T.coup1 - K.marge && this.t < T.couvre; }
  /** Ce qu'il nous laisse pour comprendre : bien plus la toute première fois. */
  private get delai() { return this.alertes > 1 || this.w.revenu ? K.grace : K.neuf; }
  /** Il tend sa cloche, en ce moment même. */
  get ecoute() { return this.etat === 'guette' || (this.etat === 'bat' && this.t >= T.ecoute && this.t < T.leve); }
  get leve() { return this.etat !== 'bat' && this.etat !== 'guette'; }
  /** Ce qu'on a à craindre de lui, 0..1 : rien tant que le signe n'a pas duré, puis un tiers ; davantage quand il vient. */
  get alarme() { return this.sourd || this.tenu || !this.nous || this.etat === 'reprend' ? 0 : this.leve ? .7 : this.etat === 'guette' && this.signe > K.signe && this.leve_ <= T.tient ? .35 : 0; }
  private joue(anim: string, t: number) { this.v.anim = anim; this.v.animTime = t; }

  /** Un bruit à nous : `porte`, jusqu'où il va, px. */
  entendre(at: Vec2, porte: number, pas = true) {
    if (this.sourd || this.couvre || this.tenu || this.w.inEcho || loin(at, this.v.pos) > (porte *= pas ? K.ouie * (this.w.floorAt(at.x, at.y) === 'dirt' ? K.terre : 1) : 1) * (this.etat === 'guette' ? K.tendue : 1)) return;
    this.bruit = { ...at };
    if (this.etat === 'bat') { this.alertes++; this.guetter(at); this.nous = true; this.w.audio.sfx('breath_giant', { ...this.v.pos, gain: .7 }); }
    else if (this.etat === 'guette') { this.nous = true; if (this.depuis > this.delai) this.poids += porte / (pas ? 100 * K.ouie : 100); if (this.poids > K.encore) this.laisser(); }
  }
  /** Une cloche. Le marteau ne la couvre pas, et il n'en faut pas deux : le même signe, une seconde, puis il vient. */
  sonner(at: Vec2, porte: number) {
    if (this.sourd || this.tenu || this.w.inEcho || this.leve || loin(at, this.v.pos) > porte) return; this.bruit = { ...at }; this.alertes++;
    if (this.etat === 'bat') { if (this.t >= T.couvre || this.enHaut) this.guetter(at); else this.prevu = { ...at }; this.w.audio.sfx('breath_giant', { ...this.v.pos, gain: .7 }); } else this.signe = 0; this.nous = this.appele = true;
  }
  /** Le marteau est déjà tout en haut, entre deux coups. */
  private get enHaut() { return [0, 12, 23].some(i => Math.abs(this.t - s(i)) < s(1.4)); }
  private guetter(at?: Vec2) { this.appele = false; this.leve_ = this.enHaut ? T.face : -1; this.etat = 'guette'; this.depuis = this.poids = this.signe = 0; this.prevu = null; this.nous = false; if (at) this.cote = at.y < this.v.pos.y ? '' : '_s'; }
  /** Il lève le nez pour autre chose : le corbeau, la porte. `jusqu` : tant qu'on ne le relâche pas. */
  tendre(jusqu = false, at?: Vec2) { if (this.etat !== 'bat' && this.etat !== 'guette') return; this.tenu = jusqu; if (this.etat === 'guette') this.depuis = this.poids = 0; else if (this.t >= T.couvre || this.enHaut) this.guetter(at); else this.prevu = at ?? { ...this.v.pos, y: 0 }; }
  relacher() { this.prevu = null; if (this.tenu) { this.tenu = false; this.depuis = 9; } }
  private laisser() { this.etat = 'laisse'; this.appele = false; this.depuis = 0; this.joue('forge_laisse' + this.cote, 0); this.w.audio.sfx('watcher_alert', { ...this.v.pos, gain: .4, rate: .85 }); }
  /** Il n'a rien trouvé. */
  rentrer() { if (this.etat === 'debout') this.v.state = 'retour'; }

  /** Deux coups pareils, puis le lourd, 5 dB au-dessus, d'un autre métal : on doit compter un, deux, TROIS les yeux fermés. */
  private frapper(grand: boolean) {
    const w = this.w, at = { x: G.enclume.x, y: G.enclume.y }, k = this.force(); this.lueur = grand ? 1 : .7; w.ping({ ...at, z: 26 }, grand ? 1 : .8); if (k > 0) w.audio.sfx('forge', { ...at, gain: k * (grand ? 1.5 : .85), takes: grand ? [4, 5] : [1, 2, 3] });
    for (let i = 0; i < (grand ? 9 : 5); i++) w.burst('spark', { x: at.x + (i - 4) * 1.5, y: at.y + 2, z: G.enclume.h + 3 }, 1);
  }
  update(dt: number) {
    const w = this.w, v = this.v; this.depuis += dt; if (w.inEcho) dt *= .25; const avant = this.t;
    if (this.etat === 'bat') {
      this.t += dt; const passe = (q: number) => avant < q && this.t >= q; if (passe(T.coup1) || passe(T.coup2)) this.frapper(false); if (passe(T.grand)) this.frapper(true); if (this.t >= T.fin) this.t -= T.fin; this.joue('forge', this.t); if (this.prevu && (this.enHaut || this.t >= T.couvre)) { const a = this.appele; this.guetter(this.prevu); this.nous = this.appele = a; }
    } else if (this.etat === 'guette') {
      // il lâche son ouvrage d'où qu'il en soit, lève le marteau, et le garde en l'air ; s'il le levait déjà, il se tourne par le même chemin qu'il prendra pour se remettre en face
      const fini = this.depuis > this.delai + K.guette - K.grace && !this.tenu, but = this.t < T.leve ? FIGE : T.prete;
      if (this.leve_ < 0) { this.t += borne(but - this.t, -dt * 1.7, dt * K.vif); this.joue('forge', this.t); if (Math.abs(this.t - but) < 1e-6) this.leve_ = but === FIGE ? 0 : T.face; }
      else {
        this.leve_ = fini ? this.leve_ + dt : this.leve_ > T.tient ? Math.max(T.tient, this.leve_ - dt) : Math.min(T.tient, this.leve_ + dt); if (this.leve_ >= T.haut) this.signe += dt; this.joue('forge_guette' + this.cote, Math.min(this.leve_, T.face)); if (this.leve_ >= T.face) { this.etat = 'bat'; this.t = T.prete; }
        if (this.appele && this.signe > K.appel && this.leve_ <= T.tient) this.laisser();
      }
    } else if (this.etat === 'laisse') {
      this.joue('forge_laisse' + this.cote, Math.min(this.depuis, T.laisse)); if (this.depuis >= T.laisse) { this.etat = 'debout'; v.state = 'ronde'; v.path = [{ ...G.forgeron }]; v.hearing = K.eveille; w.noise(this.bruit, 100); }
    } else if (this.etat === 'debout') { v.hearing = 100; if ((v.state === 'retour' && loin(v.pos, G.forgeron) < 2.5) || v.state === 'dort') { v.pos = { ...G.forgeron }; v.state = 'script'; v.cap = 0; v.anim = 'idle'; this.etat = 'reprend'; this.depuis = -.9; } }
    else { if (this.depuis >= 0) this.joue('forge_laisse' + this.cote, Math.max(0, T.laisse - this.depuis)); if (this.depuis >= T.laisse) { this.guetter(); this.leve_ = T.tient; this.depuis = this.delai + K.guette - K.grace - .8; } }
    if (this.couvre && !this.sourd) w.cover(.05);
    this.lueur = Math.max(0, this.lueur - dt * 3.2); const l = w.lights.find(q => q.id === 'enclume'); if (l) { l.douce = this.sourdine * .5; const haut = this.etat === 'guette' && this.leve_ >= T.haut && this.leve_ <= T.tient; this.montre += borne(+haut - this.montre, -dt * 2, dt * 3); l.intensity = this.sourdine * (.42 + .75 * this.lueur * this.lueur + .42 * this.montre); }
    if (this.outils) this.outils.alpha = +(this.etat === 'debout' || (this.etat === 'laisse' && this.depuis > T.pose) || (this.etat === 'reprend' && this.depuis < T.laisse - T.pose));
  }
  /** ce que les souvenirs laissent de sa lumière */ sourdine = 1;
}
