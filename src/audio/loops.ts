/** SONS CONTINUS : flammes, eau, souffles, et le fond de chaque lieu. */
import type { SfxId, SfxOpts } from '../core/types';
import { BANK } from './bank';
import { db, glide, type Graph } from './graph';
import { sfxPath, type Clip, type Loader } from './loader';
import { TAKES } from './manifest';
import { PLACES, type BedId, type PlaceId } from './places';
import { hear, type Voices } from './voices';

const RISE = Float32Array.from({ length: 33 }, (_, i) => Math.sin(i / 32 * Math.PI / 2)), FALL = RISE.slice().reverse();

/**
 * Lecture sans fin et sans couture. Un fond long est relu par tranches prises au hasard et croisées : on n'entend jamais deux fois le même enchaînement,
 * et les silences que le mp3 ajoute aux bouts du fichier ne comptent pas. Un son court (souffle, râle) est enchaîné prise après prise.
 */
export class Endless {
  readonly out: GainNode; private next = 0; private parts: { src: AudioBufferSourceNode; end: number }[] = []; private from = -1;
  constructor(private ctx: BaseAudioContext) { this.out = ctx.createGain(); this.out.gain.value = 0; }
  /** À appeler souvent : prépare la tranche suivante une seconde à l'avance. */
  feed(pick: () => Clip | null | undefined, rate = 1) {
    const now = this.ctx.currentTime; this.parts = this.parts.filter(p => p.end > now); for (const p of this.parts) p.src.playbackRate.setTargetAtTime(rate, now, .2);
    if (this.next > now + 1) return; const c = pick(); if (!c) return;
    const long = c.buffer.duration > 12, full = c.buffer.duration - c.lead, len = long ? Math.min(full * .7, 9 + Math.random() * 9) : full, x = long ? Math.min(2.6, len * .28) : Math.min(.12, len * .1); let off = c.lead;
    if (long) { const room = full - len - .05; do off = c.lead + Math.random() * room; while (Math.abs(off - this.from) < room * .2); this.from = off; }
    const at = Math.max(now + .01, this.next), real = len / rate, src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = c.buffer; src.playbackRate.value = rate; g.gain.value = 0;
    g.gain.setValueCurveAtTime(RISE, at, x); g.gain.setValueCurveAtTime(FALL, at + real - x, x); src.connect(g).connect(this.out); src.start(at, off, len + .3); this.parts.push({ src, end: at + real }); this.next = at + real - x;
  }
  stop(fade: number) { const t = this.ctx.currentTime; glide(this.out.gain, 0, fade, t); for (const p of this.parts) try { p.src.stop(t + fade * 2); } catch { /* finie */ } this.parts = []; this.next = 0; setTimeout(() => this.out.disconnect(), fade * 2000 + 200); }
}

type LoopId = SfxId | BedId;
class Loop {
  private tape: Endless; private lp: BiquadFilterNode; private gain: GainNode; private send: GainNode; private pan: StereoPannerNode; private rate = 1; private take = 0; private heard = true;
  constructor(readonly id: LoopId, readonly placed: boolean, private g: Graph, private files: string[], private loader: Loader, private rise: number) {
    const c = g.ctx; this.tape = new Endless(c); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .3; this.lp.frequency.value = 19000; this.pan = c.createStereoPanner(); this.send = c.createGain(); this.send.gain.value = 0; this.gain = c.createGain(); this.gain.gain.value = 0;
    const past = id === 'crowd'; this.tape.out.gain.value = 1; this.tape.out.connect(this.lp).connect(this.gain); this.gain.connect(this.pan).connect(past ? g.past : placed ? g.loops : g.beds.in); this.lp.connect(this.send).connect(past ? g.pastSend : g.loopSend);
    for (const f of files) void loader.load(f, true);
  }
  set(o: SfxOpts, ear: { x: number; y: number }) {
    const t = this.g.now, mix = this.id in BANK ? BANK[this.id as SfxId] : null, level = (o.gain ?? 1) * db(mix?.gain ?? 0), h = this.placed ? hear(o.x! - ear.x, o.y! - ear.y, mix?.reach ?? 130) : null; this.rate = o.rate ?? 1; this.heard = (h?.gain ?? 1) * level > .002;
    this.gain.gain.setTargetAtTime(level * (h?.gain ?? 1), t, this.rise); this.send.gain.setTargetAtTime(h ? level * h.wet * .3 : 0, t, this.rise); this.rise = Math.max(.06, this.rise * .97); if (h) { this.pan.pan.setTargetAtTime(h.pan, t, .06); this.lp.frequency.setTargetAtTime(h.cutoff, t, .08); }
  }
  private aside: GainNode | null = null;
  /** épargnée par un silence voulu : elle longe le rideau */
  spare(yes: boolean, fade: number) { if (!yes && !this.aside) return; if (!this.aside) { this.aside = this.g.ctx.createGain(); this.aside.gain.value = 0; this.pan.connect(this.aside).connect(this.g.kept); } glide(this.aside.gain, yes ? 1 : 0, fade, this.g.now); }
  feed() { if (this.heard) this.tape.feed(() => this.loader.get(this.files[this.take++ % this.files.length]!), this.rate); }
  stop(fade: number) { const t = this.g.now; glide(this.gain.gain, 0, fade, t); glide(this.send.gain, 0, fade, t); this.tape.stop(fade * 1.5); setTimeout(() => { this.pan.disconnect(); this.send.disconnect(); }, fade * 4000 + 300); }
}

