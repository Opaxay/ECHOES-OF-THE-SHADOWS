/**
 * L'ALLÉE DES DORMEURS : LE PLUS PROCHE TEND LE BRAS. On ne marche que pendant que l'heure sonne. Un pas dans le silence, il relève la tête ; un pas de plus, il sort du rang d'une enjambée et son bras barre l'allée, la main ouverte ; encore un, elle se referme.
 * Un seul à la fois, tout près. Si l'on se fige, la main cherche, nous frôle, ne trouve rien et rentre. Le corps est peint d'un bloc avec ses pieds (tools/chars/allee_bras.ts), les instants sont dans src/art/allee.ts.
 */
import { BRAS as B } from '../art/allee';
import type { CharFrame } from '../art/chars';
import type { Vec2 } from '../core/types';
import type { GameWorld } from '../world/index';
import { Ecoute, loin, type Juge } from './allee.ecoute';
import type { Script, Watcher } from './api';
import { smooth } from '../world/geom';
import { Lueur } from './geants';

/**
 * ouie : d'où il entend un pas, px ; dos : jusqu'où dans notre dos. tete, bras, ferme : ce qu'il faut de bruit (s, au pas de marche) pour chaque geste, compté depuis le précédent ; vu : le temps qu'on a eu pour voir la tête se lever, et la main s'ouvrir.
 * deja : il nous avait entendus avant que l'heure ne passe, il va plus vite. loin, pres : où nous devons être par rapport à sa main, px au nord et au sud, pour qu'il tende le bras ; prise : pour qu'elle se referme ; touche : on marche dedans. lasse : le silence qui le rendort ; cape : sous la cape.
 */
const K = { ouie: 135, dos: 6, tete: .05, bras: .18, ferme: .1, vu: [.3, .5], deja: .2, loin: 74, pres: -20, prise: 36, touche: 24, lasse: 1.5, cape: .5, oubli: .6 } as const;
type Geste = 'leve' | 'tend' | 'ferme' | 'rentre' | 'recouche';

export class Bras extends Ecoute implements Juge {
  private v: Watcher | null = null; private geste: Geste = 'leve'; private chez: Vec2 = { x: 0, y: 0 }; private s: 1 | -1 = 1; private t = 0; private bruit = 0;
  /** il nous a déjà repérés : le suivant n'attend pas */ private deja = false; /** l'heure l'a rappelé : il rentre dès que son geste le permet */ private rappel = false; private lueur: Lueur | null = null;
  get calme() { return !this.v && this.bruit < K.tete; }
  get danger() { return !this.v ? 0 : this.geste === 'leve' ? .2 : this.geste === 'tend' ? .5 : this.geste === 'ferme' ? 1 : .2; }
  private get main(): Vec2 { return { x: this.chez.x + this.s * B.main.x, y: this.chez.y + B.main.y }; }

  private jouer(g: Geste) {
    const v = this.v!, d = this.s === 1 ? 'e' : 'w', at = { ...this.chez }; this.geste = g; this.t = this.bruit = 0; v.state = 'script'; v.anim = `bras_${g}`; v.animTime = 0; v.cap = this.s === 1 ? 0 : Math.PI;
    v.vue = { clip: `bras_${g}_${d}`, cycle: null, get time() { return v.animTime + 1e-4; }, legs: [], sink: 0, get cap() { return v.cap ?? 0; }, at };
    if (g === 'tend') { this.son('cape', v.pos, 1, .72); this.son('breath_giant', v.pos, .9); this.lueur ??= new Lueur(this.w, this.s, { x: this.main.x + this.s * 4, y: this.main.y - 6 }, 1.3); }
  }
  private prendreTour(v: Watcher) { this.v = v; this.chez = { ...v.pos }; this.s = v.pos.x < 240 ? 1 : -1; this.rappel = false; this.jouer('leve'); }
  /** Son corps est là où l'image le porte. */
  private placer() { const v = this.v!, c = (this.w as unknown as GameWorld).chars?.veilleur?.[v.vue!.clip], f = c?.frames[Math.min(c.frames.length - 1, Math.floor(v.animTime * c.fps + 1e-4))] as CharFrame | undefined; if (f?.hand) { v.pos.x = this.chez.x + f.hand.x; v.pos.y = this.chez.y + f.hand.y; } }
  private pas(at: Vec2, fort: boolean) { this.son('watcher_step', at, fort ? 1 : .5, fort ? .9 : 1); this.w.burst('dust', { ...at, z: 1 }, fort ? 5 : 1); if (fort) this.w.camera.shake(1, .16); }
  private finir() { const v = this.v!; v.vue = null; v.pos = { ...this.chez }; v.state = 'dort'; v.anim = 'dort_debout'; v.animTime = 0; this.v = null; this.rappel = false; this.bruit = 0; }
  /** Sa main est-elle assez près pour qu'il tende le bras, ou pour qu'il nous prenne ? */
  private porte(v: Watcher, nord: number, sud: number) { const d = this.nous.y - (v.pos.y + B.main.y); return d > -sud && d < nord; }

