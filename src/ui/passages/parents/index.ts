/** Ceux de la fenêtre. On les voit de dos, à la lueur de l'âtre, le visage tourné l'un vers l'autre.
 *  Ils soulèvent chaque planche des jambes, la plaquent, la clouent. Puis ils n'ont plus rien à faire de leurs mains, sinon les poser sur le petit. */
import { clamp, mix, smooth } from '../../gfx';
import { CLOU_F, CLOU_H, COUPS_F, COUPS_H, FINI, LACHE, MONTE, PRISE_F, PRISE_H, type Planche } from '../deux';
import { cligne, mainPlate, mere, pere, petit, Suivi, type Pose } from './corps';
import { Toile, type Feux } from './toile';
import { Vivants } from './vivants';

const NOEUD = 101, NUQUE = 366;
/** où va leur regard : instant, 0 dehors … 1 de profil, vers le bas (radians) */
type Regard = readonly (readonly [number, number, number])[];
const LUI: Regard = [[0, .05, 0], [7.5, .15, -.06], [9.55, .95, .2], [10.05, .3, .04], [11.86, 1, .02], [12.46, .4, .02], [13.75, .9, .3]], ELLE: Regard = [[0, .1, 0], [7.5, .15, -.08], [9.4, .95, .26], [9.95, .3, .06], [10.85, .85, .2], [11.2, .3, .02], [11.82, 1, -.12], [12.4, .8, .26], [12.75, .3, 0], [13.6, .95, .3]];
/** le petit : 1 vers sa droite, -1 vers sa gauche */
const ENFANT: Regard = [[0, .1, 0], [10, -.2, 0], [13.2, -.12, .12], [14.9, -.95, -.34]];
const vise = (r: Regard, t: number) => { let n = 0; while (n < r.length - 1 && t >= r[n + 1]![0]) n++; return r[n]!; };

