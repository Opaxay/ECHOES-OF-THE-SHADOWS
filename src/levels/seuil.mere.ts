/**
 * LA MÈRE AU SEUIL. Tout ce qu'elle croit se lit sur son corps, jamais ailleurs. Elle ne lâche la porte que deux fois dans ce jeu.
 * `regarder()` lui donne ce qu'elle a sous les yeux ; chaque chose a sa réponse, une petite scène interrompue dès que la chose change.
 */
import type { ItemId, Puppet, SfxId } from '../core/types';
import type { Script, World } from './api';
import { PUPPET_ANIMS, setAnim } from '../puppets/index';
import { MERE_X, joue, pendant, va } from './seuil.echos';
import { PORTE_X } from './seuil.dessins';
import { PLAN, SEUIL } from './seuil.room';

const MUR = PLAN.mur, S = SEUIL.spawn;
/** Hauteur où elle cherche un visage d'enfant : le dernier trait de taille du montant. */
const VISAGE = PLAN.derniereTaille - 6;
/** Deux coups d'une même paire, et la pause franche entre deux paires, s. */
const PAIRE = .82, PAUSE = [.95, 2.6] as const;
/** Ce que l'ombre au mur lui montre. */
export type Vu =
  | { quoi: 'rien' }
  /** l'enfant ; `juste` : à sa taille, `la` : là où il frappait */
  | { quoi: 'enfant'; x: number; h: number; taille: 'petit' | 'juste' | 'grand'; la: boolean }
  /** presque lui */
  | { quoi: 'trouble' | 'sans_tete'; x: number; h: number }
  /** h : sommet de l'ombre */
  | { quoi: 'cloche' | 'demon'; x: number; h: number }
  | { quoi: 'objet'; id: ItemId; x: number; z: number; h: number }
  /** quelque chose a bougé, que le soleil mange */
  | { quoi: 'noye'; x: number; h: number }
  /** quelqu'un se tient dans la lumière, et le mur est vide */
  | { quoi: 'personne'; x: number };

/** Où elle s'arrête un instant, entre la porte et le poteau : 14 px de freinage plus loin, le bois ne la cache pas. */
const ARRET = 630, PAS = 1 / 60;

const cle = (v: Vu) => v.quoi === 'enfant' ? `enfant ${v.taille} ${v.la}` : v.quoi === 'objet' ? `objet ${v.id}` : v.quoi;
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Elle retient son souffle. À genoux, elle se relève d'abord, le temps que ça prend. */
export const fige = (p: Puppet, depuis = 0) => { setAnim(p, 'se_fige', { depuis, relance: true, fondu: p.anim === 'caresse' ? .9 : undefined }); };

export class Mere {
  readonly p: Puppet;
  /** 0..1 : elle le reconnaît */
  croit = 0;
  /** 0..1 : la terreur ; à 1 elle s'arrache */
  peur = 0;
  /** elle l'a touché : il ne manque plus que lui */
  touche = false;
  /** l'issue est jouée, la mise en scène la tient */
  menee = false;
  /** réfugiée dans l'âtre */
  tapie = false;
  /** elle arrive sur les cendres : il y dormait encore des braises */
  attise = false;
  /** présence, atténuée pendant les souvenirs */
  presence = 1;
  private vu: Vu = { quoi: 'rien' }; private nom = 'rien'; private attendu = 'rien'; private depuis = 0;
  private stop: (() => void) | null = null; private occupe = false; private repos = 9; private tour = 0;
  /** dernière fois que chaque scène a été jouée : la seconde fois, elle écourte */
  private souvenir = new Map<string, number>();
  private fond = { yeux: .3, peur: 0 };
  /** elle glisse le long de la porte pour être à portée de main ; de lui, à un bras presque tendu : plus près, les deux ne font qu'une tache */
  private place = MERE_X;
  private coups = { n: 0, t: 0, ecarts: [] as number[] };
  /** elle a quitté la porte, un moment, d'elle-même : rien ne la distrait */
  private absente = false; private saluee = false;

