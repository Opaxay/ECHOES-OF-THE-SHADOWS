/**
 * PORTER, POSER, COMPOSER. Ce qui s'y joue : docs/SPOILERS_HISTOIRE.md §7 (A à C). L'ordre est libre : la lampe d'abord ou le petit d'abord, et le petit n'importe où au mur.
 * Seul, chacun des deux répond déjà, et ce qu'il montre, c'est l'autre qui manque.
 * Rien ici ne vient du temps qui passe : le mur, l'éclat, le chien et le corbeau répondent à la lampe et aux objets.
 */
import type { DrawSprite, Light, PlacedObject, Puppet, Rect, Vec2 } from '../core/types';
import { lookAt, PUPPET_ANIMS, setAnim } from '../puppets/index';
import { castMask, matchShape } from '../world/shadowmask';
import type { Script, World } from './api';
import { FOND, PLACE as P } from './fond.room';
import { image } from './puits.dessins';
import { PUITS_GEO as G } from './puits.room';
import { remonter } from '../world/remonte';

const S = FOND.spawn, MUR = G.wallY,
  /** peu profonde : plus au fond, sa tête passerait derrière la clef de l'arche */
  ARCHE = 190, GALERIE: Rect = { x: G.gallery.x - G.gallery.half, y: ARCHE, w: G.gallery.half * 2, h: MUR - ARCHE };
