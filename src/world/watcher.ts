/**
 * LES VEILLEURS. Aveugles : le bruit d'abord, puis la lumière la plus forte, et rien d'autre.
 * Chaque décision se lit de l'extérieur : il s'arrête et tend l'oreille AVANT d'agir, il annonce sa charge, il cherche puis renonce.
 */
import type { Vec2 } from '../core/types';
import type { Watcher } from '../levels/api';
import { GAITS, linger } from '../art/stride';
import { Body, type Landing, type Look } from './body';
import { still } from './choix';
import { swing } from './feet';
import { Foulees, enCourant } from './foulees';
import { clamp, damp, dist } from './geom';
import { LANTERN } from './lantern';
import { Nav } from './nav';
import { note } from './oiseau';
import { SPEED } from './player';
import type { GameWorld } from './index';

const K = { listenNoise: .85, listenLight: .6, search: 3.4, las: .3, walk: 1, seek: 1.6, grope: .8, near: 54, alert: .5, turn: 1.25, look: .5, wake: 3.3, slamAt: .5, bowAt: 1.6, done: 4.2, touch: 26, /** le tour qu'il fait de qui se cache, px : large, serré, puis aucun */ tour: [30, 20, 0], bump: 8, wade: .62, body: 11 };
/** Où la cloche touche le sol quand il frappe, depuis ses pieds, tourné vers l'est (point `bell` de l'image d'impact). */
export const BLOW: Vec2 = { x: 28, y: 9 };
/** Ce qu'un dormeur debout peut faire sans s'éveiller, quand le niveau le lui demande ; et le temps qu'il met à s'éveiller pour de bon, s. */
const ASLEEP = /^(dort_debout|remue|salue|penche_ecoute|tend|tord|sonneur_)/, STIR = 1.6;
/** Souffles des dormeurs debout : un à la fois, à portée d'oreille (px), et le temps entre deux, s. */
/** Au sortir d'un souvenir, rien ne nous prend pendant ce temps-là, s. */
const REVENIR = 3;
const BREATH = { near: 170, every: [1.3, 2.6], power: .15, z: 44 } as const;
/** Bruits de ses poses sur place : seconde du clip où cela arrive. */
const MARKS: Record<string, [number, 'toll' | 'foot'][]> = { remue: [[.5, 'toll']], reveil_debout: [[.4, 'toll']], wake: [[.8, 'toll'], [2.5, 'foot'], [3.1, 'foot']], alert: [[.27, 'toll']] };
/** Là où une scène les fait marcher : le bruit part du pied là aussi (foulees.ts). */
const SCENES: ReadonlySet<string> = new Set(['dortoir', 'fonderie', 'lampes']);
/** Il s'arrête de regarder là où il est peint : un des huit caps. */
const huitieme = (a: number) => Math.round(a / (Math.PI / 4)) * Math.PI / 4;
interface Heat { at: Vec2; id: string; p: number; carried: boolean }
interface Brain {
  state: Watcher['state']; t: number; idx: number; pause: number; attention: number; speed: number;
  aim: { kind: 'noise' | 'light'; at: Vec2; id: string } | null; searching: boolean; /** cap autour duquel il tâtonne */ sweep: number;
  waking: boolean; route: Vec2[]; to: Vec2 | null; repath: number; prev: Vec2; struck: boolean; body: Body;
  /** ce qu'il fixe en marchant, au lieu de regarder devant lui */ gaze: number | null;
  /** il s'en retourne : il se tourne d'abord, sur place, vers son chemin */ demi: boolean; /** le côté par où il fait le tour de qui se cache : -1, 1, 0 */ cote: number; /** combien de fois la place a manqué */ serre: number;
  /** il a entendu courir : il court aussi, tant que les pas de course continuent */ rush: boolean;
}

