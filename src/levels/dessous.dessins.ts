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
/** `leve` : l'aile gauche se hausse un peu ; `pose` : la droite descend, 0 jointe, 1 à plat. */
function silhouette(leve: number, pose: number): Uint8Array {
  const w = F.w, h = F.haut + F.bas, m = new Uint8Array(w * h), penche = pose * 5;
  for (let z = 0; z < F.haut; z++) for (let x = F.x0; x < F.x0 + w; x++) { const u = Math.abs(x - penche * z / 110) / K, v = (z - 10) / K + 10; if (v < 68 && u < GEANT.robe(v) || u < GEANT.cloche(v - 66)) m[(F.haut - 1 - z) * w + x - F.x0] = 1; }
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
export const POSES = 18;
const mur: Frame[] = [], sol: Frame[] = [];
/** `n` : 0 l'ombre du bois, telle quelle .. POSES - 1 l'aile à terre. Toutes prêtes d'avance : c'est un seul geste, il ne doit pas accrocher. */
export function ombreAilee(n: number): { mur: Frame; sol: Frame } {
  if (!mur[n]) {
    const k = n / (POSES - 1), m = silhouette(lisse(k * 2), k), a = vide(F.w, F.haut), b = vide(F.w, F.bas), vif = lisse(k * 3), plein = (x: number, y: number) => x >= 0 && y >= 0 && x < F.w && y < F.haut + F.bas && m[y * F.w + x]! > 0, rang = (x: number, y: number) => m[y * F.w + x] ?? 0;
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
/** Ses yeux : fermés sur le bois, ouverts dans l'ombre. `k` 0..1. */
const yeux = [1, 2, 3].map(h => { const s = vide(5, h); for (let y = 0; y < h; y++) for (let x = 0; x < 5; x++) if (h < 3 || x > 0 && x < 4 || y === 1) met(s, x, y, [200, 244, 244], 0, 100, 1); return { surface: s, ax: 2, ay: h - 1 } as Frame; });
export const oeil = (k: number): Frame => yeux[Math.max(0, Math.min(2, Math.round(k * 2)))]!;
/** Où sont ses yeux, depuis le milieu du géant, une fois l'aile posée. */
export const YEUX = { x: 5.4 * K, z: 10 + 68 * K, penche: 5 * 106 / 110 } as const;

// ───── celui qui est devant la lampe ─────
const corps: Frame[] = [];
/** Notre ombre au mur, pleine : le même contour que celle du moteur (HERO_SHADOW_FS), agrandi `k` fois ; `sous` : ce qui passe sous le mur, px, déjà dessiné au sol par la lampe. Elle ne se remplit que si quelqu'un l'attend. */
export function ombreDebout(k: number, sous = 0): Frame {
  const n = Math.round(k * 10) * 100 + sous; return corps[n] ??= (() => {
    const K = Math.round(k * 10) / 10, l = Math.ceil(11 * K), h = Math.max(1, Math.ceil(35 * K) - sous), s = vide(l * 2 + 1, h);
    for (let y = 0; y < h; y++) for (let x = -l; x <= l; x++) {
      const v = (h - 1 - y + sous) / K, u = x / K, large = mel(8.6, 5.2, lisse(v / 23)) + 1.4 * lisse((5 - v) / 5), q = v - 27, tete = 6.6 - Math.hypot(u, Math.max(0, q) * .78 + Math.min(0, q)) * 1.12; if (Math.max(v < 24 ? large - Math.abs(u) : -9, tete) > 0) met(s, x + l, y, NUIT, 0, h - 1 - y);
    } return { surface: s, ax: l, ay: h - 1 };
  })();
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
