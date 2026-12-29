/**
 * LE REGISTRE, EN PLEIN ÉCRAN. Un pupitre, une lampe hors champ, une plume que personne ne tient. Tout se passe sous nos yeux, en temps réel ;
 * le lieu demande les étapes une à une et tient le reste (sons du monde, musique, héros). Le dessin lui-même est dans page.ts, le livre dans reliure.ts.
 *
 * Deux vues du même pupitre : de près, deux pixels par point ; de loin, un seul. Entre les deux, on recule.
 */
import type { AudioEngine, SfxId, SfxOpts, Vec2 } from '../core/types';
import type { GameInput } from '../input/input';
import { bayer, BAYER, blendOpaque, Buf, clamp, easeOut, fbm, hash, hex, mix, noise, over, ramp, smooth, tone, type Color, type Ouvrage } from './gfx';
import { PAGE_H, PAGE_W } from './ink';
import { AUTRES, bec, couler, ENFANT, enchainer, fairePeindre, feuilleArrachee, FIL, ton, YEUX, type Coulee, type Geste } from './page';
import { barbes, dechirure, faireCouverture, faireFeuille, faireGarde, fixer, INKS, lambeau } from './reliure';

export type EtapeRegistre = 'ouvre' | 'trace' | 'quitte' | 'yeux' | 'dechire' | 'livres' | 'ferme';
export interface ScenarioRegistre { /** l'autre voie : on le presse */ peur?: boolean; onEtape?(e: EtapeRegistre, fini: boolean): void }
export interface Registre {
  /** `yield* r.joue('ouvre', 'trace')` : rend la main quand tout est fini */
  joue(...e: EtapeRegistre[]): Generator<number | (() => boolean), void, void>;
  /** rien à l'écran, ou plus rien en cours */
  readonly libre: boolean;
  /** où est la lampe, en points de page depuis le coin haut gauche de la feuille ; null : elle reste à sa place. `force` 0..1 */
  lampe(at: Vec2 | null, force?: number): void;
  /** on frappe : la table tremble, l'encre aussi. 0..1 */
  secoue(force: number): void;
  /** un changement de voie, avant que l'étape ne commence */
  peur: boolean;
  ferme(): void;
}
/** Sans interface (essais, lieu joué à blanc) : chaque étape finit aussitôt. */
export const registreMuet = (s: ScenarioRegistre = {}): Registre => ({ *joue(...e) { for (const n of e) { s.onEtape?.(n, false); yield 0; s.onEtape?.(n, true); } }, libre: true, lampe() {}, secoue() {}, peur: !!s.peur, ferme() {} });

// ───── le pupitre, en points ─────
const LARGE = 760, HAUT = 270, TOP = 25;
/** dos du registre plein, dos du neuf ; l'encrier */
const VIEUX = 120, NEUF = 519, ENCRIER = { x: 729, y: 66 };
const S = 2, VW = 480, VH = 270;
const BOIS = ramp('140c18 1f1220 2e1a28 402530 56343a 704a44'), NUIT = hex('0c0716'), CHAUD = hex('ffd890'), SEC = hex('faf4e0');
/** s : recul, amorce, arrêt, reprise, arrêt, la longue, l'envol, ce qui reste */
const DECHIRE = { recul: 1.5, un: 1.75, stop: 2.05, deux: 2.85, stop2: 3.15, trois: 3.5, part: 4.05, vide: 5.05, fin: 5.9 };
/** Ces moments-là se lisent plus vite qu'ils n'avaient été réglés : de combien on les presse. */
const VITE = { ouvre: 1.2, dechire: 1.15, livres: 1.25 };
const LIVRES = { nuit: .9, part: .35, glisse: 2, monte: .8, monte2: 1.8, reflet: 2.6, reflet2: 3.8, rejoint: 4.3, un: 6.2, fin: 7.4 };

/** Le bois, les deux livres, l'encrier. `s` pixels par point. */
function* monter(s: number, b: Buf): Ouvrage {
  for (let Y = 0; Y < b.h; Y++) {
    for (let X = 0; X < b.w; X++) {
      const x = X / s, y = Y / s, n = Math.floor(y / 47 + .3), veine = fbm(x * .012 + n * 9, y * .34 + Math.sin(x * .02 + n) * .8, 40 + n, 3), joint = (y / 47 + .3) % 1; let t = .46 + (veine - .5) * .7 - (joint < .035 ? .4 : joint < .06 ? -.1 : 0);
      if (Math.abs(((x + n * 173) % 391) - 4) < 1 && joint > .3 && joint < .36) t -= .3; b.px[Y * b.w + X] = tone(BOIS, t, X, Y, .9);
    } if (Y % 3 === 2) yield;
  }
  const livre = function* (dos: number, gauche: Ouvrage<Buf>, droite: Ouvrage<Buf>, encre: readonly [Geste[] | null, Geste[] | null]): Ouvrage {
    const x0 = (dos - PAGE_W - 9) * s, y0 = (TOP - 7) * s, c = yield* faireCouverture(s); for (let i = 0; i < 9 * s; i++) for (let Y = 0; Y < (PAGE_H + 15) * s; Y++) b.blend(x0 + c.w + i, y0 + Y + 3 * s, NUIT, .5 * (1 - i / (9 * s))); b.blit(c, x0, y0); yield;
    for (const [k, f] of [gauche, droite].entries()) { const p = yield* f; if (encre[k]) yield* fairePeindre(p, s, encre[k]!, 7 + k); b.blit(p, (dos - (k ? 0 : PAGE_W)) * s, TOP * s); yield; }
  };
  yield* livre(VIEUX, faireFeuille(5, s, true), faireFeuille(6, s, true), AUTRES); yield* livre(NEUF, faireGarde(s, false), faireFeuille(0, s, true), [null, null]);
  // l'encrier : du verre épais, un col, une flaque noire où la lampe se regarde
  const { x, y } = ENCRIER; for (let Y = -15 * s; Y <= 17 * s; Y++) for (let X = -15 * s; X <= 18 * s; X++) { const u = X / s, v = Y / s, d = Math.hypot(u, v * 1.06), o = Math.hypot(u - 3.4, v - 3.6); if (d > 13) { if (o < 14) b.blend(x * s + X, y * s + Y, NUIT, .55); continue; } const l = -(u + v) / 18; b.set(x * s + X, y * s + Y, d > 12.2 ? hex('0d0b1e') : d > 8.6 ? tone(BRONZE, .42 + l * .55, X, Y, .8) : d > 7.8 ? hex('0d0b1e') : Math.hypot(u + 2.6, v + 2.8) < 1.5 ? hex('c8bc88') : d < 6.2 && u - v > 5 ? hex('2a2050') : hex('100c22')); }
}
const BRONZE = ramp('1c2030 38404c 5c6a68 8c9484 c8bc88 fff0b0');

