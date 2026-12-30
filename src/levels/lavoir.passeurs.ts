/**
 * CEUX QUI VEULENT PASSER. Deux ombres dans le drap qui longe le canal, assises tant qu'il fait noir.
 * Qu'on les éclaire (le brasero, ou la lanterne tout contre le drap) : elles se lèvent, vont vers l'eau, y mettent un pied, tendent la main vers l'autre rive, renoncent, reviennent. Et recommencent.
 * Quand une ombre va d'une rive à l'autre, c'est ce qu'elles attendaient : elles y croient, elles sortent du drap, elles passent. C'est leur pas qui la rend solide ; nous passons après elles.
 *
 * Dans le noir elles sentent l'ombre sur l'eau sans pouvoir se lever : la main va vers l'eau, puis vers le feu éteint, et retombe (`QUETE`).
 */
import type { Puppet, Vec2 } from '../core/types';
import { SUIT } from '../puppets/alite';
import { PUPPET_ANIMS } from '../puppets/index';
import { smooth } from '../world/geom';
import type { Script, World } from './api';
import { LAVOIR_GEO as G } from './lavoir.room';

const STEP = 1 / 60, E = 1.1, ECART = SUIT * E, Y = 231, C = G.canal;
/** Où ils attendent, où le premier s'arrête : le bord du drap, tourné vers l'eau. */
const PLACE = { e: 426, o: 390, bord: 444 } as const;
/** Une fois sortis du drap ils sont au sol : d'où, par où, et où chacun s'arrête sur l'autre rive ; leur taille, comment ils s'y couchent (la lampe est derrière eux). */
const ROUTE: readonly Vec2[] = [{ x: 463, y: 252 }, { x: 490, y: 303 }, { x: 566, y: 303 }], RIVE = { e: { x: 606, y: 297 }, o: { x: 587, y: 303 } }, SOL = { taille: .98, dx: 5, presse: 1.75 } as const;
/** Assez clair pour tenir debout : la lanterne à cette distance du drap, px ; s qu'il faut pour les réveiller, pour les perdre. */
const CLAIR = { pres: 56, leve: .5, perd: .9 } as const;
/** `monte`, `vide`, `lache`, `fin` : la main vers l'eau, puis vers le feu éteint, elle s'abat, c'est fini (geste `cherche`) ; `repos` avant qu'ils essaient encore, et de combien ils se lassent. */
export const QUETE = { monte: 1.3, vide: 2.3, lache: 3.75, fin: 5.8, repos: 3, lasse: 2, retard: .3 } as const;
const act = (p: Puppet, anim: string, from = 0) => { if (p.anim !== anim) { p.anim = anim; p.animTime = from; } };
const ease = (v: number, to: number, perSecond: number, dt: number) => (v < to ? Math.min(to, v + perSecond * dt) : Math.max(to, v - perSecond * dt));
const rampe = (a: number, b: number, t: number) => smooth((t - a) / (b - a));
const vitesse = (anim: string) => PUPPET_ANIMS.alite[anim]!.vitesse!;

export interface Instant { /** part du canal que l'ombre couvre */ portee: number; /** une cloche sur leur drap, 0..1 */ peur: number; /** le grand silence : toutes les têtes vers nous */ silence: boolean; /** le brasero du drap brûle */ feu: boolean }
interface Lieu { /** l'image prend ensemble le drap et l'eau, s ; faux si ce n'est pas le moment */ ensemble(s: number): boolean; /** ce qu'on leur montre mène leurs gestes un instant */ offrir(p: Puppet, dt: number): boolean }

export class Passeurs {
  /** ce qu'ils croient de l'ombre couchée sur l'eau : passé .85, elle porte */ foi = 0;
  etape: 'assis' | 'debout' | 'bord' | 'voit' | 'passe' | 'passes' = 'assis';
  /** où en est leur geste dans le noir (-1 : aucun), et son allure */ quete = -1; hate = 1;
  /** celui qui va devant, celui qui lui tient l'épaule */ readonly e: Puppet; readonly o: Puppet;
  private clair = false; private lueur = 0; private entiere = 0; private attente = .9; private lassitude = 0; private i: Instant = { portee: 0, peur: 0, silence: false, feu: false };

