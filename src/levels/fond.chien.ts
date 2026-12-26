/**
 * LE CHIEN, avec eux deux. Il joue, il attend, il se couche contre eux ; et il a sa place : à côté, jamais entre leurs jambes.
 * Il ne passe de l'autre côté que lorsqu'il n'a pas le choix ; un fil de jour le détache alors de ceux qu'il croise.
 */
import type { Puppet } from '../core/types';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { Pattes } from './puits.chien';

/** Du milieu de quelqu'un au milieu du chien : son museau s'arrête à une main de lui. */
const PLACE = 34;
/** Sous cette distance l'un de l'autre, ils ne font qu'un : le chien se met à côté des deux. */
const ENSEMBLE = 96;
/** Ce que lui coûte de passer devant quelqu'un, en px de détour. */
const DETOUR = 60;

export class Ami extends Pattes {
  private but: number; private repos = 0; private reveil = 0; private avant: number; private elan = 0; private va = true; private gene = 0; private lance = 0;
  constructor(p: Puppet, private x0: number, private x1: number) { super(p); this.but = this.avant = p.x; p.fil = 190; }

  /** `couche` : ils vont dormir, il va derrière l'homme avant qu'il s'assoie ; `dort` : lui aussi. `joie` : il a de quoi sauter. */
  update(dt: number, nous: Puppet, petit: Puppet, o: { couche: boolean; dort: boolean; joie: boolean }) {
    const p = this.p; this.repos += dt; this.choisir(nous, petit, o.couche);
    // eux aussi avancent : il court leur allure, et un peu plus ; devant eux, il s'arrête un peu plus loin, et les laisse venir
    const pas = this.but - this.avant; this.avant = this.but; if (Math.abs(pas) < 3) this.elan += (pas / dt - this.elan) * (1 - Math.exp(-dt * 3));
    const la = Math.max(this.x0, Math.min(this.x1, this.but + (o.couche || this.elan * (this.but - nous.x) < 0 ? 0 : Math.max(-14, Math.min(14, this.elan * .6))))), loin = Math.abs(la - p.x);
    // à peu près à sa place, il y reste : on ne suit pas chaque pas de quelqu'un
    this.gene = Math.min(Math.abs(nous.x - p.x), Math.abs(petit.x - p.x)) < PLACE - 10 ? this.gene + dt : 0;
    if (!this.va && (loin > (o.couche ? 6 : 30) || (this.gene > .4 && loin > 3))) this.va = true;
    if (this.va) {
      // il rêvait : il ouvre l'oeil avant de se mettre sur ses pattes
      if (p.anim === 'dort') { setAnim(p, 'couche', { fondu: .8, depuis: 0 }); this.reveil = .8; } if (this.reveil > 0) { this.reveil -= dt; return; }
      // eux tournent, repartent, reviennent : lui finit d'abord son idée, il ne pivote pas à chaque fois
      this.repos = 0; this.tour += dt; if ((la - p.x) * p.facing < 0 && loin > 1.6) { if (this.tour < .9) { if (this.freiner(dt) && !this.pris()) this.anim('debout'); return; } if (this.v * p.facing <= 9) this.tour = 0; }
      // il prend son élan : quelques pas, le trot, puis il court
      this.lance = this.v ? this.lance + dt : 0; if (this.aller(la, Math.min(116, 26 + Math.abs(this.elan) + loin * 1.7, 30 + this.lance * 200), dt)) this.va = false; return;
    }
    if (o.couche) { if (p.anim === 'couche' && o.dort) setAnim(p, 'dort', { fondu: 1.6 }); else if (p.anim !== 'dort' && this.versLui(nous.x, 4)) this.anim('couche'); return; }
    // une seconde sur ses pattes, à regarder ; puis il invite, puis il attend
    if (this.repos > .5 && this.versLui(petit.x, 20)) this.anim(this.repos < 1.3 ? (p.anim === 'attend_assis' ? 'attend_assis' : 'debout') : o.joie && this.repos < 6.6 ? 'joue' : 'attend_assis'); else if (this.repos <= .5) this.anim('debout');
  }
  private foulee = 1; private tour = 1;
  /** Un pas, puis un autre : jamais deux allures dans la même foulée. */
  protected override allure(a: number, dt: number) {
    const p = this.p, n = p.anim, v = PUPPET_ANIMS.chien[n]!.vitesse; this.foulee += dt; if (v && p.allure !== 0 && this.foulee < .45 && a < v * 1.7 && a > v * .5) { p.allure = Math.max(.35, a / v); return; }
    super.allure(n === 'trotte' && a > 72 ? Math.max(a, 91) : a, dt); if (p.anim !== n) { this.foulee = 0; p.allure = Math.max(.35, a / PUPPET_ANIMS.chien[p.anim]!.vitesse!); }
  }
  private choisir(nous: Puppet, petit: Puppet, couche: boolean) {
    const x = this.p.x, a = nous.x, b = petit.x; if (couche) { this.but = a - nous.facing * PLACE; return; }
    const ens = Math.abs(a - b) < ENSEMBLE, bas = ens ? Math.min(a, b) : b, haut = ens ? Math.max(a, b) : b, passe = (q: number) => [a, b].filter(m => (m - x) * (m - q) < 0).length;
    const ou = [bas - PLACE, haut + PLACE].filter(q => q > this.x0 && q < this.x1); if (!ou.length) return;
    const prix = (q: number) => Math.abs(q - x) + DETOUR * passe(q) - (Math.abs(q - this.but) < 12 ? 45 : 0); this.but = ou.sort((q, r) => prix(q) - prix(r))[0]!;
  }
}
