/** Petites images du dessous, faites par le code : l'ombre du géant qui pose son aile, celle de qui se tient devant la lampe, la porte ouverte, la flamme du miroir. */
import { GEANT } from '../art/models/dessous';
import type { DrawSprite, Frame, Pixels, RGB, ShadowMask, Surface } from '../core/types';
import { Coulee } from '../puppets';
import { DESSOUS_GEO as G } from './dessous.room';

const N = G.nord, px = (w: number, h: number): Pixels => ({ w, h, data: new Uint8ClampedArray(w * h * 4) }), vide = (w: number, h: number): Surface => ({ albedo: px(w, h), geo: px(w, h), mat: px(w, h) });
const met = (s: Surface, x: number, y: number, c: RGB, nz: number, z: number, lueur = 0, ecran = 0) => { const i = (y * s.albedo.w + x) * 4; s.albedo.data.set([...c, 255], i); s.geo.data.set([128, 128 + nz * 127, Math.max(0, Math.min(255, z)), 255], i); s.mat.data.set([lueur * 255, 0, ecran * 255, 255], i); };
const lisse = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); }, mel = (a: number, b: number, k: number) => a + (b - a) * k;
const NUIT: RGB = [13, 11, 30], LISIERE: RGB = [122, 224, 232];

// ───── l'ombre qui a retrouvé ses ailes ─────
/** Une feuille dépliée : le mur (z > 0), puis le plancher (z < 0), qui en est la suite. `x0` : le bord gauche, depuis le milieu du géant. */
const F = { w: 244, x0: -88, haut: 151, bas: 64 }, K = 1.417;
type Point = readonly [number, number]; type Plume = readonly [x: number, haut: number, xb: number, bas: number, r: number];
/** Six repères le long d'une aile, du corps vers la pointe : jointe (telle que le bois la dessine) ; grande ouverte, plus haute que lui ; posée par-dessus la fosse. Entre eux, on compte autant de plumes qu'on veut. */
const JOINTE: readonly Plume[] = [[10.8, 84, 11, 73, 5], [20, 94, 20.5, 63, 5.2], [29.6, 103, 30, 57, 5.4], [39, 108, 40, 56, 5.4], [48.5, 107, 49.5, 65, 5.2], [58, 96, 58.6, 79, 4.8]];
const OUVERTE: readonly Plume[] = [[13, 78, 17, 44, 5], [25, 98, 31, 42, 5.4], [38, 111, 46, 46, 5.6], [51, 116, 60, 54, 5.6], [63, 115, 73, 66, 5.2], [74, 108, 82, 84, 4.4]];
const POSEE: readonly Plume[] = [[20, 52, 19, 32, 7], [36, 30, 36, 2, 8], [55, 4, 56, -45, 9], [75, -8, 78, -49, 9], [96, -12, 100, -50, 9], [116, -16, 122, -46, 8.6]];
const BORD = { jointe: [[8, 82], [28, 105], [44, 111], [56, 99]], ouverte: [[7, 67], [26, 101], [48, 117], [75, 107]], posee: [[7, 67], [25, 45], [52, 9], [119, -14]] } as const satisfies Record<string, readonly Point[]>;
/** Le plafond est trop bas pour lui : il se fait plus petit en ouvrant ses ailes, et l'on voit enfin sa tête. */
const MAINS: readonly Point[] = [[10, 61], [12.5, 50], [6, 41], [1.5, 42]], TASSE = .84, /** combien de plumes par aile */ N_PLUMES = 9;
/** Un cercle de carton doré, sur une tige, derrière la tête : le même soleil qu'au fronton du théâtre. `z` : son milieu, une fois tassé. */
const AUREOLE = { z: 88, r: 25.5, e: 1.6, rai: 4.5, n: 16 } as const, /** l'étoile de sa robe */ COEUR = { z: 50, r: 6.4 } as const;

