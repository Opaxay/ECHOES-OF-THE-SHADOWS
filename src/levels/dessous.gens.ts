/**
 * Ceux de la petite maison, quand la lampe leur rend leur taille. Leurs places sont celles des figurines (MAISON, src/art/models/dessous.ts) :
 * la lampe les porte au mur, et ils y vivent tant qu'elle ne bouge pas.
 */
import { MAISON } from '../art/models/dessous';
import type { DrawSprite, Puppet, Vec3 } from '../core/types';
import type { Script, World } from './api';
import { attache, PUPPET_ANIMS } from '../puppets';
import { battant, echarpe, FLOTTE, LANTERNE, siege } from './dessous.dessins';
import { DESSOUS_GEO as G } from './dessous.room';
import { joue, pendant, va } from './seuil.echos';

const N = G.nord, D = G.maison.y - N;
/** L'image que la lampe fait de la maison : son milieu au mur, son plancher, et combien de fois elle est plus grande. null : la lampe n'est pas devant. */
export interface Image { x: number; z: number; k: number }
export function image(l: Vec3): Image | null { const d = l.y - N; if (d < D + 6) return null; const k = d / (d - D); return { x: l.x + (G.maison.x - l.x) * k, z: l.z + (G.maison.z + MAISON.sol - l.z) * k, k }; }
/** À cette taille-là, ils ont la nôtre. Il faut aussi qu'elle ne couvre pas la porte : c'est là qu'ils regardent. */
export const vraie = (i: Image | null): i is Image => !!i && i.k > 2.1 && i.k < 4.3 && i.x > G.maison.x - 84 && i.x + (MAISON.l + 1) * i.k < G.porte.x + 4;

