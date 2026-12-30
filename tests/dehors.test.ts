/** La terrasse : la scène du soleil prend le héros avant la brèche et l'y mène ; elle ne le ramène jamais en arrière. */
import { expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dehors from '../src/levels/dehors';
import { DEHORS } from '../src/levels/dehors.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';

it.each([1, -1])('on pousse toujours à droite : il s\'arrête, puis il avance encore, jusqu\'au soleil (issue %i)', seuil => {
  let fins = 0; const input = createInput(), w = createWorld({ audio: quietAudio(), input, models: MODELS, onSave: () => {}, onGoto: () => {}, onEnd: () => { fins++; }, neuf: () => dehors() } as Parameters<typeof createWorld>[0]);
  w.enter(dehors(), 'porte', { bag: [], grace: 0, flags: { seuil }, journal: [], playSeconds: 0 }); const pas = () => { input.update(); w.step(); };
  for (let i = 0; i < 60 * 14 && (w.player.frozen || i < 60); i++) pas(); w.hero.teleport({ x: 760, y: 236 }); input.injectMove({ x: 1, y: 0 });
  let x = w.player.pos.x, recule = 0, fige = 0; for (let i = 0; i < 60 * 30 && !fins; i++) { pas(); const n = w.player.pos.x; recule = Math.max(recule, x - n); x = n; if (w.player.frozen && !fige) fige = n; }
  expect(recule).toBeLessThan(.5); expect(fige).toBeLessThan(DEHORS.spawn.belvedere!.x - 50); expect(Math.abs(x - DEHORS.spawn.belvedere!.x)).toBeLessThan(1); expect(fins).toBe(1);
}, 60_000);
