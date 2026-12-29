/**
 * CELLE QUI FAIT SEMBLANT. Elle ne sait qu'une chose : y a-t-il une lampe près d'elle. S'il y en a une, elle dort, trop bien ; sinon, elle regarde.
 * Une main dans la sienne, elle rend ce qu'elle tenait : ses doigts cèdent l'un après l'autre, et se referment si l'on s'en va trop tôt. Et si la main reste, elle finit par s'endormir pour de bon.
 * Vérité : docs/SPOILERS_HISTOIRE.md, épisode 5, lieu 2.
 */
import type { Puppet } from '../core/types';
import { DOIGTS } from '../puppets/derniere';
import { attache, setAnim } from '../puppets/index';
import type { Script, World } from './api';
import { PLAN as P } from './atelier.room';

/**
 * Clarté sur son visage, 0..1 : au-dessus de `ferme` elle dort, au-dessous d'`ouvre` elle regarde ; `tard` : elle ferme les yeux un peu trop tard, `ose` : elle attend avant de les rouvrir.
 * `prise` : ce qu'il lui faut pour céder, main tenue, s ; `reprise` : pour tout reprendre, si on la lâche avant.
 * `semblant` : ce qu'elle tient encore à faire semblant, main tenue, s ; `duree` : ce qu'il lui faut ensuite pour s'endormir ; `recul` : ce qu'elle en perd si on la lâche. `tire` : entre deux coups sur le fil.
 */
const K = { ferme: .42, ouvre: .3, tard: .45, ose: .9, prise: 3, reprise: 2.6, donne: 1.6, semblant: 12, duree: 30, recul: 3, lachee: 5.2, tire: [5, 6.5, 8] };
/**
 * On a à peine touché sa main, moins de `court` s : elle ne la retire pas tout de suite. Elle reste ouverte `reste` s là où l'on était, s'avance encore de `plus` (part du geste) en `tend` s, cherche, puis renonce au bout de `fin` s.
 * C'est toute la réponse : il fallait rester. Ce qu'elle avance ainsi ne compte pas, et des appuis brefs ne s'ajoutent pas au-delà de `garde` : seul le temps qu'on reste la fait céder.
 */
const ATTARDE = { court: 1.7, reste: .45, tend: .8, plus: .2, fin: 2.7, garde: .45 };
/** Son dernier geste d'éveillée, parcouru par nous : sa longueur, et jusqu'où il va tant que personne n'est assis là. */
const SOMMEIL = { fin: 16, attend: 12.4 };
/** Longueur du geste qui cède, parcouru par nous lui aussi, dans les deux sens. */
const CEDE = 3;
type Etat = 'clos' | 'ouvert' | 'cede' | 'attarde' | 'reprend' | 'prise' | 'donne' | 'tient' | 'lachee' | 'dort';

export class Petite {
  readonly p: Puppet; etat: Etat; /** s de main tenue, une fois le fil rendu */ calme = 0; /** elle a rendu le fil */ donne: boolean; partie = false;
  /** 0 le poing fermé sur le fil .. 1 il s'ouvre : ce que notre main a obtenu d'elle jusqu'ici */ gagne = 0;
  /** s dans cet état ; s à hésiter avant d'en changer ; coups sur le fil */ private t = 0; private hesite = 0; private coups = 0; /** ce que sa main s'avance d'elle-même, quand on l'a lâchée trop tôt */ private avance = 0;
  constructor(private w: World, o: { donne: boolean; dort: boolean }, private quand: { donne(): void; dort(): void }) {
    this.donne = o.donne; this.etat = o.dort ? 'dort' : 'clos';
    this.p = w.puppet('petite', { kind: 'derniere', x: P.couche.x, z: 0, scale: P.couche.scale, screenId: 'chevet', facing: 1, eyes: .8, anim: o.dort ? 'dort_lachee' : this.semblant });
  }
  private get semblant() { return this.donne ? 'offre' : 'fait_semblant'; }
  get dort() { return this.etat === 'dort'; } get tenue() { return this.etat === 'cede' || this.etat === 'prise' || this.etat === 'donne' || this.etat === 'tient'; } get regarde() { return this.etat === 'ouvert'; }
  /** on l'a lâchée trop tôt, et elle nous attend encore */ get attend() { return this.etat === 'attarde'; }
  /** 0 elle fait semblant .. 1 elle dort */
  get repos() { return this.dort ? 1 : Math.max(0, Math.min(1, (this.calme - K.semblant) / K.duree)); }
  get main() { return attache(this.p, 'main') ?? { x: P.couche.x, z: 33 }; } get bout() { return attache(this.p, 'bout') ?? this.main; }
  /** son bras, de l'épaule au poignet */
  get bras() { return ['epaule', 'coude', 'main'].map(n => attache(this.p, n) ?? this.main); }
  /** 0 le poing fermé .. 1 la main grande ouverte */
  get ouverte() { const m = this.main, b = this.bout; return Math.max(0, Math.min(1, (Math.hypot(b.x - m.x, b.z - m.z) / this.p.scale - DOIGTS[0]) / (DOIGTS[1] - DOIGTS[0]))); }
  private va(e: Etat, anim: string, o?: { fondu?: number; relance?: boolean }) { this.etat = e; this.t = this.hesite = 0; this.p.allure = 1; setAnim(this.p, anim, o); }

