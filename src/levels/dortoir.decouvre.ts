/**
 * IL N'Y A PERSONNE DANS LE LIT, et il vient dans ton dos.
 * On a passé le seuil, la petite cloche à la hanche. Derrière nous sa main s'enfonce dans le traversin : il découvre le lit, soulève ce boudin de toile, et il n'y a personne au bout. Il le repose, cherche, se lève, vient au seuil et appelle, un coup.
 * Alors il écoute. Un pas hors de l'heure, il l'entend de bien plus loin que les dormeurs : le premier le fait venir, le suivant à portée de sa main nous ramène au début de l'allée. Qui se fige n'est jamais pris. Une heure plus tard il marche derrière nous, écoute encore, puis renonce, rentre, et reborde ce qu'il a laissé là.
 * Il n'est jamais cruel : il couvre et il emporte, il n'écrase pas. Une seule fois par partie. Instants et places : src/art/decouvre.ts ; gestes : tools/chars/veilleur_decouvre.ts. Rien d'autre que ce fichier ne sait comment cela se passe.
 */
import { CHEVET as C } from '../art/chevet';
import { DECOUVRE as D, REPOSE } from '../art/decouvre';
import { ACTEUR, drapLisse } from '../art/gestes';
import { MAIN } from '../art/lit';
import type { DrawSprite, Frame, Light, Pixels, SfxId, Vec2 } from '../core/types';
import { clamp, damp, smooth } from '../world/geom';
import { glas, note } from '../world/oiseau';
import type { Script, Watcher, World } from './api';
import { TRAVERSIN } from './dortoir.dessins';
import { Gestes } from './dortoir.gestes';
import { PLAN as P, TACHES } from './dortoir.room';
import { atteint } from './geants';
import { pendant } from './seuil.echos';
import { CORPS, droite, libre } from './voie';

type Bout = ReturnType<Gestes['sortieLit']>;
const PAS = 1 / 60, NORD = -Math.PI / 2, L = D.lit, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/**
 * ouie : d'où il entend un pas, px ; glisse : d'où il entend un pas voilé. pas : ce qu'il faut marcher à découvert pour qu'il l'entende, s : un pas, pas un frôlement ; oubli : par seconde. repit : après un bruit, le temps de se figer, la première fois et les autres, s.
 * main : à portée de sa main, px. ecoute : ce qu'il écoute au moins, au seuil, puis derrière nous, s ; las : sans heure pour le relever, il s'en va au bout de tant de s. part : il se remet en route si peu après le coup, s.
 */
const K = { ouie: 330, glisse: 96, pas: .28, oubli: .5, repit: [1, .45], main: 125, ecoute: [.8, 1.2], las: 9, part: .15 } as const;
/** Ses allures, px/s : vers le seuil, pendant l'heure, quand il a entendu deux fois. */
/** Ce qui se passe au lit s'entend comme à une centaine de px : ce que la distance en ôterait de plus (`de` : la portée d'un bruit, px), on le lui rend, jusqu'à `max` fois. */
const BRUIT = { de: 150, pres: 1.55, max: 2.6 } as const;
type Allure = typeof ACTEUR.allure; const ALLURE = { seuil: 124 as Allure, heure: 136 as Allure, hate: 150 as Allure } as const;
/** Où il s'arrête. Au seuil : sur quel axe, et entre quelles dalles ; jamais à moins de `ecart` px derrière nous (`pres`, s'il n'a pas la place de s'élancer : il lui faut `elance` px), ni à plus de `traine`, comptés de là où l'heure nous laissera (`elan` px plus loin, si nous sommes déjà au-delà de `libre`) ; `cote` : décalé, pour qu'on le voie derrière soi ; `plafond` : il ne va pas plus loin dans l'allée ; `allee` : entre ces deux dormeurs ; `virage` : le rayon de son tournant. */
const ICI = { x: 312, y: [1086, 1128], ecart: 64, pres: 40, elance: 84, libre: 940, traine: 98, cote: 50, plafond: 770, elan: 84, allee: [212, 312], virage: 26 } as const;
/** Où nous devons être pour que cela commence, et nous en aller : le seuil passé, pas encore parmi les dormeurs. */
const ZONE = { y0: 880, va: 1000, y1: 1070 } as const;
/** S'il doit chercher plus longtemps : entre ces deux instants de son geste, va-et-vient, rad/s. */
const CHERCHE = { de: L.cherche, a: L.leve - .04, w: 1.7 } as const;
/** L'image recule assez pour qu'on voie ce qu'il fait : au plus tant de px (`loin` pour le lit), et elle y renonce quand on est trop loin ; d'où elle le regarde. */
const IMAGE = { max: 82, loin: 106, marge: 30, lit: P.chevet.y + 8, suit: 3.2, calme: 34 } as const;
/** Son coup au seuil est une lampe, comme dans la chambre : notre ombre part devant nous. */
const ONDE = { color: [.62, .9, 1] as [number, number, number], r: 330, ouvre: .2, tient: .7, meurt: 1, force: .8, x: -16, y: -14, z: 46 } as const;
/** Au seuil et dans l'allée, un reste de ciel vient de la chambre, derrière lui : sans lui, on ne verrait qu'une cloche dans le noir. D'où il vient, compté de ses pieds, px. */
const CIEL = { x: -26, y: 30, z: 74, r: 104, force: .72, color: [.62, .76, 1] as [number, number, number], monte: 1.1 } as const;
/** Ce qu'on en craint, 0..1. */
const PEUR = { attend: 0, lit: .1, vient: .26, ecoute: .42, suit: .5, cherche: .8, rentre: 0, pris: 1, fini: 0 } as const;

