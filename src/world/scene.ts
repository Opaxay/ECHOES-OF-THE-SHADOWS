/** Compose ce que le rendu doit dessiner. Lit le monde, ne le modifie jamais. `a` = fraction du pas en cours (écrans à plus de 60 Hz). */
import { VIEW_H, VIEW_W, type DrawSprite, type Frame, type Light, type Occluder, type PlacedObject, type RGB, type Scene, type Sonar, type Surface, type Vec2 } from '../core/types';
import type { CharFrame, CharSet } from '../art/chars';
import { voxelFrame } from '../art/voxsprite';
import { ceinture } from './ceinture';
import { still } from './choix';
import { clamp, lerp } from './geom';
import { shapeOf } from './items';
import { fireZ, smallFire } from './lantern';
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
/** Empreintes mouillées par direction : la droite entière, la gauche avec le talon entamé. */
const print = (rows: string[]) => glyph(rows, { a: [.1, .12, .2] }, 0, { up: true, wet: 1 }), WIDE = print(['aaa', 'aaa']), TALL = print(['aa', 'aa', 'aa']);
const PRINTS = { e: [WIDE, print(['aaa', '.aa'])], w: [WIDE, print(['aa.', 'aaa'])], n: [TALL, print(['aa', 'aa', '.a'])], s: [TALL, print(['a.', 'aa', 'aa'])] } as const;

const rims = new WeakMap<Frame, Frame>();
/** Lisière d'un pixel autour d'un sprite. */
function rim(f: Frame): Frame {
  let r = rims.get(f); if (r) return r; const a = f.surface.albedo, w = a.w + 2, h = a.h + 2, s = blank(w, h), solid = (x: number, y: number) => x >= 0 && y >= 0 && x < a.w && y < a.h && a.data[(y * a.w + x) * 4 + 3]! > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x - 1, Y = y - 1; if (solid(X, Y) || !(solid(X - 1, Y) || solid(X + 1, Y) || solid(X, Y - 1) || solid(X, Y + 1))) continue; const i = (y * w + x) * 4; s.albedo.data.set([200, 244, 244, 255], i); s.geo.data.set([128, 128, Math.max(0, f.ay - Y), 255], i); s.mat.data.set([90, 0, 0, 255], i); }
  r = { surface: s, ax: f.ax + 1, ay: f.ay + 1 }; rims.set(f, r); return r;
}

const mortes = new WeakMap<Frame, Frame>();
/** Le même héros, sa lanterne éteinte à la main : ce qui brillait n'est plus que du verre froid. */
function morte(f: Frame): Frame {
  let r = mortes.get(f); if (r) return r; const o = f.surface, mat = { ...o.mat, data: o.mat.data.slice() }, albedo = { ...o.albedo, data: o.albedo.data.slice() };
  for (let i = 0; i < mat.data.length; i += 4) if (mat.data[i]! > 12) { const v = Math.max(albedo.data[i]!, albedo.data[i + 1]!) / 255; albedo.data.set([44 * v + 10, 46 * v + 10, 62 * v + 12], i); mat.data[i] = 0; }
  r = { ...f, surface: { albedo, geo: o.geo, mat } }; mortes.set(f, r); return r;
}

