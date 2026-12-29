/**
 * CE QUE LE RENDU REÇOIT : six lumières, seize blocs qui font de l'ombre. Une salle peut en avoir bien plus.
 * On garde ce qui compte pour l'image, et le choix tient bon : une lumière cède sa place en s'éteignant doucement avant que l'autre ne se lève, rien ne clignote.
 * Le calcul des énigmes, lui, voit toujours toutes les lumières et tous les blocs.
 */
import { VIEW_H, VIEW_W, type Light, type Occluder, type Vec2, type Vec3 } from '../core/types';
import type { Watcher } from '../levels/api';
import { clamp } from './geom';
import type { GameWorld } from './index';

export const MAX_LIGHTS = 6;
const MAX_BLOCKS = 16;
/** Temps d'un relais, s. Avantage de ce qui est déjà choisi : il ne perd sa place que contre bien mieux que lui. */
const RELAY = .5, HOLD = 1.3;
/** Au-delà de ce déplacement en un pas, la caméra a coupé : le choix se refait d'un coup, personne ne peut voir de relais. */
const CUT = 60;

/** Écart d'un point du monde à l'image, px ; 0 dedans. */
const off = (cam: Vec2, x: number, y: number) => Math.hypot(Math.max(cam.x - x, 0, x - cam.x - VIEW_W), Math.max(cam.y - y, 0, y - cam.y - VIEW_H));
/** Ce que cette lumière apporte à l'image : sa force là où elle la touche, un peu plus si elle en est proche du milieu ou si elle fait des ombres. */
function worth(l: Light, cam: Vec2): number {
  const y = l.pos.y - l.pos.z * .5, d = off(cam, l.pos.x, y), k = clamp(1 - d / Math.max(1, l.radius), 0, 1), mid = Math.hypot(l.pos.x - cam.x - VIEW_W / 2, y - cam.y - VIEW_H / 2);
  return l.intensity * k * k * (.35 + l.radius / 200) * (l.castsShadow ? 1.25 : 1) * (1.2 - Math.min(.5, mid / 700));
}
const near = (o: Occluder, x: number, y: number) => (o.kind === 'box' ? Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.y0 - y, 0, y - o.y1)) : Math.max(0, Math.hypot(o.x - x, o.y - y) - o.r));
const heart = (o: Occluder): Vec2 => (o.kind === 'box' ? { x: (o.x0 + o.x1) / 2, y: (o.y0 + o.y1) / 2 } : { x: o.x, y: o.y });
/** L'ombre que ce bloc jette depuis cette source : sa noirceur si une part en tombe dans l'image, 0 sinon. */
function shades(o: Occluder, at: Vec3, radius: number, power: number, cam: Vec2): number {
  const d = near(o, at.x, at.y); if (d >= radius) return 0; const c = heart(o), dx = c.x - at.x, dy = c.y - at.y, l = Math.hypot(dx, dy) || 1;
  // l'ombre part du bloc et file jusqu'au bout de la lumière ; sur un mur au nord elle monte d'autant
  for (const k of [0, .25, .6, 1]) { const e = (radius - d) * k; if (off(cam, c.x + dx / l * e, c.y + dy / l * e) < 40) return power * (1 - d / radius) ** 2; } return 0;
}

export class Choix {
  /** part de chaque lumière qui a une place, 0..1 */
  private lamps = new Map<string, number>(); private known = new Set<string>();
  private kept = new Set<Occluder>(); private bodies = new Map<Watcher, Extract<Occluder, { kind: 'cyl' }>>(); private last: Vec2 | null = null;
  constructor(private w: GameWorld) {}
  /** Entrée dans un lieu : tout est choisi d'emblée. */
  reset() { this.lamps.clear(); this.known.clear(); this.kept.clear(); this.bodies.clear(); this.last = null; this.update(0); }

  update(dt: number) {
    const cam = this.w.camera.pos, cut = !this.last || Math.hypot(cam.x - this.last.x, cam.y - this.last.y) > CUT; this.last = { ...cam };
    this.pick(dt, cam, cut); this.block(cam);
  }

