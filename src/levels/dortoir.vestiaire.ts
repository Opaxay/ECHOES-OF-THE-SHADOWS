/**
 * LE VESTIAIRE. L'heure s'y est tue : celui qui la sonnait dort sous sa cloche muette. À nous de la donner, au pas appris dans la nef.
 * Une seule réponse par coup, et toujours la même : au bon moment toutes les têtes tombent ensemble, même celles qui s'étaient levées, et la grande cloche en résonne ; sinon la plus proche se redresse.
 * Rien d'autre ne menace : au troisième redressé, l'un d'eux vient voir. Un bon coup efface tout.
 */
import type { DrawSprite, SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { CAPE, type Cape } from './cape';
import { HEURE, type Dormeurs } from './dortoir.dormeurs';
import { MUET, VEST } from './dortoir.room';
import type { Pieces } from './dortoir.dessins';

/**
 * tot : avant ce silence, un coup est de trop. seul : le silence après lequel ils se redressent d'eux-mêmes, un toutes les `encore` s. nombre : redressés, il en faut tant pour que l'un vienne, `delai` s plus tard, puis au mieux toutes les `repos` s.
 * Entre `tot` et `seul`, on a le droit de se tromper d'un quart, dans les deux sens.
 */
const K = { tot: 3.6, seul: 8, encore: 2.2, nombre: 3, delai: 1.2, repos: 6, allure: 46, cherche: 2.6, dernier: 1.8, reprise: 1 };
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y), PAS = 1 / 60;

