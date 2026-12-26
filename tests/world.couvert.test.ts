/** Après une mort, il se relève sous nos yeux : aucune entrée de salle n'est derrière un drap, une pile ou un arc. Lu dans le relief que l'image montre vraiment. */
import { expect, it } from 'vitest';
import type { Vec2 } from '../src/core/types';
import type { Level } from '../src/levels/api';
import attelage from '../src/levels/attelage';
import cour from '../src/levels/cour';
import dortoir from '../src/levels/dortoir';
import fonderie from '../src/levels/fonderie';
import lampes from '../src/levels/lampes';
import lavoir from '../src/levels/lavoir';
import { loadPng } from '../tools/paint/kit';

/** Part du corps que le décor peint couvre, au sens du rendu (hiddenAt) : ce qui est peint là a son pied plus bas que les siens. */
function peint(l: Level) {
  const g = loadPng(`public/${l.room.art.geo}`), hauts = [6, 13, 20, 27, 34], bords = [-5, 0, 5];
  return (at: Vec2) => { let n = 0; for (const up of hauts) for (const dx of bords) { const x = Math.round(at.x + dx), y = Math.round(at.y - up); if (x >= 0 && y >= 0 && x < g.w && y < g.h && y + g.data[(y * g.w + x) * 4 + 2]! > at.y + 3) n++; } return n / 15; };
}
it.each(Object.entries({ attelage, cour, dortoir, fonderie, lampes, lavoir }))('%s : à chaque point d\'entrée, le décor peint ne le cache pas', (_, lieu) => {
  const l = lieu(), cache = peint(l); expect(cache(l.room.spawn.start!)).toBeLessThan(.25);
}, 60000);
