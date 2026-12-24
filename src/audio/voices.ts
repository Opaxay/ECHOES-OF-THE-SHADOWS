/** EFFETS PONCTUELS : prises tirées au sort, placées selon l'écouteur, polyphonie tenue. */
import type { SfxId, SfxOpts } from '../core/types';
import { BANK, BY_MATTER, EXTRA, MATTER, type Mix } from './bank';
import { clamp, db, glide, type Graph } from './graph';
import { impact, sfxPath, type Clip, type Loader } from './loader';
import { TAKES } from './manifest';

export type ClipId = SfxId | keyof typeof EXTRA;
/** Où l'oreille place un son, `dx, dy` en px depuis le héros. La distance retire de la force, puis de la clarté, et laisse la réverbération. */
export function hear(dx: number, dy: number, reach = 150) {
  const d = Math.hypot(dx, dy * 1.25), g = 1 / (1 + (d / reach) ** 1.7);
  return { gain: d > reach * 7 ? 0 : g, wet: Math.sqrt(g), pan: .8 * Math.tanh(dx / 150), cutoff: clamp(19000 * Math.exp(-Math.max(0, d - 50) / (reach * 1.7)), 700, 19000) };
}
interface Voice { id: string; src: AudioBufferSourceNode; out: GainNode; end: number }
const MAX = 30;
/** Au-delà de ce retard de chargement, un son ne correspond plus à rien à l'image. */
const LATE = .3;

export class Voices {
  readonly ear = { x: 0, y: 0 }; echo = 0;
  private live: Voice[] = []; private bags = new Map<string, number[]>(); private lastGrand = -99;
  constructor(private g: Graph, private loader: Loader) {}

  play(id: ClipId, o: SfxOpts = {}) {
    const mix: Mix = id in BANK ? BANK[id as SfxId] : EXTRA[id as keyof typeof EXTRA], name = this.file(id, o), path = this.take(name); if (!path) return;
    const asked = this.g.now, clip = this.loader.get(path);
    if (clip) this.start(id, mix, clip, o, asked + (o.delay ?? 0));
    else if (clip === undefined) void this.loader.load(path, true).then(c => { if (c && this.g.now - asked < LATE + (o.delay ?? 0)) this.start(id, mix, c, o, Math.max(this.g.now, asked + (o.delay ?? 0))); });
    if (id.startsWith('step_') && Math.random() < .7) this.play('cape', { ...o, gain: (o.gain ?? 1) * (.5 + Math.random() * .6), rate: 1, delay: (o.delay ?? 0) + Math.random() * .05 });
  }
  private file(id: ClipId, o: SfxOpts): string {
    if (id === 'fond_goutte') return 'drip';
    const m = BY_MATTER[id as SfxId]; if (m) return `${id}_${o.of ? MATTER[o.of] : m}`;
    // l'ombre qui devient réelle a son grand son ; s'il vient de servir, une forme brève le remplace
    if (id === 'shadow_solid' || id === 'belief_lock') { const grand = this.g.now - this.lastGrand > 25; this.lastGrand = this.g.now; return grand ? 'belief_lock' : 'shadow_solid'; }
    return id;
  }
  /** Toutes les prises passent avant qu'une revienne, et jamais deux fois la même de suite. */
  private take(name: string): string | null {
    const n = TAKES[name] ?? 0; if (!n) return null; let bag = this.bags.get(name);
    if (!bag?.length) { const last = bag ? this.lastTake.get(name) : 0; bag = Array.from({ length: n }, (_, i) => i + 1).sort(() => Math.random() - .5); if (n > 1 && bag[0] === last) bag.push(bag.shift()!); this.bags.set(name, bag); }
    const k = bag.shift()!; this.lastTake.set(name, k); return sfxPath(name, k);
  }
  private lastTake = new Map<string, number>();

  private start(id: ClipId, mix: Mix, clip: Clip, o: SfxOpts, at: number) {
    const { g } = this, ctx = g.ctx, bus = mix.bus === 'passe' ? (this.echo > .35 ? 'souvenir' : 'monde') : mix.bus, now = g.now;
    const spot = o.x !== undefined && o.y !== undefined && bus !== 'menu' && bus !== 'devant' ? hear(o.x - this.ear.x, o.y - this.ear.y, mix.reach) : null; if (spot?.gain === 0) return;
    this.live = this.live.filter(v => v.end > now); const same = this.live.filter(v => v.id === id); if (same.length >= (mix.poly ?? 4)) this.cut(same[0]!); if (this.live.length >= MAX) this.cut(this.live[0]!);
    const vary = mix.vary ?? 0, rate = (o.rate ?? 1) * 2 ** ((Math.random() * 2 - 1) * vary / 12) * (bus === 'monde' ? 1 - .035 * this.echo : 1), level = db(mix.gain + (vary ? (Math.random() * 2 - 1) * 1.2 : 0)) * (o.gain ?? 1);
    const src = ctx.createBufferSource(), out = ctx.createGain(); src.buffer = clip.buffer; src.playbackRate.value = rate; out.gain.value = level * (spot?.gain ?? 1); let tail: AudioNode = src;
    if (spot && spot.cutoff < 18000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = spot.cutoff; f.Q.value = .3; tail = tail.connect(f); }
    tail = tail.connect(out); if (spot) { const p = ctx.createStereoPanner(); p.pan.value = spot.pan; tail = tail.connect(p); }
    tail.connect(bus === 'menu' ? g.menu : bus === 'devant' ? g.front : bus === 'souvenir' ? g.past : g.world.in);
    if (mix.wet) { const s = ctx.createGain(); s.gain.value = mix.wet * (spot ? spot.wet / Math.max(spot.gain, .02) : 1); out.connect(s).connect(bus === 'souvenir' ? g.pastSend : g.roomSend); }
    src.start(at, clip.lead); this.live.push({ id, src, out, end: at + (clip.buffer.duration - clip.lead) / rate });
    if (mix.quake) {
      const far = spot ? hear(o.x! - this.ear.x, o.y! - this.ear.y, (mix.reach ?? 150) * 1.5).gain : 1, s = ctx.createGain(), hit = at + Math.max(0, impact(clip.buffer) - clip.lead) / rate;
      // seul le choc passe dans le sol, pas la chaîne qui traîne : des graves qui se recouvrent ne pèsent plus rien
      s.gain.value = 0; s.gain.setTargetAtTime(level * far * .5, Math.max(at, hit - .03), .006); s.gain.setTargetAtTime(0, hit + .12, .09); src.connect(s).connect(g.ground);
      g.quake(mix.quake * far * Math.min(1, level), hit);
    }
    if (mix.duck) g.duck([g.music.duck, g.beds.duck], db(mix.duck.db), mix.duck.hold, mix.duck.back, at - now);
    // l'exécution de la lanterne : le monde entier se tait, à l'instant où l'éteignoir est posé
    if (id === 'lantern_snuff') { g.duck([g.music.duck, g.beds.duck], 0, 1.7, 3, at - now); g.duck([g.world.duck], 0, 1.05, 1.2, at - now + .56); }
  }
  private cut(v: Voice) { glide(v.out.gain, 0, .04, this.g.now); try { v.src.stop(this.g.now + .1); } catch { /* déjà finie */ } this.live.splice(this.live.indexOf(v), 1); }
  get count() { return this.live.length; }
}
