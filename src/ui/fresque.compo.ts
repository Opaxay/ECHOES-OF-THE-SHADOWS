/**
 * LA FRESQUE DE L'ACCUEIL : la peinture posée sur la brique, au pixel. Partagé par le jeu (fresque.ts) et par l'outil qui peint (tools/fresque/).
 * Une image peinte ne dit que des pigments. C'est le mur qui décide du reste : ce qui s'est écaillé, ce que le joint a bu, et dans quel ordre les briques la rendent.
 */
import type { Surface } from '../core/types';
import type { Cadrage, Filets } from './fresque.suite';

/** le pan de mur peint : coin haut gauche dans le monde, et sa taille ; son bas s'arrête au-dessus de la plinthe */
export const PAN = { x: 272, y: 97, w: 244, h: 158 } as const;
/** Pigments, du plus sombre au plus clair : suie, rouge, ocre, craie, bleu de nuit, vert-de-gris, or. 0 : rien de peint. */
const TONS = '140c20 2b1a36 49294a 6e4458 | 541828 94282c cc4a30 ee8350 | 74402c b46e30 e2a548 fbd98a | 9c8478 ccb498 efe0c2 fffaea | 14185a 2540a0 4478d8 8cb8f4 | 124c50 2c8c78 78c8a0 | c87a2c ffc850 fff2b4';
export const PIGMENTS = TONS.replaceAll('|', '').trim().split(/\s+/).map(s => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)] as const);
export const SUIE = [1, 2, 3, 4], ROUGE = [5, 6, 7, 8], OCRE = [9, 10, 11, 12], CRAIE = [13, 14, 15, 16], NUIT = [17, 18, 19, 20], VERT = [21, 22, 23], OR = [24, 25, 26];
/** bits du relief : trait creusé, lèvre du trait qui prend la lumière, endroit où la peinture a tenu */
export const CREUSE = 1, LEVRE = 2, TENU = 4;

/** Ce que le mur sait : ton de la pierre (0..7), écaille (0..255 : plus c'est haut, plus tôt la peinture est partie), rang (0..255 : quand la brique la rend), pente. */
export interface Mur { ton: Uint8Array; ecaille: Uint8Array; rang: Uint8Array; nx: Int8Array; nz: Int8Array }
/** Une image peinte, ou un morceau qui bouge : pigment, relief, et l'instant où l'or y brille. */
export interface Calque { x: number; y: number; w: number; h: number; c: Uint8Array; r: Uint8Array; g: Uint8Array }

const NIV = [.50, .66, .80, .90, .97, 1.03, 1.10, 1.18];
/** pigment x ton de la pierre : la brique se voit au travers */
const TABLE = (() => { const t = new Uint8Array((PIGMENTS.length + 1) * 8 * 3); PIGMENTS.forEach((p, i) => { NIV.forEach((k, n) => { for (let j = 0; j < 3; j++) t[((i + 1) * 8 + n) * 3 + j] = Math.min(255, p[j]! * (i >= 23 ? .5 + .5 * k : k)); }); }); return t; })();

/** Devant la lanterne la pierre est noircie de fumée : la couleur y a foncé, et la flamme ne la brûle pas. */
const FUMEE = Float32Array.from({ length: PAN.w * PAN.h }, (_, i) => 1 - .34 * Math.exp(-(((i % PAN.w - 116) / 66) ** 2 + ((Math.floor(i / PAN.w) - 138) / 52) ** 2)));

/** seuils d'écaille : ce qui s'en va, et ce qui s'en va quand même là où elle a tenu */
export const PERTE = { ailleurs: 206, tenu: 246, usure: 16 };

