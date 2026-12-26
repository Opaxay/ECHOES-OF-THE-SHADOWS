/** EFFETS PONCTUELS : prises tirées au sort, placées selon l'écouteur, polyphonie tenue. */
import type { SfxId, Silence, SfxOpts } from '../core/types';
import { BANK, BODY, BY_MATTER, EXTRA, LANDS, MATTER, SURFACE, TOUJOURS, type Mix } from './bank';
import { clamp, db, glide, type Graph } from './graph';
import { impact, sfxPath, type Clip, type Loader } from './loader';
import { TAKES } from './manifest';

export type ClipId = SfxId | keyof typeof EXTRA;
/**
 * Où l'oreille place un son, `dx, dy` en px depuis le héros. La distance retire de la force, puis de la clarté, et laisse la réverbération.
 * `helm` : sous la petite cloche on ne se fie plus qu'à cela, tout porte plus loin et le côté se dit plus nettement.
 */
export function hear(dx: number, dy: number, reach = 150, helm = 0) {
  reach *= 1 + .35 * helm; const d = Math.hypot(dx, dy * 1.25), g = 1 / (1 + (d / reach) ** 1.7);
  return { gain: d > reach * 7 ? 0 : g, wet: Math.sqrt(g), pan: (.8 + .15 * helm) * Math.tanh(dx / (150 - 40 * helm)), cutoff: clamp(19000 * Math.exp(-Math.max(0, d - 50) / (reach * 1.7)), 700, 19000) };
}
interface Voice { id: string; rank: number; bus: Mix['bus']; src: AudioBufferSourceNode; out: GainNode; tail: AudioNode; end: number; /** passage à côté du rideau, pour un son qu'un silence épargne */ aside: GainNode | null }
/** Ce qui vient d'un géant : la peur l'étouffe moins que le reste. Et ce qui dit au joueur quand agir : elle n'y touche pas. */
const SIENS = /^(watcher_|breath_giant|battant)/, SIGNAUX: ReadonlySet<string> = new Set<SfxId>(['hour', 'lamp_tick', 'spoon']);
/** Voix à la fois. Au-delà, la moins importante cède ; et le décor n'entre plus dès que la scène est occupée. */
const MAX = 14, BUSY = 6;
/** s entre deux « il t'a vu » : plus souvent, on n'y croirait plus. */
const UN_CRI = 6;
/** Au-delà de ce retard de chargement, un son ne correspond plus à rien à l'image. */
const LATE = .3;

export class Voices {
  readonly ear = { x: 0, y: 0 }; echo = 0;
  /** dernier endroit où un veilleur s'est fait entendre */
  giant: { x: number; y: number } | null = null;
  /** la lanterne est en main ; jusqu'à quand les bottes rendent de l'eau (s) */
  carrying = false; private soaked = 0;
  private live: Voice[] = []; private bags = new Map<string, number[]>(); private lastGrand = -99; private leadEnd = -99; private quaked = -99;
  private spotted = -99;
  /** secondes depuis que le veilleur nous a vus : le temps du cri, tout le reste du danger se retient */
  get seen() { return this.g.now - this.spotted; }
  /** secondes depuis la fin du dernier son d'avant-plan */
  get calm() { return this.g.now - this.leadEnd; }
  /** dernier battement de celui qui nous cherche */
  battu = -99;
  constructor(private g: Graph, private loader: Loader) {}