/** La plume, une fois pour toutes : le long du tuyau, en travers, couleur. */
const PLUMAGE = (() => { let l: { a: Float32Array; d: Float32Array; c: Uint32Array } | null = null; return () => { if (l) return l; const a: number[] = [], d: number[] = [], c: number[] = []; barbes(S, (i, e, k) => { a.push(i / 130); d.push(e); c.push(k); }); for (let i = 0; i <= 23 * S; i++) for (const e of [-.35, .35, .9]) { a.push(i / (130 * S)); d.push(e); c.push(i < 7 ? hex('1c1636') : e > .6 ? hex('978a98') : hex('e6d6b8')); } return l = { a: Float32Array.from(a), d: Float32Array.from(d), c: Uint32Array.from(c) }; }; })();
/** longueur de la plume couchée ; ce qu'on en voit quand elle est dressée */
const LONG = 172, DRESSEE = .56;

/** Le trajet de la main : des vols et des traits, bout à bout. */
interface Pas { de: number; vol: number; fin: number; c: Coulee; depuis: Vec2 }
function* trajet(gestes: readonly Geste[], graine: number, depart: Vec2): Ouvrage<Pas[]> { let t = 0, p = depart; return (yield* enchainer(gestes, graine)).map(c => { const de = t, vol = t + (c.g.avant ?? 0); t = vol + c.dt; const q = { de, vol, fin: t, c, depuis: p }; p = { x: c.x[c.n - 1]!, y: c.y[c.n - 1]! }; return q; }); }

/** Tout ce qui se fait d'avance et ne sert qu'une fois peint : les deux vues du pupitre, la garde et sa plume, le lambeau sur la page suivante, la table la nuit, son livre dans le froid, les trajets de la main. */
interface Fonds { pres: Buf; loin: Buf; plumee: Buf; vide: Buf; table: Buf; cuir: Buf; leur: Buf; fil: Coulee; trajets: Record<'trace' | 'yeux' | 'peur', Pas[]> }
/** gardés d'une reprise à l'autre : on ne refait pas le pupitre à chaque fois que le lieu recommence */
let fonds: Fonds | null = null;
export function* relier(cuir: Buf, g: Buf, d: Buf, f: (c: Color, x: number, y: number) => Color): Ouvrage<Buf> {
  const b = new Buf(cuir.w, cuir.h); b.blit(cuir, 0, 0); b.blit(g, 9, 7); b.blit(d, 9 + PAGE_W, 7); for (let y = 0; y < b.h; y++) { for (let x = 0; x < b.w; x++) { const i = y * b.w + x; if (b.px[i]! >>> 24 === 255) b.px[i] = f(b.px[i]!, x, y); } if (y % 16 === 15) yield; } return b;
}
function* faireFonds(): Ouvrage<Fonds> {
  const loin = new Buf(LARGE, HAUT), pres = new Buf(LARGE * S, HAUT * S); yield* monter(1, loin); yield* monter(S, pres); PLUMAGE(); yield;
  const ici = { x: 152, y: 60 }, trajets = { trace: yield* trajet(ENFANT.trace, 1, ENCRE), yeux: yield* trajet(ENFANT.yeux, 9, ici), peur: yield* trajet(ENFANT.peur, 9, ici) };
  const plumee = yield* faireGarde(1, false); fixer(plumee, 1, false); yield; const vide = yield* faireFeuille(2, 1, true); lambeau(vide); yield;
  const table = new Buf(); for (let y = 0; y < VH; y++) { for (let x = 0; x < VW; x++) table.px[y * VW + x] = blendOpaque(tone(BOIS, .3 + (noise(x * .012, y * .3, 3) - .5) * .4, x, y), NUIT, 236); if (y % 16 === 15) yield; }
  const cuir = yield* faireCouverture(), leur = yield* relier(cuir, plumee, vide, (c, x, y) => refroidir(c, x - PAGE_W - 9, y + TOP - 7, x + 1, y + 2));
  return { pres, loin, plumee, vide, table, cuir, leur, fil: couler(FIL, 808, .9), trajets };
}

type Son = 'court' | 'moyen' | 'long' | 'trempe' | 'goutte' | 'gratte' | 'amorce' | 'reprise' | 'dechire' | 'tombe' | 'monte' | 'page';
/** prises rangées par longueur de trait ; `rate` sous 1 = la main va plus lentement */
const SONS: Record<Son, [SfxId, SfxOpts]> = {
  court: ['plume_trait', { gain: .6, takes: [1, 2, 3, 4] }], moyen: ['plume_trait', { gain: .8, takes: [5, 6, 7, 8, 9] }], long: ['plume_trait', { takes: [10, 11, 12] }], trempe: ['plume_trempe', {}], goutte: ['plume_goutte', {}], gratte: ['plume_gratte', {}],
  amorce: ['page_dechire', { gain: .7, takes: [1] }], reprise: ['page_dechire', { gain: .85, takes: [2] }], dechire: ['page_dechire', { takes: [3] }], tombe: ['plume_tombe', {}], monte: ['livre_leve', {}], page: ['page_tourne', { gain: .8 }],
};
/** s que durent en moyenne les prises de trait : le son est tiré à la longueur du geste */
const DUREE = { court: .23, moyen: .48, long: 1.25 };

