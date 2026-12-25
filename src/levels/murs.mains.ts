/**
 * LES DEUX MAINS. Une personne à genoux sur chaque rive, à deux profondeurs différentes : leurs ombres ne grandissent pas pareil, et ne se touchent que pour une lampe posée à certains endroits.
 * Tant qu'elles se touchent, elles portent. Quand on a traversé dans le noir, elles se tiennent, et elles n'ont plus besoin de la lampe.
 */
import type { DrawSprite, Puppet, Vec2 } from '../core/types';
import type { World } from './api';
import { Foule } from './foule';
import { bout, chemin, tendue } from './murs.dessins';
import { PLAN as P, pan } from './murs.room';

const N = pan('rempart').n, F = P.fosse, R = P.pont;
/** Genoux au sol, et de combien chacun est devant le mur. */
export const RIVES = [{ x: 735, d: 20, s: 1 }, { x: 861, d: 4, s: -1 }] as const;
/** Écart toléré entre les deux bouts de doigts, px au mur : un vide se voit, des doigts qui se recouvrent se touchent encore. */
export const TOUCHE = { vide: 7, plein: 12 } as const;
/** Une lampe à (x, y) : où tombe au mur l'ombre de ce qui se tient en `X`, à `d` px devant lui, et combien de fois plus grande. */
export function porte(l: Vec2, X: number, d: number): { x: number; k: number } { const e = Math.max(4, l.y - N), k = Math.min(3.2, e / Math.max(1.5, e - Math.min(d, e * .69))); return { x: l.x + (X - l.x) * k, k }; }
/** Les deux bouts de doigts, au mur : ils se touchent quand le premier rejoint le second. */
export const doigts = (l: Vec2, tendu = 1): [number, number] => RIVES.map(r => { const o = porte(l, r.x, r.d); return o.x + r.s * bout(tendu) * o.k; }) as [number, number];

interface Temoin { X: number; d: number; s: number; p: Puppet }
export class Mains {
  private readonly corps: DrawSprite[]; private pont: DrawSprite | null = null; private pousse = 0; private touche = 0; /** 0 repliées .. 1 tendues */ tendu: number; /** abscisse où elles se touchent */ mi = (F.x0 + F.x1) / 2; private lampe: Vec2 = { x: 690, y: N + 30 };
  private readonly temoins: Temoin[] = []; private foule: Foule | null = null;
  /** `peur` : elles ne se tendent que si l'on s'écarte de la lampe ; personne d'autre n'est venu */
  constructor(private readonly w: World, private readonly peur: boolean, public serrees: boolean, qui: { rue: boolean; vieille: number }) {
    this.tendu = peur && !serrees ? 0 : 1; this.corps = RIVES.map(() => ({ frame: tendue(0, 1, 1), x: 0, y: N + 1 })); w.extraSprites.push(...this.corps);
    if (qui.rue) {
      const gens = [[652, 5, 11], [676, 9, 13], [634, 3, 10], [712, 4, 14], [900, 6, 16], [926, 9, 12], [948, 3, 11], [972, 7, 18]] as const, f = this.foule = new Foule(w, gens.map(([x, , forme]) => ({ x, z: 0, screen: 'rempart', forme, facing: x < 800 ? 1 : -1 }))); f.gens.forEach((g, i) => { this.temoins.push({ X: gens[i]![0], d: gens[i]![1], s: g.p.scale, p: g.p }); });
    }
    const seul = (id: string, kind: 'vieille' | 'fils', X: number, d: number, anim: string, facing: 1 | -1) => this.temoins.push({ X, d, s: 1, p: w.puppet(id, { kind, x: X, screenId: 'rempart', anim, facing, eyes: .8 }) });
    if (qui.vieille > 0) { seul('vieille', 'vieille', 992, 5, 'attend', -1); seul('fils', 'fils', 1010, 5, 'debout', -1); } else if (qui.vieille < 0) seul('fils', 'fils', 618, 5, 'leve_bras_deux', 1);
    if (serrees) { this.touche = this.pousse = 1; this.tendu = 1; const l = { x: 721, y: N + 40 }; this.lampe = l; this.placer(l); this.porter(true); }
  }
  /** Elles se touchent, et le chemin est là. */
  get tient() { return this.serrees || this.touche >= 1; }
  private placer(l: Vec2) {
    RIVES.forEach((r, i) => { const o = porte(l, r.x, r.d), c = this.corps[i]!; c.frame = tendue(i as 0 | 1, o.k, this.tendu); c.x = Math.round(o.x); }); const [a, b] = doigts(l, this.tendu); this.mi = Math.max(F.x0 + 14, Math.min(F.x1 - 14, (a + b) / 2)); return b - a;
  }
  private porter(on: boolean) { this.w.setSolidShadow('mains', on, { x: F.x0 - 5, y: N + R.y0, w: F.x1 - F.x0 + 10, h: R.y1 - R.y0 }, true); }
  /** @returns ce qui vient de changer */
  update(dt: number, hero: Vec2): 'prises' | 'lachees' | null {
    const w = this.w, l = w.lantern, posee = !l.carried && l.lit, ou = l.carried ? { x: w.player.pos.x + (w.player.facing === 'w' ? -5 : 5), y: w.player.pos.y + 4 } : { x: l.pos.x, y: l.pos.y + 6 }; let ev: 'prises' | 'lachees' | null = null;
    for (const q of this.temoins) { const o = porte(ou, q.X, q.d); q.p.x = o.x; q.p.scale = q.s * Math.min(1.7, o.k); } this.foule?.regarde(posee ? { x: this.mi, y: N, z: 14 } : hero); this.foule?.update(dt);
    if (!this.serrees) {
      const loin = Math.hypot(hero.x - ou.x, hero.y - ou.y), veut = !this.peur || (posee && loin > 30) ? 1 : l.carried && Math.abs(hero.x - RIVES[0].x) < 170 ? 0 : .35; this.tendu += Math.max(-dt * 2.4, Math.min(dt * .9, veut - this.tendu));
      const e = this.placer(ou), marge = this.touche >= 1 ? 3 : 0, bon = posee && this.tendu > .95 && e < TOUCHE.vide + marge && -e < TOUCHE.plein + marge && ou.x < F.x0 + 4, avant = this.touche >= 1; this.touche = Math.max(0, Math.min(1, this.touche + (bon ? dt / .5 : -dt * 5))); if (!bon && avant) this.touche = 0;
      w.setBelief('mains', posee || l.carried ? Math.max(0, 1 - Math.abs(e) / 34) * .7 : 0, { x: this.mi - 13, y: 2, w: 26, h: 20 }); if (this.touche >= 1 !== avant) { ev = this.touche >= 1 ? 'prises' : 'lachees'; this.porter(!avant); }
    } else w.setBelief('mains', 0, { x: this.mi - 13, y: 2, w: 26, h: 20 });
    const p = this.tient ? Math.min(1, this.pousse + dt * 1.5) : Math.max(0, this.pousse - dt * 5); if (p !== this.pousse || (p > 0 && !this.pont)) { this.pousse = p; if (this.pont) w.extraSprites = w.extraSprites.filter(s => s !== this.pont); this.pont = p > 0 ? { frame: chemin(this.mi, Math.ceil(p * 8) / 8), x: (F.x0 + F.x1) >> 1, y: N + 3, z: -(R.y1 - 1) } : null; if (this.pont) w.extraSprites.push(this.pont); }
    return ev;
  }
  serrer() { this.serrees = true; this.touche = 1; this.porter(true); }
}
