/** PAGES DE MENU peintes sur le mur : pause, options, touches, crédits, confirmation. Souris, clavier, manette. */
import type { Action, AudioEngine } from '../core/types';
import { family, REMAPPABLE } from '../input/bindings';
import type { GameInput } from '../input/input';
import { bayer, Buf, clamp, easeOut, hex, noise } from './gfx';
import { drawIcon, iconWidth } from './icons';
import { canFull, maxScale, type Options } from './options';
import { tr, type Key } from './strings';
import { DISPLAY, drawCandle, drawLantern, TEXT, Wall, type Lamp } from './wall';
import { field, limb, robe, type Field } from './lettering';

export type PageId = 'pause' | 'options' | 'keys' | 'credits' | 'confirm' | 'enRoute';
/** pages qui posent une question */
const QUESTION = (id: PageId) => id === 'confirm' || id === 'enRoute';
interface Row {
  id: string; label: Key;
  /** curseur : 0..1 par dixièmes */ slider?: 'master' | 'music' | 'sfx' | 'bright';
  toggle?: 'fullscreen' | 'rumble' | 'reduceShake' | 'reduceFlash';
  choice?: 'lang' | 'scale' | 'pad' | 'latch';
  bind?: Action;
  /** touche montrée mais jamais changée : la molette tourne les objets, un point c'est tout */ fixed?: boolean;
}
const act = (id: string, label: Key): Row => ({ id, label });
/** Lues aussi par le banc d'essai, qui retrouve ainsi une ligne par son nom. */
export const ROWS: Record<PageId, Row[]> = {
  pause: [act('resume', 'resume'), act('journal', 'journal'), ...(canFull() ? [{ id: 'fullscreen', label: 'fullscreen', toggle: 'fullscreen' } satisfies Row] : []), act('options', 'options'), act('title', 'toTitle')],
  options: [
    { id: 'lang', label: 'lang', choice: 'lang' }, { id: 'master', label: 'master', slider: 'master' }, { id: 'music', label: 'music', slider: 'music' }, { id: 'sfx', label: 'sfx', slider: 'sfx' },
    { id: 'fullscreen', label: 'fullscreen', toggle: 'fullscreen' }, { id: 'scale', label: 'scale', choice: 'scale' }, { id: 'bright', label: 'bright', slider: 'bright' },
    { id: 'shake', label: 'shake', toggle: 'reduceShake' }, { id: 'flash', label: 'flash', toggle: 'reduceFlash' },
    { id: 'latch', label: 'latch', choice: 'latch' }, { id: 'rumble', label: 'rumble', toggle: 'rumble' }, { id: 'pad', label: 'pad', choice: 'pad' }, act('keys', 'keys'), act('back', 'back'),
  ],
  keys: [...REMAPPABLE.flatMap((a): Row[] => { const row: Row = { id: 'bind', label: a as Key, bind: a }; return a === 'flip' ? [{ id: 'bind', label: 'rotR', bind: 'rotR', fixed: true }, row] : [row]; }), act('reset', 'reset'), act('back', 'back')],
  credits: [act('back', 'back')],
  confirm: [act('yes', 'yes'), act('no', 'no')],
  enRoute: [act('ici', 'whereLeft'), act('debut', 'fromStart'), act('no', 'back')],
};
interface Layout { title?: Key; y: number; pitch: number; axis: number; lampX: number; r: number; centered: boolean }
const LAYOUT: Record<PageId, Layout> = {
  pause: { title: 'pause', y: 116, pitch: 21, axis: 240, lampX: 160, r: 170, centered: true },
  options: { title: 'options', y: 52, pitch: 15, axis: 238, lampX: 58, r: 190, centered: false },
  keys: { title: 'keys', y: 35, pitch: 14, axis: 196, lampX: 52, r: 180, centered: false },
  credits: { title: 'credits', y: 232, pitch: 16, axis: 240, lampX: 96, r: 215, centered: true },
  confirm: { y: 146, pitch: 20, axis: 240, lampX: 192, r: 150, centered: true },
  enRoute: { y: 146, pitch: 20, axis: 240, lampX: 148, r: 165, centered: true },
};
/** hauteur de la ligne `i` d'une page */
export const rowY = (p: PageId, i: number) => { const l = LAYOUT[p], rows = ROWS[p]; return l.y + i * l.pitch + (rows[i]?.id === 'back' && rows.length > 2 ? (p === 'keys' ? 1 : 6) : 0) + (p === 'keys' && !rows[i]?.bind ? 4 : 0); };
/** Tom et Théo, le bras de l'un sur l'épaule de l'autre */
const PAIR = [{ x: 0, s: { w: 88, add: [limb(16, 0, 21, 24, 4, 5), limb(34, 0, 29, 24, 4, 5), ...robe(25, 53, 16, 17, 21, 6), limb(34, 36, 52, 38, 3, 2.2), limb(52, 38, 62, 35, 2.2, 2), limb(16, 36, 11, 18, 3, 2),
  limb(50, 0, 54, 22, 3.6, 4.6), limb(67, 0, 62, 22, 3.6, 4.6), ...robe(58, 47, 14, 15, 19, 6), limb(66, 32, 74, 24, 2.8, 2), limb(74, 24, 82, 31, 2, 1.6)] } }];
