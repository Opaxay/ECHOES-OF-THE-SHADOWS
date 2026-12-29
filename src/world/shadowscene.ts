/**
 * IMAGES COMPOSÉES : deux lampes, un seul objet, deux ombres qui racontent quelque chose ensemble. Fonctions pures.
 * On lit UN MASQUE PAR LAMPE : là où les ombres se chevauchent, l'image commune n'a plus de contour, mais l'oeil, lui, sépare encore les deux gris.
 */
import { CHASSIS, PETIT } from '../art/models/theatre';
import type { Light, PlacedObject, Rect, ShadowMask } from '../core/types';
import type { ShapeId } from '../levels/api';
import { rateShape, type Match } from './shadowmatch';
import { SHAPES } from './templates';

type Range = readonly [min: number, max: number];
/** `b` par rapport à `a`, tout en fraction de la hauteur de `a`. `side` est une distance sans signe ; `foot`, le pied de b au-dessus de celui de a. */
interface PairDef { kind: 'pair'; a: ShapeId; b: ShapeId; size: Range; side: Range; foot: Range }

export const SCENES = {
  /** le même pantin deux fois : le petit perché sur les épaules du grand */
  sur_les_epaules: { kind: 'pair', a: 'marionnette', b: 'marionnette', size: [.38, .84], side: [-1, .24], foot: [.42, .86] },
  /** les deux, bien séparés. Plus haut et plus petit = plus loin, comme dans tous les théâtres d'ombres */
  grand_et_petit: { kind: 'pair', a: 'marionnette', b: 'marionnette', size: [.3, .84], side: [.44, 4], foot: [-.1, .95] },
  /** deux ronds égaux côte à côte, tirés d'un seul cerceau */
  deux_pareils: { kind: 'pair', a: 'disque', b: 'disque', size: [.86, 1.14], side: [1.05, 9], foot: [-.25, .25] },
} as const satisfies Record<string, PairDef>;
export type SceneId = keyof typeof SCENES;

export interface SceneView {
  /** même cadre et même cellule pour toutes les lampes */
  rect: Rect; cell: number;
  /** une entrée par lampe allumée ; `flame` : où l'on voit la flamme sur l'écran, voir `onScreen` */
  lamps: { id: string; mask: ShadowMask; flame: { x: number; z: number } }[];
}
/** x et z au monde. `a` : le grand, `b` : le petit. `score` atteint 1 au centre des tolérances, 0 à leur bord. */
export interface SceneMatch { score: number; a: { x: number; z: number; w: number; h: number; lamp: string }; b: { x: number; z: number; w: number; h: number; lamp: string } }

/** Le point de l'écran devant lequel on voit une flamme : à l'image, y - z est la ligne (plan de l'écran : `y`). */
export const onScreen = (flame: { x: number; y: number; z: number }, y: number) => ({ x: flame.x, z: flame.z - (flame.y - y) });

/** 1 tant qu'on est bien dedans, puis 0 au bord, sur `soft` */
const inside = (v: number, [a, b]: Range, soft: number) => Math.max(0, Math.min(1, Math.min(v - a, b - v) / soft + .5));

