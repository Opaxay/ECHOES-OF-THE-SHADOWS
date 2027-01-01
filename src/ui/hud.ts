/**
 * EN JEU : le sac, le livre et les touches, et rien d'autre. Jamais un mot, jamais une jauge.
 * Le sac est un pan de la cape du héros : quatre poches cousues qui se déroulent quand on s'en sert, puis s'en vont.
 * L'objet choisi est vu à contre-jour, comme tout ce qui compte dans ce monde.
 */
import type { Flip, ItemId, Pixels, Vec2, Vec3 } from '../core/types';
import { MODELS } from '../art/models';
import { silhouette } from '../art/voxsprite';
import type { GameInput } from '../input/input';
import { bayer, Buf, clamp, easeOut, hash, hex, RAMP, smooth } from './gfx';
import { codeFor, drawIcon, ICON_H, iconWidth } from './icons';
import type { Options } from './options';
import { Livre } from './livre';
import { Rapide } from './rapide';
import type { HintId, HudWorld } from './index';
import type { Shed } from '../world/index';

const POCKET = 32, BAG_W = POCKET * 4 + 9, BAG_H = 37;
const STAY = 2.1;
/** Un objet devenu inutile s'effrite dans sa poche : attente, écart d'une poche à l'autre, durée. */
const ASH = { wait: .55, gap: .22, last: 1.1 };
/** Gestes que l'on maintient : l'icône reste enfoncée plus longtemps. */
const HELD = new Set<HintId>(['veil', 'raise', 'sprint']);

/** `at` null : au héros. `scene` : demandée pendant une scène, qui ne la cache donc pas. `cache` : l'image n'en veut plus */
interface Hint { id: HintId; at: Vec3 | null; ttl: number; age: number; done: boolean; out: number; scene: boolean; cache: boolean; lasse: boolean }
/** Une touche vue `vue` s en tout sans être suivie se retire. Pour revenir : une occasion nouvelle (rien demandé depuis `neuve` s), après un repos qui double. */
const LECON = { vue: 8, neuve: 1.2, repos: 25, trop: 150, tient: .4 };
interface Lecon { vue: number; last: number; until: number; repos: number; neuve: boolean }

/** La touche d'une invite, quand ce n'est ni la marche ni la visée. */
const geste = (id: Exclude<HintId, 'move' | 'aim'>) => id === 'notch' ? 'rotR' : id;

/** Là, plus rien n'appelle le joueur ailleurs que devant lui. */
const DERNIERS = new Set(['fond', 'frise', 'rond']);
export class Hud {
  private time = 0; private bagT = 0; private stay = 0; private sel = 0; private shake = 0;
  /** 1 : le sac s'efface, quelque chose qui compte est dessous */
  private voile = 0; private dessous = false;
  private seen = ''; private readonly bump = [0, 0, 0, 0]; /** s où une poche qui vient de se remplir reste nette, même sac effacé */ private readonly frais = [0, 0, 0, 0]; private ash: (Shed & { t: number })[] = [];
  private hint: Hint | null = null; private lecons = new Map<HintId, Lecon>();
  /** ce que la dernière image montrait : noir ou prise, scène, cadre et héros */
  private noir = false; private scene = false; private cadre: { cam: Vec2; tete: Vec3 } | null = null;
  readonly learned = new Set<string>();
  private readonly cloth = this.weave();
  readonly livre: Livre; private readonly rapide: Rapide;
  constructor(private readonly input: GameInput, private readonly options: Options, unread: (sketches: readonly string[]) => boolean) { this.livre = new Livre(input, options, unread, () => this.learned.has('journal')); this.rapide = new Rapide(input, options, () => this.learned.has('lantern') && this.learned.has('helmet')); }

