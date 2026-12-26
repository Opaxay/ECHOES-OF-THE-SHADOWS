/**
 * LE CIRCUIT. musique ───────── rideau ┐                              ┌ réverbe du lieu (deux cases, fondues au changement)
 *             fonds, boucles ── rideau ┤                       effets ┤
 *             effets, réverbes ─ rideau ┼ volumes ─ limiteur ─ sortie  └ réverbe du souvenir
 *             gestes épargnés, menus ───┘   (sous la petite cloche, tout ce qui n'est ni menu ni musique passe en plus par `Relief`)
 * Trois familles traversent le « présent » (filtre, flottement de bande) que l'écho étouffe : la musique, les effets du monde, les fonds.
 * Les rideaux ne servent qu'aux silences voulus (`hush`). Ils sont plusieurs parce qu'ils ne se rouvrent pas ensemble : le son précis qui rend la vie au monde passe tout de suite, le reste suit.
 */
import { impulse, type PlaceId, type SpaceId } from './places';

export const db = (v: number) => 10 ** (v / 20);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** va vers v en `s` secondes environ, sans clic, quoi qu'il se passe avant */
export function glide(p: AudioParam, v: number, s: number, at: number) { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, Math.max(.004, s / 3)); }

/** Ce que la peur laisse d'une famille quand elle est entière : l'aigu s'arrête à `floor` (Hz), il en reste `rest` (1 = tout). Réglé sur le mélange que le créateur a choisi. */
interface Mer { floor: number; rest: number }
const MER = { monde: { floor: 170, rest: .1 }, corps: { floor: 320, rest: .55 }, lui: { floor: 420, rest: 1.15 }, menace: { floor: 300, rest: .4 } } satisfies Record<string, Mer>;
/** La peur entre une famille et l'oreille : comme si l'on s'enfonçait sous l'eau. Sans elle, le filtre est à la moitié de l'échantillonnage, où il ne touche à rien. */
class Eau {
  readonly in: BiquadFilterNode; private fond: GainNode; private haut: number;
  constructor(ctx: BaseAudioContext, to: AudioNode, private mer: Mer) { this.haut = ctx.sampleRate / 2; this.in = ctx.createBiquadFilter(); this.in.type = 'lowpass'; this.in.frequency.value = this.haut; this.in.Q.value = .4; this.fond = ctx.createGain(); this.in.connect(this.fond).connect(to); }
  /** l'aigu part d'abord, le volume ensuite */
  plonge(k: number, s: number, t: number) { const { floor, rest } = this.mer; glide(this.in.frequency, this.haut * (floor / this.haut) ** (Math.min(1, 1.15 * k) ** .7), s, t); glide(this.fond.gain, 1 - (1 - rest) * Math.min(1, 1.25 * k), s, t); }
}
/** Le bronze entre un bruit et l'oreille : l'aigu s'arrête à `floor` (Hz), le niveau change de `gain` (dB). Tête nue, il laisse tout passer. */
class Muffle {
  readonly node: GainNode; private lp: BiquadFilterNode;
  constructor(ctx: BaseAudioContext, to: AudioNode, private floor: number, private gain: number) { this.node = ctx.createGain(); this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4; this.node.connect(this.lp).connect(to); }
  helm(k: number, t: number) { glide(this.lp.frequency, 20000 * (this.floor / 20000) ** k, SWING, t); glide(this.node.gain, db(this.gain * k), SWING, t); }
}
/** le jeu donne l'avancée du geste à chaque image ; ceci n'arrondit que d'une image à l'autre */
const SWING = .05;

/**
 * SOUS LA PETITE CLOCHE. Le dehors perd son aigu et sa salle (`Muffle`, `room`) ; ce qui reste se rapproche, s'écarte d'une oreille à l'autre, et répond contre le bronze.
 * Tête nue, l'étage est transparent et sa réverbération débranchée.
 */
