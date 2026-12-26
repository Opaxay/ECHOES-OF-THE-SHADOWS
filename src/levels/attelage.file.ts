/**
 * LA FILE. Trente-quatre hommes attelés deux de front, leurs cordes, la chaîne maîtresse et les deux câbles qui descendent du sommet de la masse. Rien ici ne sait à quoi ils servent : voir attelage.ts.
 * Chacun est une seule image (jambes comprises), prise dans l'atlas du veilleur (`veilleur3`) ; la corde de chacun est peinte dessus, une fois.
 */
import type { CharFrame, CharSet } from '../art/chars';
import { compose } from '../art/chars';
import { HALAGE, HALAGE_BONDS } from '../art/stride';
import type { DrawSprite, Frame, Vec2 } from '../core/types';
import type { World } from './api';
import { met, rampe, ton, vide } from './attelage.masse';
import { FILE, homme, masse, PAS, petit } from './attelage.room';

const lisse = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
const FER = rampe('0e0a18 221c2c 3e3444 685860 a08878'), CORDE = [[52, 34, 40], [122, 86, 66], [186, 140, 96]] as const;
/** Les poses : [clip de `veilleur3`, combien de s il dure ici]. Tirer va un rien moins vite que l'atlas : un pas de la masse dure 2,05 s. */
type Pose = 'repos' | 'repos2' | 'tire' | 'force' | 'detele' | 'rattele' | 'incline' | 'dresse' | 'tourne' | 'remet';
const CLIPS: Record<Pose, readonly [string, number]> = { repos: ['attele_e', 4.6], repos2: ['attele2_e', 4.6], tire: ['tire_e', 2.05], force: ['force_e', 2.05], detele: ['detele_e', 2.2], rattele: ['rattele_e', 3.2], incline: ['incline_e', 3.4], dresse: ['incline_e', 4], tourne: ['', 1.5], remet: ['', 1.5] };
/** Debout, un instant, puis de nouveau dans la sangle : les images d'`incline_e` prises jusqu'à la plus haute, une par dixième de seconde. */
export const DEBOUT = { leve: .8, baisse: 3.1 };
const DRESSE = [0, 3, 6, 8, 10, 12, 14, 16, 16, 16, 16, 17, 17, 17, 18, 18, 18, 18, 18, 18, 18, 18, 18, 17, 17, 17, 17, 16, 16, 16, 16, 14, 12, 10, 8, 7, 5, 4, 2, 1, 0];
/** Quand la sangle quitte son dos, quand sa main la lâche ; quand il la prend, quand elle est sur lui. */
export const SANGLE = { quitte: .88, lache: 1.53, prend: .72, porte: 1.8 };
/** Quelqu'un a sonné l'adieu : ils se redressent (`leve`, s), laissent la sangle, et se tournent vers lui (`tour`, s). Puis ils saluent, un peu plus bas à chaque geste juste : l'image de `salue_s`, de debout à la révérence. */
const FACE = { leve: .85, tour: .55, vite: 12, onde: 520 };
export const SALUT = { debout: 0, coeur: 8, penche: 14, bas: 23 } as const;
/** Hauteur de la chaîne maîtresse, entre les deux rangs. */
export const CHAINE = { y: 203, z: 33 };

