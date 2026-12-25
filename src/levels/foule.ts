/**
 * UNE FOULE QUI REGARDE. Des gens à leurs fenêtres (marionnettes `voisin`), qui suivent des yeux ce qu'on leur dit, le perdent, cherchent,
 * trouvent autre chose. Personne ne tourne la tête en même temps que son voisin : c'est tout le secret.
 *
 *   const rue = new Foule(w, [{ x: 120, z: 64, screen: 'facade', forme: 3 }, ...]);   // (x, z) : milieu du bord de l'appui
 *   rue.update(dt)                à chaque update du niveau
 *   rue.regarde(w.player.pos)     à appeler autant qu'on veut : un point du MONDE qui bouge est suivi, un autre point est découvert, un par un
 *   rue.regarde(null)             ils l'ont perdu : ils doutent, puis cherchent, chacun à son rythme
 *   rue.voit(point)               0..1 : part de la foule dont le regard est posé là, maintenant (≥ 0,5 fait un bon témoin)
 *   rue.effraie(point?)           ils rentrent tous, de proche en proche depuis ce point ; `rue.rassure()` les fait revenir, prudemment
 *   rue.geste(i, 'cache_yeux')    un seul fait autre chose et ne regarde plus rien (null : il s'y remet). Aussi : leve_lampe, souffle, montre_du_doigt
 *   rue.retire()                  enlève tout le monde
 *
 * Un point sans z est au sol. Seul compte l'endroit de l'image où il se voit : les gens regardent là où le joueur le voit.
 * Coût : leur découpage est rafraîchi neuf fois par seconde, chacun son tour. Vingt personnes coûtent comme deux ou trois habitants.
 */
import { auLoin, lookAt, PUPPET_ANIMS, setAnim } from '../puppets/index';
import type { Puppet } from '../core/types';
import type { World } from './api';

export interface Place { x: number; z: number; screen: string; /** 0..9 à la fenêtre, +10 debout (voir src/puppets/voisin.ts) ; défaut : varié */ forme?: number; facing?: 1 | -1; scale?: number }
export interface Point { x: number; y: number; z?: number }
export type GesteVoisin = 'cache_yeux' | 'montre_du_doigt' | 'leve_lampe' | 'souffle' | 'se_retire' | 'revient' | 'accoude';

interface Quelquun {
  readonly p: Puppet; readonly place: Place;
  /** ses yeux, dans l'image (tête droite) ; et le plan de son mur */
  readonly oeil: Vue; readonly mur: number;
  /** tempérament : 0,7 vif .. 1,5 lent ; et là où tombe son regard, toujours un peu à côté */
  readonly lent: number; readonly dx: number; readonly dy: number;
  /** ce qu'il a trouvé, dans l'image ; null tant qu'il cherche ou qu'il n'a rien remarqué */
  tient: boolean;
  /** avant son prochain coup d'oeil, ou avant de remarquer */
  attend: number;
  /** où vont ses yeux, où ils sont, depuis combien de temps ils y sont posés */
  va: Vue; est: Vue; pose: number;
  /** depuis combien de temps il cherche : il s'éloigne du dernier endroit, puis se lasse */
  cherche: number;
  geste: GesteVoisin | null; parti: boolean;
}
interface Vue { x: number; y: number }
const vue = (p: Point): Vue => ({ x: p.x, y: p.y - (p.z ?? 0) }), ecart = (a: Vue, b: Vue) => Math.hypot(a.x - b.x, a.y - b.y);
/** au-delà, ce n'est plus la même chose qui bouge, c'est autre chose */
const SAUT = 40, LASSE = 11;

let foules = 0;
export class Foule {
  readonly gens: readonly Quelquun[];
  private cible: Vue | null = null; private dernier: Vue | null = null;
  private graine: number; private avant: { q: Quelquun; dans: number; fait(): void }[] = [];
  private readonly nom = 'foule' + ++foules;

