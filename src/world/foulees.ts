/**
 * LES PAS DES HOMMES À CLOCHE, quand ils courent ou qu'une scène les mène.
 * Une règle : le bruit part du pied. Le corps du géant (body.ts) dit à quelle image une semelle touche, et c'est cette image-là qui sonne, qui secoue et qui fait la poussière. Aucune minuterie : une scène ne compte jamais les pas elle-même.
 * Les enregistrements sont ceux de sa marche ; quand il court, plus graves et plus forts.
 */
import { COURSE } from '../art/course';
import type { Watcher } from '../levels/api';
import type { Landing } from './body';
import type { GameWorld } from './index';
import { dist } from './geom';

/** Une scène qui le mène plus vite que cela le fait courir, px/s. `pose` : le pied qui retombe dans un geste ; `doux` : celui qu'il ramène sous lui ; `scene` : mené par une scène. */
const K = { vite: 85, pose: .8, doux: .45, scene: .8, pres: 90, loin: 160 };
export const enCourant = (allure: number) => allure > K.vite;

export class Foulees {
  private senti = -9;
  constructor(private w: GameWorld) {}
  /** Une semelle vient de toucher, il courait. */
  court(v: Watcher, wet: boolean, foot: Landing) {
    const w = this.w, c = COURSE, d = dist(v.pos, w.player.pos), at = foot.at, f = foot.kind === 'pose' ? K.pose : 1;
    w.sfx('watcher_step', at, { rate: c.son.rate + w.rand.next() * .05, gain: c.son.gain * f }); if (d < K.loin) w.camera.thud(d < K.pres ? c.poids : 1);
    if (d < K.loin && w.time - this.senti > .2) { this.senti = w.time; w.input.rumble(.42 * f * (1 - d / K.loin), .1, 90); }
    if (wet) { w.ripple(at, 2); w.sfx('step_water', at, { rate: .6 }); w.burst('splash', { ...at, z: 2 }, 9); } else w.burst('dust', { ...at, z: 1 }, c.poussiere);
  }
  /** Mené par une scène, il marche : le même pas qu'avant, à l'image où il touche. */
  scene(v: Watcher, foot: Landing) { const w = this.w; w.sfx('watcher_step', v.pos, { rate: .96 + w.rand.next() * .08, gain: foot.kind === 'stride' ? K.scene : K.doux }); w.burst('dust', { ...foot.at, z: 1 }, foot.kind === 'stride' ? 3 : 1); }
}
