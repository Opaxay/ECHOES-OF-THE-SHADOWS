/** Ceux de la route qu'on peut appeler : leur corps (une image), leur ombre (une marionnette couchée au sol), et l'abri qu'elle fait. Rien ici ne sait à quoi ils servent : voir route.ts. */
import type { DrawSprite, Frame, Puppet, PuppetKind, Vec2 } from '../core/types';
import { attache, PUPPET_ANIMS, setAnim, tournure, updatePuppet } from '../puppets/index';
import type { Appel, Marcheur, World } from './api';
import { ALLONGE, couche, type Foyer, ombre } from './plaine';
import { BATTANT } from './route.room';
import { type Chose, corps, type Decoupe, decouper, naitre, profil, saisir } from './plaine.corps';

const borne = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = (k: number) => k * k * (3 - 2 * k);
/** Images par seconde d'un corps qui fait un geste, et de celui qui attend ; la durée des gestes de la marionnette (src/puppets/marcheur.ts) ; et, quand il quitte ce qu'il faisait n'importe quand, le temps d'y venir, s. */
const CADENCE = 16, LENT = 8, TOUR = 2.8, REFUS = 2.4, RACCORD = .35;
/** S'asseoir fait bouger tout le corps et les deux bras d'un coup : à 16 images, le coude claque. */
const ASSIED_PAR_S = 24;
const attend = (anim: string) => anim === 'face' || anim === 'assis' || anim === 'face_porte', pasDe = (anim: string) => (attend(anim) ? LENT : anim === 's_assied' ? ASSIED_PAR_S : CADENCE);
/** Il s'assied : ce que cela dure, et les instants où sa main prend le coussin dans son dos, le tient au bout du bras, le couche au sol, et l'a poussé sous lui (`s_assied`, marcheur.ts). */
export const ASSIED = 2.1;
const COUSSIN = { prend: .56, tient: .82, couche: 1.2, plat: 1.4, dessous: 1.6 };
/** Les instants du retournement qui s'entendent : le talon levé depuis mille ans qui se pose, puis deux pas. */
const TALON = .3, PAS = [1.54, 2.1];

/** Le géant tourne en `tourne` s, puis ses étoffes le rejoignent : jusque-là, son corps est redessiné plus souvent. */
const ENTIER = 2.4;
/** Redessins par seconde quand notre lumière le fait bouger, et de combien il faut avoir changé de bord pour qu'il se tourne de l'autre, px. */
const VIF = 24, BORD = 14;
/** Celui qui marche est redessiné assez souvent pour que ses jambes suivent ce qu'il parcourt. */
const VA = 20;
/** Les pas du géant, du plus long au plus court ; et ce qu'il avance d'un appui, à la taille 1. */
const ENJAMBE = ['grand_pas', 'pas_moyen', 'pas_court'] as const, clip = (n: string) => PUPPET_ANIMS.eteigneur[n]!, unPas = (n: string) => clip(n).vitesse! * clip(n).duree / 2;

/** Ses genoux passent au-dessus, ses tibias devant. */
const SOUS_LUI = { chose: 'assise', u: 0, v: 4, derriere: true } as const;

