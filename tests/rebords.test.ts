/** Les rebords : aucune place où l'on tient debout ne doit glisser la tête du héros sous un décor bas, le corps restant visible. Mesuré sur les pixels livrés. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sliceAtlas, type AtlasJson } from '../src/art/chars';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import { ARCHE } from '../src/levels/arche.room';
import cour from '../src/levels/cour';
import { COUR, PLAN } from '../src/levels/cour.room';
import { DEHORS } from '../src/levels/dehors.room';
import { DORTOIR } from '../src/levels/dortoir.room';
import { FONDERIE } from '../src/levels/fonderie.room';
import { LAMPES } from '../src/levels/lampes.room';
import { LAVOIR } from '../src/levels/lavoir.room';
import { PUITS } from '../src/levels/puits.room';
import { SEUIL } from '../src/levels/seuil.room';
import { TOITS } from '../src/levels/toits.room';
import type { RoomDef } from '../src/core/types';
import { polyDist } from '../src/world/geom';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { loadPng } from '../tools/paint/kit';

const pub = (f: string) => `${import.meta.dirname}/../public/${f}`, char = (e: string) => pub(`art/chars/hero.${e}`), RAYON = 6, PAS = 2;
const f = sliceAtlas({ albedo: loadPng(char('albedo.png')), geo: loadPng(char('geo.png')), mat: loadPng(char('mat.png')) }, JSON.parse(readFileSync(char('json'), 'utf8')) as AtlasJson).idle_s!.frames[0]!;
/** Le héros debout, pixel par pixel : sa tête, et le bas de son corps. */
const tete: [number, number][] = [], bas: [number, number][] = []; { const a = f.surface.albedo; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]! > 127) { const dy = y - f.ay; if (dy < -22) tete.push([x - f.ax, dy]); else if (dy > -16) bas.push([x - f.ax, dy]); } }

/** Les places où un rebord, à 15 px au plus devant lui, cache plus de la moitié de sa tête et presque rien de son corps. Plus loin, c'est un premier plan. Les draps ne comptent pas : on passe derrière, c'est leur rôle. `zone` : là, ce premier plan compte aussi, quoi qu'on voie du corps. */
function coince(room: RoomDef, zone?: { x0: number; x1: number; y0: number; y1: number; /** part de la tête cachée, à partir de laquelle on se plaint */ part?: number }): string[] {
  const alb = loadPng(pub(room.art.albedo)), geo = loadPng(pub(room.art.geo)), mat = loadPng(pub(room.art.mat)), { w: W, h: H } = alb, plan = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) if (alb.data[i * 4 + 3]! > 127 && mat.data[i * 4 + 2]! < 128) plan[i] = Math.floor(i / W) + .5 + geo.data[i * 4 + 2]!;
  const cache = (l: [number, number][], x: number, y: number, loin: number) => { let n = 0; for (const [dx, dy] of l) { const v = plan[(y + dy) * W + x + dx] ?? 0; if (v > y + 2 && v <= y + loin) n++; } return n / l.length; }, murs = [...room.solids, ...room.voids], mal: string[] = [];
  // toutes les places où l'on peut aller à pied depuis un point d'arrivée
  const vu = new Set<number>(), pile: number[] = [], libre = (x: number, y: number) => x > 12 && y > 40 && x < W - 12 && y < H && murs.every(p => polyDist(p, x, y) >= RAYON - .5), va = (x: number, y: number) => { const k = y * W + x; if (!vu.has(k) && libre(x, y)) { vu.add(k); pile.push(k); } };
  for (const s of Object.values(room.spawn)) va(Math.round(s.x / PAS) * PAS, Math.round(s.y / PAS) * PAS);
  while (pile.length) { const k = pile.pop()!, x = k % W, y = Math.floor(k / W); if (zone ? x >= zone.x0 && x <= zone.x1 && y >= zone.y0 && y <= zone.y1 && cache(tete, x, y, 60) > (zone.part ?? .45) : cache(tete, x, y, 15) > .5 && cache(bas, x, y, H) < .1) mal.push(`${x},${y}`); va(x + PAS, y); va(x - PAS, y); va(x, y + PAS); va(x, y - PAS); }
  return mal;
}

describe('les rebords', { timeout: 60_000 }, () => {
  it.each([PUITS, LAVOIR, SEUIL, DEHORS, TOITS, COUR, ARCHE, DORTOIR, FONDERIE, LAMPES].map(r => [r.id, r] as const))('%s : la tête ne passe sous aucun rebord', (_, room) => { expect(coince(room)).toEqual([]); });
  it('le passage des toits : le fer au-dessus de lui ne barre pas son visage', () => { expect(coince(TOITS, { x0: 346, x1: 396, y0: 215, y1: 284 })).toEqual([]); });
  it('la cour : le poteau du linge ne lui barre pas le visage, on passe devant', () => {
    const { ax, ay } = PLAN.corde, zone = { x0: ax - 14, x1: ax + 14, y0: PLAN.canal.y1, y1: ay + 4, part: .15 }; expect(coince(COUR, zone)).toEqual([]);
    // on longe quand même l'eau des deux côtés, et on passe d'un côté à l'autre
    const r = PLAN.canal.y1 + RAYON, libre = (x: number, y: number) => COUR.solids.every(p => polyDist(p, x, y) >= RAYON - .5); for (const x of [ax - 30, ax + 30]) expect(libre(x, r)).toBe(true); expect(libre(ax, ay + 9)).toBe(true);
  });
  it('la cour : entre l\'eau et le linge pendu, il passe devant, et sa tête reste visible', () => {
    const w = createWorld({ audio: quietAudio([]), input: createInput(), models: MODELS }); w.enter(cour(), 'cour', undefined); for (let i = 0; i < 20; i++) w.step(); const l = w.extraSprites.find(s => s.corps !== undefined && s.corps === w.objects.find(o => o.model === 'manteau_linge')?.uid)!, a = l.frame.surface, vus: string[] = [], larges = new Set<number>();
    // ce que le linge pose à un pixel de l'image : sa profondeur
    const la = (px: number, py: number) => { const i = px - Math.round(l.x) + l.frame.ax, j = py - Math.round(l.y) + Math.round(l.z ?? 0) + l.frame.ay; if (i < 0 || j < 0 || i >= a.albedo.w || j >= a.albedo.h) return 0; const k = (j * a.albedo.w + i) * 4; return a.albedo.data[k + 3]! > 127 ? py + .5 + Math.round(l.z ?? 0) + a.geo.data[k + 2]! : 0; };
    for (let y = PLAN.canal.y1 + RAYON; y < PLAN.corde.ay; y++) for (let x = 440; x < 486; x++) { let sans = 0, n = 0; for (const [dx, dy] of tete) { const v = la(x + dx, y + dy); if (v > y + 2) sans++; if (v + (l.devant ?? 0) > y + 2) n++; } if (sans / tete.length > .5) larges.add(x); if (n / tete.length > .1) vus.push(`${x},${y}`); }
    expect(vus).toEqual([]); expect(larges.size).toBeGreaterThan(10); // il est bien là, à hauteur de tête : c'est son recul qui le range derrière
  });
  it('la cour, sans la limite sous la loge : le défaut est bien celui qu\'on mesure', () => { const l = PLAN.loge, sans = COUR.solids.filter(p => !p.some(v => v.x === l.x0 - 8)); expect(sans).toHaveLength(COUR.solids.length - 1); expect(coince({ ...COUR, solids: sans }).length).toBeGreaterThan(20); });
});
