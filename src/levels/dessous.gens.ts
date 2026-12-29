/**
 * Ceux de la petite maison, quand la lampe leur rend leur taille. Leurs places sont celles des figurines (MAISON, src/art/models/dessous.ts) :
 * la lampe les porte au mur, et ils y vivent tant qu'elle ne bouge pas.
 */
import { MAISON } from '../art/models/dessous';
import type { Puppet, Vec3 } from '../core/types';
import type { Script, World } from './api';
import { attache, duo, seul } from '../puppets';
import { echarpe, FLOTTE } from './dessous.dessins';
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
/** Ce que l'ombre du bois a de plus que celle des murs : eux trois, et sur la chaise un bout de bois qui n'est personne. Il s'efface quand elle s'éveille, et la chaise est vide. */
export type Morceau = Nom | 'vide'; export const MORCEAUX: readonly Morceau[] = [...NOMS, 'vide'];
const PLACE: Record<Nom, number> = { dame: MAISON.dame, petit: MAISON.enfant, chien: MAISON.chien }, REPOS: Record<Nom, string> = { dame: 'veille_assise', petit: 'cerf_volant', chien: 'attend_assis' };
/** À qui est ce morceau d'ombre, en mesures de la maison : le cerf-volant, au-dessus du chien, est au petit. */
export const aQui = (x: number, z: number): Morceau => x < MAISON.table ? 'dame' : x < MAISON.chaise + 4 ? 'vide' : x > MAISON.enfant + 2.4 && z < 9.4 ? 'chien' : 'petit';
/** Le cerf-volant d'abord, puis le chien ; elle, en dernier : ces deux-là, on les a déjà vus ensemble, et il faut les reconnaître avant de regarder le reste. s */
const NAIT: Record<Nom, number> = { petit: 0, chien: .9, dame: 2.1 }, FONDU = .5;
/** Le chien quitte la place de sa figurine pour aller sous le cerf-volant (en mesures de la maison), et ce qu'il y fait ; puis il va s'asseoir devant la chaise vide, et c'est elle qu'il regarde. */
const SOUS = 2.7, JEUX: readonly (readonly [string, number])[] = [['saute_vers', 1.7]], DEVANT = MAISON.chaise + 5.4 - MAISON.chien;
/** Dans sa veille, l'instant où elle se réveille en sursaut, s : c'est assise qu'elle regarde la porte. */
const EVEIL = 8.02;
export class Famille {
  /** 0 du bois .. 1 quelqu'un */ vif = 0; occupe = false; /** notre ombre, chez eux */ private nous: Puppet | null = null; /** ce qu'il en reste quand ils s'en vont */ private reste = 1;
  private p: Partial<Record<Nom, Puppet>> = {}; private im: Image | null = null; private guet = 0; private vu = false; /** s depuis que la lampe les a trouvés */ private age = 0; private ecart = 0; private jeu = 0; private reste_jeu = 0;
  constructor(private w: World) {}
  private son(id: Parameters<World['audio']['sfx']>[0], x: number, gain: number, rate = 1) { this.w.audio.sfx(id, { x, y: N, gain, rate }); }
  get la() { return this.vif > .5; }
  /** 0 encore en bois .. 1 quelqu'un : chacun son tour. */
  ne(id: Morceau) { return Math.min(this.vif, Math.max(0, Math.min(1, (this.age - NAIT[id === 'vide' ? 'dame' : id]) / FONDU))); }
  naitre(i: Image) {
    this.im = i; const mk = (id: Nom, kind: Puppet['kind'], facing: 1 | -1) => { this.p[id] = this.w.puppet(id, { kind, x: this.x(id), z: i.z, screenId: 'loge', scale: this.taille, facing, anim: REPOS[id], alpha: 0 }); };
    mk('dame', 'mere', 1); mk('petit', 'enfant', 1); mk('chien', 'chien', 1); this.guet = 9; this.vu = false; this.age = this.ecart = this.jeu = this.reste_jeu = 0;
    // une bourrasque : c'est lui qui bouge le premier. Le chien est encore assis comme on l'a taillé
    joue(this.p.petit!, REPOS.petit, 2); joue(this.p.chien!, 'attend_assis'); this.son('child_laugh', this.x('petit'), .3, 1.05);
  }
  partir() { for (const id of ['dame', 'petit', 'chien', 'nous'] as const) this.w.removePuppet(id); this.p = {}; this.nous = null; this.vif = 0; this.reste = 1; this.im = null; this.vu = false; }
  /** Leur plancher au mur, son bout du côté de la porte, et leur taille : ce qu'il faut pour se mettre à leur hauteur. */
  get seuil() { const i = this.im; return i && { x: i.x + (MAISON.l + 1) * i.k, z: i.z, taille: this.taille }; }
  private get taille() { return (this.im?.k ?? 2.9) / 2.9 * .86; }
  private x(id: Nom) { return this.im!.x + (PLACE[id] + (id === 'chien' ? this.ecart : 0)) * this.im!.k; }
  /** `lui` : où est, au mur, celui que la lampe dessine près de la porte. */
  update(dt: number, i: Image | null, lui: number | null) {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.vif = Math.max(0, Math.min(1, this.vif + (i ? dt / FONDU : -dt / .25))); this.age += dt; if (this.occupe || lui !== null) this.age = Math.max(this.age, NAIT.dame);
    for (const id of NOMS) this.p[id]!.alpha = this.ne(id) * this.reste; if (this.vif <= 0) { this.partir(); return; } if (this.occupe) return;
    if (i) { this.im = i; for (const [id, q] of Object.entries(this.p) as [Nom, Puppet][]) { q.x = this.x(id); q.z = i.z; q.scale = this.taille; } }
    // ils attendent quelqu'un ; dès qu'une ombre passe la porte, trois têtes se tournent
    const pres = lui !== null, x = pres ? lui : petit.anim === 'ecoute' ? G.porte.x : null; for (const q of [dame, petit, chien]) if (x !== null) q.lookAt = { x, z: i ? i.z + 40 : 80 }; else if (q === dame || q === chien && this.jeu > JEUX.length) q.lookAt = { x: this.im!.x + MAISON.chaise * this.im!.k, z: this.im!.z + 12 * this.im!.k }; else delete q.lookAt;
    if (pres && !this.vu) { joue(chien, 'dresse_oreilles', 0, 1); joue(petit, 'ecoute'); this.son('dog_whine', chien.x, .3, 1.1); this.guet = 5; } else if (!pres && this.vu) this.guet = 1.6; this.vu = pres; if (pres) return;
    if (petit.anim === REPOS.petit) this.sauter(dt, chien);
    this.guet -= dt; if (this.guet > 0) return; if (petit.anim !== REPOS.petit) { joue(petit, REPOS.petit); joue(chien, REPOS.chien, 0, -1); this.guet = 8; } else { joue(petit, 'ecoute'); joue(chien, 'dresse_oreilles', 0, 1); joue(dame, REPOS.dame, EVEIL); this.guet = 3.2; }
  }
  /** Il file sous le cerf-volant, il saute après, il aboie ; puis il se souvient, et va s'asseoir devant la chaise de celui qui manque. */
  private sauter(dt: number, chien: Puppet) {
    if (this.age < NAIT.chien + FONDU + .15) return;
    if (!this.jeu && this.ecart < SOUS) { if (chien.anim !== 'trotte') joue(chien, 'trotte', 0, 1); this.ecart = Math.min(SOUS, this.ecart + dt * 40 * this.taille / this.im!.k); return; }
    this.reste_jeu -= dt; if (this.reste_jeu > 0) return; const j = JEUX[this.jeu]; if (!j) { if (this.ecart > DEVANT) { if (chien.anim !== 'trotte') joue(chien, 'trotte', 0, -1); this.ecart = Math.max(DEVANT, this.ecart - dt * 34 * this.taille / this.im!.k); } else if (this.jeu === JEUX.length) { this.jeu++; joue(chien, REPOS.chien, 0, -1); this.son('dog_whine', chien.x, .22, 1.05); } return; } this.jeu++;
    joue(chien, j[0], 0, -1); this.reste_jeu = j[1]; this.son('dog_happy', chien.x, .3);
  }
  /**
   * Il est rentré (`h`, notre ombre, à leur taille). Le chien l'a su le premier. Un genou à terre, les bras ouverts : le petit lui saute au cou, elle se lève.
   * Puis chacun reprend sa place à table ; et la sienne, c'est la chaise vide.
   */
  *joie(): Script {
    const { dame, petit, chien } = this.p, b = this.seuil, im = this.im; if (!dame || !petit || !chien || !b || !im) return; this.occupe = true; const s = b.taille, X = (u: number) => im.x + u * im.k, M = MAISON, w = this.w;
    const h = this.nous = w.puppet('nous', { kind: 'passeur', x: b.x - 2, z: b.z, screenId: 'loge', scale: 1.5 * s, facing: -1, anim: 'marche_vive', alpha: 0, forme: 1, lisere: 1 }), voir = (q: Puppet, v = 40) => { q.lookAt = { get x() { return h.x; }, z: b.z + v * s }; }; voir(petit, 34); voir(dame, 46); voir(chien, 30);
    w.run(this.flotter(h)); w.run(pendant(.18, k => { h.alpha = k; })); this.son('dog_happy', chien.x, .5); w.run((function* (): Script { if (chien.x > petit.x) yield* va(chien, X(M.chaise + 5.4), 'court'); joue(chien, 'joue', 0, 1); })());
    const rit = () => this.son('child_laugh', petit.x, .5, 1.06);
    yield* va(h, X(19.5), 'marche_vive'); joue(h, 'bras_ouverts'); yield .62; this.son('cape', h.x, .5); joue(dame, 'se_leve_vers'); yield .2; this.son('child_laugh', petit.x, .55);
    yield* va(petit, h.x - 24 * s, 'court'); duo(h, petit, 'saut_genou'); yield .5; this.son('cape', h.x, .8, 1.1); joue(chien, 'saute_vers', 0, 1); yield 1.6;
    // à table. Le petit devant, le chien dans les jambes ; elle se rassoit quand elle le voit venir
    seul(petit); joue(h, 'se_releve'); h.allure = 1.5; const haut = b.z + M.tabouret * im.k; w.run((function* (): Script { yield* va(petit, X(M.table), 'court'); joue(petit, 'bondit', 0, 1); yield* pendant(.24, k => { petit.z = b.z + (haut - b.z) * k; }); joue(petit, 'leve_bras_deux', 0, 1); rit(); })());
    w.run((function* (): Script { yield 1; joue(dame, 'se_leve_vers', 2.1); dame.allure = 0; yield* pendant(1.1, k => { dame.animTime = 2.1 * (1 - k); }); dame.allure = 1; joue(dame, REPOS.dame, EVEIL); })());
    yield 1.27; h.allure = 1; w.run((function* (): Script { yield .9; yield* va(chien, X(M.chaise + 6.4), 'trotte'); joue(chien, 'attend_assis', 0, -1); })()); yield* va(h, X(M.chaise) - 1 * s, 'marche_vive'); joue(h, 's_attable'); yield .76; this.son('step_cloth', h.x, .5, .8); yield .44;
    // quatre autour de la table
    h.lookAt = { x: petit.x, z: haut + 28 * s }; petit.lookAt = { x: h.x, z: b.z + 36 * s }; this.son('dog_happy', chien.x, .3, .9); yield 2.3;
  }
  /** Son écharpe : c'est elle qui dit que c'est nous. L'air l'emporte même assis. */
  private *flotter(h: Puppet): Script { const v = { frame: echarpe(1, 0), x: 0, y: N + 6.5, z: 0, alpha: 0 }; this.w.extraSprites.push(v); while (this.nous === h) { const o = attache(h, 'nuque'); if (o) { v.frame = echarpe(h.scale / 1.5 * 1.55, Math.floor(this.age * 8) % FLOTTE); v.x = Math.round(o.x); v.z = Math.round(o.z) + 5; v.alpha = h.alpha; } yield 0; } this.w.extraSprites = this.w.extraSprites.filter(q => q !== v); }
  /** Deux coups. Ils savent ce que cela veut dire : on vient chercher quelqu'un. Elle fait un pas devant le tabouret ; le petit court dans ses jupes, pas là où elle était. */
  *peur(): Script {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.occupe = true; for (const q of [dame, petit, chien]) delete q.lookAt;
    joue(chien, 'grogne', 0, 1); this.son('dog_growl', chien.x, .3); joue(dame, 'se_leve_lit'); joue(petit, 'baisse_tete'); const jupes = dame.x + 26 * this.taille; yield .6; this.son('mother_breath', dame.x, .35); yield* va(petit, jupes, 'court'); petit.facing = 1; joue(petit, 'se_cache'); yield 3.1;
  }
  *effacer(s: number): Script { yield* pendant(s, k => { this.reste = 1 - k; if (this.nous) this.nous.alpha = 1 - k; }); this.partir(); this.occupe = false; }
}
