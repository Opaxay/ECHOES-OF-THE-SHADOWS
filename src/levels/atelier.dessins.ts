/** L'atelier : le fil rouge, de la main au cerf-volant, la porte du fond quand elle s'ouvre, et un bras tendu. */
import type { DrawSprite, Frame, RGB } from '../core/types';
import type { World } from './api';
import { PLAN as P } from './atelier.room';
import { image } from './puits.dessins';

const ROUGE: readonly RGB[] = [[140, 28, 44], [204, 46, 54], [244, 100, 80]], brin = (n: number) => ({ c: ROUGE[n % 7 === 0 ? 2 : n % 5 === 2 ? 0 : 1]!, e: .26 });
const garde = <K>(f: (k: K) => Frame) => { const m = new Map<K, Frame>(); return (k: K) => { let v = m.get(k); if (!v) m.set(k, v = f(k)); return v; }; };
const droit = garde((n: number) => image(1, Math.max(1, n), (_, z) => brin(z)));
/** Un trait continu de hauteur y(x), jusqu'à la part `reste`. */
const trait = (w: number, h: number, reste: number, y: (x: number) => number, e?: number) => image(w, h, (x, z) => { const a = Math.round(y(x)), b = Math.round(y(Math.min(w - 1, x + 1))); return x < w * reste && z >= Math.min(a, b) && z <= Math.max(a, b) ? { ...brin(x), ...(e ? { e } : {}) } : null; });
const [C0, C1] = P.crochets as [{ x: number; z: number }, { x: number; z: number }], L = C1.x - C0.x, CRANS = 12;
/** Entre les deux crochets : `creux` px au milieu, et la part qui n'a pas encore filé, en douzièmes. */
const couche = garde((k: string) => { const [creux, reste] = k.split(' ').map(Number) as [number, number]; return trait(L, creux + 1, reste / CRANS, x => creux * (1 - 4 * (x / L) * (1 - x / L))); });
/** Au sol, du cerf-volant à la bobine. */
const traine = garde((n: number) => trait(40, 14, n / CRANS, x => 6 + 3 * Math.sin(x * .19) - x * .08, .1));

/** Le fil : rien d'autre n'est rouge ici. Tendu, il dit qui tient quoi ; lâché, il file par les crochets et tombe. */
export class Fil {
  private s: DrawSprite[]; /** s depuis qu'elle l'a lâché ; -1 : elle le tient */ private lache = -1; /** 0 raide .. 1 mou */ mou = .4;
  constructor(w: World, tenu: boolean, auSol: boolean) {
    const s = (x: number, y: number): DrawSprite => ({ x, y, z: 0, frame: droit(1), alpha: 0 });
    this.s = [s(C0.x - 1, P.cerf.y + 1), s(C0.x + (L >> 1), P.mur + 7.2), s(C1.x, P.mur + .8), s(C1.x, P.lit.y1 - 3), s(170, 186)]; if (!tenu) this.lache = auSol ? 9 : Infinity; w.extraSprites.push(...this.s);
  }
  lacher() { this.lache = 0; }
  /** On a ramassé l'un des deux bouts : il s'enroule. */
  ramasser() { this.lache = Infinity; }
  /** `cerf` : hauteur de sa croix ; `main` : où est la main sur le mur ; `bobine` : hauteur du dessus de la bobine, sur le lit. */
  update(dt: number, cerf: number, main: { x: number; z: number }, bobine: number) {
    const [a, b, c, d, sol] = this.s as [DrawSprite, DrawSprite, DrawSprite, DrawSprite, DrawSprite], haut = P.mur + 7 - C0.z, tenu = this.lache < 0; if (!tenu) this.lache += dt; const t = this.lache;
    const pose = (q: DrawSprite, z: number, n: number) => { q.z = z; q.alpha = n >= 1 ? 1 : 0; q.frame = droit(Math.max(1, Math.round(n))); }, entre = (creux: number, reste: number) => { b.frame = couche(`${creux} ${reste}`); b.z = C0.z - creux; b.alpha = reste ? 1 : 0; };
    if (tenu) {
      pose(a, cerf, P.cerf.y + 1 - cerf - haut); entre(Math.round(5 * this.mou), CRANS); c.x = d.x = Math.round(main.x);
      pose(c, main.z, P.mur + .8 - main.z - haut); pose(d, bobine, P.lit.y1 - 3 - bobine - (P.mur - main.z)); return;
    }
    // d'abord il mollit, puis il file vers le cerf-volant, et le dernier brin tombe
    const file = Math.max(0, Math.min(1, (t - .25) / .5)), tombe = Math.max(0, Math.min(1, (t - .7) / .3)); c.alpha = d.alpha = 0;
    entre(Math.round(5 + 3 * Math.min(1, t / .25)), Math.round(CRANS * (1 - file))); pose(a, cerf, (P.cerf.y + 1 - cerf - haut) * (1 - tombe * tombe));
    sol.alpha = t < Infinity && t > .8 ? 1 : 0; sol.frame = traine(Math.round(CRANS * Math.min(1, Math.max(0, (t - .8) / .9))));
  }
}

