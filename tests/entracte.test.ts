/** Entre deux chapitres : le passage va jusqu'au bout, son image attend, et seule la cloche ouvre la suite. */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/types';
import { BANK } from '../src/audio/bank';
import { ACTIONS, createInput } from '../src/input/input';
import { loadOptions } from '../src/ui/options';
import { Entracte, FICHES } from '../src/ui/passages';
import { quietAudio } from '../src/world/quiet';
import { bodies } from './world.kit';

const chars = bodies(), DT = 1 / 60, AUTRES = ACTIONS.filter(a => a !== 'bell');
/** Un passage, son clavier, et tout ce qu'il fait entendre. */
function passage(n: number) {
  const input = createInput(), sons: { t: number; id: string }[] = [], musique: string[] = []; let t = 0;
  const audio = { ...quietAudio(), sfx: (id: string) => { sons.push({ t, id }); }, music: (id: string) => { musique.push(id); } } as unknown as ConstructorParameters<typeof Entracte>[1]['audio'];
  const e = new Entracte(n, { chars, input, audio, options: { ...loadOptions(), lang: 'fr' }, couvert: true });
  const pas = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) { input.update(); t += DT; if (e.update(DT)) return true; } return false; };
  const appuie = (a: Action, s = .1) => { input.inject(a, true); const parti = pas(s); input.inject(a, false); return pas(.05) || parti; };
  return { e, input, sons, musique, pas, appuie, get t() { return t; } };
}

describe.each(FICHES.map((_, n) => n))('le passage %i', n => {
  it('aucune touche ne le coupe ni ne le presse, et rien n\'est retenu de ce qu\'on a appuyé avant la fin', () => {
    const p = passage(n); p.pas(.1); const dur = p.e.passage!.dur; expect(dur).toBeGreaterThan(8); expect(dur).toBeLessThan(18);
    for (let i = 0; p.t < dur - 1.6; i++) expect(p.appuie(ACTIONS[i % ACTIONS.length]!, i % 4 ? .1 : 1.3), `à ${p.t.toFixed(1)} s`).toBe(false);
    expect(p.e.attend).toBe(false); expect(p.sons.some(s => s.id === 'bell')).toBe(false); expect(p.pas(4)).toBe(false); expect(p.e.attend).toBe(true); expect(p.t).toBeGreaterThan(dur);
  });
  it('au bout il attend, une minute s\'il le faut ; il n\'y a que la cloche', () => {
    const p = passage(n); p.pas(p.e.passage?.dur ?? 0); p.pas(20); expect(p.e.attend).toBe(true); const dur = p.e.passage!.dur; expect(p.pas(60)).toBe(false);
    for (const a of AUTRES) expect(p.appuie(a), a).toBe(false); expect(p.appuie('cancel', 1.5)).toBe(false); expect(p.e.attend).toBe(true);
    // pendant l'attente, aucun geste : au plus ce qui bat et s'éteint
    expect(p.sons.filter(s => s.t > dur + .5 && s.id !== 'heart')).toEqual([]); expect(p.sons.filter(s => s.t > dur + 8)).toEqual([]);
    const avant = p.t; expect(p.appuie('bell')).toBe(false); expect(p.sons.filter(s => s.id === 'bell')).toHaveLength(1); expect(p.e.attend).toBe(false); expect(p.appuie('bell')).toBe(false); expect(p.pas(4)).toBe(true); expect(p.t - avant).toBeLessThan(3); expect(p.sons.filter(s => s.id === 'bell')).toHaveLength(1);
  });
  it('tous ses sons existent, et ils se suivent', () => {
    const p = passage(n); p.pas(20); const notes = p.e.passage!.notes; expect(notes.length).toBeGreaterThan(3); for (const [, id] of notes) expect(BANK, id).toHaveProperty(id); expect(notes.map(x => x[0])).toEqual([...notes.map(x => x[0])].sort((a, b) => a - b));
  });
});
