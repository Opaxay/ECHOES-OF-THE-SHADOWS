/**
 * CELUI DE LA LOGE. Il ne sait qu'une chose : d'où vient la lumière. Tout ce qu'il fait en découle, et rien d'autre ne le renseigne sur nous.
 * Vérité : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 3. Cotes : lampes.room.ts.
 */
import type { Light, Puppet, PuppetKind, SfxId, Vec3 } from '../core/types';
import { PUPPET_ANIMS } from '../puppets/index';
import type { Script, World } from './api';
import { LAMPES, LAMPES_GEO as G } from './lampes.room';
import { joue, pendant } from './seuil.echos';

/**
 * `autant` : part de sa lampe que la nôtre doit valoir, sur son visage, pour que le bras ne suffise plus. `noir` : en dessous, notre lumière ne le gêne pas.
 * `pres` : à portée de main de sa lampe, elle se couvre ; `loin` : le manteau commence à la baisser. `duree` : ce qu'il faut tenir, s ; `encore` : quand il a déjà failli s'endormir.
 */
const K = { autant: .42, noir: .05, pres: 34, loin: 74, duree: 30, encore: 24, lacher: .25, sursaut: 2.2, reste: .1 };
const LAMPE = LAMPES.lights.find(l => l.id === 'veilleuse')!, VISAGE: Vec3 = { x: G.couche.visage, y: G.loge.n, z: G.couche.z };
/** Ses gestes ; tant que sa marionnette n'est pas prête, un autre malade les tient à peu près. `calme` : durée du long mouvement qu'on parcourt nous-mêmes. */
const LUI = 'souffrant' in PUPPET_ANIMS, KIND = (LUI ? 'souffrant' : 'gisant') as PuppetKind;
const GESTES = LUI ? { bras: 'bras_sur_yeux', detourne: 'detourne', regarde: 'regarde_oblige', sursaut: 'sursaut', calme: 'se_detend', part: 's_efface' } : { bras: 'respire', detourne: 'respire', regarde: 'tourne_tete', sursaut: 'terreur', calme: 'se_detend', part: 'se_detend' };
const LONG = LUI ? 28 : 5;
export type Humeur = Exclude<keyof typeof GESTES, 'part'>;

/** Ce qu'une lumière lui met dans les yeux. */
const force = (l: Pick<Light, 'pos' | 'radius' | 'intensity'>) => l.intensity * Math.max(0, 1 - Math.hypot(l.pos.x - VISAGE.x, l.pos.y - VISAGE.y, l.pos.z - VISAGE.z) / l.radius) ** 2;
const PLEINE = force(LAMPE);

export class Souffrant {
  readonly p: Puppet; humeur: Humeur = 'bras';
  /** secondes de repos gagnées ; et ce qu'il en faut cette fois */
  calme = 0; duree = K.duree;
  parti = false;
  private doute = 0; private depuis = 0; private reveil = 0; private main = 0; private eclat = 0; private souffle = 1.5;

  constructor(private w: World, private lampe: Light) {
    this.p = w.puppet('lui', { kind: KIND, x: G.couche.x, z: 5, screenId: 'chevet', facing: LUI ? 1 : -1, anim: GESTES.bras, eyes: 0 });
  }
  /** 0 il veille .. 1 il dort */
  get repos() { return this.calme / this.duree; }
  private son(id: SfxId, gain: number, takes?: number[], rate = 1) { this.w.audio.sfx(id, { x: VISAGE.x, y: VISAGE.y, gain, rate, ...(takes ? { takes } : {}) }); }

