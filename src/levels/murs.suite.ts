/**
 * CEUX QUI RENTRENT AVEC NOUS. Elle, dix pas derrière ; le chien, une longueur devant. Leurs pieds font le chemin : le geste suit toujours la vitesse.
 * Ni l'un ni l'autre ne s'engage au-dessus du fossé avant que les mains se tiennent pour de bon : ils attendent sur la rive.
 */
import type { Puppet, Vec2 } from '../core/types';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { MURS, PLAN as P, nord } from './murs.room';
import { Pattes } from './puits.chien';

/** où l'on attend devant le fossé ; où finit le dernier mur */
const RIVE = { elle: 604, chien: 672 }, FIN = MURS.screens.at(-1)!.x1;
/** Le pan où tombe leur ombre : de l'un à l'autre, on change au milieu du vide. */
const pan = (x: number) => { const l = MURS.screens, i = l.findIndex((e, k) => !l[k + 1] || x < (e.x1 + l[k + 1]!.x0) / 2); return l[i]!.id; };
const vers = (a: number, b: number, pas: number) => (a < b ? Math.min(b, a + pas) : Math.max(b, a - pas));

/** Un contrefort, ou l'arche, lui prend-il la lampe ? */
const cache = (x: number, l: Vec2) => (x > P.arche.passage.x0 - 14 && x < P.arche.axe + 80) || P.contreforts.some(c => { const n = nord(c.x0), e = l.y - n, coin = x < c.x0 ? c.x0 : c.x1; return (coin - x) * (l.x - coin) > 0 && (e <= c.y || Math.abs(x - l.x) < Math.abs(coin - l.x) * e / (e - c.y)); });
/** À quelle vitesse il va, lissée : on ne le suit pas au frémissement près. */
class Allure { v = 0; private x: number | null = null; lire(x: number, dt: number) { const v = this.x === null || Math.abs(x - this.x) > 20 ? 0 : (x - this.x) / dt; this.x = x; return this.v += (v - this.v) * Math.min(1, dt * 7); } }

/** ELLE. Elle suit depuis la plaine, la tête détournée. Au pied de la tour elle ne ralentit plus : elle relève sa robe, elle passe devant, et le mur finit avant elle. */
export class Elle {
  private v = 0; private va = false; private presse = false; /** la demi-foulée où elle en est ; ce qu'il lui reste de son demi-tour */ private demi = 0; private tour = 0; private readonly lui = new Allure();
  constructor(readonly p: Puppet) { p.fil = 190; p.fin = true; }
  /** @returns vrai quand le dernier mur est derrière elle */
  update(dt: number, x: number, passe: boolean, lampe: Vec2): boolean {
    const p = this.p, G = PUPPET_ANIMS.mere, vh = this.lui.lire(x, dt); p.alpha = Math.min(1, p.alpha + dt * .8); p.screenId = pan(p.x); this.presse ||= x > 2330 && p.x > 2190;
    // ombre dans l'ombre, il ne reste d'elle que ses yeux
    p.eyes += ((cache(p.x, lampe) ? 1 : .5) - p.eyes) * Math.min(1, dt * 3);
    const e = this.presse ? 400 : (passe ? x - 96 : Math.min(x - 96, RIVE.elle)) - p.x, s = e < 0 ? -1 : 1, loin = Math.abs(e);
    if (!this.va) {
      // elle finit son pas avant d'en refaire un
      if (p.anim.startsWith('s_arrete')) { if (p.animTime < G[p.anim]!.duree) return false; setAnim(p, 'attend_loin'); }
      if (loin < 26) return false; if (p.facing !== s) { p.facing = s; this.tour = .4; } if ((this.tour -= dt) > 0) return false; this.va = true; this.v = 0; setAnim(p, 'marche', { depuis: .3 * G.marche!.duree, fondu: .25 });
    }
    const suit = vh * s > 0 ? Math.abs(vh) : 0, retourne = p.facing !== s, arrive = retourne || (loin < 6 && suit < 8);
    const lent = G.marche!.vitesse!; this.v = vers(this.v, retourne ? lent : Math.max(lent, Math.min(this.presse ? 112 : Math.max(80, suit + 8), suit + loin * .8)), 120 * dt); // jamais plus lente que sa marche : au ralenti, on la verrait flotter jusqu'à son dernier pas
    // son pas change avec sa vitesse, sans perdre le pied qui porte
    const n = p.anim, nom = this.v > (n === 'court' ? 78 : 86) ? 'court' : this.v > (n === 'marche' ? 36 : 28) ? 'marche_vive' : 'marche', f = p.animTime / G[n]!.duree, demi = Math.floor(f * 2), pied = demi !== this.demi;
    if (arrive && pied && n === nom && nom === 'marche' && this.v < 26) { this.va = false; p.allure = 1; setAnim(p, demi % 2 ? 's_arrete_autre' : 's_arrete'); return false; } // c'est le geste qui la porte, désormais
    if (n !== nom) setAnim(p, nom, { depuis: f % 1 * G[nom]!.duree }); p.allure = this.v / G[nom]!.vitesse!; p.x += p.facing * this.v * dt; this.demi = n === nom ? demi : Math.floor(f % 1 * 2);
    return p.x > FIN + 18;
  }
}

/** LE CHIEN. Il trotte devant, il attend qu'on arrive ; il ne s'assoit que si l'on s'arrête vraiment. Au bout du dernier mur il ne peut pas aller plus loin : il reste là, et il regarde. */
export class Compagnon extends Pattes {
  private calme = 0; /** l'allure où il va, et depuis quand il a changé de pas */ private vise = 0; private depuis = 0; private readonly lui = new Allure();
  protected override mur = { x0: MURS.screens[0]!.x0, x1: FIN - 34 };
  constructor(p: Puppet) { super(p); p.fil = 190; }
  /** Il prend tout de suite le pas qu'il lui faudra, et le garde un moment. */
  protected override pas(_: number, n: string) { const a = this.vise, nom = a > (n === 'court' ? 98 : 112) ? 'court' : a > (n === 'court' || n === 'trotte_vif' ? 46 : 56) ? 'trotte_vif' : super.pas(Math.min(a, 60), n); if (nom === n || (this.depuis < .3 && n !== 'debout')) return PUPPET_ANIMS.chien[n]!.vitesse ? n : nom; this.depuis = 0; return nom; }
  update(dt: number, x: number, passe: boolean) {
    const p = this.p, vh = Math.abs(this.lui.lire(x, dt)), but = Math.max(this.mur.x0, Math.min(x + 44, passe ? this.mur.x1 : RIVE.chien)), loin = Math.abs(but - p.x); p.alpha = Math.min(1, p.alpha + dt * .8); p.screenId = pan(p.x); this.depuis += dt;
    this.calme = vh < 4 || but === this.mur.x1 ? this.calme + dt : 0; if (p.anim === 'attend_assis' && Math.abs(x - p.x) < 260) this.regarde(x, 26); else delete p.lookAt;
    if (loin > (this.v || p.anim === 'volte' ? 3 : 24)) { this.vise = Math.min(118, 10 + vh + loin * .9); this.aller(but, this.vise, dt); return; }
    if (this.v && !this.freiner(dt)) return; if (this.calme < 1.1) { if (p.anim !== 'attend_assis') this.anim('debout'); } else if (this.versLui(x)) this.anim('attend_assis');
  }
}
