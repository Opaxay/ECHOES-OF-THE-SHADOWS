/**
 * CELUI QUI NE S'EST PAS RECOUCHÉ. Un petit, la première fois que la lampe passe : elle prend l'allée, lui prend par derrière, sa lampe à la main,
 * et reste debout tant qu'il reste près d'elle. Il saute les trous que nous ne sauterons pas, et finit par lâcher ce qu'il portait à quelqu'un.
 */
import { MODELS } from '../art/models/index';
import { coureur, COURSE } from '../art/rangs';
import { voxelFrame } from '../art/voxsprite';
import type { DrawSprite, Light, Vec2 } from '../core/types';
import { coulerImage } from '../puppets';
import type { Ronde, World } from './api';
import { FLAMME } from './grenier.dessins';
import { LIGNE, PLAN as P } from './grenier.room';

/** Sa ligne sur la bande : au ras de la cloison, derrière nous. Du pied de la lampe jusque-là, par le bout de la banquette. */
const BANDE = P.a + 6, DETOUR: Vec2[] = [{ x: 25, y: LIGNE + 5 }, { x: 28, y: P.a + 40 }, { x: 34, y: P.a + 14 }, { x: 46, y: BANDE }];
/** px/s ; ce qu'il garde de distance avec elle, et avec nous ; le saut : s, hauteur, de combien au moins et au plus ; s ramassé avant ; px d'une foulée ; où son pied accroche */
const K = { vite: 76, garde: 14, large: 25, saut: .5, haut: 15, min: 26, max: 64, elan: .22, foulee: 31, chute: 568 };
/** La chute, image par image : laquelle, s. Il bascule, touche, reste là ; puis la tête, et une main qui cherche devant. Sa lampe part pendant qu'il bascule, et il ne glisse plus dès qu'il est à terre. */
const CHUTE = [[0, .07], [1, .07], [2, .06], [3, .09], [4, .11], [3, .42], [4, .1], [5, .2], [6, .12], [7, .26], [8, .14], [7, .3], [8, .1]] as const, LAMPE = .12, TERRE = .2;
type Etat = 'debout' | 'court' | 'guette' | 'saute' | 'tombe' | 'dort';

