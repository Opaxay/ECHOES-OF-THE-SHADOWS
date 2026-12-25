/**
 * LA FRISE : npx tsx tools/rooms/frise.ts
 * Elle recopie de vrais morceaux du puits et du lavoir : à relancer si l'un des deux est repeint.
 * Départ et soirs : frise.soirs.ts ; lavoir, maison, bois : frise.maisons.ts ; sol : frise.sol.ts ; la bande du bas : frise.nuit.ts.
 */
import { join } from 'node:path';
import { PLAN } from '../../src/levels/frise.room';
import { saveSurface } from '../paint/kit';
import { maisons } from './frise.maisons';
import { nuit } from './frise.nuit';
import { Bande, SALLES, salle } from './frise.pinceaux';
import { soirs } from './frise.soirs';
import { ourlet, sol } from './frise.sol';

const d = new Bande(PLAN.w, PLAN.h), P = PLAN.depart, puits = salle('puits');
soirs(d); maisons(d); sol(d); ourlet(d); nuit(d, puits);
d.colle(puits, P.x0, 0, P.x1 - P.x0, 270, P.x0 + P.dx, P.dy, { ok: (x, y) => y < PLAN.haut || x < PLAN.vue.depart[1] + 480 });
saveSurface(d.s, join(SALLES, 'frise'));
