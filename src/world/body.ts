/**
 * LE CORPS D'UN VEILLEUR. Le jeu déplace un point ; ici ce point a deux pieds, un poids et une direction.
 * Le buste et les jambes sont des images séparées : ses pieds restent où ils sont posés pendant que la masse passe au-dessus.
 */
import type { Vec2 } from '../core/types';
import type { Watcher } from '../levels/api';
import { DIRS, GAITS, REST_FEET, STANCE, capOf, onGround, strideOf, torsoYaw, type Gait } from '../art/stride';
import { carry, legOf, march, plant, swing, type Foot, type Leg, type Tread } from './feet';
import { clamp, dist } from './geom';

const TAU = Math.PI * 2, EIGHTH = TAU / 8;
/** durées : mise en route, arrêt, un pas sur place ; profondeur du gué et vitesse à laquelle il s'y enfonce */
const GO = .5, HALT = .66, STEP = .3, FORD = 20, SINK = 70;
/** Poses peintes d'un bloc, pieds compris : de côté seulement, ou d'un seul point de vue (le sonneur, assis). */
const WHOLE = new Set(['sleep', 'wake', 'slam']), seated = (a: string) => a.startsWith('sonneur_'), whole = (a: string) => WHOLE.has(a) || seated(a);
/**
 * Ce qui passe d'un geste à l'autre. FOND : le plongeon entre l'alerte et la course (il n'en joue que la fin s'il était déjà lancé), s.
 * Dans le coup, à ces instants-là : CHUTE, les bras au milieu de leur chute, jusqu'à l'image du choc ; ARME, le moment où ils sont levés, quand il frappe au sortir d'une course (`elan`, joué dans le temps qui reste).
 */
const FOND = 4 / 18, LANCE = .4, CHUTE = 28 / 60, CHOC = 10 / 20, ARME = .4, ELAN = 7 / 20;
/** Poses sur place, sans les jambes, et les caps où elles sont peintes ; leur instant est celui du veilleur (`animTime`), pour que chacun ait sa phase. */
const RANG = [0, 1, 2, 3, 4, 6], POSES: Record<string, readonly number[]> = { dort_debout: RANG, remue: RANG, reveil_debout: RANG, salue: [0, 2, 4, 6], penche_ecoute: [0, 4, 6], tend: [6], tord: [6] };
const ASLEEP = new Set(['dort_debout', 'remue', 'reveil_debout']);
/** Ce qu'on quitte en repassant les mêmes images à l'envers : [pose, instant d'où l'on part, durée], s. Il se rendort comme il s'éveille ; il décolle sa cloche du mur comme il l'y a posée. */
const NOD = ['reveil_debout', 1.5, 2.2] as const, PEEL = ['penche_ecoute', 1.5, .9] as const;
/** Une pose demandée en marchant, ou loin de son cap, attend qu'il se soit arrêté et tourné (ARRET, VOLTE, s), puis va un peu plus vite que son instant jusqu'à le rejoindre (RATTRAPE). */
const ARRET = .3, VOLTE = .4, RATTRAPE = .45;
/** Quand il cherche sur place : de combien la pose balaie de part et d'autre de son cap, rad ; le temps qu'il met à finir un tour (tools/chars, `cesse_cw_e`), s. */
const BALAI = .22, CESSE = 7 / 15;
const treadOf = (g: Gait, cap: number): Tread => { const stride = strideOf(g, cap); return { stride, stance: STANCE, reach: stride * STANCE / 2, wide: 5.4, drawn: STANCE }; };
/** `stride` : pied qui porte pendant la marche, `step` : pied qu'il ramène sous lui */
export type Landing = { at: Vec2; kind: 'stride' | 'step' };
export interface Look {
  /** clip du corps, et l'instant : avancée dans la boucle, ou secondes */ clip: string; cycle: number | null; time: number;
  legs: (Leg & { clip: string })[];
  /** enfoncement dans l'eau, px */ sink: number; cap: number;
}

