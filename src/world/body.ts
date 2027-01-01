/**
 * LE CORPS D'UN VEILLEUR. Le jeu déplace un point ; ici ce point a deux pieds, un poids et une direction.
 * Le buste et les jambes sont des images séparées : ses pieds restent où ils sont posés pendant que la masse passe au-dessus.
 */
import type { Vec2 } from '../core/types';
import type { Watcher } from '../levels/api';
import { DIRS, GAITS, REST_FEET, STANCE, capOf, onGround, strideOf, torsoYaw, yawOf, type Gait } from '../art/stride';
import { COURSE, FILM, appui, pied, pxu, volDe, type Course } from '../art/course';
import { carry, courir, legOf, march, plant, swing, type Foot, type Leg, type Tread } from './feet';
import { clamp, dist, smooth } from './geom';

const TAU = Math.PI * 2, EIGHTH = TAU / 8;
/** durées : mise en route, arrêt, un pas sur place ; profondeur du gué et vitesse à laquelle il s'y enfonce */
const GO = .5, HALT = .66, STEP = .3, FORD = 20, SINK = 70;
/** Poses peintes d'un bloc, pieds compris : de côté seulement, ou d'un seul point de vue (le sonneur, assis ; celui qui s'agenouille au chevet d'un petit lit). */
const WHOLE = new Set(['sleep', 'wake', 'slam', 'avale', 'agenouille', 'chevet', 'quitte', 'apres', 'court']), seated = (a: string) => /^(sonneur|chevet)_/.test(a), whole = (a: string) => WHOLE.has(a) || seated(a);
/** Peintes vers l'est seulement, avec à part ce qu'il touche (`_reste`) : retournées vers l'ouest. */
const VEILLE = new Set(['chevet', 'quitte', 'apres', 'court']);
/**
 * Ce qui passe d'un geste à l'autre. LANCE : s'il était déjà lancé quand il se met à courir, il ne joue que la fin de son élan (PART) ; sa part, 0..1.
 * Dans le coup, à ces instants-là : CHUTE, les bras au milieu de leur chute, jusqu'à l'image du choc ; ARME, le moment où ils sont levés, quand il frappe au sortir d'une course (`elan`, joué dans le temps qui reste).
 */
const LANCE = .4, CHUTE = 28 / 60, CHOC = 10 / 20, ARME = .4, ELAN = 7 / 20;
/** Poses sur place, sans les jambes, et les caps où elles sont peintes ; leur instant est celui du veilleur (`animTime`), pour que chacun ait sa phase. */
const RANG = [0, 1, 2, 3, 4, 6], POSES: Record<string, readonly number[]> = { dort_debout: RANG, remue: RANG, reveil_debout: RANG, salue: [0, 2, 4, 6], penche_ecoute: [0, 4, 6], effleure: [0, 4], effleure_tete: [0, 4], tend: [6], tord: [6], empoigne: [0, 4],
  // la forge et la main (tools/chars/gardiens_forge.ts)
  forge: [0], forge_guette: [0], forge_guette_s: [0], forge_laisse: [0], forge_laisse_s: [0], main_va: [0], main_cherche: [0], main_bas: [0], main_trop: [0], main_tete: [0], main_tete_c: [0], main_leurre: [0], main_juste: [0], main_tient: [0], main_quitte: [0] };
const ASLEEP = new Set(['dort_debout', 'remue', 'reveil_debout']);
/** Ce qu'on quitte en repassant les mêmes images à l'envers : [pose, instant d'où l'on part, durée], s. Il se rendort comme il s'éveille ; il décolle sa cloche du mur comme il l'y a posée. */
const NOD = ['reveil_debout', 1.5, 2.2] as const, PEEL = ['penche_ecoute', 1.5, .9] as const;
/** Redressé, il écoutait, une main levée : elle redescend de la même façon. Il décolle, il baisse la main. */
const BAISSE = { de: .8, en: .35 };
/**
 * Une pose déjà prise ne pivote pas d'un coup. Endormi, il se tourne la tête basse (`somme_cw`), à SOMME rad/s ; sinon il finit son geste, et ne se tourne qu'à l'instant où il est DEBOUT, s.
 * Le salut de qui dort commence par `plonge` : la tête est déjà basse. INCLINE : quand il est en bas, quand il s'en relève, d'où part un dormeur, s ; VITE : ce qu'il joue d'un salut commencé sans lui, s par seconde.
 * SURSAUT : les images serrées de la cloche qui se redresse, dans l'éveil, s. OREILLE : celles de sa main qui se tend, puis de sa cloche qui change de côté, dans `listen` (boucle de 3 s) : [début, fin, place dans le clip], s.
 */
