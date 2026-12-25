/**
 * LA MAIN : prendre, viser, tourner, basculer, poser. Le geste le plus répété du jeu.
 * Règle de lecture, sans exception : un fantôme visible = « use » pose ici ; une lisière visible = « use » agit là. Jamais les deux.
 * Main pleine, un point d'action à portée passe avant la pose, sauf si le joueur vise une place libre : on ne lâche pas un objet devant une porte en voulant l'ouvrir.
 */
import type { Flip, ItemId, PlacedObject, PropId, Vec2, Vec3 } from '../core/types';
import type { GameInput } from '../input/input';
import { voxelFrame } from '../art/voxsprite';
import { damp, dist, inPoly, inRect, polyDist } from './geom';
import { isFlat, shapeOf } from './items';
import { front as ahead, NOTCH } from './lampes';
import { fireZ } from './lantern';
import { facingVec } from './player';
import type { GameWorld } from './index';

export const REACH = 56;
/** Aucun lieu d'action ne demande d'être au pixel près. */
export const MIN_R = 20;
/** Reparti de tant de px sans plus rien montrer, il ne vise plus : quelques pas pour ajuster ne comptent pas. */
const LEAVES = 16;
export type Target = { kind: 'object'; uid: number } | { kind: 'hotspot' | 'brazier' | 'lamp'; id: string };
export interface Ghost { x: number; y: number; z: number; ok: boolean }
interface Flight { model: ItemId; yaw: number; flip: Flip; from: Vec3; t: number }

const same = (a: Target | null, b: Target | null) => a?.kind === b?.kind && (a && b ? (a.kind === 'object' ? a.uid === (b as { uid: number }).uid : (a as { id: string }).id === (b as { id: string }).id) : a === b);
/** Décalages triés par distance : du plus proche au plus lointain, pour glisser jusqu'à la première place libre. */
const SPIRAL: Vec2[] = []; for (let y = -16; y <= 16; y += 2) for (let x = -16; x <= 16; x += 2) if (Math.hypot(x, y) <= 16) SPIRAL.push({ x, y }); SPIRAL.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

export class Hand {
  /** objet sorti du sac, prêt à être posé */
  out = false;
  ghost: Ghost | null = null; target: Target | null = null;
  pose: { yaw: number; flip: Flip }[] = [0, 1, 2, 3].map(() => ({ yaw: 0, flip: 0 }));
  flights: Flight[] = [];
  /** où l'image montre l'objet visé, et l'ombre qu'il porte : il glisse d'une place à l'autre, jamais il ne saute (l'ombre au mur agrandit chaque saut trois fois) */
  shown: Vec3 | null = null; prevShown: Vec3 | null = null;
  /** place de l'objet tenu, relative au héros : elle glisse d'un côté à l'autre quand il se retourne */
  private grip: Vec2 = { x: 0, y: 7 };
  /** visée relative au héros, pour la manette */
  private stick: Vec2 = { x: 0, y: 0 }; private stickIdle = 9;
  /** il choisit une place : il a bougé la souris ou le stick, ou vient de sortir l'objet, et n'est pas reparti depuis */
  private aims = false; private mouse: Vec2 | null = null; /** px marchés depuis */ private walked = 0;
  private last: number | null = null;
  /** d'où vient l'objet qu'on vient de prendre : son ombre part de là */
  private from: Vec3 | null = null;

