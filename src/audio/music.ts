/** MUSIQUE : une platine par morceau, fondus croisés, boucles cachées, et la couche de poursuite. */
import type { MusicId } from '../core/types';
import { db, glide, type Graph } from './graph';
import { url } from './loader';
import { TRACKS, type Track } from './tracks';

/** Un morceau et sa façon de tourner sans fin. */
abstract class Deck {
  readonly out: GainNode; protected on = false; private idle = 0; protected bend = 1;
  constructor(protected g: Graph, readonly track: Track) { this.out = g.ctx.createGain(); this.out.gain.value = 0; this.out.connect(track.past ? g.musicPast : g.music.in); }
  /** position dans le morceau (s), null si rien ne sonne */
  abstract get time(): number | null;
  protected abstract play(fresh: boolean): void; protected abstract pause(): void; protected abstract tick(): void; protected abstract tune(): void;
  up(fade: number, level = 1, restart = false) { if (!this.on) { this.on = true; this.play(restart || this.idle > 45); } this.idle = 0; glide(this.out.gain, db(this.track.gain) * level, fade, this.g.now); }
  down(fade: number) { if (!this.on || this.idle > 0) return; this.idle = 1e-3; this.fade = fade; glide(this.out.gain, 0, fade, this.g.now); }
  private fade = 0;
  /** le morceau s'arrête pour de bon une fois inaudible ; rappelé avant 45 s, il reprend où il en était */
  update(dt: number, bend: number) { if (this.idle > 0) { this.idle += dt; if (this.on && this.idle > this.fade * 2 + .2) { this.on = false; this.pause(); } } if (this.on) { if (Math.abs(bend - this.bend) > .0005) { this.bend = bend; this.tune(); } this.tick(); } }
  retry() { /* seuls les flux peuvent être refusés par le navigateur */ }
  sleep() { /* et eux seuls avancent quand le contexte dort */ }
}

/** Long fichier lu en flux : deux lecteurs se relaient, le second part de `from` quand le premier atteint `to`. */
class Stream extends Deck {
  private el: HTMLAudioElement[] = []; private gains: GainNode[] = []; private cur = 0; private dead = false; private seek: number | null = null;
  constructor(g: Graph, track: Track, ctx: AudioContext) {
    super(g, track);
    for (let i = 0; i < 2; i++) { const e = new Audio(); e.preload = i ? 'metadata' : 'auto'; e.preservesPitch = false; e.src = url(track.file); e.onerror = () => { this.dead = true; }; const v = g.ctx.createGain(); v.gain.value = i ? 0 : 1; ctx.createMediaElementSource(e).connect(v).connect(this.out); this.el.push(e); this.gains.push(v); }
  }
  get time() { const e = this.el[this.cur]!; return this.on && !e.paused ? e.currentTime : null; }
  private go(i: number, at: number | null) { const e = this.el[i]!; if (at !== null) { this.seek = at; try { e.currentTime = at; } catch { /* métadonnées pas encore là : repris dans tick */ } } e.playbackRate = this.bend; e.play().then(() => { this.seek = null; }).catch(() => { /* geste attendu ou fichier absent : voir retry */ }); }
  protected play(fresh: boolean) { this.go(this.cur, fresh ? 0 : null); }
  protected pause() { for (const e of this.el) e.pause(); }
  protected tune() { for (const e of this.el) e.playbackRate = this.bend; }
  override retry() { if (this.on && !this.dead && this.el[this.cur]!.paused) this.go(this.cur, this.seek); }
  override sleep() { this.pause(); }
  protected tick() {
    if (this.dead) return; const e = this.el[this.cur]!, { from = 0, fade = 3 } = this.track, end = this.track.to ?? (Number.isFinite(e.duration) ? e.duration - fade : Infinity); if (e.currentTime < end && !e.ended) return;
    const t = this.g.now, was = this.cur; this.cur ^= 1; this.go(this.cur, from); const a = this.gains[this.cur]!.gain; a.cancelScheduledValues(t); a.setValueAtTime(0, t); a.linearRampToValueAtTime(1, t + Math.min(.4, fade * .2)); glide(this.gains[was]!.gain, 0, fade, t);
  }
}

