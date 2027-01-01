/** Le héros : déplacement, escalade, chute, animation et pas. Rien ici ne connaît le rendu. */
import type { Clip, FloorMat, SfxId, SpriteSet, Vec2, Vec3 } from '../core/types';
import type { Player } from '../levels/api';
import type { CharFrame } from '../art/chars';
import { HERO, HERO_FEET, HERO_YAW, capOf, heroReach, onGround } from '../art/stride';
import { carry, legOf, march, plant, swing, type Foot, type Leg } from './feet';
import { BACK, NU, Raccords, type Cote, type Raccord } from './raccords';
import { clamp, damp, dist, lerp, polyDist, pushOut, smooth, toward } from './geom';
import type { GameWorld } from './index';

/** `run` : à peine plus vite que le veilleur qui charge. On gagne du terrain, pas la partie : chaque pas s'entend bien plus loin. */
export const SPEED = { walk: 70, run: 90, veil: 31, raise: 47, climb: 38 };
const RUN_LOUD = 1.7;
/** De quoi esquiver, pas de quoi traverser le jeu en courant. Rien ne l'affiche : sa course retombe, voilà tout. Secondes pour vider, pour remplir en marchant ou immobile ; `low` : il ralentit déjà ; `again` : assez pour repartir. */
export const SOUFFLE = { run: 2.6, walk: 7, still: 4.5, low: .2, again: .4 };
/** Un appui bref lève quand même la lanterne pour de bon : elle reste en haut et en bas le temps, en s, que la flamme y arrive. Deux appuis brefs la lèvent donc deux fois. */
const LIFT = { up: .24, down: .15 };
/** Son talon gauche claque un peu plus sec que l'autre. */
const HEEL = { rate: 1.05, gain: 1.12 };
/** Portée du bruit d'un pas : 100 = pas normal sur la pierre (voir World.noise). */
const LOUD: Record<FloorMat, number> = { stone: 100, water: 165, wood: 125, cloth: 25, dirt: 55, shadow: 0 };
const VEC = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } } as const;
export const facingVec = (f: Player['facing']): Vec2 => VEC[f];
/** La main droite, qui tient la lanterne, par direction (mesurée sur les sprites) : c'est de là que partent toutes les ombres. */
export const HAND = { e: { x: 8, y: 3 }, w: { x: -10, y: 1 }, s: { x: -10, y: 2 }, n: { x: 10, y: -1 } } as const;
/** Images d'élan gardées avant l'instant utile d'un geste : le reste du clip est sauté, la main répond tout de suite. */
const WINDUP: Record<string, number> = { put: 2, take: 2, pick: 2, place: 2, push_rotate: 1, bell: 1, use: 2, veil: 2, helm_on: 4, helm_off: 2 };
/** Contacts dans les poses jouées par un script : image, son, force. À la capture, seule l'étoffe s'entend avant le choc. */
const CUES: Record<string, [number, SfxId, number][]> = {
  kneel: [[6, 'kneel', 1]], rise: [[1, 'rise', 1]], wake: [[14, 'cape', .6], [27, 'kneel', .5], [41, 'kneel', 1], [63, 'rise', 1]], snuffed: [[2, 'cape', 1]],
};
/** Allonge d'un cycle de marche (deux pas), en px, quand le clip ne la donne pas. */
const STRIDE = 31;
/** Les bottes que le jeu pose à l'arrêt, s : un pied qui s'abat pour freiner, un pied qui revient sous lui, un pied qui pivote. `cale` : au bout d'une course il reste arc-bouté d'autant ; `lance` : marche en deçà de laquelle il n'a rien à arrêter ; `foule` : il courait encore il y a si peu ; `creux` : ce que dure, touche tenue, un passage par l'arrêt. */
const PIED = { abat: .07, revient: .13, pivote: .045, cale: .15, lance: .14, foule: .2, creux: .07 };
/** D'en haut, il s'accroupit au bord et cherche le barreau du pied avant de descendre, s. */
const BORD = .26;
/** Gestes de marche, avec ou sans lanterne, nommés par un script. */
const ALLURE = /^(walk|run|veilwalk|raisewalk)(_|$)/;
/** px/s : au-delà, qui pousse une chose l'accompagne en marchant, les mains dessus */
const ROULE = 14;

/** ce que les rebords de pierre avancent, au plus, devant le mur où tient une échelle, px */
const SAILLIE = 9;
export type Mode = 'walk' | 'climb' | 'fall' | 'plunge';

export class Hero {
  mode: Mode = 'walk'; modeT = 0;
  prev: Vec2 = { x: 0, y: 0 }; prevZ = 0;
  /** sur une échelle il passe devant ce qui dépasse du mur, un rebord ou un montant : de combien de px, sans bouger à l'image */
  devant = 0;
  hand: Vec2 = { ...HAND.s };
  /** au demi-tour, où l'image peint la flamme, depuis ses pieds */
  vire: Vec3 | null = null;
  /** vitesse réelle au sol (après collisions) */
  speed = 0;
  /** il court : Maj tenu, ou un clic du stick gauche, qui vaut jusqu'à ce qu'on lâche le stick */
  running = false; private dash = false;
  /** souffle, 0..1 */ breath = 1; private spent = false;
  /** geste de fond */
  clip = 'idle_s'; phase = 0; frame = -1;
  /** Ce que l'image montre : le geste de fond, ou le raccord qui le couvre un instant. */
  image = { clip: 'idle_s', frame: 0 }; private raccords = new Raccords(); /** s de marche, et depuis qu'il a cessé de courir */ private va = 0; private foule = 9; /** s passées sous l'allure d'un pas : au demi-tour sa vitesse passe par zéro, il ne s'arrête pas pour autant */ private creux = 9; /** quelqu'un le pousse : la main du joueur, ou un pas vers ce qu'il montre */ private pousse = false;
  /** pose voulue, et images de passage qui y mènent */ private pose = ''; private pass = ''; private midway = 0;
  /** en marche, ses bottes restent où elles se posent ; à l'arrêt elles sont peintes avec le corps */
  private feet: [Foot, Foot] | null = null; /** elles portent sans marcher */ private plante = false;
  /** Un script le déplace : ce sont quand même ses jambes qui le portent. Où il était au pas d'avant, le chemin fait depuis sans lui, l'allure (px/s), et s'il va à reculons. */
  private neuf = false; /** un script lui tient la pose */ private pris = false; private fin: Vec2 | null = null; private mene: Vec2 = { x: 0, y: 0 }; private train = 0; private dos = false;
  gesture: { name: string; t: number; dur: number; /** première image jouée */ from: number; /** image où la chose se fait (main au sol, objet saisi) */ hit: number; /** instant de ce contact, et ce qu'il déclenche */ at: number; act: (() => void) | null; /** commencé une lampe à pied dans la main */ lampe: boolean } | null = null;
  /** secondes d'eau restant dans les bottes */
  wet = 0;
  prints: { x: number; y: number; t: number; /** pied gauche */ left: boolean; facing: Player['facing'] }[] = [];
  private fallV = 0; private stunned = 0; private side = 1; private coyote = 0;
  /** l'eau noire l'a pris */
  coule = false;
  /** lanterne levée ou baissée depuis tant de s ; un appui venu trop tôt attend son tour */
  private lift = { t: 9, again: false };

