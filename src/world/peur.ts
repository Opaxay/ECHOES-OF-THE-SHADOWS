/**
 * LA PEUR. Quand l'un d'eux nous cherche, le monde se retire : l'image passe au gris et seul le rouge y reste (src/render/shaders/post.ts), le son s'étouffe comme sous l'eau (src/audio/graph.ts),
 * et l'on n'entend plus que lui. Elle se déduit de l'instant, à chaque pas : ce qui met fin au danger (souvenir, extinction, départ, salle ouverte) la lève sans qu'un niveau ait à y penser.
 * Ce qui bat est dans SA poitrine, et sonne là où il est ; ce n'est jamais le coeur du héros (docs/SPOILERS.md, section 5).
 */
import type { AudioEngine } from '../core/types';
import type { Watcher } from '../levels/api';
import { clamp, damp, dist, lerp, smooth } from './geom';
import type { GameWorld } from './index';

const K = {
  /** tension du veilleur (watcher.ts) → peur : rien tant qu'il fait sa ronde, un tiers quand il tend l'oreille, presque deux quand il cherche, toute quand il court */
  courbe: [[.33, 0], [.47, .3], [.7, .62], [.92, 1]] as const,
  /** il passe près de nous sans rien savoir : à partir de `de` px, au plus `max` à `a` px */
  pres: { de: 190, a: 50, max: .34 },
  /** elle monte vite, revient lentement (par seconde) ; celle du lieu, tant qu'on ne nous cherche pas, vient sans qu'on la voie venir */ monte: 6, revient: .8, fond: 1,
  /** dans un lieu où l'on se cache, ce qu'elle atteint quand on nous cherche partout */ lieu: .9,
  /** extinction : le choc rend le son, et le noir l'image (post.snuff) */ choc: .34, noir: .56,
  /** coups par minute : au repos, et ce que la peur y ajoute ; dB qu'ils y gagnent ; le bord de l'image se rouvre en `bat` s */
  coeur: { pas: 52, plus: 72, db: 10, seuil: .05, bat: .13 },
  /** secondes entre deux souffles, de loin et contre nous ; jamais moins que ce que dure un souffle entier, qu'on coupait en deux */ souffle: { de: 2.6, a: 1.75, db: 9, seuil: .2 },
};
const CHERCHE: ReadonlySet<Watcher['state']> = new Set(['ronde', 'retour', 'ecoute', 'cherche', 'charge', 'eteint']);
const db = (v: number) => 10 ** (v / 20);
const courbe = (t: number) => { const c = K.courbe; if (t <= c[0][0]) return 0; for (let i = 1; i < c.length; i++) { const [a, x] = c[i - 1]!, [b, y] = c[i]!; if (t < b) return lerp(x, y, (t - a) / (b - a)); } return 1; };

export class Peur {
  /** ce qu'en montre l'image, 0..1 ; et le dernier battement, qui retombe */
  force = 0; bat = 0;
  /** part de cette peur qui vient de quelqu'un : c'est elle qu'on entend battre */
  private lui = 0; private coeur = 0; private souffle = 0; private dit = 0;
  constructor(private w: GameWorld, private engine: AudioEngine) {}
  clear() { this.force = this.bat = this.lui = this.coeur = this.souffle = 0; this.entend(0); }

  update(dt: number) {
    const w = this.w; this.bat *= Math.exp(-dt / K.coeur.bat);
    if (w.inSnuff) { // le temps s'est arrêté : elle tient jusqu'au choc, et le noir l'emporte
      const s = w.post.snuff; this.lui = 0; this.force = w.snuffing.freeze && !w.snuffing.veille && s < K.noir ? damp(this.force, 1, 12, dt) : 0; this.entend(s > K.choc ? 0 : this.force); return;
    }
    const lieu = w.inEcho ? null : w.level.peur, danger = lieu ? (lieu.danger ? lieu.danger(w) : 0) : null, h = w.player.pos; let lui = 0;
    if (!w.inEcho) {
      lui = Math.max(courbe(w.watcherAI.tension), w.watcherAI.pale, (danger ?? 0) * K.lieu);
      for (const v of w.watchers) if (CHERCHE.has(v.state)) lui = Math.max(lui, K.pres.max * smooth((K.pres.de - dist(v.pos, h)) / (K.pres.de - K.pres.a)));
    }
    this.lui = damp(this.lui, lui, lui > this.lui ? K.monte : w.inEcho ? 6 : K.revient, dt);
    const veut = Math.max(this.lui, danger === null ? 0 : lerp(lieu!.fond, K.lieu, clamp(danger, 0, 1)));
    this.force = damp(this.force, veut, veut > this.force ? (Math.max(this.lui, danger ?? 0) > .1 ? K.monte : K.fond) : w.inEcho ? 6 : K.revient, dt); if (Math.max(this.force, veut) < .004) this.force = 0;
    this.entend(this.force * (1 - w.echoAmount) * (1 - .75 * w.casque.k)); // sous la cloche on ne se fie plus qu'à l'oreille : il lui en reste
    if (!w.inEcho) this.battre(dt);
  }
  /** Ce qu'en montre l'image : un souvenir la chasse à mesure que son onde passe. */
  get vue() { return { peur: this.force * (1 - this.w.echoAmount), battement: this.bat * (1 - this.w.echoAmount) }; }

  private entend(k: number) { if (k === this.dit || (Math.abs(k - this.dit) < .005 && k > 0 && k < 1)) return; this.dit = k; this.engine.peur?.(k); }
  private battre(dt: number) {
    const v = this.lui, w = this.w, de = v > K.coeur.seuil ? this.qui() : null; if (!de) { this.coeur = .15; this.souffle = .9; return; }
    if ((this.coeur -= dt) <= 0) { this.coeur = 60 / (K.coeur.pas + K.coeur.plus * v); this.bat = v; w.sfx('coeur_bronze', de.pos, { gain: db(K.coeur.db * (v - 1)) }); }
    if ((this.souffle -= dt) <= 0 && v > K.souffle.seuil) { this.souffle = lerp(K.souffle.de, K.souffle.a, clamp((v - K.souffle.seuil) / (1 - K.souffle.seuil), 0, 1)); w.sfx('souffle_bronze', de.pos, { gain: db(K.souffle.db * (v - 1)) }); }
  }
  /** Celui qu'on entend : le plus proche de ceux qui cherchent, à défaut le plus proche tout court. */
  private qui(): Watcher | null {
    const h = this.w.player.pos, l = this.w.watchers, pres = (q: Watcher[]) => q.reduce<Watcher | null>((a, b) => (!a || dist(b.pos, h) < dist(a.pos, h) ? b : a), null);
    return pres(l.filter(v => CHERCHE.has(v.state))) ?? pres(l);
  }
}