class Relief {
  readonly in: GainNode; private wide: [GainNode, number][] = []; private bronze: ConvolverNode; private wet: GainNode; private worn = false; private unplug: ReturnType<typeof setTimeout> | 0 = 0;
  constructor(ctx: BaseAudioContext, to: AudioNode) {
    this.in = ctx.createGain(); this.in.channelCount = 2; this.in.channelCountMode = 'explicit'; const cut = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2); this.in.connect(cut);
    // chaque oreille retranche un peu de ce que l'autre entend : le milieu ne bouge pas, les côtés s'ouvrent
    for (const from of [0, 1]) for (const ear of [0, 1]) { const g = ctx.createGain(); g.gain.value = from === ear ? 1 : 0; cut.connect(g, from).connect(join, 0, ear); this.wide.push([g, from === ear ? .4 : -.4]); } join.connect(to);
    this.bronze = ctx.createConvolver(); this.bronze.normalize = false; this.bronze.buffer = shell(ctx); this.wet = ctx.createGain(); this.wet.gain.value = 0; this.bronze.connect(this.wet).connect(to);
  }
  helm(k: number, t: number) {
    for (const [g, side] of this.wide) glide(g.gain, (side > 0 ? 1 : 0) + side * k, SWING, t); glide(this.wet.gain, .42 * k, SWING, t);
    if (k > 0 && !this.worn) { this.worn = true; clearTimeout(this.unplug); this.in.connect(this.bronze); } else if (!k && this.worn) { this.worn = false; this.unplug = setTimeout(() => { this.in.disconnect(this.bronze); }, 600); }
  }
}
/** L'intérieur d'une cloche à notre taille : des parois à un doigt de l'oreille, puis un bronze que le cuir étouffe. Accordé à la musique : la, do, mi. */
function shell(ctx: BaseAudioContext): AudioBuffer {
  const r = ctx.sampleRate, n = Math.round(r * .32), b = ctx.createBuffer(2, n, r);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); [[.0008, .5], [.0019, -.36], [.0034, .27], [.0052, -.2], [.0071, .14]].forEach(([t, g], i) => { d[Math.round(t! * (c ? 1.17 + .05 * i : 1) * r)]! += g!; });
    // `g` : ce que chaque note du bronze ajoute au plus fort de sa résonance, quel que soit le temps qu'elle met à mourir
    [[220, .8, .20], [261.6, .45, .17], [329.6, .65, .15], [443, .45, .12], [748, .3, .08]].forEach(([f, g, t60], i) => { const a = 6.9 / t60!; for (let j = 0; j < n; j++) d[j]! += g! * 2 * a / r * Math.exp(-a * j / r) * Math.min(1, (n - j) / 400) * Math.sin(6.2832 * f! * (c ? 1.004 : 1) * j / r + (c && i % 2 ? 1.5 : 0)); });
  }
  return b;
}

/** Un filtre et un léger flottement, posés sur ce qui appartient au présent. */
class Veil {
  readonly in: GainNode; readonly muffles: Muffle[] = []; readonly eaux: Eau[] = []; readonly duck: GainNode; private shiver: GainNode; private lp: BiquadFilterNode; private tape: DelayNode; private depth: GainNode;
  /** `floor`, `gain` : ce que la petite cloche laisse passer de cette famille */
  constructor(private ctx: BaseAudioContext, wow: AudioNode, to: AudioNode, private floor: number, private gain: number, mer: Mer) {
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4;
    this.tape = ctx.createDelay(.1); this.tape.delayTime.value = 0; this.depth = ctx.createGain(); this.depth.gain.value = 0; wow.connect(this.depth).connect(this.tape.delayTime); this.shiver = ctx.createGain(); this.duck = ctx.createGain();
    this.in = this.entree(mer); this.lp.connect(this.tape).connect(this.shiver).connect(this.duck).connect(to);
  }
  /** une entrée de cette famille : chacune se laisse étouffer par la peur à sa façon, ou pas du tout */
  entree(mer: Mer | null): GainNode { let to: AudioNode = this.lp; if (mer) { const e = new Eau(this.ctx, to, mer); this.eaux.push(e); to = e.in; } const m = new Muffle(this.ctx, to, this.floor, this.gain); this.muffles.push(m); return m.node; }
  /** creux bref et frémissant : ce que fait à l'air un poids énorme qui tombe */
  shake(depth: number, at: number) { const p = this.shiver.gain; p.cancelScheduledValues(at); for (let k = 0; k < 6; k++) p.setTargetAtTime(1 - depth * .72 ** k * (k % 2 ? .35 : 1), at + k * .052, .013); p.setTargetAtTime(1, at + .31, .14); }
  set(v: number, floor: number, at: number) { this.lp.frequency.setTargetAtTime(20000 * (floor / 20000) ** v, at, .08); this.tape.delayTime.setTargetAtTime(.014 * v, at, .2); this.depth.gain.setTargetAtTime(.0042 * v, at, .2); }
}