  constructor(private w: GameWorld) {}
  get p() { return this.w.player; }
  get busy() { return this.mode === 'fall' || this.mode === 'plunge' || this.stunned > 0; }
  get canAct() { return !this.p.frozen && !this.w.captif && !this.busy && this.mode === 'walk' && !this.w.hand.holding; }

  teleport(at: Vec2, z = 0) {
    const p = this.p; p.pos = { ...at }; p.vel = { x: 0, y: 0 }; p.z = z; this.prev = { ...at }; this.prevZ = z; this.fin = { ...at }; this.train = 0; this.raccords.clear(); this.feet = null;
    this.mode = 'walk'; this.gesture = null; this.running = this.dash = this.spent = false; this.breath = 1; this.stunned = 0; this.fallV = 0; this.prints = []; this.hand = { ...HAND[p.facing] };
  }
  /** Le monde a glissé de `dy` sous ses pieds sans qu'il le sente. */
  shift(dy: number) { const p = this.p; p.pos = { x: p.pos.x, y: p.pos.y + dy }; for (const v of [this.prev, this.fin ?? this.prev, ...this.prints, ...(this.feet ?? []).map(f => f.at)]) v.y += dy; }
  /**
   * Geste bref par-dessus la marche : ne bloque jamais les jambes. Durée du clip s'il existe, sinon `dur`.
   * `act` part à l'image du contact, pas à l'appui sur la touche : le son et l'effet tombent avec la main. `net` : la main y est déjà, la chose est faite.
   */
  play(name: string, dur = .35, act?: () => void, net = false) {
    this.touchdown();
    const holds = this.holds, c = this.clipOf(resolveClip(this.w.chars?.hero ?? null, name, this.p.facing, holds, this.w.casque.worn, this.cloche)), hit = c?.events && name in WINDUP ? Math.min(...Object.keys(c.events).map(Number)) : 0, from = net ? hit : Math.max(0, hit - (WINDUP[name] ?? 0));
    const at = c ? (hit - from) / c.fps : 0; this.gesture = { name, t: 0, dur: c ? (c.frames.length - from) / c.fps : dur, from, hit, at, act: act ?? null, lampe: holds === 'lampe' }; this.neuf = true;
    if (at <= 0) this.touchdown();
  }
  /** Le contact a lieu ; un geste interrompu par le suivant va quand même au bout de ce qu'il faisait. */
  private touchdown() { const g = this.gesture, f = g?.act; if (g && f) { g.act = null; f(); } }
  /** Vrai tant que la lanterne n'a pas encore quitté sa main : elle est peinte dans le geste, pas encore au sol. */
  get letting() { const g = this.gesture; return g?.name === 'put' && !g.lampe && this.frame < g.hit && this.image.clip.startsWith('put'); }
  /** Vrai tant qu'il se penche pour la reprendre : elle éclaire encore d'où elle est. */
  get taking() { const g = this.gesture; return g?.name === 'take' && (this.neuf || (this.frame < g.hit && this.image.clip.startsWith('take'))); }
  /** Il doit d'abord se tourner vers la chose : le geste attend à son début, et ce que sa main déplace avec lui ; sinon il ressortirait du pivot déjà à moitié fait. */
  get retenu() { return !!this.gesture && !this.p.anim && !!this.raccords.tete?.tour; }
  /** Où l'image peint la flamme, depuis ses pieds. */
  get flamme(): Vec3 | null { return (this.clipOf(this.image.clip)?.frames[this.image.frame] as CharFrame | undefined)?.flame ?? null; }
  /** Où l'image peint la petite cloche qu'il lève, depuis ses pieds. */
  get grelot(): Vec3 | null { return (this.clipOf(this.image.clip)?.frames[this.image.frame] as CharFrame | undefined)?.bell ?? null; }
  /** Il se tourne vers ce point, sans bouger d'un pas. */
  versLe(q: Vec2) { const p = this.p, m = { x: q.x - p.pos.x, y: q.y - p.pos.y }; if (Math.hypot(m.x, m.y) > 6) this.face(m); }
  /** Le côté que montre l'image. */
  get cote(): Cote { return this.raccords.regard(this.p.facing); }
  /** Le point que serrent ses deux mains, depuis ses pieds, quand l'image le montre porter, prendre ou poser. */
  get paume(): Vec3 | null { const { clip, frame } = this.image, q = /_o[cb]?(_[nsew])?$|^(pick|place)_/.test(clip) ? (this.clipOf(clip)?.frames[frame] as CharFrame | undefined)?.hand : null; return q ? { ...q, ...this.traine } : null; }
  /** Ce qu'il porte suit ses mains d'un rien en retard, et glisse d'un flanc à l'autre au lieu d'y sauter ; à la prise et à la pose, il est exactement entre elles. */
  private traine: Vec2 | null = null;
  private get holds(): Tenue { return this.p.hasLantern || (this.w.lampes.held ? 'lampe' : this.w.hand.porte || this.p.charge ? 'objet' : false); }
  /** Il a sa petite cloche avec lui. UNE SEULE RÈGLE, partout : tant qu'il l'a, elle se voit, sur sa tête, à sa main ou à sa sangle, et il peut la mettre ; sinon elle n'est nulle part sur lui. Une lanterne dans la main, elle attend sous sa cape. */
  private get cloche() { return this.p.hasHelmet && !this.p.montree; }
  /** une scène vient de la dessiner à sa main : elle n'a pas à ressortir de sous la cape */ private montrait = 0;
  private clipOf(k: string): Clip | null { return this.w.chars?.hero[k] ?? null; }

