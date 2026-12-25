/**
 * AU MUR, TOUS LES DEUX. Se retourner, deux fois, attendre qu'il vienne ; jouer ; puis ne plus rien toucher. (docs/SPOILERS_HISTOIRE.md §7, F à I)
 * Le petit est joué par de courts numéros qui regardent sans cesse ce que fait le joueur : il fuit, il rattrape, il imite, il grimpe.
 * On peut rester aussi longtemps qu'on veut. La fin ne vient que de l'immobilité.
 */
import type { DrawSprite, Light, Puppet, SfxId, SfxOpts } from '../core/types';
import { attache, duo, seul, setAnim, type Duo } from '../puppets/index';
import type { Script, World } from './api';
import { LAINE } from './fond.image';
import { PLACE } from './fond.room';
import { Mur } from './mur';
import { PUITS_GEO as G } from './puits.room';

const MUR = G.wallY, X0 = G.butL.x1 + 14, X1 = G.butR.x0 - 16, PAS = 1 / 60, TAILLE = 33 / 32;
/**
 * Secondes sans toucher à rien : ses paupières, il s'assoit, sa tête, l'écharpe, le livre, et le plan d'après.
 * `flags.fond_livre` : -1, l'interface peut se préparer ; 1, le livre s'ouvre ; elle met 1.5 en l'ouvrant, 2 quand il est redescendu (src/ui/relecture.ts). Sans interface, `fin` suffit.
 */
export const REPOS = { paupieres: 1, assis: 4, tete: 10, laine: 12, livre: 20, fin: 25 };
/** Distance qu'il garde tant qu'il a peur de ses mains ; ce qu'il faut de patience ; sans « deux fois », l'autre fin. */
export const LOIN = { garde: 46, patience: 3, aCote: 90 };
/** Il commence à bâiller. */
const FATIGUE = 48;
type Marche = { marche: string; repos: string; galop?: string };

export class Jeu {
  readonly mur: Mur; readonly petit: Puppet; private chien: Puppet | null = null; private regle: () => void = () => {};
  /** secondes de jeu, et combien de fois on l'a tiré du sommeil */
  t = 0; reveils = 0; acte: 'dos' | 'pierre' | 'attend' | 'joue' | 'dort' = 'dos';
  private graine = 11; private dernier = ''; private laine!: Echarpe; private kLaine = 0; private fini = false; private vieux = 0; private couple: Duo | null = null; private dehors = 0;
  /** un peu de chaud autour d'eux : loin de la lampe, deux ombres se perdraient dans le bleu */
  private halo: Light = { id: 'halo', pos: { x: 0, y: MUR + 90, z: -40 }, radius: 230, color: [1, .72, .42], intensity: 0, flicker: .1, castsShadow: false };

  constructor(private w: World, private nous: Puppet, private o: { point: string; cerf: boolean; chien: boolean; fini: (aCote: boolean) => void }) {
    const joue = o.point === 'jeu'; w.lights.push(this.halo); this.halo.pos.x = nous.x; this.mur = new Mur(w, nous, { x0: joue ? X0 : nous.x - 10, x1: joue ? X1 : nous.x + 46, vue: { y: 135, vers: 22 } }); this.mur.bras = joue;
    this.petit = w.puppet('petit', { kind: 'enfant', x: joue ? nous.x + 40 : PLACE.pierre, screenId: 'mur', scale: TAILLE, anim: joue ? 'debout' : 'visage_mur', facing: -1, alpha: joue ? 1 : 0 });
    this.laine = new Echarpe(w, this.petit); this.mur.autres = !joue; this.mur.surSignal = () => { if (this.acte === 'pierre') this.lancer(this.repondre()); };
    if (joue) { this.t = FATIGUE; this.lancer(this.jouer()); } else this.lancer(this.dos());
  }
  private lancer(s: Script) { this.regle(); this.regle = this.w.run(s); }
  private son(id: SfxId, p: Puppet = this.petit, o: SfxOpts = {}) { this.w.audio.sfx(id, { x: p.x, y: MUR, ...o }); }
  private hasard() { this.graine = (this.graine * 16807) % 2147483647; return (this.graine % 1000) / 1000; }
  private get calme() { return this.mur.calme; }
  private get loin() { return Math.abs(this.nous.x - this.petit.x); }
  private get las() { return this.t > FATIGUE; }
  /** il est temps de laisser faire le sommeil */
  /** la suite est demandée */
  private appele = false;
  private get sommeil() { return this.las && this.calme >= REPOS.paupieres; }
  /** de plus en plus lent, à mesure qu'on le réveille */
  private get lent() { return (this.las ? .82 : 1) / (1 + .2 * this.reveils); }

