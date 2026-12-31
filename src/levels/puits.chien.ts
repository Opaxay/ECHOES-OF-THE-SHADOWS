/**
 * LE CHIEN DU PUITS. C'est lui qui enseigne le jeu : tout ce qu'il croit se lit sur son corps, jamais ailleurs.
 *   garde   il veille sur l'enfant et chasse la lumière, immense
 *   eveil   il voit sa balle pour la première fois depuis mille ans
 *   suit    il ne quitte plus le disque : il devine, court, saute, attend
 *   cherche le disque a disparu ; il regarde, tourne, gémit
 *   rentre  il retourne se coucher, repos : il dort d'un oeil, mais ne chasse plus personne
 *   veille  on s'en va avec sa balle : il s'assoit sous nous et regarde ; seul : on est parti
 */
import type { Puppet, Vec2 } from '../core/types';
import { PUPPET_ANIMS, tournure } from '../puppets/index';
import { PISTE, PIVOT, TOUR } from '../puppets/chien';
import type { World } from './api';
import type { Adieu } from './puits.adieu';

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
export type EtatChien = 'garde' | 'eveil' | 'suit' | 'cherche' | 'rentre' | 'repos' | 'veille';

const MUR = { y: 196, x0: 160, x1: 602 }, ACC = 250;
const VITE = { marche: 25, trotte: 56, court: 122 } as const;
/** Il voit l'échelle s'il est assis à moins de cette distance de son pied. */
const VUE_ECHELLE = 84;
/** Sans sa balle, il n'approche pas plus près de l'échelle, px. */
const OSE = 160;
/** Comment chaque geste le tient : 0 couché, 1 assis, 2 sur ses pattes. D'une tenue à l'autre il y a toujours un geste, jamais un fondu. */
const TENUE: Record<string, number> = { couche: 0, dort: 0, dresse_oreilles: 0, se_couche: 0, s_allonge: 0, attend_assis: 1, regarde_haut: 1, assis_ordre: 1, assied: 1 };
const tenue = (a: string) => TENUE[a] ?? 2;
/** [de][vers] : le geste, et son allure */
const PASSE: [string, number][][] = [[['', 1], ['leve', 1.7], ['leve', 1.7]], [['s_allonge', 1], ['', 1], ['se_dresse', 1.5]], [['se_couche', 1.1], ['assied', 1.15], ['', 1]]];
/** Ce qui ne se coupe pas : une patte serait en l'air. */
const ENTIERS = new Set(['leve', 'se_dresse', 'assied', 's_allonge', 'se_couche', 'volte', 'bondit_arriere', 'apaise', 'se_hisse']);
/** Sa taille ne change que s'il bouge : retombé de son bond, il ne rapetisse qu'en revenant sur ses pas, de l'un à l'autre de ces instants du geste, s. */
const REVIENT = [1.06, 2.4] as const;
/** On est parti : il gronde encore ce temps-là, s, avant de se calmer. */
const GRONDE = .5;
/** Vitesse de ses yeux d'une chose à l'autre, px/s : de la balle entre ses pattes au haut du mur, le museau y sautait en une image. */
const COUP_OEIL = 420;
/** De plus près, il recule de quelques pas plutôt que de faire deux demi-tours. */
const RECUL = 24;
const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const doux = (t: number) => { const k = serre(t, 0, 1); return k * k * (3 - 2 * k); };
const vers = (a: number, b: number, pas: number) => (a < b ? Math.min(b, a + pas) : Math.max(b, a - pas));