  update(dt: number) {
    const p = this.p, w = this.w, inp = w.input;
    const f = this.fin ?? p.pos, mx = p.pos.x - f.x, my = p.pos.y - f.y, m1 = Math.hypot(mx, my), va = this.mode === 'walk' && m1 < 14 && m1 / dt > (this.train ? 2 : 5); this.mene = va ? { x: mx, y: my } : { x: 0, y: 0 }; this.train = va ? (this.train ? damp(this.train, m1 / dt, 10, dt) : m1 / dt) : 0;
    this.prev = { ...p.pos }; this.prevZ = p.z; this.modeT += dt; this.stunned = Math.max(0, this.stunned - dt);
    const can = !p.frozen && !w.captif && !this.busy && !w.hand.holding;
    const veiled = p.veiled, raised = p.raised; p.veiled = can && inp.held('veil'); p.raised = this.lifted(dt, can && !p.veiled && !!w.inHand);
    if (w.inHand) {
      const soft = w.inHand.state.lit ? 1 : .6;
      if (p.veiled && !veiled) this.play('veil', .4, () => { w.sfx('lantern_veil', p.pos, { gain: soft }); }); else if (veiled && !p.veiled) w.sfx('lantern_veil', p.pos, { rate: 1.25, gain: .6 * soft });
      if (p.raised && !raised) { this.play('raise', .35); w.sfx('lantern_raise', p.pos); } else if (raised && !p.raised) w.sfx('lantern_lower', p.pos);
    }
    const m = can ? inp.move : { x: 0, y: 0 }, push = Math.hypot(m.x, m.y), lead = can && push < .15 && this.mode === 'walk' ? w.hand.lead : null;
    if (push < .3 || inp.device !== 'pad') this.dash = false; else if (inp.pressed('sprint')) this.dash = !this.dash;
    // à bout de souffle, il faut lâcher la touche et reprendre haleine : tenir ne suffit pas
    if (this.spent && this.breath > SOUFFLE.again && !(inp.device !== 'pad' && inp.held('sprint'))) this.spent = false;
    this.running = push > .5 && !p.veiled && !p.raised && !this.spent && (this.dash || (inp.device !== 'pad' && inp.held('sprint')));
    if (this.mode === 'plunge') this.plunge();
    else if (this.mode === 'fall') this.fall(dt);
    else if (this.mode === 'climb') this.climb(dt, m);
    else this.walk(dt, lead ?? m, !!lead);
    if (this.running && this.mode === 'walk' && this.speed > 20) { this.breath = Math.max(0, this.breath - dt / SOUFFLE.run); if (!this.breath) { this.spent = true; this.dash = false; } } else this.breath = Math.min(1, this.breath + dt / (this.speed > 7 ? SOUFFLE.walk : SOUFFLE.still));
    this.devant = toward(this.devant, this.mode === 'climb' ? SAILLIE * clamp(p.z / 12, 0, 1) : 0, 50 * dt);
    const g = this.gesture; if (g) { if (!this.retenu) g.t += dt; if ((g.name === 'veil' && !p.veiled) || (g.name === 'raise' && !p.raised)) this.gesture = null; else { if (g.t >= g.at) this.touchdown(); if (g.t >= g.dur && this.gesture === g) this.gesture = null; } }
    this.animate(dt);
    // au demi-tour la flamme passe devant lui avec la lanterne peinte, sans retard : sa lueur resterait de l'autre côté du corps
    const vire = this.vire = this.raccords.tete?.tour ? this.flamme : null, h = HAND[this.cote];
    this.hand = vire ? { x: vire.x / (1 - .4 * (this.w.inHand?.raise ?? 0)), y: vire.y } : { x: damp(this.hand.x, h.x, 14, dt), y: damp(this.hand.y, h.y, 14, dt) };
    const avant = this.traine; this.traine = null; const q = /^(pick|place)_/.test(this.image.clip) ? null : this.paume; if (q) this.traine = avant ? { x: damp(avant.x, q.x, 40, dt), y: damp(avant.y, q.y, 40, dt) } : { x: q.x, y: q.y };
    this.fin = { ...p.pos }; this.wet = Math.max(0, this.wet - dt);
    for (const q of this.prints) q.t += dt; this.prints = this.prints.filter(q => q.t < 5);
  }

  /** Tient-il la lanterne levée ? */
  private lifted(dt: number, can: boolean): boolean {
    const l = this.lift, inp = this.w.input, up = this.p.raised, want = inp.held('raise') || inp.pressed('raise'); l.t += dt;
    // une scène l'arrête au milieu du geste : le bras finit de monter avant de retomber
    if (!can) { if (up && this.p.frozen && !this.busy && !this.p.anim && this.mode === 'walk' && l.t < LIFT.up) return true; if (up) l.t = 0; l.again = false; return false; }
    if (inp.pressed('raise') && (up || l.t < LIFT.down)) l.again = true;
    const now = up ? l.t < LIFT.up || (want && !l.again) : l.t >= LIFT.down && (want || l.again);
    if (now !== up) { l.t = 0; if (now) l.again = false; } return now;
  }

