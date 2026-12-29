/**
 * CE QUE LES OMBRES DESSINENT, et ce qu'elles portent.
 * Le calcul coûte cher : il est étalé (un petit budget par pas, compté en coût estimé et non en temps mesuré pour rester déterministe),
 * et rien n'est recalculé tant que ni lumière ni objet n'ont bougé.
 */
import type { Light, Rect, Scene, Screen, ShadowMask, ShadowQuery } from '../core/types';
import type { ShapeId } from '../levels/api';
import { clamp, damp, inRect } from './geom';
import { bridgeCoverage, castMask, matchShape, rateShape, type MatchOptions } from './shadowmask';
import { gene, justesse, Presques, wider, type Presque, type Question } from './presque';
import type { Match } from './shadowmatch';
import { matchScene, onScreen, SCENES, type SceneId, type SceneMatch } from './shadowscene';
import { eraseBy, erasers, sunLight } from './soleil';
import { drawn, letsOut, madeBy, soundLight } from './son';
import type { GameWorld } from './index';

export type Found = Match & { light: Light };
/** Exigences d'une reconnaissance : tailles, sévérité, raccord à une échelle réelle. `loose` : rend aussi ce que personne ne reconnaîtrait (réactions intermédiaires) ; `aimed` : compte aussi l'objet encore en l'air, là où on le poserait ; `sun` : l'ombre du soleil sur un écran `sunny`, moins ce que les lampes effacent ; `sound` : le trou laissé dans le dessin du dernier coup de cloche ; `quiet` : ne fait rien trembler quand la réponse est « presque » (presque.ts). */
export type ShapeOptions = MatchOptions & { loose?: boolean; aimed?: boolean; sun?: boolean; sound?: boolean; quiet?: boolean };
export interface SceneOptions { /** multiplie les seuils, comme pour findShape */ strict?: number; /** compte aussi l'objet encore en l'air */ aimed?: boolean }
interface Best { score: number; m: Found | null; scene?: SceneMatch | null; near?: Presque | null }
/** Travail découpé en petites étapes : pour chaque lampe, projeter puis reconnaître. Chaque étape rend son coût estimé, en µs. */
interface Job { key: string; /** ce qui la périme, voir signature() */ kind: number; /** les lampes qui comptent ; absent : toutes */ near?: Near; /** ce que la question a de mobile */ salt: number; used: number; sig: number; steps: (best: Best) => (() => number)[]; queue: (() => number)[] | null; run: Best; runSig: number; out: Best; /** passe après les vraies questions, une à la fois */ low: boolean }
type Near = (l: Light) => boolean;
/** Un trait franc veut dire « c'est vrai ». Tant qu'une ombre n'est pas devenue réelle, son bord se brise et tremble ; il se calme à mesure que l'on y croit pour de bon. Un lieu peut dire autre chose (`trouble`). */
const FRANC = { de: .6, a: .95 } as const;
const incomplete = (g: { amount: number; prise: number; edge?: Edge }) => (g.prise > 0 || g.edge?.reelle || g.edge?.jauge || g.edge?.vide ? undefined : clamp((FRANC.a - g.amount) / (FRANC.a - FRANC.de), 0, 1));
/** Comment se tient le bord : voir Scene.belief. */
export type Edge = Pick<Scene['belief'][number], 'trouble' | 'pale' | 'vide' | 'jauge'> & { /** l'ombre est devenue réelle : l'encre la remplit, puis elle durcit. Un nombre : elle se tient là ces secondes, puis s'efface seule, quoi qu'en dise le lieu */ reelle?: boolean | number };
/** s qu'il lui faut pour prendre, et pour se défaire. */
const PRENDRE = .44, LACHER = .3;
/** À partir d'où elle durcit, et s que met le reflet à la parcourir. */
const SECHE = .8, LUIRE = .32;
/** Plusieurs d'un coup : s entre l'une et la suivante, de la plus proche d'une lampe à la plus loin. Seule la dernière luit. */
const SUIVRE = .1;
interface Solid { id: string; rect: Rect; floor: boolean; y: number; shadow: boolean; on: boolean }
const CELL = 2;
const moved = (a: Rect, b: Rect) => a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h;
const croise = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Budget moyen par pas, en µs. Une étape plus chère passe quand même, puis les pas suivants remboursent. */
const BUDGET = 1000;
/** Et par pas pour les réponses « presque » : elles ont le temps, le bord d'une ombre se rafraîchit bien assez trois ou quatre fois par seconde. */
const TREMBLE = 140, WIDE = 2200;
/** Relire une ombre, et y chercher un pont. */
const MATCH_COST: Partial<Record<ShapeId, number>> = { echelle: 500 }, READ = 900, BRIDGE_COST = 300;
/** Une question qu'on n'a pas posée depuis ce nombre de pas n'est plus tenue à jour. */
const ASKED = 12;

