/**
 * SOLVEUR D'ÉNIGMES : prouve que chaque construction est faisable dans les vraies salles, mesure sa marge, cherche les fausses solutions.
 *   npx tsx tools/solve.ts [nom d'énigme] [nombre de tirages]
 * Les résultats retenus sont recopiés dans docs/SOLUTIONS.md.
 */
import { MODELS } from '../src/art/models';
import { NICHE, TAS_LAMP } from '../src/art/models/tas';
import type { Flip, ItemId, Light, PlacedObject, PropId, Rect, RoomDef, ShadowMask } from '../src/core/types';
import type { ShapeId } from '../src/levels/api';
import { COUR, PLAN as COUR_PLAN } from '../src/levels/cour.room';
import { LAVOIR, LAVOIR_GEO } from '../src/levels/lavoir.room';
import { PUITS, PUITS_GEO } from '../src/levels/puits.room';
import { PLAN, SEUIL } from '../src/levels/seuil.room';
import { inPoly } from '../src/world/geom';
import { topAt } from '../src/world/items';
import { FLAME, LANTERN } from '../src/world/lantern';
import { bridgeStats, castMask, rateShape, type MatchOptions } from '../src/world/shadowmask';
import { SHAPES } from '../src/world/templates';

const CELL = 2;                                       // comme src/world/beliefs.ts
type Model = ItemId | PropId;
/** Une pièce : posée au sol ou sur le plus haut appui sous elle ; z imposé si `z` est donné. */
interface Piece { m: Model; x: number; y: number; yaw: number; flip?: Flip; z?: number }
/** `h` : hauteur de flamme au-dessus de l'appui. */
export interface Build { lamp: { x: number; y: number; h: number; z?: number; /** portée d'un brasero : il ne bouge pas ; absente : la lanterne */ r?: number }; on: Piece[] }
interface Verdict { ok: boolean; score: number; note: string }
export interface Puzzle {
  id: string; title: string; room: RoomDef; best: Build[];
  judge: (b: Build) => Verdict;
  /** zone où l'on tire lampe et objets au hasard */ zone: Rect;
  /** objets que le joueur peut avoir en main à ce moment-là */ kit: Model[];
}

// ───────────── mise en place, mêmes règles que le jeu ─────────────
const TABLE_MAX = 24;
let uid = 0;
export function settle(room: RoomDef, b: Build): { light: Light; objects: PlacedObject[] } {
  const objects: PlacedObject[] = [];
  const support = (x: number, y: number) => {
    let z = 0;
    for (const o of room.occluders) if (o.z1 <= TABLE_MAX && !o.noSupport && (o.kind === 'box' ? x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 : Math.hypot(x - o.x, y - o.y) <= o.r)) z = Math.max(z, o.z1);
    for (const o of objects) { const h = topAt(MODELS, o, x, y); if (h) z = Math.max(z, o.pos.z + h); }
    return Math.round(z);
  };
  for (const p of b.on) objects.push({ uid: ++uid, model: p.m, pos: { x: p.x, y: p.y, z: p.z ?? support(p.x, p.y) }, yaw: ((p.yaw % 16) + 16) % 16, flip: p.flip ?? 0, castsShadow: true, visible: true });
  const { x, y, h } = b.lamp, z = (b.lamp.z ?? (h === FLAME.put ? support(x, y) : 0)) + h;
  return { objects, light: { id: 'lanterne', pos: { x, y, z }, radius: b.lamp.r ?? LANTERN.radius, color: LANTERN.color, intensity: 1, flicker: 0, castsShadow: true } };
}
const wallMask = (room: RoomDef, b: Build, y: number, rect: Rect): ShadowMask => { const { light, objects } = settle(room, b); return castMask({ light, objects, occluders: room.occluders, target: { kind: 'wall', y, rect }, cell: CELL }); };
/** Verdict sur une silhouette au mur ; `fits` : ce que le niveau exige en plus de la forme (place, taille), en px monde. */
const onWall = (room: RoomDef, shape: ShapeId, y: number, frame: Rect | ((b: Build) => Rect), o: MatchOptions = {}, fits: (s: { x: number; z: number; h: number; w: number }) => boolean = () => true) => (b: Build): Verdict => {
  const rect = typeof frame === 'function' ? frame(b) : frame, local = o.fit ? { ...o, fit: { ...o.fit, x0: o.fit.x0 - rect.x, x1: o.fit.x1 - rect.x, top: o.fit.top - rect.y } } : o;
  const m = rateShape(wallMask(room, b, y, rect), shape, CELL, local); if (!m) return { ok: false, score: 0, note: '-' };
  const x = rect.x + m.x, z = rect.y + m.z, ok = m.score >= SHAPES[shape].threshold && fits({ x, z, h: m.heightPx, w: m.widthPx });
  return { ok, score: m.score, note: `x ${x.toFixed(0)} z ${z.toFixed(0)} h ${m.heightPx.toFixed(0)} l ${m.widthPx.toFixed(0)}` };
};
const onFloor = (room: RoomDef, rect: Rect, dir: 'x' | 'y') => (b: Build): Verdict => {
  const { light, objects } = settle(room, b), s = bridgeStats({ light, objects, occluders: room.occluders, target: { kind: 'floor', rect }, cell: CELL }, dir);
  return { ok: s.coverage >= .999, score: s.coverage, note: `${s.planks} barreaux, ${s.gaps} jours, plus grand jour ${s.longestGap} px` };
};

