/** L'atelier : le fil rouge, de la main au cerf-volant, la porte du fond quand elle s'ouvre, et ce qui d'une main d'ombre dépasse sur le drap. */
import type { DrawSprite, Frame, RGB, Vec2 } from '../core/types';
import type { World } from './api';
import { PLAN as P } from './atelier.room';
import { image } from './puits.dessins';

const ROUGE: readonly RGB[] = [[140, 28, 44], [204, 46, 54], [244, 100, 80]], brin = (n: number) => ({ c: ROUGE[n % 7 === 0 ? 2 : n % 5 === 2 ? 0 : 1]!, e: .26 });
const garde = <K>(f: (k: K) => Frame) => { const m = new Map<K, Frame>(); return (k: K) => { let v = m.get(k); if (!v) m.set(k, v = f(k)); return v; }; };
const droit = garde((n: number) => image(1, Math.max(1, n), (_, z) => brin(z)));
/** Un brin tendu en biais : de son bout du haut, il va de `dx` px de côté et descend de `dy`. */
const biais = garde((k: string) => {
  const [dx, dy] = k.split(' ').map(Number) as [number, number], n = Math.max(Math.abs(dx), dy, 1), w = Math.abs(dx) + 1, pts = new Map<number, number>();
  for (let i = 0; i <= n; i++) pts.set(Math.round(dy * (1 - i / n)) * w + Math.round(dx * i / n) + (dx < 0 ? w - 1 : 0), n - i); return image(w, dy + 1, (x, z) => { const i = pts.get(z * w + x); return i === undefined ? null : brin(i); });
});
/** Un trait continu de hauteur y(x), jusqu'à la part `reste`. */
const trait = (w: number, h: number, reste: number, y: (x: number) => number, e?: number) => image(w, h, (x, z) => { const a = Math.round(y(x)), b = Math.round(y(Math.min(w - 1, x + 1))); return x < w * reste && z >= Math.min(a, b) && z <= Math.max(a, b) ? { ...brin(x), ...(e ? { e } : {}) } : null; });
const [C0, C1] = P.crochets as [{ x: number; z: number }, { x: number; z: number }], L = C1.x - C0.x, CRANS = 12;
/** Entre les deux crochets : `creux` px au milieu, et la part qui n'a pas encore filé, en douzièmes. */
const couche = garde((k: string) => { const [creux, reste] = k.split(' ').map(Number) as [number, number]; return trait(L, creux + 1, reste / CRANS, x => creux * (1 - 4 * (x / L) * (1 - x / L))); });
/** Au sol, du cerf-volant à la bobine. */
const traine = garde((n: number) => trait(40, 14, n / CRANS, x => 6 + 3 * Math.sin(x * .19) - x * .08, .1));

/** Le fil : rien d'autre n'est rouge ici. Tendu, il dit qui tient quoi ; lâché, il file par les crochets et tombe. */
export class Fil {
  private s: DrawSprite[]; /** s depuis qu'elle l'a lâché ; -1 : elle le tient */ private lache = -1; /** 0 raide .. 1 mou */ mou = .4; /** à l'écran, d'où elle l'a lâché */ private doigts: Vec2 = { ...C1, y: P.mur };
  constructor(w: World, tenu: boolean, auSol: boolean) {
    const s = (x: number, y: number): DrawSprite => ({ x, y, z: 0, frame: droit(1), alpha: 0 });
    this.s = [s(C0.x - 1, P.cerf.y + 1), s(C0.x + (L >> 1), P.mur + 7.2), s(C1.x, P.mur + .8), s(C1.x, P.lit.y1 - 3), s(170, 186)]; if (!tenu) this.lache = auSol ? 9 : Infinity; w.extraSprites.push(...this.s);
  }
  lacher() { this.lache = 0; }
  /** On a ramassé l'un des deux bouts : il s'enroule. */
  ramasser() { this.lache = Infinity; }
  /** `cerf` : hauteur de sa croix ; `main` : où est la main, sur le mur ou plus bas, sur le drap ; `bobine` : où est le dessus de la bobine. Tout se tend d'un point à l'autre de l'image. */
  update(dt: number, cerf: number, main: { x: number; z: number }, bobine: { x: number; z: number }) {
    const [a, b, c, d, sol] = this.s as [DrawSprite, DrawSprite, DrawSprite, DrawSprite, DrawSprite], haut = P.mur + 7 - C0.z, tenu = this.lache < 0; if (!tenu) this.lache += dt; const t = this.lache;
    const pose = (q: DrawSprite, z: number, n: number) => { q.z = z; q.alpha = n >= 1 ? 1 : 0; q.frame = droit(Math.max(1, Math.round(n))); }, entre = (creux: number, reste: number) => { b.frame = couche(`${creux} ${reste}`); b.z = C0.z - creux; b.alpha = reste ? 1 : 0; };
    /** `y` : la profondeur où on le peint ; `h`, `m` : ses deux bouts à l'écran */
    const tend = (q: DrawSprite, y: number, h: Vec2, m: Vec2) => { if (h.y > m.y) [h, m] = [m, h]; const x0 = Math.round(h.x), y0 = Math.round(h.y), dx = Math.round(m.x) - x0, dy = Math.round(m.y) - y0; q.frame = biais(`${dx} ${dy}`); q.x = Math.min(x0, x0 + dx) + q.frame.ax; q.y = y; q.z = y - y0 - dy; q.alpha = 1; };
    const croc = { x: C1.x, y: haut }, bas = { x: bobine.x, y: P.lit.y1 - 3 - bobine.z }, bord = P.lit.y0 - P.lit.z;
    if (tenu) {
      const m = { x: main.x, y: P.mur - main.z }; this.doigts = m; pose(a, cerf, P.cerf.y + 1 - cerf - haut); entre(Math.round(5 * this.mou), CRANS);
      tend(c, m.y > bord ? P.lit.y1 - 3 : P.mur + .8, croc, m); tend(d, P.lit.y1 - 3, m, bas); return;
    }
    // d'abord le bout lâché remonte jusqu'au crochet et l'autre mollit, puis tout file vers le cerf-volant, et le dernier brin tombe
    const monte = Math.min(1, (t / .34) ** 1.6), vers = (p: Vec2, q: Vec2, k: number) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }), file = Math.max(0, Math.min(1, (t - .32) / .46)), tombe = Math.max(0, Math.min(1, (t - .7) / .3));
    if (monte < 1) tend(c, c.y, croc, vers(this.doigts, croc, monte)); else c.alpha = 0; if (t < .1) tend(d, d.y, vers(this.doigts, bas, t / .1), bas); else d.alpha = 0;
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