/** Ce dont dépend une réponse, en plus des lampes et des objets : l'objet encore en l'air, le soleil, le coup de cloche (qui, lui, ignore les lampes). */
const AIMED = 1, SUN = 2, SOUND = 4;

/** Empreinte d'une ombre, et de ce qu'on n'en voit pas ; 0 = rien d'ombré. */
function printOf(m: ShadowMask): number { let h = 0; const F = m.faded; for (let i = 0; i < m.bits.length; i++) if (m.bits[i] || (F && F[i])) h = (Math.imul(h ^ (i * 2 + m.bits[i]!), 16777619) ^ (h >>> 9)) + 1 | 0; return h; }

export class Beliefs {
  /** dernière lecture par question et par lampe : empreinte de l'ombre et ce qu'on y a vu */
  private read = new Map<string, { h: number; r: Match | null }>();
  private jobs = new Map<string, Job>(); private cursor = 0; private sigs: number[] = []; private credit = 0; private spare = 0; private waited = 0;
  private glows = new Map<string, { amount: number; want: number; rect: Rect; onFloor: boolean; edge?: Edge; prise: number; eclat: number; /** s avant que l'encre y entre ; NaN : à ranger parmi celles du même pas */ attend: number; /** s où elle se tient encore seule */ reste: number; /** une autre luira pour elle */ mat: boolean }>();
  readonly solids = new Map<string, Solid>(); readonly near: Presques;
  /** compte les écrans déplacés : une ombre lue sur l'un d'eux est à relire */
  moves = 0;
  constructor(private w: GameWorld) { this.near = new Presques(w); }
  clear() { this.near.clear(); this.jobs.clear(); this.read.clear(); this.seen.clear(); this.glows.clear(); this.solids.clear(); this.moves = 0; }

  // ── calcul étalé ──
  mask(q: Omit<ShadowQuery, 'objects' | 'occluders'>, aimed = false): ShadowMask { return castMask({ ...q, objects: this.w.casters(aimed), occluders: this.w.occluders }); }
  private castCost(r: Rect) { return 60 + ((r.w * r.h) / (CELL * CELL)) * .05; }