export class Body {
  cap: number; phase = 0; sink = 0;
  private dir: number; private want: number; private rate = 3.5; private last: Vec2; private side: 1 | -1; private feet: [Foot, Foot];
  /** pose qu'il est en train de quitter, et le temps qu'il lui reste */ private undo: { clip: string; from: number; long: number; left: number } | null = null; private was = ''; /** instant où sa pose commence vraiment, une fois l'autre défaite */ private zero = 0;
  /** s depuis qu'il s'est mis à courir ; instant du coup où il a quitté sa course, ou -1 */ private lance = 9; private cabre = -1;
  /** il vient de s'arrêter, et son prochain geste n'est pas encore choisi : il garde son image, un pas de temps */ private suspend = false;
  /** il va s'endormir, mais finit d'abord son pas et son demi-tour */ private drowsy = false; /** instant de la pose qu'il prendra une fois arrêté et tourné, ou -1 */ private volte = -1;
  /** il cherchait, plié en deux : il se tourne ainsi, et ne se redresse qu'après */ private plie = false; /** instant montré au dernier pas de temps */ private vu = 0;
  /** de combien l'image qu'on voyait était tournée quand il s'est mis à tourner en cherchant, rad : le tour part de là et la rattrape */ private balai = 0; private vuA = 0; private sens: 'cw' | 'ccw' = 'cw';
  private striding = false; private short = 0; private since = 9; private shown = ''; private clock = 0; private still = 0;
  constructor(private v: Watcher) { this.cap = this.want = v.facing === 1 ? 0 : Math.PI; this.cap = this.want = this.asked() ?? this.cap; this.dir = this.eighth(); this.last = { ...v.pos }; this.side = v.facing; this.feet = [this.rest(0), this.rest(1)]; }

  private eighth() { return ((Math.round(this.cap / EIGHTH) % 8) + 8) % 8; }
  /** Le cap qu'un script ou son sommeil lui donne. Une pose n'est peinte que dans certains caps : il prend le plus proche. */
  private asked(): number | null {
    const v = this.v, held = v.cap !== undefined && (v.state === 'script' || v.state === 'dort') ? v.cap : null, dirs = POSES[v.anim]; if (!dirs) return held;
    const to = held ?? this.want, near = (d: number) => Math.abs(swing(to, d * EIGHTH)); return dirs.reduce((a, b) => (near(b) < near(a) ? b : a)) * EIGHTH;
  }
  /** Se tourne vers ce cap en `seconds`. */
  face(cap: number, seconds: number) { this.want = cap; this.rate = Math.max(1.5, Math.abs(swing(this.cap, cap)) / seconds); }
  get turning() { return Math.abs(swing(this.cap, this.want)) > .12; }