  constructor(private w: World) { this.p = w.puppet('mere', { kind: 'mere', x: MERE_X, screenId: 'mur', anim: 'tient_porte', facing: 1, eyes: .3 }); }

  /** Le monde recule quand elle le touche. Il ne reste que nos pas, et nos doigts sur le bois. */
  private tu = false;
  private taire() { if (!this.tu) { this.tu = true; this.w.audio.hush?.({ depth: .4, fade: 3.5, keep: ['corps', 'knock', 'shutter', 'bell', 'echo_in'] }); } }
  private rouvrir() { if (this.tu) { this.tu = false; this.w.audio.hush?.(null, 3); } }
  private son(id: SfxId, gain = 1, rate = 1) { this.w.audio.sfx(id, { x: this.p.x, y: MUR, gain, rate }); }
  private regarde(x: number, z: number) { this.p.lookAt = { x, z }; }
  /** Joue une réponse. La précédente s'arrête net : on change d'avis d'un regard. */
  jouer(s: Script) {
    this.stop?.(); this.occupe = true; const moi = this;
    this.stop = this.w.run((function* (): Script { yield* s; moi.occupe = false; moi.repos = 5; })());
  }
  private *tenir(depuis = 0): Script { this.p.lookAt = undefined; if (this.p.anim !== 'tient_porte') joue(this.p, 'tient_porte', depuis); this.p.facing = 1; }