const BOIS: readonly RGB[] = [[34, 20, 38], [58, 36, 48], [92, 56, 58], [130, 84, 72], [170, 122, 88]], LP = P.porte.demi * 2, HP = P.porte.z;
/** La porte du fond, ouverte de n huitièmes : le battant se retire à droite ; derrière, un long couloir, et un peu de chaud tout au bout. */
const battant = garde((n: number) => { const k = n / 8, bord = Math.round((LP - 5) * k); return image(LP, HP, (x, z) => {
  if (x < bord) { const fond = Math.hypot((x - LP / 2) / 7, (z - 9) / 12); return { c: fond < 1 ? [74, 42, 46] : [18, 11, 26], e: fond < 1 ? .3 * (1 - fond) : 0 }; }
  if (x === bord) return { c: BOIS[4]! }; const u = (x - bord) / (LP - bord) * LP, barre = Math.abs(z - 12) < 3 || Math.abs(z - 48) < 3; return { c: BOIS[Math.max(0, (barre ? 3 : Math.floor(u) % 8 === 0 ? 0 : 2) - (k > .5 ? 1 : 0))]!, nx: -k };
}); });
export class Porte {
  private s: DrawSprite | null = null;
  constructor(private w: World) {}
  /** k : 0 fermée .. 1 ouverte */
  ouvrir(k: number) {
    const n = Math.round(k * 8), w = this.w; if (!n) { if (this.s) w.extraSprites = w.extraSprites.filter(q => q !== this.s); this.s = null; return; }
    if (!this.s) w.extraSprites.push(this.s = { frame: battant(n), x: P.porte.x, y: P.mur + 1.4 }); this.s.frame = battant(n);
  }
}

const BRAS: Record<string, RGB> = { o: [20, 16, 38], n: [38, 34, 70], m: [58, 54, 104], b: [104, 92, 118], c: [156, 142, 154], d: [70, 58, 92] };
/** Son bras, à lui, tendu vers la couverture : la manche, le poignet bandé, les doigts posés à plat. On le lit du haut vers le bas ; il pousse par les doigts. */
const DESSIN = ['....occo...', '...ocbccco.', '...ocbcbco.', '...odccbo..', '....obdo...', '....occo...', '...obdo....', '...ommo....', '..onmmo....', '..onmo.....', '..onmo.....', '.onmmo.....', '.onmo......', 'onnmo......', 'onnmo......', 'onno.......'];
const bras = garde((n: number) => { const H = DESSIN.length, h = Math.round(H * n / 6), w = DESSIN[0]!.length, g = Math.round((H - h) * .35); return image(w, h, (x, z) => { const c = BRAS[DESSIN[h - 1 - z]![x + g] ?? '.']; return c ? { c } : null; }); });
export class Bras {
  private s: DrawSprite = { x: P.genoux.x + 9, y: P.genoux.y - .5, z: 17, frame: bras(1), alpha: 0 }; private k = 0;
  constructor(w: World) { w.extraSprites.push(this.s); }
  update(dt: number, tendu: boolean) { this.k = Math.max(0, Math.min(1, this.k + (tendu ? dt / .5 : -dt / .18))); this.s.frame = bras(Math.max(1, Math.round(this.k * 6))); this.s.alpha = this.k > .1 ? 1 : 0; }
}
