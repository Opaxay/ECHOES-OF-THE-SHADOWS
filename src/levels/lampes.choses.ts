/**
 * CE QUI RÉPOND DANS LA LOGE, et les lampes du mur (toucher.ts dit la règle). Une seule en dit plus que les autres, et c'est en se brûlant qu'on l'entend (`flamme`).
 */
import type { Light, SfxId, Vec2 } from '../core/types';
import type { Script, World } from './api';
import { LAMPES_GEO as G, LAMPES_BANC } from './lampes.room';
import { pendant } from './seuil.echos';
import { borne, type Chose, type Main as Base, Toucher, zone } from './toucher';

const M = G.loge.n, N = G.nord;
/** Jusqu'où il se déplace pour toucher ce qu'on lui montre, px : dans les allées on le guette, dans la loge il a tout son temps. */
const K = { va: 90, loge: 460 };
/** Ce que le lieu prête. */
export interface Main extends Base {
  /** la main passe devant la flamme, 0..1 */ devant(k: number): void; /** il se cache un peu plus */ gemir(): void; /** celui dont la main passe là se retire */ frole(x: number): void;
  /** une lampe du mur répond ; faux si c'est la nôtre, qui ne sait pas */ repond(x: number): void;
  /** le bout d'étoffe pris au barreau se soulève, 0..1 */ etoffe(k: number): void; /** l'éteignoir qu'il a laissé par terre, s'il y est */ terre(): { x: number; y: number } | null;
}
export class Choses extends Toucher {
  constructor(w: World, protected override a: Main) {
    super(w, a);
    const T = G.trappe, R = G.ratelier, C = G.chaise, J = G.jarres, L = G.lampe, moi = this;
    const Q = { x: G.grille.manque - 9, y: N + 4 }, tissu = zone(Q.x - 9, Q.x + 13, N - 36, N - 10);
    this.liste = [
      // l'étoffe au barreau tordu, des deux côtés de la grille : il la prend entre deux doigts, il la soulève, il la laisse retomber
      ...[N + 15, N - 11].map((y): Chose => ({ zone: tissu, pied: () => ({ x: Q.x + 6, y }), geste: () => moi.etoffe(Q, y > N ? 'n' : 's') })),
      // l'éteignoir de la nôtre, par terre : de l'étain creux, rien de plus
      { get zone() { const q = a.terre(); return q ? zone(q.x - 8, q.x + 14, q.y - 12, q.y + 5) : zone(-9, -9, -9, -9); }, si: () => !!a.terre(), pied: () => { const q = a.terre()!; return { x: q.x - 2, y: q.y + 7 }; }, geste: () => moi.baisse(a.terre()!, [['item_put', .3, 1.9], ['spoon', .16, 1.5]]) },
      // la flamme, avant ce qui est derrière elle
      { zone: zone(L.x - 9, L.x + 9, L.y - 32, L.y + 4), pied: () => ({ x: L.x + 14, y: L.y + 5 }), geste: () => moi.flamme() },
      { zone: zone(C.x - 12, C.x + 13, C.y - 32, C.y + 5), pied: () => ({ x: C.x + 15, y: C.y + 5 }), geste: () => moi.secoue(['chaise', 'chale'], C, [['step_wood', .55, 1.3]]) },
      { zone: zone(R.x - R.half - 2, R.x + R.half + 2, R.y - R.h - 2, R.y + 3), pied: () => ({ x: R.x, y: R.y + 11 }), geste: () => moi.secoue(['ratelier'], R, [['step_wood', .4, 1.1], ['spoon', .3, 1.5], ['spoon', .2, 1.9]]) },
      { zone: zone(T.x - T.half - 6, T.x + T.half + 6, M - T.z1 - 8, M - 10), pied: () => ({ x: T.x + 17, y: M + 14 }), geste: () => moi.trop_haut(T.x) },
      { zone: zone(998, 1044, M - 92, M - 62), pied: () => ({ x: 968, y: M + 16 }), geste: x => moi.trop_haut(x, true) },
      ...J.map((j): Chose => ({ zone: zone(j.x - j.r, j.x + j.r, j.y - j.h, j.y + 8), pied: () => ({ x: j.x - 6, y: j.y + 20 }), geste: () => moi.toque(j, [['knock', .5, .55], ['knock', .18, .5]]) })),
      { zone: zone(G.etabli.x0, G.etabli.x1, M - 74, G.etabli.y1 + 2), pied: x => ({ x: borne(x, G.etabli.x0 + 8, G.etabli.x1 - 8), y: G.etabli.y1 + 10 }), geste: x => moi.toque({ x, y: G.etabli.y1 }, x > 716 && x < 748 ? [['rope', .35, 1.5], ['lamp_tick', .4, 1.2]] : [['spoon', .32, 1.2 + (x % 7) * .08], ['lamp_tick', .3, 1]]) },
      { zone: zone(G.couche.x - 42, G.couche.x + 34, M - 34, G.tas.y + 10), pied: () => ({ x: G.couche.x - 8, y: G.tas.y + 14 }), geste: () => moi.toque(G.tas, [['step_cloth', .4, .9]], () => { a.gemir(); }) },
      { zone: zone(G.grille.trou.x1 + 10, G.loge.x1 - 8, N - 74, N - 4), pied: x => ({ x: borne(x, 752, 1036), y: N - 14 }), geste: x => moi.toque({ x, y: N - 4 }, [['chain', .22, 1.4]], () => { a.frole(x); }, 's') },
      // de l'autre côté : n'importe quelle lampe du mur répond d'une note. La nôtre ne sait pas
      { zone: zone(G.banquette.x0, G.banquette.x1, N - 60, G.banquette.y1 + 4), pied: x => ({ x: moi.proche(x), y: N + 22 }), geste: x => moi.toque({ x: moi.proche(x), y: N + 8 }, [], () => { a.repond(moi.proche(x)); }) },
    ];
  }
  private proche(x: number) { return LAMPES_BANC.reduce((m, l) => (Math.abs(l.x - x) < Math.abs(m - x) ? l.x : m), G.travees[0] as number); }