export class Parents extends Vivants {
  protected readonly fuite = 1.5; protected readonly feux: Feux = { rais: this.rais, sx: 318, sy: 112, mur: this.M, lueur: { v: 1 }, feu: (x, y) => { const u = (x - 236) / 300, v = (y - 250) / 210; return (.1 + .86 / (1 + 2.6 * (u * u + v * v))); } };
  private readonly s = { hx: new Suivi(NUQUE, 6), hy: new Suivi(150, 11), ht: new Suivi(.05, 9), hn: new Suivi(0, 9), hp: new Suivi(0, 9), fx: new Suivi(NOEUD, 4), fy: new Suivi(172, 11), ft: new Suivi(.1, 9), fn: new Suivi(0, 9), fp: new Suivi(0, 9), jupe: new Suivi(0, 6), et: new Suivi(.1, 9), en: new Suivi(0, 8), ex: new Suivi(262, 6), ep: new Suivi(0, 6), cheveu: new Suivi(0, 12) };
  /** Elle est lourde : elle part lentement, on la hisse, elle touche. */
  protected override ou(p: Planche) { const q = (this.quand - (p.t - MONTE)) / MONTE; if (q <= 0) return null; const k = q >= 1 ? 1 : smooth(0, 1, q ** .9); return { y: mix(280, p.y, k), a: p.a + .06 * (1 - k) * (p.y > 100 ? 1 : -1) }; }
  /** combien ils plient les jambes : ils vont la chercher, ils la hissent, et la poussent des épaules quand elle touche */
  private ploie() { const n = this.cours, p = this.planches[n]!, t = this.t; if (!n) return 0; const de = Math.max(7.2, this.planches[n - 1]!.t + LACHE), a = smooth(de, p.t - MONTE, t), m = (t - p.t + MONTE) / MONTE; return m < 0 ? a : m < 1 ? 1 - smooth(0, .92, m) * 1.12 : -.12 * (1 - smooth(1, 1.6, m)); }
  /** tout est cloué : par les fentes, il ne reste presque rien à voir bouger */
  protected override rythme() { return this.t > FINI + .3 ? 4 : this.t > 8.4 ? 3 : 2; }
  override step(dt: number) {
    super.step(dt); const s = this.s, t = this.t, fin = smooth(FINI + .35, FINI + 1.5, t), Y = this.planches[this.cours]!.y, haut = clamp((Y - 130) * .17, -9, 15) * (1 - fin) + 2 * fin, pl = this.ploie(), va = (f: Suivi, b: number) => { f.va(b, dt); };
    va(s.hy, 147 + haut + 17 * pl); va(s.fy, 169 + haut + 15 * pl); va(s.hx, NUQUE - 5 * pl - 12 * fin); va(s.fx, NOEUD + 4 * pl + 50 * fin); va(s.hp, -.05 * pl - .05 * fin); va(s.fp, .05 * pl + .05 * fin);
    const h = vise(LUI, t), f = vise(ELLE, t), e = vise(ENFANT, t), leve = clamp((130 - this.tenue()) * .003, 0, .16) * (1 - fin); va(s.ht, h[1]); va(s.hn, leve - h[2]); va(s.ft, f[1]); va(s.fn, f[2] - leve); va(s.et, e[1]); va(s.en, e[2]); va(s.jupe, clamp(-s.fx.u * .16 - s.fy.u * .02, -6, 6)); va(s.ex, 262 - 5 * smooth(14.4, 15.4, t)); va(s.ep, -.1 * smooth(14.4, 15.4, t)); va(s.cheveu, clamp(-s.fy.u * .012 + this.elanF * 1.4, -2, 2));
  }
  /** le marteau : [0 levé … 1 sur le clou, 0 le long du corps … 1 en l'air, lequel des deux clous] */
  private geste(coups: readonly number[]): [number, number, number] {
    const p = this.clouee(coups), q = this.t - p.t, A = coups[0]!, B = coups[1]!, tombe = (h: number) => q > h ? 1 - smooth(h + .025, h + .15, q) : clamp((q - h + .075) / .075) ** 2.2; if (p === this.planches[0]) return [0, 0, 0];
    return [q > B - .08 ? (q > B ? 1 - .35 * smooth(B + .05, B + .22, q) : tombe(B)) : tombe(A), smooth(A - .42, A - .08, q) * (1 - smooth(B + .06, B + .36, q)), q > A + .04 ? 1 : 0];
  }
  /** le bras au marteau : la main, l'angle du fer */
  private frappeur(cx: number, coups: readonly number[], s: number, repos: { x: number; y: number }, k: number) {
    const p = this.clouee(coups), [c, arme, n] = this.geste(coups), nx = cx + mix(-3, 5, n), o = this.ou(p), ny = (o ? o.y : 280) + (nx - 240) * p.a + mix(-6, 7, n), rot = s * mix(1.05, .06, c), L = 28 * k, hx = nx + s * mix(20, L * .06, c), hy = ny + mix(36, L, c), r = smooth(0, 1, arme); return { md: { x: mix(repos.x, hx, r), y: mix(repos.y, hy, r) + 8 * Math.sin(Math.PI * r) * (r < 1 ? 1 : 0) }, am: mix(s * 2.5, rot, r), c: c * r };
  }
  protected override poser(q: Toile) {
    const t = this.t, s = this.s, y = this.tenue(), p = this.planches[this.cours]!, fin = smooth(FINI + .35, FINI + 1.4, t), souffle = Math.sin(this.vie * 1.9), pousse = 1 - fin, bas = (yy: number) => clamp((150 - yy) / 70, -.25, 1);
    // le petit, sur la pointe des pieds, le nez au ras de la planche
    const monte = 46 * (1 - smooth(9.3, 9.75, t)) + 12 * (1 - smooth(9.95, 10.35, t)) + 9 * smooth(13, 13.5, t), signe = smooth(10.75, 11.15, t) * (1 - smooth(12.75, 13.25, t)), v = Math.sin((t - 10.8) * 9.5) * signe, ey = 226 + monte + .5 * Math.sin(this.vie * 2.6), ex = s.ex.v + 1.2 * v;
    // lui : une main sur la planche, puis sur la tête du petit
    const hx = s.hx.v + .7 * Math.sin(this.vie * .37), hy = s.hy.v + souffle * .7, H = this.frappeur(CLOU_H - 8, COUPS_H, 1, { x: hx + 46, y: hy + 78 }, 1.05), gh = { x: mix(PRISE_H, ex + 20, fin), y: mix(y + (PRISE_H - 240) * p.a, ey + 7 + .8 * Math.sin(this.vie * 1.3) * fin, fin) - 12 * Math.sin(Math.PI * fin) };
    const lui: Pose = { x: hx, y: hy, penche: s.hp.v + .012 * this.elan, eg: bas(gh.y) * pousse - .1 * fin, ed: bas(H.md.y) - .25 * this.elan, tour: s.ht.v, hoche: s.hn.v - .035 * this.elan, cou: 1.6 * this.elan + 1.5 * clamp(bas(gh.y)), mg: gh, ...H, plat: mix(-.12, -.9, fin), cligne: cligne(this.vie, 1), traine: 0 };
    const fx = s.fx.v + .6 * Math.sin(this.vie * .43 + 2), pas = Math.abs(Math.sin(Math.PI * clamp((s.fx.v - NOEUD) / 25, 0, 2))) * 2.2, fy = s.fy.v - souffle * .6 - pas, F = this.frappeur(CLOU_F - 2, COUPS_F, -1, { x: fx - 36, y: fy + 62 }, .92), mf = { x: mix(PRISE_F, ex - 19, fin), y: mix(y + (PRISE_F - 240) * p.a + 2, ey + 9 + .8 * Math.sin(this.vie * 1.1) * fin, fin) };
    const elle: Pose = { x: fx, y: fy, penche: s.fp.v - .014 * this.elanF, eg: bas(F.md.y - 14) - .25 * this.elanF, ed: bas(mf.y - 14) * pousse - .1 * fin, tour: s.ft.v, hoche: s.fn.v + .04 * this.elanF, cou: 1.4 * this.elanF + clamp(bas(mf.y - 14)), mg: F.md, md: mf, am: F.am, c: F.c, plat: mix(.12, 1, fin), cligne: cligne(this.vie, 2), traine: s.jupe.v + s.cheveu.v };
    const g = pere(q, lui), d = mere(q, elle);
    if (t > 9.3) petit(q, { x: ex, y: ey, tour: s.et.v, hoche: s.en.v + .05 * v, penche: s.ep.v + .03 * v, main: signe > .01 ? { x: ex + mix(-15, -21 + 5 * v, signe), y: ey + mix(24, -26 - Math.abs(v), signe) } : null, geste: .3 * v - .1, cligne: cligne(this.vie, 3), vent: .4 * Math.sin(this.vie * 1.7) + v * .6 });
    if (fin > .5) { mainPlate(q, g.x, g.y, lui.plat, 1, 1.08); mainPlate(q, d.x, d.y, elle.plat, -1, .92); }
  }
}
