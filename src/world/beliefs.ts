/**
 * CE QUE LES OMBRES DESSINENT, et ce qu'elles portent.
 * Le calcul coûte cher : il est étalé (un petit budget par pas, compté en coût estimé et non en temps mesuré pour rester déterministe),
 * et rien n'est recalculé tant que ni lumière ni objet n'ont bougé.
 */
import type { Light, Rect, Scene, Screen, ShadowMask, ShadowQuery } from '../core/types';
import type { ShapeId } from '../levels/api';
import { clamp, damp, inRect } from './geom';
import { bridgeCoverage, castMask, matchShape, rateShape, type MatchOptions } from './shadowmask';
import type { Match } from './shadowmatch';
import type { GameWorld } from './index';

export type Found = Match & { light: Light };
/** Exigences d'une reconnaissance : tailles, sévérité, raccord à une échelle réelle. `loose` : rend aussi ce que personne ne reconnaîtrait (réactions intermédiaires) ; `aimed` : compte aussi l'objet encore en l'air, là où on le poserait. */
export type ShapeOptions = MatchOptions & { loose?: boolean; aimed?: boolean };
interface Best { score: number; m: Found | null }
/** Travail découpé en petites étapes : pour chaque lampe, projeter puis reconnaître. Chaque étape rend son coût estimé, en µs. */
interface Job { key: string; aimed: boolean; used: number; sig: number; steps: (best: Best) => (() => number)[]; queue: (() => number)[] | null; run: Best; runSig: number; out: Best }
interface Solid { id: string; rect: Rect; floor: boolean; y: number; shadow: boolean; on: boolean }
const CELL = 2;
/** Budget moyen par pas, en µs. Une étape plus chère passe quand même, puis les pas suivants remboursent. */
const BUDGET = 1000;
/** Relire une ombre, et y chercher un pont. */
const MATCH_COST: Partial<Record<ShapeId, number>> = { echelle: 500 }, READ = 900, BRIDGE_COST = 300;
/** Une question qu'on n'a pas posée depuis ce nombre de pas n'est plus tenue à jour. */
const ASKED = 12;

/** Empreinte d'une ombre ; 0 = rien d'ombré. */
function printOf(m: ShadowMask): number { let h = 0; for (let i = 0; i < m.bits.length; i++) if (m.bits[i]) h = (Math.imul(h ^ i, 16777619) ^ (h >>> 9)) + 1 | 0; return h; }

export class Beliefs {
  /** dernière lecture par question et par lampe : empreinte de l'ombre et ce qu'on y a vu */
  private read = new Map<string, { h: number; r: Match | null }>();
  private jobs = new Map<string, Job>(); private cursor = 0; private sigs = [0, 0]; private credit = 0;
  private glows = new Map<string, { amount: number; want: number; rect: Rect; onFloor: boolean }>();
  readonly solids = new Map<string, Solid>();
  constructor(private w: GameWorld) {}
  clear() { this.jobs.clear(); this.read.clear(); this.glows.clear(); this.solids.clear(); }

  // ── calcul étalé ──
  mask(q: Omit<ShadowQuery, 'objects' | 'occluders'>, aimed = false): ShadowMask { return castMask({ ...q, objects: this.w.casters(aimed), occluders: this.w.room.occluders }); }
  private castCost(r: Rect) { return 60 + ((r.w * r.h) / (CELL * CELL)) * .05; }