  /** Dans la loge ou dehors : on ne touche pas à travers la grille. */
  montrer() { const ici = this.w.player.pos.y < N; return this.appuyer(ici ? K.loge : K.va, q => q.y < N === ici); }
  /** Il se hausse, le bras tendu, deux fois. Il s'en faut de la taille d'un grand. */
  private *trop_haut(x: number, tinte = false): Script {
    const p = this.w.player, a = this.a, lan = p.hasLantern; p.anim = lan ? 'look_up_l' : 'look_up'; yield .35;
    if (lan) { yield .5; } else { p.anim = 'saisit'; p.animSpeed = 1.7; yield 14 / 15 / 1.7; for (let i = 0; i < 2; i++) { p.animSpeed = -1.4; yield .16; p.animSpeed = 1.7; a.son('cape', p.pos, .35, 1.3); yield .14; } }
    if (tinte) for (const i of [0, 1, 2]) { a.son('spoon', { x: x + i * 8, y: M }, .18, 1.3 + i * .2); yield .09; } else a.son('grip', { x, y: M }, .25, 1.2);
    p.animSpeed = lan ? 1 : -1.8; yield .3; p.animSpeed = 1; p.anim = lan ? 'refuse_l' : 'refuse'; yield .6; p.anim = null;
  }
  /** Il la soulève, il la regarde, et la laisse retomber : elle se balance encore un peu. */
  private *etoffe(at: Vec2, face: 'n' | 's'): Script {
    const p = this.w.player, a = this.a; let lache = false; p.facing = face; p.anim = p.hasLantern ? 'push_rotate_l' : 'push_rotate'; yield .2; a.son('cape', at, .3, 1.7);
    try { yield* pendant(.35, k => { a.etoffe(k * (2 - k)); }); yield .75; a.son('cape', at, .2, 1.9); lache = true; this.w.run(pendant(.9, k => { a.etoffe((1 - k) * Math.abs(Math.cos(k * 8))); })); yield .3; } finally { p.anim = null; if (!lache) a.etoffe(0); }
  }
  /** L'ombre d'une échelle, quand personne n'y croit : la main passe au travers. */
  *traverse(): Script { const p = this.w.player; this.a.tenir(); try { p.facing = 'n'; p.anim = p.hasLantern ? 'push_rotate_l' : 'push_rotate'; yield .25; this.a.son('step_shadow', p.pos, .5, .8); this.a.gemir(); yield .35; p.anim = p.hasLantern ? 'refuse_l' : 'refuse'; yield .6; p.anim = null; } finally { this.a.rendre(); } }
  /** Il avance la main vers la flamme : elle passe devant, la pièce s'assombrit, et là-bas un bras hésite. C'est chaud, il la retire. */
  private *flamme(): Script {
    const p = this.w.player, a = this.a, L = G.lampe; p.facing = 'w'; p.anim = p.hasLantern ? 'push_rotate_l' : 'push_rotate'; yield .2;
    try { yield* pendant(.3, k => { a.devant(.75 * k); }); yield .55; } finally { a.devant(0); } a.son('lamp_tick', L, .5, 1.2); this.w.burst('ember', { ...L, z: 20 }, 2); p.anim = p.hasLantern ? 'refuse_l' : 'refuse'; yield .5; p.anim = null;
  }
}

/** ELLE APPELLE. Quand tout dort, un seul endroit de la salle vit encore : une lueur qui respire, et de loin en loin une petite note. */
export class Appel {
  private l: Light = { id: 'appel', pos: { x: 0, y: 0, z: 0 }, radius: 74, color: [1, .66, .3], intensity: 0, flicker: .12, castsShadow: false }; private t = 0; private suivant = 0; private pose = false;
  constructor(private w: World, private note: (x: number) => void) {}
  /** `ou` : l'endroit, ou null quand il n'y a plus rien à y faire. */
  update(dt: number, ou: { x: number; z: number } | null) {
    const { l, w } = this; if (!ou) { l.intensity = Math.max(0, l.intensity - dt); if (this.pose && !l.intensity) { w.lights = w.lights.filter(q => q !== l); this.pose = false; } return; }
    if (!this.pose) { this.pose = true; this.t = 0; this.suivant = .6; w.lights.push(l); } this.t += dt; l.pos = { x: ou.x, y: N + 14, z: ou.z }; const loin = Math.abs(w.player.pos.x - ou.x) > 40 || w.player.pos.y > N + 60 || w.player.pos.y < N;
    l.intensity += ((.55 + .3 * Math.sin(this.t * 2.1)) * (loin ? 1 : .6) - l.intensity) * Math.min(1, dt * 2); if ((this.suivant -= dt) < 0) { this.suivant = 4.6; if (loin) this.note(ou.x); }
  }
  /** la prochaine note, tout de suite */
  vite() { this.suivant = 0; }
}
