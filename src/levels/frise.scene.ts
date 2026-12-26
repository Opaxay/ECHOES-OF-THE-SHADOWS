/**
 * CE QUI NE CHANGE PAS D'UN BOUT À L'AUTRE DU MUR : nous, la lampe, l'air et le cadre. Les tableaux (frise.vie.ts, frise.apres.ts) ne font que s'en servir.
 * L'air dépend d'où l'on est ; `jour` le baisse d'un coup pour tout le monde. Une lueur sans source nous accompagne : sans elle, les murs changeraient dans le noir.
 */
import type { DrawSprite, Light, Puppet, RGB, SfxId, SfxOpts } from '../core/types';
import { attache, CONTACT, flamme, setAnim } from '../puppets/index';
import type { Script, World } from './api';
import { FOND, PLACE } from './fond.room';
import { PLAN } from './frise.room';
import { Mur } from './mur';

export const PAS = 1 / 60, HOMME = 1.5;
/** px/s à l'échelle 1 : d'un pas égal, sans pouvoir courir */
const NATUREL = 15, VITESSE = 29;
export const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function* pendant(s: number, f: (k: number) => void): Script { for (let t = 0; t < s; t += PAS) { f(t / s); yield 0; } f(1); }

type Air = { mur: RGB; sol: RGB; brume: number };
const F = FOND.ambience, PUITS: Air = { mur: F.ambient, sol: F.ambientGround, brume: F.fogAmount };
const SOIR: Air = { mur: [.3, .22, .4], sol: [.22, .16, .32], brume: .18 }, TARD: Air = { mur: [.2, .19, .38], sol: [.15, .14, .3], brume: .2 }, EAU: Air = { mur: [.25, .28, .46], sol: [.2, .24, .4], brume: .22 }, CHEZ: Air = { mur: [.3, .23, .37], sol: [.22, .17, .3], brume: .16 }, NOIR: Air = { mur: [0, 0, 0], sol: [0, 0, 0], brume: 0 };
const { x: SX } = PLAN.soir;
/** L'air du mur du haut, de gauche à droite. Entre deux souvenirs, il fait noir le temps de quelques pas. */
const HAUT: [number, Air][] = [[530, PUITS], [680, SOIR], [SX[0] + 170, SOIR], [SX[1] - 10, TARD], [1170, TARD], [1330, EAU], [1600, EAU], [1740, CHEZ], [1860, CHEZ], [1975, NOIR]];
const NUITS: [number, number][] = [[SX[1] - 34, 34], [1208, 30], [1582, 34]];
const mel = (a: Air, b: Air, k: number): Air => ({ mur: a.mur.map((v, i) => v + (b.mur[i]! - v) * k) as RGB, sol: a.sol.map((v, i) => v + (b.sol[i]! - v) * k) as RGB, brume: a.brume + (b.brume - a.brume) * k });
function airDe(x: number): Air { const i = HAUT.findIndex(([q]) => x < q); if (i === 0) return HAUT[0]![1]; if (i < 0) return HAUT.at(-1)![1]; const [a, p] = HAUT[i - 1]!, [b, q] = HAUT[i]!; return mel(p, q, doux(a, b, x)); }

export class Frise {
  readonly nous: Puppet; readonly mur: Mur;
  /** la flamme de l'image : celle d'une lampe que personne ne tient, ou celle que nous portons */
  lampe: Puppet | null = null; portee = false;
  /** 0 noir .. 1 : l'air, notre lueur, la flamme ; chacune glisse vers ce qu'on lui demande */
  jour = 1; readonly feu: Light; readonly halo: Light; private readonly eau: Light; private readonly eau0: number;
  private vaJour = 1; private vJour = 1; private flamme = 0; private vaFlamme = 1; private lueur = 0; private vaLueur = 0; private vers: number; private vaVers = 30; private lieu = ''; private passe = 0; private vaPasse = 0;
  /** dans un souvenir le temps ralentit pour qui n'en est pas : son geste, puis ce geste rendu à sa vraie vitesse */
  private allure: { vraie: number; dite: number } | null = null;
  /** l'air impose sa couleur au lieu de suivre le mur (le mur du bas) ; null : il le suit */
  air: Air | null = null;
  /** faux : le pas qu'il a au puits, pour en partir et y revenir sans à-coup */
  pressee = true;
  /** notre lueur reste là au lieu de nous suivre */
  clarte: number | null = null;
  /** ce qu'un tableau refait à chaque pas, juste après nous */
  pas: (() => void) | null = null;