const serre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mel = (a: number, b: number, k: number) => a + (b - a) * k;
const doux = (a: number, b: number, v: number) => { const t = serre((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Où l'on lit l'homme une fois la lampe à sa place ; où l'on voit déjà son tas chercher une forme ; où l'on lit le petit près de lui. */
const PERE: Rect = { x: 336, y: 0, w: 64, h: 48 }, LOIN: Rect = { x: 312, y: 0, w: 124, h: 64 }, PETIT: Rect = { x: 387, y: 0, w: 46, h: 48 };
/** Ailleurs qu'à sa place, on le lit autour de l'ombre de son manteau ; de 8 en 8 px, pour ne pas reposer la question à chaque pas de la lampe. */
const cadre = (q: { x: number; r: number }): Rect => { const h = Math.min(112, Math.ceil((CORPS * q.r + 10) / 8) * 8), x = Math.round((q.x - h * .7) / 8) * 8; return { x, y: 0, w: Math.ceil(h * 1.4 / 8) * 8, h }; };
/** La place juste se laisse trouver. `lampe` : de si près, elle y va d'elle-même ; `vue` : d'un peu plus loin aussi, si l'on voit déjà quelqu'un ; `manteau` : il finit sans bouger de ce que l'on a composé. */
const AIMANT = { lampe: 32, vue: 66, manteau: 13 };
/** Manteau et tête, debout : hauteur en px. Le petit fait 32 px à l'échelle 1. */
const CORPS = 30.5, HAUT = 32, TAILLE = { minH: 20, maxH: 66 };
type Lu = { x: number; widthPx: number; heightPx: number };
/** au pied du tas, là où il ne cache pas le mur : le corbeau montre ce que l'on n'a pas regardé */
const PERCHOIR = { x: 352, y: 224, z: 0 };
/** Le petit fait ces quelques px hors de son manteau, vers celui qu'il cherche. Pas un de plus : la lampe le tient. */
const LAISSE = 25;
const VAISSELLE = { x: 545, y: 394 }, CUVE = G.tub;

const E = [null, { c: [255, 206, 140] as const, e: 1 }, { c: [255, 246, 214] as const, e: 1 }];
/** la flamme prise dans l'éclat : un point, une croix, une étoile */
const REFLETS = [1, 3, 5].map(r => image(r * 2 + 1, r * 2 + 1, (x, z) => { const a = Math.abs(x - r), b = Math.abs(z - r), d = Math.max(a, b), m = Math.min(a, b); if (m > 0 && (r < 5 || a !== b || a > 2)) return null; const q = E[d <= r * .4 ? 2 : 1]!; return { c: [...q.c], e: q.e }; }));

export class Porter {
  /** on voit l'homme : la lampe est à sa place, et rien ne le cache */
  pere = false;
  private vuPere = 0; private vuPetit = 0; private appel = 0; private sonne = 0; private roule = 0; private nord = 0; private t = 0;
  /** la lampe qui glisse ; le petit qui rejoint l'homme, son manteau derrière lui */
  private glisse: { x: number; y: number; t: number; T: number } | null = null; private va: { x: number; y: number; t: number; T: number; /** au mur : d'où, jusqu'où, et sa taille au départ */ x0: number; x1: number; s0: number } | null = null;
  /** l'ombre composée, quand elle est devenue quelqu'un ; depuis quand ; on l'a déjà reconnue une fois */
  private lui: Puppet | null = null; private reste: Puppet | null = null; private corps: PlacedObject[] = []; private tLui = 0; private pas = 0; /** où il était, et de combien il va, au mur */ private xLui = 0; private vLui = 0; private biais = 0; private connu = false; private lu: { cle: string; t: number; m: Lu | null } = { cle: '', t: 0, m: null };
  private balle: PlacedObject | null = null; private chien: Puppet | null = null; private tas!: PlacedObject;
  private tache: Light = { id: 'reflet', pos: { x: P.pere, y: MUR + 7, z: 30 }, radius: 27, color: [1, .84, .56], intensity: 0, flicker: .1, castsShadow: false };
  private reflet: DrawSprite = { frame: REFLETS[0]!, x: P.eclat.x, y: P.eclat.y - 1, z: 0, alpha: 0 };
  private montre = ''; private tCorbeau = 0; private fui = false;

  constructor(private w: World, chienGarde: boolean) {
    this.tas = w.addObject('tas_puits', { ...P.tas, z: 0 }); w.setPlatform('galerie', true, GALERIE, G.gallery.z);
    w.setLadder('reste', true, { x: G.ladder.x - G.ladder.half, y: 0, w: G.ladder.half * 2, h: G.gallery.z }, 'mur');
    // couchés à plat, ils ne font pas d'ombre : la première qu'on voit au mur est celle du tas
    for (const id of ['manteau', 'cerfvolant'] as const) w.addObject(id, { ...S[id]!, z: 0 }, 0, 2).castsShadow = false;
    if (chienGarde) { this.chien = w.puppet('chien', { kind: 'chien', x: 232, screenId: 'mur', anim: 'attend_assis' }); this.balle = w.addObject('balle', { x: 246, y: 214, z: 0 }, 0, 0, { pickable: false }); } else w.addObject('balle', { ...S.tete!, z: 0 });
    w.lights.push(this.tache); w.extraSprites.push(this.reflet);
    w.hotspots.push({ id: 'vaisselle', ...VAISSELLE, r: 22, enabled: true }, { id: 'cuve', x: CUVE.x, y: CUVE.y, r: 24, enabled: true });
  }

  /** Vrai quand l'homme et le petit sont au mur, chacun à sa place. */
  update(dt: number): boolean {
    this.t += dt; this.fondre(dt); this.apporter(dt); this.homme(dt); const la = this.petit(dt); this.eclat(); this.regards(dt); this.arche(dt); return la;
  }
  /** On cesse de porter : le mur redevient ce que les objets y dessinent. */
  fini() { const w = this.w; this.rendre(); this.fondre(9); for (const id of ['pere', 'petit']) w.setBelief(id, 0, PERE); w.lights.splice(w.lights.indexOf(this.tache), 1); w.extraSprites.splice(w.extraSprites.indexOf(this.reflet), 1); w.hotspots.length = 0; if (this.chien) lookAt(this.chien, null); }
  signal() { if (this.chien && this.roule >= 1) setAnim(this.chien, 'assis_ordre', { relance: true, depuis: 1.6 }) /* il est déjà assis */; }
  entendre(id: string, e: string) { if (id === 'petit' && (e === 'pas' || e === 'pas_court')) this.w.audio.sfx('step_shadow', { x: this.lui?.x ?? 0, y: MUR, gain: .4, rate: 1.3 }); }

  // ───── ce qu'on lit au mur ─────
  private get flamme() { return this.w.lantern.lit ? this.w.allLights().find(l => l.id === 'lanterne') ?? null : null; }
  /** où tombe au mur l'ombre d'un point du sol, et de combien elle grandit ; null si elle n'y tombe pas */
  private projette(o: Vec2) { const f = this.flamme, d = f ? f.pos.y - o.y : 0; if (!f || d < 8) return null; const r = (f.pos.y - MUR) / d; return { x: f.pos.x + (o.x - f.pos.x) * r, r, z: f.pos.z, biais: Math.abs(o.x - f.pos.x) / d }; }
  private get manteau() { return this.w.objects.find(o => o.model === 'manteau') ?? null; }
  private coiffe(m: PlacedObject) { return this.w.objects.find(o => o !== m && o.pos.z > 12 && Math.hypot(o.pos.x - m.pos.x, o.pos.y - m.pos.y) < 9) ?? null; }

  // ───── la lampe et l'homme ─────
  private homme(dt: number) {
    const w = this.w, l = w.lantern, posee = !l.carried && l.lit && l.pos.z < 1, d = posee ? Math.hypot(l.pos.x - P.lampe.x, l.pos.y - P.lampe.y) : 99, la = this.projette(P.tas);
    // le tas cherche sa forme dès que la flamme bouge : plus il ressemble à quelqu'un, plus son bord tremble
    const q = this.pere ? null : w.findShape('passeur', 'mur', LOIN, { loose: true, minH: 26 }), vu = q && la && Math.abs(q.x - la.x) < 24 ? q : null, k = vu ? doux(.5, .93, vu.score) : 0; this.appel += (k - this.appel) * (1 - Math.exp(-6 * dt));
    if (!posee) this.glisse = null; else if (!this.glisse && d > .01 && (d < AIMANT.lampe || (d < AIMANT.vue && vu && vu.score > .9))) { this.glisse = { x: l.pos.x, y: l.pos.y, t: 0, T: .45 + d / 60 }; if (d > 4) w.audio.sfx('lantern_swing', { ...P.lampe, gain: .7, rate: .8 }); }
    const g = this.glisse; if (g) { g.t += dt; const u = doux(0, g.T, g.t); l.pos = u < 1 ? { x: mel(g.x, P.lampe.x, u), y: mel(g.y, P.lampe.y, u), z: 0 } : { ...P.lampe, z: 0 }; if (u >= 1) this.glisse = null; }
    const lui = d < .01 && (this.pere || !!w.findShape('passeur', 'mur', PERE)); this.vuPere = lui ? this.vuPere + dt : 0; if (!lui) this.pere = false;
    if (lui && !this.pere && this.vuPere > 1) { this.pere = true; if (!w.flags.fond_cri) { w.flags.fond_cri = 1; this.crier(.5, .92); } }
    if (lui) w.setBelief('pere', .3 + .4 * doux(0, 1.4, this.vuPere), PERE, false, { reelle: this.pere });
    else if (vu && this.appel > .06) w.setBelief('pere', .1 + .55 * this.appel, { x: vu.x - vu.widthPx / 2 - 5, y: 0, w: vu.widthPx + 10, h: vu.heightPx + 8 }, false, { trouble: this.appel }); else w.setBelief('pere', 0, PERE);
    this.sonne = Math.max(0, this.sonne - dt); if (k > .8 && !lui) { if (!this.sonne) w.audio.sfx('belief_rise', { x: P.pere, y: MUR, gain: .4 }); this.sonne = 4; }
  }
  crier(gain: number, rate: number) { const c = this.w.crowAt ?? { x: 420, y: 60 }; this.w.audio.sfx('crow', { x: c.x, y: c.y, gain, rate }); }
  /** L'éclat planté là prend la flamme quand elle passe, et la renvoie sur le mur. Comme dans un miroir, le reflet va contre elle ; il n'arrive sur l'homme que si elle arrive sur l'éclat. */
  private eclat() {
    const f = this.flamme, dx = f ? f.pos.x - P.eclat.x : 999, dy = f ? f.pos.y - P.eclat.y : 999, d = Math.hypot(dx, dy), k = (1 - doux(60, 230, d)) * doux(3, 16, d), feu = .5 + .5 * Math.sin((dx * .34 + dy * .21) * 1.7);
    const c = this.tache; c.pos.x = P.pere - dx * .9; c.pos.z = serre(30 + dy * .25, 12, 74); c.intensity = c.pos.x > 150 && c.pos.x < 610 ? .85 * k * (1 - doux(110, 190, d)) * (.75 + .25 * feu) : 0;
    const n = k * (.45 + .55 * feu); this.reflet.frame = REFLETS[n > .62 ? 2 : n > .3 ? 1 : 0]!; this.reflet.alpha = n > .06 ? 1 : 0; this.reflet.z = -REFLETS.indexOf(this.reflet.frame) * 2;
  }

  // ───── le petit ─────
  private petit(dt: number): boolean {
    const w = this.w, m = this.manteau, tete = m && w.held !== m ? this.coiffe(m) : null, dire = (k: number, x = 0, larg = 0, h = 0) => { w.setBelief('petit', k, { x: x - larg / 2 - 4, y: 0, w: larg + 8, h: h + 6 }, false, { reelle: this.connu }); };
    if (!m || !tete || w.held === tete) { this.rendre(true); this.connu = false; this.vuPetit = 0; dire(0); return false; }
    if (this.va) { this.rejoindre(dt, m, tete); return false; }
    const loin = Math.hypot(P.enfant.x - m.pos.x, P.enfant.y - m.pos.y);
    // dès que l'homme est là, le petit qu'on a déjà vu court à lui, d'où qu'il soit
    if (this.connu && this.pere && (this.lui || loin > AIMANT.manteau)) { this.naitre(m); const x1 = this.projette(P.enfant)!.x, x0 = this.lui!.x; this.va = { x: m.pos.x, y: m.pos.y, t: 0, T: Math.max(.6, loin / 88, Math.abs(x1 - x0) / 58), x0, x1, s0: this.lui!.scale }; setAnim(this.lui!, 'court'); lookAt(this.lui!, null); w.audio.sfx('cape', { ...m.pos, gain: .8, rate: .8 }); dire(0); return false; }
    if (this.lui) { if (!this.suivre(m)) this.rendre(true); else { this.chercher(dt); dire(.45, this.lui.x, 20, this.lui.scale * HAUT); return false; } }
    const ici = this.projette(m.pos), r = ici && (this.pere && loin < AIMANT.manteau ? PETIT : cadre(ici)), vu = r && (w.findShape('enfant', 'mur', r, { strict: .8, ...TAILLE }) ?? this.isole(m, tete, r));
    this.vuPetit = vu ? this.vuPetit + dt : 0; if (vu) dire(.3 + .5 * doux(0, .8, this.vuPetit), vu.x, vu.widthPx, vu.heightPx); else dire(0);
    if (this.vuPetit <= .35) return false;
    if (this.pere && loin < AIMANT.manteau) { this.caler(dt, m, tete); return this.vuPetit >= 1.1 && loin < .3 && !w.held; }
    if (!this.connu) w.audio.sfx('belief_lock', { x: vu!.x, y: MUR, gain: .4, rate: 1.15 }); this.connu = true; if (!this.pere && this.vuPetit > .5) this.naitre(m); return false;
  }
  /** Le cerf-volant contre son épaule, le tas juste derrière : l'image est la bonne quand même. On relit le manteau et la tête sans leurs voisins, tant que ceux-ci n'en couvrent pas l'essentiel. Quand l'homme est là, une ombre étirée par le biais de la lampe suffit : c'est lui qui le reconnaît. */
  private isole(m: PlacedObject, tete: PlacedObject, r: Rect): Lu | null {
    const f = this.flamme!, cle = [+this.pere, f.pos.x, f.pos.y, f.pos.z, m.pos.x, m.pos.y, m.yaw, m.flip, tete.pos.x, tete.pos.y, this.w.objects.length].map(v => Math.round(v * 2)).join(); if (cle === this.lu.cle) return this.lu.m;
    if (this.t < this.lu.t) return null; const cible = { kind: 'wall' as const, y: MUR, rect: r }, lui = castMask({ light: f, objects: [m, tete], occluders: FOND.occluders, target: cible, cell: 2 }), q = matchShape(lui, 'enfant', 2, this.pere && !m.flip ? { strict: .4, minH: 16, maxH: 108 } : { strict: .9, ...TAILLE });
    const autres = q && castMask({ light: f, objects: this.w.objects.filter(o => o !== m && o !== tete && o.castsShadow), occluders: [], target: cible, cell: 2 }); let n = 0, couvert = 0; if (autres) lui.bits.forEach((b, i) => { if (b) { n++; couvert += autres.bits[i]! ? 1 : 0; } });
    this.lu = { cle, t: this.t + .1, m: q && (this.pere || couvert < n * .6) ? { x: r.x + q.x, widthPx: q.widthPx, heightPx: q.heightPx } : null }; return this.lu.m;
  }
  /** Il rejoint sa place, et ce qu'il porte avec lui : les derniers pixels. */
  private caler(dt: number, m: PlacedObject, tete: PlacedObject) { const u = Math.hypot(P.enfant.x - m.pos.x, P.enfant.y - m.pos.y) < .3 ? 1 : 1 - Math.exp(-6 * dt); for (const o of [m, tete]) { o.pos.x += (P.enfant.x - o.pos.x) * u; o.pos.y += (P.enfant.y - o.pos.y) * u; o.pos.z += ((o === m ? 0 : P.tete) - o.pos.z) * u; } }
  /** Ce qu'on a composé devient quelqu'un : la marionnette prend la place de l'ombre, à sa taille. */
  private naitre(m: PlacedObject) {
    if (this.lui) return; const q = this.projette(m.pos); this.lui = this.w.puppet('petit', { kind: 'enfant', x: serre(q?.x ?? m.pos.x, 156, 606), screenId: 'mur', anim: 'ecoute', facing: P.pere < (q?.x ?? m.pos.x) ? -1 : 1, scale: 33 / HAUT }); this.tLui = this.pas = this.vLui = 0;
    this.corps = [m, this.coiffe(m)!]; for (const o of this.corps) o.auSol = true; this.suivre(m);
  }
  /** Il n'y a plus que des objets : leur ombre revient, et ce qu'il était s'y fond. `defait` : on a défait l'image, il coule à ses pieds pendant qu'elle remonte ; sinon elle est déjà la sienne, au pixel près, et rien ne doit bouger. */
  private rendre(defait = false) { if (!this.lui) return; const P = this.w.puppets; P.delete('petit'); P.set('reste', this.reste = this.lui); this.lui = this.va = null; if (defait) { this.reste.coule = true; this.w.run(remonter(this.corps, .5)); } else for (const o of this.corps) o.auSol = false; }
  private fondre(dt: number) { const r = this.reste; if (!r) return; r.alpha -= dt / .4; if (r.alpha <= 0) { this.w.removePuppet('reste'); this.reste = null; } }
  private taille(o: Vec2) { const q = this.projette(o); return q ? (q.z + (CORPS - q.z) * q.r) / HAUT : 33 / HAUT; }
  /** Il reste l'ombre de son manteau : la lampe le déplace et le grandit. Faux quand elle ne dessine plus rien de crédible. */
  private suivre(m: PlacedObject): boolean {
    const q = this.projette(m.pos), p = this.lui!; if (!q) return false; const h = q.z + (CORPS - q.z) * q.r; if (q.x < 154 || q.x > 608 || h < 18 || h > 78 || q.biais > 1.6) return false; this.biais = q.biais;
    p.x = q.x + this.pas; p.scale = h / HAUT; return true;
  }
  /** Il cherche quelqu'un : il se tourne vers l'ombre du tas, sort de derrière son manteau, et tend la main là où il devrait y en avoir une autre. */
  private chercher(dt: number) {
    const p = this.lui!, x0 = p.x - this.pas, x = this.projette(P.tas)?.x ?? P.pere, sens = x < x0 ? -1 : 1, reste = 1 - doux(.6, 1.2, this.biais), va = reste * sens * Math.min(LAISSE, Math.max(0, Math.abs(x - x0) - 26)), avant = this.tLui; this.tLui += dt;
    // la lampe s'éloigne, son manteau ne va plus dessiner personne : il court se remettre dessous
    const pas = (reste < 1 ? 78 : 24) * dt; if (this.tLui > 1.4) this.pas += serre(va - this.pas, -pas, pas); p.x = x0 + this.pas;
    // la lampe bouge, son ombre avec elle : il ne glisse pas au bout de son manteau, ce sont ses pas
    const T = PUPPET_ANIMS.enfant, a = p.anim, v = dt > 0 && avant > 0 ? (p.x - this.xLui) / dt : 0; this.vLui += (v - this.vLui) * (1 - Math.exp(-9 * dt)); this.xLui = p.x; const vite = Math.abs(this.vLui), anim = vite > (a === 'marche' || a === 'court' ? 5 : 10) ? (vite > (a === 'court' ? 36 : 48) ? 'court' : 'marche') : this.tLui > 1.4 ? 'cherche_main' : 'ecoute';
    if (a !== anim) setAnim(p, anim); const marche = T[anim]!.vitesse; p.allure = marche ? serre(vite / (marche * p.scale), .3, 2.4) : 1; if (marche) p.facing = this.vLui < 0 ? -1 : 1; else if (this.tLui >= .5) p.facing = sens; lookAt(p, { x: p.x + 26 * sens, z: 36 });
  }
  private rejoindre(dt: number, m: PlacedObject, tete: PlacedObject) {
    const v = this.va!, p = this.lui!, w = this.w; if (!this.pere) { this.va = null; this.tLui = 0; p.allure = 1; setAnim(p, 'ecoute'); return; }
    const avant = v.t; v.t += dt; const u = doux(0, v.T, v.t), x = p.x; this.pas *= Math.max(0, 1 - 5 * dt); for (const o of [m, tete]) { o.pos.x = mel(v.x, P.enfant.x, u); o.pos.y = mel(v.y, P.enfant.y, u); const z = o === m ? 0 : P.tete; o.pos.z = z + Math.max(0, o.pos.z - z) * (1 - u); }
    // au mur il court pour lui-même : l'ombre du manteau, étirée par le biais de la lampe, sauterait
    p.x = mel(v.x0, v.x1, u); p.scale = mel(v.s0, this.taille(P.enfant), u); if (Math.abs(p.x - x) > .05) p.facing = p.x < x ? -1 : 1; if (dt > 0) p.allure = serre(Math.abs(p.x - x) / dt / (PUPPET_ANIMS.enfant.court!.vitesse! * p.scale), .3, 1.3); // ses pas font vraiment ce chemin
    if (u < 1) { if (Math.floor(v.t / .22) > Math.floor(avant / .22)) w.burst('dust', { x: m.pos.x, y: m.pos.y, z: 1 }, 2); return; }
    if (avant < v.T) { p.facing = -1; p.allure = 1; setAnim(p, 'debout', { fondu: .2 }); lookAt(p, { x: P.pere, z: 34 }); w.audio.sfx('item_put', { ...m.pos, gain: .4 }); }
    if (v.t > v.T + .6) { this.rendre(); this.vuPetit = .36; }
  }

  // ───── ceux qui regardent ─────
  /** S'il avait gardé sa balle, c'est lui qui l'apporte : il trotte le long du mur, elle roule devant lui jusqu'au tas. */
  private apporter(dt: number) {
    const w = this.w, { chien, balle } = this; if (!chien || !balle) return; const p = w.player; if (!this.roule && (p.z > 4 || Math.hypot(p.pos.x - 300, p.pos.y - 240) > 130)) return;
    if (!this.roule) { setAnim(chien, 'trotte'); chien.allure = 74 / 2.6 / PUPPET_ANIMS.chien.trotte!.vitesse!; chien.facing = 1; w.audio.sfx('dog_happy', { x: chien.x, y: MUR, gain: .6 }); }
    const r = this.roule = Math.min(1, this.roule + dt / 2.6), x = 246 + 78 * (1 - (1 - r) ** 1.8); balle.yaw = Math.floor((x - 246) / 3) % 16; balle.pos.x = x; balle.pos.y = 214 + 12 * (1 - (1 - r) ** 1.8); chien.x = 232 + 74 * r;
    if (r >= 1) { chien.allure = 1; setAnim(chien, 'assied'); w.removeObject(balle.uid); w.addObject('balle', balle.pos, balle.yaw); this.balle = null; }
  }
  /** Le chien et le corbeau fixent ce qui manque : le tas tant qu'on ne voit pas l'homme, puis le petit manteau. */
  private regards(dt: number) {
    const w = this.w, m = this.manteau, quoi = !this.pere || !m ? 'tas' : 'manteau', la: Vec2 = quoi === 'tas' ? P.tas : m!.pos, c = this.chien;
    if (c && this.roule >= 1) { if (c.anim === 'assied' && c.animTime >= PUPPET_ANIMS.chien.assied!.duree) setAnim(c, 'attend_assis'); const x = this.projette(la)?.x ?? la.x; if (Math.abs(x - c.x) > 10) c.facing = x < c.x ? -1 : 1; lookAt(c, { x, z: quoi === 'tas' ? 20 : 6 }); }
    // le petit seul au mur : il va se poser au pied du tas ; si on l'en chasse, il reprend son pilier
    const ou = this.connu && !this.pere && !this.fui ? PERCHOIR : { ...S.corbeau!, z: G.butL.z1 }, cle = `${quoi}|${Math.round(la.x / 6)}|${ou.x}`; this.tCorbeau += dt;
    if (!w.crowAlive) { if (ou === PERCHOIR) this.fui = true; if (this.tCorbeau > 2.4) { w.crow(ou, { z: ou.z, seconds: 1e4, stare: { ...la } }); this.montre = cle; this.tCorbeau = 0; } return; }
    if (cle === this.montre || this.tCorbeau < 2.4) return; const at = w.crowAt!, sur = Math.hypot(at.x - ou.x, at.y - ou.y) < 4; if (!this.montre || sur || ou === PERCHOIR) { w.crow(ou, { z: ou.z, seconds: 1e4, stare: { ...la }, ...(sur ? { perched: true } : { hop: true }) }); this.tCorbeau = sur ? 2.4 : 0; }
    this.montre = cle;
  }
  /** On ne repart pas sans lui : devant l'arche, il s'arrête, et se retourne vers ce qu'on laisse. */
  private arche(dt: number) {
    const w = this.w, p = w.player; if (p.z < G.gallery.z - 1 || p.frozen) { this.nord = 0; return; }
    this.nord = p.pos.y < GALERIE.y + 3 && w.input.move.y < -.4 ? this.nord + dt : 0; if (this.nord < .5) return; this.nord = 0; const m = this.manteau ?? this.tas;
    w.run((function* (): Script { p.frozen = true; p.vel = { x: 0, y: 0 }; p.facing = 'n'; p.anim = 'refuse'; w.audio.sfx('cape', p.pos); yield .7; p.anim = null; p.facing = 's'; w.camera.focus = { x: (m.pos.x + P.tas.x) / 2, y: 150 }; yield 2; w.camera.focus = null; yield .5; p.frozen = false; })());
  }
  /** La pile d'assiettes, la cuve : une chose qu'on touche répond, une fois, et c'est tout. */
  utiliser(id: string) {
    const w = this.w, p = w.player, chien = this.chien; if (id !== 'vaisselle' && id !== 'cuve') return; const at = id === 'cuve' ? CUVE : VAISSELLE;
    w.run((function* (): Script {
      p.frozen = true; p.facing = Math.abs(at.x - p.pos.x) > Math.abs(at.y - p.pos.y) ? (at.x < p.pos.x ? 'w' : 'e') : at.y < p.pos.y ? 'n' : 's'; p.anim = 'kneel'; yield .55;
      if (id === 'cuve') { w.audio.sfx('drip', { ...at, gain: .8 }); w.burst('drop', { x: at.x, y: at.y + 2, z: 13 }, 5); yield .5; w.audio.sfx('drip', { ...at, gain: .35, rate: .8 }); }
      else { w.audio.sfx('spoon', { ...at, gain: .5 }); yield .34; w.audio.sfx('spoon', { ...at, gain: .3, rate: 1.12 }); w.burst('dust', { ...at, z: 13 }, 3); if (chien) setAnim(chien, 'regarde_haut', { depuis: 2.6, fondu: .25 }); }
      yield .5; p.anim = null; p.frozen = false; if (chien && id === 'vaisselle') { yield 1.6; setAnim(chien, 'attend_assis'); }
    })());
  }
}