  /** Silence voulu en cours, fermé tout à fait à l'instant `at`. `clear` : plus rien ne sonne derrière le rideau. */
  private quiet: { keep: readonly string[]; depth: number; from: number; at: number } | null = null; private clear = false;
  /** Rend vrai si le rideau peut se rouvrir d'un coup, sans qu'un vieux son réapparaisse. */
  hush(s: Silence | null, back = 0): boolean {
    const t = this.g.now, was = this.quiet;
    if (!s) { const clear = this.clear; this.quiet = null; this.clear = false; for (const v of this.live) if (v.aside) glide(v.aside.gain, 0, clear ? 0 : Math.min(back, .6), t); return clear; }
    // un silence qui en remplace un autre ne rouvre rien entre les deux
    this.quiet = { keep: s.keep ?? [], depth: s.depth, from: t, at: was ? Math.min(t + s.fade, Math.max(t, was.at)) : t + s.fade };
    // un son déjà épargné le reste jusqu'au bout, même si le silence suivant ne le nomme plus : c'est l'appel qui compte
    for (const v of this.live) if (this.spares(v.id)) this.pass(v); return false;
  }
  spares(id: string): boolean { const k = this.quiet?.keep; return !!k && (TOUJOURS.has(id) || k.includes(id) || (k.includes('corps') && BODY.has(id))); }
  /** Plus aucun son derrière le rideau : ce qui y sonnait encore s'arrête, la musique peut attendre sur place. */
  sealed(): boolean {
    const q = this.quiet; if (!q || q.depth < 1 || this.g.now < q.at + .06) return false;
    if (!this.clear) { this.clear = true; for (const v of [...this.live]) if (!v.aside && v.bus !== 'menu') this.cut(v); } return true;
  }
  /** Le son longe le rideau, d'autant plus fort que celui-ci est fermé. Un geste se rapproche de l'oreille. */
  private pass(v: Voice) {
    const q = this.quiet; if (!q) return; const t = this.g.now, left = Math.max(0, q.at - t);
    if (!v.aside) { v.aside = this.g.ctx.createGain(); v.aside.gain.value = left ? ((t - q.from) / (q.at - q.from)) ** 2 : 1; v.tail.connect(v.aside).connect(BODY.has(v.id) ? this.g.near : this.g.kept); }
    glide(v.aside.gain, 1, left, t);
  }

  /** Cette extinction est-elle la nôtre ? Elle seule coupe le monde. */
  taken(o: SfxOpts = {}) { return o.x === undefined || o.y === undefined || Math.hypot(o.x - this.ear.x, o.y - this.ear.y) < 30; }
  /** `sure` : passe même si la scène est occupée (réponse du décor à un geste) */
  play(id: ClipId, o: SfxOpts = {}, sure = false) {
    // une lanterne posée qu'on éteint à l'autre bout de la salle n'est qu'un bruit au loin
    const away = id === 'lantern_snuff' && !this.taken(o), base: Mix = away ? { ...BANK.lantern_snuff, bus: 'monde', gain: -4, wet: .4, reach: 260 } : id in BANK ? BANK[id as SfxId] : EXTRA[id as keyof typeof EXTRA], mix: Mix = o.dry ? { ...base, bus: 'menu', wet: 0 } : base, name = this.file(id, o), path = this.take(name, o.takes ?? (this.echo > .35 && mix.recalled || mix.usual)); if (!path) return;
    if (mix.rank === 0 && !sure && this.live.filter(v => v.end > this.g.now).length >= BUSY) return;
    // rideau fermé : ce qui n'est pas épargné au moment de l'appel est perdu, pas remis à plus tard
    // un seul cri à la fois, même s'ils sont plusieurs à courir ; et le fer qui se tend ne le couvre pas (celui de l'extinction, plus fort, passe toujours)
    if (id === 'repere') { if (this.seen < UN_CRI) return; this.spotted = this.g.now; for (const v of this.live) if (v.id === 'watcher_alert') glide(v.out.gain, 0, .12, this.g.now); }
    if (id === 'watcher_alert' && this.seen < 2.5 && (o.gain ?? 1) <= 1) return;
    if (id.startsWith('watcher_') && o.x !== undefined && o.y !== undefined) this.giant = { x: o.x, y: o.y };
    const asked = this.g.now, clip = this.loader.get(path), q = this.quiet, spared = !!q && mix.bus !== 'menu' && this.spares(id); if (q && q.depth >= 1 && !spared && mix.bus !== 'menu' && asked >= q.at) return;
    if (clip) this.start(id, mix, clip, o, asked + (o.delay ?? 0), spared);
    else if (clip === undefined) void this.loader.load(path, true).then(c => { if (c && this.g.now - asked < LATE + (o.delay ?? 0)) this.start(id, mix, c, o, Math.max(this.g.now, asked + (o.delay ?? 0)), spared); });
    const under = o.on && LANDS.has(id) ? SURFACE[o.on] : undefined; if (under) this.play(under.layer, { x: o.x, y: o.y, gain: (o.gain ?? 1) * under.gain, delay: o.delay });
    if (id.startsWith('step_') || id === 'splash') this.walk(id, o);
  }
  /** fait par le héros lui-même */
  private own(o: SfxOpts) { return o.x === undefined || Math.hypot(o.x - this.ear.x, (o.y ?? this.ear.y) - this.ear.y) < 30; }
  /** Ce qui accompagne parfois un pas : manteau, anse, bois qui cède, semelle qui rend l'eau. */
  private walk(id: ClipId, o: SfxOpts) {
    const own = this.own(o), now = this.g.now, add = (what: ClipId, gain: number, late = 0) => this.play(what, { x: o.x, y: o.y, gain: (o.gain ?? 1) * gain, delay: (o.delay ?? 0) + Math.random() * late }), wet = this.soaked - now;
    if (own && (id === 'step_water' || id === 'splash')) this.soaked = Math.max(this.soaked, now + (id === 'splash' ? 7 : 4)); if (id === 'splash' || !own || id === 'step_shadow') return;
    // un seul de ces compagnons à la fois, et le plus souvent aucun : un pas sur sept
    const r = Math.random(); if (wet > 0 && id !== 'step_water') { if (r < .5) add('pas_mouille', .3 + .7 * Math.min(1, wet / 6)); } else if (r < .08) add('cape', .6 + Math.random() * .4, .05); else if (r < .12 && this.carrying) add('lantern_swing', .6, .12); else if (r > .97 && id === 'step_wood') add('fond_craque', .5, .06);
  }
  private file(id: ClipId, o: SfxOpts): string {
    const m = BY_MATTER[id as SfxId]; if (m) return `${id}_${o.of ? MATTER[o.of] : m}`;
    // l'ombre qui devient réelle a son grand son ; s'il vient de servir, une forme brève le remplace
    if (id === 'shadow_solid' || id === 'belief_lock') { const grand = this.g.now - this.lastGrand > 25; this.lastGrand = this.g.now; return grand ? 'belief_lock' : 'shadow_solid'; }
    return id;
  }
  /** Toutes les prises passent avant qu'une revienne, et jamais deux fois la même de suite. */
  private take(name: string, among?: readonly number[]): string | null {
    const n = TAKES[name] ?? 0; if (!n) return null; const some = among?.filter(k => k <= n); if (some?.length) { const fresh = some.filter(k => k !== this.lastTake.get(name)), pool = fresh.length ? fresh : some, k = pool[Math.floor(Math.random() * pool.length)]!; this.lastTake.set(name, k); return sfxPath(name, k); }
    let bag = this.bags.get(name);
    if (!bag?.length) { const last = bag ? this.lastTake.get(name) : 0; bag = Array.from({ length: n }, (_, i) => i + 1).sort(() => Math.random() - .5); if (n > 1 && bag[0] === last) bag.push(bag.shift()!); this.bags.set(name, bag); }
    const k = bag.shift()!; this.lastTake.set(name, k); return sfxPath(name, k);
  }
  private lastTake = new Map<string, number>();

