/**
 * LE CARNET. Un vieux registre relié, ouvert à plat, éclairé par la lanterne. Le héros y a dessiné seul.
 * La toute première page a été arrachée ; il en reste un lambeau contre la couture. Rien ne dit pourquoi.
 */
import type { AudioEngine } from '../core/types';
import type { GameInput } from '../input/input';
import { bayer, blendOpaque, Buf, clamp, easeOut, hash, hex, over, RAMP, smooth } from './gfx';
import { ContreJour, type Page } from './contrejour';
import { couverture, dechirure, feuille, garde, INKS, lambeau } from './reliure';
import { drawnYet, PAGE_H, PAGE_W, sketch, sketchId } from './sketches';

const GX = 240, TOP = 25;
const TURN = .52;
const pagesDe = (sketches: readonly string[]) => [...new Set(sketches.map(sketchId).filter((s): s is string => !!s))];

export class Journal {
  private pages: string[] = []; private spread = 0; private a = 0; private open_ = false; private time = 0;
  private turn: { dir: 1 | -1; t: number; from: number } | null = null; private nudge = 0;
  /** la lampe passée derrière la feuille ; la page à tourner attend qu'elle s'écarte */
  private readonly jour = new ContreJour(); private attend: 1 | -1 | 0 = 0; private eteint: Uint32Array | null = null;
  /** croquis déjà vus se dessiner ; tenu par l'interface, qui l'enregistre */
  readonly known = new Set<string>();
  /** dessins en train d'apparaître : identifiant -> secondes */
  private readonly fresh = new Map<string, number>();
  private readonly paper = new Map<number, Buf>(); private readonly page = new Map<string, Buf>();
  constructor(private readonly input: GameInput, private readonly audio: AudioEngine, private readonly learned: () => void) {}

  /** Relie le livre et teinte ses premières pages d'avance : à faire quand l'écran est noir. */
  warm() { this.book ??= couverture(); this.endpaper(); for (const n of [0, 1, 2]) this.sheet(n); }
  /** La première page de droite telle qu'elle est aujourd'hui, avec ce qui reste de celle d'avant. */
  premiere(sketches: readonly string[]): Buf { const l = this.pages, b = new Buf(PAGE_W, PAGE_H); this.pages = pagesDe(sketches); b.px.set(this.leaf(0, 0, null).px); this.pages = l; lambeau(b); return b; }
  get open() { return this.open_; }
  get visible() { return this.a > 0; }
  private get last() { return Math.max(0, Math.ceil((this.pages.length - 1) / 2)); }
  /** pages d'une double page : la gauche de la première est la garde du livre */
  private ids(s: number): [number, number] { return [2 * s - 1, 2 * s]; }

  show(sketches: readonly string[]) {
    this.pages = pagesDe(sketches); this.open_ = true; this.turn = null; this.fresh.clear(); this.live.clear(); this.nudge = 0; this.attend = 0;
    // on ouvre sur le premier dessin que l'on n'a pas encore vu, sinon là où l'on s'était arrêté
    const n = this.pages.findIndex(p => !this.known.has(p)); if (n >= 0) this.spread = Math.ceil(n / 2); this.spread = Math.min(this.spread, this.last);
    this.audio.sfx('journal_open'); this.reveal(.55);
  }
  close() { if (this.open_) { this.open_ = false; for (const [id] of this.fresh) this.known.add(id); this.fresh.clear(); this.learned(); this.audio.sfx('journal_close'); } }
  private reveal(delay: number) {
    let d = delay; for (const p of this.ids(this.spread)) { const id = this.pages[p]; if (id && !this.known.has(id) && !this.fresh.has(id)) { this.fresh.set(id, -d); this.audio.sfx('journal_sketch', { delay: d }); d += 2.2; } }
  }
  private go(dir: 1 | -1) {
    if (this.turn) return; const to = this.spread + dir; if (to < 0 || to > this.last) { this.nudge = dir; return; } if (this.jour.actif) { this.attend = dir; return; }
    for (const [id] of this.fresh) this.known.add(id); this.fresh.clear(); this.learned();
    this.turn = { dir, t: 0, from: this.spread }; this.spread = to; this.audio.sfx('journal_page', { rate: .94 + Math.random() * .12 }); this.reveal(TURN);
  }

