/** MUSIQUE : une platine par morceau, fondus croisés, boucles cachées, et la couche de poursuite. */
import type { MusicId } from '../core/types';
import { clamp, db, glide, type Graph } from './graph';
import { PACKED, url } from './loader';
import { TRACKS, type Track } from './tracks';

/** dB au-dessus du niveau d'écoute commun : l'ambiance s'est faite discrète, la musique porte le lieu */
const LIFT = 2;
/** s pour lâcher ou reprendre une musique mise en pause : assez court pour rester sur l'image, assez long pour ne pas claquer */
const LACHE = .08;

/** `later` : phrase d'accompagnement seul, gardée pour qui reste longtemps */
type Phrase = NonNullable<Track['phrases']>[number] & { later?: boolean };
/** Où en est un couplet, après la phrase `i` : combien de phrases ordinaires il a déjà dites, et la dernière d'entre elles. */
interface Tour { i: number; said: number; last: number }
/** tours joués en entier ; ensuite le couplet s'allège */
const PLEINS = 2;

/**
 * Un morceau, en mémoire, qui tourne sans fin au sample près. Un fichier plus long que sa boucle porte en queue la reprise de son début :
 * le point de bouclage s'éloigne alors des bords, où un codeur mp3 ajoute du silence et abîme le son.
 */