/** Remplit `m` du rang `id` : là où deux rangs se touchent, on verra le bord d'une plume. `r1` : sa grosseur au bout. */
function capsule(m: Uint8Array, ax: number, az: number, bx: number, bz: number, r: number, id = 1, r1 = r) {
  const w = F.w, h = F.haut + F.bas, dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, R = Math.max(r, r1);
  for (let z = Math.max(-F.bas, Math.floor(Math.min(az, bz) - R)); z <= Math.min(F.haut - 1, Math.max(az, bz) + R); z++) for (let x = Math.max(F.x0, Math.floor(Math.min(ax, bx) - R)); x <= Math.min(F.x0 + w - 1, Math.max(ax, bx) + R); x++) {
    const q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); const i = x - ax - dx * q, j = z - az - dz * q, e = r + (r1 - r) * q; if (i * i + j * j < e * e) m[(h - 1 - (z + F.bas)) * w + x - F.x0] = id;
  }
}
/** Quand il salue : de combien le haut du corps s'en va vers nous, et descend, à la hauteur z ; `s` 0..1. */
export const incline = (z: number, s: number) => ({ x: 15 * s * lisse((z - 34) / 110) ** 1.2, z: 9 * s * lisse((z - 60) / 56) });
/** Où il en est, 0..1 : ses ailes s'ouvrent ; la droite descend et se pose ; il s'incline. */
interface Allure { ouvre: number; pose: number; salut: number }
export const /** images pour ouvrir ses ailes */ OUVRE = 13, POSES = OUVRE + 15, /** ce qu'il faut d'images, après la dernière, pour s'incliner */ SALUTS = 8;
const allure = (n: number): Allure => ({ ouvre: Math.min(1, n / (OUVRE - 1)), pose: Math.max(0, Math.min(1, (n - OUVRE + 1) / (POSES - OUVRE))), salut: Math.max(0, n - POSES + 1) / SALUTS });
const PENCHE = 5, taille = (a: Allure) => mel(1, TASSE, lisse(a.ouvre * 1.2));
/** De combien est décalé ce qui est à la hauteur z du corps. */
const decale = (z: number, a: Allure) => { const q = incline(z, a.salut); return { x: a.pose * PENCHE * z / 110 + q.x, z: -q.z }; };
function silhouette(a: Allure): Uint8Array {
  const w = F.w, h = F.haut + F.bas, m = new Uint8Array(w * h), s = taille(a);
  // ses ailes d'abord : il est devant. Chaque plume tourne autour de l'épaule à son tour, la plus proche du corps la première ; l'aile s'arme un peu avant de partir
  const E = BORD.ouverte[0], tourne = (p: Point, q: Point, k: number, e: number): Point => { if (k <= 0 && !e) return p; const ra = Math.hypot(p[0] - E[0], p[1] - E[1]), rb = Math.hypot(q[0] - E[0], q[1] - E[1]), t = mel(Math.atan2(p[1] - E[1], p[0] - E[0]), Math.atan2(q[1] - E[1], q[0] - E[0]), k) + e, r = mel(ra, rb, k); return [E[0] + Math.cos(t) * r, E[1] + Math.sin(t) * r]; };
  const lire = (l: readonly Plume[], u: number, j: number) => { const i = Math.min(4, Math.floor(u)); return mel(l[i]![j]!, l[i + 1]![j]!, u - i); }, arc = (l: readonly Point[], u: number): Point => { const i = Math.min(2, Math.floor(u)); return [mel(l[i]![0], l[i + 1]![0], u - i), mel(l[i]![1], l[i + 1]![1], u - i)]; };
  const deplie = (k: number, i: number) => lisse(k * 1.4 - i * .4 / N_PLUMES), arme = Math.sin(Math.min(1, a.pose / .34) * Math.PI) * .14, d = (a.pose - .2) / .8;
  for (const c of [-1, 1]) {
    const e = c > 0 ? arme : .11 * a.salut, etat = (p: Point, q: Point, r: Point, i: number): Point => { const o = tourne(p, q, deplie(a.ouvre, i), c < 0 ? e : 0), [x, z] = c > 0 && a.pose > 0 ? tourne(o, r, deplie(d, i), e) : o; return [c * x, z]; };
    const bouts: [Point, Point, number, number][] = [];
    for (let i = 0; i < N_PLUMES; i++) {
      const u = i * 5 / (N_PLUMES - 1), pt = (l: readonly Plume[], j: number): Point => [lire(l, u, j), lire(l, u, j + 1)], k = deplie(a.ouvre, i), kp = c > 0 ? deplie(d, i) : 0, r = mel(mel(lire(JOINTE, u, 4), lire(OUVERTE, u, 4), k), lire(POSEE, u, 4), kp), haut = etat(pt(JOINTE, 0), pt(OUVERTE, 0), pt(POSEE, 0), i), bas = etat(pt(JOINTE, 2), pt(OUVERTE, 2), pt(POSEE, 2), i);
      bouts.push([haut, bas, r, k]); capsule(m, ...haut, ...bas, r, 2 + i, r * mel(1, .6, k));
    }
    // un second rang, court, par-dessus : c'est lui qui dit « des plumes », et non des doigts
    bouts.forEach(([p, q, r, k], i) => { if (k > 0) capsule(m, p[0], p[1], mel(p[0], q[0], .44 * k), mel(p[1], q[1], .44 * k), r * .98, 12 + i, r * .7); });
    for (let i = 0; i < 6; i++) { const f = (j: number) => etat(arc(BORD.jointe, j / 2), arc(BORD.ouverte, j / 2), arc(BORD.posee, j / 2), j * 1.2); capsule(m, ...f(i), ...f(i + 1), mel(5, 5.4, a.ouvre), 30); }
  }
  for (let z = 0; z < F.haut; z++) for (let x = F.x0; x < F.x0 + w; x++) { const o = decale(z, a), Z = (z - o.z) / s, u = Math.abs(x - o.x) / s / K, v = (Z - 10) / K + 10; if (v < 68 && u < GEANT.robe(v) || u < GEANT.cloche(v - 66)) m[(F.haut - 1 - z) * w + x - F.x0] = 1; }
  // ses mains se rejoignent sur l'étoile : sous de si grandes ailes, deux bras qui pendent feraient deux jambes de plus
  const kb = lisse(a.ouvre * 1.1), at = (i: number, c: number): Point => { const [x0, z0] = GEANT.bras[i]!, [x1, z1] = MAINS[i]!, x = mel(x0, x1, kb), Z = (10 + (mel(z0, z1, kb) - 10) * K) * s; return [c * x * K * s + a.pose * PENCHE * Z / 110, Z]; };
  for (const c of [-1, 1]) for (let i = 1; i < GEANT.bras.length; i++) capsule(m, ...at(i - 1, c), ...at(i, c), mel(5.6, 4.6, kb) * s);
  return m;
}
/** L'or de son carton : ce qui se voit derrière sa tête, `k` 0..1 du bas vers le haut, et l'étoile de sa robe. 0 rien, 1 son bord noir, 2 l'or, 3 plus clair. */
function dorure(x: number, z: number, a: Allure, corps: boolean): 0 | 1 | 2 | 3 {
  const k = lisse((a.ouvre - .35) / .5); if (k <= 0) return 0; const o = decale(AUREOLE.z, a), dx = x - o.x, dz = z - AUREOLE.z - o.z, r = Math.sqrt(dx * dx + dz * dz), t = !corps && r > AUREOLE.r - 3 && r < AUREOLE.r + 6 ? Math.atan2(dx, -dz) : 9;
  if (Math.abs(t) < Math.PI * k + .01) { const rai = Math.abs(((t * AUREOLE.n / (2 * Math.PI) + 100) % 1) - .5) * 2 * Math.PI / AUREOLE.n * r, q = Math.abs(r - AUREOLE.r); if (q < AUREOLE.e) return q < .8 ? 3 : 2; if (r > AUREOLE.r && r < AUREOLE.r + AUREOLE.rai && rai < 1.1) return 2; if (q < AUREOLE.e + 1.2) return 1; }
  if (corps && z < 60) { const c = decale(COEUR.z, a), u = x - c.x, v = z - COEUR.z - c.z, q = Math.hypot(u, v), g = Math.atan2(u, v), p = Math.abs(((g * 5 / (2 * Math.PI) + 10.5) % 1) - .5) * 2; if (q < COEUR.r * k * mel(1, .42, p)) return q < 2 ? 3 : 2; }
  return 0;
}
const DORE: readonly RGB[] = [NUIT, [226, 150, 62], [255, 226, 140]];
const mur: Frame[] = [], sol: Frame[] = [];
/** `n` : 0 l'ombre du bois, telle quelle .. OUVRE - 1 les deux ailes grandes ouvertes .. POSES - 1 la droite à terre .. POSES + SALUTS - 1 il salue. Toutes prêtes d'avance : c'est un seul geste, il ne doit pas accrocher. */
export function ombreAilee(n: number): { mur: Frame; sol: Frame } {
  if (!mur[n]) {
    const l = allure(n), m = silhouette(l), a = vide(F.w, F.haut), b = vide(F.w, F.bas), vif = lisse(l.ouvre * 1.6), rang = (x: number, y: number) => (x >= 0 && y >= 0 && x < F.w && y < F.haut + F.bas ? m[y * F.w + x]! : 0), plein = (x: number, y: number) => rang(x, y) > 0;
    for (let y = 0; y < F.haut + F.bas; y++) for (let x = 0; x < F.w; x++) {
      const terre = y >= F.haut, r = rang(x, y), or = terre ? 0 : dorure(x + F.x0, F.haut - 1 - y, l, r === 1); if (or) { met(a, x, y, DORE[or - 1]!, 0, F.haut - 1 - y, or > 1 ? .8 : 0); continue; }
      if (!r) continue; const bord = !plein(x - 1, y) || !plein(x + 1, y) || !plein(x, y - 1) || !plein(x, y + 1), entre = r > 1 && (rang(x - 1, y) > 1 && r !== rang(x - 1, y) || rang(x, y - 1) > 1 && r !== rang(x, y - 1)) && r < 30, e = bord ? (terre ? .8 : .42) * vif : entre ? (terre ? .34 : .27) * vif : 0;
      const c: RGB = [mel(NUIT[0], LISIERE[0], e), mel(NUIT[1], LISIERE[1], e), mel(NUIT[2], LISIERE[2], e)]; if (terre) met(b, x, y - F.haut, c, .95, 0, e * .7); else met(a, x, y, c, 0, F.haut - 1 - y, e * .7);
    }
    mur[n] = { surface: a, ax: -F.x0, ay: F.haut - 1 }; sol[n] = { surface: b, ax: -F.x0, ay: 0 };
  }
  return { mur: mur[n]!, sol: sol[n]! };
}
/** L'ombre que fait le bois sous cette lampe-là (`m`, de cellule 1, sa colonne de gauche à `BOIS.x0` du milieu) coule jusqu'à la sienne : les images d'un seul geste, dans l'ordre. Leur bord garde ce qui reste de lumière à celui qu'on vient d'accorder. */
export function* verse(m: ShadowMask, n: number): Generator<void, Frame[]> {
  const w = F.w, h = F.haut, but = silhouette(allure(0)), de = new Uint8Array(w * h); for (let r = 0; r < Math.min(h, m.h); r++) for (let c = 0; c < Math.min(w, m.w); c++) de[(h - 1 - r) * w + c] = m.bits[r * m.w + c]!;
  yield; const l = new Coulee(de, but, w, h), out: Frame[] = [];
  for (let i = 0; i <= n; i++) {
    yield; const k = i / n, f = i ? i < n ? l.forme(lisse(k)) : but : de, s = vide(w, h), plein = (x: number, y: number) => x < 0 || x >= w || y < 0 || y >= h || f[y * w + x]! > 0, e = .85 * (1 - lisse(k * 1.15));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!f[y * w + x]) continue; const v = e > .02 && !(plein(x - 1, y) && plein(x + 1, y) && plein(x, y - 1) && plein(x, y + 1)) ? e : 0; met(s, x, y, [mel(NUIT[0], LISIERE[0], v), mel(NUIT[1], LISIERE[1], v), mel(NUIT[2], LISIERE[2], v)], 0, h - 1 - y, v * .7); }
    out.push({ surface: s, ax: -F.x0, ay: h - 1 });
  } return out;
}
/** la fenêtre de ces images, depuis le milieu du géant */
export const BOIS = { x0: F.x0, w: F.w, h: F.haut } as const;
/** Ses yeux, plissés comme quand on sourit : jamais deux points ronds. `k` 0 un trait .. 1 l'arc entier. */
const ARCS = [['.#####.'], ['.#####.', '##...##'], ['..###..', '.##.##.', '##...##']] as const;
const yeux = ARCS.map(l => { const s = vide(7, l.length); l.forEach((r, y) => { for (let x = 0; x < 7; x++) if (r[x] === '#') met(s, x, y, [200, 244, 244], 0, 100, 1); }); return { surface: s, ax: 3, ay: l.length - 1 } as Frame; });
export const oeil = (k: number): Frame => yeux[Math.max(0, Math.min(2, Math.round(k * 2)))]!;
/** De combien ils sont écartés du milieu ; et où est ce milieu, à l'image `n`. */
export const YEUX = { x: 5.4 * K } as const;
export function regard(n: number) { const a = allure(n), z = (10 + 68 * K) * taille(a), o = decale(z, a); return { x: o.x, z: z + o.z }; }

