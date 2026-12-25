/**
 * LE CHIEN DU PUITS. C'est lui qui enseigne le jeu : tout ce qu'il croit se lit sur son corps, jamais ailleurs.
 *   garde   il veille sur l'enfant et chasse la lumière, immense
 *   eveil   il voit sa balle pour la première fois depuis mille ans
 *   suit    il ne quitte plus le disque : il devine, court, saute, attend
 *   cherche le disque a disparu ; il regarde, tourne, gémit
 *   rentre  il retourne se coucher, repos : il dort d'un oeil, mais ne chasse plus personne
 *   veille  on s'en va avec sa balle : il s'assoit sous nous et regarde
 */
import type { Puppet, Vec2 } from '../core/types';
import { PUPPET_ANIMS } from '../puppets/index';
import type { World } from './api';

/** Disque d'ombre vu au mur : centre et rayon, en coordonnées du mur. */
export interface Disque { x: number; z: number; r: number; /** la balle est là, posée ou tenue ; faux : on la promène du regard avant de la poser */ vrai: boolean }
export interface Regards {
  disque: Disque | null;
  /** échelle d'ombre : 1 et plus, elle est crédible */
  echelle: number;
  /** on part en emportant sa balle */
  depart: boolean;
  /** l'échelle est descendue et sa balle est dans notre sac : elle ne reviendra plus */
  perdue: boolean;
}
export type EtatChien = 'garde' | 'eveil' | 'suit' | 'cherche' | 'rentre' | 'repos' | 'veille' | 'hurle';

const MUR = { y: 196, x0: 160, x1: 602 }, ACC = 250;
const VITE = { marche: 25, trotte: 56, court: 122 } as const;
/** Il voit l'échelle s'il est assis à moins de cette distance de son pied. */
const VUE_ECHELLE = 84;
const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const doux = (t: number) => { const k = serre(t, 0, 1); return k * k * (3 - 2 * k); };
const vers = (a: number, b: number, pas: number) => (a < b ? Math.min(b, a + pas) : Math.max(b, a - pas));

export class Chien {
  readonly p: Puppet;
  etat: EtatChien; t = 0;
  /** 0..1 : jusqu'où il croit à l'échelle qu'il regarde */
  croit = 0;
  /** 0..1 : colère du gardien */
  colere = 0;
  private v = 0; private excite = 0;
  /** ce qu'il a compris du disque, un peu en retard sur l'image */
  private vu = { x: 0, z: 0, v: 0 }; private perdu = 0;
  private oreille = 0; private geste: { anim: string; reste: number } | null = null; private calme = 0; private pressent = 0;
  private graine = 7; private obeit = 0;

