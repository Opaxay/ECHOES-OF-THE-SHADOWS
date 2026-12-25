/**
 * IMAGES COMPOSÉES : deux lampes, un seul objet, deux ombres qui racontent quelque chose ensemble. Fonctions pures.
 * On lit UN MASQUE PAR LAMPE : là où les ombres se chevauchent, l'image commune n'a plus de contour, mais l'oeil, lui, sépare encore les deux gris.
 */
import type { Rect, ShadowMask } from '../core/types';
import type { ShapeId } from '../levels/api';
import { rateShape, type Match } from './shadowmatch';
import { SHAPES } from './templates';

type Range = readonly [min: number, max: number];
/** `b` par rapport à `a`, tout en fraction de la hauteur de `a`. `side` est une distance sans signe ; `foot`, le pied de b au-dessus de celui de a. */
interface PairDef { kind: 'pair'; a: ShapeId; b: ShapeId; size: Range; side: Range; foot: Range }
/** un jour rectangulaire fermé par l'ombre, et une vraie flamme dedans ; côtés en px */
interface WindowDef { kind: 'window'; w: Range; h: Range; /** part du rectangle réellement claire */ full: number; /** px entre la flamme et le bord */ margin: number }

export const SCENES = {
  /** le même pantin deux fois : le petit perché sur les épaules du grand */
  sur_les_epaules: { kind: 'pair', a: 'marionnette', b: 'marionnette', size: [.38, .84], side: [-1, .24], foot: [.42, .86] },
  /** les deux, bien séparés. Plus haut et plus petit = plus loin, comme dans tous les théâtres d'ombres */
  grand_et_petit: { kind: 'pair', a: 'marionnette', b: 'marionnette', size: [.3, .84], side: [.44, 4], foot: [-.1, .95] },
  /** deux ronds égaux côte à côte, tirés d'un seul cerceau */
  deux_pareils: { kind: 'pair', a: 'disque', b: 'disque', size: [.86, 1.14], side: [1.05, 9], foot: [-.25, .25] },
  fenetre_allumee: { kind: 'window', w: [24, 90], h: [18, 80], full: .84, margin: 4 },
} as const satisfies Record<string, PairDef | WindowDef>;
export type SceneId = keyof typeof SCENES;

export interface SceneView {
  /** même cadre et même cellule pour toutes les lampes */
  rect: Rect; cell: number;
  /** une entrée par lampe allumée ; `flame` : où l'on voit la flamme sur l'écran, voir `onScreen` */
  lamps: { id: string; mask: ShadowMask; flame: { x: number; z: number } }[];
}
/** x et z au monde. `a` : le grand (ou l'ouverture), `b` : le petit (ou la flamme). `score` atteint 1 au centre des tolérances, 0 à leur bord. */
export interface SceneMatch { score: number; a: { x: number; z: number; w: number; h: number; lamp: string }; b: { x: number; z: number; w: number; h: number; lamp: string } }

/** Le point de l'écran devant lequel on voit une flamme : à l'image, y - z est la ligne (plan de l'écran : `y`). */
export const onScreen = (flame: { x: number; y: number; z: number }, y: number) => ({ x: flame.x, z: flame.z - (flame.y - y) });

/** 1 tant qu'on est bien dedans, puis 0 au bord, sur `soft` */
const inside = (v: number, [a, b]: Range, soft: number) => Math.max(0, Math.min(1, Math.min(v - a, b - v) / soft + .5));

/** L'image composée, ou null si l'on ne la verrait pas. `strict` multiplie le seuil des silhouettes, comme dans findShape. */
export function matchScene(id: SceneId, view: SceneView, strict = 1): SceneMatch | null {
  const def: PairDef | WindowDef = SCENES[id]; return def.kind === 'pair' ? pair(def, view, strict) : window(def, view);
}

function pair(def: PairDef, { rect, cell, lamps }: SceneView, strict: number): SceneMatch | null {
  const read = (shape: ShapeId) => lamps.map(l => { const m = rateShape(l.mask, shape, cell); return m && m.score >= SHAPES[shape].threshold * strict ? m : null; });
  const A = read(def.a), B = def.b === def.a ? A : read(def.b); let best: SceneMatch | null = null;
  A.forEach((a, i) => B.forEach((b, j) => {
    if (i === j || !a || !b || (def.a === def.b && b.heightPx > a.heightPx * 1.0001)) return;
    const H = a.heightPx, k = inside(b.heightPx / H, def.size, .08) * inside(Math.abs(b.x - a.x) / H, def.side, .06) * inside((b.z - a.z) / H, def.foot, .08); if (k <= 0) return;
    const box = (m: Match, n: number) => ({ x: rect.x + m.x, z: rect.y + m.z, w: m.widthPx, h: m.heightPx, lamp: lamps[n]!.id }), score = k * Math.min(a.score, b.score);
    if (!best || score > best.score) best = { score, a: box(a, i), b: box(b, j) };
  }));
  return best;
}