  /** `led` : la main l'emmène d'un pas vers ce qu'on a montré ; il ne monte à rien de lui-même */
  private walk(dt: number, m: Vec2, led: boolean) {
    const p = this.p, w = this.w, mag = Math.min(1, Math.hypot(m.x, m.y)); this.pousse = mag > .05;
    if (mag > .05 && !led && this.grabLadder(m)) return;
    const mat = w.floorAt(p.pos.x, p.pos.y);
    const top = (p.veiled ? SPEED.veil : p.raised ? SPEED.raise : this.running ? lerp(SPEED.walk, SPEED.run, smooth(this.breath / SOUFFLE.low)) : SPEED.walk) * (mat === 'water' ? .82 : 1);
    // la profondeur est raccourcie par la vue 3/4 : à vitesse égale, monter semblerait courir
    let tx = m.x * top, ty = m.y * top * .88;
    // une diagonale franche avance d'autant en x qu'en y : à l'écran, une ligne nette, pas des marches irrégulières
    const ax = Math.abs(tx), ay = Math.abs(ty), even = smooth((Math.min(ax, ay) / (Math.max(ax, ay) || 1) - .78) / .08); if (even) { const k = Math.hypot(tx, ty) * Math.SQRT1_2; tx = Math.sign(tx) * lerp(ax, k, even); ty = Math.sign(ty) * lerp(ay, k, even); }
    const dv = Math.hypot(tx - p.vel.x, ty - p.vel.y), step = (mag > .05 ? 780 : 980) * dt;
    if (dv <= step) { p.vel.x = tx; p.vel.y = ty; } else { p.vel.x += ((tx - p.vel.x) / dv) * step; p.vel.y += ((ty - p.vel.y) / dv) * step; }
    if (mag > .15) this.face(m);
    const before = { ...p.pos };
    this.move({ x: p.pos.x + p.vel.x * dt, y: p.pos.y + p.vel.y * dt });
    this.speed = dist(before, p.pos) / dt;
    // contre un mur, la vitesse retombe à ce qui passe vraiment : pas d'élan fantôme en quittant l'angle
    if (this.speed < Math.hypot(p.vel.x, p.vel.y) * .9) { p.vel.x = lerp(p.vel.x, (p.pos.x - before.x) / dt, .35); p.vel.y = lerp(p.vel.y, (p.pos.y - before.y) / dt, .35); }

    if (w.overVoid(p.pos.x, p.pos.y)) { this.coyote += dt; if (this.coyote > .16) this.startPlunge(); }
    else this.coyote = 0;
  }
  private face(m: Vec2) {
    const p = this.p, old = p.facing, ax = Math.abs(m.x), ay = Math.abs(m.y), wide = p.facing === 'e' || p.facing === 'w';
    // hystérésis en diagonale : le héros ne papillonne pas entre deux profils
    if (wide ? ax * 1.35 >= ay : ax > ay * 1.35) p.facing = m.x > 0 ? 'e' : 'w'; else p.facing = m.y > 0 ? 's' : 'n';
    // demi-tour d'un coup : le manteau claque
    if (BACK[old] === p.facing && this.speed > 20) this.w.sfx('cape', p.pos, { gain: clamp(this.speed / SPEED.walk, .5, 1) });
  }
  private move(to: Vec2) {
    const p = this.p, w = this.w; to = w.retenir(to, p.pos); const r = p.radius, plat = w.platformUnder(p.pos, p.z);
    if (plat) { p.pos = { x: clamp(to.x, plat.rect.x + r, plat.rect.x + plat.rect.w - r), y: clamp(to.y, plat.rect.y, plat.rect.y + plat.rect.h) }; return; }
    // l'ombre a cédé sous lui : plus de bord où s'appuyer, il tombe
    const open = w.openCorridor(to.x, to.y, r + 4), voids = open || w.overVoid(p.pos.x, p.pos.y) ? [] : w.room.voids;
    // si le corps chevauche un objet qu'on vient de poser, on s'en écarte en douceur au lieu d'être éjecté
    const bodies = w.bodies(), eased = bodies.map(c => ({ ...c, r: Math.max(0, Math.min(c.r, Math.hypot(p.pos.x - c.x, p.pos.y - c.y) - r + .8)) }));
    // au bout d'une ombre-pont il longeait le vide de plus près que son corps : il s'en éloigne à mesure qu'il marche
    const ecart = dist(to, p.pos) * .6, court = (v: Vec2[]) => (voids.includes(v) ? Math.max(0, polyDist(v, p.pos.x, p.pos.y)) + ecart : r);
    const q = pushOut(to, r, [...w.room.solids, ...voids], eased, court);
    if (open && w.overVoid(q.x, q.y) && !w.overVoid(p.pos.x, p.pos.y)) {
      // sur une ombre, on longe le bord : on ne tombe jamais d'un pas de côté
      if (!w.overVoid(q.x, p.pos.y)) q.y = p.pos.y; else if (!w.overVoid(p.pos.x, q.y)) q.x = p.pos.x; else return;
    }
    p.pos = q;
  }

