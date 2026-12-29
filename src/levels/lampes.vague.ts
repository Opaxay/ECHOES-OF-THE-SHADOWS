/**
 * LES LAMPES RÉPONDENT. On sonne, et chacune rend un éclat et une petite note. Celle qui a encore un peu de chaleur se tait.
 * Une seule règle, à deux distances. De loin, une travée répond d'un coup, d'ouest en est : la travée de la nôtre reste noire et muette. De près, la travée répond lampe par lampe : il en manque une.
 * L'éclat et la note partent toujours ensemble, et les notes montent : le trou se trouve à l'oeil seul ou à l'oreille seule.
 */
import type { DrawSprite, Frame, Light, Pixels, Vec2 } from '../core/types';
import type { Script, World } from './api';
import { LAMPES_BANC, LAMPES_GEO as G, LAMPES_MUR, LAMPES_RATELIER } from './lampes.room';

const N = G.nord, LARGE = (G.parTravee - 1) * G.ecart;
/** attend : du coup de cloche à la première réponse, s ; loin, pres : d'une note à la suivante, s ; bas, cote : jusqu'où on est « de près », px ; trou : au mur, ce qui reste noir autour de la nôtre, px ; vie : ce que dure un éclat quand la vague est passée, s : assez pour que le trou se voie encore quand elle a fini ; tient : de loin, ce que tout le mur garde après la dernière réponse, s. */
const K = { attend: .55, loin: .42, pres: .24, bas: 62, cote: 16, trou: 50, vie: 1.5, tient: 2.2 };
/** Jusqu'où une note porte entière, px. */
const PORTE = 260;
/** La montée des notes ; la petite place du milieu a la sienne, plus haute que toutes. */
const GAMME = [1, 1.122, 1.26, 1.498, 1.682, 1.888, 2.245], SEULE = 2.52;
/** De loin : les quatre travées, et entre elles la niche vide, qui répond aussi, toute seule. */
const TEMPS: readonly { travee: number; x0: number; x1: number; note: number }[] = [0, 1, -1, 2, 3].map((travee, i) => (travee < 0 ? { travee, x0: G.rose.x - 24, x1: G.rose.x + 24, note: SEULE } : { travee, x0: G.travees[travee]! - 10, x1: G.travees[travee]! + LARGE + 10, note: GAMME[i > 2 ? i - 1 : i]! }));

/** Un éclat : un point, une croix, une étoile ; et la braise qui tient, au pied du mur. De la lumière pure, sans relief. */
const ECLATS: readonly Frame[] = [['.', '1', '.'].map(l => `.${l}.`), ['.1.', '121', '.1.'], ['...1...', '...1...', '..121..', '1123211', '..121..', '...1...', '...1...'], ['..1..', '..2..', '12321', '..2..', '..1..']].map(l => {
  const w = l[0]!.length, h = l.length, toile = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: toile(), geo: toile(), mat: toile() }, T = { 1: [255, 176, 92], 2: [255, 224, 160], 3: [255, 250, 226] } as const;
  l.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = T[r[x] as unknown as 1]; if (!c) continue; const i = (y * w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128, 160, 0, 255], i); s.mat.data.set([255, 0, 0, 255], i); } });
  return { surface: s, ax: w >> 1, ay: h >> 1 };
});

export class Vague {
  private vifs: { s: DrawSprite; t: number; fort: number; vie: number }[] = []; private court = false; private lueur: Light = { id: 'vague', pos: { x: 0, y: N + 26, z: 58 }, radius: 120, color: [1, .74, .42], intensity: 0, flicker: 0, castsShadow: false };
  /** `notre` : où est la nôtre, tant qu'elle attend ; null ensuite, et plus rien ne se tait. */
  constructor(private w: World, private notre: () => number | null) { w.lights.push(this.lueur); }
  /** une vague passe : la suivante attendra */
  get passe() { return this.court; }

  /** Devant quelle travée on se tient, assez près pour les entendre une à une. */
  static devant(at: Vec2): number { return at.y > N + K.bas || at.y < N ? -1 : G.travees.findIndex(x => at.x > x - K.cote && at.x < x + LARGE + K.cote); }
  repondre(at: Vec2) { if (this.court) return; this.court = true; const t = Vague.devant(at); this.w.run(t < 0 ? this.loin() : this.pres(t)); }