// ───── celui qui est devant la lampe ─────
/** `Math.hypot` est dix fois plus lent, et il y en a beaucoup par image. */
const norme = (a: number, b: number) => Math.sqrt(a * a + b * b);
/**
 * L'encre, trait par trait : chacun ne regarde que les points qui l'entourent. Demander chaque trait à chaque point coûtait 100 ms, la lanterne tout près du mur.
 * `u` : px du héros, à droite ; `v` : au-dessus du sol.
 */
class Encre {
  readonly m: Uint8Array;
  constructor(readonly w: number, readonly h: number, private g: number, private K: number, private sous: number) { this.m = new Uint8Array(w * h); }
  /** Pour chaque point du rectangle encore clair : dedans ? */
  zone(u0: number, u1: number, v0: number, v1: number, f: (u: number, v: number) => boolean) {
    const { m, w, h, g, K, sous } = this, xa = Math.max(0, Math.floor(u0 * K + g)), xb = Math.min(w - 1, Math.ceil(u1 * K + g));
    for (let y = 0; y < h; y++) { const v = (h - 1 - y + sous) / K; if (v < v0 || v > v1) continue; for (let x = xa, n = y * w + xa; x <= xb; x++, n++) if (!m[n]) { const u = (x - g) / K; if (u >= OUEST && f(u, v)) m[n] = 1; } }
  }
  /** Un trait qui s'amincit, de (ax, ay) à (bx, by) ; rien sous `bas`. */
  trait(ax: number, ay: number, bx: number, by: number, r0: number, r1 = r0, bas = -99) { const r = Math.max(r0, r1) + .01; this.zone(Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.max(bas, Math.min(ay, by) - r), Math.max(ay, by) + r, (u, v) => trait(u, v, ax, ay, bx, by, r0, r1) > 0); }
}
/** Rien plus loin devant lui. */
const OUEST = -12;
/** Nous : la capuche et son bec, l'écharpe que l'air emporte, la cape, deux jambes, le bras, et la lanterne. Il regarde à gauche. `t` : où en est l'écharpe, 0..1. */
function nous(E: Encre, t: number) {
  // la cape d'abord : c'est la plus grande. L'épaule tombe, elle s'ouvre, plus loin derrière que devant ; l'ourlet est usé
  { let vu = NaN, av = 0, ar = 0; E.zone(-7.5, 15, -9, 22.41, (u, v) => {
    if (v !== vu) { vu = v; const epaule = lisse((22.4 - v) / 3.4); av = mel(2.4, mel(6.6, 4.9, lisse((v - 6) / 13)), epaule); ar = v < 22.4 ? mel(2.4, mel(9, 4.9, lisse((v - 5) / 14)), epaule) : -99; }
    if (!(ar > -99 && (u < 0 ? av + u : ar - u) > 0)) return false; return v > 9.5 || v > 4.8 + 1.2 * Math.sin(u * 1.15 + 1) + Math.max(0, u) * .16;
  }); }
  // la capuche, vue de côté : pointue vers l'arrière et le haut, elle descend droit devant le visage et fait une poche sur la nuque
  { const L = [[-.4, 30.4, 5.6, 34.2, 3.1, .3], [1.6, 28.6, 3.6, 25, 3.6, 2.4], [-1.6, 31, -4.4, 29.4, 1.7, 1.1]] as const;
    E.zone(-7.5, 8.5, 21, 37, (u, v) => { if (!(norme(u + 6.8, (v - 25.6) * .8) - 2.6 > 0)) return false; if (5.3 - norme(u - .2, v - 27.8) > 0) return true; return L.some(([ax, ay, bx, by, r0, r1]) => trait(u, v, ax, ay, bx, by, r0, r1) > 0); }); }
  E.trait(-2.9, 23, 3, 22.8, 1.9);
  // les jambes
  { const x = 2.7; E.zone(x - 3.3, x + 1.9, -9, 6.999, (u, v) => Math.min(1.75 - Math.abs(u - x), v - .6) > 0 || v < 2.8 && Math.min(v - .4, u - x + 3.2, x + 1.7 - u) > 0); }
  E.trait(-2, 8, -2.9, 4.5, 1.75, 1.75); E.trait(-2.9, 4.5, -2.9, 1.4, 1.75, 1.45); E.trait(-2.9, .9, -5.2, .8, 1.3, 1, 1e-12);
  // un seul long pan, qui ondule, s'élargit au bout et finit en deux pointes ; un autre, court, dessous
  E.zone(2, 21.5, 17.5, 30, (u, v) => pan(u - 2, v - 22.6, t)); E.zone(2, 10.6, 14, 24.5, (u, v) => bout(u - 2, v - 21.6, t));
  // le bras, la lanterne
  E.trait(3.6, 17.6, 8.4, 13.4, 1.8, 1.5); E.trait(8.4, 13.4, 12.8, 14.6, 1.5, 1.15);
  E.zone(9.8, 17.4, -9, 15, (u, v) => { const lx = Math.abs(u - 13.6); return v > 11.4 && .5 - Math.abs(norme(lx, (v - 11.6) * .9) - 2.4) > 0 || v > 3 && v <= 11.6 && (v > 9.8 ? 3.4 - (v - 9.8) * 1.5 : v < 4.2 ? 3.3 : 2.7) - lx > 0; });
}
/** Les deux pans de l'écharpe, depuis le noeud. */
const pan = (u: number, v: number, t: number) => { const q = u / 19; if (!(q > 0 && q < 1.02)) return false; const y = 1.6 * q + Math.sin((t - q * .85) * Math.PI * 2) * 2.5 * Math.min(1, q * 1.7), e = 1.35 + q * .75; return Math.min(e - Math.abs(v - y), (1 - q) * 19 - Math.max(0, 1.3 - Math.abs(v - y)) * 1.6) > 0; };
const bout = (u: number, v: number, t: number) => { const r = u / 8.5; if (!(r > 0 && r < 1)) return false; const y = -3.6 * r + Math.sin((t + .3 - r * .6) * Math.PI * 2) * 1.1 * r; return Math.min(1.5 - r * .9 - Math.abs(v - y), (1 - r) * 8.5) > 0; };
const trait = (u: number, v: number, ax: number, ay: number, bx: number, by: number, r0: number, r1: number) => { const dx = bx - ax, dy = by - ay, q = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1))); return r0 + (r1 - r0) * q - norme(u - ax - dx * q, v - ay - dy * q); };
/** Le verre de la lanterne : la seule chose claire. */
const verre = (u: number, v: number) => Math.abs(u - 13.6) < 1.7 && v > 4.9 && v < 9.2;
export const FLOTTE = 6; const corps = new Map<string, Frame>(); /** px : ce que pèsent les images gardées. Tout près du mur, une seule fait 80 000 px. */ let pesent = 0;
/** Une image d'encre : son bord s'allume. Il n'y a que quelques sortes de points : chacun s'écrit d'un mot, sa couleur et sa lueur. */
function encrer(E: Encre, e: number, vitre?: (x: number, y: number) => number): Surface {
  const { m, w, h } = E, s = vide(w, h), plein = (x: number, y: number) => y >= h || x >= 0 && y >= 0 && x < w && m[y * w + x]! > 0;
  const mot = (r: number, v = 0, b = 0) => new Uint32Array(new Uint8ClampedArray([r, v, b, 255]).buffer)[0]!, sorte = (c: RGB, lueur: number) => [mot(...c), mot(lueur * 255)] as const, A = new Uint32Array(s.albedo.data.buffer), G = new Uint32Array(s.geo.data.buffer), M = new Uint32Array(s.mat.data.buffer);
  const q = .85 * e, nuit = sorte(NUIT, 0), braise = sorte([240, 158, 74], .9), flamme = sorte([255, 232, 160], .9), lisiere = sorte([mel(NUIT[0], LISIERE[0], q), mel(NUIT[1], LISIERE[1], q), mel(NUIT[2], LISIERE[2], q)], q * .8), sol = mot(128, 128);
  for (let y = 0, n = 0; y < h; y++) { const geo = (sol & 0xff00ffff | Math.min(255, h - 1 - y) << 16) >>> 0; for (let x = 0; x < w; x++, n++) { if (!m[n]) continue; const v = vitre?.(x, y) ?? 0, c = v ? v > 1 ? flamme : braise : e > 0 && !(plein(x - 1, y) && plein(x + 1, y) && plein(x, y - 1) && plein(x, y + 1)) ? lisiere : nuit; A[n] = c[0]; G[n] = geo; M[n] = c[1]; } }
  return s;
}
/** Notre ombre au mur, agrandie `k` fois ; `sous` : ce qui passe sous le mur, px, déjà dessiné au sol par la lampe ; `flotte` : où en est l'écharpe ; `lisiere` 0..3 : on l'a reconnue. */
export function ombreDebout(k: number, sous = 0, flotte = 0, lisiere = 0): Frame {
  const id = `${k.toFixed(2)},${sous},${flotte},${lisiere}`, deja = corps.get(id); if (deja) return deja; if (corps.size > 400 || pesent > 6e6) { corps.clear(); pesent = 0; }
  const K = Math.round(k * 20) / 20, g = Math.ceil(11 * K), w = g + Math.ceil(23 * K), h = Math.max(1, Math.ceil(35 * K) - sous), E = new Encre(w, h, g, K, sous); nous(E, flotte / FLOTTE);
  const f = { surface: encrer(E, lisiere / 3, (x, y) => { const u = (x - g) / K, v = (h - 1 - y + sous) / K; return verre(u, v) ? v < 8 && Math.abs(u - 13.6) < .9 ? 2 : 1 : 0; }), ax: g, ay: h - 1 }; corps.set(id, f); pesent += w * h; return f;
}
const pans: Record<string, Frame> = {}, CHUTE = 6;
/** Notre écharpe seule, pour notre ombre quand elle est à la taille de ceux de la petite maison : le noeud est à l'origine, elle part à droite. `chute` 0 le vent la tient .. 1 plus de vent : elle pend dans son dos. */
export function echarpe(k: number, flotte: number, chute = 0): Frame {
  const n = Math.round(k * 20), K = n / 20, c = Math.round(chute * CHUTE), t = (c === CHUTE ? 1 : flotte) / FLOTTE, haut = Math.ceil(7 * K), bas = Math.ceil((c ? 21 : 7) * K), g = c ? Math.ceil(4 * K) : 1, a = c / CHUTE * 1.2, ca = Math.cos(a), sa = Math.sin(a);
  return pans[`${n},${c},${flotte}`] ??= (() => { const E = new Encre(g + Math.ceil(20 * K), haut + bas, g, K, -bas); E.zone(-4, 20, -21, 7, (x, y) => { const u = x * ca - y * sa, v = x * sa + y * ca; return pan(u + .2, v, t) || bout(u + .2, v + 1, t); }); return { surface: encrer(E, 1 - .45 * c / CHUTE), ax: g, ay: haut - 1 }; })();
}