  shape(shape: ShapeId, screenId: string, rect: Rect, o: ShapeOptions = {}): Found | null {
    const s = this.w.screen(screenId), bell = o.sound ? this.w.sons.bell : null; if (!s || (o.sun && !this.sunOn(s)) || (o.sound && !bell)) return null;
    // le niveau parle en coordonnées du monde, le gabarit depuis le coin du rectangle
    const local = o.fit ? { ...o, fit: { ...o.fit, x0: o.fit.x0 - rect.x, x1: o.fit.x1 - rect.x, top: o.fit.top - rect.y } } : o;
    const key = `${shape}|${screenId}|${rect.x},${rect.y},${rect.w},${rect.h}|${JSON.stringify(o)}`, found = this.ask(key, best => {
      const read = (light: Light, project: (() => number)[], mask: () => ShadowMask) => {
        let h = 0, hit = false; const id = `${shape}|${screenId}|${rect.x},${rect.y}|${JSON.stringify(o)}|${light.id}`, last = project.pop()!;
        const keep = (r: Match | null) => { if (r && r.score > best.score) { best.score = r.score; best.m = { ...r, x: rect.x + r.x, z: rect.y + r.z, light }; } };
        return [...project,
          () => { const c = last(); // même ombre que la dernière fois (ou aucune) : inutile de la relire
            h = printOf(mask()); const old = this.read.get(id); hit = h === 0 || old?.h === h; if (hit && h) keep(old!.r); return c; },
          () => { if (hit) return 0; const r = (o.loose ? rateShape : matchShape)(mask(), shape, CELL, local); this.read.set(id, { h, r }); keep(r); return MATCH_COST[shape] ?? READ; },
        ];
      };
      if (o.sun) { const q = this.sunOnto(s, rect, o.aimed); return read(q.light, q.steps, () => q.mask!); }
      if (o.sound) { let m: ShadowMask; const q = this.soundOnto(s, rect, o.aimed); return q ? read(q.light, [() => { m = castMask(q); return this.castCost(rect); }], () => m) : []; }
      return this.lightsOn(s, rect).flatMap(light => { let m: ShadowMask; return read(light, [() => { m = this.mask({ light, target: { kind: 'wall', y: s.y, rect }, cell: CELL }, o.aimed); return this.castCost(rect); }], () => m); });
    }, (o.aimed ? AIMED : 0) | (o.sun ? SUN : 0) | (o.sound ? SOUND : 0), o.sun ? undefined : l => this.reaches(l, s, rect)).m;
    this.near.note(key, shape, s, rect, o, found !== null);
    // on ne lit que ce qui est dessiné : le front est arrivé, le trait n'est pas mort, et la réponse est bien celle de ce coup-ci
    return !bell || (found && found.light.pos === bell.pos && drawn(bell, found.x, s.y, found.z)) ? found : null;
  }

  // ── presque ──
  /** La même question sans seuil, sur un cadre plus large et à toute taille : à quel point y est-on, et qu'est-ce qui gêne ? */
  private almost(key: string, q: Question): Presque | null {
    const { shape, screen: s, o } = q, rect = wider(q.rect, s), id = 'presque|' + key;
    return this.ask(id, best => {
      const see = (mask: ShadowMask, tag: string) => { const h = printOf(mask), k = `${id}|${tag}`, old = this.read.get(k), r = !h ? null : old?.h === h ? old.r : rateShape(mask, shape, CELL); this.read.set(k, { h, r }); const m = r && { ...r, x: rect.x + r.x, z: rect.y + r.z }; return { m, k: m ? justesse(m, q) : 0, cost: !h || old?.h === h ? 20 : MATCH_COST[shape] ?? WIDE }; };
      const keep = (m: Match, k: number, dim: Presque['dim']) => { if (k > best.score) { best.score = k; best.near = { shape, screen: s.id, x: m.x, z: m.z, w: m.widthPx, h: m.heightPx, k, dim }; } };
      if (!o.sun) return this.lightsOn(s, rect).flatMap(light => { let mask: ShadowMask; return [() => { mask = this.mask({ light, target: { kind: 'wall', y: s.y, rect }, cell: CELL }); return this.castCost(rect); }, () => { const v = see(mask, light.id); if (v.m) keep(v.m, v.k, null); return v.cost; }]; });
      const sun = this.sunOnto(s, rect), [cast, ...erase] = sun.steps; let whole: ReturnType<typeof see> | null = null;
      return [cast!, () => { whole = see(sun.mask!, 'entière'); return whole.cost; }, ...erase, () => {
        const v = see(sun.mask!, 'rongée'), w = whole!; if (!w.m) return v.cost; if (w.k <= v.k + .05) { if (v.m) keep(v.m, v.k, null); return v.cost; }
        // juste sans cette lampe : on en montre ce qu'elle laisserait voir, pâli de son côté
        const l = gene(this.washers(s, rect), w.m.x, s.y, w.m.z + w.m.heightPx / 2); keep(w.m, Math.max(v.k, w.k * .6), l && { x: l.pos.x, k: clamp((w.k - v.k) / w.k, 0, 1) }); return v.cost;
      }];
    }, o.sun ? SUN : 0, o.sun ? undefined : l => this.reaches(l, s, rect), 0, true).near ?? null;
  }