  private start(id: ClipId, mix: Mix, clip: Clip, o: SfxOpts, at: number, spared: boolean) {
    const { g } = this, ctx = g.ctx, bus = mix.bus === 'passe' ? (this.echo > .35 ? 'souvenir' : 'monde') : mix.bus, now = g.now;
    const spot = o.x !== undefined && o.y !== undefined && bus !== 'menu' && bus !== 'devant' ? hear(o.x - this.ear.x, o.y - this.ear.y, mix.reach, g.helm) : null; if (spot?.gain === 0) return;
    this.live = this.live.filter(v => v.end > now); const same = this.live.filter(v => v.id === id); if (same.length >= (mix.poly ?? 4)) this.cut(same[0]!); if (this.live.length >= MAX) { const least = this.live.reduce((a, b) => b.rank < a.rank ? b : a); if (least.rank > (mix.rank ?? 1)) return; this.cut(least); }
    const vary = mix.vary ?? 0, rate = (o.rate ?? 1) * 2 ** ((Math.random() * 2 - 1) * vary / 12) * (bus === 'monde' ? 1 - .035 * this.echo : 1), level = db(mix.gain + (vary ? (Math.random() * 2 - 1) * 1.2 : 0)) * (o.gain ?? 1);
    const src = ctx.createBufferSource(), out = ctx.createGain(); src.buffer = clip.buffer; src.playbackRate.value = rate; out.gain.value = level * (spot?.gain ?? 1); let tail: AudioNode = src;
    const dull = Math.min(spot?.cutoff ?? 20000, (o.on && LANDS.has(id) && SURFACE[o.on]?.cutoff) || 20000);
    if (dull < 18000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull; f.Q.value = .3; tail = tail.connect(f); }
    tail = tail.connect(out); if (spot) { const p = ctx.createStereoPanner(); p.pan.value = spot.pan; tail = tail.connect(p); }
    tail.connect(bus === 'menu' ? g.menu : bus === 'devant' || bus === 'contre' ? g.front : bus === 'souvenir' ? g.past : SIENS.test(id) ? g.lui : SIGNAUX.has(id) ? g.signal : g.world.in);
    if (mix.creuse) { this.battu = now; g.duck([g.music.duck, g.world.duck, ...g.decor], 1 - mix.creuse * Math.sqrt(Math.min(1, (o.gain ?? 1) * (spot?.gain ?? 1))), .03, .45, at - now, .01); }
    if (mix.wet && !(spared && BODY.has(id))) { const s = ctx.createGain(); s.gain.value = mix.wet * (spot ? spot.wet / Math.max(spot.gain, .02) : 1); out.connect(s).connect(bus === 'souvenir' ? g.pastSend : g.roomSend); }
    // ses propres gestes lui arrivent aussi par les os
    if (g.helm && BODY.has(id) && this.own(o)) tail.connect(g.bone);
    const lead = clip.lead; src.start(at, lead); const voice: Voice = { id, bus: mix.bus, rank: mix.rank ?? 1, src, out, tail, end: at + (clip.buffer.duration - lead) / rate, aside: null }; this.live.push(voice); if (spared) this.pass(voice);
    if (mix.quake) {
      const far = spot ? hear(o.x! - this.ear.x, o.y! - this.ear.y, mix.reach).gain : 1, s = ctx.createGain(), hit = at + Math.max(0, impact(clip.buffer) - lead) / rate;
      // seul le choc passe dans le sol, pas la chaîne qui traîne : des graves qui se recouvrent ne pèsent plus rien
      s.gain.value = 0; s.gain.setTargetAtTime(level * far * .4, Math.max(at, hit - .03), .006); s.gain.setTargetAtTime(0, hit + .12, .09); src.connect(s).connect(g.ground);
      // la musique frémit à un pas isolé ; des pas de course la feraient trembler sans arrêt
      if (hit - this.quaked > .9) g.quake(mix.quake * far * Math.min(1, level), hit); this.quaked = hit;
    }
    // l'avant-plan : le décor s'incline le temps qu'il parle, la musique un peu. Assez doucement pour qu'on ne l'entende pas reculer
    if (mix.rank === 2 && level * (spot?.gain ?? 1) > .1) { const hold = Math.min(3, voice.end - at); this.leadEnd = Math.max(this.leadEnd, at + hold); if (!mix.duck && id !== 'lantern_snuff' && id !== 'capture_ecrase') { g.duck(g.decor, db(-4.5), hold, 3, at - now, .2); g.duck([g.music.duck], db(-2.5), hold, 3, at - now, .2); } }
    if (mix.duck) g.duck([g.music.duck, ...g.decor], db(mix.duck.db), mix.duck.hold, mix.duck.back, at - now);
    // l'exécution de la lanterne : le choc, sec, puis deux secondes sans rien. Les effets se rouvrent un peu avant la cloche lointaine qui rend le monde ; l'air du lieu, lui, revient lentement (Air.gasp)
    if (id === 'lantern_snuff' && bus === 'devant') { g.duck([g.music.duck, g.beds.duck], 0, 1.7, 3, at - now); g.duck([g.world.duck], 0, 1.4, .2, at - now + .56); }
    // la capture : le vide se fait dès l'appel, le choc tombe dedans, et rien ne revient avant la même cloche lointaine
    if (id === 'capture_ecrase') { const vide = at - now; g.duck([g.music.duck, g.beds.duck], 0, vide + 1.7, 3); g.duck([g.world.duck], 0, vide + 1.96, .2); }
  }
  private cut(v: Voice) { glide(v.out.gain, 0, .04, this.g.now); try { v.src.stop(this.g.now + .1); } catch { /* déjà finie */ } this.live.splice(this.live.indexOf(v), 1); }
  get count() { return this.live.length; }
}
