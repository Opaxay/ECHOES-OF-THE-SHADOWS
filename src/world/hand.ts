/**
 * LA MAIN : prendre, viser, tourner, basculer, poser. Le geste le plus répété du jeu.
 * Règle de lecture, sans exception : un fantôme visible = « use » pose ici ; une lisière visible = « use » agit là. Jamais les deux.
 * Ce que le pointeur montre passe avant ce qui est aux pieds. Main pleine, un appui pose et ne reprend jamais rien. Main vide, rien de ce qui se manipule n'est sourd : trop loin, il fait un pas vers la chose.
 * Une lampe à pied en main suit la même règle : le clic la pose là où l'on montre, la molette règle sa hauteur : vers le haut, elle monte. Seul ce qu'on montre en plein passe avant.
 * Main pleine, un point d'action à portée passe avant la pose, sauf si le joueur vise une place libre : on ne lâche pas un objet devant une porte en voulant l'ouvrir. Montré en plein mais trop loin, il s'en approche, l'objet toujours en main.
 */
import type { Flip, ItemId, PlacedObject, PropId, SfxOpts, Vec2, Vec3 } from '../core/types';
import type { GameInput } from '../input/input';
import type { BrazierState } from '../levels/api';
import { voxelFrame } from '../art/voxsprite';
import { damp, dist, inPoly, inRect, polyDist } from './geom';
import { crosses, DEBOUT, shapeOf } from './items';
import { front as ahead, hausse, NOTCH } from './lampes';
import { fireZ, LANTERN } from './lantern';
import { MAIN, Passages } from './passages';
import { facingVec } from './player';
import type { GameWorld } from './index';

export const REACH = 56;
/** Aucun lieu d'action ne demande d'être au pixel près. */
export const MIN_R = 20;
/** Reparti de tant de px sans plus rien montrer, il ne vise plus : quelques pas pour ajuster ne comptent pas. */
const LEAVES = 16;
/** Autour d'une table, ce qui est encore elle : l'air au-dessus, son ombre devant, ses côtés, px. */
const AIR = { haut: 18, bas: 3, cote: 5 } as const;
/** Trop loin, il s'avance d'autant de px au plus pour finir le geste ; au-delà, un seul pas de `un` px et la main tendue. */
const PAS = { max: 26, un: 14 };
/** De combien une chose hors de portée doit être mieux montrée qu'une proche. Main pleine, `lieu` laisse libre le sol à son pied, où l'on peut vouloir poser. */
const LOIN = { tout: 7, lieu: 2.6, feu: 1 };
/** Un mât de lampe n'a que trois px de large : à tant de px de son dessin, on le montre encore. */
const MAT = 3;
/** Le dessus d'un objet attire celui qu'on tient : px à l'image, sur son dessin et à côté ; px au sol sans souris ; et ce qu'il faut de plus pour s'en détacher. */
const AIMANT = { dessus: 16, autour: 8, sol: 8, pris: 14, garde: 3 };
/** `lantern` : la nôtre, posée. On ne la prend ainsi qu'en la montrant. */
export type Target = { kind: 'object'; uid: number } | { kind: 'hotspot' | 'brazier' | 'lamp' | 'lantern'; id: string };
/** Une chose qui se manipule : px qui manquent pour l'atteindre (0 ou moins : à portée), écart au pointeur, écart au héros selon ce qu'il a devant lui. */
interface Chose { t: Target; at: Vec2; lack: number; gap: number; face: number }
/** Vers quoi il s'avance, et ce qu'il y fera ; `left` : px qu'il s'accorde encore. */
interface Elan { t: Target; use: boolean; turn: number; flip: boolean; left: number; slow: number }
/** hauteur à laquelle ses mains serrent l'objet, px */
export const PRISE = 12;
/** ce qui est aussi haut que lui pend sous ses mains : au moins à tant de px du sol, sinon on croirait qu'il le pousse */
const BAS = 8;
/** De quel côté du corps il tient un objet, selon où il regarde ; de face, un peu de côté : il ne doit pas disparaître derrière. */
const COTE = { e: .09, s: .95, w: Math.PI - .09, n: -Math.PI / 2 } as const;
export interface Ghost { x: number; y: number; z: number; ok: boolean; /** il fera d'abord un pas ou deux : l'objet ira là où l'on voit le fantôme, pas au bout de son bras */ pas?: boolean }

const same = (a: Target | null, b: Target | null) => a?.kind === b?.kind && (a && b ? (a.kind === 'object' ? a.uid === (b as { uid: number }).uid : (a as { id: string }).id === (b as { id: string }).id) : a === b);
/** Décalages triés par distance : du plus proche au plus lointain, pour glisser jusqu'à la première place libre. */
const SPIRAL: Vec2[] = []; for (let y = -16; y <= 16; y += 2) for (let x = -16; x <= 16; x += 2) if (Math.hypot(x, y) <= 16) SPIRAL.push({ x, y }); SPIRAL.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

export class Hand {
  /** objet sorti du sac, prêt à être posé */
  out = false;
  ghost: Ghost | null = null; target: Target | null = null;
  pose: { yaw: number; flip: Flip }[] = [0, 1, 2, 3].map(() => ({ yaw: 0, flip: 0 }));
  /** ce que l'image montre pendant qu'un objet va de sa place à la main, de la main au sol, ou d'un cran à l'autre */
  readonly passages = new Passages();
  get flights() { return this.passages.vols; }
  /** la case où chaque objet était rangé : repris, il y retourne, la touche ne ment jamais */
  private cases = new Map<ItemId, number>();
  /** où l'image montre l'objet visé, et l'ombre qu'il porte : il glisse d'une place à l'autre, jamais il ne saute (l'ombre au mur agrandit chaque saut trois fois) */
  shown: Vec3 | null = null; prevShown: Vec3 | null = null;
  /** côté où il tient l'objet, en radians autour de lui : quand il se retourne, l'objet passe devant lui, jamais à travers */
  private cap: number = COTE.s;
  /** visée relative au héros, pour la manette */
  private stick: Vec2 = { x: 0, y: 0 }; private stickIdle = 9;
  /** il choisit une place : il a bougé la souris ou le stick, ou vient de sortir l'objet, et n'est pas reparti depuis */
  private aims = false; private mouse: Vec2 | null = null; /** px marchés depuis */ private walked = 0;
  private last: number | null = null;
  /** Ce qu'il vient de régler : une lampe qui descend, un objet qui bascule ne sont plus sous le curseur. Tant qu'on n'a pas bougé la souris ni fait un pas, c'est encore eux. */
  private regle: Target | null = null;
  /** ce qu'on montre, hors d'atteinte */
  private beyond: Chose | null = null; private elan: Elan | null = null; /** main pleine, ce vers quoi un clic l'a envoyé : le curseur le désigne encore tant qu'il n'a pas bougé, même si l'image a glissé dessous */ private envoi: Target | null = null; /** objet sur lequel le fantôme est posé */ private perch: number | null = null;
  /** la place qu'il rejoint pour y poser ce qu'il tient */ private depose: { g: Ghost; left: number; slow: number } | null = null;
  /** d'où vient l'objet qu'on vient de prendre : son ombre part de là */
  private from: Vec3 | null = null;