class Deck {
  readonly out: GainNode; idle = 0; private on = false; private bend = 1; private fade = 0; private level = 0;
  private src: AudioBufferSourceNode | null = null; private buffer: AudioBuffer | null = null; private loading: Promise<void> | null = null; private ride: GainNode; private shelf: BiquadFilterNode; private curve: Float32Array | null = null; private at = 0; private began = 0; private loop = 1; private held = false; /** le robinet de la source en cours ; fin du fondu d'entrée, ce qu'il en reste pendant une pause */ private tap: GainNode | null = null; private rise = 0; private left: number | null = null;
  /** morceau à couplets : les phrases lancées (la dernière peut attendre son heure), l'heure de la suivante, et où reprendre après un silence */
  private row: (Tour & { src: AudioBufferSourceNode; /** seconde de la phrase où l'on était à l'instant `from` */ off: number; from: number })[] = []; private due = 0; private mark: Tour & { off: number } | null = null; /** couplet demandé */ part = 0;
  constructor(private g: Graph, public track: Track) { this.out = g.ctx.createGain(); this.out.gain.value = 0; this.out.connect(track.past ? g.musicPast : g.music.in); this.ride = g.ctx.createGain(); this.shelf = g.ctx.createBiquadFilter(); this.shelf.type = 'lowshelf'; this.shelf.frequency.value = track.thump?.below ?? 200; this.shelf.gain.value = track.thump?.rest ?? 0; this.ride.connect(this.shelf).connect(this.out); void this.load(); }
  private load(): Promise<void> { return this.buffer ? Promise.resolve() : this.loading ??= this.prendre(); }
  private async prendre() {
    // l'ogg d'abord ; un navigateur qui ne le décode pas (Safari ancien) prend le mp3 du même nom, seul livré dans la version construite
    const mp3 = this.track.file.replace(/\.ogg$/, '.mp3'); for (const f of PACKED ? [mp3] : new Set([this.track.file, mp3])) try {
      const r = await fetch(url(f)); if (!r.ok) continue; this.buffer = await this.g.ctx.decodeAudioData(await r.arrayBuffer()); break;
    } catch { /* format refusé ou réseau coupé : au suivant, sinon musique muette */ }
    this.loading = null; this.loop = this.track.exact ?? this.buffer?.duration ?? 1; if (this.track.even && this.buffer) this.curve = evenness(this.buffer, this.track.even); if (!this.on) return;
    // arrivé après coup : le fondu d'entrée repart avec lui, sinon il éclaterait en plein niveau
    this.play(); const g = this.out.gain, t = this.g.now; g.cancelScheduledValues(t); g.setValueAtTime(0, t); if (this.idle === 0) { glide(g, this.level, Math.max(.4, this.fade), t); this.rise = t + Math.max(.4, this.fade); }
  }
  /** position dans le morceau (s), null si rien ne sonne */
  get time() { if (this.track.phrases) { const r = this.spoken; return r ? this.track.phrases[r.i]!.at + r.off + Math.max(0, this.g.now - r.from) * this.bend : null; } if (!this.src) return this.left !== null && this.on ? this.at : null; const t = this.at + (this.g.now - this.began) * this.bend; return this.track.once ? t : t % this.loop; }
  private play() {
    if (!this.buffer || this.src || this.held || this.left !== null) return; if (this.track.phrases) { /* un autre couplet demandé pendant qu'il se taisait : il y entre tout de suite */ const m = this.mark && this.track.phrases[this.mark.i]!.part === this.part ? this.mark : null; this.say(m ?? this.opening(this.part) ?? this.opening(0)!, m?.off ?? 0, this.g.now + .01); return; }
    const s = this.src = this.g.ctx.createBufferSource(), over = this.buffer.duration - this.loop, start = over > .5 ? over / 4 : 0;
    s.buffer = this.buffer; s.loop = !this.track.once; s.loopStart = start; s.loopEnd = start + this.loop; s.playbackRate.value = this.bend; this.tap = this.g.ctx.createGain(); s.connect(this.tap).connect(this.ride); s.start(0, this.at); this.began = this.g.now;
  }
  private get spoken() { return this.row.filter(r => r.from <= this.g.now).pop() ?? this.row[0] ?? null; }
  /** une phrase et sa résonance, qui déborde sur la suivante */
  private say({ i, said, last }: Tour, off: number, when: number) {
    const all = this.track.phrases!, p = all[i]!, end = all[i + 1]?.at ?? this.buffer!.duration, src = this.src = this.g.ctx.createBufferSource(); src.buffer = this.buffer; src.playbackRate.value = this.bend; src.connect(this.ride); src.start(when, p.at + off, Math.max(p.len, end - p.at) - off);
    this.row = [...this.row.slice(-2), { src, i, said, last, off, from: when }]; this.due = when + (p.len - off) / this.bend;
  }
  /** la première phrase d'un couplet ; son compte repart de zéro */
  private opening(part: number): Tour | null { const all: readonly Phrase[] = this.track.phrases!, i = all.findIndex(p => p.part === part && !p.later); return i < 0 ? null : { i, said: 1, last: i }; }
  /** la suivante du couplet, en rond, ou la première du couplet demandé entre-temps */
  private get following(): Tour {
    const all: readonly Phrase[] = this.track.phrases!, { i, said, last } = this.row[this.row.length - 1]!, here = all[i]!.part, other = this.part === here ? null : this.opening(this.part); if (other) return other;
    // on reste longtemps : la mélodie se fait attendre, une phrase d'accompagnement seul entre deux phrases
    const same = all.flatMap((p, k) => p.part === here && !p.later ? [k] : []), light = all.findIndex(p => p.part === here && p.later); if (light >= 0 && !all[i]!.later && said >= PLEINS * same.length) return { i: light, said, last };
    const n = same[(same.indexOf(last) + 1) % same.length]!; return { i: n, said: said + 1, last: n };
  }
  private pause() {
    if (this.track.phrases) { const r = this.spoken; if (r) this.mark = { i: r.i, said: r.said, last: r.last, off: Math.min(this.track.phrases[r.i]!.len - .05, r.off + Math.max(0, this.g.now - r.from) * this.bend) }; for (const { src } of this.row) try { src.stop(); } catch { /* finie */ } this.row = []; this.src = null; return; }
    this.at = this.time ?? this.at; this.src?.stop(); this.src = null; }
  up(fade: number, level = 1, restart = false) {
    // rappelé avant 45 s, il reprend où il en était ; sauf celui sur lequel l'image se cale (`once`)
    if (!this.on) { this.on = true; if (restart || this.track.once || this.idle > 45) { this.at = 0; this.mark = null; } if (this.buffer) this.play(); else void this.load(); } this.idle = 0; this.fade = fade; this.level = db(this.track.gain + LIFT) * level; glide(this.out.gain, this.level, fade, this.g.now); this.rise = this.g.now + fade; if (this.left !== null) this.left = fade;
  }
  down(fade: number) { if (!this.on || this.idle > 0) return; this.idle = 1e-3; this.fade = fade; glide(this.out.gain, 0, fade, this.g.now); }
  /** silence voulu : la musique s'arrête sur place et repartira de là */
  hold(v: boolean) { if (v === this.held) return; this.held = v; if (v) this.pause(); else if (this.on) this.play(); }
  /** Jeu en pause sous un morceau calé sur l'image : il s'arrête là où l'image s'arrête, sans claquer, et reprend à la même seconde, au même point de son fondu. */
  still(v: boolean) {
    if (v === (this.left !== null)) return; const g = this.out.gain, t = this.g.now;
    if (v) {
      this.left = Math.max(0, this.rise - t); if (this.idle === 0) { const now = g.value; g.cancelScheduledValues(t); g.setValueAtTime(now, t); }
      const { src, tap } = this; if (!src || !tap) return; this.at = this.time ?? this.at; this.src = null; glide(tap.gain, 0, LACHE, t); src.stop(t + LACHE * 4);
    } else { const left = this.left!; this.left = null; if (!this.on) return; this.play(); if (this.tap) { this.tap.gain.setValueAtTime(0, t); glide(this.tap.gain, 1, LACHE, t); } if (this.idle === 0) glide(g, this.level, Math.max(.05, left), t); this.rise = t + left; }
  }
  /** octets décodés ; `rested` : fondu fini, plus rien ne sonne */
  get size() { return this.buffer ? this.buffer.length * this.buffer.numberOfChannels * 4 : 0; }
  get rested() { return !this.on; }
  free() { this.buffer = null; }
  warm() { return this.load(); }
  update(dt: number, bend: number, tension: number) {
    if (this.on && this.track.thump) this.shelf.gain.setTargetAtTime(this.track.thump.rest - 17 * clamp(tension / .25, 0, 1), this.g.now, .35);
    if (this.on && this.curve) this.ride.gain.setTargetAtTime(this.curve[Math.floor(this.time ?? 0) % this.curve.length]!, this.g.now, .4);
    if (this.idle > 0 || !this.on) this.idle += dt; if (this.on && this.idle > this.fade * 2 + .2) { this.on = false; this.pause(); }
    if (this.row.length) {
      const t = this.g.now; if (Math.abs(bend - this.bend) > .0005) { for (const r of this.row) { if (r.from < t) { r.off += (t - r.from) * this.bend; r.from = t; } r.src.playbackRate.setValueAtTime(bend, t); } this.due = t + (this.due - t) * this.bend / bend; this.bend = bend; }
      while (this.due < t + .3) this.say(this.following, 0, Math.max(t, this.due)); return;
    }
    if (this.on && Math.abs(bend - this.bend) > .0005) { this.at = this.time ?? this.at; this.began = this.g.now; this.bend = bend; this.src?.playbackRate.setValueAtTime(bend, this.g.now); }
  }
}