export class Watchers {
  private brains = new Map<Watcher, Brain>(); private noises: { at: Vec2; r: number }[] = []; private nav: Nav | null = null; private navKey = '';
  tension = 0; private breath = 1;
  /** l'un d'eux a repéré le héros et court vers lui */ chasse = false; private repit = 0; /** 0..1 : l'image perd ses couleurs tant qu'il court, et les retrouve lentement */ pale = 0;
  private readonly foulees: Foulees;
  constructor(private w: GameWorld) { this.foulees = new Foulees(w); }
  clear() { this.brains.clear(); this.noises = []; this.nav = null; this.tension = this.pale = this.repit = 0; this.chasse = false; }
  hear(at: Vec2, r: number) { this.noises.push({ at: { ...at }, r }); }
  prevOf(v: Watcher) { return this.brains.get(v)?.prev ?? v.pos; }
  look(v: Watcher): Look & { at?: Vec2 } { return v.vue ?? this.brain(v).body.look(); }

  private brain(v: Watcher): Brain {
    let b = this.brains.get(v);
    if (!b) { let i = 0; v.path.forEach((q, k) => { if (dist(q, v.pos) < dist(v.path[i]!, v.pos)) i = k; }); b = { state: v.state, t: 0, idx: i, pause: 0, attention: 0, speed: 0, aim: null, searching: false, sweep: 0, waking: false, route: [], to: null, repath: 0, prev: { ...v.pos }, struck: false, body: new Body(v), gaze: null, rush: false, demi: false, cote: 0, serre: 0 }; this.brains.set(v, b); }
    if (b.state !== v.state) { b.state = v.state; b.t = 0; b.searching = false; b.struck = false; b.route = []; b.to = null; b.waking = false; b.demi = v.state === 'retour'; } // le niveau a repris la main
    return b;
  }
  private set(v: Watcher, b: Brain, s: Watcher['state']) { if (s === 'retour' || s === 'ronde' || s === 'dort') b.rush = false; v.state = b.state = s; b.t = 0; b.searching = false; b.struck = false; b.route = []; b.to = null; }

  /** Ce qu'il sent de plus chaud. Une lanterne voilée ne rayonne presque plus. */
  sense(v: Watcher): Heat | null {
    const w = this.w, warm = 1 + .1 * Math.max(0, w.grace); let best: Heat | null = null;
    const offer = (at: Vec2, id: string, range: number, carried: boolean) => { const p = 1 - dist(at, v.pos) / Math.max(1, range * warm); if (p > 0 && (!best || p > best.p)) best = { at: { ...at }, id, p, carried }; };
    for (const { id, at, power, state: l } of w.flames) if (l.lit && power > .02) offer(at, id, v.heat * clamp(power, 0, 1) * (l.carried && w.player.veiled ? .8 : 1) * (w.player.raised && l.carried ? 1.2 : 1), l.carried);
    for (const b of w.braziers) if (b.lit) offer(b.pos, b.id, (v.heat * b.radius) / LANTERN.radius, false);
    return best;
  }
  private hears(v: Watcher, k = 1): Vec2 | null {
    let best: Vec2 | null = null, bs = 0; for (const n of this.noises) { const s = 1 - dist(n.at, v.pos) / Math.max(1, (n.r * v.hearing * k) / 100); if (s > bs) { bs = s; best = n.at; } } return best;
  }