  update(dt: number, force: number, couvert: boolean): Watcher | null {
    this.suivre(dt, force); this.bruit += dt * force; this.lueur?.update(this.geste === 'tend' && !!this.v); if (!this.v && this.lueur) { this.lueur.retirer(); this.lueur = null; }
    if (this.silence > 4) this.deja = false; const v = this.v;
    if (!v) { if (this.silence > K.oubli) this.bruit = 0; if (force && this.bruit > K.tete) { const l = this.dormeurs(K.ouie, K.dos), q = l.find(o => this.porte(o, K.loin, K.pres)) ?? l[0]; if (q) this.prendreTour(q); } return null; }
    this.t += dt; const t = this.t, passe = (s: number) => t >= s && t - dt < s, h = this.nous; this.placer();
    /** l'heure passe sur qui marche toujours : elle ne le fait pas oublier */ const se = couvert && this.lance > 0 ? 0 : this.silence;
    switch (this.geste) {
      case 'leve': {
        if (passe(B.leve.glas)) this.glas(v, .9, 1, true); const presse = this.deja ? K.deja : K.vu[0];
        if (this.rappel || se > (this.cache ? K.cape : K.lasse)) { if (t > B.leve.vu) { this.jouer('recouche'); } return null; }
        if (!force) return null; if (this.bruit > K.bras * (this.deja ? .5 : 1) && t > presse) {
          if (this.porte(v, K.loin, K.pres)) { this.deja = true; this.jouer('tend'); return null; }
          // nous l'avons dépassé, ou il est trop loin : un autre, devant, a entendu lui aussi
          const q = this.dormeurs(K.ouie, K.dos).find(o => this.porte(o, K.loin, K.pres)); if (q && !this.porte(v, 999, K.pres)) { this.deja = true; this.jouer('recouche'); this.laisser(); this.prendreTour(q); }
        } return null;
      }
      case 'tend': {
        if (passe(B.tend.pas)) this.pas({ x: this.chez.x + this.s * 52, y: this.chez.y + 19 }, true); if (passe(B.tend.dehors)) this.son('grip', this.main, .5, .8); if (passe(1)) this.son('breath_giant', v.pos, .8);
        if (passe(B.tend.frole) && loin(h, this.main) < 44) { this.son('touch', h, .45, .9); if (this.w.player.hasHelmet) this.son('bell', h, .1, 1.8); }
        if (t < K.vu[1]) { this.bruit = 0; return null; }
        if (this.rappel) { this.jouer('rentre'); return null; }
        // l'heure ne couvre pas qui marche droit dans sa main
        if (couvert && this.lance > 0 && loin(h, this.main) < K.touche) return this.saisi(v);
        if (force && this.bruit > K.ferme && Math.abs(h.y - this.main.y) < K.prise) return this.saisi(v);
        if (se > .5 && t > (this.cache ? B.tend.frole + .15 : B.tend.n)) this.jouer('rentre'); return null;
      }
      case 'rentre': if (B.rentre.pas.some(passe)) this.pas(this.chez, false); if (t >= B.rentre.n) this.finir(); return null;
      case 'recouche': if (t >= B.recouche.n) this.finir(); return null;
      default: return null;
    }
  }
  /** Ceux qui se recouchent pendant qu'un autre se lève : ils finissent seuls. */
  private laisser() { const v = this.v!, chez = { ...this.chez }; this.v = null; this.w.run((function* (): Script { yield B.recouche.n; if (v.anim !== 'bras_recouche') return; v.vue = null; v.pos = chez; v.state = 'dort'; v.anim = 'dort_debout'; v.animTime = 0; })()); }
  private saisi(v: Watcher) { this.jouer('ferme'); return v; }
  /** La main se referme, et il nous tire à lui. */
  *prendre(v: Watcher): Script { this.son('grip', this.nous, 1, .7); this.son('watcher_alert', v.pos, .5, .8); const p = this.w.player, tire = { x: -this.s * 20, y: -8 }, de = { ...p.pos }; p.facing = this.s === 1 ? 'w' : 'e';
    for (this.t = 0; this.t < B.ferme.n; this.t += 1 / 60) { this.placer(); const k = smooth((this.t - B.ferme.serre) / (B.ferme.n - B.ferme.serre)); if (k > 0) { p.anim = 'walk'; p.pos.x = de.x + tire.x * k; p.pos.y = de.y + tire.y * k; } yield 0; } p.anim = null; v.vue = null; this.v = null; this.lueur?.retirer(); this.lueur = null; }

  heure(pardon: boolean) { if (!this.pardonne(pardon)) return; this.deja = false; this.bruit = 0; if (this.v) this.rappel = true; }
  choc(at: Vec2, portee: number, n: number) {
    const l = this.d.tous.filter(v => v.state === 'dort' && loin(v.pos, at) < portee).sort((a, b) => loin(a.pos, at) - loin(b.pos, at)); for (const v of l.slice(n ? 1 : 0, n ? 3 : 2)) this.d.remuer(v);
    if (!n) return; this.silence = 0; if (!this.v) { const q = this.dormeurs(Math.min(portee, 190), K.dos); const v = q.find(o => this.porte(o, K.loin, K.pres)) ?? q[0]; if (v) { this.deja = true; this.prendreTour(v); } } this.bruit += .25 * n;
  }
  oublier() { this.v = null; this.deja = this.rappel = false; this.bruit = 0; this.silence = 9; this.lueur?.retirer(); this.lueur = null; }
}
