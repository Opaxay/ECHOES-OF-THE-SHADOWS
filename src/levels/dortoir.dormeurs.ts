/**
 * CEUX QUI DORMENT DEBOUT. Un bruit isolé les réveille ; un bruit qui tombe avec l'heure n'existe pas.
 * Rien n'est immédiat : le plus proche remue d'abord, puis il s'éveille, puis tout le rang. On doit avoir vu l'avertissement avant de payer.
 * Le coeur sait déjà réveiller, chercher, rendormir : ici on décide seulement de ce qu'ils entendent.
 */
import type { Vec2 } from '../core/types';
import type { Juge } from './allee.ecoute';
import type { Watcher, World } from './api';
import { atteint } from './geants';

/**
 * portee : d'où un pas s'entend, px. Le tapage est du temps passé à faire du bruit (s, au pas de marche) : il fait remuer, éveille, puis donne l'alarme ; il s'oublie de `oubli` par seconde.
 * bras : un géant réveillé attrape ce qui fait du bruit à moins de cette part de la portée, si aucun mur ne les sépare. `appel` : une fois debout il tend l'oreille, même un pas glissé le guide, toutes les tant de secondes. `relais` : ceux qui se passent le mot le font un par un, et jamais juste après qu'un pas en a éveillé un.
 */
const K = { portee: 104, remue: .1, eveil: .6, encore: .45, alarme: 1.7, oubli: .22, bras: .6, loin: 330, debout: 4, eveille: 380, appel: .7, relais: .5 };
/**
 * L'heure : un coup toutes les `rythme` s, qui couvre `couvre` s. `marge` : ce qu'on pardonne au dernier pas. `geste` : le sonneur tire avant qu'elle parle.
 */
export const HEURE = { rythme: 5.4, couvre: 1.7, marge: .25, geste: .5 };
/** Ce que pèse un pas selon l'allure. Voilé, on glisse. Immobile, rien : voir cape.ts. */
const PAS = { voile: .3, marche: 1, course: 2 };
/** Le salut dans le clip `salue` (s) : quand il est en bas, quand il se relève, la fin ; et ce qu'on en fait pendant un coup : on plonge, on se redresse.
 * Le clip part d'un homme debout. Qui dort a déjà la tête basse : il plonge en jouant à l'envers la fin du redressement, depuis l'image qui lui ressemble (`dort`). */
const SALUT = { bas: 1.9, haut: 3.4, dort: 3.85, fin: 4.5, plonge: .3, releve: .5 };
/** L'heure qui ne vient pas : combien de temps ils la guettent, et jusqu'où ils s'inclinent. */
const CREUX = { s: 1.7, part: .55 };
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Un seul glas à la fois : l'instant où le geste fait sonner la cloche (s), et le silence dû entre deux. Tout un rang qui s'éveille ne doit pas saturer l'oreille. */
const GLAS: Record<string, number> = { remue: .5, reveil_debout: .4 }, ENTRE_GLAS = 1.2;
/** Celui qui se redresse, instants de `reveil_debout` (s) : son glas, quand il se tourne, quand il est debout. */
const LEVE = { glas: .4, tourne: .7, debout: 1.6 };
/** Le danger, 0..1 (Level.peur) : ce que valent le tapage et chaque géant debout. Tant que l'un d'eux est levé à moins de `pres` px, il ne redescend pas : l'heure qui passe ne rassure personne, la main est encore là. Ensuite il s'en va en `s` s. */
const PEUR = { tapage: 1 / K.alarme, debout: .3, pres: 90, s: 2 };
/** Un souffle dure le clip `dort_debout` (s), et chacun a le sien. */
const SOUFFLE = 5, souffle = (i: number) => (i * 1.37) % SOUFFLE;

export interface Place { id: string; x: number; y: number; cap: number }

export class Dormeurs {
  readonly tous: Watcher[] = []; tapage = 0; /** ce qu'on a à craindre d'eux, 0..1 */ danger = 0; /** l'un d'eux nous a pris : le danger reste entier jusqu'au noir */ tient = false;
  /** Là où l'heure s'est tue, un bruit n'en lance aucun : il en redresse un, sur place, tourné vers nous. Ce qui suit appartient au lieu (dortoir.chevet.ts). */
  guet = false;
  /** Dans l'allée, il décide à la place de ce qui suit : qui s'éveille, et ce que coûte un bruit (allee.ts). null : les dormeurs d'une chambre. */
  juge: Juge | null = null;
  /** depuis quand chacun est redressé, s */
  readonly dresses = new Map<Watcher, number>();
  private salut = -9; private duree = 1; private seuil = K.eveil; private averti: Watcher | null = null; private depuis = 9; private appel = 0; private relais = 0; private muet = 9; private glas = 9;
  /** ceux à qui l'on vient de parler à l'oreille : ils gardent une ouïe jusqu'à ce que le coeur les ait éveillés */
  private appeles = new Map<Watcher, number>();
  /** où chacun regarde quand il dort : se pencher sur quelqu'un l'en détourne */
  private caps = new Map<Watcher, number>(); /** temps qu'il reste à l'heure qui ne vient pas, s */ private creux = 0;
  constructor(private w: World, /** deux salles, un mur : l'un entend-il l'autre ? */ private relie: (v: Vec2, bruit: Vec2) => boolean) {}