  constructor(private w: GameWorld) {}
  get item(): ItemId | null { return this.out ? this.w.player.bag[this.w.player.slot] ?? null : null; }
  /** Main pleine : il avance un instant ce qu'il tient vers l'endroit où ça ne va pas, et le ramène. C'est toute la réponse, sans une icône. */
  private montre = { x: 0, y: 0, t: 0 };
  /** L'objet tel qu'on le voit, à hauteur de main. Lanterne en main, il reste sous la cape : seul le fantôme se voit. */
  carried(): PlacedObject | null {
    const { w } = this, p = w.player, model = this.item, m = this.montre, k = m.t > 0 ? Math.sin(m.t * Math.PI) : 0; if (!model || (w.inHand && !k) || w.hero.mode !== 'walk' || w.inSnuff) return null; const { yaw, flip } = this.pose[p.slot]!, q = w.hero.paume; // entre ses deux mains, si l'image les montre
    return { uid: -2, model, yaw, flip, pos: { x: p.pos.x + (q ? q.x : Math.cos(this.cap) * 10) + m.x * k, y: p.pos.y + (q ? q.y : Math.sin(this.cap) * 7) + m.y * k, z: p.z + 3 * k + Math.max(BAS, PRISE - shapeOf(w.models, model, flip).height / 2) }, castsShadow: true, visible: true };
  }
  /**
   * L'objet là où il porte ombre devant une lanterne posée, et cette ombre compte. UN objet = UNE ombre :
   * celle de l'endroit où on va le poser, ou celle de la main s'il n'y a pas de place.
   */
  held(): PlacedObject | null { const c = this.w.inHand ? null : this.carried(), g = this.ghost; return c && g?.ok ? { ...c, pos: { x: g.x, y: g.y, z: g.z } } : c; }
  /** L'objet là où « use » le poserait, ou null si la place manque. */
  aimed(): PlacedObject | null {
    const g = this.ghost, model = this.item; if (!model || !g?.ok) return null; const { yaw, flip } = this.pose[this.w.player.slot]!;
    return { uid: -1, model, yaw, flip, pos: { x: g.x, y: g.y, z: g.z }, castsShadow: true, visible: true };
  }
  /** L'objet se voit dans ses mains : il ne l'a pas sous la cape, et ne l'attend plus. */
  get porte() { return this.carried() !== null && !this.passages.attend(this.item); }
  /** Contre lui, sous la cape. */
  corps(model: ItemId): Vec3 { const { w } = this, p = w.player; return { x: p.pos.x, y: p.pos.y - 1, z: p.z + Math.max(2, 18 - shapeOf(w.models, model, 0).height / 2) }; }
  /** Où l'image montre en ce moment l'objet qu'il tient. */
  private tenu(model: ItemId): Vec3 { const c = this.carried()?.pos ?? null, a = c ?? this.corps(model), v = this.passages.versMain(model); return v ? this.passages.ou(v, a, !c) : a; }
  stow() { if (!this.out) return false; const id = this.item, c = id && this.carried(); if (id && c) { const de = this.tenu(id); this.passages.sac(id, c.yaw, c.flip, de, false); } this.w.sfx('bag_close', this.w.player.pos, { of: this.item ?? undefined }); this.out = false; this.ghost = null; return true; }
  reset() { this.holding = null; this.out = false; this.suite = []; this.ghost = null; this.shown = this.prevShown = null; this.target = null; this.passages.clear(); this.last = this.regle = null; this.aims = false; this.beyond = this.elan = this.envoi = this.depose = null; this.montre.t = 0; }