  // ───── chaque chose a sa réponse ─────
  private *repond(v: Vu, encore: boolean): Script {
    const p = this.p;
    switch (v.quoi) {
      case 'rien': yield* this.tenir(1); return;
      case 'sans_tete':
        // le manteau est vide
        this.regarde(v.x, VISAGE); yield .5; joue(p, 'detourne_visage'); p.lookAt = undefined; this.son('mother_breath', .9); this.fond.peur = .4; yield 3.4; yield* this.tenir(2); if (encore) return;
        yield 2.2; this.regarde(v.x, VISAGE); yield 1.1; joue(p, 'tourne_tete', .6); p.lookAt = undefined; this.son('mother_sob', .35); yield 3; yield* this.tenir(3); return;
      case 'trouble':
        this.fond.yeux = .7; joue(p, 'tourne_tete', 1); this.regarde(v.x, VISAGE); yield 2.2; yield* this.tenir(1); this.regarde(v.x, VISAGE); yield 1.6; p.lookAt = undefined; return;
      case 'enfant': yield* v.taille !== 'juste' ? this.mesure(v.x, v.h) : v.la ? this.reconnait() : this.ailleurs(v.x); return;
      case 'cloche': case 'demon':
        this.fond.yeux = .9; this.regarde(v.x, Math.min(96, v.h * .7)); this.son('mother_breath', 1, 1.2); yield .7; joue(p, 'pousse_fort'); for (;;) { yield 2.6; if (this.peur < .3) this.son('mother_breath', .7, 1.25); }
      case 'noye':
        // elle a senti quelque chose. Elle cherche, et la lumière lui fait mal.
        joue(p, 'tourne_tete', .8); this.fond.yeux = .6; this.regarde(v.x, VISAGE); yield 1.6; this.regarde(PLAN.volets.x0 + 14, 70); this.fond.yeux = .1; this.son('mother_breath', .5); yield 1.7; yield* this.tenir(2); return;
      case 'personne':
        // de la lumière, quelqu'un, et rien sur le mur
        joue(p, 'tourne_tete', .8); this.fond.yeux = 1; this.regarde(v.x, 34); yield 1.5; this.regarde(v.x, 10); yield .9; this.regarde(v.x, 52); this.son('mother_breath', .8, 1.1); this.fond.peur = .3; yield 1.4; joue(p, 'pousse_fort'); p.lookAt = undefined; yield 2; yield* this.tenir(1); return;
      case 'objet': yield* this.objet(v, encore);
    }
  }
  private *objet(v: Extract<Vu, { quoi: 'objet' }>, encore: boolean): Script {
    const p = this.p, voir = () => { this.regarde(v.x, borne(v.z + v.h / 2, 4, 90)); };
    switch (v.id) {
      case 'balle':
        joue(p, 'tourne_tete', .7); voir(); this.fond.yeux = .9; yield encore ? .9 : 1.7; joue(p, 'detourne_visage'); p.lookAt = undefined; this.son('mother_sob', .45); yield 3.3; yield* this.tenir(3); return;
      case 'cerfvolant':
        joue(p, 'se_fige'); this.fond.yeux = 1; voir(); this.son('mother_breath', .6, .85); yield encore ? 1.4 : 3.2; yield* this.tenir(1); voir(); yield 2.4; p.lookAt = undefined; return;
      case 'bois_cerf':
        // elle connaît ces bois : ils sont au-dessus de l'âtre depuis toujours
        joue(p, 'tourne_tete', .9); voir(); this.fond.peur = .25; yield 1.1; this.regarde(S.bois_cerf!.x, 72); yield 1.4; voir(); yield .8; this.fond.peur = 0; yield* this.tenir(2); return;
      case 'seau':
        // de l'eau. Il avait soif, le dernier soir.
        joue(p, 'tourne_tete', .9); voir(); yield 1.3; this.regarde(PORTE_X + 10, 18); yield 1.5; joue(p, 'detourne_visage', .5); p.lookAt = undefined; this.son('mother_breath', .7, .9); yield 2.4; yield* this.tenir(2); return;
      case 'chaise':
        joue(p, 'tourne_tete', .7); voir(); yield 1.3; this.regarde(PLAN.place.x, 20); this.fond.yeux = .7; yield 2; p.lookAt = undefined; if (!encore) this.son('mother_sob', .3); yield* this.tenir(3); return;
      default: voir(); this.fond.yeux = .55; yield 1.2; p.lookAt = undefined;
    }
  }
  /** Bien lui, mais pas à sa taille : elle cherche le visage où il devrait être. */
  private *mesure(x: number, h: number): Script {
    const p = this.p, tete = borne(h - 7, 6, 96); this.fond.yeux = .9; joue(p, 'se_fige'); this.regarde(x, VISAGE); yield 1.2; this.regarde(x, tete); this.son('mother_breath', .6); yield 1.3; this.regarde(x, VISAGE); yield 1.1;
    joue(p, 'tourne_tete', 1); this.regarde(x, tete); this.fond.yeux = .5; yield 1.3; if (h > VISAGE) this.fond.peur = .2; yield* this.tenir(1);
  }
  /** Lui, mais pas derrière la porte. Il ne peut pas être ici. */
  private *ailleurs(x: number): Script {
    const p = this.p; this.fond.yeux = 1; joue(p, 'se_fige'); this.regarde(x, VISAGE); yield 1.8; this.regarde(PORTE_X + 10, 20); yield 1.2; this.regarde(x, VISAGE); yield 1.2; this.fond.peur = .3; joue(p, 'pousse_fort'); this.regarde(PORTE_X + 10, 20); this.son('mother_breath', .9, 1.15); yield 2.8; yield* this.tenir(1);
  }
  /** Le moment où elle cesse de pousser. */
  private *reconnait(): Script {
    const p = this.p, ici = () => { const v = this.vu; if (v.quoi === 'enfant') this.regarde(v.x - 4, borne(v.h - 8, 18, 30)); }; this.fond.peur = 0; this.fond.yeux = 1;
    joue(p, 'se_fige'); ici(); if (this.vu.quoi === 'enfant') this.place = borne(this.vu.x - 25, MERE_X - 20, MERE_X + 10); yield 1.1; this.son('belief_rise', .8); yield 1.3; this.son('mother_breath', .8, .8); yield .9;
    // la main d'abord. Puis tout le reste.
    joue(p, 'caresse'); ici(); this.taire(); yield 2.6; this.touche = true; yield 9;
    // qui ne frappe pas n'est pas puni : elle finit par pleurer, et la maison revient avec elle
    this.rouvrir(); this.son('mother_sob', .6);
    for (;;) { ici(); yield 5.4; this.son('mother_sob', .28, .95); ici(); yield 4.2; this.son('mother_breath', .5, .85); }
  }

