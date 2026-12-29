/**
 * CEUX QUI VEILLENT ENCORE. Trois géants font le tour des allées : ils rangent, ils écoutent. Aveugles : le bruit d'abord, puis la chaleur.
 * Le premier longe le grand mur ; à chaque tour il s'arrête devant la petite niche vide, y pose le front, et reste là un moment. C'est lui qu'on suivra dehors.
 */
import type { Light, SfxId, Vec2 } from '../core/types';
import { note } from '../world/oiseau';
import type { Script, Watcher, World } from './api';
import { marcher } from './geants';
import { LAMPES_GEO as G } from './lampes.room';
import { suivre } from './voie';

const N = G.nord, O = Math.PI, NORD = -Math.PI / 2, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** ouie : ce qu'il faut de bruit pour l'attirer ; feu : d'où il sent une flamme découverte, px ; allure, px/s ; tient : combien il reste contre la niche, s ; recul : de combien il s'en retourne quand il n'a trouvé personne, px. */
const K = { ouie: 92, feu: 118, allure: 32, tient: 5.6, recul: 110 };
const NICHE: Vec2 = { x: G.rose.x, y: N + 24 }, A_COTE: Vec2 = { x: G.rose.x + 54, y: N + 26 };
const TOURS: readonly { de: Vec2; tour: Vec2[] }[] = [
  { de: { x: 560, y: 362 }, tour: [NICHE, { x: 96, y: 362 }, NICHE, { x: 610, y: 362 }] },
  { de: { x: 236, y: 427 }, tour: [{ x: 480, y: 427 }, { x: 800, y: 427 }, { x: 1110, y: 427 }, { x: 800, y: 427 }, { x: 480, y: 427 }, { x: 84, y: 427 }] },
  { de: { x: 640, y: 496 }, tour: [{ x: 920, y: 496 }, { x: 1150, y: 496 }, { x: 760, y: 496 }, { x: 420, y: 496 }, { x: 200, y: 496 }, { x: 420, y: 496 }] },
];
/** La nuit les accompagne : un reste de ciel, au-dessus et derrière eux, du côté des soupiraux. Il pose un fil froid sur le bronze et sur l'épaule, et un peu de clarté sous leurs pieds : on les suit des yeux d'un bout à l'autre de la salle. */
const CIEL = { dx: 22, dy: -18, z: 104, force: 1.9 }, ciel = (i: number): Light => ({ id: 'ciel' + i, pos: { x: 0, y: 0, z: CIEL.z }, radius: 138, color: [.4, .62, 1], intensity: CIEL.force, flicker: 0, castsShadow: false, lointaine: true });
/** pres : ce que fait déjà un géant tout proche qui ne sait rien ; penche : d'où sa main nous touche, px ; garde : tant qu'il est plus près que cela, la peur ne retombe pas, px. */
const PEUR = { pres: .35, ecoute: .45, cherche: .8, penche: 70, garde: 90 };
/** Du mur à la baie, en passant derrière ceux qui dorment. */
const DEHORS: Vec2[] = [{ x: 406, y: 366 }, { x: 406, y: 427 }, { x: 1092, y: 427 }, { x: 1118, y: 372 }, { x: G.baie.cx, y: N + 22 }];

export class Rondes {
  readonly tous: Watcher[]; private ciels: Light[]; /** à quel coin il s'est arrêté : une fois par passage */ private penche = false; private sourds = false; /** ceux qui se sont écartés, et sont arrivés */ private loins = new Set<Watcher>(); private rendus = true; private trajets = new Map<Watcher, number>(); finie = false; /** ce qu'on risque d'eux, 0..1 : voir `craindre` */ danger = 0;
  constructor(private w: World, /** reprise plus loin dans la salle : ils sont ailleurs, pas sur nous */ private loinDe: Vec2 | null = null) {
    this.tous = TOURS.map(({ de, tour }, i) => {
      const pos = loinDe && loin(de, loinDe) < 260 ? { ...tour.reduce((a, b) => (loin(b, loinDe) > loin(a, loinDe) ? b : a)) } : { ...de };
      const v: Watcher = { id: 'ronde' + i, pos, facing: 1, state: 'ronde', path: tour.map(q => ({ ...q })), speed: K.allure, hearing: K.ouie, heat: K.feu, target: null, anim: 'idle', animTime: 0, ...(i ? {} : { oiseau: true }) }; w.watchers.push(v); return v;
    });
    this.ciels = TOURS.map((_, i) => ciel(i)); w.lights.push(...this.ciels); this.eclairer();
  }
  /** Celui du mur. */
  get ami() { return this.tous[0]!; }
  private son(id: SfxId, at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }
  /** Un seul trajet à la fois : le nouveau arrête celui d'avant. */
  private mener(v: Watcher, s: Script) { const n = (this.trajets.get(v) ?? 0) + 1, la = this.trajets; la.set(v, n); this.w.run((function* (): Script { for (const q of s) { yield q; if (la.get(v) !== n) return; } })()); }
  private pose(v: Watcher, anim: string) { v.anim = anim; v.animTime = 0; }