  constructor(private w: World, private lieu: Lieu) {
    const deja = !!w.flags['lavoir_passes'], un = (id: string, x: number, forme: number, animTime: number) => w.puppet(id, { kind: 'alite', forme, screenId: 'drap_canal', x, z: 18, scale: E, facing: 1, anim: 'assis', animTime, alpha: deja ? 0 : 1 });
    this.o = un('noye_o', PLACE.o, 1, 4); this.e = un('noye_e', PLACE.e, 0, 0); if (deja) { this.etape = 'passes'; this.foi = 1; } else w.run(this.vivre());
  }
  /** Ils sont encore dans le drap. */
  get la() { return this.etape !== 'passe' && this.etape !== 'passes'; }
  /** Dans le noir, l'ombre entière et personne debout pour elle. */
  get seuls() { return this.etape === 'assis' && !this.clair && this.i.portee >= .98 && this.i.peur < .05; }
  private get pret() { return this.entiere > .35; }
  private get alerte() { return !this.clair || this.i.peur > .5 || this.i.silence || this.pret; }

  update(dt: number, i: Instant) {
    const { w, e, o } = this; this.i = i; const l = w.lantern, p = l.carried ? w.player.pos : l.pos, pres = l.lit && !(l.carried && w.player.veiled) && p.y > Y && Math.hypot(Math.max(348 - p.x, 0, p.x - 458), p.y - Y) < CLAIR.pres;
    this.lueur = ease(this.lueur, i.feu || pres ? 1 : 0, i.feu || pres ? 1 / CLAIR.leve : 1 / CLAIR.perd, dt); if (this.lueur >= 1) this.clair = true; else if (this.lueur <= 0) this.clair = false;
    this.entiere = i.portee >= .98 ? this.entiere + dt : 0;
    if (this.etape !== 'passe' && this.etape !== 'passes') this.foi = ease(this.foi, this.etape === 'voit' ? .45 : 0, 1, dt);
    this.chercher(dt);
    for (const p of [o, e]) {
      p.dread = i.peur; if (this.etape === 'assis') { p.allure = this.quete >= 0 ? this.hate : 1; act(p, i.silence ? 'assis_regarde' : this.quete > (p === o ? QUETE.retard : 0) ? 'cherche' : 'assis'); p.lookAt = i.silence ? { x: w.player.pos.x, z: 34 } : this.quete < 0 ? undefined : this.quete < QUETE.vide ? this.versEau(p) : this.quete < QUETE.lache ? { x: G.braziers.B2.x, z: 22 } : undefined; }
      p.eyes = ease(p.eyes, i.silence ? .7 : this.etape === 'voit' || this.etape === 'passe' ? 1 : this.etape !== 'assis' ? .4 : this.quete >= 0 ? .85 * this.portent() + .1 : 0, 1.6, dt);
    }
  }
  private versEau(p: Puppet) { return { x: C.x0 + 20, z: 18 + (C.x0 + 20 - p.x) * .3 }; }

  // ───── dans le noir ─────
  /** Ils ont senti l'ombre sur l'eau : la main part, et n'a personne à qui la tendre. */
  sentir(allure: number) {
    const { w } = this; this.quete = 0; this.hate = allure; for (const p of [this.o, this.e]) if (p.anim === 'cherche') act(p, 'assis');
    w.audio.sfx('step_cloth', { x: 403, y: Y, gain: .5, rate: .8 }); w.audio.sfx('dying_murmur', { x: 435, y: Y, gain: .75, rate: 1.08 }); w.audio.sfx('dying_murmur', { x: 385, y: Y, gain: .5, rate: .96, delay: .5 });
  }
  /** Jusqu'où leur main la soulève, 0..1 : l'ombre s'éclaire, puis retombe d'un coup avec elle. */
  portent() { const q = this.quete; return q < 0 ? 0 : q < QUETE.lache ? rampe(.5, QUETE.monte + .5, q) * (1 - .45 * rampe(QUETE.vide, QUETE.lache, q)) : .55 * (1 - rampe(QUETE.lache, QUETE.lache + .35, q)); }
  private chercher(dt: number) {
    const { w } = this, seul = this.seuls;
    if (!seul) { if (this.quete >= 0 && this.quete < QUETE.lache) this.quete = this.etape === 'assis' ? QUETE.lache : -1; if (this.quete < 0) this.attente = Math.max(this.attente, .9); }
    else if (this.quete < 0 && !this.i.silence && !w.inEcho && (this.attente -= dt) <= 0) { const neuf = !w.flags['lavoir_seul'] && Math.hypot(w.player.vel.x, w.player.vel.y) < 12 && !w.held; this.sentir(1); if (neuf && this.lieu.ensemble(QUETE.lache + 1.4)) w.flags['lavoir_seul'] = 1; }
    if (this.quete < 0) return; const avant = this.quete; this.quete += dt * this.hate;
    // ils regardent le feu qui n'est pas allumé : il lui reste de quoi rougir
    if (avant < QUETE.vide + .35 && this.quete >= QUETE.vide + .35 && seul) { const b = G.braziers.B2; w.burst('ember', { ...b, z: 26 }, 7); w.audio.sfx('brazier_out', { ...b, gain: .22, rate: 1.7 }); }
    if (avant < QUETE.lache && this.quete >= QUETE.lache && seul) { w.audio.sfx('dying_relief', { x: 435, y: Y, gain: .6, rate: .78 }); w.audio.sfx('belief_break', { x: 526, y: 298, gain: .3, rate: .8 }); for (let x = C.x0 + 8; x < C.x1; x += 12) { w.ripple({ x, y: 298 }, .6); w.burst('ash', { x, y: 298, z: 2 }, 2); } }
    if (this.quete > QUETE.fin) { this.quete = -1; this.lassitude = Math.min(4, this.lassitude + 1); this.attente = QUETE.repos + QUETE.lasse * this.lassitude; }
  }