  // ───── ce qu'on lui fait entendre ─────
  /** Un coup à la porte. Rend vrai au troisième, quand c'est lui qui frappe. */
  frappe(): boolean {
    if (this.absente) return false; const c = this.coups, p = this.p, ecart = this.w.time - c.t; c.n = ecart < 3.4 ? c.n + 1 : 1; c.t = this.w.time; c.ecarts = [...c.ecarts.slice(-2), ecart];
    if (this.vu.quoi === 'enfant' && this.vu.la && this.vu.taille === 'juste' && this.croit > .5) {
      if (!this.touche) { this.regarde(PORTE_X + 10, 18); return false; }
      const x = this.vu.x, h = this.vu.h, n = c.n, moi = this; if (n >= 3) return true; this.taire();
      this.jouer((function* (): Script {
        moi.regarde(PORTE_X + 11, 17); if (n === 1) { fige(p); moi.fond.yeux = 1; yield 1.3; } else yield .9;
        moi.regarde(x, h - 8); yield 3; moi.rouvrir(); joue(p, 'caresse', .3); moi.son('mother_sob', .5); for (;;) { yield 6; moi.son('mother_sob', .3); }
      })()); return false;
    }
    // frapper sans qu'il soit là, c'est rejouer ce soir-là
    const [a, b, d] = c.ecarts; if (c.n >= 4 && a! <= PAIRE && b! >= PAUSE[0] && b! <= PAUSE[1] && d! <= PAIRE) { this.jouer(this.deuxDeux()); return false; }
    const fort = c.n >= 3, moi = this; this.fond.peur = Math.min(.55, .15 * c.n);
    this.jouer((function* (): Script {
      joue(p, p.anim.startsWith('pousse_') ? 'pousse_encore' : 'pousse_fort'); p.lookAt = undefined; if (c.n === 1) moi.son('mother_breath', .9, 1.15); else if (fort) moi.son('mother_sob', .7); yield fort ? 4.6 : 2.4;
      if (fort) { joue(p, 'tourne_tete'); yield 3; } moi.fond.peur = 0; yield* moi.tenir(3);
    })()); return false;
  }
  /** Deux coups, un temps, deux coups. Un seul homme frappait comme ça. Elle va jusqu'à la troisième place, y pose la main, et revient, plus fort que jamais. */
  private *deuxDeux(): Script {
    const p = this.p; this.absente = true;
    try {
      p.lookAt = undefined; this.fond = { yeux: .9, peur: 0 }; joue(p, 'sursaute_regarde'); this.son('mother_breath', .8, .8); yield 3.4; p.facing = -1; joue(p, 'debout'); this.regarde(PLAN.niche.x, PLAN.niche.z0 + 14); yield 1.7;
      yield* va(p, PLAN.place.x + 17); joue(p, 'caresse', .4); this.regarde(PLAN.place.x, 24); yield 3; this.son('mother_voice', .35, .9); yield 2.6;
      p.lookAt = undefined; setAnim(p, 'debout', { fondu: 1 }); yield 1.2; yield* va(p, MERE_X); p.facing = 1; joue(p, 'pousse_fort'); this.fond.peur = .4; this.son('mother_sob', .7); yield 7.5; this.fond = { yeux: .3, peur: 0 }; yield* this.tenir(2);
    } finally { this.absente = false; }
  }
  /** Quelqu'un lève une lampe, deux fois. Elle tourne la tête. Une seule fois. */
  salue(x: number) {
    if (this.saluee || this.menee || this.absente || this.touche || this.vu.quoi !== 'rien') return; this.saluee = true; const moi = this;
    this.jouer((function* (): Script { yield .5; joue(moi.p, 'tourne_tete', .4); moi.fond.yeux = .9; moi.regarde(x, 34); yield 3.4; moi.fond.yeux = .3; yield* moi.tenir(2); })());
  }
  /** Une cloche, dans cette maison, ne veut dire qu'une chose. */
  cloche() {
    if (this.menee || this.absente) return; this.rouvrir(); const p = this.p, moi = this; if (this.touche || this.vu.quoi === 'cloche' || this.vu.quoi === 'demon') { this.p.dread = Math.max(this.p.dread, .5); return; }
    this.jouer((function* (): Script { joue(p, 'pousse_fort'); p.lookAt = undefined; moi.fond.peur = .6; moi.son('mother_breath', .9, 1.25); yield 2.8; moi.fond.peur = .1; yield* moi.tenir(2); yield 1.5; moi.fond.peur = 0; })());
  }
  /** Volets, objets qui tombent : elle tressaille vers le bruit. */
  tressaille(x: number, z: number) {
    if (this.menee || this.touche || this.occupe) return; const p = this.p, moi = this;
    this.jouer((function* (): Script { joue(p, 'tourne_tete', .9); p.dread = Math.max(p.dread, .35); moi.regarde(x, z); yield 1.8; yield* moi.tenir(1); })());
  }

