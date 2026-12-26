/**
 * CEUX DE LA GRILLE. Mille ans à tendre le bras vers une lampe. Ils ne nous veulent rien : ils ne savent même pas que nous sommes là.
 * Ils sentent la chaleur. Leur bras dit ce qu'ils veulent, leur cloche dit ce qui brûle. Un script les tient : rien ici ne chasse.
 */
import type { DrawSprite, SfxId, Vec2 } from '../core/types';
import type { Script, Watcher, World } from './api';
import { BRAS } from './lampes.dessins';
import { LAMPES_GEO as G, RANGS } from './lampes.room';

const N = -Math.PI / 2, S = Math.PI / 2, PAS = 1 / 60, N0 = G.nord;
/**
 * Le salut : la fin du clip `salue`, de `bas` (tête en bas) à `fin` (debout), parcourue dans les deux sens : interrompu, il repart d'où il est. Qui dort a déjà la tête basse, à `dort` : il part de là.
 * `plonge`, `releve` : durées d'un bout à l'autre ; `tient` : combien il reste incliné ; `assoupi` : ce qu'il lui faut pour se rendormir. s
 */
const SALUT = { bas: 3.4, dort: 3.85, fin: 4.5, plonge: 2.6, releve: 1.6, tient: 4.1, assoupi: 2.2 };
/**
 * Celui qui tord : [instant du geste, écart des mains en px], dans le clip `tord`. Il essaie, ça bouge, ça revient ; puis ça cède d'un coup.
 */
const EFFORT: readonly (readonly [number, number])[] = [[0, 8], [.8, 8], [1.3, 11.2], [1.8, 11.2], [2.1, 9.4], [2.7, 9.4], [2.82, 21.6]];
const DROITS = 8, OUVERTS = 21.6;
/** Dans la haie, il se tourne avant de saluer : le temps qu'il lui faut en dormant, s, et ce qui sépare l'un du suivant. */
const DEMI = 2.1, SUITE = .3;
/** Rangs (indices de RANGS) : le premier a 6 hommes, le deuxième 7, le troisième 6. */
const PREMIER = 6, DERNIER = 13, PASSEUR = 6, FORT = 2;
/** Ce sur quoi on bute, px : celui qui marche, et le rang du milieu. Contre un mur, 0 : on glisse. Voir RANGS. */
const CORPS = 7;
/** Où vont ceux qui barraient l'allée : contre la grille ou au pied du grand mur, tournés vers nous ; plus près que nous ne pouvons l'être, on passe toujours devant. */
const HAIE: readonly (readonly [number, Vec2])[] = [[13, { x: 444, y: N0 + 16 }], [14, { x: 500, y: N0 + 16 }], [7, { x: 556, y: N0 + 16 }], [15, { x: 612, y: N0 + 16 }], [8, { x: 690, y: N0 + 8 }]], RANGE: Vec2 = { x: 896, y: N0 + 8 };
/** Le bras du premier rang : où il passe, de côté et en hauteur ; ce qu'il gagne en s'étirant ; ce qu'il lui faut pour disparaître, px ; la durée d'un effort, s. */
const PRISE = { dx: 19, y: N0 - 8, z: 41, gagne: 9, cache: 54, tour: 6 };
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

