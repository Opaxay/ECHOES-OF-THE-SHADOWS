/** Petits dessins de la maison : pièces mobiles, meubles du passé, ce que la lumière laisse au mur. */
import type { DrawSprite, Frame, Pixels, Puppet, RGB, Surface } from '../core/types';
import { peindre } from '../puppets/index';
import { PIECES, PLAN, SEUIL } from './seuil.room';

const toile = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
/** Image dressée face à nous ; z = 0 en bas. */
function image(w: number, h: number, peint: (x: number, z: number) => { c: RGB; e?: number } | null): Frame {
  const s: Surface = { albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = h - 1 - y, q = peint(x, z); if (!q) continue; const i = (y * w + x) * 4;
    s.albedo.data.set([...q.c, 255], i); s.geo.data.set([128, 128, z, 255], i); s.mat.data.set([(q.e ?? 0) * 255, 0, 0, 255], i);
  }
  return { surface: s, ax: w >> 1, ay: h - 1 };
}
/** Une ombre du passé : noire, avec le liseré d'or des souvenirs. */
export function souvenir(w: number, h: number, plein: (x: number, z: number) => boolean, lisere: { c: RGB; e?: number } = { c: [232, 206, 150], e: .3 }): Frame {
  const dans = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && plein(x, z);
  return image(w + 2, h + 1, (X, z) => { const x = X - 1; return dans(x, z) ? { c: [8, 6, 20] } : dans(x - 1, z) || dans(x + 1, z) || dans(x, z - 1) || dans(x, z + 1) ? lisere : null; });
}
/** La table telle qu'elle était : trois couverts, dont un que personne n'occupe. */
export const TABLE_OMBRE = souvenir(54, 26, (x, z) => (z >= 19 && z < 22) || (z < 19 && ((x >= 5 && x < 8) || (x >= 46 && x < 49))) || (z >= 22 && z < 25 && [9, 27].some(c => Math.abs(x - c) <= (z === 22 ? 2 : 4))));
export const BOL_OMBRE = souvenir(9, 3, (x, z) => Math.abs(x - 4) <= (z ? 4 : 2));
/** Sa petite lampe à huile, posée : le corps est une ombre, la flamme non. */
const LAMPE = ['.....i.....', '....iff....', '....fbf....', '....fbf....', '.....f.....', '....ooo....', '..ooxxxoo..', '..oxxxxxo..', '..ooxxxoo..', '....oxo....', '..ooxxxoo..', '..oxxxxxo..'];
export const LAMPE_OMBRE = image(11, 12, (x, z) => ({ x: { c: [8, 6, 20] }, o: { c: [232, 206, 150], e: .3 }, i: { c: [236, 140, 58], e: 1 }, f: { c: [255, 196, 96], e: 1 }, b: { c: [255, 246, 208], e: 1 } } as Record<string, { c: RGB; e?: number }>)[LAMPE[11 - z]![x]!] ?? null);
/** Le jour d'une lampe à travers un losange de volet. */
export const LOSANGE = image(9, 9, (x, z) => { const u = Math.abs(x - 4) + Math.abs(z - 4); return u <= 4 ? { c: u > 3 ? [226, 140, 62] : [255, 198, 104], e: 1 } : null; });