const SOMME = 1.7, DEBOUT: Record<string, number> = { reveil_debout: 1.35, salue: 4.35 }, INCLINE = { bas: 1.9, haut: 3.4, dort: 3.85 }, VITE = 3.6, SURSAUT = [7 / 30, .4] as const, OREILLE = [[1 / 18, 1 / 3, 0], [28 / 18, 11 / 6, 5 / 18]] as const, PLONGE = 8 / 15;
/** Une pose demandée en marchant, ou loin de son cap, attend qu'il se soit arrêté et tourné (ARRET, VOLTE, s), puis va un peu plus vite que son instant jusqu'à le rejoindre (RATTRAPE). */
const ARRET = .3, VOLTE = .4, RATTRAPE = .45;
/** Quand il cherche sur place : de combien la pose balaie de part et d'autre de son cap, rad ; le temps qu'il met à finir un tour (tools/chars, `cesse_cw_e`), s. */
const BALAI = .22, CESSE = 7 / 15;
/** Il marche en tirant un battant : les jambes de la marche, le bras derrière lui (`ouvre`). */
const allure = (a: string): Gait | Course | undefined => a === 'charge' ? COURSE : GAITS[(a === 'ouvre' ? 'walk' : a) as keyof typeof GAITS] as Gait | undefined;
const treadOf = (g: Gait | Course, cap: number): Tread => { const stride = strideOf(g, cap); if ('devant' in g) return { stride, stance: appui(g, cap), reach: g.devant * pxu(cap), recul: g.derriere * pxu(cap), wide: g.large, drawn: FILM.porte }; return { stride, stance: STANCE, reach: stride * STANCE / 2, wide: 5.4, drawn: STANCE }; };
/**
 * Sa course (src/art/course.ts). Il s'arrête net, son corps non : lancé à `v` px/s il file encore, s'amortit en `amorti` s, puis revient sur ses pieds entre `reste` et `rendu`.
 * S'il était en l'air, il s'abat d'abord sur le pied qui venait, en `chute` s au plus.
 */
const PART = FILM.elan.n / FILM.elan.fps, FREIN = { amorti: .1, reste: .2, rendu: .62, chute: .13, clip: FILM.frein.n / FILM.frein.fps, tourne: .3 };
/** `stride` : pied qui porte pendant la marche, `step` : pied qu'il ramène sous lui. `pose` : il courait, et l'image d'après il est planté dans un geste peint pieds compris. `court` : celui-là courait */
export type Landing = { at: Vec2; kind: 'stride' | 'step' | 'pose'; court?: boolean };
export interface Look {
  /** clip du corps, et l'instant : avancée dans la boucle, ou secondes */ clip: string; cycle: number | null; time: number;
  legs: (Leg & { clip: string })[];
  /** enfoncement dans l'eau, px */ sink: number; cap: number; /** l'image est à retourner */ flip?: boolean; /** il est dessiné là, et pas à sa place */ at?: Vec2;
}

