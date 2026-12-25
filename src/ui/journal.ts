/**
 * LE CARNET. Un vieux registre relié, ouvert à plat, éclairé par la lanterne. Le héros y a dessiné seul.
 * La toute première page a été arrachée ; il en reste un lambeau contre la couture. Rien ne dit pourquoi.
 */
import type { AudioEngine } from '../core/types';
import type { GameInput } from '../input/input';
import { bayer, blendOpaque, Buf, clamp, easeOut, fbm, hash, hex, noise, over, RAMP, rng, smooth, type Color } from './gfx';
import { ContreJour, type Page } from './contrejour';
import { drawnYet, PAGE_H, PAGE_W, sketch, sketchId } from './sketches';

const GX = 240, TOP = 25;
/** encre (4 tons), sanguine (2 tons) */
const INKS: Color[] = [hex('1c1636'), hex('3a2c50'), hex('5c4a62'), hex('9a8270'), hex('b04438'), hex('cc8058')];
const TURN = .52;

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
  warm() { this.book ??= this.bind(); this.endpaper(); for (const n of [0, 1, 2]) this.sheet(n); }
  get open() { return this.open_; }
  get visible() { return this.a > 0; }
  private get last() { return Math.max(0, Math.ceil((this.pages.length - 1) / 2)); }
  /** pages d'une double page : la gauche de la première est la garde du livre */
  private ids(s: number): [number, number] { return [2 * s - 1, 2 * s]; }

  show(sketches: readonly string[]) {
    this.pages = [...new Set(sketches.map(sketchId).filter((s): s is string => !!s))]; this.open_ = true; this.turn = null; this.fresh.clear(); this.live.clear(); this.nudge = 0; this.attend = 0;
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
  private sheet(n: number): Buf {
    let b = this.paper.get(n); if (b) return b; b = new Buf(PAGE_W, PAGE_H); this.paper.set(n, b);
    const R = rng(n * 131 + 7), rings = R() < .4 ? [{ x: R() * PAGE_W, y: R() * PAGE_H, r: 17 + R() * 8 }] : [], tide = { x: R() < .5 ? -30 : PAGE_W + 30, y: R() * PAGE_H, r: 60 + R() * 50, k: R() < .55 };
    const side = n % 2 ? 1 : 0; // la couture est à droite des pages impaires
    for (let y = 0; y < PAGE_H; y++) for (let x = 0; x < PAGE_W; x++) {
      const g = side ? PAGE_W - 1 - x : x, out = PAGE_W - 1 - g, e = Math.min(out, y, PAGE_H - 1 - y);
      // bord mangé, coins ronds
      const cut = noise(x * .12 + y * .12, n, 2) > .74 ? 1 : 0; if (e < cut || (out + Math.min(y, PAGE_H - 1 - y) < 3)) continue;
      let t = .8 + (fbm(x * .028, y * .028, n + 3, 4) - .5) * .3 + (hash(x, y, n) - .5) * .05 + (noise(x * .06, y * .9, n) - .5) * .04;
      t -= .42 * Math.exp(-g / 7) - .06 * Math.exp(-((g - 20) ** 2) / 90); t -= .3 * Math.exp(-e / 3.2) * (.5 + noise(x * .07, y * .07, n + 40));
      for (const r of rings) { const d = Math.hypot(x - r.x, (y - r.y)); if (Math.abs(d - r.r) < 1.4 && noise(x * .1, y * .1, 5) > .34) t -= .15; else if (d < r.r) t -= .025; }
      if (tide.k) { const d = Math.hypot(x - tide.x, y - tide.y) + (fbm(x * .05, y * .05, n + 9) - .5) * 40; if (d < tide.r) t -= .05; if (Math.abs(d - tide.r) < 1.3) t -= .13; }
      const spot = noise(x * .35, y * .35, n + 60); if (spot > .9) t -= .16;
      b.set(x, y, tonePaper(t, x, y));
    }
    // traces de doigts sur la tranche, là où l'on tourne
    if (R() < .7) { const X = side ? 4 : PAGE_W - 12, Y = 150 + R() * 40; for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) { const d = Math.hypot((i - 4) / 4, (j - 5) / 5.4); if (d < 1 && (i + Math.round(Math.sin(j * .6) * 1.4) + j) % 2 === 0) b.blend(X + i, Y + j, INKS[3]!, .5); } }
    return b;
  }
  /** Garde du livre : papier à la cuve usé, une plume de corbeau en guise de signet. */
  private endpaper(): Buf {
    let b = this.paper.get(-1); if (b) return b; b = new Buf(PAGE_W, PAGE_H); this.paper.set(-1, b);
    const C = [hex('1c1636'), hex('261830'), hex('301c32'), hex('3a2030'), hex('4a2834'), hex('60343a')];
    for (let y = 0; y < PAGE_H; y++) for (let x = 0; x < PAGE_W; x++) {
      const g = PAGE_W - 1 - x, e = Math.min(x, y, PAGE_H - 1 - y), wx = x + noise(x * .04, y * .04, 3) * 40, v = Math.sin((wx + noise(x * .03, y * .05, 8) * 44) * .5), wear = fbm(x * .06, y * .06, 21);
      const t = 2.6 + (v > .9 ? 1.6 : v > .6 ? .5 : v < -.9 ? -1.2 : 0) + (wear - .5) * 3 + 1.5 * Math.exp(-e / 5) * wear - 2.6 * Math.exp(-g / 9) + (bayer(x, y) - .5) * .8; b.set(x, y, C[Math.round(clamp(t, 0, 5))]!);
    }
    // la plume, retenue par un fil
    const P = Array.from({ length: 131 }, (_, i): [number, number] => { const t = i / 130; return [44 + t * 84 + Math.sin(t * 3) * 8, 184 - t * 150]; });
    for (const pass of [0, 1]) P.forEach(([x, y], i) => {
      const t = i / 130, w = t < .17 ? 0 : 15 * Math.sin(((t - .17) / .83) ** .66 * Math.PI) ** .62;
      for (let d = -w * .5; d <= w; d += .5) {
        const side = d > 0 ? 1 : -1, barb = Math.abs(d); if (barb > 3 && noise(i * .2 - barb * .16, side * 5 + 9, 4) > .8) continue; // barbes écartées par le temps
        const X = x + d * .9 - barb * .1, Y = y + d * .5 + barb * .55; if (pass === 0) { b!.blend(X + 4, Y + 5, hex('0d0b1e'), .34); continue; }
        b!.set(X, Y, barb < .8 ? hex('7c88a0') : (Math.floor(i - barb * .8) % 6 === 0) ? hex('38404c') : d > w * .45 ? hex('1e2a5c') : d < -w * .3 ? hex('24283c') : hex('101430'));
      }
      if (pass && t <= .18) { b!.set(x, y, hex('e6d6b8')); b!.set(x + 1, y, hex('978a98')); }
    });
    for (let x = -17; x < 18; x++) { const X = 62 + x, Y = 154 + Math.round(x * .24 + Math.sin(x * .4) * .6); b.set(X, Y, hex('e04440')); b.set(X, Y + 1, hex('5c1430')); }
    for (const x of [-17, 17]) { const X = 62 + x, Y = 154 + Math.round(x * .24); b.rect(X - 1, Y - 1, 3, 3, hex('a02438')); }
    return b;
  }
  /** Page entière : papier, dessin qui transparaît du verso, encre. `t` = secondes de tracé, null = fini. */
  private leaf(n: number, life: 0 | 1 | 2, t: number | null): Buf {
    if (n < 0) return this.endpaper(); const id = this.pages[n]; const live = t !== null && id ? this.live.get(id) : undefined; if (live) return this.ink(live.b, id!, n, life, t); const key = `${n},${id ?? ''},${t === null ? life : 'x'}`; if (t === null) { const c = this.page.get(key); if (c) return c; }
    const b = new Buf(PAGE_W, PAGE_H); b.px.set(this.sheet(n).px); const back = this.pages[n % 2 ? n - 1 : n + 1];
    // l'encre du dos a traversé, à l'envers
    if (back && this.known.has(back)) { const d = sketch(back, 0); for (let i = 0; i < d.n; i++) if (d.tone[i]! < 2 && hash(d.x[i]!, d.y[i]!, 7) < .3) b.set(PAGE_W - 1 - d.x[i]!, d.y[i]!, over(b.get(PAGE_W - 1 - d.x[i]!, d.y[i]!), hex('8c6a58'), .22)); }
    if (n === 0) this.stub(b);
    if (id && t !== null) { this.live.set(id, { b, n: 0 }); return this.ink(b, id, n, life, t); }
    if (id) this.ink(b, id, n, life, null);
    if (t === null) { if (this.page.size > 30) this.page.clear(); this.page.set(key, b); } return b;
  }
  /** Pose l'encre sur la page ; pendant le tracé, seulement les points nouveaux depuis la dernière image. */
  private readonly live = new Map<string, { b: Buf; n: number }>();
  private ink(b: Buf, id: string, page: number, life: 0 | 1 | 2, t: number | null): Buf {
    const d = sketch(id, t === null ? life : 0), end = t === null ? d.n : Math.floor(d.n * smooth(0, 1, clamp(t / this.length(id)))), L = t === null ? null : this.live.get(id);
    for (let i = L ? L.n : 0; i < end; i++) { const x = d.x[i]!, y = d.y[i]!; if (page === 0 && x < this.torn(y) + 2) continue; const c = b.get(x, y); if (c) b.set(x, y, over(c, INKS[d.tone[i]!]!, d.tone[i]! < 4 ? .94 : .85)); }
    if (L) L.n = Math.max(L.n, end); return b;
  }
  /** La même page, pour la lampe qui passe derrière. La garde du livre est un carton : rien ne la traverse. */
  private page_(n: number): Page | null {
    if (n < 0) return null; const id = this.pages[n] ?? null, dos = this.pages[n % 2 ? n - 1 : n + 1];
    return { n, id, dos: dos && this.known.has(dos) ? dos : null, trace: id && this.fresh.has(id) ? this.live.get(id)?.n ?? 0 : Infinity, face: this.sheet(n), cache: n === 0 ? (x, y) => x < this.torn(y) : () => false };
  }
  /** Largeur du lambeau de la page arrachée, à cette hauteur. */
  private torn(y: number) { return 9 + (noise(y * .045, 1, 77) - .4) * 15 + (noise(y * .3, 2, 77) - .5) * 4 + (y > 150 ? (y - 150) * .11 : 0); }
  private stub(b: Buf) {
    for (let y = 1; y < PAGE_H - 1; y++) {
      const w = Math.round(this.torn(y)); for (let x = w; x < w + 5; x++) b.blend(x, y, hex('3a2030'), .42 - (x - w) * .08);
      for (let x = 0; x < w; x++) { const t = .74 + (fbm(x * .05, y * .03, 91) - .5) * .3 - .5 * Math.exp(-x / 4); b.set(x, y, x >= w - 2 ? RAMP.papier[hash(x, y) > .3 ? 6 : 5]! : tonePaper(t, x, y)); }
      // des bouts de traits, coupés net : il y avait un dessin
      for (const [a, k, h] of [[34, .5, 3], [52, .3, 2], [71, -.2, 4], [96, .1, 2], [118, -.4, 3], [139, .6, 2], [163, .15, 5], [178, -.3, 2]] as const) for (let x = Math.max(3, w - 13 + ((a * 7) % 6)); x < w - 1; x++) if (Math.abs(y - a - x * k) < h * .32) b.set(x, y, INKS[hash(x, a) > .8 ? 2 : 0]!);
    }
  }

  /** Le tampon `b` est vide sous le carnet : on y pose un voile plus sombre vers les bords, puis le livre. */
  draw(b: Buf, still: boolean) {
    if (this.a <= 0) return; const k = easeOut(this.a), y0 = TOP + Math.round((1 - k) * 250), { px } = b, J = this.jour;
    // lampe derrière, plus rien ne bouge devant : on garde le livre éteint tel quel, seule la lumière est repeinte
    const pose = J.plein && !this.turn && this.a >= 1 && !this.fresh.size, dessous = () => { J.traverser(b, y0, this.ids(this.spread).map(n => this.page_(n)), still); };
    if (!pose) this.eteint = null; else if (this.eteint) { px.set(this.eteint); dessous(); return; }
    const veil = this.veil; for (let i = 0; i < px.length; i++) px[i] = ((Math.round(veil[i]! * k) << 24) | 0x1e0b0d) >>> 0;
    this.book ??= this.bind(); b.blit(this.book, GX - PAGE_W - 9, y0 - 7); this.ribbon(b, y0);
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
  /** Couverture de cuir et tranche des pages. */
  private book: Buf | null = null;
  private bind(): Buf {
    const W = RAMP.papier, w = PAGE_W * 2 + 18, h = PAGE_H + 20, b = new Buf(w, h), y1 = PAGE_H + 15;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, w - 1 - x, y, y1 - 1 - y); if (y >= y1) { if (x > 5 && x < w - 6 + (y - y1) && bayer(x, y) > (y - y1) / 5) b.set(x, y, hex('0d0b1e', 190)); continue; } if (Math.min(x, w - 1 - x) + Math.min(y, y1 - 1 - y) < 3) continue;
      const g = fbm(x * .2, y * .2, 4, 3); b.set(x, y, e === 0 ? hex('0d0b1e') : e === 1 ? hex(y < 9 ? '8a5040' : '3a2030') : e === 2 && (x + y) % 5 < 3 ? hex('b87850') : g > .56 ? hex('60343a') : hex('4a2834'));
    }
    for (let i = 5; i > 0; i--) for (let y = 8; y < PAGE_H + i + 6; y++) { const c = (y + i) % 3 === 0 ? W[1]! : W[i % 2 ? 2 : 3]!; b.set(9 - i, y, c); b.set(w - 10 + i, y, c); if (y >= PAGE_H + 7) for (let x = 9 - i; x < w - 9 + i; x++) b.set(x, y, (x * 7 + i) % 19 === 0 ? W[1]! : W[i % 2 ? 2 : 3]!); }
    return b;
  }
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
function tonePaper(t: number, x: number, y: number): Color { const r = RAMP.papier, v = clamp(t) * (r.length - 1) + (bayer(x, y) - .5) * .7; return r[Math.round(clamp(v, 0, r.length - 1))]!; }