  /** Renvoie vrai quand le joueur referme le carnet. */
  update(dt: number): boolean {
    this.time += dt; this.a = clamp(this.a + (this.open_ ? dt / .34 : -dt / .22)); this.nudge *= Math.exp(-dt * 9);
    const leve = this.open_ && this.a >= 1 && !this.turn && !this.attend && this.input.held('raise'), was = this.jour.actif; this.jour.update(dt, leve, !!this.attend, this.input, TOP, this.ids(this.spread).map(n => this.pages[n] ?? null));
    if (this.jour.actif !== was) this.audio.sfx(was ? 'lantern_lower' : 'lantern_raise'); if (!this.open_) return false; if (this.attend && !this.jour.actif) { const d = this.attend; this.attend = 0; this.go(d); }
    if (this.turn && (this.turn.t += dt / TURN) >= 1) this.turn = null;
    for (const [id, t] of this.fresh) { const n = t + dt; if (n > this.length(id)) { this.fresh.delete(id); this.known.add(id); this.learned(); } else this.fresh.set(id, n); }
    const i = this.input, p = i.pointer, w = Math.sign(p.wheel);
    if (i.pressed('journal') || i.pressed('cancel') || i.pressed('pause') || p.back) return true;
    if (p.click) { if (p.x < GX - PAGE_W - 12 || p.x > GX + PAGE_W + 12 || p.y < 12 || p.y > 254) return true; this.go(p.x < GX ? -1 : 1); }
    else if (leve && this.jour.tenue && (i.pressed('right') || i.pressed('left')) && !w) return false;
    else if (i.pressed('right') || i.pressed('rotR') && !w || i.pressed('slotNext') || w > 0) this.go(1); else if (i.pressed('left') || i.pressed('rotL') && !w || i.pressed('slotPrev') || w < 0) this.go(-1);
    return false;
  }
  private length(id: string) { return 1.6 + sketch(id, 0).n / 5200; }