  // ── échelles ──
  private grabLadder(m: Vec2) {
    const p = this.p, w = this.w;
    // déjà en haut : continuer à pousser vers le mur ne le fait pas remonter dans le vide
    if (m.y < -.5) { const l = w.ladderAt(p.pos.x, p.pos.y, p.z + 4, 9); if (l && l.z1 > p.z + 6 && p.pos.y - l.y < 13) { this.bord = null; return this.grip(l.y, l.cx, 2); } }
    if (m.y > .5 && p.z > 0) { const l = w.ladderAt(p.pos.x, null, p.z - 4, 9); if (l) { this.bord = p.pos.y; return this.grip(l.y, l.cx, -3); } }
    return false;
  }
  private ladderY = 0; private ladderX = 0; /** parti d'en haut : d'où */ private bord: number | null = null;
  private grip(y: number, x: number, dz: number) { const p = this.p; this.mode = 'climb'; this.modeT = 0; this.ladderY = y; this.ladderX = x; p.vel = { x: 0, y: 0 }; p.z = Math.max(0, p.z + dz); p.facing = 'n'; this.coyote = 0; this.rung(1); return true; }
  private climb(dt: number, m: Vec2) {
    // au dernier barreau il s'écarte déjà du mur : son pied trouve le sol là où il va se tenir
    const p = this.p, w = this.w, sol = smooth(clamp(1 - p.z / 14, 0, 1)), part = this.bord === null ? 1 : Math.min(1, this.modeT / BORD); p.pos.x = damp(p.pos.x, this.ladderX, 12, dt); p.pos.y = part < 1 ? lerp(this.bord!, this.ladderY + 2, smooth(part)) : damp(p.pos.y, this.ladderY + 2 + p.radius * sol, 14 + 30 * sol, dt);
    const v = Math.abs(m.y) > .2 ? -m.y * SPEED.climb * lerp(.3, 1, part) * (p.veiled ? .7 : this.running ? 1.25 : 1) : 0; this.speed = Math.abs(v);
    const z = p.z + v * dt, range = w.ladderAt(p.pos.x, this.ladderY, p.z, 12);
    if (range && Math.abs(range.cx - this.ladderX) < 8) this.ladderX = range.cx; // l'échelle d'ombre glisse au mur : il part avec
    // plus de barreau sous ses mains : il glisse aussitôt le long du mur ; si l'échelle revient à temps, il s'y rattrape
    if (!range) { this.coyote += dt; if (this.coyote > .04) p.z = Math.max(0, p.z - (this.fallV += 620 * dt) * dt); if (this.coyote > .22 || !p.z) { this.mode = 'fall'; this.modeT = 0; w.shakeAt(2, .15); } return; }
    this.coyote = this.fallV = 0; const pied = () => { this.mode = 'walk'; this.speed = 0; this.pousse = Math.abs(m.y) > .2; w.sfx(this.stepSfx(), p.pos, { gain: .7 }); }; // ce qu'il avait de vitesse, c'était sur les barreaux
    if (v < 0 && z <= 0) { p.z = 0; p.pos.y = this.ladderY + p.radius + 2; pied(); this.creux = 9; return; } // en bas ses mains la quittent d'abord ; en haut, il l'enjambe en marchant
    p.z = Math.min(z, range.z1);
    if (v > 0 && p.z >= range.z1 - .5) { const f = w.platformNear(p.pos.x, range.z1); if (f) { p.z = f.z; p.pos.y = clamp(p.pos.y, f.rect.y, f.rect.y + f.rect.h); pied(); this.creux = 0; } }
  }
  private fall(dt: number) {
    const p = this.p; this.fallV += 620 * dt; p.z = Math.max(0, p.z - this.fallV * dt); p.pos.y = toward(p.pos.y, this.ladderY + p.radius + 3, 40 * dt);
    if (p.z > 0) return;
    const w = this.w; this.mode = 'walk'; this.stunned = clamp(this.fallV / 520, .25, .8); p.vel = { x: 0, y: 0 };
    w.burst('dust', { ...p.pos, z: 1 }, 9); w.shakeAt(3, .25); w.sfx('land', p.pos, { on: w.floorAt(p.pos.x, p.pos.y), gain: clamp(this.fallV / 260, .5, 1.2) }); w.noise(p.pos, 170); w.input.rumble(.5, .3, 140); this.play('land', this.stunned);
  }

  // ── eau noire ──
  private startPlunge() {
    const w = this.w, p = this.p; this.mode = 'plunge'; this.modeT = 0; this.coyote = 0; this.coule = false; p.vel = { x: 0, y: 0 }; w.sfx('cape', p.pos); w.reprise.inscrit(); this.plunge();
  }
  /** Le pied ne trouve rien, il bascule ; puis l'eau, au moment où l'image la touche. */
  private plunge() {
    const w = this.w, p = this.p, t = this.modeT, c = this.clipOf(resolveClip(this.w.chars?.hero ?? null, 'tombe', p.facing, this.holds, w.casque.worn, this.cloche)), chute = c?.events && Object.values(c.events).includes('plouf') ? c : null;
    p.visible = !!chute && t < chute.frames.length / chute.fps; w.heroFade = clamp((t - .3) / .42, 0, 1);
    if (!this.coule && t >= (chute ? Number(Object.keys(chute.events!)[0]) / chute.fps : 0)) {
      this.coule = true; if (w.room.profond) { w.burst('dust', { ...p.pos, z: 2 }, 10); w.sfx('splash', p.pos, { gain: .16, rate: .7, delay: .5 }); } else { w.burst('splash', { ...p.pos, z: 2 }, 22); w.ripple(p.pos); w.sfx('splash', p.pos); }
      w.noise(p.pos, 260); w.input.rumble(.6, .5, 220); w.shakeAt(3, .3);
    }
    if (t >= 1.15) w.recommencer(); // on n'en ressort pas : la salle reprend au début
  }

