/**
 * LA RUELLE, derrière la maison des cloches. On en sort les mains vides, par un côté ou par l'autre, et on arrive au même endroit.
 * Sur le mur, à notre hauteur, ce que quelqu'un a gravé là, longtemps ; au bout de la rue, l'endroit qu'il dessinait.
 * Puis une main immense vient poser par terre ce qui est à nous. Vérité du lieu : docs/SPOILERS_HISTOIRE.md, épisode 3, lieu 3.
 */
import { MODELS } from '../art/models/index';
import { voxelFrame } from '../art/voxsprite';
import type { DrawSprite, Light, SfxId, Vec2 } from '../core/types';
import { parLeBout } from '../world/bec';
import { glas, note } from '../world/oiseau';
import type { Script, Watcher, World } from './api';
import { LOINTAIN, reflet, reflets, RENDRE, type Pieces } from './lampes.dessins';
import { LAMPES, LAMPES_GEO as G, LAMPES_SPRITES as SPRITES, RUELLE } from './lampes.room';
import { PetiteCloche } from './petite_cloche';
import { pendant } from './seuil.echos';

const S = LAMPES.spawn, LATTE: Vec2 = SPRITES.latte.at, F = G.flaque, borneDoux = (k: number) => k * k * (3 - 2 * k);
/** Où la main pose : la lampe, puis la petite cloche. cache : de combien elle repart vers le bas pour qu'on ne la voie plus, px. */
const RENDUE = S.rendue!, POSE = { lampe: { x: RENDUE.x, y: RENDUE.y - 4 }, cloche: { x: RENDUE.x + 25, y: RENDUE.y - 2 }, cache: 62 };
/** Celui qui rend : il est juste derrière nous, au bord de l'image. On ne voit de lui que ses épaules et sa cloche, et l'oiseau gravé dessus : c'est lui qui nous a couché. `loin` : là d'où il vient, hors de l'image ; ses pas, px/s. */
const LUI = { x: RENDUE.x - 27, y: G.ruelle.h + 52, loin: G.ruelle.h + 118, pas: 34, nord: -Math.PI / 2 };
/** Ce que le lieu prête à la ruelle : ses gestes et ses sons. */
export interface Aide { tenir(): void; rendre(): void; aller(to: Vec2, vite?: number): Script; placer(at: Vec2): void; son(id: SfxId, at: Vec2, gain?: number, rate?: number): void; prendre(): void; jouer(id: 'silence'): void; images(): Pieces | null }

export class Ruelle {
  private latte: DrawSprite | null = null; /** éteinte, elle est encore tiède : c'est à cela qu'on la retrouve, dehors comme dedans */ private tiede: Light = { id: 'tiede', pos: { x: 0, y: 0, z: 0 }, radius: 30, color: [1, .5, .2], intensity: 0, flicker: .1, castsShadow: false }; private cloche: PetiteCloche; private fini = false; private t = 0; private tient = true;
  constructor(private w: World, private a: Aide) {
    const p = w.player; w.camera.bounds = RUELLE; p.hasLantern = p.hasHelmet = w.lantern.carried = w.lantern.lit = false; w.lantern.pos = { x: POSE.lampe.x, y: G.ruelle.h + 60, z: 0 }; w.flags.vu_cloche = 1; /* il la connaît */ a.placer({ x: S.coin!.x, y: G.ruelle.sud - 7 }); p.facing = 'n'; w.camera.snap(); a.jouer('silence');
    this.cloche = new PetiteCloche(w, 'ruelle', { libre: () => !this.tient && !p.frozen, tient: oui => { this.tient = p.frozen = oui; } }); this.poserLatte(); w.hotspots.push({ id: 'flaque', x: F.x, y: F.y - 14, r: 34, enabled: false, hint: true });
  }
  private poserLatte() { const q = this.a.images(); if (this.latte || !q || this.fini) return; this.latte = { frame: q.latte[0]!, ...LATTE }; this.w.extraSprites.push(this.latte); }
  /** Reprise : tout nous a déjà été rendu. */
  dejaRendu() { const w = this.w, p = w.player; this.tient = false; p.hasLantern = p.hasHelmet = w.lantern.carried = w.lantern.lit = true; this.a.placer(S.miroir!); p.facing = 's'; }