export class Loops {
  private live = new Map<string, { v: Loop; o: SfxOpts }>(); private auto = new Map<string, Loop>(); private place: PlaceId | null = null; private due: number[] = [];
  constructor(private g: Graph, private loader: Loader, private voices: Voices) {}
  private files(id: LoopId): string[] { const n = id === 'wind' ? PLACES[this.place ?? 'puits'].wind : id; return Array.from({ length: TAKES[n] ?? 0 }, (_, i) => sfxPath(n, i + 1)); }

  set(key: string, id: LoopId, o: SfxOpts | null) {
    let l = this.live.get(key); const placed = o?.x !== undefined && o.y !== undefined;
    if (l && (!o || l.v.id !== id || l.v.placed !== placed)) { l.v.stop(.09); this.live.delete(key); l = undefined; }
    if (!o) return; if (!l) { const f = this.files(id); if (!f.length) return; this.live.set(key, l = { v: new Loop(id, placed, this.g, f, this.loader, placed ? .06 : .7), o }); if (this.voices.spares(id)) l.v.spare(true, 0); } l.o = o;
  }
  /** à appeler après voices.hush */
  hush(fade: number) { for (const { v } of this.live.values()) v.spare(this.voices.spares(v.id), fade); }
  setPlace(p: PlaceId) {
    if (p === this.place) return; const old = this.place; this.place = p; for (const v of this.auto.values()) v.stop(1.6); this.auto.clear(); this.due = PLACES[p].sown.map(s => 3 + Math.random() * s.every[1]);
    // le vent d'un niveau qui se serait lancé avant l'annonce du lieu prend le bon visage ; les longs fonds de l'ancien lieu rendent leur mémoire
    for (const [k, l] of [...this.live]) if (l.v.id === 'wind') { l.v.stop(1.6); this.live.delete(k); this.set(k, 'wind', l.o); } if (old) this.loader.drop(sfxPath(PLACES[old].wind, 1));
  }
  update(dt: number) {
    const ear = this.voices.ear; for (const { v, o } of this.live.values()) { v.set(o, ear); v.feed(); } if (!this.place) return; const p = PLACES[this.place];
    for (const [id, level] of Object.entries(p.beds) as [BedId, number][]) {
      const own = [...this.live.values()].some(l => l.v.id === id && !l.v.placed); let v = this.auto.get(id); if (own) { v?.stop(1.2); this.auto.delete(id); continue; }
      if (!v) { const f = this.files(id); if (!f.length) continue; this.auto.set(id, v = new Loop(id, false, this.g, f, this.loader, 1.1)); } v.set({ gain: db(level) }, ear); v.feed();
    }
    // évènements rares, semés autour du héros, hors de vue
    p.sown.forEach((s, i) => { this.due[i]! -= dt; if (this.due[i]! > 0) return; this.due[i] = s.every[0] + Math.random() * (s.every[1] - s.every[0]); const a = Math.random() * Math.PI * 2, d = 130 + Math.random() * 260; this.voices.play(s.id, { x: ear.x + Math.cos(a) * d, y: ear.y + Math.sin(a) * d * .7, gain: .5 + Math.random() * .7 }); });
  }
}