  ajouter(...places: Place[]): Watcher[] {
    return places.map(p => {
      const v: Watcher = { id: p.id, pos: { x: p.x, y: p.y }, facing: Math.cos(p.cap) < 0 ? -1 : 1, state: 'dort', path: [{ x: p.x, y: p.y }], speed: 48, hearing: 1, heat: 0, target: null, anim: 'dort_debout', animTime: souffle(this.tous.length), standing: true, cap: p.cap };
      this.tous.push(v); this.caps.set(v, p.cap); this.w.watchers.push(v); return v;
    });
  }
  /** Ceux d'une salle qu'on quitte n'existent plus. */
  vider() { for (const v of this.tous) this.w.watchers.splice(this.w.watchers.indexOf(v), 1); this.tous.length = 0; this.caps.clear(); this.guet = false; this.calmer(); }
  /** Tout le monde à sa place, endormi. */
  recoucher() { this.calmer(); this.tous.forEach((v, i) => { v.pos = { ...v.path[0]! }; v.state = 'dort'; v.anim = 'dort_debout'; v.animTime = souffle(i); v.hearing = 1; v.cap = this.caps.get(v)!; v.facing = Math.cos(v.cap) < 0 ? -1 : 1; }); }
  /** Il n'a rien trouvé : il retourne dormir, tourné comme avant. */
  rentrer(v: Watcher) { v.cap = this.caps.get(v) ?? v.cap!; v.state = 'retour'; }
  private calmer() { this.tapage = this.creux = this.danger = 0; this.tient = false; this.seuil = K.eveil; this.averti = null; this.appeles.clear(); this.dresses.clear(); this.juge?.oublier(); }

  get debout() { return this.tous.filter(v => this.dresses.has(v) || (v.state !== 'script' && (v.state !== 'dort' || v.anim === 'reveil_debout'))); }
  get calme() { if (this.juge) return this.juge.calme; return this.tapage < K.eveil / 2 && !this.debout.length; }
  private endormis(at: Vec2, r: number) { return this.tous.filter(v => v.state === 'dort' && v.anim !== 'reveil_debout' && !this.appeles.has(v) && loin(v.pos, at) < r && this.relie(v.pos, at)).sort((a, b) => loin(a.pos, at) - loin(b.pos, at)); }