  constructor(private w: GameWorld) {}
  get item(): ItemId | null { return this.out ? this.w.player.bag[this.w.player.slot] ?? null : null; }
  /** L'objet tel qu'on le voit, à hauteur de main. Lanterne en main, il reste sous la cape : seul le fantôme se voit. */
  carried(): PlacedObject | null {
    const { w } = this, p = w.player, model = this.item; if (!model || w.inHand || w.hero.mode !== 'walk' || w.inSnuff) return null; const { yaw, flip } = this.pose[p.slot]!;
    return { uid: -2, model, yaw, flip, pos: { x: p.pos.x + this.grip.x, y: p.pos.y + this.grip.y, z: p.z + Math.max(4, 19 - shapeOf(w.models, model, flip).height / 2) }, castsShadow: true, visible: true };
  }
  /**
   * L'objet là où il porte ombre devant une lanterne posée, et cette ombre compte. UN objet = UNE ombre :
   * celle de l'endroit où on va le poser, ou celle de la main s'il n'y a pas de place.
   */
  held(): PlacedObject | null { const c = this.carried(), g = this.ghost; return c && g?.ok ? { ...c, pos: { x: g.x, y: g.y, z: g.z } } : c; }
  /** L'objet là où « use » le poserait, ou null si la place manque. */
  aimed(): PlacedObject | null {
    const g = this.ghost, model = this.item; if (!model || !g?.ok) return null; const { yaw, flip } = this.pose[this.w.player.slot]!;
    return { uid: -1, model, yaw, flip, pos: { x: g.x, y: g.y, z: g.z }, castsShadow: true, visible: true };
  }
  stow() { if (!this.out) return false; this.w.sfx('bag_close', this.w.player.pos, { of: this.item ?? undefined }); this.out = false; this.ghost = null; return true; }
  reset() { this.holding = null; this.out = false; this.ghost = null; this.shown = this.prevShown = null; this.target = null; this.flights = []; this.last = null; this.aims = false; }

  update(dt: number) { this.aimStep(dt); this.follow(dt); }
  /** L'image rattrape la visée : vite de loin, collée de près. */
  private follow(dt: number) {
    const g = this.ghost?.ok ? this.ghost : null, s = this.shown; this.prevShown = s; if (!g) { this.shown = this.prevShown = null; return; }
    if (!s) { const h = this.from ?? this.carried()?.pos ?? g; this.shown = this.prevShown = { x: h.x, y: h.y, z: h.z }; this.from = null; return; }
    const v = Math.hypot(g.x - s.x, g.y - s.y) < 5 ? 34 : 15; this.shown = { x: damp(s.x, g.x, v, dt), y: damp(s.y, g.y, v, dt), z: damp(s.z, g.z, v, dt) };
  }
  private aimStep(dt: number) {
    const w = this.w, inp = w.input, p = w.player;
    for (const f of this.flights) f.t += dt / .16; this.flights = this.flights.filter(f => f.t < 1);
    const f = facingVec(p.facing); this.grip.x = damp(this.grip.x, f.x * 10, 16, dt); this.grip.y = damp(this.grip.y, f.x ? 1 : f.y * 7, 16, dt);
    if (this.holding) { this.keep(dt); this.ghost = null; this.target = null; return; }
    if (!w.hero.canAct || w.inSnuff) { this.ghost = null; this.target = null; return; }
    this.slots();
    // préférence au dernier objet manié, pour défaire d'un geste ; elle tombe dès qu'on s'en éloigne
    const last = this.last === null ? null : w.object(this.last); if (!last || dist(last.pos, p.pos) > REACH) this.last = null;
    if (this.out && !p.bag[p.slot]) this.out = false;
    if (this.out && inp.pressed('cancel') && !w.left) this.stow();

    const ptr = this.pointer(dt), turn = (inp.pressed('rotR') ? 1 : 0) - (inp.pressed('rotL') ? 1 : 0), flip = inp.pressed('flip');
    if (turn && (this.item || this.target)) w.did('rotR'); if (flip && (this.item || this.target)) w.did('flip');
    if (this.item) {
      const pose = this.pose[p.slot]!;
      if (turn) { pose.yaw = (pose.yaw + turn + 16) % 16; w.sfx('item_rotate', p.pos, { of: this.item, gain: .5, rate: 1 + (pose.yaw % 4 === 0 ? .16 : 0) }); }
      if (flip) { pose.flip = ((pose.flip + 1) % 3) as Flip; w.sfx('item_flip', p.pos, { of: this.item, gain: .7 }); }
      this.ghost = this.place(ptr.at, this.item, pose.flip);
      // la place est prise : si c'est par quelque chose qu'on peut saisir, c'est cela qu'on vise
      const libre = this.ghost.ok, montre = this.pick(ptr, libre ? 'strict' : 'pointed'), proche = this.aims && libre ? null : this.pick(ptr, 'near');
      const t = this.aims ? montre ?? proche : proche ?? montre;
      if (t) { this.ghost = null; this.aimAt(t); } else this.target = null;
      if (inp.pressed('use')) { if (this.ghost) this.put(); else if (this.target) this.act(this.target); }
    } else {
      this.ghost = null; this.aimAt(this.pick(ptr, 'any'));
      const o = this.target?.kind === 'object' ? w.object(this.target.uid) : null;
      if (o && (turn || flip)) this.spin(o, turn, flip); else if (turn && this.target?.kind === 'lamp') { w.lampes.turn(this.target.id, turn); w.did('notch'); }
      if (inp.pressed('use') && this.target) this.act(this.target);
    }
  }
  private aimAt(t: Target | null) { if (!same(t, this.target)) this.target = t; }

