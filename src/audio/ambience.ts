/**
 * L'AIR D'UN LIEU, à trois étages : un fond qui dérive sur plusieurs minutes, des sources posées dans le décor, des évènements rares (places.ts dit lesquels).
 * Il laisse des trous, se retient quand un veilleur écoute, et passe derrière le rideau avec tout le reste pendant un silence voulu.
 */
import type { SfxId, Vec2 } from '../core/types';
import { EXTRA } from './bank';
import { clamp, db, type Graph } from './graph';
import type { Loader } from './loader';
import { Loop, takes, type Loops } from './loops';
import { PLACES, type BedId, type Happening, type PlaceId, type Source } from './places';
import type { Voices } from './voices';

const swell = (v: number, a: number, b: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const between = (a: number, b: number) => a + Math.random() * (b - a);
/** fichiers propres à un lieu : les longs (fond, sources), puis les évènements */
export const localFiles = (p: PlaceId): string[] => { const q = PLACES[p]; return [...new Set([q.wind, q.draft, ...q.sources.map(s => s.id), ...q.events.map(e => e.id)])].filter(n => n !== 'fire').flatMap(takes); };

export class Air {
  private place: PlaceId | null = null; private beds = new Map<BedId, Loop>(); private claimed = new Set<BedId>(); private sources = new Map<Source, Loop>(); private flutter: Loop | null = null;
  // périodes sans rapport entre elles : l'ensemble ne repasse jamais par le même état
  private clock = Math.random() * 900; private phase = Array.from({ length: 5 }, () => Math.random() * 6.3) as [number, number, number, number, number];
  private due = 6; private bag: Happening[] = []; private last = ''; private when = new Map<Happening, number>(); private lull = 0; private nextLull = 0;
  private held = 1; private dip = 1; private breath = 1; private dead = 1; private speed = 0; private still = 0; private was: Vec2 | null = null;
  /** évènements joués, pour le labo */
  onEvent: ((id: string, at: Vec2) => void) | null = null;
  constructor(private g: Graph, private loader: Loader, private voices: Voices, private loops: Loops) {}

  setPlace(p: PlaceId) {
    if (p === this.place) return; const old = this.place; this.place = p; for (const v of [...this.beds.values(), ...this.sources.values()]) v.stop(1.6);
    this.beds.clear(); this.sources.clear(); this.claimed.clear(); this.bag = []; this.when.clear(); this.due = between(4, 8); this.nextLull = this.clock + between(50, 110); this.lull = 0; this.was = null; this.breath = this.dip = this.dead = 1;
    // les longs fichiers de l'ancien lieu rendent leur mémoire
    const here = localFiles(p); if (old) for (const f of localFiles(old)) if (!here.includes(f)) this.loader.drop(f); for (const f of here) void this.loader.load(f);
  }
  /** la musique vient d'être coupée (choix lourd) ou la lanterne de mourir : le lieu retient son souffle avec elle */
  gasp(left = .3) { this.dip = Math.min(this.dip, left); }
  /** ce que le décor répond à un geste */
  answer(id: SfxId) { const a = this.place && PLACES[this.place].answer; if (a && a.to === id && this.held > .6) this.voices.play(a.id, { x: a.x, y: a.y, gain: a.gain, delay: .3 }); }
  /** 0..1 : force du vent à cet instant */
  get gust(): number { const t = this.clock, [a, b, c] = this.phase; return .5 + .5 * Math.tanh(1.1 * (Math.sin(t * .113 + a) + Math.sin(t * .177 + b) + .6 * Math.sin(t * .43 + c))); }
  /** nombre de boucles qui sonnent vraiment */
  get count() { return [...this.beds.values(), ...this.sources.values(), this.flutter].filter(v => v?.sounding).length; }

  /** Rend la place laissée aux eaux et aux vents lancés par le jeu. */
  update(dt: number, tension: number): number {
    if (!this.place) return 1; const p = PLACES[this.place], ear = this.voices.ear, slow = (v: number, to: number, s: number) => v + (to - v) * (1 - Math.exp(-dt / s)); this.clock += dt;
    // un veilleur qui écoute : le lieu s'efface et l'on n'entend plus que ses propres pas. Il ne revient que lentement
    const calm = 1 - .8 * swell(tension, .38, .56); this.held = slow(this.held, calm, calm < this.held ? .7 : 3.2); this.dip = slow(this.dip, 1, 4);
    if (this.clock > this.nextLull) { this.lull = between(6, 11); this.nextLull = this.clock + between(50, 120); } this.lull = Math.max(0, this.lull - dt); this.breath = slow(this.breath, this.lull > 0 ? .38 : 1, 1.6);
    // un fond repris par le niveau reste au niveau, même s'il l'arrête : quand le vent doit tomber, rien ne vient combler
    for (const id of Object.keys(p.beds) as BedId[]) if (this.loops.bed(id) !== null) this.claimed.add(id);
    const wind = this.claimed.has('wind') ? clamp((this.loops.bed('wind') ?? 0) / .45, 0, 1.6) : 1; this.dead = slow(this.dead, wind > .02 ? 1 : 0, wind > .02 ? 2 : .25);
    const air = this.held * this.dip, here = air * this.breath * this.dead, gust = this.gust, [, , , d, e] = this.phase;

    // 1. le fond : niveau et clarté dérivent sur plusieurs minutes
    for (const [id, level] of Object.entries(p.beds) as [BedId, number][]) {
      let v = this.beds.get(id); if (this.claimed.has(id)) { v?.stop(1.2); this.beds.delete(id); continue; }
      if (!v) { const f = takes(id === 'wind' ? p.wind : id); if (!f.length) continue; this.beds.set(id, v = new Loop('', false, this.g, f, this.loader, 1.1)); }
      const drift = 2.4 * Math.sin(this.clock * (id === 'wind' ? .031 : .0427) + d) + (id === 'wind' ? 2.4 * (gust - .5) : 0); v.set({ gain: db(level + drift) * here }, ear, 2600 * 2 ** (1.6 + 1.6 * Math.sin(this.clock * .0229 + e))); v.feed();
    }
    // 2. les sources : seules celles qu'on peut entendre existent
    for (const s of p.sources) {
      const far = Math.hypot(s.x - ear.x, (s.y - ear.y) * 1.25); let v = this.sources.get(s); if (far > s.reach * 5.5) { if (v) { v.stop(.5); this.sources.delete(s); } continue; }
      if (!v) { const f = far < s.reach * 5 ? takes(s.id) : []; if (!f.length) continue; this.sources.set(s, v = new Loop('', true, this.g, f, this.loader, .5, s.reach)); }
      v.set({ x: s.x, y: s.y, rate: s.rate, gain: db(s.gain) * here * (s.wind ? (.3 + .95 * gust) * wind : 1) }, ear); v.feed();
    }
    // 3. la flamme se couche quand on marche
    const v = this.was && dt > 0 ? Math.hypot(ear.x - this.was.x, ear.y - this.was.y) / dt : 0; this.was = { x: ear.x, y: ear.y }; this.speed = slow(this.speed, v > 400 ? 0 : v, .12); this.still = this.speed > 6 ? 0 : this.still + dt;
    const flame = this.loops.flame, lean = flame ? swell(this.speed, 18, 95) : 0; this.voices.carrying = !!flame;
    if (lean > .02 && !this.flutter) { const f = takes('flamme_vent'); if (f.length) this.flutter = new Loop('', true, this.g, f, this.loader, .1, 90); }
    if (this.flutter) { if (flame) { this.flutter.set({ x: flame.x, y: flame.y, gain: (flame.gain ?? .2) * lean }, ear); this.flutter.feed(); } else { this.flutter.stop(.08); this.flutter = null; } }
    // 4. les évènements, plus fréquents quand le héros ne bouge plus
    this.due -= dt * (this.still > 4 ? 1.35 : this.speed > 6 ? .55 : 1); if (this.due <= 0) { this.due = between(...p.every); if (this.lull <= 0 && here > .5 && wind > .1) this.happen(p.events, gust); }
    return air;
  }
  /** Un sac mélangé où chaque chose a autant de jetons que son poids ; jamais deux fois la même de suite, et rien qui serait trop loin pour être entendu. */
  private happen(all: readonly Happening[], gust: number) {
    if (!this.bag.length) this.bag = all.flatMap(h => Array<Happening>(Math.max(1, Math.round(h.weight * 2))).fill(h)).sort(() => Math.random() - .5);
    const ear = this.voices.ear, i = this.bag.findIndex(h => h.id !== this.last && (!h.still || this.still > 5) && (!h.wind || gust > .45) && !(h.rare && this.clock - (this.when.get(h) ?? -1e3) < h.rare)); if (i < 0) { this.bag = []; return; }
    const h = this.bag.splice(i, 1)[0]!, reach = EXTRA[h.id].reach ?? 150, near = h.at.filter(s => Math.hypot(s.x - ear.x, (s.y - ear.y) * 1.25) < reach * 2.4); if (!near.length) { this.due = .5; return; } const s = near[Math.floor(Math.random() * near.length)]!, at = { x: s.x + between(-8, 8), y: s.y + between(-4, 4) };
    this.last = h.id; this.when.set(h, this.clock); this.voices.play(h.id, { ...at, gain: between(.5, 1.1) }); this.onEvent?.(h.id, at);
  }
}
