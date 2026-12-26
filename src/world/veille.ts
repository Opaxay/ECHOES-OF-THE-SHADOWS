/**
 * APRÈS LE COUP. Celui qui porte `veille` revient sur celui qu'il vient de prendre (images : tools/chars/veilleur_veille.ts).
 * Entière la première fois de la partie, courte ensuite : elle tient alors dans le silence qui suivait déjà le coup. De la prise à la main rendue, réveil compris : 10 s, puis 5,5 s au plus ; jamais de noir vide.
 * Le temps du lieu est arrêté (snuff.ts) ; seuls lui, l'étoffe et l'eau bougent encore.
 */
import { DT, type DrawSprite, type Light, type SfxId, type Vec2 } from '../core/types';
import type { Script, Watcher } from '../levels/api';
import { clamp, dist, pushOut, smooth } from './geom';
import type { GameWorld } from './index';

/** `fond` : quand le noir revient. `ouvre` : l'oeil s'habitue, s. Ce qu'on entend : seconde, bruit, force, hauteur. Très peu, et rien quand c'est court. */
interface Suite { clip: 'apres' | 'court'; s: number; ouvre: number; fond: number; sons: readonly [number, SfxId, number, number][] }
const ENTIERE: Suite = { clip: 'apres', s: 7, ouvre: .55, fond: 6.5, sons: [[1.16, 'touch', .3, .7], [1.38, 'touch', .3, .66], [3.72, 'step_cloth', .4, .7], [4.62, 'step_cloth', .22, .6], [6.1, 'bell_cracked', .5, .56]] };
const COURTE: Suite = { clip: 'court', s: 2.5, ouvre: .3, fond: 2.12, sons: [] };
/** Le corps couché, depuis les pieds du gardien tourné vers l'est, px ; ce qu'il faut de place à chacun ; et de combien tous deux peuvent glisser dans le noir pour la trouver. */
const CORPS: readonly Vec2[] = [12, 23, 34, 45, 56].flatMap(x => [{ x, y: 4 }, { x, y: 13 }]), PLACE = { lui: 9, corps: 2, objet: 9 }, ECARTS = [0, 6, 12, 18, 25, 33], /** la salle autour d'eux, sans lampe */ PENOMBRE = .22;

/** Où il peut s'agenouiller près de lui, tout le corps sur le sol nu ; null : nulle part, on s'en tient au noir. */
export function place(w: GameWorld, v: Watcher): Vec2 | null {
  const nu = (q: Vec2, r: number) => { const o = pushOut(q, r, w.room.solids); return Math.hypot(o.x - q.x, o.y - q.y) < .2 && !w.overVoid(q.x, q.y); };
  for (const r of ECARTS) for (let i = 0; i < (r ? 12 : 1); i++) {
    const at = { x: Math.round(v.pos.x + r * Math.cos(i * Math.PI / 6)), y: Math.round(v.pos.y + r * Math.sin(i * Math.PI / 6)) }, corps = CORPS.map(q => ({ x: at.x + v.facing * q.x, y: at.y + q.y }));
    if (nu(at, PLACE.lui) && corps.every(q => nu(q, PLACE.corps) && w.objects.every(o => o.visible === false || dist(o.pos, q) > PLACE.objet))) return at;
  } return null;
}

export function* veiller(w: GameWorld, v: Watcher, at: Vec2): Script {
  const s = w.flags.vu_capture ? COURTE : ENTIERE, p = w.player, reste = w.chars?.veilleur[`${s.clip}_reste`], c = { x: at.x + v.facing * 30, y: at.y + 8 }; w.flags.vu_capture = 1;
  const corps: DrawSprite | null = reste ? { frame: reste.frames[0]!, ...at, flipX: v.facing === -1 } : null, lueur: Light = { id: 'capture', pos: { x: c.x + v.facing * 6, y: c.y + 30, z: 50 }, radius: 125, color: [.74, .81, 1], intensity: 0, flicker: 0, castsShadow: false, lointaine: true };
  p.visible = false; if (corps) w.extraSprites.push(corps); w.lights.push(lueur); v.anim = s.clip; v.animTime = 0; w.watcherAI.shift(v, at, v.facing === 1 ? 0 : Math.PI, DT); w.camera.focus = { x: c.x, y: c.y - 8 };
  for (let t = 0; t < s.s; t += DT) {
    v.animTime = t; w.snuffing.dark = Math.max(PENOMBRE, 1 - smooth(clamp(t / s.ouvre, 0, 1)), smooth(clamp((t - s.fond) / (s.s - s.fond - DT), 0, 1))); lueur.intensity = .95;
    if (corps) corps.frame = reste!.frames[Math.min(reste!.frames.length - 1, Math.floor(t * reste!.fps + 1e-6))]!;
    for (const [a, id, gain, rate] of s.sons) if (a > t - DT && a <= t) w.sfx(id, c, { gain, rate }); yield 0;
  }
}
