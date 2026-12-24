import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearGame, loadGame, saveGame } from '../src/world/save';
import { play } from './world.kit';

describe('sauvegarde', () => {
  beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); });
  it('un point de passage retient sac, nature, drapeaux et carnet ; on reprend à l\'identique', () => {
    const { world: w, saves, robot: r } = play({ init: q => { q.player.bag[2] = 'balle'; } }); w.weigh(.35); w.flags.porte = 1; w.sketch('chien'); r.step(60); w.checkpoint('loin'); expect(saves.length).toBe(1); expect(saveGame(saves[0]!)).toBe(true);
    const d = loadGame()!; expect(d).toMatchObject({ version: 1, level: 'puits', checkpoint: 'loin', bag: ['balle'], flags: { porte: 1 }, journal: ['chien'] }); expect(d.grace).toBeCloseTo(.35); expect(d.playSeconds).toBeGreaterThan(.9);
    const { world: b } = play({ checkpoint: d.checkpoint, keep: d }); expect(b.player.pos).toEqual({ x: 60, y: 260 }); expect(b.player.bag).toContain('balle'); expect(b.flags.porte).toBe(1); expect(b.grace).toBeCloseTo(.35);
  });
  it('ignore une sauvegarde absente, abîmée ou d\'une autre version', () => { expect(loadGame()).toBeNull(); localStorage.setItem('echoes.partie', '{oups'); expect(loadGame()).toBeNull(); localStorage.setItem('echoes.partie', '{"version":9}'); expect(loadGame()).toBeNull(); clearGame(); expect(loadGame()).toBeNull(); });
});