  /** Derrière la grille, nous ne sommes plus à eux : ils finissent ce qu'ils faisaient et reprennent leur tour. */
  sourd(oui: boolean) { if (oui === this.sourds || this.finie) return; this.sourds = oui; for (const v of this.tous) { v.hearing = oui ? 1 : K.ouie; v.heat = oui ? 0 : K.feu; if (oui && v.state !== 'script' && v.state !== 'ronde') v.state = 'retour'; } }
  private eclairer() { this.tous.forEach((v, i) => { const c = this.ciels[i]!.pos; c.x = v.pos.x + CIEL.dx; c.y = v.pos.y + CIEL.dy; }); }
  update() {
    this.eclairer(); if (this.finie) return; this.craindre(); const v = this.ami;
    if (loin(v.pos, NICHE) > 30) this.penche = false; else if (!this.penche && v.state === 'ronde' && loin(v.pos, NICHE) < 8) { this.penche = true; this.w.run(this.contre(v)); }
  }
  /** La peur monte dès que l'un d'eux tend l'oreille, se retourne, vient, se penche. Elle ne redescend que lorsqu'il s'est éloigné : tant que l'un d'eux est à moins de `PEUR.garde` px, elle tient. */
  private craindre() {
    const h = this.w.player.pos; let brut = 0, garde = false;
    for (const v of this.tous) { const d = loin(v.pos, h), e = v.state; if (d < PEUR.garde) garde = true;
      brut = Math.max(brut, PEUR.pres * Math.max(0, Math.min(1, (PEUR.garde + 40 - d) / 80)), e === 'charge' || e === 'eteint' ? 1 : e === 'cherche' ? PEUR.cherche : e === 'ecoute' ? PEUR.ecoute : e === 'script' && d < PEUR.penche ? PEUR.cherche : 0); }
    this.danger = garde ? Math.max(this.danger, brut) : brut;
  }
  /** Le front contre la pierre, une main au bord de la petite place. Un bruit l'en tire. */
  private *contre(v: Watcher): Script {
    v.state = 'script'; v.cap = NORD; this.pose(v, 'idle'); yield .7; if (v.state !== 'script') return; v.state = 'dort'; v.standing = true; this.pose(v, 'penche_ecoute'); this.son('breath_giant', v.pos, .6); /* sa cloche touche la pierre */ note(this.w, v.pos, .6); let t = 0;
    while (t < K.tient && v.state === 'dort' && v.anim === 'penche_ecoute') { t += 1 / 60; yield 0; }
    // réveillé, il finit de se redresser : c'est lui qui repart, vers ce qu'il a entendu
    if (v.state === 'dort' && v.anim !== 'penche_ecoute') yield () => v.state !== 'dort';
    v.standing = false; v.cap = undefined; if (v.state === 'dort') { v.state = 'script'; this.pose(v, 'idle'); yield .5; if (v.state === 'script') v.state = 'ronde'; }
  }
  /** Celui de l'allée du milieu s'arrête et donne un coup, un seul, comme il le fait toutes les nuits. Rend la main quand ça a sonné. */
  attendre() { const v = this.tous[1]!; v.pos = { x: 336, y: 427 }; v.state = 'script'; v.cap = NORD; this.pose(v, 'idle'); }
  *sonner(): Script { const v = this.tous[1]!; yield .5; this.pose(v, 'remue'); yield .5; this.son('watcher_toll', v.pos, 1); }
  repartir() { const v = this.tous[1]!; if (v.state === 'script') { v.cap = undefined; v.state = 'ronde'; } }

  /** Il s'est penché sur nous, et n'a trouvé personne : il s'en retourne d'où il venait, écoute là-bas, puis reprend son tour. Sans cela il nous marcherait dessus, et recommencerait sans fin. */
  rentrer(v: Watcher) { const h = this.w.player.pos, x = v.pos.x + (Math.sign(v.pos.x - h.x) || 1) * K.recul; this.mener(v, this.demiTour(v, { x: Math.max(70, Math.min(1150, x)), y: v.pos.y })); }
  private *demiTour(v: Watcher, la: Vec2): Script { yield* marcher(this.w, v, la, K.allure * 1.2); if (v.state !== 'script' || this.finie || !this.rendus) return; this.pose(v, 'listen'); yield 1.4; if (v.state === 'script' && !this.finie && this.rendus) this.lacher(v); }
  /** Le mur se rallume. Ils s'éloignent chacun de son côté, sans jamais passer sur nous, et s'arrêtent, la cloche levée vers ce qu'ils ne voient pas. */
  ecarter(x: number) {
    this.rendus = false; this.loins.clear();
    for (const v of this.tous) { const cote = Math.sign(v.pos.x - x) || 1, la = v.path.filter(q => (q.x - x) * cote > 0).reduce<Vec2 | null>((a, q) => (!a || Math.abs(q.x - x) > Math.abs(a.x - x) ? q : a), null); v.state = 'script'; v.standing = false; v.cap = undefined; this.mener(v, this.aller(v, la ?? { ...v.pos })); }
  }
  private *aller(v: Watcher, la: Vec2): Script { yield* marcher(this.w, v, la, K.allure * 1.25, NORD); if (v.state !== 'script' || this.finie) return; if (this.rendus) this.lacher(v); else { this.loins.add(v); this.pose(v, 'listen'); } }
  private lacher(v: Watcher) { v.cap = undefined; v.state = 'ronde'; }
  reprendre() { this.rendus = true; if (!this.finie) for (const v of this.loins) if (v.state === 'script') this.lacher(v); this.loins.clear(); }

