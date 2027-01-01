/** LES PINCEAUX DE LA FRESQUE : des formes pleines tramées au pinceau sec, des cernes, des traits gravés. Tout s'écrit en pigments (src/ui/fresque.compo.ts), jamais en couleurs. */
import { CRAIE, CREUSE, LEVRE, NUIT, OCRE, OR, PAN, ROUGE, SUIE, TENU, VERT } from '../../src/ui/fresque.compo';
import { fbm, noise } from '../paint/kit';

export { CRAIE, NUIT, OCRE, OR, ROUGE, SUIE, VERT };
/** x, y ; un troisième terme : le trait casse ici au lieu de tourner */
export type Pt = readonly [number, number, 1?];
export type Rampe = readonly number[];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const T2 = Math.PI * 2;
/** tourne et pose des points */
export const place = (pts: readonly Pt[], o: { x?: number; y?: number; a?: number; k?: number; kx?: number }): Pt[] => { const c = Math.cos(o.a ?? 0), s = Math.sin(o.a ?? 0), k = o.k ?? 1, kx = o.kx ?? 1; return pts.map(([x, y, b]) => { const X = x * k * kx, Y = y * k; return [(o.x ?? 0) + X * c - Y * s, (o.y ?? 0) + X * s + Y * c, b] as Pt; }); };

/** courbe qui passe par tous les points (Catmull-Rom), sauf là où elle casse */
export function courbe(p: readonly Pt[], ferme: boolean): [number, number][] {
  const n = p.length, out: [number, number][] = [], at = (i: number) => ferme ? p[((i % n) + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), a = b[2] ? b : at(i - 1), d = c[2] ? c : at(i + 2), pas = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
    if (b[2] && c[2]) { out.push([b[0], b[1]]); continue; }
    for (let k = 0; k < pas; k++) { const t = k / pas, t2 = t * t, t3 = t2 * t, f = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); out.push([f(0), f(1)]); }
  }
  if (!ferme) { const l = p[n - 1]!; out.push([l[0], l[1]]); } return out;
}

export interface Facon {
  /** ton moyen 0..1 dans la rampe */ t?: number; /** d'où vient le jour (vers lui), et l'épaisseur du modelé, px */ jour?: readonly [number, number]; epais?: number; /** force du modelé */ relief?: number;
  /** sens du pinceau (radians) et force de ses traînées */ sens?: number; poil?: number; /** ce que la trame mêle, 0..1 */ trame?: number;
  /** pigment du cerne ; 0 : aucun */ cerne?: number; /** le cerne saute du côté du jour */ ouvert?: boolean; /** pigment du filet clair, du côté du jour */ filet?: number;
  /** la peinture a tenu ici */ tenu?: boolean; /** d'où partent les traînées : suit un morceau qui bouge */ ancre?: readonly [number, number]; /** ton en plus, au pixel */ plus?: (x: number, y: number) => number; /** instant où l'or brille, 0..255 */ phase?: (x: number, y: number) => number; graine?: number;
  /** couverture 0..1 : au pinceau sec, la brique reste nue par endroits */ couvre?: (x: number, y: number) => number;
  /** Ce qui bouge emporte ses touches : elles se comptent depuis `ancre`, tournées de `rot` (radians, à l'écran) ; un trait les porte le long de lui-même. */ suit?: boolean; rot?: number; /** ou bien : où est ce pixel dans la pièce d'étoffe */ local?: (x: number, y: number) => readonly [number, number];
}
/** Une touche ne change de ton que s'il le faut vraiment : au bord de deux tons, elle garde celui de l'image d'avant. */
const TIENT = .34, CASE = (u: number, v: number) => (Math.round(u) + 512) * 1024 + Math.round(v) + 512;

/** à quoi tient une forme : son point fixe, et de combien elle a tourné, radians à l'écran */
export interface Corps { ancre: readonly [number, number]; rot: number }

/** 1 au milieu du pan, 0 à ses bords : aucun coup de brosse ne s'arrête net */
export const marge = (x: number, y: number) => Math.min(1, lisse(0, 30, x + 8 * noise(y * .2, 3, 5)), lisse(PAN.w, PAN.w - 30, x - 8 * noise(y * .2, 4, 5)), lisse(-6, 16, y));

