/**
 * LE PUBLIC, VU DE DOS. Quelqu'un d'assis dans un fauteuil : le haut du dossier, des épaules, une nuque, et ce qu'on a sur la tête.
 * Presque tout est noir ; ce qui compte est le bord du dessus, que la toile allume. Chacun se reconnaît à sa coiffe et à son col.
 *
 * `chargerPublic()` rend des images fixes : clé = la pose, rang = la personne. 0 à 5 du côté des fenêtres (4 et 5 sont des enfants), 6 à 11 du côté des portes (10 et 11).
 * À part : `siege` (le strapontin vide, de baissé à relevé) et la petite (`petite_*`, une seule image chacune).
 * Ancre : en bas, au milieu, au pied du dossier. Le dossier est celui que peint tools/rooms/salle.gradins.ts : 21 de large, 18 de haut.
 */
import type { Frame, Pixels, RGB } from '../core/types';

export type PosePublic = 'droit' | 'penche' | 'gauche' | 'droite' | 'leve' | 'mains' | 'mains_2' | 'debout';
type Coiffe = 'chignon' | 'fichu' | 'chignon_bas' | 'bonnet' | 'tresses' | 'pompon' | 'melon' | 'haut' | 'capuche' | 'feutre' | 'lutin' | 'epis' | 'couettes';
type Col = 'chale' | 'droit' | 'fourrure' | 'echarpe' | 'cape' | 'rond';
interface Gens { coiffe: Coiffe; col: Col; manteau: RGB; tete: RGB; /** châle, écharpe, ruban */ tissu: RGB; larg: number; petit?: boolean; /** vers qui on se penche */ vers: 1 | -1 }

const W = 36, H = 56, CX = 18, DOSSIER = 18;
const PEAU: RGB = [158, 108, 92], OS: RGB = [44, 24, 36], CHENE: RGB = [104, 62, 54], VELOURS: RGB = [96, 34, 56], LAITON: RGB = [206, 156, 84];
const GENS: readonly Gens[] = [
  { coiffe: 'chignon', col: 'chale', manteau: [70, 42, 72], tete: [70, 42, 46], tissu: [122, 66, 92], larg: 9.4, vers: 1 }, { coiffe: 'fichu', col: 'rond', manteau: [44, 56, 88], tete: [130, 58, 70], tissu: [196, 140, 116], larg: 9.6, vers: -1 },
  { coiffe: 'chignon_bas', col: 'chale', manteau: [84, 52, 60], tete: [142, 130, 136], tissu: [74, 82, 112], larg: 8.8, vers: 1 }, { coiffe: 'bonnet', col: 'fourrure', manteau: [50, 44, 72], tete: [146, 104, 96], tissu: [104, 78, 78], larg: 10, vers: -1 },
  { coiffe: 'tresses', col: 'rond', manteau: [104, 68, 66], tete: [96, 52, 42], tissu: [186, 78, 72], larg: 6.8, petit: true, vers: 1 }, { coiffe: 'pompon', col: 'echarpe', manteau: [46, 72, 82], tete: [142, 98, 70], tissu: [160, 76, 70], larg: 6.8, petit: true, vers: -1 },
  { coiffe: 'melon', col: 'droit', manteau: [48, 42, 60], tete: [52, 42, 60], tissu: [112, 48, 60], larg: 10.2, vers: -1 }, { coiffe: 'haut', col: 'cape', manteau: [62, 48, 54], tete: [54, 44, 56], tissu: [138, 74, 66], larg: 9.8, vers: 1 },
  { coiffe: 'capuche', col: 'rond', manteau: [42, 56, 66], tete: [42, 56, 66], tissu: [42, 56, 66], larg: 9.6, vers: -1 }, { coiffe: 'feutre', col: 'droit', manteau: [80, 48, 54], tete: [76, 58, 66], tissu: [48, 38, 54], larg: 9.8, vers: 1 },
  { coiffe: 'lutin', col: 'rond', manteau: [58, 54, 84], tete: [58, 54, 84], tissu: [58, 54, 84], larg: 6.8, petit: true, vers: 1 }, { coiffe: 'epis', col: 'echarpe', manteau: [88, 62, 52], tete: [66, 44, 42], tissu: [84, 96, 110], larg: 6.8, petit: true, vers: -1 },
];
/** celle du premier rang : deux macarons, un col clair, et elle ne tient pas en place */
const PETITE: Gens = { coiffe: 'couettes', col: 'rond', manteau: [92, 62, 84], tete: [82, 48, 50], tissu: [214, 150, 112], larg: 6.6, petit: true, vers: 1 };

