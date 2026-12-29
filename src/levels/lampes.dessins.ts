/** Petites images de la chambre des lampes : pièces peintes avec le décor (bandes), éteignoir, ce que la flaque veut bien rendre. */
import type { DrawSprite, Frame, Pixels, RGB, Surface } from '../core/types';
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import { LAMPES_SPRITES } from './lampes.room';

export type Piece = keyof typeof LAMPES_SPRITES;
export type Pieces = Record<Piece, Frame[]>;
async function pixels(url: string): Promise<OffscreenCanvasRenderingContext2D> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Image introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
}
async function bande(id: Piece): Promise<Frame[]> {
  const q = LAMPES_SPRITES[id], [albedo, geo, mat] = await Promise.all([pixels(q.file + '.albedo.png'), pixels(q.file + '.geo.png'), pixels(q.file + '.mat.png')]);
  const coupe = (c: OffscreenCanvasRenderingContext2D, i: number): Pixels => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: coupe(albedo, i), geo: coupe(geo, i), mat: coupe(mat, i) }, ax: q.ax, ay: q.ay }));
}
let pieces: Promise<Pieces> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Pieces> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all((Object.keys(LAMPES_SPRITES) as Piece[]).map(async n => [n, await bande(n)] as const)).then(l => Object.fromEntries(l) as Pieces));
}

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });

/** De l'étain, à quatre tons : `u` -1 à gauche .. 1 à droite. Le bord bas est usé, un filet le souligne. Gris et pointu : rien ici ne doit passer pour la petite cloche de bronze qu'il a sur lui. */
const ETAIN: readonly RGB[] = [[50, 48, 64], [84, 82, 102], [124, 124, 144], [178, 180, 196]];
const etain = (u: number, z: number): RGB => z === 0 ? (u > .7 ? ETAIN[2]! : ETAIN[3]!) : z === 1 ? ETAIN[u < -.2 ? 1 : 0]! : ETAIN[u < -.62 ? 2 : u < -.2 ? 3 : u < .36 ? 2 : u < .74 ? 1 : 0]!;
/** L'éteignoir de la nôtre : un petit cône d'étain, son bouton, et l'anse de côté par où on le prend. Le même que mille autres, posé moins droit. */
export const ETEIGNOIR: Frame = (() => {
  const w = 10, h = 10, s = vide(w, h), R = [4, 3.6, 3.2, 2.8, 2.4, 1.9, 1.4, 1, .5, .4], met = (x: number, z: number, c: RGB, nx: number) => { const i = ((h - 1 - z) * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 24, 170, z, 255], i); s.mat.data.set([0, 150, 0, 255], i); };
  for (const [x, z, k] of [[6, 7, 3], [7, 7, 3], [8, 6, 2], [9, 5, 1], [9, 4, 1], [8, 3, 0]] as const) met(x, z, ETAIN[k]!, 3); // l'anse
  for (let z = 0; z < h; z++) for (let x = 0; x < 9; x++) { const u = x - 4; if (Math.abs(u) <= R[z]!) met(x, z, z > 7 ? ETAIN[3]! : etain(u / R[z]!, z), u); }
  return { surface: s, ax: 4, ay: h - 1 };
})();