  update(dt: number) {
    const m = this.mur, w = this.w, vu = this.acte !== 'dos' && this.petit.alpha > .5;
    // la vue garde les deux : elle se pose entre eux, sans jamais quitter l'homme de trop loin
    // devant la pierre il n'y a pas de trop loin : où qu'on soit sur ce mur, on les voit tous les deux
    const loin = this.acte === 'pierre' || this.acte === 'attend' ? 230 : 90, vers = vu ? Math.max(-loin, Math.min(loin, (this.petit.x - this.nous.x) / 2)) : 22; m.vue!.vers = m.vue!.vers! + (vers - m.vue!.vers!) * (1 - Math.exp(-dt * 1.6));
    // il revient à la taille de son ombre, celle du premier jour
    if (this.nous.scale > 1) this.nous.scale = Math.max(1, this.nous.scale - dt * .1);
    const h = this.halo, mi = this.nous.x + m.vue!.vers!; h.pos.x += (mi - h.pos.x) * (1 - Math.exp(-dt * 2)); h.intensity += ((vu ? .2 + .55 * Math.min(1, Math.abs(PLACE.lampe.x - mi) / 220) : 0) - h.intensity) * (1 - Math.exp(-dt * .8));
    m.update(dt); if (this.acte === 'joue') this.t += dt * (this.calme > 5 ? 2.5 : 1);
    if (this.acte === 'pierre' && this.calme >= LOIN.aCote - 20 && !this.appele) { this.appele = true; this.w.prepare('rond', 'eclipse'); } // d'avance : le passage reste sans noir
    if (this.acte === 'pierre' && this.calme >= LOIN.aCote && !this.fini) { this.fini = true; this.o.fini(true); }
    if (this.acte === 'dort' && this.calme < this.vieux) this.lancer(this.eveiller()); this.vieux = this.calme;
    if (this.chien) this.suivreChien(dt);
    const nuit = this.acte === 'dort'; w.audio.loop('coeur', 'heart', { gain: nuit ? .5 : this.acte === 'pierre' && m.espere ? .56 : .34, rate: nuit ? 1 : 1.06 }); if (nuit) w.audio.loop('sommeil', 'sleep_breath', { gain: .4 * Math.min(1, Math.max(0, (this.calme - 9) / 6)) }); else w.audio.loop('sommeil', 'sleep_breath', null);
    this.kLaine = Math.max(0, Math.min(1, this.kLaine + (nuit && this.calme > REPOS.laine ? dt / 6 : -dt / 1.2))); this.laine.poser(this.kLaine);
  }
  bruit(id: string, e: string) {
    if (this.mur.entendre(id, e)) return; const p = id === 'petit' ? this.petit : id === 'chien' ? this.chien : id === 'nous' ? this.nous : null; if (!p) return;
    if (e === 'toux') this.son('child_cough', p, { gain: .75 * this.toux }); else if (e === 'aboie') this.son('dog_happy', p, { gain: .5 }); else if (e === 'pas') this.son('step_shadow', p, { gain: .26, rate: 1.3 }); else if (e === 'genou') this.son('kneel', p, { gain: .5 });
    else if (e === 'touche') this.son('touch', p, { gain: .5 }); else if (e === 'baille') this.son('child_laugh', p, { gain: .18, rate: .7 }); else if (e === 'trebuche' || e === 'sol') this.son('step_shadow', p, { gain: .4, rate: 1.1 }); else if (e === 'serre') this.son('cape', p, { gain: .35 });
  }