export class Toile {
  readonly c: Uint8Array; readonly r: Uint8Array; readonly g: Uint8Array;
  constructor(readonly w: number = PAN.w, readonly h: number = PAN.h) { const n = w * h; this.c = new Uint8Array(n); this.r = new Uint8Array(n); this.g = new Uint8Array(n); }
  /** la même toile, une image plus tôt ; et le ton de chaque touche, forme par forme */ avant: Toile | null = null; formes: Map<number, number>[] = []; /** ce qu'on y peint bouge */ vivant = false;
  /** rien ne se peint là où elle rend faux */ cadre: ((x: number, y: number) => boolean) | null = null;
  px(x: number, y: number, c: number, o: { tenu?: boolean; r?: number; g?: number } = {}) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || (this.cadre && !this.cadre(x, y))) return; const i = y * this.w + x; this.c[i] = c; this.r[i] = (o.tenu ? TENU : 0) | (o.r ?? 0); this.g[i] = o.g ?? 0; }
  lit(x: number, y: number) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.c[y * this.w + x]!; }

  /** pixels couverts par une forme fermée */
  masque(pts: readonly (readonly [number, number])[]): { x0: number; y0: number; w: number; h: number; m: Uint8Array } {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; const w = Math.ceil(x1) + 2 - x0, h = Math.ceil(y1) + 2 - y0, m = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) { const y = y0 + j + .5, xs: number[] = []; for (let i = 0; i < pts.length; i++) { const a = pts[i]!, b = pts[(i + 1) % pts.length]!; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]! - .5); x + .5 < xs[k + 1]!; x++) m[j * w + x - x0] = 1; }
    return { x0, y0, w, h, m };
  }
  /** Une forme pleine, modelée par l'écart entre elle-même et son décalé vers le jour. */
  forme(p: readonly Pt[], rampe: Rampe, f: Facon = {}) { this.peint(this.masque(courbe(p, true)), rampe, f); }
  /** formes réunies : un seul cerne autour de toutes */
  union(ps: readonly (readonly Pt[])[], rampe: Rampe, f: Facon = {}, /** à quel corps tient chacune */ corps?: readonly Corps[]) {
    const ms = ps.map(p => this.masque(courbe(p, true))), x0 = Math.min(...ms.map(m => m.x0)), y0 = Math.min(...ms.map(m => m.y0)), w = Math.max(...ms.map(m => m.x0 + m.w)) - x0, h = Math.max(...ms.map(m => m.y0 + m.h)) - y0, m = new Uint8Array(w * h);
    for (const q of ms) for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) if (q.m[j * q.w + i]) m[(j + q.y0 - y0) * w + i + q.x0 - x0] = corps ? ms.indexOf(q) + 1 : 1; this.peint({ x0, y0, w, h, m }, rampe, f, corps);
  }
  peint({ x0, y0, w, h, m }: ReturnType<Toile['masque']>, rampe: Rampe, f: Facon, corps?: readonly Corps[]) {
    const [lx, ly] = f.jour ?? [-.5, -.86], ep = f.epais ?? 4, a = f.sens ?? 1.2, ca = Math.cos(a), sa = Math.sin(a), K = rampe.length - 1, G = f.graine ?? 3, dans = (x: number, y: number) => { x = Math.round(x) - x0; y = Math.round(y) - y0; return x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]! > 0; };
    const reperes = (corps ?? [{ ancre: f.ancre ?? [0, 0], rot: f.rot ?? 0 }]).map(({ ancre: [ax, ay], rot }) => ({ ax, ay, c: Math.cos(rot), s: Math.sin(rot) })), memoire = f.suit ? new Map<number, number>() : null, avant = memoire ? this.avant?.formes[this.formes.length] : undefined; if (memoire) this.formes.push(memoire);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const z = m[j * w + i]!; if (!z) continue; const x = x0 + i, y = y0 + j; if (f.couvre && f.couvre(x, y) < .5 + bayer(x, y) * .5 + (noise((x * ca + y * sa) * .06, (-x * sa + y * ca) * .55, G + 7) - .5) * .9) continue;
      const R = reperes[corps ? z - 1 : 0]!, dx = x - R.ax, dy = y - R.ay; let [u, v] = f.local ? f.local(x, y) : [dx * R.c + dy * R.s, dy * R.c - dx * R.s], t = f.t ?? .55;
      // le corps passe par toutes les positions, mais une touche reste d'un pixel : elles ne sautent pas toutes au même instant
      if (memoire) { const e = clamp((noise(u * .13, v * .13, 61) - .5) * 1.5, -.46, .46); u = Math.round(u + e); v = Math.round(v - e); }
      let o = 0; for (let k = 1; k <= ep; k++) { if (!dans(x + lx * k, y + ly * k)) { o += (ep + 1 - k) / ep; break; } } for (let k = 1; k <= ep; k++) { if (!dans(x - lx * k, y - ly * k)) { o -= (ep + 1 - k) / ep; break; } } t += o * (f.relief ?? .32);
      t += (noise((u * ca + v * sa) * .09, (-u * sa + v * ca) * (memoire ? .5 : .62), G) - .5) * (f.poil ?? .4) + (fbm(u * .07, v * .07, G + 31) - .5) * .22 + (f.plus?.(x, y) ?? 0);
      const T = clamp(t * K + (memoire ? bayer(u, v) * .25 : bayer(x, y) * (f.trame ?? .55)), 0, K); let n = Math.round(T); if (memoire) { const q = CASE(u, v) * 8 + z, p = avant?.get(q); if (p !== undefined && Math.abs(T - p) < .5 + TIENT) n = p; memoire.set(q, n); }
      let c = rampe[n]!; const g = f.phase?.(x, y) ?? 0;
      const bord = !dans(x - 1, y) || !dans(x + 1, y) || !dans(x, y - 1) || !dans(x, y + 1); let r = 0;
      if (bord && f.cerne !== 0) { const jour = !dans(x + lx * 1.5, y + ly * 1.5); if (!(f.ouvert && jour)) { c = f.cerne ?? SUIE[0]!; r = CREUSE; } }
      else if (f.filet && !dans(x + lx * 2.4, y + ly * 2.4)) { c = f.filet; r = LEVRE; }
      this.px(x, y, c, { tenu: f.tenu, r, g });
    }
  }
  /** Trait de pinceau d'épaisseur variable (w0 au départ, w1 au bout, `ventre` au milieu). */
  trait(p: readonly Pt[], w0: number, w1: number, rampe: Rampe, f: Facon & { ventre?: number } = {}) {
    const q = courbe(p, false), n = q.length - 1, g: [number, number][] = [], d: [number, number][] = [];
    for (let i = 0; i <= n; i++) { const a = q[Math.max(0, i - 1)]!, b = q[Math.min(n, i + 1)]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / n, e = (mix(w0, w1, t) + (f.ventre ?? 0) * Math.sin(Math.PI * t)) / 2, nx = -(b[1] - a[1]) / L * e, ny = (b[0] - a[0]) / L * e; g.push([q[i]![0] + nx, q[i]![1] + ny]); d.push([q[i]![0] - nx, q[i]![1] - ny]); }
    if (f.suit && !f.local) { // les touches courent le long du trait : loin du départ, et à côté de lui
      const long = [0]; for (let i = 1; i <= n; i++) long.push(long[i - 1]! + Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1]));
      f = { ...f, sens: 0, local: (x, y) => { let k = 0, m = 1e9; for (let i = 0; i <= n; i++) { const e = (x - q[i]![0]) ** 2 + (y - q[i]![1]) ** 2; if (e < m) { m = e; k = i; } } const a = q[Math.max(0, k - 1)]!, b = q[Math.min(n, k + 1)]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, X = x - q[k]![0], Y = y - q[k]![1]; return [long[k]! + X * ux + Y * uy, Y * ux - X * uy]; } };
    }
    this.peint(this.masque([...g, ...d.reverse()]), rampe, f);
  }
  /** pixels d'une ligne d'un seul pixel, sans marche d'escalier en trop */
  fil(p: readonly Pt[], ferme = false): [number, number][] {
    const q = courbe(p, ferme); if (ferme) q.push(q[0]!); const out: [number, number][] = [];
    if (this.vivant) { // un pixel par rang là où elle descend, par colonne là où elle court, lu en son milieu : quand elle glisse, chacun ne bascule qu'une fois
      const pose = (x: number, y: number) => { const l = out[out.length - 1], a = out[out.length - 2]; if (l && l[0] === x && l[1] === y) return; if (a && Math.abs(x - a[0]) === 1 && Math.abs(y - a[1]) === 1) out.pop(); out.push([x, y]); };
      for (let i = 0; i + 1 < q.length; i++) { const A = q[i]!, B = q[i + 1]!, d = Math.abs(B[1] - A[1]) >= Math.abs(B[0] - A[0]) ? 1 : 0, u = A[d], v = B[d], e = A[1 - d]!, f = (B[1 - d]! - e) / (v - u || 1), pas = v > u ? 1 : -1, n = pas > 0 ? Math.ceil(v - .5) - Math.ceil(u - .5) : Math.floor(u - .5) - Math.floor(v - .5); for (let k = 0, c = pas > 0 ? Math.ceil(u - .5) : Math.floor(u - .5); k < n; k++, c += pas) { const o = Math.floor(e + (c + .5 - u) * f); if (d) pose(o, c); else pose(c, o); } }
      if (!out.length) out.push([Math.floor(q[0]![0]), Math.floor(q[0]![1])]); return out;
    }
    for (let i = 0; i + 1 < q.length; i++) { const [xa, ya] = q[i]!, [xb, yb] = q[i + 1]!, n = Math.max(1, Math.ceil(Math.max(Math.abs(xb - xa), Math.abs(yb - ya)) * 2)); for (let k = 0; k <= n; k++) { const x = Math.floor(mix(xa, xb, k / n)), y = Math.floor(mix(ya, yb, k / n)), l = out[out.length - 1]; if (!l || l[0] !== x || l[1] !== y) out.push([x, y]); } }
    return out.filter((c, i) => { const a = out[i - 1], b = out[i + 1]; return !(a && b && (a[0] === c[0] || a[1] === c[1]) && (b[0] === c[0] || b[1] === c[1]) && a[0] !== b[0] && a[1] !== b[1]) || i % 2 === 0; });
  }
  ligne(p: readonly Pt[], c: number, o: { ferme?: boolean; tenu?: boolean; g?: number; /** un pixel sur deux, trois... saute au bruit */ use?: number; sur?: boolean } = {}) { for (const [i, [x, y]] of this.fil(p, o.ferme).entries()) if ((!o.use || (this.vivant ? noise(i * .35, 7, 77) : noise(x * .35, y * .35, 77)) > o.use) && (!o.sur || this.lit(x, y))) this.px(x, y, c, { tenu: o.tenu, g: o.g }); }
  /** Trait gravé : la pointe a emporté la couleur, le creux reste sombre et sa lèvre prend la lumière. Ne mord que sur du peint, sauf `partout`. */
  grave(p: readonly Pt[], o: { ferme?: boolean; clair?: number; fond?: number; partout?: boolean; tenu?: boolean } = {}) {
    for (const [x, y] of this.fil(p, o.ferme)) { if (!o.partout && !this.lit(x, y)) continue; const i = y * this.w + x; if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue; const t = (this.r[i]! & TENU) !== 0 || o.tenu; this.px(x, y, o.fond ?? SUIE[1]!, { r: CREUSE, tenu: t }); if (o.clair && this.lit(x, y + 1)) this.px(x, y + 1, o.clair, { r: LEVRE, tenu: t }); }
  }
  /** Fond brossé à sec : `couvre` 0..1 dit où ; le ton suit `ton`. */
  lavis(rampe: Rampe, couvre: (x: number, y: number) => number, ton: (x: number, y: number) => number, o: { sens?: number | ((x: number, y: number) => number); poil?: number; graine?: number; trame?: number; sous?: boolean } = {}) {
    const G = o.graine ?? 11, K = rampe.length - 1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const k = couvre(x, y); if (k <= 0 || (o.sous && this.c[y * this.w + x])) continue; const a = typeof o.sens === 'function' ? o.sens(x, y) : o.sens ?? 0, ca = Math.cos(a), sa = Math.sin(a), u = x * ca + y * sa, v = -x * sa + y * ca, n = noise(u * .045, v * .5, G), n2 = noise(u * .11, v * .85, G + 5);
      if (k < .5 + (n - .5) * .85 + (n2 - .5) * .35 + bayer(x, y) * .28) continue;
      this.px(x, y, rampe[Math.round(clamp((ton(x, y) + (n2 - .5) * (o.poil ?? .45) + (n - .5) * .25) * K + bayer(x, y) * (o.trame ?? .7), 0, K))]!);
    }
  }
  /** étoile dorée à `n` branches, un pixel de coeur */
  etoile(x: number, y: number, r: number, g: number) { x = Math.round(x); y = Math.round(y); this.px(x, y, OR[2]!, { tenu: true, g }); for (let k = 1; k <= r; k++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) this.px(x + a * k, y + b * k, k === r && r > 1 ? OR[0]! : OR[1]!, { tenu: true, g }); }
}