/** Le dos d'une main droite, du bout des doigts au poignet : ouverte, puis refermée. n ongle, h clair, m chair, s ombre, d pli. */
const MAINS = [
  ['......nm.....', '...n..hm..n..', '...hm.hm..hs.', '...hm.md.hm..', '....hmhm.hs.n', '....mdhm.md.m', 'n...hmmm.msms', 'hm..hmmmmm.ms', '.hm.hmmmmmms.', '.mdhmmsmsmms.', '..mmhmdmdms..', '...mhmdmdss..', '....hmmmss...', '....hmmss....'],
  ['.....hmhm....', '...hmhmhsms..', '...hmmdmdmsm.', 'h..mdmmmmmds.', 'hm.hmmmmmmms.', '.mdhmmsmsmms.', '..mmhmdmdms..', '...mhmdmdss..', '....hmmmss...', '....hmmss....'],
] as const;
const PEAU: Record<string, RGB> = { n: [196, 180, 172], h: [170, 160, 160], m: [138, 130, 138], s: [98, 91, 110], d: [68, 62, 86] };
/** Un bras vu de dos, tendu vers le fond. `genre` : 0 main ouverte, 1 refermée, 2 refermée sur un éteignoir. `etoffe`, `avant` : longueur de manche, puis d'avant-bras, px. Ancre : le bas de la manche. */
function bras(genre: number, etoffe = 9, avant = 19): Frame {
  const w = 20, L = etoffe + avant, h = L + 14, s = vide(w, h), main = MAINS[genre ? 1 : 0]!;
  const met = (x: number, z: number, c: RGB, nx: number, haut: number, mouille = 0) => { if (x < 0 || x >= w || z < 0 || z >= h) return; const i = ((h - 1 - z) * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + nx * 70, haut, z, 255], i); s.mat.data.set([0, mouille, 0, 255], i); };
  for (let z = 0; z < L; z++) for (let x = 0; x < w; x++) {
    const axe = 7 + Math.sin(z * .09) * 1.3, u = x - axe, bord = etoffe + [0, 2, 1, 4, 2, 0, 3, 1][x & 7]!, manche = z < bord, r = manche ? 4 + (etoffe - z) * .07 : 2.9 - Math.max(0, z - etoffe) * .03; if (Math.abs(u) > r) continue; const k = u / r;
    // la manche : des plis qui tombent, un bord en loques ; l'avant-bras : des bandes, chacune passe sur la précédente
    if (manche) { const pli = Math.sin(x * 1.5 + z * .32); met(x, z, z >= bord - 1 ? [104, 88, 118] : k > .55 ? [40, 32, 58] : pli > .45 ? [92, 78, 112] : pli < -.5 ? [48, 39, 66] : [70, 58, 88], k, 176); }
    else { const tour = (z + Math.round(u * .7) + 50) % 5; met(x, z, tour === 0 ? [62, 58, 80] : k > .5 ? [104, 98, 112] : tour === 4 || k < -.55 ? [184, 176, 168] : [146, 139, 144], k, 176); }
  }
  if (genre === 2) {
    // la tige part du poing, fait la crosse, et le cône pend au bout
    for (const [x, z] of [[9, 36], [9, 37], [10, 38], [10, 39], [11, 40], [12, 41], [13, 41], [14, 41], [15, 40]] as const) met(x, z, ETAIN[z > 39 ? 3 : 2]!, 0, 190, 120);
    for (let z = 0; z < 9; z++) for (let x = -4; x <= 4; x++) if (Math.abs(x) <= 4.4 - z * .46) met(15 + x, 31 + z, etain(x / (4.4 - z * .46), z), x / 5, 190, 150);
  }
  main.forEach((l, y) => { for (let x = 0; x < l.length; x++) { const c = PEAU[l[x]!]; if (c) met(1 + x, L - 2 + main.length - y, c, (x - 6.5) / 8, 190); } });
  // ce qui les attire est devant eux : la lueur ourle le haut des doigts et de la manche
  const a = s.albedo.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (a[i + 3] && (!y || !a[i - w * 4 + 3])) s.geo.data[i + 1] = 62; }
  return { surface: s, ax: 7, ay: h - 1 };
}
/** Passés entre les barreaux. Ils ne l'ont pas tous vide : certains ont pris de quoi couvrir une flamme. [main ouverte, main qui se referme sur rien, main à l'éteignoir] */
export const BRAS: readonly Frame[] = [0, 1, 2].map(g => bras(g));
/** Lui, tout au bout de la ville : trois traits d'encre. [ailes hautes, à plat, basses, posé] */
export const LOINTAIN: readonly Frame[] = [['#...#', '.#.#.', '..##.'], ['.....', '#####', '..##.'], ['.....', '.###.', '#.#.#'], ['..#..', '..##.', '.##..']].map(l => {
  const s = vide(5, 3); l.forEach((r, y) => { for (let x = 0; x < 5; x++) if (r[x] === '#') { const i = (y * 5 + x) * 4; s.albedo.data.set([26, 14, 34, 255], i); s.geo.data.set([128, 128, 0, 255], i); s.mat.data.set([0, 0, 0, 255], i); } }); return { surface: s, ax: 2, ay: 2 };
});
/** Le bras qui rend, dehors : si long qu'on n'en voit pas le bout. [ouverte, refermée]. Ancre : sous les doigts, là où pend ce qu'il tient. */
export const RENDRE: readonly Frame[] = [0, 1].map(g => { const f = bras(g, 74, 26); return { ...f, ax: 7, ay: 5 }; });

/**
 * Dans la flaque : la cloche, rien d'autre. Couchée au sol, la tête en bas ; `n` images où l'eau la fait à peine trembler : une onde longue, d'un pixel, sans quoi on ne la reconnaît plus.
 * Ancre : le bord de la cloche, là où l'image du front commence.
 */
export const reflets: Frame[] = Array.from({ length: 8 }, (_, n) => {
  const f = voxelFrame(MODELS.cloche_petite, 0, 0), a = f.surface.albedo, m = f.surface.mat, w = a.w + 4, s = vide(w, a.h);
  for (let y = 0; y < a.h; y++) {
    const d = Math.round(Math.sin(y * .42 + n * Math.PI / 4) * (.3 + y / a.h * .6));
    for (let x = 0; x < a.w; x++) {
      const de = ((a.h - 1 - y) * a.w + x) * 4; if (!a.data[de + 3]) continue; const i = (y * w + x + 2 + d) * 4, c = [0, 1, 2].map(k => a.data[de + k]! * .94 + [0, 5, 20][k]!) as RGB;
      s.albedo.data.set([...c, 255], i); s.geo.data.set([128, 255, 0, 255], i); s.mat.data.set([Math.max(46, m.data[de]!), 200, 0, 255], i);
    }
  }
  return { surface: s, ax: f.ax + 2, ay: 0 };
});
export const reflet = (x: number, y: number): DrawSprite => ({ frame: reflets[0]!, x, y, alpha: 0 });

/** Un lambeau d'étoffe violette pris au barreau tordu, à hauteur d'enfant : la robe de celui qui passait là. Ancre : là où elle est accrochée. */
export const LAMBEAU: Frame = (() => {
  const D = ['...bb.....', '..bccb....', '.bcccbb...', 'bccdcccb..', '.bcdccdcb.', '..bccdccb.', '..abccdcb.', '...abccdcb', '...abcccb.', '....abccb.', '....abcab.', '.....ab.b.', '.....a..b.', '........a.'], C: Record<string, RGB> = { a: [70, 40, 104], b: [122, 72, 168], c: [172, 108, 214], d: [214, 158, 240] }, w = 10, h = D.length, s = vide(w, h);
  D.forEach((l, y) => { for (let x = 0; x < w; x++) { const c = C[l[x]!]; if (!c) continue; const i = (y * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + (x - 5) * 8, 180, h - 1 - y, 255], i); s.mat.data.set([46, 0, 0, 255], i); } }); return { surface: s, ax: 1, ay: h - 1 };
})();
