/** Pièces mobiles du dortoir : bandes d'images peintes avec le décor (tools/rooms/dortoir.objets.ts). */
import { lateChars, loadChars } from '../art/chars';
import type { Frame, Pixels, RGB, Surface } from '../core/types';
import { montree } from '../world/ceinture';
import { DORTOIR_SPRITES } from './dortoir.room';

export type Piece = keyof typeof DORTOIR_SPRITES;
export type Pieces = Record<Piece, Frame[]>;
async function pixels(url: string): Promise<OffscreenCanvasRenderingContext2D> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Image introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close(); return c;
}
async function bande(id: Piece): Promise<Frame[]> {
  const q = DORTOIR_SPRITES[id], [albedo, geo, mat] = await Promise.all([pixels(q.file + '.albedo.png'), pixels(q.file + '.geo.png'), pixels(q.file + '.mat.png')]);
  const coupe = (c: OffscreenCanvasRenderingContext2D, i: number): Pixels => ({ w: q.w, h: q.h, data: c.getImageData(i * q.w, 0, q.w, q.h).data });
  return Array.from({ length: q.frames }, (_, i) => ({ surface: { albedo: coupe(albedo, i), geo: coupe(geo, i), mat: coupe(mat, i) }, ax: q.ax, ay: q.ay }));
}
let pieces: Promise<Pieces> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Pieces> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all([Promise.all((Object.keys(DORTOIR_SPRITES) as Piece[]).map(async n => [n, await bande(n)] as const)), lateChars().then(loadChars)]).then(([l, { hero }]) => {
    // rejetée, elle doit rester exactement telle que son geste l'a laissée : c'est la dernière image du héros qui se lève
    const p = Object.fromEntries(l) as Pieces, vide = hero.lit_vide_s?.frames[0]; if (vide) p.couverture[1] = vide; return p;
  }));
}

// ───── petites images faites par le code ─────
const px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), vide = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });
/** `n` : où regarde le pixel (x, haut), -1..1 ; `z` : sa hauteur ; `lueur` 0..1 : ce qu'il éclaire de lui-même. */
const met = (s: Surface, x: number, y: number, c: RGB, n: readonly [number, number], z: number, lueur = 0) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128 + n[0] * 127, 128 + n[1] * 127, z, 255], i); s.mat.data.set([lueur * 255, 60, 0, 255], i); };
const mele = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => a[i]! + (b[i]! - a[i]!) * k) as RGB;

/** Un rond dans la poussière, à plat sur la dalle : jusqu'où un pas s'entend. */
const ronds = new Map<number, Frame>();
export function rond(r: number): Frame {
  let f = ronds.get(r); if (f) return f; const h = Math.round(r * .8), w = 2 * r + 1, s = vide(w, 2 * h + 1);
  for (let k = 0, n = Math.ceil(r * 7); k < n; k++) { const a = k / n * Math.PI * 2, x = Math.round(r + Math.cos(a) * r), y = Math.round(h + Math.sin(a) * h); met(s, x, y, [196, 218, 248], [0, 1], 0, .32); } // plus clair que la dalle sous la lune, sans quoi il s'y perd
  ronds.set(r, f = { surface: s, ax: r, ay: h }); return f;
}

/** De sa vraie taille, dans ses mains, à deux fois plus grande ; puis elle se balance et tinte. */
export const enMains: Frame[] = [1, 1.3, 1.6, 1.9, 2.2].map(e => montree(e, 0)), tinte: Frame[] = [-3, -2, 0, 2, 3].map(b => montree(2.2, b));

/** Un bout de chaîne qui pend d'un arc, sa dernière maille à hauteur de main. Images : 0..8, le balancement (4 = au repos) ; 9, tirée. Ancre : au sol, sous l'attache. */
export const CHAINE = { h: 84, repos: 4, tiree: 9 } as const;
const FER: readonly RGB[] = [[38, 43, 62], [81, 88, 106], [111, 118, 128], [146, 151, 154]];
export const chaine: Frame[] = Array.from({ length: 10 }, (_, n) => {
  const w = 21, s = vide(w, CHAINE.h + 6), tire = n === CHAINE.tiree, va = tire ? 0 : (n - CHAINE.repos) / 4;
  for (let m = 0, z = tire ? 0 : 3; z < CHAINE.h; m++, z += 5) {
    const plat = m % 2 === 0, bas = 1 - z / CHAINE.h, x0 = 8 + Math.round(va * 8 * bas ** 1.4);
    for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) { const v = plat ? (k === 0 || k === 5 ? i === 1 || i === 2 : i === 0 || i === 3) : i === 1 || i === 2; if (v) met(s, x0 + i, CHAINE.h + 5 - z - k, FER[plat ? 3 - (i >> 1) : 1 + (k > 3 ? 1 : 0)]!, [i < 2 ? -.5 : .5, .2], z + k); }
  }
  return { surface: s, ax: 10, ay: CHAINE.h + 5 };
});