// ───────────── énigmes ─────────────
/** le tas sur la tablette de la niche ; NICHE.wall px derrière lui, le fond */
const TAS = { x: 403, y: PLAN.niche.fond + NICHE.wall, z: NICHE.z };
const L = PUITS_GEO.ladder, W = PUITS_GEO.wallY, C = LAVOIR_GEO.canal, D = PLAN.porte, S = PLAN.tabouret, put = FLAME.put;
const door: Rect = { x: D.x0 - 22, y: 0, w: D.x1 - D.x0 + 44, h: PLAN.murHaut }, doorX = (D.x0 + D.x1) / 2;
/** Au seuil, le cadre suit l'ombre de la dernière pièce, par pas de 16 px : la mère regarde ce qu'on lui montre, où que ce soit. */
const follow = (b: Build): Rect => { const o = b.on[b.on.length - 1]!, l = b.lamp, x = l.x + (o.x - l.x) * (l.y - PLAN.mur) / Math.max(1, l.y - o.y); return { x: Math.round(x / 16) * 16 - 72, y: 0, w: 144, h: PLAN.murHaut }; };
const drap = LAVOIR_GEO.cloths.find(c => c.id === 'drap_canal')!;
// cadres et fenêtres : ceux de src/levels/*.ts
const chainWall: Rect = { x: 738, y: 10, w: 166, h: 116 }, B2 = { ...LAVOIR_GEO.braziers.B2, h: 21, r: 170 }, B3 = { ...LAVOIR_GEO.braziers.B3, h: 21, r: 190 };
export const PUZZLES: Puzzle[] = [
  {
    id: 'echelle', title: 'Puits : prolonger la vraie échelle', room: PUITS, zone: { x: 500, y: 204, w: 140, h: 100 }, kit: ['chaise', 'balle', 'manteau', 'cerfvolant'],
    judge: onWall(PUITS, 'echelle', W, { x: L.x - 59, y: 0, w: 118, h: 70 }, { fit: { x0: L.x - L.half, x1: L.x + L.half, top: L.z0, tol: 21 } }),
    best: [
      { lamp: { x: 572, y: 298, h: put }, on: [{ m: 'chaise', x: 572, y: 262, yaw: 8 }] },
      { lamp: { x: 572, y: 298, h: put }, on: [{ m: 'chaise', x: 572, y: 262, yaw: 8 }, { m: 'balle', x: 536, y: 214, yaw: 0 }] },
    ],
  },
  {
    id: 'disque', title: 'Puits : le disque que suit le chien, à côté de l\'échelle, même lanterne', room: PUITS, zone: { x: 480, y: 204, w: 130, h: 100 }, kit: ['chaise', 'manteau', 'cerfvolant'],
    judge: onWall(PUITS, 'disque', W, { x: 470, y: 0, w: 146, h: 60 }, { minH: 9 }),
    best: [{ lamp: { x: 572, y: 298, h: put }, on: [{ m: 'chaise', x: 572, y: 262, yaw: 8 }, { m: 'balle', x: 536, y: 214, yaw: 0 }] }],
  },
  {
    id: 'pont', title: 'Lavoir : le pont d\'ombre sur le canal', room: LAVOIR, zone: { x: 424, y: 262, w: 72, h: 72 }, kit: ['chaise', 'seau', 'manteau', 'cage', 'branche', 'chandelier', 'cerfvolant', 'balle'],
    judge: onFloor(LAVOIR, { x: C.x0, y: 282, w: C.x1 - C.x0, h: 32 }, 'x'),
    best: [{ lamp: { x: 456, y: 298, h: put }, on: [{ m: 'chaise', x: 486, y: 298, yaw: 12 }] }],
  },
  {
    id: 'coupe_drap', title: 'Lavoir : la coupe tendue aux gisants (brasero B2, pierre à battre)', room: LAVOIR, zone: { x: 350, y: 240, w: 100, h: 76 }, kit: ['chaise', 'manteau', 'cage', 'branche', 'chandelier', 'balle'],
    judge: onWall(LAVOIR, 'coupe', drap.y, { x: drap.x0, y: drap.z0 - 2, w: drap.x1 - drap.x0, h: drap.z1 - drap.z0 + 2 }, { minH: 22 }),
    best: [{ lamp: B2, on: [{ m: 'seau', x: 390, y: 272, yaw: 8 }] }, { lamp: { x: 392, y: 304, h: put }, on: [{ m: 'seau', x: 392, y: 266, yaw: 8 }] }],
  },
  {
    id: 'coupe', title: 'Lavoir : la coupe au mur de la chaîne', room: LAVOIR, zone: { x: 790, y: 166, w: 120, h: 126 }, kit: ['chaise', 'manteau', 'cage', 'branche', 'chandelier', 'balle'],
    judge: onWall(LAVOIR, 'coupe', LAVOIR_GEO.wallY, chainWall, {}, s => s.h >= 28 && s.h <= 66 && s.x + s.w / 2 >= 832 && s.x + s.w / 2 <= 880 && s.z <= 46),
    best: [{ lamp: B3, on: [{ m: 'seau', x: 826, y: 230, yaw: 8 }] }, { lamp: { x: 854, y: 280, h: FLAME.carried }, on: [{ m: 'seau', x: 846, y: 230, yaw: 8 }] }],
  },
  {
    id: 'cloche_lavoir', title: 'Lavoir : la cloche géante', room: LAVOIR, zone: { x: 790, y: 166, w: 120, h: 126 }, kit: ['chaise', 'manteau', 'cage', 'branche', 'chandelier', 'balle'],
    judge: onWall(LAVOIR, 'cloche', LAVOIR_GEO.wallY, chainWall, {}, s => s.z + s.h >= 50),
    best: [{ lamp: B3, on: [{ m: 'seau', x: 830, y: 230, yaw: 8, flip: 1 }] }, { lamp: { x: 844, y: 252, h: FLAME.carried }, on: [{ m: 'seau', x: 844, y: 230, yaw: 8, flip: 1 }] }, { lamp: { x: 842, y: 258, h: put }, on: [{ m: 'seau', x: 844, y: 230, yaw: 8, flip: 1 }] }],
  },
  {
    id: 'enfant', title: 'Seuil : l\'enfant sur la porte, à sa taille', room: SEUIL, zone: { x: 660, y: 160, w: 110, h: 110 }, kit: ['manteau', 'balle', 'pot', 'seau', 'chaise', 'cerfvolant', 'bois_cerf', 'chandelier', 'cage'],
    judge: onWall(SEUIL, 'enfant', PLAN.mur, door, { minH: 27.5, maxH: 39 }, s => Math.abs(s.x - doorX) <= 16),
    best: [
      { lamp: { x: 716, y: 252, h: put }, on: [{ m: 'manteau', x: 716, y: 164, yaw: 0 }, { m: 'balle', x: 716, y: 164, yaw: 0 }] },
      { lamp: { x: 716, y: 252, h: put }, on: [{ m: 'manteau', x: 716, y: 164, yaw: 0 }, { m: 'pot', x: 716, y: 164, yaw: 4, flip: 1 }] },
      { lamp: { x: 716, y: 252, h: put }, on: [{ m: 'manteau', x: 716, y: 164, yaw: 0 }, { m: 'pot', x: 716, y: 164, yaw: 4 }] },
      { lamp: { x: 716, y: 252, h: put }, on: [{ m: 'manteau', x: 716, y: 164, yaw: 0 }, { m: 'balle', x: 716, y: 164, yaw: 0 }, { m: 'cerfvolant', x: 734, y: 168, yaw: 0 }] },
    ],
  },
  {
    id: 'demon', title: 'Seuil : le démon', room: SEUIL, zone: { x: 660, y: 160, w: 110, h: 110 }, kit: ['manteau', 'balle', 'pot', 'seau', 'chaise', 'cerfvolant', 'bois_cerf', 'chandelier', 'cage'],
    judge: onWall(SEUIL, 'demon', PLAN.mur, follow, {}, s => s.z + s.h >= PLAN.terreur),
    best: [{ lamp: { x: 716, y: 240, h: put }, on: [{ m: 'manteau', x: 716, y: 196, yaw: 0 }, { m: 'bois_cerf', x: 716, y: 196, yaw: 0 }] }],
  },
  {
    id: 'cloche_seuil', title: 'Seuil : la cloche des éteigneurs', room: SEUIL, zone: { x: 660, y: 160, w: 110, h: 110 }, kit: ['manteau', 'balle', 'pot', 'seau', 'chaise', 'cerfvolant', 'bois_cerf', 'chandelier', 'cage'],
    judge: onWall(SEUIL, 'cloche', PLAN.mur, follow, {}, s => s.z + s.h >= PLAN.terreur),
    best: [
      { lamp: { x: 662, y: 234, h: put }, on: [{ m: 'seau', x: S.x, y: S.y, yaw: 8, flip: 1 }] },
      { lamp: { x: 716, y: 240, h: put }, on: [{ m: 'chaise', x: 716, y: 216, yaw: 0 }, { m: 'seau', x: 716, y: 216, yaw: 8, flip: 1 }] },
    ],
  },
  {
    id: 'passeur', title: 'Puits, réveil : le tas ordinaire', room: PUITS, zone: { x: 340, y: 222, w: 100, h: 60 }, kit: [],
    judge: onWall(PUITS, 'passeur', W, { x: 330, y: 0, w: 110, h: 60 }),
    best: [{ lamp: { x: PUITS.spawn.tas_puits!.x + 24, y: PUITS.spawn.tas_puits!.y + 36, h: put }, on: [{ m: 'tas_puits', ...PUITS.spawn.tas_puits!, yaw: 0 }] }],
  },
  {
    id: 'homme', title: 'Cour : un homme au mur de l\'aile est', room: COUR, zone: { x: 720, y: 244, w: 100, h: 54 }, kit: ['grand_manteau', 'chapeau', 'drap', 'manteau', 'seau'],
    judge: onWall(COUR, 'homme', COUR_PLAN.est.y, { x: 706, y: 0, w: 132, h: 132 }),
    best: [{ lamp: { x: 750, y: 294, h: put }, on: [{ m: 'grand_manteau', x: 750, y: 258, yaw: 0 }, { m: 'chapeau', x: 750, y: 258, yaw: 0 }] }],
  },
  {
    id: 'niche', title: 'Seuil : le petit tas de la niche', room: SEUIL, zone: { x: 400, y: 160, w: 60, h: 44 }, kit: [],
    judge: onWall(SEUIL, 'pere_enfant', TAS.y - NICHE.wall, { x: 382, y: 58, w: 32, h: 40 }),
    best: [{ lamp: { x: TAS.x + TAS_LAMP.x, y: TAS.y + TAS_LAMP.y, h: put }, on: [{ m: 'tas_niche', ...TAS, yaw: 0 }] }],
  },
];