/** Ce qu'un silence voulu ferme. Retrait lent : l'aigu part d'abord, le volume ensuite, comme quand on s'enfonce sous l'eau. */
class Curtain {
  readonly in: BiquadFilterNode; private gain: GainNode;
  constructor(ctx: BaseAudioContext, to: AudioNode) { this.in = ctx.createBiquadFilter(); this.in.type = 'lowpass'; this.in.frequency.value = 20000; this.in.Q.value = .3; this.gain = ctx.createGain(); this.in.connect(this.gain).connect(to); }
  // que des approches exponentielles : un nouvel ordre en plein fondu repart exactement d'où l'on est, et rien ne peut rester coincé
  close(depth: number, fade: number, t: number) {
    const f = this.in.frequency, g = this.gain.gain, floor = depth >= 1 ? 0 : db(-42 * depth); f.cancelScheduledValues(t); g.cancelScheduledValues(t);
    if (fade < .05) { g.setTargetAtTime(floor, t, .005); if (!floor) g.setTargetAtTime(0, t + .04, .001); return; }
    f.setTargetAtTime(20000 * (170 / 20000) ** depth, t, fade * .21); g.setTargetAtTime(floor, t + fade * .34, fade * .2); g.setTargetAtTime(floor, t + fade, .06);
  }
  open(back: number, t: number) { const f = this.in.frequency, g = this.gain.gain; f.cancelScheduledValues(t); g.cancelScheduledValues(t); f.setTargetAtTime(20000, t, Math.max(.004, back * .45)); g.setTargetAtTime(1, t, Math.max(.004, back / 3)); }
}

export class Graph {
  readonly master: GainNode; readonly musicVol: GainNode; readonly sfxVol: GainNode;
  /** entrées des familles */
  readonly music: Veil; readonly world: Veil; readonly beds: Veil;
  /** entrées à part, pour la peur : ce qui vient de lui, ce qu'il faut entendre quoi qu'il arrive, les couches du danger, les boucles */
  readonly lui: GainNode; readonly signal: GainNode; readonly menace: GainNode; private eaux: Eau[];
  readonly musicPast: GainNode; readonly past: GainNode; readonly front: GainNode; readonly menu: GainNode;
  /** ce que le corps du héros transmet par les os, quand la petite cloche ferme le reste : ses pas y sont énormes */
  readonly bone: GainNode; private relief: Relief; private muffles: Muffle[]; private room: GainNode; private helmed = 0;
  /** boucles situées, et leur départ vers la réverbération : elles se taisent avec les fonds */
  readonly loops: GainNode; readonly loopSend: GainNode;
  /** à côté des rideaux. `near` : gestes du héros pendant un silence, secs, tout contre l'oreille ; `kept` : les autres sons épargnés */
  readonly near: AudioNode; readonly kept: GainNode;
  private score: Curtain; private fx: Curtain; private air: Curtain[]; private groundKept: GainNode;
  /** graves des pas géants : ils ne connaissent ni la distance ni les murs */
  readonly ground: GainNode;
  /** départs vers la réverbération */
  readonly roomSend: GainNode; readonly pastSend: GainNode;
  private slots: { conv: ConvolverNode; gain: GainNode; unplug: ReturnType<typeof setTimeout> | 0 }[] = []; private slot = 0; private space: PlaceId | null = null; private memory: ConvolverNode; private linger: GainNode; private echoed = 0; private ducks = new Map<GainNode, { until: number; to: number }>();
  /** le décor : fonds, sources, flammes. Il s'incline devant l'avant-plan */
  get decor(): GainNode[] { return [this.beds.duck, this.loops, this.loopSend]; }
  private impulses = new Map<SpaceId, Promise<AudioBuffer>>();

