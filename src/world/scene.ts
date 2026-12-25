/** Compose ce que le rendu doit dessiner. Lit le monde, ne le modifie jamais. `a` = fraction du pas en cours (écrans à plus de 60 Hz). */
import { VIEW_H, VIEW_W, type DrawSprite, type Frame, type Light, type Occluder, type PlacedObject, type RGB, type Scene, type Surface, type Vec2 } from '../core/types';
import type { CharFrame, CharSet } from '../art/chars';
import { voxelFrame } from '../art/voxsprite';
import { clamp, lerp } from './geom';
import { shapeOf } from './items';
import type { GameWorld } from './index';
import type { Watcher } from '../levels/api';

const mix2 = (p: Vec2, q: Vec2, a: number): Vec2 => ({ x: lerp(p.x, q.x, a), y: lerp(p.y, q.y, a) });
const blank = (w: number, h: number): Surface => { const p = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }); return { albedo: p(), geo: p(), mat: p() }; };
/** Petit dessin en caractères : '.' vide, sinon une clé de la palette. up : couché au sol. */
function glyph(rows: string[], pal: Record<string, RGB>, emit: number, o: { up?: boolean; wet?: number } = {}): Frame {
  const w = rows[0]!.length, h = rows.length, s = blank(w, h);
  rows.forEach((r, y) => [...r].forEach((c, x) => { const k = pal[c]; if (!k) return; const i = (y * w + x) * 4; s.albedo.data.set([k[0] * 255, k[1] * 255, k[2] * 255, 255], i); s.geo.data.set([128, o.up ? 255 : 128, o.up ? 0 : h - 1 - y, 255], i); s.mat.data.set([emit * 255, (o.wet ?? 0) * 255, 0, 255], i); }));
  return { surface: s, ax: w >> 1, ay: h - 1 };
}
const SPARK = glyph(['..a..', '.a.a.', 'a...a', '.a.a.', '..a..'], { a: [1, .72, .3] }, 1);
const PRINT_H = glyph(['aa', 'aa'], { a: [.1, .12, .2] }, 0, { up: true, wet: 1 }), PRINT_V = glyph(['a', 'a', 'a'], { a: [.1, .12, .2] }, 0, { up: true, wet: 1 });

const rims = new WeakMap<Frame, Frame>();
/** Lisière d'un pixel autour d'un sprite. */
function rim(f: Frame): Frame {
  let r = rims.get(f); if (r) return r; const a = f.surface.albedo, w = a.w + 2, h = a.h + 2, s = blank(w, h), solid = (x: number, y: number) => x >= 0 && y >= 0 && x < a.w && y < a.h && a.data[(y * a.w + x) * 4 + 3]! > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x - 1, Y = y - 1; if (solid(X, Y) || !(solid(X - 1, Y) || solid(X + 1, Y) || solid(X, Y - 1) || solid(X, Y + 1))) continue; const i = (y * w + x) * 4; s.albedo.data.set([200, 244, 244, 255], i); s.geo.data.set([128, 128, Math.max(0, f.ay - Y), 255], i); s.mat.data.set([90, 0, 0, 255], i); }
  r = { surface: s, ax: f.ax + 1, ay: f.ay + 1 }; rims.set(f, r); return r;
}

