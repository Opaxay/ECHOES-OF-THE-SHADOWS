/**
 * L'ADIEU DU CHIEN, EN UN SEUL MOUVEMENT : il court à l'échelle, se dresse contre elle, les pattes sur un barreau, et il appelle vers le haut.
 * Il finit d'abord ce qu'il fait, va à sa place, regarde l'échelle, et alors seulement il commence. Rien de ce qui suit ne revient en arrière.
 */
import type { Puppet } from '../core/types';
import { tournure } from '../puppets/index';
import { Pattes } from './puits.chien';

/** De l'axe de l'échelle à lui, px, et l'écart admis : ses pattes de devant se posent sur le bois. */
const PIED = 27, MARGE = 1.6;
/** Plus près de l'axe que ça, il est derrière les barreaux. */
const DERRIERE = 14;
/** Un geste ne commence qu'une fois ses quatre pattes au sol. */
const ASSIS = new Set(['attend_assis', 'regarde_haut', 'assis_ordre', 'assied']);
/** L'instant où il n'y a plus rien à attendre de lui, s. */
const FINI = 5.9;

const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Adieu extends Pattes {
  private but: number | null = null; private pose = false; private seul = false;
  constructor(p: Puppet, v: number, private echelle: number) { super(p); this.v = v; }
  /** La lumière est partie : ce qu'il avait à dire peut venir. */
  plaindre() { this.seul = true; }
  get fini() { return this.p.anim === 'appelle' && this.p.animTime >= FINI; }
  /** Ce que ses yeux valent encore, 0..1. */
  get regard() { return this.fini ? 0 : .7; }

  update(dt: number) {
    const p = this.p; if (!this.pose) { if (this.venir(dt)) { this.pose = true; this.commencer(); } return; }
    if (this.fin('se_dresse')) this.joue('se_hisse'); else if (this.seul && this.fin('se_hisse')) this.joue('appelle');
  }
  private joue(nom: string, allure = 1) { const p = this.p; p.anim = nom; p.animTime = 0; p.allure = allure; }
  /** À sa place, tourné vers l'échelle : le premier geste, selon comment il se tient. */
  private commencer() { const assis = ASSIS.has(this.p.anim); this.v = 0; this.joue(assis ? 'se_dresse' : 'se_hisse', assis ? 1.4 : 1); }

  /** Il va à sa place sans jamais s'asseoir en chemin. Vrai quand il y est, tourné du bon côté. */
  private venir(dt: number): boolean {
    const p = this.p, E = this.echelle; if (this.pris()) return false;
    // il tournait sur lui-même : le demi-tour en cours se finit, et il repart du côté qu'il montre
    if (p.anim === 'tourne_en_rond') { const a = tournure(p); if (a > 3 && a < 177) return false; if (a > 90) p.facing = -p.facing as 1 | -1; this.joue('debout'); return false; }
    // à droite, le pilier est tout près : il y reste au ras de l'échelle
    this.but ??= (c => c < 0 ? serre(p.x, E - PIED - MARGE, E - PIED + MARGE) : E + PIED)(p.x < E - DERRIERE ? -1 : p.x > E + DERRIERE ? 1 : -p.facing);
    const d = this.but - p.x, vers = this.but < E ? 1 : -1; if (Math.abs(d) < 3 && Math.abs(this.v) < 9) { if (p.facing === vers) return true; this.face(vers); return false; }
    // lancé de l'autre côté, il freine d'abord ; puis il regarde l'échelle avant d'y aller
    if (this.v * vers < -9 && this.v * p.facing > 0) { this.freiner(dt); return false; } if (p.facing !== vers) { this.v = 0; this.face(vers); return false; }
    if (!this.debout()) { this.v = 0; return false; }
    // passé trop près, ou derrière les barreaux : quelques pas à reculons, sans la quitter des yeux
    if (d * vers < 0) { this.reculer(Math.sign(d), Math.abs(d), dt); return false; }
    this.aller(this.but, d * vers > 74 ? 122 : d * vers > 20 ? 56 : 25, dt); return false;
  }
}
