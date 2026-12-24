/** DANGER : trois couches par-dessus la musique du lieu. D'abord un grave qu'on sent, puis un coeur, puis des archets qui tremblent. */
import { EXTRA } from './bank';
import { clamp, db, type Graph } from './graph';
import { sfxPath, type Loader } from './loader';
import { Endless } from './loops';
import type { Music } from './music';

const ramp = (v: number, a: number, b: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const LOW = sfxPath('danger_grave', 1), HIGH = sfxPath('danger_cordes', 1);

export class Danger {
  private low: Endless; private high: Endless; private beat = 0; private level = 0; private root = 0;
  constructor(private g: Graph, private loader: Loader, private music: Music) { this.low = new Endless(g.ctx); this.high = new Endless(g.ctx); this.low.out.connect(g.music.in); this.high.out.connect(g.music.in); }

  update(want: number, dt: number) {
    // la peur monte vite et redescend lentement
    this.level += (want - this.level) * (1 - Math.exp(-dt * (want > this.level ? 5 : 1.1))); const v = this.level, t = this.g.now, calm = this.music.chasing ? .45 : 1;
    this.low.out.gain.setTargetAtTime(db(-3) * ramp(v, .06, .5) * calm, t, .12); this.high.out.gain.setTargetAtTime(db(-5) * ramp(v, .38, .85) * calm, t, .12);
    if (v < .03) { this.beat = 0; return; }
    // tout s'accorde sur la tonique du morceau en cours, au plus près
    if (v < .1) this.root = this.music.playing?.root ?? 0; const rate = 2 ** (this.root / 12);
    this.low.feed(() => this.loader.get(LOW) ?? void this.loader.load(LOW, true), rate); if (v > .3) this.high.feed(() => this.loader.get(HIGH) ?? void this.loader.load(HIGH, true), rate);
    this.heart(v, calm);
  }
  /** la lanterne vient de mourir : plus rien ne bat */
  still() { this.level = 0; this.beat = 0; }
  private heart(v: number, calm: number) {
    const force = ramp(v, .16, .7); if (force <= 0) { this.beat = 0; return; } const now = this.g.now; if (this.beat > now + .12) return;
    // rythme voulu ; si le morceau bat régulièrement, on prend sa division la plus proche et on tombe avec lui
    let every = 60 / (48 + 84 * v), at = Math.max(now + .02, this.beat); const p = this.music.pulse;
    if (p) { const n = Math.max(1, Math.round(p.every / every)); every = p.every / n; const next = now + p.next; at = next - Math.floor((next - now - .02) / every) * every; if (this.beat && at < this.beat - every * .5) return; }
    const c = this.loader.get(sfxPath('coeur', v > .6 ? 2 : 1)); this.beat = at + every; if (!c) { void this.loader.load(sfxPath('coeur', v > .6 ? 2 : 1), true); return; }
    const s = this.g.ctx.createBufferSource(), g = this.g.ctx.createGain(); s.buffer = c.buffer; s.playbackRate.value = .94 + v * .14; g.gain.value = db(EXTRA.coeur.gain) * (.25 + .75 * force) * calm; s.connect(g).connect(this.g.world.duck); s.start(at, c.lead);
  }
}
