/** Petite salle nue pour éprouver le coeur sans rendu ni son : 400 x 300, un mur-écran au nord (y = 100), un pilier, un canal. */
import { readFileSync } from 'node:fs';
import type { AtlasJson, CharId, CharSet } from '../src/art/chars';
import type { Light, RoomDef, SaveData } from '../src/core/types';
import type { EchoScene, Level, Watcher } from '../src/levels/api';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import { rectPoly } from '../src/world/geom';
import { createWorld, type GameWorld, type Progress } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';

const lamp = (o: Partial<Light> = {}): Light => ({ id: 'fixe', pos: { x: 0, y: 0, z: 20 }, radius: 100, color: [1, 1, 1], intensity: 1, flicker: 0, castsShadow: true, ...o });
export const room = (o: Partial<RoomDef> = {}): RoomDef => ({
  id: 'essai', art: { id: 'essai', w: 400, h: 300, albedo: '', geo: '', mat: '' },
  screens: [{ id: 'mur', y: 100, x0: 20, x1: 380, z0: 0, z1: 90 }], occluders: [{ kind: 'box', x0: 40, x1: 80, y0: 200, y1: 224, z0: 0, z1: 22 }],
  solids: [rectPoly(0, 0, 400, 100), rectPoly(0, 0, 16, 300), rectPoly(384, 0, 16, 300), rectPoly(0, 284, 400, 16), rectPoly(180, 160, 24, 24), rectPoly(40, 200, 40, 24)],
  voids: [rectPoly(280, 100, 40, 184)], lights: [], spawn: { start: { x: 100, y: 180 }, loin: { x: 60, y: 260 } },
  ambience: { ambient: [.1, .1, .2], ambientGround: [.1, .1, .2], sunDir: { x: 0, y: -1, z: .4 }, sunColor: [0, 0, 0], fog: [0, 0, 0], fogAmount: 0, shafts: [], echo: 0 }, ...o,
});
export const watcher = (o: Partial<Watcher> = {}): Watcher => ({ id: 'v', pos: { x: 230, y: 250 }, facing: 1, state: 'ronde', path: [{ x: 230, y: 250 }], speed: 26, hearing: 100, heat: 130, target: null, anim: 'idle', animTime: 0, ...o });

/** Les vrais corps sans leurs pixels : durées, évènements et points d'attache, tels que livrés. */
export function bodies(): Record<CharId, CharSet> {
  const read = (id: string): CharSet => { const j = JSON.parse(readFileSync(new URL(`../public/art/chars/${id}.json`, import.meta.url), 'utf8')) as AtlasJson; return Object.fromEntries(Object.entries(j.clips).map(([k, c]) => [k, { ...c, frames: c.frames.map(() => ({})) }])) as unknown as CharSet; };
  return { hero: { ...read('hero'), ...read('hero2'), ...read('hero3') }, veilleur: { ...read('veilleur'), ...read('veilleur2'), ...read('course') }, corbeau: read('corbeau') };
}

export function play(o: { chars?: Record<CharId, CharSet>; room?: Partial<RoomDef>; echoes?: EchoScene[]; init?: (w: GameWorld) => void; level?: Partial<Level>; checkpoint?: string; keep?: Progress; onHint?: (id: string) => void; onHintEnd?: (id: string) => void; onDid?: (id: string) => void } = {}) {
  const log: string[] = [], saves: SaveData[] = [], gone: string[] = [], ends: ({ level: string; checkpoint: string } | undefined)[] = [], input = createInput();
  const world = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: o.chars, onSave: d => { saves.push(d); }, onGoto: (l, c) => { gone.push(`${l}:${c}`); }, onEnd: n => { ends.push(n); }, neuf: () => level, ...(o.onHint ? { onHint: o.onHint } : {}), ...(o.onHintEnd ? { onHintEnd: o.onHintEnd } : {}), ...(o.onDid ? { onDid: o.onDid } : {}) });
  const level: Level = { id: 'puits', room: room(o.room), echoes: o.echoes ?? [], init: w => o.init?.(w as GameWorld), update: () => {}, ...o.level };
  world.enter(level, o.checkpoint ?? 'start', o.keep);
  const step = () => { input.update(); world.step(); };
  const robot = new Robot({ world, input, step }); robot.step(2);
  return { world, input, robot, log, saves, gone, ends, lamp };
}