  shape(shape: ShapeId, screenId: string, rect: Rect, o: ShapeOptions = {}): Found | null {
    const s = this.w.screen(screenId); if (!s) return null;
    // le niveau parle en coordonnées du monde, le gabarit depuis le coin du rectangle
    const local = o.fit ? { ...o, fit: { ...o.fit, x0: o.fit.x0 - rect.x, x1: o.fit.x1 - rect.x, top: o.fit.top - rect.y } } : o;
    return this.ask(`${shape}|${screenId}|${rect.x},${rect.y},${rect.w},${rect.h}|${JSON.stringify(o)}`, best => this.lightsOn(s, rect).flatMap(light => {
      let m: ShadowMask, h = 0, hit = false; const id = `${shape}|${screenId}|${rect.x},${rect.y}|${JSON.stringify(o)}|${light.id}`;
      const keep = (r: Match | null) => { if (r && r.score > best.score) { best.score = r.score; best.m = { ...r, x: rect.x + r.x, z: rect.y + r.z, light }; } };
      return [
        () => {
          m = this.mask({ light, target: { kind: 'wall', y: s.y, rect }, cell: CELL }, o.aimed);
          // même ombre que la dernière fois (ou aucune) : inutile de la relire
          h = printOf(m); const old = this.read.get(id); hit = h === 0 || old?.h === h; if (hit && h) keep(old!.r);
          return this.castCost(rect);
        },
        () => {
          if (hit) return 0; const r = (o.loose ? rateShape : matchShape)(m, shape, CELL, local); this.read.set(id, { h, r }); keep(r); return MATCH_COST[shape] ?? READ;
        },
      ];
    }), o.aimed).m;
  }
  bridge(rect: Rect, dir: 'x' | 'y'): number {
    const at = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }, far = Math.max(rect.w, rect.h) / 2;
    return this.ask(`pont|${dir}|${rect.x},${rect.y},${rect.w},${rect.h}`, best => this.w.allLights().filter(l => l.castsShadow && l.intensity > .15 && Math.hypot(l.pos.x - at.x, l.pos.y - at.y) < l.radius + far)
      .map(light => () => { best.score = Math.max(best.score, bridgeCoverage({ light, objects: this.w.casters(), occluders: this.w.room.occluders, target: { kind: 'floor', rect }, cell: CELL }, dir)); return BRIDGE_COST; })).score;
  }
  /** Lampes au sud de l'écran, assez proches pour y porter une ombre. */
  private lightsOn(s: Screen, r: Rect) {
    return this.w.allLights().filter(l => { if (!l.castsShadow || l.intensity < .15 || l.pos.y <= s.y + 4) return false; const dx = Math.max(r.x - l.pos.x, 0, l.pos.x - r.x - r.w), dz = Math.max(r.y - l.pos.z, 0, l.pos.z - r.y - r.h); return Math.hypot(dx, dz, l.pos.y - s.y) < l.radius; });
  }
  private ask(key: string, steps: Job['steps'], aimed = false): Best {
    const w = this.w; let j = this.jobs.get(key); const alone = !j || w.tick - j.used > 30;
    if (!j) { j = { key, aimed, used: 0, sig: NaN, steps, queue: null, run: { score: 0, m: null }, runSig: 0, out: { score: 0, m: null } }; this.jobs.set(key, j); }
    j.used = w.tick;
    // question isolée (dans onPlace par exemple) : réponse exacte tout de suite ; question répétée à chaque pas : étalée
    if (alone) { this.sigs = [0, 0]; j.queue = null; if (j.sig !== this.signature(aimed)) while (this.advance(j) >= 0); }
    return j.out;
  }
  /** Fait une étape ; rend son coût, ou -1 quand la réponse est prête. */
  private advance(j: Job): number {
    if (!j.queue) { j.run = { score: 0, m: null }; j.runSig = this.signature(j.aimed); j.queue = j.steps(j.run); }
    const f = j.queue.shift(); if (f) return f();
    j.out = j.run; j.sig = j.runSig; j.queue = null; return -1;
  }
  /** Empreinte de tout ce qui peut changer une ombre. Le fantôme a la sienne : le bouger ne relance pas les questions qui l'ignorent. */
  private signature(aimed: boolean): number {
    const k = aimed ? 1 : 0; if (this.sigs[k]) return this.sigs[k]!; let h = 17; const add = (v: number) => { h = Math.imul(h ^ Math.round(v * 2), 16777619) ^ (h >>> 11); };
    for (const l of this.w.allLights()) if (l.castsShadow) { add(l.pos.x); add(l.pos.y); add(l.pos.z); add(l.intensity > .15 ? l.radius / 8 : 0); }
    for (const o of this.w.casters(aimed)) { add(o.uid); add(o.pos.x); add(o.pos.y); add(o.pos.z); add(o.yaw * 3 + o.flip); }
    return (this.sigs[k] = h || 1);
  }
  update(dt: number) {
    this.sigs = [0, 0]; const list = [...this.jobs.values()].filter(j => { const idle = this.w.tick - j.used; if (idle > 90) this.jobs.delete(j.key); return idle <= ASKED && (j.queue !== null || j.sig !== this.signature(j.aimed)); });
    this.credit = Math.min(BUDGET, this.credit + BUDGET);
    for (let n = list.length; n > 0 && this.credit > 0; n--) {
      const j = list[this.cursor % list.length]!; let c = 0; while (c >= 0 && this.credit > 0) { c = this.advance(j); this.credit -= Math.max(20, c); } if (c < 0) this.cursor++;
    }
    for (const [k, g] of this.glows) { g.amount = damp(g.amount, g.want, g.want > g.amount ? 5 : 7, dt); if (g.want === 0 && g.amount < .01) this.glows.delete(k); }
  }

  // ── lisière ──
  glow(id: string, amount: number, rect: Rect, onFloor: boolean) { const g = this.glows.get(id), a = clamp(amount, 0, 1); if (g) { g.want = a; g.rect = rect; g.onFloor = onFloor; } else if (a > 0) this.glows.set(id, { amount: 0, want: a, rect, onFloor }); }
  scene(): Scene['belief'] { return [...this.glows.values()].filter(g => g.amount > .01).map(g => ({ amount: g.amount, rect: g.rect, onFloor: g.onFloor })); }

  // ── matière ──
  solid(id: string, on: boolean, rect: Rect, floor: boolean, shadow: boolean, screenId?: string) {
    const w = this.w, was = this.solids.get(id), y = floor ? 0 : (screenId ? w.screen(screenId) : this.screenFor(rect))?.y ?? 0;
    this.solids.set(id, { id, rect, floor, y, shadow, on });
    if (!shadow || (was?.on ?? false) === on) return;
    this.glow('matiere:' + id, on ? 1 : 0, rect, floor); const at = { x: rect.x + rect.w / 2, y: floor ? rect.y + rect.h / 2 : y };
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