  /** `ou` : ce qu'il a devant lui à regarder, quand il ne peut plus faire autrement. */
  update(dt: number, ou: { x: number; z: number } | null) {
    if (this.parti) return; const w = this.w, p = w.player, l = w.allLights().find(q => q.id === 'lanterne'), notre = l ? force(l) : 0, d = Math.hypot(p.pos.x - this.lampe.pos.x, p.pos.y - this.lampe.pos.y);
    // la main devant sa lampe : de loin elle ne fait que la baisser
    const couvre = p.veiled ? Math.max(0, Math.min(1, (K.loin - d) / (K.loin - K.pres))) : 0, tient = couvre >= 1 && notre < K.noir;
    this.main += (couvre - this.main) * Math.min(1, dt * (couvre > this.main ? 5 : 14)); this.reveil = Math.max(0, this.reveil - dt); this.eclat = Math.max(0, this.eclat - dt * 1.6);
    if (tient && this.reveil <= 0) { this.doute = 0; this.calme = Math.min(this.duree, this.calme + dt); }
    else if (this.calme > 0 && (this.doute += dt) > K.lacher) this.sursaute();
    const k = this.repos, bas = k * k * (3 - 2 * k); this.lampe.intensity = LAMPE.intensity * (1 - .5 * this.main) * (1 - (1 - K.reste) * bas) + .35 * this.eclat;
    // ce que la lumière lui laisse faire
    const vue: Humeur = this.reveil > 0 ? 'sursaut' : this.calme > .3 ? 'calme' : notre > K.noir && notre > K.autant * PLEINE * (this.lampe.intensity / LAMPE.intensity) ? (l!.pos.x > VISAGE.x + 4 ? 'detourne' : 'regarde') : 'bras';
    if (vue === this.humeur) this.depuis = 0; else if ((this.depuis += dt) > (vue === 'bras' ? .35 : .15)) { this.humeur = vue; this.depuis = 0; joue(this.p, GESTES[vue]); if (vue === 'regarde') this.son('sufferer_moan', .5); }
    const q = this.p; q.allure = this.humeur === 'calme' ? 0 : 1; if (this.humeur === 'calme') q.animTime = k * LONG;
    q.lookAt = this.humeur === 'regarde' && ou ? ou : undefined; q.eyes += ((this.humeur === 'regarde' ? .5 : 0) - q.eyes) * Math.min(1, dt * 3);
    q.dread += ((this.humeur === 'sursaut' ? .7 : this.humeur === 'regarde' ? .18 : 0) - q.dread) * Math.min(1, dt * 4);
    // le souffle dit tout : court et râpeux, puis long, puis très espacé
    if ((this.souffle -= dt) <= 0) { this.souffle = 3.1 + 3.6 * bas; this.son('sufferer_breath', .8 - .3 * bas, k > .35 ? [3, 4] : [1, 2]); }
  }
  /** On a lâché trop tôt. */
  private sursaute() {
    const s = this.calme; this.calme = this.doute = 0; if (s < 2.5) return; if (s > 8) this.duree = K.encore;
    this.reveil = K.sursaut; this.eclat = 1; this.son('sufferer_moan', 1, undefined, 1.12); this.w.burst('ember', this.lampe.pos, 4); this.w.input.rumble(.18, .2, 160);
  }
  /** Le dernier souffle n'en finit pas. On ne coupe rien. */
  *partir(): Script {
    this.parti = true; const q = this.p, i = this.lampe.intensity; q.allure = 1; q.lookAt = undefined; this.son('sufferer_relief', 1);
    if (LUI) joue(q, GESTES.part); yield 1.6; yield* pendant(4.6, k => { q.alpha = 1 - k; q.eyes = 0; }); this.w.removePuppet('lui'); yield .5;
    yield* pendant(1.6, k => { this.lampe.intensity = i * (1 - k) * (1 - k); }); this.eteindre(); this.w.burst('ash', { ...this.lampe.pos, z: this.lampe.pos.z + 4 }, 3);
  }
  /** Reprise : c'est déjà fait. */
  absent() { this.parti = true; this.w.removePuppet('lui'); this.eteindre(); }
  private eteindre() { this.lampe.intensity = 0; }
}