  // ── animation et pas ──
  stepSfx(): SfxId { return `step_${this.p.z > 0 && this.w.platformUnder(this.p.pos, this.p.z) ? 'stone' : this.w.floorAt(this.p.pos.x, this.p.pos.y)}` as SfxId; }
  /** Image affichée. Public : l'extinction le fait jouer pendant que le reste du monde est figé. */
  animate(dt: number) {
    const p = this.p, was0 = { clip: this.clip, frame: this.frame }; let name: string, travel = false, mene = this.train > 0; this.creux = this.speed > 7 ? 0 : this.creux + dt;
    // un script qui dit « marche » ne donne que l'allure : le pas vient du chemin fait, et sans chemin il attend, debout
    // un script qui redonne le même geste le lâche un pas : l'image d'avant reste, et le geste repart du début sans passer par « debout »
    if (!p.anim && this.pris && !mene) { this.pris = false; this.neuf = true; return; }
    const relance = !this.pris && !!p.anim && this.neuf; this.pris = !!p.anim;
    // ce qu'il pousse s'arrête, lui reste penché dessus, les pieds posés, tant que la scène ne lui dit rien
    const roule = p.anim === 'push_rotate' && (this.train > ROULE || this.clip.startsWith('pushwalk'));
    if (roule) { name = 'pushwalk'; travel = this.train > ROULE; mene &&= travel; }
    else if (p.anim && !ALLURE.test(p.anim)) { name = p.anim; mene = false; }
    else if (p.anim) { name = mene ? p.anim : p.anim.startsWith('veil') || p.veiled ? 'veiled' : p.raised ? 'raised' : 'idle'; travel = mene; }
    else if (this.mode === 'climb') name = this.coyote > .04 ? 'fall' : 'climb'; // plus de barreau sous ses mains : il tombe déjà
    else if (this.mode === 'fall') name = 'fall';
    else if (this.mode === 'plunge') name = 'tombe';
    else if (this.w.hand.holding) name = this.w.hand.holding.pose;
    // lâché, il s'arrête tout de suite à l'image
    else if (this.mode === 'walk' && (mene || ((this.speed > 7 || (this.pousse && this.creux < PIED.creux)) && (this.pousse || p.veiled || p.raised || !this.trouve({ nom: 'arret', de: p.facing, tour: false }))))) { name = p.veiled ? 'veilwalk' : p.raised ? 'raisewalk' : this.running ? 'run' : 'walk'; travel = true; }
    else if (this.gesture) name = this.gesture.name;
    else name = p.veiled ? 'veiled' : p.raised ? 'raised' : 'idle';
    const clip = resolveClip(this.w.chars?.hero ?? null, this.through(name), p.facing, this.gesture?.lampe && name === this.gesture.name ? 'lampe' : this.holds, this.w.casque.worn, this.cloche), c = this.clipOf(clip), n = c?.frames.length ?? 10, fps = c?.fps ?? 12;
    // le même geste redemandé repart du début ; d'ici là l'image d'avant reste : un corps n'est jamais sans image
    if (p.anim === name && !relance && clip !== this.clip && souche(clip) === souche(this.clip) && n === this.clipOf(this.clip)?.frames.length) this.clip = clip; // ses mains se vident ou se chargent en plein geste : le geste continue
    if (clip !== this.clip || relance || (this.neuf && this.gesture?.name === name)) {
      // marche <-> marche voilée, ou course : on garde le pied levé ; départ arrêté : le premier pas vient tout de suite
      const w1 = /walk|run/.test(this.clip), w2 = /walk|run/.test(clip); if (!(w1 && w2)) { this.phase = w2 ? .02 : this.gesture?.name === name ? this.gesture.from / n : this.pass ? this.midway : 0; this.frame = -1; }
      this.clip = clip;
    }
    this.neuf = false;
    if (!travel || this.speed > 7) mene = false; // pressé, il allonge le pas ; lent, il fait de petits pas plutôt que des pas ralentis
    // de côté, il fait de tout petits pas et garde les bottes devant lui
    const v = VEC[p.facing], d = { x: p.pos.x - this.prev.x + this.mene.x, y: p.pos.y - this.prev.y + this.mene.y }, face = (d.x * v.x + d.y * v.y) / (Math.hypot(d.x, d.y) || 1), crabe = mene && Math.abs(face) < .5; this.dos = mene && face <= -.5;
    const k = mene ? clamp(this.train / 52, .5, 1) * (crabe ? .55 : 1) : 1, stride = (c as (Clip & { stride?: number }) | null)?.stride;
    this.phase += travel ? (mene ? Math.hypot(d.x, d.y) : this.speed * dt) / ((stride ?? STRIDE) * k) : name === 'climb' && !p.anim ? (p.z - this.prevZ) / (stride ?? 12) : roule || (this.retenu && this.gesture!.name === name) ? 0 : (dt * fps * (p.anim && name === p.anim ? p.animSpeed ?? 1 : 1)) / n;
    this.foule = name === 'run' ? 0 : this.foule + dt;
    const couvert = !!this.raccords.tete, r = this.raccords.suit({ nom: name, d: p.facing }, dt, { trouve: q => this.trouve(q), elan: q => p.vel.x * VEC[q].x + p.vel.y * VEC[q].y, lance: this.va > PIED.lance, course: this.foule < PIED.foule, haut: p.z > 4, reste: Math.max(0, was0.frame + 1) / (this.clipOf(was0.clip)?.fps ?? 12), cachee: this.cloche && this.montrait <= 0 && !this.holds && !this.w.casque.worn && !/_b(_|$)|_ob(_|$)|^helm_/.test(this.image.clip) }); this.montrait = this.p.montree ? .2 : this.montrait - dt; this.va = travel ? this.va + dt : 0;
    if (couvert && !r && name === 'idle') this.phase = 0; // son étoffe retombe là où le repos commence
    if (travel && !mene && !this.pass && !this.feet) { this.feet = this.sous(r?.tour ? r.de : p.facing); this.plante = true; } // il part de ses deux pieds, là où les images de repos les peignent
    // tant qu'il pivote, même lancé à la course, ses pas sont ceux de la marche : une grande enjambée partirait sans lui
    this.bottes(r, travel ? (r?.tour ? Math.min(stride ?? STRIDE, STRIDE) : stride ?? STRIDE) * k : 0, d, k, crabe ? Math.atan2(v.y, v.x) : null, dt);
    const loop = c?.loop ?? true, u = (((this.dos ? -this.phase : this.phase) % 1) + 1) % 1, f = loop ? Math.floor(u * n + 1e-6) % n : Math.min(n - 1, Math.floor(this.phase * n + 1e-6));
    const rc = r && this.trouve(r); this.image = rc ? { clip: this.cle(r), frame: Math.min(rc.frames.length - 1, Math.floor(r.t * rc.fps + 1e-6)) } : { clip: this.clip, frame: f };
    if (f === this.frame) return; const was = this.frame; this.frame = f;
    if (p.anim) this.cues(name, was, f);
    const half = Math.max(1, n >> 1);
    // le pied touche juste après le passage : une image après le début de chaque demi-cycle
    if (mene) return; // ses pas, c'est le script qui les fait entendre
    if (travel ? f % half === 1 : name === 'climb' && !p.anim && f % half === 0 && this.speed > 5) this.step(f >= half);
  }
  /** Sans lanterne, se cacher n'est pas un geste : il se ramasse sous sa cape, se redresse ou rouvre les bras par quelques images de passage, sans rien retenir du jeu. */
  private through(name: string): string {
    const was = this.pose, left = 1 - this.phase, old = this.pass; this.pose = name;
    if (name !== was) {
      this.pass = this.holds && this.holds !== 'objet' ? '' : name === 'veiled' ? (was === 'veilwalk' ? 'veilhalt' : 'veil') : was !== 'veiled' ? '' : name === 'veilwalk' ? 'veilwalkgo' : name === 'idle' ? 'veilup' : '';
      // il change d'avis en route : il repart de là où il en est
      this.midway = old && this.pass && /^(veil|veilup)$/.test(old) && /^(veil|veilup)$/.test(this.pass) ? clamp(left, 0, 1) : 0;
    } else if (old && this.phase >= 1 && this.clip.startsWith(`${old}_`)) this.pass = '';
    return this.pass || name;
  }
  /** Le clip d'un raccord, avec ce qu'il a dans les mains. Sans lui, pas de raccord. */
  private cle(r: Pick<Raccord, 'nom' | 'de' | 'tour'>): string { const h = r.nom.startsWith('volte_voile') && this.holds === 'objet' ? false : this.holds, tete = this.w.casque.worn, de = r.tour ? '' : `_${r.de}`, k = (sur: string) => r.nom + (h === 'lampe' ? '_p' : h === 'objet' ? '_o' + sur : h ? '_l' : sur && '_' + sur) + de, b = k('b'); return tete ? k('c') : this.cloche && this.clipOf(b) ? b : k(''); }
  private trouve(r: Pick<Raccord, 'nom' | 'de' | 'tour'>): Clip | null { return this.clipOf(this.cle(r)); }