export type Nom = 'dame' | 'petit' | 'chien';
export const NOMS: readonly Nom[] = ['dame', 'petit', 'chien'];
/** Ce que l'ombre du bois a de plus que celle des murs : eux trois, sur la chaise un bout de bois qui n'est personne (il s'efface quand elle s'éveille, et la chaise est vide) ; et deux choses que la famille tient elle-même : leur porte, qui reste close jusqu'à ce qu'on l'ouvre, et la chaise vide. */
export type Morceau = Nom | 'vide' | 'porte' | 'chaise'; export const MORCEAUX: readonly Morceau[] = [...NOMS, 'vide', 'porte', 'chaise'];
const PLACE: Record<Nom, number> = { dame: MAISON.dame, petit: MAISON.enfant, chien: MAISON.chien }, REPOS: Record<Nom, string> = { dame: 'veille_assise', petit: 'cerf_volant', chien: 'attend_assis' };
/** À qui est ce morceau d'ombre, en mesures de la maison : le cerf-volant, au-dessus du chien, est au petit. */
export const aQui = (x: number, z: number): Morceau => x < MAISON.table ? 'dame' : x < MAISON.chaise + 4 ? (z < MAISON.siege || x > MAISON.chaise + 1.6 ? 'chaise' : 'vide') : x > MAISON.porte - .9 ? 'porte' : x > MAISON.enfant + 1.8 && z < 9.4 ? 'chien' : 'petit';
/** Le cerf-volant d'abord, puis le chien ; elle, en dernier : ces deux-là, on les a déjà vus ensemble, et il faut les reconnaître avant de regarder le reste. s */
const NAIT: Record<Nom, number> = { petit: 0, chien: .9, dame: 2.1 }, FONDU = .5;
/** Le pas de leur porte, dehors ; en mesures de la maison, comme ce qui suit. */
const DEHORS = MAISON.porte + 5.6;
/** Où ils jouent : le chien sous le cerf-volant ; le bout de leur course, devant la table ; d'où le petit regarde la chaise vide ; le chien assis devant elle ; et contre leur porte. */
const SOUS = MAISON.chien + 1.2, LOIN = MAISON.dame + 6.4, ICI = MAISON.enfant - .6, DEVANT = MAISON.chaise + 5.6, SEUIL = MAISON.porte - 4.4;
/** On frappe une fois : combien de temps ils écoutent. Un second coup, tant qu'ils écoutent, est le second. s */
const ECOUTE = 3.4, /** notre ombre n'a fait que passer : ils y croient encore, s */ CROIT = 2.6, /** la chaise, tirée : de combien, en mesures de la maison */ TIREE = 1.7;
/** Dans sa veille, l'instant où elle se réveille en sursaut, s : c'est assise qu'elle regarde la porte. */
const EVEIL = 8.02;
export class Famille {
  /** 0 du bois .. 1 quelqu'un */ vif = 0; occupe = false; /** tous à table : la chaise n'est plus vide */ attables = false; /** notre ombre, chez eux */ private nous: Puppet | null = null; private lampe: DrawSprite | null = null; private huis: DrawSprite | null = null; /** 0 le vent tient encore son écharpe .. 1 la porte est fermée */ private abri = 0; /** ce qu'il en reste quand ils s'en vont */ private reste = 1;
  private p: Partial<Record<Nom, Puppet>> = {}; private im: Image | null = null; /** s depuis que la lampe les a trouvés */ private age = 0; /** où ils sont, en mesures de la maison */ private u: Record<Nom, number> = { ...PLACE };
  /** ce qu'ils font, et ce qui les tient : leurs jeux ; notre ombre sur leur mur, ou à leur porte ; un coup frappé */ private etat: 'jeu' | 'ombre' | 'seuil' | 'coup' = 'jeu'; private fait: Script | null = null; private attend: number | (() => boolean) = 0; private lui = 0; /** `age` jusqu'où ils n'ont d'yeux que pour elle, même si elle n'a fait que passer */ private tard = 0;
  private chaise: DrawSprite | null = null; /** 0 à sa place .. 1 tirée */ private tiree = 0;
  constructor(private w: World) {}
  private son(id: Parameters<World['audio']['sfx']>[0], x: number, gain: number, rate = 1) { this.w.audio.sfx(id, { x, y: N, gain, rate }); }
  get la() { return this.vif > .5; }
  /** 0 encore en bois .. 1 quelqu'un : chacun son tour. */
  ne(id: Morceau) { return id === 'porte' || id === 'chaise' ? 0 : Math.min(this.vif, Math.max(0, Math.min(1, (this.age - NAIT[id === 'vide' ? 'dame' : id]) / FONDU))); }
  naitre(i: Image) {
    this.im = i; this.u = { ...PLACE }; const mk = (id: Nom, kind: Puppet['kind'], facing: 1 | -1) => { this.p[id] = this.w.puppet(id, { kind, x: this.x(id), z: i.z, screenId: 'loge', scale: this.taille, facing, anim: REPOS[id], alpha: 0 }); };
    mk('dame', 'mere', 1); mk('petit', 'enfant', 1); mk('chien', 'chien', 1); this.age = this.tiree = 0; this.faire('jeu', this.jouer(true));
    // une bourrasque : c'est lui qui bouge le premier. Le chien est encore assis comme on l'a taillé
    joue(this.p.petit!, REPOS.petit, 2); joue(this.p.chien!, 'attend_assis'); this.son('child_laugh', this.x('petit'), .3, 1.05);
  }
  partir() { for (const id of ['dame', 'petit', 'chien', 'nous'] as const) this.w.removePuppet(id); this.w.extraSprites = this.w.extraSprites.filter(q => q !== this.lampe && q !== this.huis && q !== this.chaise); this.lampe = this.huis = this.chaise = null; this.fait = null; this.etat = 'jeu'; this.p = {}; this.nous = null; this.occupe = this.attables = false; this.abri = 0; this.vif = 0; this.reste = 1; this.im = null; }
  /** Leur plancher au mur, son bout du côté de la porte, et leur taille : ce qu'il faut pour se mettre à leur hauteur. */
  get seuil() { const i = this.im; return i && { x: i.x + (MAISON.l + 1) * i.k, z: i.z, taille: this.taille }; }
  /** Leur porte, `k` ouverte (0 : close). Elle est de l'ombre des murs : même noir, même pas. */
  huisser(k: number) {
    const i = this.im; if (!i) return; const h = Math.round((MAISON.mur - 3.4) * i.k) - Math.round(MAISON.sol * i.k); if (!this.huis) { this.huis = { frame: battant(0, 1, h, 3), x: 0, y: N + .4, z: 0 }; this.w.extraSprites.push(this.huis); }
    this.huis.frame = battant(k, Math.round(8.6 * i.k), h, Math.max(2, Math.round(1.1 * i.k))); this.huis.x = Math.round(i.x + (MAISON.porte + .6) * i.k) - 1; this.huis.z = Math.round(i.z);
  }
  /** La chaise vide. Tirée, elle racle un peu et son dossier part en arrière. */
  private asseoir(dt: number, but: number) {
    const i = this.im; if (!i) return; const av = this.tiree; this.tiree = av < but ? Math.min(but, av + dt * 2.6) : Math.max(but, av - dt * 1.8); if (!this.chaise) { this.chaise = { frame: siege(i.k, 0), x: 0, y: N + .4, z: 0 }; this.w.extraSprites.push(this.chaise); }
    const k = this.tiree, d = k * k * (3 - 2 * k); this.chaise.frame = siege(i.k, k > av ? 2 : k < av ? -1 : 0); this.chaise.x = Math.round(i.x + (MAISON.chaise + TIREE * d) * i.k); this.chaise.z = Math.round(i.z); this.chaise.alpha = this.vif;
  }
  private get taille() { return (this.im?.k ?? 2.9) / 2.9 * .86; }
  private x(id: Nom) { return this.im!.x + this.u[id] * this.im!.k; }
  /** Le temps d'un geste : `s` secondes, ou jusqu'à ce que. Un autre le remplace, et celui-là ne reprend pas. */
  private faire(etat: Famille['etat'], s: Script) { this.etat = etat; this.fait = s; this.attend = 0; }
  private avancer(dt: number) {
    if (typeof this.attend === 'function') { if (!this.attend()) return; } else if ((this.attend -= dt) > 0) return;
    const r = this.fait?.next(); if (r && !r.done) this.attend = r.value; else this.fait = null;
  }
  /** `lui` : où est, au mur, celui que la lampe dessine chez eux, ou à leur porte (`seuil`). */
  update(dt: number, i: Image | null, lui: number | null, seuil = false) {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.vif = Math.max(0, Math.min(1, this.vif + (i ? dt / FONDU : -dt / .25))); this.age += dt; if (this.occupe || lui !== null || this.etat === 'coup') this.age = Math.max(this.age, NAIT.dame);
    for (const id of NOMS) this.p[id]!.alpha = this.ne(id) * this.reste; if (this.huis) this.huis.alpha = this.vif; if (this.attables) for (const q of [this.nous, this.lampe]) if (q) q.alpha = this.vif; if (this.vif <= 0) { this.partir(); return; }
    // on la lui a tirée ; elle ne revient à la table qu'avec lui
    this.asseoir(dt, this.nous ? (this.nous.anim === 's_attable' || this.attables ? 0 : 1) : this.etat === 'ombre' || this.etat === 'seuil' ? 1 : 0); if (this.occupe) return;
    if (i) { this.im = i; for (const [id, q] of Object.entries(this.p) as [Nom, Puppet][]) { q.x = this.x(id); q.z = i.z; q.scale = this.taille; } }
    const etat = lui === null ? null : seuil ? 'seuil' : 'ombre'; if (lui !== null) { this.lui = lui; if (this.etat !== 'ombre' && this.etat !== 'seuil') this.tard = this.age + CROIT; } const encore = this.age < this.tard && (this.etat === 'ombre' || this.etat === 'seuil');
    if (etat && etat !== this.etat && this.etat !== 'coup') this.faire(etat, this.suivre(etat)); else if (!etat && !encore && (this.etat === 'ombre' || this.etat === 'seuil')) this.faire('jeu', this.rappeler()); else if (!this.fait) this.faire('jeu', this.jouer(false));
    this.avancer(dt); this.regarder(dame, petit, chien, i);
  }
  /** Où vont leurs yeux : notre ombre, la porte où l'on a frappé, le petit qui court, ou la chaise. */
  private regarder(dame: Puppet, petit: Puppet, chien: Puppet, i: Image | null) {
    const im = this.im!, z = i ? i.z + 40 : 80, vers = this.etat === 'coup' ? G.porte.x : this.etat !== 'jeu' ? this.lui : null; if (vers !== null) { for (const q of [dame, petit, chien]) q.lookAt = { x: vers, z }; return; }
    const vide = { x: im.x + MAISON.chaise * im.k, z: im.z + 12 * im.k }, pose = chien.anim === 'attend_assis' && this.u.chien < MAISON.enfant; dame.lookAt = petit.anim === 'court_cerfvolant' || petit.anim === 'rit' ? { x: petit.x, z: im.z + 14 * im.k } : vide; if (pose) { chien.lookAt = vide; petit.lookAt = vide; } else { delete chien.lookAt; delete petit.lookAt; }
  }
  /** Quelqu'un des deux va quelque part chez eux, à l'allure de son geste. */
  private *aller(id: 'petit' | 'chien', u: number, anim: string): Script {
    const q = this.p[id]!, cap = u > this.u[id] ? 1 : -1; if (Math.abs(u - this.u[id]) < .3) return; joue(q, anim, 0, cap); const v = Math.abs(PUPPET_ANIMS[q.kind][anim]!.vitesse ?? 40) * this.taille / this.im!.k / 60;
    for (;;) { this.u[id] = cap > 0 ? Math.min(u, this.u[id] + v) : Math.max(u, this.u[id] - v); if (this.u[id] === u) return; yield 0; }
  }
  /** Le chien, pendant que le petit fait autre chose. */
  private *ensemble(a: Script, b: Script): Script { const l = [{ s: a, t: 0 as number | (() => boolean), fini: false }, { s: b, t: 0 as number | (() => boolean), fini: false }]; for (;;) { for (const q of l) { if (q.fini) continue; if (typeof q.t === 'function') { if (!q.t()) continue; } else if ((q.t -= 1 / 60) > 0) continue; const r = q.s.next(); if (r.done) q.fini = true; else q.t = r.value; } if (l.every(q => q.fini)) return; yield 0; } }
  /**
   * Leur soirée. Le cerf-volant au bout de sa ficelle, le chien qui saute après ; puis on court, et il vole derrière : c'est un jeu, personne n'est attendu là-dedans.
   * Quand il retombe, les deux se tournent vers la chaise vide, un moment. Et l'on rejoue.
   */
  private *jouer(debut: boolean): Script {
    const petit = this.p.petit!, chien = this.p.chien!, moi = this;
    if (debut) { yield () => this.age > NAIT.chien + FONDU + .15; yield* this.aller('chien', SOUS, 'trotte'); joue(chien, 'saute_vers', 0, -1); this.son('dog_happy', chien.x, .3); yield 1.7; }
    else { yield* this.ensemble(this.aller('petit', ICI, 'marche'), this.aller('chien', SOUS, 'trotte')); joue(petit, 'lance_cerfvolant', 0, -1); joue(chien, 'joue', 0, -1); yield 1.15; }
    this.son('child_laugh', petit.x, .3, 1.05); petit.lisere = chien.lisere = 1;
    yield* this.ensemble(this.aller('petit', LOIN, 'court_cerfvolant'), (function* (): Script { yield .3; yield* moi.aller('chien', LOIN + 8, 'court'); joue(chien, 'joue', 0, -1); })()); joue(petit, 'rit', 0, 1); yield 1.1;
    yield* this.ensemble(this.aller('petit', ICI, 'court_cerfvolant'), (function* (): Script { yield .2; yield* moi.aller('chien', DEVANT, 'court'); })()); joue(petit, 'ramene_cerfvolant', 0, 1); yield 1.1; yield* this.songer();
  }
  /** La chaise de celui qui manque. */
  private *songer(): Script {
    const petit = this.p.petit!, chien = this.p.chien!; yield* this.ensemble(this.aller('petit', ICI, 'marche'), this.aller('chien', DEVANT, 'trotte')); petit.lisere = chien.lisere = undefined; joue(petit, 'debout', 0, -1); joue(chien, REPOS.chien, 0, -1); this.son('dog_whine', chien.x, .2, 1.05); yield 5;
  }
  /** Notre ombre passe chez eux : ils se tournent vers elle, on lui tire la chaise ; et comme on n'entre pas par le mur, le chien court à la porte et l'y attend. */
  private *suivre(etat: 'ombre' | 'seuil'): Script {
    const petit = this.p.petit!, chien = this.p.chien!, cap = (q: Puppet) => { const d = this.lui - q.x; if (Math.abs(d) > 8) q.facing = d > 0 ? 1 : -1; }; petit.lisere = chien.lisere = 1; cap(petit); cap(chien); joue(petit, 'ecoute'); joue(chien, 'joue'); this.w.audio.sfx('item_rotate', { of: 'chaise', x: this.im!.x + MAISON.chaise * this.im!.k, y: N, gain: this.tiree > .5 ? 0 : .5, rate: .85 });
    if (etat === 'ombre') { const fin = this.age + 1.1; while (this.age < fin) { cap(petit); cap(chien); yield 0; } }
    this.son('dog_happy', chien.x, .35, 1.05); yield* this.aller('chien', SEUIL, 'court'); joue(chien, 'joue', 0, 1); joue(petit, 'leve_bras_deux'); const bras = this.age + 6.4;
    for (;;) { cap(petit); if (etat === 'ombre') cap(chien); if (this.age > bras && petit.anim === 'leve_bras_deux') joue(petit, 'ecoute'); yield 0; }
  }
  /** Elle s'en va : le petit lui fait signe, le chien s'assoit, et l'on se retrouve devant la chaise. */
  private *rappeler(): Script { const petit = this.p.petit!, chien = this.p.chien!; if (petit.anim !== 'leve_bras_deux') joue(petit, 'leve_bras_deux', .3); joue(chien, REPOS.chien); yield 1.8; yield* this.songer(); }
  /** Un coup à la vraie porte : tout s'arrête, trois têtes se tournent, et l'on écoute. Rien ne vient : on se rassoit. */
  toquer() {
    if (!this.la || this.occupe || this.etat === 'coup') return; const { dame, petit, chien } = this.p, moi = this; this.faire('coup', (function* (): Script { petit!.lisere = chien!.lisere = 1; joue(petit!, 'ecoute', 0, 1); joue(chien!, 'dresse_oreilles', 0, 1); joue(dame!, REPOS.dame, EVEIL); yield ECOUTE; moi.etat = 'jeu'; yield* moi.songer(); })());
  }
  get ecoute() { return this.etat === 'coup'; }
  /**
   * On l'a reconnu de loin, et il n'est pas encore à la porte : le chien court et saute, le petit bondit et file à table, où il l'attend les bras en l'air.
   */
  *accueillir(): Script {
    const { dame, petit, chien } = this.p, b = this.seuil, im = this.im; if (!dame || !petit || !chien || !b || !im) return; this.occupe = true; const s = b.taille, X = (u: number) => im.x + u * im.k, M = MAISON, w = this.w, haut = b.z + M.tabouret * im.k, ici = () => this.nous?.x ?? X(DEHORS), voir = (q: Puppet, v: number) => { q.lookAt = { get x() { return ici(); }, z: b.z + v * s }; }; voir(petit, 34); voir(dame, 46); voir(chien, 30);
    w.run((function* (): Script { yield* va(chien, X(M.enfant + 4.6), 'court'); joue(chien, 'saute_vers', 0, 1); yield 1.7; joue(chien, 'joue', 0, 1); })()); yield .15; this.son('child_laugh', petit.x, .55); joue(petit, 'bondit', 0, 1); yield 1.05;
    yield* va(petit, X(M.table), 'court'); joue(petit, 'bondit', 0, 1); yield* pendant(.24, k => { petit.z = b.z + (haut - b.z) * k; }); yield .9; joue(petit, 'leve_bras_deux', 0, 1);
  }
  /**
   * Il est rentré (`h`, notre ombre, à leur taille) : d'abord dehors, sur le pas de leur porte. Le petit est déjà loin d'elle, à table. Alors seulement il ouvre, il entre, il referme derrière lui, il pose sa lanterne sur la table et il s'assoit : la chaise n'est plus vide. Personne ne le touche, personne n'approche de la porte.
   */
  *joie(): Script {
    const { dame, petit, chien } = this.p, b = this.seuil, im = this.im; if (!dame || !petit || !chien || !b || !im) return; const s = b.taille, X = (u: number) => im.x + u * im.k, M = MAISON, w = this.w, haut = b.z + M.tabouret * im.k, chaise = X(M.chaise) - s;
    const h = this.nous = w.puppet('nous', { kind: 'passeur', x: X(DEHORS), z: b.z, screenId: 'loge', scale: 1.5 * s, facing: -1, anim: 'debout', alpha: 0, forme: 1, lisere: 1 }); h.lookAt = { get x() { return petit.x; }, z: b.z + 26 * s };
    w.run(this.flotter(h)); w.run(pendant(.18, k => { h.alpha = k; })); this.huisser(0);
    yield 1.1; yield () => petit.x < X(M.chaise);
    // elle se lève, et reste debout le temps qu'il arrive. Il ouvre, il entre
    joue(dame, 'se_leve_vers'); w.run((function* (): Script { yield 1.5; dame.allure = 0; })()); this.son('door_open', h.x, .5, 1.12); w.run(pendant(.5, k => { this.huisser(Math.sin(k * Math.PI / 2)); })); yield .4; w.run((function* (): Script { yield .15; yield* va(chien, X(M.chaise + 4.4), 'trotte'); joue(chien, 'joue', 0, 1); })());
    yield* va(h, X(15.4), 'marche_vive'); joue(h, 'pousse_porte', 0, 1); yield .3; w.run(pendant(.5, k => { this.huisser(1 - k * k); })); yield .48; this.son('door_push', X(M.porte), .55, 1.1); w.run(pendant(.6, k => { this.abri = k * (2 - k); })); yield .5;
    // chez lui
    yield* va(h, X(M.chaise) - 4 * s, 'marche'); w.run((function* (): Script { yield* va(chien, X(M.chaise + 7), 'trotte'); joue(chien, 'attend_assis', 0, -1); })()); joue(h, 'pose_table'); yield 1.15;
    const main = attache(h, 'main')!; h.forme = 0; w.extraSprites.push(this.lampe = { frame: LANTERNE, x: Math.round(main.x), y: N + 5.4, z: Math.round(b.z + M.plateau * im.k), alpha: 1 }); this.son('lantern_put', main.x, .5, 1.1); yield .3;
    w.run((function* (): Script { yield* pendant(1, k => { dame.animTime = 1.5 * (1 - k); }); dame.allure = 1; joue(dame, REPOS.dame, EVEIL); })()); const x = h.x; joue(h, 's_attable'); w.run(pendant(.5, k => { h.x = x + (chaise - x) * k; })); yield .76; this.son('step_cloth', h.x, .5, .8); yield .44;
    // quatre autour de la table. On le garde
    h.lookAt = { x: petit.x, z: haut + 28 * s }; petit.lookAt = { x: h.x, z: b.z + 40 * s }; for (const q of [dame, petit, chien]) q.lisere = 1; this.attables = true; this.son('child_laugh', petit.x, .45, 1.06); yield 1.4; this.son('dog_happy', chien.x, .28, .9); yield 1.8;
  }
  /** Son écharpe : c'est elle qui dit que c'est nous. L'air l'emporte tant qu'il est dehors ; la porte fermée, elle retombe. */
  private *flotter(h: Puppet): Script { const v: DrawSprite = { frame: echarpe(1, 0), x: 0, y: N + 6.5, z: 0, alpha: 0 }; this.w.extraSprites.push(v); while (this.nous === h) { const o = attache(h, 'nuque'); if (o) { v.frame = echarpe(h.scale / 1.5 * 1.55, Math.floor(this.age * 8) % FLOTTE, this.abri); v.flipX = h.facing > 0; /* pendue, elle suit le dos */ v.x = Math.round(o.x - h.facing * 5 * this.abri); v.z = Math.round(o.z) + 5 - Math.round(2 * this.abri); v.alpha = h.alpha; } yield 0; } this.w.extraSprites = this.w.extraSprites.filter(q => q !== v); }
  /** Deux coups. Ils savent ce que cela veut dire : on vient chercher quelqu'un. Elle fait un pas devant le tabouret ; le petit court dans ses jupes, pas là où elle était. */
  *peur(): Script {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.occupe = true; for (const q of [dame, petit, chien]) { delete q.lookAt; q.lisere = undefined; }
    joue(chien, 'grogne', 0, 1); this.son('dog_growl', chien.x, .3); joue(dame, 'se_leve_lit'); joue(petit, 'baisse_tete'); const jupes = dame.x + 26 * this.taille; yield .6; this.son('mother_breath', dame.x, .35); yield* va(petit, jupes, 'court'); petit.facing = 1; joue(petit, 'se_cache'); yield 3.1;
  }
  *effacer(s: number): Script { yield* pendant(s, k => { this.reste = 1 - k; if (this.nous) this.nous.alpha = 1 - k; }); this.partir(); }
}
