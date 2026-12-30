/**
 * LE SOUVENIR DE LA SALLE (docs/SPOILERS_HISTOIRE.md, épisode 4) : dix-sept secondes, quatre plans, une idée par plan.
 *  1. il tient les bras ouverts ; à côté de lui, une lampe garde une place : un petit en creux, tout de lumière quand les autres sont d'encre, dans la pose où on le verra pour de vrai au troisième plan ;
 *  2. on frappe : la lampe hésite, s'en va, et la nuit gagne la toile derrière elle ;
 *  3. de l'autre côté du mur, celui qu'elle venait chercher : elle repart sans lui ;
 *  4. lui, toujours les bras ouverts, dans le noir. Personne n'ose applaudir.
 * La première et la dernière image sont celles d'aujourd'hui, au pixel.
 */
import type { DrawSprite, Frame, Light, Pixels, Puppet, Rect, RGB, SfxId, Vec2 } from '../core/types';
import type { EchoScene, Script, World } from './api';
import { flamme, peindre } from '../puppets';
import { porteRue, RUE as BATTANT } from './coulisses.dessins';
import { COULISSES_GEO as C } from './coulisses.room';
import { chargerMur, LA_BAS, MUR } from './salle.echos.decor';
import type { Salle } from './salle.gens';
import { SALLE_GEO as G, TOUT } from './salle.room';
import { joue, pendant } from './seuil.echos';

const lisse = (k: number) => k * k * (3 - 2 * k), N = G.nord, A = G.axe;
export interface Regie { gens(): Salle; /** ce qui vit aujourd'hui sur la toile s'efface pendant qu'on se souvient, 0..1 */ present(k: number): void; /** le souvenir est vu, ou quitté */ fini(id: 'dernier_soir', entier: boolean): void }

/** Au-dessus de la porte peinte. */
export const GRAVURE = { x: 423, y: N, z: 88, m: 'couture' } as const;

/** Ce que notre lanterne éclaire pendant le souvenir, px : elle n'est pas de ce soir-là. */
const NOUS = 62;
/** Le milieu de la vue des deux premiers plans : la toile entière, et rien de la salle. */
const TOILE: Vec2 = { x: A, y: 175 };
/** La lampe que personne ne tient : sa taille, celle d'un homme debout près de lui ; où elle attend, à côté de la place ; où elle hésite, juste devant ses bras ; où la toile finit. */
const LAMPE = { taille: 2.2, x: G.croix.x + 60, z: -4, hesite: 116, hors: 52 };
/** La place du petit, sur la toile, entre l'homme et la lampe, qui baisse un peu pour qu'on la voie ; sa taille, la même des deux côtés du mur. */
const PLACE = G.croix.x + 4, HAUT = 1.42;
/** Là-bas : où est le petit (sur sa croix, comme au premier souvenir) ; d'où elle entre ; où elle s'arrête ; la porte. */
const X = LA_BAS.x, PETIT = X + C.croix.petite.x + 18, ENTRE = X + C.lattes.x1 - 20, DEVANT = PETIT + 40, PORTE = X + C.lattes.x0 - 8;
/** D'où l'on frappe : la porte de la rue, derrière les coulisses, à gauche de l'image. */
const RUE: Vec2 = { x: -10, y: N + 60 };

/** Le feu dans son verre, à la taille de la lampe `e` : la seule couleur du souvenir, c'est elle qu'on suit. Trois images qui dansent. */
const feux = new Map<string, Frame>();
function verre(e: number, n: number): Frame {
  const id = `${e}|${n}`, deja = feux.get(id); if (deja) return deja; const w = Math.round(5 * e) | 1, h = Math.round(4 * e), px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, v = (h - y) / h, u = (x - (w >> 1) - (n - 1) * v * 1.2) / (w / 2), q = Math.abs(u) / (.62 * Math.sqrt(Math.max(.02, .92 - v))), c: RGB = v < .92 && q < .55 ? [255, 244, 190] : v < .92 && q < 1.1 ? [255, 178, 62] : [186, 78, 28];
    s.albedo.data.set([...c, 255], i); s.geo.data.set([128, 128, 40, 255], i); s.mat.data.set([q < 1 ? 255 : 190, 0, 0, 255], i);
  }
  const f: Frame = { surface: s, ax: w >> 1, ay: h - 1 }; feux.set(id, f); return f;
}

