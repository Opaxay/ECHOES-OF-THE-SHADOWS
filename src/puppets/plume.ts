/**
 * LA MAIN DU DÉCOUPEUR : dessine en repère local de marionnette, écrit dans le calque en pixels.
 * Toutes les formes passent par `X`/`Y` : mur, sol cisaillé, demi-tour de carton et torsion de peur
 * se règlent donc en un seul endroit.
 */
import type { Tenu } from '../core/types';
import { Calque } from './raster';
import { dans, dir, entre, p, RAD, va, type Corps, type P } from './squelette';
import type { Souplesse } from './encre';

export interface Visee { x: number; y: number; ux: number; uy: number; vx: number; vy: number; peur: number; t: number; h: number }

export class Plume {
  private v: Visee = { x: 0, y: 0, ux: 1, uy: 0, vx: 0, vy: -1, peur: 0, t: 0, h: 50 };
  private pts: number[] = [];
  /** hauteur du sol dans le repère en cours */
  private bas = 0;
  constructor(readonly c: Calque) {}
  viser(v: Visee) { this.v = v; }
  private U(a: P) { const { peur, t, h } = this.v; return peur ? a.u * (1 - 0.1 * peur) + Math.sin(a.v * 0.33 + t * 7) * peur * 1.1 * Math.min(1, Math.max(0, a.v / h)) : a.u; }
  /** rien ne passe sous le sol : ce qui s'y enfonce s'y aplatit */
  private V(a: P) { const v = Math.max(this.bas, a.v); return this.v.peur ? v * (1 + 0.2 * this.v.peur) : v; }
  /** ce qui bouge vite se courbe et traîne ; null : raide */
  souple: Souplesse | null = null;
  private x0(a: P) { const v = this.v; return v.x + this.U(a) * v.ux + this.V(a) * v.vx; }
  private y0(a: P) { const v = this.v; return v.y + this.U(a) * v.uy + this.V(a) * v.vy; }
  X(a: P) { const x = this.x0(a), s = this.souple; if (!s) return x; s.en(x, this.y0(a)); return x + s.dx; }
  Y(a: P) { const y = this.y0(a), s = this.souple; if (!s) return y; s.en(this.x0(a), y); return y + s.dy; }
  /** ce qui est en bois ou en fer attend ici que l'encre ait coulé ; null : rien ne coule, on dessine à mesure */
  durs: { f: () => void; v: Visee; bas: number; fond: number; dessous: boolean }[] | null = null;
  /** dessine `f`, un objet et non un corps : il ne plie pas, il ne fond pas. `dessous` : ce qui est déjà peint passe devant lui */
  raide(f: () => void, dessous = false) { if (this.durs) this.durs.push({ f, v: this.v, bas: this.bas, fond: this.c.fond, dessous }); else f(); }
  poserDurs() {
    const l = this.durs, { v, bas } = this, { fond } = this.c; this.durs = null; if (!l) return;
    for (const d of l) { this.v = d.v; this.bas = d.bas; this.c.fond = d.fond; this.c.dessous = d.dessous; d.f(); } this.v = v; this.bas = bas; this.c.fond = fond; this.c.dessous = false;
  }

  /** dessine `f` affaissé sur le sol : 1 debout, 0 à plat */
  tasser(k: number, f: () => void) { const v = this.v; this.v = { ...v, vx: v.vx * k, vy: v.vy * k }; f(); this.v = v; }

  /** dessine `f` sans sol : ce qui passe dessous est coupé par le bord de l'écran, pas aplati. `sous` : ce bord est plus bas que l'origine */
  plonger(f: () => void, sous = 0) { const b = this.bas, l = this.c.fond; this.bas = -1e3; if (!this.v.uy) this.c.fond = Math.min(l, Math.ceil(this.v.y - sous * this.v.vy) - 1); f(); this.bas = b; this.c.fond = l; }

  /** dessine `f` sans sol du tout : une chose qui vole, dont l'origine est en l'air */
  voler(f: () => void) { const b = this.bas; this.bas = -1e3; f(); this.bas = b; }

  /** dessine `f` décalé de `u` : le second d'une paire */
  decaler(u: number, f: () => void) { const v = this.v; this.v = { ...v, x: v.x + u * v.ux, y: v.y + u * v.uy }; f(); this.v = v; }