function window(def: WindowDef, { rect, cell, lamps }: SceneView): SceneMatch | null {
  let best: SceneMatch | null = null;
  for (const frame of lamps) {
    const { w, h } = frame.mask, dark = closed(frame.mask);
    for (const lit of lamps) {
      if (lit === frame) continue; const c = Math.floor((lit.flame.x - rect.x) / cell), r = Math.floor((lit.flame.z - rect.y) / cell); if (c < 0 || r < 0 || c >= w || r >= h || dark[r * w + c]) continue;
      // la clarté autour de la flamme : fermée de tous côtés, ou ce n'est pas une fenêtre
      const seen = new Uint8Array(w * h), stack = [r * w + c]; seen[stack[0]!] = 1; let n = 0, c0 = w, c1 = 0, r0 = h, r1 = 0, open = false;
      while (stack.length) {
        const q = stack.pop()!, x = q % w, y = (q / w) | 0; n++; c0 = Math.min(c0, x); c1 = Math.max(c1, x); r0 = Math.min(r0, y); r1 = Math.max(r1, y); if (!x || !y || x === w - 1 || y === h - 1) { open = true; break; }
        for (const t of [q - 1, q + 1, q - w, q + w]) if (!dark[t] && !seen[t]) { seen[t] = 1; stack.push(t); }
      }
      if (open) continue; const W = (c1 - c0 + 1) * cell, H = (r1 - r0 + 1) * cell, full = n * cell * cell / (W * H), x0 = rect.x + c0 * cell, z0 = rect.y + r0 * cell, { x, z } = lit.flame;
      if (W < def.w[0] || W > def.w[1] || H < def.h[0] || H > def.h[1] || full < def.full) continue;
      const near = Math.min(x - x0, x0 + W - x, z - z0, z0 + H - z) - def.margin; if (near < 0) continue;
      const score = Math.min(1, .5 + near / 12) * Math.min(1, .5 + (full - def.full) * 5); if (!best || score > best.score) best = { score, a: { x: x0 + W / 2, z: z0, w: W, h: H, lamp: frame.id }, b: { x, z, w: 0, h: 0, lamp: lit.id } };
    }
  }
  return best;
}
/** L'ombre, ses fentes de deux cellules bouchées : un jour entre deux objets mal joints n'ouvre pas la fenêtre. Hors de portée de la lampe compte comme clair. */
function closed({ w, h, bits }: ShadowMask): Uint8Array {
  const grow = (src: Uint8Array, v: 0 | 1) => { const out = src.slice(); for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const n = r * w + c; if (src[n] !== v && ((c > 0 && src[n - 1] === v) || (c < w - 1 && src[n + 1] === v) || (r > 0 && src[n - w] === v) || (r < h - 1 && src[n + w] === v))) out[n] = v; } return out; };
  return grow(grow(bits, 1), 0);
}

// ───────────────────────── UNE OMBRE QUI AVANCE ─────────────────────────
/** Réglages de la croyance dans une ombre en mouvement. Longueurs en fraction de la hauteur de l'ombre au départ. */
export const MARCHE = { /** s à la montrer, arrêts compris */ duree: 4, /** ce qui fait un retour entier : grandir d'autant, ou glisser d'autant, ou un peu des deux */ grandir: .3, glisser: 1.2,
  /** saut entre deux lectures au-delà duquel on perd le fil */ saut: .3, /** s sans la voir, tolérées */ absence: .5, /** recul de taille admis : la main tremble */ recul: .09 };
/** Elle avance, elle ne rapetisse pas, on ne la perd jamais. À nourrir à chaque lecture ; `vu` 0..1 monte tant qu'on y croit, `perdu` n'est vrai que la lecture où l'on n'y croit plus. */
export class Approche {
  vu = 0; perdu = false; private h0 = 0; private h = 0; private max = 0; private x0 = 0; private at = { x: 0, z: 0, h: 0 }; private t = 0; private gone = 0;
  update(m: { x: number; z: number; h: number } | null, dt: number): number {
    this.perdu = false;
    if (!m) { this.gone += dt; if (this.h0 && this.gone > MARCHE.absence) this.lose(); return this.vu; }
    if (!this.h0) { this.h0 = this.h = this.max = m.h; this.x0 = m.x; this.at = m; this.gone = 0; return this.vu; }
    // la mesure tremble d'une cellule ou deux : on juge la taille lissée
    this.h += (m.h - this.h) * Math.min(1, dt * 4);
    if (Math.hypot(m.x - this.at.x, m.z - this.at.z, m.h - this.at.h) > MARCHE.saut * this.at.h || this.h < this.max * (1 - MARCHE.recul)) { this.lose(); return 0; }
    this.t += dt + this.gone; this.gone = 0; this.at = m; this.max = Math.max(this.max, this.h);
    const chemin = (this.max / this.h0 - 1) / MARCHE.grandir + Math.abs(m.x - this.x0) / (this.h0 * MARCHE.glisser);
    return this.vu = Math.max(this.vu, Math.min(1, this.t / MARCHE.duree, chemin));
  }
  private lose() { this.vu = this.h0 = this.t = this.gone = 0; this.perdu = true; }
}

// ───────────────────────── UNE OMBRE QUI VOLE ─────────────────────────
/** px au mur : ce que le milieu de la voile doit monter et traverser pendant que la lampe passe, l'altitude de la queue, et la part du passage où l'on doit reconnaître l'ombre. */
export const VOL_PLEIN = { monter: 34, glisser: 60, altitude: 20, vue: .8 };
/** Un passage de lampe : une entrée par lecture (x, pied et hauteur de l'ombre), null quand on ne l'a pas reconnue. 1 = elle a volé ; en dessous, le plus gros manque. */
export function flight(track: readonly ({ x: number; z: number; h: number } | null)[]): number {
  const seen = track.filter(p => p !== null); if (seen.length < 3) return 0;
  // monter compte depuis le plus bas déjà vu : une ombre qui ne fait que redescendre n'a pas d'envol
  let low = Infinity, rise = 0, a = Infinity, b = -Infinity, tail = Infinity; for (const p of seen) { const c = p.z + p.h * .7; low = Math.min(low, c); rise = Math.max(rise, c - low); a = Math.min(a, p.x); b = Math.max(b, p.x); tail = Math.min(tail, p.z); }
  return Math.min(1, rise / VOL_PLEIN.monter, (b - a) / VOL_PLEIN.glisser, tail / VOL_PLEIN.altitude, seen.length / track.length / VOL_PLEIN.vue);
}