  update(dt: number) {
    this.suite.shift()?.(); this.passages.update(this.w.hero.retenu ? 0 : dt); this.aimStep(dt); this.follow(dt); }
  /** L'image rattrape la visée : vite de loin, collée de près. */
  private follow(dt: number) {
    const g = this.ghost?.ok ? this.ghost : null, s = this.shown; this.prevShown = s; if (!g) { this.shown = this.prevShown = null; return; }
    if (this.passages.attend(this.item)) return; // il est encore à sa place, son ombre avec lui
    if (!s) { const h = this.from ?? this.carried()?.pos ?? g; this.shown = this.prevShown = { x: h.x, y: h.y, z: h.z }; this.from = null; return; }
    const v = Math.hypot(g.x - s.x, g.y - s.y) < 5 ? 34 : 15; this.shown = { x: damp(s.x, g.x, v, dt), y: damp(s.y, g.y, v, dt), z: damp(s.z, g.z, v, dt) };
  }
  private aimStep(dt: number) {
    const w = this.w, inp = w.input, p = w.player;
    this.montre.t = Math.max(0, this.montre.t - dt / .5);
    let tour = COTE[p.facing] - this.cap; tour = Math.atan2(Math.sin(tour), Math.cos(tour)); if (Math.abs(tour) > 2.6) tour = this.cap > 0 && this.cap < 1.57 ? Math.abs(tour) : -Math.abs(tour); // d'un flanc à l'autre, par devant
    this.cap += tour * (1 - Math.exp(-15 * dt)); this.cap = Math.atan2(Math.sin(this.cap), Math.cos(this.cap));
    if (this.holding) { this.keep(dt); this.ghost = null; this.target = null; return; }
    if (!w.hero.canAct || w.inSnuff) { this.ghost = null; this.target = null; this.elan = this.depose = null; return; }
    this.slots();
    // préférence au dernier objet manié, pour défaire d'un geste ; elle tombe dès qu'on s'en éloigne
    const last = this.last === null ? null : w.object(this.last); if (!last || dist(last.pos, p.pos) > REACH) this.last = null;
    if (this.out && !p.bag[p.slot]) this.out = false;
    if (this.out && inp.pressed('cancel') && !w.left) this.stow();

    const ptr = this.pointer(dt), turn = (inp.pressed('rotR') ? 1 : 0) - (inp.pressed('rotL') ? 1 : 0), flip = inp.pressed('flip');
    if (turn && (this.item || this.target)) w.did('rotR'); if (flip && (this.item || this.target)) w.did('flip');
    if (this.depose) { if (this.rejoint(dt)) return; }
    if (this.item) {
      const pose = this.pose[p.slot]!;
      if (turn || flip) this.passages.tourne(MAIN, turn, flip);
      if (turn) { pose.yaw = (pose.yaw + turn + 16) % 16; this.cran(p.pos, pose.yaw, { of: this.item, gain: .5 }); }
      if (flip) { pose.flip = ((pose.flip + 1) % 3) as Flip; w.sfx('item_flip', p.pos, { of: this.item, gain: .7 }); }
      if (this.envoi && (Math.hypot(inp.move.x, inp.move.y) > .15 || !this.chose(this.envoi))) this.envoi = null;
      const sur = this.onto(ptr, this.item, pose.flip); this.ghost = sur ?? this.place(ptr.at, this.item, pose.flip, this.pas(ptr));
      const vise = this.aims || !!this.envoi, montre = this.pick(ptr, 'strict'), loin = (sur && !this.envoi) || (!vise && (inp.device === 'pad' || !inp.aim)) ? null : this.beyond;
      const proche = vise && (this.ghost.ok || loin) ? null : this.pick(ptr, 'near'), t = vise ? montre ?? proche : proche ?? montre;
      if (t || loin) this.ghost = null; this.aimAt(t);
      if (inp.pressed('use')) {
        if (loin && !t) { this.beyond = loin; this.envoi = loin.t; this.vers(ptr, true, 0, false); }
        else { this.elan = null; if (this.ghost?.pas) this.depose = { g: this.ghost, left: PAS.max + 8, slow: 0 }; else if (this.ghost) this.put(); else if (t) this.act(t); }
      }
      if (this.elan) this.avance(dt);
    } else if (w.lampes.held) this.perche(ptr, turn, flip, dt);
    else {
      this.ghost = null; this.aimAt(this.pick(ptr, 'any'));
      const use = inp.pressed('use'); if (turn || flip) this.manie(this.target?.kind === 'lantern' && !this.montree ? this.w.lampes.pres : this.target, turn, flip);
      if (use && this.target) { this.elan = null; this.act(this.target); } else if ((use || turn || flip) && !this.target) { this.vers(ptr, use, turn, flip); if (use && !this.elan) this.auSac(); }
      if (this.elan) this.avance(dt);
    }
  }
  private depuisSac = 0;
  /** Un clic dans le vide, la chose qu'on croyait tenir dans le sac : il tâte son sac, et on l'y voit. */
  private auSac() { const w = this.w, p = w.player, id = p.bag[p.slot] ?? p.bag.find(b => !!b); if (!id || w.time - this.depuisSac < 1.2) return; this.depuisSac = w.time; w.sfx('bag_open', p.pos, { of: id, gain: .4 }); w.montreSac(); }
  /** Une lampe à pied dans la main. Sans rien viser, « use » la pose sous la main, comme sa touche. */
  private perche(ptr: { at: Vec2; view: Vec2 | null }, turn: number, flip: boolean, dt: number) {
    const w = this.w, l = w.lampes.held!, vu = this.pick(ptr, 'vu'), loin = this.beyond, g = this.aims && !vu && !loin ? this.place(ptr.at, l.model, 0, this.pas(ptr)) : null;
    const t = vu ?? (loin || g?.ok ? null : this.pick(ptr, 'near')); this.beyond = loin; this.aimAt(t); this.ghost = t ? null : g;
    if (vu && vu.kind !== 'hotspot' && vu.kind !== 'brazier') this.manie(vu, turn, flip); else if (turn && !loin) { w.lampes.turn(l.state.id, hausse(turn, w.input.device)); w.did('notch'); }
    const use = w.input.pressed('use');
    if (loin && (use || turn || flip)) this.vers(ptr, use, turn, flip);
    else if (use && t) { this.elan = null; this.act(t); }
    else if (use && g && !g.ok) this.refuse(g, l.model);
    else if (use && g?.pas) this.depose = { g, left: PAS.max + 8, slow: 0 };
    else if (use) this.plante(g);
    if (this.elan) this.avance(dt);
  }
  /** Il pose la lampe là, ou sous sa main. */
  private plante(g: Ghost | null) { const w = this.w; if (g) this.face(g); w.did('use'); w.lampes.held!.put(g ? { x: g.x, y: g.y, z: g.z } : undefined); this.ghost = null; }
  /** De combien il s'avancerait pour poser : seulement quand la souris montre vraiment une place. */
  private pas(ptr: { view: Vec2 | null }) { return this.aims && ptr.view && this.w.input.device !== 'pad' && this.w.input.aim ? PAS.max : 0; }
  /** Il va jusqu'à la place montrée, ce qu'il tient à la main ; le fantôme l'y attend. Vrai tant qu'il y va, ou s'il vient d'y poser. */
  private rejoint(dt: number): boolean {
    const w = this.w, d = this.depose!, l = w.lampes.held, m = w.input.move, tient = this.item ?? l?.model, fin = () => { this.depose = null; };
    if (!tient || Math.hypot(m.x, m.y) > .15 || (['use', 'lantern', 'helmet', 'bell', 'flip', 'rotL', 'rotR', 'veil'] as const).some(a => w.input.pressed(a))) { fin(); return false; }
    this.aimAt(null); this.ghost = d.g; if (dist(d.g, w.player.pos) <= REACH) { fin(); const ok = this.fits(d.g.x, d.g.y, tient, this.item ? this.pose[w.player.slot]!.flip : 0) !== null; if (!ok) this.refuse(d.g, tient); else if (this.item) this.put(); else this.plante(d.g); return true; }
    d.left -= w.hero.speed * dt; d.slow = w.hero.speed < 12 ? d.slow + dt : 0; if (d.left > 0 && d.slow <= .15) return true; fin(); this.refuse(d.g, tient); return true;
  }
  private aimAt(t: Target | null) { if (!same(t, this.target)) this.target = t; }