// ───── pièces mobiles du décor ─────
type NomPiece = keyof typeof PIECES;
async function pixels(url: string): Promise<Pixels> {
  // geo et mat sont des nombres, pas des couleurs : aucune conversion permise
  const r = await fetch(import.meta.env.BASE_URL + url); if (!r.ok) throw new Error(`Pièce introuvable : ${url}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, data: c.getImageData(0, 0, b.width, b.height).data };
}
const surface = async (base: string): Promise<Surface> => { const [albedo, geo, mat] = await Promise.all(['albedo', 'geo', 'mat'].map(c => pixels(`${base}.${c}.png`))) as [Pixels, Pixels, Pixels]; return { albedo, geo, mat }; };
/** px : de combien son verrou coulisse */
export const COURSE_VERROU = 8;
/** Ce que la lumière traverse ou que des mains déplacent, découpé dans le décor lui-même. */
export interface Pieces extends Record<NomPiece, DrawSprite> {
  /** la porte tournée de `deg` sur ses gonds (0 fermée, 90 contre le mur d'en face), son verrou déjà tiré */
  battant(deg: number): Frame;
  /** porte close, le verrou tiré de `k` px ; à COURSE_VERROU il est sorti du montant, qui reste seul avec sa gâche */
  verrou(k: number): Frame; montant: Frame;
  /** ce qu'on voit par la porte ; `lisible` : les ombres s'y découpent à contre-jour */
  ciel(lisible: boolean): Frame;
  /** les volets en chemin : 0 ouverts .. 1 fermés ; de 1 à 2, la barre descend dans ses crochets */
  volets(k: number): Frame;
}
let pieces: Promise<Pieces> | null = null;
/** Volets et porte, chargés une fois. null hors navigateur : la simulation s'en passe. */
export function chargerPieces(): Promise<Pieces> | null {
  if (typeof createImageBitmap === 'undefined') return null;
  return (pieces ??= (async () => {
    const noms = Object.keys(PIECES) as NomPiece[], [mur, ...l] = await Promise.all([surface(SEUIL.art.albedo.replace('.albedo.png', '')), ...noms.map(n => surface(PIECES[n].base))]);
    const poses = Object.fromEntries(noms.map((n, i) => { const p = PIECES[n]; return [n, { frame: { surface: l[i]!, ax: p.ax, ay: p.ay }, x: p.x, y: p.y, mur: true }]; })) as Record<NomPiece, DrawSprite>;
    return { ...poses, ...porte(mur!, poses.porte_ouverte.frame.surface), volets: volets(mur!, poses.volets_fermes.frame.surface) };
  })());
}

export type Texel = readonly [albedo: readonly number[], geo: readonly number[], mat: readonly number[]];
export const lire = (s: Surface, x: number, y: number): Texel => { const i = (y * s.albedo.w + x) * 4; return [[...s.albedo.data.subarray(i, i + 4)], [...s.geo.data.subarray(i, i + 4)], [...s.mat.data.subarray(i, i + 4)]]; };
export const vide = (w: number, h: number): Surface => ({ albedo: toile(w, h), geo: toile(w, h), mat: toile(w, h) });
/** `z` : hauteur au-dessus du sol ; `nx` : la face regarde de côté ; `mur` : une ombre s'y lit encore */
export const ecrire = (s: Surface, x: number, y: number, t: Texel, z: number, nx = 0, mur = true) => { if (x < 0 || y < 0 || x >= s.albedo.w || y >= s.albedo.h) return; const i = (y * s.albedo.w + x) * 4; s.albedo.data.set(t[0], i); s.geo.data.set([128 + 127 * nx, t[1][1]!, z, 255], i); s.mat.data.set([t[2][0]!, t[2][1]!, mur ? t[2][2]! : 0, 255], i); };

/** La porte peinte, détachée de son mur : ses planches, ses ferrures, son verrou qui coulisse, et l'épaisseur du bois quand elle tourne. */
function porte(mur: Surface, ouverte: Surface): Pick<Pieces, 'battant' | 'montant' | 'ciel' | 'verrou'> {
  const { x0, x1, z1 } = PLAN.porte, Y = PLAN.mur, w = x1 - x0, X = x0 - 8, W = 60, H = z1 + w + 4, art = (x: number, z: number) => lire(mur, x, Y - z);
  /** le verrou et sa poignée, où qu'ils soient ; ce qu'il y a de bois dessous */
  const barre = (x: number, z: number) => (x >= x0 - 7 && x < x0 + 17 && z >= 36 && z <= 40) || (x >= x0 + 12 && x < x0 + 14 && z >= 30 && z < 36), boite = (x: number, z: number) => x >= x0 + 2 && x < x0 + 20 && z >= 33 && z <= 42;
  const dessous = (x: number, z: number): Texel => !barre(x, z) ? art(x, z) : x < x0 ? art(x, x === x0 - 6 || x === x0 - 5 || x === x0 - 2 || x === x0 - 1 ? 42 : z + 9) : boite(x, z) && z < 41 ? art(x0 + 9, 34) : art(x, z - 9);
  const planche = (x: number, z: number, k: number): Texel => z < 3 ? art(x, 3) : barre(x - k, z) ? art(x - k, z) : dessous(x, z), tous = new Map<string, Frame>();
  const garde = (cle: string, f: () => Frame) => { let q = tous.get(cle); if (!q) tous.set(cle, q = f()); return q; }, montant = vide(8, 12); for (let z = 33; z < 45; z++) for (let x = 0; x < 8; x++) ecrire(montant, x, 44 - z, dessous(X + x, z), z);
  const ciel = (lisible: boolean): Frame => { const f = vide(52, z1); for (let y = 0; y < z1; y++) for (let x = 7; x < 52; x++) { const t = lire(ouverte, x, y); ecrire(f, x, y, lisible ? [t[0], t[1], [t[2][0]!, t[2][1]!, 255]] : t, z1 - y); } return { surface: f, ax: 7, ay: z1 }; };
  return {
    montant: { surface: montant, ax: 8, ay: 44 }, ciel: lisible => garde(`c${lisible}`, () => ciel(lisible)),
    verrou: k => garde(`v${k}`, () => { const s = vide(34, 14); for (let z = 30; z < 44; z++) for (let x = 0; x < 34; x++) ecrire(s, x, 43 - z, barre(X + x - k, z) ? art(X + x - k, z) : dessous(X + x, z), z); return { surface: s, ax: 8, ay: 43 }; }),
    battant: deg => garde(`b${deg}`, () => {
      const a = deg * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), s = vide(W, H), long = w - 2 * n, gond = x1 + 5 * n, bout = gond - long * c, haut = (y: number, z: number) => Math.round(y) - z + z1, champ = (k: number, z: number) => lire(ouverte, 52 + Math.min(5, Math.floor(k * 6)), Math.min(ouverte.albedo.h - 1, 114 - z)); // haut : ligne de l'image pour un point à y px devant le mur
      // le dessus d'abord, puis le chant, puis la face : chacun couvre le précédent
      for (let r = 0; r < long; r += .4) for (let k = 0; k <= 1; k += .1) ecrire(s, Math.floor(gond - r * c - 6 * n * k) - X, haut(Math.max(0, r * n - 6 * c * k), z1), lire(ouverte, 52 + Math.min(5, Math.floor((1 - k) * 6)), Math.max(1, Math.round(r))), z1, 0, false);
      for (let x = Math.floor(bout - 6 * n); x < bout; x++) for (let z = 1; z <= z1; z++) { const k = Math.max(0, Math.min(1, (bout - x - .5) / (6 * n))); ecrire(s, x - X, haut(Math.max(0, long * n - 6 * c * k), z), champ(1 - k, z), z, -c, false); }
      if (c > .02) for (let x = Math.floor(bout); x < gond - .5; x++) { const r = Math.min(w - 1, Math.max(0, (gond - x - .5) / c * w / long)); for (let z = 1; z <= z1; z++) ecrire(s, x - X, haut(r / w * long * n, z), planche(x1 - 1 - Math.floor(r), z, COURSE_VERROU), z, n, deg < 26); }
      return { surface: s, ax: 8, ay: z1 };
    }),
  };
}

/** px dont la barre descend dans ses crochets */
export const BARRE = 6;
/** Deux volets, chacun sur son gond : celui de gauche quitte le mur où il était rabattu, celui de droite la tranche d'où il était parti. La barre ne descend qu'une fois fermés. `mur` : le décor volets ouverts ; `fond` : ce que l'image pose dessous, si le décor, lui, les a fermés. */
export function volets(mur: Surface, fermes: Surface, fond?: Surface): Pieces['volets'] {
  const { x0, z0, z1 } = PLAN.volets, Y = PLAN.mur, X = PIECES.volets_fermes.x, haut = PIECES.volets_fermes.ay, W = 66, H = 78, x1 = PLAN.volets.x1 + 9, mid = Math.round((x0 + x1) / 2), G = x0 - 6, tous = new Map<number, Frame>();
  const ferme = (x: number, z: number): Texel => lire(fermes, x - X, haut - (z > 58 && z < 74 && x > x0 + 5 && x < x1 - 5 ? 74 + z % 5 : z)); // sous la barre, les mêmes planches
  return k => {
    const cran = k <= 1 ? Math.round(k * 12) : 12 + Math.round((k - 1) * BARRE), deja = tous.get(cran); if (deja) return deja; const s = vide(W, H), e = Math.min(1, cran / 12);
    if (fond) for (let y = 0; y < fond.albedo.h; y++) for (let x = 0; x < fond.albedo.w; x++) { const t = lire(fond, x, y); if (t[0][3]) ecrire(s, x, y, t, t[1][2]!, (t[1][0]! - 128) / 127); }
    // le mur derrière celui de gauche, et le bout de tablette derrière celui de droite, dès la première image : le relief des vantaux ouverts est plus proche de nous, il faut passer devant
    for (let y = 0; y < fermes.albedo.h; y++) for (let x = X; x < X + fermes.albedo.w; x++) { const z = haut - y; if ((x < G || (cran && (z < z0 || z > z1))) && fermes.albedo.data[(y * fermes.albedo.w + x - X) * 4 + 3]) { const t = lire(fermes, x - X, y); ecrire(s, x - X, y, t, t[1][2]!, (t[1][0]! - 128) / 127); } }
    const pan = (gond: number, sens: number, long: number, a: number, dedans: (r: number, z: number) => Texel, dehors: (r: number, z: number) => Texel) => {
      const c = Math.cos(a), n = Math.sin(a), l = Math.max(1, Math.round(long * Math.abs(c))); for (let i = 0; i < l; i++) { const r = Math.min(long - 1, Math.floor((i + .5) / l * long)), x = c > 0 ? gond + sens * i : gond - sens * (i + 1); for (let z = z0; z <= z1; z++) ecrire(s, (sens > 0 ? x : x - 1) - X, haut - z + Math.round(r * n), (c > 0 ? dedans : dehors)(r, z), z + (x < G ? 4 : 0), -sens * n * Math.sign(c || 1)); }
    };
    pan(e > .5 ? x0 : G, 1, 20, Math.PI * (1 - e), (r, z) => ferme(Math.min(mid - 1, x0 + r), z), (r, z) => lire(mur, G - 1 - r, Y - z));
    // tout au bout, celui de droite est déjà contre sa tranche : le fond le montre
    if (!fond || cran > 1) pan(x1, -1, x1 - mid, Math.PI * .34 * (1 - e), (r, z) => ferme(x1 - 1 - r, z), (r, z) => ferme(x1 - 1 - r, z));
    // la barre et ses crochets : tout ce qui, là, n'est pas du bois
    if (cran > 12) for (let z = 74; z > 58; z--) for (let x = x0 + 6; x < x1 - 5; x++) { const t = lire(fermes, x - X, haut - z); if (t[0][2]! > t[0][0]! - 14) ecrire(s, x - X, haut - z - (12 + BARRE - cran), t, z + 2); }
    const f = { surface: s, ax: 0, ay: haut }; tous.set(cran, f); return f;
  };
}

/** Une image debout que l'on renverse vers la droite, de `deg` autour de ses pieds, l'ancre dessus : ce qui tombe ne passe pas d'un coup de debout à couché. */
export function renversee(f: Frame, deg: number): Frame {
  const { albedo: A, geo: G, mat: M } = f.surface, R = 34, w = 2 * R + 1, a = deg * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), s = vide(w, w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const u = x - R, v = y - R, X = Math.round(u * c + v * n) + f.ax, Y = Math.round(v * c - u * n) + f.ay; if (X < 0 || Y < 0 || X >= A.w || Y >= A.h) continue; const j = (Y * A.w + X) * 4, i = (y * w + x) * 4; if (!A.data[j + 3]) continue;
    s.albedo.data.set(A.data.subarray(j, j + 4), i); s.mat.data.set(M.data.subarray(j, j + 4), i); const nx = G.data[j]! - 128, nz = G.data[j + 1]! - 128; s.geo.data.set([128 + nx * c + nz * n, 128 + nz * c - nx * n, Math.max(0, R - y), 255], i);
  }
  return { surface: s, ax: R, ay: R };
}

// ───── la trace ─────
const VUE = { w: 480, h: 270 };
/** Ce qui reste d'une ombre brûlée : sa dernière pose, prise dans la suie. */
export function empreinte(p: Puppet): DrawSprite | null {
  const e = SEUIL.screens.find(s => s.id === p.screenId)!, cam = { x: Math.round(p.x) - 240, y: e.y - 200 }, vu = new Uint8ClampedArray(VUE.w * VUE.h * 4);
  peindre({ cam, puppets: [{ ...p, alpha: 1, eyes: 0, echo: false }], screens: [e], time: 0 }, vu);
  const W = 90, H = 70, grain = (x: number, y: number) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); };
  const f = image(W, H, (x, z) => { const X = x - W / 2 + 240, Y = 199 - z, i = (Y * VUE.w + X) * 4; return vu[i]! > 90 && grain(x, z) > .16 + .5 * (z / H) ** 2 ? { c: grain(z, x) > .7 ? [52, 34, 44] : [24, 16, 30] } : null; });
  return { frame: f, x: Math.round(p.x), y: e.y + .5, z: p.z };
}
export const PORTE_X = (PLAN.porte.x0 + PLAN.porte.x1) / 2;