  /** Les bottes que le jeu pose lui-même : en marche, quand il freine, pivote ou s'arrête. Le reste du temps elles sont peintes avec le corps. */
  private bottes(r: Raccord | null, stride: number, d: Vec2, court: number, devant: number | null, dt: number) {
    const nu = r !== null && NU.test(r.nom);
    if (nu && this.feet && (r.nom === 'frein' || (r.nom === 'derape' && r.t < PIED.cale))) { this.abat(this.feet, dt); this.plante = true; return; }
    if (!stride) { if (nu) this.ramene(r, dt); else this.feet = null; this.plante = nu; return; }
    const vers = r?.tour ? VEC[r.vers] : d, cap = Math.atan2(vers.y, vers.x), demi = !!r?.tour && BACK[r.de] === r.vers, sec = demi && /haut|voile/.test(r!.nom);
    if (this.feet && Math.hypot(vers.x, vers.y) > .01 && (this.plante || (demi && r!.t === 0))) this.repart(this.feet, cap, stride, court);
    this.plante = false;
    // sans coup de frein, ses jambes sont prises en pleine enjambée : une botte qui passerait par le travers sortirait la jambe de la cape. Celle en l'air part déjà dans l'autre sens, celle qui porte se retourne quand le corps passe au-dessus
    if (sec) for (const f of this.feet ?? []) if (f.k < 1 || r!.t >= r!.dur / 2) f.cap = cap;
    this.tread(stride, sec ? vers : d, court, devant); if (sec) return;
    if (r?.tour) for (const f of this.feet ?? []) if (f.k === 1) f.cap += swing(f.cap, cap) * (1 - Math.exp(-30 * dt)); // le pied d'appui tourne sur place
  }
  /** Le pied en l'air s'abat devant lui : il s'arc-boute. */
  private abat(feet: [Foot, Foot], dt: number) {
    const p = this.p; for (const i of [0, 1] as const) {
      const f = feet[i]; if (f.k === 1) continue; const a = heroReach(f.cap), c = Math.cos(f.cap), s = Math.sin(f.cap), l = i ? HERO.wide : -HERO.wide, to = { x: p.pos.x + c * a + s * l, y: p.pos.y + s * a - c * l * .5 }, k = f.k + dt / PIED.abat; if (k < 1) carry(f, to, f.cap, k); else plant(f, to, f.cap);
    }
  }
  /** Ses deux pieds au repos, quand il montre ce côté. */
  private sous(q: Cote): [Foot, Foot] { const p = this.p.pos, yaw = HERO_YAW[q] * Math.PI / 180, la = (i: 0 | 1): Foot => { const o = onGround(yaw, ...HERO_FEET[i]); return { at: { x: p.x + o.x, y: p.y + o.y }, cap: capOf(yaw), k: 1 }; }; return [la(0), la(1)]; }
  /** Ses pieds reviennent sous lui, l'un après l'autre, à la place exacte où les images de repos les peignent. */
  private ramene(r: Raccord, dt: number) {
    const feet = (this.feet ??= this.sous(r.de)), but = this.sous(r.vers);
    for (const i of [0, 1] as const) { const f = feet[i]; if (f.k === 1) continue; const k = f.k + dt / (r.tour ? PIED.pivote : PIED.revient); if (k < 1) carry(f, but[i].at, but[i].cap, k); else plant(f, but[i].at, but[i].cap); }
    if (feet.every(f => f.k === 1)) { const loin = ([0, 1] as const).map(i => dist(feet[i].at, but[i].at) + Math.abs(swing(feet[i].cap, but[i].cap)) * 4), i = loin[0]! >= loin[1]! ? 0 : 1; if (loin[i]! > 1.3) feet[i].k = 0; }
  }
  /** Il repart d'où sont ses pieds : le plus avancé porte, l'autre fait le premier pas. */
  private repart(feet: [Foot, Foot], cap: number, stride: number, court: number) {
    const p = this.p, a = heroReach(cap) * court, devant = (f: Foot) => (f.at.x - p.pos.x) * Math.cos(cap) + (f.at.y - p.pos.y) * Math.sin(cap), i = devant(feet[0]) >= devant(feet[1]) ? 0 : 1;
    feet[i].k = 1; feet[1 - i]!.k = 0; this.phase = clamp(a / stride * (1 - devant(feet[i]) / a), .01, .12) + i * .5; this.frame = -1;
  }
  /** Pose les bottes. Un pied reste où il est tant qu'il porte ; s'il fait volte-face, il les relève toutes les deux. */
  private tread(stride: number, d: Vec2, court: number, devant: number | null) {
    const p = this.p; if (!stride) { this.feet = null; return; } if (Math.hypot(d.x, d.y) < .01) return;
    const cap = Math.atan2(d.y, d.x), reach = heroReach(cap), orteils = devant ?? (this.dos ? cap + Math.PI : cap), up = (): Foot => ({ at: { ...p.pos }, cap: orteils, k: 0 }); if (!this.feet || this.feet.some(f => f.k === 1 && dist(f.at, p.pos) > reach * 1.7 + 3)) this.feet = [up(), up()];
    march(this.feet, this.phase, p.pos, cap, { stride, stance: 2 * reach * court / stride, reach: reach * court, ...HERO }, orteils);
  }
  /** Bottes à dessiner sous le corps. */
  get legs(): Leg[] { return (this.feet ?? []).map((f, i) => legOf(f, i as 0 | 1, this.p.pos, { ...HERO, reach: heroReach(f.cap) }, this.plante, this.dos)); }
  /** Bruits des poses tenues par un script, à l'image où le corps touche. */
  private cues(name: string, was: number, f: number) {
    const w = this.w, p = this.p, on = w.floorAt(p.pos.x, p.pos.y);
    for (const [k, id, gain] of CUES[name] ?? []) if (f === k || (was >= 0 && was < k && k < f)) w.sfx(id, p.pos, { gain, on });
  }
  /** Une main se referme sur un barreau ; sur une échelle d'ombre, on entend aussi ce qu'elle est. */
  private rung(gain: number) { const w = this.w, p = this.p; w.sfx('grip', p.pos, { gain: gain * (p.veiled ? .6 : 1) }); if (w.onShadowLadder(p.z)) w.sfx('step_shadow', p.pos, { gain: gain * .5 }); w.ping({ ...p.pos, z: p.z + 20 }, .1); }
  /** `left` : c'est le pied gauche qui se pose (le droit ouvre le cycle, voir feet.ts). */
  private step(left: boolean) {
    const p = this.p, w = this.w, mat = w.floorAt(p.pos.x, p.pos.y), hush = p.veiled;
    if (this.mode === 'climb') { this.side = -this.side; if (this.side > 0) this.rung(.7); return; } // une prise sur deux : six par seconde, c'est une crécelle
    w.sfx(this.stepSfx(), p.pos, { gain: (hush ? .3 : p.raised ? .6 : this.running ? .9 : .75) * (left ? HEEL.gain : 1), rate: (.94 + w.rand.next() * .12) * (left ? HEEL.rate : 1) });
    const fort = LOUD[mat] * (hush ? .25 : this.running ? RUN_LOUD : 1) * clamp(this.speed / SPEED.walk, .5, 1); w.noise(p.pos, fort); w.level.onStep?.(w, p.pos, fort);
    if (mat === 'water') { this.wet = 5; w.ripple(p.pos); w.burst('splash', { ...p.pos, z: 1 }, hush ? 1 : 4); }
    else if (this.wet > 0) {
      // sa gauche est à l'ouest quand il monte, au nord quand il va vers l'est
      const s = left === (p.facing === 'n' || p.facing === 'e') ? -1 : 1, tall = p.facing === 'n' || p.facing === 's';
      if (this.prints.length < 40) this.prints.push({ x: Math.round(p.pos.x) + (tall ? s * 3 : 0), y: Math.round(p.pos.y) + (tall ? 0 : s * 1.5), t: 5 - this.wet, left, facing: p.facing }); if (this.wet > 3) w.burst('splash', { ...p.pos, z: 2 }, 1);
    }
    else if (!hush && (mat === 'stone' || mat === 'dirt')) w.burst('dust', { x: p.pos.x, y: p.pos.y, z: 1 }, this.running ? 3 : 1);
  }
}