const CANDLE_X = 16, CANDLE_STEP = 9;

export class Menus {
  private stack: { id: PageId; sel: number }[] = [];
  private shown: PageId | null = null;
  /** 0 = fermé, 1 = ouvert ; reste > 0 le temps de se dissiper */
  private a = 0; private pageT = 0; private time = 0;
  private readonly lamp: Lamp & { vy: number; swing: number } = { x: 240, y: -30, r: 170, k: 0, vy: 0, swing: 0 };
  private question: Key = 'overwrite';
  private capturing: Action | null = null; private drag: string | null = null; private refused = 0;
  private wall: Wall | null = null; private pair: { big: Field; small: Field } | null = null;
  constructor(private readonly input: GameInput, private readonly audio: AudioEngine, readonly options: Options, private readonly changed: () => void) {}

  /** Bâtit le mur d'avance : à faire quand rien ne bouge à l'écran. */
  warm() { this.wall ??= new Wall(); }
  /** Vrai quand le mur cache entièrement ce qu'il y a derrière (menus ouverts depuis le titre). */
  get full() { return this.a >= 1; }
  get open() { return this.stack.length > 0; }
  get visible() { return this.a > 0; }
  get page() { return this.stack[this.stack.length - 1]?.id ?? null; }
  /** Une question sur le mur, oui ou non ; la réponse sort de `update`. */
  ask(question: Key) { this.question = question; this.push(question === 'midway' ? 'enRoute' : 'confirm'); }
  push(id: PageId) {
    if (!this.stack.length) { this.lamp.y = -30; this.lamp.k = 0; this.lamp.vy = 0; }
    this.stack.push({ id, sel: id === 'confirm' ? 1 : 0 }); this.shown = id; this.pageT = 0; this.lamp.x = LAYOUT[id].lampX;
  }
  close() { this.stack = []; this.input.capture(null); this.capturing = null; }
  private pop() { this.stack.pop(); this.audio.sfx('ui_back'); if (this.page) { this.shown = this.page; this.pageT = 0; this.lamp.x = LAYOUT[this.page].lampX; } }