// ───── chez eux ─────
const huis: Record<string, Frame> = {};
/** La porte de la petite maison, vue par la tranche quand elle est close ; `k` 0..1 : elle s'ouvre vers le dedans, à gauche de ses gonds. Des planches, une jointure sur trois laisse passer le jour, et un trou de serrure. `h` : sa hauteur, `l` : sa largeur, px. */
export function battant(k: number, l: number, h: number, e: number): Frame {
  const n = Math.round(k * 14), w = Math.max(e, Math.round(e + (l - e) * Math.sin(n / 14 * Math.PI / 2))); return huis[`${n},${l},${h},${e}`] ??= (() => {
    const s = vide(w, h); for (let x = 0; x < w; x++) { const loin = w - 1 - x, fuite = Math.round(loin / Math.max(1, l) * 5); for (let y = 0; y < h; y++) { const z = h - 1 - y; if (y < fuite) continue; const u = loin / w * 3; if (w > e * 2 && loin >= e && (Math.abs(u - Math.round(u)) * w / 3 < .5 && z > 3 && z < h - 8 && z % 17 > 2)) continue; if (w > l * .5 && x > 2 && x < 5 && z > h * .42 && z < h * .42 + 4) continue; met(s, x, y, PENOMBRE, 0, z); } } return { surface: s, ax: w - 1, ay: h - 1 };
  })();
}
const sieges: Record<string, Frame> = {};
/** La chaise vide, à l'échelle `k` de leur maison, dossier à droite : les mesures de la figurine (`chaise`, src/art/models/dessous.ts). `penche` : px dont le haut du dossier part en arrière quand on la tire. Origine : sous le milieu du siège. */
export function siege(k: number, penche: number): Frame {
  const q = Math.round(k * 20) / 20; return sieges[`${q},${penche}`] ??= (() => {
    const g = Math.round(3 * q), w = g + Math.round(4 * q) + 4, h = Math.round(14 * q), s = vide(w, h), barre = (x0: number, x1: number, z0: number, z1: number) => { for (let z = Math.round(z0 * q); z < Math.round(z1 * q) && z < h; z++) for (let x = Math.round(x0 * q); x < Math.max(Math.round(x0 * q) + 1, Math.round(x1 * q)); x++) met(s, g + x + Math.round(penche * z / h), h - 1 - z, PENOMBRE, 0, z); };
    barre(-2.8, 2.8, 3.6, 4.9); for (const d of [-2.3, 2.3]) barre(d - .5, d + .5, 0, 3.8); barre(1.8, 3, 4.3, 13.4); barre(1.45, 3.35, 12.4, 14); return { surface: s, ax: g, ay: h - 1 };
  })();
}
/** Notre lanterne, posée sur leur table : la même que dans sa main, et son verre éclaire. Origine : sous son pied. */
export const LANTERNE: Frame = (() => {
  const L = ['...##...', '..#..#..', '..#..#..', '...##...', '..####..', '.######.', '#fFFFFf#', '#FJJJJF#', '#FJJJJF#', '#FJJJJF#', '#fFJJFf#', '#fFFFFf#', '.######.', '########'], C: Record<string, [RGB, number]> = { '#': [NUIT, 0], f: [[226, 132, 60], .8], F: [[255, 196, 104], .9], J: [[255, 244, 196], 1] }, s = vide(8, L.length);
  L.forEach((r, y) => { for (let x = 0; x < 8; x++) { const c = C[r[x]!]; if (c) met(s, x, y, c[0], 0, L.length - 1 - y, c[1]); } }); return { surface: s, ax: 4, ay: L.length - 1 };
})();