/** Image d'un clip orienté. `cycle` : avancée dans la boucle (pas calés sur la distance) ; sinon `seconds` depuis le début. */
function clipFrame(set: CharSet, name: string, cycle: number | null, seconds: number): CharFrame | null {
  const c = set[name], len = c?.frames.length; if (!c || !len) return null;
  return c.frames[cycle !== null ? ((Math.round(cycle * len) % len) + len) % len : c.loop ? Math.floor(seconds * c.fps) % len : Math.min(len - 1, Math.floor(seconds * c.fps))]!;
}
/** Points tièdes sous la cloche : au plus douze, les plus près du milieu de l'image. */
function heat(w: GameWorld, mid: Vec2): Sonar['heat'] {
  const loin = w.warm, out: Sonar['heat'] = w.braziers.flatMap(b => (b.lit ? [{ pos: { ...b.pos, z: fireZ(b) }, r: smallFire(b) ? 9 : 17, k: smallFire(b) ? .7 : .95 }] : []));
  for (const l of w.flames) if (l.power > .05) out.push({ pos: l.at, r: 10, k: l.power * .8 });
  for (const q of w.lights) if (q.intensity > .05 && q.color[0] > q.color[2] * 1.3) out.push({ pos: q.pos, r: clamp(q.radius * .12, 6, 18), k: Math.min(.9, q.intensity * .7) }); // les lumières froides viennent du dehors : elles ne chauffent rien
  for (const v of w.watchers) out.push({ pos: { ...v.pos, z: v.anim === 'sleep' ? 18 : 40 }, r: 14, k: still(v) ? .34 : .5 });
  return out.map(q => ({ q, d: Math.hypot(q.pos.x - mid.x, q.pos.y - q.pos.z - mid.y) })).sort((a, b) => a.d - b.d).slice(0, loin ? 11 : 12).map(o => o.q).concat(loin ? [{ pos: loin.pos, r: loin.r, k: loin.k }] : []);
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
  for (const q of w.puppets.values()) q.px = q.guide ? on.x : undefined;
  const vox = (o: { model: PlacedObject['model']; yaw: number; flip: 0 | 1 | 2 }) => { const m = models[o.model]; return m ? voxelFrame(m, o.yaw, o.flip) : null; };

  const c = w.chars;
  // ── objets : ceux de la vue d'abord (16 au plus pour le rendu) ──
  const mid = { x: cam.x + VIEW_W / 2, y: cam.y + VIEW_H / 2 }, ghost = w.hand.ghost, item = w.hand.item, dark = w.snuffing.dark;
  /** la cloche sur les yeux ; en place, plus aucune aide en transparence : sa trame ferait du bruit dans le dessin */
  const helm = lerp(w.casque.prev, w.casque.k, a), under = helm >= 1;
  let objects = w.objects.filter(o => o.visible || o.castsShadow);
  if (objects.length > 14) objects = objects.map(o => ({ o, d: Math.hypot(o.pos.x - mid.x, (o.pos.y - mid.y) * 1.3) })).sort((u, v) => u.d - v.d).slice(0, 14).map(q => q.o);
  objects = objects.map(o => { const up = w.lifts.get(o.uid); return up ? { ...o, pos: { ...o.pos, z: o.pos.z + up } } : o; });

  // ── fantôme : l'objet là où on le poserait. Devant une lanterne posée, c'est sa seule ombre, et elle compte (Hand.held) ──
  if (ghost && item) {
    const { yaw, flip } = w.hand.pose[p.slot]!, f = vox({ model: item, yaw, flip }), s = w.hand.shown, q = w.hand.prevShown ?? s, pos = s && q ? { ...mix2(q, s, a), z: lerp(q.z, s.z, a) } : { x: ghost.x, y: ghost.y, z: ghost.z };
    const aimed = w.hand.aimed(); if (aimed) objects.push({ ...aimed, pos, visible: false });
    if (f) { sprites.push({ frame: f, x: pos.x, y: pos.y, z: pos.z, alpha: under ? 1 : ghost.ok ? .72 : .3, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok && !under) sprites.push({ frame: rim(f), x: pos.x, y: pos.y, z: pos.z, alpha: .8 }); }
  }
  // ── la lampe à pied qu'il tient, là où un clic la poserait : elle n'éclaire que dans sa main ──
  else if (ghost && w.lampes.held) { const f = vox({ model: w.lampes.held.model, yaw: 0, flip: 0 }), s = w.hand.shown ?? ghost; if (f) { sprites.push({ frame: f, x: s.x, y: s.y, z: s.z, alpha: ghost.ok ? .5 : .3, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok && !under) sprites.push({ frame: rim(f), x: s.x, y: s.y, z: s.z, alpha: .6 }); } }
  // ── objet tenu : il se voit dans la main, son ombre est celle du fantôme quand il y en a un ──
  const held = w.hand.carried();
  if (held) { const pos = { x: at.x + held.pos.x - p.pos.x, y: at.y + held.pos.y - p.pos.y, z: held.pos.z }, f = vox(held); if (f) sprites.push({ frame: f, x: on.x + Math.round(held.pos.x - p.pos.x), y: on.y + Math.round(held.pos.y - p.pos.y), z: held.pos.z }); if (!ghost?.ok && !w.inHand) objects.push({ ...held, pos, visible: false }); }
  // ── une lampe à pied dans la main : elle avance avec lui, au pixel ; la cape la couvre ──
  const lampe = w.lampes.held; if (lampe && p.visible && !(p.veiled && lampe.power < .5)) { const b = lampe.body(); objects.push({ uid: -3, ...b, pos: { x: on.x + Math.round(b.pos.x - p.pos.x), y: on.y + Math.round(b.pos.y - p.pos.y), z: z + b.pos.z - p.z } }); }
  // ── ce qui se ramasse se distingue du décor peint : une lisière froide, à peine là, quand on passe à côté ──
  if (!w.inSnuff && !w.inEcho && !p.frozen && !under) for (const o of w.objects) { if (!w.pickable(o)) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y), f = d < 92 && (w.hand.target?.kind !== 'object' || w.hand.target.uid !== o.uid) ? vox(o) : null; if (f) sprites.push({ frame: rim(f), x: o.pos.x, y: o.pos.y, z: o.pos.z + (w.lifts.get(o.uid) ?? 0), alpha: clamp((92 - d) / 40, 0, 1) * (.3 + .06 * Math.sin(w.time * 2.2 + o.uid)) }); }
  // ── cible ──
  const t = w.hand.target;
  if (t && !w.inSnuff && !under) {
    const o = t.kind === 'object' ? w.object(t.uid) : t.kind === 'lamp' ? w.lampes.get(t.id)?.prop : t.kind === 'brazier' ? w.objects.find(q => { const b = w.braziers.find(k => k.id === t.id); return b && q.model === (b.model ?? 'brasero') && q.pos.x === b.pos.x && q.pos.y === b.pos.y; }) : null;
    const f = o && vox(o); if (o && f) sprites.push({ frame: rim(f), x: o.pos.x, y: o.pos.y, z: o.pos.z + (w.lifts.get(o.uid) ?? 0), alpha: .8 + .2 * Math.sin(w.time * 5) });
    if (t.kind === 'lantern' && c) { const f = clipFrame(c.hero, w.lantern.lit ? 'lantern_lit' : 'lantern_out', null, w.time); if (f) sprites.push({ frame: rim(f), ...w.lantern.pos, alpha: .8 }); }
    if (t.kind === 'hotspot') { const k = w.hotspots.find(q => q.id === t.id); if (k) sprites.push({ frame: SPARK, x: k.x, y: k.y + 1, z: p.z + 34 + Math.round(Math.sin(w.time * 3)) }); }
  }
  // ── deux flammes à portée de main : celle que la touche prendrait se devine ──
  const next = w.lamps.length && !w.inHand && !w.inSnuff && !w.inEcho && !p.frozen && !under ? w.lampes.next : null, bord = next && (next === w.lamp ? c && clipFrame(c.hero, 'lantern_lit', null, w.time) : t?.kind === 'lamp' && next === w.lampes.get(t.id) ? null : vox(w.lampes.all.find(q => q === next)!.body()));
  if (next && bord) sprites.push({ frame: rim(bord), ...next.state.pos, alpha: .5 + .1 * Math.sin(w.time * 2.2) });
  for (const f of w.hand.flights) { const k = f.t * f.t * (3 - 2 * f.t), fr = vox(f); if (fr) sprites.push({ frame: fr, x: lerp(f.from.x, at.x, k), y: lerp(f.from.y, at.y + 1, k), z: lerp(f.from.z, z + 12, k) + Math.sin(f.t * Math.PI) * 9, alpha: under ? 1 : 1 - k * .5 }); }

  // ── traces d'eau ──
  if (!under) for (const q of w.rondes.length ? [...h.prints, ...w.rondes.flatMap(r => r.prints)] : h.prints) sprites.push({ frame: PRINTS[q.facing][q.left ? 1 : 0], x: q.x, y: q.y, alpha: clamp((5 - q.t) / 1.6, 0, 1) }); // entières, puis bues d'un coup : tramées dès le début, on n'en lirait pas la forme

  // ── personnages ──
  if (c) {
    if (p.visible) { const eclat = w.room.clarte ?? 1, tint: RGB | undefined = eclat !== 1 ? [eclat, eclat, eclat] : undefined, stride = h.clip.startsWith('run') && c.hero.leg_run_0 ? 'leg_run_' : 'leg_'; for (const l of h.legs) { const f = clipFrame(c.hero, `${stride}${l.heading}`, l.cycle, 0); if (f) sprites.push({ frame: f, ...l.at, z, flipX: l.flip, mute: true, tint, ...w.jour.paleur }); } const clip = c.hero[h.clip], n = clip?.frames.length ?? 0, fr = clip?.frames[Math.max(0, Math.min(n - 1, h.frame))]; if (fr) sprites.push({ frame: p.hasLantern && w.lantern.carried && !w.lantern.lit && !w.inSnuff && w.lamp.power < .1 ? morte(fr) : fr, x: on.x, y: on.y, z, through: w.room.clarte === undefined ? true : .8, mute: true, tint, ...w.jour.paleur });
      const pend = fr && (w.bare || !w.inHand) && !p.helmet && !w.casque.worn && (p.hasHelmet || w.room.ceinture) ? ceinture(p, h.clip, fr, /^(walk|run)/.test(h.clip) ? h.frame / n : 0, on.x, on.y, z) : null; if (pend) sprites.push({ ...pend, tint }); }
    const l = w.lantern; if (!l.carried && !h.letting) { const f = clipFrame(c.hero, l.lit ? 'lantern_lit' : 'lantern_out', null, w.time); if (f) sprites.push({ frame: f, ...l.pos }); }
    // une lanterne que personne ne tient : la nôtre, un peu passée
    for (const q of w.rondes) { const f = q.power > .02 ? clipFrame(c.hero, 'lantern_lit', null, w.time) : null; if (f) sprites.push({ frame: f, ...mix2(q.prevShown, q.shown, a), z: lerp(q.prevShown.z, q.shown.z, a) - 10, alpha: q.power * .9, tint: [.95, .9, .82], mute: true }); }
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

  // ── lumières : la lanterne, puis ce qui éclaire le plus l'image (choix.ts) ──
  let lights = w.choix.lights(w.collectLights(true)).map((l): Light => { const f = w.flames.find(q => q.id === l.id), q = f ?? w.rondes.find(r => r.light === l.id), pos = q ? { ...mix2(q.prevShown, q.shown, a), z: lerp(q.prevShown.z, q.shown.z, a) } : l.pos; return q && (f || !dark) ? { ...l, pos } : dark ? { ...l, pos, intensity: l.intensity * (1 - dark) } : l; });
  const ember = w.snuffing.ember, particles = [...w.particles];
  if (ember > .02) { const e = (w.inHand ?? w.lamp).shown; particles.push({ x: e.x, y: e.y, z: e.z, size: ember > .5 ? 2 : 1, color: [1, .5, .16], alpha: ember, glow: 1 }); const glow: Light = { id: 'braise', pos: e, radius: 22, color: [1, .42, .14], intensity: ember * .55, flicker: 1, castsShadow: false }; lights = [glow, ...lights].slice(0, 6); }

  const eyes = w.semis.eyes, perch = w.semis.perch; if (eyes && perch) for (const dx of [-1, 2]) particles.push({ x: perch.x + dx, y: perch.y, z: perch.z, size: 1, color: [1, .84, .5], alpha: eyes, glow: .8 });

  const lit = w.ambience, day = w.semis.day, am = day < 1 ? { ...lit, sunColor: lit.sunColor.map(c => c * day) as RGB, shafts: lit.shafts.map(s => ({ ...s, strength: s.strength * day })) } : lit, k = 1 - dark, dim = (c3: RGB): RGB => [c3[0] * k, c3[1] * k, c3[2] * k];
  const ambience = dark ? { ...am, ambient: dim(am.ambient), ambientGround: dim(am.ambientGround), sunColor: dim(am.sunColor), fog: dim(am.fog), shafts: am.shafts.map(s => ({ ...s, strength: s.strength * k })) } : am;
  const post = { ...w.post, fade: Math.max(w.post.fade, w.heroFade), shake: w.post.shake + w.camera.shakePower, jolt: w.camera.jolt };
  // seize blocs au plus : les géants éveillés, puis ceux dont l'ombre compte (choix.ts)
  const giants = c && !dark ? w.watchers.filter(v => !still(v) && v.pos.x > cam.x - 60 && v.pos.x < cam.x + VIEW_W + 60 && v.pos.y > cam.y - 60 && v.pos.y < cam.y + VIEW_H + 90).slice(0, 3).flatMap(v => giant(v, mix2(w.watcherAI.prevOf(v), v.pos, a), w.watcherAI.look(v).cap)) : [];
  const occluders = [...w.choix.blocks(w.choix.max - giants.length), ...giants];
  // le rendu range ses images sous le nom du décor : un lieu peut reprendre celui d'un autre
  return { roomId: w.room.art.id, cam, time: w.clock, ambience, lights, objects, occluders, screens: w.room.screens, sprites, puppets: dark > .98 ? [] : [...w.puppets.values()], particles, belief: w.beliefs.scene().slice(0, 8), heroShadow: { ...w.heroShadow(), pos: at }, post, ...(helm > 0 ? { sonar: { k: helm, waves: w.sons.waves, heat: heat(w, mid) } } : {}) };
}