  constructor(private readonly w: World, places: readonly Place[], o: { /** éclat des yeux */ yeux?: number } = {}) {
    this.graine = places.length * 7919 + 1; this.yeux = o.yeux ?? 0.85;
    this.gens = places.map((place, i) => {
      const p = w.puppet(`${this.nom}_${i}`, { kind: 'voisin', x: place.x, z: place.z, screenId: place.screen, forme: place.forme ?? (i * 7 + 3) % 10, facing: place.facing ?? 1, scale: place.scale ?? 1, anim: 'accoude', animTime: this.hasard(0, 11) });
      const mur = w.room.screens.find(s => s.id === place.screen)?.y ?? 0, oeil = { x: place.x, y: mur - place.z - ((place.forme ?? 0) < 10 ? 16 : 42) * (place.scale ?? 1) }, devant = { x: oeil.x, y: oeil.y + 60 }; auLoin(p);
      return { p, place, oeil, mur, lent: this.hasard(0.7, 1.5), dx: this.hasard(-7, 7), dy: this.hasard(-6, 4), tient: false, attend: this.hasard(0, 3), va: devant, est: { ...devant }, pose: 0, cherche: LASSE, geste: null, parti: false };
    });
  }
  private readonly yeux: number;
  private hasard(a: number, b: number) { this.graine = (Math.imul(this.graine, 1664525) + 1013904223) >>> 0; return a + (b - a) * this.graine / 4294967296; }

  regarde(point: Point | null) {
    if (!point) {
      if (!this.cible) return; this.cible = null;
      for (const q of this.gens) { if (q.tient) q.attend = this.hasard(0.5, 1.8) * q.lent; q.tient = false; q.cherche = 0; } // il fixe encore l'endroit vide avant de douter
      return;
    }
    const v = vue(point); if (this.cible && ecart(v, this.cible) < SAUT) { this.cible = this.dernier = v; return; }
    const cherchait = !this.cible; this.cible = this.dernier = v;
    // le plus proche le trouve ; les autres suivent son regard, de proche en proche
    const libres = this.gens.filter(q => !q.parti && !q.geste); let un = libres[0]; if (!un) return;
    for (const q of libres) if (ecart(q.oeil, v) < ecart(un.oeil, v)) un = q;
    for (const q of libres) { q.tient = false; q.attend = q === un ? this.hasard(0.2, 0.5) : 0.35 + ecart(q.oeil, un.oeil) / 300 + this.hasard(0, 0.8) * q.lent; }
    if (cherchait && libres.length > 3) { const q = un; this.dans(q, q.attend + 0.35, () => { setAnim(q.p, 'montre_du_doigt'); this.dans(q, this.hasard(2.4, 3.6), () => setAnim(q.p, 'accoude', { fondu: 0.6 })); }); }
  }

  /** part 0..1 de la foule (absents compris) dont le regard est posé sur ce point ; `rayon` : écart toléré dans l'image */
  voit(point: Point, rayon = 24): number {
    const v = vue(point); let n = 0; for (const q of this.gens) if (!q.parti && !q.geste && q.pose > 0.25 && ecart({ x: q.est.x - q.dx, y: q.est.y - q.dy }, v) < rayon) n++; return this.gens.length ? n / this.gens.length : 0;
  }

  effraie(de?: Point) {
    const v = de ? vue(de) : null; this.cible = null; this.avant = [];
    for (const q of this.gens) if (!q.parti) { q.tient = false; q.geste = 'se_retire'; this.dans(q, (v ? ecart(q.oeil, v) / 520 : 0) + this.hasard(0.02, 0.3), () => this.joue(q, 'se_retire')); }
  }
  /** d'abord les enfants */
  rassure() {
    this.avant = [];
    for (const q of this.gens) {
      if (!q.parti && q.p.anim !== 'se_retire') { if (q.geste === 'se_retire') q.geste = null; continue; } // la peur n'était pas encore arrivée jusqu'à lui
      this.dans(q, ([2, 5].includes(q.p.forme! % 10) ? 0 : 0.8) + this.hasard(0.2, 2.6) * q.lent, () => { this.joue(q, 'revient'); this.dans(q, PUPPET_ANIMS.voisin.revient!.duree, () => this.joue(q, null)); });
    }
  }

