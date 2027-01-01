/**
 * L'ALLÉE DES GÉANTS. (src/levels/allee.ts) Qui marche sans s'arrêter est pris dans le premier tiers, prévenu avant ; qui s'arrête entre deux heures passe ; un demi-pas de trop prévient et ne tue pas.
 * Et pris dans la nef, on repart à l'entrée de la nef, d'où qu'on y soit revenu.
 */
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../src/core/types';
import { MODELS } from '../src/art/models/index';
import { createInput } from '../src/input/input';
import dortoir from '../src/levels/dortoir';
import { DORTOIR } from '../src/levels/dortoir.room';
import { createWorld } from '../src/world/index';
import { quietAudio } from '../src/world/quiet';
import { Robot } from '../src/world/robot';
import { passage } from '../tools/allee.joueurs';

/** la nef va de 1062 à 196 : son premier tiers s'arrête là */
const TIERS = 767, NEF = DORTOIR.spawn.nef!;
const partie = (point: string, keep: object = {}) => {
  const saves: SaveData[] = [], input = createInput(), w = createWorld({ audio: quietAudio([]), input, models: MODELS, neuf: () => dortoir(), onSave: d => { saves.push(structuredClone(d)); } });
  w.enter(dortoir(), point, { bag: [], grace: 0, flags: { dortoir_cloche: 1, vu_cape: 1 }, journal: [], playSeconds: 0, ...keep } as never);
  return { w, saves, r: new Robot({ world: w, input, step: () => { input.update(); w.step(); } }) };
};
/** Le géant le plus proche nous prend ; on est rendu à l'entrée de la nef, et la partie enregistrée le dit dès le premier instant. Rend le temps que cela a pris, s. */
function pris({ w, r, saves }: ReturnType<typeof partie>): number {
  const h = w.player.pos, l = w.watchers.filter(q => q.standing && q.id !== 'sonneur').sort((a, b) => Math.hypot(a.pos.x - h.x, a.pos.y - h.y) - Math.hypot(b.pos.x - h.x, b.pos.y - h.y)), monde = w.level, n = saves.length; let s = 0;
  for (const v of l) { w.level.onCaught!(w, v); if (w.player.frozen) break; } expect(w.player.frozen).toBe(true); r.step(2); expect(saves.length).toBeGreaterThan(n); expect(saves.at(-1)!.checkpoint).toBe('nef');
  expect(r.until(() => { s += 1 / 60; return w.level !== monde && !w.player.frozen; }, 14)).toBe(true); expect(Math.hypot(w.player.pos.x - NEF.x, w.player.pos.y - NEF.y)).toBeLessThan(3); expect(w.checkpointId).toBe('nef'); expect(w.reprise.salle?.checkpoint).toBe('nef'); expect(saves.at(-1)!.checkpoint).toBe('nef'); return s;
}

describe('l\'allée des géants', { timeout: 120_000 }, () => {
  it('marcher sans s\'arrêter ne passe plus, et l\'on a été prévenu', () => {
    for (const i of [0, 2, 5, 8]) { const p = passage('droit', i); expect(p.pris).toBe(true); expect(p.y).toBeGreaterThanOrEqual(TIERS); expect(p.glas).toBeGreaterThan(0); expect(p.avant).toBeGreaterThan(.7); } expect(passage('court', 4).pris).toBe(true);
    for (const i of [1, 6]) for (const j of ['bien', 'mal']) expect(passage(j, i).arrive).toBe(true);
  });

  it('pris dans la nef, on repart à son entrée, jamais de la chambre', () => {
    const a = partie('nef'), un = pris(a), deux = pris(a); expect(un).toBeLessThan(7.5); expect(deux).toBeLessThan(un - .8);
    // quittée puis reprise, à chaque palier, avec la photo de la salle, sans elle, ou avec celle d'une chambre où l'on est déjà mort
    for (const point of ['nef', 'jour', 'poele', 'parvis']) for (const salle of ['nef', null, 'reveil']) { const flags = { dortoir_cloche: 1, dortoir_lit: 2, vu_cape: 1 }; pris(partie(point, { flags, ...(salle && { salle: { level: 'dortoir', checkpoint: salle, morts: salle === 'nef' ? 0 : 1, bag: [], grace: 0, flags: salle === 'nef' ? flags : {}, journal: [] } }) })); }
  });
});