  // ───── sac ─────
  showBag(full = false) { this.stay = STAY; if (full) this.shake = 1; }
  /** Ces objets ne serviront plus : le sac se déroule et ils y tombent en cendre, l'un après l'autre. */
  shed(gone: readonly Shed[]) { this.ash = gone.map((g, n) => ({ ...g, t: -(ASH.wait + n * ASH.gap) / ASH.last })); this.stay = ASH.wait + gone.length * ASH.gap + ASH.last + .6; }
  private watch(w: HudWorld) {
    const p = w.player, h = w.hand, pose = h?.out ? h.pose?.[p.slot] : undefined, key = `${p.bag.join()}|${p.slot}|${h?.out ? 1 : 0}|${pose ? `${pose.yaw},${pose.flip}` : ''}`;
    if (key === this.seen) return; const first = this.seen === ''; if (!first) { const was = this.seen.split('|')[0]!.split(','); p.bag.forEach((it, i) => { if ((it ?? '') !== was[i]) { this.bump[i] = 1; this.frais[i] = it ? 1.6 : 0; } }); this.stay = Math.max(this.stay, STAY); } this.seen = key;
  }
  /** Le pan d'étoffe, tissé une fois : bords effilochés, coutures, plis. */
  private weave() {
    const b = new Buf(BAG_W + 8, BAG_H + 4), R = RAMP.robe;
    for (let y = 0; y < BAG_H; y++) for (let x = 0; x < BAG_W; x++) {
      const fray = Math.floor(hash(y >> 1, x < 9 ? 1 : 2) * 3), low = Math.floor(hash(x >> 1, 9) * 2.4); if (x < fray || x >= BAG_W - fray || y < low * .5) continue;
      const fold = Math.sin(x * .09 + 1) * .5 + Math.sin(x * .21 + y * .05) * .25, i = Math.round(clamp(1.1 + fold * .7 + (bayer(x, y) - .5) * .8, 0, 2)); b.set(x + 4, y + 2, R[i]!);
    }
    for (let i = 0; i < 4; i++) for (let y = 0; y < POCKET - 3; y++) for (let x = 0; x < POCKET - 2; x++) {
      const X = 9 + i * POCKET + x, Y = 6 + y, e = x === 0 || x === POCKET - 3 || y === POCKET - 4, r = (x < 2 || x > POCKET - 5) && y > POCKET - 6; if (r) continue;
      if (e) b.set(X, Y, (x + y) % 4 < 2 ? hex('a8b8e0') : R[0]!); else b.set(X, Y, y < 2 ? R[2]! : R[(bayer(x, y) + y / 60) > .75 ? 0 : 1]!);
    }
    // le cordon : un fil de l'écharpe
    for (let x = 0; x < BAG_W - 2; x++) { const y = 3 + Math.round(Math.sin(x * .13) * .8); b.set(x + 5, y, RAMP.echarpe[1]!); if (x % 3 === 0) b.set(x + 5, y, RAMP.echarpe[2]!); }
    return b;
  }
  /** x du milieu du sac : là où le lieu le demande, mais jamais d'un saut pendant qu'on le voit */
  private milieu = 240;
  /** Le héros, sa lanterne posée ou ce qu'il vise passent-ils sous le sac ? */
  private sous(w: HudWorld, cam: Vec2, L = this.milieu - (BAG_W >> 1) - 4, R = this.milieu + (BAG_W >> 1) + 4) {
    const p = w.player, g = w.hand?.ghost, l = w.lantern, a = this.input.aim, T = 270 - BAG_H - 6;
    const sur = (x: number, bas: number, r: number) => x + r > L && x - r < R && bas > T; return sur(p.pos.x - cam.x, p.pos.y - p.z - cam.y, 9) || !!g && sur(g.x - cam.x, g.y - g.z - cam.y, 6) || !!l && !l.carried && sur(l.pos.x - cam.x, l.pos.y - l.pos.z - cam.y, 5) || !!w.lamps?.some(q => !q.carried && sur(q.pos.x - cam.x, q.pos.y - q.pos.z - cam.y, 8)) || !!a && sur(a.x, a.y, 2);
  }
  private drawBag(b: Buf, w: HudWorld, cam: Vec2) {
    const k = easeOut(this.bagT); if (k <= 0) this.milieu = w.room?.sac ?? 240; this.dessous = this.sous(w, cam) && !this.ash.length; if (k <= 0) return; const m = this.milieu; if (this.voile <= 0 && m === 240) { this.sac(b, w, k); return; }
    // tramé comme tout ce qui s'efface ici : on devine encore les poches, on voit à travers
    const c = this.calque; c.clear(); this.sac(c, w, k); const reste = 1 - .8 * easeOut(this.voile), x0 = m - (c.w >> 1);
    for (let y = 270 - c.h; y < 270; y++) for (let x = 0; x < c.w; x++) { const q = c.get(x, y - 270 + c.h); if (q && (reste > bayer(x, y) * .98 || this.frais[Math.floor((x - 17) / POCKET)]! > 0)) b.set(x0 + x, y, q); }
  }
  private readonly calque = new Buf(BAG_W + 24, BAG_H + 12);
  private sac(b: Buf, w: HudWorld, k: number) {
    const p = w.player, out = !!w.hand?.out, x0 = (b.w >> 1) - (this.cloth.w >> 1) + (this.shake > 0 ? Math.round(Math.sin(this.shake * 22) * 3 * this.shake) : 0), y0 = b.h - Math.round((BAG_H - 1) * k) - 3;
    b.blit(this.cloth, x0, y0);
    for (let i = 0; i < 4; i++) {
      const px = x0 + 9 + i * POCKET, py = y0 + 6 - Math.round(Math.sin(this.bump[i]! * Math.PI) * 3), near = clamp(1 - Math.abs(this.sel - i)), it = p.bag[i] ?? null, dust = this.ash.find(a => a.pocket === i), glow = dust ? .3 + .42 * (1 - clamp(dust.t)) : near * (it ? (out && i === p.slot ? 1 : .72) : .3);
      if (glow > .02) for (let y = 1; y < POCKET - 5; y++) for (let x = 1; x < POCKET - 3; x++) {
        const r = Math.hypot(x - 14.5, (y - 17) * 1.05) / 19, t = glow * (1.02 - r * r * .85) + (bayer(x, y) - .5) * .16; if (t > .12) b.set(px + x, py + y, RAMP.pierre[Math.round(clamp(t) * 7)]!);
      }
      if (dust) this.crumble(b, dust, px, py);
      if (!it) continue;
      const pose = w.hand?.pose?.[i] ?? { yaw: 0, flip: 0 as Flip }, s = icon(it, pose.yaw, pose.flip), dark = hex('0d0b1e'), X = px + 14 - (s.w >> 1), Y = py + 27 - s.h - Math.max(0, (24 - s.h) >> 1);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.on[y * s.w + x]) b.set(X + x, Y + y, near > .4 ? dark : (y === 0 || !s.on[(y - 1) * s.w + x]) ? hex('a8b8e0') : hex('5f7cc8'));
    }
  }

  /** La silhouette se défait du haut vers le bas ; chaque grain tombe au fond de la poche et s'éteint. */
  private crumble(b: Buf, a: Shed & { t: number }, px: number, py: number) {
    const s = icon(a.id, a.yaw, a.flip), X = px + 14 - (s.w >> 1), Y = py + 27 - s.h - Math.max(0, (24 - s.h) >> 1), t = clamp(a.t);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      if (!s.on[y * s.w + x]) continue; const go = .62 * (y / s.h) * .7 + hash(x, y, 3) * .26, f = t - go; if (f <= 0) { b.set(X + x, Y + y, hex('0d0b1e')); continue; }
      if (hash(x, y, 9) > .5) continue; const Y1 = Y + y + f * f * 90, X1 = X + x + (hash(x, y, 4) - .5) * f * 14; if (Y1 < py + 27 && f < .42 && X1 > px + 1 && X1 < px + POCKET - 4) b.set(X1, Y1, f < .12 ? hex('0d0b1e') : f < .26 ? hex('5a3560') : hex('8f4a5c'));
    }
  }

  // ───── touches ─────
  /** Montre la touche tant que c'est utile ; la première demande tient seule 7 s. */
  show(id: HintId, at: Vec3 | null) {
    if (this.learned.has(id)) return; const h = this.hint, l = this.lecons.get(id) ?? { vue: 0, last: -99, until: 0, repos: LECON.repos, neuve: true }; this.lecons.set(id, l);
    if (this.time - l.last > LECON.neuve) l.neuve = true; l.last = this.time; if (this.noir || !this.dedans(at)) return;
    if (h && h.id === id && !h.done) { if (!h.lasse) { h.at = at; h.ttl = LECON.tient; h.scene = this.scene; h.cache = false; } return; }
    if (h && !h.done && h.ttl > 0) return; // une seule à la fois : la suivante attendra
    if (l.neuve && this.time >= l.until) this.hint = { id, at, ttl: 7, age: 0, done: false, out: 0, scene: this.scene, cache: false, lasse: false };
  }
  /** Le point qu'elle montre est-il dans l'image ? Au bord, elle n'aurait plus rien à montrer. */
  private dedans(at: Vec3 | null) { const c = this.cadre, q = at ?? c?.tete; if (!c || !q) return true; const x = q.x - c.cam.x, y = q.y - q.z - c.cam.y; return x > 0 && x < 480 && y > -12 && y < 274; }
  private regarde(w: HudWorld | null, cam: Vec2) {
    const h = this.hint, p = w?.player; this.noir = !!w && (!!w.inSnuff || (w.post?.fade ?? 0) > .12); this.scene = !!w && (!!w.player.frozen || !!w.inEcho); this.cadre = p ? { cam: { ...cam }, tete: { x: p.pos.x, y: p.pos.y, z: p.z + 36 } } : null;
    if (h && (this.noir || (this.scene && !h.scene) || !this.dedans(h.at))) { h.cache = true; h.ttl = 0; }
  }
  hide(id: HintId) { if (this.hint?.id === id) this.hint.ttl = 0; }
  private performed(id: HintId) { const i = this.input; return id === 'move' ? Math.hypot(i.move.x, i.move.y) > .3 : id === 'aim' ? Math.hypot(i.aimStick.x, i.aimStick.y) > .3 || i.pointer.moved : i.pressed(geste(id)) || id === 'notch' && i.pressed('rotL') || (id === 'slotNext' || id === 'slotPrev') && (['slot1', 'slot2', 'slot3', 'slot4', 'slotNext', 'slotPrev'] as const).some(a => i.pressed(a)); }

  private drawHint(b: Buf, w: HudWorld | null, cam: Vec2) {
    const h = this.hint; if (!h) return;
    const { input } = this, pad = input.device === 'pad', kind = this.options.pad === 'auto' ? input.padKind : this.options.pad, t = h.age;
    const at = h.at ?? (w ? { x: w.player.pos.x, y: w.player.pos.y, z: w.player.z + 36 } : null), sx = at ? at.x - cam.x : 240, sy = at ? at.y - at.z - cam.y : 230;
    const k = easeOut(t / .3) * (1 - smooth(0, 1, h.out)), rise = h.done ? Math.round(h.out * 5) : 0, bob = Math.sin(t * 2.4) > .3 ? 1 : 0;
    // appui, relâche : une respiration, tenue longue pour les gestes maintenus
    const beat = t % (HELD.has(h.id) ? 2.4 : 1.5), down = h.done || (HELD.has(h.id) ? beat > .7 && beat < 2 : beat > .9 && beat < 1.15);
    const layer = this.layer; layer.clear(); let W: number, H = ICON_H + 1;
    const at0 = 6;
    if (h.id === 'move' && !pad) {
      const c = (a: 'up' | 'left' | 'down' | 'right') => codeFor(a, input, 'kbm') ?? 'ArrowUp', turn = Math.floor(t * 1.6) % 4, L = c('left'), D = c('down'), R = c('right'), U = c('up'), wl = iconWidth(L, input), wd = iconWidth(D, input), wu = iconWidth(U, input);
      drawIcon(layer, U, at0 + wl + 1 + ((wd - wu) >> 1), at0, input, { down: turn === 0 }); let x = at0; x += drawIcon(layer, L, x, at0 + 14, input, { down: turn === 1 }) + 1; x += drawIcon(layer, D, x, at0 + 14, input, { down: turn === 2 }) + 1; x += drawIcon(layer, R, x, at0 + 14, input, { down: turn === 3 }); W = x - at0; H = 28;
    } else {
      const code = h.id === 'move' ? 'PadL' : h.id === 'aim' ? (pad ? 'PadR' : 'Mouse') : codeFor(geste(h.id), input, pad ? 'pad' : 'kbm') ?? this.pocketKey(h.id, w); if (!code) return;
      W = drawIcon(layer, code, at0, at0, input, { down, t }, kind);
    }
    const X = Math.round(clamp(sx - W / 2, 4, 476 - W)), Y = Math.round(clamp(sy - H - 8 - bob - rise, 4, 262 - H));
    for (let y = 0; y < H + 8; y++) for (let x = 0; x < W + 4; x++) { const c = layer.get(at0 + x - 2, at0 + y - 6); if (c && k > bayer(x, y) * .98) b.set(X + x - 2, Y + y - 6, c); }
  }
  /** Au clavier, on change de poche par son numéro : on montre celui de la suivante. */
  private pocketKey(id: HintId, w: HudWorld | null) { if (!w || id !== 'slotNext' && id !== 'slotPrev') return null; const n = (w.player.slot + (id === 'slotNext' ? 1 : 3)) % 4; return codeFor((['slot1', 'slot2', 'slot3', 'slot4'] as const)[n]!, this.input, 'kbm'); }
  private readonly layer = new Buf(90, 44);

  update(dt: number) {
    this.time += dt; this.stay = Math.max(0, this.stay - dt); this.shake = Math.max(0, this.shake - dt * 2.6); this.bagT = clamp(this.bagT + (this.stay > 0 ? dt / .2 : -dt / .32)); this.voile = clamp(this.voile + (this.dessous ? dt : -dt) / .16);
    for (let i = 0; i < 4; i++) { this.bump[i] = Math.max(0, this.bump[i]! - dt / .3); this.frais[i] = Math.max(0, this.frais[i]! - dt); }
    for (const a of this.ash) a.t += dt / ASH.last; this.ash = this.ash.filter(a => a.t < 1); this.livre.update(dt); this.rapide.update(dt);
    const h = this.hint; if (!h) return; h.age += dt; h.ttl -= dt;
    if (!h.done && this.performed(h.id)) { h.done = true; this.learned.add(h.id); }
    const l = this.lecons.get(h.id); if (l && !h.done && !h.lasse && (l.vue += dt) >= LECON.vue) { h.lasse = true; h.ttl = 0; l.vue = 0; l.neuve = false; l.until = this.time + l.repos; l.repos = Math.min(LECON.trop, l.repos * 2); }
    if (h.done || h.ttl <= 0) { h.out += dt / (h.cache ? .1 : .35); if (h.out >= 1) this.hint = null; } else h.out = Math.max(0, h.out - dt / .2);
  }
  /** s depuis qu'un menu est ouvert par-dessus */ private couvert = 0;
  /** `bare` : un menu est ouvert par-dessus, aucune touche ne doit se deviner derrière ; le sac et la barre s'en vont pendant que l'image s'assombrit. */
  draw(b: Buf, w: HudWorld | null, cam: Vec2, bare = false) {
    this.couvert = bare ? this.couvert + 1 / 60 : 0; const nu = this.couvert > .12;
    if (w) { this.watch(w); this.sel += (w.player.slot - this.sel) * .3; if (Math.abs(w.player.slot - this.sel) < .02) this.sel = w.player.slot; if (!nu) this.drawBag(b, w, cam); this.rapide.watch(w, this.stay > 0); if (!nu) this.rapide.draw(b, this.milieu, 1 / 60, (x0, x1) => this.sous(w, cam, x0, x1)); this.livre.watch(w.journal ?? [], !!w.player.frozen || DERNIERS.has(w.level?.id ?? ''), !!w.inEcho); this.livre.draw(b); }
    this.regarde(w, cam); if (!bare) this.drawHint(b, w, cam);
  }
  /** Oublie l'état du sac (changement de lieu) : il ne doit pas surgir tout seul. */
  forget() { this.seen = ''; this.stay = 0; this.hint = null; this.ash = []; this.livre.forget(); this.rapide.oublie(); }
}