/** Celui qui manque, en creux : de la lumière là où il y aurait son ombre. Il s'en va avec la lampe. */
let creux: Frame | null = null;
function place(): Frame {
  return creux ??= (() => {
    const L = 480, w = 60, h = 60, ax = 30, out = new Uint8ClampedArray(L * 270 * 4), px = (): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), s = { albedo: px(), geo: px(), mat: px() };
    peindre({ cam: { x: 0, y: 0 }, time: 0, screens: [{ id: 'c', y: 200, x0: 0, x1: L, z0: 0, z1: 150 }], puppets: [{ kind: 'enfant', forme: 1, x: 240, z: 0, screenId: 'c', facing: -1, scale: HAUT, anim: 'bras_ouverts', animTime: 3.4, alpha: 1, eyes: 0, dread: 0 }] }, out);
    const plein = (x: number, y: number) => out[((201 - h + y) * L + 240 - ax + x) * 4]! > 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (plein(x, y)) { const i = (y * w + x) * 4; s.albedo.data.set([255, 238, 190, 255], i); s.geo.data.set([128, 128, h - y, 255], i); s.mat.data.set([140, 0, 0, 255], i); }
    return { surface: s, ax, ay: h - 1 };
  })();
}

export function dernierSoir(r: Regie): EchoScene {
  void chargerMur();
  return { id: 'dernier_soir', at: { x: A, y: N + 70 }, r: 420, gravure: GRAVURE, sketches: ['lampe_scene'],
    *play(w) {
      const son = (id: SfxId, at: Vec2, gain = 1, rate = 1, takes?: readonly number[]) => { w.audio.sfx(id, { x: at.x, y: at.y, gain, rate, ...(takes ? { takes } : {}) }); };
      const g = r.gens(), soir = new Soir(w), ici = w.puppets.get('homme'); let entier = false;
      const l = w.puppet('s_lampe', { kind: 'lampe', x: LAMPE.x, z: LAMPE.z, screenId: 'ecran', facing: -1, scale: LAMPE.taille, anim: 'tenue', alpha: 0, echo: true }); // peinte la première : elle passe derrière lui, et c'est lui qu'elle découpe
      const p = w.puppet('s_homme', { kind: 'acteur', x: ici?.x ?? A - 100, z: 0, screenId: 'ecran', anim: 'bras_ouverts', facing: -1, scale: ici?.scale ?? 1.43, alpha: 0, echo: true }); p.animTime = ici?.anim === 'bras_ouverts' ? ici.animTime : 9;
      const feu = soir.lumiere('s_feu', [1, .74, .4], 190), marche = function* (x: number, allure: number): Script { const d = x > l.x ? 1 : -1, v = 23 * l.scale * allure / 60; if (l.facing !== d) l.facing = d; if (l.anim !== 'portee') joue(l, 'portee'); l.allure = allure; while (Math.abs(x - l.x) > v) { l.x += d * v; yield 0; } l.x = x; l.allure = 1; joue(l, 'tenue'); };
      const vif: DrawSprite = { frame: verre(l.scale, 1), x: 0, y: N + 1, z: 0, alpha: 0 }; soir.poser(vif); const vide: DrawSprite = { frame: place(), x: PLACE, y: N + .6, z: 0, alpha: 0 }; soir.poser(vide); let force = 0, yeux = 0; const penche = function* (a: number, s: number): Script { const de = l.penche ?? 0; yield* pendant(s, k => { l.penche = de + (a - de) * lisse(k); }); };
      // la flamme éclaire ; et lui, il ne la quitte pas des yeux
      w.run((function* (): Script { for (;;) { const f = flamme(l), x = (f?.x ?? l.x) + (l.penche ?? 0) * ((f?.z ?? l.z) - l.z) / (56 * l.scale); feu.pos.x = x; feu.pos.z = Math.max(24, f?.z ?? 40); feu.intensity = (l.screenId === 'ecran' ? .8 - .45 * Math.max(0, Math.min(1, (x - PLACE) / 34)) : .8) * force * l.alpha; if (l.screenId === 's_labas') feu.intensity *= 1.5; vide.alpha = l.screenId === 's_labas' ? 0 : force * l.alpha * lisse(Math.max(0, Math.min(1, 2 - Math.abs(x - PLACE) / 34)));
        // le feu lui-même ; quelqu'un passe devant, et on ne le voit plus
        const m = w.puppets.get('s_petit') ?? p, d = x - m.x, cache = m === p ? d > -2 && d < 36 : Math.abs(d) < 8; vif.frame = verre(l.scale, Math.floor(w.time * 7) % 3); vif.x = Math.round(x) - 1; vif.y = feu.pos.y - 25; vif.z = Math.round((f?.z ?? 40) - (l.scale > 2 ? 0 : 1)); vif.alpha = l.alpha > .5 && !cache && (m !== p || x > G.toile.x0 + 6) ? 1 : 0; p.lookAt = yeux ? { x, z: feu.pos.z } : undefined; yield 0; } })());
      try {
        // ── 1. il attend quelqu'un : à côté de lui, à hauteur d'enfant, il n'y a personne
        g.regarder(); g.agitation = 0; soir.cadre(TOUT, TOILE); son('air_conte', { x: p.x, y: N }, .9, 1, [1]);
        yield* pendant(.8, k => { r.present(1 - k); p.alpha = l.alpha = Math.min(1, k * 1.6); force = k; soir.passer(k); }); yeux = 1; yield .3; w.run(penche(-9, .5)); yield 1.4; yield* penche(0, .35); yield .15;
        // ── 2. on frappe. Elle s'arrête net ; elle s'en va ; tout près de lui elle hésite ; et la lumière sort avec elle
        const coup = () => { son('knock_loud', RUE, 1, .9); w.camera.shake(1.2, .16); w.burst('dust', { x: G.toile.x0 + 10, y: N + 2, z: G.toile.h - 6 }, 5); l.penche = -9; w.run(penche(0, .3)); };
        coup(); yield .42; coup(); yield .6; w.run(soir.sienne(.8, 2)); yield* marche(LAMPE.hesite, 2.1); yield* penche(11, .3); yield .45; coup(); yield .25; yield* marche(LAMPE.hors, 1.7); yield .1;
        // ── 3. le même instant, derrière le mur. Elle sortait à gauche, elle entre à droite : on la suit
        yield* labas(w, soir, l, marche, penche, son, k => { force = k; });
        // ── 4. le cadre d'aujourd'hui. Il attend encore ; ils attendent encore
        l.alpha = force = yeux = 0; soir.cadre(null); yield 1.5; son('audience_cough', { x: 330, y: G.sud + 60 }, .5); yield .6; son('lamp_tick', { x: p.x, y: N + 40 }, .4, 1, [1, 2, 3]); yield* soir.sienne(.36, .2); yield .6; yield* soir.sienne(0, .25); w.audio.hush?.({ depth: 1, fade: .05 }); yield .8;
        entier = true; const la = w.puppets.get('homme'); yield* pendant(.7, k => { if (la && la.anim === p.anim) la.animTime = p.animTime; r.present(k); soir.passer(1 - k); });
      } finally { w.removePuppet('s_lampe'); w.removePuppet('s_homme'); w.removePuppet('s_petit'); soir.rendre(); w.audio.hush?.(null, 2.4); r.present(1); g.agitation = .4; r.fini('dernier_soir', entier); }
    } };
}

