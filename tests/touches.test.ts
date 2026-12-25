/** Les touches : ce que le créateur a demandé, ce qu'un joueur peut changer, et ce qu'une ancienne sauvegarde ne doit pas ramener. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultBindings, FIXED, loadBindings, rebind, REMAPPABLE, saveBindings, type Bindings } from '../src/input/bindings';
import type { Action } from '../src/core/types';

const memoire = (texte: string | null) => { let v = texte; vi.stubGlobal('localStorage', { getItem: () => v, setItem: (_: string, n: string) => { v = n; } }); return () => v; };
const qui = (b: Bindings, code: string) => (Object.keys(b) as Action[]).filter(a => b[a].includes(code) || FIXED[a]?.includes(code));
const mainVide = (b: Bindings) => REMAPPABLE.filter(a => !b[a].some(c => !c.startsWith('Pad')) );
afterEach(() => { vi.unstubAllGlobals(); });

describe('les touches', () => {
  it('molette pour tourner et rien d\'autre, T pour retourner, clics pour agir et cacher, Maj pour courir', () => {
    const b = defaultBindings();
    expect(qui(b, 'WheelUp')).toEqual(['rotL']); expect(qui(b, 'WheelDown')).toEqual(['rotR']); for (const c of ['KeyR', 'KeyQ', 'KeyE', 'Shift+KeyR']) expect(qui(b, c), c).toEqual([]);
    for (const a of ['rotL', 'rotR'] as const) expect([...b[a], ...FIXED[a]!].filter(c => c.startsWith('Key'))).toEqual([]);
    expect(qui(b, 'KeyT')).toEqual(['flip']); expect(b.use).toEqual(['Mouse0', 'Pad0']); expect(b.veil).toEqual(['Mouse2', 'Pad6']); expect(qui(b, 'ShiftLeft')).toEqual(['sprint']); expect(qui(b, 'Pad10')).toEqual(['sprint']);
  });
  it('chaque code ne commande qu\'un geste dans le jeu', () => { const b = defaultBindings(), vus = new Map<string, Action>(); for (const a of REMAPPABLE) for (const c of b[a]) { expect(vus.get(c), c).toBeUndefined(); vus.set(c, a); } });
  it('une ancienne sauvegarde ne ramène ni E, ni Maj sur la lanterne, ni R ; ce que le joueur avait changé reste', () => {
    memoire(JSON.stringify({ use: ['KeyE', 'Mouse0', 'Pad0'], veil: ['ShiftLeft', 'ShiftRight', 'Mouse2', 'Pad6'], rotR: ['KeyR', 'WheelDown', 'Pad5'], rotL: ['Shift+KeyR'], bell: ['KeyB', 'Pad3'] }));
    const b = loadBindings(); expect(b.use).toEqual(['Mouse0', 'Pad0']); expect(b.veil).toEqual(['Mouse2', 'Pad6']); expect(b.rotR).toEqual([]); expect(b.bell).toEqual(['KeyB', 'Pad3']); expect(b.sprint[0]).toBe('ShiftLeft');
  });
  it('une ancienne sauvegarde qui se croise avec les nouvelles touches : on repart de zéro, jamais deux gestes sur une touche', () => {
    memoire(JSON.stringify({ lantern: ['KeyF', 'Mouse2', 'Pad2'], veil: ['KeyV', 'Pad6'] })); expect(loadBindings()).toEqual(defaultBindings());
    memoire('{abîmé'); expect(loadBindings()).toEqual(defaultBindings()); memoire(JSON.stringify({ lantern: ['WheelUp', 'Pad5'] })); expect(loadBindings().lantern).toEqual(['KeyF', 'Pad2']);
  });
  it('ce que le joueur change se retrouve au retour', () => { memoire(null); const b = defaultBindings(); expect(rebind(b, 'use', 'KeyG')).toBe(true); expect(rebind(b, 'sprint', 'KeyV')).toBe(true); saveBindings(b); expect(loadBindings()).toEqual(b); });
  it('la molette, LB et RB ne se donnent à personne ; aucun geste ne perd sa dernière touche', () => {
    const b = defaultBindings(); for (const c of ['WheelUp', 'WheelDown', 'Pad4', 'Pad5']) expect(rebind(b, 'lantern', c), c).toBe(false);
    expect(rebind(b, 'lantern', 'Mouse0')).toBe(false); expect(rebind(b, 'use', 'KeyF')).toBe(false); expect(b).toEqual(defaultBindings()); // rien à échanger : refusé, et rien n'a bougé
    expect(rebind(b, 'use', 'Mouse2')).toBe(true); expect(b.veil).toEqual(['Mouse0', 'Pad6']); expect(rebind(b, 'lantern', 'KeyT')).toBe(true); expect(b.flip).toEqual(['KeyF', 'Pad11']);
    const codes = ['KeyW', 'KeyF', 'Space', 'Mouse0', 'Mouse1', 'Mouse2', 'ShiftLeft', 'Tab', 'KeyC', 'KeyG', 'KeyT', 'Mouse3']; let s = 11; const hasard = (n: number) => { s = (s * 16807) % 2147483647; return s % n; };
    for (let i = 0; i < 4000; i++) { rebind(b, REMAPPABLE[hasard(REMAPPABLE.length)]!, codes[hasard(codes.length)]!); expect(mainVide(b)).toEqual([]); }
    const vus = new Map<string, Action>(); for (const a of REMAPPABLE) for (const c of b[a]) { expect(vus.get(c), `${c} : ${vus.get(c)} et ${a}`).toBeUndefined(); vus.set(c, a); }
  });
});