interface Icon { w: number; h: number; on: Uint8Array }
/** Étoffes : leur silhouette ne dit rien (le drap plié passait pour un pain, le manteau pour une tache). Dessinées comme on s'en sert, tant qu'on ne les a pas tournées : un linge sur sa corde, un habit ouvert. Une ligne par nombre. */
const DESSINS: Partial<Record<ItemId, { w: number; l: string }>> = {
  drap: { w: 26, l: '180060 180060 3ffffff 7ffff8 7ffff8 7feff8 7feff8 7deff8 7deff8 7def78 7def78 7def78 7def78 7def78 7def78 7ef7b8 7effb8 7effb8 7effb8 468f18 60e18 0' },
  grand_manteau: { w: 22, l: '3f00 7f80 7380 1e1e0 7f3f8 ff3fc 1ff3fe 1ff7fe 1ff7fe 3df7ef 3df6ef 3df7ef 3df7ef 3df7ef 3df6ef 3df7ef 3df7ef 3df7ef 1df6ee 1df7ee 3f7f0 3f7f0 3f7f0 3e7f0 3e3f0 3c3f0' },
  // tout en tige : réduits, il n'en restait que des miettes. La tige est raccourcie, on voit QUI c'est
  mannequin: { w: 14, l: '1c 7e 1c6 3c2 ff0 3c0 7e0 7e0 3c0 ff0 1ff8 1bd8 33cc 37ec 7e0 660 660 180 180 180 180 180 7e0 ff0' },
  chapeau_plume: { w: 24, l: '3e0 ff8 1ffc 3c7e 383e 781e 7016 7e00c fe018 1fe000 1fe000 3fe000 3ff000 3ff000 3ff000 201000 3ff803 bffc0f ffffff 7ffffe 1ffff0' },
  cerceau: { w: 14, l: '1e0 7f8 ffc 1ffe 18c6 1ffe 1ffe 1dee 1e1e ffc 7f8 1e0 c0 c0 c0 c0 c0 c0 c0 c0 1e0 330 618 c0c' },
};
const dessin = (w: number, l: string): Icon => { const n = l.split(' ').map(v => parseInt(v, 16)), on = new Uint8Array(w * n.length); n.forEach((v, y) => { for (let x = 0; x < w; x++) on[y * w + x] = v >> (w - 1 - x) & 1; }); return { w, h: n.length, on }; };
const icons = new Map<string, Icon>();
/** La colonne de poche où passe la tige, à cette ligne de la silhouette. */
function tige(s: Pixels, y: number, w: number): number { let n = 0, t = 0; for (let x = 0; x < s.w; x++) if (s.data[(y * s.w + x) * 4 + 3]) { n++; t += x + .5; } return n ? Math.min(w - 1, Math.floor(t / n * w / s.w)) : w >> 1; }
/** Silhouette de l'objet réduite pour tenir dans une poche, par vote de surface : les barreaux restent des barreaux. Une tige trop fine pour gagner le vote garde un point par ligne : rien ne flotte. */
export function icon(id: ItemId, yaw: number, flip: Flip, max = 24): Icon {
  const key = `${id},${yaw},${flip},${max}`; let r = icons.get(key); if (r) return r; const d = yaw === 0 && flip === 0 ? DESSINS[id] : undefined; if (d) { icons.set(key, r = dessin(d.w, d.l)); return r; }
  const s: Pixels = silhouette(MODELS[id], yaw, flip), k = Math.max(1, s.w / (max + 2), s.h / max), w = Math.max(1, Math.round(s.w / k)), h = Math.max(1, Math.round(s.h / k)), on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let vide = true; for (let x = 0; x < w; x++) { let n = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = Math.min(s.w - 1, Math.floor((x + (i + .5) / 4) * s.w / w)), Y = Math.min(s.h - 1, Math.floor((y + (j + .5) / 4) * s.h / h)); if (s.data[(Y * s.w + X) * 4 + 3]) n++; } if (n >= 7) { on[y * w + x] = 1; vide = false; } } if (vide) on[y * w + tige(s, Math.floor((y + .5) * s.h / h), w)] = 1; }
  icons.set(key, r = { w, h, on }); return r;
}