  geste(i: number, g: GesteVoisin | null, o: { fondu?: number } = {}) { const q = this.gens[i]; if (q) { this.avant = this.avant.filter(a => a.q !== q); this.joue(q, g, o); } }
  private joue(q: Quelquun, g: GesteVoisin | null, o: { fondu?: number } = {}) {
    q.geste = g === 'accoude' ? null : g; q.tient = false; q.attend = this.hasard(0.3, 1.2) * q.lent; q.parti = false; q.p.alpha = 1; setAnim(q.p, g ?? 'accoude', { fondu: g ? o.fondu : o.fondu ?? 0.6, relance: g === 'leve_lampe' }); if (g) lookAt(q.p, null);
    if (g === 'se_retire') this.dans(q, PUPPET_ANIMS.voisin.se_retire!.duree, () => { q.parti = true; });
  }
  private dans(q: Quelquun, s: number, fait: () => void) { this.avant.push({ q, dans: s, fait }); }
  retire() { this.gens.forEach((_, i) => this.w.removePuppet(`${this.nom}_${i}`)); this.avant = []; }

  update(dt: number) {
    if (this.avant.length) { const murs = this.avant.filter(a => (a.dans -= dt) <= 0); if (murs.length) { this.avant = this.avant.filter(a => a.dans > 0); for (const a of murs) a.fait(); } }
    for (const q of this.gens) {
      if (q.parti) { if (q.p.forme! >= 10) q.p.alpha = Math.max(0, q.p.alpha - dt * 2); continue; } // debout, il n'a pas d'appui où disparaître
      q.p.eyes += ((q.geste ? 0.4 : q.tient ? 1 : 0.55) * this.yeux - q.p.eyes) * Math.min(1, dt * 3); if (q.geste) continue;
      if ((q.attend -= dt) <= 0) {
        if (this.cible) { q.tient = true; q.cherche = 0; q.attend = this.hasard(5, 14) * q.lent; if (q.pose > 4) { q.va = this.coup(q, 60); q.attend = this.hasard(0.35, 0.7); q.tient = false; } } // un coup d'oeil au voisin : le voit-il aussi ?
        else { const las = q.cherche >= LASSE; q.va = las ? { x: q.oeil.x + this.hasard(-60, 60), y: q.oeil.y + this.hasard(20, 90) } : this.coup(q, 40 + q.cherche * 26); q.attend = (las ? this.hasard(2.5, 7) : this.hasard(0.5, 1.7)) * q.lent; }
      }
      if (q.tient && this.cible) q.va = { x: this.cible.x + q.dx, y: this.cible.y + q.dy }; else q.cherche += dt;
      const loin = ecart(q.est, q.va), k = Math.min(1, dt * 7 / q.lent); q.est.x += (q.va.x - q.est.x) * k; q.est.y += (q.va.y - q.est.y) * k; q.pose = loin < 14 ? q.pose + dt : 0;
      lookAt(q.p, { x: q.est.x, z: q.mur - q.est.y });
      // il se redresse pour mieux chercher, et se raccoude quand il a trouvé ou renoncé
      const debout = !q.tient && !this.cible && q.cherche > 0.8 * q.lent && q.cherche < LASSE - 2 && q.lent < 1.15; if (debout !== (q.p.anim === 'cherche') && q.p.anim !== 'montre_du_doigt') setAnim(q.p, debout ? 'cherche' : 'accoude', { fondu: 0.7, depuis: debout ? this.hasard(0, 7) : this.hasard(0, 11) });
    }
  }
  /** un endroit où jeter un coup d'oeil, autour du dernier où il y avait quelque chose */
  private coup(q: Quelquun, r: number): Vue { const c = this.dernier ?? { x: q.oeil.x, y: q.oeil.y + 40 }; return { x: c.x + this.hasard(-r, r) * 1.6, y: c.y + this.hasard(-r, r) * 0.6 }; }
}
