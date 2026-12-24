/**
 * RECONNAISSANCE : « que verrait quelqu'un dans cette ombre ? ». Lit un masque binaire, rend une note 0..1.
 * Tout est en cellules à l'intérieur, en px à l'extérieur ; x et z sont relatifs au coin bas-gauche du rectangle échantillonné.
 */
import type { Light, PlacedObject, ShadowMask, ShadowQuery, ShapeMatch } from '../core/types';
import type { ShapeId } from '../levels/api';
import { castMask } from './shadowcast';
import { SHAPES, type SilhouetteDef } from './templates';

export interface LadderFit { /** bords extérieurs des montants réels, px */ x0: number; x1: number; /** bas de l'échelle réelle, px */ top: number; /** écart admis au raccord, px (défaut 9 : trois px sur la chaise ou sur la lampe, agrandis par la projection) */ tol?: number }
export interface MatchOptions {
  /** hauteur visible imposée, px */ minH?: number; maxH?: number;
  /** multiplie le seuil : < 1 = plus crédule, > 1 = plus méfiant */ strict?: number;
  /** pour `echelle` : doit prolonger exactement cette échelle réelle */ fit?: LadderFit;
}
/** Mieux que ShapeMatch : largeur visible, utile pour cadrer la lisière. */
export type Match = ShapeMatch & { widthPx: number };

/** Meilleure reconnaissance d'une silhouette, ou null si personne ne la verrait. */
export function matchShape(mask: ShadowMask, shape: ShapeId, cell: number, o: MatchOptions = {}): Match | null {
  const m = rateShape(mask, shape, cell, o); return m && m.score >= SHAPES[shape].threshold * (o.strict ?? 1) ? m : null;
}
/** Même recherche, sans seuil : pour les réactions intermédiaires (hésitation). null si rien n'en approche. */
export function rateShape(mask: ShadowMask, shape: ShapeId, cell: number, o: MatchOptions = {}): Match | null {
  const def = SHAPES[shape];
  if (def.kind === 'disc') return rateDisc(mask, cell, o);
  if (def.kind === 'ladder') return matchLadder(mask, cell, o);
  return rateSilhouette(mask, shape, def, cell, o);
}

// ───────────────────────── OUTILS ─────────────────────────
const at = (m: ShadowMask, c: number, r: number) => c >= 0 && r >= 0 && c < m.w && r < m.h ? m.bits[r * m.w + c]! : 0;

/** Distance approchée (chanfrein 1 - 1,41) de chaque cellule à la plus proche cellule valant `v`. Bordée d'une marge pour éviter tout test. */
function distanceTo(bits: Uint8Array, w: number, h: number, v: 0 | 1): Float32Array {
  const W = w + 2, d = new Float32Array(W * (h + 2)).fill(1e4), out = new Float32Array(w * h), D = Math.SQRT2;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (bits[r * w + c] === v) d[(r + 1) * W + c + 1] = 0;
  for (let r = 1; r <= h; r++) for (let n = r * W + 1, e = n + w; n < e; n++) { const b = d[n]!; if (b) d[n] = Math.min(b, d[n - 1]! + 1, d[n - W]! + 1, d[n - W - 1]! + D, d[n - W + 1]! + D); }
  for (let r = h; r >= 1; r--) for (let n = r * W + w, e = n - w; n > e; n--) { const b = d[n]!; if (b) d[n] = Math.min(b, d[n + 1]! + 1, d[n + W]! + 1, d[n + W + 1]! + D, d[n + W - 1]! + D); }
  for (let r = 0; r < h; r++) out.set(d.subarray((r + 1) * W + 1, (r + 1) * W + 1 + w), r * w);
  return out;
}

