/** Aucun appui perdu, aucun appui compté deux fois : la touche pressée un peu avant la fin d'un geste part dès qu'il est libre. */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/types';
import type { Script } from '../src/levels/api';
import type { GameWorld } from '../src/world/index';
import { bodies, play } from './world.kit';

/** Un lieu dont le point `p` fige le héros `duree` s ; rend le nombre de fois où il a servi. */
const lieu = (duree = .43, lit = false) => {
  let n = 0; const p = play({ chars: bodies(), init: g => { g.player.pos = { x: 130, y: 200 }; g.player.facing = 'n'; g.hotspots.push({ id: 'p', x: 130, y: 184, r: 30, enabled: true }); g.addObject('chaise', { x: 160, y: 200, z: 0 }); },
    level: { onUse: w => { n++; w.run((function* (): Script { w.player.frozen = true; yield duree; w.player.frozen = false; })()); }, update: w => { if (lit && w.player.frozen) w.input.pressed('use'); } } });
  p.robot.step(4); return { ...p, combien: () => n };
};
const fige = (w: GameWorld, s: number) => w.run((function* (): Script { w.player.frozen = true; yield s; w.player.frozen = false; })());

describe('l\'appui en avance', () => {
  it('« agir » : à tous les rythmes, pas un appui perdu dans les dernières images, pas un de trop', () => {
    const faux: string[] = []; for (let avant = 1; avant <= 40; avant++) {
      const { world: w, robot: r, combien } = lieu(); r.tap('use'); expect(r.until(() => w.player.frozen, 1)).toBe(true); let reste = 0; // le même geste, pour connaître son nombre d'images
      { const q = lieu(); q.robot.tap('use'); q.robot.until(() => q.world.player.frozen, 1); while (q.world.player.frozen) { q.robot.step(); reste++; } }
      if (avant >= reste) break; r.step(reste - avant); expect(w.player.frozen).toBe(true); r.tap('use'); r.wait(2.5); const attendu = avant <= 12 ? 2 : 1; if (combien() !== attendu) faux.push(`${avant} images avant : ${combien()} au lieu de ${attendu}`);
    }
    expect(faux).toEqual([]);
  });
  it('la lanterne, la cloche, un cran de rotation', () => {
    for (const a of ['lantern', 'bell', 'rotR', 'rotL'] as Action[]) {
      const { world: w, robot: r, log } = lieu(), yaw = w.objects[0]!.yaw; if (a.startsWith('rot')) { r.aim(160, 200, 8); r.step(3); } fige(w, .3); r.step(8); r.tap(a); const fait = () => a === 'lantern' ? !w.lantern.carried : a === 'bell' ? log.includes('bell') : w.objects[0]!.yaw !== yaw;
      expect(fait(), a).toBe(false); r.wait(1.2); expect(fait(), a).toBe(true); expect(log.filter(s => s === 'lantern_put' || s === 'bell').length, a).toBeLessThan(2); if (a.startsWith('rot')) expect(Math.min((w.objects[0]!.yaw - yaw + 16) % 16, (yaw - w.objects[0]!.yaw + 16) % 16)).toBe(1);
    }
  });
  it('sonné par une chute, il fait aussitôt ce qu\'on a demandé', () => { const { world: w, robot: r } = lieu(); (w.hero as unknown as { stunned: number }).stunned = .15; r.step(2); r.tap('lantern'); r.wait(.5); expect(w.lantern.carried).toBe(false); });
  it('le dernier pressé, et lui seul', () => { const { world: w, robot: r, log, combien } = lieu(); fige(w, .3); r.step(8); r.tap('use'); r.tap('lantern'); r.wait(2); expect(combien()).toBe(0); expect(log.filter(s => s === 'lantern_put')).toHaveLength(1); });
});

describe('ce qu\'il ne traverse pas', () => {
  it('une scène, même pressé à la dernière image', () => { for (const s of [1.6, 6]) { const { world: w, robot: r } = lieu(); fige(w, s); while (w.player.frozen) { r.press('lantern', false); r.step(); r.press('lantern', true); r.step(); } r.press('lantern', false); r.wait(1); expect(w.lantern.carried, `${s}`).toBe(true); } });
  it('un menu', () => { const { world: w, robot: r } = lieu(); fige(w, .3); r.step(10); r.tap('lantern'); w.forget(); r.wait(1); expect(w.lantern.carried).toBe(true); });
  it('un souvenir ou une extinction', () => {
    const a = lieu(); fige(a.world, .3); a.robot.step(10); a.robot.tap('lantern'); a.world.playEcho({ id: 'e', at: { x: 0, y: 0 }, r: 1, *play() { yield 1; } }); a.robot.wait(3); expect(a.world.lantern.carried).toBe(true);
    const b = lieu(); fige(b.world, .3); b.robot.step(10); b.robot.tap('bell'); b.world.snuff(); b.robot.wait(8); expect(b.log.filter(s => s === 'bell')).toEqual([]);
  });
  it('un autre lieu', () => { const { world: w, robot: r } = lieu(); fige(w, .3); r.step(10); r.tap('lantern'); w.enter(w.level, 'start'); r.wait(1); expect(w.lantern.carried).toBe(true); });
  it('un appui que le lieu a déjà compté', () => { const { world: w, robot: r, combien } = lieu(.43, true); r.tap('use'); r.until(() => w.player.frozen, 1); r.step(18); r.tap('use'); r.wait(2); expect(combien()).toBe(1); });
  it('un appui normal ne part qu\'une fois', () => { const { robot: r, combien } = lieu(.1); r.tap('use'); r.wait(2); expect(combien()).toBe(1); });
});
