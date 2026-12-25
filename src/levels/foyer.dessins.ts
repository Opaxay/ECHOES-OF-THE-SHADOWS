/** Ce que `foyer` ajoute au décor peint : ses pièces mobiles, et les pas qu'on avait laissés dans cette maison. */
import type { DrawSprite, Frame, Pixels, Vec2 } from '../core/types';
import { PLAN as P } from './foyer.room';
import { PLAN as S, SEUIL } from './seuil.room';

/** Coins hauts-gauches donnés par le peintre (tools/rooms/foyer.ts). `y` : le plan où la pièce se tient. */
const PIECES = {
  volets: { x: 777, haut: 58, y: S.mur },
  trappe: { x: 287, haut: 231, y: 260 },
  ouverte: { x: 385, haut: 489, y: P.nord },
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

// ───── les pas ─────
/** Un pied vu de haut, quatre caps ; au gauche, le talon n'a pas tout marqué. */
const PIED: Record<'n' | 'e', readonly string[]> = { n: ['.x.', 'xxx', 'xxx', '...', '.xx'], e: ['x.xx.', 'x.xxx', '..xx.'] };
const semelle = (cap: 'n' | 's' | 'e' | 'w', gauche: boolean): Frame => {
  let l = [...PIED[cap === 'n' || cap === 's' ? 'n' : 'e']]; if (!gauche) l = l.map((r, j) => (cap === 'n' || cap === 's') ? (j === 4 ? 'xxx' : r) : (j === 2 ? 'x.xx.' : r)); if (cap === 's') l.reverse(); if (cap === 'w') l = l.map(r => [...r].reverse().join(''));
  const w = l[0]!.length, h = l.length, m = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: m(), geo: m(), mat: m() };
  l.forEach((r, j) => { for (let i = 0; i < w; i++) if (r[i] === 'x') { const k = (j * w + i) * 4; s.albedo.data.set([26, 15, 28, 255], k); s.geo.data.set([128, 250, 0, 255], k); s.mat.data.set([0, 0, 0, 255], k); } });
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
    let q = reste; for (; q < d && l.length < 56; q += 15) { const s = g ? 1 : -1, x = Math.round(a.x + ux * q + uy * 3 * s), y = Math.round(a.y + uy * q - ux * 3 * s), cle = cap + g; g = !g; if (dans(x, y) || dans(x, y - 4)) continue; let f = images.get(cle); if (!f) images.set(cle, f = semelle(cap, !g)); l.push({ frame: f, x, y, z: 0, alpha: .62 * (1 - l.length / 66) }); } reste = q - d;
  }
  return l;
}