export class Petit {
  private at: Vec2 = { ...DETOUR[0]! }; private z = 0; private etat: Etat = 'debout'; private t = 0; private etape = 1; private foulee = 0; private saut = { de: 0, a: 0 }; private alpha = 0; /** l'encre s'en va : elle glisse à ses pieds ; sinon elle descend de sa tête */ private part = false; private tenue = false;
  private cote: 1 | -1 = -1; private sprites: DrawSprite[] = []; private lueur: Light = { id: 'petit', pos: { x: 0, y: 0, z: 14 }, radius: 62, color: [1, .72, .4], intensity: 0, flicker: .3, castsShadow: false };
  /** `porte(x)` : quelqu'un est-il debout là, ou le plancher y est-il ? `lache` : sa lampe lui échappe, d'ici */
  constructor(private w: World, private porte: (x: number) => boolean, private lache: (de: Vec2, z: number) => void) { w.lights.push(this.lueur); }
  private va(e: Etat) { this.etat = e; this.t = 0; }
  private pied(v: number, dt: number) {
    const n = Math.floor(this.foulee * 2); this.foulee += v * dt / K.foulee; if (Math.floor(this.foulee * 2) === n || this.at.x > P.bande.x0 + 40) return;
    // ses pieds nus sur les planches, puis plus rien : une ombre ne fait pas de bruit
    this.w.audio.sfx(this.at.x < P.bande.x0 ? 'step_wood' : 'step_shadow', { x: this.at.x, y: this.at.y, gain: .3, rate: 1.5 });
  }
  /** Faux quand on n'a plus besoin de lui. */
  update(dt: number, r: Ronde | null): boolean {
    const p = this.at, but = r ? this.place(r.at.x - K.garde) : 0; this.t += dt; let pose: number = COURSE.debout;
    if (this.etat === 'debout') { if (r && r.travelled > 9) this.va('court'); }
    else if (this.etat !== 'dort' && this.etat !== 'tombe' && (!r || r.power < .3 || r.dir.x < 0)) { // elle s'en va, il s'éteint avec elle
      this.part = true; this.alpha -= dt / .5; if (this.alpha <= 0) this.ranger(); else this.montrer(this.etat === 'saute' ? COURSE.saute : COURSE.debout, dt); return true;
    }
    if (this.etat !== 'dort') { this.part = false; this.alpha = Math.max(this.alpha, r?.power ?? 0); }
    if (this.etat === 'court') {
      const q = DETOUR[this.etape];
      if (q) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), v = K.vite * dt; if (d <= v) this.etape++; else { p.x += dx / d * v; p.y += dy / d * v; } this.pied(K.vite, dt); pose = this.course(); }
      else {
        const v = Math.max(0, Math.min(K.vite, (but - p.x) * 4)); p.y = BANDE;
        if (!this.porte(p.x + 7)) this.va('guette'); else if (v > 6) { p.x += v * dt; this.pied(v, dt); pose = this.course(); } else pose = r!.waiting ? COURSE.ramasse : COURSE.debout;
        if (p.x > K.chute) { this.va('tombe'); this.tenue = true; }
      }
    }
    if (this.etat === 'guette') {
      pose = this.t > .12 ? COURSE.ramasse : COURSE.debout; let l = 0; for (let d = K.min; d <= K.max && !l; d += 2) if (this.porte(p.x + d) && this.porte(p.x + d + 8)) l = p.x + d + 4;
      if (this.porte(p.x + 7)) this.va('court'); else if (l && this.t > K.elan + .12) { this.saut = { de: p.x, a: l }; this.va('saute'); }
    }
    if (this.etat === 'saute') { const k = Math.min(1, this.t / K.saut); pose = COURSE.saute; p.x = this.saut.de + (this.saut.a - this.saut.de) * k; this.z = K.haut * 4 * k * (1 - k); if (k >= 1) { this.z = 0; this.va('court'); } }
    if (this.etat === 'tombe') {
      let i = 0, s = this.t; while (i < CHUTE.length && s >= CHUTE[i]![1]) s -= CHUTE[i++]![1]; pose = i < CHUTE.length ? COURSE.tombe + CHUTE[i]![0] : COURSE.fin; if (this.t < TERRE) p.x += (1 - this.t / TERRE) * K.vite * .8 * dt;
      if (this.tenue && this.t > LAMPE) { this.tenue = false; const m = this.pend ?? this.main(pose); this.lache({ x: p.x + m.x + 3, y: p.y + 1 }, m.z - 9); } if (i >= CHUTE.length) this.va('dort');
    }
    if (this.etat === 'dort') { pose = COURSE.fin; this.part = true; this.alpha = Math.max(0, 1 - this.t / 1.3); if (!this.alpha) { this.effacer(); return false; } }
    this.montrer(pose, dt); return true;
  }
  /** Où se tenir près d'elle : jamais sur nous. Il reste du côté où il est, et n'en change que si elle l'emmène franchement de l'autre. */
  private place(x: number): number {
    const p = this.w.player, d = x - p.pos.x; if (p.z > 0 || p.pos.y > P.bande.y1) return x; if (Math.abs(d) >= K.large) { this.cote = d > 0 ? 1 : -1; return x; } return p.pos.x + this.cote * K.large;
  }
  private course() { return Math.floor((this.foulee % 1) * COURSE.pas); }
  private main(k: number) { return coureur().mains[k]!; }
  private effacer() { this.w.extraSprites = this.w.extraSprites.filter(s => !this.sprites.includes(s)); this.sprites = []; }
  /** Elle est repartie sans lui, ou on l'a rappelée : il recommencera au passage suivant. */
  private ranger() { this.at = { ...DETOUR[0]! }; this.z = 0; this.etape = 1; this.alpha = 0; this.pend = null; this.lueur.intensity = 0; this.effacer(); this.va('debout'); }
  /** ce que pèse sa lampe : elle suit sa main avec un peu de retard, elle ne saute pas d'une image à l'autre avec elle */
  private pend: { x: number; z: number } | null = null;
  private montrer(k: number, dt: number) {
    this.effacer(); const x = Math.round(this.at.x), y = Math.round(this.at.y), h = this.main(k), a = this.pend ?? h, v = Math.min(1, dt * 14), p = this.pend = { x: a.x + (h.x - a.x) * v, z: a.z + (h.z - a.z) * v }, m = { x: Math.round(p.x), z: Math.round(p.z) }, tient = this.etat === 'tombe' ? this.tenue : this.etat !== 'dort';
    Object.assign(this.lueur.pos, { x: x + m.x, y: y + 6, z: this.z + 14 }); this.lueur.intensity = .55 * this.alpha * (tient ? 1 : this.etat === 'tombe' ? Math.max(0, 1 - (this.t - LAMPE) / .3) : 0); if (this.alpha <= 0) return;
    this.sprites.push({ frame: coulerImage(coureur().images[k]!, this.alpha, this.part), x, y, z: Math.round(this.z) });
    if (tient) { const z = Math.round(this.z) + m.z; this.sprites.push({ frame: voxelFrame(MODELS.veilleuse, 0, 0), x: x + m.x + 3, y: y + 1, z: z - 9, alpha: this.alpha }, { frame: FLAMME[Math.floor(this.w.time * 10) % 3]!, x: x + m.x + 3, y: y + 1.5, z, alpha: this.alpha }); }
    this.w.extraSprites.push(...this.sprites);
  }
}