  // ───── outils ─────
  private *attendre(s: number, f: () => boolean = () => false): Script { for (let q = 0; q < s && !f(); q += PAS) yield 0; }
  private geste(anim: string, o: Parameters<typeof setAnim>[2] = {}) { this.petit.allure = 1; setAnim(this.petit, anim, o); }
  /** Ils se touchent : d'un geste à deux, l'homme mène, le joueur le mène. null : chacun redevient libre. */
  private ensemble(nom: Duo | null) { if (nom === this.couple) return; this.couple = nom; if (nom) duo(this.nous, this.petit, nom); else { seul(this.petit); this.petit.x = Math.max(X0 - 4, Math.min(X1 + 4, this.petit.x)); } }
  private allure(m: Marche | null) { const u = this.mur; u.marche = m?.marche ?? 'marche'; u.repos = m?.repos ?? 'debout'; u.galop = m?.galop ?? 'court'; u.bras = !m; u.course = m && !m.galop ? undefined : 48; }
  /** Il court (ou marche) vers `x`, qui peut bouger, jusqu'à en être à `pres` px. `stop` l'interrompt. */
  private *va(x: () => number, o: { pres?: number; v?: number; anim?: string; stop?: () => boolean; s?: number } = {}): Script {
    const p = this.petit, anim = o.anim ?? 'court', base = { court: 76.2, court_cerfvolant: 76.2, marche: 19.9, approche: 7.7 }[anim]! * TAILLE; let v = 0;
    for (let q = 0; q < (o.s ?? 6) && !o.stop?.(); q += PAS) {
      const d = x() - p.x; if (Math.abs(d) <= (o.pres ?? 3)) break; const plein = (o.v ?? 66) * this.lent, but = Math.sign(d) * Math.min(plein, 14 + Math.abs(d) * 2.4); v += (but - v) * .12; p.x += v * PAS; p.facing = v < 0 ? -1 : 1;
      if (p.anim !== anim) setAnim(p, anim, { fondu: .2 }); p.allure = Math.max(.35, Math.abs(v) / base); yield 0;
    }
    p.allure = 1;
  }
  private face() { this.petit.facing = this.nous.x > this.petit.x ? 1 : -1; }

