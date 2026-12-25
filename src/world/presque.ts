/**
 * PRESQUE JUSTE. Une question du lieu (« voit-on un enfant ? ») n'a que deux réponses. Entre les deux, le monde répond quand même :
 * le bord de l'ombre tremble, et se calme à mesure qu'elle devient juste ; une lampe qui l'efface en fait pâlir le bord, de son côté ; quelqu'un la suit des yeux.
 * Rien ici ne valide quoi que ce soit. Le lieu ne pose sa question que si quelqu'un regarde, même derrière une porte : on lui fait confiance.
 */
import type { Light, Puppet, Rect, Screen } from '../core/types';
import type { ShapeId } from '../levels/api';
import type { ShapeOptions } from './beliefs';
import { clamp, damp } from './geom';
import type { GameWorld } from './index';
import type { Match } from './shadowmatch';
import { frontLight } from './soleil';
import { SHAPES } from './templates';

/** Ombres prises au hasard, neuf sur dix restent sous à peu près `de` fois le seuil. */
const FORME = { de: .86, a: 1 };
/** Taille : à tant de fois la bonne, plus rien ; px de côté au-delà desquels elle n'est plus à sa place ; marge lue autour de la question. */
const TAILLE = .35, PLACE = 60, MARGE = { x: 48, z: 24 };
/** tant que le lieu n'a pas dit oui, il reste un frémissement */
const PLUS = .9;
/** pas posée d'affilée tant de pas : une question d'un instant ne fait rien trembler */
const TENUE = 24;
/** Celles que rien n'annonce : on tombe dessus, ou on passe à côté. */
const SECRETES: readonly ShapeId[] = ['passeur', 'pere_enfant'];
/** Marionnettes qui ne sont personne. */
const CHOSES: readonly string[] = ['cerfvolant', 'lampe', 'balle'];

export interface Presque { shape: ShapeId; screen: string; /** milieu et pied de l'ombre, coordonnées du monde */ x: number; z: number; w: number; h: number; /** 0 à peine .. 1 juste */ k: number; /** la lampe qui l'efface : où elle est, et la part qu'elle en ôte */ dim: { x: number; k: number } | null }
export interface Question { shape: ShapeId; screen: Screen; rect: Rect; o: ShapeOptions; since: number; last: number; open: boolean }

const lin = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
/** Le rectangle lu : plus large que la question, sans sortir de l'écran. */
export const wider = (r: Rect, s: Screen): Rect => { const x = Math.max(Math.min(s.x0, r.x), r.x - MARGE.x), y = Math.max(0, Math.min(r.y, r.y - MARGE.z)); return { x, y, w: Math.min(Math.max(s.x1, r.x + r.w), r.x + r.w + MARGE.x) - x, h: Math.min(Math.max(s.z1, r.y + r.h), r.y + r.h + MARGE.z) - y }; };
/** 0..1 : bonne forme, puis bonne taille, puis bonne place. `m` est en coordonnées du monde. */
export function justesse(m: Match, { shape, rect: r, o }: Pick<Question, 'shape' | 'rect' | 'o'>): number {
  const h = m.heightPx, taille = o.minH && h < o.minH ? h / o.minH : o.maxH && h > o.maxH ? o.maxH / h : 1, loin = Math.max(r.x - m.x, 0, m.x - r.x - r.w, m.z + h - r.y - r.h - 8);
  return lin(m.score / (SHAPES[shape].threshold * (o.strict ?? 1)), FORME.de, FORME.a) * lin(taille, TAILLE, 1) * (1 - lin(loin, 0, PLACE));
}
/** Celle des lampes qui efface le plus à cet endroit. */
export const gene = (l: readonly Light[], x: number, y: number, z: number): Light | null => l.reduce<Light | null>((b, q) => (!b || frontLight(q, x, y, z) > frontLight(b, x, y, z) ? q : b), null);

export class Presques {
  private asked = new Map<string, Question>();
  /** ce que l'image montre, adouci */
  now: Presque | null = null; private k = 0; private seer: Puppet | null = null;
  constructor(private w: GameWorld) {}
  clear() { this.asked.clear(); this.now = null; this.k = 0; this.seer = null; }

  /** Le lieu vient de poser une question ; `found` : on y a répondu oui, et c'est à lui de le montrer. */
  note(key: string, shape: ShapeId, screen: Screen, rect: Rect, o: ShapeOptions, found: boolean) {
    if (o.loose || o.sound || o.aimed || o.quiet || SECRETES.includes(shape)) return; const t = this.w.tick, q = this.asked.get(key);
    if (q && t - q.last <= 2) { q.last = t; q.open = !found; } else this.asked.set(key, { shape, screen, rect, o, since: t, last: t, open: !found });
  }
  /** `read` : la réponse étalée à une question, sans seuil. */
  update(dt: number, read: (key: string, q: Question) => Presque | null, busy: (r: Rect) => boolean) {
    const w = this.w, t = w.tick; let best: Presque | null = null;
    const quiet = w.inEcho || w.inSnuff || w.player.frozen || w.casque.worn;
    for (const [key, q] of this.asked) { if (t - q.last > 2) { this.asked.delete(key); continue; } if (quiet || !q.open || t - q.since < TENUE) continue; const p = read(key, q); if (p && p.k > (best?.k ?? .04)) best = p; }
    if (best && busy(box(best))) best = null; if (best) { this.now = best.k > PLUS ? { ...best, k: PLUS } : best; this.seer = this.witness(best); } this.k = damp(this.k, best ? 1 : 0, best ? 4 : 6, dt); if (this.k < .02 && !best) { this.now = null; this.seer = null; }
  }
  /** Celui, à l'image, dont les yeux la suivent : le plus proche. */
  private witness(p: Presque): Puppet | null {
    const w = this.w, c = w.cameraPos, ys = w.screen(p.screen)?.y ?? 0; let best: Puppet | null = null, bd = Infinity;
    for (const q of w.puppets.values()) { if (q.echo || q.alpha < .5 || CHOSES.includes(q.kind)) continue; const y = this.wall(q) - q.z, d = Math.hypot(q.x - p.x, y - ys + p.z); if (q.x < c.x || q.x > c.x + 480 || y < c.y || y > c.y + 290 || d >= bd) continue; best = q; bd = d; } return best;
  }
  private wall(q: Puppet) { return this.w.screen(q.screenId)?.y ?? 0; }
  /** Où il regarde, si le lieu ne lui fait rien regarder. */
  gaze(q: Puppet): { x: number; z: number } | null { const p = this.now; return p && q === this.seer && !q.lookAt && !q.floor && p.k * this.k > .25 ? { x: p.x, z: p.z + p.h * .6 + this.wall(q) - (this.w.screen(p.screen)?.y ?? 0) } : null; }
  glow() {
    const p = this.now; if (!p || this.k < .02) return null; const r = box(p);
    return { amount: this.k * (.2 + .3 * p.k), rect: r, onFloor: false, trouble: 1 - p.k, ...(p.dim ? { pale: { u: clamp((p.dim.x - r.x) / r.w, 0, 1), k: p.dim.k } } : {}) };
  }
}
const box = (p: Presque): Rect => ({ x: p.x - p.w / 2 - 3, y: Math.max(0, p.z - 1), w: p.w + 6, h: p.h + 4 });
