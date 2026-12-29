/**
 * CEUX DE LA GRILLE. Mille ans à tendre le bras vers une lampe. Ils ne nous veulent rien : ils ne savent même pas que nous sommes là.
 * Ils sentent la chaleur. Leur bras dit ce qu'ils veulent, leur cloche dit ce qui brûle. Un script les tient : rien ici ne chasse (ceux qui chassent : lampes.rondes.ts).
 */
import type { DrawSprite, Vec2 } from '../core/types';
import type { Watcher, World } from './api';
import { BRAS } from './lampes.dessins';
import { LAMPES_GEO as G, RANGS } from './lampes.room';

const N = -Math.PI / 2, N0 = G.nord;
/**
 * Le salut : la fin du clip `salue`, de `bas` (tête en bas) à `fin` (debout), parcourue dans les deux sens : interrompu, il repart d'où il est. Qui dort a déjà la tête basse, à `dort` : il part de là.
 * `plonge`, `releve` : durées d'un bout à l'autre ; `tient` : combien il reste incliné ; `assoupi` : ce qu'il lui faut pour se rendormir. s
 */
const SALUT = { bas: 3.4, dort: 3.85, fin: 4.5, plonge: 2.6, releve: 1.6, tient: 7, assoupi: 2.2 };
/** Rangs (indices de RANGS) : le premier a 6 hommes, le deuxième 7, le troisième 6. */
const PREMIER = 6, DERNIER = 13;
/** Ce sur quoi on bute, px : le rang du milieu. Contre la grille ou un râtelier, 0 : on glisse. Voir RANGS. */
const CORPS = 7;
/** Le bras du premier rang : où il passe, de côté et en hauteur ; ce qu'il gagne en s'étirant ; ce qu'il lui faut pour disparaître, px ; la durée d'un effort, s. */
const PRISE = { dx: 19, y: N0 - 8, z: 41, gagne: 9, cache: 54, tour: 6 };
const loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

interface Homme { v: Watcher; i: number; /** chacun son temps pour sentir la chaleur */ lent: number; chaud: number; /** 0 debout .. 1 tête en bas */ salut: number; /** depuis quand il dort, s */ dort: number; bras: DrawSprite | null; /** 0 baissé .. 1 tendu */ tendu: number; /** on lui a touché la main : il la retire un instant, s */ frole: number }
export class Gardiens {
  readonly tous: Homme[]; private signe = 0; private t = 0; private heure = -1; /** ils ont compris : chacun se tourne vers la petite place, l'un après l'autre */ private tourne = -1; /** notre flamme, la dernière fois qu'elle brûlait à découvert, était derrière la grille */ private derriere = false;
  constructor(private w: World, points: readonly Vec2[] = RANGS) {
    this.tous = points.map((q, i) => {
      const v: Watcher = { id: 'g' + i, pos: { ...q }, facing: 1, state: 'dort', path: [{ ...q }], speed: 30, hearing: 1, heat: 0, target: null, anim: 'dort_debout', animTime: (i * 1.37) % 5, standing: true, cap: N, corps: i >= PREMIER && i < DERNIER ? CORPS : 0 };
      const manie = i < PREMIER ? { frame: BRAS[i % 2 ? 2 : 0]!, x: q.x + PRISE.dx, y: PRISE.y, z: PRISE.z } : null; if (manie) w.extraSprites.push(manie);
      w.watchers.push(v); return { v, i, lent: .25 + (i * .53) % .9, chaud: 0, salut: 0, dort: 9, bras: manie, tendu: 1, frole: 0 };
    });
  }
  vider() { for (const h of this.tous) { const i = this.w.watchers.indexOf(h.v); if (i >= 0) this.w.watchers.splice(i, 1); this.w.extraSprites = this.w.extraSprites.filter(s => s !== h.bras); } this.tous.length = 0; }

  /** `flamme` : la nôtre, si elle brûle à découvert. `repos` 0..1 : ce que devient celui qu'ils attendent. */
  update(dt: number, flamme: Vec2 | null, repos: number) {
    this.t += dt; this.signe = Math.max(0, this.signe - dt); if (this.heure >= 0) this.heure += dt; if (this.tourne >= 0) this.tourne += dt; if (flamme) this.derriere = flamme.y < N0;
    for (const h of this.tous) {
      h.frole = Math.max(0, h.frole - dt); const v = h.v, pres = flamme && loin(flamme, v.pos) < (this.signe > 0 ? 260 : 120);
      h.chaud += Math.max(-dt / (h.lent + .5), Math.min(dt / h.lent, (pres ? 1 : 0) - h.chaud));
      // toutes les cloches s'inclinent, pas ensemble : chacun quand il a compris
      let bas = 0; if (this.heure >= 0) { const u = this.heure - (h.i * .37) % 1.1; bas = u < 0 ? 0 : u < SALUT.tient ? 1 : 0; }
      const compris = this.tourne > .4 + (h.i * .61) % 2.2, tend = h.i < PREMIER && !compris && h.frole <= 0 && (repos < (h.i * 5 % PREMIER + 1.5) / (PREMIER + 2)) && (h.chaud < .5 || this.derriere);
      if (!h.salut) v.cap = compris ? Math.PI : h.chaud > .5 && flamme ? Math.atan2(flamme.y - v.pos.y, flamme.x - v.pos.x) : h.chaud > .5 ? v.cap! : N;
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
  /** Une main d'enfant sur la sienne : elle se retire. */
  frole(x: number) { const h = this.tous.filter(q => q.i < PREMIER).reduce<Homme | null>((a, q) => (!a || Math.abs(q.v.pos.x - x) < Math.abs(a.v.pos.x - x) ? q : a), null); if (h) h.frole = 1.8; }
  /** On nous a vus saluer, à leur façon de voir : toutes les cloches se tournent. */
  signal() { this.signe = 3.2; }
  /** Celui qu'ils attendaient dort. Les bras retombent, et toutes les cloches se tournent du même côté. */
  tourner(dejaLa = false) { this.tourne = dejaLa ? 9 : 0; if (dejaLa) for (const h of this.tous) { h.tendu = 0; h.v.cap = Math.PI; } }
  /** Dix-neuf cloches. Personne ne l'a demandé. */
  incliner() { this.heure = 0; }
}