const bruit = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
const seg = (u: number, v: number, a: readonly [number, number], b: readonly [number, number]) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(u - a[0] - x * t, v - a[1] - y * t); };

/** Une feuille où l'on pose des formes l'une sur l'autre. Chacune reçoit son liseré sur le dessus, et une ombre là où une autre la couvre. */
class Feuille {
  private f: Frame; private c = { a: 0, x: 0, y: 0 };
  constructor() { const p = (): Pixels => ({ w: W, h: H, data: new Uint8ClampedArray(W * H * 4) }); this.f = { surface: { albedo: p(), geo: p(), mat: p() }, ax: CX, ay: H - 1 }; }
  /** L'image, sans le vide autour : il y en a cent, elles vont toutes dans l'atlas. */
  rogne(): Frame {
    const { albedo, geo, mat } = this.f.surface, on = (x: number, y: number) => albedo.data[(y * W + x) * 4 + 3]! > 0; let x0 = W, x1 = 0, y0 = H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
    const w = x1 - x0 + 1, h = H - y0, coupe = (p: Pixels): Pixels => { const o: Pixels = { w, h, data: new Uint8ClampedArray(w * h * 4) }; for (let y = 0; y < h; y++) o.data.set(p.data.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + w) * 4), y * w * 4); return o; };
    return { surface: { albedo: coupe(albedo), geo: coupe(geo), mat: coupe(mat) }, ax: CX - x0, ay: H - 1 - y0 };
  }
  /** Tout ce que `f` pose est penché de `a` degrés autour de (x, y) */
  penche(a: number, x: number, y: number, f: () => void) { this.c = { a: a * Math.PI / 180, x, y }; f(); this.c = { a: 0, x: 0, y: 0 }; }
  /** `ton` : la clarté d'un pixel, 1 par défaut ; `o.haut` : la force du liseré ; `o.lueur` : ce qui éclaire tout seul */
  pose(dedans: (u: number, v: number) => boolean, c: RGB, ton: (u: number, v: number) => number = () => 1, o: { haut?: number; lueur?: number; nx?: number } = {}) {
    const { a, x, y } = this.c, co = Math.cos(a), si = Math.sin(a), { albedo, geo, mat } = this.f.surface, haut = o.haut ?? 1;
    const en = (i: number, j: number): readonly [number, number] => { const u = i - CX - x, v = j - y; return [u * co - v * si + x, u * si + v * co + y]; }, la = (i: number, j: number) => { const [u, v] = en(i, j); return dedans(u, v); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const q = ((H - 1 - j) * W + i) * 4;
      if (!la(i, j)) { if (j < H - 1 && la(i, j + 1) && albedo.data[q + 3]) for (let k = 0; k < 3; k++) albedo.data[q + k]! *= 0.62; continue; }
      const [u, v] = en(i, j), bord = !la(i, j + 1), sous = !bord && !la(i, j + 2), cote = !la(i - 1, j) ? -1 : !la(i + 1, j) ? 1 : 0, k = ton(u, v) * (bord ? 1 + 0.8 * haut : sous ? 1 + 0.18 * haut : cote ? 1.12 : 0.86);
      albedo.data.set([c[0] * k, c[1] * k, c[2] * k, 255], q); geo.data.set([128 + 127 * (o.nx ?? cote * 0.6), 128 + 127 * (bord ? 0.3 + 0.68 * haut : sous ? 0.34 * haut : cote ? 0.2 : 0.06), j, 255], q); mat.data.set([255 * (o.lueur ?? 0), 0, 0, 255], q);
    }
  }
  rond(x: number, y: number, rx: number, ry: number, c: RGB, ton?: (u: number, v: number) => number, o?: { haut?: number; lueur?: number }) { this.pose((u, v) => Math.hypot((u - x) / rx, (v - y) / ry) <= 1, c, ton, o); }
  trait(a: readonly [number, number], b: readonly [number, number], r: number, c: RGB, o?: { haut?: number; lueur?: number }) { this.pose((u, v) => seg(u, v, a, b) <= r, c, undefined, o); }
}

