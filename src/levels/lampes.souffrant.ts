/**
 * CELUI DE LA LOGE. Il ne sait qu'une chose : d'où vient la lumière. Tout ce qu'il fait en découle, et rien d'autre ne le renseigne sur nous.
 * Vérité : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 3. Cotes : lampes.room.ts.
 */
import type { Light, Puppet, SfxId, Vec3 } from '../core/types';
import type { Script, World } from './api';
import { LAMPES, LAMPES_GEO as G } from './lampes.room';
import { joue, pendant } from './seuil.echos';

/**
 * `autant` : part de sa lampe que la nôtre doit valoir, sur son visage, pour que le bras ne suffise plus. `noir` : en dessous, notre lumière ne le gêne pas.
 * `pres` : à portée de main de sa lampe, elle se couvre ; `loin` : le manteau commence à la baisser, et son bras à descendre. `duree` : ce qu'il faut tenir, s ; `encore` : quand il a déjà failli s'endormir.
 * `vite` : comment il se laisse aller. Sous 1, le plus visible vient d'abord : le bras quitte ses yeux dès qu'on couvre, et l'on sait tout de suite qu'on fait bien. `demi` : jusqu'où descend ce bras (s dans `se_detend`) quand la lumière n'est qu'à moitié cachée.
 */
const K = { autant: .42, noir: .05, pres: 34, loin: 104, duree: 18, encore: 12, vite: .6, demi: [3.4, 3.2], lacher: .25, sursaut: 2.2, /** ce qui lui reste de flamme quand il dort : encore allumée */ reste: .32 };
const LAMPE = LAMPES.lights.find(l => l.id === 'veilleuse')!, NUIT = LAMPES.lights.find(l => l.id === 'trappe')!, VISAGE: Vec3 = { x: G.couche.visage, y: G.loge.n, z: G.couche.z };
/** Ses gestes. `calme` se parcourt : c'est nous qui avançons dans ce long mouvement, `LONG` secondes d'un bout à l'autre. */
const GESTES = { bras: 'bras_sur_yeux', detourne: 'detourne', regarde: 'regarde_oblige', sursaut: 'sursaut', calme: 'se_detend', part: 's_efface' }, LONG = 28;
export type Humeur = Exclude<keyof typeof GESTES, 'part'>;

/** Ce qu'une lumière lui met dans les yeux. */
const force = (l: Pick<Light, 'pos' | 'radius' | 'intensity'>) => l.intensity * Math.max(0, 1 - Math.hypot(l.pos.x - VISAGE.x, l.pos.y - VISAGE.y, l.pos.z - VISAGE.z) / l.radius) ** 2;
const PLEINE = force(LAMPE);

export class Souffrant {
  readonly p: Puppet; humeur: Humeur = 'bras';
  /** secondes de repos gagnées ; et ce qu'il en faut cette fois */
  calme = 0; duree = K.duree;
  parti = false;
  private doute = 0; private depuis = 0; private reveil = 0; private main = 0; private eclat = 0; private va = 0; /** un souvenir tient sa flamme */ private memoire: number | null = null; /** on a passé la main devant sa lampe, 0..1 */ private geste = 0;

  private nuit: Light | null;
  constructor(private w: World, private lampe: Light) {
    this.nuit = w.lights.find(l => l.id === 'trappe') ?? null;
    this.p = w.puppet('lui', { kind: 'souffrant', x: G.couche.ombre, z: 5, scale: G.couche.scale, screenId: 'chevet', facing: 1, anim: GESTES.bras, eyes: 0 });
  }
  /** 0 il veille .. 1 il dort */
  get repos() { return this.calme / this.duree; }
  private son(id: SfxId, gain: number, takes?: number[], rate = 1) { this.w.audio.sfx(id, { x: VISAGE.x, y: VISAGE.y, gain, rate, ...(takes ? { takes } : {}) }); }

  /** Pendant un souvenir, la pièce a la lumière du souvenir ; null, elle retrouve la sienne. Elle brûle encore ce soir-là, même quand il dort aujourd'hui. */
  souvenir(k: number | null) { this.memoire = k; if (this.parti) this.lampe.intensity = LAMPE.intensity * (k ?? 0); }
  /** Une main passe devant sa lampe : le temps que ça dure, le bras commence à descendre. */
  main_devant(k: number) { this.geste = k; }
  /** On le dérange, ou on lui parle : il se cache un peu plus. */
  gemir() { if (!this.parti && this.reveil <= 0) { this.son('sufferer_moan', .45, undefined, .94); if (this.humeur === 'bras') joue(this.p, GESTES.bras, 3.4); } }