  /** Il regarde ce qu'il touche. Ce qui est déjà devant lui, même de biais, ne le fait pas pivoter : la lanterne qu'il tient bougerait pour rien. */
  private regarde(q: Vec2) { const p = this.w.player, f = facingVec(p.facing), dx = q.x - p.pos.x, dy = q.y - p.pos.y, d = Math.hypot(dx, dy); if (this.w.hero.speed < 7 && d > 6 && dx * f.x + dy * f.y < d * .64) this.face(q); }
  private face(q: Vec2) { const p = this.w.player, dx = q.x - p.pos.x, dy = q.y - p.pos.y; p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; }

  /** Tourne, bascule, ou règle la flamme : ce que la molette fait à la chose. */
  private manie(t: Target | null, turn: number, flip: boolean) {
    const w = this.w, o = t?.kind === 'object' ? w.object(t.uid) : null; if (o || t?.kind === 'lamp') this.regle = t;
    if (o) this.spin(o, turn, flip); else if (turn && t?.kind === 'lamp') { for (let k = Math.abs(turn); k > 0; k--) w.lampes.turn(t.id, hausse(Math.sign(turn), w.input.device)); w.did('notch'); }
  }

  // ── un pas vers la chose ──
  /** Où l'emmène son élan, tant que le joueur ne le mène pas lui-même. */
  get lead(): Vec2 | null { const c = this.depose ? { at: this.depose.g } : this.elan && this.chose(this.elan.t), p = this.w.player.pos; if (!c) return null; const d = dist(p, c.at) || 1; return { x: (c.at.x - p.x) / d, y: (c.at.y - p.y) / d }; }
  private chose(t: Target) { return this.choses(null).find(c => same(c.t, t)) ?? null; }
  /** Rien à portée : ce qu'on montre plus loin, ou, sans rien montrer, ce qu'il a juste devant lui. */
  private vers(ptr: { view: Vec2 | null }, use: boolean, turn: number, flip: boolean) {
    const p = this.w.player, f = facingVec(p.facing), suits = (c: Chose) => use || c.t.kind === 'object' || (c.t.kind === 'lamp' && turn !== 0); let c = this.beyond;
    if (!c && (!this.aims || !ptr.view)) for (const q of this.choses(null)) { const dx = q.at.x - p.pos.x, dy = q.at.y - p.pos.y; if (q.t.kind !== 'lantern' && q.lack <= PAS.max && suits(q) && dx * f.x + dy * f.y > .75 * Math.hypot(dx, dy) && (!c || q.face < c.face)) c = q; }
    if (!c || !suits(c)) return; const e = this.elan && same(this.elan.t, c.t) ? this.elan : null, loin = c.lack > PAS.max;
    // des crans de molette pendant qu'il s'avance : ils comptent tous
    this.elan = { t: c.t, use: use || !!e?.use, turn: turn + (e?.turn ?? 0), flip: flip !== !!e?.flip, left: loin ? PAS.un : c.lack + 4, slow: 0 };
  }
  private avance(dt: number) {
    const w = this.w, e = this.elan!, m = w.input.move, c = this.chose(e.t); if (!c || Math.hypot(m.x, m.y) > .15 || (['lantern', 'helmet', 'bell', 'cancel'] as const).some(a => w.input.pressed(a))) { this.elan = null; return; }
    if (c.lack <= 0) { this.elan = null; this.aimAt(c.t); if (e.turn || e.flip) this.manie(c.t, e.turn, e.flip); if (e.use) this.act(c.t); return; }
    e.left -= w.hero.speed * dt; e.slow = w.hero.speed < 12 ? e.slow + dt : 0; const bute = e.slow > .1; if (e.left > 0 && !bute) return;
    // il n'ira pas plus loin : la main se tend quand même, et contre un obstacle on l'entend
    this.elan = null; this.face(c.at); w.hero.play('use', .3); if (bute) w.sfx('item_refuse', w.player.pos, { gain: .3 });
  }

  // ── sac ──
  /** Sorti de sa poche par sa touche. Sinon il vient d'être pris : la première pression de sa touche dit « je le veux en main », et il y est déjà. */
  private voulu = false;
  /** Il l'avance un instant devant lui : c'est bien ce qu'il tient. La même touche, ensuite, le range. */
  private brandit() { const w = this.w, p = w.player, f = facingVec(p.facing); this.voulu = true; w.sfx('bag_open', p.pos, { of: this.item ?? undefined, gain: .5 }); this.montre = { x: f.x * 8, y: f.y * 5 + 2, t: 1 }; }
  private slots() {
    const w = this.w, p = w.player, inp = w.input;
    const show = (i: number) => { this.voulu = true; p.slot = i; this.out = !!p.bag[i]; this.vise(); const id = this.item; if (id) { w.sfx('bag_open', p.pos, { of: id }); const q = this.pose[i]!; this.passages.sac(id, q.yaw, q.flip, this.corps(id), true); } };
    (['slot1', 'slot2', 'slot3', 'slot4'] as const).forEach((a, i) => { if (inp.pressed(a)) { if (!this.out || p.slot !== i) show(i); else if (this.voulu) this.stow(); else this.brandit(); } });
    const d = (inp.pressed('slotNext') ? 1 : 0) - (inp.pressed('slotPrev') ? 1 : 0); if (!d) return;
    if (!this.out && p.bag[p.slot]) return show(p.slot);
    for (let k = 1; k <= 4; k++) { const i = (p.slot + d * k + 8) % 4; if (p.bag[i]) return show(i); }
  }