  // ── image composée ──
  private seen = new Map<string, { h: number; r: SceneMatch | null }>();
  /** Plusieurs lampes, une seule image : un masque par lampe allumée devant l'écran. */
  composed(id: SceneId, screenId: string, rect: Rect, { strict = 1, aimed = false }: SceneOptions = {}): SceneMatch | null {
    const s = this.w.screen(screenId); if (!s) return null; const key = `scene|${id}|${screenId}|${rect.x},${rect.y},${rect.w},${rect.h}|${strict}|${aimed}`;
    return this.ask(key, best => {
      const lamps = this.lightsOn(s, rect).map(light => ({ light, view: { id: light.id, mask: null as unknown as ShadowMask, flame: onScreen(light.pos, s.y) } })); if (lamps.length < 2) return [];
      return [...lamps.map(({ light, view }) => () => { view.mask = this.mask({ light, target: { kind: 'wall', y: s.y, rect }, cell: CELL }, aimed); return this.castCost(rect); }), () => {
        let h = 17; for (const { view: v } of lamps) for (const n of [printOf(v.mask), Math.round(v.flame.x), Math.round(v.flame.z)]) h = Math.imul(h ^ n, 16777619) ^ (h >>> 11);
        const old = this.seen.get(key), r = old?.h === h ? old.r : matchScene(id, { rect, cell: CELL, lamps: lamps.map(q => q.view) }, strict); this.seen.set(key, { h, r }); best.scene = r; best.score = r?.score ?? 0;
        return old?.h === h ? 20 : SCENES[id].kind === 'pair' ? READ * lamps.length : READ;
      }];
    }, aimed ? AIMED : 0, l => this.reaches(l, s, rect)).scene ?? null;
  }

  // ── son ──
  /** Ce que le dernier coup de cloche projette sur cet écran, s'il l'atteint. */
  private soundOnto(s: Screen, rect: Rect, aimed = false): ShadowQuery | null {
    const w = this.w, b = w.sons.bell; if (!b) return null; const light = soundLight(b);
    return this.reaches(light, s, rect) ? { light, objects: w.casters(aimed).filter(o => !madeBy(o, b.pos)), occluders: w.occluders.filter(o => !letsOut(o, b.pos)), target: { kind: 'wall', y: s.y, rect }, cell: CELL } : null;
  }