  /** Quand tout un rang s'éveille, une seule voix à la fois : les cris hachés fatiguaient l'oreille. */
  private cri = 0;
  update(dt: number) {
    this.cri -= dt;
    const w = this.w; if (w.covered > 0) this.noises.length = 0; let tense = 0, near: Vec2 | null = null, gap = Infinity, chasse = false;
    // le souvenir étouffe le présent : le géant y marche comme dans l'eau
    const slow = dt * (1 - .75 * w.echoAmount);
    for (const v of [...w.watchers]) {
      const pris = w.inSnuff, b = this.brain(v); b.prev = { ...v.pos }; b.t += slow; const was = v.animTime; v.animTime += slow;
      if (v.state !== 'script' && !w.inSnuff) {
        for (const [at, what] of MARKS[v.anim] ?? []) if (was < at && v.animTime >= at) { if (what === 'toll') { w.sfx('watcher_toll', v.pos, { gain: v.anim === 'wake' ? .7 : .8 }); if (v.oiseau) note(w, v.pos); } else this.footfall(v, false, { at: v.pos, kind: 'stride' }); }
        b.gaze = null; this.think(v, b, slow);
      }
      // pendant l'arrêt sur image il garde son geste : c'est `shift` qui le bouge
      const wet = w.overVoid(v.pos.x, v.pos.y); if (!w.snuffing.freeze && w.inSnuff === pris) for (const foot of b.body.update(slow, wet, b.gaze)) if (foot.court) { if (!w.inSnuff) this.foulees.court(v, wet, foot); } else if (v.state === 'script' && !v.vue && SCENES.has(w.level.id)) this.foulees.scene(v, foot); else if (v.state !== 'script' && !w.inSnuff) this.footfall(v, wet, foot);
      const d = dist(v.pos, w.player.pos), calm = still(v) || !!v.occupe; if (v.state !== 'dort' && !calm && d < gap) { gap = d; near = v.pos; }
      const court = !calm && (v.state === 'charge' || (v.state === 'cherche' && b.rush && !b.searching)); chasse ||= court;
      const base = court ? 1 : { dort: .04, ronde: .3, retour: .32, ecoute: .55, cherche: .7, eteint: .6, charge: 1, script: .3 }[calm ? 'dort' : v.state];
      tense = Math.max(tense, base * clamp(1.35 - d / 300, court ? .85 : 0, 1));
    }
    this.noises.length = 0; this.breathe(dt);
    // repéré : aucun cri, c'est l'image qui le dit ; les couleurs s'en vont le temps de la course
    chasse &&= !w.inSnuff && !w.inEcho; this.repit -= dt; if (chasse && !this.chasse && this.repit <= 0) { this.repit = 6; w.input.rumble(.35, .5, 260); } this.chasse = chasse;
    this.pale = damp(this.pale, chasse ? 1 : 0, chasse ? 5 : w.inSnuff ? 6 : .9, dt);
    this.tension = damp(this.tension, w.inSnuff ? 0 : tense, tense > this.tension ? 3.5 : .9, dt); w.audio.tension(this.tension, near);
  }

  /** Ils respirent chacun leur tour, du plus proche au plus loin : assez pour que le rang se dessine peu à peu sous la cloche. */
  private breathe(dt: number) {
    if ((this.breath -= dt) > 0) return; const w = this.w, h = w.player.pos, l = w.watchers.filter(v => v.standing && v.state === 'dort' && v.anim !== 'reveil_debout' && dist(v.pos, h) < BREATH.near).sort((a, b) => dist(a.pos, h) - dist(b.pos, h));
    this.breath = w.rand.range(...BREATH.every); const v = l[Math.floor(w.rand.next() ** 1.6 * l.length)]; if (v && !w.inEcho && !w.inSnuff) w.ping({ ...v.pos, z: BREATH.z }, BREATH.power);
  }