  // ── sac ──
  private slots() {
    const w = this.w, p = w.player, inp = w.input;
    const show = (i: number) => { p.slot = i; this.out = !!p.bag[i]; this.vise(); if (this.out) w.sfx('bag_open', p.pos, { of: p.bag[i] ?? undefined }); };
    (['slot1', 'slot2', 'slot3', 'slot4'] as const).forEach((a, i) => { if (inp.pressed(a)) { if (this.out && p.slot === i) this.stow(); else show(i); } });
    const d = (inp.pressed('slotNext') ? 1 : 0) - (inp.pressed('slotPrev') ? 1 : 0); if (!d) return;
    if (!this.out && p.bag[p.slot]) return show(p.slot);
    for (let k = 1; k <= 4; k++) { const i = (p.slot + d * k + 8) % 4; if (p.bag[i]) return show(i); }
  }

  // ── visée ──
  private vise() { this.aims = true; this.walked = 0; }
  /** Point visé au sol. `free` : le joueur montre vraiment un endroit (souris proche ou stick). */
  private pointer(dt: number): { at: Vec2; view: Vec2 | null } {
    const w = this.w, p = w.player, inp = w.input, f = facingVec(p.facing), base = { x: f.x * 26, y: f.y * 22 + (f.y ? 0 : 3) };
    const s = inp.aimStick, m = Math.hypot(s.x, s.y); this.stickIdle = m > 0 ? 0 : this.stickIdle + dt;
    if ((this.walked += w.hero.speed * dt) > LEAVES) this.aims = false; if (m > 0) this.vise();
    if (inp.device === 'pad' || !inp.aim) {
      // stick (déjà adouci par les entrées) : on pousse le fantôme, vite de loin, au pixel de près ; repartir en marchant le ramène devant soi
      if (m > 0) { const v = 186 * m + 14; this.stick.x += (s.x / m) * v * dt; this.stick.y += (s.y / m) * v * dt; }
      else if (this.stickIdle > .5 && w.hero.speed > 30) { const k = 1 - Math.exp(-9 * dt); this.stick.x += (base.x - this.stick.x) * k; this.stick.y += (base.y - this.stick.y) * k; }
      const l = Math.hypot(this.stick.x, this.stick.y); if (l > REACH) { this.stick.x *= REACH / l; this.stick.y *= REACH / l; }
      if (!this.stick.x && !this.stick.y) this.stick = { ...base };
      const at = { x: p.pos.x + this.stick.x, y: p.pos.y + this.stick.y };
      return { at, view: this.stickIdle < 4 ? { x: at.x, y: at.y - p.z } : null };
    }
    const c = w.cameraPos, v = { x: inp.aim.x + c.x, y: inp.aim.y + c.y }, near = Math.hypot(v.x - p.pos.x, v.y - (p.pos.y - p.z)) < REACH + 34;
    // la souris ne vise que près de lui, et d'un vrai geste : ni une main qui tremble, ni l'écart du clic lui-même ne changent ce qu'il voyait
    if (!this.mouse || dist(inp.aim, this.mouse) > 6) { this.mouse = { ...inp.aim }; if (near && !inp.pressed('use')) this.vise(); }
    // la souris montre ce qu'on VOIT : le dessus d'une table est dessiné plus haut que son pied
    let at: Vec2 = { x: v.x, y: v.y + p.z };
    for (const h of w.supportHeights(v)) { const q = w.supportAt(v.x, v.y + h); if (Math.abs(q - h) < 1.6 && v.y + h > at.y) at = { x: v.x, y: v.y + h }; }
    return { at, view: near ? v : null };
  }

