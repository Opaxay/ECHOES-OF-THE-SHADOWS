/**
 * PARTI SANS SA LANTERNE. Il l'a toujours en main au lieu suivant : sans un geste, elle aurait l'air de l'avoir suivi toute seule. C'est le corbeau qui la lui rapporte.
 * Il suit tout de haut. Quand le héros s'éloigne sans elle, il descend la prendre par l'anneau et l'emporte vers l'ouest. Devant la porte, le héros lève une main vide, se retourne ; il revient de la gauche de l'image, lentement, se pose sur la porte et la lui tend. La main l'atteint, le noir vient.
 * Si on la voit encore, posée plus à gauche, il n'a pas à sortir de l'image : il la prend là, et vole droit à la porte. Et à deux pas de lui, le héros se baisse et la ramasse.
 * C'est la vraie lanterne, avec sa lumière, à chaque instant au bout du bec. Hors de la porte, rien ne se perd : s'il redescend, le corbeau la remet où il l'a prise ; s'il s'attarde, il l'attend, posé sur la porte.
 */
import { VIEW_H, type Vec2, type Vec3 } from '../core/types';
import type { CharSet } from '../art/chars';
import { RETOUR } from '../art/envol';
import { Pendule, pencher } from '../world/bec';
import type { Held, Script, World } from './api';
import { pendant } from './seuil.echos';

interface Coeur { cameraPos: Vec2; chars: { hero: CharSet } | null; crowBird: { alive: boolean; state: string; offre: boolean; tendre(): void }; lamp: { take(): void } }
/** L'anneau, au-dessus de son pied ; de ses pattes au pied du héros quand il la lui tend, et combien le héros est devant la porte, px. */
const ANNEAU = 10, BRAS = 27, DEVANT = 0;
/** Plus près de la porte que cela, il la ramasse lui-même ; plus à gauche que cela, et dans l'image, le corbeau l'apporte tout droit, px. */
const PAS = 60, DROIT = 40;
/** Loin de tout : là où elle est quand il l'a emportée hors de l'image. */
const AILLEURS: Vec3 = { x: -900, y: 0, z: 0 };
/** Le héros s'attarde : il vient l'attendre sur la porte, s. Il n'arrive pas à la prendre : on n'attend pas plus, s. */
const PATIENCE = 8, TROP = 9;
/** La main levée, qui la cherche ; puis tendue, jusqu'à la toucher, s (tools/chars/hero_tend.ts). */
const VIDE = 19 / 14, TOUCHE = 11 / 14;

/** Quelques pas, tout droit. */
function* marche(w: World, x: number, y: number): Script {
  const p = w.player, de = { ...p.pos }, dx = x - de.x, dy = y - de.y, d = Math.hypot(dx, dy); if (d < 1.5) return;
  if (d > 5) p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; p.anim = 'walk'; yield* pendant(d / 58, k => { p.pos.x = de.x + dx * k; p.pos.y = de.y + dy * k; }); p.anim = null;
}
/** Sort vers le nord par `partir` (le `w.goto` du lieu), en gagnant `porte`, le milieu du passage : il marche encore quand tout est noir, arrêté plus tôt on le verrait ramener ses pieds sous lui. */
function* passer(w: World, partir: () => void, porte: number): Script {
  const p = w.player; p.frozen = true; p.facing = 'n'; p.vel.x = p.vel.y = 0; partir(); const { x: x0, y: y0 } = p.pos; p.anim = 'walk';
  yield* pendant(1.2, k => { p.pos.x = x0 + (porte - x0) * Math.min(1, k * 1.8); p.pos.y = y0 - 17 * k; });
}

