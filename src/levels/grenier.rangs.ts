/**
 * LA VAGUE. Une lampe passe devant des gens qui n'ont pas été veillés depuis longtemps : chacun se dresse contre sa cloison, la suit des yeux, et se recouche.
 * Dans les travées de derrière, le même passage arrive plus tard : la clarté met du temps à y aller. Vu de haut, c'est un sillage.
 */
import type { DrawSprite, Light, Vec2 } from '../core/types';
import { chargerRangs, type Rang } from '../art/rangs';
import type { Ronde, World } from './api';
import { dalle, FLAMME, REFLETS, TRAINE } from './grenier.dessins';
import { dormeur, LIGNE, PLAN as P } from './grenier.room';

/** px avant et après la lampe où l'on est debout ; s pour se lever, pour se recoucher ; retard d'une travée sur l'autre, s ; portée où l'on devine la bosse */
const V = { avant: 78, apres: 116, leve: 1.05, couche: 1.9, retard: .85, bosse: 150 };
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
/** le même hasard à chaque partie : on doit pouvoir reconnaître quelqu'un */
const brin = (n: number, s: number) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** à partir de là, son ombre va jusqu'à la banquette et porte */
const PORTE = .45;
/** La mèche qui a brûlé rougeoie encore : ce qu'il en reste, et s pour y descendre. Une rangée de braises, et l'on voit d'un bout à l'autre qui n'a pas la sienne. */
const BRAISE = { reste: .4, en: 24 };
/** Ce que l'on sait de la lampe de quelqu'un : `k` 1, il l'a ; entre les deux, elle est tout près, ou ce n'est pas la sienne ; `meche` : où est cette lampe */
export interface Eveil { k: number; meche: Vec2 | null }
interface Dormant {
  x: number; /** travée, 0 : celle qu'on joue */ rang: number; n: number; /** 0 couché .. 1 debout */ k: number; vers: 1 | -1; retard: number; attente: number; braise: number;
  /** on vient de toucher à sa lampe : jusqu'où il se dresse, s qu'il lui reste à regarder qui est là */ sursaut: number; reste: number; eveil: Eveil;
}
const SIENNE: Eveil = { k: 1, meche: null };

export class Vague {
  readonly gens: Dormant[] = [];
  private images: Rang[] | null = null; private passe: { x: number; force: number }[] = []; private sprites: DrawSprite[] = []; private lueurs: Light[] = []; private t = 0;
  /** la lampe est montée au-dessus des cloisons : elle porte sur tout le monde à la fois. s depuis, ou null */
  tous: number | null = null;
  /** le peu de jour que l'eau renvoie, là où personne ne se lève */
  private froid: Light[] = [];
  /** `eveil(n)`, pour la n-ième personne de la travée jouée. `rompt(x)` : la lampe passe devant quelqu'un qui ne se lève pas, et la file se coupe là */
  constructor(private w: World, private eveil: (n: number) => Eveil, private rompt: (x: number) => void) {
    void chargerRangs().then(r => { this.images = r; }, () => undefined);
    P.travees.forEach((_, rang) => { for (let n = 0; n < P.rang.n + (rang ? 1 : 0); n++) { const s = rang * 40 + n; this.gens.push({ x: dormeur(n), rang, n: s, k: 0, vers: 1, retard: brin(s, 1) * .42, attente: 0, braise: 0, sursaut: 0, reste: 0, eveil: SIENNE }); } });
    for (let r = 1; r < 4; r++) this.lueurs.push({ id: `sillage${r}`, pos: { x: 0, y: P.travees[r]! + 66, z: 26 }, radius: 190, color: [.98, .72, .46], intensity: 0, flicker: .1, castsShadow: false });
    for (let i = 0; i < 3; i++) this.froid.push({ id: `eau${i}`, pos: { x: 0, y: P.a + 12, z: 5 }, radius: 54, color: [.42, .92, .96], intensity: 0, flicker: .25, castsShadow: false });
    w.lights.push(...this.lueurs, ...this.froid);
  }
  /** On vient de poser ou de toucher sa lampe : il se dresse sans attendre qu'on l'éclaire, jusqu'à `k`, et regarde qui est là. */
  sursauter(n: number, k: number, s: number) { const g = this.gens[n]!; g.sursaut = k; g.reste = s; }
  /** Ceux qui sont debout se tournent vers nous, s. */
  tourner(s: number) { for (const g of this.gens) if (!g.rang && g.k > .8) { g.sursaut = g.eveil.k; g.reste = s; } }
  /** où en est la clarté dans cette travée */
  private vue(rang: number) { return this.passe[Math.min(this.passe.length - 1, Math.round(rang * V.retard * 60))] ?? { x: -999, force: 0 }; }