/** L'image composée, ou null si l'on ne la verrait pas. `strict` multiplie le seuil des silhouettes, comme dans findShape. */
export function matchScene(id: SceneId, view: SceneView, strict = 1): SceneMatch | null {
  return pair(SCENES[id], view, strict);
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

// ───────────────────────── SUR SES ÉPAULES ─────────────────────────
/** Le petit au bout de sa tige, l'homme un genou à terre. Large exprès : on joue avec deux ombres, on ne passe pas un examen. px sur la toile. */
export const EPAULES = { /** hauteur des épaules de l'homme agenouillé */ z: 44, /** écart admis, de part et d'autre */ large: 13, bas: 13, haut: 14, /** le petit, chapeau compris */ min: 34, max: 68, /** note à partir de laquelle on le reconnaît, tout près d'une autre ombre */ net: .6, /** au-delà, l'homme ne le sent plus venir */ sent: 70 };
/** Où tombe l'ombre du petit : son pied, sa taille. Un calcul, pas une lecture : elle ne tremble pas, et vaut à chaque image. null : aucune, ou de travers. */
export function ombreDuPetit(o: PlacedObject, lampe: Pick<Light, 'pos'>, mur: number): { x: number; z: number; h: number } | null {
  const a = lampe.pos.y - o.pos.y, d = o.yaw % 8; if (!o.castsShadow || o.flip !== 0 || a < 8 || o.pos.y <= mur || (d > 2 && d < 6)) return null;
  const k = (lampe.pos.y - mur) / a, l = lampe.pos; return { x: l.x + (o.pos.x - l.x) * k, z: l.z + (o.pos.z + PETIT.pied - l.z) * k, h: PETIT.haut * k };
}
/** `dx`, `dz` : ce qui sépare ses pieds des épaules (> 0 : trop à droite, trop haut). `pres` 0..1 : ce que l'homme sent venir, pour pencher la tête. `juste` : il y est, et ça se voit. */
export interface Perche { x: number; z: number; h: number; dx: number; dz: number; pres: number; juste: boolean }
/** `mask` : l'ombre de cette lampe-là, à relire dix fois par seconde (null entre deux : on suit sans juger). `x`, `z` : le milieu de ses épaules, au monde. */
export function surSesEpaules(o: PlacedObject, lampe: Pick<Light, 'pos'>, mur: number, homme: { x: number; z?: number }, vue: { mask: ShadowMask; rect: Rect; cell: number } | null): Perche | null {
  const p = ombreDuPetit(o, lampe, mur); if (!p) return null; const E = EPAULES, dx = p.x - homme.x, dz = p.z - (homme.z ?? E.z), pres = Math.max(0, 1 - Math.max(0, Math.hypot(dx, dz) - E.large) / E.sent);
  const la = Math.abs(dx) <= E.large && dz >= -E.bas && dz <= E.haut && p.h >= E.min && p.h <= E.max, m = la && vue ? rateShape(vue.mask, 'marionnette', vue.cell) : null;
  // reconnu, et reconnu LÀ : pas une autre ombre plus loin
  return { ...p, dx, dz, pres, juste: !!m && m.score >= E.net && Math.abs(vue!.rect.x + m.x - p.x) < 9 && Math.abs(vue!.rect.y + m.z - p.z) < 14 };
}

// ───────────────────────── LA FENÊTRE DE DÉCOR ─────────────────────────
/** px sur la toile. Large : on règle une ombre avec ses pieds, parfois avec un stick. `petit`, `grand` : la taille, en fraction de celle qu'il faut. `flamme` : à tant de px des carreaux, elle est dedans. `sent` : d'où l'on commence à la sentir venir. */
export const FENETRE = { cote: 16, haut: 17, petit: .78, grand: 1.36, flamme: 14, sent: 64 } as const;
export interface Ouverture { /** milieu, bas, largeur, hauteur du jour */ x: number; z: number; w: number; h: number; /** debout et de face */ droit: boolean }
/** Où tombe le jour du châssis. Un calcul, pas une lecture : il ne tremble pas. null : aucune ombre. */
export function ombreDuChassis(o: PlacedObject, lampe: Pick<Light, 'pos'>, mur: number): Ouverture | null {
  const a = lampe.pos.y - o.pos.y, d = o.yaw % 8; if (!o.castsShadow || a < 6 || o.pos.y <= mur + 2) return null;
  const k = (lampe.pos.y - mur) / a, l = lampe.pos; return { x: l.x + (o.pos.x - l.x) * k, z: l.z + (o.pos.z + CHASSIS.z - l.z) * k, w: CHASSIS.demi * 2 * k * Math.abs(Math.cos(o.yaw * Math.PI / 8)), h: CHASSIS.haut * k, droit: o.flip === 0 && (d < 2 || d > 6) };
}
/** Ce qui cloche, une seule chose à la fois, la plus grosse. `cote` : à côté, ou trop bas. null : elle est juste. */
export type Faute = 'travers' | 'petite' | 'grande' | 'cote';
/** `pres` 0..1 : de combien on en est près ; 1, elle y est. */
export function jugerFenetre(p: Ouverture, m: { x: number; z: number; h: number }): { faute: Faute | null; pres: number } {
  const F = FENETRE, r = p.h / m.h, taille = Math.log(r) / Math.log(r < 1 ? F.petit : F.grand), place = Math.max(Math.abs(p.x - m.x) / F.cote, Math.abs(p.z + p.h / 2 - m.z - m.h / 2) / F.haut), pire = Math.max(taille, place);
  return { faute: !p.droit ? 'travers' : pire <= 1 ? null : taille > place ? (r < 1 ? 'petite' : 'grande') : 'cote', pres: Math.max(0, Math.min(1, 1 - (pire - 1) / 3)) * (p.droit ? 1 : .4) };
}
/** Une flamme vue contre les carreaux. `d` : px qui l'en séparent ; `bas` : il ne lui manque que de la hauteur. */
export function flammeDans(flamme: { x: number; y: number; z: number }, mur: number, m: { x: number; z: number; w: number; h: number }): { x: number; z: number; d: number; dedans: boolean; bas: boolean } {
  const { x, z } = onScreen(flamme, mur), dx = Math.max(0, Math.abs(x - m.x) - m.w / 2), dz = Math.max(0, m.z - z, z - m.z - m.h), d = Math.hypot(dx, dz); return { x, z, d, dedans: d <= FENETRE.flamme, bas: d > FENETRE.flamme && z < m.z && dx <= FENETRE.flamme && z > m.z - 46 };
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