/** SES PATTES : aller, freiner, se tourner, s'asseoir, se coucher, sans jamais glisser ni passer d'une tenue à l'autre par un fondu. Tout chien du mur qui se déplace en hérite. */
export class Pattes {
  protected v = 0;
  /** le mur où il a le droit d'être */
  protected mur: { readonly x0: number; readonly x1: number } = { x0: -Infinity, x1: Infinity };
  constructor(readonly p: Puppet) {}
  /** Va vers ce geste : s'il faut s'asseoir, se lever ou se coucher d'abord, il le fait. Vrai quand le geste joue. */
  protected anim(nom: string): boolean {
    const p = this.p; if (p.anim === nom) return true; if (this.pris()) return false;
    // au milieu de son tour, c'est la marionnette qui regarde de l'autre côté
    if (p.anim === 'tourne_en_rond' && tournure(p) > 90) p.facing = -p.facing as 1 | -1;
    const a = tenue(p.anim), b = tenue(nom), [passe, allure] = PASSE[a]![b]!; p.animTime = 0; if (a !== b) { p.anim = passe; p.allure = allure; return false; }
    p.anim = nom; p.allure = 1; return true;
  }
  /** Un geste qui ne se coupe pas est en cours. */
  protected pris() { return ENTIERS.has(this.p.anim) && !this.fin(this.p.anim); }
  /** Sur ses pattes et libre d'aller ; sinon il se lève. */
  protected debout(): boolean { if (tenue(this.p.anim) === 2 && !this.pris() && this.p.anim !== 'tourne_en_rond') return true; this.anim('debout'); return false; }
  /** Se tourne de ce côté, une patte après l'autre. Vrai quand il y est. */
  protected face(s: number): boolean {
    const p = this.p, vers = s < 0 ? -1 : 1; if (this.pris()) return false; if (p.anim === 'tourne_en_rond') { this.anim('debout'); return false; } if (p.facing === vers) return true;
    if (this.debout()) { p.facing = vers; p.anim = 'volte'; p.animTime = 0; p.allure = 1.4; } return false;
  }
  /** Assis ou debout, la tête suffit pour ce qui est tout près de lui ou juste derrière : il ne se retourne que si ça en vaut la peine. */
  protected versLui(x: number, marge = 14): boolean { const d = x - this.p.x; return d * this.p.facing > 0 || Math.abs(d) < marge || this.face(d); }
  protected regarde(x: number, z: number) { this.p.lookAt = { x, z }; }
  protected fin(nom: string) { return this.p.anim === nom && this.p.animTime >= PUPPET_ANIMS.chien[nom]!.duree; }

  /** Court, trotte ou marche jusqu'à x. Les pattes suivent la vitesse, elles ne glissent pas. `recule` : tout près, il y va sans tourner le dos. */
  protected aller(x: number, vmax: number, dt: number, recule = false): boolean {
    const p = this.p, d = x - p.x, s = Math.sign(d) || 1; if (Math.abs(d) < 1.6 && Math.abs(this.v) < 14) { this.v = 0; return true; }
    if (!this.debout()) { this.v = 0; return false; }
    if (this.v * s < -9) { this.freiner(dt); return false; }
    if (s !== p.facing) { if (recule && Math.abs(d) < RECUL) { this.reculer(s, Math.abs(d), dt); return false; } this.v = 0; this.face(s); return false; }
    const libre = Math.sqrt(2 * ACC * Math.max(0, Math.abs(d) - .6)); this.v = vers(this.v, s * Math.min(vmax, libre), ACC * 1.6 * dt); p.x += this.v * dt;
    this.allure(Math.abs(this.v), dt); return false;
  }
  /** Le pas, à l'envers. */
  protected reculer(s: number, d: number, dt: number) {
    const p = this.p, m = PUPPET_ANIMS.chien.marche!; if (p.anim !== 'marche' || p.allure !== 0) { p.anim = 'marche'; p.animTime = m.duree * 40; p.allure = 0; }
    this.v = vers(this.v, s * Math.min(VITE.marche * .8, 6 + d * 3), 120 * dt); p.x += this.v * dt; p.animTime -= dt * Math.abs(this.v) / m.vitesse!;
  }
  /** L'allure suit la vitesse, avec un peu d'inertie : il ne change pas de pas à chaque frémissement de la balle. D'une allure à l'autre, la foulée en cours continue. */
  protected allure(a: number, dt: number) {
    const p = this.p, G = PUPPET_ANIMS.chien, n = p.anim, nom = this.pas(a, n);
    if (n !== nom) { const f = G[n]!.vitesse && p.allure !== 0 ? p.animTime / G[n]!.duree % 1 : 0; p.anim = nom; p.animTime = f * G[nom]!.duree; } p.allure = Math.max(.35, a / G[nom]!.vitesse!);
  }
  /** Quel pas pour cette vitesse, quand il allait de ce pas `n` ? */
  protected pas(a: number, n: string): string { return a > (n === 'court' ? 66 : 90) ? 'court' : a > (n === 'court' || n === 'trotte' ? 26 : 36) ? 'trotte' : 'marche'; }
  /** Lancé, il ne s'arrête pas net : quelques foulées pour freiner. Vrai une fois immobile. */
  protected freiner(dt: number): boolean {
    const p = this.p; this.v = vers(this.v, 0, ACC * 1.3 * dt); p.x = serre(p.x + this.v * dt, this.mur.x0, this.mur.x1); const a = Math.abs(this.v); if (a < 9 || !this.debout()) { this.v = 0; return true; } if (this.v * p.facing > 0) this.allure(a, dt); else this.reculer(Math.sign(this.v), 0, dt); return false;
  }
}