  /** Renvoie l'identifiant de la ligne activée quand elle concerne l'extérieur : resume, journal, title, yes, no, closed. */
  update(dt: number): string | null {
    this.time += dt; this.a = clamp(this.a + (this.open ? dt / .22 : -dt / .16)); this.pageT = Math.min(1, this.pageT + dt / .28); this.refused = Math.max(0, this.refused - dt * 4);
    const top = this.stack[this.stack.length - 1]; if (!top) { this.lamp.k = Math.max(0, this.lamp.k - dt / .12); return null; }
    const { input } = this, rows = ROWS[top.id], l = LAYOUT[top.id];
    // la lanterne descend jusqu'à la ligne : ressort un peu mou, la chaîne grince presque
    const ty = rowY(top.id, top.sel) + 5, L = this.lamp; L.vy += ((ty - L.y) * 170 - L.vy * 21) * dt; L.y += L.vy * dt; L.swing = Math.sin(this.time * 1.5) * .8 + clamp(L.vy * .012, -2, 2);
    L.k = Math.min(1, L.k + dt / .3); L.r = l.r;
    if (this.capturing) return null;

    let hit = false; const p = input.pointer;
    if (p.moved || p.click) for (let i = 0; i < rows.length; i++) { const y = rowY(top.id, i); if (p.y >= y - 3 && p.y < y + l.pitch - 3 && Math.abs(p.x - 240) < (l.centered ? 110 : 200)) { if (i !== top.sel && !this.drag) { top.sel = i; this.audio.sfx('ui_move', { gain: .6 }); } hit = i === top.sel; } }
    if (!p.down) this.drag = null;
    const step = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0);
    if (step) { top.sel = (top.sel + step + rows.length) % rows.length; this.audio.sfx('ui_move'); }
    const row = rows[top.sel]!, side = (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0) + (hit || Math.abs(p.y - ty) < l.pitch / 2 ? -Math.sign(p.wheel) : 0);
    const ok = input.pressed('confirm') || (p.click && hit);

    // revenir en arrière marche depuis toutes les lignes, avant tout réglage
    if (input.pressed('cancel') || p.back) {
      if (this.stack.length > 1) { this.pop(); return null; }
      this.audio.sfx('ui_back'); return top.id === 'pause' ? 'resume' : QUESTION(top.id) ? 'no' : (this.close(), 'closed');
    }
    if (input.pressed('pause')) { if (top.id === 'pause') return 'resume'; if (input.device === 'pad') { this.pop(); return this.open ? null : 'closed'; } }