/**
 * LE CONTRECHAMP. Le petit est sur sa croix, le même chapeau, les mêmes bras ouverts. C'est lui qu'elle vient chercher : elle s'arrête, elle se penche.
 * Alors la porte s'ouvre, de l'autre côté, sur quelqu'un qui n'attend qu'elle. Elle y va, et il ne reste que lui : il s'assoit. Rien d'autre n'est éclairé.
 */
function* labas(w: World, soir: Soir, l: Puppet, marche: (x: number, allure: number) => Script, penche: (a: number, s: number) => Script, son: (id: SfxId, at: Vec2, gain?: number, rate?: number) => void, flambe: (k: number) => void): Script {
  soir.tenir(); soir.cadre(LA_BAS); w.setScreen('s_labas', { y: MUR, x0: X + C.lattes.x0, x1: X + C.lattes.x1, z0: 0, z1: C.lattes.h, cloth: false, sunny: false });
  const e = w.puppet('s_petit', { kind: 'enfant', forme: 1, x: PETIT, z: 0, screenId: 's_labas', facing: 1, scale: HAUT, anim: 'bras_ouverts', alpha: 1, echo: true }); e.animTime = 2.4;
  const scene = soir.lumiere('s_scene', [1.15, .78, .42], 150), froid = soir.lumiere('s_froid', [.45, .7, 1.3], 110), feu = w.lights.find(q => q.id === 's_feu')!; scene.pos = { x: PETIT + 6, y: MUR + 64, z: 96 }; scene.intensity = .62; froid.pos = { x: X + 71, y: MUR + 40, z: 30 }; feu.pos.y = MUR + 26;
  const porte: DrawSprite = { frame: porteRue(0, 0), x: X + BATTANT.x0, y: MUR + 3, z: 0 }; soir.poser(porte); let ouvre = 0, salue = 0, lueur = 0; const battre = () => { porte.frame = porteRue(ouvre, salue, lueur); froid.intensity = .85 * ouvre; };
  Object.assign(l, { screenId: 's_labas', x: ENTRE, z: 0, scale: 1.5, alpha: 1 }); flambe(1); yield* marche(DEVANT, 2); son('grelot', RUE, .6); yield* penche(-13, .4); yield .4;
  son('door_open', RUE, .8); yield* pendant(.35, k => { ouvre = k; battre(); }); w.run(pendant(1.1, k => { salue = k; battre(); })); yield .4; yield* penche(0, .3); yield .1;
  w.run((function* (): Script { while (lueur < 1) { lueur = Math.max(lueur, Math.min(1, (X + 190 - l.x) / 100)); battre(); yield .05; } })()); w.run(pendant(1.4, k => { scene.intensity = .62 - .3 * k; })); yield* marche(PORTE, 3.1);
  // elle est passée. La porte se referme sur le bleu ; lui, il s'assoit sur sa croix, comme on l'y retrouve
  lueur = 1; yield* pendant(.15, k => { l.alpha = 1 - k; }); yield* pendant(.35, k => { ouvre = 1 - k; battre(); }); son('door_open', RUE, .45, .8); joue(e, 's_assoit_seul'); yield* pendant(1.9, k => { scene.intensity = .32 * (1 - .4 * k); });
  w.removePuppet('s_petit');
}