export class RegistrePlein implements Registre {
  readonly buf = new Buf(); peur: boolean;
  private readonly pres = new Buf(LARGE * S, HAUT * S); private readonly loin = new Buf(LARGE, HAUT); private readonly chantier: Ouvrage; private pret = false;
  private file: EtapeRegistre[] = []; private etape: EtapeRegistre | null = null; private t = 0; private temps = 0;
  /** part de l'image posée sur le jeu, 0..1 */
  private k = 0; private cible = 0;
  private pas: Pas[] = []; private rang = 0; private point = 0; private trace = false; private yeux = false;
  /** encre encore mouillée : où, depuis quand, sa couleur sèche, un reflet */
  private frais: { i: number; t: number; c: Color; vif: boolean }[] = []; private poudre: { x: number; y: number; vx: number; vy: number; t: number; c: Color }[] = [];
  private readonly cam = { x: 0, y: 115, z: 1 }; private readonly main = { x: 200, y: 60, z: 30, a: -.9, la: false }; private tremble = 0;
  private readonly L = { x: -30, y: 6, f: 1 }; private voulue: { x: number; y: number; f: number } = { x: -30, y: 6, f: 1 };
  private f!: Fonds; private notre!: Buf; private page: Buf | null = null; private pageNette: Buf | null = null; private tombee = -1; private tl = -1; private gel = 0; private dernier = 0;


  constructor(private readonly audio: AudioEngine, private readonly input: GameInput, private readonly scenario: ScenarioRegistre, /** la première page du livre du héros, telle qu'elle est aujourd'hui */ private readonly premiere: () => Buf) { this.peur = !!scenario.peur; this.chantier = this.batir(); }
  private *batir(): Ouvrage {
    const f = fonds ??= yield* faireFonds(); this.pres.px.set(f.pres.px); this.loin.px.set(f.loin.px); yield; const rampe = hex('3a1830');
    this.notre = yield* relier(f.cuir, yield* faireGarde(), this.premiere(), (c, x, y) => { const q = Math.floor(smooth(.3, 1.2, Math.hypot(x - 121, y - 52) / 260) * 5 + bayer(x, y)) * 30; return q ? blendOpaque(c, rampe, q) : c; }); this.f = f;
  }
  /** Travaille `ms` au plus. Vrai quand tout est prêt. */
  preparer(ms = 5): boolean { const t = performance.now(); while (!this.pret && performance.now() - t < ms) if (this.chantier.next().done) this.pret = true; return this.pret; }

  // ───── ce que le lieu commande ─────
  *joue(...e: EtapeRegistre[]): Generator<number | (() => boolean), void, void> { this.file.push(...e); yield () => this.etape === null && !this.file.length; }
  get libre() { return this.etape === null && !this.file.length; }
  /** l'image cache tout ce qu'il y a dessous */
  get plein() { return this.k >= 1; }
  get visible() { return this.k > 0; }
  lampe(at: Vec2 | null, force = 1) { this.voulue = { x: at?.x ?? -30, y: at?.y ?? 6, f: force }; }
  secoue(force: number) { this.tremble = Math.max(this.tremble, force); if (this.visible) this.poussiere(4 + force * 8, () => ({ x: this.cam.x / S + Math.random() * 240, y: this.cam.y / S + Math.random() * 30 })); }
  ferme() { this.file = []; this.etape = null; this.k = this.cible = 0; }

  private depuis = 0;
  /** Jamais deux petits traits l'un sur l'autre : on n'entend que le premier. */
  private son(id: Son, o: SfxOpts = {}) { if (id === 'court' || id === 'moyen') { if (this.temps < this.depuis) return; this.depuis = this.temps + .28; } const [n, p] = SONS[id]; this.audio.sfx(n, { dry: true, ...p, ...o }); }
  private commencer(e: EtapeRegistre) {
    if (e === 'ouvre' || e === 'trace' || e === 'yeux') { this.tl = -1; this.gel = 0; } this.etape = e; this.t = 0; this.scenario.onEtape?.(e, false); const C = this.cam;
    if (e === 'ouvre') { this.cible = 1; C.x = 44; C.y = 140; C.z = 1; this.point = 0; this.son('page'); }
    else if (e === 'trace') { this.cible = 1; this.pas = this.f.trajets.trace; this.rang = this.point = 0; this.main.la = true; }
    else if (e === 'yeux') { this.cible = 1; C.z = 1; const v = this.vise(YEUX[0][0] + 6, YEUX[0][1]); if (!this.k) { C.x = v.x; C.y = v.y + 26; } const m = this.main; m.x = 152; m.y = 60; m.z = 26; m.la = true; this.pas = this.f.trajets[this.peur ? 'peur' : 'yeux']; this.rang = this.point = 0; }
    else if (e === 'dechire') { this.cible = 1; this.page = this.arracher(this.loin, 1); this.pageNette = this.arracher(this.pres, S); this.tombee = -1; }
    else if (e === 'livres') { this.cible = 1; this.tl = 0; }
    else this.cible = 0;
  }
  private finir() { const e = this.etape!; this.etape = null; if (e === 'trace') this.trace = true; if (e === 'yeux') this.yeux = true; this.scenario.onEtape?.(e, true); }