  constructor(readonly w: World, x: number, bas: boolean, o: { mue: number; scale: number; anim?: string; vers?: number }) {
    const y = bas ? PLAN.bas : PLAN.haut; this.vers = o.vers ?? 30;
    this.nous = w.puppet('nous', { kind: 'passeur', x, screenId: bas ? 'bas' : 'haut', facing: 1, scale: o.scale, mue: o.mue, anim: o.anim ?? 'debout' });
    this.mur = new Mur(w, this.nous, { x0: x - 14, x1: PLAN.w, vue: { y: y - 61, vers: this.vers } }); this.mur.bras = false;
    const l = (id: string, radius: number): Light => ({ id, pos: { x, y: y + 90, z: -40 }, radius, color: [1, .72, .42], intensity: 0, flicker: .1, castsShadow: false }); this.halo = l('halo', 230); this.feu = l('feu', 240); this.feu.flicker = .22;
    this.eau = w.lights.find(q => q.id === 'eau')!; this.eau0 = this.eau.intensity; w.lights.push(this.halo, this.feu);
  }
  get pied() { return this.nous.screenId === 'bas' ? PLAN.bas : PLAN.haut; }

  // ───── ce que les tableaux demandent ─────
  /** `x` : milieu de l'image par rapport à nous */
  cadre(vers: number) { this.vaVers = vers; }
  /** baisse ou relève tout l'air, en tant de secondes */
  tombe(jour: number, s: number) { this.vaJour = jour; this.vJour = 1 / Math.max(.01, s); }
  /** notre lueur à nous, 0 .. 1 */
  eclaire(k: number) { this.vaLueur = k; }
  /** la flamme de `lampe`, de face ou dans la main */
  brule(k: number, net = false) { this.vaFlamme = k; if (net) this.flamme = k; }
  /** le grain des souvenirs, 0 .. 1 */
  souvenir(k: number) { this.vaPasse = k; }
  son(id: SfxId, x = this.nous.x, o: SfxOpts = {}) { this.w.audio.sfx(id, { x, y: this.pied, ...o }); }
  *attendre(s: number, f: () => boolean = () => false): Script { for (let t = 0; t < s && !f(); t += PAS) yield 0; }
  /** On marche jusque-là ; c'est au joueur de le vouloir. */
  *jusqua(x: number): Script { this.mur.x1 = x; yield () => this.nous.x >= x - .5; }
  /** Une ombre va d'elle-même quelque part, à tant de px/s. */
  *va(p: Puppet, x: number, v: number, anim = 'marche', naturel = 20): Script {
    const s = Math.sign(x - p.x) || 1; p.facing = s as 1 | -1; setAnim(p, anim, { fondu: .25 }); p.allure = v / (naturel * p.scale); while ((x - p.x) * s > 0) { p.x += s * v * PAS; yield 0; } p.x = x; p.allure = 1;
  }
  apparait(p: { alpha?: number; coule?: boolean | 'sol' }, k: number, s: number) { const a = p.alpha ?? 1; p.coule = true; this.w.run(pendant(s, q => { p.alpha = a + (k - a) * q; })); }
  /** Les autres sont des souvenirs : là où l'air l'est aussi, ils en ont le liseré. Pas nous. */
  quelquun(id: string, kind: Puppet['kind'], x: number, o: Partial<Puppet> = {}) { return this.w.puppet(id, { kind, x, screenId: this.nous.screenId, echo: this.vaPasse > 0, ...o }); }
  retire(...ids: string[]) { for (const id of ids) this.w.removePuppet(id); }
  dessin(d: DrawSprite) { this.w.extraSprites.push(d); return d; }

  // ───── la lampe que personne ne tient ─────
  /** Elle est là avant nous. `x` : l'endroit où se tiendrait celui qui la porte. */
  pose(x: number, anim: 'tenue' | 'posee', z = 0) { this.w.removePuppet('lampe'); this.portee = false; this.nous.forme = 0; return (this.lampe = this.quelquun('lampe', 'lampe', x + CONTACT.lampe, { anim, z, animTime: 1 })); }
  /** On arrive dessous, et la main se referme. */
  *prend(): Script {
    const n = this.nous, l = this.lampe!, x = l.x - CONTACT.lampe; this.mur.lache(); if (Math.abs(x - n.x) > 2) yield* this.va(n, x, NATUREL * n.scale, 'marche', NATUREL); n.x = x; n.facing = 1; setAnim(n, 'prend_lampe', { relance: true });
    for (let t = 0; n.anim === 'prend_lampe' && n.animTime < .96 && t < 3; t += PAS) yield 0;
    this.w.removePuppet('lampe'); this.lampe = null; this.portee = true; n.forme = 2; this.son('grip', n.x, { gain: .5 }); this.son('lantern_take', n.x, { gain: .45 }); yield .8;
  }