  private think(v: Watcher, b: Brain, dt: number) {
    const w = this.w, heat = v.state === 'dort' ? null : this.sense(v), noise = this.hears(v, v.state === 'dort' ? .5 : 1), hero = w.player.pos, dh = dist(v.pos, hero);
    v.target = b.aim?.at ?? null; if (noise) b.rush = w.hero.running && dist(noise, hero) < 12;
    if (v.state !== 'dort' && v.state !== 'eteint' && !v.evite && this.touches(v, dh)) { w.snuff(v); return; }
    const listen = (kind: 'noise' | 'light', at: Vec2, id: string) => { b.aim = { kind, at: { ...at }, id }; this.set(v, b, 'ecoute'); this.face(v, b, at, K.look); if (this.cri <= 0) { this.cri = 1.4; w.sfx('watcher_alert', v.pos, { gain: kind === 'noise' ? .55 : .7 }); } };

    switch (v.state) {
      case 'dort':
        // il se relève lentement : on a le temps de comprendre ce qu'on a réveillé
        b.speed = 0; if (!b.waking) { if (!v.standing) this.anim(v, 'sleep'); else if (!ASLEEP.test(v.anim)) this.anim(v, 'dort_debout'); if (!noise) return; b.waking = true; b.t = 0; b.aim = { kind: 'noise', at: { ...noise }, id: '' }; if (!v.standing) this.turn(v, noise); this.anim(v, v.standing ? 'reveil_debout' : 'wake'); }
        if (b.t > (v.standing ? STIR : K.wake)) { b.waking = false; const at = b.aim?.at ?? v.pos; listen('noise', at, ''); } return;
      case 'ronde': case 'retour': {
        if (noise) return listen('noise', noise, '');
        b.attention = heat ? b.attention + dt * (.7 + 1.8 * heat.p) : Math.max(0, b.attention - dt);
        if (heat && b.attention > .45) { b.attention = 0; return listen('light', heat.at, heat.id); }
        const goal = v.path[b.idx]; if (!goal) { this.stand(v, b, dt, 'idle'); return; }
        if (b.demi) { b.demi = false; const off = this.ecart(v, b, goal); b.pause = Math.max(b.pause, off > .6 ? K.turn * Math.max(.4, off / Math.PI) : 0) + (v.anim === 'search' ? .35 : 0); }
        if (b.pause > 0) {
          // il pivote sur place vers son prochain pas avant de repartir
          b.pause -= dt; const off = this.ecart(v, b, goal), way = this.cap(v, b, goal); if (v.anim !== 'turn' && off > .6 && b.pause < K.turn * Math.max(.4, off / Math.PI)) { this.face(v, b, way, b.pause); this.anim(v, 'turn'); }
          this.stand(v, b, dt, v.anim === 'turn' ? 'turn' : 'listen'); return;
        }
        if (this.walk(v, b, goal, K.walk, dt)) { if (v.standing && v.path.length === 1) { this.set(v, b, 'dort'); this.anim(v, 'dort_debout'); return; } if (v.state === 'retour') this.set(v, b, 'ronde'); b.idx = (b.idx + 1) % v.path.length; b.route = []; b.pause = v.path.length > 1 ? 1.9 : 1e9; }
        return;
      }
      case 'ecoute': {
        this.stand(v, b, dt, 'listen');
        if (noise) { b.aim = { kind: 'noise', at: { ...noise }, id: '' }; this.face(v, b, noise, K.look); }
        if (b.t < (b.rush ? K.look : b.aim?.kind === 'light' ? K.listenLight : K.listenNoise)) return;
        return this.set(v, b, 'cherche');
      }
      case 'cherche': {
        if (noise) { b.aim = { kind: 'noise', at: { ...noise }, id: '' }; if (b.searching) { b.searching = false; b.t = 0; } b.repath = 0; }
        else if (heat && (b.searching || b.aim?.kind !== 'noise')) { b.aim = { kind: 'light', at: heat.at, id: heat.id }; b.searching = false; }
        const aim = b.aim; if (!aim) return this.home(v, b);
        if (aim.kind === 'light' && heat?.carried && heat.id === aim.id && dist(v.pos, aim.at) < Math.max(80, v.heat * .5)) { this.set(v, b, 'charge'); w.shakeAt(1.5, .3, v.pos); return; }
        // il regarde d'un côté, puis de l'autre, puis vers son chemin ; et il se redresse avant de le prendre
        if (b.searching) { const n = Math.floor(b.t / .85); this.stand(v, b, dt, b.t > K.search - K.las ? 'idle' : 'search'); if (n !== Math.floor((b.t - dt) / .85) && n < 4) b.body.face(huitieme((n === 3 ? this.chemin(v) : null) ?? b.sweep + (n % 2 ? .9 : -.9)), .5); if (b.t > K.search) this.home(v, b); return; }
        // un feu posé : il vient l'éteindre, d'assez près et du bon côté pour que la cloche tombe exactement dessus
        if (this.fire(aim.id)) {
          const spot = this.stance(v, aim.at); if (spot && dist(v.pos, spot) < 26) b.gaze = aim.at.x < spot.x ? Math.PI : 0; if (!this.walk(v, b, spot ?? aim.at, K.seek, dt, spot ? 3 : 24)) return;
          this.set(v, b, 'eteint'); this.turn(v, aim.at); return;
        }
        // près du but il ralentit et tâte le vide : c'est le moment de s'écarter
        const fuit = b.rush && w.hero.running;
        if (this.walk(v, b, aim.at, fuit ? this.gallop(v) : dist(v.pos, aim.at) < K.near ? K.grope : b.rush ? this.gallop(v) : K.seek, dt, 7)) { if (fuit) return; b.searching = true; b.sweep = b.body.cap; b.t = 0; b.route = []; }
        return;
      }
      case 'charge': {
        if (b.t < K.alert) { this.stand(v, b, dt, 'alert'); if (b.aim) this.face(v, b, b.aim.at, .25); return; } // l'annonce : la cloche se dresse
        if (heat?.carried) b.aim = { kind: 'light', at: heat.at, id: heat.id };
        else if (heat && !b.searching) { b.aim = { kind: 'light', at: heat.at, id: heat.id }; return this.set(v, b, 'cherche'); }
        if (noise && dh > 60 && b.aim && dist(noise, b.aim.at) > 40) { b.aim = { kind: 'noise', at: { ...noise }, id: '' }; return this.set(v, b, 'cherche'); }
        // la lumière a disparu : il termine sa course là où elle était, puis cherche
        if (!b.aim || this.walk(v, b, b.aim.at, this.gallop(v), dt, 6)) { this.set(v, b, 'cherche'); b.searching = true; b.sweep = b.body.cap; }
        return;
      }
      case 'eteint': {
        this.stand(v, b, dt, b.t < K.bowAt ? 'slam' : 'bow');
        // les derniers pixels se rattrapent pendant l'élan : le bronze tombe sur la flamme, pas à côté
        if (!b.struck && b.aim) { const s = { x: b.aim.at.x - v.facing * BLOW.x, y: b.aim.at.y - BLOW.y }; if (dist(v.pos, s) < 8) v.pos = { x: damp(v.pos.x, s.x, 9, dt), y: damp(v.pos.y, s.y, 9, dt) }; }
        if (!b.struck && b.t >= K.slamAt) {
          b.struck = true; const id = b.aim?.id ?? '', at = b.aim?.at ?? v.pos, hit = { x: v.pos.x + v.facing * BLOW.x, y: v.pos.y + BLOW.y }; w.sfx('watcher_slam', hit, { gain: .9 }); w.shakeAt(4, .35, hit); w.burst('dust', { ...hit, z: 1 }, 12);
          const f = w.flames.find(q => q.id === id); if (f) { if (!f.state.carried && f.state.lit) { f.state.lit = false; w.sfx('lantern_snuff', at); w.burst('ember', { ...f.at }, 10); } } else if (id) w.setBrazier(id, false, true);
        }
        if (b.t >= K.done) this.home(v, b);
        return;
      }
    }
  }
  /** Contact : il t'a. Immobile dans le noir, il peut passer à un mètre. Au sortir d'un souvenir, on a le temps de revenir à soi. */
  private touches(v: Watcher, d: number) {
    const w = this.w, h = w.hero; if (h.mode === 'plunge' || w.player.z > 30 || w.player.frozen || w.inEcho || w.depuisEcho < REVENIR || !w.player.visible) return false;
    const glow = w.canKindle;
    return d < K.bump || (d < K.touch && (glow || h.speed > 14));
  }
  /** Où se tenir pour frapper ce point : du côté où il est déjà, sinon de l'autre ; null si le décor l'interdit. */
  private stance(v: Watcher, at: Vec2): Vec2 | null {
    const side = v.pos.x < at.x ? -1 : 1;
    for (const s of [side, -side]) { const q = { x: at.x + s * BLOW.x, y: at.y - BLOW.y }; if (this.libre(q)) return q; } return null;
  }
  /** Pendant qu'on le prend : où en sont ses mains, parties vers la lampe, s. */
  vise(v: Watcher, t: number) { this.brain(v).body.vise = t; }
  /** Pendant l'extinction le monde est figé : lui seul se déplace, sur ses jambes, tourné vers `cap`, pour frapper juste. */
  shift(v: Watcher, to: Vec2, cap: number, dt: number) { const b = this.brain(v); v.pos = { ...to }; b.prev = { ...to }; b.body.update(dt, this.w.overVoid(to.x, to.y), cap); }
  /** Peut-on se tenir là ? */
  libre(at: Vec2) { return this.grid().free(at.x, at.y) && !this.w.overVoid(at.x, at.y); }
  private fire(id: string) { const w = this.w, f = w.flames.find(q => q.id === id); return f ? !f.state.carried && f.state.lit : w.braziers.some(b => b.id === id && b.lit); }
  /** Le premier point de sa route qui dise où il va, et de combien il doit se tourner pour le regarder. */
  private cap(v: Watcher, b: Brain, goal: Vec2) { if (!b.route.length) { b.route = this.grid().path(v.pos, goal) ?? [goal]; b.to = { ...goal }; } return b.route.find(q => dist(q, v.pos) > 12) ?? goal; }
  private ecart(v: Watcher, b: Brain, goal: Vec2) { const way = this.cap(v, b, goal); return Math.abs(swing(b.body.cap, Math.atan2(way.y - v.pos.y, way.x - v.pos.x))); }
  private pres(v: Watcher) { let i = 0; v.path.forEach((q, k) => { if (dist(q, v.pos) < dist(v.path[i]!, v.pos)) i = k; }); return i; }
  /** Le cap de son retour, s'il a du chemin à faire. */
  private chemin(v: Watcher): number | null { const q = v.path[this.pres(v)]; if (!q || dist(q, v.pos) < 12) return null; const to = this.grid().path(v.pos, q)?.find(p => dist(p, v.pos) > 12) ?? q; return Math.atan2(to.y - v.pos.y, to.x - v.pos.x); }
  private home(v: Watcher, b: Brain) { b.aim = null; this.set(v, b, 'retour'); b.demi = true; b.pause = 0; b.attention = 0; b.idx = this.pres(v); }

