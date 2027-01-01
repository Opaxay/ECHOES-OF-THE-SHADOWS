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
    expect(qui(b, 'WheelUp')).toEqual(['rotL']); expect(qui(b, 'WheelDown')).toEqual(['rotR']); for (const c of ['KeyR', 'KeyQ', 'KeyE', 'Shift+KeyR', 'Pad4', 'Pad5']) expect(qui(b, c).filter(a => !['quick2', 'pageL', 'pageR', 'rotL', 'rotR'].includes(a)), c).toEqual([]); expect(qui(b, 'KeyR')).toEqual(['quick2']);
    for (const a of ['rotL', 'rotR'] as const) expect([...b[a], ...FIXED[a]!].filter(c => c.startsWith('Key'))).toEqual([]);
    expect(qui(b, 'KeyT')).toEqual(['flip']); expect(b.use).toEqual(['Mouse0', 'Pad0']); expect(b.veil).toEqual(['Mouse2', 'Pad6']); expect(qui(b, 'ShiftLeft')).toEqual(['sprint']); expect(qui(b, 'Pad10')).toEqual(['sprint']);
  });
  it('chaque code ne commande qu\'un geste dans le jeu', () => { const b = defaultBindings(), vus = new Map<string, Action>(); for (const a of REMAPPABLE) for (const c of b[a]) { expect(vus.get(c), c).toBeUndefined(); vus.set(c, a); } });
  it('une ancienne sauvegarde ne ramène ni E, ni Maj sur la lanterne, ni R ; ce que le joueur avait changé reste', () => {
    memoire(JSON.stringify({ use: ['KeyE', 'Mouse0', 'Pad0'], veil: ['ShiftLeft', 'ShiftRight', 'Mouse2', 'Pad6'], rotR: ['KeyR', 'WheelDown', 'Pad5'], rotL: ['Shift+KeyR'], bell: ['KeyB', 'Pad3'] }));
    const b = loadBindings(); expect(b.use).toEqual(['Mouse0', 'Pad0']); expect(b.veil).toEqual(['Mouse2', 'Pad6']); expect(b.rotR).toEqual([]); expect(b.bell).toEqual(['KeyB', 'Pad1']); expect(b.sprint[0]).toBe('ShiftLeft');
  });
  it('une ancienne sauvegarde qui se croise avec les nouvelles touches : on repart de zéro, jamais deux gestes sur une touche', () => {
    memoire(JSON.stringify({ lantern: ['KeyF', 'Mouse2', 'Pad2'], veil: ['KeyV', 'Pad6'] })); expect(loadBindings()).toEqual(defaultBindings());
    memoire('{abîmé'); expect(loadBindings()).toEqual(defaultBindings()); memoire(JSON.stringify({ lantern: ['WheelUp', 'Pad5'] })); expect(loadBindings().quick1).toEqual(['KeyF', 'Pad2']);
  });
  it('réglages d\'avant les deux touches rapides : celle de la lanterne devient la première, ce qu\'il avait choisi reste, la seconde en prend une libre', () => {
    const avant = { ...defaultBindings(), lantern: ['KeyG', 'Pad2'], bell: ['Space', 'Pad3'] } as Record<string, string[]>; delete avant.quick1; delete avant.quick2; delete avant.helmet;
    memoire(JSON.stringify(avant)); let b = loadBindings(); expect([b.quick1, b.quick2, b.bell]).toEqual([['KeyG', 'Pad2'], ['KeyR', 'Pad3'], ['Space', 'Pad1']]);
    // R et Y servaient déjà à autre chose, B aussi : rien de tout cela ne bouge
    memoire(JSON.stringify({ ...avant, flip: ['KeyR', 'Pad3'], bell: ['Space', 'Pad11'], journal: ['Tab', 'Pad1'] })); b = loadBindings(); expect([b.quick1, b.flip, b.bell, b.journal]).toEqual([['KeyG', 'Pad2'], ['KeyR', 'Pad3'], ['Space', 'Pad11'], ['Tab', 'Pad1']]);
    expect(b.quick2.length).toBe(2); const vus = new Set<string>(); for (const a of REMAPPABLE) for (const c of b[a]) { expect(vus.has(c), c).toBe(false); vus.add(c); }
  });
  it('ce que le joueur change se retrouve au retour', () => { memoire(null); const b = defaultBindings(); expect(rebind(b, 'use', 'KeyG')).toBe(true); expect(rebind(b, 'sprint', 'KeyV')).toBe(true); saveBindings(b); expect(loadBindings()).toEqual(b); });
  it('la molette, LB et RB ne se donnent à personne ; aucun geste ne perd sa dernière touche', () => {
    const b = defaultBindings(); for (const c of ['WheelUp', 'WheelDown', 'Pad4', 'Pad5']) expect(rebind(b, 'quick1', c), c).toBe(false);
    expect(rebind(b, 'quick1', 'Mouse0')).toBe(false); expect(rebind(b, 'use', 'KeyF')).toBe(false); expect(b).toEqual(defaultBindings()); // rien à échanger : refusé, et rien n'a bougé
    expect(rebind(b, 'use', 'Mouse2')).toBe(true); expect(b.veil).toEqual(['Mouse0', 'Pad6']); expect(rebind(b, 'quick1', 'KeyT')).toBe(true); expect(b.flip).toEqual(['KeyF', 'Pad11']);
    const codes = ['KeyW', 'KeyF', 'Space', 'Mouse0', 'Mouse1', 'Mouse2', 'ShiftLeft', 'Tab', 'KeyC', 'KeyG', 'KeyT', 'Mouse3']; let s = 11; const hasard = (n: number) => { s = (s * 16807) % 2147483647; return s % n; };
    for (let i = 0; i < 4000; i++) { rebind(b, REMAPPABLE[hasard(REMAPPABLE.length)]!, codes[hasard(codes.length)]!); expect(mainVide(b)).toEqual([]); }
    const vus = new Map<string, Action>(); for (const a of REMAPPABLE) for (const c of b[a]) { expect(vus.get(c), `${c} : ${vus.get(c)} et ${a}`).toBeUndefined(); vus.set(c, a); }
  });
});
