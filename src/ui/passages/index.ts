/**
 * ENTRE DEUX CHAPITRES : un passage se joue, puis le chapitre commence. Le premier précède la nouvelle partie.
 *   const e = new Entracte(n, { chars, input, audio, options, couvert })     n : rang du chapitre qui arrive (0 = le premier)
 *   à chaque pas    if (e.update(dt)) …ouvrir le chapitre…                    à chaque image    e.draw(buf)
 * L'image du jeu s'éteint d'abord ; le passage se prépare dans ce noir, et tout ce qu'il a calculé est rendu quand il finit.
 * Rien ne le coupe ni ne le presse. Son histoire finie, il se tient sur sa dernière image, vivante, avec sa musique, aussi longtemps qu'on veut.
 * Seule la touche de la cloche ouvre le chapitre : elle sonne, une onde traverse l'image, et la cloche résonne encore quand le chapitre commence.
 */
import type { CharId, CharSet } from '../../art/chars';
import type { AudioEngine, MusicId, SfxId } from '../../core/types';
import type { GameInput } from '../../input/input';
import { bayer, blendOpaque, Buf, hex, smooth } from '../gfx';
import { codeFor, drawIcon, iconWidth } from '../icons';
import type { Options } from '../options';
import { nomDe } from '../strings';
import { noir, oublier, type Passage } from './decor';
import { Cinq } from './cinq';
import { Deux } from './deux';
import { Quatre } from './quatre';
import { Trois } from './trois';
import { Un } from './un';

type Corps = Record<CharId, CharSet>;
/** `lieu` : l'air et les sons du chapitre qui arrive ; `musiques` : lesquelles, à partir de quand, et en combien de temps elles montent ; `suivre` : ce que le son fait en plus à l'instant t (null : fini). */
interface Fiche { faire(c: Corps, mot: string): Passage; lieu: string; musiques?: readonly (readonly [MusicId, number, number])[]; /** la dernière s'en va avec le passage : le chapitre commence sans elle */ seule?: boolean; suivre?(a: AudioEngine, t: number | null): void }
const vent = (a: AudioEngine, gain: number) => { a.loop('passage_vent', 'wind', gain > .01 ? { gain } : null); };
export const FICHES: readonly Fiche[] = [
  { faire: (c, mot) => new Un(c.hero, c.corbeau, mot), lieu: 'puits', musiques: [['puits', 9.4, 5]], seule: true, suivre: (a, t) => { vent(a, t === null ? 0 : .4 * smooth(0, 1.5, t) * (1 - .8 * smooth(3.6, 6, t))); } },
  { faire: c => new Deux(c.hero), lieu: 'toits', musiques: [['toits', 8.5, 5]] },
  // la couleur s'en va, le son avec elle : le même étouffoir que la petite cloche
  { faire: c => new Trois(c.hero, c.veilleur), lieu: 'dortoir', musiques: [['dortoir', 10.4, 5]], seule: true, suivre: (a, t) => { a.helm?.(t === null ? 0 : .8 * smooth(1.6, 4.6, t)); } },
  // la salle s'entend d'abord à travers le papier de l'affiche, puis pleine ; elle se tait avec ses lumières, une par une. Quand il entre : cent personnes qui retiennent leur souffle
  { faire: c => new Quatre(c.hero), lieu: 'coulisses', musiques: [['theatre', 4.8, 1.2], ['silence', 9.2, 2], ['coulisses', 14.4, 6]], suivre: (a, t) => {
    const q = t ?? 99, dit = (cle: string, id: 'applause' | 'applause_below' | 'audience', g: number) => { a.loop(cle, id, t !== null && g > .01 ? { gain: g } : null); };
    dit('passage_papier', 'applause_below', .6 * smooth(1.8, 3.8, q) * (1 - smooth(5, 5.8, q))); dit('passage_salle', 'applause', .5 * smooth(5, 6, q) * Quatre.feux(q)); dit('passage_souffle', 'audience', .3 * smooth(12.2, 13.4, q) * (1 - .5 * smooth(15, 19, q)));
  } },
  { faire: c => new Cinq(c.hero), lieu: 'grenier', musiques: [['grenier', 9, 5]] },
];
/** noir du jeu, le même que ses fondus */
const NOIR = 0xff0b0405, VOILE = .55, /** s : l'onde passe, puis le noir */ DEPART = 2.3, /** s d'attente avant de montrer la touche, au coin */ MONTRE = 4, COIN = { x: 464, y: 246 }, CREME = hex('fff0c8');
export interface Regie { chars: Corps; input: GameInput; audio: AudioEngine; options: Options; /** l'écran est déjà noir */ couvert?: boolean }