  /** `f` dessine autour de `o` à la taille d'un objet réel (1 px pour 1), quelle que soit l'échelle de la marionnette ; `k` 1 : à l'échelle de la marionnette, comme le reste */
  reel(o: P, k: number, f: () => void) {
    const v = this.v, s = Math.hypot(v.vx, v.vy) || 1, r = (1 - k) / s + k; this.v = { ...v, x: this.X(o), y: this.Y(o), ux: v.ux * r, uy: v.uy * r, vx: v.vx * r, vy: v.vy * r }; this.bas = -this.V(o) / r; f(); this.v = v; this.bas = 0;
  }

  /** Polygone à arêtes vives. `lisere` 0..255 : jour laissé au bord de la pièce quand elle passe devant une autre. */
  plein(pts: P[], lisere = 0) {
    const b = this.pts, s = this.souple; b.length = 0; if (!s) { for (const a of pts) b.push(this.x0(a), this.y0(a)); this.c.remplir(b, lisere); return; }
    // un bord droit ne sait pas plier : on le coupe tous les 5 px
    let q = pts[pts.length - 1]!, xa = this.x0(q), ya = this.y0(q);
    for (const a of pts) { const x = this.x0(a), y = this.y0(a), n = Math.min(16, Math.ceil(Math.hypot(x - xa, y - ya) / 5)); for (let k = 1; k <= n; k++) { const X = xa + (x - xa) * k / n, Y = ya + (y - ya) * k / n; s.en(X, Y); b.push(X + s.dx, Y + s.dy); } xa = x; ya = y; }
    this.c.remplir(b, lisere);
  }
  /** contour adouci passant par les points (Catmull-Rom fermé) */
  doux(pts: P[], lisere = 0, pas = 4) {
    const n = pts.length, b = this.pts; b.length = 0;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i + n - 1) % n]!, p1 = pts[i]!, p2 = pts[(i + 1) % n]!, p3 = pts[(i + 2) % n]!;
      for (let k = 0; k < pas; k++) {
        const t = k / pas, t2 = t * t, t3 = t2 * t, f = (a: number, c: number, d: number, e: number) => 0.5 * (2 * c + (d - a) * t + (2 * a - 5 * c + 4 * d - e) * t2 + (3 * c - a - 3 * d + e) * t3);
        const q = p(f(p0.u, p1.u, p2.u, p3.u), f(p0.v, p1.v, p2.v, p3.v)); b.push(this.X(q), this.Y(q));
      }
    }
    this.c.remplir(b, lisere);
  }
  /** segment à bouts ronds, rayons différents */
  membre(a: P, ra: number, b: P, rb: number, lisere = 0) {
    const s = this.souple; if (s) { s.en((this.x0(a) + this.x0(b)) / 2, (this.y0(a) + this.y0(b)) / 2); const k = 1 / (1 + 0.055 * Math.hypot(s.dx, s.dy)); ra *= k; rb *= k; } // il s'étire : il s'amincit
    this.plein(enveloppe([[a, ra], [b, rb]]), lisere);
  }
  rond(o: P, r: number, lisere = 0) { this.plein(cercle(o, r), lisere); }
  trait(a: P, b: P) { this.c.trait(this.X(a), this.Y(a), this.X(b), this.Y(b)); }
  /** deux pixels d'épaisseur partout, où que tombe le trait : `membre` en ferait tantôt un, tantôt deux */
  barre(a: P, b: P) { const x = this.X(a), y = this.Y(a), u = this.X(b), v = this.Y(b), d = Math.abs(u - x) < Math.abs(v - y) ? 1 : 0; this.c.trait(x, y, u, v); this.c.trait(x + d, y + d - 1, u + d, v + d - 1); }
  ligne(pts: P[]) { for (let i = 1; i < pts.length; i++) this.trait(pts[i - 1]!, pts[i]!); }
  point(a: P) { this.c.pixel(Math.floor(this.X(a)), Math.floor(this.Y(a))); }
  ajour(a: P, v = 255, or = 0) { this.c.ajour(this.X(a), this.Y(a), v, or); }
  /** un grand jour rectangulaire découpé dans une pièce déjà peinte : `f` rend sa clarté 0..255, (x, y) en pixels depuis son coin bas gauche, sur `w` et `h` : un croisillon tombe toujours juste. `or` : ce qu'elle a de feu, 0..1 */
  jour(a: P, b: P, f: (x: number, y: number, w: number, h: number) => number, or = 0) {
    const x0 = Math.round(Math.min(this.X(a), this.X(b))), x1 = Math.round(Math.max(this.X(a), this.X(b))), y0 = Math.round(Math.min(this.Y(a), this.Y(b))), y1 = Math.round(Math.max(this.Y(a), this.Y(b)));
    const k = Math.sign(this.v.ux || 1); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = f(k > 0 ? x - x0 : x1 - 1 - x, y1 - 1 - y, x1 - x0, y1 - y0); if (v) this.c.ajour(x, y, v, or * v / 255); }
  }
  /** dentelle entre deux points */
  galon(a: P, b: P, pas = 2, v = 255) { this.c.galon(this.X(a), this.Y(a), this.X(b), this.Y(b), pas, v); }
  /**
   * Petit objet dessiné au pixel (lanterne, coupe) : une découpe de polygones y bave à chaque demi-pixel. `o` tombe sur (ox, dernière ligne) ;
   * il penche par glissement des lignes, jamais par rotation. Rend le point visé, pour ce qui doit s'y accrocher. '#' noir, 'o' ce que `clair` y met.
   */
  tampon(o: P, a: number, lignes: readonly string[], ox: number, clair: (x: number, y: number) => number) {
    const v = this.v, s = Math.hypot(v.vx, v.vy), X = Math.floor(this.X(o)), Y = Math.floor(this.Y(o)) - 1, n = lignes.length, t = Math.tan(a * RAD) * Math.sign(v.ux || 1), l = lignes[0]!.length, k = Math.sign(v.ux || 1);
    for (let j = 0; j < Math.round(n * s); j++) {
      const y = Math.min(n - 1, Math.floor(j / s)), d = Math.round(j * t);
      for (let i = -Math.ceil(l * s); i <= Math.ceil(l * s); i++) {
        const x = Math.round(i / s) * k + ox, c = lignes[n - 1 - y]![x]; if (!c || c === '.') continue;
        this.c.pixel(X + i + d, Y - j); if (c === 'o') this.c.feu(X + i + d + 0.5, Y - j + 0.5, clair(x, y));
      }
    }
  }
  /** une chose relevée px par px, à sa vraie taille : son point (u, v) tombe sur `o`, elle penche comme `tampon`, et `sens` -1 la montre de l'autre bord */
  relief(o: P, a: number, m: Pick<Tenu, 'w' | 'bits' | 'u' | 'v'>, sens = 1) {
    const X = Math.floor(this.X(o)), Y = Math.floor(this.Y(o)), k = Math.sign(this.v.ux || 1) * sens, t = Math.tan(a * RAD) * Math.sign(this.v.ux || 1);
    for (let n = 0; n < m.bits.length; n++) if (m.bits[n]) { const r = Math.floor(n / m.w) - m.v; this.c.pixel(X + (n % m.w - m.u) * k + Math.round(r * t), Y - r); }
  }
  /** étoffe mince entre deux coins ; `jour` 0..255 selon la distance (px) aux bords gauche et bas. À peindre en dernier : elle passe derrière. */
  voile(a: P, b: P, jour: (x: number, y: number) => number) {
    const x0 = Math.round(Math.min(this.X(a), this.X(b))), x1 = Math.round(Math.max(this.X(a), this.X(b))), y0 = Math.round(Math.min(this.Y(a), this.Y(b))), y1 = Math.round(Math.max(this.Y(a), this.Y(b)));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) this.c.voile(x, y, jour(x - x0, y1 - y));
  }
  halo(a: P, r: number, v: number) { this.c.halo(this.X(a), this.Y(a), r * Math.hypot(this.v.vx, this.v.vy), v); }
  feu(a: P, v: number) { this.c.feu(this.X(a), this.Y(a), v); }
  oeil(a: P, v: number) { if (v > 0.02) this.c.oeil(this.X(a), this.Y(a), v); }

  /** Main vue de profil : paume et doigts. ouverte 0 = poing, 1 = doigts écartés. */
  main(o: P, deg: number, ouverte: number, taille = 1, lisere = 0) {
    const f = (a: number, l: number) => va(o, dir(deg + a), l * taille);
    if (ouverte < 0.12) { this.membre(o, 1.1 * taille, f(0, 1.5), 1.45 * taille, lisere); return; }
    this.plein([dans(o, deg, -1.05 * taille, -0.4), dans(o, deg, -1.35 * taille, 1.9 * taille), dans(o, deg, 1.35 * taille, 1.9 * taille), dans(o, deg, 1.05 * taille, -0.4)], lisere);
    const e = ouverte * 24, l = 3.2 + ouverte * 1.3;
    this.membre(f(-e * 0.55, 1.6), 0.62 * taille, f(-e, l), 0.5 * taille); this.membre(f(0, 1.6), 0.62 * taille, f(e * 0.1, l + 0.5), 0.5 * taille);
    this.membre(f(e * 0.55, 1.6), 0.62 * taille, f(e * 0.95, l - 0.2), 0.5 * taille);
    if (ouverte > 0.5) this.membre(f(30, 0.8), 0.6 * taille, f(58, 2.7), 0.5 * taille);
  }
}