interface Blob { /** numéro dans la carte des étiquettes */ id: number; cells: number; /** cellules à la ligne r et au-dessus */ above: Int32Array; c0: number; c1: number; r0: number; r1: number; /** sommets locaux de la ligne de crête : [colonne, ligne] */ peaks: [number, number][] }
/** Taches connexes (8-voisins), de la plus grande à la plus petite, avec les sommets de leur crête. */
function blobs(m: ShadowMask, seen = new Uint16Array(m.w * m.h)): Blob[] {
  const out: Blob[] = [], stack: number[] = []; let id = 0;
  for (let s = 0; s < seen.length; s++) {
    if (!m.bits[s] || seen[s]) continue;
    const b: Blob = { id: ++id, cells: 0, above: new Int32Array(m.h + 1), c0: m.w, c1: 0, r0: m.h, r1: 0, peaks: [] }, crest = new Map<number, number>(); stack.push(s); seen[s] = id;
    while (stack.length) {
      const n = stack.pop()!, c = n % m.w, r = (n / m.w) | 0; b.cells++; b.above[r]!++;
      b.c0 = Math.min(b.c0, c); b.c1 = Math.max(b.c1, c); b.r0 = Math.min(b.r0, r); b.r1 = Math.max(b.r1, r); if ((crest.get(c) ?? -1) < r) crest.set(c, r);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const C = c + dc, R = r + dr; if (C < 0 || R < 0 || C >= m.w || R >= m.h) continue; const q = R * m.w + C; if (m.bits[q] && !seen[q]) { seen[q] = id; stack.push(q); } }
    }
    if (b.cells < 6) continue;
    for (let r = m.h - 1; r >= 0; r--) b.above[r] = b.above[r]! + b.above[r + 1]!;
    for (let c = b.c0; c <= b.c1;) {           // plateaux plus hauts que leurs deux côtés
      const h = crest.get(c)!; let e = c; while (e < b.c1 && crest.get(e + 1) === h) e++;
      if ((c === b.c0 || crest.get(c - 1)! < h) && (e === b.c1 || crest.get(e + 1)! < h)) b.peaks.push([(c + e) / 2, h]);
      c = e + 1;
    }
    b.peaks.sort((p, q) => q[1] - p[1]); out.push(b);
  }
  return out.sort((a, b) => b.cells - a.cells);
}

// ───────────────────────── SILHOUETTES ─────────────────────────
const TH = 56;                                     // hauteur d'un gabarit, en cellules
interface Template { w: number; h: number; pad: number; /** < 0 dedans, > 0 dehors, en fraction de hauteur */ sdf: Float32Array; area: number; tops: number[] /* abscisses des sommets */; mid: number }
const compiled = new Map<ShapeId, Template[]>();

function templates(shape: ShapeId, def: SilhouetteDef): Template[] {
  let list = compiled.get(shape); if (list) return list;
  let uid = 0;
  list = def.scenes.map(s => {
    const light: Light = { id: 'g', pos: { x: s.lamp[0], y: s.lamp[1], z: s.lamp[2] }, radius: 1e4, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true };
    const objects = s.objects.map(([model, x, y, z, yaw, flip]): PlacedObject => ({ uid: ++uid, model, pos: { x, y, z }, yaw, flip, castsShadow: true, visible: true }));
    const shoot = (rect: { x: number; y: number; w: number; h: number }, cell: number) => castMask({ light, objects, occluders: [], target: { kind: 'wall', y: 0, rect }, cell });
    const wide = shoot({ x: -120, y: 0, w: 240, h: 200 }, 1); let c0 = 1e9, c1 = 0, r0 = 1e9, r1 = 0;
    for (let r = 0; r < wide.h; r++) for (let c = 0; c < wide.w; c++) if (wide.bits[r * wide.w + c]) { c0 = Math.min(c0, c); c1 = Math.max(c1, c + 1); r0 = Math.min(r0, r); r1 = Math.max(r1, r + 1); }
    const cell = (r1 - r0) / TH, pad = TH >> 2, w = Math.ceil((c1 - c0) / cell) + pad * 2, h = TH + pad * 2;
    // le pied du gabarit est à la ligne `pad` ; rien n'est échantillonné dessous, sinon le sol compterait comme matière
    const m = shoot({ x: c0 - 120 - pad * cell, y: r0 - pad * cell, w: w * cell, h: h * cell }, cell); m.bits.fill(0, 0, pad * m.w);
    const out = distanceTo(m.bits, m.w, m.h, 1), inn = distanceTo(m.bits, m.w, m.h, 0), sdf = new Float32Array(m.w * m.h);
    for (let n = 0; n < sdf.length; n++) sdf[n] = (m.bits[n] ? -(inn[n]! - .5) : out[n]! - .5) / TH;
    let area = 0; for (const b of m.bits) area += b;
    const tops = blobs(m)[0]!.peaks.filter(p => p[1] > pad + TH * .92).map(p => p[0] + .5);
    return { w: m.w, h: m.h, pad, sdf, area, tops, mid: m.w / 2 };
  });
  compiled.set(shape, list); return list;
}
/** Prépare tous les gabarits pendant un chargement : le premier emploi de chacun coûterait sinon une image entière. */
export function prepareShapes() { for (const [shape, def] of Object.entries(SHAPES)) if (def.kind !== 'disc' && def.kind !== 'ladder') templates(shape as ShapeId, def); }

