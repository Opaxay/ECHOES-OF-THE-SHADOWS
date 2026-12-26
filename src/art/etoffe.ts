/**
 * LA TOILE QUI BOUGE. Un drap de `art/drap.ts` jeté sur sa corde, ou décroché pince après pince et ramassé dans les bras.
 * Une vraie étoffe, en petit : des points reliés par des fils, la pesanteur, le sol. Chaque geste est calculé une fois et gardé en images ;
 * le lieu en fait préparer une par pas de jeu, pour qu'aucun appui n'ait à attendre le calcul.
 */
import type { Frame, Pixels } from '../core/types';
import { pinces, sheet } from './drap';

/** Images par seconde ; pas du calcul, s ; pesanteur, px/s². */
const CADENCE = 30;
const PAS = 1 / 120, POIDS = 900;
/** Mailles, en large et en haut ; ce que l'image déborde du drap, à gauche et à droite, et vers nous sur le sol. */
const NX = 17, NZ = 16, BORD = 16, DEVANT = 24, DESSUS = 5;
/** Durée des gestes, s ; le drap décroché, à partir de l'instant où la main touche : la main tient l'ourlet, les pinces sautent de `PINCE[0]` à `PINCE[1]`, puis tout vient dans les bras. */
export const TEND = .6, TOMBE = 1;
const PINCE = [.04, .36], RAMASSE = [.48, .98], BRAS = { y: 8, z: 15 };
/** px entre le bord du drap et la main qui le prend. */
export const PRISE = 18;

const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); }, /** plié en accordéon : va et vient de -1 à 1 */ plis = (v: number) => 4 * Math.abs(v - Math.floor(v) - .5) - 1, bruit = (i: number, j: number) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };

export interface Sorte { w: number; h: number; /** hauteur de l'ourlet au-dessus du sol */ z0: number; seed: number }
/** `x` : abscisse de la main depuis le bord gauche ; `cote` : 1 s'il tire vers nous, -1 s'il est derrière. */
export interface Main { x: number; cote: 1 | -1 }

type Geste = Generator<Frame, void>;
/** Les gestes d'un drap. Poser ces images au bord gauche du drap, au sol (z = 0). */
export class Toiles {
  /** L'image à montrer `t` secondes après le début. */
  static vue(vues: readonly Frame[], t: number) { return vues[Math.min(vues.length - 1, Math.floor(t * CADENCE))]!; }
  private readonly prets = new Map<string, { vues: Frame[]; suite: Geste }>();
  /** `mains` : par où on le prendra peut-être, à préparer d'avance. */
  constructor(private readonly s: Sorte, mains: readonly Main[]) { this.geste('jete', () => jeter(s)); for (const m of mains) this.geste(`${m.x} ${m.cote}`, () => decrocher(s, m)); }
  private geste(cle: string, f: () => Geste) { let g = this.prets.get(cle); if (!g) this.prets.set(cle, g = { vues: [], suite: f() }); return g; }
  private tout(g: { vues: Frame[]; suite: Geste }) { g.vues.push(...g.suite); return g.vues; }
  /** Une image de plus, tant qu'il en manque. */
  prepare() { for (const g of this.prets.values()) { const f = g.suite.next(); if (!f.done) { g.vues.push(f.value); return; } } }
  jete() { return this.tout(this.geste('jete', () => jeter(this.s))); }
  decroche(m: Main) { return this.tout(this.geste(`${m.x} ${m.cote}`, () => decrocher(this.s, m))); }
}

const jeter = (s: Sorte): Geste => filmer(s, TEND, (t, e) => {
  // il part en rouleau sur la corde ; à la fin on l'aide à trouver sa place exacte
  if (t === 0) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = e.n(i, j), q = NZ - 1 - j; e.y[k] = q ? 2.4 * Math.sin(q * 1.9 + i * .5) + bruit(i, j) : 0; e.z[k] = s.z0 + s.h - 1 - 4.5 * Math.abs(Math.sin(q * .95 + bruit(i, 9) * 1.4)) * Math.min(1, q); }
  for (let i = 0; i < NX; i++) e.fixe(e.n(i, NZ - 1), e.rx(i), 0, s.z0 + s.h);
  const a = smooth((t - .3) / (TEND - .36)); if (a > 0) for (let k = 0; k < e.y.length; k++) { const i = k % NX, j = (k / NX) | 0, f = .02 + a * .4; e.x[k]! += (e.rx(i) - e.x[k]!) * f; e.y[k]! += (0 - e.y[k]!) * f; e.z[k]! += (s.z0 + e.rz(j) - e.z[k]!) * f; }
});