export interface VivantDef {
  id: string; at: Vec2; foyer: Foyer; call: Appel; f?: number; kind?: PuppetKind; taille?: number; face?: 1 | -1; chose?: Chose;
  /** ce qu'il fait une fois retourné : le geste de chez lui (nom, durée), puis il regarde */ geste?: readonly [string, number]; /** ... ou bien il s'assied */ assis?: boolean; /** ... ou il porte une porte */ porte?: boolean;
  hold?: number; reach?: number; tourne?: number; muet?: boolean; onTurn?(): void;
}
export class Vivant {
  readonly m: Marcheur; readonly sprite: DrawSprite; readonly puppet: Puppet; at: Vec2; /** quelqu'un croit à cette ombre : son bord s'allume */ cru = false; /** de quel côté est le géant */ cap: 1 | -1 = 1;
  /** 0 de dos .. 1 face à nous, au rythme de son propre corps : assis, il se relève d'abord */ tour = 0;
  /** 0 debout .. 1 assis */ assis = 0;
  /** en marche : combien sa foulée est plus longue que la sienne, pour tomber juste */ foulee = 1; private ou: Vec2 = { x: 0, y: 0 }; /** la balance au pas d'avant */ private etait = 1;
  /** ce que notre lumière fait au géant : 0 ébloui .. 1 rien .. 2 penché sur nous (route.geant.ts) */ balance = 1;
  private modele: Puppet; private vues = new Map<string, { f: Frame; d: Decoupe }>(); private d!: Decoupe; private depuis = 0; private refus = 0; private lu = 0; private de: Vec2[] = [];
  /** le tour que fait le géant ; sa dernière image, et l'instant qu'on en a entendu */ private volte = ''; /** où son tour commence, s : déjà tourné vers nous, il n'en a plus que la fin à faire */ private elan = 0; private bord: 'balance_dos' | 'balance_face' = 'balance_dos'; private cle = ''; private image?: { f: Frame; d: Decoupe }; private vu = { anim: '', t: 0 };
  constructor(private w: World, readonly def: VivantDef, abris: Vec2[][]) {
    const kind = def.kind ?? 'marcheur', s = (def.taille ?? 1) * 1.25; this.at = { ...def.at }; this.modele = naitre(kind, def.f ?? 0, s, this.dos, 0, { facing: def.face ?? 1, eyes: 1 }); abris.push(this.de);
    this.sprite = { frame: null as unknown as Frame, x: this.at.x, y: this.at.y }; this.puppet = w.puppet(def.id, { kind, x: this.at.x, screenId: '', scale: s, facing: def.face ?? 1, anim: this.dos, eyes: 0, alpha: .82, forme: def.f ?? 0, floor: { y: this.at.y, dx: 0, dy: 1 } });
    this.m = w.marcheur({ id: def.id, at: this.at, call: def.call, reach: def.reach ?? 130, turn: def.tourne ?? TOUR, hold: def.hold ?? 12, onTurn: () => { this.refus = 0; def.onTurn?.(); }, onMiss: () => { if (this.refus <= 0 && this.tour <= 0) this.refus = REFUS; } });
    this.update(0); w.extraSprites.push(this.sprite);
  }
  private get geant() { return this.def.kind !== undefined; }
  private get dos() { return this.def.kind ? 'debout' : this.def.porte ? 'dos_porte' : 'de_dos'; }
  get face() { return this.m.facing && this.tour >= 1; }
  /** jusqu'où va son ombre, px au sud de ses pieds */ get portee() { return this.d.h * ALLONGE * this.tasse; }
  /** celui qu'on a mal appelé rentre la tête : son ombre aussi */ private get tasse() { return 1 - .3 * Math.sin(Math.PI * borne(this.refus / REFUS)) ** .6; }