/** Sur la vieille cloche fendue qui leur sert de poêle, quelqu'un de petit a gravé deux bonshommes, de part et d'autre de la fente : un grand et un petit, chacun sa cloche, les mains tendues vers le feu. */
const GRAND = ['....X....', '...XXX...', '..X...X..', '..X...X..', '.X.....X.', '.XXXXXXX.', '....X....', '.XXXXXXXX', '....X....', '...X.X...', '...X.X...', '..X...X..'], PETIT = ['...X...', '..XXX..', '.X...X.', '.XXXXX.', '...X...', 'XXXXX..', '...X...', '..X.X..', '..X.X..'];
/** 0 : à peine visible dans la patine ; 5 : les braises passent au travers. Ancre : au sol, sous l'axe de la cloche. */
export const gravure: Frame[] = Array.from({ length: 6 }, (_, n) => {
  const w = 41, h = 44, s = vide(w, h), k = n / 5, trait = mele([26, 34, 38], [255, 176, 84], k);
  for (const [dessin, x0, z0] of [[GRAND, 7, 21], [PETIT, 24, 21]] as const) dessin.forEach((l, y) => { for (let x = 0; x < l.length; x++) if (l[x] === 'X') { const X = x0 + x, z = z0 + dessin.length - 1 - y; met(s, X, h - 1 - z, trait, [(X - 20) / 18, .1], z, k * .95); } });
  return { surface: s, ax: 20, ay: h - 1 };
});

/** Les mêmes, que les braises jettent sur la dalle quand la cloche fendue répond : la fente ne les sépare plus. 0 : chacun de son côté ; 8 : leurs mains se touchent. À plat, au double de leur taille ; ancre : entre les deux, à leurs pieds. */
export const couple: Frame[] = Array.from({ length: 9 }, (_, n) => {
  const w = 61, h = 25, s = vide(w, h), e = Math.round((1 - n / 8) * 9);
  for (const [dessin, x0] of [[GRAND, 12 - e], [PETIT, 30 + e]] as const) dessin.forEach((l, y) => { for (let x = 0; x < l.length; x++) if (l[x] === 'X') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) met(s, x0 + x * 2 + a, h - 1 - (dessin.length - 1 - y) * 2 - b, b ? [255, 228, 164] : [255, 196, 110], [0, 1], 0, .85); });
  return { surface: s, ax: 30, ay: h - 1 };
});

const LINGE: readonly RGB[] = [[44, 42, 74], [84, 80, 112], [132, 126, 146], [176, 170, 172], [210, 204, 194], [234, 228, 214]];
/** Un boudin de toile, serré d'un lien au milieu, ses bouts froncés. `l` : sa longueur ; `e` : son épaisseur ; `mou` : de combien ses bouts pendent. Couché en travers de l'image, son milieu sur l'ancre. */
function boudin(l: number, e: number, mou: number): Frame {
  const w = l + 3, h = e + mou + 3, s = vide(w, h), m = (w - 1) / 2; for (let x = 0; x < w; x++) {
    const u = (x - m) / (l / 2), a = Math.abs(u); if (a > 1) continue; const lien = Math.abs(x - m) < 1.2, r = (e / 2) * Math.min(1, Math.sqrt(1 - a ** 5) + .15) * (lien ? .8 : 1 - .06 * Math.cos(u * 9)), cy = e / 2 + 1 + mou * a * a;
    for (let y = 0; y < h; y++) { const v = (y + .5 - cy) / Math.max(.8, r); if (Math.abs(v) > 1) continue; const pli = a > .8 ? (Math.round((y - cy) * 1.6) % 2 ? -.9 : 0) : Math.sin(x * .9 + y * .7) * .28, k = 3.5 - v * 1.5 - (v > .6 ? .7 : 0) + pli - (lien ? 1.4 : 0); met(s, x, y, LINGE[Math.max(0, Math.min(5, Math.round(k)))]!, [u * .4, -v * .8], Math.max(0, h - 1 - y)); }
  }
  return { surface: s, ax: Math.floor(m), ay: h - 1 };
}
/** LE TRAVERSIN : posé (sur un lit, par terre) ; dans ses bras, vu de face ou de dos, plus long que lui n'est large ; de profil, on n'en voit que le bout. */
export const TRAVERSIN = { pose: boudin(38, 9, 0), face: boudin(32, 9, 4), profil: boudin(13, 10, 1), /** remonté sur l'oreiller, son bout rond fait une tête sous la main de celui qui veille */ tete: boudin(17, 12, 0) } as const;
/** Ce que creuse dans l'oreiller une main posée, ou la petite cloche. Ancre : le fond du creux. */
export const CREUX: Frame = (() => { const w = 15, h = 8, s = vide(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x - 7) / 7.4, v = (y - 3.5) / 3.9, q = u * u + v * v; if (q > 1) continue; const k = q > .7 && v > .2 ? 5 : 4.1 - .9 * (1 - q) + ((x + y) & 1 ? .4 : -.1); met(s, x, y, LINGE[Math.round(k)]!, [-u * .7, v * .7], h - y); } return { surface: s, ax: 7, ay: 4 }; })();
