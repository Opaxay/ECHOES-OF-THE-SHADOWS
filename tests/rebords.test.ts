/** Les rebords : aucune place où l'on tient debout ne doit glisser la tête du héros sous un décor bas, le corps restant visible. Mesuré sur les pixels livrés. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sliceAtlas, type AtlasJson } from '../src/art/chars';
import { ARCHE } from '../src/levels/arche.room';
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
import { loadPng } from '../tools/paint/kit';

const pub = (f: string) => `${import.meta.dirname}/../public/${f}`, char = (e: string) => pub(`art/chars/hero.${e}`), RAYON = 6, PAS = 2;
const f = sliceAtlas({ albedo: loadPng(char('albedo.png')), geo: loadPng(char('geo.png')), mat: loadPng(char('mat.png')) }, JSON.parse(readFileSync(char('json'), 'utf8')) as AtlasJson).idle_s!.frames[0]!;
/** Le héros debout, pixel par pixel : sa tête, et le bas de son corps. */
const tete: [number, number][] = [], bas: [number, number][] = []; { const a = f.surface.albedo; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.data[(y * a.w + x) * 4 + 3]! > 127) { const dy = y - f.ay; if (dy < -22) tete.push([x - f.ax, dy]); else if (dy > -16) bas.push([x - f.ax, dy]); } }

/** Les places où un rebord, à 15 px au plus devant lui, cache plus de la moitié de sa tête et presque rien de son corps. Plus loin, c'est un premier plan. Les draps ne comptent pas : on passe derrière, c'est leur rôle. */
function coince(room: RoomDef): string[] {
  const alb = loadPng(pub(room.art.albedo)), geo = loadPng(pub(room.art.geo)), mat = loadPng(pub(room.art.mat)), { w: W, h: H } = alb, plan = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) if (alb.data[i * 4 + 3]! > 127 && mat.data[i * 4 + 2]! < 128) plan[i] = Math.floor(i / W) + .5 + geo.data[i * 4 + 2]!;
  const cache = (l: [number, number][], x: number, y: number, loin: number) => { let n = 0; for (const [dx, dy] of l) { const v = plan[(y + dy) * W + x + dx] ?? 0; if (v > y + 2 && v <= y + loin) n++; } return n / l.length; }, murs = [...room.solids, ...room.voids], mal: string[] = [];
  // toutes les places où l'on peut aller à pied depuis un point d'arrivée
  const vu = new Set<number>(), pile: number[] = [], libre = (x: number, y: number) => x > 12 && y > 40 && x < W - 12 && y < H && murs.every(p => polyDist(p, x, y) >= RAYON - .5), va = (x: number, y: number) => { const k = y * W + x; if (!vu.has(k) && libre(x, y)) { vu.add(k); pile.push(k); } };
  for (const s of Object.values(room.spawn)) va(Math.round(s.x / PAS) * PAS, Math.round(s.y / PAS) * PAS);
  while (pile.length) { const k = pile.pop()!, x = k % W, y = Math.floor(k / W); if (cache(tete, x, y, 15) > .5 && cache(bas, x, y, H) < .1) mal.push(`${x},${y}`); va(x + PAS, y); va(x - PAS, y); va(x, y + PAS); va(x, y - PAS); }
  return mal;
}

describe('les rebords', { timeout: 60_000 }, () => {
  it.each([PUITS, LAVOIR, SEUIL, DEHORS, TOITS, COUR, ARCHE, DORTOIR, FONDERIE, LAMPES].map(r => [r.id, r] as const))('%s : la tête ne passe sous aucun rebord', (_, room) => { expect(coince(room)).toEqual([]); });
  it('la cour, sans la limite sous la loge : le défaut est bien celui qu\'on mesure', () => { const l = PLAN.loge, sans = COUR.solids.filter(p => !p.some(v => v.x === l.x0 - 8)); expect(sans).toHaveLength(COUR.solids.length - 1); expect(coince({ ...COUR, solids: sans }).length).toBeGreaterThan(20); });
});