  /** Quel geste, à quelle seconde. */
  private pose(dt: number): [string, number] {
    const d = this.def; if (this.refus > 0 && !this.geant) return ['refuse', REFUS - this.refus]; if (this.tour <= 0) return [this.dos, 0]; if (this.tour < 1) return [d.porte ? 'se_retourne_porte' : 'se_retourne', TOUR * this.tour];
    this.depuis += dt; if (d.assis) { if (this.assis >= 1) return this.repos('assis', dt); this.calme = 0; return ['s_assied', ASSIED * this.assis]; } if (d.geste && this.depuis < d.geste[1]) { this.calme = 0; return [d.geste[0], this.depuis]; } return this.repos(d.porte ? 'face_porte' : 'face', dt);
  }
  /** ce que son corps jouait, à quelle seconde, et combien de temps il met encore à le quitter */ private jouait = { anim: '', cle: '', t: 0 }; private lien = 0;
  /** depuis quand il ne fait plus rien, s */ private calme = 0;
  private repos(anim: string, dt: number): [string, number] { return [anim, (this.calme += dt) % PUPPET_ANIMS.marcheur[anim]!.duree]; }
  /** L'image de ce corps dans cette pose, avec sa chose là où la main ou le dos la tient. */
  private vue(anim: string, t: number): { f: Frame; d: Decoupe } {
    const f = pasDe(anim), n = Math.floor(t * f), cle = `${anim}|${n}|${this.cap}`, p = this.modele, c = this.def.chose;
    // il quittait une attente ou un geste : la pose où il était rejoint celle-ci, sans que la tête saute
    if (anim !== this.jouait.anim) {
      this.lien = attend(this.jouait.anim) || this.jouait.anim === 'refuse' || this.jouait.anim === this.def.geste?.[0] ? RACCORD : 0;
      // ses images déjà dessinées ne passent plus par la marionnette : on la remet où on le voit, sans élan, avant qu'elle en parte
      if (this.lien) { Object.assign(p, { animTime: this.jouait.t, allure: 0 }); updatePuppet(p, 1 / f); updatePuppet(p, 1 / f); }
      setAnim(p, anim, { fondu: this.lien, depuis: n / f }); updatePuppet(p, 0); this.jouait = { anim, cle: '', t: 0 };
    }
    if (this.lien > 0) { if (cle === this.jouait.cle && this.d) return { f: this.sprite.frame, d: this.d }; this.lien -= 1 / f; Object.assign(p, { animTime: n / f, allure: 0 }); updatePuppet(p, 1 / f); }
    this.jouait.cle = cle; this.jouait.t = n / f; const lie = this.lien > 0; let v = lie ? undefined : this.vues.get(cle); if (v) return v;
    Object.assign(p, { anim, animTime: n / f, allure: 0 }); const q = lie ? p : { ...p }, d = lie ? saisir(p, 1) : decouper(p), a = tournure(q), at = attache(q, c === 'coussin' ? 'dos' : 'main'), large = c === 'coussin' ? Math.max(.2, Math.abs(Math.cos(a * Math.PI / 180))) : 1;
    const o = c === 'coussin' ? anim === 'assis' ? SOUS_LUI : anim === 's_assied' ? this.coussin(q, n / f) : { chose: c, u: at!.x - q.x, v: at!.z + 6, large, derriere: a <= 92 } : c && at ? { chose: c, u: at.x - q.x, v: at.z + 1 } : {};
    v = { f: corps(d, o), d }; if (lie) return v; if (this.vues.size > 200) this.vues.clear(); this.vues.set(cle, v); return v;
  }
  /** Le coussin, de son dos à dessous lui : il ne quitte jamais la main qui le porte, et se couche quand il touche le sol. */
  private coussin(q: Puppet, t: number): Parameters<typeof corps>[1] {
    const K = COUSSIN, part = (a: number, b: number) => lisse(borne((t - a) / (b - a))), dos = attache(q, 'dos')!, main = attache(q, 'main')!, e = part(K.prend, K.tient), plat = part(K.couche, K.plat), sous = part(K.plat - .06, K.dessous); if (t >= K.dessous) return SOUS_LUI;
    const mel = (a: number, b: number, k: number) => a + (b - a) * k, haut = mel(1, 4 / 12, plat), v = mel(mel(dos.z + 6, main.z + 1, e), 12 * haut, part(K.couche - .1, K.couche + .04)); return { chose: 'coussin', u: mel(mel(dos.x, main.x, e) - q.x, 0, sous), v: Math.max(v, 12 * haut), large: mel(1, 23 / 16, plat), haut, derriere: true };
  }
  /** Le géant : un seul corps, celui dont l'ombre est l'ombre. Il se retourne du côté où nous sommes ; tant qu'on ne l'a pas appelé, seule notre lumière le fait bouger. */
  private vueGeant(): { f: Frame; d: Decoupe } {
    const p = this.puppet, k = this.tour, t = this.def.tourne ?? TOUR; if (k <= 0 && this.volte) { this.volte = ''; this.joue(this.dos, 1); }
    if (k > 0 && !this.volte) { const la = this.w.player.pos.x - 37 < this.at.x; const u = borne(this.balance - 1); this.volte = la ? 'volte' : 'fait_face'; this.elan = la ? .95 * (1 - (1 - u) ** 2) : .6 * u; this.joue(this.volte, la ? -1 : 1, this.elan); }
    const va = Math.abs(this.balance - this.etait) > 1e-4; this.etait = this.balance; // il traverse le milieu sans s'y redresser d'un coup
    const pese = !this.volte && (va || Math.abs(this.balance - 1) > .01); if (pese) this.pencher(); else if (!this.volte && p.anim !== this.dos) this.joue(this.dos, 1);
    const tourne = p.anim === this.volte && k < 1, avant = this.vu, enPas = p.anim === this.enjambe; p.allure = tourne || pese ? 0 : enPas ? this.pousse : 1; if (tourne) p.animTime = this.elan + (t - this.elan) * k;
    // un pied par appui, à l'instant où il touche
    if (enPas && p.anim === avant.anim) { const n = (q: number) => Math.floor(q / clip(p.anim).duree * 2); if (n(p.animTime) > n(avant.t)) this.w.audio.sfx('watcher_step', { x: this.at.x, y: this.at.y, gain: .5, rate: n(p.animTime) % 2 ? 1 : .94 }); }
    if (p.anim === avant.anim) for (const e of PUPPET_ANIMS.eteigneur[p.anim]?.evts ?? []) if (e.nom === 'pas' && avant.t < e.t && p.animTime >= e.t) this.w.audio.sfx('watcher_step', { x: this.at.x, y: this.at.y, gain: .34, rate: .94 }); this.vu = { anim: p.anim, t: p.animTime };
    if (pese) return this.balancer();
    const vite = PUPPET_ANIMS.eteigneur[p.anim]?.evts?.some(e => e.nom === 'pas') && p.animTime < ENTIER, cle = enPas ? `pas|${Math.floor(this.w.time * VA)}` : this.volte ? `${p.anim}|${Math.floor(p.animTime * (vite ? 30 : CADENCE))}` : 'dos'; if (cle === this.cle) return this.image!;
    const m = this.volte ? p : this.modele, d = this.volte ? saisir(p, borne((k - .3) * 3)) : decouper({ ...m, eyes: 0 }); this.cle = cle; return this.image = this.avecCloche(m, d);
  }
  private avecCloche(m: Puppet, d: Decoupe) { const c = attache(m, 'cloche')!, b = attache(m, 'battant')!, h = Math.max(1, c.z - b.z); return { f: corps(d, { chose: 'cloche', u: c.x - m.x, v: c.z + 2.3, penche: (b.x - c.x) / h }), d }; }
  /** Ce que ses pieds poussent, 1 = son pas naturel : on le lit dans ce qu'il vient de parcourir, si bien que ses jambes ne mentent jamais. */
  private pousse = 0;
  /** Se met en marche, un pied sous lui. `foulee` : voir plus haut. */
  marche(foulee = 1, enjambe: string = 'grand_pas') { this.enjambe = enjambe; this.foulee = foulee; this.ou = { ...this.at }; this.pousse = 0; this.joue(enjambe, this.cap, .3 * clip(enjambe).duree); }
  private enjambe = 'grand_pas';
  /** Pour faire `l` px sans glisser : quel pas, combien, et ce que dure chacun, s. */
  pour(l: number) { return ENJAMBE.map(nom => { const u = unPas(nom) * this.puppet.scale, n = Math.max(1, Math.round(l / u)); return { nom, n, foulee: l / (n * u), dure: clip(nom).duree * .545 }; }).sort((a, b) => Math.abs(Math.log(a.foulee)) - Math.abs(Math.log(b.foulee)))[0]!; }
  /** Se tourne de l'autre bord sans cesser ce qu'il fait. */
  vers(cap: 1 | -1) { this.cap = this.puppet.facing = cap; }
  /** px/s */ get allant() { return clip(this.enjambe).vitesse! * this.puppet.scale; }
  /** Il est sur la balance : la pose est l'endroit où elle en est. */
  private pencher() {
    const p = this.puppet, dx = this.w.player.pos.x - this.at.x; if (Math.abs(dx) > BORD) this.bord = dx < 0 ? 'balance_dos' : 'balance_face';
    if (p.anim !== this.bord) setAnim(p, this.bord, { fondu: p.anim === this.dos ? .3 : .8, depuis: this.balance }); p.animTime = this.balance; this.vu = { anim: p.anim, t: 0 };
  }
  /** On ne le redessine que s'il a bougé, ou si sa cloche bat encore. */
  private balancer() {
    const p = this.puppet, c = attache(p, 'cloche')!, b = attache(p, 'battant')!, o = attache(p, 'tete')!, cle = `${this.bord}|${[o.x - p.x, o.z, c.x - p.x, c.z, b.x - c.x].map(v => Math.round(v * 1.5)).join()}|${Math.round(this.balance * 30)}`;
    if (cle !== this.cle && this.w.time - this.peint >= 1 / VIF - 1e-6) { this.cle = cle; this.peint = this.w.time; this.image = this.avecCloche(p, saisir(p, borne((this.balance - 1.12) * 5))); } return this.image!;
  }
  private peint = -9;
  update(dt: number) {
    const d = this.def, vers = this.m.facing || this.m.turned > this.lu, avant = this.tour * TOUR, assis = this.assis; this.lu = this.m.turned; if (this.refus > 0) this.refus = Math.max(0, this.refus - dt);
    if (vers) this.tour = Math.min(1, this.tour + dt / (d.tourne ?? TOUR)); else if (this.assis > 0) this.assis = Math.max(0, this.assis - dt / ASSIED); else this.tour = Math.max(0, this.tour - dt / (d.tourne ?? TOUR));
    if (vers && this.tour >= 1 && d.assis) this.assis = Math.min(1, this.assis + dt / ASSIED); if (this.tour <= 0) this.depuis = 0;
    const apres = this.tour * TOUR; if (!d.muet && !this.geant && apres > avant) { if (avant < TALON && apres >= TALON) this.son(.55, 1.3); for (const s of PAS) if (avant < s && apres >= s) this.son(.4, 1); }
    if (this.assis !== assis) { const a = assis * ASSIED, b = this.assis * ASSIED, sur = (s: number) => a < s !== b < s; if (!d.muet && (sur(COUSSIN.prend) || sur(COUSSIN.couche + .05))) this.w.audio.sfx('step_cloth', { x: this.at.x, y: this.at.y, gain: .3, rate: .9 }); }
    let v: { f: Frame; d: Decoupe }; const p = this.puppet; if (dt > 0) { this.pousse = Math.hypot(this.at.x - this.ou.x, this.at.y - this.ou.y) / dt / (this.allant * this.foulee); this.ou = { ...this.at }; }
    if (this.geant) v = this.vueGeant(); else { const [anim, t] = this.pose(dt); v = this.vue(anim, t); Object.assign(p, { anim, animTime: Math.floor(t * pasDe(anim)) / pasDe(anim), allure: 0 }); } // l'ombre au même pas que le corps
    this.d = v.d; Object.assign(this.sprite, { frame: v.f, x: this.at.x, y: this.at.y }); this.m.at = this.at; const h = v.d.h * this.tasse, o = couche(d.foyer, this.at.x, this.at.y, 48 * p.scale * (this.geant ? 70 / 48 : 1) * this.tasse); // l'étirement se compte sur l'homme debout : assis, la marionnette est déjà plus basse
    p.x = this.at.x; p.echo = this.cru; p.floor = { y: this.at.y + 1, dx: o.x, dy: o.y }; this.de.splice(0, this.de.length, ...ombre(d.foyer, this.at.x, this.at.y, h, profil(v.d)));
  }
  private son(gain: number, rate: number) { this.w.audio.sfx('step_dirt', { x: this.at.x, y: this.at.y, gain, rate }); }
  /** Un geste du géant, tourné vers `cap`. */
  joue(anim: string, cap = this.cap, depuis = 0) { this.cap = this.puppet.facing = cap; this.puppet.allure = 1; setAnim(this.puppet, anim, depuis ? { depuis } : {}); updatePuppet(this.puppet, 0); }
}

