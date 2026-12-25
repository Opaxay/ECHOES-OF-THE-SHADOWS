/**
 * L'AIR D'UN LIEU, à trois étages : un fond qui dérive sur plusieurs minutes, les deux sources du décor les plus présentes, des évènements rares (places.ts dit lesquels).
 * Il s'incline devant ce qui compte (voix, veilleur, ombre qui prend), se retient quand un veilleur écoute, et passe derrière le rideau avec tout le reste pendant un silence voulu.
 * Il ne baisse jamais de lui-même : un creux que rien n'explique à l'image passe pour une panne.
 */
import type { SfxId, SfxOpts, Vec2 } from '../core/types';
import { BANK, EXTRA } from './bank';
import { clamp, db, type Graph } from './graph';
import type { Loader } from './loader';
import { Loop, takes, type Loops } from './loops';
import { PLACES, type BedId, type Happening, type PlaceId, type Source } from './places';
import { hear, type Voices } from './voices';

const swell = (v: number, a: number, b: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** sources entendues à la fois ; celle qui sonne déjà garde sa place à niveau voisin */
const NEAR = 2, KEEP = 1.5;
/** secondes de calme après un son d'avant-plan avant que le décor ose un évènement */
const CALM = 4;
const between = (a: number, b: number) => a + Math.random() * (b - a);
/** fichiers propres à un lieu : les longs (fond, sources), les évènements, puis ce que le jeu n'appelle qu'ici. D'un son dont une seule prise est retenue, on ne charge que celle-là */
export const localFiles = (p: PlaceId): string[] => {
  const q = PLACES[p], own = (q.own ?? []).flatMap(n => { const f = takes(n), u = BANK[n].usual; return u?.length === 1 && n === 'great_bell' ? f.filter((_, i) => u.includes(i + 1)) : f; });
  return [...new Set([...[...new Set([q.wind, q.draft, ...q.sources.map(s => s.id), ...q.events.map(e => e.id), ...(q.shell ? [q.shell] : [])])].filter(n => n !== 'fire').flatMap(takes), ...own])];
};

export class Air {
  private place: PlaceId | null = null; private beds = new Map<BedId, Loop>(); private claimed = new Set<BedId>(); private sources = new Map<Source, Loop>();
  // périodes sans rapport entre elles : l'ensemble ne repasse jamais par le même état
  private clock = Math.random() * 900; private phase = Array.from({ length: 5 }, () => Math.random() * 6.3) as [number, number, number, number, number];
  private due = 6; private bag: Happening[] = []; private last = ''; private when = new Map<Happening, number>();
  /** le drap du lieu : `null` une fois décroché, ailleurs si on l'a retendu ; sinon là où dit places.ts */
  private sheet: Vec2 | null | undefined;
  /** l'air pris sous la petite cloche */
  private shell: Loop | null = null; private bare = false; /** plus rien que la musique */ alone = false; private solo = 1;
  private held = 1; private dip = 1; private dead = 1; private speed = 0; private still = 0; private was: Vec2 | null = null;
  /** évènements joués, pour le labo */
  onEvent: ((id: string, at: Vec2) => void) | null = null;
  constructor(private g: Graph, private loader: Loader, private voices: Voices, private loops: Loops) {}

  /** `bare` : l'air seul, sans sources ni évènements ; `slide` : il cède la place en quatre secondes, pour un décor qui change en marchant */
  setPlace(p: PlaceId, bare = false, slide = false) {
    this.sheet = undefined; if (p === this.place && bare === this.bare) return; const old = this.place; this.place = p; this.bare = bare; const same = p === old; for (const v of [...(same ? [] : this.beds.values()), ...this.sources.values()]) v.stop(slide ? 4 : 1.6);
    if (!same) this.beds.clear(); this.sources.clear(); this.claimed.clear(); this.bag = []; this.when.clear(); this.due = between(9, 16); this.was = null; this.dead = 1; if (!same) this.dip = slide ? 0 : 1; if (!PLACES[p].shell) { this.shell?.stop(.6); this.shell = null; }
    // les longs fichiers de l'ancien lieu rendent leur mémoire
    const here = localFiles(p); if (old) for (const f of localFiles(old)) if (!here.includes(f)) this.loader.drop(f); for (const f of here) void this.loader.load(f);
  }
  /** la lanterne vient de mourir : le lieu retient son souffle avec elle */
  gasp() { this.dip = 0; }
  /** ce que le décor répond à un geste, et ce qu'un geste change au décor */
  answer(id: SfxId, o?: SfxOpts) {
    // un petit linge froissé (gain faible) n'est pas ce drap-là
    const cloth = (o?.gain ?? 1) > .5 && this.place && !this.bare && PLACES[this.place].sources.find(s => s.id === 'drap_vent'), at = { x: o?.x ?? this.voices.ear.x, y: o?.y ?? this.voices.ear.y };
    if (cloth && id === 'sheet_on' && this.sheet === null) this.sheet = at; else if (cloth && id === 'sheet_off') { const c = this.sheet ?? cloth; if (Math.hypot(c.x - at.x, c.y - at.y) < 160) this.sheet = null; }
    const a = this.place && !this.bare && PLACES[this.place].answer; if (a && a.to === id && this.held > .6) this.voices.play(a.id, { x: a.x, y: a.y, gain: a.gain, delay: .3 }, true);
  }
  /** 0..1 : force du vent à cet instant */
  get gust(): number { const t = this.clock, [a, b, c] = this.phase; return .5 + .5 * Math.tanh(1.1 * (Math.sin(t * .113 + a) + Math.sin(t * .177 + b) + .6 * Math.sin(t * .43 + c))); }
  /** nombre de boucles qui sonnent vraiment */
  get count() { return [...this.beds.values(), ...this.sources.values()].filter(v => v.sounding).length; }

  /** Rend la place laissée aux eaux et aux vents lancés par le jeu. */
  update(dt: number, tension: number): number {
    if (!this.place) return 1; const p = PLACES[this.place], ear = this.voices.ear, slow = (v: number, to: number, s: number) => v + (to - v) * (1 - Math.exp(-dt / s)); this.clock += dt;
    // un veilleur qui écoute : le lieu s'efface et l'on n'entend plus que ses propres pas. Il ne revient que lentement
    const calm = 1 - .75 * swell(tension, .3, .62); this.held = slow(this.held, calm, calm < this.held ? 1.3 : 3.2); this.dip = slow(this.dip, 1, 4); this.solo = slow(this.solo, this.alone ? 0 : 1, .8);
    // un fond repris par le niveau reste au niveau, même s'il l'arrête : quand le vent doit tomber, rien ne vient combler
    for (const id of Object.keys(p.beds) as BedId[]) if (this.loops.bed(id) !== null) this.claimed.add(id);
    const wind = this.claimed.has('wind') ? clamp((this.loops.bed('wind') ?? 0) / .45, 0, 1.6) : 1; this.dead = slow(this.dead, wind > .02 ? 1 : 0, wind > .02 ? 2 : .25);
    const air = this.held * this.dip * this.solo, here = air * this.dead, gust = this.gust, [, , , d, e] = this.phase;

    // 1. le fond : niveau et clarté dérivent sur plusieurs minutes
    for (const [id, level] of Object.entries(p.beds) as [BedId, number][]) {
      let v = this.beds.get(id); if (this.claimed.has(id)) { v?.stop(1.2); this.beds.delete(id); continue; }
      if (!v) { const f = takes(id === 'wind' ? p.wind : id); if (!f.length) continue; this.beds.set(id, v = new Loop('', false, this.g, f, this.loader, 1.1)); }
      const drift = 2.4 * Math.sin(this.clock * (id === 'wind' ? .031 : .0427) + d) + (id === 'wind' ? 2.4 * (gust - .5) : 0); v.set({ gain: db(level + drift) * here }, ear, 2600 * 2 ** (1.6 + 1.6 * Math.sin(this.clock * .0229 + e))); v.feed();
    }
    // 2. les sources : seules les plus présentes existent, les autres leur laissent la place
    const spot = (s: Source): Vec2 | null => s.id === 'drap_vent' && this.sheet !== undefined ? this.sheet : s, loud = (s: Source) => { const q = spot(s), g = q ? db(s.gain) * hear(q.x - ear.x, q.y - ear.y, s.reach).gain : 0; return this.sources.has(s) ? g * KEEP : g; }, chosen = new Set((this.bare ? [] : p.sources).map(s => [s, loud(s)] as const).filter(([, g]) => g > .012).sort((a, b) => b[1] - a[1]).slice(0, NEAR).map(([s]) => s));
    for (const s of this.sources.size || !this.bare ? p.sources : []) {
      let v = this.sources.get(s); if (!chosen.has(s)) { if (v) { v.stop(1.2); this.sources.delete(s); } continue; }
      if (!v) { const f = takes(s.id); if (!f.length) continue; this.sources.set(s, v = new Loop('', true, this.g, f, this.loader, .8, s.reach)); }
      const q = spot(s)!; v.set({ x: q.x, y: q.y, rate: s.rate, gain: db(s.gain) * here * (s.wind ? (.3 + .95 * gust) * wind : 1) }, ear); v.feed();
    }
    // sous la petite cloche, l'air enfermé : là même quand le lieu retient le sien
    const k = this.g.helm; if (k && !this.shell && p.shell) this.shell = new Loop('', false, this.g, takes(p.shell), this.loader, .15); this.shell?.set({ gain: db(-9) * k * this.solo }, ear); this.shell?.feed();
    const v = this.was && dt > 0 ? Math.hypot(ear.x - this.was.x, ear.y - this.was.y) / dt : 0; this.was = { x: ear.x, y: ear.y }; this.speed = slow(this.speed, v > 400 ? 0 : v, .12); this.still = this.speed > 6 ? 0 : this.still + dt;
    this.voices.carrying = !!this.loops.flame;
    // 3. les évènements : un seul à la fois, et jamais sur ce qui compte
    this.due -= dt; if (this.due <= 0) { if (this.voices.calm < CALM) this.due = 1.5; else { this.due = between(...p.every); if (here > .5 && wind > .1 && !this.bare) this.happen(p.events, gust); } }
    return air;
  }
  /** Un sac mélangé où chaque chose a autant de jetons que son poids ; jamais deux fois la même de suite, et rien qui serait trop loin pour être entendu. */
  private happen(all: readonly Happening[], gust: number) {
    if (!this.bag.length) this.bag = all.flatMap(h => Array<Happening>(Math.max(1, Math.round(h.weight * 2))).fill(h)).sort(() => Math.random() - .5);
    const ear = this.voices.ear, i = this.bag.findIndex(h => h.id !== this.last && (!h.still || this.still > 5) && (!h.wind || gust > .45) && !(h.rare && this.clock - (this.when.get(h) ?? -1e3) < h.rare)); if (i < 0) { this.bag = []; return; }
    const h = this.bag.splice(i, 1)[0]!, spots = h.id === 'drap_claque' && this.sheet !== undefined ? this.sheet ? [this.sheet] : [] : h.at, reach = EXTRA[h.id].reach ?? 150, near = spots.filter(s => Math.hypot(s.x - ear.x, (s.y - ear.y) * 1.25) < reach * 2.4); if (!near.length) { this.due = .5; return; } const s = near[Math.floor(Math.random() * near.length)]!, at = { x: s.x + between(-8, 8), y: s.y + between(-4, 4) };
    this.last = h.id; this.when.set(h, this.clock); this.voices.play(h.id, { ...at, gain: between(.5, 1.1) }); this.onEvent?.(h.id, at);
  }
}
