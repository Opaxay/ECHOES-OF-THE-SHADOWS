/**
 * L'HERBE SOUS QUELQU'UN. On ne montre jamais personne : seulement ce que son poids fait aux brins, et comment ils s'en relèvent.
 * Chaque brin a sa place, sa longueur et sa raideur ; il se couche d'un coup vers le dehors, et se redresse à son heure.
 */
import type { DrawSprite, Frame, Pixels, RGB, Vec2 } from '../core/types';

/** Ce qui appuie : une ellipse au sol, en px autour du milieu de l'image. `a` : son grand axe `ry` tourné de a rad depuis le nord vers l'est. */
export interface Appui { x: number; y: number; rx: number; ry: number; a?: number; /** poids voulu, 0..1 */ but: number }
interface Brin { x: number; y: number; l: number; ton: number; /** 0 debout, 1 couché */ p: number; /** pire poids qu'il ait porté : il en garde le pli */ m: number; dx: number; dy: number; raide: number; dort: number }

const PAS_T = .1, hasard = (n: number) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** Un souvenir garde leur couleur aux figures et la retire au décor : ces verts gris, sous une lampe chaude, redeviennent l'herbe d'autour. Du fond du creux au brin qui accroche la lampe. */
const TONS: readonly RGB[] = [[34, 44, 54], [56, 72, 78], [84, 106, 104], [118, 146, 132], [166, 204, 182], [226, 255, 240]];

export class Herbe {
  readonly sprite: DrawSprite;
  private brins: Brin[] = []; private poids: number[]; private reste = 0; private vide = true;
  /** `vers` : d'où vient la lampe, au sol. Le bord du creux qui lui tourne le dos est noir, celui d'en face s'allume : c'est ce qui en fait un creux et non une tache. */
  constructor(private readonly w: number, private readonly h: number, at: Vec2, readonly appuis: Appui[], private readonly vers: Vec2, graine = 1) {
    this.poids = appuis.map(() => 0); let n = graine * 977;
    for (let y = 3; y < h - 3; y += 2) for (let x = 3; x < w - 3; x += 2) { n++; this.brins.push({ x: x + hasard(n) * 2, y: y + hasard(n + .3) * 2, l: 3.5 + 4.5 * hasard(n + .6), ton: hasard(n + .9), p: 0, m: 0, dx: 0, dy: 0, raide: .25 + 1.1 * hasard(n + .2) ** 2, dort: 0 }); }
    this.sprite = { frame: this.peindre(), x: Math.round(at.x), y: Math.round(at.y) - (h >> 1) };
  }
  /** Poids au point donné, 0..1, bord doux. */
  private charge(x: number, y: number): number {
    let c = 0; this.appuis.forEach((q, i) => { const k = this.poids[i]!; if (k < .02) return; const a = q.a ?? 0, X = x - this.w / 2 - q.x, Y = y - this.h / 2 - q.y, u = (X * Math.cos(a) + Y * Math.sin(a)) / q.rx, v = (-X * Math.sin(a) + Y * Math.cos(a)) / q.ry, d = Math.hypot(u, v); c = Math.max(c, k * Math.max(0, Math.min(1, (1.18 - d) * 3))); }); return c;
  }
  update(dt: number) {
    if ((this.reste += dt) < PAS_T) return; const s = this.reste; this.reste = 0; let bouge = false;
    this.appuis.forEach((q, i) => { const e = q.but - this.poids[i]!; this.poids[i]! += Math.max(-s / .5, Math.min(s / .28, e)); });
    for (const b of this.brins) {
      const c = this.charge(b.x, b.y), avant = b.p; b.m = Math.max(c, b.m - s * .02);
      if (c > b.p) {
        // il se couche vers le dehors, là où le poids diminue ; au milieu, du côté où il penchait
        const gx = this.charge(b.x - 3, b.y) - this.charge(b.x + 3, b.y), gy = this.charge(b.x, b.y - 3) - this.charge(b.x, b.y + 3), g = Math.hypot(gx, gy), r = b.ton * 6.283, k = g > .04 ? 1 / g : 0;
        const X = gx * k + (k ? .35 : 1) * Math.cos(r), Y = gy * k + (k ? .35 : 1) * Math.sin(r), l = Math.hypot(X, Y) || 1; if (b.p < .5) { b.dx = X / l; b.dy = Y / l; } b.p = Math.min(c, b.p + s * 6); b.dort = .1 + 1.7 * hasard(b.x * 7 + b.y);
      } else if ((b.dort -= s) <= 0) b.p = Math.max(c, Math.min(b.p, b.m * .42), b.p - s * b.raide);
      if (Math.abs(b.p - avant) > .004) bouge = true;
    }
    if (bouge) this.sprite.frame = this.peindre();
  }
  private peindre(): Frame {
    const { w, h } = this, px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }, creux = new Float32Array(w * h);
    const point = (x: number, y: number, t: number) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; s.albedo.data.set([...TONS[Math.max(0, Math.min(TONS.length - 1, Math.floor(t)))]!, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data.set([0, 0, 0, 255], i); };
    // le creux, d'après les brins eux-mêmes : il s'efface avec eux
    for (const b of this.brins) if (b.p > .3) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = Math.round(b.x) + i, Y = Math.round(b.y) + j; if (X >= 0 && Y >= 0 && X < w && Y < h) creux[Y * w + X]! += b.p / 6.25; }
    const fond = (x: number, y: number) => creux[Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))]!, pente = (x: number, y: number) => fond(x + this.vers.x * 3, y + this.vers.y * 3) - fond(x - this.vers.x * 3, y - this.vers.y * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (creux[y * w + x]! > .62) point(x, y, 1.9 - creux[y * w + x]! * .5 + pente(x, y) * 1.8);
    this.vide = true;
    for (const b of this.brins) {
      if (b.p < .14) continue; this.vide = false; const X = b.dx * b.l * b.p, Y = b.dy * b.l * b.p - b.l * .9 * (1 - b.p), n = Math.ceil(Math.max(Math.abs(X), Math.abs(Y))) || 1, t = 2.1 + 2 * (b.ton - .5) + pente(b.x + X * .6, b.y + Y * .6) * 2.6 + (1 - b.p) * 1.2;
      for (let i = 0; i <= n; i++) { const k = i / n; if (b.ton > .45 && b.p > .5) point(b.x + X * k, b.y + Y * k + 1, t - 2.2); point(b.x + X * k, b.y + Y * k, t + k * 1.3); }
    }
    return { surface: s, ax: w >> 1, ay: 0 };
  }
  get relevee() { return this.vide; }
}