  private pick(dt: number, cam: Vec2, cut: boolean) {
    const all = this.w.collectLights(true), key = name(), named = all.map(l => ({ id: key(l), l })), on = this.lamps, ids = new Set(named.map(q => q.id));
    for (const id of on.keys()) if (!ids.has(id)) on.delete(id);
    if (all.length <= MAX_LIGHTS) { for (const { id } of named) on.set(id, cut || !this.known.has(id) ? 1 : Math.min(1, (on.get(id) ?? 0) + dt / RELAY)); this.known = ids; return; }
    const rank = named.map(({ id, l }) => ({ id, v: l.id === 'lanterne' || l.id.startsWith('lampe:') ? 1e9 : l.vive ? 1e6 : worth(l, cam) * (on.has(id) ? HOLD : 1) + 1e-6 * l.intensity })).sort((a, b) => b.v - a.v), chosen = rank.slice(0, MAX_LIGHTS);
    if (cut) { on.clear(); for (const q of chosen) on.set(q.id, 1); this.known = ids; return; }
    const good = new Set(chosen.map(q => q.id)), v = new Map(rank.map(q => [q.id, q.v]));
    for (const [id, k] of on) { const n = clamp(k + (good.has(id) ? dt : -dt) / RELAY, 0, 1); if (n > 0 && (good.has(id) || v.get(id)! > 1e-3)) on.set(id, n); else on.delete(id); } // ce qui n'éclaire plus l'image s'en va tout de suite
    // née d'un geste : la moins utile lui cède sa place d'un coup. En attendant le relais, elle se levait une seconde après son bruit, et semblait s'allumer toute seule
    for (const { id, l } of named) if (l.vive && !on.has(id)) { if (on.size >= MAX_LIGHTS) { const cede = [...on.keys()].filter(q => !(v.get(q)! >= 1e6)).sort((a, b) => v.get(a)! - v.get(b)!)[0]; if (!cede) continue; on.delete(cede); } on.set(id, 1); }
    for (const { id, v: worthy } of chosen) if (!on.has(id) && on.size < MAX_LIGHTS) on.set(id, this.known.has(id) && worthy > 1e-3 ? .001 : 1);
    this.known = ids;
  }
  /** Les lumières qui ont une place, à leur force du moment. */
  lights(all: Light[]): Light[] {
    const key = name(), out: Light[] = []; for (const l of all) { const k = this.lamps.get(key(l)) ?? (this.lamps.size < MAX_LIGHTS && all.length <= MAX_LIGHTS ? 1 : 0); if (k > 0) out.push(k < 1 ? { ...l, intensity: l.intensity * k * k * (3 - 2 * k) } : l); } return out.slice(0, MAX_LIGHTS);
  }

  /** Un dormeur debout fait partie du décor : un seul bloc suffit, ils peuvent être vingt dans la salle. */
  private body(v: Watcher): Occluder {
    let o = this.bodies.get(v); if (!o) this.bodies.set(v, o = { kind: 'cyl', x: 0, y: 0, r: 10, z0: 0, z1: 60 }); const g = v.anim.startsWith('chevet_') ? 1 : 0; /* à genoux : bas, et tout le poids derrière ses mains */ o.x = v.pos.x; o.y = v.pos.y + 9 * g; o.z1 = g ? 30 : v.anim.startsWith('sonneur') ? 46 : 60; return o; // le même bloc quand il se déplace : il garde sa place
  }
  /** en plein soleil tout fait de l'ombre, et loin : le rendu en accepte le double */
  get max() { return this.w.sunHurts || this.w.carriedSun ? MAX_BLOCKS * 2 : MAX_BLOCKS; }
  private block(cam: Vec2) {
    const w = this.w, max = this.max, all: Occluder[] = [...w.occluders, ...w.watchers.filter(still).map(v => this.body(v))]; if (all.length <= max) { this.kept = new Set(all); return; }
    const p = w.player.pos, sound = w.casque.k > 0, from = w.collectLights(true).flatMap(l => (l.castsShadow && (this.lamps.size === 0 || worth(l, cam) > 0) ? [{ at: l.pos, r: l.radius, k: l.intensity }] : []));
    const d = w.ambience.sunDir, plein = w.sunHurts > 0 && d.z > 0;
    /** au soleil : la bande de sol que ce bloc assombrit, si une part en est dans l'image */
    const couche = (o: Occluder) => { const c = heart(o), l = Math.min(900, o.z1 / d.z * Math.hypot(d.x, d.y)), n = Math.hypot(d.x, d.y) || 1; for (const k of [0, .25, .5, .75, 1]) if (off(cam, c.x - d.x / n * l * k, c.y - d.y / n * l * k) < 30) return .3 + Math.min(.6, l / 600); return 0; };
    // sous la cloche, la lampe c'est lui ; et les derniers bruits
    if (sound) for (const q of w.sons.waves) from.push({ at: q.pos, r: q.reach, k: q.power });
    const value = (o: Occluder) => { if (w.blocs.has(o)) return 9; let m = plein ? couche(o) : 0; for (const f of from) m = Math.max(m, shades(o, f.at, f.r, f.k, cam)); const c = heart(o); return (m + .02 / (1 + near(o, p.x, p.y) / 60) + (off(cam, c.x, c.y) < 30 ? .01 : 0)) * (this.kept.has(o) ? HOLD : 1); };
    this.kept = new Set(all.map(o => ({ o, v: value(o) })).sort((a, b) => b.v - a.v).slice(0, max).map(q => q.o));
  }
  /** Les blocs choisis, du plus utile au moins utile ; `room` : places restantes. */
  blocks(room: number): Occluder[] { const l = [...this.kept]; return l.length > room ? l.slice(0, room) : l; }
}
/** Il dort debout, ou un script déplace ce dormeur : il ne menace personne. */
export const still = (v: Watcher) => !!v.standing && (v.state === 'dort' || v.state === 'script');
/** Nom unique : deux lumières d'un lieu peuvent porter le même. */
function name() { const n = new Map<string, number>(); return (l: Light) => { const i = n.get(l.id) ?? 0; n.set(l.id, i + 1); return i ? `${l.id}#${i}` : l.id; }; }