/** Gestes voisins quand un clip manque (les noms sont ceux de tools/chars/hero_clips.ts). */
/** Le geste, sans ce qu'il a dans les mains ni sur la tête. */
const souche = (clip: string) => clip.replace(/_(?:[lpocb]|oc|ob|lb)(?=(?:_[nsew])?$)/, '');
const NEAR: Record<string, string[]> = { run: ['walk'], veilwalk: ['walk'], raisewalk: ['walk'], veiled: ['idle'], raised: ['idle'], pushwalk: ['walk'], put: ['place'], take: ['pick'], use: ['push_rotate'], refuse: ['look_up'], land: ['rise', 'kneel'], fall: ['climb'], tombe: ['fall'] };
/** ce qu'il a dans la main : la lanterne, peinte avec lui, ou une lampe à pied ou un objet, que le moteur y dessine */
type Tenue = boolean | 'lampe' | 'objet';
/** `<geste>_l_<dir>` avec la lanterne en main, `<geste>_p_<dir>` le même bras sans elle, `<geste>_o_<dir>` les deux mains sur un objet, `<geste>_c_<dir>` la petite cloche sur la tête, `<geste>_oc_<dir>` les deux, `<geste>_b_<dir>` la petite cloche à la main, `<geste>_ob_<dir>` dans son dos, les deux mains sur un objet, `<geste>_<dir>` sinon ; certains gestes n'existent que dans une direction. `cloche` : il l'a avec lui. */
export function resolveClip(set: SpriteSet | null, name: string, facing: string, tient: Tenue, helmet = false, cloche = false): string {
  if (!set) return `${name}_${facing}`; const b = cloche && !helmet;
  for (const g of [name, ...(NEAR[name] ?? []), 'idle']) for (const k of tient === 'lampe' ? [g + '_p', g] : tient === 'objet' ? [...(helmet ? [g + '_oc', g + '_c'] : b ? [g + '_ob', g + '_b'] : []), g + '_o', g, g + '_l'] : tient ? [...(b ? [g + '_lb'] : []), g + '_l', ...(cloche && g.startsWith('helm_') ? [g + '_b'] : []), g] : helmet ? [g + '_c', ...(cloche && g.startsWith('helm_') ? [g + '_b'] : []), g] : [...(b ? [g + '_b'] : []), g, g + '_l']) for (const d of [facing, 's', 'n', 'e']) if (set[`${k}_${d}`]) return `${k}_${d}`;
  return set[name] ? name : Object.keys(set)[0]!;
}
