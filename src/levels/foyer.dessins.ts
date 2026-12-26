/** Ce que `foyer` ajoute au décor peint : ses pièces mobiles, et les pas qu'on avait laissés dans cette maison. */
import type { DrawSprite, Frame, Pixels, Surface, Vec2 } from '../core/types';
import { avant } from './rond.toile';
import { PLAN as P } from './foyer.room';
import { ecrire, lire, vide, volets, type Texel } from './seuil.dessins';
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
/** `lueur` 0..1 : ce qui éclaire encore la pièce derrière la porte ; `fil` 0..FILS : le jour entre ses planches. */
export interface Etat { lueur?: number; fil?: number }
/** Une pièce et ses poses : `k` 0 telle que le décor la peint, 1 ouverte. Entre les deux elle tourne sur ses gonds. */
export interface Mobile { sprite: DrawSprite; pose(k: number, e?: Etat): void }
async function pixels(url: string): Promise<Pixels> {
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Pièce introuvable : ${url}`);
  // valeurs exactes : ni gestion des couleurs ni alpha prémultiplié
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
const surface = async (nom: string): Promise<Surface> => { const [albedo, geo, mat] = await Promise.all(['albedo', 'geo', 'mat'].map(c => pixels(`art/rooms/${nom}.${c}.png`))) as [Pixels, Pixels, Pixels]; return { albedo, geo, mat }; };
let pieces: Promise<Record<Piece, Mobile>> | null = null;
/** Chargées une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Record<Piece, Mobile>> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= Promise.all([surface('foyer'), ...(Object.keys(PIECES) as Piece[]).map(n => surface(`foyer.${n}`))]).then(l => {
    const [mur, vo, tr, ou, re] = l as [Surface, Surface, Surface, Surface, Surface], V = PIECES.volets, T = PIECES.trappe;
    const mobile = (n: Piece, s: Surface, pose?: (k: number, e: Etat) => Frame | null): Mobile => {
      const p = PIECES[n], finie: Frame = { surface: s, ax: 0, ay: p.y - p.haut }, sprite: DrawSprite = { frame: finie, x: p.x, y: p.y, alpha: 0, // une part du bâti : éclairée comme lui
        ...(n !== 'restes' && { mur: true }) };
      return { sprite, pose(k, e = {}) { sprite.alpha = k > 0 ? 1 : 0; sprite.frame = (k > 0 && pose?.(k, e)) || finie; } };
    };
    // les volets fermés, découpés dans le décor là où l'image ouverte les remplace ; puis ce décor, volets ouverts
    const fermes = vide(vo.albedo.w, vo.albedo.h); for (let y = 0; y < vo.albedo.h; y++) for (let x = 0; x < vo.albedo.w; x++) { const t = lire(vo, x, y), q = lire(mur, V.x + x, V.haut + y); if (t[0][3]) { poser(fermes, x, y, q); poser(mur, V.x + x, V.haut + y, t); } }
    const tourne = volets(mur, fermes, vo), battant = porte(mur, ou), abattant = trappe(mur, tr, T);
    return { volets: mobile('volets', vo, k => k < 1 ? tourne(1 - k) : null), trappe: mobile('trappe', tr, k => k < 1 ? abattant(k) : null), ouverte: mobile('ouverte', ou, (k, e) => battant(k * 90, e.lueur ?? 0, e.fil ?? 0)), restes: mobile('restes', re) };
  }));
}
const poser = (s: Surface, x: number, y: number, t: Texel) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set(t[0], i); s.geo.data.set(t[1], i); s.mat.data.set(t[2], i); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], trame = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)]! + .5) / 16 - .5;

// ───── la porte, vue de dehors ─────
/** Du plus sourd au plus vif : la braise, l'orange, l'or, le blanc. */
const LUEURS = [[92, 42, 40], [168, 78, 48], [232, 142, 72], [255, 206, 126], [255, 242, 206]] as const;
/**
 * LE JOUR ENTRE LES PLANCHES, 0..FILS : rien, des points de braise, un fil, puis une main de lumière. C'est lui qui dit pourquoi elle s'ouvre : il s'élargit tant
 * qu'on ne bouge pas, il se pince dès que l'un des deux pousse. Sa matière est celle du bois : une ombre qui passe devant le coupe en noir.
 */
export const FILS = 22;
const JOUR = { w: 9, h: 69 };
const jours = Array.from({ length: FILS + 1 }, (_, i): Frame => {
  const s = vide(JOUR.w, JOUR.h), large = i < 5 ? .5 : .5 + (i - 4) / (FILS - 4) * 4, force = Math.min(1, i / 8);
  for (let y = 0; i && y < JOUR.h; y++) for (let x = 0; x < JOUR.w; x++) {
    // les planches ne joignent pas droit : le bord du jour suit leurs défauts, et il meurt en haut et en bas
    const z = JOUR.h - y, bout = Math.sqrt(Math.max(0, Math.min(z, JOUR.h + 1 - z)) / 14), demi = large * Math.min(1, bout) + (large > 1 ? .5 * Math.sin(z * .21 + 2 * Math.sin(z * .09)) : 0), d = demi - Math.abs(x - 4) + .5; if (d <= 0 || (i < 4 && (z * 7 + z * z) % 11 < 9 - 2 * i)) continue;
    const c = LUEURS[Math.max(0, Math.min(4, Math.round(force * 2 + Math.min(1, bout) * Math.min(1, d) * force * 2 + Math.min(1, d / 3) * .6 - .4)))]!; poser(s, x, y, [[...c, 255], [128, 128, z, 255], [255, 0, 255, 255]]);
  }
  return { surface: s, ax: 4, ay: JOUR.h };
});
export const jour = (i: number) => jours[Math.max(0, Math.min(FILS, i))]!;
/** Le battant s'en va vers l'intérieur, sur ses gonds de gauche : son pied monte dans l'image à mesure qu'il s'éloigne, et le bord libre découvre la pièce. */
function porte(mur: Surface, ouverte: Surface) {
  const X = PIECES.ouverte.x, W = 46, H = 71, tous = new Map<string, Frame>();
  return (deg: number, lueur: number, fil: number): Frame => {
    const a = Math.round(deg / 3) * 3, l = Math.round(lueur * 10), i = a > 80 ? 0 : fil, cle = `${a} ${l} ${i}`; let f = tous.get(cle); if (f) return f;
    const s = vide(W, H), c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180), rabattu = a > 80, large = rabattu ? 7 : Math.round(W * c), joint = jour(i).surface;
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const u = Math.min(W - 1, Math.floor((x + .5) / c)), z = H - y, k = Math.ceil(z - u * n);
      if (rabattu && x < 7) { ecrire(s, x, y, lire(ouverte, x, Math.min(68, y)), z, .5, false); continue; }
      if (x < large && k > 0) {
        // l'arête du battant prend la lumière de la pièce ; ses planches gardent la nôtre
        if (x === large - 1) ecrire(s, x, y, [[...(l > 2 ? LUEURS[Math.min(3, 1 + (l >> 2))]! : [26, 15, 28]), 255], [128, 128, z, 255], [l > 2 ? 200 : 0, 0, 255, 255]], z, n * .4);
        else { const j = u - (P.porte - X) + 4, q = i && j >= 0 && j < JOUR.w && k <= JOUR.h ? lire(joint, j, JOUR.h - k) : null; ecrire(s, x, y, q?.[0][3] ? q : lire(mur, X + u, P.nord - k), z, n * .4); }
        continue;
      }
      const t = lire(ouverte, x < 7 ? 14 - x : x, Math.min(66, y)), sol = z < 23, v = l / 10 * 1.4 - Math.hypot((x - 50 + 2.2 * l) / 44, (z - 26) / 70) * .8 + trame(x, y) * .16, ton = v > .98 ? 4 : v > .62 ? 3 : v > .42 ? 2 : v > .26 ? 1 : v > .13 ? 0 : -1;
      if (ton < 0) ecrire(s, x, y, [t[0], t[1], [0, 0, 255, 255]], z);
      else ecrire(s, x, y, [[...LUEURS[Math.max(0, ton - (sol && t[0][0]! < 40 ? 2 : sol ? 1 : 0))]!, 255], t[1], [255, 0, 255, 255]], z);
    }
    f = { surface: s, ax: 0, ay: H }; tous.set(cle, f); return f;
  };
}

// ───── la trappe ─────
/** L'abattant se lève par le bord qu'on tient, passe debout, et retombe de l'autre côté de ses gonds. */
function trappe(mur: Surface, ouverte: Surface, o: { x: number; haut: number; y: number }) {
  const { x0, x1, y0, y1 } = S.trappe, W = 44, haut = y0 - 39, H = y1 - haut, L = 25, tous = new Map<number, Frame>();
  return (k: number): Frame => {
    const a = Math.round(k * 36) * 5, deja = tous.get(a); if (deja) return deja; const s = vide(W, H), c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180);
    for (let y = y0 - 3; y < y1 - 1; y++) for (let x = 0; x < W; x++) { const t = lire(ouverte, x, y - o.haut); if (t[0][3]) poser(s, x, y - haut, t); }
    for (let r = 0; r <= L; r += .3) {
      const y = Math.round(y0 - 1.5 + r * (c - n)) - haut, q = Math.min(L - 1, Math.floor(r)), dessous = n > c;
      for (let x = x0; x < x1; x++) {
        const t = dessous ? lire(ouverte, x - o.x, y0 - 4 - q - o.haut) : lire(mur, x, Math.min(y1 - 2, y0 - 1 + q)); if (!t[0][3]) continue;
        // debout, le bois se montre de face ; à plat, de dessus. Son épaisseur se voit au bord libre, et le détache du plancher
        const z = 2 + Math.round(r * n), g = [128, 128 + Math.round(121 * Math.abs(c)), 0, 255], bord = a < 170 && (x === x0 || x === x1 - 1), bout = a < 170 && r + .3 > L;
        ecrire(s, x - o.x, y, [bout ? [150, 92, 72, 255] : bord ? [38, 22, 34, 255] : t[0], g, t[2]], z); if (bout) for (const e of [1, 2]) ecrire(s, x - o.x, y + e, [e === 1 ? [70, 40, 46, 255] : [38, 22, 34, 255], g, t[2]], z);
      }
    }
    const f = { surface: s, ax: 0, ay: o.y - haut }; tous.set(a, f); return f;
  };
}

/** Le ciel s'arrête au bord haut de l'image de la ville : on le prolonge de `h` lignes, avec ses propres tons, jusqu'à la nuit. */
export function ciel(v: DrawSprite, h: number): DrawSprite {
  const s = v.frame.surface, w = s.albedo.w, px = s.albedo.data, tons = new Map<number, number>(), cle = (i: number) => px[i]! << 16 | px[i + 1]! << 8 | px[i + 2]!, m = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), o = { albedo: m(), geo: m(), mat: m() };
  for (let i = 0; i < w * 16; i += 4) tons.set(cle(i), px[i]! + px[i + 1]! + px[i + 2]!); const gamme = [...tons].sort((a, b) => a[1] - b[1]).map(t => t[0]);
  for (let x = 0; x < w; x++) {
    let t = 0, n = 0; for (let u = Math.max(0, x - 4); u < Math.min(w, x + 5); u++) for (let y = 0; y < 4; y++, n++) t += gamme.indexOf(cle((y * w + u) * 4)); t /= n;
    for (let y = 0; y < h; y++) { const k = y / h, c = gamme[Math.max(0, Math.min(gamme.length - 1, Math.round(t * k * k * (3 - 2 * k) + (BAYER[(y & 3) * 4 + (x & 3)]! + .5) / 16 - .5)))]!, i = (y * w + x) * 4; o.albedo.data.set([c >> 16, c >> 8 & 255, c & 255, 255], i); o.geo.data.set(s.geo.data.subarray(0, 4), i); o.mat.data.set(s.mat.data.subarray(0, 4), i); }
  }
  return { frame: { surface: o, ax: 0, ay: h - 1 }, x: v.x, y: v.y - s.albedo.h };
}

/**
 * La fenêtre de la maison, vue du bas de la ville : le peintre de `murs` ne l'a faite que fermée. Deux images posées juste devant la ville, `v` :
 * les volets rabattus sur du noir, puis la lumière, avec quelqu'un dedans qui regarde.
 */
export function croisee(v: DrawSprite): { volets: DrawSprite; lueur: DrawSprite } {
  const X = 230, Y = 29, w = 38, h = 32, u0 = 11, v0 = 9;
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
      if (x < 5 || x > 32 || y < 6 || (x > 25 && y > 14)) return null; const d = Math.hypot(Math.max(u0 - x, 0, x - u0 - 11), Math.max(v0 - y, 0, (y - v0 - 10) * .7)) + (BAYER[(y & 3) * 4 + (x & 3)]! / 16 - .5) * 2.4; return d < 3 ? 'b06a50' : d < 6 ? '844650' : d < 9 ? '56305a' : null;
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
