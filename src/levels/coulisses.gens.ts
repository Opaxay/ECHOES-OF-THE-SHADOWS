/**
 * LES DEUX QUI VIVENT AU MUR DES COULISSES.
 * L'ACTEUR est l'ombre du tas d'accessoires : chaque chose prise est un morceau de lui, et une deuxième lampe en fait un deuxième.
 * LE MACHINISTE compte les poids qu'on lui montre. C'est son corps qui dit ce qui manque.
 */
import type { Puppet, Vec2 } from '../core/types';
import type { World } from './api';
import { COULISSES_GEO as G } from './coulisses.room';

const N = G.nord, T = G.tas, borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Taille de l'ombre du tas quand la lampe est à sa place : tout se rapporte à elle. */
const PLEIN = (G.lampe.y - N) / (G.lampe.y - T.y);
/** Ce que vaut alors sa marionnette : il est grand, et il le sait. */
const TAILLE = 1.5;
/** Où une flamme jette l'ombre du tas : x au mur et taille ; null si elle est derrière lui, ou trop loin. */
export function jette(l: Vec2): { x: number; s: number } | null {
  const d = l.y - N, h = T.y - N; if (d - h < 13 || Math.hypot(l.x - T.x, l.y - T.y) > 168) return null;
  return { x: borne(T.x - (l.x - T.x) * h / (d - h), G.lattes.x0 + 16, G.lattes.x1 - 16), s: TAILLE * borne(d / (d - h) / PLEIN, .66, 1.55) };
}
const CHEZ = jette(G.lampe)!;

type Jeu = 'pose' | 'attend' | 'salue' | 'salue_bas' | 'se_tate' | 'retrouve' | 's_etonne' | 'montre';
/** s que dure chaque geste avant qu'il ne reprenne la pose */
const DUREE: Record<Jeu, number> = { pose: 0, attend: 0, salue: 7, salue_bas: 10, se_tate: 9, retrouve: 5, s_etonne: 10, montre: 5 };
interface Image { anim: string; animTime: number; forme: number; facing: 1 | -1 }
/** s de retard du double : il n'imite pas, il suit. */
const RETARD = .2;

export class Acteur {
  readonly p: Puppet; /** 0 : il s'efface devant un souvenir */ presence = 1; private double: Puppet; private passe: Image[] = []; private reste = 0; private suite: Jeu | null = null; private surpris = false; private jour = 1; private grand = 0; private seul = 0;
  constructor(private w: World, public forme: number) {
    const init = { kind: 'acteur' as const, x: CHEZ.x, z: 0, screenId: 'lattes', facing: -1 as const, anim: 'pose', forme, scale: TAILLE }; this.p = w.puppet('acteur', init); this.double = w.puppet('double', { ...init, alpha: 0 });
  }
  /** Ce qu'il est en train de jouer, repos compris. */
  get jeu() { return this.p.anim as Jeu; }
  get occupe() { return this.reste > 0; }
  joue(j: Jeu, puis: Jeu | null = null) { this.p.facing = j === 'montre' ? 1 : -1; this.p.anim = j; this.p.animTime = 0; this.reste = DUREE[j]; this.suite = puis; }
  /** On le salue, on le sonne : il salue. Puis il se redresse, et son bras s'ouvre vers l'est : le spectacle, c'est par là. Tant qu'il s'incline, rien ne le relève. */
  recoit() { if (!this.occupe || this.jeu === 'montre') this.joue('salue', 'montre'); }
  /** Un morceau part ou revient. Il finit par saluer : quoi qu'on lui prenne, il salue. */
  change(forme: number) { const ote = (forme & ~this.forme) !== 0; this.forme = forme; this.p.forme = forme; this.joue(ote ? 'se_tate' : 'retrouve', ote ? 'salue' : null); if (forme === 15) this.reste = 4; /* plus de mains pour se tâter : le chapeau tombe, un temps, il salue */ }
  /** `lampe`, `lanterne` : leurs flammes, au sol ; null, éteintes ou voilées. */
  update(dt: number, lampe: Vec2 | null, lanterne: Vec2 | null) {
    const { p, double: d } = this, a = lampe && jette(lampe), b = lanterne && jette(lanterne), k = Math.min(1, dt * 9), vise = a ?? CHEZ;
    p.x += (vise.x - p.x) * k; p.scale += (vise.s - p.scale) * k; this.jour += ((a || b ? 1 : .5) - this.jour) * Math.min(1, dt * 2.4); p.alpha = this.jour * this.presence;
    // la deuxième lampe ne le dédouble que si la première tient déjà son ombre
    const la = a && b && this.presence > .9 ? 1 : 0; if (b) { if (d.alpha < .03) { d.x = b.x; d.scale = b.s; } d.x += (b.x - d.x) * k; d.scale += (b.s - d.scale) * k; } d.alpha += (la * .74 - d.alpha) * Math.min(1, dt * 5);
    const loin = Math.abs(d.x - p.x), vu = d.alpha > .5 && loin > 26; p.lookAt = p.anim === 'montre' ? { x: G.toile.x, z: 40 } : vu ? { x: d.x, z: 44 * d.scale } : { x: this.w.player.pos.x, z: 30 }; d.lookAt = { x: p.x, z: 44 * p.scale };
    if (this.reste > 0) { if ((this.reste -= dt) <= 0) { const s = this.suite; if (s) this.joue(s); else this.joue(this.repos(!!a)); } }
    else {
      const r = this.repos(!!a); if (p.anim !== r) this.joue(r);
      if (vu && !this.surpris) { this.surpris = true; this.joue('s_etonne'); }
      // un lui-même bien plus grand que lui : il s'incline ; il lui faut un moment pour s'en lasser
      else if (vu && d.scale > p.scale * 1.32 && (this.grand -= dt) <= 0) { this.grand = 40; this.joue('salue_bas'); }
    }
    this.passe.push({ anim: p.anim, animTime: p.animTime, forme: this.forme, facing: p.facing }); while (this.passe.length > RETARD / Math.max(dt, 1 / 240)) this.passe.shift(); Object.assign(d, this.passe[0]);
  }
  /** Sans sa lampe, on le fait attendre. */
  private repos(eclaire: boolean): Jeu { this.seul = eclaire ? 0 : this.seul + 1; return this.seul > 90 ? 'attend' : 'pose'; }
  /** déjà vu en entrant : il ne s'étonne qu'une fois */
  habitue() { this.surpris = true; this.grand = 40; }
}