/** Tout ce que le souvenir emprunte au lieu : la vue, les lampes, le portant, le héros. `rendre` remet chaque chose, qu'il soit fini ou quitté. */
class Soir {
  private readonly lampe; private readonly force; private readonly portee; private readonly reflet; private readonly rayon; private readonly chandelle; private readonly brule; private readonly habits; private readonly ombre; private readonly bornes: Rect;
  private readonly lampes: Light[] = []; private readonly dessins: DrawSprite[] = []; private tenu = false; private reste = 1; private ailleurs = false;
  constructor(private readonly w: World) {
    const lumiere = (id: string) => w.lights.find(l => l.id === id); this.lampe = w.lamps[0]; this.force = this.lampe?.intensity ?? 0; this.portee = w.room.reach; this.reflet = lumiere('reflet'); this.rayon = this.reflet?.radius ?? 0; this.chandelle = lumiere('chandelle'); this.brule = this.chandelle?.intensity ?? 0;
    this.habits = w.objects.find(o => o.model.startsWith('porte_habit')); this.ombre = this.habits?.castsShadow ?? false; this.bornes = w.camera.bounds;
  }
  /** `k` 0 aujourd'hui .. 1 ce soir-là : notre lanterne n'éclaire plus que nous, la souffleuse n'a presque plus de lumière, et ses affaires, il les porte (`trame` : à 1 / .62, plus rien n'en reste, voir src/world/scene.ts). */
  passer(k: number) {
    this.w.room.reach = NOUS + ((this.portee ?? 240) - NOUS) * (1 - k); if (this.reflet) this.reflet.radius = this.rayon * (1 - .75 * k); if (this.chandelle) this.chandelle.intensity = this.brule * (1 - .8 * k);
    const h = this.habits; if (h) { h.trame = k > 0 ? k / .62 : undefined; h.castsShadow = k < .5 && this.ombre; } if (this.lampe) this.lampe.intensity = this.force * (this.reste + (1 - this.reste) * (1 - k));
  }
  /** Sa petite lampe à lui, 0..1 : elle baisse, puis elle meurt. */
  *sienne(a: number, s: number): Script { const de = this.reste; yield* pendant(s, k => { this.reste = de + (a - de) * k; if (this.lampe) this.lampe.intensity = this.force * this.reste; }); }
  lumiere(id: string, color: Light['color'], radius: number): Light { const l: Light = { id, pos: { x: 0, y: N + 30, z: 40 }, radius, color, intensity: 0, flicker: .05, castsShadow: false }; this.lampes.push(l); this.w.lights.push(l); return l; }
  /** Le mur d'à côté, s'il est arrivé, et ce qu'on pose dessus. */
  poser(s: DrawSprite) { this.dessins.push(s); this.w.extraSprites.push(s); }
  /** Il sort de l'image : il ne bouge pas pendant ce temps-là. */
  tenir() { if (!this.w.player.frozen) this.tenu = this.w.player.frozen = true; void chargerMur()?.then(s => { if (s && this.ailleurs) this.poser(s); }); }
  /** La vue glisse vers `at` ; sans `at`, c'est une coupe. null : le cadre d'aujourd'hui, au pixel. */
  cadre(b: Rect | null, at?: Vec2) { const c = this.w.camera; c.bounds = b ?? this.bornes; c.focus = at ?? null; this.ailleurs = b === LA_BAS; if (!at) c.snap(); if (!b && this.tenu) this.tenu = this.w.player.frozen = false; }
  rendre() {
    const w = this.w, coupe = this.ailleurs; this.cadreDuJour(coupe); this.reste = 1; this.passer(0); if (this.lampe) this.lampe.intensity = this.force; if (this.portee === undefined) delete w.room.reach;
    w.lights = w.lights.filter(l => !this.lampes.includes(l)); w.extraSprites = w.extraSprites.filter(s => !this.dessins.includes(s)); w.setScreen('s_labas', null);
  }
  private cadreDuJour(coupe: boolean) { const c = this.w.camera; c.bounds = this.bornes; c.focus = null; this.ailleurs = false; if (coupe) c.snap(); if (this.tenu) this.tenu = this.w.player.frozen = false; }
}