  // ───── au fil du temps ─────
  update(dt: number, v: Vu, ferme: boolean) {
    const p = this.p; p.alpha += (this.presence - p.alpha) * Math.min(1, dt * 2.6); p.lisere = borne((p.lisere ?? 0) + (this.touche ? dt / .9 : -dt / .7), 0, .7); if (this.menee) return;
    if (this.absente) { p.dread += (this.fond.peur - p.dread) * Math.min(1, dt * 3); p.eyes += (this.fond.yeux - p.eyes) * Math.min(1, dt * 3); return; }
    p.x += (this.place - p.x) * Math.min(1, dt * 2.4);
    this.vu = v; const c = cle(v), grave = v.quoi === 'cloche' || v.quoi === 'demon', lui = v.quoi === 'enfant' && v.la && v.taille === 'juste';
    if (c !== this.attendu) { this.attendu = c; this.depuis = 0; } else this.depuis += dt;
    // une ombre qu'on déplace n'est encore rien : elle attend qu'elle se pose
    if (c !== this.nom && this.depuis > (grave ? .2 : c === 'rien' || lui ? .35 : .55)) {
      const perdu = this.touche || this.croit > .6; this.nom = c; const t = this.souvenir.get(c) ?? -99, encore = this.w.time - t < 45; this.souvenir.set(c, this.w.time); this.fond = { yeux: ferme ? .45 : .3, peur: 0 }; this.touche = false; this.place = MERE_X;
      this.jouer(perdu ? this.perd(v) : this.repond(v, encore));
    }
    this.croit = borne(this.croit + (lui ? dt / 1.6 : -dt * 1.2), 0, 1);
    // la peur suit la taille, et ne redescend pas aussi vite qu'elle monte
    const seuil = this.w.threshold(PLAN.terreur, 'peur'), monte = grave ? borne((v.h - 26) / (seuil - 26), 0, 1) : 0; if (grave && v.h >= seuil) this.peur = Math.min(1, this.peur + dt / 1.2); else this.peur += (monte * .7 - this.peur) * Math.min(1, dt * (monte * .7 > this.peur ? 2 : .8));
    p.dread += (Math.max(this.fond.peur, this.peur * .9) - p.dread) * Math.min(1, dt * 3); p.eyes += (Math.max(this.fond.yeux, this.peur) - p.eyes) * Math.min(1, dt * 3);
    if (!this.occupe && v.quoi === 'rien') this.attendre(dt);
  }
  /** Il était là, et il n'y est plus. */
  private *perd(v: Vu): Script {
    const p = this.p; this.rouvrir(); this.son('belief_break', .8); this.fond = { yeux: 1, peur: .5 }; fige(p, .3); yield 1; this.son('mother_breath', 1, 1.1); this.regarde(PORTE_X + 12, 24); yield 1.2; this.regarde(PORTE_X - 8, 24); yield .8;
    joue(p, 'pousse_fort'); p.lookAt = undefined; this.son('mother_sob', .7); yield 3.4; this.fond.peur = .15; yield* this.tenir(3); if (v.quoi !== 'rien') { yield 1; yield* this.repond(v, true); }
  }
  /** Rien ne se passe. Elle écoute, elle regarde sous la porte, elle murmure. On dirait qu'elle attend quelqu'un. */
  private attendre(dt: number) {
    if ((this.repos -= dt) > 0) return; const p = this.p, moi = this, n = this.tour++ % 4; this.repos = 9;
    this.jouer((function* (): Script {
      if (n === 0) { moi.regarde(PORTE_X + 6, 1); moi.son('mother_breath', .35, .85); yield 3.4; p.lookAt = undefined; }
      else if (n === 1) { moi.w.audio.sfx('mother_voice', { x: p.x, y: MUR, gain: .32, rate: .92, takes: [5, 6] }); yield 4; }
      else if (n === 2) { joue(p, 'tourne_tete'); yield 3.3; yield* moi.tenir(4); }
      else { moi.regarde(PLAN.place.x, 24); moi.fond.yeux = .5; yield 2.6; p.lookAt = undefined; moi.fond.yeux = .35; }
    })());
  }