  private incline(v: Watcher) { if (v.anim === 'salue') return; v.animTime = v.anim === 'dort_debout' ? SALUT.dort : 0; v.anim = 'salue'; }
  /** L'heure sonne : toutes les cloches s'inclinent, et tant qu'elles sont baissées personne n'entend. Ceux qui nous cherchaient se souviennent qu'il faut dormir, si l'on se taisait déjà : qui se fige est pardonné, qui court ne l'est pas. Là où c'est nous qui la donnons, elle les rendort tous, sans condition : une seule réponse par coup. */
  saluer(s: number) {
    if (this.guet) { this.calmer(); this.salut = this.duree = s; for (const v of this.tous) { if (v.anim === 'reveil_debout' || v.anim === 'listen') v.state = 'dort'; this.incline(v); } return; }
    if (this.juge) { this.salut = this.duree = s; this.creux = 0; for (const v of this.tous) if (v.state === 'dort' && v.anim !== 'reveil_debout') this.incline(v); this.juge.heure(this.muet > .7); return; }
    const tus = this.muet > .7; this.creux = 0; this.salut = this.duree = s; if (tus) { this.tapage = Math.min(this.tapage, K.remue); this.seuil = K.eveil; }
    for (const v of this.tous) if (v.state === 'dort' && v.anim !== 'reveil_debout') this.incline(v); else if (tus && v.state !== 'dort' && v.state !== 'script') v.state = 'retour';
  }
  /** Ils commencent à s'incliner pour une heure qui ne sonne pas, restent un instant suspendus, et se relèvent. */
  guetter() { this.creux = CREUX.s; for (const v of this.tous) if (v.state === 'dort' && v.anim === 'dort_debout') this.incline(v); }
  private attendre(dt: number) {
    if (this.creux <= 0) return; this.creux -= dt; const k = Math.max(0, 1 - this.creux / CREUX.s), doux = (u: number) => u * u * (3 - 2 * u), S = SALUT, bas = S.dort - (S.dort - S.haut) * CREUX.part;
    this.tous.forEach((v, i) => { if (v.anim !== 'salue') return; v.animTime = k < .7 ? S.dort + (bas - S.dort) * doux(Math.min(1, k / .3)) : bas + (S.fin - bas) * doux((k - .7) / .3); if (this.creux <= 0) { v.anim = 'dort_debout'; v.animTime = souffle(i); } });
  }
  remuer(v: Watcher | undefined) { if (!v || v.anim === 'remue') return; v.anim = 'remue'; v.animTime = 0; }
  /** Il relève la tête, se tourne vers nous et n'en bouge plus. Le plus proche d'abord : c'est lui qu'on regarde. */
  redresser(at: Vec2) { const v = this.endormis(at, 999)[0]; if (!v) return; v.state = 'script'; v.anim = 'reveil_debout'; v.animTime = 0; this.dresses.set(v, 0); }
  private dresser(dt: number) {
    const w = this.w, p = w.player.pos; for (const [v, t] of this.dresses) {
      const u = t + dt; this.dresses.set(v, u); if (t < LEVE.glas && u >= LEVE.glas && this.glas > ENTRE_GLAS) { this.glas = 0; w.audio.sfx('watcher_toll', { ...v.pos, gain: .8 }); }
      if (u >= LEVE.debout && v.anim === 'reveil_debout') { v.anim = 'listen'; v.animTime = 0; } if (u > LEVE.tourne) this.tourner(v, Math.atan2(p.y - v.pos.y, p.x - v.pos.x), dt * 2.4);
    }
    // rendormi, il reprend peu à peu la place où il regardait
    if (this.guet || this.juge) for (const v of this.tous) if (v.state === 'dort' && v.anim === 'dort_debout') this.tourner(v, this.caps.get(v)!, dt * 1.2);
  }
  private tourner(v: Watcher, cap: number, pas: number) { const d = Math.atan2(Math.sin(cap - v.cap!), Math.cos(cap - v.cap!)); v.cap = Math.abs(d) <= pas ? cap : v.cap! + Math.sign(d) * pas; v.facing = Math.cos(v.cap) < 0 ? -1 : 1; }
  /** Celui-là, et lui seul, entend ce bruit. */
  eveiller(v: Watcher, bruit: Vec2) { v.hearing = loin(v.pos, bruit) * 2 + 60; this.appeles.set(v, .1); this.w.noise(bruit, 100); }
  /** Un choc : `n` dormeurs au plus s'éveillent pour de bon, deux autres remuent ; sauf si l'alarme court déjà, elle n'a plus besoin d'avertir. */
  choc(at: Vec2, portee: number, n: number) { if (this.juge) { this.juge.choc(at, portee, n); return; } const autres = this.debout.length < 2 ? 2 : 0; this.endormis(at, portee).slice(0, n + autres).forEach((v, i) => { if (i < n) this.eveiller(v, at); else this.remuer(v); }); this.tapage = Math.max(this.tapage, K.remue); }

