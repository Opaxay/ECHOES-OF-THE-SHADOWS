/**
 * LA PETITE CLOCHE PAR TERRE. Quand un géant nous a pris, elle a roulé loin de nous : on recommence sans elle, elle est au sol, à deux pas, et c'est à nous de la ramasser. Elle n'est donc jamais à deux endroits à la fois : ou bien sur lui, ou bien par terre.
 * Un lieu en crée une par salle dans init(), la donne à onUse (`utiliser`) et l'appelle à chaque pas (`update`). Là où il ne faut pas partir sans elle, il le dit à `oubliee` : le héros s'arrête de lui-même et se retourne vers elle. Rien ne devient donc impossible à finir.
 * La longue scène où il la regarde ne se joue qu'une fois par partie (`vu_cloche` survit à la mort, voir src/world/reprise.ts).
 */
import type { DrawSprite, Light, Vec2 } from '../core/types';
import type { Script, World } from './api';
import { enMains, tinte } from './dortoir.dessins';
import { pendant } from './seuil.echos';
import { chemin, CORPS, droite, libre, suivre } from './voie';

/** main : à combien de px d'elle il se met pour la prendre. r : d'où la touche la prend. pas : ce qu'il revient en arrière quand il allait l'oublier, px. */
const K = { main: 11, r: 26, pas: 16, allure: 80, encore: 2.5 }, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Où elle a roulé : à côté de lui, plutôt devant, pour que son corps ne la cache pas. */
const AUTOUR: readonly Vec2[] = [22, 28, 34, 18].flatMap(r => [20, 160, 0, 180, 50, 130, 90, -20, 200].map(a => ({ x: r * Math.cos(a * Math.PI / 180), y: r * .8 * Math.sin(a * Math.PI / 180) })));

export class PetiteCloche {
  /** où elle est, au sol ; null quand il l'a */ at: Vec2 | null = null;
  private uid = 0; /** où l'on se tient pour elle, quand elle est posée sur un meuble */ private pied: Vec2 | null = null; private attend = 0; /** avant qu'elle ne réponde encore, s */ private retient = 0; private lueur: Light | null = null;
  /** `salle` : un nom par salle, elle s'y ramasse une fois par vie. `libre` : aucune scène ne tient le héros. `tient` : elle le prend, elle le rend. `prise` : il l'a. `appelle` : il allait la laisser, elle tinte ; le lieu montre qui la fait tinter. */
  constructor(private w: World, private salle: string, private o: { libre(): boolean; tient(oui: boolean): void; prise?(): void; appelle?(): void }) {}
  /** L'a-t-il en entrant ici ? Oui, sauf s'il vient d'y mourir et ne l'a pas encore reprise. */
  get gardee() { return !this.w.revenu || !!this.w.flags['cloche_' + this.salle]; }
  /** Dans init() : sur lui, ou au sol. `jamais` : il ne l'a encore jamais eue. `la` : là où elle doit être ; défaut, tout près de lui. */
  commencer(jamais = false, la?: Vec2) { if (!jamais) this.w.flags.vu_cloche = 1; if (!jamais && this.gardee) this.w.player.hasHelmet = true; else this.poser(la); }

  private cachee(q: Vec2) { return this.w.room.occluders.some(o => o.kind === 'box' ? o.y0 >= q.y && o.y1 - o.z1 < q.y - 2 && q.x > o.x0 - 8 && q.x < o.x1 + 8 : o.y >= q.y && o.y - o.z1 < q.y - 2 && Math.abs(q.x - o.x) < o.r + 8); }
  private pres(): Vec2 {
    const w = this.w, p = w.player.pos, b = w.camera.bounds, va = (q: Vec2, strict: boolean) => libre(w, q, strict ? 9 : 4) && droite(w, p, q) && (!strict || (!this.cachee(q) && q.x > b.x + 12 && q.x < b.x + b.w - 12 && q.y < b.y + b.h - 12 && w.watchers.every(v => loin(v.pos, q) > 30) && w.objects.every(o => loin(o.pos, q) > 18) && w.hotspots.every(h => !h.enabled || loin(h, q) > K.r + 6)));
    for (const strict of [true, false]) for (const d of AUTOUR) { const q = { x: Math.round(p.x + d.x), y: Math.round(p.y + d.y) }; if (va(q, strict)) return q; } return { ...p };
  }
  /** `z`, `pied` : sur un meuble, c'est au lieu de la rendre (`enlever`) ; elle n'a pas de touche ici. */
  poser(la?: Vec2, z = 0, pied: Vec2 | null = null) {
    const w = this.w, p = w.player; this.enlever(); p.hasHelmet = p.helmet = false; const at = this.at = la ? { ...la } : this.pres(); this.uid = w.addObject('cloche_petite', { ...at, z }, 0, 0, { pickable: false }).uid; this.pied = pied; if (!z) w.hotspots.push({ id: 'casque', ...at, r: K.r, enabled: true, hint: true });
    w.lights.push(this.lueur = { id: 'cloche_sol', pos: { x: at.x - 4, y: at.y + 12, z: 22 + z }, radius: 40, color: [1, .84, .58], intensity: .6, flicker: 0, castsShadow: false });
  }
  enlever() { const w = this.w; if (!this.at) return; this.at = null; w.removeObject(this.uid); const i = w.hotspots.findIndex(h => h.id === 'casque'); if (i >= 0) w.hotspots.splice(i, 1); w.lights = w.lights.filter(l => l !== this.lueur); this.lueur = null; }