  /** Il fait trois pas, et il voit. Puis, derrière lui, une petite note ; et la main. */
  *arriver(): Script {
    const w = this.w, p = w.player, a = this.a; a.tenir(); this.tient = true; yield .9; yield* a.aller(S.coin!, 38); p.facing = 'n'; yield 1.4; p.anim = 'look_up'; yield 1.9; p.anim = null; yield .5;
    const lui = this.venir(); yield .9; glas(w, { x: RENDUE.x, y: G.ruelle.h + 30 }, .35, 1.25); yield 1.12; p.facing = 's'; yield .9; yield* this.donner(lui); this.tient = false; a.rendre();
  }
  /** Il entre par le bas, au pas. Un reste de ciel, derrière nous, éclaire son dos : on reconnaît sa cloche avant sa main. */
  private venir(): Watcher {
    const w = this.w, v: Watcher = { id: 'rend', pos: { x: LUI.x, y: LUI.loin }, facing: 1, state: 'script', path: [], speed: 0, hearing: 0, heat: 0, target: null, anim: 'idle', animTime: 0, cap: LUI.nord, oiseau: true }; w.watchers.push(v);
    const l: Light = { id: 'rend', pos: { x: LUI.x + 14, y: LUI.y + 62, z: 92 }, radius: 110, color: [.62, .8, 1], intensity: 0, flicker: 0, castsShadow: false }; w.lights.push(l); w.run(pendant(1.6, k => { l.intensity = .9 * k; })); w.run(this.marche(v, { x: LUI.x, y: LUI.y })); return v;
  }
  private *marche(v: Watcher, a: Vec2): Script {
    const d = Math.hypot(a.x - v.pos.x, a.y - v.pos.y), de = { ...v.pos }; v.anim = 'walk'; yield* pendant(d / LUI.pas, k => { v.pos.x = de.x + (a.x - de.x) * k; v.pos.y = de.y + (a.y - de.y) * k; }); v.anim = 'idle'; v.animTime = 0;
  }
  /** Une main lente. Elle pose la lampe, elle repart ; elle pose la petite cloche ; elle attend, ouverte, et s'en va. Rien n'est lancé, rien ne tombe. */
  private *donner(lui: Watcher): Script {
    const w = this.w, a = this.a, l = w.lantern, main: DrawSprite = { frame: RENDRE[1]!, x: 0, y: 0, z: 0 }, cloche: DrawSprite = { frame: voxelFrame(MODELS.cloche_petite, 0, 0), x: 0, y: 0, z: 0 }; w.extraSprites.push(main);
    /** la main en `at`, à `h` px du sol ; ce qu'elle tient pend sous ses doigts */
    const tiede = this.tiede; w.lights.push(tiede); let dessous = 0; // la lampe est mince : il la tient par le pied, qu'on la voie dépasser de ses doigts
    const met = (at: Vec2, bas: number, h: number, tenu: 'lampe' | 'cloche' | null) => { if (tenu) dessous = tenu === 'lampe' ? 6 : 0; main.x = at.x - .5; main.y = at.y + bas + 8; main.z = h + 15 - dessous; if (tenu === 'lampe') { l.pos = { x: at.x, y: at.y + bas, z: h }; Object.assign(tiede.pos, { x: at.x, y: at.y + bas + 3, z: h + 6 }); tiede.intensity = .5; } else if (tenu) Object.assign(cloche, { x: at.x, y: at.y + bas, z: h }); };
    const vient = function* (at: Vec2, tenu: 'lampe' | 'cloche'): Script {
      a.son('cape', at, .8, .7); yield* pendant(2.1, k => { const u = borneDoux(k); met(at, POSE.cache * (1 - u), 9, tenu); }); yield .35; yield* pendant(.9, k => { met(at, 0, 9 * (1 - borneDoux(k)), tenu); });
      a.son(tenu === 'lampe' ? 'lantern_put' : 'item_put', at, .5); if (tenu === 'cloche') a.son('bell', at, .16, 1.7); yield .4; main.frame = RENDRE[0]!;
    };
    const part = function* (at: Vec2, s: number): Script { yield* pendant(.5, k => { met(at, 0, 4 * borneDoux(k), null); }); yield* pendant(s, k => { met(at, POSE.cache * k * k * (2 - k), 4, null); }); };
    yield* vient(POSE.lampe, 'lampe'); yield .3; yield* part(POSE.lampe, 1.5); main.frame = RENDRE[1]!; yield .5;
    w.extraSprites.push(cloche); yield* vient(POSE.cloche, 'cloche'); w.extraSprites = w.extraSprites.filter(s => s !== cloche); this.cloche.poser(POSE.cloche); yield 1.5; yield* part(POSE.cloche, 2.2); w.extraSprites = w.extraSprites.filter(s => s !== main);
    // la tête s'incline, un long moment ; sa petite note ; et il s'en va comme il est venu
    lui.anim = 'listen'; lui.animTime = 0; yield 1.1; note(w, lui.pos, .7); yield 1.3; const f = w.lights.find(q => q.id === 'rend'); w.run(pendant(1.8, k => { if (f) f.intensity = .9 * (1 - k); })); yield* this.marche(lui, { x: lui.pos.x, y: LUI.loin }); w.watchers.splice(w.watchers.indexOf(lui), 1); w.lights = w.lights.filter(q => q !== f);
  }
  update(dt: number) {
    this.t += dt; if (this.w.lantern.lit) this.tiede.intensity = 0; this.poserLatte(); this.cloche.update(dt); const { player: p, lantern: l, hotspots } = this.w, h = hotspots.find(q => q.id === 'flaque'); if (h) h.enabled = !this.fini && !this.tient && p.hasHelmet && p.hasLantern && l.carried;
  }
  utiliser(id: string) { if (this.cloche.utiliser(id)) return; if (id === 'flaque' && !this.fini && !this.tient) this.w.run(this.miroir()); }