/** Image d'un clip orienté. `cycle` : avancée dans la boucle (pas calés sur la distance) ; sinon `seconds` depuis le début. */
function clipFrame(set: CharSet, name: string, cycle: number | null, seconds: number): CharFrame | null {
  const c = set[name], len = c?.frames.length; if (!c || !len) return null;
  return c.frames[cycle !== null ? ((Math.round(cycle * len) % len) + len) % len : c.loop ? Math.floor(seconds * c.fps) % len : Math.min(len - 1, Math.floor(seconds * c.fps))]!;
}
/** Le géant en trois cylindres (robe, épaules, cloche) : les sprites n'ont pas d'ombre, et la sienne doit se voir venir sur les murs. */
const giant = (v: Watcher, at: Vec2, cap: number): Occluder[] => { const x = Math.cos(cap), y = Math.sin(cap) * .5; return v.anim === 'sleep' ? [{ kind: 'cyl', x: at.x, y: at.y, r: 12, z0: 0, z1: 32 }] : [
  { kind: 'cyl', x: at.x, y: at.y, r: 8, z0: 0, z1: 40 }, { kind: 'cyl', x: at.x + x * 3, y: at.y + y * 3, r: 10, z0: 34, z1: 48 }, { kind: 'cyl', x: at.x + x * 9, y: at.y + y * 9, r: 7, z0: 46, z1: 66 },
]; };
const sunken = new WeakMap<Frame, Frame[]>();
/** La même image, enfoncée de `depth` px dans l'eau : ce qui passe sous la surface disparaît. */
function sunk(f: Frame, depth: number): Frame {
  if (!depth) return f; let l = sunken.get(f); if (!l) sunken.set(f, (l = [])); if (l[depth]) return l[depth]!;
  const { albedo: a, geo: g, mat: m } = f.surface, s = blank(a.w, a.h); for (const [p, q] of [[a, s.albedo], [g, s.geo], [m, s.mat]] as const) q.data.set(p.data);
  for (let i = 0; i < g.data.length; i += 4) { if (g.data[i + 2]! < depth) s.albedo.data[i + 3] = 0; else s.geo.data[i + 2] = g.data[i + 2]! - depth; }
  return (l[depth] = { surface: s, ax: f.ax, ay: f.ay - depth });
}