// ───── sa main, au pied du mur ─────
/**
 * Une ombre qui descend le long d'un mur ne s'arrête pas au bord du lit : elle passe sur le drap. Ses doigts y viennent chercher les nôtres, les seuls d'ici à être en vrai.
 * Le bras est repeint par-dessus elle, de plus en plus noir, un fil de jour de chaque côté : sans lui, on ne verrait pas à qui est cette main.
 */
const NOIR: Record<string, RGB> = { x: [16, 9, 24], o: [62, 34, 54] }, PEAU: RGB = [50, 32, 46], JOUR: RGB = [150, 82, 58];
/** Du poing fermé sur son fil aux doigts grands ouverts, de haut en bas ; le poignet au milieu. */
const MAINS: readonly (readonly string[])[] = [
  ['...xxx...', '..xxxxx..', '.xxxxxxx.', '.xxoxoxx.', '.xxoxoxx.', '..xoxox..'], ['...xxx...', '..xxxxx..', '.xxxxxxx.', '.xxxoxxx.', '.xoxoxox.', '.xoxoxo..', '..x.x....'],
  ['...xxx...', '..xxxxx..', '.xxxxxxx.', 'xxxxxxxx.', 'x.xoxoxx.', '..x.x.x..', '..x.x.x..'], ['...xxx...', '..xxxxx..', '.xxxxxxxx', 'xxxxxxx.x', 'x.xxxxx..', '.x.x.x.x.', '.x.x.x.x.', '...x.x...'],
];
const doigts = garde((k: string) => { const [n, coupe] = k.split(' ').map(Number) as [number, number], l = MAINS[n]!.slice(coupe), h = l.length; return image(9, h, (x, z) => { const c = NOIR[l[h - 1 - z]![x]!]; return c ? { c } : null; }); });
/** Le bras, de l'épaule au poignet par le coude, en px depuis l'épaule ; le fil de jour s'arrête à la ligne `clair`, où commence le drap. */
const manche = garde((k: string) => {
  const [cx, cy, mx, my, clair] = k.split(' ').map(Number) as [number, number, number, number, number], g = Math.min(0, cx, mx) - 2, w = Math.max(0, cx, mx) + 3 - g, axe = (r: number) => Math.round(r < cy ? cx * r / cy : cx + (mx - cx) * (r - cy) / Math.max(1, my - cy)) - g;
  const f = image(w, my + 1, (x, z) => { const r = my - z, d = Math.abs(x - axe(r)), n = Math.min(1, r / clair) ** 1.5; return d < 2 ? { c: PEAU.map((v, i) => v + (NOIR.x![i]! - v) * n) as RGB } : d === 2 && r > 1 && r < clair ? { c: JOUR, e: .1 } : null; }); f.ax = -g; return f;
});
export class Main {
  private bras: DrawSprite; private main: DrawSprite;
  constructor(w: World) { const q = (y: number): DrawSprite => ({ x: 0, y, z: 0, frame: doigts('0 0'), alpha: 0 }); this.bras = q(P.lit.y1 - 1); this.main = q(P.genoux.y + .5); w.extraSprites.push(this.bras, this.main); }
  /** `bras` : épaule, coude, poignet, sur le mur ; `ouverte` 0 le poing .. 1 */
  update(bras: { x: number; z: number }[], ouverte: number) {
    const bord = P.lit.y0 - P.lit.z - 1, [e, c, m] = bras.map(q => ({ x: Math.round(q.x), y: P.mur - q.z })) as [Vec2, Vec2, Vec2]; m.y += 3 * Math.max(0, Math.min(1, (m.y - bord + 5) / 7)); // sur le drap, elle s'allonge
    for (const q of [e, c, m]) q.y = Math.round(q.y); const n = Math.max(0, Math.min(MAINS.length - 1, Math.round(ouverte * (MAINS.length - 1)))), coupe = Math.max(0, bord - m.y), l = MAINS[n]!.length - coupe;
    this.main.alpha = l > 0 ? 1 : 0; if (l > 0) Object.assign(this.main, { frame: doigts(`${n} ${coupe}`), x: m.x, z: this.main.y - (m.y + coupe + l - 1) });
    // il ne se détache d'elle que lorsqu'il lui passe devant
    const b = this.bras; b.alpha = m.y > c.y && c.y > e.y ? Math.max(0, Math.min(1, (m.y - 134) / 8)) : 0; if (b.alpha) Object.assign(b, { frame: manche(`${c.x - e.x} ${c.y - e.y} ${m.x - e.x} ${m.y - e.y} ${bord - e.y}`), x: e.x, z: b.y - m.y });
  }
}