  // ── visée ──
  private vise() { this.aims = true; this.walked = 0; this.envoi = this.regle = null; }
  /** Point visé au sol. `free` : le joueur montre vraiment un endroit (souris proche ou stick). */
  private pointer(dt: number): { at: Vec2; view: Vec2 | null } {
    const w = this.w, p = w.player, inp = w.input, f = facingVec(p.facing), base = { x: f.x * 26, y: f.y * 22 + (f.y ? 0 : 3) };
    const s = inp.aimStick, m = Math.hypot(s.x, s.y); this.stickIdle = m > 0 ? 0 : this.stickIdle + dt;
    if ((this.walked += w.hero.speed * dt) > LEAVES) this.aims = false; if (Math.hypot(inp.move.x, inp.move.y) > .15) this.regle = null; if (m > 0) this.vise();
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
    if (!this.mouse || dist(inp.aim, this.mouse) > 6) { this.mouse = { ...inp.aim }; this.envoi = this.regle = null; if (near && !inp.pressed('use')) this.vise(); }
    // la souris montre ce qu'on VOIT : le dessus d'une table est dessiné plus haut que son pied
    let at: Vec2 = { x: v.x, y: v.y + p.z };
    for (const h of w.supportHeights(v)) { const q = w.supportAt(v.x, v.y + h); if (Math.abs(q - h) < 1.6 && v.y + h > at.y) at = { x: v.x, y: v.y + h }; }
    return { at: this.item ? this.vraiment(v, at) : at, view: v };
  }
  /**
   * Main pleine, on montre où l'on VEUT la chose, pas où son pied tombe : à hauteur de ce qu'elle aura de haut, au-dessus de la table, ou sur le drap où son ombre doit venir. Au pied de la lettre, elle finissait derrière, cachée.
   */
  private vraiment(v: Vec2, at: Vec2): Vec2 {
    const w = this.w, p = w.player; if (p.z > .5) return at;
    for (const o of w.room.occluders) if (o.kind === 'box' && o.aimant && p.pos.y > o.y0 && v.x > o.x0 - AIR.cote && v.x < o.x1 + AIR.cote && v.y > o.y0 - o.z1 - AIR.haut && v.y < o.y1 + AIR.bas) return { x: Math.max(o.x0 + 3, Math.min(o.x1 - 3, v.x)), y: v.y + o.z1 >= o.y0 && v.y + o.z1 <= o.y1 ? v.y + o.z1 : (o.y0 + o.y1) / 2 };
    for (const s of w.room.screens) if (s.devant && p.pos.y >= s.y && v.x > s.x0 && v.x < s.x1 && v.y > s.y - s.z1 && v.y < s.y + 2) return { x: v.x, y: s.y + 8 };
    return at;
  }

  /** Tout ce qui se manipule ici, à portée ou non. */
  private choses(view: Vec2 | null): Chose[] {
    const w = this.w, p = w.player, f = facingVec(p.facing), out: Chose[] = [], front = (at: Vec2) => ahead(p.pos, f, at);
    /** écart entre le pointeur et le dessin de la chose ; 0 à l'intérieur. `centre` : ce que coûte de la montrer loin de son milieu (une porte se montre aussi bien par le haut) */
    const gap = (x0: number, x1: number, y0: number, y1: number, centre = .3) => { if (!view) return Infinity; const dx = Math.max(x0 - view.x, 0, view.x - x1), dy = Math.max(y0 - view.y, 0, view.y - y1), c = Math.hypot(view.x - (x0 + x1) / 2, view.y - (y0 + y1) / 2); return Math.hypot(dx, dy) * 1.5 + c * centre; };
    for (const o of w.objects) {
      if (!w.pickable(o) || Math.abs(o.pos.z - p.z) > 44) continue; const s = shapeOf(w.models, o.model, o.flip), d = dist(p.pos, o.pos);
      // pointeur sur un pixel dessiné : sans discussion, l'objet le plus en avant
      const g = view && this.over(o, view) ? -100 - o.pos.y - o.pos.z * .1 : gap(o.pos.x - s.r - 2, o.pos.x + s.r + 2, o.pos.y - o.pos.z - s.height - 2, o.pos.y - o.pos.z + s.r * .7 + 2);
      out.push({ t: { kind: 'object', uid: o.uid }, at: o.pos, lack: d - REACH - s.r, gap: g, face: d < 36 + s.r ? 40 + front(o.pos) - (o.uid === this.last ? 14 : 0) : Infinity });
    }
    for (const h of w.hotspots) if (h.enabled) {
      const o = h.prop === undefined ? null : w.object(h.prop), s = o && shapeOf(w.models, o.model, o.flip), q = h.sol, dedans = !!q && !!view && view.x >= q.x0 && view.x <= q.x1 && view.y >= q.y0 - p.z && view.y <= q.y1 - p.z;
      out.push({ t: { kind: 'hotspot', id: h.id }, at: h, lack: dist(p.pos, h) - Math.max(MIN_R, h.r), gap: dedans ? -20 : o && s ? (view && this.over(o, view) ? -100 : gap(o.pos.x - s.r, o.pos.x + s.r, o.pos.y - o.pos.z - s.height, o.pos.y - o.pos.z + s.r * .7)) : gap(h.x - (h.vise?.l ?? 9), h.x + (h.vise?.l ?? 9), h.y - p.z - (h.vise?.h ?? 42), h.y - p.z + 6, h.vise && .08) - 2, face: 34 + front(h) }); // jusqu'à l'étincelle qui le signale
    }
    for (const { prop, state: l } of w.lampes.all) {
      if (l.carried || l.fixe || Math.abs(l.pos.z - p.z) >= 40) continue; const h = NOTCH[l.notch];
      out.push({ t: { kind: 'lamp', id: l.id }, at: l.pos, lack: dist(l.pos, p.pos) - LANTERN.takeReach + 1e-6, gap: prop && view && this.over(prop, view, MAT) ? -100 - l.pos.y - l.pos.z * .1 : gap(l.pos.x - 7, l.pos.x + 7, l.pos.y - l.pos.z - h - 8, l.pos.y - l.pos.z + 5), face: 40 + front(l.pos) });
    }
    // un feu éteint : on montre ses braises, c'est lui, même si un objet touche son pied. Sans flamme en main il ne s'offre pas, mais il répond à qui le montre (`froid`)
    for (const b of w.braziers) if (!b.lit) {
      const z = fireZ(b), corps = view && w.objects.find(o => !w.pickable(o) && o.model === (b.model ?? 'brasero') && Math.hypot(o.pos.x - b.pos.x, o.pos.y - b.pos.y) < 1.5), vu = corps && this.over(corps, view!) ? -100 - b.pos.y : null;
      if (w.canKindle || vu !== null) out.push({ t: { kind: 'brazier', id: b.id }, at: b.pos, lack: dist(p.pos, b.pos) - 38, gap: vu ?? gap(b.pos.x - 9, b.pos.x + 9, b.pos.y - z - 6, b.pos.y + 5), face: w.canKindle ? 38 + front(b.pos) : Infinity });
    }
    const l = w.lantern; if (!l.carried && !l.auBec && !w.bare && Math.abs(l.pos.z - p.z) < 40) { const g = gap(l.pos.x - 4, l.pos.x + 4, l.pos.y - l.pos.z - 14, l.pos.y - l.pos.z + 2); const dessus = view && Math.abs(view.x - l.pos.x) <= 5 && view.y <= l.pos.y - l.pos.z + 2 && view.y >= l.pos.y - l.pos.z - 14; /* montrée elle-même, la plus en avant l'emporte, comme partout */ if (g < 8) out.push({ t: { kind: 'lantern', id: 'lanterne' }, at: l.pos, lack: dist(l.pos, p.pos) - LANTERN.takeReach + 1e-6, gap: dessus ? -100 - l.pos.y - l.pos.z * .1 : g, face: Infinity }); }
    return out;
  }
  /**
   * Cible la plus pertinente. 'any' : ce qu'on montre, sinon devant soi ; montré mais trop loin, rien d'autre ne le remplace (`beyond`).
   * 'vu' : tout ce que le pointeur touche en plein, une lampe à pied dans la main.
   * Main pleine, seulement les lieux d'action et les feux. 'strict' : pile sous le pointeur, il passe avant la pose ; de loin, son pied reste une place où poser. 'near' : à portée, où qu'on regarde.
   */
  private pick(ptr: { view: Vec2 | null }, mode: 'any' | 'vu' | 'strict' | 'near'): Target | null {
    const garde = this.regle && (mode === 'any' || mode === 'vu') ? this.chose(this.regle) : null; if (garde && garde.lack <= 0) { this.beyond = null; this.montree = true; return garde.t; }
    let best: Chose | null = mode === 'strict' && this.envoi ? this.chose(this.envoi) : null, bs = best ? -Infinity : Infinity; this.beyond = null;
    for (const c of this.choses(ptr.view)) {
      const near = c.lack <= 0; if (mode !== 'any' && mode !== 'vu' && ((mode === 'near' && !near) || (c.t.kind !== 'hotspot' && c.t.kind !== 'brazier'))) continue;
      // le contour d'une chose lointaine n'est qu'une approximation : à montrer aussi bien, la plus proche l'emporte
      const plein = mode === 'strict' || mode === 'vu'; let s = c.gap < (plein ? 5 : 15) - (near ? 0 : plein && c.t.kind === 'hotspot' ? LOIN.lieu : plein && c.t.kind === 'brazier' ? LOIN.feu : LOIN.tout) ? c.gap + (near ? 0 : LOIN.tout) : !plein && near ? c.face : Infinity; if (same(c.t, this.target)) s -= 4; if (s < bs) { bs = s; best = c; }
    }
    if (mode === 'any') {
      this.montree = !!best && best.gap < 15;
      // deux flammes à ses pieds et rien de montré : la nôtre d'abord, jamais la lampe à pied à sa place
      if (best?.t.kind === 'lamp' && !this.montree && this.w.lamp.near && !this.w.bare && !this.dosA(this.w.lantern.pos, best.at)) { this.beyond = null; return { kind: 'lantern', id: 'lanterne' }; }
    }
    if (best && best.lack > 0) { this.beyond = best; return null; } return best?.t ?? null;
  }

