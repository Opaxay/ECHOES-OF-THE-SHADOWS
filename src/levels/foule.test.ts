import { describe, expect, it } from 'vitest';
import type { Puppet } from '../core/types';
import { updatePuppet } from '../puppets/index';
import type { World } from './api';
import { Foule } from './foule';

const LA = { x: 200, y: 230 }, HAUT = { x: 420, y: 150, z: 140 };
function rue(n = 16) {
  const gens = new Map<string, Puppet>();
  // le strict nécessaire d'un monde
  const w = {
    room: { screens: [{ id: 'f', y: 150, x0: 0, x1: 480, z0: 0, z1: 150 }] }, removePuppet: (id: string) => { gens.delete(id); },
    puppet: (id: string, o: Partial<Puppet>) => { const p = { z: 0, scale: 1, facing: 1, animTime: 0, alpha: 1, eyes: 0, dread: 0, ...o } as Puppet; gens.set(id, p); return p; },
  } as unknown as World;
  const f = new Foule(w, Array.from({ length: n }, (_, i) => ({ x: 34 + (i % 8) * 58, z: 14 + (i >> 3) * 60, screen: 'f' })));
  return { f, gens, passe: (s: number, a?: () => void) => { for (let i = 0; i < s * 60; i++) { a?.(); f.update(1 / 60); for (const p of gens.values()) updatePuppet(p, 1 / 60); } } };
}

describe('la foule', () => {
  it('trouve, perd, cherche, et trouve autre chose', () => {
    const { f, passe } = rue(); expect(f.voit(LA)).toBe(0);
    passe(4, () => f.regarde(LA)); expect(f.voit(LA)).toBeGreaterThan(0.7); expect(f.voit(HAUT)).toBe(0);
    passe(5, () => f.regarde(null)); expect(f.voit(LA)).toBeLessThan(0.35);
    passe(5, () => f.regarde(HAUT)); expect(f.voit(HAUT)).toBeGreaterThan(0.7);
  });
  it('ne tourne pas la tête d\'un seul mouvement', () => {
    const { f, passe } = rue(), vus: number[] = []; for (let i = 0; i < 8; i++) { passe(0.5, () => f.regarde(LA)); vus.push(f.voit(LA)); }
    expect(new Set(vus).size).toBeGreaterThan(3);
  });
  it('suit ce qui marche', () => { const { f, passe } = rue(); let x = 60; passe(8, () => { x += 0.4; f.regarde({ x, y: 230 }); }); expect(f.voit({ x, y: 230 })).toBeGreaterThan(0.6); });
  it('rentre, et revient quand on la rassure, même au milieu de la peur', () => {
    const { f, passe } = rue(); f.effraie(LA); passe(3); expect(f.gens.every(q => q.parti)).toBe(true); passe(2, () => f.regarde(LA)); expect(f.voit(LA)).toBe(0);
    f.rassure(); passe(11, () => f.regarde(LA)); expect(f.gens.some(q => q.parti)).toBe(false); expect(f.voit(LA)).toBeGreaterThan(0.6);
    f.effraie(LA); passe(0.2); f.rassure(); passe(9); expect(f.gens.some(q => q.parti || q.geste)).toBe(false);
  });
  it('s\'en va sans rien laisser', () => { const { f, gens } = rue(20); expect(gens.size).toBe(20); f.retire(); expect(gens.size).toBe(0); });
});