/** Première ligne au-dessus de l'ombre d'un appui large (table, margelle) qui mange le pied de la silhouette ; sinon 0. */
function support(m: ShadowMask, x: number, foot: number, H: number, w: number, clip: number): number {
  const l = Math.floor(x - w * .64), r = Math.floor(x + w * .64), c = Math.floor(x); let base = 0;
  for (let q = Math.max(0, Math.floor(foot)); q < foot + H * clip + 1; q++) { if (at(m, l, q) && at(m, r, q) && at(m, c, q)) base = q + 1; else break; }
  return base;
}
/**
 * Bord « inconnu » : là où l'ombre est tranchée par le cadre (sauf en bas) ou par la portée de la lampe. Une masse ainsi découpée
 * peut avoir n'importe quel contour par hasard ; une vraie silhouette tient entière dans la lumière.
 */
function rim(m: ShadowMask): [number, number][] {
  const out: [number, number][] = [], F = m.faded, dark = (c: number, r: number) => c < 0 || c >= m.w || r >= m.h || (r >= 0 && !!F && F[r * m.w + c] === 1);
  for (let r = 0; r < m.h; r++) for (let c = 0; c < m.w; c += F || r === m.h - 1 ? 1 : Math.max(1, m.w - 1)) if (at(m, c, r) && (dark(c - 1, r) || dark(c + 1, r) || dark(c, r + 1))) out.push([c, r]);
  return out;
}
/** Note d'un gabarit posé : x = colonne du milieu, foot = ligne du pied (peut être < 0), H = hauteur en cellules. */
function overlay(m: ShadowMask, near: Float32Array, t: Template, def: SilhouetteDef, blob: Blob, edge: [number, number][], x: number, foot: number, H: number, stride: number): number {
  const k = TH / H, tau = Math.max(def.slack, .7 / H), nb = def.bands.length - 1, bad = [0, 0, 0, 0, 0, 0], area = [0, 0, 0, 0, 0, 0];
  const c0 = Math.floor(x - t.mid / k), c1 = Math.ceil(x + (t.w - t.mid) / k), lo = def.grounded ? 0 : support(m, x, foot, H, (t.w - 2 * t.pad) / k, def.clip), r0 = Math.max(lo, Math.floor(foot - t.pad / k * .5)), r1 = Math.ceil(foot + H + t.pad / k * .5);
  let cut = 0, all = 0, read = 0, lost = 0; const hopeless = .7 * t.area / (k * k * stride * stride);
  for (let r = r0; r < r1; r += stride) {
    const ty = (r + .5 - foot) * k + t.pad, v = (ty - t.pad) / TH; if (ty < 0 || ty >= t.h) continue;
    let b = 0; while (b < nb - 1 && v > def.bands[b + 1]!) b++;
    const row = (ty | 0) * t.w;
    for (let c = c0; c < c1; c += stride) {
      const tx = (c + .5 - x) * k + t.mid; if (tx < 0 || tx >= t.w) continue;
      const sd = t.sdf[row + (tx | 0)]!, on = at(m, c, r);
      if (on && sd < tau) read++;
      if (sd < 0) { area[b]!++; if (!on) { const d = c >= 0 && c < m.w && r < m.h ? near[r * m.w + c]! / H : 1; const e = Math.min(1, Math.max(0, d - .5 / H) / tau); bad[b] = bad[b]! + e; lost += e; } }
      else if (on && sd < .12) { const e = Math.min(1, sd / tau) * (v < 0 ? .25 : 1); bad[b] = bad[b]! + e; lost += e; }   // sous le pied : un appui, à peine gênant
    }
    if (lost > hopeless) return 0;                 // déjà perdu : inutile de lire le reste
  }
  if (foot < lo) cut = (lo - foot) / H; if (cut > def.clip) return 0;
  let worst = 1, sum = 0; for (let b = 0; b < nb; b++) { all += area[b]!; sum += bad[b]!; if (area[b]) worst = Math.min(worst, 1 - bad[b]! / area[b]!); }
  if (!all) return 0;
  // ce qui tient à la silhouette sans en faire partie (au-dessus de son pied) la brouille
  const rest = (blob.above[Math.max(lo, Math.round(foot))]! / (stride * stride) - read) / all, lone = 1 - Math.max(0, Math.min(1, (rest - def.company) * 1.6));
  let torn = 0; for (const [c, r] of edge) { const tx = (c + .5 - x) * k + t.mid, ty = (r + .5 - foot) * k + t.pad; if (r >= lo && tx >= 0 && ty >= 0 && tx < t.w && ty < t.h && t.sdf[(ty | 0) * t.w + (tx | 0)]! < .06) torn++; }
  return Math.max(0, .5 * (1 - sum / all) + .5 * Math.max(0, worst)) * lone * Math.max(0, 1 - Math.max(0, torn / H - .08) * 2) * (1 - Math.max(0, cut - def.clip * .6));
}

