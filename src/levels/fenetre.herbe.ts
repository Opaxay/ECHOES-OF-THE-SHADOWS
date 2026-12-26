/**
 * L'HERBE SOUS QUELQU'UN. On ne montre jamais personne : seulement ce que son poids fait aux brins, et comment ils s'en relèvent.
 * Chaque brin a sa place, sa longueur et sa raideur ; il se couche d'un coup vers le dehors, et se redresse à son heure.
 */
import type { DrawSprite, Frame, Pixels, RGB, Vec2 } from '../core/types';

/** Ce qui appuie : une ellipse au sol, en px autour du milieu de l'image. `a` : son grand axe `ry` tourné de a rad depuis le nord vers l'est. */
export interface Appui { x: number; y: number; rx: number; ry: number; a?: number; /** poids voulu, 0..1 */ but: number }

const PAS_T = .1, HAUT = 3, hasard = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); };
/** Un souvenir garde leur couleur aux figures et la retire au décor : ces verts gris, sous une lampe chaude, redeviennent l'herbe d'autour. De l'ombre du bord au brin qui accroche la lampe. */
const TONS: readonly RGB[] = [[22, 30, 42], [44, 58, 66], [74, 94, 94], [108, 134, 122], [152, 188, 166], [226, 255, 240]];

export class Herbe {
  readonly sprite: DrawSprite;
  /** par brin (une case d'un pixel de large, `HAUT` de haut) : 0 debout, 1 couché ; et le temps qu'il lui faut avant de se redresser */
  private readonly p: Float32Array; private readonly dort: Float32Array; private readonly m: Float32Array; private readonly poids: number[]; private readonly rangs: number; private reste = 0;
  /** `vers` : d'où vient la lampe, au sol. Le bord du creux qui lui tourne le dos est noir, celui d'en face s'allume : c'est ce qui en fait un creux et non une tache. */
  constructor(private readonly w: number, private readonly h: number, at: Vec2, private readonly appuis: Appui[], private readonly vers: Vec2, private readonly graine = 1, /** longueur des brins qui versent au bord : courts, une petite empreinte reste nette, et plus sombre */ private readonly frange = 1) {
    this.poids = appuis.map(() => 0); this.rangs = Math.floor(h / HAUT) - 1; const n = w * this.rangs; this.p = new Float32Array(n); this.dort = new Float32Array(n); this.m = new Float32Array(n);
    this.sprite = { frame: this.peindre(), x: Math.round(at.x), y: Math.round(at.y) - (h >> 1) };
  }
  /** Les brins ne poussent pas en rangs : chaque colonne est décalée. */
  private pied(x: number) { return Math.floor(hasard(x, this.graine) * HAUT); }
  private charge(x: number, y: number): number {
    let c = 0; for (let i = 0; i < this.appuis.length; i++) {
      const k = this.poids[i]!; if (k < .02) continue; const q = this.appuis[i]!, a = q.a ?? 0, X = x - this.w / 2 - q.x, Y = y - this.h / 2 - q.y, d = Math.hypot((X * Math.cos(a) + Y * Math.sin(a)) / q.rx, (Y * Math.cos(a) - X * Math.sin(a)) / q.ry); c = Math.max(c, k * Math.max(0, Math.min(1, (1.2 - d) * 3)));
    } return c;
  }
  update(dt: number) {
    if ((this.reste += dt) < PAS_T) return; const s = this.reste, { w } = this; this.reste = 0; let bouge = false;
    this.appuis.forEach((q, i) => { this.poids[i]! += Math.max(-s / .4, Math.min(s / .25, q.but - this.poids[i]!)); });
    for (let j = 0; j < this.rangs; j++) for (let x = 0; x < w; x++) {
      const i = j * w + x, avant = this.p[i]!, c = this.charge(x + .5, j * HAUT + this.pied(x) + 1.5), r = hasard(x * 3, j * 5 + this.graine); let v = avant; this.m[i] = Math.max(c, this.m[i]!);
      if (c >= v) { v = Math.min(c, v + s * 5); this.dort[i] = .1 + 3.4 * r ** 1.6; }
      else if ((this.dort[i]! -= s) <= 0) v = Math.max(c, v - s * (.25 + r * .4), this.m[i]! > .85 && r > .6 ? .56 : 0); // quelques-uns ont cassé : ils gardent l'empreinte
      if (Math.abs(v - avant) > .004) { this.p[i] = v; bouge = true; }
    }
    if (bouge) this.sprite.frame = this.peindre();
  }
  /** Plus rien n'appuie. */
  quitte() { for (const q of this.appuis) q.but = 0; }
  private peindre(): Frame {
    const { w, h, p, vers } = this, px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }, lit = (x: number, y: number) => { x = Math.round(x); y = Math.round(y); if (x < 0 || x >= w) return 0; const j = Math.floor((y - this.pied(x)) / HAUT); return j < 0 || j >= this.rangs ? 0 : p[j * w + x]!; };
    const point = (x: number, y: number, t: number) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; s.albedo.data.set([...TONS[Math.max(0, Math.min(TONS.length - 1, Math.floor(t)))]!, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data.set([0, 0, 0, 255], i); };
    const fond = (x: number, y: number) => { let q = 0; for (let j = -2; j <= 2; j += 2) for (let i = -2; i <= 2; i += 2) q += lit(x + i, y + j); return q / 9; }, pente = (x: number, y: number) => fond(x + vers.x * 2.6, y + vers.y * 2.6) - fond(x - vers.x * 2.6, y - vers.y * 2.6);
    for (let j = 0; j < this.rangs; j++) for (let x = 0; x < w; x++) {
      const v = p[j * w + x]!; if (v < .1) continue; const y = j * HAUT + this.pied(x), r = hasard(x * 7, j * 3 + this.graine), e = pente(x, y + 1);
      if (v <= .5) { if (r < .55) for (let k = 0; k < HAUT + 1; k++) point(x, y - k + 1, (k === HAUT ? 4.4 : 2.6) + r); continue; } // il se redresse : un trait debout
      for (let k = 0; k < HAUT; k++) point(x, y + k, 1.6 + this.frange - .5 * v + e * 3.8 + (r - .5) * 1.5 + (k === 0 ? .4 : 0));
    }
    // au bord, les brins versent vers le dehors
    for (let j = 0; j < this.rangs; j++) for (let x = 0; x < w; x++) {
      if (p[j * w + x]! < .55) continue; const y = j * HAUT + this.pied(x) + 1, r = hasard(x * 11, j * 17 + this.graine); if (r > .5) continue; const gx = fond(x - 3, y) - fond(x + 3, y), gy = fond(x, y - 3) - fond(x, y + 3), g = Math.hypot(gx, gy); if (g < .3 || lit(x - gx / g * 6, y - gy / g * 6) < .5) continue;
      const X = gx / g + (r - .25) * .8, Y = gy / g + (r - .25) * .6, l = (2.5 + r * 5) * this.frange, clair = (X * vers.x + Y * vers.y) < .2; for (let k = 1; k <= l; k++) { if (clair) point(x + X * k, y + Y * k + 1, 1.6); point(x + X * k, y + Y * k, clair ? 4 + k / l * 1.4 : 2.2 + k / l); }
    }
    return { surface: s, ax: w >> 1, ay: 0 };
  }
}