  /** La chose visée l'est vraiment : le pointeur est dessus, ou l'on vient de la régler. Sinon elle est seulement devant lui. */
  montree = false;
  /** Sans souris, on montre du corps : il tourne le dos à `a`, et `b` est juste devant lui. */
  dosA(a: Vec2, b: Vec2) { const w = this.w, p = w.player, f = facingVec(p.facing), vers = (q: Vec2) => ((q.x - p.pos.x) * f.x + (q.y - p.pos.y) * f.y) / (dist(q, p.pos) || 1); return !(this.aims && w.input.aim && w.input.device !== 'pad') && dist(a, p.pos) > 6 && vers(a) < -.3 && vers(b) > .7; }

  /** `marge` : à tant de px d'un pixel dessiné, c'est encore dessus. */
  private over(o: PlacedObject, v: Vec2, marge = 0) {
    const m = this.w.models[o.model]; if (!m) return false; const f = voxelFrame(m, o.yaw, o.flip), a = f.surface.albedo, x = Math.floor(v.x) - Math.round(o.pos.x) + f.ax, y = Math.floor(v.y) - Math.round(o.pos.y) + Math.round(o.pos.z) + f.ay;
    for (let j = Math.max(0, y - marge); j <= Math.min(a.h - 1, y + marge); j++) for (let i = Math.max(0, x - marge); i <= Math.min(a.w - 1, x + marge); i++) if (a.data[(j * a.w + i) * 4 + 3]! > 0) return true; return false;
  }