    if (row.slider) {
      const x0 = l.axis + CANDLE_X, onCandles = p.x > x0 - 8 && p.x < x0 + CANDLE_STEP * 10 + 6;
      if (p.click && hit && onCandles) this.drag = row.id;
      let v = Math.round(this.options[row.slider] * 10); const was = v;
      if (this.drag === row.id) v = clamp(Math.ceil((p.x - x0 + 2) / CANDLE_STEP), 0, 10); else if (side) v = clamp(v + side, 0, 10);
      if (v !== was) { this.options[row.slider] = v / 10; this.changed(); this.audio.sfx('ui_move', { rate: .9 + v * .03 }); }
    } else if (row.toggle && (ok || side)) {
      this.options[row.toggle] = !this.options[row.toggle]; this.changed(); this.audio.sfx('ui_ok'); if (row.toggle === 'rumble') input.rumble(.6, .5, 180);
    } else if (row.choice && (ok || side)) { this.cycle(row.choice, side || 1); this.changed(); this.audio.sfx('ui_ok'); }
    else if (row.fixed && ok) { this.refused = 1; this.audio.sfx('ui_back'); }
    else if (row.bind && ok) { this.capturing = row.bind; this.audio.sfx('ui_ok'); input.capture(code => this.bound(row.bind!, code)); }
    else if (ok) {
      if (row.id === 'back') { this.pop(); return this.open ? null : 'closed'; }
      this.audio.sfx('ui_ok');
      if (row.id === 'options' || row.id === 'keys') { this.push(row.id); return null; }
      if (row.id === 'reset') { input.resetBindings(); return null; }
      return row.id;
    }
    return null;
  }
  private bound(a: Action, code: string) {
    this.capturing = null; if (code === 'Escape' || code === 'Pad9') { this.audio.sfx('ui_back'); return; }
    if (this.input.rebind(a, code)) this.audio.sfx('ui_ok'); else { this.refused = 1; this.audio.sfx('ui_back'); }
  }
  private cycle(c: NonNullable<Row['choice']>, d: number) {
    const o = this.options, spin = <T>(list: T[], v: T) => list[(list.indexOf(v) + d + list.length) % list.length]!;
    if (c === 'lang') o.lang = o.lang === 'fr' ? 'en' : 'fr';
    else if (c === 'latch') o.latch = !o.latch;
    else if (c === 'pad') o.pad = spin(['auto', 'xbox', 'ps', 'switch'], o.pad);
    else { const max = maxScale(innerWidth, innerHeight, devicePixelRatio || 1); o.scale = spin<Options['scale']>(['auto', ...Array.from({ length: max }, (_, i) => i + 1)], typeof o.scale === 'number' ? Math.min(o.scale, max) : 'auto'); }
  }

  /** `opaque` : le mur remplit tout (depuis l'écran titre) ; sinon le jeu reste visible, éteint, autour de la lumière. */
  draw(b: Buf, opaque: boolean) {
    const id = this.shown; if (this.a <= 0 || !id) return; this.wall ??= new Wall();
    const { wall, options: o, input } = this, T = (k: Key) => tr(o.lang, k), l = LAYOUT[id], rows = ROWS[id], sel = this.stack[this.stack.length - 1]?.sel ?? -1, k = easeOut(this.a) * easeOut(this.pageT * 1.2);
    const flick = o.reduceFlash ? 1 : 1 + (noise(this.time * 8, 4, 1) - .5) * .14, lamp: Lamp = { x: this.lamp.x + this.lamp.swing, y: this.lamp.y, r: this.lamp.r, k: this.lamp.k * 1.12 * flick };
    const lamps: Lamp[] = [lamp];
    // chaque bougie allumée éclaire un peu la pierre autour d'elle
    if (id === 'credits') lamps.push({ x: 402, y: 188, r: 180, k: this.lamp.k * 1.35 * flick });
    rows.forEach((r, i) => { if (r.slider) { const n = Math.round(o[r.slider] * 10); if (n) lamps.push({ x: l.axis + CANDLE_X + n * CANDLE_STEP / 2, y: rowY(id, i), r: 26 + n * 4, k: .14 + n * .012 }); } });
    wall.draw(b, lamps, .8 * easeOut(this.a), opaque, this.a);
    if (l.title) wall.write(b, DISPLAY, T(l.title), 240, id === 'pause' ? 72 : id === 'keys' ? 9 : 20, lamp, { align: 'center', hot: true, k });
    if (id === 'credits') this.credits(b, lamp, k);
    if (QUESTION(id)) wall.write(b, TEXT, T(this.question), 240, 102, lamp, { align: 'center', hot: true, k });

    rows.forEach((r, i) => {
      const y = rowY(id, i), hot = i === sel, text = T(r.label).replace('{}', o.latch ? '' : T('hold'));
      if (l.centered || r.id === 'back' || r.id === 'reset') { wall.write(b, TEXT, text, 240, y, lamp, { align: 'center', hot, k }); return; }
      if (r.id === 'keys') { wall.write(b, TEXT, text, l.axis, y, lamp, { align: 'right', hot, k }); if (hot) this.arrow(b, l.axis + CANDLE_X, y, k); return; }
      wall.write(b, TEXT, text, l.axis, y, lamp, { align: 'right', hot, k });
      const x = l.axis + CANDLE_X;
      if (r.slider) { const n = Math.round(o[r.slider] * 10); for (let c = 0; c < 10; c++) drawCandle(b, x + c * CANDLE_STEP, y + 8, c < n, this.time, c + i * 13); }
      else if (r.toggle) { drawCandle(b, x, y + 8, o[r.toggle], this.time, i * 7); wall.write(b, TEXT, T(o[r.toggle] ? 'yes' : 'no'), x + 12, y, lamp, { hot, k }); }
      else if (r.choice) {
        const v = r.choice === 'lang' ? T('langName') : r.choice === 'latch' ? T(o.latch ? 'once' : 'keep') : r.choice === 'scale' ? (o.scale === 'auto' ? T('auto') : `× ${o.scale}`) : { auto: T('auto'), xbox: 'Xbox', ps: 'PlayStation', switch: 'Switch' }[o.pad];
        const w = wall.write(b, TEXT, v, x, y, lamp, { hot, k }); if (hot) this.arrow(b, x + w + 5, y, k);
        if (r.choice === 'pad') { const kind = o.pad === 'auto' ? input.padKind : o.pad; ['Pad0', 'Pad2', 'Pad3'].forEach((c, n) => drawIcon(b, c, l.axis + 128 + n * 17, y - 3, input, {}, kind)); }
      } else if (r.bind) this.bindings(b, r.bind, x, y, lamp, hot, k);
    });
    // un clou sous la question : la chaîne ne doit pas la barrer
    drawLantern(b, QUESTION(id) ? this.lamp.x : lamp.x, lamp.y, this.time, { lit: this.lamp.k, ...(QUESTION(id) ? { nail: 122 } : {}) });
  }
  private arrow(b: Buf, x: number, y: number, k: number) { const d = Math.floor(this.time * 2.5) % 2; for (let n = 0; n < 4; n++) for (let j = -n; j <= n; j++) if (Math.abs(j) === n || n === 3) continue; else b.blend(x + d + 3 - n, y + 5 + j, hex('ffe0a0'), k); }
  private bindings(b: Buf, a: Action, x: number, y: number, lamp: Lamp, hot: boolean, k: number) {
    if (this.capturing === a) { if (Math.floor(this.time * 2.6) % 3) this.wall!.write(b, TEXT, tr(this.options.lang, 'press'), x, y, lamp, { hot: true, k }); return; }
    const { input, options: o } = this, kind = o.pad === 'auto' ? input.padKind : o.pad, codes = input.bindings[a], shake = hot && this.refused > 0 ? Math.round(Math.sin(this.refused * 20) * 2) : 0;
    let X = x + shake; for (const c of codes.filter(c => family(c) === 'key' && !/Right$/.test(c)).slice(0, 2)) X += drawIcon(b, c, X, y - 2, input) + 3;
    if (a === 'rotR') { drawIcon(b, 'Wheel', x + 92 + shake, y - 2, input, { t: this.time }); let q = x + 142 - ((iconWidth('Pad4', input, kind) + 2 + iconWidth('Pad5', input, kind)) >> 1) + shake; for (const c of ['Pad4', 'Pad5']) q += drawIcon(b, c, q, y - 3, input, {}, kind) + 2; return; }
    const m = codes.find(c => family(c) === 'mouse'); if (m) drawIcon(b, m, x + 92 + shake, y - 2, input, { t: this.time });
    const p = codes.find(c => family(c) === 'pad') ?? (a === 'up' || a === 'down' || a === 'left' || a === 'right' ? 'PadL' : null);
    if (p) drawIcon(b, p, x + 142 - (iconWidth(p, input, kind) >> 1) + shake, y - 3, input, {}, kind);
  }
  private credits(b: Buf, lamp: Lamp, k: number) {
    const T = (key: Key) => tr(this.options.lang, key), W = this.wall!;
    W.write(b, TEXT, T('idea'), 240, 62, lamp, { align: 'center', k }); W.write(b, DISPLAY, T('people'), 240, 78, lamp, { align: 'center', hot: true, k }); W.write(b, TEXT, T('from'), 240, 104, lamp, { align: 'center', dim: true, k });
    W.write(b, TEXT, T('made'), 240, 138, lamp, { align: 'center', k }); W.write(b, TEXT, T('madeBy'), 240, 154, lamp, { align: 'center', hot: true, k });
    W.write(b, TEXT, T('thanks'), 240, 190, lamp, { align: 'center', k });
    // deux amis, une bougie : leurs ombres montent sur le mur, bien plus grandes
    this.pair ??= { big: field(PAIR, 90, 108, 1, 1.9, 2, true), small: field(PAIR, 34, 24, .3, .4, 1, true) };
    const { big, small } = this.pair, sway = Math.sin(this.time * 1.9) * .8;
    for (let j = 0; j < big.h; j++) for (let i = 0; i < big.w; i++) { const d = big.d[j * big.w + i]!, soft = 1.6 - j / big.h; if (d / soft + .5 > bayer(i, j)) b.blend(357 + i + Math.round(sway * (1 - j / big.h)), 118 + j, hex('0d0b1e'), .8 * k); }
    for (let j = 0; j < small.h; j++) for (let i = 0; i < small.w; i++) if (small.d[j * small.w + i]! > 0) b.blend(387 + i, 219 + j, small.d[j * small.w + i]! < 1.1 && j < 12 ? hex('8f4a5c') : hex('0d0b1e'), k);
    drawCandle(b, 400, 246, true, this.time, 4);
  }
}