  // ───── le temps ─────
  update(dt: number) {
    if (!this.preparer(this.file.length ? 12 : 4)) return;
    if (!this.etape && this.file.length) {
      // reprise en cours de route : ce qui était déjà dessiné se pose avant qu'on ne voie rien
      const e = this.file[0]!, avant = e !== 'ouvre' && e !== 'trace'; if (avant && !this.trace && !this.rattraper(this.f.trajets.trace)) return; if (avant) this.trace = true;
      if (e !== 'ouvre' && e !== 'trace' && e !== 'quitte' && e !== 'yeux' && !this.yeux) { if (!this.rattraper(this.f.trajets[this.peur ? 'peur' : 'yeux'])) return; this.yeux = true; } this.commencer(this.file.shift()!);
    }
    if (!this.k && !this.cible) return; const e0 = this.etape, va = e0 === 'livres' || e0 === 'dechire' ? dt * VITE[e0] : dt; this.t += va; this.temps += dt; this.k = clamp(this.k + (this.cible > this.k ? dt / .7 : this.cible < this.k ? -dt / .8 : 0));
    if (this.tl >= 0) this.tl += va; this.tremble *= Math.exp(-dt * 5); const L = this.L, v = this.voulue, q = 1 - Math.exp(-dt * 2.2); L.x += (v.x - L.x) * q; L.y += (v.y - L.y) * q; L.f += (v.f - L.f) * q;
    for (const g of this.poudre) { g.t -= dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 16 * dt; g.vx *= Math.exp(-dt * 1.6); } this.poudre = this.poudre.filter(g => g.t > 0);
    const e = this.etape; if (e === 'ouvre') this.ouvre(dt); else if (e === 'trace' || e === 'yeux') this.ecrire(dt); else if (e === 'dechire') this.dechire(dt); else if (e === 'livres') { if (this.livres()) this.finir(); } else if (e && !this.k) this.finir();
    this.secher();
  }
  private secher() { let n = 0; for (const f of this.frais) { if (this.temps - f.t < 2.3) break; this.pres.px[f.i] = f.c; n++; } if (n) this.frais.splice(0, n); }
  /** place de la vue pour qu'un point de la feuille soit au milieu */
  private vise(x: number, y: number) { return { x: clamp((NEUF + mix(PAGE_W / 2, x, .32)) * S - VW / 2, 0, LARGE * S - VW), y: clamp((TOP + y) * S - VH / 2, 0, HAUT * S - VH) }; }
  private ouvre(dt: number) {
    // le registre plein, puis le neuf : la plume part de l'un et va à l'encrier de l'autre
    dt *= VITE.ouvre; const t = this.t * VITE.ouvre, u = smooth(2, 4.1, t), but = this.vise(60, 78), m = this.main, c = this.f.fil, d = .5; this.cam.x = mix(44, but.x, u); this.cam.y = mix(140, but.y, u); m.la = true;
    if (t >= d) { if (!this.point) this.son('moyen'); for (; this.point < c.n && c.t[this.point]! <= t - d; this.point++) this.poser(c, this.point, VIEUX); }
    const i = Math.min(this.point, c.n - 1), f = d + c.dt + .25, v = smooth(f, 4, t); m.x = this.cam.x / S - NEUF + mix(VIEUX + c.x[i]! - 22, ENCRIER.x - but.x / S, v) - 105 * Math.sin(v * Math.PI); m.y = mix(c.y[i]!, ENCRE.y, v); m.z = this.point < c.n ? 0 : 22 * Math.sin(v * Math.PI) + 3 * smooth(0, .2, t - f + .25) * (1 - v); m.a = -.95 + .25 * Math.sin(v * Math.PI); if (t - dt < 4 && t >= 4) this.son('trempe'); if (t > 4.3) this.finir();
  }

