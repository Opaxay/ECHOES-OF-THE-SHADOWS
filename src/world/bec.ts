/** Ce que le corbeau tient au bec, hors le manteau (peint avec lui) : l'objet du jeu, pendu par le point où il le pince, et qui balance un peu. */
import type { DrawSprite, Flip, Frame, ItemId, Pixels, Vec2, VoxelModel } from '../core/types';
import type { Held } from '../levels/api';
import { voxelFrame } from '../art/voxsprite';
import { clamp } from './geom';

interface Charge { yaw?: number; flip?: Flip; /** où il le pince : px depuis le haut du dessin ; et de côté, vers l'avant */ prise?: number; avant?: number; /** ce que balance le bas, en px, quand il va vite ; 0 : rien ne bouge */ mou?: number }
export const CHARGES: Partial<Record<ItemId, Charge>> = {
  balle: { prise: 4, avant: -4, mou: 0 }, cerfvolant: { prise: 1, avant: -2, mou: 7 }, branche: { flip: 2, prise: 3, avant: -4, mou: 2 }, drap: { prise: 2, avant: -7, mou: 5 }, seau: { prise: 3, avant: -8, mou: 4 }, pot: { prise: 2, avant: -4, mou: 2 },
};
interface Pendu { frame: Frame; /** de l'ancre de l'image au point pincé */ x: number; z: number }
const faits = new WeakMap<Frame, Map<number, Pendu>>();
const vide = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });

/** L'image dont le bas traîne de `bas` px derrière le point pincé (px, py). Chaque rang glisse d'un nombre entier de pixels : rien ne se brouille. */
function trainant(f: Frame, px: number, py: number, bas: number): Pendu {
  let l = faits.get(f); if (!l) faits.set(f, (l = new Map())); const cle = (bas * 64 + px) * 64 + py, deja = l.get(cle); if (deja) return deja;
  const { w: L, h } = f.surface.albedo, M = Math.abs(bas), w = L + 2 * M, H = Math.max(1, f.ay - py), s = { albedo: vide(w, h), geo: vide(w, h), mat: vide(w, h) };
  for (let y = 0; y < h; y++) { const d = M + Math.round(bas * Math.min(1, Math.max(0, (y - py) / H)) ** 1.4); for (const q of ['albedo', 'geo', 'mat'] as const) s[q].data.set(f.surface[q].data.subarray(y * L * 4, (y + 1) * L * 4), (y * w + d) * 4); }
  const r: Pendu = { frame: { surface: s, ax: f.ax + M, ay: f.ay }, x: px - f.ax, z: f.ay - py }; l.set(cle, r); return r;
}
/** Un objet du jeu au bec. `k` -1..1 : de combien il traîne, vers la droite ou la gauche. */
export function pendu(m: VoxelModel | undefined, facing: 1 | -1, k: number): Pendu | null {
  if (!m) return null; const c = CHARGES[m.id as ItemId] ?? {}, f = voxelFrame(m, c.yaw ?? 0, c.flip ?? 0), { albedo: a } = f.surface, rang = (y: number) => { let x0 = a.w, x1 = -1; for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = x; } return [x0, x1] as const; };
  let haut = 0; while (haut < a.h - 1 && rang(haut)[1] < 0) haut++; const py = Math.min(a.h - 1, haut + (c.prise ?? 1)), [x0, x1] = rang(py);
  return trainant(f, Math.round((x0 + x1) / 2) + (c.avant ?? 0) * facing, py, Math.round(k * (c.mou ?? 3)));
}