// ───── quelqu'un, assis face à la fenêtre ─────
/** Où son corps touche terre. `jambe`, `loin`, `pres` : ses jambes étendues et leurs talons, puis ses pieds ramenés ; `main…` : à côté, plus loin devant, de l'autre côté, derrière pour se lever ; `tasse` : ce qu'on finit par creuser à rester là. */
export type Prise = 'gauche' | 'droite' | 'flanc' | 'tasse' | 'jambeG' | 'jambeD' | 'loinG' | 'loinD' | 'presG' | 'presD' | 'main1' | 'main2' | 'main3' | 'main4';
/** `cote` : de quel côté de la fenêtre il s'assoit (-1 à l'ouest). Il lui fait face, elle l'éclaire. */
export function assis(at: Vec2, cote: number): { herbe: Herbe; pese: (q: Partial<Record<Prise, number>>) => void } {
  // vu de dessus : `f` devant lui, `r` à sa droite
  const f = { x: -cote * .5, y: -.866 }, r = { x: .866, y: -cote * .5 }, a = Math.atan2(f.x, -f.y), noms: Prise[] = [], appuis: Appui[] = [];
  const met = (n: Prise, d: number, l: number, rx: number, ry: number, b = 0) => { noms.push(n); appuis.push({ x: r.x * l + f.x * d, y: r.y * l + f.y * d, rx, ry, a: a + b, but: 0 }); };
  met('gauche', -8, -6.6, 7, 9); met('droite', -8, 6.6, 7, 9); met('flanc', -7, 14, 6, 11); met('tasse', -9, 0, 18, 13); met('jambeG', 9, -6.6, 3.2, 11, -.05); met('jambeD', 9, 6.6, 3.2, 11, .05);
  for (const [g, d, av] of [['loinG', 'loinD', 24], ['presG', 'presD', 11]] as const) for (const [n, l] of [[g, -7.4], [d, 7.4]] as const) { met(n, av + 3, l * 1.1, 3.6, 5.6, l * .03); met(n, av - 4, l, 3.4, 3.4); }
  const main = (n: Prise, d: number, l: number) => { met(n, d, l, 4.4, 4); const s = Math.sign(l); for (const [i, e] of [-.75, -.3, .1, .5].entries()) met(n, d + Math.cos(e) * (i === 0 ? 7.6 : 9), l + s * Math.sin(e) * 8.6, 1.3, 3.8, s * e); met(n, d + 1.5, l - s * 6.4, 1.4, 3.2, -s * 1.1); };
  main('main1', -5, -28); main('main2', 9, -25); main('main3', -4, 28); main('main4', -15, -22);
  const herbe = new Herbe(100, 92, at, appuis, { x: -cote * .82, y: -.57 }); return { herbe, pese: q => { appuis.forEach((p, i) => { const v = q[noms[i]!]; if (v !== undefined) p.but = v; }); } };
}
/** Un pied d'homme qui s'en va vers le sud, ou vers le nord : semelle et talon. `s` : -1 le gauche, 1 le droit, quand il s'en va. `poids` : trop léger pour casser un brin, il n'en restera rien. */
export const pas = (at: Vec2, s: number, vers: Vec2, graine: number, nord = false, poids = 1): Herbe => { const d = nord ? -1 : 1; return new Herbe(24, 28, at, [{ x: s * .4, y: 2.6 * d, rx: 3.4, ry: 4.4, a: -s * d * .12, but: poids }, { x: 0, y: -4.4 * d, rx: 2.8, ry: 2.6, but: poids }], vers, graine, .4); };