  // ───── écrire ─────
  private ecrire(dt: number) {
    const { pas, main: m, cam: C } = this, t = this.t - (this.etape === 'yeux' ? .5 : 0); let P = pas[Math.min(this.rang, pas.length - 1)]!;
    while (this.rang < pas.length) {
      P = pas[this.rang]!; const c = P.c; if (t < P.vol) { const a = t - P.de; if (c.g.trempe && P.vol - P.de > .5 && a >= (P.vol - P.de) * .42 && a - dt < (P.vol - P.de) * .42 && P.de) this.son('trempe'); break; }
      if (!this.point) this.entendre(c); const u = t - P.vol; for (; this.point < c.n && c.t[this.point]! <= u; this.point++) this.poser(c, this.point); if (this.point < c.n) break; this.rang++; this.point = 0;
    }
    if (this.rang >= pas.length) { // elle se relève, et ne sait plus où aller
      const s = t - P.fin; m.z = 4 + 20 * easeOut(s / 1.6); m.x += dt * 9 * Math.exp(-s); m.y -= dt * 7 * Math.exp(-s); if (s > (this.etape === 'yeux' ? 2.4 : 1)) this.finir();
    } else if (t < P.vol) this.voler(P, t); else { const c = P.c, i = Math.min(this.point, c.n - 1); m.x = c.x[i]!; m.y = c.y[i]!; m.z = c.g.goutte ? 9 : 0; const j = Math.min(c.n - 1, i + 12), k = Math.max(0, i - 12), dx = (c.x[j]! - c.x[k]!) / 8, dy = (c.y[j]! - c.y[k]!) / 8; m.a += (-.95 + dx * .13 + dy * .1 - m.a) * Math.min(1, dt * 9); if (c.g.goutte) { m.x += 1.5; m.y -= 6; } }
    // la vue suit la main de loin, et se penche quand elle s'arrête
    const fixe = this.etape === 'yeux' ? this.vise(YEUX[0][0] + 6, YEUX[0][1]) : this.vise(m.x, this.rang > 37 ? mix(m.y, 122, .6) : m.y), q = 1 - Math.exp(-dt * 2.4); C.x += (fixe.x - C.x) * q; C.y += (fixe.y - C.y) * q;
  }
  private voler(P: Pas, t: number) {
    const m = this.main, d = P.vol - P.de, a = t - P.de, g = P.c.g, A = P.depuis, B = { x: P.c.x[0]!, y: P.c.y[0]! }, n = (k: number) => (noise(this.temps * 3.1, k, 5) - .5) * 2;
    const vers = (o: Vec2, q: Vec2, u: number, h: number) => { const e = smooth(0, 1, u); m.x = mix(o.x, q.x, e); m.y = mix(o.y, q.y, e); m.z = h * Math.sin(clamp(u) * Math.PI); };
    if (g.trempe && d > .5) { const u = a / d; if (u < .4) vers(A, ENCRE, u / .4, 18); else if (u < .55) { m.x = ENCRE.x; m.y = ENCRE.y; m.z = 0; } else vers(ENCRE, B, (u - .55) / .45, 16); m.a += (-.8 - m.a) * .1; return; }
    if (d < .9) { vers(A, B, a / d, Math.min(13, 2.5 + Math.hypot(B.x - A.x, B.y - A.y) * .13)); return; }
    // il hésite : au-dessus du papier, la main ne tient pas tout à fait en place
    const va = .85, h = 7.5 + 2 * n(1), u = clamp(a / va), e = smooth(0, 1, u), bas = smooth(d - .3, d, a); m.x = mix(A.x, B.x, e) + n(2) * 1.6 * e * (1 - bas); m.y = mix(A.y, B.y, e) + n(3) * 1.2 * e * (1 - bas); m.z = (u < 1 ? mix(0, h, smooth(0, .6, u)) : h) * (1 - bas); m.a += (-.95 + n(4) * .05 - m.a) * .06;
  }
  private entendre(c: Coulee) {
    const g = c.g; if (g.vide) { this.son('moyen', { gain: .4, rate: 1.2 }); return; } if (g.goutte) { this.son('goutte'); return; } if (g.gratte) { this.son('gratte'); return; }
    const s = c.dt < .3 ? 'court' : c.dt < .9 ? 'moyen' : 'long'; this.son(s, { rate: clamp(DUREE[s] / c.dt, .78, 1.25) });
  }
  /** Un point du trait, sur les deux vues du pupitre. */
  private poser(c: Coulee, i: number, dos = NEUF) {
    const g = c.g; if (g.vide) return; const x = c.x[i]!, y = c.y[i]!, r = c.r[i]!, q = this.rang, ox = dos * S, oy = TOP * S, { pres, loin } = this;
    if (g.gratte) {
      bec(S, x, y, r, .12, q, (X, Y) => { const k = (oy + Y) * pres.w + ox + X; pres.px[k] = over(pres.px[k]!, SEC, hash(X, Y, 3) < .75 ? .55 : .3); }); if (i % 2 === 0) bec(1, x, y, r, .12, q, (X, Y) => { const k = (TOP + Y) * loin.w + NEUF + X; loin.px[k] = over(loin.px[k]!, SEC, .5); });
      if (i % 7 === 0) this.poudre.push({ x: NEUF + x, y: TOP + y, vx: (Math.random() - .3) * 26, vy: -8 - Math.random() * 12, t: .5 + Math.random() * .5, c: Math.random() < .5 ? SEC : INKS[2]! }); return;
    }
    if (x < 1) return; bec(S, x, y, r, g.sec ?? 0, q, (X, Y, d) => {
      const k = (oy + Y) * pres.w + ox + X; if (this.pose.has(k)) return; this.pose.add(k); const sec = over(pres.px[k]!, INKS[ton(c, i, X, Y)]!, .94); this.frais.push({ i: k, t: this.temps, c: sec, vif: r > .5 && d > .2 && (X / S - x) + (Y / S - y) < -.1 && hash(X, Y, 8) < .5 }); pres.px[k] = MOUILLE;
    });
    bec(1, x, y, Math.max(r, .5), g.sec ?? 0, q, (X, Y) => { const k = (TOP + Y) * loin.w + dos + X; loin.px[k] = blendOpaque(loin.px[k]!, INKS[ton(c, i, X, Y)]!, 236); });
    if (i === c.n - 1) this.pose.clear();
  }
  private readonly pose = new Set<number>();
  /** Pose sans rien montrer, par petits bouts : une partie reprise plus loin. */
  private reste: Pas[] | null = null;
  private rattraper(pas: readonly Pas[]): boolean {
    this.reste ??= [...pas]; const t = performance.now(); while (this.reste.length) { if (performance.now() - t > 9) return false; const c = this.reste[0]!.c; this.rang = pas.length - this.reste.length; for (let i = 0; i < c.n; i++) this.poser(c, i); this.reste.shift(); }
    for (const f of this.frais) this.pres.px[f.i] = f.c; this.frais = []; this.reste = null; this.rang = 0; return true;
  }
  private poussiere(n: number, ou: () => Vec2) { for (let i = 0; i < n; i++) { const p = ou(); this.poudre.push({ ...p, vx: (Math.random() - .5) * 20, vy: Math.random() * 10, t: .6 + Math.random() * .9, c: SEC }); } }

