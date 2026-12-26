/**
 * ENTRE DEUX CHAPITRES : un passage se joue, puis le chapitre commence. Le premier précède la nouvelle partie.
 *   const e = new Entracte(n, { chars, input, audio, options, couvert })     n : rang du chapitre qui arrive (0 = le premier)
 *   à chaque pas    if (e.update(dt)) …ouvrir le chapitre…                    à chaque image    e.draw(buf)
 * L'image du jeu s'éteint d'abord ; le passage se prépare dans ce noir, et tout ce qu'il a calculé est rendu quand il finit.
 * Son histoire finie, il se tient sur sa dernière image, vivante, avec sa musique, aussi longtemps qu'on veut : un clic, ou la touche d'action, et le chapitre s'ouvre.
 * Avant la fin, rien ne le coupe, sauf Échap gardée une seconde (src/input/passe.ts).
 */
import type { CharId, CharSet } from '../../art/chars';
import type { AudioEngine, MusicId, SfxId } from '../../core/types';
import type { GameInput } from '../../input/input';
import { Passe } from '../../input/passe';
import { bayer, Buf, smooth } from '../gfx';
import type { Options } from '../options';
import { dessinePasse } from '../passe';
import { nomDe } from '../strings';
import { noir, oublier, type Passage } from './decor';
import { Deux } from './deux';
import { Trois } from './trois';
import { Un } from './un';

type Corps = Record<CharId, CharSet>;
/** `lieu` : l'air et les sons du chapitre qui arrive ; `musique` : la sienne, à partir de quand, et en combien de temps elle monte ; `suivre` : ce que le son fait en plus à l'instant t (null : fini). */
interface Fiche { faire(c: Corps, mot: string): Passage; lieu: string; musique?: readonly [MusicId, number, number]; /** elle s'en va avec le passage : le chapitre commence sans elle */ seule?: boolean; suivre?(a: AudioEngine, t: number | null): void }
const vent = (a: AudioEngine, gain: number) => { a.loop('passage_vent', 'wind', gain > .01 ? { gain } : null); };
export const FICHES: readonly Fiche[] = [
  { faire: (c, mot) => new Un(c.hero, c.corbeau, mot), lieu: 'puits', musique: ['puits', 9.4, 5], seule: true, suivre: (a, t) => { vent(a, t === null ? 0 : .4 * smooth(0, 1.5, t) * (1 - .8 * smooth(3.6, 6, t))); } },
  { faire: c => new Deux(c.hero), lieu: 'toits', musique: ['toits', 8.5, 5] },
  // la couleur s'en va, le son avec elle : le même étouffoir que la petite cloche
  { faire: c => new Trois(c.hero, c.veilleur), lieu: 'dortoir', musique: ['dortoir', 10.4, 5], seule: true, suivre: (a, t) => { a.helm?.(t === null ? 0 : .8 * smooth(1.6, 4.6, t)); } },
];
/** noir du jeu, le même que ses fondus */
const NOIR = 0xff0b0405, VOILE = .55, COUPE = .4, DEPART = 1.1;
/** Il peut toujours se passer, même la première fois : garder une touche une seconde ne se fait pas par mégarde. */
class Retenue extends Passe { override get offerte() { return true; } }
export interface Regie { chars: Corps; input: GameInput; audio: AudioEngine; options: Options; /** l'écran est déjà noir */ couvert?: boolean }

export class Entracte {
  private voile: number; private p: Passage | null = null; private t = 0; private lu = 0; private coupe = 0; private dure = COUPE; private attendu = false; private chante = false; private readonly passe: Retenue; private readonly f: Fiche;
  constructor(readonly n: number, private readonly d: Regie) {
    this.f = FICHES[n]!; this.voile = d.couvert ? 1 : 0; this.passe = new Retenue(d.input, `passage_${n + 1}`); const a = d.audio; a.music('silence', 1.5); a.tension(0); a.echo(0); a.place?.(this.f.lieu);
  }
  static existe(n: number) { return n in FICHES; }
  /** il cache tout le jeu */
  get plein() { return this.voile >= 1; }
  get passage() { return this.p; }
  /** l'histoire est finie : l'image se tient et attend un geste */
  get attend() { return this.attendu && !this.coupe; }

  /** Vrai quand le chapitre peut commencer. L'image reste où elle s'est arrêtée. */
  update(dt: number): boolean {
    if (this.voile < 1) { this.voile = Math.min(1, this.voile + dt / VOILE); return false; }
    const { audio: a, options: o, input: i } = this.d; if (!this.p) { this.p = this.f.faire(this.d.chars, nomDe(o.lang, this.n).toUpperCase()); return false; } // préparé derrière le noir
    const p = this.p, f = this.f; p.doux = o.reduceFlash; p.calme = o.reduceShake; if (this.passe.update(dt) && !this.coupe) this.partir(COUPE);
    // un appui ne compte que s'il est donné une fois la fin atteinte
    else if (this.attend && (i.pressed('use') || i.pressed('confirm'))) { this.passe.retenir(); this.partir(DEPART); }
    if (this.coupe && (this.coupe += dt) >= this.dure) { this.rendre(); return true; }
    const t = this.t += dt; p.step(dt); a.listener(240, 135);
    for (; this.lu < p.notes.length; this.lu++) { const [, id, q = {}] = p.notes[this.lu]!; a.sfx(id as SfxId, { gain: q.gain, rate: q.rate, x: 240 + ((q.x ?? 240) - 240) * .5, y: 135 }); }
    f.suivre?.(a, t); if (f.musique && !this.chante && t >= f.musique[1]) { this.chante = true; a.music(f.musique[0], f.musique[2]); }
    if (t >= p.dur) this.attendu = true; return false;
  }
  private partir(dure: number) { const a = this.d.audio; this.coupe = 1e-6; this.dure = dure; a.sfx('ui_ok', { dry: true, gain: .7 }); if (this.f.seule) a.music('silence', dure); }
  draw(b: Buf) {
    if (this.voile < 1 || !this.p) { b.clear(this.voile >= 1 ? NOIR : 0); if (this.voile < 1) { const k = smooth(0, 1, this.voile); for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) if (bayer(x, y) < k) b.px[i] = NOIR; } return; }
    this.p.draw(b); if (this.coupe) noir(b, this.coupe / this.dure * 1.1, NOIR); if (!this.attendu) dessinePasse(b, this.passe, this.d.input, this.d.options.pad);
  }
  private rendre() { this.f.suivre?.(this.d.audio, null); oublier(); }
}