  update(dt: number, ronde: Ronde | null) {
    const la = ronde?.at.x ?? -999, force = ronde?.power ?? 0, dela = this.passe[0]?.x ?? la;
    this.t += dt; if (this.tous !== null) this.tous += dt; this.passe.unshift({ x: la, force }); if (this.passe.length > 60 * 5) this.passe.pop();
    const haut = this.tous !== null ? borne(this.tous / 1.4) : 0;
    this.lueurs.forEach((l, i) => {
      const v = this.vue(i + 1), suite = v.force * .8 * borne((P.mezza.x0 + 150 - v.x) / 120), grand = .85 * force * borne((this.tous ?? 0) - i * .3);
      l.pos.x = haut > 0 ? 400 : Math.min(v.x, P.mezza.x0 + 40); l.radius = haut > 0 ? 430 : 190; l.intensity = haut > 0 ? grand : suite;
    });
    for (const g of this.gens) {
      if (!g.rang) g.eveil = this.eveil(g.n); const v = this.vue(g.rang), d = v.x - g.x, seul = g.eveil.k;
      let but = v.force > .3 && d > -V.avant && d < V.apres ? seul : 0;
      if (this.tous !== null) but = this.tous * 420 > Math.hypot(P.porteur.x + 40 - g.x, g.rang * 90) && force > .3 ? seul : 0; else if (Math.abs(d) > 5) g.vers = d > 0 ? 1 : -1;
      if (this.tous !== null) g.vers = 1;
      if (g.reste > 0) { g.reste -= dt; if (g.sursaut >= but) { but = g.sursaut; g.attente = 1; g.vers = this.w.player.pos.x > g.x ? 1 : -1; } }
      // chacun sa lenteur : sans elle, ce ne serait qu'un rideau qu'on lève. Qui se recouche tarde aussi
      g.attente = but > 0 ? g.attente + dt : 0;
      if (g.k < but && g.attente > g.retard) g.k = Math.min(but, g.k + dt / V.leve); else if (g.k > but) g.k = Math.max(but, g.k - dt / V.couche);
      g.braise = seul < 1 ? 0 : g.k > .9 ? 1 : Math.max(Math.min(g.braise, BRAISE.reste), g.braise - dt / BRAISE.en);
      if (!g.rang && seul < 1 && g.x > P.bande.x0 && force > .5 && dela < g.x && la >= g.x && la - dela < 8) this.rompt(g.x);
    }
    const vides = this.gens.filter(g => !g.rang && g.eveil.k < 1 && g.x > P.bande.x0); this.froid.forEach((l, i) => { const g = vides[i]; if (g) l.pos.x = g.x; l.intensity += ((g ? .62 * (1 - g.k) : 0) - l.intensity) * Math.min(1, dt * 4); });
    this.montrer();
  }
  /**
   * Les gens debout au bord du vide, d'un seul tenant : (de, à) en x. Une personne qui ne se lève pas coupe la file en deux, et chaque morceau garde son nom
   * d'un instant à l'autre : c'est la lampe qui les sépare, pas la lenteur de l'un ou de l'autre.
   */
  files(): { id: number; x0: number; x1: number }[] {
    const out: { id: number; x0: number; x1: number }[] = []; let id = 0;
    for (const g of this.gens) {
      if (g.rang) break; if (g.eveil.k < 1) { id++; continue; } if (g.k < PORTE || g.x < P.bande.x0) continue;
      const l = out[out.length - 1]; if (l?.id === id) l.x1 = g.x + P.rang.pas / 2; else out.push({ id, x0: g.x - P.rang.pas / 2, x1: g.x + P.rang.pas / 2 });
    }
    return out;
  }

  private montrer() {
    const w = this.w; w.extraSprites = w.extraSprites.filter(s => !this.sprites.includes(s)); this.sprites = []; const im = this.images; if (!im) return;
    const tient = (n: number) => { const g = this.gens[n]; return !!g && !g.rang && g.eveil.k === 1 && g.k >= PORTE; }, met = (s: DrawSprite) => { this.sprites.push(s); };
    for (const g of this.gens) {
      const y = P.travees[g.rang]!, seul = g.eveil.k; if (!g.rang) this.mecher(g, met);
      if (seul < 1 && !g.rang && g.x > P.bande.x0) met({ frame: REFLETS[Math.floor(this.t * 6 + g.n * 3) % 16]!, x: g.x, y: y + .3 });
      const v = this.vue(g.rang), tous = this.tous !== null, d = v.x - g.x, clarte = tous ? 0 : v.force * borne((V.bosse - Math.abs(d)) / 60); if (clarte <= 0 && g.k <= 0) continue;
      const r = im[(g.n * 5 + g.rang) % 12]!, face = g.k >= 1 && !tous && (Math.abs(d) < 15 || g.reste > 0), i = g.k <= .02 ? 0 : g.k < .22 ? 1 : g.k < .34 ? 2 : g.k < .46 ? 3 : g.k < .64 ? 4 : g.k < .82 ? 5 : g.k < 1 ? 6 : face ? 8 : 7;
      // l'ombre d'une chose glisse à l'opposé de la lampe ; celle de quelqu'un résiste
      const x = Math.round(g.x - borne(d / 80, -1, 1) * 6), a = g.k > 0 ? 1 : clarte * .9;
      met({ frame: r.images[i]!, x, y: y + .4, flipX: g.vers < 0 && i < 8, alpha: a }); if (g.k <= .05) continue;
      const pas = Math.min(4, Math.floor(doux(borne(g.k * 1.6)) * 5)); if (g.rang) met({ frame: TRAINE[pas]!, x, y: y + 1 }); else met({ frame: dalle(seul < 1 ? Math.min(1, pas) : g.k >= PORTE ? 4 : Math.min(3, pas), !tient(g.n - 1) && g.x > P.bande.x0 + 20, !tient(g.n + 1)), x: g.x, y: y + 1 });
    }
    w.extraSprites.push(...this.sprites);
  }
  /** Sa mèche : haute quand il est debout, puis une braise. Trop loin de sa place, la lampe crache une étincelle, et rien ne prend. */
  private mecher(g: Dormant, met: (s: DrawSprite) => void) {
    const vif = Math.floor(this.t * 9 + g.n * 1.7), m = g.eveil.k === 1 ? { x: g.x + P.place.x, y: LIGNE } : g.eveil.meche; if (!m) return;
    if (g.eveil.k === 1 && g.k >= 1 / 3) met({ frame: FLAMME[vif % 3]!, x: m.x, y: m.y + .5, z: 9 }); else if (g.k > 0 ? g.eveil.k === 1 || vif % 5 < 3 : g.braise > 0) met({ frame: FLAMME[3]!, x: m.x, y: m.y + .5, z: 9, alpha: g.k > 0 ? 1 : g.braise });
  }
}