  // ───── debout ─────
  /** `s` secondes, ou jusqu'à ce que quelque chose arrive. */
  private *tant(s: number): Script { for (let t = 0; t < s && !this.alerte; t += STEP) yield 0; }
  private *vivre(): Script {
    const { w, e, o } = this;
    for (;;) {
      this.etape = 'assis'; yield () => this.clair && this.i.peur < .15 && !this.i.silence && !w.inEcho;
      this.etape = 'debout'; this.quete = -1; for (const p of [e, o]) { p.lookAt = undefined; p.allure = 1; p.facing = 1; }
      act(e, 'se_leve'); w.audio.sfx('step_cloth', { x: e.x, y: Y, gain: .5, rate: .8 }); w.audio.sfx('dying_murmur', { x: e.x, y: Y, gain: .4, rate: 1.05 }); yield .55; act(o, 'se_leve'); w.audio.sfx('step_cloth', { x: o.x, y: Y, gain: .4, rate: .72 }); yield 2.7;
      for (let tours = 0; this.clair && this.i.peur < .5;) {
        if (this.pret) { if (yield* this.traverser()) return; break; }
        this.etape = 'debout'; for (const p of [e, o]) { p.facing = 1; if (this.i.silence) { act(p, 'tourne_tete'); p.lookAt = { x: w.player.pos.x, z: 34 }; } else if (p.anim !== 'tend_main' && p.anim !== 'se_detend') { act(p, 'respire', p === o ? 3 : 0); p.lookAt = undefined; } } if (this.i.silence) { yield 0; continue; }
        for (let t = 0, tient = 0; (t < (tours ? 3.4 : .9) || tient > 0) && !this.alerte; t += STEP) { tient = this.lieu.offrir(o, STEP) ? .4 : tient - STEP; if (tient <= 0) act(o, 'respire'); yield 0; } o.lookAt = undefined;
        if (!this.alerte) yield* this.versLeBord(); if (!this.alerte) yield* this.auBord(tours++); if (!this.alerte) yield* this.revenir();
      }
      if (this.i.peur >= .5) { for (const p of [e, o]) { act(p, 'terreur'); p.lookAt = undefined; } yield () => this.i.peur < .15; }
      for (const p of [e, o]) { p.lookAt = undefined; act(p, 'se_rassoit'); } w.audio.sfx('step_cloth', { x: 410, y: Y, gain: .45, rate: .7 }); yield 2.2;
    }
  }
  /** Le second rattrape l'épaule du premier, et ne la lâche plus. */
  private *versLeBord(): Script {
    const { w, e, o } = this, v = vitesse('marche') * E * STEP; e.facing = o.facing = 1; let pas = .3;
    while (!this.alerte && (e.x < PLACE.bord || o.x < PLACE.bord - ECART)) {
      if (e.x < PLACE.bord) { act(e, 'marche'); e.x = Math.min(PLACE.bord, e.x + v); } else act(e, 'respire');
      const tenu = e.x - o.x <= ECART + .6, but = e.x - ECART; o.allure = tenu ? 1 : 1.5; o.x = Math.min(but, o.x + v * o.allure); act(o, tenu ? (e.x < PLACE.bord ? 'marche_suit' : 'suit') : 'marche');
      if ((pas += STEP) > .65) { pas = 0; w.audio.sfx('step_cloth', { x: e.x, y: Y, gain: .16, rate: .9 }); } yield 0;
    }
    o.allure = 1; if (!this.alerte) { act(e, 'respire'); act(o, 'suit'); }
  }
  /** Le pied dans l'eau noire, la main vers l'autre rive ; et il n'y a rien à faire. La première fois, l'image prend le drap et l'eau ensemble. */
  private *auBord(tours: number): Script {
    const { w, e, o } = this; this.etape = 'bord'; if (!tours && !w.flags['lavoir_vers_eau'] && this.lieu.ensemble(7)) w.flags['lavoir_vers_eau'] = 1;
    act(e, 'tate'); yield* this.tant(1.5); if (this.alerte) return;
    const la = { x: C.x0 + 5, y: 300 }; w.audio.sfx('step_water', { ...la, gain: .55, rate: .9 }); w.ripple(la, 1.3); w.burst('splash', { ...la, z: 1 }, 4); yield* this.tant(1.7); if (this.alerte) return;
    act(e, 'se_tend'); e.lookAt = this.versEau(e); w.audio.sfx('dying_murmur', { x: e.x, y: Y, gain: .5, rate: 1.12 }); yield* this.tant(2.6); if (this.alerte) return;
    e.lookAt = undefined; act(e, 'renonce'); w.audio.sfx('dying_relief', { x: e.x, y: Y, gain: .4, rate: .78 }); yield* this.tant(.8); if (this.alerte) return; act(o, 'se_detend', .6); yield* this.tant(1.8);
  }
  private *revenir(): Script {
    const { e, o } = this, v = vitesse('marche') * E * STEP; this.etape = 'debout'; o.facing = -1; act(o, 'marche'); yield* this.tant(.45); e.facing = -1; act(e, 'marche');
    while (!this.alerte && (e.x > PLACE.e || o.x > PLACE.o)) { for (const [p, x] of [[e, PLACE.e], [o, PLACE.o]] as const) if (p.x > x) p.x = Math.max(x, p.x - v); else act(p, 'respire'); yield 0; }
  }

