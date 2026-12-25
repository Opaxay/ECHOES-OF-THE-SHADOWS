/**
 * LE PUBLIC. Cent vingt nuques. Chacune a sa place, sa patience et son retard : rien de ce qu'elles font ne se fait d'un seul coup.
 * Elles ne coûtent qu'un changement d'image ; aucune n'est une marionnette. Les images : src/art/public.ts.
 */
import type { DrawSprite, Frame } from '../core/types';
import { chargerPublic, type PosePublic } from '../art/public';
import type { World } from './api';
import { SALLE_GEO as G, SIEGES, type Siege } from './salle.room';

export type Pose = PosePublic;
export interface Personne { s: Siege; rang: number; /** 0..1, sa nature : toujours la même */ q: number; petite: boolean; sprite: DrawSprite | null; pose: Pose | 'petite_retournee' | 'petite_signe_1' | 'petite_signe_2'; /** pose qui vient, et dans combien de temps */ vers: Pose; dans: number; /** prochaine petite envie */ envie: number; la: boolean }
export const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
/** Un spectateur sur cinq est un enfant. */
export const qui = (cote: -1 | 1, q: number) => (cote < 0 ? 0 : 6) + (q < .8 ? Math.floor(q / .2) : q < .9 ? 4 : 5);
/** Celle du premier rang, au bord de la trappe. */
export const PETITE = SIEGES.findIndex(s => s.rang === 0 && s.cote < 0 && s.x < 130);

/** Ils ont payé leur place, ils sont venus voir ça. */
export class Salle {
  readonly gens: Personne[]; private images: Record<string, Frame[]> | null = null; private t = 0; private clap = 0; private bravo = 0;
  /** 0 : ils n'osent pas bouger .. 1 : ils s'ennuient */ agitation = .6;
  /** assis de biais, pour ne pas voir l'autre moitié */ biais = true;
  /** 0..1 : combien applaudissent */ applaudit = 0;
  constructor(private w: World, vide = false) {
    this.gens = SIEGES.map(s => ({ s, rang: qui(s.cote, bruit(s.i)), q: bruit(s.i + 7), petite: s.i === PETITE, sprite: null, pose: 'droit', vers: 'droit', dans: 0, envie: bruit(s.i + 90) * 9, la: !vide }));
    if (!vide) void chargerPublic().then(l => { this.images = l; for (const p of this.gens) if (p.la) { p.sprite = { frame: this.image(p), x: p.s.x, y: p.s.y - .4 }; w.extraSprites.push(p.sprite); } });
  }
  get petite() { return this.gens[PETITE]!; }
  private image(p: Personne): Frame { const l = this.images!; return p.petite ? l[p.pose.startsWith('petite') ? p.pose : 'petite_droit']![0]! : l[p.pose]![p.rang]!; }
  montre(p: Personne, pose: Personne['pose']) { p.pose = pose; if (p.sprite) p.sprite.frame = this.image(p); }
  /** au repos, une bonne moitié tourne le dos à la cloison */
  private repos(p: Personne): Pose { return this.biais && p.q < .55 ? (p.s.cote < 0 ? 'gauche' : 'droite') : 'droit'; }
  /** Une pose gagne la salle : `retard` s'ajoute à chacun. */
  tous(pose: Pose | ((p: Personne) => Pose | null), retard: (p: Personne) => number = p => p.q * .5) { for (const p of this.gens) { const v = typeof pose === 'function' ? pose(p) : pose; if (v) { p.vers = v; p.dans = retard(p); } } }
  /** Un courant d'air : tous vers la toile, le premier rang d'abord. */
  regarder() { this.tous('droit', p => p.s.rang * .07 + p.q * .4); }
  moitie(cote: -1 | 1, pose: Pose, retard: (p: Personne) => number = p => p.s.rang * .11 + p.q * .7) { this.tous(p => (p.s.cote === cote ? pose : null), retard); }
  update(dt: number) {
    this.t += dt; const a = this.applaudit;
    for (const p of this.gens) {
      if (!p.la || p.pose.startsWith('petite_')) continue;
      if (p.q < a) { const m = Math.sin(this.t * (24 + p.q * 11) + p.q * 40) > 0 ? 'mains' : 'mains_2'; if (p.pose !== m) this.montre(p, m); continue; }
      if (p.pose === 'mains' || p.pose === 'mains_2') this.montre(p, p.vers);
      if (p.dans > 0) { if ((p.dans -= dt) <= 0) { this.montre(p, p.vers); p.envie = 1.5 + p.q * 8; } continue; }
      // chacun a ses fourmis : un cou qui penche, un voisin qu'on regarde
      if (this.agitation > 0 && (p.vers === 'droit' || p.vers === 'penche') && (p.envie -= dt * this.agitation) <= 0) { if (p.pose === p.vers) { const r = this.repos(p); this.montre(p, r !== 'droit' && p.vers === 'droit' ? r : (['penche', 'gauche', 'droite', 'droit'] as const)[Math.floor(bruit(this.t * 3 + p.s.i) * 4)]!); p.envie = .6 + bruit(this.t + p.s.i) * 2.6; } else { this.montre(p, p.vers); p.envie = 2 + bruit(this.t * 7 + p.s.i) * 8; } }
    }
    if (Math.abs(a - this.bravo) > .03 || (a === 0 && this.bravo)) { this.bravo = a; this.w.audio.loop('bravo', 'crowd', a > 0 ? { x: G.axe, y: G.sud + 40, gain: .34 * a, rate: 1.25 } : null); }
    if (a > 0 && (this.clap -= dt) <= 0) { const p = this.gens[Math.floor(bruit(this.t * 13) * this.gens.length)]!; this.clap = .1 + .16 * (1 - a) + .06 * p.q; this.w.audio.sfx('item_put', { x: p.s.x, y: p.s.y, gain: .1 + .16 * bruit(this.t), rate: 1.8 + bruit(this.t * 5) * .7 }); }
  }
  /** Quelqu'un s'en va. Le strapontin se relève. */
  partir(p: Personne) { if (!p.la) return; p.la = false; const s = p.sprite; this.w.extraSprites = this.w.extraSprites.filter(q => q !== s); p.sprite = null; }
  vider() { for (const p of this.gens) this.partir(p); }
}