  constructor(readonly ctx: BaseAudioContext) {
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    // limiteur : le compresseur du navigateur relève tout seul le niveau, on le lui reprend ; puis un arrondi pour les crêtes qui passeraient quand même
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .16;
    const trim = g(db(-2.7)), clip = ctx.createWaveShaper(), c = new Float32Array(2049); for (let i = 0; i < c.length; i++) { const x = i / 1024 - 1, a = Math.abs(x); c[i] = a < .8 ? x : Math.sign(x) * (.8 + .17 * Math.tanh((a - .8) / .17)); } clip.curve = c;
    this.master = g(); this.master.connect(lim).connect(trim).connect(clip).connect(ctx.destination);
    this.musicVol = g(); this.sfxVol = g(); this.musicVol.connect(this.master); this.sfxVol.connect(this.master);
    const near = this.relief = new Relief(ctx, this.sfxVol), score = this.score = new Curtain(ctx, this.musicVol), fx = this.fx = new Curtain(ctx, near.in), hush = new Curtain(ctx, fx.in);
    const lfo = ctx.createOscillator(), lfo2 = ctx.createOscillator(), wow = g(); lfo.frequency.value = .43; lfo2.frequency.value = .171; lfo.connect(wow); lfo2.connect(wow); lfo.start(); lfo2.start();
    this.music = new Veil(ctx, wow, score.in, 720, -1.5, MER.monde); this.world = new Veil(ctx, wow, fx.in, 900, 2, MER.corps); this.beds = new Veil(ctx, wow, hush.in, 520, -4, MER.monde);
    this.lui = this.world.entree(MER.lui); this.signal = this.world.entree(null); this.menace = this.music.entree(MER.menace); const sources = new Eau(ctx, this.signal, MER.monde); this.eaux = [...this.music.eaux, ...this.world.eaux, ...this.beds.eaux, sources];
    this.musicPast = g(); this.musicPast.connect(score.in); const ahead = new Muffle(ctx, fx.in, 1900, 0), aside = new Muffle(ctx, near.in, 1900, 0); this.front = ahead.node; this.menu = g(); this.menu.connect(this.sfxVol);
    // le souvenir : rien de sourd ni de criard, comme à travers une mémoire propre
    this.past = g(); const lo = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 110; hi.type = 'highshelf'; hi.frequency.value = 6500; hi.gain.value = -4; this.past.connect(lo).connect(hi).connect(fx.in);
    this.roomSend = g(); this.pastSend = g(); this.room = g(); this.room.connect(this.world.in); this.muffles = [...this.music.muffles, ...this.world.muffles, ...this.beds.muffles, ahead, aside];
    this.bone = g(0); const heavy = ctx.createBiquadFilter(), soft = ctx.createBiquadFilter(); heavy.type = 'lowshelf'; heavy.frequency.value = 190; heavy.gain.value = 5; soft.type = 'lowpass'; soft.frequency.value = 1500; this.bone.connect(heavy).connect(soft).connect(near.in);
    const placed = new Curtain(ctx, sources.in), wet = new Curtain(ctx, this.roomSend); this.loops = g(); this.loops.connect(placed.in); this.loopSend = g(); this.loopSend.connect(wet.in); this.air = [hush, placed, wet];
    this.kept = g(1.12); this.kept.connect(aside.node); const close = ctx.createBiquadFilter(); close.type = 'highshelf'; close.frequency.value = 3200; close.gain.value = 3; close.connect(g(1.3)).connect(this.kept); this.near = close;
    // le sol : le grave tel quel, plus ses harmoniques (saturation douce) pour que la lourdeur s'entende aussi sur un ordinateur portable
    this.ground = g(); const deep = ctx.createBiquadFilter(), bite = ctx.createWaveShaper(), low = ctx.createBiquadFilter(), top = ctx.createBiquadFilter(), k = new Float32Array(1025); deep.type = 'lowpass'; deep.frequency.value = 150; low.type = 'highpass'; low.frequency.value = 115; top.type = 'lowpass'; top.frequency.value = 520;
    for (let i = 0; i < k.length; i++) { const x = i / 512 - 1; k[i] = Math.tanh(4.5 * x + 1.1 * Math.abs(x)) * .5; } bite.curve = k; bite.oversample = '2x'; const thud = g(.8), growl = g(1); this.ground.connect(deep); deep.connect(thud).connect(this.lui); deep.connect(bite).connect(low).connect(top).connect(growl).connect(this.lui); growl.connect(this.roomSend);
    this.groundKept = g(0); thud.connect(this.groundKept); growl.connect(this.groundKept); this.groundKept.connect(this.kept);
    for (let i = 0; i < 2; i++) { const conv = ctx.createConvolver(), gain = g(0); conv.normalize = false; conv.connect(gain).connect(this.room); this.slots.push({ conv, gain, unplug: 0 }); }
    this.memory = ctx.createConvolver(); this.memory.normalize = false; this.memory.connect(fx.in); this.pastSend.connect(this.memory); this.linger = g(0); this.roomSend.connect(this.linger).connect(this.memory);
    void this.ir('souvenir').then(b => { this.memory.buffer = b; }).catch(() => {});
  }
  get now() { return this.ctx.currentTime; }
  private ir(id: SpaceId) { let p = this.impulses.get(id); if (!p) this.impulses.set(id, p = impulse(id, this.ctx.sampleRate)); return p; }

