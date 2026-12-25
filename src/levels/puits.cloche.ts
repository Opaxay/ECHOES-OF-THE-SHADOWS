/** LA CLOCHETTE du réveil : au bec du corbeau elle pend et balance ; il ouvre le bec, elle tombe, tinte, tourne sur sa lèvre et s'arrête. Là, elle fait partie du tas. */
import type { DrawSprite, Frame, RGB, Vec3 } from '../core/types';
import { image } from './puits.dessins';

const OR: RGB[] = [[52, 30, 42], [128, 80, 48], [200, 144, 64], [244, 204, 96], [255, 244, 176]];
/** px, de la lèvre au haut de l'anse ; rayon de la lèvre */
const HAUT = 9, LEVRE = 3, PAS = Math.PI / 12;
/** Ce que chaque ton rend de lumière tant qu'elle bouge : on la suit des yeux dans le noir. Posée, il lui en reste un peu, comme dans le tas. */
const LUEUR = [0, .16, .34, .52, .85];
/** pesanteur du puits, px/s² ; ce qu'un rebond garde de la chute */
const G = 300, REBOND = .3;
const rayon = (w: number) => w < 1.1 ? LEVRE : w < 4 ? 2.4 : w < 5.4 ? 2.4 - (w - 4) * .55 : 1.1;

/** Un ton de l'or au point (u, w) de la cloche debout, ou rien. `anse` : 1 dressée, 0 rabattue. */
function ton(u: number, w: number, anse: number, battant: number): number | null {
  if (w >= 0 && w < 6 && Math.abs(u) < rayon(w)) { const k = u / rayon(w); return w < .8 ? 1 : k > -.62 && k < -.12 ? 4 : k > .4 ? 2 : 3; }
  const d = Math.hypot(u, (w - 6 - 1.35 * anse) / Math.max(.2, anse)); if (anse > .2 && w > 5.4 && d < 1.75 && d > .7) return u < 0 ? 3 : 2;
  return Math.hypot(u - battant, w + .5) < .75 ? 1 : null;
}
const images = new Map<string, Frame>();
/** L'image à un angle, le point tenu (l'anse, ou le milieu de la lèvre) sur le pixel (8, `z0`). */
function dessin(cran: number, haut: boolean, anse: number, battant: number, vif = 1): Frame {
  const cle = `${cran} ${haut} ${anse} ${battant} ${vif}`, deja = images.get(cle); if (deja) return deja; const a = cran * PAS, c = Math.cos(a), s = Math.sin(a), z0 = haut ? Z.haut : Z.bas, S = 4;
  const lire = (x: number, z: number): number | null => { let n = 0; const v = new Map<number, number>(); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const X = x - 8 + (i + .5) / S - .5, Y = z - z0 + (j + .5) / S - .5, t = ton(X * c + Y * s, -X * s + Y * c + (haut ? HAUT - .6 : 0), anse, battant); if (t !== null) { n++; v.set(t, (v.get(t) ?? 0) + 1); } } return n < S * S * .42 ? null : [...v].sort((p, q) => q[1] - p[1])[0]![0]; };
  const f = image(17, 18, (x, z) => { const t = lire(x, z); if (t !== null) return { c: OR[t]!, e: LUEUR[t]! * vif, nx: (x - 8) / 5 }; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => lire(x + i!, z + j!) !== null) ? { c: OR[0]! } : null; }); images.set(cle, f); return f;
}
const Z = { haut: 13, bas: 3 };
const ECLAT = image(7, 7, (x, z) => { const a = Math.abs(x - 3), b = Math.abs(z - 3), d = a + b; return (a === 0 || b === 0) && d < 4 ? { c: d < 2 ? [255, 255, 236] : [255, 226, 150], e: 1 } : null; });