function decrocher(s: Sorte, m: Main): Geste {
  const p = pinces(s.w, s.seed), gauche = m.x < s.w / 2, ordre = p.map(x => Math.round(x / (s.w - 1) * (NX - 1))).sort((a, b) => gauche ? a - b : b - a), quand = ordre.map((_, n) => PINCE[0]! + (PINCE[1]! - PINCE[0]!) * n / (ordre.length - 1)), prise = Math.round(m.x / (s.w - 1) * (NX - 1));
  return filmer(s, TOMBE, (t, e) => {
    const leve = smooth(t / .5), hy = m.cote * (1 + (BRAS.y - 1) * leve), hz = s.z0 + (BRAS.z - s.z0) * leve, g = smooth((t - RAMASSE[0]!) / (RAMASSE[1]! - RAMASSE[0]!));
    ordre.forEach((i, n) => { if (t < quand[n]!) for (const d of [-1, 0]) { const q = Math.max(0, Math.min(NX - 1, i + d)); e.fixe(e.n(q, NZ - 1), e.rx(q), 0, s.z0 + s.h); } });
    // une main de chaque côté de la prise : le tissu fait une poche entre elles, et c'est là que le reste tombe
    for (const d of [-2, -1, 0, 1, 2]) e.fixe(e.n(prise + d, 0), m.x + d * 2.6, hy + m.cote * (2 - Math.abs(d)) * .8, hz);
    // ramené par brassées : la toile se plie sur elle-même, elle ne fond pas
    e.serre = 1 - .4 * g; e.elan = .986 - .1 * g; if (g > 0) for (let k = 0; k < e.y.length; k++) { const u = k % NX / (NX - 1), v = ((k / NX) | 0) / (NZ - 1), f = g * .055; e.x[k]! += (m.x + 10 * plis(u * 1.5 + v * .35) - e.x[k]!) * f; e.y[k]! += (hy + 3.5 * plis(v * 2 + .2) + 1.5 * plis(u * 2) - e.y[k]!) * f; e.z[k]! += (hz - 2 + 6.5 * plis(v * 2.5 + u * .4) - e.z[k]!) * f; }
  });
}

class Etoffe {
  readonly x = new Float32Array(NX * NZ); readonly y = new Float32Array(NX * NZ); readonly z = new Float32Array(NX * NZ); /** longueur des fils, 1 : au repos ; les bras la font plus courte en tassant */ serre = 1; /** ce qu'un point garde de son élan à chaque pas */ elan = .986;
  private readonly p: Float32Array[]; private readonly tenus = new Uint8Array(NX * NZ); private readonly fils: { a: number; b: number; l: number; k: number }[] = [];
  constructor(private readonly s: Sorte) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = this.n(i, j); this.x[k] = this.rx(i); this.z[k] = s.z0 + this.rz(j); }
    const lie = (i: number, j: number, di: number, dj: number, k: number) => { if (i + di >= 0 && i + di < NX && j + dj < NZ) this.fils.push({ a: this.n(i, j), b: this.n(i + di, j + dj), l: Math.hypot(this.rx(di), this.rz(dj)), k }); };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { lie(i, j, 1, 0, 1); lie(i, j, 0, 1, 1); lie(i, j, 1, 1, .5); lie(i, j, -1, 1, .5); lie(i, j, 2, 0, .06); lie(i, j, 0, 2, .06); }
    this.p = [this.x.slice(), this.y.slice(), this.z.slice()];
  }
  n(i: number, j: number) { return j * NX + i; }
  rx(i: number) { return i * (this.s.w - 1) / (NX - 1); }
  rz(j: number) { return j * this.s.h / (NZ - 1); }
  fixe(k: number, x: number, y: number, z: number) { this.x[k] = x; this.y[k] = y; this.z[k] = z; this.tenus[k] = 1; }
  depart() { this.p[0]!.set(this.x); this.p[1]!.set(this.y); this.p[2]!.set(this.z); }
  avance(tirer: () => void) {
    const { x, y, z, tenus, serre, elan } = this, n = x.length;
    [x, y, z].forEach((a, d) => { const o = this.p[d]!, g = d === 2 ? POIDS * PAS * PAS : 0; for (let k = 0; k < n; k++) { const q = a[k]!; a[k] = q + (q - o[k]!) * elan - g; o[k] = q; } });
    tenus.fill(0); tirer();
    for (let r = 0; r < 9; r++) for (const f of this.fils) {
      const a = f.a, b = f.b, u = tenus[a] ? 0 : tenus[b] ? 1 : .5, w = tenus[b] ? 0 : tenus[a] ? 1 : .5; if (!u && !w) continue;
      // une toile se plie, elle ne s'étire pas : les fils ne retiennent vraiment que tendus
      const dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, dz = z[b]! - z[a]!, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3, l = f.l * serre, e = (d - l) / d * f.k * (d < l ? .35 : 1);
      x[a]! += dx * e * u; y[a]! += dy * e * u; z[a]! += dz * e * u; x[b]! -= dx * e * w; y[b]! -= dy * e * w; z[b]! -= dz * e * w;
    }
    // le sol, et ce qui y est déjà tombé dessous : chaque point y a son lit
    for (let k = 0; k < this.x.length; k++) { const lit = .5 + 3.5 * bruit(k % NX, (k / NX) | 0); if (this.z[k]! < lit) { this.z[k] = lit; this.x[k]! += (this.p[0]![k]! - this.x[k]!) * .5; this.y[k]! += (this.p[1]![k]! - this.y[k]!) * .5; } }
  }
}