export class Body {
  cap: number; phase = 0; sink = 0; /** ses mains vont à la lampe qu'on lui tend sans le vouloir : s depuis qu'elles sont parties, ou -1 (snuff.ts) */ vise = -1;
  private dir: number; private want: number; private rate = 3.5; private last: Vec2; private side: 1 | -1; private feet: [Foot, Foot];
  /** pose qu'il est en train de quitter, et le temps qu'il lui reste */ private undo: { clip: string; from: number; long: number; left: number } | null = null; private was = ''; /** instant où sa pose commence vraiment, une fois l'autre défaite */ private zero = 0;
  /** s depuis qu'il s'est mis à courir ; instant du coup où il a quitté sa course, ou -1 */ private lance = 9; private cabre = -1;
  /** il vient de s'arrêter, et son prochain geste n'est pas encore choisi : il garde son image, un pas de temps */ private suspend = false;
  /** il va s'endormir, mais finit d'abord son pas et son demi-tour */ private drowsy = false; /** instant de la pose qu'il prendra une fois arrêté et tourné, ou -1 */ private volte = -1;
  /** il cherchait, plié en deux : il se tourne ainsi, et ne se redresse qu'après */ private plie = false; /** instant montré au dernier pas de temps */ private vu = 0;
  /** de combien l'image qu'on voyait était tournée quand il s'est mis à tourner en cherchant, rad : le tour part de là et la rattrape */ private balai = 0; private vuA = 0; private sens: 'cw' | 'ccw' = 'cw';
  /** il se tourne en dormant */ private somme = false; /** le dernier cap qu'on lui a donné */ private cible = 0; /** où il en est de ce plongeon, 0..1, ou -1 ; instant du salut montré quand ce n'est pas celui du veilleur, ou -1 */ private plonge = -1; private suit = -1;
  /** instant de l'éveil où il en est déjà : on ne lui repasse pas ce qui précède */ private deja = 0; /** il s'ébranle la main encore levée */ private leve = false; private temps = 0;
  // sa course : il court ; d'où chaque pied est parti en l'air ; à quelle vitesse, et vers où ; s'il écoutait quand il s'est élancé ; et comment il s'arrête
  private vole = false; private leves: [number, number] = [0, 0]; private file: Vec2 = { x: 0, y: 0 }; private ecoutait = false;
  private frein: { t: number; /** quand il retombe */ chute: number; /** celui qui se plante devant */ pied: 0 | 1; de: number; vers: number; file: Vec2; /** la part de l'image du freinage déjà faite, s */ fait: number } | null = null; /** ces pieds-là sont encore ceux de la course, pas encore revenus sous lui */ private loins: [boolean, boolean] = [false, false]; /** au moment où il s'arrête : où en était chaque pied en l'air, et sa hauteur, px */ private hauts: [number, number][] = [[0, 0], [0, 0]];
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
    if (m > 14) { this.undo = null; this.drowsy = this.plie = this.somme = false; this.volte = this.plonge = this.suit = -1; this.zero = this.deja = 0; const la = this.asked(); if (la !== null) this.cap = this.want = la; } // replacé d'un coup : il y est déjà, tourné et posé
    else if (this.undo && !neuf) { if ((this.undo.left -= dt) <= 0) { this.undo = null; this.zero = this.plonge < 0 ? Math.max(0, v.animTime) : 0; if (v.anim === 'salue' && this.plonge < 0 && v.animTime > 1.5) this.zero = this.suit = 0; if (v.anim in POSES && !ASLEEP.has(v.anim) && !this.somme && this.loin > .13) this.pivoter(); } }
    else if (this.zero > 0 && !ASLEEP.has(v.anim)) this.zero = Math.max(0, this.zero - dt * RATTRAPE);
    const asked = this.asked();
    // un script l'a tourné, il a été déplacé d'un coup, ou sa pose peint déjà ses pieds : tout repart de là
    if (asked === null && (v.facing !== this.side || whole(v.anim))) { this.cap = this.want = v.facing === 1 ? 0 : Math.PI; this.dir = v.facing === 1 ? 0 : 4; }
    if (asked !== null) this.tenir(asked, neuf || m > 14); this.saluer(dt);
    if (m > 14 || whole(v.anim) || (asked === null && v.facing !== this.side)) { if (this.vole && m <= 14) { const i = this.feet[0].k < 1 ? 0 : this.feet[1].k < 1 ? 1 : -1; if (i >= 0) out.push({ at: this.rest(i as 0 | 1).at, kind: 'pose', court: true }); } this.vole = false; this.frein = null; this.loins = [false, false]; this.feet = [this.rest(0), this.rest(1)]; this.striding = false; this.since = 9; }
    else {
      const g = allure(v.anim);
      if (g && m > 1e-4) { this.stride(g, d, m, gaze, out); this.suspend = false; } else if (g && this.striding && !this.suspend) this.suspend = true; else { this.stand(dt, out); this.suspend = false; }
      const left = swing(this.cap, this.want), rate = this.striding ? Math.max(3.4, Math.abs(left) * 4) : this.somme ? SOMME : this.rate * clamp(Math.abs(left) * 2.4, .3, 1); if ((!this.undo || this.striding) && !(this.frein && this.frein.t < this.frein.chute + FREIN.tourne)) this.cap += clamp(left, -rate * dt, rate * dt); // il finit de quitter sa pose avant de se tourner
      if (Math.abs(swing(this.dir * EIGHTH, this.cap)) > EIGHTH * .66) this.dir = this.eighth();
      if (Math.abs(Math.cos(this.cap)) > .35) v.facing = Math.cos(this.cap) > 0 ? 1 : -1;
    }
    // arrêté et tourné : ce qui l'attendait commence sur cette image même
    if (!this.striding && !this.turning) {
      if (this.drowsy && !this.undo && this.since >= HALT) { this.drowsy = false; this.undo = this.back(NOD); }
      if (this.somme && !this.undo) { this.somme = false; const la = this.asked(); if (la !== null && Math.abs(swing(this.cap, la)) < .13) { this.cap = this.want = la; this.dir = this.eighth(); } if (v.anim === 'dort_debout') this.zero = Math.max(0, v.animTime); }
      if (this.volte >= 0 && this.since >= ARRET && v.anim === 'salue' && v.animTime - this.volte > 1.5) { this.suit = this.volte; this.volte = -1; }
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
    if (t.recul !== undefined) { if (!this.vole) this.elancer(t, cap, out); this.phase += m / t.stride; this.file = d; for (const f of courir(this.feet, this.leves, this.phase, v.pos, cap, t)) out.push({ at: f.at, kind: 'stride', court: true }); return; }
    if (this.vole) this.ralentir(out);
    // il part du pied resté le plus en arrière
    if (!this.striding) { const behind = (f: Foot) => (f.at.x - v.pos.x) * d.x + (f.at.y - v.pos.y) * d.y; this.phase = STANCE - (behind(this.feet[0]) <= behind(this.feet[1]) ? 0 : .5); this.striding = true; this.leve = this.shown.startsWith('listen') && !this.undo && this.clock > .35; this.since = this.since > .2 ? 0 : 9; this.short = this.phase + .5; }
    // parti pieds joints, son premier pas est court : la jambe d'appui n'a que la moitié du chemin à faire
    if (this.phase < this.short) t.stride *= .55;
    this.phase += m / t.stride; for (const f of march(this.feet, this.phase, v.pos, cap, t)) out.push({ at: f.at, kind: 'stride' });
  }
  /** Il se met à courir, arrêté ou déjà en marche : un pied porte et le corps passe déjà au-dessus, l'autre part, ou continue son vol. */
  private elancer(t: Tread, cap: number, out: Landing[]) {
    const v = this.v, F = this.feet, sur = (f: Foot) => (f.at.x - v.pos.x) * Math.cos(cap) + (f.at.y - v.pos.y) * Math.sin(cap), i = F[0].k < 1 && F[1].k < 1 ? (F[0].k >= F[1].k ? 0 : 1) : F[0].k < 1 ? 0 : F[1].k < 1 ? 1 : sur(F[0]) <= sur(F[1]) ? 0 : 1, vol = F[i], sol = F[1 - i]!;
    if (sol.k < 1) { plant(sol, sol.at, sol.cap); out.push({ at: sol.at, kind: 'stride', court: true }); } if (vol.k === 1) vol.k = 0; const s = clamp((t.reach - sur(sol)) / t.stride, 0, t.stance - .02), k = clamp((s + .5 - t.stance) / (1 - t.stance), 0, 1);
    this.leves = [0, 0]; this.leves[i] = Math.min(.8, (k - vol.k) / (1 - vol.k)); this.phase = s + (i ? 0 : .5); this.striding = this.vole = true; this.frein = null; this.loins = [false, false]; this.since = this.since > .2 ? 0 : 9;
  }
  /** De la course à la marche sans s'arrêter : le pied le plus avancé finit son vol, l'autre se pose où il est. */
  private ralentir(out: Landing[]) { const F = this.feet, i = F[0].k < 1 && (F[1].k === 1 || F[0].k >= F[1].k) ? 0 : 1, sol = F[1 - i]!; this.vole = false; this.since = 9; if (F[i]!.k === 1) return; if (sol.k < 1) { plant(sol, sol.at, sol.cap); out.push({ at: sol.at, kind: 'stride', court: true }); } this.phase = STANCE + F[i]!.k * (1 - STANCE) - i * .5; this.short = -9; }
  /** Il ne court plus : il retombe s'il volait, et sa masse continue. */
  private freiner(dt: number) {
    const F = this.feet, bas = F[0].k === 1 ? 0 : F[1].k === 1 ? 1 : -1, i = (bas < 0 ? (F[0].k >= F[1].k ? 0 : 1) : 1 - bas) as 0 | 1, t = treadOf(COURSE, Math.atan2(this.file.y, this.file.x)), s = bas < 0 ? 1 : (((this.phase + bas * .5) % 1) + 1) % 1 / t.stance, vers = Math.ceil(this.phase + i * .5 - 1e-6) - i * .5, tot = s < .7; this.vole = false; this.loins = [true, true];
    this.hauts = F.map((f): [number, number] => (f.k < 1 ? [f.k, Math.min(8, pied(t.stance + (1 - t.stance) * f.k, COURSE, f.cap).z)] : [0, 0]));
    this.frein = { t: 0, chute: tot ? 0 : clamp((vers - this.phase) * t.stride / 180, .05, FREIN.chute), pied: (tot ? bas : i) as 0 | 1, de: this.phase, vers, file: { x: this.file.x / dt, y: this.file.y / dt }, fait: tot ? Math.min(1, s / .4) * .24 * FREIN.clip : 0 };
  }
  /** Où le corps est encore emporté, px : il file, s'amortit, et revient au-dessus de ses pieds. */
  private get emporte(): Vec2 { const f = this.frein; if (!f) return { x: 0, y: 0 }; const k = FREIN.amorti * (1 - Math.exp(-f.t / FREIN.amorti)) * (1 - smooth((f.t - FREIN.reste) / (FREIN.rendu - FREIN.reste))); return { x: f.file.x * k, y: f.file.y * k }; }
  /** À l'arrêt : le pied en l'air finit son pas, puis chacun revient sous le corps, l'un après l'autre, s'il en est loin. */
  private stand(dt: number, out: Landing[]) {
    if (this.striding) { this.striding = false; this.since = 0; this.still = -.2; if (this.vole) this.freiner(dt); }
    const b = this.frein; if (b && (b.t += dt) >= b.chute + (this.v.anim === 'alert' ? .1 : FREIN.clip - b.fait)) { this.frein = null; this.since = .1; }
    const turn = swing(this.cap, this.want), soon = this.cap + clamp(turn, -this.rate * STEP, this.rate * STEP), home = [this.rest(0, soon), this.rest(1, soon)] as const; this.still += dt;
    for (const i of [0, 1] as const) { const f = this.feet[i], h = home[i]; if (f.k >= 1) continue; if (b && this.loins[i] && i === b.pied) { this.abattre(f, b, dt, out); continue; } const k = f.k + dt / STEP; if (k < 1) carry(f, h.at, h.cap, k); else { plant(f, h.at, h.cap); this.still = 0; this.loins[i] = false; out.push({ at: f.at, kind: 'step' }); } }
    const loin = this.loins[0] || this.loins[1]; if (this.feet.every(f => f.k === 1) && this.still > (loin ? .02 : this.turning ? .04 : .12)) {
      const off = ([0, 1] as const).map(i => dist(this.feet[i].at, home[i].at) + Math.abs(swing(this.feet[i].cap, home[i].cap)) * 5), tard = ([0, 1] as const).map(i => (this.feet[i].at.x - this.v.pos.x) * Math.cos(this.cap) + (this.feet[i].at.y - this.v.pos.y) * Math.sin(this.cap));
      // au sortir d'une course, celui qui traîne derrière le rejoint d'abord : il ne reste pas là, loin de sa robe
      let i: 0 | 1 = off[0]! >= off[1]! ? 0 : 1; if (loin) { const d = tard[0]! <= tard[1]! ? 0 : 1; if (off[d]! > 6) i = d; } if (off[i]! > 6) { this.feet[i].k = 0; this.hauts[i] = [0, 0]; }
    }
  }
  /** Le pied du freinage : il se plante devant, là où le corps va finir sa course. */
  private abattre(f: Foot, b: NonNullable<Body['frein']>, dt: number, out: Landing[]) {
    const cap = Math.atan2(b.file.y, b.file.x), i = b.pied, o = onGround(yawOf(cap), i ? 6 : -6, 0), d = Math.min(16, COURSE.devant + 2) * pxu(cap), to = { x: this.v.pos.x + o.x + Math.cos(cap) * d, y: this.v.pos.y + o.y + Math.sin(cap) * d }, left = b.chute - b.t; if (left > 1e-6) carry(f, to, cap, Math.min(.999, f.k + (1 - f.k) * Math.min(1, dt / (left + dt)))); else { plant(f, to, cap); this.still = 0; out.push({ at: f.at, kind: 'stride', court: true }); }
  }