export class Clochette {
  /** debout sur le seau, elle n'attend plus que d'être vue */ posee = false;
  readonly dessin: DrawSprite = { frame: dessin(0, false, 1, 0), x: 0, y: 0, z: 0, alpha: 0 };
  private a = 0; private v = 0; private bec: Vec3 | null = null; private vx = 0; private calme = 0; private eclat = -1; private libre = false; private at = { x: 0, y: 0, z: 0, vz: 0 }; private t = -1; private phi = 0; private psi = 0; private coup = false;
  /** `repos` : le milieu de sa lèvre quand elle ne bouge plus. */
  constructor(private repos: Vec3) {}
  /** Au bec : un pendule que l'oiseau bouscule, et que rien n'amortit tout à fait. */
  tenue(bec: Vec3, dt: number): DrawSprite[] {
    if (this.bec && dt > 0) { const v = this.vx; this.vx += ((bec.x - this.bec.x) / dt - v) * Math.min(1, dt * 9); const ax = (this.vx - v) / dt; this.v += (-G * .6 / HAUT * Math.sin(this.a) + ax / HAUT * Math.cos(this.a) * .8 - this.v * 2.1) * dt; this.a = Math.max(-.72, Math.min(.72, this.a + this.v * dt)); this.calme = Math.abs(this.vx) < 4 ? this.calme + dt : 0; if (this.calme > .55 && this.eclat < 0) this.eclat = 0; }
    this.bec = { ...bec }; if (this.eclat >= 0) this.eclat += dt; const cran = Math.round(this.a / PAS), z = bec.z - Z.haut, l: DrawSprite[] = [{ frame: dessin(cran, true, 1, this.battant()), x: bec.x, y: bec.y, z }];
    if (this.eclat > 0 && this.eclat < .3) l.push({ frame: ECLAT, x: bec.x - 1 + Math.round(5 * Math.sin(this.a)), y: bec.y + 1, z: bec.z - 9, alpha: this.eclat < .2 ? 1 : .5 }); return l;
  }
  private battant() { return Math.abs(this.v) < .7 ? 0 : this.v > 0 ? -1 : 1; }
  /** Le bec s'est ouvert : elle part de l'image même où il la tenait. */
  lacher() { const b = this.bec; if (!b) return; this.libre = true; this.at = { x: b.x + (HAUT - .6) * Math.sin(this.a), y: this.repos.y, z: b.z - b.y + this.repos.y - (HAUT - .6) * Math.cos(this.a), vz: 0 }; this.montre(); }
  /** Rend vrai à l'instant du premier choc. */
  step(dt: number): boolean {
    if (!this.libre || this.posee) return false; const p = this.at; let choc = false;
    if (this.t < 0) {
      p.vz -= G * dt; p.z += p.vz * dt; this.a += this.v * dt * .5; p.x += (this.repos.x - p.x) * Math.min(1, dt * 6);
      if (p.z <= this.repos.z) { p.z = this.repos.z; choc = !this.coup; if (this.coup) { this.t = 0; this.phi = Math.max(.42, Math.min(.6, Math.abs(this.a))); this.psi = this.a < 0 ? Math.PI : 0; } else { this.coup = true; p.vz = -p.vz * REBOND; this.v = this.a < 0 ? -2.4 : 2.4; } }
    } else {
      // elle tourne sur sa lèvre, de plus en plus couchée sur elle-même, de plus en plus vite
      this.t += dt; const k = Math.max(0, 1 - this.t / 1.25); this.psi += dt * (9 + 13 * (1 - k)); const f = this.phi * k; this.a = f * Math.cos(this.psi); p.x = this.repos.x + 1.6 * k * Math.sin(this.psi); p.z = this.repos.z + LEVRE * Math.abs(Math.sin(this.a)) * .6; this.posee = this.t > 1.55;
    }
    this.montre(); return choc;
  }
  private montre() { const d = this.dessin, p = this.at, anse = this.t < 1.1 ? 1 : this.t < 1.25 ? .6 : 0; d.frame = dessin(Math.round(this.a / PAS), false, anse, this.t < 0 ? this.battant() : 0, Math.round(4 * Math.max(.5, Math.min(1, 1.5 - this.t))) / 4); d.x = Math.round(p.x); d.y = p.y; d.z = Math.round(p.z) - Z.bas; d.alpha = 1; }
}