  // ───── le pont ─────
  /** Une ombre d'une rive à l'autre. Rend faux si elle a manqué sous eux : ils sont de nouveau dans le drap. */
  private *traverser(): Generator<number | (() => boolean), boolean, void> {
    const { w, e, o } = this; this.etape = 'voit'; e.facing = o.facing = 1; e.lookAt = this.versEau(e); o.lookAt = this.versEau(o); act(e, 'se_tend'); act(o, 'tourne_tete');
    w.audio.sfx('step_cloth', { x: 435, y: Y, gain: .5, rate: .75 }); w.audio.sfx('dying_murmur', { x: 435, y: Y, gain: .65, rate: 1.18 }); if (!w.flags['lavoir_ensemble'] && this.lieu.ensemble(5)) w.flags['lavoir_ensemble'] = 1;
    for (let t = 0; t < 1.2; t += STEP) { if (!this.pret || !this.clair) { e.lookAt = o.lookAt = undefined; return false; } yield 0; }
    this.etape = 'passe'; e.lookAt = o.lookAt = undefined; let arrives = 0; const fini = () => { arrives++; }, stop = [w.run(this.passer(e, 'passe_e', 0, 0, fini)), w.run(this.passer(o, 'passe_o', 1, .5, fini))]; let manque = 0;
    while (arrives < 2) {
      yield 0; const q = w.puppets.get('passe_e'); if (q && q.x > C.x0 - 12) this.foi = Math.min(1, this.foi + 2.2 * STEP); manque = this.i.portee < .9 && !w.flags['lavoir_roue'] /* le vrai pont monte : ils finissent */ ? manque + STEP : 0; if (manque < .3) continue;
      // l'ombre n'est plus là : ceux qui étaient dessus s'enfoncent, tous reviennent au drap
      stop.forEach(s => { s(); }); this.foi = 0; let eau = false; const l = ['passe_e', 'passe_o'].map(id => w.puppets.get(id)).filter((q): q is Puppet => !!q), de = l.map(q => q.alpha);
      for (const q of l) if (q.x > C.x0 - 2 && q.x < C.x1 + 2) { eau = true; act(q, 'terreur'); const la = { x: q.x, y: q.floor!.y }; w.audio.sfx('splash', { ...la, gain: .5, rate: .9 }); w.ripple(la, 2); w.burst('splash', { ...la, z: 1 }, 9); }
      if (eau) w.audio.sfx('dying_terror', { x: 526, y: 300, gain: .5 }); for (let t = 0; t < .7; t += STEP) { l.forEach((q, n) => { q.alpha = de[n]! * (1 - t / .7); }); yield 0; } for (const id of ['passe_e', 'passe_o']) w.removePuppet(id);
      yield 1.4; for (const [p, x] of [[e, PLACE.e], [o, PLACE.o]] as const) { p.x = x; p.facing = 1; p.anim = 'assis'; p.animTime = 0; } this.etape = 'assis'; for (let t = 0; t < .9; t += STEP) { e.alpha = o.alpha = Math.min(1, t / .9); yield 0; } e.alpha = o.alpha = 1; return false;
    }
    this.etape = 'passes'; this.foi = 1; w.flags['lavoir_passes'] = 1; w.run(this.attendre()); return true;
  }
  /** Il sort du drap par son bord, et continue par terre. */
  private *passer(p: Puppet, id: string, n: 0 | 1, retard: number, fini: () => void): Script {
    const { w } = this, v = vitesse('marche') * SOL.presse; p.facing = 1; yield retard;
    act(p, 'marche'); p.allure = SOL.presse; while (p.x < 474) { p.x += v * E * STEP; yield 0; } p.alpha = 0; p.allure = 1;
    const rive = n ? RIVE.o : RIVE.e, route = [...ROUTE, rive], a = route[0]!, q = w.puppet(id, { kind: 'alite', forme: p.forme, x: a.x, screenId: '', scale: SOL.taille, facing: 1, anim: 'marche', animTime: n * .5, allure: SOL.presse, alpha: 0, eyes: 1, floor: { y: a.y, dx: SOL.dx, dy: -47 * SOL.taille } }); let pas = 0, age = 0;
    for (let k = 1; k < route.length; k++) {
      const de = route[k - 1]!, au = route[k]!, l = Math.hypot(au.x - de.x, au.y - de.y);
      for (let s = 0; s < l;) {
        s = Math.min(l, s + v * SOL.taille * STEP); q.x = de.x + (au.x - de.x) * s / l; q.floor!.y = de.y + (au.y - de.y) * s / l; age += STEP; q.alpha = Math.min(1, age / .45); q.lisere = Math.min(1, Math.max(0, (q.x - C.x0 + 14) / 14));
        if ((pas += STEP) > .37) { pas = 0; const la = { x: q.x + 3, y: q.floor!.y }; if (q.x > C.x0 && q.x < C.x1) { w.audio.sfx('step_shadow', { ...la, gain: .4, rate: .9 }); w.ripple({ x: la.x, y: la.y + 6 }, .6); } else w.audio.sfx('step_cloth', { ...la, gain: .2, rate: .9 }); } yield 0;
      }
    }
    q.allure = 1; act(q, 'respire'); q.lookAt = undefined; if (n) { yield .3; } fini();
  }
  /** De l'autre côté, ils se retournent et nous attendent ; nous passés, ils s'en vont dans le noir. */
  private *attendre(): Script {
    const { w } = this, a = w.puppets.get('passe_e')!, b = w.puppets.get('passe_o')!, nous = () => { a.lookAt = b.lookAt = { x: w.player.pos.x, z: 34 }; };
    a.facing = b.facing = -1; yield .6; act(b, 'appelle'); act(a, 'tourne_tete'); w.audio.sfx('dying_murmur', { x: b.x, y: 300, gain: .55, rate: 1.15 });
    let t = 0; while (w.player.pos.x < C.x1 + 14 && !w.flags['lavoir_roue']) { nous(); if ((t += STEP) > 9) { t = 0; w.audio.sfx('dying_murmur', { x: b.x, y: 300, gain: .35, rate: 1.1 }); } yield 0; }
    act(b, 'respire'); for (let s = 0; s < 1.3; s += STEP) { nous(); yield 0; } a.lookAt = b.lookAt = undefined; w.audio.sfx('dying_relief', { x: a.x, y: 300, gain: .6 }); a.facing = b.facing = 1; yield .5;
    const v = vitesse('marche') * SOL.taille * 1.3; let s = 0; a.allure = b.allure = 1.3; act(a, 'marche');
    while (b.alpha > 0) {
      if ((s += STEP) > .35) act(b, 'marche_suit');
      for (const q of [a, b]) if (q === a || s > .35) { q.x += v * STEP; /* entre la roue et le bassin */ if (q.x > 598) q.floor!.y = Math.max(272, q.floor!.y - .5 * v * STEP); q.alpha = Math.min(q.alpha, Math.max(0, 1 - (q.x - 628) / 46)); }
      yield 0;
    }
    w.removePuppet('passe_e'); w.removePuppet('passe_o');
  }
}
