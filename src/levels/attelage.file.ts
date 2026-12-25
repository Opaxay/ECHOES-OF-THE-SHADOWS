/**
 * LA FILE. Trente-six hommes attelés deux de front, leurs cordes, la chaîne maîtresse et les deux câbles qui descendent du sommet de la masse. Rien ici ne sait à quoi ils servent : voir attelage.ts.
 * Chacun est une seule image (jambes comprises), prise dans l'atlas du veilleur ; la corde de chacun est peinte dessus, une fois.
 */
import type { CharFrame, CharSet } from '../art/chars';
import { compose } from '../art/chars';
import type { DrawSprite, Frame, Vec2 } from '../core/types';
import type { World } from './api';
import { met, rampe, ton, vide } from './attelage.masse';
import { FILE, homme, masse } from './attelage.room';

const FER = rampe('0e0a18 221c2c 3e3444 685860 a08878'), CORDE = [[52, 34, 40], [122, 86, 66], [186, 140, 96]] as const;
/** Les poses, et de quoi s'en passer tant que l'atlas n'a pas tout. [clip voulu, clip de secours, images par seconde] */
type Pose = 'repos' | 'repos2' | 'tire' | 'force' | 'detele' | 'rattele' | 'incline';
const CLIPS: Record<Pose, readonly [string, string]> = { repos: ['attele_e', 'dort_debout_e'], repos2: ['attele2_e', 'dort_debout_e'], tire: ['tire_e', 'dort_debout_e'], force: ['force_e', 'dort_debout_e'], detele: ['detele_e', 'reveil_debout_e'], rattele: ['rattele_e', 'dort_debout_e'], incline: ['incline_e', 'salue_e'] };
/** Hauteur de la chaîne maîtresse, entre les deux rangs. */
export const CHAINE = { y: 203, z: 33 };

/** La corde d'un homme, de son dos à la chaîne : droite quand il tire, elle pend sinon. */
function encorder(f: CharFrame, mou: number): Frame {
  const h = f.hand ?? { x: -8, y: 0, z: 54 }, x1 = -40, z1 = CHAINE.z + 1, c = f.surface.albedo, ax = Math.max(f.ax, 44), w = ax + Math.max(c.w - f.ax, 4), s = vide(w, c.h);
  const n = 40; for (let i = 0; i <= n; i++) { const k = i / n, x = h.x + (x1 - h.x) * k, z = h.z + (z1 - h.z) * k - mou * Math.sin(Math.PI * k); for (let e = 0; e < 2; e++) met(s, ax + x, f.ay - z + e, CORDE[(i % 3 ? 1 : 0) + (e ? 0 : 1)]!, 0, e ? -.2 : .7, z - e); }
  return compose({ surface: s, ax, ay: f.ay }, f);
}
/** Les images du veilleur ; null sans images (essais). */
export const corpsDe = (w: World): CharSet | null => (w as unknown as { chars?: { veilleur: CharSet } | null }).chars?.veilleur ?? null;
const pretes = new WeakMap<CharSet, Record<Pose, Frame[]>>();
/** Toutes les images de la foule, une fois pour toutes. */
function images(set: CharSet | null): Record<Pose, Frame[]> {
  if (!set) { const f: Frame = { surface: vide(1, 1), ax: 0, ay: 0 }; return Object.fromEntries(Object.keys(CLIPS).map(k => [k, [f]])) as unknown as Record<Pose, Frame[]>; }
  let r = pretes.get(set); if (r) return r; const jambe = (n: number) => set.leg_walk_0!.frames[n]!;
  const entier = (f: CharFrame): CharFrame => ({ ...compose(compose({ ...jambe(12), ax: jambe(12).ax - 5 }, jambe(4)), f), hand: undefined });
  r = Object.fromEntries((Object.entries(CLIPS) as [Pose, readonly [string, string]][]).map(([p, [veut, sinon]]) => { const c = set[veut], l = c ? c.frames : set[sinon]!.frames.filter((_, i) => !(i % 2)).map(entier); return [p, l.map((f, i) => p === 'detele' && i > l.length * .55 ? f : encorder(f, p === 'tire' || p === 'force' ? 5 * Math.abs(1 - 2 * i / l.length) : p === 'incline' ? 9 : 6))]; })) as Record<Pose, Frame[]>;
  pretes.set(set, r); return r;
}