  /** À donner à onUse : vrai si c'était pour elle. */
  utiliser(id: string) { if (id !== 'casque' || !this.at) return false; if (this.o.libre()) this.w.run(this.ramasser()); return true; }
  update(dt: number) {
    this.attend = Math.max(0, this.attend - dt); this.retient = Math.max(0, this.retient - dt); const w = this.w, p = w.player;
    if (p.frozen && p.hasHelmet && !p.helmet && !w.inEcho && w.post.fade < .5 && this.retient <= 0 && w.input.pressed('lantern')) { this.retient = .7; w.run(this.empecher()); }
  }
  /**
   * On demande sa cloche pendant que quelqu'un le tient ou le cherche. Rien ne répondait, et l'on croyait la touche morte. Il commence à la lever, se retient, et la couvre de sa main ; sous la cape, elle bouge et tinte, étouffée. Personne ne l'entend : ce n'est qu'une réponse.
   * Un pas plus tard : si le lieu la lui laisse mettre, c'est qu'il n'était pas empêché.
   */
  private *empecher(): Script {
    const w = this.w, p = w.player, son = (id: 'cape' | 'bell' | 'grip', gain: number, rate: number) => { w.audio.sfx(id, { ...p.pos, gain, rate }); }; yield 0; if (p.helmet || !p.frozen) return; son('cape', .5, 1.35);
    // une scène qui lui fait déjà faire quelque chose garde son geste : on n'entend que la cloche
    if (p.anim === null && Math.hypot(p.vel.x, p.vel.y) < 8) { const a = p.anim = 'helm_on', tient = () => p.anim === a; try { yield .13; if (!tient()) return; son('bell', .16, 1.35); son('grip', .3, 1.2); p.animSpeed = 0; yield .16; if (!tient()) return; p.animSpeed = -1; yield .13; } finally { if (tient()) { p.anim = null; p.animSpeed = 1; } } return; }
    yield .1; son('bell', .16, 1.35); son('grip', .3, 1.2); if (p.anim !== 'veiled') return; const x = p.pos.x; try { for (const d of [1, -1, 1, 0]) { p.pos.x = x + d; yield .05; } } finally { if (Math.abs(p.pos.x - x) <= 1) p.pos.x = x; }
  }
  /** À chaque pas, là où l'on ne doit pas partir sans elle : `part`, il est en train de s'en aller. */
  oubliee(part: boolean): boolean { if (!this.at || !part || !this.o.libre()) return !!this.at && part; this.w.run(this.seRetourner()); return true; }

