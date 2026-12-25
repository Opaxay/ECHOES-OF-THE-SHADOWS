/**
 * PAR LÀ. Au dernier arrêt plus rien n'avance : il faut que l'oeil trouve seul la tranchée où la voie passe la crête (PASSAGE). Sans un mot, trois choses y vont : les rails, un filet de phalènes qui remonte la file et sort avec eux, et quelqu'un qu'on connaît, posé sur le talus.
 * `force` 0 : rien ; 1 : on vient d'arriver là ; 2 : on a dit adieu à celui qui est tombé, ou on l'a laissé.
 */
import type { DrawSprite, Frame } from '../core/types';
import type { World } from './api';
import { crete, PASSAGE, queue, CRANS, TOURNE } from './attelage.room';
import { PHALENE } from './route.gens';

/** Combien elles sont, selon `force`, trois par trois ; px/s ; d'où elles partent, derrière lui ; le chemin qu'elles suivent, devant la file ; s entre deux cris. */
const K = { combien: [0, 9, 21], vite: 58, avant: 250, y: 233, z: 19, cri: 7.5 };
/** Sur le talus d'en face, bien noir contre le ciel. */
const PERCHE = { x: PASSAGE.x + 36, y: crete(PASSAGE.x + 36) + 2 };
/** À l'ombre, elles ont pris un peu du soleil où elles vont. */
const DOREES: readonly Frame[] = PHALENE.map(f => { const { albedo, geo, mat } = f.surface, a = { ...albedo, data: albedo.data.slice() }, m = { ...mat, data: mat.data.slice() }; for (let i = 0; i < a.data.length; i += 4) if (a.data[i + 3]) { const k = .55 + .45 * Math.max(a.data[i]!, a.data[i + 1]!, a.data[i + 2]!) / 255; a.data.set([255 * k, 214 * k, 138 * k], i); m.data[i] = 165; m.data[i + 3] = 255; } return { ...f, surface: { albedo: a, geo, mat: m } }; });
interface Phalene { s: DrawSprite; x: number; g: number; dehors: boolean }

export class Sortie {
  force: 0 | 1 | 2 = 0; private l: Phalene[] = []; private pose = false; private crier = 0; private cris = 0;
  constructor(private w: World) { for (let i = 0; i < K.combien[2]!; i++) { const s: DrawSprite = { frame: PHALENE[0]!, x: 0, y: 0, z: 0, alpha: 0 }; this.l.push({ s, x: -1, g: i * 2.399, dehors: true }); w.extraSprites.push(s); } }
  update(dt: number) {
    const w = this.w, p = w.player.pos, n = K.combien[this.force]!, t = w.time;
    this.l.forEach((q, i) => {
      if (q.dehors) { q.s.alpha = 0; if (i >= n) return; q.dehors = false; q.x = Math.max(queue(CRANS), Math.min(p.x, TOURNE) - K.avant + (K.avant + 160) * ((Math.floor(i / 3) * .618 + t * .31) % 1) + (i % 3) * 19); }
      q.x += dt * K.vite * (1 + .2 * Math.sin(Math.floor(i / 3) * 2.4 + t * .4)); const u = Math.max(0, Math.min(1, (q.x - TOURNE) / (PASSAGE.x - TOURNE))), e = u * u, sol = K.y + 7 * Math.sin(q.g * 5), haut = K.z + 8 * Math.sin(q.g * 7);
      const ombre = q.x < TOURNE - 20; q.s.frame = (ombre ? DOREES : PHALENE)[Math.floor(t * 11 + i) % 2]!; q.s.x = q.x + 5 * Math.sin(t * 2.1 + q.g); q.s.y = sol + (crete(PASSAGE.x) + 1 - sol) * e; q.s.z = haut + (24 - haut) * e + 6 * Math.sin(t * 2.7 + q.g * 2); q.s.alpha = 1;
      q.s.tint = ombre ? undefined : [.34, .2, .3]; // dorées devant la file ; noires contre la lumière
      if (q.x > PASSAGE.x + 6 || q.x < p.x - 420 || (i >= n && q.x > p.x + 260)) q.dehors = true;
    });
    if (!this.force || Math.abs(p.x - PERCHE.x) > 330 || w.player.frozen) return;
    if (!this.pose) { this.pose = true; this.crier = 1.9; w.crow(PERCHE, { seconds: 1e4 }); }
    if ((this.crier -= dt) <= 0 && this.cris < (this.force > 1 ? 5 : 1) && Math.hypot(p.x - PERCHE.x, p.y - PERCHE.y) > 40) { this.crier = K.cri; this.cris++; w.audio.sfx('crow', { ...PERCHE, gain: .55 }); }
  }
  /** On a fini ici : il appelle tout de suite. */
  insister() { if (this.force === 2) return; this.force = 2; this.cris = 0; this.crier = .4; }
}