  // ── pose ──
  /** Sur un autre objet : son dessus attire le fantôme, s'il existe et que l'objet y tient. */
  private onto(ptr: { at: Vec2; view: Vec2 | null }, item: ItemId | PropId, flip: Flip): Ghost | null {
    const w = this.w, p = w.player, v = w.input.device === 'pad' ? null : ptr.view, was = this.perch, l: { x: number; y: number; z: number; uid: number; d: number }[] = []; this.perch = null;
    const sol = v || w.objects.length === 0 ? 0 : this.fits(Math.round(ptr.at.x), Math.round(ptr.at.y), item, flip) === 0 ? AIMANT.sol : AIMANT.pris; // la place montrée au sol est prise : autant monter dessus
    for (const o of w.objects) {
      if (!o.visible || dist(o.pos, p.pos) > REACH + 14) continue; const max = (v ? (this.over(o, v) ? AIMANT.dessus : AIMANT.autour) : sol) + (o.uid === was ? AIMANT.garde : 0);
      for (const q of w.tops(o)) { const d = v ? Math.hypot(q.x - v.x, q.y - q.z - v.y) : Math.hypot(q.x - ptr.at.x, q.y - ptr.at.y); if (d < max) l.push({ x: Math.round(q.x), y: Math.round(q.y), z: q.z, uid: o.uid, d }); }
    }
    l.sort((a, b) => a.d - b.d); for (const q of l.slice(0, 12)) { const z = this.fits(q.x, q.y, item, flip); if (z !== null && Math.abs(z - q.z) < 2) { this.perch = q.uid; return { x: q.x, y: q.y, z, ok: true }; } } return null;
  }
  /** Où l'objet irait vraiment : à portée, au pixel près, glissé jusqu'à la place libre la plus proche. `pas` : il s'avancerait d'autant au plus, si rien ne l'en empêche ; montré plus loin encore, l'objet revient au bout de son bras. */
  place(want: Vec2, item: ItemId | PropId, flip: Flip, pas = 0): Ghost {
    const p = this.w.player, dx = want.x - p.pos.x, dy = want.y - p.pos.y, l = Math.hypot(dx, dy), va = pas > 0 && l > REACH && l <= REACH + pas + 8 && this.passe({ x: dx / l, y: dy / l }, Math.min(l, REACH + pas) - REACH + 2), max = va ? REACH + pas : REACH, k = l > max ? max / l : 1;
    const x = Math.round(p.pos.x + dx * k), y = Math.round(p.pos.y + dy * k);
    for (const o of SPIRAL) { const q = { x: x + o.x, y: y + o.y }, z = this.fits(q.x, q.y, item, flip, max); if (z !== null) return { ...q, z, ok: true, ...(va && dist(q, p.pos) > REACH ? { pas: true } : {}) }; }
    return { x, y, z: 0, ok: false };
  }
  /** Peut-il avancer de `d` px par là, sans mur ni vide ? */
  private passe(u: Vec2, d: number) { const w = this.w, p = w.player; if (p.z > .5) return false; for (let k = 3; k < d + 3; k += 3) { const x = p.pos.x + u.x * Math.min(k, d), y = p.pos.y + u.y * Math.min(k, d); if (w.room.solids.some(q => polyDist(q, x, y) < 6) || w.room.voids.some(q => inPoly(q, x, y) || polyDist(q, x, y) < 6)) return false; } return true; }
  /** Hauteur de pose en (x, y), ou null si c'est impossible. */
  fits(x: number, y: number, item: ItemId | PropId, flip: Flip, allonge = REACH): number | null {
    const w = this.w, p = w.player; if (Math.hypot(x - p.pos.x, y - p.pos.y) > allonge + 3) return null;
    const s = shapeOf(w.models, item, flip), plat = w.platformUnder(p.pos, p.z), yaw = this.item === item ? this.pose[p.slot]!.yaw : 0;
    if (plat && !inRect(plat.rect, x, y)) return null;
    const z = plat ? plat.z : w.supportAt(x, y);
    if (!plat && z < 1) {
      const m = Math.min(s.r, 5); for (const q of w.room.solids) if (polyDist(q, x, y) < m) return null;
      for (const q of w.room.voids) if (inPoly(q, x, y) || polyDist(q, x, y) < Math.min(3, s.r * .6)) return null; // au bord du vide, il ne dépasse pas
      if (x < 4 || y < 4 || x > w.room.art.w - 4 || y > w.room.art.h - 2) return null;
    }
    // rien ne traverse rien ; mais ce qui ne se touche pas peut se tenir tout contre : une arche juste derrière une table basse, dans les deux ordres
    for (const o of w.objects) if (o.visible && crosses(w.models, { model: item, yaw, flip }, { x, y, z }, o)) return null;
    for (const b of w.braziers) if (Math.hypot(x - b.pos.x, y - b.pos.y) < 9 + s.r * .4 && z < fireZ(b)) return null;
    const l = w.lantern; if (!l.carried && Math.abs(l.pos.z - z) < 8 && Math.hypot(x - l.pos.x, y - l.pos.y) < 4 + s.r * .5) return null;
    // une lampe à pied plantée juste devant notre lanterne la cacherait tout entière
    if (!l.carried && !w.bare && l.pos.z < 4 && z < 4 && item.startsWith('lampe_rampe') && Math.abs(x - l.pos.x) < 9 && y >= l.pos.y && y < l.pos.y + 24) return null;
    for (const { state: q } of w.lampes.all) if (!q.carried && z < q.pos.z + NOTCH[q.notch] && Math.hypot(x - q.pos.x, y - q.pos.y) < 6 + s.r * .4) return null;
    for (const v of w.watchers) if (dist(v.pos, { x, y }) < 12) return null;
    return z;
  }
  /** Pas de place là : il l'avance, et le ramène. */
  private refuse(g: Vec2, of: ItemId | PropId) {
    const w = this.w, p = w.player; w.sfx('item_refuse', p.pos, { of }); this.face(g); w.hero.play('refuse', .3); const dx = g.x - p.pos.x, dy = g.y - p.pos.y, d = Math.hypot(dx, dy) || 1; this.montre = { x: (dx / d) * 9, y: (dy / d) * 9, t: 1 };
  }
  put(): PlacedObject | null {
    const w = this.w, p = w.player, item = this.item, g = this.ghost; if (!item || !g) return null;
    if (!g.ok) { this.refuse(g, item); return null; }
    const { yaw, flip } = this.pose[p.slot]!, de = this.tenu(item), cape = !this.carried(), o = w.addObject(item, { x: g.x, y: g.y, z: g.z }, yaw, flip, { pickable: true });
    this.cases.set(o.model as ItemId, p.slot); p.bag[p.slot] = null; this.out = false; this.ghost = null; this.last = o.uid; this.target = { kind: 'object', uid: o.uid };
    w.did('use'); this.regarde(o.pos); w.hero.play('place', .28, () => { if (w.object(o.uid)) w.landed(o); }); this.passages.pose(o, de, Math.max(.1, w.hero.gesture?.at ?? 0), cape); w.noise(o.pos, 40); w.level.onPlace?.(w, o); return o;
  }