export type Geste = 'treuil' | 'compte' | 'pese' | 'regle' | 'leve_deux' | 'treuille' | 'tient';
/** Place du machiniste : entre les crochets et la roue. L'ombre du treuil est devant lui, du côté des poids. */
export const POSTE = 706;
/** Son grand geste, `treuille` : trois tours, chacun plus lourd, puis tout cède. Instants en s, à lire avec src/puppets/machiniste.ts. */
export const TREUILLE = { tours: [2.5, 3.7, 5.35, 7.35], fin: 9.4 } as const;
/** Tours faits par la roue après `t` s de ce geste. */
export const enTours = (t: number) => { const T0 = TREUILLE.tours; let a = 0; for (let k = 0; k < 3; k++) { const u = borne((t - T0[k]!) / (T0[k + 1]! - T0[k]!), 0, 1); a += u < 1 ? u * u * (1.6 - .6 * u) : 1; } return a; };
export class Machiniste {
  readonly p: Puppet; geste: Geste = 'treuil'; private prevu: Geste = 'treuil'; private depuis = 0; private occupe = 0;
  constructor(w: World) { this.p = w.puppet('machiniste', { kind: 'machiniste', x: POSTE, z: 0, screenId: 'treuil', facing: -1, scale: 1.2, anim: 'treuil' }); }
  /** Il ne change pas d'avis à chaque pas qu'on fait : il lui faut le temps de voir. */
  veut(g: Geste, dt: number, vers?: { x: number; z: number }) { if (this.occupe > 0) { this.occupe -= dt; return; } if (g !== this.prevu) { this.prevu = g; this.depuis = 0; } this.depuis += dt; if (g === this.geste || this.depuis > .3) this.fait(g, vers); }
  /** On lui fait signe : il répond, puis il attend de nouveau. */
  repond() { if (this.occupe > 0) return; this.fait('leve_deux'); this.occupe = 3.6; }
  fait(g: Geste, vers?: { x: number; z: number }) {
    this.p.lookAt = vers ?? { x: G.crochets.x, z: G.crochets.z }; if (g === this.geste) return; this.geste = g; this.p.anim = g; this.p.animTime = 0;
  }
}
