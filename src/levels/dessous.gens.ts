/**
 * Ceux de la petite maison, quand la lampe leur rend leur taille. Leurs places sont celles des figurines (MAISON, src/art/models/dessous.ts) :
 * la lampe les porte au mur, et ils y vivent tant qu'elle ne bouge pas.
 */
import { MAISON } from '../art/models/dessous';
import type { Puppet, Vec3 } from '../core/types';
import type { Script, World } from './api';
import { DESSOUS_GEO as G } from './dessous.room';
import { joue, pendant, va } from './seuil.echos';

const N = G.nord, D = G.maison.y - N;
/** L'image que la lampe fait de la maison : son milieu au mur, son plancher, et combien de fois elle est plus grande. null : la lampe n'est pas devant. */
export interface Image { x: number; z: number; k: number }
export function image(l: Vec3): Image | null { const d = l.y - N; if (d < D + 6) return null; const k = d / (d - D); return { x: l.x + (G.maison.x - l.x) * k, z: l.z + (G.maison.z + MAISON.sol - l.z) * k, k }; }
/** À cette taille-là, ils ont la nôtre. Il faut aussi qu'elle ne couvre pas la porte : c'est là qu'ils regardent. */
export const vraie = (i: Image | null): i is Image => !!i && i.k > 2.1 && i.k < 4.3 && i.x > G.maison.x - 84 && i.x + (MAISON.l + 1) * i.k < G.porte.x + 4;