/** La même petite image, tassée : ce que fait une main qui pèse. Son pied ne bouge pas. */
function tasser(f: Frame, h: number, l: number): Frame {
  const t = (p: Pixels): Pixels => { const q = { w: l, h, data: new Uint8ClampedArray(l * h * 4) }; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = (Math.min(p.h - 1, Math.floor((y + .5) * p.h / h)) * p.w + Math.min(p.w - 1, Math.floor((x + .5) * p.w / l))) * 4; q.data.set(p.data.subarray(i, i + 4), (y * l + x) * 4); } return q; };
  const s = f.surface; return { surface: { albedo: t(s.albedo), geo: t(s.geo), mat: t(s.mat) }, ax: Math.round(f.ax * l / s.albedo.w), ay: h - 1 };
}
const TETES: readonly Frame[] = (() => { const f = TRAVERSIN.tete, { w, h } = f.surface.albedo; return [f, tasser(f, h - 2, w), tasser(f, h - 4, w + 2), tasser(f, h - 6, w + 2)]; })();

export interface Alentour {
  heure: { depuis: number }; /** personne ne nous tient */ libre(): boolean; /** la couverture, une image */ drap(i: number): void; /** il nous couvre, et nous voilà au début de l'allée */ prendre(v: Watcher): void;
}

export class Decouverte {
  private etat: keyof typeof PEUR = 'attend'; /** ce qu'on a à craindre de lui, 0..1 */ danger = 0;
  private j: Gestes; private stop: (() => void) | null = null;
  /** ce qu'il entend de nous, s de marche ; où c'était ; combien de fois ; le répit qui court */ private bruit = 0; private oui: Vec2 | null = null; private fois = 0; private repit = 0; private guette = 0;
  /** où il écoute ; il y tient la pose peinte, ou, tourné vers la chambre, celle de tout le monde */ private la: Vec2 = { ...P.chevet }; private peint = true;
  private ciel: Light = { id: 'ciel_dos', pos: { x: 0, y: 0, z: CIEL.z }, radius: CIEL.r, color: CIEL.color, intensity: 0, flicker: 0, castsShadow: false, lointaine: true }; private biais = 0; private cadre: Vec2 = { x: 240, y: 0 };
  /** le bout du traversin sur l'oreiller (il appartient à la chambre) ; le traversin entier, quand il l'a reposé */ private tete: DrawSprite | undefined; private long: DrawSprite = { frame: TRAVERSIN.pose, x: P.chevet.x + REPOSE.x, /** un rien devant l'oreiller, pas dedans : il serait dans son ombre */ y: P.chevet.y + REPOSE.y + 3, z: REPOSE.z + 3, /** et par-dessus le drap */ devant: P.chevet.y - 6, alpha: 0 }; private drape = -1;
  constructor(private w: World, private v: Watcher, private o: Alentour) { this.j = new Gestes(w, v); this.j.son = this.pas; this.tete = w.extraSprites.find(s => s.frame === TRAVERSIN.tete); w.extraSprites.push(this.long); }