  // ───── à chaque pas ─────
  update(dt: number) {
    const w = this.w, n = this.nous, m = this.mur, glisse = (a: number, b: number, v: number) => a + Math.max(-v * dt, Math.min(v * dt, b - a)), suit = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k));
    if (this.allure && n.allure === this.allure.dite) n.allure = this.allure.vraie; this.allure = null;
    m.vitesse = (this.pressee ? NATUREL + (VITESSE - NATUREL) * (n.screenId === 'bas' ? 1 : doux(290, 430, n.x)) : NATUREL) * n.scale; m.vue!.y = this.pied - 61; m.vue!.vers = this.vers = suit(this.vers, this.vaVers, 1.1); m.update(dt); this.pas?.();
    this.jour = glisse(this.jour, this.vaJour, this.vJour); this.flamme = glisse(this.flamme, this.vaFlamme, .9); this.lueur = glisse(this.lueur, this.vaLueur, .5); this.passe = glisse(this.passe, this.vaPasse, .45);
    const bas = n.screenId === 'bas', x = n.x, nuit = bas ? 1 : 1 - Math.max(...NUITS.map(([q, r]) => 1 - doux(r * .3, r * 1.5, Math.abs(x - q)))), k = this.jour * nuit, air = this.air ?? airDe(x), a = w.ambience;
    a.ambient = air.mur.map(v => v * k) as RGB; a.ambientGround = air.sol.map(v => v * k) as RGB; a.fogAmount = air.brume * Math.min(1, k * 1.4);
    const h = this.halo; h.pos.x = this.clarte ?? suit(h.pos.x, x + this.vers * .5, 2.4); h.pos.y = this.pied + 90; h.intensity = this.lueur * k;
    const f = this.foyer(); if (f) { this.feu.pos = { x: f.x, y: this.pied + 34, z: f.z + 34 }; this.feu.intensity = 1.05 * f.v * this.flamme * (this.portee ? Math.max(.25, nuit) : 1) * Math.min(1, this.jour * 1.5); } else this.feu.intensity = 0;
    this.eau.intensity = this.eau0 * (bas ? this.jour : 1 - doux(500, 760, x)); if (!bas && x > PLACE.lampe.x + PLAN.depart.dx + FOND.reach!) w.lantern.lit = false;
    // le grain d'un souvenir se perd tout seul en une seconde : on le redonne à chaque pas
    w.echoAmount = this.passe; if (this.passe > 0) { const vraie = n.allure ?? 1; n.allure = vraie / (1 - .7 * this.passe); this.allure = { vraie, dite: n.allure }; }
    if (!bas) this.vent(x < 610 ? 'fond' : x < 1210 ? 'dehors' : x < 1640 ? 'lavoir' : 'maison');
  }
  /** où brûle la flamme : sur le mur */
  private foyer(): { x: number; z: number; v: number } | null { if (!this.portee) return this.lampe && flamme(this.lampe); const o = attache(this.nous, 'main'); return o && { x: o.x, z: o.z - 10, v: 1 }; }
  /** L'air qu'on entend change avec le mur. */
  vent(id: string) { if (id !== this.lieu) { this.lieu = id; this.w.audio.place?.('frise/' + id); } }

  /** Le noir est complet : on est ailleurs sans que rien n'ait bougé. */
  saute(x: number, o: { bas?: boolean; vers?: number; facing?: 1 | -1; bords?: [number, number] } = {}) {
    const n = this.nous, bas = o.bas ?? true, y = bas ? PLAN.bas - PLAN.haut : 0; n.screenId = bas ? 'bas' : 'haut'; n.x = x; n.z = 0; n.facing = o.facing ?? 1; this.vers = this.vaVers = o.vers ?? 0; this.halo.pos.x = x;
    const [x0, x1] = o.bords ?? [0, PLAN.w]; this.w.camera.bounds = { x: x0, y, w: x1 - x0, h: 270 }; this.mur.x0 = x - 14; this.mur.x1 = PLAN.w; this.mur.refuse(null); this.mur.vue = { y: this.pied - 61, vers: this.vers }; this.w.camera.focus = { x: x + this.vers, y: this.pied - 61 }; this.w.camera.snap();
  }
  eauVers(p: { dx: number; dy: number }) { const l = FOND.lights.find(q => q.id === 'eau')!.pos; this.eau.pos = { x: l.x + p.dx, y: l.y + p.dy, z: l.z }; }
}
