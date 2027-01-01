/**
 * LA BARRE RAPIDE. Deux ronds d'étoffe cousus à côté du sac : ce que porte chacune des deux touches rapides, et la touche dessous.
 * Elle se déroule avec le sac, ou quand on s'en sert, et s'en va comme lui. Le rond s'éclaire de l'intérieur quand l'outil sert : la lanterne au poing, la cloche sur la tête.
 * Un rond vide : on n'a pas l'outil. Un creux : on l'a, mais il est posé là-bas.
 */
import type { GameInput } from '../input/input';
import { RAPIDES } from '../input/outils';
import { bayer, Buf, clamp, easeOut, hash, hex, RAMP } from './gfx';
import { codeFor, drawIcon, iconWidth } from './icons';
import type { HudWorld } from './index';
import type { Options } from './options';
import { outil } from './outils';

/** Un rond : son diamètre, l'écart d'un rond à l'autre, px ; combien de temps elle reste, s */
const D = 29, PAS = 35, W = PAS + D + 14, H = 46, RESTE = 2.4;
type Etat = 'rien' | 'sert' | 'repose' | 'loin';
/** Où l'écharpe perd son fil : le rond tissé une fois. */
function ronde(): Buf {
  const b = new Buf(D, D), c = (D - 1) / 2, R = RAMP.robe; for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const a = Math.atan2(y - c, x - c), r = Math.hypot(x - c, y - c), bord = c - .1 - hash(Math.round(a * 9), 4) * .9; if (r > bord) continue;
    const fil = Math.abs(r - (c - 2.6)) < .55; if (fil) { b.set(x, y, Math.floor((a + Math.PI) * 5.1) % 2 ? hex('a8b8e0') : R[0]!); continue; }
    b.set(x, y, r > c - 2.6 ? R[Math.round(clamp(1.35 + (-(y - c) - (x - c) * .4) / c * .5 + (bayer(x, y) - .5) * .8, 0, 2))]! : R[bayer(x, y) > .78 ? 1 : 0]!);
  } return b;
}

export class Rapide {
  private reste = 0; private k = 0; private voile = 0; private vu = ''; private etats: [Etat, Etat] = ['rien', 'rien'];
  /** à chaque appui : 1 puis 0. `non` : l'outil n'est pas là */ private readonly appui = [0, 0]; private readonly non = [0, 0]; private readonly lueur = [0, 0]; private appel = 0; private rappel = -1; private dit = false;
  private readonly rond = ronde(); private readonly b = new Buf(W, H);
  constructor(private readonly input: GameInput, private readonly options: Options, private readonly appris: () => boolean) {}

  private etat(w: HudWorld, i: 0 | 1): Etat {
    const p = w.player, l = w.lantern; if (this.input.outils[i] === 'lantern') return !l || !l.carried ? l ? 'loin' : 'rien' : p.hasLantern === false ? 'rien' : 'sert'; return !p.hasHelmet ? 'rien' : p.helmet ? 'sert' : 'repose';
  }
  /** Lu à chaque image. `sac` : le sac est ouvert, elle l'accompagne. */
  watch(w: HudWorld, sac: boolean) {
    this.etats = [this.etat(w, 0), this.etat(w, 1)]; const cle = `${this.etats}|${this.input.outils}`; if (cle !== this.vu) { if (this.vu) this.reste = Math.max(this.reste, RESTE); this.vu = cle; }
    if (sac) this.reste = Math.max(this.reste, .1); const pris = w.player.visible === false || !!w.inEcho || !!w.inSnuff || (w.post?.fade ?? 0) > .5; if (pris) { this.reste = 0; return; }
    // tant qu'on n'a pas appris ses touches, elle se montre une fois en arrivant quelque part
    if (!this.dit && !w.player.frozen && (w.post?.fade ?? 0) < .1) { this.dit = true; if (!this.appris() && this.etats.some(e => e !== 'rien')) this.reste = Math.max(this.reste, 5); }
    // il allait partir sans elle (src/world/seuils.ts) : sa place vide le dit aussi
    if (w.rappel !== undefined && w.rappel !== this.rappel) { if (this.rappel >= 0) { this.appel = 1.6; this.reste = Math.max(this.reste, RESTE); } this.rappel = w.rappel; }
  }
  oublie() { this.vu = ''; this.reste = this.k = this.appel = 0; this.rappel = -1; this.dit = false; }