/**
 * Une main lente sur le curseur, seconde par seconde : les passages forts baissent un peu, les presque-vides remontent, sans rien écraser à l'intérieur.
 * `k` : part de l'écart retirée. Le fichier n'est pas touché.
 */
function evenness(b: AudioBuffer, k: number): Float32Array {
  const r = b.sampleRate, n = Math.floor(b.duration), chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), e = new Float64Array(n); let all = 0;
  for (let s = 0; s < n; s++) { for (const d of chans) for (let i = s * r; i < (s + 1) * r; i += 9) e[s]! += d[i]! ** 2; all += e[s]! / n; }
  return Float32Array.from(e, (_, s) => { let m = 0; for (let j = -2; j <= 2; j++) m += e[(s + j + n) % n]! / 5; return clamp((all / Math.max(m, 1e-12)) ** (k / 2), .5, 2); });
}

interface Beat { /** secondes jusqu'au prochain temps fort, et entre deux */ next: number; every: number; /** divisions qui tombent encore juste */ split: readonly number[] }
/** Où en est la mesure à la seconde `t` d'un morceau. */
function beatAt(p: NonNullable<Track['pulse']>, t: number): Beat {
  if ('every' in p) { const u = (((t - p.at) % p.every) + p.every) % p.every; return { next: p.every - u, every: p.every, split: p.split }; }
  const i = Math.max(1, p.beats.findIndex(b => b[1] > t)), [b0, t0] = p.beats[i - 1]!, [b1, t1] = p.beats[i]!, every = (t1 - t0) / (b1 - b0), b = b0 + (t - t0) / every; return { next: (Math.floor(b) + 1 - b) * every, every, split: [1, 2] };
}

/** Musique décodée tolérée en mémoire. Quatre minutes en stéréo pèsent 85 Mo : on ne garde que ce qui peut resservir tout de suite. */
const BUDGET = 190e6;

export class Music {
  // une platine par fichier : deux moments qui partagent un morceau se le passent sans le relancer
  private decks = new Map<string, Deck>(); private now: Deck | null = null; private last: Deck | null = null; private next: Deck | null = null; private hunt = false; private since = 0; private held = false; private frozen = false; private chore = 0;
  constructor(private g: Graph) {}
  private deck(t: Track): Deck {
    let d = this.decks.get(t.file);
    // la place se fait avant le décodage, pas après : sinon les deux morceaux pèsent ensemble un instant
    if (!d?.size) this.tidy((t.exact ?? 60) * this.g.ctx.sampleRate * 8, t.file); if (!d) { this.decks.set(t.file, d = new Deck(this.g, t)); d.hold(this.held); d.part = this.couplet; if (this.frozen && t.once) d.still(true); } return d;
  }