  /**
   * Cible la plus pertinente. 'any' : pointée, sinon devant soi. 'pointed' : seulement sous le pointeur.
   * 'strict' : lieu d'action pile sous le pointeur, qui passe avant la pose. 'near' : lieu d'action à portée, où qu'il regarde.
   */
  private pick(ptr: { at: Vec2; view: Vec2 | null }, mode: 'any' | 'pointed' | 'strict' | 'near'): Target | null {
    const w = this.w, p = w.player, f = facingVec(p.facing); let best: Target | null = null, bs = Infinity;
    const offer = (t: Target, s: number) => { if (same(t, this.target)) s -= 4; if (s < bs) { bs = s; best = t; } };
    /** écart entre le pointeur et le dessin de la chose ; 0 à l'intérieur */
    const gap = (x0: number, x1: number, y0: number, y1: number) => { const v = ptr.view; if (!v) return Infinity; const dx = Math.max(x0 - v.x, 0, v.x - x1), dy = Math.max(y0 - v.y, 0, v.y - y1), c = Math.hypot(v.x - (x0 + x1) / 2, v.y - (y0 + y1) / 2); return Math.hypot(dx, dy) * 1.5 + c * .3; };
    const front = (at: Vec2) => ahead(p.pos, f, at);
    const things = mode === 'any' || mode === 'pointed', around = mode === 'any' || mode === 'near';
    if (things) for (const o of w.objects) {
      if (!w.pickable(o)) continue; const s = shapeOf(w.models, o.model, o.flip), d = dist(p.pos, o.pos); if (d > REACH + s.r || Math.abs(o.pos.z - p.z) > 44) continue;
      const g = gap(o.pos.x - s.r - 2, o.pos.x + s.r + 2, o.pos.y - o.pos.z - s.height - 2, o.pos.y - o.pos.z + s.r * .7 + 2);
      // pointeur sur un pixel dessiné : sans discussion, l'objet le plus en avant
      if (ptr.view && this.over(o, ptr.view)) offer({ kind: 'object', uid: o.uid }, -100 - o.pos.y - o.pos.z * .1);
      else if (g < 15) offer({ kind: 'object', uid: o.uid }, g);
      else if (mode === 'any' && d < 36 + s.r) offer({ kind: 'object', uid: o.uid }, 40 + front(o.pos) - (o.uid === this.last ? 14 : 0));
    }
    for (const h of w.hotspots) {
      if (!h.enabled || dist(p.pos, h) > Math.max(MIN_R, h.r)) continue;
      const g = gap(h.x - 9, h.x + 9, h.y - p.z - 42, h.y - p.z + 6); // jusqu'à l'étincelle qui le signale
      if (mode === 'strict' ? g < 5 : g < 15) offer({ kind: 'hotspot', id: h.id }, g - 2); else if (around) offer({ kind: 'hotspot', id: h.id }, 34 + front(h));
    }
    if (things) for (const { near, prop, state: l } of w.lampes.all) {
      if (!near) continue; if (prop && ptr.view && this.over(prop, ptr.view)) { offer({ kind: 'lamp', id: l.id }, -100 - l.pos.y - l.pos.z * .1); continue; } const h = NOTCH[l.notch], g = gap(l.pos.x - 7, l.pos.x + 7, l.pos.y - l.pos.z - h - 8, l.pos.y - l.pos.z + 5);
      if (g < 15) offer({ kind: 'lamp', id: l.id }, g); else if (mode === 'any') offer({ kind: 'lamp', id: l.id }, 40 + front(l.pos));
    }
    if (w.canKindle) for (const b of w.braziers) {
      if (b.lit || dist(p.pos, b.pos) > 38) continue; const z = fireZ(b), g = gap(b.pos.x - 9, b.pos.x + 9, b.pos.y - z - 6, b.pos.y + 5);
      if (mode === 'strict' ? g < 5 : g < 15) offer({ kind: 'brazier', id: b.id }, g); else if (around) offer({ kind: 'brazier', id: b.id }, 38 + front(b.pos));
    }
    return best;
  }

