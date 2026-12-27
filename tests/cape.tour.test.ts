/** Caché sous la cape, pile sur le chemin d'un géant : il touche, ne trouve personne, fait le tour et continue sa ronde. Il ne marche jamais sur place, et on peut repartir. */
import { describe, expect, it } from 'vitest';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import type { Level } from '../src/levels/api';
import fonderie from '../src/levels/fonderie';
import lampes from '../src/levels/lampes';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { bodies } from './world.kit';

function passer(neuf: () => Level, point: string, flags: Record<string, number>, x: number, y: number, qui: (id: string) => boolean) {
  const log: string[] = [], input = createInput(), w = createWorld({ audio: quietAudio(log), input, models: MODELS, chars: bodies(), neuf, onSave: () => {} });
  w.enter(neuf(), point, { bag: [], grace: 0, flags, journal: [], playSeconds: 0 }); const r = new Robot({ world: w, input, step: () => { input.update(); w.step(); } }); r.until(() => !w.player.frozen, 40); r.wait(.5);
  w.hero.teleport({ x, y }); r.press('veil', true); const vus = new Map<string, { x: number; y: number; t: number }>(); let fixe = 0, min = 1e9, pris = false; const cotes = new Map<string, Set<number>>();
  for (let i = 0; i < 60 * 90 && !pris; i++) {
    r.step(); pris ||= w.revenu || w.player.frozen;
    for (const v of w.watchers) if (qui(v.id)) {
      const l = vus.get(v.id); if (v.anim !== 'walk' || !l || Math.hypot(l.x - v.pos.x, l.y - v.pos.y) > 3) vus.set(v.id, { x: v.pos.x, y: v.pos.y, t: w.time }); else fixe = Math.max(fixe, w.time - l.t);
      if (Math.abs(v.pos.y - y) < 60 && Math.abs(v.pos.x - x) > 34) { const s = cotes.get(v.id) ?? new Set<number>(); s.add(Math.sign(v.pos.x - x)); cotes.set(v.id, s); } if (v.state !== 'script') min = Math.min(min, Math.hypot(v.pos.x - x, v.pos.y - y));
    }
  }
  r.press('veil', false); return { fixe, min, pris, traverse: [...cotes.values()].some(s => s.size === 2), touches: log.filter(l => l === 'bell' || l === 'touch').length };
}

describe('la cape sur leur chemin', { timeout: 120_000 }, () => {
  it('à la forge, celui qui écoute fait le tour et reprend sa ronde', () => {
    for (const [x, y] of [[427, 320], [400, 330], [430, 345], [445, 334]] as const) { const q = passer(() => fonderie(), 'start', { echo_encoche: 1, echo_veillee: 1, vu_cape: 1 }, x, y, id => id === 'ecouteur'); expect(q.pris, `${x},${y}`).toBe(false); expect(q.fixe, `${x},${y}`).toBeLessThan(1.5); expect(q.traverse, `${x},${y}`).toBe(true); expect(q.min, `${x},${y}`).toBeGreaterThan(18); }
  });
  it('dans l\'allée étroite des lampes aussi, en se serrant', () => {
    for (const [x, y] of [[505, 353], [470, 360], [300, 427], [620, 496]] as const) { const q = passer(() => lampes(), 'lueur', {}, x, y, id => id.startsWith('ronde')); expect(q.pris, `${x},${y}`).toBe(false); expect(q.fixe, `${x},${y}`).toBeLessThan(1.5); expect(q.traverse, `${x},${y}`).toBe(true); }
  });
});
