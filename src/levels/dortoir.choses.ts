/** CE QUI RÉPOND DANS LA CHAMBRE (toucher.ts dit la règle) : le moule d'argile cassé en deux, le bronze qui a débordé, les souliers et le chapeau de celui d'à côté. */
import type { World } from './api';
import { PLAN as P } from './dortoir.room';
import { type Main, Toucher, zone } from './toucher';

/** Les deux moitiés du moule, où le peintre les a mises (tools/rooms/dortoir.nef.ts, `coulee`). */
const COQUES = [{ x: 232, y: 1155 }, { x: 252, y: 1166 }] as const, VA = 90;
const SOULIERS = { x: 389, y: 1160 }, CHAPEAU = { x: P.poteauE - 4, y: 1162, z: P.crochet };

export class ChosesChambre extends Toucher {
  constructor(w: World, a: Main) {
    super(w, a); const f = P.flaque, moi = this;
    this.liste = [
      // l'argile sonne creux, et le creux garde la note de ce qu'on y a coulé : la nôtre
      ...COQUES.map(c => ({ zone: zone(c.x - 10, c.x + 10, c.y - 11, c.y + 11), pied: () => ({ x: c.x - 2, y: c.y + 13 }), geste: () => moi.baisse(c, [['knock', .4, 1.5], ['bell', .1, 1.6]], () => { w.burst('dust', { ...c, z: 3 }, 4); }) })),
      { zone: zone(f.x - f.rx, f.x + f.rx, f.y - f.ry, f.y + f.ry), pied: () => ({ x: f.x - 4, y: f.y + f.ry + 6 }), geste: () => moi.baisse(f, [['spoon', .3, 1.1], ['bronze_push', .06, 2]], () => { w.ripple(f, .4); }) },
      { zone: zone(SOULIERS.x - 13, SOULIERS.x + 13, SOULIERS.y - 9, SOULIERS.y + 5), pied: () => ({ x: SOULIERS.x, y: SOULIERS.y + 11 }), geste: () => moi.baisse(SOULIERS, [['step_wood', .35, .8], ['step_cloth', .3, 1]]) },
      { zone: zone(CHAPEAU.x - 12, CHAPEAU.x + 10, CHAPEAU.y - CHAPEAU.z - 10, CHAPEAU.y - CHAPEAU.z + 12), pied: () => ({ x: CHAPEAU.x - 6, y: CHAPEAU.y + 10 }), geste: () => moi.toque(CHAPEAU, [['cape', .4, 1.2]], () => { w.burst('dust', { ...CHAPEAU }, 5); }) },
    ];
  }
  montrer() { return this.appuyer(VA, q => q.y > P.cloison.y); }
}