  async setSpace(id: PlaceId, fade = 1.2) {
    if (id === this.space) return; this.space = id;
    try {
      const b = await this.ir(id); if (this.space !== id) return;
      const old = this.slots[this.slot]!; this.slot ^= 1; const s = this.slots[this.slot]!;
      // la case qui se vide se débranche : une convolution muette coûte autant qu'une autre
      clearTimeout(s.unplug); this.roomSend.connect(s.conv); s.conv.buffer = b; glide(s.gain.gain, 1, fade, this.now); glide(old.gain.gain, 0, fade, this.now);
      if (old.conv.buffer) { clearTimeout(old.unplug); old.unplug = setTimeout(() => { this.roomSend.disconnect(old.conv); }, fade * 2500); }
    } catch { /* sans réverbération, le jeu reste jouable */ }
  }
  /** Ferme tout ce qui n'est pas épargné. `giant` : les pas d'un veilleur restent, leur poids aussi. */
  shut(depth: number, fade: number, giant: boolean) { const t = this.now; for (const c of [this.score, this.fx, ...this.air]) c.close(depth, fade, t); glide(this.groundKept.gain, giant ? 1 : 0, fade, t); }
  /** `clear` : plus rien ne traînait derrière le rideau, les effets repassent aussitôt */
  reopen(back: number, clear: boolean) { const t = this.now; this.score.open(back * 1.4, t); for (const c of this.air) c.open(back, t); this.fx.open(clear ? 0 : Math.min(back, .6), t); glide(this.groundKept.gain, 0, .05, t); }
  setEcho(v: number) {
    if (Math.abs(v - this.echoed) < .004 && v !== 0 && v !== 1 || v === this.echoed) return; this.echoed = v; const t = this.now;
    this.music.set(v, 420, t); this.world.set(v, 640, t); this.beds.set(v, 260, t); this.linger.gain.setTargetAtTime(v * .55, t, .1);
  }
  /** la peur, 0..1. `s` : le temps d'y glisser ; elle ne lâche d'un coup qu'au choc de la capture */
  setPeur(k: number, s = .16) { const t = this.now; for (const e of this.eaux) e.plonge(k, s, t); }
  /** la petite cloche : 0 tête nue, 1 dessous */
  setHelm(k: number) { if (k === this.helmed) return; this.helmed = k; const t = this.now; for (const m of this.muffles) m.helm(k, t); this.relief.helm(k, t); glide(this.room.gain, 1 - .6 * k, SWING, t); glide(this.bone.gain, .8 * k, SWING, t); }
  get helm() { return this.helmed; }
  quake(depth: number, at: number) { this.music.shake(depth, at); this.beds.shake(Math.min(.95, depth * 1.2), at); }
  /** Le reste s'efface devant un son important. Un effacement plus faible n'interrompt pas un plus fort. `soft` : temps mis à s'effacer (s) */
  duck(nodes: GainNode[], to: number, hold: number, back: number, wait = 0, soft = .025) {
    const t = this.now + wait;
    for (const n of nodes) { const d = this.ducks.get(n); if (d && d.until > t && (d.to < to - .01 || (d.to < to + .01 && d.until > t + hold))) continue; this.ducks.set(n, { until: t + hold, to }); n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(to, t, soft); n.gain.setTargetAtTime(1, t + hold, back / 3); }
  }
}