/** Une petite chose pendue : elle traîne derrière, dépasse, revient, vite calmée. */
export class Balance {
  k = 0; private v = 0; private x: number | null = null;
  step(x: number, dt: number): number { if (dt > 0) { const but = clamp(-(this.x === null ? 0 : (x - this.x) / dt) / 210, -1, 1); this.v += ((but - this.k) * 60 - this.v * 5) * dt; this.k = clamp(this.k + this.v * dt, -1, 1); } this.x = x; return this.k; }
}
/** Une chose lourde au bout d'une anse : elle garde son élan, passe devant quand il freine, et met longtemps à se calmer. `a` : son angle, rad, vers la droite. */
export class Pendule {
  a = 0; private w = 0; private v = 0; private x: number | null = null;
  constructor(private readonly long: number, /** tours par seconde */ private readonly pas = 1.05, private readonly frein = 1.5) {}
  step(x: number, dt: number): number {
    if (dt <= 0) return this.a; const v0 = this.v, vise = this.x === null ? 0 : (x - this.x) / dt; if (this.x === null) this.v = NaN; this.x = x;
    if (Number.isNaN(this.v)) { this.v = 0; return this.a; } this.v += (clamp(vise, -260, 260) - this.v) * Math.min(1, dt * 9);
    const k = (2 * Math.PI * this.pas) ** 2; this.w += (-k * Math.sin(this.a) - clamp((this.v - v0) / dt, -420, 420) / this.long * Math.cos(this.a) - this.frein * this.w) * dt; this.a = clamp(this.a + this.w * dt, -.62, .62); return this.a;
  }
}
/** Une image pendue par son pixel (px, py), le bas à `bas` px de l'aplomb. */
export const pencher = (f: Frame, px: number, py: number, bas: number) => trainant(f, px, py, bas);
/** Un dessin du lieu, tenu par son pixel (px, py) ; `mou` : ce que balance le bas, en px. */
export function suspendre(f: Frame, px: number, py: number, mou: number): Held { const b = new Balance(); return (bec, dt) => { const q = trainant(f, px, py, Math.round(b.step(bec.x, dt) * mou)); return { frame: q.frame, x: bec.x - q.x, y: bec.y, z: bec.z - q.z }; }; }
/** Un fil de `n` bouts, chacun à `pas` px du précédent : il pend au bec, et file derrière lui quand il vole. */
export function cordon(f: Frame, n: number, pas: number): Held {
  const l: { x: number; z: number; ox: number; oz: number }[] = [];
  return (bec, dt) => {
    while (l.length < n) l.push({ x: bec.x, z: bec.z - l.length * pas, ox: bec.x, oz: bec.z - l.length * pas }); const frein = Math.exp(-13 * dt), borne = (v: number) => clamp(v, -3.4, 3.4); // l'air le retient, et un coup de tête ne le fait pas claquer
    l.forEach((p, i) => { if (!i) { p.x = bec.x; p.z = bec.z; return; } const x = p.x, z = p.z; p.x += borne(x - p.ox) * frein; p.z += borne(z - p.oz) * frein - 420 * dt * dt; p.ox = x; p.oz = z; });
    for (let k = 0; k < 4; k++) for (let i = 1; i < n; i++) { const a = l[i - 1]!, b = l[i]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, r = Math.min(1, pas / d); b.x = a.x + dx * r; b.z = a.z + dz * r; }
    return l.map((p): DrawSprite => ({ frame: f, x: Math.round(p.x), y: bec.y, z: Math.round(p.z) }));
  };
}