  /** La scène court, et rien d'autre ne commence. Mais à qui n'a pas encore vu ce que vaut la cape, l'allée le montre dès qu'il a reposé le traversin : lui, pendant ce temps, cherche encore dans le lit. */
  get actif() { return this.etat !== 'attend' && this.etat !== 'fini' && !this.patiente; }
  private patiente = false;
  /** Notre clochette : il l'entend comme un pas, d'où qu'on soit dans l'allée. */
  entendre(at: Vec2) { if (this.tend) this.saisir(at); }

  /** À chaque pas, après la chambre. `couvert` : l'heure résonne. */
  update(dt: number, couvert: boolean) {
    if (this.etat === 'fini') return; if (this.etat === 'attend') { if (this.pret()) this.stop = this.w.run(this.scene()); else return; }
    this.ouir(dt, couvert); this.cadrer(dt); this.eclairer(dt); this.etoffe(); const d = PEUR[this.etat]; this.danger = d > this.danger ? Math.min(d, this.danger + dt * .9) : Math.max(d, this.danger - dt * .5);
  }
  /** nous nous en allons */ private va = false;
  private pret() {
    const { w, v } = this, p = w.player, f = w.flags; if (f.vu_decouvre || f.dortoir_lit !== 2 || !p.hasHelmet || w.inEcho || !this.o.libre() || p.pos.y > ZONE.y1 || p.pos.y < ZONE.y0) { this.va = false; return false; } this.va ||= p.vel.y < -20 && p.pos.y > ZONE.va; if (!this.va) return false;
    // l'heure vient de lui faire lever la main : elle redescend d'abord, et c'est en se posant qu'elle comprend
    if (v.anim === 'chevet_salue') { const [a, b] = MAIN.souffle; if (v.animTime > a && v.animTime < b) v.animTime = b; return v.animTime >= MAIN.pose; } return v.anim === 'chevet_veille' || v.anim === 'chevet_serre';
  }

  // ───── ce qu'il entend ─────
  private ouir(dt: number, couvert: boolean) {
    const { w, v } = this, p = w.player, tend = this.tend; this.repit = Math.max(0, this.repit - dt); if (tend) this.guette += dt;
    const va = Math.hypot(p.vel.x, p.vel.y / .88), force = !tend || this.repit > 0 || !this.o.libre() || p.frozen || couvert || va < 14 ? 0 : p.veiled ? .3 : va > 78 ? 2 : 1, d = loin(p.pos, v.pos);
    if (force && d < (force < 1 ? K.glisse : K.ouie)) { this.bruit += dt * force; if (this.bruit >= K.pas) this.saisir(p.pos); } else this.bruit = Math.max(0, this.bruit - dt * K.oubli);
  }
  /** il tend l'oreille : arrêté, ou lancé après un bruit. Quand il marche pendant l'heure, ses propres pas lui cachent les nôtres. */
  private get tend() { const { etat: e, v } = this; return e === 'ecoute' || e === 'cherche' || (e === 'suit' && v.anim === 'decouvre_arrive' && v.animTime > .8); }
  private get portee() { const { w, v } = this; return loin(w.player.pos, v.pos) < K.main && atteint(w, v); }
  private saisir(at: Vec2) {
    if (this.repit > 0 || !this.o.libre()) return; this.bruit = 0; this.fois++; this.repit = K.repit[this.fois > 1 ? 1 : 0];
    if (this.fois > 1 && this.portee) { this.stop?.(); this.stop = null; this.etat = 'pris'; this.j.rendre(); if (this.w.camera.focus === this.cadre) this.w.camera.focus = null; this.o.prendre(this.v); return; } this.oui = { ...at };
  }