  /** De combien son cap est loin de celui qu'on lui demande, rad. */
  private get loin() { return Math.abs(swing(this.cap, this.asked() ?? this.cap)); }
  /** Redressé, il se tourne comme un autre, puis reprend sa pose à l'instant où il l'a laissée. */
  private pivoter() { this.volte = Math.max(0, this.v.animTime - this.zero); this.rate = Math.max(1.5, this.loin / VOLTE); }
  /** Une pose se prend dans son cap tout de suite : ce sont les pieds qui suivent, l'un après l'autre. Une fois prise, voir SOMME. */
  private tenir(asked: number, neuf: boolean) {
    const v = this.v, la = v.cap ?? asked, suit = this.somme && la !== this.cible; this.cible = la; this.want = suit ? la : asked; if (!this.posed) return;
    if (neuf || Math.abs(swing(this.cap, asked)) < .13 || !POSES[v.anim]!.includes(this.dir)) { this.cap = asked; this.dir = this.eighth(); } else if (v.anim === 'dort_debout') this.somme = true;
    else if (Math.max(this.deja, v.animTime - this.zero) >= (DEBOUT[v.anim] ?? 99)) this.pivoter(); else this.want = this.cap;
  }
  /** Le salut suit l'heure ; lui, il part d'où il est, et la rejoint. En bas, deux instants se valent (INCLINE). */
  private saluer(dt: number) {
    const v = this.v, t = v.animTime, monte = t > this.temps; this.temps = t; if (v.anim !== 'salue') { this.plonge = this.suit = -1; return; } const I = INCLINE;
    if (this.plonge >= 0 && !this.somme && !this.undo) { const but = t < I.haut || (monte && this.plonge > 0) ? 1 : clamp((I.dort - t) / (I.dort - I.haut), 0, 1); this.plonge += clamp(but - this.plonge, 0, VITE * dt); if (this.plonge >= 1) { this.plonge = -1; this.suit = I.bas; } }
    if (this.suit < 0 || this.volte >= 0 || this.undo) return;
    if (this.suit < I.bas) this.suit = Math.min(this.suit + VITE * dt, t < I.bas ? Math.max(t, this.suit) : I.bas); else if (t > I.haut) this.suit = Math.min(t, Math.max(this.suit, I.haut) + VITE * dt);
    if (this.suit === t || (this.suit >= I.bas && t >= I.bas && t <= I.haut)) this.suit = -1;
  }
  /** Il change de pose : il défait d'abord la précédente, ou se prépare à dormir. */
  private change() {
    const a = this.v.anim, was = this.was; this.was = a; this.zero = 0; if (a === 'charge') { this.ecoutait = this.shown.startsWith('listen') && this.clock > .3; this.lance = was === 'alert' || this.ecoutait ? 0 : PART * LANCE; } this.cabre = a === 'slam' && was === 'charge' ? Math.min(this.v.animTime, ARME - .05) : -1;
    this.plie = was === 'search' && (a === 'idle' || a === 'listen') && !this.striding;
    // où il en était de son éveil : 0 la tête basse, 1,5 debout
    const d = DIRS[this.dir]!, u = this.undo, r = this.drowsy ? 1.5 : u?.clip.startsWith('reveil') ? u.from * Math.max(0, u.left) / u.long : was === 'reveil_debout' ? Math.min(1.5, this.vu) : was === 'remue' && this.vu > .4 && this.vu < 1.3 ? .334 : 0, dormait = ASLEEP.has(was) && r < .8;
    this.somme = false; this.plonge = this.suit = -1; this.deja = a === 'reveil_debout' ? r : 0;
    this.drowsy = a === 'dort_debout' && was !== '' && !ASLEEP.has(was);
    this.undo = was === 'penche_ecoute' && !(a in GAITS) ? this.back(PEEL) : null;
    if (this.shown.startsWith('listen') && this.clock > .3 && !(a in GAITS) && !WHOLE.has(a) && a !== 'alert' && a !== 'search') this.undo = { clip: this.shown, from: Math.min(this.clock, BAISSE.de), long: BAISSE.en, left: BAISSE.en };
    if (was === 'reveil_debout' && a === 'dort_debout' && r > .1) this.undo = { clip: `${was}_${d}`, from: r, long: r * NOD[2] / NOD[1], left: r * NOD[2] / NOD[1] };
    if (a === 'salue' && dormait) { this.plonge = 0; this.somme = this.loin > .13; if (r > .05 && was !== 'remue') this.undo = { clip: `reveil_debout_${d}`, from: r, long: r / 2, left: r / 2 }; return void (this.volte = -1); }
    if (a === 'penche_ecoute' && was !== '' && this.v.animTime > 1.5) this.zero = this.v.animTime; // il se penche, il ne se trouve pas penché
    const tour = this.loin, couche = dormait && (was === 'dort_debout' || was === 'remue'); this.volte = -1;
    if (a in POSES && was !== '' && !this.drowsy && !this.undo && this.v.animTime < .5 && (this.striding || tour > (couche ? .13 : EIGHTH * 1.2))) { this.volte = this.v.animTime; this.rate = Math.max(1.5, tour / VOLTE); this.somme = couche; }
    // l'heure l'a surpris debout : il ne se trouve pas incliné, il s'incline
    if (a === 'salue' && was !== '' && this.v.animTime >= .5 && this.v.animTime < INCLINE.dort + .1) { this.suit = 0; if (this.striding || tour > EIGHTH * 1.2) this.pivoter(); }
  }
  private back([pose, from, long]: typeof NOD | typeof PEEL) { return { clip: `${pose}_${DIRS[this.dir]!}`, from, long, left: long }; }
  private get posed() { return this.v.anim in POSES && !this.drowsy && !this.undo && !this.somme && this.volte < 0; }
  /** Clip du corps à montrer. */
  private pick(): string {
    const v = this.v, d = DIRS[this.dir]!, a = v.anim;
    if (seated(a)) return a; if (this.undo && !this.striding) return this.undo.clip; if (this.somme && !this.striding) return swing(this.cap, this.want) > 0 ? 'somme_cw' : 'somme_ccw'; if (this.posed) return `${this.plonge >= 0 ? 'plonge' : a}_${d}`;
    if (a === 'ouvre') return `ouvre_${Math.cos(this.cap) < 0 ? 'w' : 'e'}`;
    if (WHOLE.has(a) || a === 'bow') return `${a}_${v.facing === 1 ? 'e' : 'w'}`;
    if (this.frein && !this.striding) return `${this.frein.t < this.frein.chute ? 'charge' : 'frein'}_${d}`; if (this.striding && a === 'charge') return `${this.lance < PART ? (this.ecoutait ? 'elance' : 'fond') : 'charge'}_${d}`;
    if (this.striding) return `${a === 'walk' && this.since < GO ? (this.leve ? 'part' : 'go') : a === 'wade' ? 'walk' : a}_${d}`;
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
    const v = this.v, clip = this.shown || this.pick(), bloc = whole(v.anim !== this.was && this.was ? this.was : v.anim), e = this.emporte, corps = { sink: this.sink, cap: this.cap, ...(this.frein ? { at: { x: v.pos.x + e.x, y: v.pos.y + e.y } } : {}) }, vers = this.vise >= 0 && v.anim === 'charge';
    if (VEILLE.has(v.anim)) return { ...corps, clip: `${v.anim}_lui`, cycle: null, time: Math.max(0, v.animTime) + 1e-4, legs: [], flip: v.facing === -1 };
    if (vers) return { ...corps, clip: `vers_${v.facing === 1 ? 'e' : 'w'}`, cycle: null, time: this.vise + 1e-4, legs: [this.leg(0), this.leg(1)] };
    if (v.anim === 'slam') { // le coup, et ce qui le complète : au sortir d'une course il se cabre, et ses bras ne sautent pas du ciel au sol
      const t = Math.max(0, v.animTime) + 1e-4, cote = v.facing === 1 ? 'e' : 'w', o = { ...corps, cycle: null, legs: [] };
      if (this.cabre >= 0 && t < ARME) return { ...o, clip: `${this.vise >= 0 ? 'arrache' : 'elan'}_${cote}`, time: Math.max(0, t - this.cabre) / (ARME - this.cabre) * ELAN };
      return t >= CHUTE && t < CHOC ? { ...o, clip: `chute_${cote}`, time: t - CHUTE } : { ...o, clip: `slam_${cote}`, time: t };
    }
    if (clip.startsWith('reveil')) { const t = this.instant(clip); if (t >= SURSAUT[0] && t < SURSAUT[1]) return { ...corps, clip: clip.replace('reveil_debout', 'sursaut'), cycle: null, time: t - SURSAUT[0] + 1e-4, legs: [this.leg(0), this.leg(1)] }; }
    if (clip.startsWith('listen')) { const t = this.instant(clip) % 3, o = OREILLE.find(q => t >= q[0] && t < q[1]); if (o) return { ...corps, clip: clip.replace('listen', 'oreille'), cycle: null, time: o[2] + t - o[0] + 1e-4, legs: [this.leg(0), this.leg(1)] }; }
    const tour = /^(spin|cherche|somme)_c/.test(clip) ? (clip.endsWith('_cw') ? 1 : -1) : 0, cycle = (this.striding || v.anim === 'ouvre') && !/^(go|part|fond|elance)/.test(clip) ? this.phase : tour ? tour * (this.cap + (clip.startsWith('cherche') ? this.balai : 0)) / TAU : this.frein && clip.startsWith('charge') ? this.frein.de + (this.frein.vers - this.frein.de) * this.frein.t / this.frein.chute : null;
    return { ...corps, clip, cycle, time: this.instant(clip), legs: bloc ? [] : [this.leg(0), this.leg(1)] };
  }
  /** Où en est l'image montrée, s. Sa mise en route et son plongeon continuent s'il tourne en même temps : ils ne recommencent pas à chaque cap. */
  private instant(clip: string): number {
    const v = this.v, u = this.undo; if (/^(go|part|halt)/.test(clip)) return this.since; if (/^(fond|elance)/.test(clip)) return this.lance; if (clip.startsWith('frein')) return this.frein ? Math.max(0, this.frein.t - this.frein.chute) + this.frein.fait : 9; if (u?.clip === clip) return u.from * Math.max(0, u.left) / u.long;
    if (v.anim !== this.was) return this.vu; // le niveau vient de changer sa pose, et le corps ne l'a pas encore prise : l'image reste celle qu'on voyait
    if (clip.startsWith('plonge')) return this.plonge * (PLONGE - .001); if (this.suit >= 0 && clip.startsWith('salue')) return this.suit;
    return whole(v.anim) || this.posed ? Math.max(this.deja, v.animTime - this.zero) : this.clock;
  }
  private leg(i: 0 | 1): Look['legs'][number] {
    const f = this.feet[i]; if (this.vole || this.loins[i]) return this.jambe(i);
    const l = legOf(f, i, this.v.pos, treadOf(allure(this.v.anim) ?? GAITS.walk, f.cap), !this.striding); return { ...l, clip: `leg_walk_${l.heading}` };
  }
  /** Une jambe de course. En plein vol, l'image suit l'instant ; quand il s'élance, elle suit la place du pied sous le corps, et la semelle se lève sans saut ; quand il s'arrête, la jambe se tend vers le sol. */
  private jambe(i: 0 | 1): Look['legs'][number] {
    const c = COURSE, f = this.feet[i], e = this.emporte, pos = { x: this.v.pos.x + e.x, y: this.v.pos.y + e.y }, t = treadOf(c, f.cap), l = legOf(f, i, pos, t), clip = `leg_charge_${l.heading}`; if (f.k === 1 || (this.vole && this.leves[i] < .05)) return { ...l, clip };
    if (!this.vole) { const [k0, h] = this.hauts[i]!, q = clamp((f.k - k0) / (1 - k0), 0, 1), a = ((f.at.x - pos.x) * Math.cos(f.cap) + (f.at.y - pos.y) * Math.sin(f.cap)) / t.reach; return { ...l, clip, cycle: clamp((1 - a) / (1 + t.recul! / t.reach), 0, 1) * (t.drawn - .02), z: Math.round(h * (1 - q) + 4 * Math.sin(Math.PI * q)) }; }
    const k = volDe((f.at.x - pos.x) * Math.cos(f.cap) + (f.at.y - pos.y) * Math.sin(f.cap), c, f.cap), peint = pied(t.stance + (1 - t.stance) * k, c, f.cap).z; return { ...l, clip, cycle: clamp(t.drawn + (1 - t.drawn) * k, t.drawn + .025, .94), z: Math.round(peint * (smooth(f.k / .4) - 1)) };
  }
}
