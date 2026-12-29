/**
 * CE QUI RÉPOND DANS LA FORGE (toucher.ts dit la règle) : tout ce qu'un joueur y a touché sans que rien ne réponde. La poche se balance au bout de sa chaîne, le tas remue, l'argile sonne creux, le feu brûle.
 * Aucune de ces choses ne sert : elles le disent, et l'on passe à la suivante.
 */
import type { Script, World } from './api';
import { FONDERIE_GEO as G } from './fonderie.room';
import { borne, type Main as Base, Toucher, zone } from './toucher';

/** Ce que le lieu prête. */
export interface Main extends Base { /** la poche reçoit une poussée */ pousser(): void; /** un souffle sur l'étoffe du soufflet */ souffler(): void }
/** Jusqu'où il se déplace pour toucher ce qu'on lui montre, px : on le guette. */
const VA = 70, M = G.wallY;

export class ChosesForge extends Toucher {
  constructor(w: World, protected override a: Main) {
    super(w, a); const B = G.poche, T = G.adieu.tas, R = G.relief, S = G.soufflet, F = G.four, moi = this;
    this.liste = [
      { zone: zone(B.x - 20, B.x + 20, B.y - 150, B.y - 28), pied: () => ({ x: B.x - 2, y: B.y + 13 }), geste: () => moi.toque(B, [['chain', .4, 1.1], ['spoon', .3, .7]], () => { a.pousser(); }) },
      { zone: zone(T.x - 20, T.x + 20, T.y - 46, T.y + 5), pied: () => ({ x: T.x, y: T.y + 14 }), geste: () => moi.secoue(['tas_fondeur'], T, [['spoon', .35, .9], ['step_wood', .3, 1.2]]) },
      ...G.braises.map(b => ({ zone: zone(b.x - b.r - 2, b.x + b.r + 2, b.y - b.h - 14, b.y + 6), pied: () => ({ x: b.x, y: b.y + b.r + 10 }), geste: () => moi.brule(b, b.h) })),
      ...G.chapes.map((c, i) => ({ zone: zone(c.x - c.r, c.x + c.r, c.y - c.h - 6, c.y + 8), pied: () => ({ x: c.x, y: c.y - c.r - 8 }), geste: (): Script => moi.toque(c, [['knock', .45, .6 + .05 * i], ['bronze_push', .06, 2 + .1 * i]], undefined, 's') })),
      { zone: zone(S.x0, S.x1, S.y0 - S.h, S.y1), pied: x => ({ x: borne(x, S.x0 + 6, S.x1 - 6), y: S.y0 - 9 }), geste: x => moi.toque({ x, y: S.y0 }, [['step_wood', .4, .9], ['cape', .35, .7]], () => { a.souffler(); }, 's') },
      { zone: zone(F.gueule.x - F.gueule.half, F.gueule.x + F.gueule.half, F.y1 - F.gueule.h, F.y1 + 8), pied: x => ({ x: borne(x, F.gueule.x - 12, F.gueule.x + 12), y: F.y1 + 14 }), geste: x => moi.brule({ x, y: F.y1 + 4 }, 18) },
      { zone: zone(R.x0, R.x1, M - R.z1, M - R.z0 + 14), pied: x => ({ x: borne(x, R.x0 + 8, R.x1 - 8), y: M + 13 }), geste: x => moi.toque({ x, y: M }, [['touch', .5, .7], ['step_stone', .2, .8]], () => { w.burst('dust', { x, y: M + 2, z: 34 }, 4); }) },
    ];
  }
  montrer() { return this.appuyer(VA); }
}
