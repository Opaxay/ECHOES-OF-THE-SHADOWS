/**
 * CELUI À L'OISEAU, D'UN SEUL MOUVEMENT. Ses gestes dans la chambre (src/art/gestes.ts, tools/chars/veilleur_chambre.ts).
 * Une scène peinte porte son corps et ses pieds ; entre deux scènes il marche, et la marche reprend au même pied, au même instant de la foulée. Rien ne saute, parce que rien ne recommence.
 */
import { ACTEUR, ENTREE, SALUE, SORTIE } from '../art/gestes';
import { LEG_DIRS, STANCE, linger, onGround, strideOf, yawOf } from '../art/stride';
import type { CharFrame } from '../art/chars';
import type { Vec2 } from '../core/types';
import type { GameWorld } from '../world/index';
import { legOf, march, swing, type Foot, type Tread } from '../world/feet';
import type { Script, Watcher, World } from './api';
import { chemin, CORPS, droite } from './voie';

const PAS = 1 / 60, TAU = Math.PI * 2, CAPS = LEG_DIRS, loin = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
/** arrondi : de combien il coupe un angle, px ; freine : sur combien de px il s'arrête, quand rien ne prend sa suite ; s'ébranle en tant de s. */
const K = { arrondi: 30, freine: 30, ebranle: .45 };
/** Où une marche commence ou finit : la place, le cap, l'instant de la foulée. */
interface Bout { at: Vec2; cap: number; phase: number }

/** Un chemin aux angles arrondis, et ce qu'on y trouve à tant de px du départ. `net` : ce trait-là ne touche aucun mur ; un angle se serre autant qu'il le faut. */
function ruban(l: readonly Vec2[], net: (a: Vec2, b: Vec2) => boolean): { long: number; en(s: number): { x: number; y: number; cap: number } } {
  const p: Vec2[] = [l[0]!]; for (let i = 1; i < l.length - 1; i++) {
    const a = l[i - 1]!, b = l[i]!, c = l[i + 1]!, u = loin(a, b), v = loin(b, c); if (u < 1 || v < 1) continue;
    for (let r = Math.min(K.arrondi, u * .5, v * .5); ; r = r > 3 ? r * .6 : 0) {
      const q0 = { x: b.x + (a.x - b.x) * r / u, y: b.y + (a.y - b.y) * r / u }, q1 = { x: b.x + (c.x - b.x) * r / v, y: b.y + (c.y - b.y) * r / v }, arc: Vec2[] = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8, s = 1 - t; arc.push({ x: s * s * q0.x + 2 * s * t * b.x + t * t * q1.x, y: s * s * q0.y + 2 * s * t * b.y + t * t * q1.y }); }
      if (!r || arc.every((q, k) => !k || net(arc[k - 1]!, q))) { p.push(...(r ? arc : [{ ...b }])); break; }
    }
  } p.push(l[l.length - 1]!);
  const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1]! + loin(p[i - 1]!, p[i]!)); const long = d[d.length - 1]!;
  const point = (s: number) => { let i = 1; while (i < p.length - 1 && d[i]! < s) i++; const a = p[i - 1]!, b = p[i]!, k = (s - d[i - 1]!) / Math.max(1e-6, d[i]! - d[i - 1]!); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; };
  return { long, en: s => { const q = point(s), a = point(Math.max(0, s - 5)), b = point(Math.min(long, s + 5)); return { ...q, cap: Math.atan2(b.y - a.y, b.x - a.x) }; } };
}

export class Gestes {
  private phase = 0; private pieds: [Foot, Foot] | null = null; private sens = 0;
  constructor(private w: World, private v: Watcher) {}
  private get clips() { return (this.w as unknown as GameWorld).chars?.veilleur; }

  // ───── une scène ─────
  /** Joue `clip` posé en `at`, de l'instant `de` à `a` (s). `boucle` : jusqu'à ce qu'elle rende vrai. */
  *jouer(clip: string, at: Vec2, a: number, de = 0, boucle?: () => boolean): Script {
    const v = this.v, c = this.clips?.[clip], reste = v.anim.startsWith('chevet_') && v.vue && de === 0 ? this.trop : 0; v.state = 'script'; v.anim = clip; v.animTime = de + reste;
    const vue = { clip, cycle: null, get time() { return v.animTime + 1e-4; }, legs: [], sink: 0, get cap() { return v.cap ?? 0; }, at }; v.vue = vue;
    // son corps est là où l'image le porte : ses pas, sa lueur et son bruit y sont aussi
    const suit = () => { const f = c?.frames[Math.min(c.frames.length - 1, Math.floor(v.animTime * c.fps + 1e-4))] as CharFrame | undefined; if (f?.hand) { v.pos.x = at.x + f.hand.x; v.pos.y = at.y + f.hand.y; } };
    let vu = Math.floor(v.animTime * (c?.fps ?? 30)); const pose = () => { const i = Math.floor(v.animTime * (c?.fps ?? 30) + 1e-4); while (vu < i) { vu++; if (c?.events?.[vu] === 'pas') this.son?.(v.pos); } };
    for (suit(); boucle ? !boucle() : v.animTime < a - PAS / 2; suit(), pose()) yield 0; this.trop = boucle ? 0 : Math.max(0, v.animTime - a);
  }
  private trop = 0; /** un pied se pose */ son: ((at: Vec2) => void) | null = null;
  /** Il n'est plus dans une scène : son corps ordinaire reprend, là où il est. */
  rendre() { this.v.vue = null; this.pieds = null; }