export interface Homme { readonly i: number; readonly sprite: DrawSprite; pose: Pose; t: number; /** il n'est pas à sa place : le jeu montre un vrai veilleur */ parti: boolean }
const DUREE = 1.85, SOUFFLE = 3.4;
export class File {
  readonly hommes: Homme[]; /** de combien la file a avancé depuis le départ, px */ dx = 0;
  private liens: DrawSprite[]; private cables: DrawSprite; private maillons = chaine(); private tendu = tenture(); private vues: Record<Pose, Frame[]>;
  constructor(private w: World, set: CharSet | null) {
    this.vues = images(set); const l = w.extraSprites;
    this.cables = { frame: this.tendu[0]!, x: 0, y: CHAINE.y }; this.liens = Array.from({ length: 10 }, () => ({ frame: this.maillons, x: 0, y: CHAINE.y, z: CHAINE.z - 4 }));
    this.hommes = Array.from({ length: FILE.n }, (_, i) => { const p = homme(0, i), h: Homme = { i, sprite: { frame: this.vues.repos[0]!, x: p.x, y: p.y }, pose: i % 3 ? 'repos' : 'repos2', t: (i * 1.37) % SOUFFLE, parti: false }; return h; });
    l.push(this.cables, ...this.liens, ...this.hommes.map(h => h.sprite)); this.update(0, 0);
  }
  place(i: number): Vec2 { const p = homme(0, i); return { x: p.x + this.dx, y: p.y }; }
  joue(h: Homme, pose: Pose, retard = 0) { h.pose = pose; h.t = -retard; }
  /** Tous à la fois, à un souffle près. */
  tous(pose: Pose, etale = .12) { for (const h of this.hommes) if (!h.parti && h.pose !== 'detele' && h.pose !== 'rattele') this.joue(h, pose, etale * (((h.i * 7) % 11) / 11)); }
  /** `effort` 0..1 : ce que disent les chaînes ; `dx` : où en est la masse. */
  update(dt: number, effort: number, dx = this.dx) {
    this.dx = dx; const cam = this.w.player.pos.x - 276, m = masse(0).x + dx, c = Math.min(this.tendu.length - 1, Math.round(effort * 1.6 * (this.tendu.length - 1)));
    this.cables.x = m; this.cables.frame = this.tendu[c]!; const x0 = m + FILE.corde - 40, x1 = m + FILE.corde + (FILE.n / 2 - 1) * FILE.ecart; this.liens.forEach((s, k) => { const base = Math.max(x0, x0 + Math.floor((cam - 40 - x0) / 72) * 72); s.x = base + k * 72; s.alpha = s.x < x1 - 60 ? 1 : 0; s.z = CHAINE.z - 4; });
    for (const h of this.hommes) {
      h.t += dt; const p = this.place(h.i), s = h.sprite; s.x = p.x; s.y = p.y; s.alpha = h.parti ? 0 : 1; if (h.parti) continue;
      const l = this.vues[h.pose], boucle = h.pose === 'repos' || h.pose === 'repos2', t = Math.max(0, h.t); s.frame = boucle ? l[Math.floor(t / SOUFFLE * l.length) % l.length]! : l[Math.min(l.length - 1, Math.floor(t / DUREE * l.length))]!;
      if ((h.pose === 'tire' || h.pose === 'force') && t >= DUREE) this.joue(h, h.i % 3 ? 'repos' : 'repos2');
    }
  }
}

// ───────────────────────── LE FER ─────────────────────────
/** Deux pas de chaîne maîtresse : 72 px, gros maillons, un plein, un de champ. */
let bout: Frame | null = null;
function chaine(): Frame {
  if (bout) return bout; const w = 74, s = vide(w, 9); for (let x = 0; x < 72; x++) for (let y = 0; y < 8; y++) { const k = x % 12, champ = k >= 7, v = y - 3.5; if (champ ? Math.abs(v) > 1 : !(Math.hypot((k - 3.5) / 1.35, v) < 3.4 && Math.hypot((k - 3.5) / 1.35, v) > 1.7)) continue; met(s, x, y, y < 1.5 ? [214, 140, 84] : ton(FER, .62 - v * .1, x, y), 0, v < 0 ? .7 : -.3, 4 - v); }
  return (bout = { surface: s, ax: 0, ay: 8 });
}
/** De la masse au dernier rang : deux câbles qui partent du sommet, une chaîne au pied. Couchés quand personne ne tire, droits quand ils tirent. */
let tentures: Frame[] | null = null;
function tenture(): Frame[] {
  if (tentures) return tentures; const n = 6, L = FILE.corde - 38, w = L + 20, h = 232;
  return (tentures = Array.from({ length: n }, (_, k) => {
    const mou = 1 - k / (n - 1), s = vide(w, h), ligne = (x0: number, z0: number, x1: number, z1: number, fleche: number, r: number, gros: boolean) => {
      const N = Math.ceil((x1 - x0) * 1.7); for (let i = 0; i <= N; i++) { const t = i / N, x = x0 + (x1 - x0) * t, z = Math.max(1.5, z0 + (z1 - z0) * t - fleche * 4 * t * (1 - t)), sol = z <= 1.6; if (gros) { const m = Math.floor(x) % 12, e = m < 7 ? 3 : 1; for (let v = -e; v <= e; v++) { if (m < 7 && Math.abs(v) < 2 && m > 1 && m < 6) continue; met(s, x, h - 1 - z - v, v === -e && !sol ? [214, 140, 84] : ton(FER, .55 - v * .1, Math.floor(x), v + 9), 0, v < 0 ? .7 : -.3, z + v); } } else for (let v = 0; v <= r; v++) met(s, x, h - 1 - z + v, v === 0 ? [236, 150, 84] : ton(FER, .5 - v * .16, Math.floor(x), v), 0, v ? -.2 : .7, z - v, v === 0 ? .22 : 0); }
    };
    ligne(10, 214, L, CHAINE.z + 22, 46 * mou, 2, false); ligne(6, 208, L - 14, CHAINE.z + 6, 66 * mou, 2, false); ligne(92, 12, L, CHAINE.z, 26 * mou + 2, 3, true);
    return { surface: s, ax: 0, ay: h - 1 };
  }));
}