  // ───── (F) se retourner, (G) il est là ─────
  private *dos(): Script {
    const m = this.mur, n = this.nous; yield 2.4; this.son('child_cough', this.petit, { gain: .5 }); m.refuse('gauche');
    // on pousse ; l'épaule d'abord, comme toujours ; et puis non : cette fois, il se retourne
    let rappel = 0; while (m.pousse > -.3 || m.leve) { if ((rappel += PAS) > 8) { rappel = 0; this.son('child_cough', this.petit, { gain: .5 }); } yield 0; }
    yield .9; m.refuse(null); m.lache(); n.facing = 1; setAnim(n, 'se_retourne'); m.vue!.vers = 22; yield* this.attendre(1.2);
    this.acte = 'pierre'; for (let q = 0; q < 2.2; q += PAS) { this.petit.alpha = Math.min(1, q / 1.8); yield 0; }
    this.petit.alpha = 1; m.reprend('debout'); m.bras = true; m.x1 = X1; yield* this.pierre();
  }
  /** ce qui reste de la toux : 1, puis elle s'apaise tant qu'on se tient tranquille */
  private toux = 1;
  /**
   * Rien n'est muet ici : chaque geste a sa réponse, tout de suite. Un bras levé, et le front quitte la pierre tant qu'un second compterait (`Mur.espere`) :
   * ce qu'on voit est exactement la règle. La clochette lui fait rentrer la tête, un pas vers lui le plaque à la pierre, ne rien faire l'apaise.
   */
  private *pierre(): Script {
    const m = this.mur, p = this.petit, w = this.w; let attend = 5, quinte = 0, peur = 0, serre = 0;
    while (true) {
      m.x0 = p.x + LOIN.garde; peur -= PAS; quinte -= PAS; serre = m.pousse < 0 ? .9 : serre - PAS; this.toux = Math.max(0, 1 - Math.max(0, this.calme - 4) / 26);
      if (w.input.pressed('bell') && peur < 1.4) { peur = 2.4; w.audio.sfx('bell', { x: w.flags.fond_hx ?? 430, y: w.flags.fond_hy ?? 236, gain: .4, rate: 1.7 }); this.geste('rentre_tete', { relance: true }); }
      if (peur > 0 || m.espere || serre > 0) { attend = 3; quinte = 0; } else if (quinte <= 0 && (attend -= PAS) < 0 && this.toux > .15) { quinte = 2.6; attend = 5 + 5 * (1 - this.toux); }
      const pose = peur > 0 ? 'rentre_tete' : m.espere ? 'ecoute_mur' : serre > 0 ? 'serre_mur' : quinte > 0 ? 'tousse_mur' : 'visage_mur';
      if (m.leve) this.nous.facing = -1; // c'est à lui qu'on fait signe
      // déçu, il ne retombe pas : il y revient
      if (p.anim !== pose) this.geste(pose, pose === 'visage_mur' && p.anim === 'ecoute_mur' ? { fondu: 2.4 } : {}); yield 0;
    }
  }
  // ───── (H) deux fois ─────
  private *repondre(): Script {
    const m = this.mur, n = this.nous, p = this.petit; this.acte = 'attend'; this.w.audio.hush?.({ depth: 1, fade: .4 }); m.x0 = p.x + LOIN.garde; m.autres = false; this.toux = 1; const leve = p.anim === 'ecoute_mur' ? 1.9 : 0; yield .7 + leve; this.geste('releve_tete', { depuis: leve }); yield 4.3 - leve; this.geste('leve_bras_deux'); yield 1.7;
    // ce qu'on portait tombe : dessous, il n'y avait qu'un homme
    n.mue = 0; this.w.flags.fond_mains = 1; yield 1.1; m.lache(); n.facing = p.x < n.x ? -1 : 1; setAnim(n, 's_agenouille'); yield 2.5; setAnim(n, 'a_genoux');
    this.geste('un_pas_hesite'); yield* this.attendre(3); this.geste('regarde_mains'); yield* this.attendre(4.2); this.geste('mains_dos');
    let genou = true, debout = 0;
    while (true) {
      // on avance, il recule d'autant ; on s'arrête, on se remet à genoux ; on ne fait plus rien, et c'est lui qui vient
      if (genou && Math.abs(m.pousse) > .3) { genou = false; setAnim(n, 'se_releve'); yield 1.2; m.reprend('debout'); debout = 0; }
      m.x0 = Math.max(PLACE.pierre + 30, X0); const trop = LOIN.garde - (n.x - p.x), mur = p.x <= PLACE.pierre + 1;
      if (trop > .5 && !mur) { const v = Math.min(26, Math.max(8, Math.abs(m.v))); p.x = Math.max(PLACE.pierre, p.x - v * PAS); p.facing = 1; if (p.anim !== 'recule') this.geste('recule'); p.allure = v / 12.4; }
      else if (p.anim === 'recule') this.geste('mains_dos');
      if (!genou) { m.x0 = Math.max(m.x0, p.x + (mur ? LOIN.garde - 12 : 20)); debout = m.v || m.pousse || m.leve ? 0 : debout + PAS; if (debout > 1.1) { genou = true; m.lache(); n.facing = -1; setAnim(n, 's_agenouille'); yield 2.2; setAnim(n, 'a_genoux'); } }
      else if (this.calme >= LOIN.patience) {
        // de l'autre bout du mur, il marche d'abord ; les derniers pas sont les mêmes
        if (n.x - p.x > 130) { yield* this.va(() => n.x - 110, { anim: 'marche', v: 25, pres: 4, s: 30, stop: () => m.pousse !== 0 }); if (m.pousse) { this.geste('mains_dos'); yield 0; continue; } }
        p.facing = 1; yield* this.va(() => n.x - 21, { anim: 'approche', v: 11, pres: 1, s: 30, stop: () => m.pousse !== 0 }); if (n.x - 21 - p.x <= 1.5) break; this.geste('mains_dos');
      }
      yield 0;
    }
    this.ensemble('prend_main'); yield 3.9; this.w.audio.hush?.(null, 1.5); yield 1.6; this.son('child_two', p, { takes: [1, 2], gain: 1 }); yield 1.8; this.ensemble('se_releve_main'); yield 2.2;
    this.w.checkpoint('jeu'); yield* this.main(true); yield* this.jouer();
  }