/** les plis d'un tissu : des raies douces qui tombent */
const plis = (n: number, k = 0.16) => (u: number, v: number) => 1 + k * Math.sin(u * 1.15 + n * 2.1 + Math.sin(v * 0.35 + n) * 0.8) - Math.max(0, 20 - v) * 0.012;

function epaules(d: Feuille, g: Gens, n: number, E: number, tour: number) {
  const L = g.larg, creux = g.petit ? 3.4 : 4.6, bord = (u: number) => E - 0.1 * Math.abs(u) - creux * (Math.abs(u) / L) ** 3.2, corps = (u: number, v: number) => Math.abs(u) <= L && v <= bord(u);
  d.pose(corps, g.manteau, plis(n));
  d.pose((u, v) => Math.abs(u) < 0.6 && v < E - 4, g.manteau, () => 0.6, { haut: 0 }); // la couture du dos
  const cou = (r: number, z: number) => d.pose((u, v) => Math.abs(u - tour * 0.4) <= r && v > E - 3 && v <= E + z, PEAU, () => 0.62, { haut: 0 });
  if (g.coiffe !== 'capuche' && g.coiffe !== 'lutin') cou(g.petit ? 1.6 : 2.1, 3);
  if (g.col === 'chale') { // un triangle, une frange, une maille
    d.pose((u, v) => corps(u, v) && v > E - 11 + Math.abs(u) * 0.62, g.tissu, (u, v) => ((Math.round(u + v) + Math.round(v - u)) % 4 ? 1 : 0.76));
    d.pose((u, v) => { const l = E - 11 + Math.abs(u) * 0.62; return Math.abs(u) < L - 1 && v <= l && v > l - 2 && !(Math.round(u) & 1); }, g.tissu, () => 0.8, { haut: 0 });
  } else if (g.col === 'droit') d.pose((u, v) => Math.abs(u - tour * 0.4) <= 3.7 - (v - E) * 0.1 && v > E - 2.6 && v <= E + 2.4 + Math.abs(u) * 0.24, g.manteau, () => 1.25);
  else if (g.col === 'fourrure') d.pose((u, v) => Math.hypot(u / 7.4, (v - E + 0.6) / 2.9) <= 1 + 0.16 * bruit(Math.round(u) * 3 + n), g.tissu, (u, v) => 0.82 + 0.36 * bruit(Math.round(u) * 7 + Math.round(v) * 13));
  else if (g.col === 'echarpe') { d.pose((u, v) => Math.hypot(u / 4.2, (v - E - 0.6) / 1.9) <= 1, g.tissu, u => (Math.round(u) % 3 ? 1.05 : 0.8)); d.pose((u, v) => Math.abs(u - 1.8 - (E - v) * 0.12) < 1.6 && v < E && v > E - 9, g.tissu, (_, v) => (Math.round(v) % 3 ? 1 : 0.72), { haut: 0.3 }); }
  else if (g.col === 'cape') { d.pose((u, v) => corps(u, v) && v > E - 7 - 0.05 * u * u, g.manteau, (u, v) => 1.22 * plis(n + 4)(u, v)); d.pose((u, v) => Math.abs(u) <= 3.2 && v > E - 1.4 && v <= E + 1.4, g.tissu); }
  else d.pose((u, v) => Math.abs(u) <= 3.4 && v > E - 1.8 && v <= E + 0.4 - Math.abs(u) * 0.14, g.coiffe === 'couettes' ? g.tissu : g.manteau, () => 1.15, { haut: 0.6 });
}
/** (0, z) : le milieu du crâne. `t` : -1 tournée à gauche, 1 à droite, 0 de dos. */
function tete(d: Feuille, g: Gens, n: number, z: number, t: number) {
  const r = g.petit ? 4 : 4.5, c = g.coiffe, x = t * 0.7, nu = c === 'chignon' || c === 'chignon_bas' || c === 'tresses' || c === 'epis' || c === 'couettes';
  const meche = (u: number, v: number) => 1 + 0.13 * Math.sin((u - x) * 2.3 + (v - z) * 0.35 + n), profil = () => { if (!t) return; d.rond(x + t * (r - 1.1), z - 1, 1.7, 2.6, PEAU, () => 0.95, { haut: 0.25 }); d.pose((u, v) => Math.hypot((u - x - t * (r + 0.5)) / 1.1, (v - z + 0.9) / 0.9) <= 1, PEAU, () => 1.15, { haut: 0.4 }); };
  if (c === 'capuche' || c === 'lutin') {
    if (t) d.pose((u, v) => Math.hypot((u - x - t * (r + 0.6)) / 1.2, (v - z + 0.6) / 1) <= 1, PEAU, () => 1, { haut: 0.3 });
    d.pose((u, v) => { const w = v - z; return w <= r + 1.9 && Math.abs(u - x * 0.7) <= (w > 0 ? (r + 1.4) * Math.sqrt(Math.max(0, 1 - (w / (r + 1.9)) ** 2)) : r + 1.4 + w * w * 0.05) && w > -6; }, g.tete, (u, v) => 1 + 0.16 * Math.cos((u - x) * 0.9) - (Math.abs(u - x) < 0.6 ? 0.3 : 0) - Math.max(0, z - 2 - v) * 0.05);
    if (c === 'lutin') { d.trait([x, z + r + 0.6], [x - 1.4 - t, z + r + 3.2], 1.2, g.tete); d.trait([x - 1.4 - t, z + r + 3.2], [x - 3.6 - t, z + r + 3], 0.8, g.tete); }
    return;
  }
  profil();
  if (!t && c !== 'chignon_bas' && c !== 'chignon') for (const s of [-1, 1]) d.rond(x + s * (r - 0.1), z - 0.8, 1, 1.5, PEAU, () => 0.86, { haut: 0.3 }); // les oreilles
  d.rond(x, z, r, r + 0.5, nu ? g.tete : [62, 44, 50], meche);
  if (!nu || c === 'chignon' || c === 'epis') d.pose((u, v) => Math.hypot((u - x) / (r - 0.4), (v - z) / (r + 0.3)) <= 1 && v < z - 2.4 - 0.4 * Math.cos((u - x) * 2), PEAU, () => 0.6, { haut: 0 }); // la nuque
  if (c === 'chignon') { const X = x - t * 1.4, y = z + r + 2.2; d.pose((u, v) => Math.abs(u - X) <= 2.2 && Math.abs(v - y + 2.4) <= 0.5, g.tissu, undefined, { haut: 0.3 }); d.rond(X, y, 2.7, 2.2, g.tete, (u, v) => 1 + 0.18 * Math.sin(Math.hypot(u - X - 0.6, v - y) * 2.6)); }
  if (c === 'chignon_bas') { const X = x - t * 2, y = z - 2.4; d.rond(X, y, 3.7, 3, g.tete, (u, v) => ((Math.round(u - X + v) + Math.round(v - u + X)) % 4 ? 1.04 : 0.72), { haut: 0.7 }); }
  if (c === 'tresses' || c === 'couettes') d.pose((u, v) => Math.abs(u - x + t * 1.4) < 0.6 && Math.hypot((u - x) / r, (v - z) / (r + 0.5)) <= 1, g.tete, () => 1.6, { haut: 0 }); // la raie
  if (c === 'tresses') for (const s of [-1, 1]) { const X = x + s * (r - 0.2) - t * 0.8; d.pose((u, v) => Math.abs(u - X - s * (z - v) * 0.12) <= 1.1 + 0.35 * Math.cos(v * 2.1) && v < z - 1.6 && v > z - 9.4, g.tete, (u, v) => (Math.round(v + s * (u - X)) % 3 ? 1.1 : 0.7), { haut: 0.4 }); d.rond(X + s * 0.8, z - 7.6, 1.4, 1, g.tissu, undefined, { haut: 0.6 }); }
  if (c === 'couettes') { for (const s of [-1, 1]) { const X = x + s * 4 - t * 0.9; d.rond(X, z + 3.6, 2.3, 2.3, g.tete, (u, v) => 1 + 0.2 * Math.sin(Math.hypot(u - X, v - z - 3.6) * 3)); } }
  if (c === 'epis') d.pose((u, v) => { const a = Math.atan2(v - z, u - x), R = r + 0.5 + 1.5 * Math.max(0, Math.sin(a * 6 + 0.6)) * Math.max(0, Math.sin(a) + 0.2); return Math.hypot(u - x, v - z) <= R && v > z - 0.6; }, g.tete, meche);
  if (c === 'fichu') { d.pose((u, v) => { const w = v - z; return w > -1 ? Math.hypot((u - x) / (r + 0.8), w / (r + 1.1)) <= 1 : w > -8.6 && Math.abs(u - x * 0.6) <= (w + 8.6) * 0.72; }, g.tete, (u, v) => ((Math.round(u) + 2 * Math.round(v)) % 5 ? 1 : 1.5)); d.rond(x * 0.8, z - 4, 1.5, 1, g.tete, () => 1.1, { haut: 0.15 }); }
  if (c === 'bonnet') { d.rond(x, z + 1.8, r + 1.5, r + 0.7, g.tete, u => 1 + 0.2 * Math.sin((u - x) * 1.9)); d.pose((u, v) => Math.abs(u - x) <= r + 1.8 && Math.abs(v - z + 1.4 - 0.05 * (u - x) ** 2 * -1) < 1.2, g.tete, u => (Math.round(u) & 1 ? 1.25 : 0.8), { haut: 0.4 }); d.trait([x - 3, z - 0.4], [x + 3, z - 0.4], 0.5, g.tissu, { haut: 0.4 }); }
  if (c === 'pompon') { d.pose((u, v) => Math.hypot((u - x) / (r + 0.8), (v - z) / (r + 1.2)) <= 1 && v > z - 0.8, g.tete, (u, v) => (Math.round(v - Math.abs(u - x)) % 3 ? 1 : 0.76)); d.pose((u, v) => Math.abs(u - x) <= r + 0.9 && Math.abs(v - z + 0.6) <= 1, g.tissu, u => (Math.round(u) & 1 ? 1.1 : 0.76), { haut: 0.4 }); d.rond(x - t * 0.6, z + r + 2.2, 1.9, 1.8, g.tissu, (u, v) => 0.9 + 0.4 * bruit(Math.round(u) * 5 + Math.round(v) * 11)); }
  if (c === 'melon') { d.pose((u, v) => Math.hypot((u - x) / (r + 0.3), (v - z - 1.6) / 4.7) <= 1 && v > z + 1.4, g.tete); d.pose((u, v) => Math.abs(u - x) <= r + 0.3 && v > z + 1 && v < z + 3.1, g.tissu, () => 0.9, { haut: 0 }); d.pose((u, v) => Math.hypot((u - x) / 7.1, (v - z - 1 - 0.02 * (u - x) ** 2) / 0.95) <= 1, g.tete, () => 1.2); }
  if (c === 'haut') { d.pose((u, v) => v > z + 1.4 && v <= z + 10 && Math.abs(u - x) <= 3.9 + (v - z) * 0.07, g.tete, u => 1 + 0.18 * Math.cos((u - x - 1.4) * 0.9)); d.pose((u, v) => Math.abs(u - x) <= 4.1 && v > z + 1.4 && v < z + 3.6, g.tissu, undefined, { haut: 0 }); d.pose((u, v) => Math.hypot((u - x) / 7.2, (v - z - 1 - 0.022 * (u - x) ** 2) / 0.95) <= 1, g.tete, () => 1.2); }
  if (c === 'feutre') { d.pose((u, v) => v > z + 1 && v <= z + 6.2 - (Math.abs(u - x) < 1.3 ? 1 : 0) - 0.05 * (u - x) ** 2 && Math.abs(u - x) <= 4.2 - (v - z) * 0.08, g.tete, u => (Math.abs(u - x) < 0.6 ? 0.8 : 1)); d.pose((u, v) => Math.abs(u - x) <= 4.2 && v > z + 1 && v < z + 2.8, g.tissu, undefined, { haut: 0 }); d.pose((u, v) => Math.hypot((u - x) / 9.4, (v - z - 0.8 + 0.018 * (u - x) ** 2) / 1.05) <= 1, g.tete, () => 1.15); d.trait([x + 3.4, z + 2.4], [x + 6, z + 7.4], 0.7, g.tissu, { haut: 0.8 }); }
}
/** Le dossier, par-dessus tout le monde : celui du décor, à un cheveu près. */
function dossier(d: Feuille) {
  const haut = (u: number) => DOSSIER - (Math.abs(u) > 8 ? 2 : Math.abs(u) > 6 ? 1 : 0), la = (u: number, v: number) => Math.abs(u) <= 10 && v <= haut(u) && !(v < 3 && Math.abs(u) < 8);
  d.pose(la, CHENE, u => 0.86 - Math.abs(u) * 0.012, { haut: 0.8 }); d.pose((u, v) => Math.abs(u) <= 8 && v >= 3 && v <= haut(u) - 2, VELOURS, (u, v) => 0.9 + 0.2 * Math.sin(u * 0.26 + 1.5) - (v < 6 ? 0.14 : 0), { haut: 0 });
  d.pose((u, v) => Math.abs(u) <= 8 && (Math.round(u) + 8) % 4 === 0 && (v === 4 || v === 15), OS, () => 1, { haut: 0 });
}
type Main = 'ouverte' | 'poing' | 'lampe';
/** un bras : du coude au poignet, la manche, puis la main */
function bras(d: Feuille, g: Gens, o: readonly [number, number], c: readonly [number, number], m: readonly [number, number], main: Main) {
  const r = g.petit ? 1.3 : 1.8, s = Math.sign(m[0]) || 1; d.trait(o, c, r + 0.3, g.manteau); d.trait(c, m, r, g.manteau); d.trait([m[0] - 0.3, m[1] - 0.6], m, r + 0.2, g.manteau, { haut: 0.6 });
  if (main === 'poing') { d.rond(m[0], m[1] + 2.2, r + 0.6, r + 0.5, PEAU, u => (Math.round(u) & 1 ? 1 : 0.8)); return; }
  if (main === 'ouverte') { d.rond(m[0], m[1] + 1.8, r + 0.1, r + 0.5, PEAU); for (const k of [-1, 0, 1]) d.trait([m[0] + k * 1.1, m[1] + 2.4], [m[0] + k * 1.7, m[1] + (k ? 4.4 : 5.2)], 0.45, PEAU, { haut: 0.6 }); d.trait([m[0] - s, m[1] + 1.6], [m[0] - s * 2.8, m[1] + 2.8], 0.5, PEAU, { haut: 0.6 }); return; }
  // une petite lampe à anse, la flamme au milieu : la seule chose claire de la salle
  d.rond(m[0], m[1] + 1.2, r + 0.1, r, PEAU); const x = m[0], y = m[1] + 2.6; d.pose((u, v) => Math.abs(u - x) <= 2.4 && v >= y && v <= y + 1, LAITON, () => 0.7); d.pose((u, v) => Math.abs(u - x) <= 1.6 && v > y + 1 && v <= y + 5, [255, 206, 128], (u, v) => 1 - 0.14 * Math.abs(u - x) - 0.06 * Math.abs(v - y - 2.6), { haut: 0, lueur: 0.9 });
  d.pose((u, v) => Math.abs(u - x) <= 0.5 && v > y + 1.6 && v <= y + 3.6, [255, 246, 214], undefined, { haut: 0, lueur: 1 }); d.pose((u, v) => Math.abs(u - x) <= 2.4 - (v - y - 5) * 0.8 && v > y + 5 && v <= y + 7, LAITON, () => 0.8);
}
function personne(g: Gens, n: number, pose: PosePublic | 'signe' | 'signe_bas'): Frame {
  const d = new Feuille(), portes = n >= 6 && n < 12, leve = pose === 'debout' ? (g.petit ? 8 : 10) : 0, E = (g.petit ? 16.6 : 22) + leve + (pose === 'penche' ? -1 : 0), t = pose === 'gauche' ? -1 : pose === 'droite' ? 1 : 0, z = E + (g.petit ? 5.6 : 6.6), L = g.larg, k = g.petit ? 0.78 : 1;
  const c = portes ? 1 : -1, crie = pose === 'leve', signe = pose === 'signe' || pose === 'signe_bas';
  // ce qui passe devant la personne est, pour nous, derrière elle : les mains qui applaudissent, la lampe qu'on tend vers la scène
  if (crie) bras(d, g, [c * (L - 2.4), E - 4], [c * (L + 0.4), E + 4 * k], [c * (L + (portes ? 0.6 : 1.4)), E + 13 * k], portes ? 'poing' : 'lampe');
  if (signe) bras(d, g, [L - 2, E - 3], pose === 'signe' ? [L + 1.4, E + 4] : [L + 4, E + 1.6], pose === 'signe' ? [L + 2, E + 13] : [L + 4.4, E + 6.4], 'ouverte');
  if (pose === 'mains_2') for (const s of [-1, 1]) bras(d, g, [s * (L - 2.6), E - 5], [s * (L + 1), E - 1], [s * (L - 0.6), E + 5.4 * k], 'ouverte');
  if (pose === 'mains') { const q = g.vers; bras(d, g, [q * (L - 2.6), E - 5], [q * (L + 1.4), E - 1], [q * (L - 1.4), E + 5.4 * k], 'ouverte'); d.trait([-q * (L - 2.6), E - 5], [-q * (L + 0.8), E - 0.6], g.petit ? 1.5 : 2.1, g.manteau); d.trait([q * (L - 4), E + 5.4 * k], [q * (L - 2.6), E + 7.6 * k], 1.3, PEAU); }
  epaules(d, g, n, E, t);
  if (pose === 'penche') d.penche(g.vers * 15, 0, E, () => tete(d, g, n, z - 0.4, 0)); else if (crie || signe) d.penche(-c * (signe ? -7 : 5), 0, E, () => tete(d, g, n, z + 0.4, 0)); else tete(d, g, n, z, t);
  dossier(d); return d.rogne();
}
/** Elle est à genoux sur son siège, à l'envers, les mains sur le dossier : la seule de toute la salle qui nous regarde. */
function retournee(): Frame {
  const d = new Feuille(), g = PETITE, E = 19, z = 25.4, r = 4.2; d.pose((u, v) => Math.abs(u) <= g.larg && v <= E - 0.1 * Math.abs(u) - 3 * (Math.abs(u) / g.larg) ** 3, g.manteau, plis(3)); d.pose((u, v) => Math.hypot(u / 3.8, (v - E + 0.4) / 1.6) <= 1, g.tissu, u => (Math.round(u) % 2 ? 1 : 0.8), { haut: 0.6 });
  for (const s of [-1, 1]) d.rond(s * 4, z + 3.6, 2.3, 2.3, g.tete, (u, v) => 1 + 0.2 * Math.sin(Math.hypot(u - s * 4, v - z - 3.6) * 3));
  d.rond(0, z, r, r + 0.4, g.tete); d.pose((u, v) => Math.hypot(u / (r - 0.5), (v - z + 0.8) / (r - 0.3)) <= 1 && v < z + 1.8 - 0.3 * Math.abs(u), [70, 44, 58], () => 1, { haut: 0 });
  for (const s of [-1, 1]) { d.pose((u, v) => Math.round(u) === s * 2 && (v === Math.round(z - 0.4) || v === Math.round(z - 1.4)), [255, 224, 164], undefined, { haut: 0, lueur: 0.85 }); }
  dossier(d); for (const s of [-1, 1]) { d.rond(s * 5, 18, 2, 1.5, PEAU, u => (Math.round(u) & 1 ? 1.05 : 0.8)); } return d.rogne();
}
/** L'assise vide : à plat, on n'en voit que le velours derrière le dossier ; elle passe debout, et montre son bois et son numéro ; relevée, il n'en dépasse qu'un bord. */
function strapontin(n: number): Frame {
  const d = new Feuille(), a = [0, 34, 68, 90][n]! * Math.PI / 180, bout = 8 + 11.4 * (Math.sin(a) + Math.cos(a)), dessous = n >= 2;
  d.pose((u, v) => Math.abs(u) <= 8 - (v > bout - 1 ? 1 : 0) && v > 10 && v <= bout, dessous ? CHENE : VELOURS, u => (dessous ? 1.05 : 1.2 - 0.02 * Math.abs(u)), { haut: dessous ? 1 : 0.8 });
  if (n === 0) for (const s of [-1, 1]) d.pose((u, v) => Math.round(u) === s * 7 && v > 18 && v <= bout, OS, undefined, { haut: 0 });
  if (n === 2) d.rond(0, bout - 2.4, 1.3, 1, LAITON, undefined, { haut: 0.5 }); dossier(d); return d.rogne();
}

const POSES: readonly PosePublic[] = ['droit', 'penche', 'gauche', 'droite', 'leve', 'mains', 'mains_2', 'debout'];
let garde: Promise<Record<string, Frame[]>> | undefined;
/** Toutes les images, peintes une seule fois. `mains` (jointes) et `mains_2` (ouvertes) en alternance font un applaudissement. */
export const chargerPublic = (): Promise<Record<string, Frame[]>> => (garde ??= Promise.resolve().then(() => ({
  ...Object.fromEntries(POSES.map(p => [p, GENS.map((g, n) => personne(g, n, p))])), siege: [0, 1, 2, 3].map(strapontin),
  petite_droit: [personne(PETITE, 12, 'droit')], petite_retournee: [retournee()], petite_signe_1: [personne(PETITE, 12, 'signe_bas')], petite_signe_2: [personne(PETITE, 12, 'signe')],
})));