interface Homme { v: Watcher; i: number; /** chacun son temps pour sentir la chaleur */ lent: number; chaud: number; /** 0 debout .. 1 tête en bas */ salut: number; /** depuis quand il dort, s */ dort: number; pris: boolean; haie: boolean; /** depuis quand il peut se tourner vers l'allée, s */ face: number; bras: DrawSprite | null; /** 0 baissé .. 1 tendu */ tendu: number }
export class Gardiens {
  readonly tous: Homme[]; private signe = 0; private t = 0; barre = false; private heure = -1; /** notre flamme, la dernière fois qu'elle brûlait à découvert, était derrière la grille */ private derriere = false;
  constructor(private w: World, points: readonly Vec2[] = RANGS, private cap = N, /** ils tendent le bras vers la loge */ private bras = true) {
    this.tous = points.map((q, i) => {
      const v: Watcher = { id: 'g' + i, pos: { ...q }, facing: 1, state: 'dort', path: [{ ...q }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'dort_debout', animTime: (i * 1.37) % 5, standing: true, cap, ...(bras ? { corps: i >= PREMIER && i < DERNIER ? CORPS : 0 } : {}) };
      const manie = this.bras && i < PREMIER ? { frame: BRAS[i % 2 ? 2 : 0]!, x: q.x + PRISE.dx, y: PRISE.y, z: PRISE.z } : null; if (manie) w.extraSprites.push(manie);
      w.watchers.push(v); return { v, i, lent: .25 + (i * .53) % .9, chaud: 0, salut: 0, dort: 9, pris: false, haie: false, face: 0, bras: manie, tendu: 1 };
    });
  }
  vider() { for (const h of this.tous) { const i = this.w.watchers.indexOf(h.v); if (i >= 0) this.w.watchers.splice(i, 1); this.w.extraSprites = this.w.extraSprites.filter(s => s !== h.bras); } this.tous.length = 0; }
  private son(id: SfxId, at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }

  /** `flamme` : la nôtre, si elle brûle à découvert. `repos` 0..1 : ce que devient celui qu'ils attendent. */
  update(dt: number, flamme: Vec2 | null, repos: number) {
    this.t += dt; this.signe = Math.max(0, this.signe - dt); if (this.heure >= 0) this.heure += dt; const p = this.w.player.pos; if (flamme) this.derriere = flamme.y < N0;
    for (const h of this.tous) {
      if (h.pris) continue; const v = h.v, pres = flamme && loin(flamme, v.pos) < (this.signe > 0 ? 260 : 120);
      h.chaud += Math.max(-dt / (h.lent + .5), Math.min(dt / h.lent, (pres ? 1 : 0) - h.chaud));
      // toutes les cloches s'inclinent, pas ensemble : chacun quand il a compris
      let bas = 0; if (this.heure >= 0) { const u = this.heure - (h.i * .37) % 1.1; bas = u < 0 ? 0 : u < SALUT.tient ? 1 : 0; if (h.haie) bas = h.face > DEMI && loin(p, v.pos) < 74 ? 1 : 0; }
      const tend = this.bras && h.i < PREMIER && !this.fini && (repos < (h.i * 5 % PREMIER + 1.5) / (PREMIER + 2)) && (h.chaud < .5 || this.derriere);
      // incliné, il ne pivote pas : il se relève, puis se tourne, chacun à son tour
      if (h.haie && !h.salut) h.face += dt;
      if (!h.salut) v.cap = h.haie ? (h.face > 0 ? S : v.cap!) : h.chaud > .5 && flamme ? Math.atan2(flamme.y - v.pos.y, flamme.x - v.pos.x) : h.chaud > .5 ? v.cap! : this.cap;
      if (h.bras) this.tendre(h, tend, dt);
      if (bas && !h.salut && h.dort > SALUT.assoupi) h.salut = (SALUT.fin - SALUT.dort) / (SALUT.fin - SALUT.bas);
      h.salut += Math.max(-dt / SALUT.releve, Math.min(dt / SALUT.plonge, bas - h.salut)); h.dort = v.anim === 'dort_debout' ? h.dort + dt : 0;
      if (h.salut > 0) { this.pose(v, 'salue', 'script'); v.animTime = SALUT.fin - (SALUT.fin - SALUT.bas) * h.salut; }
      else if (tend) this.pose(v, 'tend', 'script', h.i * 1.1); else this.pose(v, 'dort_debout', 'dort', (h.i * 1.37) % 5);
    }
  }
  /** Il s'étire, il cherche, sa main se referme sur rien. Puis il recommence. */
  private tendre(h: Homme, veut: boolean, dt: number) {
    const b = h.bras!, u = ((this.t + h.i * 2.3) % PRISE.tour) / PRISE.tour, va = u < .55 ? u / .55 : 1 - (u - .55) / .45, e = va * va * (3 - 2 * va); h.tendu = Math.max(0, Math.min(1, h.tendu + (veut ? dt / 1.6 : -dt / 1.1)));
    const k = h.tendu * h.tendu * (3 - 2 * h.tendu); b.alpha = k > .02 ? 1 : 0; b.z = PRISE.z + PRISE.gagne * e - PRISE.cache * (1 - k); b.x = h.v.pos.x + PRISE.dx + Math.round(Math.sin(this.t * .8 + h.i * 1.9) * 2 * e); if (h.i % 2 === 0) b.frame = BRAS[u > .5 && u < .72 ? 1 : 0]!;
  }
  private pose(v: Watcher, anim: string, state: 'dort' | 'script', phase = 0) { v.state = state; if (v.anim !== anim) { v.anim = anim; v.animTime = phase; } }
  /** On nous a vus saluer, à leur façon de voir : toutes les cloches se tournent. */
  signal() { this.signe = 3.2; }
  get fini() { return this.heure >= 0; }

  /** Il s'éveille à peine, fait les pas qu'il faut, et reprend sa place dans le sommeil. */
  *aller(i: number, to: Vec2, cap: number, vite = 34): Script {
    const h = this.tous[i]; if (!h) return; const v = h.v; h.pris = true; v.state = 'script'; v.anim = 'walk'; let pas = .3;
    while (loin(v.pos, to) > 1) { const d = loin(v.pos, to), k = Math.min(1, vite * PAS / d); v.cap = Math.atan2(to.y - v.pos.y, to.x - v.pos.x); v.pos.x += (to.x - v.pos.x) * k; v.pos.y += (to.y - v.pos.y) * k; if ((pas += PAS) > .56) { pas = 0; this.son('watcher_step', v.pos, .5); } yield 0; }
    v.path = [{ ...to }]; v.cap = cap; v.anim = 'idle'; yield .5; h.pris = false;
  }
  /** Un feu est entré : l'un d'eux vient au trou, et le bouche. `bouche` : il y est, et personne n'est dans le passage. */
  barrer(bouche: () => void) { if (!this.barre) { this.barre = true; this.w.run(this.boucher(bouche)); } }
  private *boucher(bouche: () => void): Script {
    const v = this.tous[PASSEUR]!.v, p = this.w.player, x = G.grille.manque; delete v.corps; yield* this.aller(PASSEUR, { x, y: N0 + 8 }, N); yield () => Math.abs(p.pos.y - N0) > 9 || Math.abs(p.pos.x - x) > 14; v.corps = 0; bouche();
  }
  /** Quarante cloches. Personne ne l'a demandé. */
  incliner() { this.heure = 0; }

  /** Les autres lui font de la place, puis il s'approche. `ecarte` : écart des barreaux, 0 droits .. 1 ouverts. Rend la main quand ils ont lâché. */
  *tordre(ecarte: (k: number) => void): Script {
    const v = this.tous[FORT]!.v, h = this.tous[FORT]!; HAIE.forEach(([i, to], n) => { this.w.run(this.escorte(this.tous[i]!, to, n * .55)); }); yield 4.6; yield* this.aller(FORT, { x: 860, y: N0 + 10 }, N, 20); h.pris = true; v.state = 'script'; v.anim = 'tord'; v.animTime = 0; v.cap = N;
    let t = 0, i = 0; const bruits: [number, () => void][] = [[.7, () => { this.son('chain', v.pos, .25, .7); }], [.85, () => { this.son('iron_bend', { x: 860, y: N0 }, .45, 1.15); }], [2.7, () => { this.son('iron_bend', { x: 860, y: N0 }, 1.1, .92); this.w.camera.shake(1.8, .3); this.w.input.rumble(.5, .3, 260); this.w.burst('dust', { x: 860, y: N0 + 2, z: 60 }, 12); this.w.ping({ x: 860, y: N0, z: 50 }, .9); }]];
    while (t < 4) { t += PAS; while (bruits[i] && t >= bruits[i]![0]) bruits[i++]![1](); const n = EFFORT.findIndex(e => e[0] > t), a = EFFORT[n < 0 ? EFFORT.length - 1 : n - 1]!, b = EFFORT[n < 0 ? EFFORT.length - 1 : n]!, x = a[1] + (b[1] - a[1]) * (b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0); ecarte((x - DROITS) / (OUVERTS - DROITS)); yield 0; }
    h.pris = false;
  }
  /** Lui aussi se range, et l'allée est à nous. */
  ecarter() { for (const h of this.tous) if (h.v.pos.x < 905 && !h.haie) { h.haie = true; h.face = -SUITE * (h.i * 5 % 7); } this.w.run(this.escorte(this.tous[FORT]!, RANGE, .4)); }
  private *escorte(h: Homme, to: Vec2, retard: number): Script { h.pris = true; h.v.corps = CORPS; yield retard; yield* this.aller(h.i, to, S, 40); h.v.corps = 0; h.haie = true; h.face = DEMI; }
}