function rateSilhouette(m: ShadowMask, shape: ShapeId, def: SilhouetteDef, cell: number, o: MatchOptions): Match | null {
  const list = blobs(m); if (!list.length) return null;
  const near = distanceTo(m.bits, m.w, m.h, 1), edge = rim(m); let best: Match | null = null;
  const minH = Math.max(10, def.minPx / cell, (o.minH ?? 0) / cell);
  const seeds: { s: number; t: Template; x: number; foot: number; H: number; blob: Blob }[] = [];
  for (const t of templates(shape, def)) {
    for (const blob of list.slice(0, 4)) {
      if (blob.cells < list[0]!.cells * .02) continue;
      for (const [pc, pr] of blob.peaks.slice(0, 4)) for (let H = minH; H < (pr + 1) * 1.45 + 2; H *= 1.13) {
        const foot = pr + 1 - H; if (-foot / H > def.clip) break; if (def.grounded && foot > H * .1 + 1) continue; if (o.maxH && pr + 1 - Math.max(0, foot) > o.maxH / cell + 1) break;
        const stride = Math.max(1, Math.round(H / 15));
        const xs = t.tops.map(q => pc + .5 + (t.mid - q) * H / TH); xs.push((blob.c0 + blob.c1 + 1) / 2);
        for (const x of xs) seeds.push({ s: overlay(m, near, t, def, blob, edge, x, foot, H, stride), t, x, foot, H, blob });
      }
    }
  }
  // on n'affine que les meilleurs départs, deux au plus par gabarit
  seeds.sort((p, q) => q.s - p.s); const used = new Map<Template, number>();
  for (const seed of seeds.slice(0, 16)) {
    const { t, blob } = seed, n = used.get(t) ?? 0; if (seed.s < .45 || seed.s < seeds[0]!.s - .15 || n >= 2 || (n === 0 && used.size > 2)) continue; used.set(t, n + 1);
    let { x, foot, H } = seed, step = Math.max(1, H * .05); const fine = Math.max(1, Math.round(H / 26));
    let s = overlay(m, near, t, def, blob, edge, x, foot, H, fine);
    while (step >= .4) {                           // descente par coordonnées
      let moved = false;
      for (const [dx, df, dh] of MOVES) {
        if (H + dh * step < minH * .97) continue;
        const q = overlay(m, near, t, def, blob, edge, x + dx * step, foot + df * step, H + dh * step, fine);
        if (q > s + 1e-3) { s = q; x += dx * step; foot += df * step; H += dh * step; moved = true; }
      }
      if (!moved) step /= 2;
    }
    const bottom = Math.max(0, foot), vis = (foot + H - bottom) * cell;
    if ((def.grounded && foot > H * .1 + 1) || (o.minH && vis < o.minH) || (o.maxH && vis > o.maxH)) continue;
    if (!best || s > best.score) best = { score: s, scale: H * cell / TH, x: x * cell, z: bottom * cell, heightPx: vis, widthPx: (t.w - 2 * t.pad) * H / TH * cell };
  }
  // rien ne valait la peine d'être affiné : on rend quand même l'à-peu-près le moins mauvais
  if (!best && seeds[0] && seeds[0].s > .15) { const { s, t, x, foot, H } = seeds[0], z = Math.max(0, foot); best = { score: s, scale: H * cell / TH, x: x * cell, z: z * cell, heightPx: (foot + H - z) * cell, widthPx: (t.w - 2 * t.pad) * H / TH * cell }; }
  return best;
}
const MOVES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 1], [0, 1, -1]] as const;