/** Boucle exacte en mémoire. Selon le navigateur, le décodeur mp3 laisse ou retire les échantillons de service en tête : la durée annoncée tranche. */
class Exact extends Deck {
  private src: AudioBufferSourceNode | null = null; private buffer: AudioBuffer | null = null; private lead = 0; private at = 0; private began = 0;
  constructor(g: Graph, track: Track) {
    super(g, track); void fetch(url(track.file)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))).then(b => g.ctx.decodeAudioData(b)).then(b => { this.buffer = b; this.lead = b.duration - track.exact! > .025 ? 1105 / b.sampleRate : 0; if (this.on) this.play(true); }).catch(() => { /* musique muette */ });
  }
  get time() { return this.src ? (this.at + (this.g.now - this.began) * this.bend) % this.track.exact! : null; }
  protected play(fresh: boolean) { if (!this.buffer || this.src) return; if (fresh) this.at = 0; const s = this.src = this.g.ctx.createBufferSource(); s.buffer = this.buffer; s.loop = true; s.loopStart = this.lead; s.loopEnd = Math.min(this.buffer.duration, this.lead + this.track.exact!); s.playbackRate.value = this.bend; s.connect(this.out); s.start(0, this.lead + this.at); this.began = this.g.now; }
  protected pause() { this.at = this.time ?? 0; this.src?.stop(); this.src = null; }
  protected tune() { this.at = this.time ?? 0; this.began = this.g.now; this.src?.playbackRate.setValueAtTime(this.bend, this.g.now); }
  protected tick() { /* le navigateur boucle seul */ }
}

export class Music {
  private decks = new Map<Track, Deck>(); private now: Deck | null = null; private last: Deck | null = null; private hunt = false; private held = 0;
  constructor(private g: Graph) {}
  /** il faut un vrai contexte pour lire un flux ; le rendu hors ligne des essais reste sans musique longue */
  private deck(t: Track): Deck | null { let d = this.decks.get(t); if (d) return d; if (t.exact) d = new Exact(this.g, t); else if (this.g.ctx instanceof AudioContext) d = new Stream(this.g, t, this.g.ctx); else return null; this.decks.set(t, d); return d; }

  play(id: MusicId, fade = 2) {
    if (id === 'silence') { this.now?.down(fade); this.last = this.now ?? this.last; this.now = null; return; }
    // pas de morceau propre : celui du lieu continue, ou revient s'il s'était tu
    const t = TRACKS[id], d = t ? this.deck(t) : this.now ?? this.last; if (!d || d === this.now) return;
    this.now?.down(fade); this.now = d; d.up(Math.max(.05, fade), this.hunt ? .14 : 1);
  }
  get playing(): Track | null { return this.now?.track ?? null; }
  /** Le coeur se cale sur le temps fort du morceau : secondes jusqu'au prochain, et période. */
  get pulse(): { next: number; every: number } | null { const p = this.now?.track.pulse, t = this.now?.time; if (!p || t == null || this.hunt) return null; const u = (((t - p.at) % p.every) + p.every) % p.every; return { next: p.every - u, every: p.every }; }

  update(dt: number, tension: number, echo: number) {
    const chase = TRACKS.veilleur; this.held += dt;
    if (chase && this.now?.track !== chase) {
      // la poursuite entre d'un coup, et ne lâche qu'une fois le danger vraiment retombé
      const d = this.deck(chase);
      if (d && !this.hunt && tension > .8 && this.now) { this.hunt = true; this.held = 0; d.up(.25, 1, true); this.now.up(.5, .14); } else if (d && this.hunt && ((tension < .42 && this.held > 4) || !this.now || tension < .02)) { this.hunt = false; d.down(this.now && tension > .02 ? 3 : .3); this.now?.up(3); }
    } else this.hunt = false;
    for (const d of this.decks.values()) d.update(dt, 1 - .045 * echo);
  }
  get chasing() { return this.hunt; }
  retry() { for (const d of this.decks.values()) d.retry(); }
  sleep() { for (const d of this.decks.values()) d.sleep(); }
}
