/**
 * DANGER : trois couches. D'abord un grave qu'on sent, puis un battement, puis des archets qui tremblent.
 * Le battement n'est jamais le coeur du héros : c'est un bronze sourd dans la poitrine du veilleur le plus proche, et il sonne là où est ce veilleur.
 */
import type { Vec2 } from '../core/types';
import { clamp, db, type Graph } from './graph';
import { sfxPath, type Loader } from './loader';
import { Endless } from './loops';
import type { Music } from './music';
import type { Voices } from './voices';

const ramp = (v: number, a: number, b: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const LOW = sfxPath('danger_grave', 1), HIGH = sfxPath('danger_cordes', 1);

export class Danger {
  private low: Endless; private high: Endless; private beat = 0; private level = 0; /** position du veilleur éveillé le plus proche, donnée par le jeu */ from: Vec2 | null = null; private root = 0; private chased = false;
  constructor(private g: Graph, private loader: Loader, private music: Music, private voices: Voices) { this.low = new Endless(g.ctx); this.high = new Endless(g.ctx); this.low.out.connect(g.menace); this.high.out.connect(g.menace); }

  update(want: number, dt: number) {
    // la peur monte vite et redescend lentement
    this.level += (want - this.level) * (1 - Math.exp(-dt * (want > this.level ? 5 : 1.1))); const v = this.level, t = this.g.now, calm = this.music.chasing ? .45 : 1;
    this.low.out.gain.setTargetAtTime(db(-3) * ramp(v, .06, .5) * calm, t, .12); this.high.out.gain.setTargetAtTime(db(-5) * ramp(v, .38, .85) * calm, t, .12);
    if (v < .03) { this.beat = 0; return; }
    // tout s'accorde sur la tonique du morceau qu'on entend ; en plein danger, seule la poursuite qui entre ou qui lâche peut la changer
    if (v < .1 || this.chased !== this.music.chasing) this.root = this.music.playing?.root ?? 0; this.chased = this.music.chasing; const rate = 2 ** (this.root / 12);
    this.low.feed(() => this.loader.get(LOW) ?? void this.loader.load(LOW, true), rate); if (v > .3) this.high.feed(() => this.loader.get(HIGH) ?? void this.loader.load(HIGH, true), rate);
    this.bronze(v, rate);
  }
  /** la lanterne vient de mourir : plus rien ne bat */
  still() { this.level = 0; this.beat = 0; }
  private bronze(v: number, rate: number) {
    const force = ramp(v, .14, .7), now = this.g.now; if (force <= 0 || now - this.voices.battu < 2.4) { this.beat = 0; return; } // quand la peur monte, le même coeur bat de plus près (`coeur_bronze`) : jamais les deux
    if (this.beat > now) return;
    // un balancement lourd qui se presse avec la peur ; si le morceau bat régulièrement, on tombe avec lui
    const gap = 60 / (30 + 56 * v), p = this.music.pulse; let at = Math.max(now + .02, this.beat && this.beat + gap);
    if (p) { const wish = p.every / gap, near = (n: number) => Math.abs(Math.log(n / wish)), unit = p.every / p.split.reduce((a, b) => near(b) < near(a) ? b : a), first = Math.max(now + .02, this.beat && this.beat + gap - unit * .5), next = now + p.next; at = next + Math.ceil((first - next) / unit) * unit; }
    if (at > now + .15) return; this.beat = at;
    // à défaut de position donnée, le dernier endroit où l'on a entendu un veilleur
    const w = this.from ?? this.voices.giant; this.voices.play(v > .6 ? 'battant_fort' : 'battant', { x: w?.x, y: w?.y, rate, gain: (.25 + .75 * force) * (this.music.chasing ? .7 : 1) * (w ? 1 : .5) * (this.voices.seen < 1.4 ? .3 : 1), delay: at - now });
  }
}