  // ───── arracher ─────
  private arracher(d: Buf, s: number): Buf { const b = new Buf(PAGE_W * s, PAGE_H * s); for (let y = 0; y < b.h; y++) { const o = (TOP * s + y) * d.w + NEUF * s; b.px.set(d.px.subarray(o, o + b.w), y * b.w); } return feuilleArrachee(b, s); }
  /** jusqu'où la déchirure est descendue */
  private front(t = this.t) { const D = DECHIRE; return mix(0, 26, smooth(D.un, D.stop, t)) + mix(0, 46, smooth(D.deux, D.stop2, t)) + mix(0, PAGE_H - 72, clamp((t - D.trois) / (D.part - D.trois)) ** 1.6); }
  private dechire(dt: number) {
    dt *= VITE.dechire;
    const t = this.t, D = DECHIRE, C = this.cam, passe = (a: number) => t >= a && t - dt < a, u = smooth(0, D.recul, t), v = this.vise(YEUX[0][0] + 6, YEUX[0][1]); C.z = 1 + u; C.x = mix(v.x, (NEUF - 240) * S, u); C.y = mix(v.y, 0, u);
    const m = this.main; if (this.tombee < 0) { m.z = 24 + 6 * u + noise(this.temps * 2, 1) * 2; if (t > D.un - .25) { this.tombee = 0; } } else if (this.tombee < 1) { this.tombee = Math.min(1, this.tombee + dt / .62); if (this.tombee >= 1) { m.la = false; this.loin.blit(this.f.plumee, NEUF - PAGE_W, TOP); this.son('tombe'); } }
    if (passe(D.un)) { this.loin.blit(this.f.vide, NEUF, TOP); this.son('amorce'); this.input.rumble(.1, .1, 160); } if (passe(D.deux)) { this.son('reprise'); this.input.rumble(.12, .14, 220); } if (passe(D.trois)) { this.son('dechire'); this.input.rumble(.3, .25, 480); }
    const f = this.front(), f0 = this.front(t - dt); if (f > f0) for (let y = f0; y < f; y += 3) if (Math.random() < .7) this.poudre.push({ x: NEUF + dechirure(y), y: TOP + y, vx: (Math.random() - .4) * 34, vy: -6 - Math.random() * 16, t: .7 + Math.random() * .8, c: SEC });
    // la lampe s'en va avec la feuille
    if (t > D.part) { const k = smooth(D.part, D.vide + .3, t); this.L.x = mix(-30, 420, k); this.L.y = mix(6, -150, k); this.voulue = { ...this.L }; this.gel = smooth(D.part + .15, D.vide + .5, t); } if (t > D.fin) this.finir();
  }
  /** La feuille : attachée sous le front, déjà libre au-dessus ; puis elle se lève, passe tout contre nous, et s'en va par le haut. */
  private arrachee(b: Buf) {
    const t = this.t, D = DECHIRE, W = PAGE_W * S; if (t < D.un || t > D.vide) return; const p = entiers(this.page!), q = entiers(this.pageNette!), f = this.front(), X0 = 240, Y0 = TOP, v = clamp((t - D.part) / (D.vide - D.part));
    const th = (.035 * smooth(D.un, D.stop, t) + .05 * smooth(D.deux, D.stop2, t) + .16 * clamp((t - D.trois) / (D.part - D.trois)) ** 1.4 + .012 * Math.sin(t * 31) * (t > D.stop && t < D.deux ? 1 : 0)) * (1 - smooth(0, .4, v));
    const out = entiers(b), o = 3 + th * 40 + v * 70, k = Math.round(110 * (1 - .7 * v)), biais = (w: number) => w * th * (1 + .0016 * w);
    if (!v) {
      const lire = (x: number, w: number): number => { if (w < 0 || w >= PAGE_H) return -1; const u = x - (w < f ? biais(f - w) : 0); return u < 0 || u >= PAGE_W ? -1 : (w | 0) * PAGE_W + (u | 0); };
      for (let y = 0; y < VH; y++) { const w = y - Y0, pli = w < f ? clamp((f - w) / 150) * 34 : 0; for (let x = 0, i = y * VW + X0; x < VW - X0; x++, i++) {
        let h = lire(x, w); if (h >= 0 && p[h]) out[i] = pli > TRAME[((y & 7) << 3) | (x & 7)]! ? blendOpaque(p[h]!, CHAUD, 40) : p[h]!; else if (th > .01 && (h = lire(x - o, w - o * .8)) >= 0 && p[h]) out[i] = blendOpaque(out[i]!, NUIT, k);
      } } return;
    }
    // le visage est le pivot : c'est lui qu'on voit grandir
    const ax = 122, ay = 125, e = smooth(0, .55, v), s = 1 + 1.7 * v ** 1.4, gx = X0 + ax - 112 * e, gy = Y0 + ay - 14 * e - 640 * (Math.max(0, v - .34) / .66) ** 2.1, a = -.1 * e + .5 * v ** 3, c = Math.cos(a) / s, n = Math.sin(a) / s, ow = o * n - .8 * o * c, ou = -o * c - .8 * o * n;
    for (let y = 0, i = 0; y < VH; y++) { let w = ay + gx * n + (y - gy) * c, u = ax - gx * c + (y - gy) * n; for (let x = 0; x < VW; x++, i++, w -= n, u += c) {
      if (w >= 0 && w < PAGE_H) { const U = u - biais(PAGE_H - w); if (U >= 0 && U < PAGE_W) { const h = q[((w * S) | 0) * W + ((U * S) | 0)]!; if (h) { out[i] = h; continue; } } }
      const w2 = w + ow, u2 = u + ou; if (w2 >= 0 && w2 < PAGE_H && u2 >= dechirure0 && u2 < PAGE_W) out[i] = blendOpaque(out[i]!, NUIT, k);
    } }
  }

  // ───── les deux livres ─────
  private livres(): boolean {
    const t = this.t, C = LIVRES, passe = (a: number) => t >= a && this.dernier < a; if (passe(C.part)) this.son('page', { gain: .45, rate: .92 }); if (passe(C.monte)) this.son('monte'); if (passe(C.rejoint)) this.son('page', { gain: .7, rate: .84 }); this.dernier = t; this.cam.z = 2; return t > C.fin;
  }
  private dessinerLivres(b: Buf) {
    const t = this.tl, C = LIVRES, lui = Math.round(mix(240, 124, smooth(C.part, C.glisse, t)) + (366 - 124) * smooth(C.rejoint, C.un, t)), nous = Math.round((1 - easeOut((t - C.monte) / (C.monte2 - C.monte))) * 262), part = 1 - smooth(C.un - .7, C.un, t), { px } = b; px.set(this.f.table.px);
    // le reste du pupitre s'enfonce dans le noir ; un livre, puis deux
    const fond = 1 - t / C.nuit; if (fond > 0) for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if (fond > BAYER[((y & 7) << 3) | (x & 7)]!) px[y * VW + x] = refroidir(this.loin.px[y * LARGE + NEUF - 240 + x]!, x - 240, y, x, y);
    if (part >= 1) b.blit(this.f.leur, lui - PAGE_W - 9, TOP - 7); else if (part > 0) { const l = this.f.leur, X = lui - PAGE_W - 9; for (let y = 0; y < l.h; y++) for (let x = Math.max(0, -X); x < l.w && X + x < VW; x++) { const c = l.px[y * l.w + x]!; if (c && part > BAYER[((y & 7) << 3) | (x & 7)]!) px[(TOP - 7 + y) * VW + X + x] = c; } }
    if (t > C.monte) b.blit(this.notre, 366 - PAGE_W - 9, TOP - 7 + nous);
    // un même reflet descend le long des deux déchirures
    if (t > C.reflet && t < C.reflet2 + .3) { const f = mix(-20, PAGE_H + 20, (t - C.reflet) / (C.reflet2 - C.reflet)); for (const dos of [lui, 366]) for (let y = 2; y < PAGE_H - 2; y++) { const k = 1 - Math.abs(y - f) / 20; if (k <= 0) continue; const w = Math.round(dechirure(y)); for (let i = -2; i < 1; i++) if (k > bayer(i, y) * .9) b.blend(dos + w + i, TOP + y, hex('fff8e0'), .85); } }
  }