// ───────────────────────── DISQUE ─────────────────────────
/** Un cercle dont le bord est net sur presque tout son tour ; un appui peut le toucher dessous, le sol peut en couper un peu. */
function rateDisc(m: ShadowMask, cell: number, o: MatchOptions): Match | null {
  const list = blobs(m); if (!list.length) return null; let best: Match | null = null;
  const small = Math.max(5 / cell, 2.8);                         // plus petit que la balle collée au mur : personne ne le remarque
  const N = 40, dirs = Array.from({ length: N }, (_, i) => [Math.cos(i * 2 * Math.PI / N), Math.sin(i * 2 * Math.PI / N)] as const);
  const rate = (x: number, z: number, r: number) => {
    const e = Math.max(.9, r * .1); let ok = 0, seen = 0, all = 0;
    for (const [c, s] of dirs) {
      if (s < -.77) continue;                                                  // le dessous : un appui a le droit d'y toucher
      all++; if (z + s * r < 0) continue; seen++;                              // coupé par le sol
      const X = Math.floor(x + c * (r + e)), Z = Math.max(0, Math.floor(z + s * (r + e)));
      if (X < 0 || X >= m.w || Z >= m.h) continue;                             // bord du cadre : on ne sait pas si l'ombre s'arrête là
      if (!at(m, X, Z) && at(m, Math.floor(x + c * (r - e)), Math.max(0, Math.floor(z + s * (r - e))))) ok++;
    }
    for (const k of [.35, .7]) for (let i = 0; i < N; i += 4) { const zz = z + dirs[i]![1] * r * k; if (zz >= 0 && !at(m, Math.floor(x + dirs[i]![0] * r * k), Math.floor(zz))) return 0; }
    return Math.max(0, 1 - 2 * (1 - ok / seen)) * Math.min(1, Math.max(0, seen / all - .62) * 5);
  };
  /** plein à l'intérieur, vide juste autour : un bout de branche ou un col n'est rond que de loin */
  const round = (x: number, z: number, r: number) => {
    let inn = 0, on = 0, out = 0, spill = 0;
    for (let q = Math.max(0, Math.floor(z - r * .64)); q < z + r + 2; q++) for (let c = Math.floor(x - r - 2); c < x + r + 2; c++) {
      const d = Math.hypot(c + .5 - x, q + .5 - z) - r, v = at(m, c, q); if (d < -.4) { inn++; on += v; } else if (d > .7 && d < 1.8) { out++; spill += v; }
    }
    return Math.max(0, Math.min(1, (on / inn - .84) / .1)) * Math.max(0, Math.min(1, 1 - (spill / Math.max(1, out) - .08) * 4));
  };
  for (const b of list.slice(0, 6)) for (const [pc, pr] of b.peaks.slice(0, 5)) for (let r = small; r < Math.min(m.h, m.w) * .5; r *= 1.07) {
    const top = pr + 1; if (top < r * .95) break;
    let x = pc + .5, z = top - r, R = r, s = rate(x, z, R); if (s < .2) continue;
    for (let step = 1; step >= .25; step /= 2) for (const [dx, dz, dr] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) { if (R + dr * step < small) continue; const q = rate(x + dx * step, z + dz * step, R + dr * step); if (q > s) { s = q; x += dx * step; z += dz * step; R += dr * step; } }
    const bottom = Math.max(0, z - R), vis = (z + R - bottom) * cell;
    if ((o.minH && vis < o.minH) || (o.maxH && vis > o.maxH)) continue;
    s *= round(x, z, R); if (s < .1) continue;
    if (!best || s > best.score + 1e-6) best = { score: s, scale: R * cell / 5, x: x * cell, z: bottom * cell, heightPx: vis, widthPx: 2 * R * cell };
  }
  return best;
}