  /** La salle est longue : ce qui sonne au-delà de `PORTE` se rapproche de l'oreille sans changer de côté ni d'ordre, sinon la vague ne s'entendrait qu'à moitié. Les prises 2 et 4 ont la même hauteur : c'est `rate` qui fait la note. */
  private note(x: number, rate: number, gain: number) { const px = this.w.player.pos.x, o = { x: px + PORTE * Math.tanh((x - px) / PORTE), y: N + 10 }; this.w.audio.sfx('spoon', { ...o, gain, rate, takes: [2, 4] }); this.w.audio.sfx('lamp_tick', { ...o, gain: gain * .5, rate: .8 + rate * .2 }); }
  private eclat(x: number, y: number, z: number, fort: number, retard = 0, vie: number = K.vie) { const s: DrawSprite = { frame: ECLATS[0]!, x, y, z, alpha: 0 }; this.vifs.push({ s, t: -retard, fort, vie }); this.w.extraSprites.push(s); }
  *loin(): Script {
    this.court = true; for (const v of this.vifs) v.vie = Math.min(v.vie, v.t + .3); yield K.attend; const nx = this.notre();
    for (const [i, { travee, x0, x1, note }] of TEMPS.entries()) {
      // les premières attendent les dernières : quand la vague est passée, tout le mur tient encore, sauf un endroit
      const vie = K.tient + (TEMPS.length - i) * K.loin;
      const cx = (x0 + x1) / 2, muet = nx !== null && travee >= 0 && nx > x0 && nx < x1;
      if (!muet) {
        this.note(cx, note, travee < 0 ? .75 : 1.3); this.eclaire(cx, travee < 0 ? .5 : 1); this.w.ping({ x: cx, y: N + 14, z: 60 }, travee < 0 ? .25 : .45);
        if (travee < 0) this.eclat(G.rose.x, N + .5, G.rose.z + 12, 3, 0, vie);
        for (const l of LAMPES_BANC) if (l.travee === travee) this.eclat(l.x - 1, N + 8, G.banquette.h + 9, 3, Math.random() * .12, vie);
      }
      // celles du mur et des râteliers, dans la même colonne : la vague a la largeur de la salle
      const la = (x: number) => x > x0 - 6 && x < x1 + 6 && (nx === null || Math.abs(x - nx) > K.trou) && !muet;
      for (const l of LAMPES_MUR) if (travee >= 0 && la(l.x)) this.eclat(l.x - 1, N + .4, l.z + 1, l.z < 110 ? 2 : 1, Math.random() * .3, l.z < 110 ? vie : K.vie); // tout en haut, elles sont trop petites pour qu'on y cherche un trou
      for (const l of LAMPES_RATELIER) if (travee >= 0 && la(l.x)) this.eclat(l.x - 1, l.y + 1, G.ratelierH + 9, 2, Math.random() * .3, vie);
      yield K.loin;
    }
    this.court = false;
  }
  private *pres(t: number): Script {
    yield K.attend; const nx = this.notre(); let i = 0;
    for (const l of LAMPES_BANC) { if (l.travee !== t) continue; if (l.x !== nx) { this.note(l.x, GAMME[i]!, 1.1); this.eclat(l.x - 1, N + 8, G.banquette.h + 9, 3, 0, K.vie + (G.parTravee - i) * K.pres); this.eclaire(l.x, .55); this.w.ping({ x: l.x, y: N + 13, z: 30 }, .16); } i++; yield K.pres; }
    this.court = false;
  }
  /** Une seule : on l'a touchée, ou elle appelle. */
  une(x: number, k = 1) { const l = LAMPES_BANC.findIndex(q => q.x === x), n = l < 0 ? SEULE : GAMME[l % G.parTravee]!; this.note(x, n, k); this.eclat(x - 1, N + 8, G.banquette.h + 9, 3); this.eclaire(x, .5 * k); this.w.ping({ x, y: N + 13, z: 30 }, .16); }
  private eclaire(x: number, k: number) { this.lueur.pos.x = x; this.lueur.intensity = Math.max(this.lueur.intensity, .9 * k); }
  update(dt: number) {
    this.lueur.intensity *= Math.exp(-dt * 4.5); if (this.lueur.intensity < .01) this.lueur.intensity = 0; if (!this.vifs.length) return;
    // une étoile d'un instant, puis une braise qui tient, et qui s'en va dans la dernière seconde
    for (const v of this.vifs) { v.t += dt; const fin = Math.min(.9, v.vie - .3), k = v.t <= 0 ? 0 : v.t < .08 ? v.t / .08 : Math.min(1, (v.vie - v.t) / fin); v.s.alpha = k > 0 ? Math.min(1, k * 1.8) : 0; v.s.frame = ECLATS[v.fort > 2 && v.t > .03 && v.t < .34 ? 2 : v.fort > 2 && k > .7 ? 3 : v.fort > 1 && k > .4 ? 1 : 0]!; }
    const morts = new Set(this.vifs.filter(v => v.t >= v.vie).map(v => v.s)); if (morts.size) { this.vifs = this.vifs.filter(v => v.t < v.vie); this.w.extraSprites = this.w.extraSprites.filter(s => !morts.has(s)); }
  }
}