type Nom = 'dame' | 'petit' | 'chien';
const PLACE: Record<Nom, number> = { dame: MAISON.dame, petit: MAISON.enfant, chien: MAISON.chien }, REPOS: Record<Nom, string> = { dame: 'veille_assise', petit: 'cerf_volant', chien: 'couche' };
/** Dans sa veille, l'instant où elle se réveille en sursaut, s : c'est assise qu'elle regarde la porte. */
const EVEIL = 8.02;
export class Famille {
  /** 0 du bois .. 1 quelqu'un */ vif = 0; occupe = false; /** ce qu'il en reste quand ils s'en vont */ private reste = 1;
  private p: Partial<Record<Nom, Puppet>> = {}; private im: Image | null = null; private guet = 0; private vu = false;
  constructor(private w: World) {}
  private son(id: Parameters<World['audio']['sfx']>[0], x: number, gain: number, rate = 1) { this.w.audio.sfx(id, { x, y: N, gain, rate }); }
  get la() { return this.vif > .5; }
  naitre(i: Image) {
    this.im = i; const mk = (id: Nom, kind: Puppet['kind'], facing: 1 | -1) => { this.p[id] = this.w.puppet(id, { kind, x: this.x(id), z: i.z, screenId: 'loge', scale: this.taille, facing, anim: REPOS[id], alpha: 0 }); };
    mk('dame', 'mere', 1); mk('petit', 'enfant', 1); mk('chien', 'chien', 1); this.guet = 3; this.vu = false;
  }
  partir() { for (const id of ['dame', 'petit', 'chien'] as const) this.w.removePuppet(id); this.p = {}; this.vif = 0; this.reste = 1; this.im = null; this.vu = false; }
  private get taille() { return (this.im?.k ?? 2.9) / 2.9 * .86; }
  private x(id: Nom) { return this.im!.x + PLACE[id] * this.im!.k; }
  /** `lui` : où est, au mur, celui que la lampe dessine près de la porte. */
  update(dt: number, i: Image | null, lui: number | null) {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.vif = Math.max(0, Math.min(1, this.vif + (i ? dt / .5 : -dt / .25))); for (const q of [dame, petit, chien]) q.alpha = this.vif * this.reste; if (this.vif <= 0) { this.partir(); return; } if (this.occupe) return;
    if (i) { this.im = i; for (const [id, q] of Object.entries(this.p) as [Nom, Puppet][]) { q.x = this.x(id); q.z = i.z; q.scale = this.taille; } }
    // ils attendent quelqu'un ; dès qu'une ombre passe la porte, trois têtes se tournent
    const pres = lui !== null, x = pres ? lui : petit.anim === 'ecoute' ? G.porte.x : null; for (const q of [dame, petit, chien]) if (x !== null) q.lookAt = { x, z: i ? i.z + 40 : 80 }; else delete q.lookAt;
    if (pres && !this.vu) { joue(chien, 'dresse_oreilles'); joue(petit, 'ecoute'); this.son('dog_whine', chien.x, .3, 1.1); this.guet = 5; } else if (!pres && this.vu) this.guet = 1.6; this.vu = pres; if (pres) return;
    this.guet -= dt; if (this.guet > 0) return; if (petit.anim !== REPOS.petit) { joue(petit, REPOS.petit); joue(chien, REPOS.chien); this.guet = 6; } else { joue(petit, 'ecoute'); joue(chien, 'dresse_oreilles'); joue(dame, REPOS.dame, EVEIL); this.guet = 3.2; }
  }
  /** Le petit part d'abord et passe devant le chien encore couché ; l'autre se lève et le suit. Noir sur noir, deux corps qui se mêlent ne se lisent plus : ils finissent l'un derrière l'autre. */
  private *accourir(x: number, apres: string): Script {
    const { petit, chien } = this.p, s = this.taille; if (!petit || !chien) return; let la = false;
    this.w.run((function* (): Script { yield () => la || petit.x > chien.x + 9 * s; joue(chien, 'leve'); yield 1.15; const a = x - 27 * s; if (Math.abs(a - chien.x) > 3) yield* va(chien, a, 'trotte'); joue(chien, apres, 0, 1); })()); yield* va(petit, x, 'court'); la = true; petit.facing = 1;
  }
  /** Il est rentré. `x` : où est son ombre ; `demi` : sa demi-largeur. On se serre contre lui, pas dedans. */
  *joie(x: number, demi: number): Script {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.occupe = true; const s = this.taille; joue(dame, 'se_leve_vers'); dame.lookAt = { x, z: 80 }; this.son('dog_happy', chien.x, .5);
    yield .3; this.son('child_laugh', petit.x, .55); yield* this.accourir(x - demi - 8 * s, 'joue'); joue(petit, 'saute_au_cou'); yield 3.6;
  }
  /** Deux coups. Ils savent ce que cela veut dire : on vient chercher quelqu'un. Elle fait un pas devant le tabouret ; le petit court dans ses jupes, pas là où elle était. */
  *peur(): Script {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.occupe = true; for (const q of [dame, petit, chien]) delete q.lookAt;
    joue(chien, 'grogne'); this.son('dog_growl', chien.x, .3); joue(dame, 'se_leve_lit'); joue(petit, 'baisse_tete'); const jupes = dame.x + 26 * this.taille; yield .6; this.son('mother_breath', dame.x, .35); yield* va(petit, jupes, 'court'); petit.facing = 1; joue(petit, 'se_cache'); yield 3.1;
  }
  /** Quelqu'un en bois a pris la place. `x` : où il est. Elle a compris avant eux : son front retombe. */
  *leurre(x: number): Script {
    const { dame, petit, chien } = this.p; if (!dame || !petit || !chien) return; this.occupe = true; const s = this.taille;
    this.son('dog_whine', chien.x, .3); dame.lookAt = { x, z: 70 }; joue(dame, REPOS.dame, EVEIL); yield* this.accourir(x - 20 * s, 'debout'); joue(petit, 'tend_main'); yield 3.4; joue(chien, 'gemit'); this.son('dog_whine', chien.x, .4, .9); joue(petit, 'baisse_tete'); delete dame.lookAt; joue(dame, REPOS.dame, 5.4); yield 2.2;
  }
  *effacer(s: number): Script { yield* pendant(s, k => { this.reste = 1 - k; }); this.partir(); this.occupe = false; }
}