export function buildScene(w: GameWorld, a: number): Scene {
  const p = w.player, h = w.hero, at = mix2(h.prev, p.pos, a), z = lerp(h.prevZ, p.z, a), { cam, hero: on } = w.camera.grid(mix2(w.camera.prev, w.camera.pos, a), at, z), sprites: DrawSprite[] = [], models = w.models;
  const vox = (o: { model: PlacedObject['model']; yaw: number; flip: 0 | 1 | 2 }) => { const m = models[o.model]; return m ? voxelFrame(m, o.yaw, o.flip) : null; };

  // ── objets : ceux de la vue d'abord (16 au plus pour le rendu) ──
  const mid = { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H / 2 }, ghost = w.hand.ghost, item = w.hand.item, dark = w.snuffing.dark;
  let objects = w.objects.filter(o => o.visible || o.castsShadow);
  if (objects.length > 14) objects = objects.map(o => ({ o, d: Math.hypot(o.pos.x - mid.x, (o.pos.y - mid.y) * 1.3) })).sort((u, v) => u.d - v.d).slice(0, 14).map(q => q.o);
  objects = objects.map(o => { const up = w.lifts.get(o.uid); return up ? { ...o, pos: { ...o.pos, z: o.pos.z + up } } : o; });

  // ── fantôme : l'objet là où on le poserait. Devant une lanterne posée, c'est sa seule ombre, et elle compte (Hand.held) ──
  if (ghost && item) {
    const { yaw, flip } = w.hand.pose[p.slot]!, f = vox({ model: item, yaw, flip }), s = w.hand.shown, q = w.hand.prevShown ?? s, pos = s && q ? { ...mix2(q, s, a), z: lerp(q.z, s.z, a) } : { x: ghost.x, y: ghost.y, z: ghost.z };
    const aimed = w.hand.aimed(); if (aimed) objects.push({ ...aimed, pos, visible: false });
    if (f) { sprites.push({ frame: f, x: pos.x, y: pos.y, z: pos.z, alpha: ghost.ok ? .72 : .3, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok) sprites.push({ frame: rim(f), x: pos.x, y: pos.y, z: pos.z, alpha: .8 }); }
  }
  // ── objet tenu : il se voit dans la main, son ombre est celle du fantôme quand il y en a un ──
  const held = w.hand.carried();
  if (held) { const pos = { x: at.x + held.pos.x - p.pos.x, y: at.y + held.pos.y - p.pos.y, z: held.pos.z }, f = vox(held); if (f) sprites.push({ frame: f, x: on.x + Math.round(held.pos.x - p.pos.x), y: on.y + Math.round(held.pos.y - p.pos.y), z: held.pos.z }); if (!ghost?.ok) objects.push({ ...held, pos, visible: false }); }
  // ── ce qui se ramasse se distingue du décor peint : une lisière froide, à peine là, quand on passe à côté ──
  if (!w.inSnuff && !w.inEcho && !p.frozen) for (const o of w.objects) { if (!w.pickable(o)) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y), f = d < 92 && (w.hand.target?.kind !== 'object' || w.hand.target.uid !== o.uid) ? vox(o) : null; if (f) sprites.push({ frame: rim(f), x: o.pos.x, y: o.pos.y, z: o.pos.z + (w.lifts.get(o.uid) ?? 0), alpha: clamp((92 - d) / 40, 0, 1) * (.3 + .06 * Math.sin(w.time * 2.2 + o.uid)) }); }
  // ── cible ──
  const t = w.hand.target;
  if (t && !w.inSnuff) {
    const o = t.kind === 'object' ? w.object(t.uid) : t.kind === 'brazier' ? w.objects.find(q => { const b = w.braziers.find(k => k.id === t.id); return b && q.model === (b.model ?? 'brasero') && q.pos.x === b.pos.x && q.pos.y === b.pos.y; }) : null;
    const f = o && vox(o); if (o && f) sprites.push({ frame: rim(f), x: o.pos.x, y: o.pos.y, z: o.pos.z + (w.lifts.get(o.uid) ?? 0), alpha: .8 + .2 * Math.sin(w.time * 5) });
    if (t.kind === 'hotspot') { const k = w.hotspots.find(q => q.id === t.id); if (k) sprites.push({ frame: SPARK, x: k.x, y: k.y + 1, z: p.z + 34 + Math.round(Math.sin(w.time * 3)) }); }
  }
  for (const f of w.hand.flights) { const k = f.t * f.t * (3 - 2 * f.t), fr = vox(f); if (fr) sprites.push({ frame: fr, x: lerp(f.from.x, at.x, k), y: lerp(f.from.y, at.y + 1, k), z: lerp(f.from.z, z + 12, k) + Math.sin(f.t * Math.PI) * 9, alpha: 1 - k * .5 }); }

  // ── traces d'eau ──
  for (const q of h.prints) sprites.push({ frame: q.facing === 'n' || q.facing === 's' ? PRINT_V : PRINT_H, x: q.x, y: q.y, alpha: clamp(1 - q.t / 5, 0, 1) * .9 });

  // ── personnages ──
  const c = w.chars;
  if (c) {
    if (p.visible) { const stride = h.clip.startsWith('run') && c.hero.leg_run_0 ? 'leg_run_' : 'leg_'; for (const l of h.legs) { const f = clipFrame(c.hero, `${stride}${l.heading}`, l.cycle, 0); if (f) sprites.push({ frame: f, ...l.at, z, flipX: l.flip }); } const clip = c.hero[h.clip], n = clip?.frames.length ?? 0, fr = clip?.frames[Math.max(0, Math.min(n - 1, h.frame))]; if (fr) sprites.push({ frame: fr, x: on.x, y: on.y, z, through: true }); }
    const l = w.lantern; if (!l.carried && !h.letting) { const f = clipFrame(c.hero, l.lit ? 'lantern_lit' : 'lantern_out', null, w.time); if (f) sprites.push({ frame: f, ...l.pos }); }
    for (const v of w.watchers) {
      const pos = mix2(w.watcherAI.prevOf(v), v.pos, a), o = w.watcherAI.look(v), wet = Math.round(o.sink / 2) * 2;
      for (const l of o.legs) { const f = clipFrame(c.veilleur, l.clip, l.cycle, 0), s = l.sole !== null && !wet ? c.veilleur.shade?.frames[l.sole] : null; if (s) sprites.push({ frame: s, ...l.at }); if (f) sprites.push({ frame: sunk(f, wet), ...l.at, z: l.z, flipX: l.flip }); }
      const f = clipFrame(c.veilleur, o.clip, o.cycle, o.time); if (f) sprites.push({ frame: sunk(f, wet), x: pos.x, y: pos.y });
    }
    const k = w.crowBird;
    if (k.alive) {
      const f = clipFrame(c.corbeau, `${k.clip}${k.carrying === 'bronze' && k.clip !== 'drop' ? '_item' : ''}_${k.facing === 1 ? 'e' : 'w'}`, null, k.phase); if (f) sprites.push({ frame: f, x: k.x, y: k.y, z: k.z });
      // au bec : l'objet pend sous la pointe
      if (k.carrying && k.carrying !== 'bronze') { const g = vox({ model: k.carrying, yaw: 0, flip: 0 }), s = shapeOf(models, k.carrying, 0), b = f?.hand ?? { x: k.facing * 9, y: 1, z: 8 }; if (g) sprites.push({ frame: g, x: k.x + b.x, y: k.y + b.y + 1, z: Math.max(0, k.z + b.z - s.height * .7) }); }
    }
  }
  sprites.push(...w.extraSprites);

  // ── lumières : la lanterne, puis ce qui éclaire le plus l'image ──
  let lights = w.collectLights(true).map((l): Light => (l.id === 'lanterne' ? { ...l, pos: { ...mix2(w.lamp.prevShown, w.lamp.shown, a), z: lerp(w.lamp.prevShown.z, w.lamp.shown.z, a) } } : dark ? { ...l, intensity: l.intensity * (1 - dark) } : l));
  if (lights.length > 6) { const out = (l: Light) => (l.id === 'lanterne' ? -1e9 : Math.hypot(Math.max(cam.x - l.pos.x, 0, l.pos.x - cam.x - VIEW_W), Math.max(cam.y - l.pos.y + l.pos.z, 0, l.pos.y - l.pos.z - cam.y - VIEW_H)) - l.radius * l.intensity + Math.hypot(l.pos.x - mid.x, l.pos.y - mid.y) * .1); lights = lights.sort((u, v) => out(u) - out(v)).slice(0, 6); }
  const ember = w.snuffing.ember, particles = [...w.particles];
  if (ember > .02) { const e = w.lamp.shown; particles.push({ x: e.x, y: e.y, z: e.z, size: ember > .5 ? 2 : 1, color: [1, .5, .16], alpha: ember, glow: 1 }); const glow: Light = { id: 'braise', pos: e, radius: 22, color: [1, .42, .14], intensity: ember * .55, flicker: 1, castsShadow: false }; lights = [glow, ...lights].slice(0, 6); }

  const am = w.ambience, k = 1 - dark, dim = (c3: RGB): RGB => [c3[0] * k, c3[1] * k, c3[2] * k];
  const ambience = dark ? { ...am, ambient: dim(am.ambient), ambientGround: dim(am.ambientGround), sunColor: dim(am.sunColor), fog: dim(am.fog), shafts: am.shafts.map(s => ({ ...s, strength: s.strength * k })) } : am;
  const post = { ...w.post, fade: Math.max(w.post.fade, w.heroFade), shake: w.post.shake + w.camera.shakePower, jolt: w.camera.jolt };
  // seize blocs au plus : ceux qui touchent l'image
  const far = (o: Occluder) => (o.kind === 'box' ? Math.hypot(Math.max(o.x0 - at.x, 0, at.x - o.x1), Math.max(o.y0 - at.y, 0, at.y - o.y1)) : Math.hypot(o.x - at.x, o.y - at.y) - o.r);
  const giants = c && !dark ? w.watchers.filter(v => v.pos.x > cam.x - 60 && v.pos.x < cam.x + VIEW_W + 60 && v.pos.y > cam.y - 60 && v.pos.y < cam.y + VIEW_H + 90).slice(0, 3).flatMap(v => giant(v, mix2(w.watcherAI.prevOf(v), v.pos, a), w.watcherAI.look(v).cap)) : [];
  let occluders = w.room.occluders; const room = 16 - giants.length; if (occluders.length > room) occluders = [...occluders].sort((u, v) => far(u) - far(v)).slice(0, room); if (giants.length) occluders = [...occluders, ...giants];
  return { roomId: w.room.id, cam, time: w.clock, ambience, lights, objects, occluders, screens: w.room.screens, sprites, puppets: dark > .98 ? [] : [...w.puppets.values()], particles, belief: w.beliefs.scene().slice(0, 8), heroShadow: { ...w.heroShadow(), pos: at }, post };
}
