/**
 * LA NOTE TENUE (docs/SPOILERS_HISTOIRE.md, §10). Un la grave et pauvre qui sonne sous tout le jeu, à la limite de l'audible, du côté du soleil.
 * Elle ne passe par aucun rideau, aucun filtre, aucun effacement : ni un silence voulu, ni un souvenir, ni l'extinction de la lanterne ne l'arrêtent. Seul le jeu le peut :
 *   loop('soleil', 'note', { gain: 0 })     la coupe ; { gain: .5 } la baisse ; { x, y } la pose quelque part (reach : on la suit alors à l'oreille)
 *   loop('soleil', 'note', null)            la rend à elle-même
 * Calculée en direct : aucun fichier à attendre, aucune boucle à entendre.
 */
import type { SfxOpts, Vec2 } from '../core/types';
import { clamp, db, glide, type Graph } from './graph';
import { hear } from './voices';

const LA = 55;
/**
 * Partiels : rang, niveau crête (dB), part laissée sous une musique, tremblement (0..1).
 * Le la grave va avec tous les morceaux ; ses harmoniques, elles, battent contre la plupart (mesuré morceau par morceau). Sous une musique il ne reste donc presque que lui, et sa couleur revient quand elle se tait.
 */
const PARTIALS = [[1, -33, 1.4, .1], [2, -37.5, .1, .17], [3, -46, .1, .24], [4, -47, .1, .27]] as const;
/** d'où vient la lumière dehors, vu du héros : presque en face, à peine à l'est */
const SUNWARD = .2;
/** portée quand le jeu la pose quelque part (px) */
const REACH = 260;

/** Tremblement de flamme : une dérive lente, et par moments un frisson vif. Somme de cycles entiers, donc sans couture. */
function flicker(ctx: BaseAudioContext): AudioBuffer {
  const s = 37, slow = 40, n = s * slow, v = new Float32Array(n), sum = (from: number, to: number, slope: number, amp: Float32Array) => {
    for (let k = Math.ceil(from * s); k < to * s; k++) { const a = (k / s) ** slope * Math.random(), p = Math.random() * 6.283; for (let i = 0; i < n; i++) amp[i]! += a * Math.cos(6.283185307 * k * i / n + p); } };
  const drift = new Float32Array(n), shiver = new Float32Array(n), when = new Float32Array(n); sum(.05, 2.2, -.75, drift); sum(4, 9.5, 0, shiver); sum(.05, .5, 0, when);
  const norm = (d: Float32Array) => { let e = 0; for (const x of d) e += x * x / n; const k = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) d[i]! *= k; }; [drift, shiver, when].forEach(norm);
  for (let i = 0; i < n; i++) v[i] = clamp(drift[i]! * .42 + shiver[i]! * .3 * clamp(when[i]! - .4, 0, 1.2), -1, 1);
  const rate = 8000, b = ctx.createBuffer(1, s * rate, rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const x = i * slow / rate, j = Math.floor(x), u = x - j; d[i] = v[j]! + (v[(j + 1) % n]! - v[j]!) * u; } return b;
}

export class Held {
  private parts: GainNode[] = []; private side: StereoPannerNode; private out: GainNode; private asked: SfxOpts | null = null; private was = '';
  constructor(private g: Graph) {
    const c = g.ctx, shape = flicker(c); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(g.sfxVol); this.side = c.createStereoPanner(); this.side.pan.value = SUNWARD; this.side.connect(this.out);
    PARTIALS.forEach(([rank, , , tremble], i) => {
      const o = c.createOscillator(), breath = c.createGain(), level = c.createGain(), wave = c.createBufferSource(), depth = c.createGain(); o.frequency.value = LA * rank; level.gain.value = 0;
      // chaque partiel tremble à sa façon : l'aigu davantage, comme une flamme qui se couche
      wave.buffer = shape; wave.loop = true; wave.playbackRate.value = [.83, 1, 1.19, 1.07][i]!; depth.gain.value = tremble * 1.6; wave.connect(depth).connect(breath.gain); wave.start(0, i * 8.3);
      // le grave reste au centre : un grave d'un seul côté gêne au casque
      o.connect(breath).connect(level).connect(i ? this.side : this.out); o.start(); this.parts.push(level);
    });
  }
  /** ordre du jeu ; null = elle retourne à sa place */
  ask(o: SfxOpts | null) { this.asked = o; }
  /** `music` : un morceau s'entend ; `alone` : il doit être seul */
  update(music: boolean, ear: Vec2, alone = false) {
    const a = this.asked, t = this.g.now, h = a?.x !== undefined && a.y !== undefined ? hear(a.x - ear.x, a.y - ear.y, REACH) : null, total = alone ? 0 : (a?.gain ?? 1) * (h?.gain ?? 1), state = `${music} ${total.toFixed(3)} ${h?.pan.toFixed(2)}`;
    if (state === this.was) return; const first = !this.was; this.was = state;
    glide(this.out.gain, total, first ? 14 : total < .02 ? .25 : 1.2, t); glide(this.side.pan, h ? h.pan : SUNWARD, .3, t);
    PARTIALS.forEach(([, level, under], i) => glide(this.parts[i]!.gain, db(level) * (music ? under : 1), first ? .1 : 5, t));
  }
}