  /** C'est fini. Ils s'arrêtent où ils sont et se tournent vers la petite place ; lui va se tenir à côté, et attend. */
  finir(dejaLa = false) {
    this.finie = true; for (const v of this.tous) { v.state = 'script'; v.standing = false; v.hearing = 1; v.heat = 0; this.pose(v, 'idle'); v.cap = Math.atan2(N - v.pos.y, G.rose.x - v.pos.x); }
    const v = this.ami; if (dejaLa) { v.pos = { ...A_COTE }; v.cap = O; } else this.mener(v, marcher(this.w, v, A_COTE, 44, O));
  }
  /** Lui, à côté de la petite place : sa cloche se penche vers elle, et sa petite note répond. */
  repondre() { const v = this.ami; if (v.state !== 'script' || v.anim !== 'idle' || loin(v.pos, A_COTE) > 6) return; note(this.w, v.pos, .7); this.w.run((function* (me: Rondes): Script { me.pose(v, 'listen'); yield 2.4; if (v.anim === 'listen') me.pose(v, 'idle'); })(this)); }
  /** Tous sauf lui : la tête basse. */
  saluer() { for (const v of this.tous) if (v !== this.ami) { v.cap = v.pos.x > G.rose.x ? O : 0; this.pose(v, 'salue'); } }
  /** Il pose la main sur ce qu'on a laissé, longtemps. */
  *toucher(): Script { const v = this.ami; yield* marcher(this.w, v, { x: G.rose.x, y: N + 24 }, 40, NORD); this.pose(v, 'penche_ecoute'); this.son('breath_giant', v.pos, .8); yield 3.4; this.pose(v, 'idle'); yield .4; }
  /** Puis il va à la baie. Il attend qu'on l'ait suivi, et il ouvre. `plier` : écart des barreaux, 0 .. 1. */
  *ouvrir(plier: (k: number) => void, suivi: () => boolean): Script {
    const v = this.ami; let pas = 0; v.anim = 'walk'; yield* suivre(v, DEHORS, 58, c => { v.cap = c; if ((pas += 1 / 60) > .52) { pas = 0; this.son('watcher_step', v.pos, .7); } }); v.cap = NORD; this.pose(v, 'idle');
    // on tarde : il se retourne vers la salle, et sa petite note appelle, de loin en loin
    for (let t = 0, n = 0; !suivi(); t += 1 / 60) { if (t > 4 + n * 6) { n++; v.cap = O; note(this.w, v.pos, .9); } else if (t > n * 6) v.cap = NORD; yield 0; }
    v.cap = NORD; note(this.w, v.pos, .8); yield .5; yield* this.tordre(v, plier);
  }
  /** [instant du geste, écart des mains en px], dans le clip `tord`. Il essaie, ça bouge, ça revient ; puis ça cède d'un coup. */
  private *tordre(v: Watcher, plier: (k: number) => void): Script {
    const E: readonly (readonly [number, number])[] = [[0, 0], [.8, 0], [1.3, .24], [1.8, .24], [2.1, .1], [2.7, .1], [2.82, 1]], fer = { x: G.baie.cx, y: N }; v.pos = { ...fer, y: N + 10 }; this.pose(v, 'tord'); let t = 0, i = 0;
    const bruits: [number, () => void][] = [[.7, () => { this.son('chain', v.pos, .25, .7); }], [.85, () => { this.son('iron_bend', fer, .45, 1.15); }], [2.7, () => { this.son('iron_bend', fer, 1.1, .92); this.w.camera.shake(1.8, .3); this.w.input.rumble(.5, .3, 260); this.w.burst('dust', { ...fer, y: N + 2, z: 60 }, 12); }]];
    while (t < 4) { t += 1 / 60; while (bruits[i] && t >= bruits[i]![0]) bruits[i++]![1](); const n = E.findIndex(e => e[0] > t), a = E[n < 0 ? E.length - 1 : n - 1]!, b = E[n < 0 ? E.length - 1 : n]!; plier(a[1] + (b[1] - a[1]) * (b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0)); yield 0; }
    // il s'écarte, et nous laisse passer
    this.pose(v, 'idle'); yield .4; yield* marcher(this.w, v, { x: G.baie.x1 + 4, y: N + 22 }, 34, O);
  }
}
