/** SONS CONTINUS demandés par le jeu : flammes, eau, souffles. Le fond et les sources propres à chaque lieu sont dans ambience.ts, qui réutilise ces boucles. */
import type { SfxId, SfxOpts, Vec2 } from '../core/types';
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
  /** `pace` : départs réguliers, tous les tant de secondes, au lieu d'un son continu */
  constructor(private ctx: BaseAudioContext, private pace?: number) { this.out = ctx.createGain(); this.out.gain.value = 0; }
  /** À appeler souvent : prépare la tranche suivante une seconde à l'avance. */
  feed(pick: () => Clip | null | undefined, rate = 1) {
    const now = this.ctx.currentTime; this.parts = this.parts.filter(p => p.end > now); if (this.pace) return this.beat(pick, this.pace / rate, now); for (const p of this.parts) p.src.playbackRate.setTargetAtTime(rate, now, .2);
    if (this.next > now + 1) return; const c = pick(); if (!c) return;
    const long = c.buffer.duration > 12, full = c.buffer.duration - c.lead, len = long ? Math.min(full * .7, 9 + Math.random() * 9) : full, x = long ? Math.min(2.6, len * .28) : Math.min(.12, len * .1); let off = c.lead;
    if (long) { const room = full - len - .05; do off = c.lead + Math.random() * room; while (Math.abs(off - this.from) < room * .2); this.from = off; }
    const at = Math.max(now + .01, this.next), real = len / rate, src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = c.buffer; src.playbackRate.value = rate; g.gain.value = 0;
    g.gain.setValueCurveAtTime(RISE, at, x); g.gain.setValueCurveAtTime(FALL, at + real - x, x); src.connect(g).connect(this.out); src.start(at, off, len + .3); this.parts.push({ src, end: at + real }); this.next = at + real - x;
  }
  /** Le suivant se décide au dernier moment : un ralentissement s'entend dès le battement d'après. */
  private beat(pick: () => Clip | null | undefined, every: number, now: number) {
    if (this.next > now + .12) return; const c = pick(); if (!c) return; const at = Math.max(now + .01, this.next), src = this.ctx.createBufferSource(); src.buffer = c.buffer; src.connect(this.out); src.start(at, c.lead); this.parts.push({ src, end: at + c.buffer.duration }); this.next = at + every;
  }
  stop(fade: number) { const t = this.ctx.currentTime; glide(this.out.gain, 0, fade, t); for (const p of this.parts) try { p.src.stop(t + fade * 2); } catch { /* finie */ } this.parts = []; this.next = 0; setTimeout(() => this.out.disconnect(), fade * 2000 + 200); }
}

/** Ce qui bat ou respire : secondes d'un départ au suivant. `rate` presse ou ralentit le pas, jamais la hauteur. Trois battements pour un souffle quand le coeur est à .7. */
const PACE: Partial<Record<string, number>> = { heart: 2.8 / 3, sleep_breath: 4 };