// ───────────── mesures ─────────────
let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!, even = (v: number) => Math.round(v / 2) * 2;
const clone = (b: Build): Build => structuredClone(b);
/** Pièces empilées : ce qui est posé au même endroit bouge avec son appui. */
const shift = (b: Build, i: number, dx: number, dy: number) => { const { x, y } = b.on[i]!; for (const p of b.on) if (Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1) { p.x += dx; p.y += dy; } };
/** Intervalle continu autour du réglage idéal où la construction est encore reconnue. */
function range(p: Puzzle, b: Build, move: (b: Build, d: number) => void, step: number, max: number): string {
  const lim = (s: number) => { let d = 0; for (; d + step <= max; d += step) { const t = clone(b); move(t, s * (d + step)); if (!p.judge(t).ok) break; } return d; };
  const f = (d: number) => (d >= max ? '≥' : '') + d; return `-${f(lim(-1))} / +${f(lim(1))}`;
}
/** Part des réglages « à la main » reconnus : chaque pièce à ±3 px, lampe à ±15 % de distance et ±3 px de côté, un objet tourné d'un cran une fois sur deux. */
function byHand(p: Puzzle, b: Build, n: number) {
  let ok = 0, low = 1; const at = b.on[0]!;
  for (let i = 0; i < n; i++) {
    const t = clone(b), k = 1 + (rnd() * 2 - 1) * .15; const side = rnd() * 6 - 3; if (!b.lamp.r) { t.lamp.x = at.x + (b.lamp.x - at.x) * k + side; t.lamp.y = at.y + (b.lamp.y - at.y) * k; }
    const moved = new Set<string>(); t.on.forEach((q, j) => { const key = `${b.on[j]!.x},${b.on[j]!.y}`; if (moved.has(key)) return; moved.add(key); shift(t, j, even(rnd() * 6 - 3), even(rnd() * 6 - 3)); });
    if (rnd() < .5) t.on[0]!.yaw += pick([-1, 1]);
    const v = p.judge(t); if (v.ok) ok++; low = Math.min(low, v.score);
  }
  return { ok: ok / n, low };
}
/** libre : au sol hors des obstacles, ou sur le dessus d'un meuble bas */
const inside = (r: RoomDef, x: number, y: number) => r.occluders.some(o => o.kind === 'box' && !o.noSupport && o.z1 <= TABLE_MAX && x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1) || r.occluders.some(o => o.kind === 'cyl' && !o.noSupport && o.z1 <= TABLE_MAX && Math.hypot(x - o.x, y - o.y) < o.r - 2) || !r.solids.some(s => inPoly(s, x, y)) && !r.voids.some(s => inPoly(s, x, y));
function spot(p: Puzzle): { x: number; y: number } { for (;;) { const x = even(p.zone.x + rnd() * p.zone.w), y = even(p.zone.y + rnd() * p.zone.h); if (inside(p.room, x, y)) return { x, y }; } }
const signature = (b: Build) => b.on.map(q => q.m + (q.flip === 1 ? '↓' : q.flip === 2 ? '→' : '')).sort().join(' + ');
/** Bonnes pièces, bien empilées, posées et tournées au hasard : ce que trouve un joueur qui a l'idée mais pas encore le réglage. */
function idea(p: Puzzle, b: Build, n: number) {
  let ok = 0; for (let i = 0; i < n; i++) { const t = clone(b); t.lamp = { ...t.lamp, ...spot(p) }; const done = new Map<string, { x: number; y: number }>(); for (const q of t.on) { const key = `${q.x},${q.y}`, s = done.get(key) ?? spot(p); done.set(key, s); q.x = s.x; q.y = s.y; q.yaw = Math.floor(rnd() * 16); } if (p.judge(t).ok) ok++; }
  return ok / n;
}
/** Bric-à-brac : une à trois pièces quelconques, au hasard. Rend les assemblages reconnus à tort ou par une autre voie. */
export function junk(p: Puzzle, n: number) {
  const hits = new Map<string, { n: number; b: Build; s: number }>(); let ok = 0; if (!p.kit.length) return { ok: 0, hits };
  for (let i = 0; i < n; i++) {
    const on: Piece[] = [], count = 1 + Math.floor(rnd() * 3), used = new Set<Model>();
    for (let k = 0; k < count; k++) { const m = pick(p.kit); if (used.has(m)) continue; used.add(m); const s = k && rnd() < .6 ? on[on.length - 1]! : spot(p); on.push({ m, x: s.x, y: s.y, yaw: Math.floor(rnd() * 16), flip: pick([0, 0, 1, 2] as const) }); }
    const b: Build = { lamp: { ...spot(p), h: pick([FLAME.put, FLAME.put, FLAME.carried, FLAME.raised]) }, on }, v = p.judge(b); if (!v.ok) continue;
    ok++; const key = signature(b), h = hits.get(key); if (!h) hits.set(key, { n: 1, b, s: v.score }); else { h.n++; if (v.score > h.s) { h.b = b; h.s = v.score; } }
  }
  return { ok: ok / n, hits };
}