  // ───── (I) jouer ─────
  private *jouer(): Script {
    const m = this.mur; this.acte = 'joue'; m.x0 = X0; m.x1 = X1; this.allure(null); this.ensemble(null); if (m.p.anim !== 'debout' || !m.libre) m.reprend('debout');
    if (this.o.chien && !this.chien) this.chien = this.w.puppet('chien', { kind: 'chien', x: X1 + 60, screenId: 'mur', anim: 'court', facing: -1, alpha: 1 });
    let quand = this.t; if (this.reveils) { this.face(); yield* this.attendre(1.2); }
    while (true) {
      if (this.sommeil) { yield* this.dormir(); continue; }
      // bâiller, trébucher : il ne dira pas qu'il a sommeil
      if (this.las && this.t - quand > 7) { quand = this.t; this.face(); this.geste('baille'); yield* this.attendre(3.4, () => this.sommeil); continue; }
      const bouge = m.v !== 0 || m.pousse !== 0, choix = (bouge ? ['file', 'chat', 'file', 'chat', 'cerf'] : ['tourne', 'epaules', 'file', 'saute', 'main', 'cerf']).filter(q => q !== this.dernier && (q !== 'cerf' || this.o.cerf) && (!this.las || !['epaules', 'cerf', 'saute'].includes(q) || this.hasard() > .6));
      const nom = choix[Math.floor(this.hasard() * choix.length)] ?? 'file'; this.dernier = nom; yield* this[nom as 'file'](); yield 0;
    }
  }
  /** on lève, il lève */
  private *imite(): Script { this.face(); this.geste('leve_bras_deux', { depuis: .3 }); yield* this.attendre(.7); yield* this.attendre(4, () => !this.mur.leve); if (this.hasard() > .4) this.son('child_laugh', this.petit, { gain: .5 }); this.geste('debout', { fondu: .3 }); yield* this.attendre(.3); }
  /** Il attend, tourné vers nous ; vrai dès qu'il se passe quelque chose. */
  private *guette(s: number, pose = 'debout', stop: () => boolean = () => false): Script {
    this.face(); if (this.petit.anim !== pose) this.geste(pose); for (let q = 0; q < s && !stop() && !this.sommeil; q += PAS) { if (this.mur.leve) { yield* this.imite(); this.geste(pose); } this.face(); yield 0; }
  }
  /** Il file au loin, se retourne, rit, et attend qu'on vienne. */
  private *file(): Script {
    const n = this.nous, p = this.petit, bout = () => (n.x - X0 > X1 - n.x ? X0 : X1), x = bout() === X0 ? Math.max(X0, n.x - 90 - 80 * this.hasard()) : Math.min(X1, n.x + 90 + 80 * this.hasard());
    if (this.las && this.hasard() > .5) { yield* this.va(() => x, { s: .7 }); this.geste('trebuche'); yield* this.attendre(1.7); } yield* this.va(() => x, { stop: () => this.sommeil }); this.face(); this.geste('rit'); this.son('child_laugh', p, { gain: .7, rate: 1 + .08 * this.hasard() });
    yield* this.guette(2, 'rit', () => this.loin < 34); if (this.loin >= 40) yield* this.guette(3.5, 'debout', () => this.loin < 40); if (this.loin < 44 && !this.sommeil) yield* this.echappe();
  }
  /** Coincé, il passe sous notre nez. */
  private *echappe(): Script { const n = this.nous, p = this.petit, s = p.x < n.x ? 1 : -1, large = s > 0 ? X1 - n.x : n.x - X0, x = large > 60 ? n.x + s * Math.min(large, 110) : n.x - s * 110; if (this.hasard() > .3) this.son('child_laugh', p, { gain: .55, rate: 1.06 }); yield* this.va(() => Math.max(X0, Math.min(X1, x)), { v: 78, s: 3 }); this.face(); }
  /** Chat : on fuit, il rattrape ; on le suit, il fuit. */
  private *chat(): Script {
    const m = this.mur, n = this.nous, p = this.petit;
    for (let q = 0; q < 7 && !this.sommeil; q += PAS) {
      const vers = Math.sign(p.x - n.x) === Math.sign(m.v) && m.v !== 0; if (m.leve) { yield* this.imite(); continue; }
      if (vers && this.loin < 46) { yield* this.echappe(); q += 1.5; continue; }
      if (!vers && this.loin > 26) { yield* this.va(() => n.x - Math.sign(n.x - p.x) * 14, { pres: 9, v: 60, stop: () => m.leve || this.sommeil || (Math.sign(p.x - n.x) === Math.sign(m.v) && m.v !== 0) }); if (this.loin < 26 && m.v === 0) { yield* this.saute(); return; } continue; }
      this.face(); if (p.anim !== 'debout' && p.anim !== 'rit') this.geste('debout'); yield 0;
    }
  }
  /** Il fait le tour de nous, tant qu'on ne bouge pas. */
  private *tourne(): Script { const m = this.mur; yield* this.va(() => this.nous.x, { pres: 14, stop: () => this.sommeil }); if (m.v || m.leve || this.sommeil) return; this.ensemble('tourne_autour'); this.son('child_laugh', this.petit, { gain: .5 }); yield* this.attendre(4.8, () => m.pousse !== 0 || m.leve || this.sommeil); this.ensemble(null); }
  /** Il nous saute au cou. */
  private *saute(): Script {
    const m = this.mur; yield* this.va(() => this.nous.x, { pres: 18, stop: () => this.sommeil }); if (m.leve || this.sommeil) return; this.nous.facing = this.petit.x < this.nous.x ? -1 : 1; m.lache(); this.ensemble('saute_au_cou'); this.son('child_two', this.petit, { takes: [1, 2], gain: .8 });
    yield* this.attendre(3.2, () => this.sommeil); this.ensemble(null); this.geste('debout'); m.reprend('debout');
  }
  /** Là-haut. On marche, on court avec lui ; il redescend quand il veut. */
  private *epaules(): Script {
    const m = this.mur; yield* this.va(() => this.nous.x, { pres: 10, stop: () => m.pousse !== 0 || this.sommeil }); if (m.pousse || m.leve || this.sommeil) return; m.lache(); this.ensemble('epaules'); yield 2.5; this.son('child_laugh', this.petit, { gain: .8 });
    this.allure({ marche: 'epaules_marche', repos: 'epaules', galop: 'epaules_court' }); m.reprend('epaules');
    for (let q = 0, rit = 3; q < 13 && !this.sommeil; q += PAS) { this.ensemble(m.v ? (this.nous.anim === 'epaules_court' ? 'epaules_court' : 'epaules_marche') : 'epaules'); if (!m.v && this.nous.anim === 'epaules' && this.nous.animTime < 2.4) this.nous.animTime = 2.4; if ((rit -= PAS) < 0 && m.v) { rit = 4 + 3 * this.hasard(); this.son('child_laugh', this.petit, { gain: .6 }); } yield 0; }
    m.lache(); this.ensemble('pose_a_terre'); yield 1.7; this.ensemble(null); this.allure(null); this.geste('debout'); m.reprend('debout');
  }
  /** Main dans la main. */
  private *main(premier = false): Script {
    const m = this.mur; if (!premier) { yield* this.va(() => this.nous.x + this.nous.facing * 14, { pres: 8, anim: 'marche', v: 26, stop: () => m.leve || this.sommeil }); if (m.leve || this.sommeil) return; }
    this.allure({ marche: 'marche_main', repos: 'debout_main' }); m.x0 = X0; m.x1 = X1; this.ensemble('debout_main'); m.reprend('debout_main'); this.acte = 'joue';
    for (let q = 0, pousse = 0; q < (premier ? 16 : 9) && pousse < 4 && !this.sommeil; q += PAS) { pousse = m.v ? pousse + PAS : pousse; this.ensemble(m.v ? 'marche_main' : 'debout_main'); yield 0; }
    this.ensemble(null); this.allure(null); this.geste('debout'); m.reprend('debout');
  }
  /** Deux cerfs-volants, en ombre. */
  private *cerf(): Script {
    const m = this.mur, x = this.petit.x < this.nous.x ? Math.max(X0, this.nous.x - 70) : Math.min(X1, this.nous.x + 70); yield* this.va(() => x, { anim: 'court_cerfvolant', stop: () => this.sommeil }); this.allure({ marche: 'marche', repos: 'cerfvolant' }); this.face(); this.geste('cerfvolant');
    for (let q = 0; q < 8 && !this.sommeil && !m.pousse; q += PAS) { if (!m.v && this.nous.anim !== 'cerfvolant') setAnim(this.nous, 'cerfvolant'); yield 0; }
    this.allure(null); if (this.nous.anim === 'cerfvolant') setAnim(this.nous, 'debout'); if (m.pousse && this.hasard() > .4) yield* this.va(() => (x < this.nous.x ? X0 : X1), { anim: 'court_cerfvolant', stop: () => this.loin > 120 });
  }

