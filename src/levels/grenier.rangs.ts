/**
 * LA VAGUE. Une lampe passe devant des gens qui n'ont pas été veillés depuis longtemps : chacun se dresse contre sa cloison, la suit des yeux, et se recouche.
 * Dans les travées de derrière, le même passage arrive plus tard : la clarté met du temps à y aller. Vu de haut, c'est un sillage.
 */
import type { DrawSprite, Light } from '../core/types';
import { chargerRangs, type Rang } from '../art/rangs';
import type { Ronde, World } from './api';
import { FLAMME, TRAINE } from './grenier.dessins';
import { dormeur, LIGNE, PLAN as P } from './grenier.room';

/** px avant et après la lampe où l'on est debout ; s pour se lever, pour se recoucher ; retard d'une travée sur l'autre, s ; portée où l'on devine la bosse */
const V = { avant: 78, apres: 116, leve: 1.05, couche: 1.9, retard: .85, bosse: 150 };
const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (v: number) => v * v * (3 - 2 * v);
/** le même hasard à chaque partie : on doit pouvoir reconnaître quelqu'un */
const brin = (n: number, s: number) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** à partir de là, son ombre va jusqu'à la cloison et porte */
const PORTE = .45;
interface Dormant { x: number; /** travée, 0 : celle qu'on joue */ rang: number; n: number; /** 0 couché .. 1 debout */ k: number; vers: 1 | -1; retard: number; attente: number }

export class Vague {
  readonly gens: Dormant[] = [];
  private images: Rang[] | null = null; private passe: { x: number; force: number }[] = []; private sprites: DrawSprite[] = []; private lueurs: Light[] = []; private t = 0;
  /** la lampe est montée au-dessus des cloisons : elle porte sur tout le monde à la fois. s depuis, ou null */
  tous: number | null = null;
  /** `eveil(n)`, pour la n-ième personne de la travée jouée : 1, elle a sa lampe ; entre les deux, la lampe est tout près, ou ce n'est pas la sienne : elle remue ; 0, elle ne s'éveillera pas */
  constructor(private w: World, private eveil: (n: number) => number) {
    void chargerRangs().then(r => { this.images = r; }, () => undefined);
    P.travees.forEach((_, rang) => { for (let n = 0; n < P.rang.n + (rang ? 1 : 0); n++) { const s = rang * 40 + n; this.gens.push({ x: dormeur(n), rang, n: s, k: 0, vers: 1, retard: brin(s, 1) * .42, attente: 0 }); } });
    for (let r = 1; r < 4; r++) this.lueurs.push({ id: `sillage${r}`, pos: { x: 0, y: P.travees[r]! + 66, z: 26 }, radius: 190, color: [.98, .72, .46], intensity: 0, flicker: .1, castsShadow: false });
    w.lights.push(...this.lueurs);
  }
  /** où en est la clarté dans cette travée */
  private vue(rang: number) { return this.passe[Math.min(this.passe.length - 1, Math.round(rang * V.retard * 60))] ?? { x: -999, force: 0 }; }

  update(dt: number, ronde: Ronde) {
    this.t += dt; if (this.tous !== null) this.tous += dt; this.passe.unshift({ x: ronde.at.x, force: ronde.power }); if (this.passe.length > 60 * 5) this.passe.pop();
    const haut = this.tous !== null ? borne(this.tous / 1.4) : 0;
    this.lueurs.forEach((l, i) => {
      const v = this.vue(i + 1), suite = v.force * .8 * borne((P.mezza.x0 + 150 - v.x) / 120), grand = .85 * ronde.power * borne((this.tous ?? 0) - i * .3);
      l.pos.x = haut > 0 ? 400 : Math.min(v.x, P.mezza.x0 + 40); l.radius = haut > 0 ? 430 : 190; l.intensity = haut > 0 ? grand : suite;
    });
    for (const g of this.gens) {
      const v = this.vue(g.rang), d = v.x - g.x, seul = g.rang === 0 ? this.eveil(g.n) : 1;
      let but = v.force > .3 && d > -V.avant && d < V.apres ? seul : 0;
      if (this.tous !== null) but = this.tous * 420 > Math.hypot(P.porteur.x + 40 - g.x, g.rang * 90) && ronde.power > .3 ? seul : 0; else if (Math.abs(d) > 5) g.vers = d > 0 ? 1 : -1;
      if (this.tous !== null) g.vers = 1;
      // chacun sa lenteur : sans elle, ce ne serait qu'un rideau qu'on lève. Qui se recouche tarde aussi
      g.attente = but > 0 ? g.attente + dt : 0;
      if (g.k < but && g.attente > g.retard) g.k = Math.min(but, g.k + dt / V.leve); else if (g.k > but) g.k = Math.max(but, g.k - dt / V.couche);
    }
    this.montrer();
  }
  /**
   * Les gens debout au bord du vide, d'un seul tenant : (de, à) en x. Une personne qui ne se lève pas coupe la file en deux, et chaque morceau garde son nom
   * d'un instant à l'autre : c'est `eveil` qui les sépare, pas la lenteur de l'un ou de l'autre.
   */
  files(): { id: number; x0: number; x1: number }[] {
    const out: { id: number; x0: number; x1: number }[] = []; let id = 0;
    for (const g of this.gens) {
      if (g.rang) break; if (this.eveil(g.n) < 1) { id++; continue; } if (g.k < PORTE || g.x < P.bande.x0) continue;
      const l = out[out.length - 1]; if (l?.id === id) l.x1 = g.x + P.rang.pas / 2; else out.push({ id, x0: g.x - P.rang.pas / 2, x1: g.x + P.rang.pas / 2 });
    }
    return out;
  }

  private montrer() {
    const w = this.w; w.extraSprites = w.extraSprites.filter(s => !this.sprites.includes(s)); this.sprites = []; const im = this.images; if (!im) return;
    for (const g of this.gens) {
      const v = this.vue(g.rang), tous = this.tous !== null, d = v.x - g.x, clarte = tous ? 0 : v.force * borne((V.bosse - Math.abs(d)) / 60); if (clarte <= 0 && g.k <= 0) continue;
      const r = im[(g.n * 5 + g.rang) % 12]!, y = P.travees[g.rang]!, face = g.k >= 1 && !tous && Math.abs(d) < 15, i = g.k <= .02 ? 0 : g.k < .22 ? 1 : g.k < .34 ? 2 : g.k < .46 ? 3 : g.k < .64 ? 4 : g.k < .82 ? 5 : g.k < 1 ? 6 : face ? 8 : 7;
      // l'ombre d'une chose glisse à l'opposé de la lampe ; celle de quelqu'un résiste
      const x = Math.round(g.x - borne(d / 80, -1, 1) * 6), a = g.k > 0 ? 1 : clarte * .9;
      this.sprites.push({ frame: r.images[i]!, x, y: y + .4, flipX: g.vers < 0 && i < 8, alpha: a });
      if (g.k > .05) this.sprites.push({ frame: TRAINE[Math.min(4, Math.floor(doux(borne(g.k * 1.6)) * 5))]!, x, y: y + 1 });
      if (g.rang === 0) { const f = borne(g.k * 3); if (f > 0) this.sprites.push({ frame: f < 1 ? FLAMME[3]! : FLAMME[Math.floor(this.t * 9 + g.n * 1.7) % 3]!, x: g.x + P.place.x, y: LIGNE + .5, z: 9 }); }
    }
    w.extraSprites.push(...this.sprites);
  }
}