  // ───── papier ─────
  private sheet(n: number): Buf { let b = this.paper.get(n); if (!b) this.paper.set(n, b = feuille(n)); return b; }
  private endpaper(): Buf { let b = this.paper.get(-1); if (!b) this.paper.set(-1, b = garde()); return b; }
  /** Page entière : papier, dessin qui transparaît du verso, encre. `t` = secondes de tracé, null = fini. */
  private leaf(n: number, life: 0 | 1 | 2, t: number | null): Buf {
    if (n < 0) return this.endpaper(); const id = this.pages[n]; const live = t !== null && id ? this.live.get(id) : undefined; if (live) return this.ink(live.b, id!, n, life, t); const key = `${n},${id ?? ''},${t === null ? life : 'x'}`; if (t === null) { const c = this.page.get(key); if (c) return c; }
    const b = new Buf(PAGE_W, PAGE_H); b.px.set(this.sheet(n).px); const back = this.pages[n % 2 ? n - 1 : n + 1];
    // l'encre du dos a traversé, à l'envers
    if (back && this.known.has(back)) { const d = sketch(back, 0); for (let i = 0; i < d.n; i++) if (d.tone[i]! < 2 && hash(d.x[i]!, d.y[i]!, 7) < .3) b.set(PAGE_W - 1 - d.x[i]!, d.y[i]!, over(b.get(PAGE_W - 1 - d.x[i]!, d.y[i]!), hex('8c6a58'), .22)); }
    if (n === 0) lambeau(b);
    if (id && t !== null) { this.live.set(id, { b, n: 0 }); return this.ink(b, id, n, life, t); }
    if (id) this.ink(b, id, n, life, null);
    if (t === null) { if (this.page.size > 30) this.page.clear(); this.page.set(key, b); } return b;
  }
  /** Pose l'encre sur la page ; pendant le tracé, seulement les points nouveaux depuis la dernière image. */
  private readonly live = new Map<string, { b: Buf; n: number }>();
  private ink(b: Buf, id: string, page: number, life: 0 | 1 | 2, t: number | null): Buf {
    const d = sketch(id, t === null ? life : 0), end = t === null ? d.n : Math.floor(d.n * smooth(0, 1, clamp(t / this.length(id)))), L = t === null ? null : this.live.get(id);
    for (let i = L ? L.n : 0; i < end; i++) { const x = d.x[i]!, y = d.y[i]!; if (page === 0 && x < dechirure(y) + 2) continue; const c = b.get(x, y); if (c) b.set(x, y, over(c, INKS[d.tone[i]!]!, d.tone[i]! < 4 ? .94 : .85)); }
    if (L) L.n = Math.max(L.n, end); return b;
  }
  /** La même page, pour la lampe qui passe derrière. La garde du livre est un carton : rien ne la traverse. */
  private page_(n: number): Page | null {
    if (n < 0) return null; const id = this.pages[n] ?? null, dos = this.pages[n % 2 ? n - 1 : n + 1];
    return { n, id, dos: dos && this.known.has(dos) ? dos : null, trace: id && this.fresh.has(id) ? this.live.get(id)?.n ?? 0 : Infinity, face: this.sheet(n), cache: n === 0 ? (x, y) => x < dechirure(y) : () => false };
  }
  /** Le tampon `b` est vide sous le carnet : on y pose un voile plus sombre vers les bords, puis le livre. */
  draw(b: Buf, still: boolean) {
    if (this.a <= 0) return; const k = easeOut(this.a), y0 = TOP + Math.round((1 - k) * 250), { px } = b, J = this.jour;
    // lampe derrière, plus rien ne bouge devant : on garde le livre éteint tel quel, seule la lumière est repeinte
    const pose = J.plein && !this.turn && this.a >= 1 && !this.fresh.size, dessous = () => { J.traverser(b, y0, this.ids(this.spread).map(n => this.page_(n)), still); };
    if (!pose) this.eteint = null; else if (this.eteint) { px.set(this.eteint); dessous(); return; }
    const veil = this.veil; for (let i = 0; i < px.length; i++) px[i] = ((Math.round(veil[i]! * k) << 24) | 0x1e0b0d) >>> 0;
    this.book ??= couverture(); b.blit(this.book, GX - PAGE_W - 9, y0 - 7); this.ribbon(b, y0);
    // le trait respire : trois dessins presque pareils, l'un après l'autre
    const T = this.turn, ready = this.prepare(), life = still || !ready || J.actif ? 0 : [0, 1, 2, 1][Math.floor(this.time * 3.2) % 4] as 0 | 1 | 2;
    const leaf = (n: number) => this.leaf(n, life, this.fresh.has(this.pages[n] ?? '') ? Math.max(0, this.fresh.get(this.pages[n]!)!) : null);
    const [L, R] = this.ids(this.spread), [l0, r0] = T ? this.ids(T.from) : [L, R];
    if (!T) { b.blit(leaf(L), GX - PAGE_W, y0); b.blit(leaf(R), GX, y0); }
    else if (T.dir > 0) { b.blit(leaf(l0), GX - PAGE_W, y0); b.blit(leaf(R), GX, y0); this.fold(b, leaf(r0), leaf(L), y0, T.t); }
    else { b.blit(leaf(L), GX - PAGE_W, y0); b.blit(leaf(r0), GX, y0); this.fold(b, leaf(R), leaf(l0), y0, 1 - T.t); }
    if (!T && !J.actif) this.corners(b, y0);
    this.light(b, y0); if (!J.actif) return; J.eteindre(b); if (pose) this.eteint = px.slice(); if (!T) dessous();
  }
  /** Au repos, un seul gros travail par image : les variantes du trait, puis les pages voisines. Vrai quand le trait peut trembler. */
  private prepare(): boolean {
    if (this.turn || this.a < 1) return false; const ids = (s: number) => this.ids(s).filter(n => n >= 0), here = ids(this.spread).map(n => this.pages[n]).filter(p => p !== undefined);
    for (const l of [1, 2] as const) for (const p of here) if (!drawnYet(p, l)) { sketch(p, l); return false; }
    for (const s of [this.spread + 1, this.spread - 1]) if (s >= 0 && s <= this.last) for (const n of ids(s)) { if (!this.paper.has(n)) { this.sheet(n); return true; } const p = this.pages[n]; if (p && !drawnYet(p, 0)) { sketch(p, 0); return true; } }
    for (const n of ids(this.spread)) if (this.jour.preparer(this.page_(n)!)) return true;
    return true;
  }
  private readonly veil = Uint8Array.from({ length: 480 * 270 }, (_, i) => Math.round(255 * clamp(.62 + Math.hypot((i % 480 - 240) / 300, (i / 480 - 130) / 190) * .3)));
  /** Coin qui se soulève : la suite existe et la souris est dessus, ou l'on insiste alors qu'il n'y a plus rien. */
  private corners(b: Buf, y0: number) {
    const p = this.input.pointer, near = this.input.device === 'kbm' && p.y > 60 && p.y < y0 + PAGE_H + 8 ? (p.x - GX) / PAGE_W : 0;
    if (near > .6 && near < 1.05 && this.spread < this.last) this.corner(b, y0, 11, 1); if (near < -.6 && near > -1.05 && this.spread > 0) this.corner(b, y0, 11, -1);
    if (Math.abs(this.nudge) > .05) this.corner(b, y0, 9 * Math.abs(this.nudge), this.nudge > 0 ? 1 : -1);
  }
  private book: Buf | null = null;
  /** Signet taillé dans l'écharpe. */
  private ribbon(b: Buf, y0: number) { const sw = Math.sin(this.time * 1.2) * 1.2; for (let j = 0; j < 23; j++) for (let i = 0; i < 6; i++) { if (j > 18 && Math.abs(i - 2.5) < (j - 18) * .7) continue; b.set(GX + 16 + i + Math.round(j * .16 + Math.sin(j * .3) * 1.2 + sw * j / 22), y0 + PAGE_H + j - 2, hex(i === 0 ? '5c1430' : i > 3 ? 'e04440' : 'a02438')); } }
  /**
   * Page en train de tourner. t 0 -> 1 : de la droite vers la gauche. Le papier plie : le bord libre traîne derrière.
   */
  private fold(b: Buf, front: Buf, back: Buf, y0: number, t: number) {
    const e = t * t * (3 - 2 * t), th = e * Math.PI, bend = Math.sin(e * Math.PI) * 1.05; let x = 0, z = 0; const cols: [number, number, number][] = [];
    for (let u = 0; u < PAGE_W; u++) { const a = clamp(th + bend * (.42 - u / PAGE_W), 0, Math.PI); x += Math.cos(a); z += Math.sin(a); cols.push([x, z, Math.cos(a)]); }
    // ombre portée sur la page du dessous
    const tip = cols[PAGE_W - 1]!, dir = Math.sign(tip[0]) || 1; for (let i = 0; i < 26; i++) for (let y = 2; y < PAGE_H - 2; y++) { const X = Math.round(GX + tip[0] + dir * i); if (Math.abs(X - GX) < PAGE_W) b.blend(X, y0 + y, hex('1c1636'), .4 * (1 - i / 26) * Math.min(1, tip[1] / 60)); }
    let px = 9999; for (let u = 0; u < PAGE_W; u++) {
      const [cx, cz, c] = cols[u]!, X = Math.round(GX + cx - (cx < 0 ? 1 : 0)); if (X === px) continue; px = X;
      const up = c > 0, src = up ? front : back, su = up ? u : PAGE_W - 1 - u, s = 1 + cz / 900, h = PAGE_H * s, y1 = y0 - cz * .16 - (h - PAGE_H) / 2, dark = up ? .34 * (1 - c) : .1 + .3 * (1 + c);
      for (let y = Math.floor(y1); y < y1 + h; y++) { const p = src.get(su, clamp(Math.floor((y - y1) / s), 0, PAGE_H - 1)); if (p) b.set(X, y, dark > .02 ? over(p, hex('3a2030'), dark > bayer(X, y) * .8 ? dark : dark * .4) : p); }
    }
  }
  private corner(b: Buf, y0: number, s: number, side: 1 | -1) {
    s = Math.round(s); const X = side > 0 ? GX + PAGE_W - 1 : GX - PAGE_W, Y = y0 + PAGE_H - 1;
    for (let j = 0; j <= s; j++) for (let i = 0; i <= s - j; i++) { b.set(X - side * i, Y - j, i + j === s ? RAMP.papier[1]! : RAMP.papier[3]!); if (i + j < s) b.set(X - side * (s - i), Y - (s - j), i + j < 2 ? RAMP.papier[2]! : RAMP.papier[6]!); }
  }
  /** Lumière de la lanterne, posée en haut à gauche, hors champ : le bas droit du livre s'éteint par paliers. */
  private readonly dusk = Uint16Array.from({ length: 480 * (PAGE_H + 15) }, (_, i) => { const x = i % 480, y = Math.floor(i / 480); return Math.floor(smooth(.42, 1.12, Math.hypot((x - 150) / 330, (y - 47) / 250)) * 5.76 + bayer(x, y)) * 32; });
  private light(b: Buf, y0: number) {
    const warm = hex('3a1830'), { px } = b; for (let y = 0; y < PAGE_H + 15 && y + y0 - 7 < b.h; y++) { const o = (y + y0 - 7) * b.w; if (o < 0) continue; for (let x = GX - PAGE_W - 9; x < GX + PAGE_W + 9; x++) { const q = this.dusk[y * 480 + x]!; if (q && px[o + x]! >>> 24 === 255) px[o + x] = blendOpaque(px[o + x]!, warm, q); } }
  }
}