  /**
   * Il allait la laisser, et l'on croyait à un mur. Il s'arrête, les deux mains à sa tête, comme pour l'ôter : rien ; ALORS il se tourne vers elle, et elle répond, là où elle est. Il revient d'un pas vers elle. Le tout pas plus d'une fois toutes les `encore` s ; sinon il revient, rien de plus.
   * Sa lanterne à la main, il n'en a qu'une de libre : il fait non de la tête.
   */
  private *seRetourner(): Script {
    const w = this.w, p = w.player, at = this.at!, l = this.lueur!, z = l.pos.z - 22; this.o.tient(true); p.vel.x = p.vel.y = 0; yield .1;
    if (this.attend <= 0) {
      if (p.hasLantern) { this.vers(at); p.anim = 'refuse_l'; yield .6; } else { w.run(this.eclairer(1.5)); p.anim = 'tete_nue'; for (const [s, g] of [[.36, .5], [.21, .4]] as const) { yield s; w.audio.sfx('touch', { ...p.pos, gain: g, rate: 1.5 }); } yield .4; } p.anim = null; this.vers(at); yield .2;
      this.o.appelle?.(); yield .15; w.audio.sfx('bell', { ...at, gain: .34, rate: 1.6 }); w.ping({ ...at, z: z + 4 }, .3); w.run(pendant(2, k => { const s = Math.sin(k * Math.PI); l.intensity = .6 + 2.2 * s; l.radius = 40 + 44 * s; })); yield .8; this.attend = K.encore;
    } else { this.vers(at); yield .25; }
    this.vers(at); yield .1; const route = chemin(w, p.pos, this.pied ?? at, CORPS.heros) ?? []; let d = 0; if (route.length) { const g = suivre(p, route, K.allure, c => { this.face(c); }); p.anim = 'walk'; for (let n = g.next(); !n.done && d < K.pas; n = g.next()) { d += K.allure / 60; yield 0; } } p.anim = null; this.o.tient(false);
  }
  /** Un peu de jour sur lui, le temps d'un geste : dans le noir d'un passage, on ne le voyait pas faire. */
  private *eclairer(s: number): Script {
    const w = this.w, { x, y } = w.player.pos, l: Light = { id: 'cloche_lui', pos: { x: x + 8, y: y + 26, z: 34 }, radius: 54, color: [.72, .84, 1], intensity: 0, flicker: 0, castsShadow: false };
    w.lights.push(l); try { yield* pendant(s, k => { l.intensity = 1.3 * Math.min(1, k * 7, (1 - k) * 3); }); } finally { w.lights = w.lights.filter(q => q !== l); }
  }
  private face(c: number) { const x = Math.cos(c), y = Math.sin(c); this.w.player.facing = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n'; }
  private vers(q: Vec2) { const p = this.w.player.pos; this.face(Math.atan2(q.y - p.y, q.x - p.x)); }

  /** Un pas ou deux jusqu'à elle, il se baisse, et elle est dans sa main. La première fois de la partie, il la regarde d'abord. */
  private *ramasser(): Script {
    const w = this.w, p = w.player, at = { ...this.at! }; this.o.tient(true); p.vel.x = p.vel.y = 0;
    const cotes = p.pos.x < at.x ? [-1, 1] : [1, -1], place = cotes.map(c => ({ x: at.x + c * K.main, y: at.y - 2 })).find(q => libre(w, q, 4) && chemin(w, p.pos, q, 4)); if (place) { p.anim = 'walk'; yield* suivre(p, chemin(w, p.pos, place, 4)!, K.allure, c => { this.face(c); }); }
    // à l'image où sa main se referme (5e de `pick`), elle quitte le sol : elle est à lui, et peinte avec lui
    p.facing = p.pos.x < at.x ? 'e' : 'w'; p.anim = 'pick'; yield .34; w.audio.sfx('item_take', at); this.enlever(); p.hasHelmet = true; w.flags['cloche_' + this.salle] = 1; yield .4;
    if (!w.flags.vu_cloche) { w.flags.vu_cloche = 1; yield* this.regarder(); } p.anim = null; this.o.tient(false); this.o.prise?.();
  }
  /** Ce qu'il vient de prendre, il le regarde : il la lève vers nous, elle tinte, il la laisse pendre au bout de son bras. */
  private *regarder(): Script {
    const w = this.w, p = w.player, son = (id: 'cape' | 'bell', gain: number, rate = 1) => { w.audio.sfx(id, { ...p.pos, gain, rate }); }, s: DrawSprite = { frame: enMains[0]!, x: p.pos.x, y: p.pos.y + 5, z: 36 }, eclat: Light = { id: 'cloche_vue', pos: { x: p.pos.x, y: p.pos.y + 18, z: 50 }, radius: 70, color: [1, .92, .78], intensity: 0, flicker: 0, castsShadow: false };
    const montre = (k: number) => { s.frame = enMains[Math.round(k * (enMains.length - 1))]!; s.z = 36 + 5 * k; eclat.intensity = 1.5 * k; };
    p.hasHelmet = false; // il la montre : le lieu la dessine, en grand, au bout de ses bras
    try {
      p.facing = 's'; p.anim = 'helm_on'; p.animSpeed = 1; son('cape', .5); yield .12; /* jusque-là, c'est son geste qui la peint */ p.animSpeed = 0; w.extraSprites.push(s); w.lights.push(eclat);
      yield* pendant(.35, k => { montre(k * (2 - k)); }); yield .25; son('bell', .3, 1.6); yield* pendant(1.3, k => { s.frame = tinte[2 + Math.round(2 * (1 - k) * Math.sin(k * 26))]!; }); yield .15; yield* pendant(.25, k => { montre(1 - k); });
    } finally { w.extraSprites = w.extraSprites.filter(o => o !== s); w.lights = w.lights.filter(l => l !== eclat); p.animSpeed = 1; }
    // il la redescend devant lui, et la laisse pendre : la fin du geste où il l'ôte de sa tête, prise au milieu
    p.hasHelmet = true; p.anim = 'helm_off'; p.animSpeed = 14; son('cape', .6); yield 0; p.animSpeed = 1; yield .2; p.anim = null;
  }
}