  /** On le retrouve, minuscule, au-dessus des toits : il va se poser tout en haut de l'endroit qui est sur le dessin. */
  private *auLoin(): Script {
    const T = G.theatre, y = G.ruelle.mur + 1, s: DrawSprite = { frame: LOINTAIN[0]!, x: 0, y, z: 0 }, de = { x: G.ruelle.x0 + G.ruelle.w + 4, z: 66 }, a = { x: T.x + .5, z: y - 16 }; this.w.extraSprites.push(s); let t = 0;
    yield* pendant(4.6, k => { t += 1 / 60; const u = k * (2 - k); s.x = de.x + (a.x - de.x) * u; s.z = de.z + (a.z - de.z) * k * k * (3 - 2 * k) + 3 * Math.sin(k * 9) * (1 - k); s.frame = LOINTAIN[k > .97 ? 3 : (t * 6.5) % 3 | 0]!; }); s.frame = LOINTAIN[3]!; s.x = a.x; s.z = a.z;
  }
  /** Le dernier plan. */
  private *miroir(): Script {
    const w = this.w, a = this.a, p = w.player, l = w.lantern, C = RUELLE; this.fini = true; a.tenir(); w.camera.focus = { x: C.x + C.w / 2, y: C.y + C.h / 2 };
    if (l.carried) { yield* a.aller({ x: S.miroir!.x - 14, y: S.miroir!.y + 3 }); p.facing = 's'; yield .3; p.anim = 'put'; yield .15; /* là où sa main la lâche */ l.carried = p.hasLantern = false; l.pos = { x: p.pos.x - 6.5, y: p.pos.y + 3.8, z: 0 }; a.son('lantern_put', p.pos, .8); yield .45; }
    yield* a.aller(S.miroir!, 34); p.facing = 's'; yield 1.1; w.audio.hush?.({ depth: 1, fade: 1.6, keep: ['corps', 'item_put', 'helm_on', 'crow_wings', 'crow'] });
    p.anim = 'helm_on'; yield .22; a.son('helm_on', p.pos, .6); const r = reflet(F.x, S.miroir!.y + 25); w.extraSprites.push(r); w.run(pendant(1.4, k => { r.alpha = .92 * k; })); w.run((function* (t: () => number): Script { for (;;) { r.frame = reflets[Math.floor(t() * 4) % reflets.length]!; yield 0; } })(() => this.t)); w.ripple(F, .5);
    yield .18; p.anim = 'idle_c'; yield 3.6;
    // il a ce qu'il venait chercher, et il sait où le porter
    const { at, ...tenu } = this.latte ? parLeBout(this.latte) : { at: LATTE }; w.crow(at, { ...tenu, seconds: 3, take: q => { if (q !== 'prise') return; a.son('item_take', LATTE, .3, 1.5); w.extraSprites = w.extraSprites.filter(s => s !== this.latte); this.latte = null; } });
    yield () => !w.crowAt || (!this.latte && Math.abs(w.crowAt.x - F.x) > 290);
    yield .6; yield* this.auLoin(); w.sketch('petite_cloche'); yield 2.4; w.endEpisode({ level: 'coulisses', checkpoint: 'start' });
  }
}