  constructor(private w: World, private o: { foyer: number; echelle: number; x: number; ami: boolean; onAmi: () => void; onChasse: () => void }) {
    this.etat = o.ami ? 'repos' : 'garde';
    this.p = w.puppet('chien', { kind: 'chien', x: o.x, screenId: 'mur', anim: 'couche', facing: 1, eyes: .35 });
  }
  /** Il a son disque sous les yeux et ne pense à rien d'autre. */
  get joue() { return this.etat === 'suit' && this.perdu === 0; }
  private hasard() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }
  private va(e: EtatChien) { if (this.etat === e) return; this.etat = e; this.t = 0; this.geste = null; this.calme = 0; }
  /** Sans effet si l'animation joue déjà. */
  private anim(nom: string) { if (this.p.anim === nom) return; this.p.anim = nom; this.p.animTime = 0; }
  private regarde(x: number, z: number) { this.p.lookAt = { x, z }; }
  private fin(nom: string) { return this.p.anim === nom && this.p.animTime >= PUPPET_ANIMS.chien[nom]!.duree; }

  /** Court, trotte ou marche jusqu'à x. Les pattes suivent la vitesse, elles ne glissent pas. */
  private aller(x: number, vmax: number, dt: number): boolean {
    const p = this.p, d = x - p.x, libre = Math.sqrt(2 * ACC * Math.max(0, Math.abs(d) - .6));
    this.v = vers(this.v, Math.sign(d) * Math.min(vmax, libre), ACC * 1.6 * dt); p.x += this.v * dt;
    const a = Math.abs(this.v); if (Math.abs(d) < 1.6 && a < 14) { this.v = 0; return true; }
    if (a > 5) p.facing = this.v > 0 ? 1 : -1;
    this.allure(a, dt); return false;
  }
  /** L'allure suit la vitesse, avec un peu d'inertie : il ne change pas de pas à chaque frémissement de la balle. */
  private allure(a: number, dt: number) {
    const n = this.p.anim, nom = a > (n === 'court' ? 66 : 90) ? 'court' : a > (n === 'court' || n === 'trotte' ? 26 : 36) ? 'trotte' : 'marche'; this.anim(nom);
    this.p.animTime += dt * (Math.max(.35, a / PUPPET_ANIMS.chien[nom]!.vitesse!) - 1);
  }
  /** Lancé, il ne s'arrête pas net : quelques foulées pour freiner. Vrai une fois immobile. */
  private freiner(dt: number): boolean {
    const p = this.p; this.v = vers(this.v, 0, ACC * 1.3 * dt); p.x = serre(p.x + this.v * dt, MUR.x0, MUR.x1); const a = Math.abs(this.v); if (a < 9) { this.v = 0; return true; } p.facing = this.v > 0 ? 1 : -1; this.allure(a, dt); return false;
  }

  update(dt: number, r: Regards) {
    const p = this.p; this.t += dt; p.lookAt = undefined;
    // pendant un souvenir, le présent s'efface devant ce qu'il a été
    p.alpha = vers(p.alpha, this.w.inEcho ? .16 : 1, dt * 1.6);
    const visible = r.disque; this.perdu = visible ? 0 : this.perdu + dt; if (visible) this.percevoir(visible, dt); else this.vu.v *= Math.exp(-4 * dt);
    if (this.etat !== 'garde') { this.colere = vers(this.colere, 0, dt * 1.5); p.scale = 1 + 1.15 * doux(this.colere); p.dread = vers(p.dread, 0, dt * .6); }
    if (this.etat !== 'suit') this.croit = vers(this.croit, 0, dt * 1.8);
    if ((this.oreille -= dt) > 0 && !visible && this.colere < .02 && (this.etat === 'garde' || this.etat === 'repos')) { this.anim('dresse_oreilles'); this.regarde(this.o.echelle, 20); this.p.facing = 1; this.yeux(1, dt); return; }
    if (this.obeit > 0) {
      const h = this.w.player.pos; this.obeit -= dt; this.yeux(1, dt); if (this.p.anim !== 'assis_ordre' && this.p.anim !== 'attend_assis' && !this.freiner(dt)) return;
      this.regarde(h.x, 16); p.facing = h.x > p.x ? 1 : -1; if (this.obeit > 2.3) this.anim('assis_ordre'); else this.anim('attend_assis'); if (this.obeit <= 0) this.t = Math.max(this.t, 1.2); return;
    }
    switch (this.etat) {
      case 'garde': if (visible?.vrai && this.colere < .5) { this.va('eveil'); this.w.audio.sfx('dog_whine', { x: p.x, y: MUR.y, gain: .7 }); } else this.garder(dt, visible); break;
      case 'eveil': this.eveil(dt); break;
      case 'suit': if (this.perdu > (this.croit > .5 ? .7 : .25)) this.va('cherche'); else this.suivre(dt, r.echelle); break;
      case 'hurle': this.anim('hurle'); this.yeux(.2, dt); break;
      default:
        if (visible) { if (this.t > 1.5) this.excite = Math.max(this.excite, .7); this.va('suit'); break; }
        if (r.depart && this.etat !== 'veille') this.va('veille');
        if (this.etat === 'veille') { if (r.depart) this.veiller(dt); else this.va('rentre'); } else if (this.etat === 'cherche') this.chercher(dt, r.perdue); else if (this.etat === 'rentre') this.rentrer(dt); else this.reposer(dt);
    }
  }
  private yeux(v: number, dt: number) { this.p.eyes += (v - this.p.eyes) * Math.min(1, dt * 4); }
  private percevoir(d: Disque, dt: number) {
    const u = this.vu; if (this.perdu > .4 || (this.etat !== 'suit' && this.etat !== 'eveil')) { u.x = d.x; u.v = 0; }
    const k = 1 - Math.exp(-9 * dt), x = u.x; u.x += (d.x - u.x) * k; u.z = d.z; u.v += ((u.x - x) / dt - u.v) * (1 - Math.exp(-6 * dt));
    this.excite = serre(this.excite + Math.abs(u.v) * dt * .02 - dt * .1, 0, 1);
  }

  // ───── le gardien ─────
  private garder(dt: number, d0: Disque | null) {
    const w = this.w, p = this.p, h = w.player.pos, l = w.lantern, dx = h.x - p.x, d = Math.hypot(dx, h.y - MUR.y - 8);
    // c'est le porteur de flamme qu'il chasse. Mains vides ou lumière voilée, on n'est presque rien : il ne lui reste que le flair
    const lueur = l.lit && l.carried && !w.player.veiled, seuil = lueur ? 98 : 46, pres = !w.inEcho && !w.player.frozen && d < seuil;
    // à la lisière il prévient, longuement ; plus près, il n'attend pas
    this.colere = vers(this.colere, pres ? 1 : 0, dt * (pres ? .38 + Math.max(0, .9 - d / seuil) * 3.4 : .5));
    if (Math.abs(dx) > 10 && this.colere > .02) p.facing = dx > 0 ? 1 : -1;
    p.scale = 1 + 1.15 * doux(this.colere); p.dread = .5 * doux(this.colere);
    if (this.colere > .02) {
      this.anim('grogne'); this.regarde(h.x, 14); this.yeux(1, dt);
      if (pres && (this.colere >= 1 || (this.colere > .55 && d < seuil * .7))) this.chasser(dx, h.y - MUR.y);
    } else if (d0) { this.anim('dresse_oreilles'); this.regarde(d0.x, d0.z); this.yeux(1, dt); } else if (d < seuil + 60 && lueur) { this.anim('dresse_oreilles'); this.regarde(h.x, 12); this.yeux(.8, dt); }
    else { this.anim('couche'); this.yeux(.35, dt); }
  }
  private chasser(dx: number, dy: number) {
    const w = this.w, h = w.player, n = Math.hypot(dx, dy) || 1, y = Math.max(.55, dy / n), x = Math.sign(dx) * Math.sqrt(1 - Math.min(1, y * y));
    this.p.animTime = 3; this.colere = 1; w.camera.shake(6, .45); w.input.rumble(.8, .6, 260); w.post.flash = Math.max(w.post.flash, .14);
    w.burst('dust', { x: h.pos.x, y: h.pos.y, z: 2 }, 10); h.frozen = true; h.vel = { x: x * 330, y: y * 330 };
    this.o.onChasse(); w.audio.sfx('cape', { ...h.pos, gain: 1.4 }); w.audio.sfx('land', { ...h.pos, gain: 1.1, delay: .12 });
    w.run((function* () { h.anim = 'rise'; h.animSpeed = 0; yield .5; h.animSpeed = 1; yield .75; h.anim = null; h.frozen = false; })());
  }

  // ───── la balle ─────
  private eveil(dt: number) {
    const p = this.p; this.yeux(1, dt); this.regarde(this.vu.x, this.vu.z);
    if (this.t < 1.7) { this.anim('dresse_oreilles'); return; }
    if (this.p.anim !== 'leve') { this.anim('leve'); return; }
    if (Math.abs(this.vu.x - p.x) > 12 && this.t > 2.6) p.facing = this.vu.x > p.x ? 1 : -1;
    if (this.fin('leve')) { this.excite = 1; this.va('suit'); this.w.audio.sfx('dog_bark', { x: p.x, y: MUR.y, gain: .7, rate: 1.15 }); this.o.onAmi(); }
  }
  private suivre(dt: number, echelle: number) {
    const p = this.p, u = this.vu, cote = p.x < u.x ? -1 : 1; this.yeux(.8, dt);
    const but = serre(u.x + serre(u.v * .34, -40, 40) + cote * (13 + Math.min(12, u.z * .5)), MUR.x0, MUR.x1), loin = Math.abs(but - p.x), bouge = Math.abs(u.v) > 14;
    this.regarde(u.x, u.z);
    // il croyait l'avoir perdu, ou le disque surgit au loin : un temps d'arrêt avant de s'élancer
    if (this.t < .45 && loin > 60) { if (this.freiner(dt)) { p.facing = u.x > p.x ? 1 : -1; this.anim('debout'); } return; }
    if (this.geste) {
      this.geste.reste -= dt; if (this.geste.anim === 'saute_vers' && this.p.animTime > .5 && this.p.animTime < 1.2) p.x += serre((u.x - p.x) * 1.6, -34, 34) * dt;
      if (this.geste.reste > 0 && (this.geste.anim === 'saute_vers' || loin < 26)) return; this.geste = null;
    }
    if (loin > (this.v ? 1.6 : 9) || bouge) { this.calme = 0; if (loin > 3 && !this.aller(but, loin > 74 ? VITE.court : loin > 20 ? VITE.trotte : VITE.marche, dt)) { this.croit = vers(this.croit, 0, dt * 2.4); return; } }
    this.v = 0; this.calme += dt; if (Math.abs(u.x - p.x) > 4) p.facing = u.x > p.x ? 1 : -1;
    const temoin = Math.abs(p.x - this.o.echelle) < VUE_ECHELLE;
    if (temoin && this.calme > .5 && echelle >= 1) { this.croire(dt); return; }
    this.croit = vers(this.croit, 0, dt * 2.4);
    // presque : il hésite, un coup d'oeil, puis revient à sa balle
    if (temoin && echelle > .3 && this.calme > .8) { this.pressent = (this.pressent + dt) % 3.4; if (this.pressent < .9 + echelle) { this.anim('attend_assis'); this.regarde(this.o.echelle, 34); return; } }
    if (this.calme > .35 && this.excite > .5 && !(temoin && echelle >= 1)) { this.excite -= .42; this.agir(u.z > 13 || this.hasard() < .55 ? 'saute_vers' : 'joue'); return; }
    if (this.calme > 5 + 5 * this.hasard()) { this.calme = .4; this.agir('joue'); return; }
    this.anim(this.calme < .4 ? 'debout' : 'attend_assis');
  }
  private agir(anim: string) { this.anim(anim); this.p.animTime = 0; this.geste = { anim, reste: PUPPET_ANIMS.chien[anim]!.duree }; }
  /** Il connaît cette échelle. Il l'a vue descendre. */
  private croire(dt: number) {
    const w = this.w, h = w.player, monte = h.z > 4 && Math.abs(h.pos.x - this.o.echelle) < 16;
    if (this.croit === 0) w.audio.sfx('dog_whine', { x: this.p.x, y: MUR.y, gain: .45, rate: 1.2 });
    this.croit = vers(this.croit, 1, dt / 1.5); this.anim(this.croit < .3 ? 'attend_assis' : 'regarde_haut'); this.regarde(this.o.echelle, monte ? h.z + 22 : 52); this.yeux(1, dt);
    if (Math.abs(this.o.echelle - this.p.x) > 4) this.p.facing = this.o.echelle > this.p.x ? 1 : -1;
  }

  // ───── sans elle ─────
  private chercher(dt: number, perdue: boolean) {
    const p = this.p, w = this.w, h = w.player, tient = h.bag.includes('balle') && Math.abs(h.pos.x - p.x) < 150; this.yeux(.6, dt);
    if (this.t < 1.1) { if (!this.freiner(dt)) return; if (p.anim !== 'dresse_oreilles') this.anim('debout'); this.regarde(this.vu.x, this.vu.z); return; }
    // cette fois il a compris avant nous : une plainte, tout de suite, puis il reste assis là
    if (tient && perdue) { p.facing = h.pos.x > p.x ? 1 : -1; if (this.t > 6) this.anim('attend_assis'); else if (p.anim !== 'gemit') { this.anim('gemit'); p.animTime = 1.9; } this.regarde(h.pos.x, 16); return; }
    // il sait très bien qui l'a prise
    if (tient && this.t < 5) { p.facing = h.pos.x > p.x ? 1 : -1; this.anim('attend_assis'); this.regarde(h.pos.x, 16); return; }
    const t = this.t - (tient ? 5 : 1.1);
    if (t < 1.4 && Math.abs(this.vu.x - p.x) > 6) { this.aller(serre(this.vu.x, MUR.x0, MUR.x1), VITE.trotte, dt); return; }
    if (t < 5.6) { this.v = 0; this.anim('tourne_en_rond'); } else if (t < 9.6) this.anim('gemit'); else this.va('rentre');
  }
  private rentrer(dt: number) { this.yeux(.4, dt); if (this.aller(this.o.foyer, VITE.marche, dt)) { this.p.facing = 1; if (this.p.anim !== 'tourne_en_rond') { this.t = 0; this.anim('tourne_en_rond'); } if (this.t > 2.2) this.va('repos'); } }
  private reposer(dt: number) {
    const h = this.w.player.pos, pres = Math.hypot(h.x - this.p.x, h.y - MUR.y) < 90; this.anim('couche'); this.yeux(pres ? .6 : .3, dt); if (pres) this.regarde(h.x, 10);
  }
  private veiller(dt: number) {
    const h = this.w.player, pied = this.o.echelle - 27; this.yeux(.7, dt);
    if (Math.abs(this.p.x - pied) > 3 && !this.aller(pied, VITE.trotte, dt)) { this.t = 0; return; }
    this.v = 0; this.p.facing = 1; this.anim(this.t % 11 < 6 ? 'gemit' : 'attend_assis'); this.regarde(h.pos.x, h.z + 16);
  }
  /** On touche au manteau : il lève la tête, il se lève presque. */
  tressaillir() { if (this.etat === 'repos') { this.p.anim = 'dresse_oreilles'; this.p.animTime = 0; this.w.audio.sfx('dog_whine', { x: this.p.x, y: MUR.y, gain: .5 }); this.va('cherche'); } }
  hurler() { this.va('hurle'); }
  /** Deux fois, la lanterne : quelqu'un, il y a longtemps, lui demandait ça. Le gardien l'entend aussi, mais il garde. */
  ordre() {
    if (this.etat === 'garde') { if (this.colere < .02) this.oreille = 1.6; return; }
    if (this.etat === 'eveil' || this.etat === 'hurle' || this.croit > 0 || this.obeit > 0) return; this.obeit = 6.5; this.geste = null;
  }
  /** Un bruit au pied de l'échelle : il lève la tête un instant, puis la repose. */
  entendre() { this.oreille = 2.4; }

  /** Sons calés sur ses gestes. */
  bruit(ev: string) {
    const at: Vec2 = { x: this.p.x, y: MUR.y }, s = this.w.audio, k = this.p.alpha;
    if (ev === 'grogne') s.sfx('dog_growl', { ...at, gain: .9 }); else if (ev === 'claque') s.sfx('dog_bark', { ...at, gain: 1, rate: .72 });
    else if (ev === 'aboie') s.sfx('dog_happy', { ...at, gain: .55 * k }); else if (ev === 'gemit') s.sfx('dog_whine', { ...at, gain: .7 * k });
    else if (ev === 'hurle') s.sfx('dog_whine', { ...at, gain: 1, rate: .55 }); else if (ev === 'croc') s.sfx('dog_happy', { ...at, gain: .35 * k, rate: 1.2 }); else if (ev === 'pose') s.sfx('step_dirt', { ...at, gain: .35 * k });
  }
}