  /** Suit ce que le veilleur vient de faire. Rend les pieds qui viennent de toucher le sol. `gaze` : ce qu'il regarde en marchant, si ce n'est pas devant lui. */
  update(dt: number, wet: boolean, gaze: number | null): Landing[] {
    const v = this.v, d = { x: v.pos.x - this.last.x, y: v.pos.y - this.last.y }, m = Math.hypot(d.x, d.y), out: Landing[] = []; this.last = { ...v.pos };
    this.sink = wet ? Math.min(FORD, this.sink + SINK * dt) : Math.max(0, this.sink - SINK * dt); this.since += dt; this.lance += dt;
    const neuf = v.anim !== this.was; if (neuf) this.change();
    if (m > 14) { this.undo = null; this.drowsy = this.plie = false; this.volte = -1; this.zero = 0; const la = this.asked(); if (la !== null) this.cap = this.want = la; } // replacé d'un coup : il y est déjà, tourné et posé
    else if (this.undo && !neuf) { if ((this.undo.left -= dt) <= 0) { this.undo = null; this.zero = Math.max(0, v.animTime); } }
    else if (this.zero > 0 && !ASLEEP.has(v.anim)) this.zero = Math.max(0, this.zero - dt * RATTRAPE);
    const asked = this.asked();
    // un script l'a tourné, il a été déplacé d'un coup, ou sa pose peint déjà ses pieds : tout repart de là
    if (asked === null && (v.facing !== this.side || whole(v.anim))) { this.cap = this.want = v.facing === 1 ? 0 : Math.PI; this.dir = v.facing === 1 ? 0 : 4; }
    // une pose se prend dans son cap tout de suite : ce sont les pieds qui suivent, l'un après l'autre
    if (asked !== null) { this.want = asked; if (this.posed) { this.cap = asked; this.dir = this.eighth(); } }
    if (m > 14 || whole(v.anim) || (asked === null && v.facing !== this.side)) { this.feet = [this.rest(0), this.rest(1)]; this.striding = false; this.since = 9; }
    else {
      const g = GAITS[v.anim as keyof typeof GAITS] as Gait | undefined;
      if (g && m > 1e-4) { this.stride(g, d, m, gaze, out); this.suspend = false; } else if (g && this.striding && !this.suspend) this.suspend = true; else { this.stand(dt, out); this.suspend = false; }
      const left = swing(this.cap, this.want), rate = this.striding ? Math.max(3.4, Math.abs(left) * 4) : this.rate * clamp(Math.abs(left) * 2.4, .3, 1); if (!this.undo || this.striding) this.cap += clamp(left, -rate * dt, rate * dt); // il finit de quitter sa pose avant de se tourner
      if (Math.abs(swing(this.dir * EIGHTH, this.cap)) > EIGHTH * .66) this.dir = this.eighth();
      if (Math.abs(Math.cos(this.cap)) > .35) v.facing = Math.cos(this.cap) > 0 ? 1 : -1;
    }
    // arrêté et tourné : ce qui l'attendait commence sur cette image même
    if (!this.striding && !this.turning) {
      if (this.drowsy && !this.undo && this.since >= HALT) { this.drowsy = false; this.undo = this.back(NOD); }
      if (this.volte >= 0 && this.since >= ARRET) { this.zero = Math.max(0, v.animTime - this.volte); this.volte = -1; }
      if (this.plie) { this.plie = false; this.since = .1; }
    }
    this.side = v.facing; const clip = this.pick();
    // l'image en avance sur lui l'attend, au lieu de revenir en arrière ; en retard, elle le rattrape
    const fait = swing(this.vuA, this.cap), rend = this.balai * (1 - Math.exp(-7 * dt)); this.vuA = this.cap; this.balai -= this.balai * swing(this.cap, this.want) > 0 ? clamp(rend, -Math.abs(fait), Math.abs(fait)) : rend;
    if (clip !== this.shown) { if (clip.startsWith('cherche')) this.balai = /^(spin|cherche)/.test(this.shown) ? 0 : clamp(swing(this.cap, this.dir * EIGHTH) + (this.shown.startsWith('search') ? (clip.endsWith('_cw') ? -.08 : .08) - BALAI * Math.sin(TAU * (this.clock * 7 / 20 - .04)) : 0), -.6, .6); this.shown = clip; this.clock = 0; } else this.clock += dt;
    this.vu = this.instant(clip);
    return out;
  }