// ───────────────────────── ÉCHELLE ─────────────────────────
/** Deux montants continus, des jours entre au moins trois barreaux, rien qui déborde. */
export function matchLadder(m: ShadowMask, cell: number, o: MatchOptions = {}): Match | null {
  // plus longue course verticale de chaque colonne (un trou d'une cellule est pardonné)
  const run = new Int32Array(m.w), lo = new Int32Array(m.w), hi = new Int32Array(m.w); let longest = 0;
  for (let c = 0; c < m.w; c++) {
    let start = -1, last = -1;
    for (let r = 0; r <= m.h; r++) {
      if (r < m.h && at(m, c, r)) { if (start < 0) start = r; last = r; continue; }
      if (start >= 0 && (r === m.h || r - last > 1)) { if (last - start + 1 > run[c]!) { run[c] = last - start + 1; lo[c] = start; hi[c] = last + 1; } start = -1; }
    }
    longest = Math.max(longest, run[c]!);
  }
  let best: Match | null = null;
  for (let a = 0; a < m.w; a++) {
    if (run[a]! < longest * .5 || run[a]! * cell < 24 || (a > 0 && run[a - 1]! >= run[a]! * .8)) continue;         // bord gauche d'un montant
    const need = run[a]! * .8; let a1 = a; while (a1 + 1 < m.w && run[a1 + 1]! >= need) a1++;
    for (let b = a1 + 2; b < m.w; b++) {
      if (run[b]! < need) continue; let b1 = b; while (b1 + 1 < m.w && run[b1 + 1]! >= need) b1++;
      const s = rateRails(m, a, a1, b, b1, lo, hi, cell, o); if (s && (!best || s.score > best.score)) best = s; b = b1 + 1;
    }
  }
  return best;
}

function rateRails(m: ShadowMask, a: number, a1: number, b: number, b1: number, lo: Int32Array, hi: Int32Array, cell: number, o: MatchOptions): Match | null {
  const span = b1 - a + 1, inner = b - a1 - 1; if (inner * cell < 6) return null;
  let z0 = 0, z1 = 1e9; for (const c of [Math.round((a + a1) / 2), Math.round((b + b1) / 2)]) { z0 = Math.max(z0, lo[c]!); z1 = Math.min(z1, hi[c]!); }
  const H = z1 - z0; if (H < span * .9) return null;
  const lin = (v: number, bad: number, good: number) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));
  // cinq colonnes entre les montants, lues de bas en haut : barreaux et jours doivent alterner (même un peu penchés)
  const reads = [.1, .3, .5, .7, .9].map(f => {
    const c = a1 + 1 + Math.min(inner - 1, Math.floor(f * inner)); let rungs = 0, gaps = 0, open = 0, len = 0, longest = 0, prev = -1;
    for (let r = z0; r < z1; r++) { const v = at(m, c, r); if (v !== prev) { if (v) rungs++; else gaps++; len = 0; prev = v; } len++; if (!v) { open++; longest = Math.max(longest, len); } }
    return Math.min(lin(rungs, 1, 4), lin(gaps, 1, 4)) * lin(open / H, .12, .32) * lin(longest / span, 1.1, .75);
  }).sort((p, q) => p - q);
  let dirty = 0; const side = Math.max(1, Math.round(span * .14));
  for (let r = z0; r < z1; r++) for (let q = 1; q <= side; q++) dirty += at(m, a - 1 - q, r) + at(m, b1 + 1 + q, r);
  let score = (reads[1]! + reads[2]!) / 2 * lin(dirty / (2 * side * H), .4, .1) * lin(H / span, .8, 1.3) * lin(inner / span, .3, .42);
  if (o.fit) {
    // la note glisse vers zéro autour de la tolérance : la lisière peut frémir quand on approche du bon raccord
    const t = o.fit.tol ?? 9, side = Math.max(Math.abs(a * cell - o.fit.x0), Math.abs((b1 + 1) * cell - o.fit.x1)), short = Math.max(0, o.fit.top - z1 * cell), lift = Math.max(0, z0 * cell - cell);
    score *= lin(Math.max(side, short, lift) - cell / 2, t * 1.75, t * .5);
  }
  const height = H * cell; if ((o.minH && height < o.minH) || (o.maxH && height > o.maxH)) return null;
  return { score, scale: span * cell / 10, x: (a + b1 + 1) / 2 * cell, z: z0 * cell, heightPx: height, widthPx: span * cell };
}