  private over(o: PlacedObject, v: Vec2) {
    const m = this.w.models[o.model]; if (!m) return false; const f = voxelFrame(m, o.yaw, o.flip), a = f.surface.albedo, x = Math.floor(v.x) - Math.round(o.pos.x) + f.ax, y = Math.floor(v.y) - Math.round(o.pos.y) + Math.round(o.pos.z) + f.ay;
    return x >= 0 && y >= 0 && x < a.w && y < a.h && a.data[(y * a.w + x) * 4 + 3]! > 0;
  }

  // ── pose ──
  /** Où l'objet irait vraiment : à portée, au pixel près, glissé jusqu'à la place libre la plus proche. */
  place(want: Vec2, item: ItemId | PropId, flip: Flip): Ghost {
    const p = this.w.player, dx = want.x - p.pos.x, dy = want.y - p.pos.y, l = Math.hypot(dx, dy), k = l > REACH ? REACH / l : 1;
    const x = Math.round(p.pos.x + dx * k), y = Math.round(p.pos.y + dy * k);
    for (const o of SPIRAL) { const q = { x: x + o.x, y: y + o.y }, z = this.fits(q.x, q.y, item, flip); if (z !== null) return { ...q, z, ok: true }; }
    return { x, y, z: 0, ok: false };
  }
  /** Hauteur de pose en (x, y), ou null si c'est impossible. */
  fits(x: number, y: number, item: ItemId | PropId, flip: Flip): number | null {
    const w = this.w, p = w.player; if (Math.hypot(x - p.pos.x, y - p.pos.y) > REACH + 3) return null;
    const s = shapeOf(w.models, item, flip), plat = w.platformUnder(p.pos, p.z);
    if (plat && !inRect(plat.rect, x, y)) return null;
    const z = plat ? plat.z : w.supportAt(x, y);
    if (!plat && z < 1) {
      const m = Math.min(s.r, 5); for (const q of w.room.solids) if (polyDist(q, x, y) < m) return null;
      for (const q of w.room.voids) if (inPoly(q, x, y) || polyDist(q, x, y) < 2) return null;
      if (x < 4 || y < 4 || x > w.room.art.w - 4 || y > w.room.art.h - 2) return null;
    }
    for (const o of w.objects) {
      if (!o.visible) continue; const t = shapeOf(w.models, o.model, o.flip); if (z >= o.pos.z + t.height - 2 || o.pos.z >= z + s.height) continue; // l'un au-dessus de l'autre
      if (z > o.pos.z + 1 || isFlat(t) || isFlat(s)) continue;  // posé sur lui (assise), ou plat : on empile
      if (Math.hypot(x - o.pos.x, y - o.pos.y) < (s.r + t.r) * .55) return null;
    }
    for (const b of w.braziers) if (Math.hypot(x - b.pos.x, y - b.pos.y) < 9 + s.r * .4 && z < fireZ(b)) return null;
    const l = w.lantern; if (!l.carried && Math.abs(l.pos.z - z) < 8 && Math.hypot(x - l.pos.x, y - l.pos.y) < 4 + s.r * .5) return null;
    for (const { state: q } of w.lampes.all) if (!q.carried && z < q.pos.z + NOTCH[q.notch] && Math.hypot(x - q.pos.x, y - q.pos.y) < 6 + s.r * .4) return null;
    for (const v of w.watchers) if (dist(v.pos, { x, y }) < 12) return null;
    return z;
  }
  put(): PlacedObject | null {
    const w = this.w, p = w.player, item = this.item, g = this.ghost; if (!item || !g) return null;
    if (!g.ok) { w.sfx('item_refuse', p.pos, { of: item }); w.hero.play('refuse', .3); return null; }
    const { yaw, flip } = this.pose[p.slot]!, o = w.addObject(item, { x: g.x, y: g.y, z: g.z }, yaw, flip, { pickable: true });
    p.bag[p.slot] = null; this.out = false; this.ghost = null; this.last = o.uid; this.target = { kind: 'object', uid: o.uid };
    w.did('use'); w.drop(o, 3); w.hero.play('place', .28); w.noise(o.pos, 40); w.level.onPlace?.(w, o); return o;
  }