/** La corde d'un homme, de son dos à la chaîne : droite quand il tire, elle pend sinon. */
function encorder(f: CharFrame, mou: number): Frame {
  const h = f.hand ?? { x: -8, y: 0, z: 54 }, x1 = -40, z1 = CHAINE.z + 1, c = f.surface.albedo, ax = Math.max(f.ax, 44), w = ax + Math.max(c.w - f.ax, 4), s = vide(w, c.h);
  const n = 40; for (let i = 0; i <= n; i++) { const k = i / n, x = h.x + (x1 - h.x) * k, z = h.z + (z1 - h.z) * k - mou * Math.sin(Math.PI * k); for (let e = 0; e < 2; e++) met(s, ax + x, f.ay - z + e, CORDE[(i % 3 ? 1 : 0) + (e ? 0 : 1)]!, 0, e ? -.2 : .7, z - e); }
  return compose({ surface: s, ax, ay: f.ay }, f);
}
/** Un homme tourné du cap 0 (l'est) au sud, sur ses deux jambes : l'atlas les donne à part. `k` 0..1 : où il en est. */
function campe(set: CharSet, corps: CharFrame, k: number): Frame {
  const a = k * Math.PI / 2, h = Math.round(k * 4), mis = (f: Frame, x: number, y: number): Frame => ({ surface: f.surface, ax: f.ax - Math.round(x), ay: f.ay - Math.round(y) }), droite = set[`leg_walk_${h}`]?.frames[4], gauche = set[`leg_walk_${(24 - h) % 16}`]?.frames[5], sole = set.shade?.frames[h]; if (!droite || !gauche) return corps;
  const x = 6 * Math.sin(a), y = 3 * Math.cos(a) + .5, l: Frame[] = [mis(miroir(gauche), x, -y), mis(droite, -x, y)]; if (sole) l.unshift(mis(sole, -x, y), mis(sole, x, -y)); return compose(l.reduce((b, o) => compose(b, o)), corps);
}
function miroir(f: Frame): Frame {
  const { w, h } = f.surface.albedo, s = vide(w, h); for (const c of ['albedo', 'geo', 'mat'] as const) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = (y * w + w - 1 - x) * 4; s[c].data.set(f.surface[c].data.subarray(o, o + 4), q); if (c === 'geo') s.geo.data[q] = 255 - f.surface.geo.data[o]!; }
  return { surface: s, ax: w - 1 - f.ax, ay: f.ay };
}
/** Tournés vers nous : le quart de tour, l'attente, le salut ; et les deux derniers, vus dans un miroir, pour ceux qui saluent de la main gauche. */
interface Faces { tour: Frame[]; attend: readonly [Frame[], Frame[]]; salue: readonly [Frame[], Frame[]] }
/**
 * Trente-quatre hommes, pas trente-quatre copies. Une fois tournés vers lui, chacun a sa main, sa façon de se tenir et son souffle. `bas` : de combien d'images il s'incline de plus que les autres ; `T`, `de` : son souffle, s ;
 * `vite` : son pas dans le salut ; `tremble` : l'un d'eux ne tient pas sa main tranquille ; `teinte` : son bronze à lui.
 */
const alea = (i: number, n: number) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
const BRONZES = [[1, 1, 1], [.9, .91, .98], [1.07, 1.02, .92], [.95, 1.04, 1.02], [1.03, .95, .92]] as const;
const HOMMES = Array.from({ length: FILE.n }, (_, i) => ({ gauche: alea(i, 1) < .42 ? 1 as const : 0 as const, bas: -.4 + 2 * alea(i, 2), T: 3.4 + 1.8 * alea(i, 3), de: 9 * alea(i, 4), vite: .8 + .45 * alea(i, 5), tremble: i % 9 === 4, teinte: BRONZES[Math.floor(alea(i, 6) * BRONZES.length)]! }));
/** Au plus bas du salut, l'atlas tient la pose quatorze images de long : l'étoffe et le dos y bougent à peine. On les parcourt au rythme de chacun. */
const TENUE = { milieu: 23.5, course: 6.5, fin: 30 };
const faces = new WeakMap<CharSet, Faces>();
function deFace(set: CharSet | null): Faces | null {
  let r = set && faces.get(set); if (r) return r; const spin = set?.spin_cw?.frames, idle = set?.idle_s?.frames, salue = set?.salue_s?.frames; if (!set || !spin?.[0]?.surface || !idle || !salue) return null; const deux = (l: readonly CharFrame[]): [Frame[], Frame[]] => { const d = l.map(f => campe(set, f, 1)); return [d, d.map(miroir)]; };
  r = { tour: Array.from({ length: 9 }, (_, i) => campe(set, spin[i]!, i / 8)), attend: deux(idle), salue: deux(salue.slice(0, TENUE.fin + 1)) }; faces.set(set, r); return r;
}
/** Les images du veilleur ; null sans images (essais). */
export const corpsDe = (w: World): CharSet | null => (w as unknown as { chars?: { veilleur: CharSet } | null }).chars?.veilleur ?? null;
const pretes = new WeakMap<CharSet, Record<Pose, Frame[]>>();
/** Toutes les images de la foule, une fois pour toutes. */
function images(set: CharSet | null): Record<Pose, Frame[]> {
  let r = set && pretes.get(set); if (r) return r; const rien: Frame = { surface: vide(1, 1), ax: 0, ay: 0 }, mou = (p: Pose, k: number) => (p === 'tire' || p === 'force' ? 6 * Math.min(1, Math.abs(1 - 2 * k) ** 2 * 1.4) : p === 'incline' ? 9 : 6);
  r = Object.fromEntries((Object.entries(CLIPS) as [Pose, readonly [string, number]][]).map(([p, [clip, s]]) => { const l = set?.[clip]?.frames ?? []; return [p, !clip || p === 'dresse' || !l[0]?.surface ? [rien] : l.map((f, i) => { const k = i / Math.max(1, l.length - 1), t = k * s; return (p === 'detele' && t > SANGLE.quitte) || (p === 'rattele' && t < SANGLE.porte) ? f : encorder(f, mou(p, k)); })]; })) as Record<Pose, Frame[]>;
  r.dresse = DRESSE.map(i => r!.incline[i] ?? rien); if (set) pretes.set(set, r); return r;
}

