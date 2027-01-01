/**
 * SA MAIN S'EN VA, ET ON REPREND LA PETITE CLOCHE. À genoux à la tête du lit, il dort la main dessus. Quand l'heure sonne sa main la quitte, et l'on a plus de trois secondes pour la prendre, comptées depuis l'appui : ce qu'il faut de pas et de gestes, c'est lui qui l'attend.
 * On voit que sa main est loin : elle se lève dans le jour, et le mur le montre en grand (dortoir.jourlit.ts). Instants : src/art/lit.ts. Gestes : tools/chars/veilleur_lit.ts.
 * Trop tôt, sa main se referme sur la cloche et sur la nôtre. On ne meurt pas ici : il tire, il lâche, il se rendort, et l'on recule d'un pas.
 */
import { MAIN as M } from '../art/lit';
import type { Light, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { smooth } from '../world/geom';
import { JourLit } from './dortoir.jourlit';

/** avance : un appui de si peu avant l'heure attend qu'elle sonne, s. prise : dans `pick_haut`, l'instant où il la touche, s ; retient : celui où, arrivé trop tôt, il suspend son geste. degage : sa main est assez loin pour qu'on tende la nôtre, s. recul : le pas en arrière, px. */
const K = { avance: .5, prise: .64, suspend: .3, degage: .62, recul: 18, /** l'heure attend la fin de la lutte : sa main s'en ira peu après */ apres: 1.1 };

/** D'où vient le reflet, depuis ses genoux, px ; sa force. */
const REFLET = { x: 22, y: 20, z: 52, k: .7 } as const;

export interface Lit {
  w: World; /** celui qui veille */ v: Watcher; heure: { marche: boolean; reste: number }; oreiller: Vec2; /** le dessus de l'oreiller, px */ tete: number;
  son(id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain: number, rate?: number): void;
  /** jusqu'à l'oreiller */ approcher(): Script; /** un pas en arrière, sans se retourner */ reculer(px: number): Script;
  /** elle est à lui */ prendre(): void; /** la petite cloche, sur l'oreiller : elle bouge avec les mains qui la tirent, px */ tirer(dx: number, dz: number): void;
}

export class MainSurElle {
  /** ce qu'il fait quand l'heure sonne */ readonly clip = 'chevet_salue'; /** il attend, incliné, qu'on ait fini : depuis quand, s */ private attend = -1; private retenu = false; /** 0..1 */ angoisse = 0;
  /** ce que le mur en montre */ private jour: JourLit;
  constructor(private o: Lit) { this.jour = new JourLit(o.w, o.oreiller, o.tete, () => { o.son('bell', o.oreiller, .13, 1.7); o.w.ping({ ...o.oreiller, z: o.tete + 4 }, .2); }); }
  private get v() { return this.o.v; }
  /** Sa main est-elle sur la petite cloche ? */
  get dessus() { const { v, clip } = this; return v.anim === clip ? v.animTime < M.lache || v.animTime >= M.pose : v.anim.startsWith('chevet_'); }
  /** L'appui compte : sa main s'en va, ou s'en ira avant une demi-seconde. */
  get bon() { const { v, clip, o } = this; return v.anim === clip ? v.animTime < M.revient : v.anim !== 'chevet_retient' && o.heure.marche && o.heure.reste <= K.avance; }

  update(dt: number) { this.suivre(dt); this.jour.update(dt, this.v.anim === this.clip ? this.v.animTime : null, !!this.o.w.flags.dortoir_lit && this.v.anim.startsWith('chevet_')); this.eclairer(); }
  private suivre(dt: number) {
    const v = this.v, [a, b] = M.souffle; this.angoisse = v.anim === 'chevet_retient' && v.animTime < M.retient.lache ? 1 : Math.max(0, this.angoisse - dt / 1.2);
    if (v.anim === 'chevet_retient' && v.animTime >= M.retient.fin) { v.anim = 'chevet_veille'; v.animTime = 0; }
    if (v.anim !== this.clip) { this.attend = -1; return; } if (v.animTime >= M.fin) { v.anim = 'chevet_veille'; v.animTime = 0; return; }
    // on a commencé à temps : il reste incliné, et respire, jusqu'à ce que ce soit fait
    if (this.retenu && v.animTime >= b) this.attend = Math.max(this.attend, 0); if (this.attend < 0) return; if (!this.retenu) { this.attend = -1; return; }
    this.attend += dt; v.animTime = b - (b - a) * (.5 - .5 * Math.cos(Math.PI * this.attend / (b - a)));
  }

  /** Redressé, il sort du jour de la fenêtre, et l'on ne verrait plus où est sa main : l'enduit blanc lui en renvoie. */
  private reflet: Light = { id: 'reflet_lit', pos: { x: 0, y: 0, z: 0 }, radius: 58, color: [.62, .82, 1], intensity: 0, flicker: 0, castsShadow: false, lointaine: true };
  private eclairer() {
    const { w } = this.o, v = this.v, l = this.reflet, t = v.animTime, k = v.anim === this.clip ? smooth((t - .2) / .7) * (1 - smooth((t - M.revient) / .8)) : 0; l.intensity = REFLET.k * k;
    if (k > 0 !== w.lights.includes(l)) w.lights = k > 0 ? [...w.lights, l] : w.lights.filter(q => q !== l); Object.assign(l.pos, { x: v.pos.x + REFLET.x, y: v.pos.y + REFLET.y, z: REFLET.z });
  }

  /** `fini` : le bout du traversin est remonté à sa place, c'est lui qu'il retrouvera sous sa main. */
  *reprendre(fini: () => Script): Script {
    const { w, v } = this.o, p = w.player; if (!this.bon) { yield* this.rater(); return; }
    this.retenu = true; try {
      yield* this.o.approcher(); const libre = () => v.anim === this.clip && v.animTime >= K.degage;
      // un peu en avance, sa main part déjà et se retient, à un doigt du bronze
      p.anim = 'pick_haut'; if (libre()) yield K.prise; else { yield K.suspend; p.animSpeed = 0; let t = 0; yield () => libre() || (t += 1 / 60) > 2; p.animSpeed = 1; yield K.prise - K.suspend; }
      this.o.son('item_take', this.o.oreiller, .7); this.o.prendre(); yield .4; yield* fini();
    } finally { this.retenu = false; p.animSpeed = 1; }
  }
  /** Trop tôt, ou trop tard. */
  private *rater(): Script {
    const { w, v, heure, oreiller: at, son } = this.o, p = w.player, G = M.retient; yield* this.o.approcher(); p.anim = 'pick_haut'; yield K.prise - .04;
    // elle redescendait : elle se pose sur la petite cloche, et sur la main qui s'y trouve
    let t = 0; yield () => v.anim !== this.clip || (t += 1 / 60) > 2; heure.reste = Math.max(heure.reste, G.lache + K.apres);
    v.anim = 'chevet_retient'; v.animTime = 0; p.anim = 'main_prise'; son('grip', at, .9, .8); son('bell', at, .2, 1.45); w.input.rumble(.7, .4, 160);
    let u = 0; const passe = (s: number) => u < s && v.animTime >= s, tire = (k: number) => { this.o.tirer(-5 * k, 4 * k); };
    while (v.anim === 'chevet_retient' && v.animTime < G.lache) {
      const s = v.animTime; if (passe(G.tire - .1)) { son('breath_giant', v.pos, 1, .9); son('cape', p.pos, .8, .8); w.camera.shake(1.2, .22); w.input.rumble(.9, .6, 200); } if (passe(G.encore)) { son('grip', at, .8, .7); son('bell', at, .14, 1.3); son('cape', p.pos, .8, .75); w.camera.shake(1.6, .26); w.input.rumble(1, .7, 240); }
      // elle suit sa main : d'un coup, puis elle cède un peu, puis encore
      const e = (a: number, d: number) => Math.max(0, Math.min(1, (s - a) / d)); tire(e(G.serre, .2) * (1 - .35 * e(.5, .25)) + .45 * e(G.encore, .12) * (1 - .5 * e(1.25, .2))); u = s; yield 0;
    }
    son('breath_giant', v.pos, .8); son('cape', p.pos, .6); const stop = w.run((function* (): Script { for (let k = 1; k > 0; k -= .05) { tire(k * .9); yield 0; } tire(0); son('bell', at, .12, 1.6); })()); yield .3; yield* this.o.reculer(K.recul); stop(); tire(0); p.anim = null;
  }
}