  // ── corps ──
  private anim(v: Watcher, a: string) { if (v.anim !== a) { v.anim = a; v.animTime = 0; } }
  private turn(v: Watcher, at: Vec2) { if (Math.abs(at.x - v.pos.x) > 4) v.facing = at.x < v.pos.x ? -1 : 1; }
  private face(v: Watcher, b: Brain, at: Vec2, seconds: number) { if (dist(v.pos, at) > 4) b.body.face(Math.atan2(at.y - v.pos.y, at.x - v.pos.x), seconds); }
  private stand(v: Watcher, b: Brain, _dt: number, a: string) { b.speed = 0; this.anim(v, a); }
  private grid() {
    const w = this.w, key = w.room.id + w.room.solids.length; if (this.nav && this.navKey === key) return this.nav;
    this.navKey = key; return (this.nav = new Nav({ w: w.room.art.w, h: w.room.art.h, solids: w.room.solids, voids: w.room.voids, r: K.body, voidCost: 4 }));
  }
  /** Avance vers `to` en contournant le décor. Vrai à l'arrivée. */
  private walk(v: Watcher, b: Brain, to: Vec2, gait: number, dt: number, near = 5): boolean {
    if (dist(v.pos, to) <= near) return true;
    b.repath -= dt;
    if (!b.to || !b.route.length || (b.repath <= 0 && dist(b.to, to) > 10)) { b.route = this.grid().path(v.pos, to) ?? []; b.to = { ...to }; b.repath = .4; if (!b.route.length) return true; }
    const wet = this.w.overVoid(v.pos.x, v.pos.y); b.speed = damp(b.speed, v.speed * gait * (wet ? K.wade : 1), gait > 2 ? 5 : 3.2, dt);
    this.anim(v, wet ? 'wade' : gait > 2 || (gait > K.seek && enCourant(gait * v.speed)) || (v.anim === 'charge' && b.speed > Math.max(60, v.speed * gait * 1.1)) /* lancé, il ralentit avant de marcher */ ? 'charge' : gait < 1 ? 'grope' : 'walk');
    // il tombe sur sa jambe, puis se hisse : la vitesse suit le pas, sa moyenne ne change pas
    let left = b.speed * dt / linger(GAITS[v.anim as keyof typeof GAITS], b.body.phase);
    while (left > 0 && b.route.length) { const q = b.route[0]!, d = dist(v.pos, q); if (d <= left) { v.pos = { ...q }; b.route.shift(); left -= d; } else { v.pos = { x: v.pos.x + ((q.x - v.pos.x) / d) * left, y: v.pos.y + ((q.y - v.pos.y) / d) * left }; left = 0; } }
    if (v.evite && (v.state === 'retour' || v.state === 'ronde')) this.tour(v, b, v.evite); else b.cote = b.serre = 0;
    if (b.route.length) return false;
    if (dist(b.to, to) > 10) { b.repath = 0; return false; }  // le but a bougé entre-temps
    return true;                                              // l'arrivée peut être dans un mur : au plus près suffit
  }
  /** Sous la cape, il ne nous a pas trouvés et reprend sa route : si elle passe sur nous, il fait le tour, du côté où il est déjà. Pas la place ? Par l'autre côté ; puis en serrant ; et sinon il passe quand même : jamais il ne reste à marcher sur place. */
  private tour(v: Watcher, b: Brain, h: Vec2) {
    const d = dist(v.pos, h); if (d > K.tour[0] + 6) { b.cote = b.serre = 0; return; } const R = K.tour[b.serre >> 1]; if (!R) return;
    while (b.route.length > 1 && dist(b.route[0]!, h) < R) b.route.shift(); const q = b.route[0]; if (!q || d >= R) return;
    if (dist(q, h) < R) { b.route = []; return; } // son but est sous nous : au plus près suffit
    const a = Math.atan2(b.prev.y - h.y, b.prev.x - h.x), pas = dist(v.pos, b.prev); b.cote ||= swing(a, Math.atan2(q.y - h.y, q.x - h.x)) < 0 ? -1 : 1;
    const n = a + (b.cote * pas) / R, at = { x: h.x + Math.cos(n) * R, y: h.y + Math.sin(n) * R }, e = dist(at, b.prev), la = e > pas ? { x: b.prev.x + ((at.x - b.prev.x) / e) * pas, y: b.prev.y + ((at.y - b.prev.y) / e) * pas } : at;
    if (this.libre(la)) v.pos = la; else { v.pos = { ...b.prev }; b.cote = -b.cote; b.serre++; }
  }
  /** Sa course vaut celle du héros : fuir en courant garde l'écart, sans jamais le creuser. */
  private gallop(v: Watcher) { return SPEED.run / Math.max(1, v.speed); }
  private felt = -9;
  /** Un pied touche. Celui qu'il ramène sous lui à l'arrêt est posé, pas jeté : un bruit sourd, sans secousse. */
  private footfall(v: Watcher, wet: boolean, foot: Landing) {
    const w = this.w, d = dist(v.pos, w.player.pos), hard = foot.kind === 'stride', rush = v.anim === 'charge'; w.sfx('watcher_step', v.pos, { rate: rush ? 1.12 : .96 + w.rand.next() * .08, ...(hard ? {} : { gain: .45 }) }); // un choc par pas, de près seulement ; quand il court, les pas se suivent trop pour que tout tremble à chaque fois
    if (hard && d < (rush ? 110 : 150)) w.camera.thud(!rush && d < 80 ? 2 : 1);
    if (hard && d < 110 && w.time - this.felt > (rush ? .5 : .3)) { this.felt = w.time; w.input.rumble((rush ? .22 : .3) * (1 - d / 110), 0, 70); }
    if (wet) { w.ripple(foot.at, 1.6); w.sfx('step_water', v.pos, { rate: .7 }); w.burst('splash', { ...foot.at, z: 2 }, 6); } else w.burst('dust', { ...foot.at, z: 1 }, hard ? 3 : 1);
  }
}
