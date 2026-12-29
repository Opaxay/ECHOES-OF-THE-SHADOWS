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
type Plume = readonly [x: number, haut: number, xb: number, bas: number, r: number];
/** Les six plumes d'une aile, du corps vers la pointe : jointe (telle que le bois la dessine), puis posée par-dessus la fosse. */
const JOINTE: readonly Plume[] = [[10.8, 84, 11, 73, 5], [20, 94, 20.5, 63, 5.2], [29.6, 103, 30, 57, 5.4], [39, 108, 40, 56, 5.4], [48.5, 107, 49.5, 65, 5.2], [58, 96, 58.6, 79, 4.8]];
const POSEE: readonly Plume[] = [[22, 60, 20, 34, 7], [40, 34, 41, 4, 9], [61, 4, 63, -46, 12], [82, -8, 85, -49, 12.5], [103, -12, 107, -50, 12.5], [122, -16, 128, -46, 12]];
const BORD: readonly (readonly [number, number])[][] = [[[8, 82], [28, 105], [44, 111], [56, 99]], [[8, 82], [30, 50], [52, 14], [72, -4], [126, -14]]];

/** Remplit `m` du rang `id` : là où deux rangs se touchent, on verra le bord d'une plume. */
function capsule(m: Uint8Array, ax: number, az: number, bx: number, bz: number, r: number, id = 1) {
  const w = F.w, h = F.haut + F.bas, dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
  for (let z = Math.max(-F.bas, Math.floor(Math.min(az, bz) - r)); z <= Math.min(F.haut - 1, Math.max(az, bz) + r); z++) for (let x = Math.max(F.x0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(F.x0 + w - 1, Math.max(ax, bx) + r); x++) {
    const q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(x - ax - dx * q, z - az - dz * q) < r) m[(h - 1 - (z + F.bas)) * w + x - F.x0] = id;
  }
}
/** Quand il salue : de combien le haut du corps s'en va vers nous, et descend, à la hauteur z ; `s` 0..1. */
export const incline = (z: number, s: number) => ({ x: 15 * s * lisse((z - 34) / 110) ** 1.2, z: 9 * s * lisse((z - 60) / 56) });
/** `leve` : l'aile gauche se hausse un peu ; `pose` : la droite descend, 0 jointe, 1 à plat ; `salut` : il s'incline, 0..1. */
function silhouette(leve: number, pose: number, salut = 0): Uint8Array {
  const w = F.w, h = F.haut + F.bas, m = new Uint8Array(w * h), penche = pose * 5;
  for (let z = 0; z < F.haut; z++) for (let x = F.x0; x < F.x0 + w; x++) { const q = incline(z, salut), Z = z + q.z, u = Math.abs(x - penche * Z / 110 - q.x) / K, v = (Z - 10) / K + 10; if (v < 68 && u < GEANT.robe(v) || u < GEANT.cloche(v - 66)) m[(F.haut - 1 - z) * w + x - F.x0] = 1; }
  const at = ([x, z]: readonly [number, number], c: number): [number, number] => { const Z = 10 + (z - 10) * K; return [c * x * K + penche * Z / 110, Z]; };
  for (const c of [-1, 1]) for (let i = 1; i < GEANT.bras.length; i++) capsule(m, ...at(GEANT.bras[i - 1]!, c), ...at(GEANT.bras[i]!, c), 5.6);
  // la gauche : la même, soulevée ; la droite : chaque plume tourne à son tour, la plus proche du corps d'abord
  const ligne = (l: readonly (readonly [number, number])[], r: number) => { for (let i = 1; i < l.length; i++) capsule(m, l[i - 1]![0], l[i - 1]![1], l[i]![0], l[i]![1], r); };
  const haut = (x: number) => leve * x * .2; JOINTE.forEach(([x, a, xb, b, r], i) => { capsule(m, -x, a + haut(x), -xb - leve * 2, b + haut(x), r, 2 + i); }); ligne(BORD[0]!.map(([x, z]) => [-x, z + haut(x)] as const), 5);
  // autour de l'épaule : l'aile s'arme d'abord un peu plus haut, puis tourne et s'allonge, le corps en premier, la pointe en dernier
  const E = BORD[0]![0]!, d = (pose - .24) / .76, elan = Math.sin(Math.min(1, pose / .34) * Math.PI) * .16;
  const tourne = (a: readonly [number, number], b: readonly [number, number], k: number, e: number): [number, number] => {
    const ra = Math.hypot(a[0] - E[0], a[1] - E[1]), rb = Math.hypot(b[0] - E[0], b[1] - E[1]), t = mel(Math.atan2(a[1] - E[1], a[0] - E[0]), Math.atan2(b[1] - E[1], b[0] - E[0]), k) + e, r = mel(ra, rb, k); return [E[0] + Math.cos(t) * r, E[1] + Math.sin(t) * r];
  };
  JOINTE.forEach((j, i) => { const p = POSEE[i]!, k = lisse(d * 1.35 - i * .07); capsule(m, ...tourne([j[0], j[1]], [p[0], p[1]], k, elan), ...tourne([j[2], j[3]], [p[2], p[3]], k, elan), mel(j[4], p[4], k), 2 + i); });
  const n = BORD[1]!.length; ligne(Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 3, a = Math.min(2, Math.floor(u)), q = u - a, A = BORD[0]![a]!, B = BORD[0]![a + 1]!; return tourne([mel(A[0], B[0], q), mel(A[1], B[1], q)], BORD[1]![i]!, lisse(d * 1.35 - i * .08), i ? elan : 0); }), mel(5, 7, lisse(d)));
  return m;
}
export const POSES = 18, /** ce qu'il faut d'images, après la dernière, pour s'incliner */ SALUTS = 8;
const mur: Frame[] = [], sol: Frame[] = [];
/** `n` : 0 l'ombre du bois, telle quelle .. POSES - 1 l'aile à terre .. POSES + SALUTS - 1 il salue, l'aile libre haut levée. Toutes prêtes d'avance : c'est un seul geste, il ne doit pas accrocher. */
export function ombreAilee(n: number): { mur: Frame; sol: Frame } {
  if (!mur[n]) {
    const k = Math.min(1, n / (POSES - 1)), salut = Math.max(0, n - POSES + 1) / SALUTS, m = silhouette(lisse(k * 2) + salut * 1.5, k, salut), a = vide(F.w, F.haut), b = vide(F.w, F.bas), vif = lisse(k * 3), plein = (x: number, y: number) => x >= 0 && y >= 0 && x < F.w && y < F.haut + F.bas && m[y * F.w + x]! > 0, rang = (x: number, y: number) => m[y * F.w + x] ?? 0;
    for (let y = 0; y < F.haut + F.bas; y++) for (let x = 0; x < F.w; x++) {
      if (!plein(x, y)) continue; const terre = y >= F.haut, bord = !plein(x - 1, y) || !plein(x + 1, y) || !plein(x, y - 1) || !plein(x, y + 1), e = bord ? (terre ? .8 : .3) * vif : rang(x, y) > 1 && rang(x - 1, y) > 1 && rang(x, y) !== rang(x - 1, y) ? (terre ? .26 : .13) * vif : 0;
      const c: RGB = [mel(NUIT[0], LISIERE[0], e), mel(NUIT[1], LISIERE[1], e), mel(NUIT[2], LISIERE[2], e)]; if (terre) met(b, x, y - F.haut, c, .95, 0, e * .7); else met(a, x, y, c, 0, F.haut - 1 - y, e * .7);
    }
    mur[n] = { surface: a, ax: -F.x0, ay: F.haut - 1 }; sol[n] = { surface: b, ax: -F.x0, ay: 0 };
  }
  return { mur: mur[n]!, sol: sol[n]! };
}
/** L'ombre que fait le bois sous cette lampe-là (`m`, de cellule 1, sa colonne de gauche à `BOIS.x0` du milieu) coule jusqu'à la sienne : les images d'un seul geste, dans l'ordre. Leur bord garde ce qui reste de lumière à celui qu'on vient d'accorder. */
export function* verse(m: ShadowMask, n: number): Generator<void, Frame[]> {
  const w = F.w, h = F.haut, but = silhouette(0, 0), de = new Uint8Array(w * h); for (let r = 0; r < Math.min(h, m.h); r++) for (let c = 0; c < Math.min(w, m.w); c++) de[(h - 1 - r) * w + c] = m.bits[r * m.w + c]!;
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
/** Où sont ses yeux, depuis le milieu du géant, une fois l'aile posée. */
export const YEUX = { x: 5.4 * K, z: 10 + 68 * K, penche: 5 * 106 / 110 } as const;

// ───── celui qui est devant la lampe ─────
/** Où il en est. `genou` : 0 debout, sa lanterne au poing .. 1 un genou à terre, la lanterne posée derrière lui ; `bras` : ouverts, 0..1 ; `recul` : le choc, unités vers l'arrière ; `petit` : celui qui lui saute au cou. */
export interface Tenue { genou: number; bras: number; recul: number; petit: Petit | null }
/** Le petit, en unités du même dessin : son bassin, et combien il est déjà dans ses bras (0 il vole, les bras devant .. 1 il serre) ; `jambes` : leur balancement. */
export interface Petit { u: number; v: number; serre: number; jambes: number }
export const DEBOUT: Tenue = { genou: 0, bras: 0, recul: 0, petit: null };
/** Là où il le tient : le bassin du petit. */
export const AU_COU = { u: -8.8, v: 8.4 } as const;
/** `Math.hypot` est dix fois plus lent, et il y en a beaucoup par image. */
const norme = (a: number, b: number) => Math.sqrt(a * a + b * b);
/** De combien la tête descend quand il s'agenouille ; où il pose sa lanterne. */
const BAISSE = 9, POSE = 5;
/** Ce qu'on sait d'un point : 1 le bras de devant, 2 à un pixel de lui, 4 le petit, 8 à un pixel de lui, 16 tout le reste de nous. */
const BRAS = 1, PRES_BRAS = 2, PETIT = 4, PRES_PETIT = 8, NOUS = 16;
/**
 * L'encre, trait par trait : chacun ne regarde que les points qui l'entourent. Demander chaque trait à chaque point coûtait 8 ms à genoux, et 100 debout, la lanterne tout près du mur.
 * `u` : px du héros, à droite ; `v` : au-dessus du sol ; `cis` : de combien le recul couche chaque rangée.
 */
class Encre {
  readonly m: Uint8Array; private readonly v: Float64Array;
  constructor(readonly w: number, readonly h: number, private g: number, private K: number, sous: number, /** px du héros : un pixel */ readonly un: number) { this.m = new Uint8Array(w * h); this.v = new Float64Array(h); for (let y = 0; y < h; y++) this.v[y] = (h - 1 - y + sous) / K; }
  /** Pour chaque point du rectangle qui n'a pas déjà `bit` : dedans ? `cis` : le décalage de la rangée. */
  zone(bit: number, u0: number, u1: number, v0: number, v1: number, cis: (v: number) => number, f: (u: number, v: number, u0: number) => boolean) {
    const { m, w, h, g, K, v: V } = this; for (let y = 0; y < h; y++) { const v = V[y]!; if (v < v0 || v > v1) continue; const c = cis(v), xa = Math.max(0, Math.floor((u0 + c) * K + g)), xb = Math.min(w - 1, Math.ceil((u1 + c) * K + g)); for (let x = xa, n = y * w + xa; x <= xb; x++, n++) if (!(m[n]! & bit)) { const o = (x - g) / K; if (f(o - c, v, o)) m[n]! |= bit; } }
  }
  /**
   * Un trait qui s'amincit, de (ax, ay) à (bx, by). `r` : son repère, décalé de `du` et `dv`, puis tourné (`C`, `S`) autour du cou. `pres` : le même, un pixel plus gros. Rien au-delà de `u0`, `u1`, ni sous `v0`.
   */
  trait(bit: number, pres: number, r: Repere, ax: number, ay: number, bx: number, by: number, r0: number, r1 = r0) {
    const { m, w, h, g, K, v: V } = this, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, dr = r1 - r0, marge = pres ? this.un : 0, R = Math.sqrt(l2) / 2 + Math.max(r0, r1) + marge + .01, { C, S, du, dv, cis, u0: ouest, u1: est, v0: bas } = r;
    // le cercle qui l'entoure, remis dans le repère d'avant la rotation
    const mx = (ax + bx) / 2, my = (ay + by) / 2, cu = S ? (mx - .6) * C - (my - 22) * S + .6 : mx, cv = S ? (mx - .6) * S + (my - 22) * C + 22 : my;
    for (let y = 0; y < h; y++) {
      const v = V[y]!, W = v + dv, e = R * R - (W - cv) * (W - cv); if (e <= 0 || v < bas) continue; const c = cis(v), demi = Math.sqrt(e), xa = Math.max(0, Math.floor((cu - demi - du + c) * K + g)), xb = Math.min(w - 1, Math.ceil((cu + demi - du + c) * K + g)), s0 = (W - 22) * S, c0 = (W - 22) * C, plat = (W - ay) * dy;
      for (let x = xa, n = y * w + xa; x <= xb; x++, n++) {
        const deja = m[n]!; if (deja & bit) continue; const o = (x - g) / K; if (o < ouest || o > est) continue; let a = o - c + du, b = W, z = plat; if (S) { const q = a - .6; a = q * C + s0 + .6; b = c0 - q * S + 22; z = (b - ay) * dy; }
        const q = Math.max(0, Math.min(1, ((a - ax) * dx + z) / l2)), i = a - ax - dx * q, j = b - ay - dy * q, d = r0 + dr * q - Math.sqrt(i * i + j * j); if (d > 0) m[n] = deja | bit | pres; else if (pres && d > -marge) m[n] = deja | pres;
      }
    }
  }
}
interface Repere { du: number; dv: number; C: number; S: number; cis: (v: number) => number; u0: number; u1: number; v0: number }
/**
 * Nous : la capuche et son bec, l'écharpe que l'air emporte, la cape, deux jambes, les bras, et la lanterne. Il regarde à gauche. `t` : où en est l'écharpe, 0..1.
 */
function nous(E: Encre, t: number, { genou: g, bras: b, recul, petit }: Tenue) {
  const s = petit?.serre ?? 0, i = .24 * s + .07 * b * (1 - s), cis = (v: number) => recul * Math.max(0, v) / 24, haut = 36 - 7 * g, du = 1.4 * g, dv = BAISSE * g, C = Math.cos(i), S = Math.sin(i), OUEST = -12;
  const droit: Repere = { du: 0, dv: 0, C: 1, S: 0, cis, u0: OUEST, u1: 99, v0: -99 }, cou: Repere = { ...droit, du, dv }, f = (ax: number, ay: number, bx: number, by: number, r0: number, r1 = r0) => E.trait(NOUS, 0, droit, ax, ay, bx, by, r0, r1);
  const zone = (u0: number, u1: number, v0: number, v1: number, q: (u: number, v: number, o: number) => boolean) => E.zone(NOUS, u0, u1, v0, Math.min(v1, haut), cis, (u, v, o) => o >= OUEST && q(u, v, o));
  // la cape d'abord : c'est la plus grande. L'épaule tombe, elle s'ouvre, plus loin derrière que devant ; l'ourlet est usé. À genoux, elle s'étale derrière lui
  { let vu = NaN, av = 0, ar = 0; zone(-7.5, 15, -9, 22.4 - dv + .01, (u, v) => {
    if (v !== vu) { vu = v; const V = v + dv, epaule = lisse((22.4 - V) / 3.4); av = mel(mel(2.4, mel(6.6, 4.9, lisse((v - 6) / 13)), epaule), mel(1, mel(3, 3.6, lisse(v / 6)), epaule), g); ar = V < 22.4 ? mel(mel(2.4, mel(9, 4.9, lisse((v - 5) / 14)), epaule), mel(3.8, 10.4 - 6 * lisse((v + 1) / 14), epaule), g) : -99; }
    if (!(ar > -99 && (u < 0 ? av + u : ar - u) > 0)) return false; return v > 9.5 || v > (4.8 + 1.2 * Math.sin(u * 1.15 + 1) + Math.max(0, u) * .16) * (1 - g) + g * (.2 + .5 * Math.sin(u * 1.3));
  }); }
  // la capuche, vue de côté : pointue vers l'arrière et le haut, elle descend droit devant le visage et fait une poche sur la nuque ; elle se penche sur celui qu'il tient
  { const L = [[-.4, 30.4, 5.6, 34.2, 3.1, .3], [1.6, 28.6, 3.6, 25, 3.6, 2.4], [-1.6, 31, -4.4, 29.4, 1.7, 1.1]] as const, cu = -.1 * C - 7 * S + .6 - du, cv = -.1 * S + 7 * C + 22 - dv;
    zone(cu - 8, cu + 8, cv - 8, cv + 8, (u, v) => { const U = u + du, V = v + dv, H = (U - .6) * C + (V - 22) * S + .6, W = (V - 22) * C - (U - .6) * S + 22; if (!(norme(H + 6.8, (W - 25.6) * .8) - 2.6 > 0)) return false; if (5.3 - norme(H - .2, W - 27.8) > 0) return true; return L.some(([ax, ay, bx, by, r0, r1]) => trait(H, W, ax, ay, bx, by, r0, r1) > 0); }); }
  E.trait(NOUS, 0, cou, -2.9, 23, 3, 22.8, 1.9);
  // les jambes : l'une plie devant, l'autre se couche sous la cape
  if (g < .6) { const x = 2.7 + g * 3; zone(x - 3.3, x + 1.9, -9, 6.999, (u, v) => Math.min(1.75 - Math.abs(u - x), v - .6) > 0 || v < 2.8 && Math.min(v - .4, u - x + 3.2, x + 1.7 - u) > 0); }
  const gx = mel(-2.9, -6.8, g), gy = mel(4.5, 6.3, g), px = mel(-2.9, -6.6, g); f(mel(-2, -.4, g), mel(8, 5.4, g), gx, gy, 1.75 + .5 * g, 1.75 + .1 * g); f(gx, gy, px, 1.4, 1.75, 1.45); E.trait(NOUS, 0, { ...droit, v0: 1e-12 }, px, .9, px - 2.3, .8, 1.3, 1);
  // un seul long pan, qui ondule, s'élargit au bout et finit en deux pointes ; un autre, court, dessous
  const L = 19; zone(2 - du, 2 - du + L * 1.02 + .1, 17.5 - dv, 30 - dv, (u, v) => { const V = v + dv, q = (u + du - 2) / L; if (!(q > 0 && q < 1.02)) return false; const y = 22.6 + (1.6 + .2 * g) * q + Math.sin((t - q * .85) * Math.PI * 2) * 2.5 * Math.min(1, q * 1.7), e = 1.35 + q * .75; return Math.min(e - Math.abs(V - y), (1 - q) * L - Math.max(0, 1.3 - Math.abs(V - y)) * 1.6) > 0; });
  zone(2 - du, 10.6 - du, 14 - dv, 24.5 - dv, (u, v) => { const V = v + dv, r = (u + du - 2) / 8.5; if (!(r > 0 && r < 1)) return false; const y = 21.6 - (3.6 + .8 * g) * r + Math.sin((t + .3 - r * .6) * Math.PI * 2) * 1.1 * r; return Math.min(1.5 - r * .9 - Math.abs(V - y), (1 - r) * 8.5) > 0; });
  // le bras de la lanterne : il la pose derrière lui, et il s'ouvre à son tour ; puis il vient se refermer derrière le petit
  const k = g, ex = mel(mel(8.4, 6.4 + .4 * b, k), -3, s), ey = mel(mel(13.4, 9 + 4.6 * b, k), 9, s), mx = mel(mel(12.8, 11.4 - 1.2 * b, k), -9, s), my = mel(mel(14.6, 9 + 9.6 * b, k), 11.4, s), ax = mel(3.6, 1.4, k), ay = mel(17.6, 12.2, k);
  f(ax, ay, ex, ey, 1.8, 1.5); f(ex, ey, mx, my, 1.5, 1.15); if (b > .3 && s < .5) for (const [i, j] of [[-.8, 2.4], [.9, 2.5], [2.3, 1.5]] as const) f(mx, my, mx + i * b, my + j * b, .75, .5);
  E.zone(NOUS, 9.8 + POSE * k, 17.4 + POSE * k, -9, Math.min(haut, 15 - 2.9 * k), () => 0, (_u, v, o) => { const lx = Math.abs(o - 13.6 - POSE * k), lv = v + 2.9 * k; return lv > 11.4 && .5 - Math.abs(norme(lx, (lv - 11.6) * .9) - 2.4) > 0 || lv > 3 && lv <= 11.6 && (lv > 9.8 ? 3.4 - (lv - 9.8) * 1.5 : lv < 4.2 ? 3.3 : 2.7) - lx > 0; });
}
const trait = (u: number, v: number, ax: number, ay: number, bx: number, by: number, r0: number, r1: number) => { const dx = bx - ax, dy = by - ay, q = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1))); return r0 + (r1 - r0) * q - norme(u - ax - dx * q, v - ay - dy * q); };
/** Son autre bras, à part : c'est lui qui passe devant le petit. Il se tend, la main ouverte, puis se referme sous lui. */
function bras(E: Encre, { genou: g, bras: b, recul, petit }: Tenue) {
  if (b <= 0) return; const s = petit?.serre ?? 0, sy = mel(19, 11.6, g), ex = mel(mel(-3, -6.8, b), -6.2, s), ey = mel(mel(sy - 5, 10.4, b), 5.9, s), mx = mel(mel(-2.6, -12.4, b), -11.8, s), my = mel(mel(sy - 9, 13.6, b), 7.6, s), r: Repere = { du: 0, dv: 0, C: 1, S: 0, cis: v => recul * Math.max(0, v) / 24, u0: -99, u1: 3, v0: 2 };
  E.trait(BRAS, PRES_BRAS, r, -1.6, sy, ex, ey, 1.9, 1.55); E.trait(BRAS, PRES_BRAS, r, ex, ey, mx, my, 1.55, 1.15); const o = b * (1 - s); if (o > .2) for (const [i, j] of [[-1.6, 2.2], [-2.6, 1], [-2.5, -.4]] as const) E.trait(BRAS, PRES_BRAS, r, mx, my, mx + i * o, my + j * o, .75, .5);
}
/** Le petit : la tête ronde et sa mèche, la blouse, deux jambes qui volent, deux bras qui se ferment autour d'un cou. */
function petitCorps(E: Encre, recul: number, { u: pu, v: pv, serre: s, jambes: j }: Petit) {
  const r: Repere = { du: -pu, dv: -pv, C: 1, S: 0, cis: v => recul * Math.max(0, v) / 24 * s, u0: -99, u1: 99, v0: -99 }, f = (ax: number, ay: number, bx: number, by: number, r0: number, r1 = r0) => E.trait(PETIT, PRES_PETIT, r, ax, ay, bx, by, r0, r1), m = (a: number, b: number) => mel(a, b, s);
  const cx = m(2.8, .5), cy = m(4.4, 5.1), tx = m(4.6, .1), ty = m(8.4, 9.4), un = E.un, tete = (u: number, v: number) => 3 - norme(u - pu - tx, (v - pv - ty) * 1.04), T = [pu + tx - 3.6, pu + tx + 3.6, pv + ty - 3.6, pv + ty + 3.6] as const;
  E.zone(PETIT, ...T, r.cis, (u, v) => tete(u, v) > 0); E.zone(PRES_PETIT, ...T, r.cis, (u, v) => tete(u, v) > -un); f(tx + .5, ty + 2.6, tx - .3, ty + 3.4, .75, .5); f(cx, cy, tx, ty, .95); f(cx, cy, 0, 0, 1.6, 2.3);
  // la blouse s'évase ; les jambes, chaussures comprises
  f(0, 0, m(-1.6, -.5 - j * .3), m(-1.4, -1.8), 2.2, 2.7); const jx = m(-4.2, -1.8 - j), kx = m(-3, .2 - j * .8);
  f(-.6, -1.6, jx, m(-2.6, -3.8), 1.15, 1); f(jx, m(-2.6, -3.8), jx + m(-3, -2.7), m(-1.6, -3.4 + j * .5), 1, 1.15); f(.2, -1.6, kx, m(-4.4, -4.6), 1.15, 1); f(kx, m(-4.4, -4.6), kx + m(-2.8, -1.1 - j * .6), m(-5.4, -7.2), 1, 1.15);
  // les bras
  const ex = m(5.8, 4.2), ey = m(6.6, 6.7), mx = m(8.8, 9.6), my = m(9, 6.3); f(cx, cy - .3, ex, ey, 1.05, .95); f(ex, ey, mx, my, .95, .85);
}
/** Le verre de la lanterne : la seule chose claire. */
const verre = (u: number, v: number, g: number) => Math.abs(u - 13.6 - POSE * g) < 1.7 && v + 2.9 * g > 4.9 && v + 2.9 * g < 9.2;
/** Le trait qui les sépare : ce que la lampe laisse passer entre deux personnes. */
const FIL: RGB = [255, 190, 112];
export const FLOTTE = 6; const corps = new Map<string, Frame>(); /** px : ce que pèsent les images gardées. Tout près du mur, une seule fait 80 000 px. */ let pesent = 0;
/** Notre ombre au mur, agrandie `k` fois ; `sous` : ce qui passe sous le mur, px, déjà dessiné au sol par la lampe ; `flotte` : où en est l'écharpe ; `lisiere` 0..3 : on l'a reconnue ; `tenue` : son geste. */
export function ombreDebout(k: number, sous = 0, flotte = 0, lisiere = 0, tenue: Tenue = DEBOUT): Frame {
  const p = tenue.petit, id = `${k.toFixed(2)},${sous},${flotte},${lisiere},${tenue.genou.toFixed(2)},${tenue.bras.toFixed(2)},${tenue.recul.toFixed(1)}${p ? [p.u, p.v, p.serre, p.jambes].map(n => n.toFixed(1)).join() : ''}`, deja = corps.get(id); if (deja) return deja; if (corps.size > 400 || pesent > 6e6) { corps.clear(); pesent = 0; }
  const K = Math.round(k * 20) / 20, large = tenue.bras > 0 || p ? 17 : 11, g = Math.ceil(Math.max(large, p ? 8 - p.u : 0) * K), w = g + Math.ceil((23 + POSE * tenue.genou) * K), h = Math.max(1, Math.ceil(Math.max(35 - 7 * tenue.genou, p ? p.v + 14 : 0) * K) - sous), s = vide(w, h), t = flotte / FLOTTE, e = lisiere / 3, un = 1.05 / K;
  // 1 lui, 2 le petit, 3 le jour entre eux
  const E = new Encre(w, h, g, K, sous, un), m = E.m; bras(E, tenue); if (p) petitCorps(E, tenue.recul, p); nous(E, t, tenue); for (let n = 0; n < m.length; n++) { const q = m[n]!; if (q) m[n] = q & BRAS ? 1 : q & PETIT ? (q & PRES_BRAS ? 3 : 2) : q & NOUS ? (q & PRES_PETIT ? 3 : 1) : 0; }
  const plein = (x: number, y: number) => y >= h || x >= 0 && y >= 0 && x < w && m[y * w + x]! > 0;
  // il n'y a que six sortes de points : chacun s'écrit d'un mot, sa couleur et sa lueur
  const mot = (r: number, v = 0, b = 0) => new Uint32Array(new Uint8ClampedArray([r, v, b, 255]).buffer)[0]!, sorte = (c: RGB, lueur: number) => [mot(...c), mot(lueur * 255)] as const, A = new Uint32Array(s.albedo.data.buffer), G = new Uint32Array(s.geo.data.buffer), M = new Uint32Array(s.mat.data.buffer), z = tenue.genou;
  const bord = (C: RGB, q: number) => sorte([mel(NUIT[0], C[0], q), mel(NUIT[1], C[1], q), mel(NUIT[2], C[2], q)], q * .8), nuit = sorte(NUIT, 0), fil = sorte(FIL, .55), braise = sorte([240, 158, 74], .9), flamme = sorte([255, 232, 160], .9), lisse1 = bord(LISIERE, .85 * e), lisse2 = bord(FIL, .62 * (p?.serre ?? 0) * e), sol = mot(128, 128);
  for (let y = 0; y < h; y++) {
    const v = (h - 1 - y + sous) / K, geo = (sol & 0xff00ffff | Math.min(255, h - 1 - y) << 16) >>> 0, dansVerre = v + 2.9 * z > 4.9 && v + 2.9 * z < 9.2;
    for (let x = 0, n = y * w; x < w; x++, n++) {
      const a = m[n]!; if (!a) continue; let q = nuit; const u = (x - g) / K;
      if (a === 3) q = fil; else if (dansVerre && verre(u, v, z)) q = v + 2.9 * z < 8 && Math.abs(u - 13.6 - POSE * z) < .9 ? flamme : braise;
      else if (e > 0 && !(plein(x - 1, y) && plein(x + 1, y) && plein(x, y - 1) && plein(x, y + 1))) q = a === 1 ? lisse1 : lisse2;
      A[n] = q[0]; G[n] = geo; M[n] = q[1];
    }
  }
  const f = { surface: s, ax: g, ay: h - 1 }; corps.set(id, f); pesent += w * h; return f;
}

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
/** L'ombre qui est dans `a` et pas dans `b`, en image : ce que les figurines ajoutent à celle de leur maison. Elle s'efface, ou revient, pendant que leurs vrais gens changent de place avec elles. */
export function decalque(a: ShadowMask, b: ShadowMask): Frame {
  const s = vide(a.w, a.h); for (let r = 0; r < a.h; r++) for (let c = 0; c < a.w; c++) if (a.bits[r * a.w + c] && !b.bits[r * a.w + c]) met(s, c, a.h - 1 - r, PENOMBRE, 0, r); return { surface: s, ax: 0, ay: a.h - 1 };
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
