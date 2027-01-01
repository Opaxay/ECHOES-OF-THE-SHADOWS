/**
 * LE MENU À DEUX PAGES : le sac (besace.ts) et le carnet (journal.ts), deux signets en haut de l'image. LB et RB, Q et E, ou la souris, passent de l'un à l'autre.
 * Il s'ouvre sur le carnet quand une page neuve y attend, sinon sur ce qu'on regardait la dernière fois.
 */
import type { AudioEngine } from '../core/types';
import type { GameInput } from '../input/input';
import type { Besace } from './besace';
import { drawText, TEXT, textWidth } from './font';
import { bayer, Buf, clamp, hash, hex, INK, IVORY, RAMP, smooth } from './gfx';
import { codeFor, drawIcon, iconWidth } from './icons';
import type { HudWorld } from './index';
import type { Journal } from './journal';
import type { Options } from './options';
import { tr } from './strings';

export type Page = 'sac' | 'carnet';
/** largeur d'un signet, px ; s pour passer d'une page à l'autre */
const L = 74, TOURNE = .3, X = { sac: 240 - L - 3, carnet: 243 } as const;

export class DeuxPages {
  page: Page = 'sac'; private open_ = false; private a = 0; /** 0 : le sac ; 1 : le carnet */ private k = 0; private readonly gauche = new Buf(); private readonly droite = new Buf();
  constructor(private readonly input: GameInput, private readonly audio: AudioEngine, private readonly options: Options, private readonly journal: Journal, private readonly besace: Besace) {}
  get visible() { return this.a > 0; }
  /** `page` : celle qu'on veut ; sinon, la règle. */
  show(sketches: readonly string[], page?: Page) {
    this.page = page ?? (this.journal.neuf(sketches) ? 'carnet' : this.page); this.open_ = true; this.k = this.page === 'carnet' ? 1 : 0; this.besace.ouvre();
    this.journal.show(sketches, this.page === 'carnet'); if (this.page === 'sac') this.audio.sfx('bag_open');
  }
  close() { if (!this.open_) return; this.open_ = false; if (this.page === 'sac') this.audio.sfx('bag_close'); this.journal.close(this.page === 'sac'); }
  private tourner(p: Page) { if (p === this.page || this.journal.occupe) return; this.page = p; this.audio.sfx(p === 'sac' ? 'cape' : 'journal_page', { gain: .8 }); if (p === 'carnet') this.journal.montre(); else this.besace.ouvre(); }

  /** Renvoie vrai quand le joueur referme. */
  update(dt: number, w: HudWorld | null): boolean {
    this.a = clamp(this.a + (this.open_ ? dt / .34 : -dt / .22)); this.k = clamp(this.k + (this.page === 'carnet' ? dt : -dt) / TOURNE); const { input } = this, p = input.pointer; if (!this.open_) { this.journal.update(dt); return false; }
    const signet = p.click && p.y < 19 ? (['sac', 'carnet'] as const).find(q => p.x >= X[q] - (q === 'sac' ? 26 : 0) && p.x < X[q] + L + (q === 'carnet' ? 26 : 0)) : undefined, rapide = this.page === 'sac' && (input.pressed('quick1') || input.pressed('quick2'));
    if (signet || (!rapide && (input.pressed('pageL') || input.pressed('pageR')))) { this.tourner(signet ?? (this.page === 'sac' ? 'carnet' : 'sac')); this.journal.update(dt, false); return false; }
    if (this.page === 'carnet') return this.journal.update(dt); this.journal.update(dt, false); return this.besace.update(dt, w);
  }

  draw(b: Buf, w: HudWorld | null, calme: boolean) {
    const k = smooth(0, 1, this.k); if (this.page === 'sac' && k <= 0) this.besace.draw(b, w, this.a); else if (k >= 1) this.journal.draw(b, calme);
    else { // l'une pousse l'autre : le sac à gauche, le carnet à droite
      const s = this.gauche, j = this.droite; s.clear(); j.clear(); this.besace.draw(s, w, this.a); this.journal.draw(j, calme); const d = Math.round(k * 480);
      for (let y = 0; y < 270; y++) { b.px.set(s.px.subarray(y * 480 + d, y * 480 + 480), y * 480); b.px.set(j.px.subarray(y * 480, y * 480 + d), y * 480 + 480 - d); }
    }
    this.signets(b);
  }
  /** Deux bouts d'étoffe qui pendent du bord : celui qu'on regarde est taillé dans l'écharpe, et descend plus bas. */
  private signets(b: Buf) {
    const { input, options: o } = this, pad = input.device === 'pad', kind = o.pad === 'auto' ? input.padKind : o.pad, h0 = Math.round((1 - smooth(0, 1, this.a)) * -22);
    for (const q of ['sac', 'carnet'] as const) {
      const la = q === 'carnet' ? this.k : 1 - this.k, h = 14 + Math.round(la * 3), x0 = X[q], R = la > .5 ? RAMP.echarpe : RAMP.robe, survol = input.device === 'kbm' && input.pointer.y < 19 && input.pointer.x >= x0 && input.pointer.x < x0 + L;
      for (let y = 0; y < h; y++) for (let x = 0; x < L; x++) { const fr = Math.floor(hash(x >> 1, q === 'sac' ? 3 : 8) * 2.4); if (y >= h - fr) continue; const bord = x === 0 || x === L - 1, fil = (x === 2 || x === L - 3) && y % 4 < 2, v = .75 + Math.sin(x * .16 + 1) * .3 + (survol ? .5 : 0) - (y < 3 ? .5 : 0); b.set(x0 + x, y + h0, bord ? INK : fil ? (la > .5 ? RAMP.echarpe[3]! : hex('a8b8e0')) : R[Math.round(clamp(v + (bayer(x, y) - .5) * .7, 0, 1))]!); } for (let x = 0; x < L; x++) for (let y = h; y > 0; y--) if (b.get(x0 + x, y - 1 + h0) !== INK || y === 1) { if (y + h0 >= 0) b.set(x0 + x, y + h0, INK); break; }
      drawText(b, TEXT, tr(o.lang, q === 'sac' ? 'bag' : 'notebook'), x0 + (L >> 1), 2 + h0 + Math.round(la * 2), la > .5 ? IVORY : hex('a8b8e0'), { align: 'center', shadow: INK });
    }
    const g = codeFor('pageL', input, pad ? 'pad' : 'kbm'), d = codeFor('pageR', input, pad ? 'pad' : 'kbm'); if (g) drawIcon(b, g, X.sac - 5 - iconWidth(g, input, kind), 1 + h0, input, {}, kind); if (d) drawIcon(b, d, X.carnet + L + 5, 1 + h0, input, {}, kind);
  }
  /** largeur d'un mot, pour les essais : il doit tenir dans son signet */
  static tient(s: string) { return textWidth(TEXT, s) < L - 8; }
}