function* filmer(s: Sorte, duree: number, tirer: (t: number, e: Etoffe) => void): Geste {
  const e = new Etoffe(s), n = Math.round(duree * CADENCE), par = Math.round(1 / CADENCE / PAS); tirer(0, e); e.depart();
  for (let f = 0; f < n; f++) { for (let q = 0; q < par; q++) { const t = (f + q / par) / CADENCE; e.avance(() => { tirer(t + PAS, e); }); } yield peindre(s, e); }
}

/** Les mailles, tissées de la toile du drap pendu, le plus proche de l'oeil devant : on regarde d'en haut et du sud. */
function peindre(s: Sorte, e: Etoffe): Frame {
  const W = s.w + 2 * BORD, haut = s.z0 + s.h + DESSUS, H = haut + DEVANT, px = (): Pixels => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }), S = { albedo: px(), geo: px(), mat: px() }, pres = new Float32Array(W * H).fill(-1e9), toile = sheet(s.w, s.h, s.seed).surface, th = toile.albedo.h;
  const P = (k: number) => ({ x: e.x[k]! + BORD, y: e.y[k]!, z: e.z[k]! });
  const tri = (ks: readonly number[]) => {
    const [a, b, c] = ks.map(P) as [ReturnType<typeof P>, ReturnType<typeof P>, ReturnType<typeof P>], [ua, ub, uc] = ks.map(k => [k % NX / (NX - 1) * (s.w - 1), th - 1 - ((k / NX) | 0) / (NZ - 1) * (th - 1)] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
    const X = [a.x, b.x, c.x], Y = [a, b, c].map(p => haut - p.z + p.y), d = (X[1]! - X[0]!) * (Y[2]! - Y[0]!) - (X[2]! - X[0]!) * (Y[1]! - Y[0]!); if (Math.abs(d) < 1e-3) return;
    let nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); const l = Math.hypot(nx, ny, nz) || 1, envers = ny + nz > 0, sens = envers ? l : -l; nx /= sens; ny /= sens; nz /= sens;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(H - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(W - 1, Math.ceil(Math.max(...X))); x++) {
      const v = ((x - X[0]!) * (Y[2]! - Y[0]!) - (X[2]! - X[0]!) * (y - Y[0]!)) / d, w = ((X[1]! - X[0]!) * (y - Y[0]!) - (x - X[0]!) * (Y[1]! - Y[0]!)) / d, u = 1 - v - w; if (u < -.04 || v < -.04 || w < -.04) continue;
      const z = a.z * u + b.z * v + c.z * w, q = y * W + x, loin = z + a.y * u + b.y * v + c.y * w; if (loin <= pres[q]!) continue;
      const tx = Math.max(0, Math.min(s.w - 1, Math.round(ua[0] * u + ub[0] * v + uc[0] * w))), ty = Math.max(0, Math.min(th - 1, Math.round(ua[1] * u + ub[1] * v + uc[1] * w))), o = (ty * toile.albedo.w + tx) * 4; if (!toile.albedo.data[o + 3]) continue; pres[q] = loin;
      // un pli tourné de côté boit la lumière, l'envers encore plus ; à plat contre sa corde, c'est le drap pendu au pixel près
      const tourne = 1 - Math.max(0, ny), k = (1 - .34 * tourne * (.5 + .5 * Math.max(-1, Math.min(1, -nx * 1.6 - nz * .5)))) * (envers ? .86 : 1), g = toile.geo.data, sx = (g[o]! - 128) / 127 * ny + nx, sz = (g[o + 1]! - 128) / 127 * ny + nz;
      for (let i = 0; i < 3; i++) S.albedo.data[q * 4 + i] = toile.albedo.data[o + i]! * k; S.albedo.data[q * 4 + 3] = 255;
      S.geo.data.set([128 + Math.max(-.92, Math.min(.92, sx)) * 127, 128 + Math.max(-.92, Math.min(.92, sz)) * 127, Math.max(0, z), 255], q * 4); S.mat.data.set([0, 0, 255, 255], q * 4);
    }
  };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = e.n(i, j), b = a + 1, c = a + NX, d = c + 1; if ((i + j) % 2) { tri([a, b, d]); tri([a, d, c]); } else { tri([a, b, c]); tri([b, d, c]); } }
  // on ne garde que ce qui est peint
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let q = 0; q < W * H; q++) if (pres[q]! > -1e8) { const x = q % W, y = (q / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const coupe = (a: Pixels): Pixels => { const w = x1 - x0, h = y1 - y0, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) data.set(a.data.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x1) * 4), y * w * 4); return { w, h, data }; };
  return { surface: { albedo: coupe(S.albedo), geo: coupe(S.geo), mat: coupe(S.mat) }, ax: BORD - x0, ay: haut - y0 };
}