  // ───── l'image ─────
  draw(out: Buf) {
    if (this.k <= 0) return; const b = this.buf, proche = this.cam.z < 1.001; const cx = Math.round(this.cam.x + (this.tremble > .02 ? Math.sin(this.temps * 61) * 3 * this.tremble : 0)), cy = Math.round(this.cam.y + (this.tremble > .02 ? Math.sin(this.temps * 47) * 3 * this.tremble : 0));
    if (this.tl >= 0) { this.dessinerLivres(b); this.sortir(out); return; }
    if (proche) { const { px, w } = this.pres; for (let y = 0; y < VH; y++) { const o = clamp(cy + y, 0, HAUT * S - 1) * w + clamp(cx, 0, w - VW); b.px.set(px.subarray(o, o + VW), y * VW); } for (const f of this.frais) if (f.vif && this.temps - f.t < 1.3) { const x = f.i % w - cx, y = Math.floor(f.i / w) - cy; if (x >= 0 && y >= 0 && x < VW && y < VH) b.px[y * VW + x] = this.temps - f.t < .6 ? hex('e2c8a0') : hex('8a7090'); } }
    else if (this.cam.z > 1.995) { const { px, w } = this.loin, x0 = Math.round(cx / S), y0 = Math.round(cy / S); for (let y = 0; y < VH; y++) { const o = clamp(y0 + y, 0, HAUT - 1) * w + clamp(x0, 0, w - VW); b.px.set(px.subarray(o, o + VW), y * VW); } if (this.envol) this.poussieres(b, cx, cy); this.arrachee(b); }
    else this.reculer(b, cx, cy);
    this.eclairer(b, cx, cy); if (this.main.la) this.dessinerPlume(b, cx, cy);
    if (!this.envol) this.poussieres(b, cx, cy);
    this.sortir(out);
  }
  private get envol() { return this.etape === 'dechire' && this.t > DECHIRE.part; }
  private poussieres(b: Buf, cx: number, cy: number) { const z = this.cam.z, k = S / z; for (const g of this.poudre) { const x = Math.round(g.x * k - cx / z), y = Math.round(g.y * k - cy / z); if (x >= 0 && y >= 0 && x < VW && y < VH && g.t > hash(x, y) * .3) { b.set(x, y, g.c); if (z < 1.001 && g.t > .4) b.set(x + 1, y, g.c); } } }
  /** Le jeu, puis le pupitre, par trame. */
  private sortir(out: Buf) { const k = this.k, { px } = this.buf; if (k >= 1) { out.px.set(px); return; } for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if (k > BAYER[((y & 7) << 3) | (x & 7)]!) out.px[y * VW + x] = px[y * VW + x]!; }
  /** Entre près et loin : chaque pixel est la moyenne de ce qu'il couvre. */
  private reculer(b: Buf, cx: number, cy: number) {
    const { w, h } = this.pres, px = entiers(this.pres), L = entiers(this.loin), out = entiers(b), z = this.cam.z, m = Math.round((z - 1) * 128), net = Math.round(smooth(1.72, 1.99, z) * 64), d = (m * m) >> 8, bc = m - d, a = 256 - m - bc;
    for (let y = 0, k = 0; y < VH; y++) { const y0 = clamp(Math.floor(cy + y * z), 0, h - 2), o = y0 * w, l = (y0 >> 1) * LARGE; for (let x = 0; x < VW; x++, k++) {
      let X = Math.floor(cx + x * z); X = X < 0 ? 0 : X > w - 2 ? w - 2 : X; if (net > TRAME[((y & 7) << 3) | (x & 7)]!) { out[k] = L[l + (X >> 1)]!; continue; } const i = o + X, p = px[i]!, q = px[i + 1]!, r = px[i + w]!, s = px[i + w + 1]!;
      out[k] = -16777216 | (((Math.imul(p & 0xff00ff, a) + Math.imul(q & 0xff00ff, bc) + Math.imul(r & 0xff00ff, bc) + Math.imul(s & 0xff00ff, d)) >>> 8) & 0xff00ff) | ((((p >>> 8) & 255) * a + ((q >>> 8) & 255) * bc + ((r >>> 8) & 255) * bc + ((s >>> 8) & 255) * d) & 0xff00);
    } }
  }
  /** La lampe : hors champ, basse, elle respire. Sa lumière tombe par paliers. */
  private readonly halo = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(255 * clamp(1.12 * Math.exp(-((Math.sqrt(i * 32) / 215) ** 2)) + .16)));
  private flamme(): Vec2 { return { x: NEUF + this.L.x + (this.etape === 'ouvre' ? (1 - smooth(2, 4.1, this.t)) * (VIEUX - NEUF + 20) : 0), y: TOP + this.L.y }; }
  private eclairer(b: Buf, cx: number, cy: number) {
    const z = this.cam.z, k = S / z, vif = Math.round(256 * this.L.f * (1 + (noise(this.temps * 4.3, 2, 9) - .5) * .14)), F = this.flamme(), lx = F.x * k - cx / z, ly = F.y * k - cy / z, e = 1 / (k * k * 32), px = entiers(b), H = this.halo, gel = Math.round(this.gel * 64), N = NIVEAUX;
    for (let y = 0, i = 0; y < VH; y++) { const dy = (y - ly) * (y - ly) * e; for (let x = 0; x < VW; x++, i++) {
      const g = TRAME[((y & 7) << 3) | (x & 7)]!, d = px[i]!; if (gel > g) { px[i] = refroidir(d, x - 240, y, x, y); continue; } const q = ((x - lx) * (x - lx) * e + dy) | 0, l = (((q < 4096 ? H[q]! : 41) * vif) >> 8) + ((g * 11) >> 5) - 11; if (l > 262) { px[i] = blendOpaque(d, CHAUD, 22); continue; } if (l >= 250) continue;
      const n = (l < 0 ? 0 : l >> 4) * 3; px[i] = -16777216 | (((Math.imul(d & 0xff00ff, N[n]!) + N[n + 1]!) >>> 8) & 0xff00ff) | ((((d >>> 8) & 255) * N[n]! + N[n + 2]!) & 0xff00);
    } }
  }
  private readonly ombre = new Uint8Array(VW * VH);
  /** La plume dressée, et son ombre : quand les deux pointes se touchent, elle écrit. */
  private dessinerPlume(b: Buf, cx: number, cy: number) {
    const m = this.main, k = S / this.cam.z, { a, d, c } = PLUMAGE(), T = this.tombee < 0 ? 0 : smooth(0, 1, this.tombee), { px } = b, O = this.ombre;
    // couchée sur la garde, elle y prend exactement la place qu'on lui connaît
    const nx = mix(NEUF + m.x, NEUF - PAGE_W + 44, T), ny = mix(TOP + m.y, TOP + 184, T), z0 = m.z * (1 - T), ang = mix(m.a, -1.06, T), lg = LONG * mix(DRESSEE, 1, T), debout = LONG * Math.sqrt(1 - DRESSEE * DRESSEE) * (1 - T), ux = Math.cos(ang), uy = Math.sin(ang), { x: LX, y: LY } = this.flamme(), HL = 330;
    const X0 = nx * k - cx / this.cam.z, Y0 = ny * k - cy / this.cam.z; let x0 = VW, x1 = 0, y0 = VH, y1 = 0; const n = a.length, bouts = this.bouts.length < n * 2 ? this.bouts = new Int16Array(n * 2) : this.bouts;
    for (let i = 0; i < n; i++) {
      const A = a[i]! * lg, D = d[i]! * (a[i]! < .18 ? 1 : 1), courbe = Math.sin(a[i]! * 3) * 7, gx = A * ux - (D + courbe) * uy * 1, gy = A * uy + (D + courbe) * ux * 1, h = z0 + a[i]! * debout, X = Math.round(X0 + gx * k), Y = Math.round(Y0 + (gy - z0) * k); bouts[i * 2] = X; bouts[i * 2 + 1] = Y;
      if (i & 1) continue; const wx = nx + gx, wy = ny + gy, f = h / (HL - h), sx = Math.round((wx + (wx - LX) * f) * k - cx / this.cam.z), sy = Math.round((wy + (wy - LY) * f + 1) * k - cy / this.cam.z); if (sx < 0 || sy < 0 || sx >= VW - 1 || sy >= VH - 1) continue; const o = sy * VW + sx; O[o] = O[o + 1] = O[o + VW] = O[o + VW + 1] = a[i]! < .25 ? 2 : 1; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    }
    // nette près du bec, plus douce là-haut
    for (let y = y0; y <= y1 + 1 && y < VH; y++) for (let x = x0; x <= x1 + 1 && x < VW; x++) { const o = y * VW + x, s = O[o]!; if (!s) continue; O[o] = 0; if (s === 2 || BAYER[((y & 7) << 3) | (x & 7)]! < .8) px[o] = blendOpaque(px[o]!, NUIT, s === 2 ? 120 : 92); }
    for (let i = 0; i < n; i++) { const X = bouts[i * 2]!, Y = bouts[i * 2 + 1]!; if (X >= 0 && Y >= 0 && X < VW && Y < VH) px[Y * VW + X] = c[i]!; }
  }
  private bouts = new Int16Array(0);
}
/** Les mêmes pixels, lus en entiers signés : dans une boucle de cent mille points, le navigateur va trois fois plus vite. */
export const entiers = (b: Buf) => new Int32Array(b.px.buffer);
/** largeur moyenne du lambeau : l'ombre d'une feuille en l'air n'en demande pas plus */
const dechirure0 = 9;
export const TRAME = Uint8Array.from(BAYER, v => v * 64 | 0);
/** L'ombre d'une flamme : brune tant qu'elle est claire, puis la nuit. */
const PENOMBRE = Uint32Array.from({ length: 17 }, (_, i) => blendOpaque(hex('4a1f22'), NUIT, Math.round(256 * smooth(3, 13, i))));
/** Chaque palier de lumière, prêt à poser : ce qu'on garde du pixel, puis ce qu'on lui ajoute. */
export const NIVEAUX = Int32Array.from({ length: 51 }, (_, i) => { const n = Math.floor(i / 3), k = Math.min(232, 256 - n * 16), c = PENOMBRE[16 - n]!; return i % 3 === 0 ? 256 - k : i % 3 === 1 ? Math.imul(c & 0xff00ff, k) : ((c >>> 8) & 255) * k; });
/** Ce qui reste quand la lampe est partie ; u, v : depuis le dos du livre. */
const FROIDEUR = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(104 + 60 * clamp((Math.sqrt(i * 32) - 60) / 200)));
const refroidir = (c: Color, u: number, v: number, x: number, y: number): Color => { const d = ((u + 40) * (u + 40) + (v - 90) * (v - 90)) >> 5; return blendOpaque(c, FROID, (FROIDEUR[d > 4095 ? 4095 : d]! + (BAYER[((y & 7) << 3) | (x & 7)]! - .5) * 24) | 0); };
const MOUILLE = hex('0d0a20'), FROID = hex('161634'), ENCRE: Vec2 = { x: ENCRIER.x - NEUF, y: ENCRIER.y - TOP };