// ───────────────────────── PONT ─────────────────────────
export interface BridgeStats { /** 0..1 : part du corridor franchie d'un seul tenant depuis une berge ; plafonnée à 0,6 si ce n'est pas un pont à barreaux */ coverage: number; planks: number; gaps: number; longestGap: number }
/** marge latérale échantillonnée, plus grand jour enjambable, largeur minimale entre bords extérieurs (px) */
const SIDE = 64, HOLE = 28, NARROW = 12;

/**
 * Une ombre au sol qui relie les deux berges : deux montants continus, et entre eux des barreaux et des jours qui alternent.
 * Une masse pleine ressemble à un trou, des rayons sans barreau à une grille : aucun témoin n'y voit un pont.
 * L'ombre peut être de biais ou décentrée, du moment que son milieu reste dans le corridor.
 */
export function bridgeStats(q: ShadowQuery, dir: 'x' | 'y'): BridgeStats {
  const R = q.target.rect, along = dir === 'x', wide = along ? { x: R.x, y: R.y - SIDE, w: R.w, h: R.h + 2 * SIDE } : { x: R.x - SIDE, y: R.y, w: R.w + 2 * SIDE, h: R.h };
  const m = castMask({ ...q, target: { kind: 'floor', rect: wide } }), label = new Uint16Array(m.w * m.h), list = blobs(m, label);
  const n = along ? m.w : m.h, k = along ? m.h : m.w, reach = (along ? R.h : R.w) / 2 / q.cell, main = list[0]?.id ?? 0;
  // ouverture de chaque tranche entre les bords extérieurs de l'ombre ; -1 : rien, trop étroit ou hors du corridor
  // un bord qui saute d'une tranche à l'autre n'est pas un montant ; des trous d'épingle ne font pas un jour
  const open: number[] = []; let a0 = -1, b0 = -1;
  for (let s = 0; s < n; s++) {
    let a = -1, b = -1, on = 0, hole = 0; for (let l = 0; l < k; l++) if (main && label[along ? l * m.w + s : s * m.w + l] === main) { if (a < 0) a = l; else hole = Math.max(hole, l - b - 1); b = l; on++; }
    const wide = b - a + 1, jump = a0 >= 0 && a >= 0 && Math.max(Math.abs(a - a0), Math.abs(b - b0)) > 2; a0 = a; b0 = b;
    open.push(a < 0 || jump || wide * q.cell < NARROW || Math.abs((a + b + 1) / 2 - k / 2) > reach ? -1 : hole / wide < .09 ? 0 : 1 - on / wide);
  }
  const kind: (0 | 1 | -1)[] = []; for (const f of open) { const was = kind[kind.length - 1] ?? -1; kind.push(f < 0 ? -1 : f <= .06 ? 1 : f >= .14 || was < 0 ? 0 : was); }
  // on compte les barreaux et les jours d'au moins 3 px ; un barreau plus mince n'est qu'un croisement de fils
  const min = Math.ceil(3 / q.cell); let planks = 0, gaps = 0, longestGap = 0;
  for (let s = 0, e; s < n; s = e) {
    e = s; while (e < n && kind[e] === kind[s]) e++;
    if (kind[s] === 1 && e - s < min && s > 0 && e < n) kind.fill(0, s, e); else if (kind[s] === 1) planks++; else if (kind[s] === 0 && e - s >= min) gaps++;
  }
  for (let s = 0, len = 0; s < n; s++) { len = kind[s] === 1 ? 0 : len + 1; longestGap = Math.max(longestGap, len * q.cell); }
  // depuis une berge : jusqu'où va-t-on sans quitter les montants ni sauter un jour trop grand
  const walk = (from: number, step: number) => { let hole = 0, last = 0; for (let i = 0, s = from; i < n; i++, s += step) { if (kind[s] === -1) break; if (kind[s]) { hole = 0; last = i + 1; } else if (++hole * q.cell > HOLE) break; else if (i === n - 1) last = n; } return last / n; };
  let coverage = Math.max(walk(0, 1), walk(n - 1, -1)); if (planks < 1 || gaps < 1 || planks + gaps < 3) coverage = Math.min(coverage, .6);
  return { coverage, planks, gaps, longestGap };
}
/** Part 0..1 du corridor réellement franchissable, voir bridgeStats. Vaut 1 seulement de berge à berge. */
export const bridgeCoverage = (q: ShadowQuery, dir: 'x' | 'y'): number => bridgeStats(q, dir).coverage;
