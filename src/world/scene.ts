/** Compose ce que le rendu doit dessiner. Lit le monde, ne le modifie jamais. `a` = fraction du pas en cours (écrans à plus de 60 Hz). */
import { VIEW_H, VIEW_W, type DrawSprite, type Frame, type Light, type Occluder, type PlacedObject, type RGB, type Scene, type Sonar, type Surface, type Vec2 } from '../core/types';
import type { CharFrame, CharSet } from '../art/chars';
import { voxelFrame } from '../art/voxsprite';
import { still } from './choix';
import { clamp, lerp } from './geom';
import { PRISE } from './hand';
import { fireZ, smallFire } from './lantern';
import { MAIN } from './passages';
import { BLOW } from './watcher';
import { grave } from './oiseau';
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
/** Sous l'oiseau : seul, puis chargé ; bas, puis haut. */
const tache = (rows: string[]) => glyph(rows, { a: [.05, .05, .13] }, 0, { up: true }), TACHES = [[tache(['..aaaa..', 'aaaaaaaa', '..aaaa..']), tache(['.aaaa.', '.aaaa.'])], [tache(['..aaaaaaaa..', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', '..aaaaaaaa..']), tache(['.aaaaaaa.', 'aaaaaaaaa', '.aaaaaaa.'])]];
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
const tiede = new WeakMap<Watcher, { t: number; k: number; r: number; z: number }>();
/**
 * Un géant sous la cloche n'est qu'une tiédeur : elle dit ce qu'il fait. Basse et sourde quand il dort, sa tête la baisse avec elle ; plus haute quand il se redresse ; elle palpite quand il vient ;
 * large et brûlante quand il se penche sur nous ; et elle pâlit quand il s'en va.
 */
function tiedeur(w: GameWorld, v: Watcher): Sonar['heat'][number] {
  const p = w.player.pos, cap = v.cap ?? (v.facing < 0 ? Math.PI : 0), a = v.anim, t = v.animTime, vient = Math.cos(cap) * (p.x - v.pos.x) + Math.sin(cap) * (p.y - v.pos.y) > 0, penche = a === 'penche_ecoute' && Math.hypot(p.x - v.pos.x, p.y - v.pos.y) < 90;
  let k = .3, r = 13, z = a === 'sleep' || a.startsWith('chevet_') ? 18 : 40;
  if (a === 'salue') z -= 20 * (t < 1.9 ? t / 1.9 : t < 3.4 ? 1 : Math.max(0, 1 - (t - 3.4) / 1.1)); else if (penche) { k = 1; r = 21; z = 28; }
  else if (a === 'remue') k = .42; else if (a === 'reveil_debout' || a === 'listen' || a === 'alert') { k = .64; r = 14; z = 50; }
  else if (v.state === 'retour' || (v.state === 'script' && !vient)) { k = .24; r = 12; } else if (v.state !== 'dort' && a !== 'dort_debout') { k = .74 + .14 * Math.sin(w.time * 7); r = 17; z = 46; }
  const l = tiede.get(v), e = l ? 1 - Math.exp(-Math.max(0, w.time - l.t) * 6) : 1, q = l ? { t: w.time, k: lerp(l.k, k, e), r: lerp(l.r, r, e), z: lerp(l.z, z, e) } : { t: w.time, k, r, z }; tiede.set(v, q);
  return { pos: { x: v.pos.x + (penche ? Math.cos(cap) * 15 : 0), y: v.pos.y, z: q.z }, r: q.r, k: q.k };
}
/** Points tièdes sous la cloche : au plus douze, les plus près du milieu de l'image. */
function heat(w: GameWorld, mid: Vec2): Sonar['heat'] {
  const loin = w.warm, out: Sonar['heat'] = w.braziers.flatMap(b => (b.lit ? [{ pos: { ...b.pos, z: fireZ(b) }, r: smallFire(b) ? 9 : 17, k: smallFire(b) ? .7 : .95 }] : []));
  for (const l of w.flames) if (l.power > .05) out.push({ pos: l.at, r: 10, k: l.power * .8 });
  for (const q of w.lights) if (q.intensity > .05 && !q.lointaine && q.id !== 'bruit' && q.color[0] > q.color[2] * 1.3) out.push({ pos: q.pos, r: clamp(q.radius * .12, 6, 18), k: Math.min(.9, q.intensity * .7), plat: q.pos.z > 0 && q.pos.z < 4 }); // les lumières froides viennent du dehors : elles ne chauffent rien ; un reflet (`lointaine`) ou un bruit non plus : à la forge, ils posaient sur la marche deux pieds brûlants où il n'y a personne
  for (const v of w.watchers) out.push(tiedeur(w, v));
  return out.map(q => ({ q, d: Math.hypot(q.pos.x - mid.x, q.pos.y - q.pos.z - mid.y) })).sort((a, b) => a.d - b.d).slice(0, loin ? 11 : 12).map(o => o.q).concat(loin ? [{ pos: loin.pos, r: loin.r, k: loin.k }] : []);
}
/** Le géant en trois cylindres (robe, épaules, cloche) : les sprites n'ont pas d'ombre, et la sienne doit se voir venir sur les murs. */
const giant = (v: Watcher, at: Vec2, cap: number, k = 1): Occluder[] => { const x = Math.cos(cap) * k, y = Math.sin(cap) * .5 * k; return v.anim === 'sleep' ? [{ kind: 'cyl', x: at.x, y: at.y, r: 12, z0: 0, z1: 32 }] : [
  { kind: 'cyl', x: at.x, y: at.y, r: lerp(10, 8, k), z0: 0, z1: 40 }, { kind: 'cyl', x: at.x + x * 3, y: at.y + y * 3, r: 10, z0: 34, z1: 48 }, { kind: 'cyl', x: at.x + x * 9, y: at.y + y * 9, r: lerp(10, 7, k), z0: 46, z1: lerp(60, 66, k) },
]; };
/** Endormi, il n'est qu'un bloc (choix.ts). Quand il s'éveille son ombre prend sa forme peu à peu : près d'une flamme, d'un coup, elle balayait tout un mur. */
const formes = new WeakMap<Watcher, { t: number; k: number }>();
function forme(v: Watcher, t: number): number { const f = formes.get(v), calme = still(v), k = calme ? 0 : f && t - f.t < .1 && t >= f.t ? Math.min(1, f.k + (t - f.t) / .6) : 1; formes.set(v, { t, k }); return k * k * (3 - 2 * k); }
const sunken = new WeakMap<Frame, Frame[]>();
/** La même image, enfoncée de `depth` px dans l'eau : ce qui passe sous la surface disparaît. */
function sunk(f: Frame, depth: number): Frame {
  if (!depth) return f; let l = sunken.get(f); if (!l) sunken.set(f, (l = [])); if (l[depth]) return l[depth]!;
  const { albedo: a, geo: g, mat: m } = f.surface, s = blank(a.w, a.h); for (const [p, q] of [[a, s.albedo], [g, s.geo], [m, s.mat]] as const) q.data.set(p.data);
  for (let i = 0; i < g.data.length; i += 4) { if (g.data[i + 2]! < depth) s.albedo.data[i + 3] = 0; else s.geo.data[i + 2] = g.data[i + 2]! - depth; }
  return (l[depth] = { surface: s, ax: f.ax, ay: f.ay - depth });
}

/** Quand il frappe, sa cloche AVALE ce qu'elle couvre. Elle est creuse, mais son image n'a qu'une peau : plus large qu'elle au même étage, un brasero la crevait. AVALE : l'avant de ce qu'elle couvre, devant son point de chute, px ; POSEE : le temps qu'elle passe au sol, s, où plus rien n'en dépasse. */
const AVALE = 7, POSEE = [.7, 1.15] as const, cloches = new WeakMap<Frame, Frame | null>();
/** Le bronze seul, recadré : dans l'image du coup, sa matière est la seule qui brille. */
function cloche(f: Frame): Frame | null {
  const had = cloches.get(f); if (had !== undefined) return had; const { albedo: a, geo: g, mat: m } = f.surface, { w, h } = a, est = (x: number, y: number) => { const i = (y * w + x) * 4; return a.data[i + 3]! > 127 && m.data[i + 1]! > 30; };
  let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (est(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) { cloches.set(f, null); return null; } const s = blank(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (est(x, y)) { const i = (y * w + x) * 4, j = ((y - y0) * s.albedo.w + x - x0) * 4; for (const [p, q] of [[a, s.albedo], [g, s.geo], [m, s.mat]] as const) for (let k = 0; k < 4; k++) q.data[j + k] = p.data[i + k]!; }
  const out = { surface: s, ax: f.ax - x0, ay: f.ay - y0 }; cloches.set(f, out); return out;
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
  const passe = w.hand.passages; objects = objects.map(o => { const up = w.lifts.get(o.uid), q = passe.vu(o, o.uid), l = up ? { ...q, pos: { ...q.pos, z: q.pos.z + up } } : q; return passe.descend(o.uid) ? { ...l, visible: false } : l; }); // en route vers le sol, seule son ombre y est déjà

  // ── le brasero sous une cloche posée ──
  for (const v of w.watchers) if (v.anim === 'slam' && v.animTime >= POSEE[0] && v.animTime < POSEE[1]) objects = objects.map(o => o.model === 'brasero' && Math.hypot(o.pos.x - v.pos.x - v.facing * BLOW.x, o.pos.y - v.pos.y - BLOW.y) < 5 ? { ...o, visible: false } : o);

  // ── ce qui cache sa propre ombre se laisse voir au travers, quand le lieu le demande ──
  objects = objects.map(o => { const f = (o.trame || o.image) && o.visible && !under ? o.image ?? vox(o) : null; if (f) sprites.push({ frame: f, ...o.pos, corps: o.uid, alpha: 1 - .62 * (o.trame || 0) }); return f ? { ...o, visible: false } : o; });

  // ── fantôme : l'objet là où on le poserait. Devant une lanterne posée, c'est sa seule ombre, et elle compte (Hand.held) ──
  const enRoute = passe.versMain(item), attend = passe.attend(item), nait = enRoute ? clamp((enRoute.t - enRoute.attend) / .1, 0, 1) : 1;
  if (ghost && item && !attend) {
    const { yaw, flip, pos: saut } = passe.vu({ ...w.hand.pose[p.slot]!, pos: { x: 0, y: 0, z: 0 } }, MAIN), f = vox({ model: item, yaw, flip }), s = w.hand.shown, q = w.hand.prevShown ?? s, pos = s && q ? { ...mix2(q, s, a), z: lerp(q.z, s.z, a) + saut.z } : { x: ghost.x, y: ghost.y, z: ghost.z + saut.z };
    const aimed = w.hand.aimed(); if (aimed) objects.push({ ...aimed, yaw, pos, visible: false });
    if (f) { sprites.push({ frame: f, x: pos.x, y: pos.y, z: pos.z, corps: MAIN, alpha: under ? 1 : (ghost.ok ? .72 : .3) * nait, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok && !under) sprites.push({ frame: rim(f), x: pos.x, y: pos.y, z: pos.z, alpha: .8 * nait }); }
  }
  // ── la lampe à pied qu'il tient, là où un clic la poserait : elle n'éclaire que dans sa main ──
  else if (ghost && w.lampes.held) { const f = vox({ model: w.lampes.held.model, yaw: 0, flip: 0 }), s = w.hand.shown ?? ghost; if (f) { sprites.push({ frame: f, x: s.x, y: s.y, z: s.z, alpha: ghost.ok ? .5 : .3, tint: ghost.ok ? [1, 1, 1] : [1.3, .45, .45] }); if (ghost.ok && !under) sprites.push({ frame: rim(f), x: s.x, y: s.y, z: s.z, alpha: .6 }); } }
  // ── objet tenu : il se voit dans la main, son ombre est celle du fantôme quand il y en a un ──
  // pris, il reste où il était, ombre comprise, jusqu'à ce que la main le touche ; et il n'est jamais montré à deux endroits à la fois
  const held = w.hand.carried(), vu = held && passe.vu(held, MAIN), paume = /_o[cb]?(_[nsew])?$/.test(h.image.clip) ? h.paume : null, cadence = paume ? Math.round(paume.z - PRISE) : h.speed > 7 && h.mode === 'walk' ? Math.round(.7 * Math.cos(4 * Math.PI * (h.phase - .32))) : 0;
  const main = vu && { x: on.x + Math.round(vu.pos.x - p.pos.x), y: on.y + Math.round(vu.pos.y - p.pos.y), z: vu.pos.z + cadence };
  if (vu && main && !attend) { const f = vox(vu); if (f && !enRoute) sprites.push({ frame: f, ...main, corps: -2 }); if (!ghost?.ok && !w.inHand) objects.push({ ...vu, pos: { x: at.x + vu.pos.x - p.pos.x, y: at.y + vu.pos.y - p.pos.y, z: vu.pos.z }, visible: false }); }
  passe.vols.forEach((v, i) => {
    const tenu = v.uid === null && v.model === item, o = passe.vu({ model: v.model, ...(tenu ? w.hand.pose[p.slot]! : v), pos: v.de }, tenu ? MAIN : v.uid ?? MAIN - 1); if (v.t < v.attend) { objects.push({ uid: -10 - i, ...o, castsShadow: true, visible: true }); return; }
    const sol = v.uid === null ? null : w.object(v.uid), f = vox(o); if (!f || (v.uid !== null && !sol)) return; const corps = w.hand.corps(v.model), q = passe.ou(v, sol ? sol.pos : tenu && main ? main : { x: on.x, y: on.y + corps.y - p.pos.y, z: corps.z }, !sol && !(tenu && main)); sprites.push({ frame: f, x: q.x, y: q.y, z: q.z, corps: v.uid ?? MAIN, alpha: under ? 1 : q.alpha });
  });
  // ── une lampe à pied dans la main : elle avance avec lui, au pixel ; la cape la couvre ──
  const lampe = w.lampes.held; if (lampe && p.visible && !(p.veiled && lampe.power < .5)) { const b = lampe.body(); objects.push({ uid: -3, ...b, pos: { x: on.x + Math.round(b.pos.x - p.pos.x), y: on.y + Math.round(b.pos.y - p.pos.y), z: z + b.pos.z - p.z } }); }
  // ── ce qui se ramasse se distingue du décor peint : une lisière froide, à peine là, quand on passe à côté ──
  const manie = new Set(w.hotspots.flatMap(h => (h.enabled && h.prop !== undefined ? [h.prop] : []))), montre = w.hotspots.find(h => w.hand.target?.kind === 'hotspot' && w.hand.target.id === h.id)?.prop;
  if (!w.inSnuff && !w.inEcho && !p.frozen && !under) for (const brut of w.objects) { if ((!w.pickable(brut) && !manie.has(brut.uid)) || brut.uid === montre || passe.descend(brut.uid)) continue; const o = passe.vu(brut, brut.uid), d = Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y), f = d < 92 && (w.hand.target?.kind !== 'object' || w.hand.target.uid !== o.uid) ? vox(o) : null; if (f) sprites.push({ frame: rim(f), x: o.pos.x, y: o.pos.y, z: o.pos.z + (w.lifts.get(o.uid) ?? 0), alpha: clamp((92 - d) / 40, 0, 1) * (.3 + .06 * Math.sin(w.time * 2.2 + o.uid)) }); }
  // ── cible ──
  const t = w.hand.target;
  if (t && !w.inSnuff && !w.inEcho && !under && (t.kind !== 'brazier' || w.canKindle)) {
    const o = t.kind === 'object' ? w.object(t.uid) : montre !== undefined ? w.object(montre) : t.kind === 'lamp' ? w.lampes.get(t.id)?.prop : t.kind === 'brazier' ? w.objects.find(q => { const b = w.braziers.find(k => k.id === t.id); return b && q.model === (b.model ?? 'brasero') && q.pos.x === b.pos.x && q.pos.y === b.pos.y; }) : null;
    const q = o && !passe.descend(o.uid) ? passe.vu(o, o.uid) : null, f = q && vox(q); if (q && f) sprites.push({ frame: rim(f), x: q.pos.x, y: q.pos.y, z: q.pos.z + (w.lifts.get(q.uid) ?? 0), alpha: .8 + .2 * Math.sin(w.time * 5) });
    if (t.kind === 'lantern' && c) { const f = clipFrame(c.hero, w.lantern.lit ? 'lantern_lit' : 'lantern_out', null, w.time); if (f) sprites.push({ frame: rim(f), ...w.lantern.pos, alpha: .8 }); }
    if (t.kind === 'hotspot' && montre === undefined) { const k = w.hotspots.find(q => q.id === t.id); if (k) sprites.push({ frame: SPARK, x: k.x, y: k.y + 1, z: p.z + 34 + Math.round(Math.sin(w.time * 3)) }); }
  }
  // ── deux flammes à portée de main : celle que la touche prendrait se devine ──
  const next = w.lamps.length && !w.inHand && !w.inSnuff && !w.inEcho && !p.frozen && !under ? w.lampes.next : null, bord = next && (next === w.lamp ? c && clipFrame(c.hero, 'lantern_lit', null, w.time) : t?.kind === 'lamp' && next === w.lampes.get(t.id) ? null : vox(w.lampes.all.find(q => q === next)!.body()));
  if (next && bord) sprites.push({ frame: rim(bord), ...next.state.pos, alpha: (.5 + .1 * Math.sin(w.time * 2.2)) * (t ? .5 : 1) }); // on montre autre chose : un seul bord franc à la fois, celui de ce que la molette tourne

  // ── traces d'eau ──
  if (!under) for (const q of w.rondes.length ? [...h.prints, ...w.rondes.flatMap(r => r.prints)] : h.prints) sprites.push({ frame: PRINTS[q.facing][q.left ? 1 : 0], x: q.x, y: q.y, alpha: clamp((5 - q.t) / 1.6, 0, 1) }); // entières, puis bues d'un coup : tramées dès le début, on n'en lirait pas la forme

  // ── personnages ──
  if (c) {
    // à l'instant où il la lâche, l'image est encore celle d'avant, la lanterne au poing : elle n'est pas déjà au sol
    const av = Math.round(h.devant), lache = h.letting || (h.gesture?.name === 'put' && !h.gesture.lampe && h.gesture.t === 0);
    if (p.visible) { const eclat = w.room.clarte ?? 1, tint: RGB | undefined = eclat !== 1 ? [eclat, eclat, eclat] : undefined, stride = h.image.clip.startsWith('run') && c.hero.leg_run_0 ? 'leg_run_' : 'leg_'; for (const l of h.legs) { const f = clipFrame(c.hero, `${stride}${l.heading}`, l.cycle, 0); if (f) sprites.push({ frame: f, x: l.at.x, y: l.at.y + av, z: z + av, flipX: l.flip, mute: true, tint, ...w.jour.paleur }); } const { clip: vue, frame: im } = h.image, clip = c.hero[vue], n = clip?.frames.length ?? 0, fr = clip?.frames[Math.max(0, Math.min(n - 1, im))]; if (fr) sprites.push({ frame: (p.hasLantern && w.lantern.carried || lache) && !w.lantern.lit && !w.inSnuff && w.lamp.power < .1 ? morte(fr) : fr, x: on.x, y: on.y + av, z: z + av, through: w.room.clarte === undefined ? true : .8, mute: true, tint, ...w.jour.paleur }); }
    const l = w.lantern; if ((h.taking && !h.gesture?.lampe) || (!l.carried && !l.auBec && !lache)) { const f = clipFrame(c.hero, l.lit ? 'lantern_lit' : 'lantern_out', null, w.time); if (f) sprites.push({ frame: f, ...l.pos }); }
    // ses deux mains prennent la cloche : la lanterne, passée à son bras, pend contre lui. Aucune image du geste ne la montre
    if (w.lamp === w.inHand && p.visible && /^helm_.*[nsew]$/.test(h.image.clip) && !h.taking) { const f = clipFrame(c.hero, l.lit && !p.veiled ? 'lantern_lit' : 'lantern_out', null, w.time), cote = p.facing === 'e' ? 5 : p.facing === 'w' ? -5 : p.facing === 'n' ? 7 : -7; if (f) sprites.push({ frame: f, x: on.x + cote, y: on.y + (p.facing === 'n' ? -1 : 1), z: z + 7 }); }
    // une lanterne que personne ne tient : la nôtre, un peu passée
    for (const q of w.rondes) { const f = q.power > .02 ? clipFrame(c.hero, 'lantern_lit', null, w.time) : null; if (f) sprites.push({ frame: f, ...mix2(q.prevShown, q.shown, a), z: lerp(q.prevShown.z, q.shown.z, a) - 10, alpha: q.power * .9, tint: [.95, .9, .82], mute: true }); }
    for (const v of w.watchers) {
      const o = w.watcherAI.look(v), pos = o.at ?? mix2(w.watcherAI.prevOf(v), v.pos, a), wet = Math.round(o.sink / 2) * 2, efface = v.alpha === undefined || v.alpha >= 1 ? {} : { alpha: v.alpha };
      for (const l of o.legs) { const f = clipFrame(c.veilleur, l.clip, l.cycle, 0), s = l.sole !== null && !wet ? c.veilleur.shade?.frames[l.sole] : null; if (s && v.alpha !== 0) sprites.push({ frame: s, ...l.at, ...efface }); if (f) sprites.push({ frame: sunk(f, wet), ...l.at, z: l.z, flipX: l.flip, ...efface }); }
      const f = clipFrame(c.veilleur, grave(c.veilleur, o.clip, v.oiseau), o.cycle, o.time); if (f && v.alpha !== 0) sprites.push({ frame: sunk(f, wet), x: pos.x, y: pos.y, ...(o.flip ? { flipX: true } : {}), ...efface });
      const b = f && /^(slam|chute)_/.test(o.clip) ? cloche(sunk(f, wet)) : null; if (b) sprites.push({ frame: b, x: pos.x, y: pos.y, devant: pos.y + BLOW.y + AVALE });
    }
    // le corbeau, ce qui tient à son bec, et le manteau qu'il vient de lâcher
    const k = w.crowBird, chute = k.chute, vu = k.alive ? k.image : null, o = k.alive && k.ombre;
    if (o) sprites.push({ frame: TACHES[k.carrying === 'manteau' ? 1 : 0]![o.k > .7 ? 0 : 1]!, x: o.x, y: o.y, alpha: .6 * o.k }); if (chute) { const f = clipFrame(c.corbeau, `tombe_manteau_${chute.facing === 1 ? 'e' : 'w'}`, null, chute.t); if (f) sprites.push({ frame: f, x: chute.x, y: chute.y, z: chute.z, corps: chute.o.uid }); }
    const voile = k.voile < 1 ? { alpha: k.voile } : {}; if (vu) sprites.push({ frame: vu, x: k.ancre, y: k.y, z: k.z, corps: k.tire, ...voile }); if (k.alive) sprites.push(...k.tenu.map(s => ({ ...s, ...voile })));
    const fondu = k.fondu, sculpte = fondu && vox(fondu.o); if (sculpte) { const { pos, uid } = fondu.o; sprites.push({ frame: sculpte, x: pos.x, y: pos.y + 1, z: pos.z + 1, corps: uid, alpha: fondu.peint ? 1 - fondu.k : fondu.k }); }
  }
  sprites.push(...w.extraSprites, ...w.gravures.sprites);

  // ── lumières : la lanterne, puis ce qui éclaire le plus l'image (choix.ts) ──
  let lights = w.choix.lights(w.collectLights(true)).map((l): Light => { const f = w.flames.find(q => q.id === l.id), q = f ?? w.rondes.find(r => r.light === l.id), pos = q ? { ...mix2(q.prevShown, q.shown, a), z: lerp(q.prevShown.z, q.shown.z, a) } : l.pos; return q && (f || !dark) ? { ...l, pos } : dark ? { ...l, pos, intensity: l.intensity * (1 - dark) } : l; });
  const ember = w.snuffing.ember, particles = [...w.particles, ...(dark ? [] : w.sort.points()), ...(dark ? [] : w.ondes.points())], eclat = dark ? null : w.sort.lumiere(); if (eclat && lights.length < 6) lights = [eclat, ...lights]; /* il n'éteint aucune lampe du lieu pour s'en faire une */
  if (ember > .02) { const e = w.snuffing.braise ?? (w.inHand ?? w.lamp).shown; particles.push({ x: e.x, y: e.y, z: e.z, size: ember > .5 ? 2 : 1, color: [1, .5, .16], alpha: ember, glow: 1 }); const glow: Light = { id: 'braise', pos: e, radius: 22, color: [1, .42, .14], intensity: ember * .55, flicker: 1, castsShadow: false }; lights = [glow, ...lights].slice(0, 6); }

  const eyes = w.semis.eyes, perch = w.semis.perch; if (eyes && perch) for (const dx of [-1, 2]) particles.push({ x: perch.x + dx, y: perch.y, z: perch.z, size: 1, color: [1, .84, .5], alpha: eyes, glow: .8 });

  const lit = w.ambience, day = w.semis.day, am = day < 1 ? { ...lit, sunColor: lit.sunColor.map(c => c * day) as RGB, shafts: lit.shafts.map(s => ({ ...s, strength: s.strength * day })) } : lit, k = 1 - dark, dim = (c3: RGB): RGB => [c3[0] * k, c3[1] * k, c3[2] * k];
  const ambience = dark ? { ...am, ambient: dim(am.ambient), ambientGround: dim(am.ambientGround), sunColor: dim(am.sunColor), fog: dim(am.fog), shafts: am.shafts.map(s => ({ ...s, strength: s.strength * k })) } : am;
  const post = { ...w.post, fade: Math.max(w.post.fade, w.heroFade), shake: w.post.shake + w.camera.shakePower, jolt: w.camera.jolt, ...w.peur.vue, brule: w.hushes.brule };
  for (const v of w.watchers) if (still(v)) forme(v, w.time);
  // seize blocs au plus : les géants éveillés, puis ceux dont l'ombre compte (choix.ts)
  const giants = c && !dark ? w.watchers.filter(v => !still(v) && v.pos.x > cam.x - 60 && v.pos.x < cam.x + VIEW_W + 60 && v.pos.y > cam.y - 60 && v.pos.y < cam.y + VIEW_H + 90).slice(0, 3).flatMap(v => giant(v, mix2(w.watcherAI.prevOf(v), v.pos, a), w.watcherAI.look(v).cap, forme(v, w.time))) : [];
  const occluders = [...w.choix.blocks(w.choix.max - giants.length), ...giants];
  // le rendu range ses images sous le nom du décor : un lieu peut reprendre celui d'un autre
  return { roomId: w.room.art.id, cam, time: w.clock, ambience, lights, objects, occluders, screens: w.room.screens, sprites, puppets: dark > .98 ? [] : [...w.puppets.values()], particles, belief: w.beliefs.scene().slice(0, 8), heroShadow: { ...w.heroShadow(), pos: at }, post, ...(helm > 0 ? { sonar: { k: helm, waves: w.sons.waves, heat: heat(w, mid), moi: { pos: { ...on, z }, k: !p.visible ? 0 : p.veiled && h.speed < 7 ? .55 : 1 } } } : {}) };
}