function report(p: Puzzle, n: number) {
  console.log(`\n═══ ${p.id} : ${p.title}`);
  for (const b of p.best) {
    const v = p.judge(b), at = b.on[0]!;
    console.log(`  ${signature(b)} | lampe (${b.lamp.x}, ${b.lamp.y}) flamme ${settle(p.room, b).light.pos.z} | ${b.on.map(q => `${q.m} (${q.x}, ${q.y}) cran ${q.yaw}`).join(', ')}`);
    console.log(`    ${v.ok ? 'OUI' : 'NON'} ${v.score.toFixed(2)} ${v.note}`); if (!v.ok) continue;
    const far = (t: Build, d: number) => { const k = 1 + d / 100; t.lamp.x = at.x + (b.lamp.x - at.x) * k; t.lamp.y = at.y + (b.lamp.y - at.y) * k; };
    console.log(`    x ${range(p, b, (t, d) => shift(t, 0, d, 0), 1, 30)} px   y ${range(p, b, (t, d) => shift(t, 0, 0, d), 1, 30)} px   crans ${range(p, b, (t, d) => { t.on[0]!.yaw += d; }, 1, 8)}   lampe x ${range(p, b, (t, d) => { t.lamp.x += d; }, 1, 30)} px, distance ${range(p, b, far, 5, 60)} %`);
    if (b.on[1] && b.on[1].x === at.x) console.log(`    pièce du dessus décalée : x ${range(p, b, (t, d) => { t.on[1]!.x += d; t.on[1]!.z = settle(p.room, b).objects[1]!.pos.z; }, 1, 12)} px, crans ${range(p, b, (t, d) => { t.on[1]!.yaw += d; }, 1, 8)}`);
    const h = byHand(p, b, Math.min(300, n)); console.log(`    à la main ${(h.ok * 100).toFixed(0)} % (pire note ${h.low.toFixed(2)}) ; bonne idée, réglage au hasard ${(idea(p, b, n * 2) * 100).toFixed(1)} %`);
  }
  const j = junk(p, n * 3); if (!p.kit.length) return;
  console.log(`  bric-à-brac : ${(j.ok * 100).toFixed(2)} % reconnus`);
  for (const [k, h] of [...j.hits].sort((a, b) => b[1].n - a[1].n).slice(0, 8)) console.log(`    ${String(h.n).padStart(3)} × ${k}  ex. ${h.s.toFixed(2)} lampe ${h.b.lamp.x},${h.b.lamp.y},${h.b.lamp.h} ${h.b.on.map(q => `${q.m} ${q.x},${q.y} c${q.yaw}`).join(' ')}`);
}

if (process.argv[1]?.endsWith('solve.ts')) {
  const only = process.argv[2], N = Number(process.argv[3] ?? 600);
  for (const p of PUZZLES) if (!only || only === 'tout' || only.split(',').includes(p.id)) report(p, N);
}