// ───────────────────────── LES PORTES ─────────────────────────
const PEINTURES = [[[34, 52, 74], [58, 88, 108], [92, 128, 138]], [[86, 30, 34], [138, 50, 44], [178, 82, 58]], [[60, 56, 30], [102, 98, 50], [146, 140, 80]]] as const;
/** Un battant de chez lui, porté sur le dos : `w` large vu sous cet angle, un heurtoir de laiton. */
export function battant(i: number, w: number): Frame {
  const { w: W, h: H } = BATTANT[i]!, L = Math.max(3, w), px = () => ({ w: L, h: H, data: new Uint8ClampedArray(L * H * 4) }), s = { albedo: px(), geo: px(), mat: px() }, c = PEINTURES[i]!, laiton = [232, 176, 84] as const, fer = [40, 34, 50] as const;
  const cintre = i === 1 ? (u: number) => 9 * (1 - Math.sqrt(Math.max(0, 1 - ((u - W / 2) / (W / 2)) ** 2))) : () => 0;
  for (let x = 0; x < L; x++) {
    const u = (x + .5) / L * W, haut = Math.round(cintre(u)); for (let y = haut; y < H; y++) {
      const o = (y * L + x) * 4, bord = u < 2 || u > W - 2 || y < haut + 2 || y > H - 3, joint = Math.abs(u % 7 - .5) < .6, use = Math.sin(u * 2.1 + i * 3) * Math.sin(y * .37 + u * .6 + i * 2) > .5 || y > H - 8 - 4 * Math.sin(u * .8 + i);
      // la bleue a deux traverses de fer ; la rouge, cintrée, un judas grillé ; la verte, une chatière et ses panneaux
      const barre = i === 0 && (Math.abs(y - H * .18) < 2 || Math.abs(y - H * .84) < 2) && u < W * .8, judas = i === 1 && Math.abs(u - W / 2) < 5 && Math.abs(y - 13) < 4, chat = i === 2 && Math.hypot((u - W / 2) / 5, Math.min(0, y - H + 7) / 6) < 1 && y > H - 13, moulure = i === 2 && y < H * .72 && (Math.abs(Math.abs(u - W / 2) - 9) < .7 && Math.abs(y - H * .36) < 13 || Math.abs(u - W / 2) < 9.5 && Math.abs(Math.abs(y - H * .36) - 13) < .7);
      const d = Math.hypot(u - W / 2, y - H * .52), anneau = d < 4.6 && d > 2.8, tete = Math.hypot(u - W / 2, y - H * .52 + 4.5) < 1.9, serrure = Math.abs(u - W + 5) < 1.2 && Math.abs(y - H * .6) < 2.6;
      let q: readonly number[] = bord ? c[0] : joint && i < 2 ? c[0].map(v => v * .7) : use ? c[1].map((v, k) => v * .72 + [44, 26, 16][k]!) : (y + i * 5) % 19 < 2 ? c[2] : c[1]; if (moulure) q = c[2]; if (barre) q = fer; if (judas) q = Math.floor(u) % 3 ? [14, 8, 18] : fer; if (chat || serrure) q = [14, 8, 18]; if (anneau || tete) q = laiton;
      s.albedo.data.set([q[0]!, q[1]!, q[2]!, 255], o); s.geo.data.set([128, anneau || tete ? 200 : 134, H - y, 255], o); s.mat.data.set([anneau || tete ? 90 : 14, 0, 0, 255], o);
      if (y === haut) { s.albedo.data.set([255, 190, 96, 255], o); s.mat.data[o] = 150; } // à contre-jour, le bord du haut prend feu
    }
  }
  return { surface: s, ax: L >> 1, ay: H };
}
/** Quelqu'un de l'étage : il porte sa porte. Quand il se retourne, elle tourne sur son gond, et il reste derrière elle, à nous regarder passer. */
export class Porteur {
  readonly v: Vivant; readonly sprite: DrawSprite; private vues = new Map<number, Frame>(); private x: number; k = 0; private get b() { return BATTANT[this.i]!; }
  constructor(private w: World, readonly i: number, at: Vec2, f: number, foyer: Foyer, abris: Vec2[][], onTurn: () => void) {
    this.x = at.x; this.v = new Vivant(w, { id: 'porteur' + i, at, foyer, call: 'knock', f, taille: .92, porte: true, hold: 0, reach: 19, onTurn }, abris); this.sprite = { frame: this.vue(this.b.w), x: at.x, y: at.y + 1, z: this.b.z }; w.extraSprites.push(this.sprite); this.pose();
  }
  private vue(w: number) { let f = this.vues.get(w); if (!f) this.vues.set(w, f = battant(this.i, w)); return f; }
  private pose() {
    const l = Math.max(4, Math.round(this.b.w * Math.cos(this.k * Math.PI / 2))), g = this.x - this.b.w / 2, y = this.v.at.y; this.sprite.frame = this.vue(l); this.sprite.x = g + (l >> 1);
    this.w.setBlock('porte' + this.i, { kind: 'box', x0: g - .5, x1: g + l + .5, y0: y - 3, y1: y + 1, z0: 0, z1: this.b.z + this.b.h }, this.k < .8);
  }
  update(dt: number) { this.k = lisse(borne((this.v.tour - .35) / .65)); this.v.at.x = this.x - 13 * this.k; this.v.update(dt); this.pose(); }
}
/** Un petit papillon de nuit : ailes ouvertes, à demi, fermées, à demi. `aile` : laquelle à cet instant. */
const DEMI = ['...........', '..bb...bb..', '..bBb.bBb..', '..bBbnbBb..', '..bBbnbBb..', '..bb.n.bb..', '.....n.....'];
export const aile = (t: number, i = 0) => Math.floor(t * 22 + i * 2.6) % 4;
export const PHALENE: readonly Frame[] = [['bbb.....bbb', 'bBBb...bBBb', '.bBBbnbBBb.', '..bbbnbbb..', '.bBBbnbBBb.', '.bbb.n.bbb.', '..b..n..b..'], DEMI, ['...........', '....b.b....', '...bbnbb...', '...bBnBb...', '...bBnBb...', '....bnb....', '.....n.....'], DEMI].map(l => {
  const w = 11, h = 7, px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }, T: Record<string, readonly number[]> = { b: [30, 20, 44], B: [74, 52, 84], n: [16, 10, 24] };
  l.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = T[r[x]!]; if (!c) continue; const o = (y * w + x) * 4; s.albedo.data.set([...c, 255], o); s.geo.data.set([128, 220, h - y, 255], o); s.mat.data.set([20, 0, 0, 255], o); } }); return { surface: s, ax: 5, ay: h };
});

/** Le bord d'une ombre peinte, quand on y croit : deux fils turquoise qui frémissent. Trois images qui tournent. */
export const lisiere = (w: number, h: number): Frame[] => [0, 1, 2].map(g => {
  const px = () => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() }; for (let y = 0; y < h; y++) for (const c of [0, 1]) {
    const n = Math.sin(y * .7 + g * 2.1 + c * 1.7) + Math.sin(y * .23 - g * 1.3 + c), x = c ? w - 1 - (n > 1.1 ? 1 : 0) : n < -1.1 ? 1 : 0; if (n > 1.55) continue; const o = (y * w + x) * 4; s.albedo.data.set(n > .4 ? [150, 236, 242, 255] : [64, 160, 196, 255], o); s.geo.data.set([128, 250, 1, 255], o); s.mat.data.set([210, 0, 0, 255], o);
  } return { surface: s, ax: w >> 1, ay: 0 };
});
