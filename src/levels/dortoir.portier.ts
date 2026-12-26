/**
 * CELUI DE L'ARCHE. Au bout du vestiaire, un géant dort debout dans l'embrasure de la forge : on n'y entre pas tête nue.
 * Il se penche et pose la main sur la tête de qui vient. Des cheveux : il touche sa propre cloche, et attend. Du bronze : les deux cloches tintent, il s'incline, il s'efface.
 * C'est la seule porte du lieu que la petite cloche ouvre ; tant qu'on est devant lui, son glas tient lieu d'heure, et personne ne s'éveille.
 */
import type { SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { CAPE } from './cape';
import { venir } from './geants';
import { VEST } from './dortoir.room';
import { pendant } from './seuil.echos';

const PLACE: Vec2 = { x: VEST.axe, y: VEST.nord - 5 }, ECART: Vec2 = { x: VEST.arche.x0 - 20, y: VEST.nord + 18 };
/** main : l'instant où elle se pose, dans `penche_ecoute` (s) ; chapeau : dans `salue`, quand sa main est sur sa cloche ; patience : ce qu'il attend, penché, avant de recommencer */
const K = { main: 1.5, chapeau: 1, patience: 2.6, devant: 66, allure: 70 };

export class Portier {
  readonly v: Watcher; ouvert: boolean; private engage = false; private stop: (() => void) | null = null;
  /** `calme` : la salle dort ; si l'on arrive avec du monde aux trousses, il ne bouge pas. `glas` : toute la salle s'incline avec lui. `ouvre` : le passage est libre. */
  constructor(private w: World, ouvert: boolean, private o: { calme(): boolean; glas(): void; ouvre(): void }) {
    const at = ouvert ? ECART : PLACE; this.ouvert = ouvert;
    this.v = { id: 'portier', pos: { ...at }, facing: 1, state: 'dort', path: [{ ...at }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'dort_debout', animTime: 1, standing: true, cap: ouvert ? 0 : Math.PI / 2 };
    w.watchers.push(this.v); if (!ouvert) this.stop = w.run(this.veiller());
  }
  partir() { this.engage = false; this.stop?.(); this.stop = null; const i = this.w.watchers.indexOf(this.v); if (i >= 0) this.w.watchers.splice(i, 1); }
  /** Il s'occupe de nous : c'est lui qui tient le silence. */
  get tient() { return this.engage && this.pres; }
  private get pres() { const p = this.w.player.pos; return p.y < VEST.nord + K.devant && Math.abs(p.x - VEST.axe) < 90; }
  /** Sur sa tête pour de bon, pas au bout de ses bras. */
  private get coiffe() { const p = this.w.player; return p.helmet && !p.frozen; }
  private son(id: SfxId, at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }
  private pose(anim: string) { this.v.anim = anim; this.v.animTime = 0; }

  private *veiller(): Script {
    const { v, w } = this, p = w.player;
    for (;;) {
      yield () => this.pres && !p.frozen && this.o.calme(); this.engage = true; v.state = 'script'; this.pose('idle'); this.son('watcher_toll', v.pos, .4); this.o.glas(); yield .4;
      yield* venir(w, v, K.allure, CAPE.bras); this.pose('penche_ecoute'); this.son('breath_giant', v.pos, .8); yield () => v.animTime >= K.main;
      const la = () => Math.abs(p.pos.x - v.pos.x) < CAPE.bras + 16 && Math.abs(p.pos.y - v.pos.y) < 26;
      if (la() && this.coiffe) break;
      if (la()) {
        // des cheveux : la main remonte à sa propre cloche, qui sonne ; puis elle redescend
        this.son('touch', p.pos, .5); yield .45; this.pose('salue'); yield K.chapeau; this.son('watcher_toll', v.pos, .55); this.o.glas(); yield .5; this.pose('penche_ecoute'); yield () => v.animTime >= K.main;
        let t = 0; yield () => (t += 1 / 60) > K.patience || !la() || this.coiffe; if (la() && this.coiffe) break;
      }
      // il n'y a plus personne sous sa main, ou toujours personne sous une cloche : il reprend sa place
      this.pose('idle'); yield .5; yield* this.aller(PLACE); v.cap = Math.PI / 2; this.pose('dort_debout'); let t = 0; yield () => (t += 1 / 60) > .8 || this.coiffe; this.engage = false;
    }
    // du bronze
    this.ouvert = true; this.son('bell', p.pos, .4, 1.5); w.ping({ x: p.pos.x, y: p.pos.y, z: 34 }, .8); yield .9; this.pose('idle'); yield .4; yield* this.aller(ECART); this.o.ouvre(); v.cap = 0; this.pose('salue'); this.o.glas(); yield 4.5; this.pose('dort_debout'); v.path = [{ ...v.pos }]; v.state = 'dort'; this.engage = false; this.stop = null;
  }
  private *aller(but: Vec2): Script {
    const v = this.v, de = { ...v.pos }, d = Math.hypot(but.x - de.x, but.y - de.y); if (d < 2) return; v.cap = Math.atan2(but.y - de.y, but.x - de.x); this.pose('walk'); this.son('watcher_step', but, .6);
    yield* pendant(d / K.allure, k => { v.pos.x = de.x + (but.x - de.x) * k; v.pos.y = de.y + (but.y - de.y) * k; });
  }
}