// ───── la porte ─────
const P = G.porte, portes: Frame[] = [];
export const BATTANTS = 9;
/** La porte telle qu'elle est peinte (tools/rooms/dessous.ts) : `u` depuis la charnière, `z` depuis le sol. Le battant part de là, sinon elle change de bois en s'ouvrant. */
function planche(u: number, z: number): RGB {
  if (z <= 1) return [240, 200, 96]; const b = z >= 17 && z <= 20 ? z - 17 : z >= 63 && z <= 66 ? z - 63 : -1; if (b >= 0 && u > 0 && u < P.l - 5) return b === 3 ? (u % 4 ? [98, 100, 108] : [141, 140, 136]) : b === 1 && u % 4 === 1 ? [98, 100, 108] : [64, 65, 79];
  if (u === P.l - 6 && z >= 36 && z <= 44) return z === 36 || z === 44 ? [98, 100, 108] : [141, 140, 136]; if (u > 2 && u < 7 && [23, 27, 30, 32].includes(z)) return [79, 49, 56]; if (u % 9.5 < 1) return [74, 48, 64];
  const g = Math.sin(u * 12.9 + Math.floor((z + u * 5) / 9) * 78.2) * 43758.5; return g - Math.floor(g) < .3 || z > P.h - 3 && (u + z & 1) ? [120, 80, 76] : [164, 116, 90];
}
/** Le battant s'en va vers la ruelle, le soir entre. `n` : 1 .. BATTANTS. */
export function porteOuverte(n: number): Frame {
  return portes[n] ??= (() => {
    const s = vide(P.l, P.h), k = lisse(n / BATTANTS), reste = Math.round(P.l * (1 - k) + 5 * k);
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.l; x++) {
      const z = P.h - 1 - y;
      if (x < reste) { // le battant en raccourci, à contre-jour
        const fuite = (x / reste) * 7 * k; if (z >= P.h - fuite) { met(s, x, y, [255, 214, 130], 0, z, .95); continue; } const c = planche(Math.floor(x / reste * P.l), z), o = lisse(k * 2) * .66, fil = x === reste - 1 && n > 1; met(s, x, y, fil ? [214, 132, 70] : [mel(c[0], 22, o), mel(c[1], 12, o), mel(c[2], 26, o)], 0, z, fil ? .5 : z <= 1 ? .9 * (1 - o) : 0, z > 1 ? 1 - k : 0); continue; }
      // la ruelle : des pavés, un mur au soleil, un bout de ciel
      const loin = 17, pavé = z < loin, toit = 52 + (x > 24 ? 9 : 0) - (x > 30 ? (x - 30) * .8 : 0); let c: RGB;
      if (pavé) { const r = Math.sqrt(z / loin) * 4 | 0; c = ((x + r * 5) % (9 - r) === 0 || Math.abs(Math.sqrt(z / loin) * 4 - r) < .12) ? [206, 122, 66] : [246, 176, 98]; }
      else if (z < toit) { const f = x > 25 && x < 32 && z > 30 && z < 42; c = f ? [120, 62, 70] : z > toit - 3 ? [150, 70, 66] : (z + (x >> 3) * 3) % 7 === 0 ? [212, 128, 84] : [230, 148, 96]; }
      else c = z > 68 ? [255, 206, 116] : [255, 220, 144];
      met(s, x, y, c, 0, z, .96);
    } return { surface: s, ax: 0, ay: P.h - 1 };
  })();
}
export const laPorte = (n: number): DrawSprite => ({ frame: porteOuverte(n), x: P.x - P.l / 2, y: N + 1.4, z: 0, mur: true });

