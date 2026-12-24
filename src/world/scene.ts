/** Compose ce que le rendu doit dessiner. Lit le monde, ne le modifie jamais. `a` = fraction du pas en cours (écrans à plus de 60 Hz). */
import { VIEW_H, VIEW_W, type DrawSprite, type Frame, type Light, type PlacedObject, type RGB, type Scene, type SpriteSet, type Surface, type Vec2 } from '../core/types';
import { voxelFrame } from '../art/voxsprite';
import { clamp, lerp } from './geom';
import { shapeOf } from './items';
import type { GameWorld } from './index';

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
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x - 1, Y = y - 1; if (solid(X, Y) || !(solid(X - 1, Y) || solid(X + 1, Y) || solid(X, Y - 1) || solid(X, Y + 1))) continue; const i = (y * w + x) * 4; s.albedo.data.set([200, 244, 244, 255], i); s.geo.data.set([128, 128, Math.max(0, f.ay - Y), 255], i); s.mat.data.set([150, 0, 0, 255], i); }
  r = { surface: s, ax: f.ax + 1, ay: f.ay + 1 }; rims.set(f, r); return r;
}

/** Image d'un clip, avec repli sur les noms voisins. Sans clip vers l'ouest, on retourne celui de l'est. */
export function clipFrame(set: SpriteSet, names: string[], dir: 'e' | 'w' | null, cyclePhase: number | null, seconds: number): { frame: Frame; flipX: boolean } | null {
  for (const n of names) for (const [k, flipX] of dir ? [[`${n}_${dir}`, false], [`${n}_e`, dir === 'w'], [n, dir === 'w']] as const : [[n, false]] as const) {
    const c = set[k]; if (!c?.frames.length) continue; const len = c.frames.length;
    const f = cyclePhase !== null ? Math.floor((cyclePhase % 1) * len) : c.loop ? Math.floor(seconds * c.fps) % len : Math.min(len - 1, Math.floor(seconds * c.fps));
    return { frame: c.frames[f]!, flipX };
  }
  return null;
}
const WATCHER_CLIPS: Record<string, string[]> = { idle: ['idle'], listen: ['listen', 'ecoute', 'idle'], search: ['search', 'cherche', 'listen', 'idle'], walk: ['walk'], charge: ['charge', 'run', 'walk'], slam: ['slam', 'snuff', 'eteint', 'idle'], bow: ['bow', 'salut', 'idle'] };

export function buildScene(w: GameWorld, a: number): Scene {
  const p = w.player, h = w.hero, cam = mix2(w.camera.prev, w.camera.pos, a), at = mix2(h.prev, p.pos, a), z = lerp(h.prevZ, p.z, a), sprites: DrawSprite[] = [], models = w.models;
  const vox = (o: { model: PlacedObject['model']; yaw: number; flip: 0 | 1 | 2 }) => { const m = models[o.model]; return m ? voxelFrame(m, o.yaw, o.flip) : null; };

  // ── objets : ceux de la vue d'abord (16 au plus pour le rendu) ──
  const mid = { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H / 2 }, ghost = w.hand.ghost, item = w.hand.item, dark = w.snuffing.dark;
  let objects = w.objects.filter(o => o.visible || o.castsShadow);
  if (objects.length > 14) objects = objects.map(o => ({ o, d: Math.hypot(o.pos.x - mid.x, (o.pos.y - mid.y) * 1.3) })).sort((u, v) => u.d - v.d).slice(0, 14).map(q => q.o);
  objects = objects.map(o => { const up = w.lifts.get(o.uid); return up ? { ...o, pos: { ...o.pos, z: o.pos.z + up } } : o; });

  // ── fantôme : son ombre est vraie à l'écran, jamais dans la reconnaissance ──
  if (ghost && item) {
    const { yaw, flip } = w.hand.pose[p.slot]!, f = vox({ model: item, yaw, flip }), pos = { x: ghost.x, y: ghost.y, z: ghost.z };
    if (ghost.ok) objects.push({ uid: -1, model: item, pos, yaw, flip, castsShadow: true, visible: false });
    if (f) { sprites.push({ frame: f, x: pos.x, y: pos.y, z: pos.z, alpha: ghost.ok ? .72 : .3, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok) sprites.push({ frame: rim(f), x: pos.x, y: pos.y, z: pos.z, alpha: .8 }); }
  }
  // ── objet tenu ──
  const held = w.hand.held();
  if (held) { const pos = { x: at.x + held.pos.x - p.pos.x, y: at.y + held.pos.y - p.pos.y, z: held.pos.z }, f = vox(held); if (f) sprites.push({ frame: f, ...pos }); objects.push({ ...held, pos, visible: false }); }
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
    if (p.visible) { const clip = c.hero[h.clip], n = clip?.frames.length ?? 0, fr = clip?.frames[Math.max(0, Math.min(n - 1, h.frame))]; if (fr) sprites.push({ frame: fr, x: at.x, y: at.y, z }); }
    const l = w.lantern; if (!l.carried) { const f = clipFrame(c.hero, [l.lit ? 'lantern_lit' : 'lantern_out'], null, null, w.time); if (f) sprites.push({ frame: f.frame, ...l.pos }); }
    for (const v of w.watchers) {
      const pos = mix2(w.watcherAI.prevOf(v), v.pos, a), moving = v.anim === 'walk' || v.anim === 'charge';
      const f = clipFrame(c.veilleur, WATCHER_CLIPS[v.anim] ?? [v.anim, 'idle'], v.facing === 1 ? 'e' : 'w', moving ? w.watcherAI.phaseOf(v) : null, v.animTime); if (f) sprites.push({ frame: f.frame, x: pos.x, y: pos.y, flipX: f.flipX });
    }
    const k = w.crowBird;
    if (k.alive) {
      const f = clipFrame(c.corbeau, k.clip === 'land' ? ['land', 'fly'] : k.clip === 'look' ? ['look', 'croak', 'idle'] : [k.clip], k.facing === 1 ? 'e' : 'w', null, k.phase);
      if (f) sprites.push({ frame: f.frame, x: k.x, y: k.y, z: k.z, flipX: f.flipX });
      if (k.carrying) { const g = vox({ model: k.carrying, yaw: 0, flip: 0 }), s = shapeOf(models, k.carrying, 0); if (g) sprites.push({ frame: g, x: k.x + k.facing * (k.clip === 'fly' ? 4 : 9), y: k.y + 1, z: Math.max(0, k.z + (k.clip === 'fly' ? -s.height * .8 : 2)) }); }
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
  const post = { ...w.post, fade: Math.max(w.post.fade, w.heroFade), shake: w.post.shake + w.camera.shakePower };
  // seize blocs au plus : ceux qui touchent l'image
  let occluders = w.room.occluders; if (occluders.length > 16) { const d = (o: (typeof occluders)[number]) => (o.kind === 'box' ? Math.hypot(Math.max(o.x0 - at.x, 0, at.x - o.x1), Math.max(o.y0 - at.y, 0, at.y - o.y1)) : Math.hypot(o.x - at.x, o.y - at.y) - o.r); occluders = [...occluders].sort((u, v) => d(u) - d(v)).slice(0, 16); }
  return { roomId: w.room.id, cam, time: w.clock, ambience, lights, objects, occluders, screens: w.room.screens, sprites, puppets: dark > .98 ? [] : [...w.puppets.values()], particles, belief: w.beliefs.scene().slice(0, 8), heroShadow: { ...w.heroShadow(), pos: at }, post };
}