/** `pas` : ce qu'il a marché depuis le départ, px. Il n'avance qu'en changeant d'image : ses pieds ne glissent pas. */
export interface Homme { readonly i: number; readonly sprite: DrawSprite; pose: Pose; t: number; pas: number; /** il n'est pas à sa place : le jeu montre un vrai veilleur */ parti: boolean; /** où en est son salut, en images */ salut: number }
const SOUFFLE = CLIPS.repos[1];
export class File {
  readonly hommes: Homme[]; /** de combien la masse a avancé depuis le départ, px */ dx = 0; /** où ils en seront quand ils auront fini de tirer */ private but = 0;
  private liens: DrawSprite[]; private cables: DrawSprite; private maillons = chaine(); private tendu = tenture(); private vues: Record<Pose, Frame[]>; private faces: Faces | null;
  /** Quelqu'un a sonné l'adieu : ils sont tournés vers lui. `but` : jusqu'où ils saluent ; `t` : depuis quand. */ private salut = { ouverte: false, but: 0, t: 0, x: 0 };
  constructor(private w: World, set: CharSet | null, dx = 0) {
    this.vues = images(set); this.faces = deFace(set); const l = w.extraSprites; this.dx = this.but = dx;
    this.cables = { frame: this.tendu[0]!, x: 0, y: CHAINE.y }; this.liens = Array.from({ length: 10 }, () => ({ frame: this.maillons, x: 0, y: CHAINE.y, z: CHAINE.z - 4 }));
    this.hommes = Array.from({ length: FILE.n }, (_, i) => { const p = homme(0, i), h: Homme = { i, sprite: { frame: this.vues.repos[0]!, x: p.x + dx, y: p.y }, pose: 'repos', t: 0, pas: dx, parti: false, salut: 0 }; this.reposer(h); return h; });
    l.push(this.cables, ...this.liens, ...this.hommes.map(h => h.sprite)); this.update(0, 0);
  }
  /** Où il est ; où sa sangle l'attend. */
  place(i: number): Vec2 { const p = homme(0, i); return { x: p.x + this.hommes[i]!.pas, y: p.y }; }
  attache(i: number): Vec2 { const p = homme(0, i); return { x: p.x + this.dx, y: p.y }; }
  joue(h: Homme, pose: Pose, retard = 0) { h.pose = pose; h.t = -retard; }
  private reposer(h: Homme) { delete h.sprite.tint; this.joue(h, h.i % 3 ? 'repos' : 'repos2'); h.t = (h.i * 1.37 + h.pas * .1) % SOUFFLE; }
  get tournee() { return this.salut.ouverte; }
  /** Sa sangle est par terre. */
  libre(h: Homme) { return h.parti || (h.pose === 'detele' && h.t > SANGLE.lache) || (h.pose === 'rattele' && h.t < SANGLE.prend) || (h.pose === 'tourne' && h.t > .6) || (h.pose === 'remet' && h.t < FACE.tour + .3); }
  /** Tous lâchent la sangle et se tournent vers celui qui est tombé en `x`, le plus proche d'abord. `deja` : ils le sont depuis longtemps. */
  tourner(x: number, deja = false) { if (this.salut.ouverte) return this.saluer(0); /* il a resonné : ils sont déjà tournés */ this.salut = { ouverte: true, but: 0, t: 0, x }; for (const h of this.hommes) if (!h.parti && h.pose !== 'detele' && h.pose !== 'rattele') { if (h.pose === 'tire') h.pas += PAS; if (deja) { h.pose = 'tourne'; h.t = 9; } else this.joue(h, 'tourne', this.onde(h)); } }
  /** Un geste juste, tous ensemble, comme une vague. */
  saluer(but: number, deja = false) { this.salut.but = but; this.salut.t = 0; if (deja) for (const h of this.hommes) h.salut = but; }
  /** Il est parti sans finir : ils se remettent à la sangle. */
  retourner() { if (!this.salut.ouverte) return; this.salut.ouverte = false; for (const h of this.hommes) if (h.pose === 'tourne') { h.salut = 0; if (h.t < .4) this.reposer(h); else this.joue(h, 'remet', .5 * this.onde(h)); } }
  private onde(h: Homme) { return Math.abs(this.place(h.i).x - this.salut.x) / FACE.onde + ((h.i * 7) % 5) * .05; }
  /** L'image de quelqu'un qui se tourne vers nous, attend, salue, ou s'en retourne. */
  private deFace(h: Homme, dt: number): Frame {
    const f = this.faces, t = Math.max(0, h.pose === 'tourne' ? h.t : FACE.leve + FACE.tour - Math.max(0, h.t)), rien = this.vues.repos[0]!; if (t < FACE.leve) return this.vues.dresse[Math.min(9, Math.floor(t * 10))] ?? rien; if (!f) return rien;
    const q = HOMMES[h.i]!, k = lisse((t - FACE.leve) / FACE.tour); h.sprite.tint = [0, 1, 2].map(c => 1 + (q.teinte[c]! - 1) * k) as [number, number, number];
    const attente = f.attend[q.gauche][Math.floor((Math.max(0, h.t) + h.i * .7) * 5) % f.attend[0].length]!, tour = Math.floor((t - FACE.leve) / FACE.tour * 9); if (tour < (q.gauche ? 7 : 9)) return f.tour[tour]!; // le gaucher quitte le tour avant la fin : de là, ses deux côtés se valent
    if (this.salut.t > this.onde(h) && h.pose === 'tourne') { const d = this.salut.but - h.salut; h.salut += Math.sign(d) * Math.min(Math.abs(d), FACE.vite * q.vite * dt); }
    if (h.salut < .5) return attente;
    // la main au coeur, il respire encore : la tête et la main montent et descendent d'un rien, à son rythme
    const s = Math.sin((h.t + q.de) / q.T * 2 * Math.PI), droit = lisse((h.salut - 5) / 3), bas = lisse((h.salut - 16) / 7), main = q.tremble && Math.sin(h.t * 1.3 + q.de) > -.2 && Math.floor(h.t * 11) & 1 ? .9 : 0;
    const i = h.salut + main * droit + droit * (1 - bas) * (q.bas + .9 + .9 * s) + bas * (TENUE.milieu - SALUT.bas + TENUE.course * s); return f.salue[q.gauche][Math.max(0, Math.min(TENUE.fin, Math.round(i)))]!;
  }
  /** Tous à la fois, à un souffle près. Celui qui finit une tirée enchaîne de lui-même. Chacun passe devant celui qui le précède : on voit toutes les cloches. */
  tous(pose: Pose, etale = .12) { if (pose === 'tire') this.but += PAS; for (const h of this.hommes) if (!h.parti && h.pose !== 'detele' && h.pose !== 'rattele' && h.pose !== 'tourne' && h.pose !== 'remet') { if (h.pose === 'tire') { if (pose === 'tire' && h.t > CLIPS.tire[1] - .4) continue; h.pas += PAS; } this.joue(h, pose, etale * (((h.i * 7) % 11) / 11)); } }
  /** `effort` 0..1 : ce que disent les chaînes ; `dx` : où en est la masse. */
  update(dt: number, effort: number, dx = this.dx) {
    this.dx = dx; this.salut.t += dt; const cam = this.w.player.pos.x - 276, m = masse(0).x + dx, c = Math.min(this.tendu.length - 1, Math.round(effort * 1.6 * (this.tendu.length - 1)));
    this.cables.x = m; this.cables.frame = this.tendu[c]!; const x0 = m + FILE.corde - 40, x1 = petit(0).x + dx + 10; this.liens.forEach((s, k) => { const base = Math.max(x0, x0 + Math.floor((cam - 40 - x0) / 72) * 72); s.x = base + k * 72; s.alpha = s.x < x1 - 70 ? 1 : 0; s.z = CHAINE.z - 4; });
    for (const h of this.hommes) {
      h.t += dt; const s = h.sprite; s.alpha = h.parti ? 0 : 1; if (h.parti) continue;
      if (h.pose === 'tourne' || h.pose === 'remet') { const p = homme(0, h.i); s.frame = this.deFace(h, dt); s.x = p.x + h.pas; s.y = p.y - (h.i >> 1) * .02; if (h.pose === 'remet' && h.t > FACE.leve + FACE.tour) this.reposer(h); continue; }
      const l = this.vues[h.pose], d = CLIPS[h.pose][1], t = Math.max(0, h.t), boucle = h.pose === 'repos' || h.pose === 'repos2', i = boucle ? Math.floor(t / SOUFFLE * l.length) % l.length : Math.min(l.length - 1, Math.floor(t / d * (l.length - 1)));
      const p = homme(0, h.i); s.frame = l[i]!; s.y = p.y - (h.i >> 1) * .02; s.x = p.x + h.pas + (h.pose === 'tire' ? HALAGE_BONDS[Math.min(HALAGE.images - 1, Math.floor(t / d * (HALAGE.images - 1)))]! : 0);
      if (t < d || boucle || h.pose === 'incline' || h.pose === 'detele') { if (boucle && h.pas < this.but - 1) this.joue(h, 'tire'); continue; } // en retard d'un pas : il le rattrape
      if (h.pose === 'tire' && (h.pas += PAS) < this.but - 1) this.joue(h, 'tire'); else if (this.salut.ouverte && h.pose === 'rattele') this.joue(h, 'tourne'); else this.reposer(h);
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