export class Rapporteur {
  private etape: 'attend' | 'va' | 'part' | 'file' | 'loin' | 'vient' | 'rend' | 'pose' = 'attend'; private t = 0; private prise: Vec3 = { ...AILLEURS }; private de: Vec3 = { ...AILLEURS }; private pend = new Pendule(8); private scene = false; /** il l'apporte sans sortir de l'image */ private droit = false;
  constructor(private readonly w: World, /** le bord de la porte où il se pose */ private readonly bord: Vec3) {}
  private get oiseau() { return (this.w as unknown as Coeur).crowBird; }
  /** Posé sur la porte, avec elle. */
  private get perche() { return this.etape === 'vient' && this.oiseau.alive && this.oiseau.state === 'sit'; }
  private get seuil(): Vec2 { return { x: this.bord.x + BRAS, y: this.bord.y + DEVANT }; }
  /** Elle est à deux pas de la porte, sur le même sol que lui. */
  private get proche() { const l = this.w.lantern, q = this.seuil; return !l.auBec && Math.abs(l.pos.z - this.w.player.z) < 4 && Math.hypot(l.pos.x - q.x, l.pos.y - q.y) < PAS; }
  /** On la voit, plus à gauche que la porte, et guère plus bas. */
  private get devant() { const l = this.w.lantern.pos, b = this.bord, c = (this.w as unknown as Coeur).cameraPos, y = l.y - l.z; return l.x > c.x + 12 && l.x < b.x - DROIT && y < c.y + VIEW_H - 30 && Math.abs(y - (b.y - b.z)) < 130; }
  private va(e: Rapporteur['etape']) { this.etape = e; this.t = 0; }

  /** Ce qui pend au bec, à chaque image : elle, par l'anneau. Au ras du sol, c'est le sol qui la porte. */
  private readonly tenir: Held = (bec, dt) => {
    const w = this.w, l = w.lantern; if (!l.auBec) return null; const a = this.pend.step(bec.x, dt), sol = this.droit || this.etape === 'part' || this.etape === 'rend' ? this.prise.z : -99, z = Math.max(sol, bec.z - ANNEAU), k = z > sol ? 1 : 0;
    l.pos = { x: bec.x + 6 * Math.sin(a) * k, y: bec.y, z }; const c = (w as unknown as Coeur).chars?.hero.lantern_lit, f = c?.frames[Math.floor(w.time * c.fps) % c.frames.length]; if (!f?.surface) return null;
    const q = pencher(f, f.ax, f.ay - ANNEAU, Math.round(10 * Math.sin(a) * k)); return { frame: q.frame, x: bec.x - q.x, y: bec.y, z: z + ANNEAU - q.z };
  };
  private chercher() {
    const w = this.w, l = w.lantern, sens = (this.droit = this.devant) ? 1 : -1; this.va('va');
    w.crow({ x: l.pos.x, y: l.pos.y }, { z: l.pos.z, seconds: 9, presse: true, lanterne: true, sort: sens, held: this.tenir, facing: w.crowAt ? undefined : sens, take: q => {
      if (q !== 'prise' || this.etape !== 'va' || l.carried) return; this.prise = { ...l.pos }; l.auBec = true; this.pend = new Pendule(8); w.audio.sfx('lantern_take', { ...l.pos, gain: .6 }); if (this.droit) this.venir(); else this.va('part');
    } });
  }
  private venir() { this.va('vient'); this.pend = new Pendule(8); this.w.crow(this.bord, { z: this.bord.z, facing: 1, lanterne: true, held: this.tenir, seconds: 1e4 }); }
  /** Il redescend : elle retourne où il l'avait laissée. */
  private rendre() {
    const w = this.w, l = w.lantern, o = this.prise; this.va('rend'); this.droit = false;
    w.crow({ x: o.x + (w.crowAt && w.crowAt.x > o.x ? 6 : -6), y: o.y - 1 }, { z: o.z, seconds: 1.4, lanterne: true, held: this.tenir, drop: .1, facing: w.crowAt ? undefined : 1, onDrop: () => { l.auBec = false; this.de = { ...l.pos }; this.va('pose'); } });
  }
  private poser() { const l = this.w.lantern; l.pos = { ...this.prise }; l.auBec = false; this.w.audio.sfx('lantern_put', { ...l.pos, gain: .7 }); this.va('attend'); }