  // ───── ce qu'il fait ─────
  private son = (id: SfxId, at: Vec2, gain: number, rate = 1) => { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); };
  private pas = (at: Vec2) => { this.son('watcher_step', at, 1); };
  private *scene(): Script {
    const { w, v, j } = this; this.etat = 'lit'; const bruits = w.run(this.entendu()); yield* j.jouer('chevet_vide', P.chevet, CHERCHE.a);
    if (!w.flags.vu_cape) { this.patiente = true; let t = 0; yield* j.jouer('chevet_vide', P.chevet, 0, CHERCHE.a, () => { t += PAS; v.animTime = CHERCHE.a - (CHERCHE.a - CHERCHE.de) * (.5 - .5 * Math.cos(t * CHERCHE.w)); return (!!w.flags.vu_cape && this.o.libre() && Math.hypot(w.player.vel.x, w.player.vel.y) > 30) || w.player.pos.y > P.cloison.y; }); this.patiente = false; }
    yield* j.jouer('chevet_vide', P.chevet, L.fin + PAS, CHERCHE.a); bruits();
    const h = w.player.pos; this.etat = 'vient'; this.la = { x: ICI.x, y: clamp(h.y + ICI.ecart, ICI.y[0], ICI.y[1]) }; yield* this.venir(j.sortieLit(P.chevet), ALLURE.seuil); yield* this.appeler();
    w.flags.vu_decouvre = 1; this.etat = 'ecoute'; this.guette = 0; let suivi = false;
    for (;;) {
      yield* this.tenir(K.ecoute[suivi ? 1 : 0]);
      if (this.oui) { yield* this.repondre(); this.guette = 0; suivi = true; continue; } if (suivi) break;
      // l'heure nous couvre, et elle le couvre aussi : il en profite pour marcher derrière nous
      suivi = true; this.guette = 0; const la = this.derriere(); if (!la) { yield .2; continue; } this.etat = 'suit'; yield K.part; const de = yield* this.partir(); this.la = la; yield* this.venir(de, ALLURE.heure); this.etat = 'ecoute'; this.son('breath_giant', v.pos, .9);
    }
    yield* this.rentrer();
  }
  /** Ce qu'on entend d'ici, le dos tourné : une étoffe qu'on presse, qu'on presse encore ; plus un souffle ; le drap arraché ; ce qu'on soulève et qui ne pèse rien ; la petite note, seule ; puis ses pas. */
  private *entendu(): Script {
    // tout est calme, et c'est dans notre dos : d'où qu'on soit, on l'entend comme à quelques pas
    const { w, v } = this, lit = { x: P.chevet.x + 40, y: P.chevet.y - 10 }, fort = () => clamp((1 + (loin(w.player.pos, lit) / BRUIT.de) ** 1.7) / BRUIT.pres, 1, BRUIT.max), son = (id: SfxId, at: Vec2, gain: number, rate = 1) => { this.son(id, at, gain * fort(), rate); }; const l: [number, () => void][] = [
      [L.creux - .06, () => { son('touch', lit, 1.3, .7); son('sheet_on', lit, .5, 1.1); }], [L.encore - .05, () => { son('touch', lit, 1.5, .62); son('sheet_on', lit, .6, .95); }], [L.comprend, () => { son('breath_giant', v.pos, .9, 1.15); }],
      [L.tire, () => { son('sheet_off', lit, 1.5, .9); }], [L.prend, () => { son('sheet_off', lit, .9, 1.25); }], [L.prend + .45, () => { son('cape', lit, .9, .8); }], [L.haut + .1, () => { note(w, v.pos, 2 * fort()); }], [L.secoue - .06, () => { son('sheet_on', lit, .9, 1.3); }], [L.baisse, () => { son('breath_giant', v.pos, 1.3, .85); }],
      [L.pose, () => { son('sheet_on', lit, .8, .8); }], [L.cherche, () => { son('touch', lit, 1.2, .8); son('sheet_off', lit, .5, 1.1); }], [L.leve, () => { son('rise', v.pos, 1.2, .7); }]];
    for (const [t, f] of l) { yield () => v.animTime >= t; f(); }
  }
  /** Il marche jusqu'à `la`, et s'y arrête, l'oreille tendue. */
  private *venir(de: Bout, allure: Allure): Script {
    const { j } = this, la = this.la, e: Bout = { at: { x: la.x, y: la.y + D.arrive.px }, cap: NORD, phase: 0 }; yield* j.marcher(de, this.virage(de.at, e.at), e, this.pas, allure); yield* j.jouer('decouvre_arrive', la, D.arrive.fin); this.peint = true;
  }
  /** Il ne tourne pas sur place : venant de côté, il passe un peu au large, et finit droit vers le nord. */
  private virage(de: Vec2, a: Vec2): Vec2[] {
    const { w, j } = this, s = Math.sign(de.x - a.x), R = ICI.virage, c = { x: a.x + s * R, y: a.y + 14 }, l = [[0, 1], [.5, .87], [.87, .5]].map(([x, y]) => ({ x: c.x - s * R * x!, y: c.y + R * y! })); if (Math.abs(de.x - a.x) < R * 2 || l.some(q => !libre(w, q, CORPS.geant - 1))) return j.route(de, a, [this.nous]); return [...j.route(de, l[0]!, [this.nous]), ...l.slice(1)];
  }
  private get nous() { return { ...this.w.player.pos, r: 20 }; }
  /** Un coup, et la petite note après : c'est lui, il est au seuil, et il demande. */
  private *appeler(): Script { const { w, j } = this; w.run(this.sonner()); yield* j.jouer('decouvre_appelle', this.la, D.appelle.fin); }
  private *sonner(): Script {
    yield D.appelle.glas; const { w, v } = this, at = { x: v.pos.x + ONDE.x, y: v.pos.y + ONDE.y }, l: Light = { id: 'appel', pos: { ...at, z: ONDE.z }, radius: 20, color: ONDE.color, intensity: 0, flicker: 0, castsShadow: true, vive: true }; w.lights.push(l); w.ping({ ...at, z: ONDE.z }, 1); glas(w, at, 1);
    try { yield* pendant(ONDE.ouvre, k => { l.radius = 20 + (ONDE.r - 20) * k; l.intensity = ONDE.force * k; }); yield ONDE.tient; yield* pendant(ONDE.meurt, k => { l.intensity = ONDE.force * (1 - k) * (1 - k); }); } finally { w.lights = w.lights.filter(q => q !== l); }
  }
  /** Il écoute, sans bouger, au moins `s` s, jusqu'à ce que l'heure sonne ; ou qu'on fasse un pas. */
  private *tenir(s: number): Script {
    const fini = () => !!this.oui || (this.guette > s && this.o.heure.depuis < .12) || this.guette > K.las; if (!this.peint) { yield fini; return; } yield* this.j.jouer('decouvre_tient', this.la, 0, 0, fini);
  }
  /** Où il s'arrêterait derrière nous ; null s'il y est déjà, ou si nous sommes du mauvais côté. */
  private derriere(): Vec2 | null { const h = this.w.player.pos, y = Math.max(ICI.plafond, h.y + clamp((this.la.y - h.y) * .5, ICI.ecart, ICI.traine) - (h.y < ICI.libre ? ICI.elan : 0)); if (!this.peint || this.la.y - y < ICI.elance) return null; return this.place(h, y - h.y); }
  /** À `dy` px au sud de `h`, et de côté pour qu'on le voie : là où il tient, et où rien ne nous sépare. */
  private place(h: Vec2, dy: number): Vec2 | null {
    const { w } = this, s = h.x > 236 ? -1 : 1; for (const dx of [ICI.cote * s, ICI.cote * s * .5, 0, -ICI.cote * s * .5, -ICI.cote * s]) for (const k of [0, 14, 28]) { const q = { x: Math.round(clamp(h.x + dx, ICI.allee[0], ICI.allee[1])), y: Math.round(h.y + dy + k) }; if (libre(w, q, CORPS.geant) && libre(w, { x: q.x, y: q.y + D.arrive.px }, CORPS.geant) && droite(w, q, { x: q.x, y: q.y + D.arrive.px }, CORPS.geant - 1)) return q; } return null;
  }
  /** Sa tête tourne vers le bruit, et le corps suit. */
  private *partir(): Generator<number | (() => boolean), Bout, void> { const { j, la } = this; yield* j.jouer('decouvre_part', la, D.part.fin + PAS); return { at: { x: la.x, y: la.y - D.part.px }, cap: NORD, phase: .5 }; }
  /** Il a entendu. De loin, il vient là où c'était, et s'arrête à quelques pas ; de tout près, la première fois, il appelle encore : c'est qu'il n'est pas sûr. */
  private *repondre(): Script {
    const { w, v, j } = this, pres = this.portee; let but = this.oui!; this.oui = null; this.son('watcher_alert', v.pos, pres ? .35 : .6, .85); if (pres && this.peint) { this.etat = 'cherche'; yield* this.appeler(); this.etat = 'ecoute'; return; }
    this.etat = 'cherche'; let la = this.place(but, clamp(this.la.y - ICI.elance - but.y, ICI.pres, ICI.ecart));
    // derrière lui, du côté de la chambre, ou là où il ne tiendrait pas : il y va sans façon, et il écoute debout
    if (!this.peint || !la || this.la.y - la.y < ICI.elance) {
      for (;;) { const d = Math.max(1, loin(but, v.pos)), k = Math.max(0, d - ICI.ecart) / d, q = { x: v.pos.x + (but.x - v.pos.x) * k, y: v.pos.y + (but.y - v.pos.y) * k }; j.rendre(); this.peint = false; yield* this.suivre(j.marcher(null, j.route(v.pos, q, [this.nous]), null, this.pas, ALLURE.heure)); if (!this.oui) break; but = this.oui; this.oui = null; }
      j.rendre(); v.cap = Math.atan2(w.player.pos.y - v.pos.y, w.player.pos.x - v.pos.x); v.anim = 'listen'; v.animTime = 0; this.la = { ...v.pos }; this.etat = 'ecoute'; return;
    }
    let de = yield* this.partir(); for (;;) {
      if (this.oui) { but = this.oui; this.oui = null; la = this.place(but, ICI.ecart) ?? la; } const e: Bout = { at: { x: la.x, y: la.y + D.arrive.px }, cap: NORD, phase: 0 };
      yield* this.suivre(j.marcher(de, j.route(de.at, e.at, [this.nous]), e, this.pas, this.fois > 1 ? ALLURE.hate : ALLURE.heure)); if (!this.oui) break;
      // un autre pas, plus loin : il y va sans s'arrêter, du même pied
      de = { at: { ...v.pos }, cap: v.cap ?? NORD, phase: (j as unknown as { phase: number }).phase };
    }
    this.la = la; yield* j.jouer('decouvre_arrive', la, D.arrive.fin); this.peint = true; this.etat = 'ecoute'; this.son('breath_giant', v.pos, .9);
  }
  /** Il marche, tant qu'il n'entend rien de neuf. */
  private *suivre(g: Script): Script { for (let n = g.next(); !n.done && !this.oui; n = g.next()) yield n.value; }

  /** Personne. Sa cloche retombe, il souffle, il s'en retourne. Il salue le lit, s'agenouille, et reborde ce qu'il y a dedans. */
  private *rentrer(): Script {
    const { w, v, j } = this, S = ACTEUR.salut, son = this.son; this.etat = 'rentre'; let de: Bout | null = null;
    if (this.peint) { const s = w.run((function* (): Script { yield D.rentre.soupir; son('breath_giant', v.pos, 1.2, .8); })()); yield* j.jouer('decouvre_rentre', this.la, D.rentre.fin + PAS); s(); de = { at: { x: this.la.x, y: this.la.y + D.rentre.px }, cap: -NORD, phase: .5 }; } else { son('breath_giant', v.pos, 1.2, .8); v.anim = 'idle'; yield .8; }
    const e = j.entreeLit(P.chevet); yield* j.marcher(de, j.route(de?.at ?? v.pos, e.at, [this.nous]), e, this.pas); w.run((function* (): Script { yield S.sonne; glas(w, v.pos, .5); })());
    yield* j.jouer('chevet_salut', P.chevet, S.bas); v.cap = C.cap; yield* j.jouer('chevet_vient', P.chevet, ACTEUR.vient);
    const s = w.run((function* (): Script { yield C.drap.tire; son('sheet_on', P.chevet, .6); })()); yield* j.jouer('chevet_borde', P.chevet, (C.n.borde - 1) / C.fps); s();
    w.run((function* (): Script { yield .8; son('breath_giant', v.pos, .8); })()); yield* j.jouer('chevet_endort', P.chevet, (C.n.endort - 1) / C.fps); v.pos = { ...P.chevet }; v.anim = 'chevet_veille'; v.animTime = 0; j.rendre(); this.etoffe(); this.etat = 'fini'; this.danger = 0; if (w.camera.focus === this.cadre) w.camera.focus = null;
  }

  // ───── ce qu'on en voit ─────
  /** Le bout du traversin s'écrase sous sa main, le drap suit ses doigts, et le traversin reste où il l'a reposé jusqu'à ce qu'il le reborde. */
  private etoffe() {
    const { v, tete } = this, t = v.animTime, lit = v.anim === 'chevet_vide', borde = v.anim === 'chevet_borde' && t >= C.drap.tire, refait = borde || v.anim === 'chevet_endort' || v.anim === 'chevet_veille'; let i = refait ? 0 : 2;
    if (lit) i = t < L.tire ? 0 : Math.round(7 - 5 * smooth((t - L.tire) / (L.ouvert - L.tire))); else if (borde) { const n = Math.round(drapLisse(t) * (C.drap.n - 1)); i = n === C.drap.n - 1 ? 0 : 2 + n; }
    if (i !== this.drape) { this.drape = i; this.o.drap(i); } this.long.alpha = (lit && t >= L.pose) || (!lit && !refait) ? 1 : 0; if (!tete) return;
    const pese = smooth((t - .1) / .2) * .62 - .3 * smooth((t - .55) / .25) + .68 * smooth((t - .85) / .17); tete.frame = TETES[lit && t < L.tire ? clamp(Math.round(pese * 3), 0, 3) : 0]!; if (!(lit && t < L.tire) && !refait) tete.alpha = 0;
  }
  private mur = 1;
  private eclairer(dt: number) {
    // l'ombre de sa main sur le mur est celle d'une main posée : quand la sienne s'en va, elle s'efface avec, et ne revient qu'avec elle
    const pose = (this.v.anim === 'chevet_vide' && this.v.animTime < L.tire) || this.v.anim === 'chevet_endort'; this.mur = clamp(this.mur + (pose ? dt : -dt) / .5, 0, 1); const jl = this.w.lights.find(q => q.id === 'jour_lit'); if (jl) jl.intensity *= this.mur;
    const { w, v, ciel: l } = this, jour = TACHES.some(o => Math.abs(v.pos.x - o.x) < o.w / 2 + 8 && Math.abs(v.pos.y - o.y) < o.h / 2 + 8), veut = v.pos.x > 170 && this.etat !== 'lit' ? CIEL.force * (jour ? .4 : 1) : 0, pas = dt * CIEL.monte; l.intensity = veut > l.intensity ? Math.min(veut, l.intensity + pas) : Math.max(veut, l.intensity - pas); l.pos.x = v.pos.x + CIEL.x; l.pos.y = v.pos.y + CIEL.y;
    if (l.intensity > .02 !== w.lights.includes(l)) w.lights = l.intensity > .02 ? [...w.lights, l] : w.lights.filter(q => q !== l);
  }
  /** L'image se décale vers lui, sans hâte, et nous garde toujours ; trop loin, elle n'essaie pas. */
  private cadrer(dt: number) {
    const { w, v, cadre } = this, p = w.player, libre = this.o.libre() && !w.inEcho, lit = this.etat === 'lit', max = lit ? IMAGE.loin : IMAGE.max, y = lit ? IMAGE.lit : v.pos.y, faut = y + IMAGE.marge - 135 + IMAGE.calme - p.pos.y, veut = this.etat === 'rentre' || this.etat === 'pris' ? 0 : faut <= max ? Math.max(0, faut) : Math.max(0, max - (faut - max) * 1.4);
    this.biais = damp(this.biais, veut, veut > this.biais ? 2.2 : 1.3, dt); if (w.camera.focus && w.camera.focus !== cadre) return; if (!libre || this.biais < .6) { if (w.camera.focus === cadre) w.camera.focus = null; return; }
    cadre.y = p.pos.y - IMAGE.calme + this.biais + p.vel.y / IMAGE.suit; w.camera.focus = cadre;
  }
}