export class Vestiaire {
  readonly sonneur: Watcher;
  private elan = 0; private bat = 9; private dernier = 0; private seul = 0; private delai = K.delai; private quete: Watcher | null = null; private bons = 0; private s: DrawSprite | null = null; private stops: (() => void)[] = [];
  /** `heure` : `depuis` le dernier coup, `couvert` ce qu'il cache encore. `libre` : aucune scène ne tient le héros. `pris` : sa main est sur nous. */
  constructor(private w: World, private geants: Dormeurs, private heure: { depuis: number; couvert: number }, private cape: Cape, private o: { libre(): boolean; pris(v: Watcher): void }) {
    this.sonneur = { id: 'sonneur', pos: { ...MUET.sonneur }, facing: 1, state: 'dort', path: [{ ...MUET.sonneur }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'sonneur_attend', animTime: 0, standing: true, cap: Math.PI / 2 };
    w.watchers.push(this.sonneur); geants.ajouter(...VEST.places.map(q => ({ id: q.id, x: q.x, y: q.y, cap: q.cote < 0 ? 0 : Math.PI }))); geants.guet = true; this.dernier = K.dernier; heure.depuis = HEURE.rythme - K.dernier;
  }
  partir() { for (const f of this.stops) f(); this.stops = []; this.quete = null; const i = this.w.watchers.indexOf(this.sonneur); if (i >= 0) this.w.watchers.splice(i, 1); if (this.s) this.w.extraSprites = this.w.extraSprites.filter(q => q !== this.s); this.s = null; }
  /** Repris : tout le monde est à sa place, et lui dort toujours. */
  reprendre() { for (const f of this.stops) f(); this.stops = []; this.quete = null; this.geants.recoucher(); this.heure.depuis = K.reprise; this.heure.couvert = this.dernier = this.elan = 0; this.delai = K.delai; this.pose('sonneur_dort'); }
  get calme() { return this.geants.calme && !this.quete; }
  private pose(anim: string) { if (this.sonneur.anim !== anim) { this.sonneur.anim = anim; this.sonneur.animTime = 0; } }
  private son(id: SfxId, at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }

  /** L'heure est donnée, par lui ou par nous : la salle s'endort. */
  coucher() { this.heure.depuis = 0; this.heure.couvert = HEURE.couvre + HEURE.marge; this.bons++; this.seul = 0; this.delai = K.delai; this.w.cover(this.heure.couvert); this.geants.saluer(HEURE.couvre); }
  /** On a tiré sur sa corde : elle bouge à peine, et se tait. */
  frolee() { this.elan = Math.max(this.elan, .3); this.bat = 0; }
  private branle(elan: number) { this.elan = elan; this.bat = 0; this.w.ping({ ...MUET.cloche, z: 110 }, .8, { reach: 700, speed: 700 }); }
  /** Notre coup. */
  sonner() {
    if (this.dernier > 0 || this.heure.couvert > 0) return; // les têtes sont encore basses : il se perd dans le précédent
    if (this.heure.depuis < K.tot) { this.heure.depuis = 0; this.geants.redresser(this.w.player.pos); return; }
    // le son est celui du sommeil : le rang souffle, et la cloche muette répond toute seule
    this.coucher(); this.stops.push(this.w.run(this.repondre()));
  }
  private *repondre(): Script { const p = { ...this.w.player.pos }; yield .3; this.branle(.34); this.son('hour', MUET.cloche, .2); yield .15; this.son('breath_giant', { x: p.x, y: p.y - 60 }, 1.1, .86); }

  update(dt: number, images: Pieces | null, /** celui de l'arche s'occupe de nous : le temps ne court plus */ suspendu: boolean) {
    const { w, heure, geants } = this, p = w.player; this.bat += dt; this.elan = Math.max(0, this.elan - dt / 4.5);
    if (images && !this.s) w.extraSprites.push(this.s = { frame: images.bourdon[4]!, ...MUET.cloche }); if (this.s && images) this.s.frame = images.bourdon[4 + Math.round(4 * this.elan * Math.sin(this.bat * 3.9))]!;
    if (this.sonneur.anim === 'sonneur_s_endort' && this.sonneur.animTime > 3.9) this.pose('sonneur_dort');
    if (this.dernier > 0) {
      // son dernier coup, sous nos yeux ; puis sa tête tombe, et il n'y en aura plus
      this.dernier -= dt; if (this.dernier < HEURE.geste) this.pose('sonneur_sonne'); if (this.dernier > 0) return; this.coucher(); this.branle(1); w.audio.sfx('hour', { gain: .7, rate: .97 }); w.camera.shake(1, .3); return;
    }
    if (this.sonneur.anim === 'sonneur_sonne' && this.sonneur.animTime > 2.1) this.pose('sonneur_s_endort');
    if (suspendu) { heure.depuis = Math.min(heure.depuis, K.tot + .2); return; } if (!this.o.libre()) return;
    const { depuis } = heure, n = geants.dresses.size;
    // l'heure d'après, ils l'attendent : au moment dit les têtes commencent à tomber, rien ne vient, elles se relèvent. C'est là qu'elle manque
    if (!n && !this.quete && depuis >= HEURE.rythme && depuis - dt < HEURE.rythme) { geants.guetter(); this.son('breath_giant', { x: p.pos.x, y: p.pos.y - 60 }, .9); }
    if (depuis > K.seul && n < K.nombre + 1 && (this.seul -= dt) <= 0) { this.seul = K.encore; geants.redresser(p.pos); }
    if (n >= K.nombre && !this.quete && (this.delai -= dt) <= 0) { this.delai = K.repos; const v = [...geants.dresses.keys()].sort((a, b) => loin(a.pos, p.pos) - loin(b.pos, p.pos))[0]!; this.stops.push(w.run(this.venir(v))); }
  }

  /** Il vient au dernier bruit. Un bon coup le rendort là où il est ; la cape le trompe ; sinon il nous tient. */
  private *venir(v: Watcher): Script {
    const { w, geants, cape } = this, p = w.player, bons = this.bons, rendormi = () => this.bons !== bons; this.quete = v; geants.dresses.delete(v); v.state = 'script'; v.anim = 'listen'; v.animTime = 0; this.son('watcher_alert', v.pos, .5); let vers = { ...p.pos }, pas = 0, t = 0;
    yield () => rendormi() || (t += PAS) > .9; t = 0;
    while (!rendormi() && t < K.cherche) {
      if (!this.o.libre()) { yield 0; continue; }
      const bruit = !p.veiled && Math.hypot(p.vel.x, p.vel.y) > CAPE.bouge, d = loin(v.pos, p.pos); if (bruit) { vers = { ...p.pos }; t = 0; }
      if (d < CAPE.pres && cape.tient) { const g = cape.examiner(v); let n = g.next(); for (; !n.done && !rendormi(); n = g.next()) yield n.value; if (n.done && n.value) { this.quete = null; this.o.pris(v); return; } g.return(false); break; }
      if (d <= CAPE.bras + 4) { this.quete = null; this.o.pris(v); return; }
      const e = loin(v.pos, vers); if (e < 5) { if (v.anim !== 'search') { v.anim = 'search'; v.animTime = 0; } t += PAS; yield 0; continue; }
      const k = Math.min(1, K.allure * PAS / e); v.anim = 'walk'; v.cap = Math.atan2(vers.y - v.pos.y, vers.x - v.pos.x); v.facing = Math.cos(v.cap) < 0 ? -1 : 1; v.pos = { x: v.pos.x + (vers.x - v.pos.x) * k, y: v.pos.y + (vers.y - v.pos.y) * k }; if ((pas += PAS) > .44) { pas = 0; this.son('watcher_step', v.pos, .8); } yield 0;
    }
    yield* this.rentrer(v); this.quete = null;
  }
  /** Il regagne sa place, tête basse, et n'entend plus rien : ce qui est donné ne se reprend pas. */
  *rentrer(v: Watcher): Script {
    const chez = v.path[0]!; let pas = 0; v.state = 'script';
    for (;;) {
      if (v.anim === 'salue') { yield 0; continue; } const d = loin(v.pos, chez); if (d < 2) break;
      const k = Math.min(1, K.allure * PAS / d); v.anim = 'walk'; v.cap = Math.atan2(chez.y - v.pos.y, chez.x - v.pos.x); v.facing = Math.cos(v.cap) < 0 ? -1 : 1; v.pos = { x: v.pos.x + (chez.x - v.pos.x) * k, y: v.pos.y + (chez.y - v.pos.y) * k }; if ((pas += PAS) > .5) { pas = 0; this.son('watcher_step', v.pos, .4); } yield 0;
    }
    v.pos = { ...chez }; v.anim = 'dort_debout'; v.animTime = 0; v.state = 'dort';
  }
}