  /** `parti` : le héros est là où l'on ne va que pour sortir. */
  update(dt: number, parti: boolean) {
    const w = this.w, l = w.lantern; this.t += dt; if (l.carried) { l.auBec = false; if (this.etape !== 'va' || this.t > TROP) this.va('attend'); return; }
    if (this.etape === 'attend') { if (parti && !w.inEcho && !this.proche) this.chercher(); }
    else if (this.etape === 'va') { if (this.t > TROP || (this.t > .5 && !w.crowAlive)) this.emporter(); }
    // sorti de l'image, sa lueur le suit : elle glisse avec lui hors du cadre, elle ne s'éteint pas d'un coup
    else if (this.etape === 'part') { const c = w.crowAt, v = (w as unknown as Coeur).cameraPos; if (!c || this.t > TROP) this.emporter(); else if (c.x < v.x - 16 || c.y - c.z > v.y + VIEW_H + 16) { w.crow(null); this.va('file'); } }
    else if (this.etape === 'file') { l.pos = { x: l.pos.x - 330 * dt, y: l.pos.y + 330 * dt, z: l.pos.z }; if (this.t > .7) this.emporter(); }
    else if (this.etape === 'loin') { if (!parti && !this.scene) this.rendre(); else if (this.t > PATIENCE && !this.scene) this.venir(); }
    else if (this.etape === 'vient') { if (!w.crowAlive) this.venir(); else if (!parti && !this.scene && this.perche) this.rendre(); }
    else if (this.etape === 'rend') { if (!w.crowAlive || this.t > TROP) this.poser(); }
    else if (this.etape === 'pose') { const k = Math.min(1, this.t / .16), a = this.de, b = this.prise; l.pos = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k * k }; if (k >= 1) this.poser(); }
  }
  /** Elle n'est plus dans l'image. */
  private emporter() { const l = this.w.lantern; if (!l.auBec) this.prise = { ...l.pos }; l.auBec = true; l.pos = { ...AILLEURS }; this.droit = false; this.va('loin'); }

  /** Par la porte, avec elle : dans sa main, ou bientôt. */
  *sortir(partir: () => void, porte: number): Script {
    const w = this.w, p = w.player, b = this.bord, o = this.oiseau, limite = (ok: () => boolean, s: number) => { const t0 = w.time; return () => ok() || w.time - t0 > s; }, but = this.seuil;
    if (!w.lantern.carried && this.etape === 'attend' && this.proche) {
      // elle est là, à ses pieds ou presque : il ne va pas l'oublier
      this.scene = p.frozen = true; p.vel.x = p.vel.y = 0; const l = w.lantern.pos, dx = p.pos.x - l.x, dy = p.pos.y - l.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 11 / d); yield* marche(w, l.x + dx * k, l.y + dy * k); p.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'w' : 'e') : dy > 0 ? 'n' : 's'; (w as unknown as Coeur).lamp.take(); yield .5; yield* marche(w, but.x, but.y);
    }
    if (w.lantern.carried) { yield* passer(w, partir, porte); return; }
    this.scene = p.frozen = true; p.vel.x = p.vel.y = 0; if (this.etape === 'attend') this.chercher();
    // deux ou trois pas, et il est devant la porte
    yield* marche(w, but.x, but.y);
    if (this.etape !== 'vient') {
      // il allait entrer ; sa main monte, comme pour s'éclairer, et elle est vide
      p.facing = 'n'; yield .3; p.facing = 's'; yield .3; p.anim = 'main_vide'; yield VIDE; p.anim = null; const est = (e: Rapporteur['etape']) => this.etape === e; yield limite(() => est('loin') || est('vient'), TROP); if (!est('vient')) { if (!est('loin')) this.emporter(); this.venir(); yield .1; }
    }
    // un cri bas, à l'ouest : il se tourne
    w.audio.sfx('crow', { x: b.x - 260, y: b.y, gain: .3, rate: .86 }); yield .35; p.facing = 'w';
    // il le suit des yeux ; et quand il se pose, il tend la main
    yield limite(() => !!w.crowAt && w.crowAt.x > b.x - 190, 6); p.anim = 'look_up'; const pose = this.perche; o.tendre(); yield limite(() => this.perche, 6); yield pose ? .55 : (RETOUR.n - RETOUR.touche) / RETOUR.fps - .1;
    p.anim = 'tend_main'; w.audio.sfx('cape', { ...p.pos, gain: .4, rate: .9 }); yield TOUCHE; w.audio.sfx('lantern_swing', { ...p.pos, gain: .5, rate: 1.2 }); partir(); yield .5; w.audio.sfx('lantern_take', { ...p.pos, gain: .6 });
  }
}