  // ───── les deux seules façons d'ouvrir ─────
  /** L'issue commence : plus rien d'autre ne la commande. */
  mener() { this.tu = false; this.stop?.(); this.stop = null; this.menee = true; this.p.dread = 0; }
  /** Elle s'arrache à la porte et court jusqu'à l'âtre. Entre les deux, en pleine vue, elle se retourne. */
  *fuir(): Script {
    const p = this.p; this.touche = false; joue(p, 'hurle'); p.eyes = 1; p.dread = 1; yield 1; p.lookAt = undefined; yield* this.court(ARRET); joue(p, 'freine'); yield .56;
    // elle a lâché la porte
    p.facing = 1; joue(p, 'recule'); this.regarde(PORTE_X, 60); yield 1.1; this.regarde(PORTE_X, 24); yield .7; joue(p, 'hurle', .4); yield .9; p.lookAt = undefined;
    // le fond de l'âtre est plus loin que le mur : elle y rapetisse derrière le jambage, sans qu'on la voie changer
    const w = this.w, fond = S.mere_atre!.x - 6; w.run((function* (): Script { yield () => p.x < PLAN.atre.x1 + 8; const x = p.x, z = p.z, e = p.scale; while (p.x > PLAN.atre.bouche.x1 - 10) { const k = borne((x - p.x) / (x - PLAN.atre.bouche.x1 + 10), 0, 1); p.scale = e + (.78 - e) * k; p.z = z + (8 - z) * k; yield 0; } p.scale = .78; p.z = 8; })());
    this.attise = true; yield* this.court(fond + 16); this.tapie = true; joue(p, 'se_terre'); yield .46; this.son('brazier_out', .5, .8); w.burst('ash', { x: p.x, y: PLAN.atre.avant, z: 12 }, 14); yield .5; const x0 = p.x; p.facing = 1; w.run(pendant(.5, k => { p.x = x0 + (fond - x0) * k; })); yield .5; this.terrer();
  }
  /** Elle court, de l'élan à la dernière foulée : toujours un nombre entier d'appuis, pour que le geste suivant la prenne sur le bon pied. */
  private *court(x: number): Script {
    const p = this.p, moi = this, d = x > p.x ? 1 : -1, fuit = PUPPET_ANIMS.mere.fuit!; p.facing = d; joue(p, 's_elance'); this.w.run((function* (): Script { while (p.anim === 's_elance' || p.anim === 'fuit') { moi.son('step_cloth', .8, 1.3); moi.son('step_wood', .5, 1.35); yield fuit.duree / 2; } })()); yield .62; joue(p, 'fuit');
    const demis = Math.max(1, Math.round(Math.abs(x - p.x) / (fuit.vitesse! * fuit.duree / 2))), v = (x - p.x) / (demis * fuit.duree / 2) * PAS; for (let t = 0; t < demis * fuit.duree / 2 - PAS / 2; t += PAS) { p.x += v; yield 0; }
  }
  /** Tapie au fond du foyer, derrière ce qu'elle y a brûlé. */
  terrer() { const p = this.p; this.tapie = true; Object.assign(p, { x: S.mere_atre!.x - 6, z: 8, facing: 1, scale: .78, eyes: .5, dread: .8, alpha: 1 }); joue(p, 'tapie'); }
}