  // ── soleil ──
  /** Le soleil frappe-t-il cet écran par derrière ? */
  private sunOn(s: Screen) { const { sunDir: d, sunColor: c } = this.w.ambience; return !!s.sunny && d.y < 0 && c[0] + c[1] + c[2] > .001; }
  /** Projection de l'ombre du soleil, puis une étape par lampe qui en efface. */
  private washers(s: Screen, rect: Rect) { const w = this.w; return erasers(w.allLights().map(l => ({ ...l, intensity: l.intensity * (w.ambience.sunWash ?? 1) })), s, rect); }
  private sunOnto(s: Screen, rect: Rect, aimed = false) {
    const w = this.w, q: { light: Light; mask: ShadowMask | null; whole: number; steps: (() => number)[] } = { light: sunLight(w.ambience.sunDir, s.y, rect), mask: null, whole: 0, steps: [] };
    q.steps = [
      () => { q.mask = this.mask({ light: q.light, target: { kind: 'wall', y: s.y, rect }, cell: CELL }, aimed); for (const b of q.mask.bits) q.whole += b; return this.castCost(rect); },
      ...this.washers(s, rect).map(l => () => { if (q.whole) eraseBy(q.mask!, l, s.y, rect, CELL, w.casters(aimed), w.occluders, w.room.screens); return q.whole ? this.castCost(rect) : 0; }),
    ];
    return q;
  }
  /** Part de l'ombre du soleil tombée dans ce rectangle qu'aucune lampe n'efface ; 0 s'il n'y en a pas. */
  sunSeen(screenId: string, rect: Rect): number {
    const s = this.w.screen(screenId); if (!s || !this.sunOn(s)) return 0;
    return this.ask(`soleil|${screenId}|${rect.x},${rect.y},${rect.w},${rect.h}`, best => {
      const q = this.sunOnto(s, rect);
      return [...q.steps, () => { let n = 0; for (const b of q.mask!.bits) n += b; best.score = q.whole ? n / q.whole : 0; return 20; }];
    }, SUN).score;
  }
  bridge(rect: Rect, dir: 'x' | 'y', id?: string): number {
    const at = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }, far = Math.max(rect.w, rect.h) / 2, near: Near = l => Math.hypot(l.pos.x - at.x, l.pos.y - at.y) < l.radius + far;
    return this.ask(`pont|${dir}|${id ?? `${rect.x},${rect.y},${rect.w},${rect.h}`}`, best => this.w.allLights().filter(l => l.castsShadow && l.intensity > .15 && near(l))
      .map(light => () => { best.score = Math.max(best.score, bridgeCoverage({ light, objects: this.w.casters(), occluders: this.w.occluders, target: { kind: 'floor', rect }, cell: CELL }, dir)); return BRIDGE_COST; }), 0, near, id ? rect.x * 7 + rect.y * 131 + rect.w * 17 + rect.h * 1031 : 0).score;
  }
  /** Lampes au sud de l'écran, assez proches pour y porter une ombre. */
  private lightsOn(s: Screen, r: Rect) {
    return this.w.allLights().filter(l => l.castsShadow && l.intensity >= .15 && this.reaches(l, s, r));
  }
  private reaches(l: Light, s: Screen, r: Rect) { const dx = Math.max(r.x - l.pos.x, 0, l.pos.x - r.x - r.w), dz = Math.max(r.y - l.pos.z, 0, l.pos.z - r.y - r.h); return l.pos.y > s.y + 4 && Math.hypot(dx, dz, l.pos.y - s.y) < l.radius; }
  private ask(key: string, steps: Job['steps'], kind = 0, near?: Near, salt = 0, low = false): Best {
    const w = this.w; let j = this.jobs.get(key); const alone = !j || w.tick - j.used > 30;
    if (!j) { j = { key, kind, salt, used: 0, sig: NaN, steps, queue: null, run: { score: 0, m: null }, runSig: 0, out: { score: 0, m: null }, low }; this.jobs.set(key, j); }
    j.used = w.tick; j.steps = steps; j.near = near; j.salt = salt; // l'écran a pu être décroché puis retendu ailleurs
    // question isolée (dans onPlace par exemple) : réponse exacte tout de suite ; question répétée à chaque pas : étalée
    if (alone && !low) { this.sigs = []; j.queue = null; if (j.sig !== this.signature(j)) while (this.advance(j) >= 0); }
    return j.out;
  }
  /** Fait une étape ; rend son coût, ou -1 quand la réponse est prête. */
  private advance(j: Job): number {
    if (!j.queue) { j.run = { score: 0, m: null }; j.runSig = this.signature(j); j.queue = j.steps(j.run); }
    const f = j.queue.shift(); if (f) return f();
    j.out = j.run; j.sig = j.runSig; j.queue = null; return -1;
  }
  /**
   * Empreinte de tout ce qui peut changer une réponse. Le fantôme a la sienne : le bouger ne relance pas les questions qui l'ignorent.
   * Une lampe trop loin pour compter n'y est pas : celle qui marche à l'autre bout du lieu ne fait rien recalculer ici.
   */
  private signature({ kind: k, near, salt }: Pick<Job, 'kind' | 'near' | 'salt'>): number {
    const w = this.w, sun = (k & SUN) > 0, bell = k & SOUND ? w.sons.bell : null; let h = this.sigs[k] ?? 0; const add = (v: number) => { h = Math.imul(h ^ Math.round(v * 2), 16777619) ^ (h >>> 11); };
    if (!h) {
      h = 17; if (bell) { add(bell.pos.x); add(bell.pos.y); add(bell.pos.z); add(w.sons.strikes); }
      if (sun) { const d = w.ambience.sunDir; add(d.x * 2e3); add(d.y * 2e3); add(d.z * 2e3); }
      add(this.moves); add(w.blocs.moves); for (const o of w.casters((k & AIMED) > 0)) { add(o.uid); add(o.pos.x); add(o.pos.y); add(o.pos.z); add(o.yaw * 3 + o.flip + (o.auSol ? 97 : 0)); } this.sigs[k] = h ||= 1;
    }
    if (!bell) for (const l of w.allLights()) if (l.castsShadow && (!near || near(l))) { add(l.pos.x); add(l.pos.y); add(l.pos.z); add(l.intensity > .15 ? l.radius / 8 : 0); if (sun) { add(l.intensity * 10); add(l.radius / 2); } }
    if (salt) add(salt); return h || 1;
  }
  update(dt: number) {
    this.sigs = []; this.near.update(dt, (key, q) => this.almost(key, q), r => this.shown(r)); const all = [...this.jobs.values()].filter(j => { const idle = this.w.tick - j.used; if (idle > 90) this.jobs.delete(j.key); return idle <= ASKED && (j.queue !== null || j.sig !== this.signature(j)); });
    const late = all.filter(j => j.low), list = all.filter(j => !j.low); this.credit = Math.min(BUDGET, this.credit + BUDGET); this.spare = Math.min(TREMBLE, this.spare + TREMBLE);
    for (let n = list.length; n > 0 && this.credit > 0; n--) {
      const j = list[this.cursor % list.length]!; let c = 0; while (c >= 0 && this.credit > 0) { c = this.advance(j); this.credit -= Math.max(20, c); } if (c < 0) this.cursor++;
    }
    // une seule à la fois, jusqu'au bout, dans un pas où les vraies questions ne travaillent guère ; ce qu'elle a coûté de trop se rembourse avant la suivante
    if (late.length && this.spare > 0 && (this.credit > BUDGET / 2 || ++this.waited > 8)) { this.waited = 0; this.spare -= Math.max(20, this.advance(late.find(j => j.queue) ?? late[this.w.tick % late.length]!)); }
    this.ranger();
    for (const [k, g] of this.glows) { if (g.reste > 0 && (g.reste -= dt) <= 0) { g.want = 0; g.edge = undefined; } g.amount = damp(g.amount, g.want, g.want > g.amount ? 5 : 7, dt); if (g.want === 0 && g.amount < .01) this.glows.delete(k);
      const reelle = !!g.edge?.reelle; if (reelle && g.attend > dt / 2) { g.attend -= dt; continue; }
      const avant = g.prise, pris = g.prise = clamp(avant + dt / (reelle ? PRENDRE : -LACHER), 0, 1); g.eclat = pris < SECHE || pris < avant ? 0 : avant < SECHE ? (g.mat ? 0 : 1) : Math.max(0, g.eclat - dt / LUIRE); }
  }
  /** Celles qui deviennent réelles au même pas : l'encre part de la lampe, et les gagne l'une après l'autre. */
  private ranger() {
    const l = [...this.glows.values()].filter(g => g.edge?.reelle && Number.isNaN(g.attend)); if (!l.length) return; const lampes = l.length > 1 ? this.w.allLights().filter(q => q.castsShadow && q.intensity > .15) : [];
    const loin = (g: typeof l[0]) => { const x = g.rect.x + g.rect.w / 2, v = g.rect.y + g.rect.h / 2, y = g.onFloor ? v : this.screenFor(g.rect)?.y ?? 0; return Math.min(1e6, ...lampes.map(q => Math.hypot(q.pos.x - x, q.pos.y - y, g.onFloor ? 0 : q.pos.z - v))); };
    // la lisière qui la laissait deviner lui passe son trait : il ne s'éteint pas pour se rallumer
    const cede = [...this.glows.values()].filter(q => q.want === 0 && !q.edge?.reelle && l.some(g => g.onFloor === q.onFloor && croise(g.rect, q.rect)));
    for (const g of l) for (const q of cede) if (croise(g.rect, q.rect)) g.amount = Math.max(g.amount, q.amount); for (const q of cede) q.amount = 0;
    l.map(g => ({ g, d: loin(g) })).sort((a, b) => a.d - b.d).forEach(({ g }, i) => { g.attend = i * SUIVRE; g.mat = i < l.length - 1; });
  }

  // ── lisière ──
  glow(id: string, amount: number, rect: Rect, onFloor: boolean, edge?: Edge) {
    const a = clamp(amount, 0, 1), r = edge?.reelle; let g = this.glows.get(id); if (!g && !a) return; if (g && g.reste > 0 && !r) return;
    if (!g) this.glows.set(id, g = { amount: 0, want: a, rect, onFloor, prise: 0, eclat: 0, attend: 0, reste: 0, mat: false });
    if (r && !g.edge?.reelle) g.attend = NaN; if (typeof r === 'number') g.reste = r; g.want = a; if (a) g.rect = rect; /* elle s'éteint où elle était */ g.onFloor = onFloor; g.edge = edge;
  }
  /** Le lieu montre-t-il déjà quelque chose là ? */
  private shown(r: Rect) { for (const g of this.glows.values()) if (!g.onFloor && g.want > 0 && croise(g.rect, r)) return true; return false; }
  scene(): Scene['belief'] { const n = this.near.glow(), l: Scene['belief'] = [...this.glows.values()].filter(g => g.amount > .01).map(g => ({ amount: g.amount, rect: g.rect, onFloor: g.onFloor, trouble: g.edge?.trouble ?? incomplete(g), pale: g.edge?.pale, vide: g.edge?.vide, jauge: g.edge?.jauge, prise: g.prise, eclat: g.eclat })); return n ? [...l, n] : l; }

  // ── matière ──
  solid(id: string, on: boolean, rect: Rect, floor: boolean, shadow: boolean, screenId?: string) {
    const w = this.w, was = this.solids.get(id), y = floor ? 0 : (screenId ? w.screen(screenId) : this.screenFor(rect))?.y ?? 0;
    this.solids.set(id, { id, rect, floor, y, shadow, on });
    if (was?.on && on && floor && moved(was.rect, rect)) { const p = w.player; if (w.hero.mode === 'walk' && !p.z && w.overVoidRaw(p.pos.x, p.pos.y) && inRect(was.rect, p.pos.x, p.pos.y, 3)) w.carry(was.rect, rect); }
    const lisiere = on ? this.glows.get('matiere:' + id) : null; if (lisiere) lisiere.rect = rect; // elle avance avec l'ombre
    if (!shadow || (was?.on ?? false) === on) return;
    this.glow('matiere:' + id, on ? 1 : 0, rect, floor, { reelle: on }); const at = { x: rect.x + rect.w / 2, y: floor ? rect.y + rect.h / 2 : y };
    w.sfx(on ? 'shadow_solid' : 'belief_break', at); if (on) w.input.rumble(.15, .4, 180);
  }
  /** Écran qui porte ce rectangle (x, z) : le plus proche du héros. */
  private screenFor(r: Rect) { const y = this.w.player.pos.y; return this.w.room.screens.filter(s => s.x0 <= r.x + r.w / 2 && s.x1 >= r.x + r.w / 2).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]; }
  corridor(x: number, y: number, pad = 0) { for (const s of this.solids.values()) if (s.on && s.floor && inRect(s.rect, x, y, pad)) return s; return null; }
  /** Montants grimpables à la verticale de x : bouts d'échelle raccordés en un seul intervalle contenant z. */
  ladder(x: number, y: number | null, z: number, slack: number): { z0: number; z1: number; y: number; cx: number } | null {
    const l = [...this.solids.values()].filter(s => s.on && !s.floor && x >= s.rect.x - slack && x <= s.rect.x + s.rect.w + slack && (y === null || Math.abs(s.y - y) < 16)).sort((a, b) => a.rect.y - b.rect.y);
    let cur: { z0: number; z1: number; y: number; cx: number } | null = null;
    for (const s of l) {
      const a = s.rect.y, b = s.rect.y + s.rect.h;
      if (cur && a <= cur.z1 + 6) cur.z1 = Math.max(cur.z1, b); else { if (cur && z >= cur.z0 - 4 && z <= cur.z1 + 4) break; cur = { z0: a, z1: b, y: s.y, cx: s.rect.x + s.rect.w / 2 }; }
    }
    return cur && z >= cur.z0 - 4 && z <= cur.z1 + 4 ? cur : null;
  }
  onShadow(z: number, x: number) { for (const s of this.solids.values()) if (s.on && s.shadow && !s.floor && x >= s.rect.x - 9 && x <= s.rect.x + s.rect.w + 9 && z >= s.rect.y && z <= s.rect.y + s.rect.h) return true; return false; }
}