export const cercle = (o: P, r: number, n = 14): P[] => Array.from({ length: n }, (_, i) => p(o.u + Math.cos(i / n * Math.PI * 2) * r, o.v + Math.sin(i / n * Math.PI * 2) * r));

/** Enveloppe convexe de disques et de points : tissu tendu sur des os. */
export function enveloppe(l: [P, number][]): P[] {
  const pts: P[] = []; for (const [o, r] of l) if (r > 0) pts.push(...cercle(o, r, 12)); else pts.push(o);
  pts.sort((a, b) => a.u - b.u || a.v - b.v);
  const demi = (s: P[]) => { const h: P[] = []; for (const c of s) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u) > 0) break; h.pop(); } h.push(c); } h.pop(); return h; };
  return [...demi(pts), ...demi(pts.reverse())];
}

export interface Coupe { hanche: number; genou: number; ourlet: number; /** hauteur minimale de l'ourlet */ sol: number; /** part du tibia couverte */ tombe: number; /** de combien le pan de devant se rabat contre la jambe, et celui de derrière s'allonge, 0..1 : l'air de la marche */ marche?: number }
/** Robe longue : elle suit les jambes sans les montrer. Jambes tendues, elle tombe droit de la hanche ; pliées, elle se casse au genou. */
export function robe(pl: Plume, c: Corps, k: Coupe, lag: number, lisere = 0): [P, P] {
  const hanche = dans(c.bassin, c.aBassin, -0.8, 0.2);
  pl.plein(enveloppe([[c.taille, k.hanche * 0.58], [hanche, k.hanche], [c.ge1, k.genou], [c.ge2, k.genou]]), lisere);
  const bas: [P, number][] = [[c.ge1, k.genou], [c.ge2, k.genou]]; const air = k.marche ?? 0; let droit = 1, ar = p(1e3, 0), avt = p(-1e3, 0);
  for (const [g, h] of [[c.ge1, c.ch1], [c.ge2, c.ch2]] as const) {
    const du = h.u - g.u, dv = h.v - g.v, m = Math.hypot(du, dv) || 1, dr = Math.abs(dv / m), hw = k.ourlet * (0.4 + 0.6 * dr), o = p(g.u + du * k.tombe + lag * dr, g.v + dv * k.tombe);
    const cu = c.bassin.u - g.u, cv = c.bassin.v - g.v; droit = Math.min(droit, -(cu * du + cv * dv) / (m * (Math.hypot(cu, cv) || 1)));
    // l'ourlet pend : il reste presque horizontal, sauf quand le tibia se couche
    const pente = 0.3 + 0.7 * Math.max(0, Math.min(1, (0.8 - dr) / 0.4));
    for (const s of [-1, 1]) { const bu = o.u - dv / m * hw * s * (s < 0 ? 1 + 0.2 * air : 1), b = p(s > 0 ? Math.min(bu, bu + (g.u + k.genou * 0.55 - bu) * air) : bu, Math.max(k.sol, o.v + du / m * hw * s * pente)); bas.push([b, s < 0 ? air : 0]); if (b.u < ar.u) ar = b; if (b.u > avt.u) avt = b; }
  }
  const t = Math.max(0, Math.min(1, (droit - 0.72) / 0.2)); if (t > 0) bas.push([entre(entre(c.ge1, c.ge2, 0.5), hanche, t * 0.9), k.genou + (k.hanche - k.genou) * t]);
  pl.plein(enveloppe(bas), lisere); return [ar, avt];
}
/** `s` : où elle pointe, 1 devant, -1 derrière ; entre les deux elle tourne, et de face il n'en reste que le bout */
export function chaussure(pl: Plume, ch: P, a: number, l = 4.6, s = 1) {
  const x = (u: number, v: number) => dans(ch, -a * s, u * s, v); if (Math.abs(s) < 1) pl.rond(p(ch.u, ch.v - 0.5), 1.5);
  pl.plein([x(-1.4, 0.9), x(-1.7, -2), x(l, -2), x(l - 0.3, -0.9), x(1.3, 1)]);
}