  // ───── ne plus rien faire ─────
  /** Il lutte. Puis il s'assoit. Puis sa tête. Chaque étape attend les secondes du joueur, pas les nôtres. */
  private *dormir(): Script {
    const m = this.mur, n = this.nous, p = this.petit, bouge = () => this.calme < .9; const cote = p.x < n.x || (p.x === n.x && n.facing < 0) ? -1 : 1; yield* this.va(() => n.x + 18 * cote, { pres: 2, v: 60, stop: bouge }); if (bouge()) return;
    this.face(); n.facing = p.x < n.x ? -1 : 1; this.geste('lutte_sommeil'); yield* this.attendre(9, () => bouge() || this.calme >= REPOS.assis); if (bouge()) { this.geste('debout'); return; }
    this.acte = 'dort'; this.vieux = this.calme; m.lache(); setAnim(n, 's_assoit'); yield 1.5; this.ensemble('assis'); this.w.flags.fond_livre = -1; yield 3; this.ensemble('paupieres'); yield () => this.calme >= REPOS.tete; this.ensemble('dort'); if (!this.fini) this.w.prepare('rond', 'eclipse');
    yield () => this.calme >= REPOS.livre; this.w.flags.fond_livre = 1; yield () => this.kLaine >= 1 && (this.w.flags.fond_livre === 2 || (this.w.flags.fond_livre === 1 && this.calme >= REPOS.fin)); if (!this.fini) { this.fini = true; this.o.fini(false); } while (true) yield 1;
  }
  /** La moindre touche. Il sourit, il se relève, un peu plus lentement. */
  private *eveiller(): Script {
    if (this.fini) return; delete this.w.flags.fond_livre; const tete = this.couple === 'dort'; this.acte = 'joue'; if (tete) { this.reveils++; this.ensemble('reveil'); this.petit.allure = 1 / (1 + .16 * this.reveils); yield 3.6 * (1 + .16 * this.reveils); }
    setAnim(this.nous, 'se_releve'); yield tete ? .9 : .5; this.ensemble(null); this.geste('debout'); yield 1; yield* this.jouer();
  }
  /** Le chien court avec eux, un peu en retard, et se couche avec eux. */
  private suivreChien(dt: number) {
    const c = this.chien!, dort = this.acte === 'dort', but = dort ? this.nous.x - this.nous.facing * 34 : this.petit.x - this.petit.facing * 30, d = but - c.x; this.dehors += dt;
    if (Math.abs(d) > (c.anim === 'court' || c.anim === 'trotte' ? 6 : 26)) { const v = Math.min(74, 20 + Math.abs(d) * 1.4), nom = v > 52 ? 'court' : 'trotte'; c.x += Math.sign(d) * v * dt; c.facing = d < 0 ? -1 : 1; if (c.anim !== nom) setAnim(c, nom); c.allure = v / (nom === 'court' ? 111 : 40); this.dehors = 0; }
    else { c.allure = 1; const nom = dort ? (this.calme > 9 ? 'dort' : 'couche') : this.dehors > 2.6 ? 'attend_assis' : 'joue'; if (c.anim !== nom) setAnim(c, nom); c.facing = this.petit.x < c.x ? -1 : 1; }
  }
}