  /** Place d'un pied quand il se tient là, une fois tourné vers `cap`. */
  private rest(i: 0 | 1, cap = this.cap): Foot { const yaw = torsoYaw(cap), o = onGround(yaw, ...REST_FEET[i]!); return { at: { x: Math.round(this.v.pos.x + o.x), y: Math.round(this.v.pos.y + o.y) }, cap: capOf(yaw), k: 1 }; }
  private stride(g: Gait, d: Vec2, m: number, gaze: number | null, out: Landing[]) {
    const v = this.v, cap = Math.atan2(d.y, d.x), t = treadOf(g, cap); this.want = gaze ?? cap;
    // il part du pied resté le plus en arrière
    if (!this.striding) { const behind = (f: Foot) => (f.at.x - v.pos.x) * d.x + (f.at.y - v.pos.y) * d.y; this.phase = STANCE - (behind(this.feet[0]) <= behind(this.feet[1]) ? 0 : .5); this.striding = true; this.since = this.since > .2 ? 0 : 9; this.short = this.phase + .5; }
    // parti pieds joints, son premier pas est court : la jambe d'appui n'a que la moitié du chemin à faire
    if (this.phase < this.short) t.stride *= .55;
    this.phase += m / t.stride; for (const f of march(this.feet, this.phase, v.pos, cap, t)) out.push({ at: f.at, kind: 'stride' });
  }
  /** À l'arrêt : le pied en l'air finit son pas, puis chacun revient sous le corps, l'un après l'autre, s'il en est loin. */
  private stand(dt: number, out: Landing[]) {
    if (this.striding) { this.striding = false; this.since = 0; this.still = -.2; }
    const turn = swing(this.cap, this.want), soon = this.cap + clamp(turn, -this.rate * STEP, this.rate * STEP), home = [this.rest(0, soon), this.rest(1, soon)] as const; this.still += dt;
    for (const i of [0, 1] as const) { const f = this.feet[i], h = home[i]; if (f.k >= 1) continue; const k = f.k + dt / STEP; if (k < 1) carry(f, h.at, h.cap, k); else { plant(f, h.at, h.cap); this.still = 0; out.push({ at: f.at, kind: 'step' }); } }
    if (this.feet.every(f => f.k === 1) && this.still > (this.turning ? .04 : .12)) {
      const off = ([0, 1] as const).map(i => dist(this.feet[i].at, home[i].at) + Math.abs(swing(this.feet[i].cap, home[i].cap)) * 5), i = off[0]! >= off[1]! ? 0 : 1; if (off[i]! > 6) this.feet[i].k = 0;
    }
  }

