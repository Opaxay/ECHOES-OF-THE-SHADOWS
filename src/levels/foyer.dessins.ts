/** Ce que `foyer` ajoute au décor peint : ses pièces mobiles, et les pas qu'on avait laissés dans cette maison. */
import type { DrawSprite, Frame, Pixels, Vec2 } from '../core/types';
import { avant } from './rond.toile';
import { PLAN as P } from './foyer.room';
import { PLAN as S, SEUIL } from './seuil.room';

/** Coins hauts-gauches donnés par le peintre (tools/rooms/foyer.ts). `y` : le plan où la pièce se tient. */
const PIECES = {
  volets: { x: 777, haut: 58, y: S.mur },
  trappe: { x: 287, haut: 231, y: 260 },
  ouverte: { x: 385, haut: 489, y: P.nord },
  /** les affaires contre le parapet : toujours là, à part pour qu'on passe derrière */
  restes: { x: 0, haut: 582, y: P.parapet.y - 13 },
} as const;
export type Piece = keyof typeof PIECES;
async function pixels(url: string): Promise<Pixels> {
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Pièce introuvable : ${url}`);
  // valeurs exactes : ni gestion des couleurs ni alpha prémultiplié
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
let pieces: Promise<Record<Piece, DrawSprite>> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Record<Piece, DrawSprite>> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all((Object.keys(PIECES) as Piece[]).map(async n => {
    const p = PIECES[n], [albedo, geo, mat] = await Promise.all(['albedo', 'geo', 'mat'].map(c => pixels(`art/rooms/foyer.${n}.${c}.png`))) as [Pixels, Pixels, Pixels];
    return [n, { frame: { surface: { albedo, geo, mat }, ax: 0, ay: p.y - p.haut }, x: p.x, y: p.y, alpha: 0 }] as const;
  })).then(l => Object.fromEntries(l) as Record<Piece, DrawSprite>));
}

/** Le ciel s'arrête au bord haut de l'image de la ville : on le prolonge de `h` lignes, avec ses propres tons, jusqu'à la nuit. */
export function ciel(v: DrawSprite, h: number): DrawSprite {
  const s = v.frame.surface, w = s.albedo.w, px = s.albedo.data, tons = new Map<number, number>(), cle = (i: number) => px[i]! << 16 | px[i + 1]! << 8 | px[i + 2]!, m = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), o = { albedo: m(), geo: m(), mat: m() };
  for (let i = 0; i < w * 16; i += 4) tons.set(cle(i), px[i]! + px[i + 1]! + px[i + 2]!); const gamme = [...tons].sort((a, b) => a[1] - b[1]).map(t => t[0]), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let x = 0; x < w; x++) {
    let t = 0, n = 0; for (let u = Math.max(0, x - 4); u < Math.min(w, x + 5); u++) for (let y = 0; y < 4; y++, n++) t += gamme.indexOf(cle((y * w + u) * 4)); t /= n;
    for (let y = 0; y < h; y++) { const k = y / h, c = gamme[Math.max(0, Math.min(gamme.length - 1, Math.round(t * k * k * (3 - 2 * k) + (B[(y & 3) * 4 + (x & 3)]! + .5) / 16 - .5)))]!, i = (y * w + x) * 4; o.albedo.data.set([c >> 16, c >> 8 & 255, c & 255, 255], i); o.geo.data.set(s.geo.data.subarray(0, 4), i); o.mat.data.set(s.mat.data.subarray(0, 4), i); }
  }
  return { frame: { surface: o, ax: 0, ay: h - 1 }, x: v.x, y: v.y - s.albedo.h };
}

/**
 * La fenêtre de la maison, vue du bas de la ville : le peintre de `murs` ne l'a faite que fermée. Deux images posées juste devant la ville, `v` :
 * les volets rabattus sur du noir, puis la lumière, avec quelqu'un dedans qui regarde.
 */
export function croisee(v: DrawSprite): { volets: DrawSprite; lueur: DrawSprite } {
  const X = 230, Y = 29, w = 38, h = 32, u0 = 11, v0 = 9, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const image = (f: (x: number, y: number) => string | null): DrawSprite => {
    const m = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: m(), geo: m(), mat: m() };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y); if (!c) continue; const i = (y * w + x) * 4, n = parseInt(c, 16), [r, g, b] = avant(n >> 16, n >> 8 & 255, n & 255); s.albedo.data.set([r * 255, g * 255, b * 255, 255], i); s.geo.data.set([128, 128, 100, 255], i); s.mat.data.set([255, 0, 0, 255], i); }
    return { frame: { surface: s, ax: 0, ay: h - 1 }, x: v.x + X, y: v.y + 1, z: v.frame.surface.albedo.h - Y - h + 1, alpha: 0 };
  };
  const vitre = (x: number, y: number) => x >= u0 && x < u0 + 12 && y >= v0 && y < v0 + 11, corps = ['..kk...', '.kkkk..', '.kkkk..', '..kk...', '.kkkkk.', 'kkkkkk.', 'kkkkkk.', 'kkkkkk.'], qui = (x: number, y: number) => corps[y - v0 - 3]?.[x - u0 - 1] === 'k', battant = (x: number, y: number) => y >= v0 && y < v0 + 11 && ((x >= u0 - 5 && x < u0) || (x >= u0 + 12 && x < u0 + 17));
  return {
    volets: image((x, y) => vitre(x, y) ? '0b0818' : battant(x, y) ? (x === u0 - 5 || x === u0 + 16 || y === v0 + 10 ? '140d22' : (x + y) % 5 ? '2b1a30' : '1f1328') : null),
    lueur: image((x, y) => {
      if (vitre(x, y)) return qui(x, y) ? '1a1024' : x === u0 + 6 || y === v0 + 4 ? 'c98a50' : y > v0 + 7 ? 'f8d088' : 'fdeeb8'; if (battant(x, y)) return x === u0 - 1 || x === u0 + 12 ? 'd8844c' : (x + y) % 5 ? '8c4a40' : '6a3438'; if (y === v0 + 11 && x > 9 && x < 24) return 'f0c080';
      // le crépi autour, de moins en moins ; jamais sur le toit ni sur la porte
      if (x < 5 || x > 32 || y < 6 || (x > 25 && y > 14)) return null; const d = Math.hypot(Math.max(u0 - x, 0, x - u0 - 11), Math.max(v0 - y, 0, (y - v0 - 10) * .7)) + (B[(y & 3) * 4 + (x & 3)]! / 16 - .5) * 2.4; return d < 3 ? 'b06a50' : d < 6 ? '844650' : d < 9 ? '56305a' : null;
    }),
  };
}

// ───── les pas ─────
/** Un pied vu de haut, quatre caps ; au gauche, le talon n'a pas tout marqué. */
const PIED: Record<'n' | 'e', readonly string[]> = { n: ['.xxx', 'xxxx', 'xxxx', 'xxxx', '..xx', '..x.'], e: ['..xxxxx.', '..xxxxxx', 'xxxxxxx.'] };
/** La vase sèche en pâlissant : trois tons pleins, la transparence les tramerait. */
const VASE = [[40, 20, 26], [62, 31, 29], [84, 43, 33]] as const;
const semelle = (cap: 'n' | 's' | 'e' | 'w', gauche: boolean, ton: number): Frame => {
  let l = [...PIED[cap === 'n' || cap === 's' ? 'n' : 'e']]; if (!gauche) l = l.map((r, j) => (cap === 'n' || cap === 's') ? (j > 3 ? '.xx.' : r) : (j < 2 ? 'xx' + r.slice(2) : r)); if (cap === 's') l.reverse(); if (cap === 'w') l = l.map(r => [...r].reverse().join(''));
  const w = l[0]!.length, h = l.length, m = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: m(), geo: m(), mat: m() };
  l.forEach((r, j) => { for (let i = 0; i < w; i++) if (r[i] === 'x') { const k = (j * w + i) * 4; s.albedo.data.set([...VASE[ton]!, 255], k); s.geo.data.set([128, 250, 0, 255], k); s.mat.data.set([0, 0, 0, 255], k); } });
  return { surface: s, ax: w >> 1, ay: h - 1 };
};
const dans = (x: number, y: number) => SEUIL.solids.some(p => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i]!, b = p[j]!; if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; });
/** Sans partie gardée : de la trappe à la table, puis à la porte. */
const TRAJET: readonly Vec2[] = [{ x: 309, y: 297 }, { x: 372, y: 292 }, { x: 470, y: 268 }, { x: 560, y: 236 }, { x: 640, y: 226 }, { x: 706, y: 184 }];
/** Son vrai trajet de la première fois, noir de vase, qui sèche à mesure qu'il s'éloigne du trou. */
export function pas(trace: readonly number[] | undefined): DrawSprite[] {
  const pts: Vec2[] = []; for (let i = 0; trace && i + 1 < trace.length; i += 2) pts.push({ x: trace[i]!, y: trace[i + 1]! }); const route = pts.length > 3 ? pts : TRAJET, l: DrawSprite[] = [], images = new Map<string, Frame>(); let reste = 0, g = true;
  for (let i = 1; i < route.length && l.length < 56; i++) {
    const a = route[i - 1]!, b = route[i]!, d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1) continue; const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, cap = Math.abs(ux) > Math.abs(uy) ? (ux > 0 ? 'e' : 'w') : uy > 0 ? 's' : 'n';
    let q = reste; for (; q < d && l.length < 56; q += 17) { const s = g ? 1 : -1, x = Math.round(a.x + ux * q + uy * 4 * s), y = Math.round(a.y + uy * q - ux * 4 * s), ton = Math.min(2, l.length / 16 | 0), cle = cap + g + ton; g = !g; if (dans(x, y) || dans(x, y - 4)) continue; let f = images.get(cle); if (!f) images.set(cle, f = semelle(cap, !g, ton)); l.push({ frame: f, x, y, z: 0 }); } reste = q - d;
  }
  return l;
}
