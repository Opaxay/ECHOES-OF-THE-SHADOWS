import { describe, expect, it } from 'vitest';
import { EPISODES, LEVELS, episodeOf, loadLevel, written } from '../src/levels/registry';
import { play } from './world.kit';

describe('suite des épisodes', () => {
  it('un épisode n\'est proposé que si son premier lieu est écrit', async () => {
    expect(EPISODES[0]).toEqual({ level: 'puits', checkpoint: 'start' }); expect(written('puits')).toBe(true); expect(written('nulle_part')).toBe(false);
    for (const e of EPISODES) { expect(written(e.level)).toBe(true); const l = await loadLevel(e.level); expect(l.id).toBe(e.level); }
  });
  it('chaque lieu appartient au dernier épisode commencé avant lui', () => {
    expect(['puits', 'lavoir', 'seuil', 'dehors'].map(episodeOf)).toEqual([0, 0, 0, 0]); EPISODES.forEach((e, i) => { expect(episodeOf(e.level)).toBe(i); }); expect(episodeOf('nulle_part')).toBe(0); expect(episodeOf(LEVELS.at(-1)!)).toBe(EPISODES.length - 1);
  });
  it('la fin d\'un épisode dit où continuer, et le héros ne bouge plus', () => {
    const { world: w, ends } = play(); w.endEpisode({ level: 'toits', checkpoint: 'start' }); w.endEpisode(); expect(ends).toEqual([{ level: 'toits', checkpoint: 'start' }, undefined]); expect(w.player.frozen).toBe(true);
  });
});