/** Une image plate, tenue par son pixel (px, py) et tournée comme une vraie planche. `f` 1 : elle s'étend vers la droite ; `a` : 0 pendue, 90 couchée devant lui ; `t` : 0 vue comme au sol, 90 sa face vers nous. */
const tournees = new WeakMap<Frame, Map<number, Pendu>>(), PAS_A = 4, PAS_T = 15, RAD = Math.PI / 180;
function tournee(f: Frame, px: number, py: number, sens: 1 | -1, a: number, t: number): Pendu {
  a = Math.round(a / PAS_A) * PAS_A; t = Math.round(t / PAS_T) * PAS_T; let l = tournees.get(f); if (!l) tournees.set(f, (l = new Map())); const cle = ((a + 90) * 256 + t) * 2 + (sens > 0 ? 1 : 0), deja = l.get(cle); if (deja) return deja;
  const { w: L, h: H } = f.surface.albedo, sa = Math.sin(a * RAD), ca = Math.cos(a * RAD), st = Math.sin(t * RAD), ct = Math.cos(t * RAD);
  // la longueur, puis la largeur, à l'écran ; ce qui se présente par la tranche garde l'épaisseur du bois
  const ux = sa * sens, uy = ca, vx = st * ca * sens, vy = ct - st * sa, det = ux * vy - uy * vx, R = Math.ceil(Math.hypot(L, H)) + 2, w = 2 * R + 1, s = { albedo: vide(w, w), geo: vide(w, w), mat: vide(w, w) }, k = f.surface;
  const pose = (x: number, y: number, i: number, ombre: number) => { if (x < 0 || y < 0 || x >= w || y >= w) return; const o = (y * w + x) * 4; for (const q of ['albedo', 'geo', 'mat'] as const) for (let c = 0; c < 4; c++) s[q].data[o + c] = q === 'albedo' && c < 3 ? k[q].data[i + c]! * ombre : k[q].data[i + c]!; };
  const lit = (u: number, v: number) => { const x = Math.round(px + u * sens), y = Math.round(py + v); if (x < 0 || y < 0 || x >= L || y >= H) return -1; const i = (y * L + x) * 4; return k.albedo.data[i + 3] ? i : -1; };
  if (Math.abs(det) > .3) { for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = x - R, Y = y - R, i = lit((X * vy - Y * vx) / det, (Y * ux - X * uy) / det); if (i >= 0) { pose(x, y, i, 1); } } }
  // de profil, on ne voit que la tranche : deux pixels, le clair et le sombre
  else for (let u = 0; u < L; u += .5) for (let v = -H; v < H; v += .5) { const i = lit(u, v); if (i < 0) continue; const x = Math.round(R + u * ux + v * vx), y = Math.round(R + u * uy + v * vy); pose(x, y, i, .8); if (!s.albedo.data[(y * w + x + 1) * 4 + 3]) pose(x + 1, y, i, .55); }
  const r: Pendu = { frame: { surface: s, ax: R, ay: R }, x: 0, z: 0 }; l.set(cle, r); return r;
}
/** Le bout par où il la prend : la rangée du milieu, au bord le plus proche de lui. */
function bout(f: Frame, sens: 1 | -1): { px: number; py: number; long: number } {
  const { w, h, data } = f.surface.albedo, plein = (x: number, y: number) => data[(y * w + x) * 4 + 3]! > 0; let y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (plein(x, y)) { y0 = Math.min(y0, y); y1 = y; }
  const py = Math.round((y0 + y1) / 2); let x0 = 0, x1 = w - 1; while (x0 < w && !plein(x0, py)) x0++; while (x1 >= 0 && !plein(x1, py)) x1--; return { px: sens > 0 ? x0 : x1, py, long: x1 - x0 };
}
/**
 * UNE CHOSE LONGUE ET PLATE, PRISE PAR TERRE PAR SON BOUT. Il se pose à côté, jamais dessus : elle s'étend devant lui.
 * Le bec monte, l'autre bout traîne encore ; puis elle quitte le sol, pend, tourne sa face vers nous, et suit avec son poids. Jamais elle ne passe derrière son bec au point de toucher son corps.
 * `s` : là où elle est dessinée au sol. À donner tel quel à `World.crow`.
 */
export function parLeBout(s: DrawSprite, sens: 1 | -1 = 1): { at: Vec2; facing: 1 | -1; held: Held } {
  const f = s.frame, { px, py, long } = bout(f, sens); let a = 90, va = 0, t = 0, sol: number | null = null, x0 = 0, vx = 0, libre = false;
  return {
    at: { x: s.x + px - f.ax, y: s.y + py - f.ay - 1 }, facing: sens,
    held: (bec, dt) => {
      if (sol === null) { sol = bec.z; x0 = bec.x; }
      if (dt > 0) {
        const v = clamp((bec.x - x0) / dt * sens, -260, 260), acc = clamp((v - vx) / dt, -700, 700); vx += (v - vx) * Math.min(1, dt * 9); x0 = bec.x;
        // son poids la ramène sous le bec, l'air et l'élan la laissent en arrière
        const r = a * RAD, g = 420 / long; va += (-g * Math.sin(r) - (vx * 1.1 + acc * .12) / long * Math.cos(r) - va * 3.2) * dt; a += va / RAD * dt; const bas = Math.min(1, Math.max(0, (bec.z - sol) / long)), appui = libre || bas >= 1 ? -90 : Math.acos(bas) / RAD;
        if (a <= appui) { a = appui; va = Math.max(0, va); } else if (bas < 1 && a > appui && !libre) { a = Math.max(appui, a - 240 * dt); } if (bas >= 1) libre = true; if (a < -26) { a = -26; va = Math.max(0, va); }
        t += ((libre && a < 40 ? 90 : 0) - t) * Math.min(1, dt * 7);
      }
      return { frame: tournee(f, px, py, sens, a, t).frame, x: bec.x, y: bec.y, z: bec.z };
    },
  };
}