  update(dt: number) {
    RAPIDES.forEach((q, i) => { if (this.input.pressed(q) && this.vu) { this.reste = Math.max(this.reste, RESTE); this.appui[i] = 1; if (this.etats[i] === 'rien') this.non[i] = 1; } });
    this.reste = Math.max(0, this.reste - dt); this.k = clamp(this.k + (this.reste > 0 ? dt / .2 : -dt / .32)); this.appel = Math.max(0, this.appel - dt);
    for (const i of [0, 1]) { this.appui[i] = Math.max(0, this.appui[i]! - dt / .28); this.non[i] = Math.max(0, this.non[i]! - dt / .3); const but = this.etats[i] === 'sert' ? 1 : 0; this.lueur[i] = clamp(this.lueur[i]! + Math.sign(but - this.lueur[i]!) * dt / .18, Math.min(but, this.lueur[i]!), Math.max(but, this.lueur[i]!)); }
  }

  /** `milieu` : celui du sac ; `cache` : quelque chose qui compte est-il dessous, de `x0` à `x1` ? */
  draw(b: Buf, milieu: number, dt: number, cache: (x0: number, x1: number) => boolean) {
    const x0 = milieu > 290 ? milieu - 76 - W : milieu + 76, sous = cache(x0, x0 + W); this.voile = clamp(this.voile + (sous ? dt : -dt) / .16); const k = easeOut(this.k); if (k <= 0) return;
    const c = this.b, { input } = this, pad = input.device === 'pad', kind = this.options.pad === 'auto' ? input.padKind : this.options.pad; c.clear();
    for (const i of [0, 1] as const) {
      const o = input.outils[i], e = this.etats[i], n = this.non[i]!, X = 7 + i * PAS + Math.round(Math.sin(n * 20) * 2 * n), saut = Math.round(Math.sin(this.appui[i]! * Math.PI) * 3), Y = 5 - saut; c.blit(this.rond, X, Y);
      const mid = (D - 1) / 2, bat = this.appel > 0 && o === 'lantern' ? Math.sin(this.appel / 1.6 * Math.PI * 3) ** 2 : 0, l = Math.max(easeOut(this.lueur[i]!), bat * .7);
      if (l > .02) for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const r = Math.hypot(x - mid, y - mid) / (mid - 3.4); if (r >= 1) continue; const t = l * (.74 - r * r * .5) + (bayer(x, y) - .5) * .13; if (t > .16) c.set(X + x, Y + y, RAMP.pierre[Math.round(clamp(t) * 7)]!); }
      if (e !== 'rien') { const s = outil(o, o === 'helmet' ? 18 : 20, e === 'loin' ? 'creux' : 'la'); c.blit(s, X + Math.round(mid - (s.w - 1) / 2), Y + Math.round(mid - (s.h - 1) / 2) - 2); }
      const code = codeFor(RAPIDES[i], input, pad ? 'pad' : 'kbm') ?? codeFor(RAPIDES[i], input, pad ? 'kbm' : 'pad'); if (code) { const lw = iconWidth(code, input, kind); drawIcon(c, code, X + Math.round(mid - (lw - 1) / 2), 30, input, { down: input.held(RAPIDES[i]) || this.appui[i]! > .55 }, kind); }
    }
    const reste = 1 - .8 * easeOut(this.voile), y0 = b.h - Math.round((H - 1) * k); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = c.get(x, y); if (q && reste > bayer(x, y) * .98) b.set(x0 + x, y0 + y, q); }
  }
}