  /** `ou` : ce qu'il a devant lui à regarder, quand il ne peut plus faire autrement. */
  update(dt: number, ou: { x: number; z: number } | null) {
    if (this.parti) return; const w = this.w, p = w.player, l = w.allLights().find(q => q.id === 'lanterne'), notre = l ? force(l) : 0, d = Math.hypot(p.pos.x - this.lampe.pos.x, p.pos.y - this.lampe.pos.y);
    // la main devant sa lampe : de loin elle ne fait que la baisser
    const couvre = Math.max(this.geste, p.veiled ? Math.max(0, Math.min(1, (K.loin - d) / (K.loin - K.pres))) : 0), tient = p.veiled && couvre >= 1 && notre < K.noir;
    this.main += (couvre - this.main) * Math.min(1, dt * (couvre > this.main ? 5 : 14)); this.reveil = Math.max(0, this.reveil - dt); this.eclat = Math.max(0, this.eclat - dt * 1.6);
    if (tient && this.reveil <= 0) { this.doute = 0; this.calme = Math.min(this.duree, this.calme + dt); }
    else if (this.calme > 0 && (this.doute += dt) > K.lacher) this.sursaute();
    const k = this.repos, bas = k * k * (3 - 2 * k); this.lampe.intensity = LAMPE.intensity * (1 - .42 * this.main) * (1 - (1 - K.reste) * bas) + .35 * this.eclat; if (this.memoire !== null) this.lampe.intensity = LAMPE.intensity * this.memoire;
    // quand la flamme baisse, la nuit de la trappe prend sa place : sans elle il s'endormirait sans qu'on le voie
    if (this.nuit) { this.nuit.intensity = NUIT.intensity + .95 * bas ** .7 + .25 * this.main; this.nuit.radius = NUIT.radius + 120 * bas ** .7 + 40 * this.main; }
    // ce que la lumière lui laisse faire
    const vue: Humeur = this.reveil > 0 ? 'sursaut' : this.calme > .1 || (couvre > .12 && (notre < K.noir || this.geste > 0)) ? 'calme' : notre > K.noir && notre > K.autant * PLEINE * (this.lampe.intensity / LAMPE.intensity) ? (l!.pos.x > VISAGE.x + 4 ? 'detourne' : 'regarde') : 'bras';
    if (vue === this.humeur) this.depuis = 0; else if ((this.depuis += dt) > (vue === 'bras' ? .35 : .15)) { this.humeur = vue; this.depuis = 0; joue(this.p, GESTES[vue]); if (vue === 'regarde') this.son('sufferer_moan', .5); else if (vue === 'calme') { this.va = 1.2; this.son('sufferer_breath', .6, [2]); } }
    const q = this.p; q.allure = this.humeur === 'calme' ? 0 : 1; if (this.humeur === 'calme') { const la = Math.max(this.calme > .1 ? k ** K.vite * LONG : 0, K.demi[0]! + K.demi[1]! * couvre); this.va += (la - this.va) * Math.min(1, dt * 3); q.animTime = this.va; }
    q.lookAt = this.humeur === 'regarde' && ou ? ou : undefined; q.eyes += ((this.humeur === 'regarde' ? .5 : 0) - q.eyes) * Math.min(1, dt * 3);
    q.dread += ((this.humeur === 'sursaut' ? .7 : this.humeur === 'regarde' ? .18 : 0) - q.dread) * Math.min(1, dt * 4);
  }
  /** Son souffle dit tout, et il tombe avec sa poitrine : court et râpeux, puis long, puis très espacé. */
  evenement(e: string) { const k = this.repos; if (e === 'souffle' && !this.parti && this.humeur !== 'sursaut') this.son('sufferer_breath', .8 - .3 * k, k > .35 ? [3, 4] : [1, 2]); else if (e === 'choc') this.w.camera.shake(.5, .12); }
  /** On a lâché trop tôt. */
  private sursaute() {
    const s = this.calme; this.calme = this.doute = 0; if (s < 2.5) { if (s > .6) this.son('sufferer_moan', .4, undefined, .94); return; } if (s > 8) this.duree = K.encore;
    this.reveil = K.sursaut; this.eclat = 1; this.son('sufferer_moan', 1, undefined, 1.12); this.w.burst('ember', this.lampe.pos, 4); this.w.input.rumble(.18, .2, 160);
  }
  /** Le dernier souffle n'en finit pas. On ne coupe rien. */
  *partir(): Script {
    this.parti = true; const q = this.p, i = this.lampe.intensity; q.allure = 1; q.lookAt = undefined;
    // un seul grand souffle, à 1,7 s dans son geste ; puis rien
    joue(q, GESTES.part); yield 1.6; this.son('sufferer_relief', 1); yield* pendant(4.6, k => { q.alpha = 1 - k; q.eyes = 0; }); this.w.removePuppet('lui'); yield .5;
    yield* pendant(1.6, k => { this.lampe.intensity = i * (1 - k) * (1 - k); }); this.eteindre(); this.w.burst('ash', { ...this.lampe.pos, z: this.lampe.pos.z + 4 }, 3);
  }
  /** Reprise : c'est déjà fait. */
  absent() { this.parti = true; this.w.removePuppet('lui'); this.eteindre(); }
  private eteindre() { this.lampe.intensity = 0; }
}