  // ── agir ──
  /** Il agit sur un lieu, un pas après l'appui : une scène qui guette la touche ne compte pas celui qui la lance. Le plus souvent elle prend la suite avec ses gestes à elle : pousser d'abord dans le vide les gâcherait. Sinon, au pas d'après, on voit sa main dessus. */
  private suite: (() => void)[] = [];
  private act(t: Target) {
    const w = this.w; w.did('use');
    if (t.kind === 'object') { const o = w.object(t.uid); if (o) this.take(o); }
    else if (t.kind === 'hotspot') {
      const h = w.hotspots.find(q => q.id === t.id), fait = () => { if (w.inSnuff) return; w.sfx('touch', h ?? w.player.pos); w.level.onUse?.(w, t.id); };
      if (h?.hold) w.hero.play('use', .3, () => { fait(); this.grasp(t.id); }); else this.suite.push(fait, () => { if (w.hero.canAct && !w.player.anim && !w.inSnuff) w.hero.play('use', .3, undefined, true); });
    }
    else if (t.kind === 'lamp') w.lampes.use(t.id);
    else if (t.kind === 'lantern') { w.inHand?.put(); w.lamp.take(); }
    else if (t.kind === 'brazier') { const b = w.braziers.find(q => q.id === t.id); if (b && !w.canKindle) { this.froid(b); return; } if (b) this.regarde(b.pos); w.hero.play('use', .35, () => { if (!w.inSnuff) w.setBrazier(t.id, true); }); }
  }
  /** Rien à lui donner : sa main fouille les cendres et en ressort vide. Puis il se tourne vers sa flamme, si elle brûle quelque part, et elle se redresse : c'est elle qui manque. */
  private froid(b: BrazierState) {
    const w = this.w, at = { ...b.pos, z: fireZ(b) }, l = w.lantern; this.face(b.pos); w.hero.play('use', .35, () => { w.sfx('item_refuse', b.pos, { gain: .7 }); w.burst('ash', at, 5); });
    w.run((function* (h: Hand) { yield .55; if (w.inSnuff || !l.lit || dist(l.pos, w.player.pos) > 240) return; if (!l.carried) { if (w.hero.speed < 7) h.face(l.pos); w.lamp.sursaut(); } else if (w.player.veiled) w.sfx('lantern_veil', w.player.pos, { gain: .5 }); })(this));
  }
  // ── un geste qui dure : tant que la touche est gardée, il reste ──
  holding: { id: string; seconds: number; /** clip tenu */ pose: string } | null = null;
  /** Option « gestes maintenus : un appui ». L'appui tient, le suivant lâche ; marcher aussi. */
  private get latch() { return (this.w.input as Partial<GameInput>).latch ?? false; }
  private grasp(id: string) {
    const w = this.w, h = w.hotspots.find(q => q.id === id), p = w.player; if (!h?.hold || !h.enabled || !(w.input.held('use') || this.latch) || !w.hero.canAct) return;
    this.face(h); p.vel = { x: 0, y: 0 }; this.holding = { id, seconds: 0, pose: h.hold };
  }
  private keep(dt: number) {
    const w = this.w, h = this.holding!, m = w.input.move; h.seconds += dt;
    const kept = this.latch ? h.seconds < .5 || !(w.input.pressed('use') || Math.hypot(m.x, m.y) > .5) : w.input.held('use');
    if (kept && !w.player.frozen && !w.hero.busy && !w.inSnuff && w.hotspots.some(q => q.id === h.id && q.enabled)) return;
    this.holding = null; w.level.onRelease?.(w, h.id, h.seconds);
  }
  take(o: PlacedObject): boolean {
    const w = this.w, p = w.player, chez = this.cases.get(DEBOUT[o.model] ?? o.model as ItemId) ?? p.slot, i = p.bag[chez] === null ? chez : p.bag[p.slot] === null ? p.slot : p.bag.indexOf(null);
    if (i < 0) { w.bagFull(); w.hero.play('refuse', .3); return false; }
    const id = o.model = DEBOUT[o.model] ?? o.model as ItemId; // c'est lui qu'on prend, qu'on a en main et qu'on nomme : assis, il ne l'était que là
    const on = w.surfaceUnder(o); w.removeObject(o.uid); p.bag[i] = id; p.slot = i; this.pose[i] = { yaw: o.yaw, flip: o.flip }; this.out = true; this.voulu = false; this.vise(); this.target = null; this.from = { ...o.pos };
    this.regarde(o.pos); w.hero.play('pick', .28, () => { w.sfx('item_take', o.pos, { of: id, on }); }); this.passages.prend(o, w.hero.gesture?.at ?? 0); w.noise(o.pos, 25); w.burst('dust', { ...o.pos, z: o.pos.z + 1 }, 3); w.level.onPick?.(w, o); return true;
  }
  private cranT = -9;
  /** Un cran s'entend, plus clair au quart de tour. Tourné vite, on n'entend plus que les quarts et de quoi suivre : seize fois de suite, c'était une crécelle. */
  private cran(at: Vec2, yaw: number, o: SfxOpts) {
    const w = this.w, quart = yaw % 4 === 0; if (!quart && Math.abs(w.time - this.cranT) < .3) return; this.cranT = w.time; w.sfx('item_rotate', at, { ...o, rate: quart ? 1.16 : 1 });
  }
  /** Tourne ou bascule un objet posé, avec ce qu'il porte. */
  spin(o: PlacedObject, turn: number, flip: boolean) {
    const w = this.w; this.last = o.uid;
    if (turn) {
      const a = (turn * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a);
      this.passages.tourne(o.uid, turn, false);
      for (const q of w.stackedOn(o)) { this.passages.tourne(q.uid, turn, false, { ...o.pos }); const dx = q.pos.x - o.pos.x, dy = q.pos.y - o.pos.y; q.pos.x = o.pos.x + dx * c - dy * s; q.pos.y = o.pos.y + dx * s + dy * c; q.yaw = (q.yaw + turn + 16) % 16; }
      o.yaw = (o.yaw + turn + 16) % 16; this.cran(o.pos, o.yaw, { of: o.model, on: w.surfaceUnder(o) }); w.noise(o.pos, 18);
    }
    if (flip) { this.passages.tourne(o.uid, 0, true); o.flip = ((o.flip + 1) % 3) as Flip; w.sfx('item_flip', o.pos, { of: o.model, on: w.surfaceUnder(o) }); w.noise(o.pos, 40); w.burst('dust', { ...o.pos, z: o.pos.z + 1 }, 3); }
    this.regarde(o.pos); w.hero.play('push_rotate', .25); w.settle();
  }
}