  /** le morceau d'un lieu où l'on entre se prépare avant d'être demandé */
  expect(id: MusicId): Promise<void> { const t = id === 'silence' ? null : TRACKS[id]; if (!t) return Promise.resolve(); this.next = this.deck(t); return this.next.warm(); }

  play(id: MusicId, fade = 2) {
    if (id === 'silence') { this.now?.down(fade); this.last = this.now ?? this.last; this.now = null; return; }
    // pas de morceau propre : celui du lieu continue, ou revient s'il s'était tu
    const t = TRACKS[id], d = t ? this.deck(t) : this.now ?? this.last; if (!d || (d === this.now && (!t || t.gain === d.track.gain))) return; if (t) d.track = t;
    // le souvenir s'ouvre d'un coup de cloche, la poursuite dès qu'il court : leurs morceaux doivent déjà être là. À l'accueil, ni l'un ni l'autre
    if (id !== 'menu') for (const next of [TRACKS.echo, TRACKS.veilleur]) if (next) this.deck(next);
    if (d !== this.now) this.now?.down(fade); this.now = d; d.up(Math.max(.05, fade), this.hunt && t?.file !== TRACKS.veilleur?.file ? .14 : 1);
  }
  /** celui qu'on entend devant */
  private get front(): Deck | null { return this.hunt ? this.decks.get(TRACKS.veilleur?.file ?? '') ?? null : this.now; }
  get playing(): Track | null { return this.front?.track ?? null; }
  /** secondes écoulées dans le morceau de devant */
  get time(): number | null { return this.front?.time ?? null; }
  private couplet = 0;
  /** couplet demandé : on y passe à la fin de la phrase en cours, ou on commence par lui */
  part(n: number) { this.couplet = n; for (const d of this.decks.values()) d.part = n; }
  /** un morceau s'entend vraiment : ni silence voulu, ni fichier encore en route */
  get sounding(): boolean { return this.front?.time != null; }
  /** Le battement du danger se cale sur le temps fort du morceau : même quand il bat plus vite que lui. */
  get pulse(): Beat | null { const d = this.front, p = d?.track.pulse, t = d?.time; return p && t != null ? beatAt(p, t) : null; }
  /** silence voulu : tout s'arrête sur place */
  hold(v: boolean) { if (v === this.held) return; this.held = v; for (const d of this.decks.values()) d.hold(v); }
  /** le jeu est en pause : seuls s'arrêtent les morceaux calés sur l'image, partout ailleurs la musique continue */
  pause(v: boolean) { if (v === this.frozen) return; this.frozen = v; for (const d of this.decks.values()) if (d.track.once || !v) d.still(v); }

  update(dt: number, tension: number, echo: number) {
    const chase = TRACKS.veilleur, d = chase && this.now?.track.file !== chase.file ? this.decks.get(chase.file) : null; this.since += dt;
    // la poursuite entre d'un coup, et ne lâche qu'une fois le danger vraiment retombé
    if (!d) this.hunt = false;
    else if (!this.hunt && tension > .8 && this.now) { this.hunt = true; this.since = 0; d.track = chase!; d.up(.25, 1, true); this.now.up(.5, .14); }
    else if (this.hunt && ((tension < .42 && this.since > 4) || !this.now || tension < .02)) { this.hunt = false; d.down(this.now && tension > .02 ? 3 : .3); this.now?.up(3); }
    for (const k of this.decks.values()) k.update(dt, 1 - .045 * echo, tension); if ((this.chore -= dt) < 0) { this.chore = 1; this.tidy(); }
  }
  get chasing() { return this.hunt; }
  /** octets de musique décodée */
  get weight() { let n = 0; for (const d of this.decks.values()) n += d.size; return n; }
  /** Rend la mémoire des morceaux quittés : dès le fondu fini si la place manque, sinon après 45 s, le temps d'un aller-retour. Celui du lieu ne part qu'en dernier recours. */
  private tidy(coming = 0, file = '') {
    let total = this.weight + coming; const stay = [this.now, this.decks.get(TRACKS.echo?.file ?? ''), this.decks.get(TRACKS.veilleur?.file ?? '')], rank = (d: Deck) => d === this.next ? -1 : d.idle;
    for (const d of [...this.decks.values()].filter(d => d.size && d.rested && !stay.includes(d) && d.track.file !== file).sort((a, b) => rank(b) - rank(a))) if (d === this.next ? this.now && total > BUDGET : total > BUDGET || d.idle > 45) { total -= d.size; d.free(); }
  }
}