  private craindre(dt: number) {
    // celui qu'il a levé, c'est lui qui dit ce qu'il vaut ; celui que la cape fait venir compte comme ailleurs
    const j = this.juge; if (j && !j.calme && !this.tient) { this.danger = Math.max(j.danger, this.danger - dt / PEUR.s); return; }
    const at = this.w.player.pos, d = this.tient ? 1 : Math.min(1, this.tapage * PEUR.tapage + PEUR.debout * this.debout.length), la = this.tous.some(v => (v.state !== 'dort' || v.anim === 'reveil_debout') && loin(v.pos, at) < PEUR.pres);
    this.danger = Math.max(d, la ? this.danger : this.danger - dt / PEUR.s);
  }
  /** `couvert` : l'heure résonne. Rend celui qui vient de mettre la main sur nous. */
  update(dt: number, couvert: boolean): Watcher | null {
    this.craindre(dt); const w = this.w, p = w.player, at = p.pos, v = Math.hypot(p.vel.x, p.vel.y / .88), force = p.frozen || w.inEcho || couvert || v < 14 ? 0 : p.veiled ? PAS.voile : v > 78 ? PAS.course : PAS.marche;
    for (const [q, t] of this.appeles) if (t <= 0) this.appeles.delete(q); else this.appeles.set(q, t - dt);
    for (const q of this.tous) if (q.state !== 'dort' || q.anim === 'reveil_debout') q.hearing = K.eveille; else if (!this.appeles.has(q)) q.hearing = 1;
    this.incliner(dt); this.attendre(dt); this.respirer(dt); this.taire(dt); this.dresser(dt); this.depuis += dt; if (!couvert) this.muet = force ? 0 : this.muet + dt;
    if (this.juge) { for (const q of this.tous) q.hearing = 1; return this.tient ? null : this.juge.update(dt, force, couvert); }
    // ceux qu'on a semés renoncent : ils ne comptent plus, et d'autres peuvent s'éveiller devant
    const leves = this.debout; for (const q of leves) if (loin(q.pos, at) > K.loin && (q.state === 'cherche' || q.state === 'ecoute')) q.state = 'retour';
    const devant = (q: Watcher) => (q.pos.y - at.y) * p.vel.y + (q.pos.x - at.x) * p.vel.x > 0, libres = K.debout - leves.filter(q => devant(q) && loin(q.pos, at) < K.loin).length, pres = force ? this.endormis(at, K.portee * (force > 1 ? 1.4 : 1)) : [];
    if (pres.length || (force && leves.length)) this.tapage += dt * force; else this.tapage = Math.max(0, this.tapage - dt * K.oubli);
    if (this.tapage < K.remue) this.seuil = K.eveil;
    if (pres.length && leves.length < 2 && this.tapage > K.remue && this.depuis > .9) { this.depuis = 0; const q = pres.find(o => o !== this.averti) ?? pres[0]!; this.averti = q; this.remuer(q); }
    if (this.guet) { if (pres.length && this.tapage > this.seuil) { this.seuil = this.tapage + K.encore; this.redresser(at); } return null; }
    this.relais -= dt; if (pres.length && this.tapage > this.seuil && libres > 0) { this.relais = K.relais; this.seuil = this.tapage + K.encore; this.eveiller(pres[0]!, at); }
    if (!force || !leves.length) return null; if ((this.appel -= dt) < 0) { this.appel = K.appel; w.noise(at, 60); }
    // on ne se cache plus : devant, assez loin pour avoir le temps de se lever, ils se passent le mot un par un
    if (this.tapage > K.alarme && libres > 0 && this.relais < 0) { const l = this.endormis(at, K.loin).filter(devant), q = l.find(o => loin(o.pos, at) > K.portee) ?? l[0]; if (q) { this.relais = K.relais; this.eveiller(q, at); } }
    return leves.find(q => q.state !== 'dort' && loin(q.pos, at) < K.portee * K.bras * force && this.relie(q.pos, at) && atteint(w, q)) ?? null;
  }
  /** Le coeur sonne quand le geste passe l'instant du glas : trop tôt après un autre, on le lui fait franchir sans bruit. Le réveil, lui, ne change pas. */
  private taire(dt: number) {
    this.glas += dt;
    for (const v of this.tous) { const a = GLAS[v.anim]; if (a === undefined || v.state !== 'dort' || v.animTime >= a || v.animTime + dt < a) continue; if (this.glas < ENTRE_GLAS) v.animTime = a; else this.glas = 0; }
  }
  /** Ils respirent, chacun à son pas, et l'on n'entend que les deux plus proches. */
  private respirer(dt: number) {
    if (this.w.inEcho) return; const at = this.w.player.pos;
    this.endormis(at, 150).slice(0, 2).forEach(v => { const k = v.animTime % SOUFFLE; if (v.anim === 'dort_debout' && k > .6 && k - dt <= .6) this.w.audio.sfx('breath_giant', { ...v.pos, gain: .55 }); });
  }
  /** Le salut suit l'heure et non son clip : baissé vite, tenu tant qu'elle couvre, relevé quand elle s'éteint. */
  private incliner(dt: number) {
    if (this.creux > 0) return; if (this.salut <= -SALUT.releve) return; this.salut -= dt; const t = this.duree - this.salut, S = SALUT;
    this.tous.forEach((v, i) => {
      if (v.anim !== 'salue' || v.state === 'script') return; if (this.salut <= -S.releve) { v.anim = 'dort_debout'; v.animTime = souffle(i); return; } const u = Math.max(0, t - (i % 5) * .025);
      const dort = v.animTime >= S.haut;
      v.animTime = u < S.plonge ? (dort ? Math.min(v.animTime, S.dort - (S.dort - S.haut) * u / S.plonge) : Math.max(Math.min(v.animTime, S.bas), S.bas * u / S.plonge)) : this.salut > 0 ? (dort ? S.haut : S.bas + (S.haut - S.bas) * (u - S.plonge) / (this.duree - S.plonge)) : S.haut - (S.fin - S.haut) * this.salut / S.releve;
    });
  }
}