/** L'ÉCHARPE ROUGE, la seule couleur au mur. */
export class Echarpe {
  private laine: DrawSprite[] = [];
  constructor(private w: World, private petit: Puppet) {}
  /** 0..1 : elle quitte le vêtement vide, glisse sur le sol, monte au mur, et se pose sur lui. */
  poser(k0: number) {
    const w = this.w, n = 15, f = w.flags; if (k0 <= 0) { if (this.laine.length) { w.extraSprites = w.extraSprites.filter(q => !this.laine.includes(q)); this.laine = []; } return; }
    if (!this.laine.length) { this.laine = Array.from({ length: n }, () => ({ frame: LAINE, x: 0, y: 0, z: 0 })); w.extraSprites.push(...this.laine); }
    const p = this.petit, dos = attache(p, 'epaule') ?? { x: p.x, z: 7 }, a = { x: f.fond_hx ?? 430, y: (f.fond_hy ?? 236) + 1 }, pied = { x: p.x - p.facing * 11, y: MUR + 3 }, k = k0 * k0 * (3 - 2 * k0), sol = Math.hypot(pied.x - a.x, pied.y - a.y), haut = 13, long = 22, tout = sol + haut + long;
    this.laine.forEach((q, i) => {
      const s = Math.max(0, k * tout - i * (long / (n - 1))), u = Math.min(1, s / sol), onde = Math.sin(s * .16 - i * .2) * 2.2 * Math.min(1, (1 - u) * 4);
      if (s <= sol) Object.assign(q, { x: a.x + (pied.x - a.x) * u, y: a.y + (pied.y - a.y) * u + onde, z: 0 });
      else { const v = Math.min(1, (s - sol) / haut), r = Math.max(0, s - sol - haut) / long; q.x = pied.x + (dos.x - p.facing * 4 - pied.x) * v + p.facing * 11 * r; q.y = MUR + 2; q.z = dos.z * Math.min(1, v) - 2.4 * Math.sin(r * Math.PI) + (v >= 1 ? 1 : 0); }
      q.alpha = Math.min(1, k0 * 8);
    });
  }
}