// ───── quelqu'un, assis face à la fenêtre ─────
/** Où son corps touche terre. `loin`, `pres` : ses pieds, étendus puis ramenés ; `main…` : à côté, plus loin devant, de l'autre côté, derrière pour se lever ; `tasse` : ce qu'on finit par creuser à rester là. */
export type Prise = 'gauche' | 'droite' | 'flanc' | 'tasse' | 'loinG' | 'loinD' | 'presG' | 'presD' | 'main1' | 'main2' | 'main3' | 'main4';
/** `cote` : de quel côté de la fenêtre il s'assoit (-1 à l'ouest). Il lui fait face, elle l'éclaire. */
export function assis(at: Vec2, cote: number): { herbe: Herbe; pese: (q: Partial<Record<Prise, number>>) => void } {
  // vu de dessus : `f` devant lui, `r` à sa droite
  const f = { x: -cote * .5, y: -.866 }, r = { x: .866, y: -cote * .5 }, a = Math.atan2(f.x, -f.y), noms: Prise[] = [], appuis: Appui[] = [];
  const met = (n: Prise, d: number, l: number, rx: number, ry: number, b = 0) => { noms.push(n); appuis.push({ x: r.x * l + f.x * d, y: r.y * l + f.y * d, rx, ry, a: a + b, but: 0 }); };
  met('gauche', -4, -6, 7.5, 9); met('droite', -4, 6, 7.5, 9); met('flanc', -3, 13, 6, 10); met('tasse', -5, 0, 17, 12);
  for (const [g, d, av] of [['loinG', 'loinD', 26], ['presG', 'presD', 15]] as const) for (const [n, l] of [[g, -6], [d, 6]] as const) { met(n, av + 2, l, 3.4, 5.4, l * .03); met(n, av - 5, l * .9, 2.8, 3); }
  const main = (n: Prise, d: number, l: number) => { met(n, d, l, 3.6, 3.4); const s = Math.sign(l); for (const [i, e] of [-.75, -.3, .1, .5].entries()) met(n, d + Math.cos(e) * (i === 0 ? 6.4 : 7.6), l + s * Math.sin(-e) * -7, 1.1, 3, s * e); met(n, d + 1.5, l - s * 5, 1.1, 2.6, -s * 1.1); };
  main('main1', -2, -22); main('main2', 10, -21); main('main3', -1, 25); main('main4', -11, -19);
  const herbe = new Herbe(92, 84, at, appuis, { x: -cote * .82, y: -.57 }); return { herbe, pese: q => { appuis.forEach((p, i) => { const v = q[noms[i]!]; if (v !== undefined) p.but = v; }); } };
}
/** Un pied d'homme qui s'en va vers le sud : semelle et talon. `s` : -1 le gauche, 1 le droit. */
export const pas = (at: Vec2, s: number, vers: Vec2, graine: number): Herbe => new Herbe(24, 28, at, [{ x: s * .4, y: 2.6, rx: 3.3, ry: 4.6, a: -s * .12, but: 1 }, { x: 0, y: -4.4, rx: 2.6, ry: 2.8, but: 1 }], vers, graine);
