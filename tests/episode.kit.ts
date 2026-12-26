/** L'épisode d'une traite : un seul monde, les quatre lieux à la suite, la progression portée comme dans src/main.ts. */
import { expect } from 'vitest';
import type { ItemId, SaveData, Silence } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import dehors from '../src/levels/dehors';
import lavoir from '../src/levels/lavoir';
import puits from '../src/levels/puits';
import { PUITS_GEO as G } from '../src/levels/puits.room';
import seuil from '../src/levels/seuil';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

const LIEUX: Record<string, () => Level> = { puits, lavoir, seuil, dehors };
const PORTE = { x: 716, y: 166 };

export function partie() {
  const input = createInput(), saves: SaveData[] = [], route: string[] = [], temps: Record<string, number> = {}, son = { tu: null as Silence | null, fins: 0 };
  let demande: [string, string] | null = null, lieu = 'puits', pas = 0;
  const w = createWorld({ audio: { ...quietAudio(), hush: s => { son.tu = s; } }, input, models: MODELS, chars: bodies(), onSave: d => { saves.push(JSON.parse(JSON.stringify(d)) as SaveData); }, onGoto: (l, c) => { demande = [l, c]; }, onEnd: () => { son.fins++; }, neuf: id => LIEUX[id]?.() ?? null });
  const entre = (id: string, point: string, keep = w.progress()) => { lieu = id; route.push(`${id}:${point}`); w.enter(LIEUX[id]!(), point, keep); };
  const step = () => { input.update(); w.step(); pas++; temps[lieu] = (temps[lieu] ?? 0) + 1 / 60; if (demande) { const [l, c] = demande; demande = null; entre(l, c); } };
  entre('puits', 'start', { bag: [], grace: 0, flags: {}, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step });
  const pousse = (y: number, f: () => boolean, s = 12) => { input.injectMove({ x: 0, y }); const ok = r.until(f, s); input.injectMove({ x: 0, y: 0 }); r.wait(.2); return ok; };
  const monte = () => { r.walkTo(G.ladder.x, G.wallY + 10); return pousse(-1, () => w.player.z >= G.gallery.z - .1); };
  const arrive = (id: string, s = 14) => { expect(r.until(() => lieu === id, s), `arriver : ${id}`).toBe(true); expect(son.tu === null || id === 'dehors', `le son vit en entrant : ${id}`).toBe(true); r.wait(1); };
  /** Quitter le jeu puis « Continuer » : la partie écrite, relue, au même endroit. */
  const reprend = () => { const s = saves.at(-1)!; entre(s.level, s.checkpoint, s); r.wait(1); };
  return { w, r, son, saves, route, temps, input, pousse, monte, arrive, reprend, duree: () => pas / 60, sac: () => w.player.bag.filter(Boolean) as ItemId[] };
}
export type Partie = ReturnType<typeof partie>;

/** Du réveil au crochet : écouter, apprivoiser, projeter l'échelle, la gravir. */
export function lePuits(p: Partie) {
  const { w, r } = p; expect(r.until(() => !w.player.frozen, 60)).toBe(true); expect(r.takeLantern()).toBe(true); r.wait(.5); r.walkTo(256, 258); expect(r.echo(40)).toBe(true);
  expect(r.pick('balle')).toBe(true); r.putLantern(300, 272); r.walkTo(330, 228); expect(r.until(() => !!w.flags.puits_ami, 10)).toBe(true); r.wait(3); expect(r.takeLantern()).toBe(true);
  expect(r.pick('chaise')).toBe(true); expect(r.putLantern(572, 298)).toBeLessThan(3); expect(r.place('chaise', 572, 262, 8)).not.toBeNull(); expect(r.place('balle', 542, 224)).not.toBeNull(); r.walkTo(600, 300); r.wait(7);
  expect(r.state().solids).toContain('echelle'); expect(p.monte()).toBe(true); expect(r.use('crochet')).toBe(true); r.wait(4); expect(p.pousse(1, () => w.player.z < .1)).toBe(true); expect(r.takeLantern()).toBe(true);
}
export function sortDuPuits(p: Partie) { const { w, r } = p; for (const i of ['chaise', 'manteau'] as const) expect(r.pick(i), i).toBe(true); expect(p.monte()).toBe(true); p.pousse(-1, () => w.player.frozen, 3); p.arrive('lavoir'); }

/** De l'entrée à la rive est : la leçon, le leurre, le pont, la roue. La chaise reste derrière, le seau suit. */
export function leLavoir({ w, r }: Partie) {
  const v = w.watchers[0]!; expect(r.until(() => !w.player.frozen, 14)).toBe(true); r.walkTo(250, 336); expect(r.echo(50)).toBe(true); expect(r.until(() => !w.braziers[0]!.lit && !w.player.frozen, 50)).toBe(true);
  expect(r.pick('seau')).toBe(true); expect(r.place('seau', 402, 267)).not.toBeNull(); expect(r.place('chaise', 484, 298, 4)).not.toBeNull();
  r.walkTo(120, 214, { veiled: true }); expect(r.until(() => v.state === 'ronde' && v.pos.x > 640, 100)).toBe(true); r.kindle('B1'); r.walkTo(250, 180, { veiled: true }); expect(r.until(() => ['ecoute', 'cherche'].includes(v.state) && v.pos.x < 330, 100)).toBe(true);
  r.kindle('B2'); r.putLantern(450, 298); expect(r.until(() => r.state().solids.includes('pont'), 8)).toBe(true); r.walkTo(586, 298, { seconds: 8 }); expect(w.player.pos.x).toBeGreaterThan(560);
  expect(r.use('roue')).toBe(true); r.until(() => v.state === 'cherche', 5); r.until(() => v.state === 'retour' || w.inSnuff, 30); expect(w.inSnuff).toBe(false); // pris ici, tout serait à refaire : il attend que le géant soit loin, et rentre la flamme couverte
  expect(r.until(() => v.state === 'ronde' && (v.pos.x > 690 || v.pos.x < 300), 120) && r.takeLantern()).toBe(true); expect(r.pick('seau')).toBe(true); r.walkTo(620, 298, { veiled: true }); r.press('veil', true); r.until(() => v.pos.x < 420, 100); r.press('veil', false); r.walkTo(800, 300);
}
export function sortDuLavoir(p: Partie) { p.r.wait(6); p.r.takeLantern(); p.r.walkTo(950, 142, { seconds: 14 }); p.arrive('seuil'); }
export const pose = ({ r }: Partie, id: ItemId, at = PORTE, yaw = 0, flip: 0 | 1 = 0) => { expect(r.place(id, at.x, at.y, yaw, flip), id).not.toBeNull(); };
export function sortDeLaMaison(p: Partie) { const { w, r } = p; expect(r.until(() => !w.player.frozen, 80)).toBe(true); r.takeLantern(); r.walkTo(715, 176, { near: 5 }); p.pousse(-1, () => w.player.frozen, 3); p.arrive('dehors'); }
export function dehorsJusquAuCarton({ w, r, son }: Partie) { r.wait(4); expect(son.tu).toBeNull(); expect(r.until(() => !w.player.frozen, 12)).toBe(true); r.walkTo(700, 236, { near: 6, seconds: 60 }); r.walkTo(990, 234, { near: 6, seconds: 60 }); r.wait(20); expect(son.fins).toBe(1); }