  /** `clarte` : ce qu'il y a de lampe sur son visage. `veille` : une autre lampe est posée là, elle peut lâcher. `ou` : ce qu'elle regarde. */
  update(dt: number, clarte: number, veille: boolean, ou: { x: number; z: number }) {
    if (this.partie) return; const p = this.p; this.t += dt; p.lookAt = this.regarde ? ou : undefined;
    switch (this.etat) {
      case 'clos': this.hesite = clarte < K.ouvre ? this.hesite + dt : 0; if (this.hesite > K.ose) this.ouvrir(); else if (p.anim === 'ferme_yeux' && this.t > 1.8) setAnim(p, this.semblant); break;
      case 'ouvert': this.hesite = clarte > K.ferme ? this.hesite + dt : 0; if (this.hesite > K.tard) this.fermer(); else this.veiller(); break;
      case 'cede': this.ceder(dt / K.prise); if (this.gagne >= 1) { this.va('donne', 'ouvre_main'); this.donne = true; this.quand.donne(); } break;
      case 'attarde': { const a = ATTARDE, q = this.t - a.reste, k = Math.max(0, Math.min(1, q / a.tend)); this.avance = a.plus * k * k * (3 - 2 * k) + (q > a.tend ? .035 * Math.sin((q - a.tend) * 6.5) : 0); this.gagne = Math.max(Math.min(this.gagne, a.garde), this.gagne - dt * .6); this.ceder(0); if (this.t > a.fin) this.va('reprend', 'cede'); break; }
      case 'reprend': this.ceder(-dt / K.reprise); if (this.gagne <= 0) { if (clarte > K.ouvre) this.va('clos', this.semblant); else this.ouvrir(); } break;
      case 'prise': if (this.t >= K.prise) this.va('tient', 'tient'); break;
      case 'donne': if (this.t >= K.donne) this.va('tient', 'tient'); break;
      case 'tient': this.glisser(dt, veille); break;
      case 'lachee': if (this.t > K.lachee) { if (clarte > K.ouvre) this.va('clos', this.semblant, { fondu: .8 }); else this.ouvrir(); } break;
    }
  }
  /** Seule. Elle s'ennuie : elle tire un peu sur le fil, et le cerf-volant hoche la tête. */
  private veiller() {
    const a = this.p.anim, fini = { ouvre_yeux: 5.5, tire: 3.2, cligne: 1.4, cligne_tient: 1.4 }[a]; if (fini) { if (this.t > fini) { setAnim(this.p, this.donne ? 'seule' : 'regarde'); this.t = 0; } return; }
    if (!this.donne && this.t > K.tire[this.coups % K.tire.length]!) { this.coups++; this.t = 0; setAnim(this.p, 'tire', { relance: true }); }
  }
  private glisser(dt: number, veille: boolean) {
    const p = this.p; this.calme += dt; if (this.calme < K.semblant) return; const max = K.semblant + SOMMEIL.attend / SOMMEIL.fin * K.duree; if (!veille) this.calme = Math.min(this.calme, max);
    const t = this.repos * SOMMEIL.fin; if (p.anim !== 's_endort') setAnim(p, 's_endort', { depuis: t }); p.allure = 0; p.animTime = t; if (t >= SOMMEIL.fin) { this.va('dort', 'dort'); this.quand.dort(); }
  }
  private ceder(d: number) { this.gagne = Math.max(0, Math.min(1, this.gagne + d)); if (d) this.avance = Math.max(0, this.avance - Math.abs(d) * .6); this.p.allure = 0; this.p.animTime = Math.min(1, this.gagne + this.avance) * CEDE; }
  private ouvrir() { this.va('ouvert', this.donne ? 'seule' : 'ouvre_yeux'); }
  private fermer() { if (this.donne) this.va('clos', 'offre', { fondu: .16 }); else this.va('clos', 'ferme_yeux'); }

  /** Une main dans la sienne. */
  prendre() { if (this.partie) return; if (this.dort) { setAnim(this.p, 'dort', { fondu: 1.2 }); return; } if (this.calme > K.semblant) this.calme = Math.max(K.semblant, this.calme - K.recul); if (this.donne) this.va('prise', this.main.z < 14 ? 'main_reprise' : 'main_prise', { relance: true }); else this.va('cede', 'cede'); }
  lacher() { if (this.partie) return; if (this.dort) setAnim(this.p, 'dort_lachee'); else if (this.etat === 'cede') this.va(this.t < ATTARDE.court ? 'attarde' : 'reprend', 'cede'); else if (this.tenue) this.va('lachee', 'lachee'); }
  /** On a tiré sur le fil, ou sonné. Qui dort vraiment ne serre pas les yeux si fort. */
  sursauter() { if (this.etat === 'clos' && !this.donne) { setAnim(this.p, 'ferme_yeux', { relance: true }); this.t = 0; } }
  /** Quelqu'un a levé sa lampe deux fois, de loin. */
  repondre() { if (this.regarde) { setAnim(this.p, this.donne ? 'cligne' : 'cligne_tient', { relance: true }); this.t = 0; } }
  /** Elle a entendu, elle aussi. */
  serrer() { if (this.p.anim === 'tient') setAnim(this.p, 'tient', { depuis: 3, fondu: .3 }); }
  *appeler(): Script { const tenue = this.p.anim === 'dort', a = tenue ? 'appelle_tenue' : 'appelle'; setAnim(this.p, a); yield 5; if (this.p.anim === a) setAnim(this.p, tenue ? 'dort' : 'dort_lachee'); }
  /** Entre deux souffles, il n'y en a plus. */
  *partir(): Script { this.partie = true; const p = this.p; setAnim(p, 's_efface'); yield 2.4; for (let k = 0; k < 1; k += 1 / 300) { p.alpha = 1 - k; yield 0; } this.w.removePuppet('petite'); }
}