export class Entracte {
  private voile: number; private p: Passage | null = null; private t = 0; private lu = 0; private depart = 0; private attente = -1; private chante = 0; private readonly f: Fiche;
  constructor(readonly n: number, private readonly d: Regie) { this.f = FICHES[n]!; this.voile = d.couvert ? 1 : 0; const a = d.audio; a.music('silence', 1.5); a.tension(0); a.echo(0); a.place?.(this.f.lieu); }
  static existe(n: number) { return n in FICHES; }
  /** il cache tout le jeu */
  get plein() { return this.voile >= 1; }
  get passage() { return this.p; }
  /** l'histoire est finie : l'image se tient, et attend la cloche */
  get attend() { return this.attente >= 0 && !this.depart; }

  /** Vrai quand le chapitre peut commencer. L'image reste où elle s'est arrêtée. */
  update(dt: number): boolean {
    if (this.voile < 1) { this.voile = Math.min(1, this.voile + dt / VOILE); return false; }
    const { audio: a, options: o } = this.d; if (!this.p) { this.p = this.f.faire(this.d.chars, nomDe(o.lang, this.n).toUpperCase()); return false; } // préparé derrière le noir
    const p = this.p, f = this.f; p.doux = o.reduceFlash; p.calme = o.reduceShake; if (this.attend && this.d.input.pressed('bell')) this.sonner(); // un appui donné avant la fin est déjà oublié
    if (this.depart && (this.depart += dt) >= DEPART) { oublier(); return true; }
    const t = this.t += dt; p.step(dt); a.listener(240, 135);
    for (; this.lu < p.notes.length; this.lu++) { const [, id, q = {}] = p.notes[this.lu]!; a.sfx(id as SfxId, { gain: q.gain, rate: q.rate, x: 240 + ((q.x ?? 240) - 240) * .5, y: 135 }); }
    if (!this.depart) f.suivre?.(a, t); const m = f.musiques?.[this.chante]; if (m && t >= m[1]) { this.chante++; a.music(m[0], m[2]); }
    if (this.attente >= 0) this.attente += dt; else if (t >= p.dur) this.attente = 0; return false;
  }
  /** Sa vraie cloche. Rien ne l'arrête : elle s'éteint d'elle-même, dans le chapitre. */
  private sonner() { const { audio: a, input: i } = this.d; this.depart = 1e-6; this.f.suivre?.(a, null); a.sfx('bell', { x: 240, y: 135 }); i.rumble(0, .35, 160); if (this.f.seule) a.music('silence', DEPART); }
  draw(b: Buf) {
    if (this.voile < 1 || !this.p) { b.clear(this.voile >= 1 ? NOIR : 0); if (this.voile < 1) { const k = smooth(0, 1, this.voile); for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) if (bayer(x, y) < k) b.px[i] = NOIR; } return; }
    this.p.draw(b); const q = this.depart; if (q) { this.onde(b, q); noir(b, smooth(.85, DEPART - .1, q), NOIR); } this.touche(b);
  }
  /** L'onde de la cloche, comme dans le jeu (src/render/shaders/post.ts) : un anneau qui plie l'image, deux autres plus pâles derrière lui. */
  private onde(b: Buf, q: number) {
    const [cx, cy] = this.p!.coeur ?? [240, 135], r = 6 + 300 * q, force = (1 - smooth(.8, 1.5, q)) * (this.p!.doux ? .5 : 1); if (force <= 0) return; const src = this.copie; src.set(b.px);
    for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) {
      const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy) + 1e-3, w = d - r; if (w > 24 || w < -38) continue; const pli = Math.exp(-w * w / 90) * 7 * force * (w < 0 ? 1 : -1), X = Math.round(x - dx / d * pli), Y = Math.round(y - dy / d * pli), c = X < 0 || Y < 0 || X >= b.w || Y >= b.h ? src[i]! : src[Y * b.w + X]!;
      const trait = (Math.exp(-w * w / 7) + .35 * Math.exp(-((w + 13) ** 2) / 12) + .15 * Math.exp(-((w + 27) ** 2) / 20)) * .62 * force; b.px[i] = blendOpaque(c, CREME, Math.round(256 * Math.floor(trait * 8 + bayer(x, y)) / 8));
    }
  }
  private readonly copie = new Uint32Array(480 * 270);
  /** La touche de la cloche, très discrète, si l'on tarde. */
  private touche(b: Buf) {
    const { input, options: o } = this.d, k = smooth(MONTRE, MONTRE + 1.2, this.attente) * (1 - smooth(0, .5, this.depart)), code = codeFor('bell', input); if (k <= 0 || !code) return;
    const kind = o.pad === 'auto' ? input.padKind : o.pad, w = iconWidth(code, input, kind), c = this.icone, bat = this.attente % 3; c.clear(); drawIcon(c, code, 3, 3, input, { down: this.depart > 0 || bat > 2.5 && bat < 2.75 }, kind);
    for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const q = c.px[j * c.w + i]!; if (q) b.blend(COIN.x - w - 3 + i, COIN.y - 17 + j, q, .72 * k); }
  }
  private readonly icone = new Buf(64, 26);
}
