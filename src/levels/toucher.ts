/**
 * TOUT RÉPOND. Chaque chose qui a l'air de servir répond à la main : elle bouge, elle tinte, elle est trop haute. Rien ne s'y ramasse et rien ne s'ouvre ainsi : on l'apprend en une seconde au lieu de le chercher dix minutes.
 * Aucune étincelle, aucune touche affichée : ce sont des réponses, pas des invitations. Un lieu donne sa liste et appelle `appuyer` à chaque pas, quand il ne tient pas le héros ; `guetter`, toujours.
 */
import type { Rect, SfxId, Vec2 } from '../core/types';
import type { Script, World } from './api';
import { pendant } from './seuil.echos';
import { chemin, CORPS, suivre } from './voie';

/** `zone` : sur l'image, x et y du monde moins la hauteur. `pied` : d'où il la touche. `si` : elle est là, elle répond. */
export interface Chose { zone: Rect; pied(x: number): Vec2; geste(x: number): Script; si?(): boolean }
/** Ce que le lieu prête. */
export interface Main { tenir(): void; rendre(): void; son(id: SfxId, at: Vec2, gain?: number, rate?: number): void }
/** sous : sans souris, à quelle distance de la place on y est déjà, px. allure : px/s. */
const K = { sous: 26, allure: 80 };
export const zone = (x0: number, x1: number, y0: number, y1: number): Rect => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }), borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), dans = (r: Rect, q: Vec2) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;

export class Toucher {
  protected liste: Chose[] = []; /** il a la main sur l'une d'elles */ actif = false; private attente = 0;
  constructor(protected w: World, protected a: Main) {}
  /** Un appui donné pendant qu'elle répond compte : elle répond encore. */
  guetter() { if (this.actif && this.w.input.pressed('use') && this.attente < 3) this.attente++; }

  /** On vient d'agir, les mains vides et la tête nue, et aucune prise ne répond : c'est à nous. Rend vrai si quelque chose répond. */
  appuyer(va: number, libre?: (pied: Vec2) => boolean): boolean {
    const { hand, cameraPos: c } = this.w as unknown as { hand: { item: unknown; target: unknown }; cameraPos: Vec2 }, p = this.w.player, i = this.w.input;
    if (this.actif || p.frozen || p.veiled || p.helmet || p.charge || this.w.inEcho || !i.pressed('use') || hand.item || hand.target) return false; return this.toucher(i.device === 'kbm' && i.aim ? { x: i.aim.x + c.x, y: i.aim.y + c.y } : null, va, libre);
  }
  /** `vise` : ce que montre la souris, sur l'image ; null à la manette. `va` : jusqu'où il se déplace pour toucher ce qu'on lui montre, px. `libre` : ce pied-là convient. Rend vrai si quelque chose répond. */
  toucher(vise: Vec2 | null, va: number, libre: (pied: Vec2) => boolean = () => true): boolean {
    const w = this.w, p = w.player;
    for (const c of this.liste) {
      if (c.si && !c.si()) continue; const x = vise ? vise.x : p.pos.x, pied = c.pied(x); if (!libre(pied)) continue; const d = Math.hypot(pied.x - p.pos.x, pied.y - p.pos.y); if (vise ? !dans(c.zone, vise) : d > K.sous) continue;
      const route = d < 3 ? [] : chemin(w, p.pos, pied, CORPS.heros, va) ?? chemin(w, p.pos, pied, 3, va); if (!route && d > 34) continue; w.run(this.aller(route ?? [], c, x)); return true;
    }
    return false;
  }
  private *aller(route: Vec2[], c: Chose, x: number): Script {
    const p = this.w.player; this.a.tenir(); this.actif = true; this.attente = 0;
    try { if (route.length) { p.anim = p.hasLantern ? 'walk_l' : 'walk'; yield* suivre(p, route, K.allure, r => { const u = Math.cos(r), v = Math.sin(r); p.facing = Math.abs(u) >= Math.abs(v) ? (u > 0 ? 'e' : 'w') : v > 0 ? 's' : 'n'; }); p.anim = null; }
      for (;;) { p.facing = 'n'; yield* c.geste(x); if (!this.attente) break; this.attente--; p.anim = null; yield 0; } } finally { this.actif = false; this.a.rendre(); }
  }
  /** Il y met la main, elle répond. */
  protected *toque(at: Vec2, sons: readonly (readonly [SfxId, number, number])[], f?: () => void, face: 'n' | 's' = 'n'): Script {
    const p = this.w.player; p.facing = face; p.anim = p.hasLantern ? 'push_rotate_l' : 'push_rotate'; yield .22; f?.(); for (const [id, g, r] of sons) { this.a.son(id, at, g, r); yield .13; } yield .2; p.anim = null;
  }
  /** Le même, et la chose bouge : d'un pixel, deux fois, puis elle est revenue. Son ombre aussi. `noms` : les objets qui bougent. */
  protected *secoue(noms: readonly string[], at: Vec2, sons: readonly (readonly [SfxId, number, number])[]): Script {
    const l = this.w.objects.filter(o => noms.includes(o.model)), de = l.map(o => o.pos.x); this.w.run((function* (): Script { yield .22; try { yield* pendant(.5, k => { l.forEach((o, i) => { o.pos.x = de[i]! + Math.round(1.6 * (1 - k) * Math.sin(k * 24)); }); }); } finally { l.forEach((o, i) => { o.pos.x = de[i]!; }); } })()); yield* this.toque(at, sons);
  }
  /** C'est chaud : il retire sa main, et une étincelle part. */
  protected *brule(at: Vec2, z: number): Script { const p = this.w.player; p.anim = 'push_rotate'; yield .24; this.a.son('lamp_tick', at, .5, 1.2); this.w.burst('ember', { ...at, z }, 4); p.anim = 'refuse'; yield .55; p.anim = null; }
  /** C'est par terre : il met un genou au sol, et y pose la main. */
  protected *baisse(at: Vec2, sons: readonly (readonly [SfxId, number, number])[], f?: () => void): Script { const p = this.w.player; p.anim = 'kneel'; yield .4; f?.(); for (const [id, g, r] of sons) { this.a.son(id, at, g, r); yield .15; } yield .2; p.anim = 'rise'; yield .3; p.anim = null; }
}
