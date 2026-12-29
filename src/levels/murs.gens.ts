/** CEUX QU'ON RETROUVE. Chacun se tient contre son mur : quand notre lampe passe, son ombre grandit et se couche de l'autre côté, mais ses pieds restent où ils sont. Quelqu'un qui glisserait debout n'aurait plus de poids. Qui vient, et qui manque, dépend de ce que la partie a gardé d'eux. */
import { setAnim } from '../puppets/index';
import type { Puppet, Vec2 } from '../core/types';
import type { World } from './api';
import { Foule } from './foule';
import { porte } from './murs.mains';
import { nord, pan } from './murs.room';

type Mur = Parameters<typeof pan>[0];
interface Temoin { X: number; d: number; n: number; s: number; p: Puppet }
/** Ce qui manque à l'Acteur si on ne lui a pas rapporté son chapeau : le chapeau, et lui seul (`forme` : voir src/puppets/acteur.ts). Tête, bras, cape et canne sont restés sur ses affaires. */
const SANS_CHAPEAU = 16;
/** De combien une tête s'écarte de la lampe, au plus, px */
const COUCHE = 7;

export class Gens {
  private readonly tous: Temoin[] = []; private readonly foules: Foule[] = []; private acteur: { p: Puppet; joue: string; dit: boolean } | null = null; private chien: Puppet | null = null;
  constructor(private readonly w: World, peur: boolean) {
    const f = w.flags, rue = f.rue ?? 0;
    // devant le fossé : la rue, une moitié de chaque côté. Elle vient toute entière si on lui a ouvert ; personne, si on l'a effrayée
    if (!peur) this.foule('rempart', ([[682, 9, 13], [651, 5, 11], [898, 6, 16], [929, 9, 12], [624, 3, 10], [953, 3, 11], [715, 4, 14], [980, 7, 18]] as const).slice(0, rue > 0 ? 8 : 4));
    // la ruine : ceux qu'on a laissés dans la salle attendent encore quelque chose
    if (f.salle === -1) this.foule('m3', [[1534, 4, 12], [1546, 7, 15], [1558, 3, 10], [1570, 6, 17], [1582, 4, 11], [1594, 8, 14], [1606, 3, 19], [1614, 6, 13]]);
    // la cour : elle à sa fenêtre du bas et lui contre l'appui, ou lui seul, le bras en l'air
    if (f.cour === 1) { this.seul('vieille', 'vieille', 1870, 2, 'cour', 'attend', 1).z = 25; this.seul('fils', 'fils', 1902, 3, 'cour', 'debout', -1); } else if (f.cour === -1) this.seul('fils', 'fils', 1880, 6, 'cour', 'leve_bras_deux', 1);
    if (f.acteur === 1 || f.salle !== undefined) { const entier = f.acteur === 1; this.acteur = { p: this.seul('acteur', 'acteur', 2018, 7, 'cour', 'attend', 1, entier ? undefined : SANS_CHAPEAU), joue: entier ? 'salue_bas' : 'salue_aveugle', dit: false }; }
    if ((f.puits_chien ?? 0) < 0) this.chien = this.seul('couche', 'chien', 408, 3, 'place', 'couche', -1);
  }
  private foule(screen: Mur, l: readonly (readonly [number, number, number])[]) {
    const f = new Foule(this.w, l.map(([x, , forme]) => ({ x, z: 0, screen, forme, facing: x < 800 ? 1 : -1 }))); this.foules.push(f); f.gens.forEach((g, i) => { g.p.fil = 190; this.tous.push({ X: l[i]![0], d: l[i]![1], n: pan(screen).n, s: g.p.scale, p: g.p }); });
  }
  private seul(id: string, kind: Puppet['kind'], X: number, d: number, mur: Mur, anim: string, facing: 1 | -1, forme?: number): Puppet {
    const p = this.w.puppet(id, { kind, x: X, screenId: mur, anim, facing, eyes: .8, ...(forme === undefined ? {} : { forme }) }); this.tous.push({ X, d, n: pan(mur).n, s: 1, p }); return p;
  }
  /** `lampe` : où est le soleil ; `vers` : ce que la rue regarde (sinon, nous) */
  update(dt: number, lampe: Vec2, hero: Vec2, vers: { x: number; y: number; z: number } | null) {
    for (const q of this.tous) { if (Math.abs(q.X - hero.x) > 420) continue; const o = porte({ x: lampe.x, y: Math.max(lampe.y, nord(lampe.x) + 12) + q.n - nord(lampe.x) }, q.X, q.d); q.p.penche = COUCHE * Math.tanh((o.x - q.X) / 14); q.p.scale = q.s * Math.min(1.7, o.k); }
    this.foules.forEach((f, i) => { f.regarde(i === 0 && vers ? vers : hero); f.update(dt); });
    const a = this.acteur; if (a && !a.dit && Math.abs(hero.x - 2018) < 74) { a.dit = true; a.p.facing = hero.x < 2018 ? -1 : 1; setAnim(a.p, a.joue); }
    if (this.chien && this.chien.anim === 'couche' && Math.abs(hero.x - 408) < 40) this.chien.lookAt = { x: hero.x, z: 30 };
  }
}
