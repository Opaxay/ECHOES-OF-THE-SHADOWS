/**
 * L'HOMME AU CHAPEAU À PLUME, sur la toile, et le petit qu'on lui ramène.
 * Il n'est l'ombre de rien qu'on déplace : ses affaires sont sur leur portant, lui il vit. Ici, ses gestes et leur enchaînement ; quand ils viennent, c'est le lieu qui le dit (salle.ts).
 */
import type { Puppet } from '../core/types';
import { duo, seul, setAnim, type Duo } from '../puppets/index';
import type { Script, World } from './api';
import { HOMME } from './salle.room';
import { pendant, va } from './seuil.echos';

/** Un geste, combien de temps, s, et de quel côté. */
export type Pas = readonly [anim: string, s: number, cap?: 1 | -1];
/** Le même geste, pour toujours. */
const SANS_FIN = 1e9;
/** px entre lui et le petit quand ils sont côte à côte */
const COTE = 26;
/** le mince fil clair au bord de l'encre : sans lui, le noir se perd là où la toile est sombre */
const FIL = .35;
/** Plus près de la lampe : de combien leurs ombres grandissent, et de combien leurs pieds passent sous le bord de la toile, px. Jamais jusqu'au portant : il n'a pas à s'effacer devant eux. */
const PRES = { grand: .3, pieds: 9, pas: 3 } as const;

export class Homme {
  readonly p: Puppet; petit: Puppet | null = null; /** 0 : ils s'effacent devant un souvenir */ presence = 1; /** ce qu'on voit de lui : 1, puis 0 quand il est parti */ la = 1;
  private suite: readonly Pas[] = []; private n = 0; private reste = 0; private depuis = 0; private boucle = 0;
  constructor(private w: World, anim: string, facing: 1 | -1, depuis = 0) { this.p = w.puppet('homme', { kind: 'acteur', x: HOMME.x, z: 0, screenId: 'ecran', anim, facing, scale: HOMME.taille, alpha: 1, lisere: FIL }); this.p.animTime = depuis; }

  /** Un seul geste, tenu. Repris depuis le début s'il le faisait déjà. */
  geste(anim: string, cap?: 1 | -1, depuis = 0) { this.suite = []; this.poser(anim, cap, depuis); }
  /** Il attend quelque chose de nous : il le redit, sans se presser, tant qu'on n'a pas répondu. `boucle` : d'où il reprend ; -1, il finit sur le dernier. */
  attend(suite: readonly Pas[], boucle = 0) {
    this.suite = suite; this.boucle = boucle; this.n = -1; this.reste = 0;
    // il fait déjà le premier : il le garde, sans un sursaut
    const [anim, s, cap] = suite[0]!; if (this.p.anim === anim && (!cap || cap === this.p.facing)) { this.n = 0; this.reste = s; }
  }
  private poser(anim: string, cap?: 1 | -1, depuis = 0) { const p = this.p; if (cap) p.facing = cap; p.allure = 1; setAnim(p, anim, { depuis, relance: true }); }

  // ───── le petit ─────
  /** Il est là : c'est l'ombre du pantin qui s'est mise à vivre. */
  naitre(x: number, z: number, taille: number, anim = 'debout', facing: 1 | -1 = -1) { this.petit = this.w.puppet('petit', { kind: 'enfant', x, z, screenId: 'ecran', anim, facing, scale: taille, alpha: 1, forme: 1, lisere: FIL }); return this.petit; }
  /** Côte à côte, tournés vers la salle ; le petit déjà près de lui ne bouge pas d'un pixel. `cote` : de quel côté il se tient. */
  deux(cote: 1 | -1 = 1) { const e = this.petit ?? this.naitre(this.p.x + cote * COTE, 0, HOMME.petit); seul(e); if (Math.abs(e.x - this.p.x - cote * COTE) > 8) e.x = this.p.x + cote * COTE; e.z = 0; e.scale = HOMME.petit; e.facing = -1; return e; }
  ensemble(nom: Duo, cap?: 1 | -1) { this.suite = []; if (cap) this.p.facing = cap; const e = this.petit!, p = this.p; p.allure = e.allure = 1; if (p.anim === nom) setAnim(p, nom, { depuis: 0, relance: true }); duo(p, e, nom); }
  oterPetit() { if (this.petit) { seul(this.petit); this.w.removePuppet('petit'); this.petit = null; } }
  *va(x: number, anim = 'marche'): Script { this.suite = []; this.p.allure = 1; yield* va(this.p, x, anim); }
  /** Il s'en va d'où il est vers la gauche, sans se retourner qu'une fois ; de plus en plus petit, et l'on n'entend plus que son grelot. */
  *fuir(x: number, grelot: (k: number, x: number) => void): Script {
    const e = this.petit!; seul(e); const x0 = e.x, S = e.scale, d = x - x0, la = (u: number) => x0 + d * (u - .31 * u * u) / .69;
    // une prise par course, entière : elle compte déjà ses petits pas, et s'éloigne avec lui
    const court = (de: number, a: number, s: number) => { grelot(de, la((de + a) / 2)); return pendant(s, k => { const u = de + (a - de) * k; e.x = la(u); e.scale = S * (1 - .66 * u); e.z = 24 * u; e.alpha = 1 - Math.max(0, u - .82) / .18; }); };
    e.facing = -1; setAnim(e, 'court'); e.allure = 1; yield* court(0, .55, 1.5);
    // une fois, il se retourne
    setAnim(e, 'debout'); e.facing = 1; yield .9; e.facing = -1; setAnim(e, 'court'); yield* court(.55, 1, 1.5); this.oterPetit();
  }
  /** Ils vont vers la lampe, donc leurs ombres grandissent ensemble ; `k` 0 : contre la toile, 1 : tout près. Il fait ces deux pas-là vers le milieu, du côté où il y a la place. */
  approche(k: number, cap: 1 | -1) { const p = this.p, e = this.petit, g = 1 + PRES.grand * k; p.scale = HOMME.taille * g; p.z = -PRES.pieds * k; p.x = HOMME.x + (cap > 0 ? PRES.pas : PRES.pas + 10) * k; if (e) { e.scale = HOMME.petit * g; e.z = p.z; } }
  /** Il retombe de sa tige sur le plancher de la toile, d'un bond, et il a sa taille à lui. */
  *sauter(): Script { const e = this.petit!, z = e.z, s = e.scale; yield* pendant(.5, k => { e.z = z * (1 - k * k) + 7 * Math.sin(k * Math.PI); e.scale = s + (HOMME.petit - s) * k; }); e.z = 0; }

  update(dt: number) {
    this.p.alpha = this.presence * this.la; if (this.petit && this.presence < 1) this.petit.alpha = this.presence; else if (this.petit && this.depuis < 1) this.petit.alpha = 1; this.depuis = this.presence;
    if (!this.suite.length || (this.reste -= dt) > 0) return; this.n++; if (this.n >= this.suite.length) { if (this.boucle < 0) { this.suite = []; return; } this.n = this.boucle; } const [anim, s, cap] = this.suite[this.n]!; this.reste = s || SANS_FIN; this.poser(anim, cap);
  }
  /** Plus personne. */
  partir() { this.oterPetit(); this.w.removePuppet('homme'); this.la = 0; }
}