  /** Il change de pose : il défait d'abord la précédente, ou se prépare à dormir. */
  private change() {
    const a = this.v.anim, was = this.was; this.was = a; this.zero = 0; if (a === 'charge') this.lance = was === 'alert' ? 0 : FOND * LANCE; this.cabre = a === 'slam' && was === 'charge' ? Math.min(this.v.animTime, ARME - .05) : -1;
    this.plie = was === 'search' && (a === 'idle' || a === 'listen') && !this.striding;
    this.drowsy = a === 'dort_debout' && was !== '' && !ASLEEP.has(was);
    this.undo = was === 'penche_ecoute' && !(a in GAITS) ? this.back(PEEL) : null;
    if (a === 'penche_ecoute' && was !== '' && this.v.animTime > 1.5) this.zero = this.v.animTime; // il se penche, il ne se trouve pas penché
    const tour = Math.abs(swing(this.cap, this.asked() ?? this.cap)); this.volte = -1;
    if (a in POSES && was !== '' && !this.drowsy && !this.undo && this.v.animTime < .5 && (this.striding || tour > EIGHTH * 1.2)) { this.volte = this.v.animTime; this.rate = Math.max(1.5, tour / VOLTE); }
  }
  private back([pose, from, long]: typeof NOD | typeof PEEL) { return { clip: `${pose}_${DIRS[this.dir]!}`, from, long, left: long }; }
  private get posed() { return this.v.anim in POSES && !this.drowsy && !this.undo && this.volte < 0; }
  /** Clip du corps à montrer. */
  private pick(): string {
    const v = this.v, d = DIRS[this.dir]!, a = v.anim;
    if (seated(a)) return a; if (this.undo && !this.striding) return this.undo.clip; if (this.posed) return `${a}_${d}`;
    if (WHOLE.has(a) || a === 'bow') return `${a}_${v.facing === 1 ? 'e' : 'w'}`;
    if (this.striding) return `${a === 'walk' && this.since < GO ? 'go' : a === 'wade' ? 'walk' : a === 'charge' && this.lance < FOND ? 'fond' : a}_${d}`;
    const left = swing(this.cap, this.want); if ((a === 'search' || this.plie) && Math.abs(left) > .12 && (Math.abs(left) > .5 || this.shown.startsWith('cherche'))) return left > 0 ? 'cherche_cw' : 'cherche_ccw';
    // le tour fini, l'étoffe et les bras reviennent avant qu'il se remette à balayer
    if (a === 'search' && (this.shown.startsWith('cherche') || (this.shown === `cesse_${this.sens}_${d}` && this.clock < CESSE))) { if (this.shown.startsWith('cherche')) this.sens = this.shown.endsWith('_cw') ? 'cw' : 'ccw'; return `cesse_${this.sens}_${d}`; }
    if (a === 'search' || a === 'alert') return `${a}_${d}`;
    if (Math.abs(left) > .5 || (this.turning && this.shown.startsWith('spin'))) return left > 0 ? 'spin_cw' : 'spin_ccw';
    // surpris, il s'arrête net pour écouter ; sinon la masse met un moment à s'immobiliser
    if (this.since < HALT && v.state !== 'ecoute' && !/^(idle|listen)/.test(this.shown)) return `halt_${d}`;
    return `${a === 'listen' ? 'listen' : 'idle'}_${d}`;
  }
  look(): Look {
    const v = this.v, clip = this.shown || this.pick(), bloc = whole(v.anim !== this.was && this.was ? this.was : v.anim), corps = { sink: this.sink, cap: this.cap };
    if (v.anim === 'slam') { // le coup, et ce qui le complète : au sortir d'une course il se cabre, et ses bras ne sautent pas du ciel au sol
      const t = Math.max(0, v.animTime) + 1e-4, cote = v.facing === 1 ? 'e' : 'w', o = { ...corps, cycle: null, legs: [] };
      if (this.cabre >= 0 && t < ARME) return { ...o, clip: `elan_${cote}`, time: Math.max(0, t - this.cabre) / (ARME - this.cabre) * ELAN };
      return t >= CHUTE && t < CHOC ? { ...o, clip: `chute_${cote}`, time: t - CHUTE } : { ...o, clip: `slam_${cote}`, time: t };
    }
    const tour = /^(spin|cherche)_c/.test(clip) ? (clip.endsWith('_cw') ? 1 : -1) : 0, cycle = this.striding && !/^(go|fond)/.test(clip) ? this.phase : tour ? tour * (this.cap + (clip.startsWith('cherche') ? this.balai : 0)) / TAU : null;
    return { ...corps, clip, cycle, time: this.instant(clip), legs: bloc ? [] : [this.leg(0), this.leg(1)] };
  }
  /** Où en est l'image montrée, s. Sa mise en route et son plongeon continuent s'il tourne en même temps : ils ne recommencent pas à chaque cap. */
  private instant(clip: string): number {
    const v = this.v, u = this.undo; if (/^(go|halt)/.test(clip)) return this.since; if (clip.startsWith('fond')) return this.lance; if (u?.clip === clip) return u.from * Math.max(0, u.left) / u.long;
    if (v.anim !== this.was) return this.vu; // le niveau vient de changer sa pose, et le corps ne l'a pas encore prise : l'image reste celle qu'on voyait
    return whole(v.anim) || this.posed ? Math.max(0, v.animTime - this.zero) : this.clock;
  }
  private leg(i: 0 | 1): Look['legs'][number] {
    const rush = this.v.anim === 'charge', f = this.feet[i], l = legOf(f, i, this.v.pos, treadOf(GAITS[this.v.anim as keyof typeof GAITS] ?? GAITS.walk, f.cap), !this.striding); return { ...l, clip: `leg_${rush ? 'charge' : 'walk'}_${l.heading}` };
  }
}