  // ───── la marche entre deux scènes ─────
  private semelles(b: Bout, S: number): [Foot, Foot] {
    return ([0, 1] as const).map((i): Foot => { const s = (((b.phase + i * .5) % 1) + 1) % 1, o = onGround(yawOf(b.cap), i ? 5.4 : -5.4, 0), d = S * STANCE / 2 - s * S; return { at: { x: Math.round(b.at.x + o.x + Math.cos(b.cap) * d), y: Math.round(b.at.y + o.y + Math.sin(b.cap) * d) }, cap: b.cap, k: 1 }; }) as [Foot, Foot];
  }
  /** De `de` à la fin du chemin. `vers` : la scène qui l'attend au bout, et il y arrive du bon pied ; sinon il ralentit et s'arrête. */
  *marcher(de: Bout | null, route: readonly Vec2[], vers: Bout | null, son: (at: Vec2) => void, allure = ACTEUR.allure): Script {
    const v = this.v, g = ACTEUR.pas, depart = de?.at ?? { ...v.pos }, pts = [depart]; if (de) pts.push({ x: depart.x + Math.cos(de.cap) * 12, y: depart.y + Math.sin(de.cap) * 12 });
    for (const q of route) if (loin(q, pts[pts.length - 1]!) > 6) pts.push(q); if (vers) { const u = { x: vers.at.x - Math.cos(vers.cap) * 12, y: vers.at.y - Math.sin(vers.cap) * 12 }; while (pts.length > 1 && loin(pts[pts.length - 1]!, vers.at) < 20) pts.pop(); pts.push(u, vers.at); }
    const r = ruban(pts, (a, b) => droite(this.w, a, b, CORPS.geant - 2)), cycles = (() => { let n = 0; for (let s = 0; s < r.long; s += 2) n += Math.min(2, r.long - s) / strideOf(g, r.en(s).cap); return n; })();
    // il allonge ou raccourcit un peu chaque pas pour tomber juste
    const p0 = de?.phase ?? .3, reste = vers ? ((vers.phase - p0 - cycles) % 1 + 1.5) % 1 - .5 : 0, k = cycles > .4 ? cycles / (cycles + reste) : 1;
    this.phase = p0; const c0 = r.en(0).cap; this.sens = Math.round((de?.cap ?? c0) / TAU * CAPS); this.pieds = this.semelles({ at: depart, cap: de?.cap ?? c0, phase: p0 }, strideOf(g, de?.cap ?? c0));
    v.state = 'script'; v.anim = 'walk'; const pieds = this.pieds, moi = this; let cap = de?.cap ?? c0, tread: Tread = { stride: 1, stance: STANCE, reach: 1, wide: 5.4, drawn: STANCE }; const at = { ...depart };
    v.vue = { get clip() { return `pas_${((moi.sens % CAPS) + CAPS) % CAPS}`; }, get cycle() { return moi.phase + 1e-4; }, time: 0, sink: 0, get cap() { return cap; }, at, get legs() { return ([0, 1] as const).map(i => { const l = legOf(pieds[i], i, at, tread); return { ...l, clip: `leg_pas_${l.heading}` }; }); } };
    for (let s = 0, t = 0; s < r.long - .01; t += PAS) {
      const fin = r.long - s, V = allure / linger(g, this.phase) * (de ? 1 : Math.min(1, .15 + t / K.ebranle)) * (vers || fin > K.freine ? 1 : Math.max(.22, Math.sqrt(fin / K.freine))), pas = Math.min(fin, V * PAS); s += pas;
      const q = r.en(s); cap = q.cap; const S = strideOf(g, cap); tread = { ...tread, stride: S * k, reach: S * STANCE / 2 }; this.phase += pas / tread.stride; at.x = v.pos.x = q.x; at.y = v.pos.y = q.y; v.cap = cap;
      const d = swing(this.sens / CAPS * TAU, cap) / TAU * CAPS; if (Math.abs(d) > .62) this.sens += Math.sign(d) * Math.max(1, Math.round(Math.abs(d) - .12)); for (const f of march(pieds, this.phase, at, cap, tread)) son(f.at); yield 0;
    }
  }

  // ───── les places ─────
  /** Où la scène du lit pose son ancre ; celle du voisin, pour qu'il s'incline à `ici`. */
  ancre(ici: Vec2): Vec2 { return { x: ici.x - SALUE.x, y: ici.y - SALUE.y }; }
  entreeLit(ancre: Vec2): Bout { return { at: { x: ancre.x + SALUE.x + ENTREE.lit, y: ancre.y + SALUE.y }, cap: Math.PI, phase: 0 }; }
  entreeVoisin(ancre: Vec2): Bout { const d = ENTREE.voisin * Math.SQRT1_2; return { at: { x: ancre.x + SALUE.x - d, y: ancre.y + SALUE.y - d }, cap: Math.PI / 4, phase: 0 }; }
  sortieVoisin(ancre: Vec2): Bout { return { at: { x: ancre.x + SALUE.x - SORTIE.voisin, y: ancre.y + SALUE.y }, cap: Math.PI, phase: .5 }; }
  sortieLit(ancre: Vec2): Bout { return { at: { x: ancre.x + ACTEUR.sortie.x, y: ancre.y + ACTEUR.sortie.y }, cap: 0, phase: 0 }; }
  /** Le chemin, sans jamais passer sur nous ni dans un mur : s'il s'arrête tout contre un meuble, il s'y faufile. */
  route(de: Vec2, a: Vec2, autour: readonly { x: number; y: number; r: number }[] = []): Vec2[] { for (let r = CORPS.geant - 1; r > 3; r -= 2) { const l = chemin(this.w, de, a, r, Infinity, autour); if (l) return l; } return [a]; }
}