  // ── agir ──
  private act(t: Target) {
    const w = this.w; w.did('use');
    if (t.kind === 'object') { const o = w.object(t.uid); if (o) this.take(o); }
    else if (t.kind === 'hotspot') w.hero.play('use', .3, () => { if (w.inSnuff) return; w.sfx('touch', w.hotspots.find(h => h.id === t.id) ?? w.player.pos); w.level.onUse?.(w, t.id); this.grasp(t.id); });
    else if (t.kind === 'lamp') w.lampes.use(t.id);
    else if (t.kind === 'brazier') w.hero.play('use', .35, () => { if (!w.inSnuff) w.setBrazier(t.id, true); });
  }
  // ── un geste qui dure : tant que la touche est gardée, il reste ──
  holding: { id: string; seconds: number; /** clip tenu */ pose: string } | null = null;
  /** Option « gestes maintenus : un appui ». L'appui tient, le suivant lâche ; marcher aussi. */
  private get latch() { return (this.w.input as Partial<GameInput>).latch ?? false; }
  private grasp(id: string) {
    const w = this.w, h = w.hotspots.find(q => q.id === id), p = w.player; if (!h?.hold || !h.enabled || !(w.input.held('use') || this.latch) || !w.hero.canAct) return;
    const dx = h.x - p.pos.x, dy = h.y - p.pos.y; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.vel = { x: 0, y: 0 }; this.holding = { id, seconds: 0, pose: h.hold };
  }
  private keep(dt: number) {
    const w = this.w, h = this.holding!, m = w.input.move; h.seconds += dt;
    const kept = this.latch ? h.seconds < .5 || !(w.input.pressed('use') || Math.hypot(m.x, m.y) > .5) : w.input.held('use');
    if (kept && !w.player.frozen && !w.hero.busy && !w.inSnuff && w.hotspots.some(q => q.id === h.id && q.enabled)) return;
    this.holding = null; w.level.onRelease?.(w, h.id, h.seconds);
  }
  take(o: PlacedObject): boolean {
    const w = this.w, p = w.player, i = p.bag[p.slot] === null ? p.slot : p.bag.indexOf(null);
    if (i < 0) { w.bagFull(); w.hero.play('refuse', .3); return false; }
    const id = o.model as ItemId; this.flights.push({ model: id, yaw: o.yaw, flip: o.flip, from: { ...o.pos }, t: 0 });
    const on = w.surfaceUnder(o); w.removeObject(o.uid); p.bag[i] = id; p.slot = i; this.pose[i] = { yaw: o.yaw, flip: o.flip }; this.out = true; this.vise(); this.target = null; this.from = { ...o.pos };
    w.hero.play('pick', .28, () => { w.sfx('item_take', o.pos, { of: id, on }); }); w.noise(o.pos, 25); w.burst('dust', { ...o.pos, z: o.pos.z + 1 }, 3); w.level.onPick?.(w, o); return true;
  }
  /** Tourne ou bascule un objet posé, avec ce qu'il porte. */
  spin(o: PlacedObject, turn: number, flip: boolean) {
    const w = this.w; this.last = o.uid;
    if (turn) {
      const a = (turn * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a);
      for (const q of w.stackedOn(o)) { const dx = q.pos.x - o.pos.x, dy = q.pos.y - o.pos.y; q.pos.x = o.pos.x + dx * c - dy * s; q.pos.y = o.pos.y + dx * s + dy * c; q.yaw = (q.yaw + turn + 16) % 16; }
      o.yaw = (o.yaw + turn + 16) % 16; w.sfx('item_rotate', o.pos, { of: o.model, on: w.surfaceUnder(o), rate: 1 + (o.yaw % 4 === 0 ? .16 : 0) }); w.noise(o.pos, 18);
    }
    if (flip) { o.flip = ((o.flip + 1) % 3) as Flip; w.sfx('item_flip', o.pos, { of: o.model, on: w.surfaceUnder(o) }); w.noise(o.pos, 40); w.burst('dust', { ...o.pos, z: o.pos.z + 1 }, 3); }
    w.hero.play('push_rotate', .25); w.settle();
  }
}