export class Chien extends Pattes {
  protected override mur = MUR;
  etat: EtatChien; t = 0;
  /** 0..1 : jusqu'où il croit à l'échelle qu'il regarde */
  croit = 0;
  /** 0..1 : colère du gardien */
  colere = 0;
  private excite = 0;
  /** ce qu'il a compris du disque, un peu en retard sur l'image */
  private vu = { x: 0, z: 0, v: 0 }; private perdu = 0;
  private oreille = 0; /** s : l'échelle a cassé sans lui, il gémit vers elle */ private plainte = 0; private geste: { anim: string; reste: number } | null = null; private calme = 0; private pressent = 0;
  /** secondes depuis qu'il se tapit, puis depuis qu'il s'est jeté ; 0 : il n'attaque pas */
  private assaut = 0;
  /** secondes depuis qu'on n'est plus à sa portée */
  private loin = 0;
  /** hauteur de la vraie échelle quand elle descend devant lui ; -1 : rien ne tombe */
  private chute = -1;
  private graine = 7; private obeit = 0;
  /** l'adieu en cours ; on part, et il joue encore */
  private adieu: Adieu | null = null; private encore = false;

  constructor(private w: World, private o: { foyer: number; echelle: number; x: number; ami: boolean; onAmi: () => void; onChasse: () => void }) {
    super(w.puppet('chien', { kind: 'chien', x: o.x, screenId: 'mur', anim: 'couche', facing: 1, eyes: .35 })); this.etat = o.ami ? 'repos' : 'garde';
  }
  /** Il a son disque sous les yeux et ne pense à rien d'autre. */
  get joue() { return this.etat === 'suit' && this.perdu === 0; }
  private hasard() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }
  private va(e: EtatChien) { if (this.etat === e) return; this.etat = e; this.t = 0; this.geste = null; this.calme = 0; }
  update(dt: number, r: Regards) {
    const p = this.p, de = p.lookAt; this.vivre(dt, r); const a = p.lookAt; if (!de || !a) return;
    const k = Math.min(1, COUP_OEIL * dt / Math.max(.01, Math.hypot(a.x - de.x, a.z - de.z))); p.lookAt = { x: de.x + (a.x - de.x) * k, z: de.z + (a.z - de.z) * k };
  }
  private vivre(dt: number, r: Regards) {
    const p = this.p; this.t += dt; p.lookAt = undefined;
    // pendant un souvenir, le présent s'efface devant ce qu'il a été
    p.alpha = vers(p.alpha, this.w.inEcho ? .16 : 1, dt * 1.6);
    const visible = r.disque; this.perdu = visible ? 0 : this.perdu + dt; if (visible) this.percevoir(visible, dt); else this.vu.v *= Math.exp(-4 * dt);
    if (this.etat !== 'garde') { this.colere = vers(this.colere, 0, dt * 1.5); p.scale = 1 + 1.15 * doux(this.colere); p.dread = vers(p.dread, 0, dt * .6); }
    if (this.etat !== 'suit') this.croit = vers(this.croit, 0, dt * 1.8);
    if (this.adieu) { this.adieu.update(dt); this.yeux(this.adieu.regard, dt); return; }
    // quoi qu'il fasse, il accourt jusqu'où il ose, s'arrête loin d'elle, et le dit : c'est de lui qu'elle avait besoin. S'il a sa balle sous les yeux, ou qu'il garde, il gémit de là où il est
    if (visible && this.etat !== 'suit' && this.etat !== 'garde') this.plainte = 0;
    if (this.plainte > 0 && this.colere < .02 && !this.assaut && (this.etat === 'garde' || this.etat === 'repos' || this.etat === 'suit' || this.etat === 'cherche' || this.etat === 'rentre')) {
      const E = this.o.echelle, la = this.etat === 'suit' || this.etat === 'garde' ? p.x : p.x < E ? Math.max(p.x, E - OSE) : Math.min(p.x, E + OSE); this.regarde(E, 40); this.yeux(1, dt);
      if (Math.abs(la - p.x) > 2 ? !this.aller(la, VITE.court, dt) : this.v && !this.freiner(dt)) return;
      this.plainte -= dt; if (this.versLui(E, 4) && p.anim !== 'gemit' && this.debout() && this.anim('gemit')) p.animTime = 1.9; if (this.plainte <= 0 && this.etat === 'repos') this.va('rentre'); return;
    }
    if ((this.oreille -= dt) > 0 && !visible && this.colere < .02 && (this.etat === 'garde' || this.etat === 'repos')) { if (this.face(1)) this.anim('dresse_oreilles'); this.regarde(this.o.echelle, 20); this.yeux(1, dt); return; }
    if (this.obeit > 0) {
      const h = this.w.player.pos; this.yeux(1, dt); if (this.v && !this.freiner(dt)) return;
      this.regarde(h.x, 16); if (p.anim !== 'assis_ordre' && this.obeit > 2.3) {
        // le temps de se lever, de se tourner : l'ordre l'attend. Déjà assis, il ne se relève pas pour se rasseoir
        if (this.pris() || (tenue(p.anim) !== 1 && (!this.versLui(h.x) || !this.debout()))) return; p.animTime = tenue(p.anim) === 1 ? 1.6 : 0; p.anim = 'assis_ordre'; p.allure = 1;
      }
      this.obeit -= dt; if (this.obeit <= 2.3) this.anim('attend_assis'); if (this.obeit <= 0) this.t = Math.max(this.t, 1.2); return;
    }
    if (this.chute >= 0) {
      this.regarde(this.o.echelle, this.chute + 18); this.yeux(1, dt); if (this.chute > 0) { if (this.v && !this.freiner(dt)) return; if (this.versLui(this.o.echelle, 4)) this.anim('attend_assis'); return; }
      this.chute = -1; if (!this.pris()) { this.v = 0; this.geste = null; p.anim = tenue(p.anim) === 1 ? 'bondit_arriere' : 'debout'; p.animTime = 0; p.allure = 1; }
    }
    switch (this.etat) {
      case 'garde': if (visible?.vrai && this.colere < .5 && !this.assaut) { this.va('eveil'); this.w.audio.sfx('dog_whine', { x: p.x, y: MUR.y, gain: .7 }); } else this.garder(dt, visible); break;
      case 'eveil': this.eveil(dt); break;
      case 'suit': if (this.perdu > (this.croit > .5 ? .7 : .25)) this.va('cherche'); else this.suivre(dt, r.echelle); break;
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
    if (this.assaut) { this.assaillir(dt); return; }
    // c'est le porteur de flamme qu'il chasse. Mains vides ou lumière voilée, on n'est presque rien : il ne lui reste que le flair
    const lueur = l.lit && l.carried && !w.player.veiled, seuil = lueur ? 98 : 46, pres = !w.inEcho && !w.player.frozen && d < seuil;
    // à la lisière il prévient, longuement ; plus près, il n'attend pas
    this.loin = pres ? 0 : this.loin + dt; if (pres) this.colere = vers(this.colere, 1, dt * (.38 + Math.max(0, .9 - d / seuil) * 3.4)); this.grandir();
    if (!pres && this.pris() && p.anim === 'apaise') { this.colere *= Math.max(0, 1 - dt / (PUPPET_ANIMS.chien.apaise!.duree - p.animTime)); this.yeux(.8, dt); }
    else if (this.colere > .02) {
      // il se hérisse sur place, debout d'un bond : ce n'est déjà plus un corps
      if (Math.abs(dx) > 10) p.facing = dx > 0 ? 1 : -1;
      // tapi, ou à moitié calmé, il gronde de là où il en était
      if (p.anim !== 'grogne') { p.animTime = p.anim === 'tapi' ? .7 : p.anim === 'apaise' ? 1.15 - .7 * Math.min(1, p.animTime / PUPPET_ANIMS.chien.apaise!.duree) : 0; p.anim = 'grogne'; p.allure = 1; } this.regarde(h.x, 14); this.yeux(1, dt);
      if (this.loin > GRONDE && p.animTime > 1.2) { p.anim = 'apaise'; p.animTime = 0; }
      if (pres && (this.colere >= 1 || (this.colere > .55 && d < seuil * .7))) { this.assaut = .001; p.anim = 'tapi'; p.animTime = 0; }
    } else if (d0) { this.anim('dresse_oreilles'); this.regarde(d0.x, d0.z); this.yeux(1, dt); } else if (d < seuil + 60 && lueur) { this.anim('dresse_oreilles'); this.regarde(h.x, 12); this.yeux(.8, dt); }
    else { this.anim('couche'); this.yeux(.35, dt); }
  }
  private grandir() { const k = doux(this.colere); this.p.scale = 1 + 1.15 * k; this.p.dread = .5 * k; }
  /** Il se tapit, et l'on a ce temps-là pour reculer ; puis il se jette, et il revient sur ce qu'il garde. */
  private assaillir(dt: number) {
    const w = this.w, p = this.p, h = w.player.pos, dx = h.x - p.x, dy = h.y - MUR.y; this.assaut += dt; this.yeux(1, dt); if (p.anim === 'tapi') this.regarde(h.x, 14); // lancé, il l'a dépassé : le geste mène la tête
    if (p.anim === 'tapi') {
      this.colere = vers(this.colere, 1, dt * 1.6); this.grandir(); if (this.assaut < .44) return;
      if (w.inEcho || w.player.frozen || Math.hypot(dx, dy) > 118) { this.assaut = 0; return; } // il a reculé à temps
      this.colere = 1; this.assaut = .001; p.anim = 'bondit'; p.animTime = 0; this.chasser(dx, dy);
    } else { this.colere = 1 - serre((p.animTime - REVIENT[0]) / (REVIENT[1] - REVIENT[0]), 0, 1); if (this.fin('bondit')) this.assaut = 0; }
    this.grandir();
  }
  /** Le souffle le renverse : il part en arrière, il tombe assis, il glisse encore un peu, et il se relève. */
  private chasser(dx: number, dy: number) {
    const w = this.w, h = w.player, n = Math.hypot(dx, dy) || 1, y = Math.max(.55, dy / n), x = Math.sign(dx) * Math.sqrt(1 - Math.min(1, y * y));
    h.frozen = true; h.vel = { x: 0, y: 0 }; h.facing = Math.abs(x) > y ? (x > 0 ? 'w' : 'e') : 'n'; this.o.onChasse();
    w.run((function* () {
      yield .1; // la gueule arrive
      h.anim = 'renverse'; h.animSpeed = 1; w.camera.shake(6, .45); w.input.rumble(.8, .6, 260); w.post.flash = Math.max(w.post.flash, .14); w.burst('dust', { ...h.pos, z: 2 }, 6); w.audio.sfx('cape', { ...h.pos, gain: 1.4 });
      const pousse = function* (s: number, v0: number, v1: number, haut: number) { for (let t = 0; t < s; t += 1 / 60) { const k = t / s, v = v0 + (v1 - v0) * k; h.vel = { x: x * v, y: y * v }; h.z = haut * 4 * k * (1 - k); yield 0; } h.z = 0; };
      yield* pousse(.33, 178, 128, 9); w.burst('dust', { ...h.pos, z: 1 }, 10); w.audio.sfx('land', { ...h.pos, gain: 1.1 }); w.camera.shake(3, .2);
      yield* pousse(.24, 96, 0, 0); h.vel = { x: 0, y: 0 }; yield .77; h.anim = null; h.frozen = false;
    })());
  }

  // ───── la balle ─────
  private eveil(dt: number) {
    const p = this.p; this.yeux(1, dt); this.regarde(this.vu.x, this.vu.z);
    if (this.t < 1.7) { this.anim(tenue(p.anim) === 0 ? 'dresse_oreilles' : p.anim === 'grogne' ? 'apaise' : 'debout'); return; }
    if (tenue(p.anim) === 0) { if (this.pris()) return; p.anim = 'leve'; p.animTime = 0; p.allure = 1; return; }
    if (!this.pris() && this.versLui(this.vu.x, 12)) { this.excite = 1; this.va('suit'); this.w.audio.sfx('dog_bark', { x: p.x, y: MUR.y, gain: .7, rate: 1.15 }); this.o.onAmi(); }
  }
  private suivre(dt: number, echelle: number) {
    const p = this.p, u = this.vu, cote = p.x < u.x ? -1 : 1; this.yeux(.8, dt);
    const but = serre(u.x + serre(u.v * .34, -40, 40) + cote * (13 + Math.min(12, u.z * .5)), MUR.x0, MUR.x1), loin = Math.abs(but - p.x), bouge = Math.abs(u.v) > 14;
    this.regarde(u.x, u.z);
    // il croyait l'avoir perdu, ou le disque surgit au loin : un temps d'arrêt avant de s'élancer
    if (this.t < .45 && loin > 60) { if (this.freiner(dt) && this.versLui(u.x)) this.anim('debout'); return; }
    if (this.geste) {
      const g = this.geste; if (p.anim !== g.anim) { if (!this.versLui(u.x, 4) || !this.debout()) return; p.anim = g.anim; p.animTime = 0; p.allure = 1; }
      // en l'air il se porte vers elle ; passée derrière lui, il ne la suit pas à reculons
      g.reste -= dt; const d = (u.x - p.x) * p.facing; if (g.anim === 'saute_vers' && p.animTime > .56 && p.animTime < 1.22 && d > 0) p.x += p.facing * Math.min(d * 1.6, 34) * dt;
      if (g.reste > 0 && (g.anim === 'saute_vers' || loin < 26)) return; this.geste = null;
    }
    if (loin > (this.v ? 1.6 : 9) || bouge) { this.calme = 0; if (loin > 3 && !this.aller(but, loin > 74 ? VITE.court : loin > 20 ? VITE.trotte : VITE.marche, dt, true)) { this.croit = vers(this.croit, 0, dt * 2.4); return; } }
    this.v = 0; this.calme += dt; if (this.encore) { this.agir('joue'); return; } const temoin = Math.abs(p.x - this.o.echelle) < VUE_ECHELLE;
    if (temoin && this.calme > .5 && echelle >= 1) { this.croire(dt); return; }
    this.croit = vers(this.croit, 0, dt * 2.4); if (!this.versLui(u.x)) return;
    // presque : il hésite, un coup d'oeil, puis revient à sa balle
    if (temoin && echelle > .3 && this.calme > .8) { this.pressent = (this.pressent + dt) % 3.4; if (this.pressent < .9 + echelle) { this.anim('attend_assis'); this.regarde(this.o.echelle, 34); return; } }
    if (this.calme > .35 && this.excite > .5 && !(temoin && echelle >= 1)) { this.excite -= .42; this.agir(u.z > 13 || this.hasard() < .55 ? 'saute_vers' : 'joue'); return; }
    if (this.calme > 5 + 5 * this.hasard()) { this.calme = .4; this.agir('joue'); return; }
    this.anim(this.calme < .4 && tenue(p.anim) !== 1 ? 'debout' : 'attend_assis');
  }
  private agir(anim: string) { this.geste = { anim, reste: PUPPET_ANIMS.chien[anim]!.duree }; }
  /** Il connaît cette échelle. Il l'a vue descendre. */
  private croire(dt: number) {
    const w = this.w, h = w.player, monte = h.z > 4 && Math.abs(h.pos.x - this.o.echelle) < 16;
    if (this.croit === 0) w.audio.sfx('dog_whine', { x: this.p.x, y: MUR.y, gain: .45, rate: 1.2 });
    this.croit = vers(this.croit, 1, dt / 1.5); if (this.versLui(this.o.echelle, 4)) this.anim(this.croit < .3 ? 'attend_assis' : 'regarde_haut'); this.regarde(this.o.echelle, monte ? h.z + 22 : 52); this.yeux(1, dt);
  }

  // ───── sans elle ─────
  private chercher(dt: number, perdue: boolean) {
    const p = this.p, w = this.w, h = w.player, tient = h.bag.includes('balle') && Math.abs(h.pos.x - p.x) < 150; this.yeux(.6, dt);
    if (this.t < 1.1) { if (!this.freiner(dt)) return; if (tenue(p.anim) !== 0) this.anim('debout'); this.regarde(this.vu.x, this.vu.z); return; }
    // cette fois il a compris avant nous : une plainte, tout de suite, puis il reste assis là
    if (tient && perdue) { this.regarde(h.pos.x, 16); if (!this.versLui(h.pos.x)) return; if (this.t > 6) this.anim('attend_assis'); else if (p.anim !== 'gemit' && this.anim('gemit')) p.animTime = 1.9; return; }
    // il sait très bien qui l'a prise
    if (tient && this.t < 5) { this.regarde(h.pos.x, 16); if (this.versLui(h.pos.x)) this.anim('attend_assis'); return; }
    const t = this.t - (tient ? 5 : 1.1), rond = p.anim === 'tourne_en_rond';
    if (t < 1.4 && !rond && Math.abs(this.vu.x - p.x) > 6) { this.aller(serre(this.vu.x, MUR.x0, MUR.x1), VITE.trotte, dt); return; }
    // un tour entier : il ne s'arrête pas au milieu
    if (rond && p.animTime < PUPPET_ANIMS.chien.tourne_en_rond!.duree) return;
    if (t < 5 && !rond) { if (this.v && !this.freiner(dt)) return; const bout = p.x + PISTE * p.facing; if (this.face(bout > MUR.x1 ? -1 : bout < MUR.x0 ? 1 : p.facing)) this.anim('tourne_en_rond'); } else if (t < 9.6) this.anim('gemit'); else this.va('rentre');
  }
  /** Chez lui, il renifle sa place, il tourne dessus, et il se couche : le tour finit là où il dormait, du bon côté. */
  private rentrer(dt: number) {
    const p = this.p, f = this.o.foyer; this.yeux(.4, dt);
    if (p.anim === 'tourne_en_rond' && Math.abs(p.x - f) < PISTE + 4) { if (this.fin('tourne_en_rond')) this.va('repos'); return; }
    if (this.aller(f + PISTE, VITE.marche, dt)) { p.animTime = p.facing > 0 ? PIVOT : TOUR; p.facing = 1; p.anim = 'tourne_en_rond'; p.allure = 1; }
  }
  private reposer(dt: number) {
    const h = this.w.player.pos, pres = Math.hypot(h.x - this.p.x, h.y - MUR.y) < 90; this.anim('couche'); this.yeux(pres ? .6 : .3, dt); if (pres) this.regarde(h.x, 10);
  }
  private veiller(dt: number) {
    const h = this.w.player; this.yeux(.7, dt); if (!this.auPied(dt)) { this.t = 0; return; }
    this.v = 0; if (this.face(1)) this.anim('gemit'); this.regarde(h.pos.x, h.z + 16);
  }
  /** Au pied de l'échelle ; de loin, il court. */
  private auPied(dt: number) { const pied = this.o.echelle - 27, d = Math.abs(this.p.x - pied); return d < 3 || this.aller(pied, d > 74 ? VITE.court : VITE.trotte, dt, true); }
  /** On touche au manteau : il lève la tête, il se lève presque. */
  tressaillir() { if (this.etat === 'repos') { if (this.p.anim === 'couche') { this.p.anim = 'dresse_oreilles'; this.p.animTime = 0; } this.w.audio.sfx('dog_whine', { x: this.p.x, y: MUR.y, gain: .5 }); this.va('cherche'); } }
  /** On s'en va : l'adieu, en un seul mouvement (puits.adieu.ts). S'il joue avec sa balle, il joue jusqu'au bout. */
  partir(ainsi: (p: Puppet, v: number) => Adieu) { this.geste = null; return this.adieu ??= ainsi(this.p, this.v); }
  jouerEncore() { this.encore = true; }
  /** Deux fois, la lanterne : quelqu'un, il y a longtemps, lui demandait ça. Le gardien l'entend aussi, mais il garde. */
  ordre() {
    if (this.etat === 'garde') { if (this.colere < .02) this.oreille = 1.6; return; }
    if (this.etat === 'eveil' || this.croit > 0 || this.obeit > 0) return; this.obeit = 6.5; this.geste = null;
  }
  /** Un bruit au pied de l'échelle : il lève la tête un instant, puis la repose. */
  entendre() { this.oreille = 2.4; }
  gemir(s: number) { this.plainte = s; this.w.audio.sfx('dog_whine', { x: this.p.x, y: MUR.y, gain: 1, delay: .35 }); this.w.audio.sfx('dog_whine', { x: this.o.echelle - OSE, y: MUR.y, gain: .9, delay: 2.9, rate: .94 }); }

  /** La vraie échelle descend : tout près, il la suit des yeux et recule d'un bond quand elle touche (0). De loin, il dresse l'oreille. */
  tombe(z: number) { if ((this.etat === 'suit' || this.etat === 'cherche') && Math.abs(this.p.x - this.o.echelle) < VUE_ECHELLE) { if (z > 0 || this.chute > 0) this.chute = z; } else if (z === 0) this.entendre(); }

  /** Sons calés sur ses gestes. */
  bruit(ev: string) {
    const at: Vec2 = { x: this.p.x, y: MUR.y }, s = this.w.audio, k = this.p.alpha;
    // l'adieu
    if (ev === 'barreau') s.sfx('step_wood', { ...at, gain: .55, rate: 1.15 }); else if (ev === 'griffe') s.sfx('item_rotate', { ...at, of: 'chaise', gain: .5, rate: 1.3 });
    else if (ev === 'appelle') s.sfx('dog_whine', { ...at, gain: 1, takes: [1, 2] }); else if (ev === 'appelle_bas') s.sfx('dog_whine', { ...at, gain: .85, rate: .88, takes: [4, 5] });
    else if (ev === 'grogne') s.sfx('dog_growl', { ...at, gain: .9 }); else if (ev === 'claque') s.sfx('dog_bark', { ...at, gain: 1, rate: .72 });
    else if (ev === 'aboie') s.sfx('dog_happy', { ...at, gain: .55 * k }); else if (ev === 'gemit') s.sfx('dog_whine', { ...at, gain: .7 * k });
    else if (ev === 'croc') s.sfx('dog_happy', { ...at, gain: .35 * k, rate: 1.2 }); else if (ev === 'pose') s.sfx('step_dirt', { ...at, gain: .35 * k });
    else if (ev === 'retombe') s.sfx('step_dirt', { ...at, gain: 1, rate: .6 });
  }
}
