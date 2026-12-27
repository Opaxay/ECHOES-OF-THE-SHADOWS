/**
 * LA PORTE, VUE DE DEHORS (docs/SPOILERS_HISTOIRE.md §6, épisode 7). Frapper, puis rester.
 * Ce n'est pas une énigme : rien n'est à trouver, rien n'est puni. Bouger ne fait que remettre à plus tard.
 */
import type { DrawSprite, Puppet } from '../core/types';
import { CONTACT } from '../puppets/contacts';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import type { Script } from './api';
import type { Lieu } from './foyer';
import { FILS, jour } from './foyer.dessins';
import { PLAN as P } from './foyer.room';
import { pendant } from './seuil.echos';

const N = P.nord, C = P.porte, borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Où il se tient, un peu à gauche du joint, pour que son ombre se lise à côté de lui ; où il pose la lampe, derrière. */
const PLACE = { x: C - 30, y: N + 17 }, LAMPE = { x: C - 12, y: N + 42 };
/** Une ombre d'homme : le passeur à sa vraie taille. */
export const HOMME = 1.5;
/** Secondes sans bouger avant chaque poussée ; la dernière attente est celle où rien ne vient. */
const CALME = [3.2, 3.9, 4.6, 5.4], POUSSEE = 2.3, FORCE = [1, .78, .55, .4];
/** Lui et elle, chacun un peu en deçà du bois : entre les deux, le jour de la porte. */
const ECART = 5;
export class Porte {
  etat: 'close' | 'frappe' | 'tient' | 'cede' | 'ouverte' = 'close';
  private nous: Puppet | null = null; private elle: Puppet | null = null; private vague = 0; private calme = 0; private elan = 0; /** l'instant où sa dernière poussée est retombée : juste après, elle est encore arc-boutée */ private lache = -9; private presence = 0; private la = true; private veut = false; private depuis = 0; private tu = false; private loin = 0; private jour = 0; private v = 0; private route = false; private battant = 0; private lueur = 0; private fil: DrawSprite = { frame: jour(0), x: C, y: N, z: 0, alpha: 0, mur: true };
  constructor(private readonly l: Lieu) {}
  private get w() { return this.l.w; }
  /** Elle nous a suivis, elle nous a dépassés : elle rentre la première, une main devant elle pour le battant, et elle referme. */
  *devancer(): Script {
    const w = this.w, m = w.puppet('devant', { kind: 'mere', x: P.fenetre.x0 - 8, screenId: 'facade', anim: 'marche', facing: 1, alpha: 0, eyes: .5, coule: true }), v = PUPPET_ANIMS.mere.marche!.vitesse!; m.allure = 1.9; yield .5; w.run(pendant(.7, k => { m.alpha = k; }));
    const va = function* (x: number, f?: (k: number) => void): Script { const a = m.x; while (m.x < x) { m.x += v * m.allure! / 60; f?.(borne((m.x - a) / (x - a))); yield 0; } };
    yield* va(C - 52); setAnim(m, 'marche_pousse', { fondu: .35, depuis: m.animTime % PUPPET_ANIMS.mere.marche!.duree }); m.allure = 1.5; yield* va(C - 34); this.l.son('door_open', { x: C, y: N }, .7, 1.1); w.run(this.tourner(1, .8));
    // passé le montant, elle n'est plus sur le mur : elle est dans la pièce, et le plancher la monte dans l'image
    yield* va(C - 14); m.coule = false; m.cadre = { x0: C - 23, x1: C + 23, z0: 0, z1: 70 }; yield* va(C + 12, k => { m.z = 9 * k; m.alpha = 1 - borne(k * 1.5); }); w.removePuppet('devant'); yield .45;
    yield* this.tourner(0, .55, k => k * k); this.l.son('beam', { x: C, y: N }, .8, .9); w.burst('dust', { x: C, y: N + 2, z: 70 }, 5); w.camera.shake(.6, .12); yield .3; this.l.son('chain', { x: C, y: N }, .4, 1.2);
  }
  /** Le battant va jusqu'à `vers` en `s` secondes. */
  private *tourner(vers: number, s: number, f = (k: number) => k * k * (3 - 2 * k)): Script { const de = this.battant; yield* pendant(s, k => { this.battant = de + (vers - de) * f(k); }); }
  /** Le monde baisse tant qu'on est devant elle ; qu'on s'éloigne, il revient. */
  private taire(oui = true) {
    if (oui === this.tu) return; this.tu = oui; const a = this.w.audio; if (oui) a.hush?.({ depth: .9, fade: 2, keep: ['corps', 'heart', 'knock', 'knock_loud', 'door_push', 'mother_breath', 'mother_sob', 'touch', 'chain', 'door_open', 'lantern_put', 'lantern_take', 'step_stone'] }); else a.hush?.(null, 3);
  }
  /** Il s'installe : la lampe dans son dos, et devant lui, sur le bois, quelqu'un de sa taille. */
  private *placer(): Script {
    const w = this.w, l = w.lantern, p = w.player; if (l.carried) { yield* this.l.aller(LAMPE.x - 9, LAMPE.y - 1); p.facing = 'e'; yield* this.l.poser(LAMPE); yield .35; }
    yield* this.l.aller(PLACE.x, PLACE.y); p.facing = 'n';
  }
  /** Où la lampe, par terre, jette son ombre sur la façade. */
  private projete() { const p = this.w.player.pos, q = this.w.lantern.pos; return p.x - (q.x - p.x) * (p.y - N) / Math.max(8, q.y + 6 - p.y); }
  /** Il vient jusqu'au bois. */
  private *approcher(n: Puppet): Script {
    const x = C - CONTACT.porteHomme - ECART, v = PUPPET_ANIMS.passeur.marche!.vitesse! * HOMME; if (n.x > x - 2) return; setAnim(n, 'marche'); while (n.x < x) { n.x = Math.min(x, n.x + v / 60); yield 0; } setAnim(n, 'debout', { fondu: .35 });
  }
  private ombre() {
    const w = this.w; this.nous ??= w.puppet('nous', { kind: 'passeur', x: this.projete(), screenId: 'facade', anim: 'debout', facing: 1, scale: HOMME, alpha: 0, eyes: 0 }); this.nous.mue = borne(w.grace * 1.3, -1, 1); this.la = true;
  }
  /** L'ombre frappe à .29 et .65 s ; son poing à lui met .13 s à toucher le bois : les deux tombent ensemble. */
  private *deux(): Script {
    const p = this.w.player, coup = () => { p.anim = 'knock'; }; p.anim = null; yield 0; setAnim(this.nous!, 'frappe_deux', { relance: true });
    yield .16; coup(); yield .34; p.anim = null; yield 0; coup(); yield .48; p.anim = null; yield .5;
  }
  /** Deux, et deux. Le second geste est au joueur ; s'il ne vient pas, la main se lève quand même : elle sait. */
  *frapper(): Script {
    const w = this.w, p = w.player; this.etat = 'frappe'; this.l.occupe = p.frozen = true; this.veut = false; this.depuis = Infinity;
    this.taire();
    w.camera.focus = { x: C - 26, y: N - 34 }; yield* this.placer(); this.ombre(); yield .5; yield* this.approcher(this.nous!); yield .35; this.depuis = this.l.t; yield* this.deux(); let a = 0; yield () => (a += 1 / 60) > 5 || (this.veut && a > .45); this.depuis = Infinity; yield* this.deux(); setAnim(this.nous!, 'front_porte', { fondu: .9 }); yield 2.1;
    this.elle = w.puppet('elle', { kind: 'mere', x: C + CONTACT.porteMere + ECART, screenId: 'facade', anim: 'tient_porte', facing: -1, alpha: 0, eyes: 0 }); this.pousser(0); yield 1.3; this.etat = 'tient'; this.vague = 1; this.calme = 0; this.l.occupe = p.frozen = false;
  }
  /** Tout son poids, de l'autre côté. Il glisse d'un rien. */
  private pousser(i: number) {
    const w = this.w, e = this.elle!, force = FORCE[Math.min(i, FORCE.length - 1)]!, p = w.player; this.elan = POUSSEE; e.allure = .7 + .3 * force; setAnim(e, this.l.t - this.lache < .5 ? 'pousse_encore' : 'pousse_fort', { relance: true, fondu: .25 });
    w.audio.sfx('door_push', { x: C, y: N, gain: force, takes: [Math.min(3, i + 1)] }); this.l.son('mother_breath', { x: C + 14, y: N }, .35 + .3 * force, 1.1); w.burst('dust', { x: C, y: N + 2, z: 71 }, Math.round(7 * force)); w.camera.shake(1.1 * force, .22);
    if ((w.flags.seuil ?? 0) < 0 && i === 2) w.audio.sfx('mother_sob', { x: C + 14, y: N, gain: .5, delay: .9 });
    if (!this.la) return; if (i === 0) w.input.rumble(.3 * force, .3 * force, 180); w.run((function* (n: Puppet): Script { yield .1; setAnim(n, 'repousse', { relance: true }); })(this.nous!)); const y = p.pos.y; w.run(pendant(.35, k => { if (p.pos.y < N + 26) p.pos.y = Math.max(p.pos.y, y + 2.4 * force * k); }));
  }
  /**
   * La porte n'est plus là pour la porter : son ombre passe sur le mur, à côté, tant que la lampe est par terre. Elle le suit de ses propres pas :
   * elle se met en route un peu après lui, freine avant sa place, et se retourne comme on se retourne. Hors de vue, elle est déjà rendue.
   */
  private suivre(n: Puppet, dt: number) {
    const w = this.w, p = w.player.pos, q = w.lantern.pos, x = this.projete(), but = borne(x, P.angle + 20, C - 37);
    this.la = !w.lantern.carried && q.y - p.y > 2 && p.y > N + 6 && Math.abs(x - but) < 30; if (n.anim === 'recule') return;
    if (n.alpha < .04) { n.x = but; this.v = 0; this.route = false; setAnim(n, 'debout'); return; }
    const e = but - n.x, loin = Math.abs(e), m = PUPPET_ANIMS.passeur.marche_vive!.vitesse! * HOMME; if (loin > 13) this.route = true;
    const veut = this.route ? Math.sign(e) * Math.min(m * 1.24, Math.sqrt(2 * 150 * loin)) : 0, a = (veut * this.v >= 0 && Math.abs(veut) > Math.abs(this.v) ? 130 : 220) * dt;
    this.v += borne(veut - this.v, -a, a); n.x += this.v * dt; const vite = Math.abs(this.v);
    if (this.route && loin < 4 && vite < 26) { this.route = false; this.v = 0; }
    if (this.route && vite > 1) { n.facing = this.v > 0 ? 1 : -1; setAnim(n, 'marche_vive'); n.allure = Math.max(.45, vite / m); } else if (!this.route && n.anim === 'marche_vive') { n.allure = 1; setAnim(n, 'debout', { fondu: .35 }); }
  }
  /** Le jour entre les planches tant que la porte est close ; puis la pièce, derrière elle. */
  private eclairer(dt: number) {
    const e = this.elle, n = this.vagues, base = (this.vague - 1) / n, f = this.fil, k = !e || this.etat === 'ouverte' ? 0 : this.etat === 'cede' ? e.anim === 'desserre_ouvre' ? 1 : .8 : this.elan > 0 || this.etat !== 'tient' ? .06 : .16 + .6 * (base + borne(this.calme / CALME[Math.min(this.vague - 1, 3)]!) / n);
    if (this.battant === 0) this.jour += (k - this.jour) * Math.min(1, dt * (k < this.jour ? 9 : 3.5)); const i = Math.round(this.jour * FILS); f.frame = jour(i); f.alpha = i && this.battant === 0 ? 1 : 0;
    this.l.piece('ouverte', this.battant, { lueur: this.lueur, fil: i }); if (!this.w.extraSprites.includes(f)) this.w.extraSprites.push(f);
  }
  private get vagues() { return (this.w.flags.seuil ?? 0) < 0 ? 4 : 3; }
  update(dt: number) {
    this.eclairer(dt); const w = this.w, p = w.player, l = this.l; if (l.t > this.depuis + .1 && w.input.pressed('use')) this.veut = true;
    const n = this.nous, e = this.elle; if (n && this.etat === 'ouverte') this.suivre(n, dt); this.presence = borne(this.presence + (n && this.la ? dt : -dt) / .6);
    // l'une s'en va avant que l'autre ne soit là : jamais deux ombres du même homme
    if (n) n.alpha = borne(this.presence * 1.8 - .8); w.ownShadow = borne(1 - this.presence * 1.8);
    if (e && this.etat !== 'ouverte') e.alpha = borne(e.alpha + dt / .35); l.coeur = this.etat === 'close' ? 1 : this.etat === 'cede' ? 1.25 : 1 + .06 * this.vague;
    if (this.elan > 0 && (this.elan -= dt) <= 0 && this.etat !== 'cede' && e && n) { e.allure = 1; this.lache = l.t; setAnim(e, 'tient_porte', { fondu: .7 }); if (this.etat === 'tient') setAnim(n, 'front_porte'); }
    if (this.etat !== 'tient' || l.occupe) return;
    this.la = Math.abs(p.pos.x - C + 12) < 46 && p.pos.y < N + 38; this.loin = this.la ? 0 : this.loin + dt; this.taire(this.loin < 2.5); const m = w.input.move, bouge = Math.hypot(m.x, m.y) > .25 || Math.hypot(p.vel.x, p.vel.y) > 6;
    // pousser, c'est lui donner raison : elle pousse aussi, et on attend d'autant plus
    if (this.la && m.y < -.4 && this.elan <= 0) { this.calme = 0; this.pousser(this.vague); return; }
    if (this.elan > 0) return; this.calme = this.la && !bouge ? this.calme + dt : 0;
    if (this.calme < CALME[Math.min(this.vague - 1, 3)]!) return; this.calme = 0; if (this.vague < this.vagues) this.pousser(this.vague++); else w.run(this.ceder());
  }
  /** Le loquet a joué : il laisse la place au battant, face à elle. */
  private *reculer(n: Puppet): Script {
    const m = PUPPET_ANIMS.passeur.recule!.vitesse! * HOMME; setAnim(n, 'recule'); n.allure = 1; while (n.x > C - 37) { n.x += m / 60; yield 0; } setAnim(n, 'debout', { fondu: .4 });
  }
  /** Elle ne pousse plus. */
  private *ceder(): Script {
    const w = this.w, p = w.player, n = this.nous!, e = this.elle!, l = this.l; this.etat = 'cede'; l.occupe = p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; w.camera.focus = { x: C - 8, y: N - 42 };
    w.audio.hush?.({ depth: 1, fade: 2.5, keep: ['corps', 'heart', 'mother_breath', 'touch', 'chain', 'door_open', 'step_stone', 'lantern_take'] }); setAnim(n, 'front_porte'); setAnim(e, 'etreinte', { fondu: .8 }); yield () => e.animTime > 7.7; setAnim(n, 'tenu'); w.input.rumble(0, .16, 500); yield 7.6;
    // ce n'est qu'après qu'elle pense au loquet
    setAnim(e, 'desserre_ouvre'); yield 2.2; setAnim(n, 'debout', { fondu: .9 }); yield 1.25; w.run(this.reculer(n)); yield () => e.anim !== 'desserre_ouvre' || e.animTime > 4.65; this.ouvrir(); w.run(this.rentrer(e)); yield 3.4;
    w.camera.focus = null; w.audio.hush?.(null, 3); w.checkpoint('ouverte'); l.occupe = p.frozen = false;
  }
  /** Le bois n'est plus entre eux : ce qu'on voyait d'elle sur le mur s'efface, et le battant la découvre, noire, dans la clarté de la pièce. Elle le regarde. Puis elle s'en va par la droite, et la clarté avec elle. */
  private *rentrer(e: Puppet): Script {
    const w = this.w, bord = { x0: C + 23, x1: C + 23, z0: 0, z1: 70 }, m = w.puppet('rentre', { kind: 'mere', x: C - 4, z: 9, screenId: 'facade', anim: e.anim, animTime: e.animTime, facing: -1, eyes: 0, cadre: bord }); m.allure = e.allure;
    w.run(pendant(1.2, () => { bord.x0 = C - 23 + 46 * Math.cos(this.battant * Math.PI / 2); })); w.run(pendant(.4, k => { e.alpha = 1 - k; if (k === 1) { w.removePuppet('elle'); this.elle = null; } }));
    yield 2.1; m.facing = 1; yield .3; setAnim(m, 'marche'); m.allure = 1.4; const v = PUPPET_ANIMS.mere.marche!.vitesse! * 1.4; w.run(pendant(1.8, k => { this.lueur = 1 - k * k; })); while (m.x < C + 44) { m.x += v / 60; yield 0; } w.removePuppet('rentre');
  }
  ouvrir(muet = false) {
    this.etat = 'ouverte'; if (muet) { this.battant = 1; return; } this.lueur = 1; this.w.run(this.tourner(1, 1.15)); this.l.son('door_open', { x: C, y: N }, 1, .85); this.w.burst('dust', { x: C, y: N + 2, z: 70 }, 6);
  }
  evenement(id: string, ev: string) {
    if (id === 'nous' && ev === 'coup') { this.l.son('knock', { x: C - 2, y: N }, 1, .74 + .05 * Math.sin(this.l.t * 9)); this.w.camera.shake(.5, .08); } else if (id !== 'elle') return;
    else if (ev === 'front') this.l.son('mother_breath', { x: C + 14, y: N }, .4, .8); else if (ev === 'nuque') this.l.son('touch', { x: C, y: N }, .5, .8); else if (ev === 'loquet') this.l.son('chain', { x: C, y: N }, .5, 1.1);
  }
}
