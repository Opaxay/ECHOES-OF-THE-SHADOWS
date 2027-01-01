/**
 * LA CHAMBRE. Celui à l'oiseau nous a couché à la place de quelqu'un. Tant que ce lit est vide il revient nous y mettre ; plein, il s'agenouille à sa tête, et nous sommes libres.
 * On ne meurt pas ici, et rien ne s'y perd : ce qu'on a posé reste où on l'a posé. Vérité et solution : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 1.
 * Il ne voit pas : il sonne, et son bruit est une lampe. Ce qu'il apprend, on le voit en même temps que lui, en ombre sur l'enduit au-dessus du lit. Ces ombres sont celles du moteur, rien n'est dessiné.
 */
import { CHEVET as C } from '../art/chevet';
import type { DrawSprite, Light, Occluder, Vec2 } from '../core/types';
import { glas } from '../world/oiseau';
import type { Script, Watcher, World } from './api';
import { smooth } from '../world/geom';
import { CREUX, TRAVERSIN } from './dortoir.dessins';
import { Dormeurs, HEURE } from './dortoir.dormeurs';
import { ACTEUR, drapLisse } from '../art/gestes';
import { Gestes } from './dortoir.gestes';
import { MainSurElle } from './dortoir.main';
import { DORTOIR, DORTOIR_SPRITES as SPRITES, PLAN as P } from './dortoir.room';
import { effleurer, marcher } from './geants';
import type { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';
import { chemin, CORPS, suivre } from './voie';

/** Quand il a fini de border, s. */
const BORDE = (C.n.borde - 1) / C.fps;
const PAS = 1 / 60, L = P.petitLit, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Où l'on se tient pour toucher à l'oreiller, à la couverture, au traversin sur le grand lit ; où tombe ce qu'on avait dans les bras quand il nous recouche. */
const PLACE = { oreiller: { x: L.x0 + 17, y: L.y1 + 8 }, laine: { x: 128, y: 1118 }, grand: { x: 380, y: 1168 }, tombe: { x: 152, y: 1152 }, roule: { x: 134, y: 1126 }, /** contre le montant du seuil, du côté où il ne passe pas */ montant: { x: 368, y: 1080 } } as const;
const OREILLER: Vec2 = { x: P.chevet.x + C.oreiller.x, y: P.chevet.y + C.oreiller.y }, COUVERTURE = SPRITES.couverture.at;
/** Où passe le seuil ; à quelle distance du dormeur agenouillé un pas le fait remuer, px ; combien de temps, s. */
const SEUIL = P.cloison.y - 13, SENT = { r: 62, s: .4 };
/** D'où vient le fil froid sur les deux dormeurs, compté de leurs pieds, px. */
const CIEL = { dx: 22, dy: -18, z: 104, force: .95, marche: 1.25 }, ciel = (id: string, radius: number): Light => ({ id, pos: { x: 0, y: 0, z: CIEL.z }, radius, color: [.4, .62, 1], intensity: CIEL.force, flicker: 0, castsShadow: false, lointaine: true }), planer = (l: Light, q: Vec2) => { l.pos.x = q.x + CIEL.dx; l.pos.y = q.y + CIEL.dy; };
/** Où il se met pour sonner, devant le lit de celui d'à côté, puis devant le petit ; et d'où part le bruit. Chaque ombre tombe sur l'enduit au-dessus du lit qu'elle raconte : un homme ; puis un lit, et personne. */
const ICI = { voisin: { x: 372, y: 1184 }, coupVoisin: { x: 392, y: 1176, z: 22 }, lit: { x: 48, y: 1147 }, coupLit: { x: 72, y: 1134, z: 6 } } as const;
/** Le coup vu comme une lumière : sa couleur, sa portée ; il s'ouvre, tient, et meurt, s. Tenu longtemps : c'est l'image qu'on doit lire. */
const ONDE = { color: [.62, .9, 1] as [number, number, number], r: 330, ouvre: .22, tient: 2.7, meurt: .9, force: 1.75 };
/** Ce qui arrête son bruit, posé là seulement le temps du coup : le profil du petit lit ; celui de quelqu'un sous la couverture, des épaules aux pieds (la petite cloche fait la tête, elle a déjà son ombre) ; et la cloche de l'homme debout, que le coeur ne donne que comme une colonne. */
const boite = (x0: number, y0: number, x1: number, y1: number, z1: number): Occluder => ({ kind: 'box', x0, x1, y0, y1, z0: 0, z1, noSupport: true }), MI = L.y0 + 10, tranche = (x0: number, x1: number, z1: number) => boite(x0, MI - 1, x1, MI + 1, z1);
const LIT = [tranche(L.x0 + 3, L.x1 - 3, L.h), tranche(L.x0, L.x0 + 3, L.chevet), tranche(L.x1 - 3, L.x1, L.pied)];
const BOSSE = [[79, 81, 5], [81, 83, 8], [83, 90, 10], [90, 96, 9], [96, 101, 7.5], [101, 105, 6.5], [105, 110, 8], [110, 112, 6]].map(([a, b, z]) => tranche(a!, b!, L.h + z!));
const VOISIN: Occluder[] = [[12.5, 40, 45], [11, 45, 52], [8.5, 52, 58], [5, 58, 64]].map(([r, z0, z1]) => ({ kind: 'cyl', x: P.voisin.x - 5, y: P.voisin.y, r: r!, z0: z0!, z1: z1!, noSupport: true }));

/** Il nous touche toujours avant de nous recoucher : coincés entre deux meubles, nous reculons jusqu'à tant de px pour qu'il ait la place. Et l'on ne sort du lit qu'une fois lui à trois ou quatre mètres de l'endroit où l'on pose les pieds, px. */
const CEDE = 96, METRES = 100, LEVE = DORTOIR.spawn.leve!;

export interface Salle { heure: { marche: boolean; reste: number; couvert: number }; /** aucune scène ne tient le héros */ libre(): boolean; tient(oui: boolean): void; /** le recoucher, l'image au noir */ border(): void; debout(vite: boolean): Script; /** la couverture, une image de SPRITES.couverture */ drap(i: number): void; cloche(): PetiteCloche }

export class Chambre {
  readonly oiseau: Watcher; readonly voisins: Dormeurs; private voisin: Watcher; /** un reste de ciel au-dessus et derrière chacun des deux : un fil froid sur le bronze et l'épaule, même quand tout passe au gris. Moitié moins fort sur celui qui dort que sur celui qui marche, et plus court : il ne traîne pas une lueur sur les murs */ private ciels = [ciel('ciel_voisin', 138), ciel('ciel_oiseau', 104)] as const;
  /** où est le traversin */ traversin: 'grand' | 'bras' | 'sol' | 'lit' = 'grand';
  private s: DrawSprite = { frame: TRAVERSIN.pose, ...P.traversin }; private ou: Vec2 = { ...PLACE.tombe }; private creux: DrawSprite = { frame: CREUX, x: OREILLER.x, y: OREILLER.y - 3, z: C.tete - 3 };
  /** ce qu'on laisse sous sa main en reprenant la cloche */ private tete: DrawSprite = { frame: TRAVERSIN.tete, x: OREILLER.x, y: OREILLER.y, z: C.tete - 2, alpha: 0 };
  private bruit = 0; /** ce qu'il a trouvé la dernière fois : le même lit, il ne le resonne pas */ private su = ''; private alerte = 0; private part: (() => void) | null = null;
  /** ses gestes, d'un seul mouvement */ private jeu: Gestes; /** sa main quitte la petite cloche quand l'heure sonne */ private main: MainSurElle;
  constructor(private w: World, private o: Salle) {
    const f = w.flags, v = this.oiseau = { id: 'oiseau', pos: { ...P.guette }, facing: 1, state: 'dort', path: [{ ...P.guette }], speed: 48, hearing: 1, heat: 0, target: null, anim: 'dort_debout', animTime: 1.3, standing: true, cap: 0, oiseau: true }; w.watchers.push(v);
    this.voisins = new Dormeurs(w, (a, b) => Math.abs(a.y - b.y) < 90 && b.y > P.cloison.y - P.cloison.ep); [this.voisin] = this.voisins.ajouter({ id: 'voisin', ...P.voisin, cap: Math.PI }) as [Watcher]; w.lights.push(...this.ciels); this.voisins.guet = true;
    this.jeu = new Gestes(w, v); this.jeu.son = this.pas;
    this.main = new MainSurElle({ w, v, heure: o.heure, oreiller: OREILLER, tete: C.tete, son: (q, at, g, r) => { this.son(q, at, g, r); }, approcher: () => this.aller(PLACE.oreiller, 'n'), reculer: px => this.reculer(px),
      prendre: () => { o.cloche().enlever(); w.player.hasHelmet = true; }, tirer: (dx, dz) => { const q = w.objects.find(k => k.model === 'cloche_petite'); if (q && this.surOreiller) { q.pos.x = OREILLER.x + dx; q.pos.z = C.tete + dz; } } });
    w.extraSprites.push(this.s, this.creux, this.tete); w.hotspots.push({ id: 'traversin', x: P.traversin.x - 6, y: P.traversin.y + 8, r: 30, enabled: true, hint: true }, { id: 'petit_lit', x: 96, y: L.y1 + 4, r: 34, enabled: false, hint: true }, { id: 'oreiller', ...PLACE.oreiller, r: 26, enabled: false, hint: true });
    if (f.dortoir_lit) { this.traversin = 'lit'; this.agenouille(); if (f.dortoir_lit === 1) this.coucherCloche(); } o.drap(f.dortoir_lit ? 0 : 1);
  }
  get plein() { return this.traversin === 'lit' && this.surOreiller; }
  /** le lit est rempli, et il l'a accepté */ get fini() { return !!this.w.flags.dortoir_lit; }
  get surOreiller() { const at = this.o.cloche().at; return !!at && at.y < L.y1; }
  /** ce qu'on ressent quand sa main se referme sur la nôtre, 0..1 */ get angoisse() { return this.main.angoisse; }
  private coucherCloche() { this.w.player.hasHelmet = false; this.o.cloche().poser(OREILLER, C.tete, PLACE.oreiller); }
  private agenouille() { const v = this.oiseau; v.pos = { ...P.chevet }; v.state = 'script'; v.cap = C.cap; v.anim = 'chevet_veille'; v.animTime = 0; }
  private son(id: Parameters<World['audio']['sfx']>[0], at: Vec2, gain: number, rate = 1) { this.w.audio.sfx(id, { x: at.x, y: at.y, gain, rate }); }

  // ───── ce qu'on fait ─────
  onUse(id: string): boolean {
    if (id === 'traversin') { this.w.run(this.prendre()); return true; }
    if (id === 'petit_lit') { this.w.run(this.traversin === 'bras' ? this.remplir() : this.coiffer()); return true; }
    if (id === 'oreiller') { this.w.run(this.reprendre()); return true; } return false;
  }
  private *aller(but: Vec2, face: 'n' | 's' | 'e' | 'w'): Script {
    const p = this.w.player, l = chemin(this.w, p.pos, but, CORPS.heros - 1); if (l) { p.anim = 'walk'; yield* suivre(p, l, 80, c => { const x = Math.cos(c), y = Math.sin(c); p.facing = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n'; }); } p.anim = null; p.facing = face;
  }
  private *prendre(): Script {
    const p = this.w.player; this.o.tient(true); p.vel.x = p.vel.y = 0; if (this.traversin === 'grand') yield* this.aller(PLACE.grand, 'n'); else p.facing = Math.abs(this.ou.x - p.pos.x) > Math.abs(this.ou.y - p.pos.y) ? (this.ou.x > p.pos.x ? 'e' : 'w') : this.ou.y > p.pos.y ? 's' : 'n';
    const haut = this.traversin === 'grand'; p.anim = haut ? 'pick_haut' : 'pick'; yield haut ? .64 : .34; this.traversin = 'bras'; this.son('sheet_off', p.pos, .5, .9); yield .3; p.charge = true; p.anim = null; this.o.tient(false);
  }
  /** Sous la couverture, tirée comme on peut, d'une main : elle garde la bosse. La remonter jusqu'au menton, ce n'est pas à nous de le faire. */
  private *remplir(): Script {
    const p = this.w.player; this.o.tient(true); p.vel.x = p.vel.y = 0; yield* this.aller({ x: Math.max(74, Math.min(108, p.pos.x)), y: L.y1 + 8 }, 'n'); p.anim = 'place_haut'; yield .6; this.traversin = 'lit'; this.o.drap(2); this.son('sheet_on', COUVERTURE, .5, .9); yield .5; p.charge = false; p.anim = null; this.o.tient(false);
  }
  /** Sur l'oreiller, là où serait une tête. */
  private *coiffer(): Script {
    const p = this.w.player; this.o.tient(true); p.vel.x = p.vel.y = 0; p.helmet = false; yield* this.aller(PLACE.oreiller, 'n'); p.anim = 'place_haut'; yield .6; this.coucherCloche(); this.son('bell', OREILLER, .16, 1.6); yield .5; p.anim = null; this.o.tient(false);
  }
  /** Elle est sous sa main, sauf quand l'heure la lui fait lever. À découvert, il la serre, et l'on recule d'un pas. */
  private *reprendre(): Script {
    const w = this.w, p = w.player, garde = w.flags.dortoir_lit === 1; this.o.tient(true); p.vel.x = p.vel.y = 0;
    if (garde) { const moi = this; yield* this.main.reprendre(function* () { yield* moi.remonter(); }); p.anim = null; this.o.tient(false); return; }
    yield* this.aller(PLACE.oreiller, 'n'); p.anim = 'pick_haut'; yield .64; this.son('item_take', OREILLER, .7); this.o.cloche().enlever(); p.hasHelmet = true; yield .4; p.anim = null; this.o.tient(false);
  }
  /** Sa main se refermait sur rien, et il ne s'en apercevait pas : à la place de la cloche on remonte le bout du traversin, et c'est lui qu'il caresse. */
  private *remonter(): Script { this.w.player.anim = 'place_haut'; yield .45; this.w.flags.dortoir_lit = 2; this.son('sheet_on', OREILLER, .4, 1.15); yield .45; }
  /** Un pas en arrière, sans la quitter des yeux. */
  private *reculer(px: number): Script { const p = this.w.player, q = { x: p.pos.x + 2, y: p.pos.y + px }; p.anim = 'walk'; if (chemin(this.w, p.pos, q, CORPS.heros)) yield* suivre(p, [q], 60); p.anim = null; p.facing = 'n'; }

  /** Il serre ce qu'il tient : c'est sous sa main qu'elle tinte. */
  serrer() { const v = this.oiseau; if (v.anim === 'chevet_veille') { v.anim = 'chevet_serre'; v.animTime = 0; } }
  /** Notre clochette, d'ici : le voisin remue ; celui qui veille serre ce qu'il tient. */
  entendre() { this.serrer(); if (this.voisin.state === 'dort' && this.voisin.anim === 'dort_debout') this.voisins.remuer(this.voisin); }

  // ───── ce qu'il fait ─────
  /** À la fin de la capture : il finit de nous border, se relève, et passe de l'autre côté du mur. Ses pas s'arrêtent là, tout près. */
  *border(): Script {
    yield .9; yield* this.jeu.jouer('chevet_borde', P.chevet, BORDE, C.drap.monte); yield* this.sEnAller();
  }
  private pas = (at: Vec2) => { this.son('watcher_step', at, ACTEUR.bruit.pas); };
  /** Il a fini de border : il se relève, et passe de l'autre côté du mur. */
  private *sEnAller(): Script { const j = this.jeu, v = this.oiseau; yield* j.jouer('chevet_quitte', P.chevet, ACTEUR.quitte); const o = j.sortieLit(P.chevet); yield* j.marcher(o, j.route(o.at, P.guette), null, this.pas); j.rendre(); v.cap = 0; v.anim = 'idle'; yield .5; v.state = 'dort'; v.anim = 'dort_debout'; v.animTime = .5; }
  /** Il s'incline, son coup part, il respire en bas tant que le mur répond, et il se relève dès que la lueur s'en va. */
  private *incliner(clip: string, ancre: Vec2, coup: Script): Script {
    const j = this.jeu, S = ACTEUR.salut, w = this.w; let fini = false, haut = 0; w.run((function* (): Script { yield S.sonne; yield* coup; fini = true; })()); yield* j.jouer(clip, ancre, S.bas);
    yield* j.jouer('chevet_tient', ancre, 0, 0, () => { const k = w.lights.find(q => q.id === 'glas')?.intensity ?? 0, meurt = k < haut * .97; haut = Math.max(haut, k); return meurt || fini; });
  }
  /** Du seuil au petit lit : le voisin d'abord s'il compte, puis le lit, puis à genoux. */
  private *compter(compte: boolean, etat: string): Script {
    const j = this.jeu, w = this.w, p = w.player, A = ACTEUR, nous = [{ ...p.pos, r: 20 }]; let de = null as ReturnType<Gestes['sortieLit']> | null;
    if (compte) { const a = j.ancre(ICI.voisin), e = j.entreeVoisin(a); yield* j.marcher(null, j.route(this.oiseau.pos, e.at, [{ ...PLACE.montant, r: 20 }]), e, this.pas); p.facing = 's'; yield* this.incliner('chevet_salut_v', a, this.sonner(ICI.coupVoisin, ICI.coupVoisin.z, VOISIN, 1.3)); yield* j.jouer('chevet_tourne', a, A.tourne); de = j.sortieVoisin(a); }
    const e = j.entreeLit(P.chevet); yield* j.marcher(de, j.route(this.oiseau.pos, e.at, nous), e, this.pas); p.facing = 's'; yield* this.incliner('chevet_salut', P.chevet, this.sonner(ICI.coupLit, ICI.coupLit.z, this.traversin === 'lit' ? [...LIT, ...BOSSE] : LIT, ONDE.tient)); this.su = etat; w.flags.vu_vide = 1;
    this.oiseau.cap = C.cap; yield* j.jouer('chevet_vient', P.chevet, A.vient); if (this.plein) { yield* this.veiller(); return; }
    let t = 0; const sons = w.run((function* (o: Chambre): Script { for (;;) { const v = o.oiseau; if (v.anim === 'chevet_tate') { if (A.tate.some(s => t < s && v.animTime >= s)) { const c = o.surOreiller && t < A.tate[1]; o.son(c ? 'bell' : 'touch', OREILLER, c ? .3 : A.bruit.main, c ? 1.2 : A.bruit.grave); }; t = v.animTime; } yield 0; } })(this)); yield* j.jouer('chevet_tate', P.chevet, A.cherche); sons();
    yield* j.jouer('chevet_part', P.chevet, A.part); yield* this.recoucher(false);
  }
  /** Il s'en va pendant qu'on est encore au lit : une scène qui commence l'interrompt là où il est. */
  /** Il s'en va, et il passe devant l'enduit : rien ne peut encore s'y montrer. */
  get devant() { const v = this.oiseau; return v.state === 'script' && !this.w.flags.dortoir_lit && v.pos.y > P.cloison.y - P.cloison.ep; }
  /** il est assez loin pour qu'on sorte du lit */ get parti() { const v = this.oiseau; return v.state === 'dort' || loin(v.pos, LEVE) > METRES; }
  lancer(q: Script) { this.part?.(); this.part = this.w.run(q); }

  /** Son bruit, et ce qu'il découpe. `quoi` : ce qui est là pour l'arrêter, en plus des murs. */
  private *sonner(at: Vec2, z: number, quoi: readonly Occluder[], tient: number): Script {
    const w = this.w, l: Light = { id: 'glas', pos: { ...at, z }, radius: 20, color: ONDE.color, intensity: 0, flicker: 0, castsShadow: true, vive: true }; quoi.forEach((q, i) => { w.setBlock('coup' + i, q); }); w.lights.push(l); w.ping({ ...at, z }, 1); glas(w, at);
    try { yield* pendant(ONDE.ouvre, k => { l.radius = 20 + (ONDE.r - 20) * k; l.intensity = ONDE.force * k; }); yield tient; yield* pendant(ONDE.meurt, k => { l.intensity = ONDE.force * (1 - k) * (1 - k); }); } finally { w.lights = w.lights.filter(q => q !== l); quoi.forEach((_, i) => { w.setBlock('coup' + i, null); }); }
  }
  /** Resté au milieu du seuil, on se faisait marcher dessus : son corps passait devant le nôtre. On l'entend se lever, on se range contre le montant, et on le regarde passer. */
  private *ranger(): Script {
    const p = this.w.player, la = PLACE.montant, l = p.pos.x < la.x - 6 ? chemin(this.w, p.pos, la, CORPS.heros - 1) : null; if (l) { p.anim = 'walk'; yield* suivre(p, l, 84, c => { p.facing = Math.cos(c) > 0 ? 'e' : 'w'; }); p.anim = null; } p.facing = 'w';
  }
  /**
   * On a passé le seuil, ou l'on a réveillé le voisin. Un coup derrière le mur : c'est lui. La première fois il compte les siens : l'ombre d'un homme sur le mur, puis celle d'un lit, plate.
   * `appele` : on a fait du bruit, il vient droit sur nous.
   */
  *revient(appele = false): Script {
    const w = this.w, p = w.player, v = this.oiseau, f = w.flags, etat = (this.traversin === 'lit' ? 't' : '') + (this.surOreiller ? 'c' : ''), sonne = !appele && (!f.vu_vide || etat !== this.su), compte = sonne && !f.vu_vide; this.o.tient(true); p.vel.x = p.vel.y = 0; p.helmet = false; this.o.heure.marche = false; this.part?.(); this.part = null;
    v.state = 'script'; v.cap ??= 0; v.anim = 'reveil_debout'; v.animTime = 0; yield .45; w.camera.focus = { x: 240, y: P.h - 135 }; if (sonne) w.run(this.ranger()); else p.facing = 'w'; yield 1.15;
    if (sonne) yield* this.compter(compte, etat); else yield* this.recoucher(true);
  }
  /** Il nous trouve comme les autres trouvent la petite cloche, du bout du doigt. Et il nous remet au lit. */
  private *recoucher(vite: boolean): Script {
    const w = this.w, p = w.player, v = this.oiseau; const j = this.jeu, moi = this, viens: typeof marcher = function* (_w, _v, la, _a, cap, route) { const o = v.anim === 'chevet_part' ? j.sortieLit(P.chevet) : null; yield* j.marcher(o, route ?? [la], null, moi.pas); j.rendre(); v.cap = cap; }; let touche = false; const stop = w.run((function* (): Script { yield* effleurer(w, v, () => false, vite ? 104 : 84, viens, CEDE); touche = true; })()); let t = 0; yield () => touche || (v.anim === 'effleure' && v.animTime > 2.1) || (t += PAS) > 16; stop();
    yield* w.fade(1, .5); 
    // ce qu'on avait dans les bras, ou mis là à notre place, est par terre au pied du lit : lui l'en a ôté
    if (this.traversin === 'bras' || this.traversin === 'lit') this.traversin = 'sol'; p.charge = false; this.o.cloche().poser(PLACE.roule); this.su = ''; this.voisins.recoucher(); this.son('sheet_on', p.pos, .5, .8); yield .7; w.camera.focus = null; this.o.border(); v.pos = { ...P.chevet }; v.state = 'script'; v.cap = C.cap; v.anim = 'chevet_borde'; v.animTime = C.borde.pose; this.o.heure.marche = true; this.o.heure.reste = HEURE.rythme; this.lancer((function* (): Script { yield* j.jouer('chevet_borde', P.chevet, BORDE, BORDE - 1.2); yield* moi.sEnAller(); })()); yield .3; w.run(w.fade(0, .8)); yield .9; yield* this.o.debout(true);
  }
  /** Quelqu'un dort là. Il remonte la couverture, sa main se pose sur l'oreiller, et il s'endort à genoux. */
  private *veiller(): Script {
    const w = this.w, v = this.oiseau, j = this.jeu; this.remonte = true; const s = w.run((function* (o: Chambre): Script { yield C.drap.tire; o.son('sheet_on', COUVERTURE, .5); yield C.borde.pose - C.drap.tire; o.son('bell', OREILLER, .12, 1.6); })(this)); yield* j.jouer('chevet_borde', P.chevet, BORDE); s(); this.remonte = false; this.o.drap(0);
    w.run((function* (o: Chambre): Script { yield .8; o.son('breath_giant', v.pos, .8); })(this)); yield* j.jouer('chevet_endort', P.chevet, (C.n.endort - 1) / C.fps); v.pos = { ...P.chevet }; v.anim = 'chevet_veille'; v.animTime = 0; j.rendre(); w.flags.dortoir_lit = 1; this.o.heure.marche = true; this.o.heure.reste = 2.2; w.camera.focus = null; this.o.tient(false); w.checkpoint('veille', true); // pris dans la nef sans la petite cloche, c'est ici qu'on recommence
  }

  // ───── à chaque pas ─────
  /** L'heure sonne : eux aussi s'inclinent. */
  saluer(s: number) { this.voisins.saluer(s); const v = this.oiseau; if (v.anim === 'chevet_veille' || v.anim === 'chevet_serre') { v.anim = this.main.clip; v.animTime = 0; } else if (v.state === 'dort') { v.anim = 'salue'; v.animTime = 3.85; this.releve = s; } }
  private releve = 0; /** il remonte le drap : l'étoffe est là où sont ses doigts */ private remonte = false; private bord = -1;
  update(dt: number, couvert: boolean) {
    const w = this.w, p = w.player, v = this.oiseau, f = w.flags, la = p.pos.y > P.cloison.y - P.cloison.ep, h = (id: string) => w.hotspots.find(q => q.id === id)!; this.voisins.update(dt, couvert || !la); this.main.update(dt);
    if (v.anim === 'chevet_serre' && v.animTime >= (C.n.serre - 1) / C.fps) { v.anim = 'chevet_veille'; v.animTime = 0; }
    if (this.releve > 0 && v.state === 'dort' && v.anim === 'salue') { this.releve -= dt; v.animTime = this.releve > 0 ? Math.max(3.4, v.animTime - dt * 2.5) : 3.85; if (this.releve <= 0) { v.anim = 'dort_debout'; v.animTime = 1.3; } }
    // à genoux, sa cloche est devant l'enduit : le temps d'un souvenir il s'efface, celui de l'ombre est à sa place
    const vu = v.alpha ?? 1, cache = w.inEcho && v.anim.startsWith('chevet_') && !!f.dortoir_lit; if (cache || vu < 1) v.alpha = Math.max(0, Math.min(1, vu + (cache ? -dt : dt) / .8));
    if (this.remonte && v.anim === 'chevet_borde') { const i = Math.round(drapLisse(v.animTime) * (C.drap.n - 1)); if (i !== this.bord) { this.bord = i; this.o.drap(i === C.drap.n - 1 ? 0 : 2 + i); } } else this.bord = -1;
    this.dessiner(); const lib = this.o.libre(), a = !!p.hasHelmet;
    h('traversin').enabled = !f.dortoir_lit && (this.traversin === 'grand' || this.traversin === 'sol'); if (this.traversin === 'sol') Object.assign(h('traversin'), { x: this.ou.x, y: this.ou.y }); h('petit_lit').enabled = !f.dortoir_lit && (this.traversin === 'bras' || (a && (!!f.vu_vide || this.traversin === 'lit') && !this.surOreiller)); h('oreiller').enabled = this.surOreiller && !p.charge; /* la touche ne se montre que quand elle est à prendre */ h('oreiller').hint = f.dortoir_lit !== 1 || this.main.bon;
    if (!lib) return;
    // un pas près de lui, quand l'heure ne le couvre pas : il serre ce qu'il tient
    const va = Math.hypot(p.vel.x, p.vel.y) > 30 && !p.veiled && !couvert && loin(p.pos, v.pos) < SENT.r; this.bruit = va ? this.bruit + dt : Math.max(0, this.bruit - dt * .5); if (this.bruit > SENT.s && v.anim === 'chevet_veille') { this.bruit = 0; v.anim = 'chevet_serre'; v.animTime = 0; this.son('bell', OREILLER, .1, 1.45); }
    if (f.dortoir_lit) return; this.alerte = this.voisins.debout.length ? this.alerte + dt : 0; if (v.state !== 'dort') return; if (this.alerte > 1.2) { this.alerte = 0; w.run(this.revient(true)); return; }
    if (p.pos.y < SEUIL) w.run(this.revient());
  }
  private dessiner() {
    // à genoux, la fenêtre l'éclaire déjà ; et pendant un coup, rien d'autre ne doit toucher l'enduit où tombe son ombre
    const [cv, co] = this.ciels, glas = this.w.lights.find(l => l.id === 'glas')?.intensity ?? 0; planer(cv, this.voisin.pos); planer(co, this.oiseau.pos); co.intensity = CIEL.marche * smooth((loin(this.oiseau.pos, P.chevet) - 16) / 50) * Math.max(0, 1 - glas / ONDE.force * 1.5);
    const v = this.oiseau, t0 = C.tate[0]!; this.creux.alpha = this.surOreiller || (v.anim === 'chevet_tate' && ((v.animTime > t0 && v.animTime < t0 + .3) || (v.animTime > 2.8 && v.animTime < 3.35))) ? 1 : 0;
    this.tete.alpha = this.w.flags.dortoir_lit === 2 && !this.surOreiller ? 1 : 0; const p = this.w.player, s = this.s, t = this.traversin; s.alpha = t === 'lit' ? 0 : 1; if (t === 'grand') { s.frame = TRAVERSIN.pose; Object.assign(s, P.traversin); } else if (t === 'sol') { s.frame = TRAVERSIN.pose; Object.assign(s, { ...this.ou, z: 0 }); }
    else if (t === 'bras') { const q = this.w.paume, cote = p.facing === 'e' || p.facing === 'w'; s.frame = cote ? TRAVERSIN.profil : TRAVERSIN.face; s.x = Math.round(p.pos.x) + (q ? Math.round(q.x) : 0) * (cote ? 1 : 0); const d = p.facing === 'n' ? -2 : 8; /* devant la petite cloche qui pend à sa hanche */ s.y = p.pos.y + d; s.z = (q ? Math.round(q.z) : 14) - 8 + d; if (d < 0) s.z += 5; }
  }
}