/** `id` : son du jeu, fond, ou '' pour une source propre au lieu (places.ts), dont la portée est donnée */
type LoopId = SfxId | BedId;
export class Loop {
  private tape: Endless; private lp: BiquadFilterNode; private gain: GainNode; private send: GainNode; private pan: StereoPannerNode; private rate = 1; private take = 0; private heard = true; private aside: GainNode | null = null;
  constructor(readonly id: LoopId | '', readonly placed: boolean, private g: Graph, private files: string[], private loader: Loader, private rise: number, private reach = 130) {
    const c = g.ctx; this.tape = new Endless(c, PACE[id]); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .3; this.lp.frequency.value = 19000; this.pan = c.createStereoPanner(); this.send = c.createGain(); this.send.gain.value = 0; this.gain = c.createGain(); this.gain.gain.value = 0;
    // un battement, un souffle, un bronze qui glisse ne sont pas du décor : ils ne reculent devant rien
    const past = id === 'crowd', ahead = id in BANK && BANK[id as SfxId].bus === 'devant'; this.tape.out.gain.value = 1; this.tape.out.connect(this.lp).connect(this.gain); this.gain.connect(this.pan).connect(past ? g.past : placed ? g.loops : ahead ? g.front : g.beds.in); this.lp.connect(this.send).connect(past ? g.pastSend : g.loopSend);
    // deux boucles du même fichier ne doivent pas marcher au pas
    this.take = Math.floor(Math.random() * files.length); for (const f of files) void loader.load(f, true);
  }
  /** `dull` : aigu que l'air du moment laisse passer (Hz) */
  set(o: SfxOpts, ear: Vec2, dull = 19000) {
    const t = this.g.now, mix = this.id && this.id in BANK ? BANK[this.id as SfxId] : null, level = (o.gain ?? 1) * db(mix?.gain ?? 0), h = this.placed ? hear(o.x! - ear.x, o.y! - ear.y, mix?.reach ?? this.reach, this.g.helm) : null; this.rate = o.rate ?? 1; this.heard = (h?.gain ?? 1) * level > .002;
    this.gain.gain.setTargetAtTime(level * (h?.gain ?? 1), t, this.rise); this.send.gain.setTargetAtTime(h ? level * h.wet * .3 : 0, t, this.rise); this.rise = Math.max(.06, this.rise * .97); if (h) this.pan.pan.setTargetAtTime(h.pan, t, .06); this.lp.frequency.setTargetAtTime(Math.min(dull, h?.cutoff ?? 19000), t, .08);
  }
  get sounding() { return this.heard; }
  /** épargnée par un silence voulu : elle longe le rideau */
  spare(yes: boolean, fade: number) { if (!yes && !this.aside) return; if (!this.aside) { this.aside = this.g.ctx.createGain(); this.aside.gain.value = 0; this.pan.connect(this.aside).connect(this.g.kept); } glide(this.aside.gain, yes ? 1 : 0, fade, this.g.now); }
  feed() { if (this.heard) this.tape.feed(() => this.loader.get(this.files[this.take++ % this.files.length]!), this.rate); }
  stop(fade: number) { const t = this.g.now; glide(this.gain.gain, 0, fade, t); glide(this.send.gain, 0, fade, t); this.tape.stop(fade * 1.5); setTimeout(() => { this.pan.disconnect(); this.send.disconnect(); }, fade * 4000 + 300); }
}
/** toutes les prises d'un son */
export const takes = (name: string): string[] => Array.from({ length: TAKES[name] ?? 0 }, (_, i) => sfxPath(name, i + 1));

/** Boucles demandées par le jeu, une par clé. */
export class Loops {
  private live = new Map<string, { v: Loop; id: LoopId; o: SfxOpts }>(); private place: PlaceId | null = null; /** jeu en pause : un danger qui n'avance plus ne sonne plus */ paused = false;
  constructor(private g: Graph, private loader: Loader, private voices: Voices) {}
  private files(id: LoopId, placed: boolean): string[] { const p = PLACES[this.place ?? 'puits']; return takes(id === 'wind' ? placed ? p.draft : p.wind : id); }

  set(key: string, id: LoopId, o: SfxOpts | null) {
    let l = this.live.get(key); const placed = o?.x !== undefined && o.y !== undefined;
    if (l && (!o || l.id !== id || l.v.placed !== placed)) { l.v.stop(.09); this.live.delete(key); l = undefined; }
    if (!o) return; if (!l) { const f = this.files(id, placed); if (!f.length) return; this.live.set(key, l = { v: new Loop(id, placed, this.g, f, this.loader, placed ? .06 : .7), id, o }); if (this.voices.spares(id)) l.v.spare(true, 0); } l.o = o;
  }
  /** à appeler après voices.hush */
  hush(fade: number) { for (const { v, id } of this.live.values()) v.spare(this.voices.spares(id), fade); }
  setPlace(p: PlaceId) {
    if (p === this.place) return; this.place = p;
    // le vent d'un niveau qui se serait lancé avant l'annonce du lieu prend le bon visage
    for (const [k, l] of [...this.live]) if (l.id === 'wind') { l.v.stop(1.6); this.live.delete(k); this.set(k, 'wind', l.o); }
  }
  /** niveau d'un fond sans position lancé par le jeu, null s'il n'y en a pas */
  bed(id: BedId): number | null { for (const l of this.live.values()) if (l.id === id && !l.v.placed) return l.o.gain ?? 1; return null; }
  /** la flamme tenue en main, à portée de bras de l'oreille ; null si la lanterne est posée, éteinte ou loin */
  get flame(): SfxOpts | null { const l = this.live.get('lanterne'), e = this.voices.ear; return l && l.v.placed && Math.hypot(l.o.x! - e.x, l.o.y! - e.y) < 34 ? l.o : null; }
  /** `air` : place laissée à l'eau et au vent (0..1) ; une flamme, elle, reste un repère */
  update(air: number) { const ear = this.voices.ear; for (const { v, id, o } of this.live.values()) { v.set(id === 'water' || id === 'wind' ? { ...o, gain: (o.gain ?? 1) * air } : id === 'sun_pale' && this.paused ? { ...o, gain: 0 } : o, ear); v.feed(); } }
}
