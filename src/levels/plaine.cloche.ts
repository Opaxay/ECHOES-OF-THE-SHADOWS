/**
 * LA PETITE CLOCHE, À SON BRAS. Lanterne posée et hors de portée, la touche de la lanterne ne prend plus rien : la main trouve la cloche. Il la lève jusqu'à son visage, regarde ceux qui en portent une, hésite, et la rend à sa ceinture.
 * Une seule écriture pour `route` et `attelage`. Elle ne change rien au lieu ; dans `fenetre`, la même touche va au bout du geste (world/casque.ts).
 *   init :   cloche = new Clochette(w, () => positions de ceux qui en portent une, () => vrai quand ce n'est pas le moment, () => ce que le lieu en fait)
 *   update : cloche.update(dt), à chaque pas, même quand ce n'est pas le moment
 */
import type { CharSet } from '../art/chars';
import type { Vec2 } from '../core/types';
import type { World } from './api';

/** Le geste, s : elle monte ; il la tient devant lui ; il les regarde ; il la soulève encore, presque, puis la range. */
const MONTE = .55, REGARDE = 1.5, FIN = 2.55;
/** On ne regarde que ceux qu'on voit, px. */
const VUE = 340;
/** Il n'y a pas de dessin à part : ce sont les images du héros qui la met et qui l'ôte, dans un autre ordre. [geste, image, combien de fois] */
const CLIPS = {
  helm_prend: [['on', 0, 2], ['on', 1, 2], ['off', 4, 1]], helm_tient: [['off', 4, 1]],
  helm_range: [['on', 2, 5], ['off', 4, 3], ['off', 5, 2], ['off', 6, 1], ['off', 7, 1]],
} as const satisfies Record<string, readonly (readonly ['on' | 'off', number, number])[]>;
function apprendre(w: World) {
  const h = (w as unknown as { chars?: { hero: CharSet } | null }).chars?.hero; if (!h?.helm_on_s || h.helm_prend_s || h.helm_prend_b_s) return; // essais : sans images
  // elle part de sa main droite et y revient : ce geste-là a une image de plus au début, celle où elle pend encore
  const b = h.helm_on_b_s ? '_b' : '', de = { on: b ? 1 : 0, off: 0 };
  for (const [nom, suite] of Object.entries(CLIPS)) for (const d of ['n', 's', 'e', 'w']) h[`${nom}${b}_${d}`] = { fps: 12, loop: false, frames: suite.flatMap(([g, i, n]) => Array.from({ length: n }, () => h[`helm_${g}${b}_${d}`]!.frames[i + de[g]]!)) };
}

export class Clochette {
  /** où en est le geste, s ; négatif : la cloche pend au bout de son bras */ private t = -1;
  private vide = false; private cote: 'e' | 'w' = 'e'; private eux: Vec2 | null = null;
  constructor(private w: World, private porteurs: () => readonly Vec2[], private pasMaintenant: () => boolean = () => false, private montre?: () => void) { apprendre(w); w.player.hasHelmet = true; w.player.helmet = false; }
  get leve() { return this.t >= 0; }

  update(dt: number) {
    const { w } = this, p = w.player, vide = !p.hasLantern && !w.lantern.carried, presse = w.input.pressed('lantern') && vide && this.vide; this.vide = vide; // le même appui vient de la poser, ou de la reprendre
    if (this.t < 0) { if (presse && !p.frozen && !p.helmet && !p.anim && !w.inEcho && !this.pasMaintenant()) this.prendre(); return; }
    // rien ne le retient : un pas, un autre geste, et elle retourne à son bras
    const m = w.input.move; if (!vide || p.frozen || p.helmet || this.pasMaintenant() || !p.anim?.startsWith('helm_') || Math.hypot(m.x, m.y) > .2 || (['use', 'bell', 'raise', 'veil'] as const).some(a => w.input.pressed(a))) return this.lacher();
    const t = this.t, u = this.t += dt, passe = (s: number) => t < s && u >= s;
    if (passe(MONTE)) { p.anim = 'helm_tient'; if (this.eux) { const dx = this.eux.x - p.pos.x, dy = this.eux.y - p.pos.y; if (Math.abs(dy) > Math.abs(dx)) p.facing = dy < 0 ? 'n' : 's'; this.montre?.(); } }
    if (this.eux && passe(MONTE + .35)) w.audio.sfx('touch', { x: this.eux.x, y: this.eux.y, gain: .7, rate: .8 }); // la leur répond à peine
    if (passe(REGARDE)) { p.facing = this.cote; p.anim = 'helm_range'; }
    if (u >= FIN) this.lacher();
  }
  private prendre() {
    const p = this.w.player, x = p.pos.x, y = p.pos.y; let d = VUE; this.eux = null; for (const q of this.porteurs()) { const l = Math.hypot(q.x - x, q.y - y); if (l < d) { d = l; this.eux = { ...q }; } }
    // de profil on voit la cloche monter devant lui ; de dos elle serait cachée
    this.cote = this.eux ? (this.eux.x < x ? 'w' : 'e') : p.facing === 'w' ? 'w' : 'e'; p.facing = this.cote; p.anim = 'helm_prend'; this.t = 0; this.w.audio.sfx('touch', { x, y, gain: .8, rate: 1.35 });
  }
  private lacher() { const p = this.w.player; this.t = -1; if (p.anim?.startsWith('helm_')) p.anim = null; }
}