/** Pose un pixel peint sur la pierre. `or` 0..1 : combien l'or brille ici ; `frais` 0..1 : il vient de sortir de la brique ; `k` : clarté (1 : normale). Rend faux s'il ne reste rien. */
export function pose(s: Surface, o: number, m: Mur, i: number, z: number, c: number, r: number, or: number, frais: number, k: number): boolean {
  const q = o * 4, a = s.albedo.data, seuil = r & TENU ? PERTE.tenu : PERTE.ailleurs, e = m.ecaille[i]!;
  if (!c || e > seuil) { a[q + 3] = 0; return false; }
  const g = s.geo.data, mm = s.mat.data; let ton = m.ton[i]!, nx = m.nx[i]!, nz = m.nz[i]!;
  // au bord d'un éclat la couche est mince, et sa tranche accroche la lumière
  const bord = e > seuil - PERTE.usure; if (bord) ton = Math.max(0, ton - 2); if (r & CREUSE) { ton = Math.max(0, ton - 3); nz = 40; } else if (r & LEVRE) { ton = Math.min(7, ton + 2); nz = -70; }
  const t = (c * 8 + ton) * 3, u = frais * .55, l = k * (FUMEE[i]! + or * .5); for (let j = 0; j < 3; j++) { let v = TABLE[t + j]! * l; if (u) v += ((j === 0 ? 255 : j === 1 ? 176 : 84) - v) * u; a[q + j] = v; }
  a[q + 3] = 255; g[q] = 128 + nx; g[q + 1] = 128 + nz; g[q + 2] = z; g[q + 3] = 255;
  mm[q] = Math.min(255, (or * (bord ? .5 : 1) + frais * .5) * 255); mm[q + 1] = c >= 24 ? 90 : 0; mm[q + 2] = 255; mm[q + 3] = 255; return true;
}

/** Les niches de Chapitres, une par chapitre ouvert : larges jusqu'à trois, étroites pour quatre, petites sur deux rangs ensuite. `marge` : ce que la couleur déborde autour. */
export const NICHES = { large: { n: 3, w: 62, h: 100, marge: 5, ecart: 7 }, etroite: { n: 4, w: 46, h: 100, marge: 4, ecart: 5 }, petite: { n: 7, w: 50, h: 50, marge: 4, ecart: 5 } } as const;
export type Format = keyof typeof NICHES;
/** Où se pose chacune des `n` premières niches (coin haut gauche de sa toile, dans le pan) : un peu à droite de la lanterne, pour que la première ne passe pas sous le titre. */
export function rangees(n: number): { nom: string; x: number; y: number }[] {
  const format: Format = n <= NICHES.large.n ? 'large' : n <= NICHES.etroite.n ? 'etroite' : 'petite', { w, h, marge: g, ecart } = NICHES[format], pas = w + ecart, bas = Math.ceil(n / 2), rangs = format === 'petite' ? [n - bas, bas] : [n];
  const out: { nom: string; x: number; y: number }[] = []; rangs.forEach((k, r) => { for (let i = 0; i < k; i++) out.push({ nom: `${format}${out.length}`, x: Math.round(123 - (k * pas - ecart) / 2 + i * pas) - g, y: 153 - h - (rangs.length - 1 - r) * (h + 2) - g }); }); return out;
}

/** ce qui bouge : sa suite de poses (fresque.suite.ts), et combien il en passe par seconde, toujours un diviseur de 60 ; `geste` : au départ seulement ; `cede` : le geste du départ prend sa place */
export interface Morceau { nom: string; ips: number; suite: number; /** décalée de là où la suite a été peinte, px */ de?: [number, number]; geste?: boolean; cede?: boolean }
/** Ce que l'outil a cuit : toutes les suites, et comment elles se posent sur le mur. */
export interface Carton {
  suites: Cadrage[]; filets: Filets;
  scenes: Record<string, { fond: number; /** la boucle, s ; ses instants où le geste du départ peut la prendre, et où il commence alors */ raccords?: { tour: number; a: [number, number][]; /** en combien de temps elle y va, au plus, s */ en?: number }; /** ce que ce geste fait entendre : instant, s, et force */ chocs?: [number, number][]; parties: Morceau[] }>;
  niches: Record<string, { fond: number; vie: Morceau[] }>; /** ce qui est posé au-dessus d'une, de deux, de trois niches... */ dessus: Morceau[][];
  /** l'homme à la cloche qui traverse, une foulée */ passant: number;
}
/** Il traverse le mur : une foulée de `pas` px en `tour` s. Chaque pose porte sa part de pixel, l'image le porte au pixel entier : il avance sans à-coup et ses pieds ne glissent pas. (x, y) : ses pieds dans sa toile. */
export const PASSANT = { pas: 46, tour: 3, ips: 60, sol: 153, x: 60, y: 112, bord: 46 } as const;
/** où il en est à la pose `k` : pixels entiers, et le reste */
export const chemin = (k: number): [number, number] => { const d = PASSANT.pas * k / (PASSANT.tour * PASSANT.ips), n = Math.floor(d + 1e-6); return [n, Math.max(0, d - n)]; };