// ───── les figurines ─────
/** Le noir d'une ombre de lampe sur ce mur-là : il n'est pas plein, l'image doit s'y fondre. */
const PENOMBRE: RGB = [34, 31, 66];
/** L'ombre qui est dans `a` et pas dans `b`, en image : ce que les figurines ajoutent à celle de leur maison. Une image par figurine (`aQui`) : chacune s'efface, ou revient, pendant que quelqu'un change de place avec elle. */
export function decalque(a: ShadowMask, b: ShadowMask, n: number, aQui: (x: number, z: number) => number): Frame[] {
  const s = Array.from({ length: n }, () => vide(a.w, a.h)); for (let r = 0; r < a.h; r++) for (let c = 0; c < a.w; c++) if (a.bits[r * a.w + c] && !b.bits[r * a.w + c]) met(s[aQui(c, r)]!, c, a.h - 1 - r, PENOMBRE, 0, r); return s.map(surface => ({ surface, ax: 0, ay: a.h - 1 }));
}

// ───── le miroir ─────
/** Une flamme, et personne pour la porter. */
export const FLAMME: Frame = (() => {
  const s = vide(9, 11); for (let y = 0; y < 11; y++) for (let x = 0; x < 9; x++) { const u = x - 4, v = 6 - y, q = Math.hypot(u, v * .7); if (Math.abs(u) < (v < 0 ? 1.8 : 1.6 - v * .34) && v > -2 && v < 5) met(s, x, y, v < 1 ? [255, 246, 200] : [255, 190, 90], 0, 20, 1); else if (q < 4.4 && (x + y & 1)) met(s, x, y, [150, 96, 70], 0, 20, .7); }
  return { surface: s, ax: 4, ay: 10 };
})();
/** La figurine que le corbeau emporte. */
export const FIGURINE: Frame = (() => {
  const s = vide(5, 9), L = ['.bbb.', '.ppp.', '.ppp.', 'vvvvv', 'vvvvv', '.vvv.', '.vvv.', '.b.b.', '.b.b.'], C: Record<string, RGB> = { b: [70, 40, 50], p: [240, 196, 150], v: [86, 130, 200] };
  L.forEach((l, y) => { for (let x = 0; x < 5; x++) { const c = C[l[x]!]; if (c) met(s, x, y, c, .3, 9 - y, .25); } }); return { surface: s, ax: 2, ay: 4 };
})();
