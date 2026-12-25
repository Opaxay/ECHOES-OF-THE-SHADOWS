/**
 * DÉCOR DU PUITS. `npx tsx tools/rooms/puits.ts` écrit public/art/rooms/puits.{albedo,geo,mat,sun}.png
 * La géométrie vient de src/levels/puits.room.ts : ce qu'on voit est ce qui bloque.
 */
import { Painter, RAMPS, fbm, noise, ramp, rng, savePng, saveSurface, type Col, type Mat, type Rng } from '../paint/kit';
import { HOLE, PUITS, PUITS_GEO as G, poolK, southRim, wallFoot } from '../../src/levels/puits.room';
import type { Pixels, Vec2 } from '../../src/core/types';

type V = [number, number, number];
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inPoly = (l: readonly Vec2[], x: number, y: number) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i]!, b = l[j]!; if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };

/** Rampes propres au lieu : mur lilas froid et lisse, sol d'argile chaude et d'algue, pour ne jamais les confondre. */
export const C = {
  mur: ramp('25213c 3a3556 544d72 71688c 8f84a0 b3a6b0 d8c8bc'),
  haut: ramp('100d20 1a1630 272142 383056 4a406a'),
  dalle: ramp('1f1a2c 372f3e 554a50 776a66 9a8a7c c0ae94 e2d2b0'),
  vase: ramp('171626 262632 38393c 4f5044 6c6a4e 8f8a60 b8ae7c'),
  eau: ramp('070a18 0c1428 14223a 1f3a50 2f5868 4c8088 8cb8b4'),
  eclat: ramp('141c34 34507c 6c98bc b4dcec f4ffff'),
  noir: ramp('04050c 070a16 0c1222 152034 24405a'),
  lichen: ramp('16283a 21433f 3a6046 5f8048 93a050 c8c878'),
  bois: ramp('1c1220 38202e 5c3636 855040 ac744c d09c64 ecc88c'),
  epave: ramp('191424 34293a 574648 7a6358 9c8268 c0a680 e2cca4'),
  boisPeint: ramp('241c34 3e3a56 5c5f7c 7f8a98 a8b4ac d4dcc4'),
  rouge: ramp('2a1026 551a34 8c2c3c bc4c44 e07c58 f8b484'),
  brule: ramp('0c0a14 18141e 2a222a 42343a 5e4a4a 80685e'),
  drap: ramp('3a3450 5e5670 877e8c b0a6a4 d6cab8 f4ead0'),
  laine: ramp('1c1a34 2e3052 48527a 6c80a0 9cb4bc d4e0d0'),
  fer: ramp('14141e 26262e 3e3a40 5c5250 807068 aca090 dcd4b8'),
  rouille: ramp('24121c 48201e 74341f a05428 cc8040 eeb468'),
  bronze: RAMPS.bronze,
  os: ramp('3c3048 6c5c68 a0908c ccbca8 ece0c4 fff8e0'),
  racine: ramp('191424 2e2432 4a3838 6a5040 8c6c4e b0905e'),
  soleil: ramp('4a1c3c 8a3440 d0563c ff8a4a ffb45a ffe0a0 fff6d8'),
  conduit: ramp('14142c 221a3c 3c2248 5e2c4c 8a3c48 b4543e d8743c'),
  cuir: ramp('1a1220 38222c 5e3c3a 8a6250 b08c6c d0b48c'),
  faience: ramp('3c4460 66748c 98a8b0 ccd4cc f0ece0 ffffff'),
} as const;
const mat = (r: readonly Col[], o: Partial<Mat> = {}): Mat => ({ ramp: r, dither: .3, ...o });

interface Ink { m?: Mat; t: number; nx?: number; nz?: number }
type Shader = (a: number, b: number, la: number, lb: number) => Ink | null;

/**
 * Peintre en relief : chaque primitive est posée en 3D (x, y, z) et projetée comme dans le jeu (sy = y - z),
 * avec tampon de profondeur. Normales et hauteurs sont donc exactes, dans n'importe quel ordre de dessin.
 */
class Stage extends Painter {
  readonly depth: Float32Array; readonly prop: Uint16Array; readonly part: Uint16Array;
  private lines: number[] = [0]; private cur = 0; private sub = 0;
  constructor(w: number, h: number) { super(w, h); this.depth = new Float32Array(w * h).fill(-9); this.prop = new Uint16Array(w * h); this.part = new Uint16Array(w * h); }
  /** Ouvre un nouvel objet ; `line` = force du contour sombre (0 = aucun). */
  begin(line = .5) { this.cur = this.lines.length; this.lines.push(line); this.sub++; return this; }
  /** Nouveau morceau du même objet : une ligne d'occlusion le séparera des autres. */
  piece() { this.sub++; return this; }
  end() { this.cur = 0; }
  dot(x: number, s: number, z: number, m: Mat, t: number, nx: number, nz: number): boolean {
    x = Math.floor(x); s = Math.floor(s); if (x < 0 || s < 0 || x >= this.w || s >= this.h) return false;
    const i = s * this.w + x; if (z < this.depth[i]! - .01) return false;
    this.put(x, s, m, clamp(t), nx, nz, z); this.depth[i] = z; this.prop[i] = this.cur; this.part[i] = this.sub; return true;
  }
  /** Parallélogramme plan o + u·e1 + v·e2. Le peintre renvoie null pour découper une forme. */
  para(o: V, e1: V, e2: V, m: Mat, sh: Shader) {
    const ax = e1[0], ay = e1[1] - e1[2], bx = e2[0], by = e2[1] - e2[2], det = ax * by - ay * bx; if (Math.abs(det) < .3) return;
    let n: V = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const L = Math.hypot(...n) * (n[1] + n[2] < 0 ? -1 : 1); n = [n[0] / L, n[1] / L, n[2] / L];
    const la = Math.hypot(...e1), lb = Math.hypot(...e2), ox = o[0], oy = o[1] - o[2];
    const xs = [ox, ox + ax, ox + bx, ox + ax + bx], ys = [oy, oy + ay, oy + by, oy + ay + by];
    for (let S = Math.floor(Math.min(...ys)); S <= Math.max(...ys); S++) for (let X = Math.floor(Math.min(...xs)); X <= Math.max(...xs); X++) {
      const px = X + .5 - ox, py = S + .5 - oy, u = (px * by - py * bx) / det, v = (ax * py - ay * px) / det;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      const k = sh(u * la, v * lb, la, lb); if (!k) continue;
      this.dot(X, S, o[2] + u * e1[2] + v * e2[2], k.m ?? m, k.t, clamp(n[0] + (k.nx ?? 0), -1), clamp(n[2] + (k.nz ?? 0), -1));
    }
  }
  /** Boîte orientée : coin o et trois arêtes (droite, sud, haut). Le dessus est plus clair, les flancs plus sourds. */
  box(o: V, ex: V, ey: V, ez: V, m: Mat, sh: (tone: number, seed: number) => Shader, base = .5) {
    const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0]), sg = det < 0 ? -1 : 1;
    const face = (c: V, a: V, b: V, seed: number, out: number) => {
      const n: V = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], L = Math.hypot(...n) * sg * out;
      const ny = n[1] / L, nz = n[2] / L, nx = n[0] / L; if (ny + nz <= .02) return;
      this.piece().para(c, a, b, m, sh(base + .16 * Math.max(0, nz) - .1 * Math.abs(nx) - .16 * Math.max(0, -nz), seed));
    };
    face(add(o, ez), ex, ey, 1, 1); face(o, ex, ey, 2, -1);          // dessus, dessous
    face(add(o, ey), ex, ez, 3, -1); face(o, ex, ez, 4, 1);          // sud, nord
    face(o, ey, ez, 5, -1); face(add(o, ex), ey, ez, 6, 1);          // ouest, est
  }
  /** Boîte droite, alignée sur les axes. */
  crate(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, sh: (tone: number, seed: number) => Shader, base = .5) { this.box([x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, z1 - z0], m, sh, base); }
  ball(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, m: Mat, base = .5, tex?: (nx: number, ny: number, nz: number) => number | null) {
    const A = 1 / (ry * ry) + 1 / (rz * rz), H = Math.hypot(ry, rz);
    for (let X = Math.floor(cx - rx); X <= cx + rx; X++) for (let S = Math.floor(cy - cz - H); S <= cy - cz + H; S++) {
      const dx = X + .5 - cx, q = S + .5 - cy; // y = S + z ; ((q+z)/ry)² + ((z-cz)/rz)² = 1 - (dx/rx)²
      const B = q / (ry * ry) - cz / (rz * rz), K = (q * q) / (ry * ry) + (cz * cz) / (rz * rz) + (dx * dx) / (rx * rx) - 1, D = B * B - A * K; if (D < 0) continue;
      const z = (-B + Math.sqrt(D)) / A; let n: V = [dx / (rx * rx), (q + z) / (ry * ry), (z - cz) / (rz * rz)]; const L = Math.hypot(...n) || 1; n = [n[0] / L, n[1] / L, n[2] / L];
      const add = tex ? tex(n[0], n[1], n[2]) : 0; if (add === null) continue;
      this.dot(X, S, z, m, base + .24 * (n[2] * .7 + n[1] * .35 - .35) - n[0] * .07 + add, n[0], n[2]);
    }
  }
  limb(a: V, b: V, ra: number, rb: number, m: Mat, base = .5) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.4));
    for (let i = 0; i <= n; i++) { const k = i / n, r = ra + (rb - ra) * k; this.ball(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, r, r, r, m, base + (noise(i * .22, 7, 3) - .5) * .12); }
  }
  /** Volume tourné debout, profil = [hauteur, rayon]. Ouvert : on voit l'intérieur sombre. */
  lathe(cx: number, cy: number, z0: number, prof: [number, number][], m: Mat, base = .5, o: { open?: Mat; tex?: (ang: number, z: number) => number | null } = {}) {
    const rad = (z: number) => { let i = 0; while (i < prof.length - 2 && z > prof[i + 1]![0]) i++; const [a, ra] = prof[i]!, [b, rb] = prof[i + 1]!; return ra + (rb - ra) * clamp((z - a) / (b - a || 1)); }, H = prof[prof.length - 1]![0];
    for (let z = 0; z <= H; z += .5) {
      const r = rad(z), slope = (rad(Math.min(H, z + 1)) - rad(Math.max(0, z - 1))) / 2, nzz = clamp(-slope, -.8, .8);
      for (let i = Math.floor(-r); i < r; i++) { const nx = (i + .5) / (r + .01); if (Math.abs(nx) > 1) continue; const dy = Math.sqrt(1 - nx * nx) * r, e = o.tex ? o.tex(Math.asin(nx), z) : 0; if (e === null) continue; const f = Math.sqrt(1 - nzz * nzz); this.dot(cx + i, cy + dy - z0 - z, z0 + z, m, base - Math.abs(nx) * .14 - nx * .06 + nzz * .12 + (z >= H - .6 ? .22 : 0) + e, nx * f * .95, nzz); }
    }
    const r = rad(H); this.piece();
    for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r); i < r; i++) { const d = Math.hypot(i + .5, j + .5); if (d > r) continue; const lip = d > r - 1.3; if (o.open && !lip) this.dot(cx + i, cy + j - z0 - H, z0 + H + .02, o.open, .12 + .35 * clamp((-j / r) * .5) , 0, .3); else this.dot(cx + i, cy + j - z0 - H, z0 + H + .02, m, base + (lip ? .24 : .12), 0, .95); }
  }
  /** Relief z = h(x, y) : tas de vase, étoffes, matelas. h null = rien. */
  mound(x0: number, x1: number, y0: number, y1: number, h: (x: number, y: number) => number | null, ink: (x: number, y: number, z: number, nx: number, nz: number) => Ink, m: Mat) {
    for (let X = Math.floor(x0); X < x1; X++) { let last = NaN;
      for (let y = y0; y <= y1; y += .5) { const z = h(X + .5, y); if (z === null) { last = NaN; continue; }
        const gx = ((h(X + 1.5, y) ?? z) - (h(X - .5, y) ?? z)) / 2, gy = ((h(X + .5, y + 1) ?? z) - (h(X + .5, y - 1) ?? z)) / 2, L = Math.hypot(gx, gy, 1), nx = -gx / L, nz = 1 / L, S = y - z, k = ink(X, y, z, nx, nz);
        const a = Number.isNaN(last) ? S : Math.min(last, S), b = Number.isNaN(last) ? S : Math.max(last, S);
        for (let s = Math.floor(a); s <= Math.floor(b); s++) this.dot(X, s, z, k.m ?? m, k.t, k.nx ?? nx, k.nz ?? nz); last = S; } }
  }
  /** Petit dessin au pixel. flat = couché sur le sol (épaisseur `lift`), sinon debout, base en y. */
  pix(rows: string[], key: Record<string, [Mat, number]>, x: number, y: number, o: { flat?: boolean; lift?: number; flip?: boolean } = {}) {
    const H = rows.length, at = (i: number, j: number) => { const r = rows[j]; const c = r?.[o.flip ? r.length - 1 - i : i]; return c && c !== '.' && c !== ' ' ? c : null; };
    for (let j = 0; j < H; j++) for (let i = 0; i < rows[j]!.length; i++) {
      const c = at(i, j); if (!c) continue; const k = key[c]; if (!k) throw new Error(`pix : signe inconnu « ${c} »`);
      const nx = (at(i - 1, j) ? 0 : -.45) + (at(i + 1, j) ? 0 : .45), up = at(i, j - 1) ? 0 : .3, dn = at(i, j + 1) ? 0 : -.25;
      if (o.flat) { const z = o.lift ?? 1; this.dot(x + i, y + j - z, z, k[0], k[1], nx, .8 + dn); } else { const z = H - 1 - j + (o.lift ?? 0); this.dot(x + i, y - z, z, k[0], k[1], nx, up + dn); }
    }
  }
  /** Contours sélectifs, lignes d'occlusion entre morceaux, contact avec le sol. À appeler une fois, tout à la fin. */
  finish() {
    const { w, h, prop, part, depth } = this, k = new Float32Array(w * h).fill(1);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, p = prop[i]!, d = depth[i]!;
      if (p) { const f = this.lines[p]!; if (!f) continue;
        if (d < 4.5 && noise(x * .45, y * .3, 88) > d / 6) this.tint(x, y, C.vase[2]!, .5 - d * .07);
        const side = (j: number) => prop[j] !== p && depth[j]! < d + 1.2;
        if (side(i + 1) || side(i - 1) || side(i + w)) k[i] = 1 - f; else if (side(i - w)) k[i] = 1 - f * .35;
        else for (const j of [i + 1, i - 1, i + w, i - w]) if (prop[j] === p && part[j] !== part[i] && depth[j]! > d + 1.6) { k[i] = 1 - f * .75; break; }
      } else { // sol ou mur touché par un objet : occlusion courte, tramée
        for (let r = 1; r <= 4; r++) { const hit = (j: number) => prop[j]! > 0 && this.lines[prop[j]!]! > .2 && Math.abs(depth[j]! - d) < 5; const up = i - r * w; if ((up > 0 && hit(up)) || (r < 3 && (hit(i - r) || hit(i + r)))) { if (((x + y) & 1) === 0 || r < 3) k[i] = [.5, .66, .8, .86][r - 1]!; break; } }
      }
    }
    for (let i = 0; i < w * h; i++) if (k[i]! < 1) this.shade(i % w, (i / w) | 0, k[i]!);
  }
}

// ───────────────────────── textures ─────────────────────────
/** Tache en aplats : trois tons nets plutôt qu'un bruit au pixel. */
const patch = (x: number, y: number, s: number, seed: number) => { const n = fbm(x * s, y * s, seed, 3); return n > .6 ? 1 : n < .4 ? -1 : 0; };
/** Bois : veinage dans la longueur, planches jointives, arêtes usées, brûlures. */
const wood = (o: { planks?: number; seed?: number; burn?: number; cross?: boolean; nails?: boolean } = {}) => (tone: number, face: number): Shader => (a, b, la, lb) => {
  const long = (la >= lb) !== !!o.cross, u = long ? a : b, v = long ? b : a, lv = long ? lb : la, lu = long ? la : lb, s = (o.seed ?? 1) * 13 + face * 7;
  const n = o.planks ?? 1, pw = lv / n, pi = Math.floor(v / pw), pv = v - pi * pw;
  let t = tone + (noise(pi * 3.1, s, 5) - .5) * (n > 1 ? .22 : .06) + (noise(u * .09, v * .8 + pi * 9, s) - .5) * .24, nx = 0;
  if (n > 1 && pv < 1 && pi > 0) t = tone - .34; else if (n > 1 && pv < 2 && pi > 0) t += .08;
  if (b > lb - 1.1) t += .14; else if (b < 1) t -= .12;
  if (o.nails && (u < 3.2 && u > 2) && Math.abs(pv - pw / 2) < .7) t = tone - .4;
  if (lu > 14 && noise(u * .3, pi * 5.3, s + 2) > .86) t -= .18;
  const f = o.burn ? fbm(a * .09 + s, b * .09, s, 3) - (1 - o.burn) : -1;
  return f > 0 ? { m: mat(C.brule), t: .25 + tone * .5 - Math.min(.25, f) + (noise(u * .5, v * .5, s) > .7 ? .16 : 0), nx } : { t: f > -.06 ? t - .24 : t, nx };
};
const flat = (d = .1, seed = 1) => (tone: number, face: number): Shader => (a, b, la, lb) => ({ t: tone + patch(a, b, .16, seed + face) * d * .6 + (b > lb - 1.1 ? .14 : b < 1 ? -.12 : 0) });

/** Appareil de pierre : assises et blocs précalculés, consultables par (longueur, hauteur). */
export class Courses {
  private rows: { z: number; h: number; id: Int32Array }[] = []; private rowOf: Int16Array; private b: { u: number; w: number; t: number; seed: number; bulge: number; soft: number }[] = [];
  constructor(R: Rng, readonly len: number, height: number, hOf: (z: number) => number, ratio: [number, number] = [1.7, 3.1], vary = .075) {
    this.rowOf = new Int16Array(height + 1); len = Math.ceil(len) + 2; this.len = len;
    for (let z = 0; z <= height;) { const h = Math.max(4, Math.round(hOf(z) + R.range(-.8, .8))), id = new Int32Array(len);
      for (let u = -R.int(0, h * 2); u < len;) { const w = Math.max(5, Math.round(h * R.range(...ratio) * (R.chance(.14) ? .55 : 1))); for (let i = Math.max(0, u); i < Math.min(len, u + w); i++) id[i] = this.b.length; this.b.push({ u, w, t: R.range(-vary, vary) + (R.chance(.07) ? -vary : 0), seed: R.int(0, 9999), bulge: R.range(-.12, .12), soft: R() }); u += w; }
      for (let i = z; i < Math.min(height + 1, z + h); i++) this.rowOf[i] = this.rows.length; this.rows.push({ z, h, id }); z += h; }
  }
  /** c = contraste des joints (faible sur l'écran, pour que les ombres se lisent). */
  at(u: number, z: number, base: number, c = 1): { t: number; nx: number; nz: number; joint: boolean; seed: number } {
    const row = this.rows[this.rowOf[clamp(Math.floor(z), 0, this.rowOf.length - 1)]!]!, k = this.b[row.id[clamp(Math.floor(u), 0, this.len - 1)]!]!;
    const i = Math.floor(u) - k.u, j = Math.floor(z) - row.z, w = k.w, h = row.h, end = i === 0, low = j === 0;
    let t = base + k.t * (.6 + .4 * c) + patch(u, z, .085, k.seed) * .05 * c, nx = k.bulge, nz = 0;
    const chip = k.soft > .6 && ((i <= 2 && j >= h - 2) || (i >= w - 2 && j <= 2)) && noise(u * .6, z * .6, k.seed) > .45;
    if (end || low || chip) return { t: base - .2 * c - .06, nx: 0, nz: low ? .25 : 0, joint: true, seed: k.seed };
    if (j === h - 1) { t += .1 * c + .02; nz = .4; } else if (j === 1) { t -= .07 * c; nz = -.3; }
    if (i === 1) { t += .04 * c; nx -= .38; } else if (i === w - 1) { t -= .05 * c; nx += .38; }
    if (((i === 1 || i === w - 1) && (j === 1 || j === h - 1)) && k.soft > .3) return { t: base - .14 * c - .04, nx, nz, joint: true, seed: k.seed };
    return { t, nx, nz, joint: false, seed: k.seed };
  }
}

// ───────────────────────── paroi ─────────────────────────
/** Longueur d'arc de la paroi par colonne : les blocs se resserrent dans les courbes, comme sur un vrai cylindre. */
function unroll(inset: number) {
  const U = new Float32Array(G.w), nx = new Float32Array(G.w); let u = 0;
  for (let x = G.rim.x0 + inset + 1; x < G.rim.x1 - inset; x++) {
    U[x] = u; const a = wallFoot(x, inset), b = wallFoot(x + 1, inset), dy = Number.isFinite(a) && Number.isFinite(b) ? b - a : 40;
    u += Math.hypot(1, dy); nx[x] = -dy / Math.hypot(1, dy);
  }
  return { U, nx, len: u };
}
/** Trois anneaux en encorbellement : la voûte se referme et s'éteint vers le haut. */
const RINGS = [{ c: 0, z0: 0, z1: 163 }, { c: 6, z0: 158, z1: 190 }, { c: 14, z0: 184, z1: 252 }];
function walls(p: Stage, R: Rng) {
  for (const ring of RINGS) {
    const { U, nx, len } = unroll(ring.c), hOf = (z: number) => 17 - 9.5 * smooth(20, 215, z + ring.z0), K = new Courses(R, len, ring.z1 - ring.z0 + 2, hOf);
    for (let x = G.rim.x0 + ring.c + 1; x < G.rim.x1 - ring.c; x++) {
      const foot = wallFoot(x, ring.c); if (!Number.isFinite(foot)) continue;
      for (let S = Math.min(G.h - 1, Math.ceil(foot - ring.z0) - 1); S >= 0; S--) {
        const z = foot - S - .5; if (z < ring.z0) continue; if (z > ring.z1) break;
        const u = U[x]!, screen = !ring.c && x >= G.butL.x1 && x < G.butR.x0 && z < 146, clear = screen && x > 268 && x < 612 && z < 112;
        const dark = smooth(118, 205, z), side = Math.abs(nx[x]!), k = K.at(u, z - ring.z0, (screen ? .6 : .56) - .1 * side, clear ? .55 : .95);
        let t = k.t; const damp = 20 + 16 * fbm(u * .035, 1, 5) + 5 * noise(u * .21, 2, 5);
        // le mur a été lavé par les crues : bas verdi, lignes de tartre, traînées qui pleurent des joints
        const weep = noise(u * .16, 3, 8) > .72 ? smooth(150, 40, z) * (fbm(u * .3, z * .02, 9) - .35) : 0;
        t -= clamp(weep, 0, .2) * (clear ? .5 : 1); t *= 1 - .8 * smooth(.8, 1, side);
        if (ring.c && z - ring.z0 < 4) t += z - ring.z0 < 1.2 ? -.3 : .12;
        const m = dark > .55 ? mat(C.haut, { wet: .15 }) : mat(C.mur, { screen: screen ? 1 : 0, wet: z < damp ? .55 : .12, dither: .25 });
        const tone = dark > .55 ? .92 - (dark - .55) * 1.7 + (k.t - .56) * .9 : t - dark * .55;
        const curve = clamp((G.cx - x) / 244, -1, 1) * .26;
        p.dot(x, S, z, m, tone, clamp(nx[x]! * (side > .02 ? 1 : 0) + (side > .02 ? 0 : curve) + k.nx * (clear ? .5 : 1), -1), k.nz * (clear ? .6 : 1));
        if (z < damp && dark === 0) { const g = z < damp - 5 ? .34 : .2; p.tint(x, S, C.lichen[z < 9 ? 0 : 1]!, k.joint ? .5 : g + (patch(u, z, .11, 41) > 0 ? .2 : 0)); if (z > damp - 1.5) p.tint(x, S, C.lichen[3]!, .35); }
        for (const [lvl, f] of [[54, .32], [55, .16], [88, .2]] as const) if (Math.abs(z - lvl - 1.5 * Math.sin(u * .03)) < .6 && noise(u * .11, lvl, 4) > .34) p.tint(x, S, C.mur[6]!, f);
      }
    }
  }
  // corbeaux de pierre sous le premier encorbellement
  for (let x = 156; x < 612; x += 27) { if (Math.abs(x + 5 - G.gallery.x) < 40) continue; const j = R.int(-2, 2); p.begin(.35).crate(x + j, x + j + 9, G.wallY, G.wallY + 6, 147 + R.int(0, 2), 159, mat(C.mur), flat(.1, x), .3); }
  p.end();
}

/** Contreforts à glacis : ils tiennent le puits et cadrent la scène. Coordonnées = occulteurs. */
function buttress(p: Stage, R: Rng, b: { x0: number; x1: number; y1: number; z1: number }, seed: number) {
  const { x0, x1, y1, z1 } = b, y0 = G.wallY, front = new Courses(R, x1 - x0 + 4, z1, z => 16 - z * .045, [1, 1.7]), sideC = new Courses(R, 40, z1, z => 16 - z * .045, [.8, 1.3]), m = (z: number) => mat(C.mur, { wet: z < 30 ? .5 : .1 });
  p.begin(.45);
  const face = (K: Courses, off: number): Shader => (a, z) => { const k = K.at(a, z, .58 + off - .16 * smooth(60, z1, z)); return { m: m(z), t: k.t, nx: k.nx, nz: k.nz }; };
  p.para([x0, y1, 0], [x1 - x0, 0, 0], [0, 0, z1], m(50), face(front, 0));
  p.piece().para([x0, y0, 0], [0, y1 - y0, 0], [0, 0, z1], m(50), face(sideC, -.12)); p.piece().para([x1, y0, 0], [0, y1 - y0, 0], [0, 0, z1], m(50), face(sideC, -.12));
  // glacis : la pierre fuit vers la paroi
  p.piece().para([x0, y1, z1], [x1 - x0, 0, 0], [0, y0 - y1, 46], m(50), (a, d, la, lb) => { const r = Math.floor(d / 9), j = (a + (r % 2) * 9) % 17; return { t: d % 9 < 1 || j < 1 ? .24 : .52 + .12 * (d < 2 ? 1 : 0) - .22 * d / lb + (noise(r * 3, Math.floor((a + (r % 2) * 9) / 17) * 5, seed) - .5) * .14 }; });
  p.piece().crate(x0 - 2, x1 + 2, y1 - 1, y1 + 3, z1 - 5, z1, m(50), flat(.08, seed), .56);   // larmier
  p.piece().crate(x0 - 3, x1 + 3, y1 - 1, y1 + 4, 0, 13, mat(C.mur, { wet: .5 }), flat(.12, seed), .4); // socle
  for (let z = 0; z < 24; z++) for (let x = x0 - 3; x < x1 + 3; x++) { const e = 13 + 9 * noise(x * .22, seed, 6); if (z < e) p.tint(x, y1 + 3 - z, C.lichen[z > e - 2 ? 2 : 1], .42); }
  p.end();
}

// ───────────────────────── sol ─────────────────────────
const RATIO = .62;
/** Dallage en anneaux autour du centre : le cercle du puits se lit au sol. Renvoie l'identité de la dalle sous (x, y). */
function slabId(x: number, y: number) {
  const dx = x - 372, dy = (y - 292) / RATIO, wob = (noise(x * .05, y * .07, 12) - .5) * 5, rho = Math.hypot(dx, dy) + wob, ring = Math.floor(rho / 27), n = Math.max(5, Math.round((TAU * (ring + .5) * 27) / (36 + 10 * noise(ring * 7, 1, 3))));
  const f = ((Math.atan2(dy, dx) / TAU + 1 + ring * .137) % 1) * n; let s = Math.floor(f); const cut = noise(s * 3.7, ring * 5.1, 21); if (cut > .7) s += f - Math.floor(f) > .5 ? .5 : 0;
  return ring * 1000 + s * 2;
}
/** Épaisseur de vase 0..1 : elle s'accumule contre les parois et au sud, le passage au pied du mur reste dallé. */
function mudK(x: number, y: number) {
  const wall = y - wallFoot(x), rim = southRim(x) - y, d = Math.min(wall * 1.5, rim * .9), lane = smooth(46, 20, Math.abs(y - 228)) * smooth(250, 300, x) * smooth(650, 600, x);
  return fbm(x * .017, y * .027, 31, 4) * 1.15 + .3 * smooth(60, 0, rim) + .16 * smooth(24, 0, wall) + .22 * smooth(300, 120, x) * smooth(230, 300, y) + .2 * smooth(600, 690, x) - .3 * lane - .12 * smooth(130, 40, Math.hypot(x - 400, (y - 275) * 1.4)) + d * 0 - .08;
}
/** Niveau de la vase, 0 = flaque .. 5 = bosse : bruit étiré à l'horizontale, coupé en marches. */
const silt = (x: number, y: number) => { const g = fbm(x * .021 + 3, y * .05, 77, 3); return g < .37 ? 0 : Math.min(5, 1 + Math.floor((g - .37) * 13)); };
function floor(p: Stage) {
  const ink = (x: number, y: number) => slabId(x, y);
  for (let y = G.wallY; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    if (y < wallFoot(x) - .5) continue;
    if (y > southRim(x)) { rimPixel(p, x, y); continue; }
    if (inPoly(HOLE, x + .5, y + .5)) { holePixel(p, x, y); continue; }
    const id = ink(x, y), joint = ink(x + 1, y) !== id || ink(x, y + 1) !== id, lit = !joint && ink(x, y - 1) !== id, left = !joint && ink(x - 1, y) !== id, low = !joint && ink(x, y + 2) !== id;
    const h1 = noise(id * .37, 4.2, 6), worn = patch(x, y * 1.4, .07, 50 + (id % 97)), mud = mudK(x, y), thin = mud > .5;
    let t = .47 + (h1 - .5) * .26 + worn * .055 + (lit ? .13 : 0) + (left ? .05 : 0) - (low ? .06 : 0), nx = left ? -.3 : 0, nz = lit ? .86 : 1; if (joint) t = .16;
    const wk = poolK(x + .5, y + .5);
    if (wk < 1.16 && !(wk < 1)) t -= .1 * smooth(1.16, 1, wk);
    let m = mat(C.dalle, { wet: wk < 1.3 ? .5 : .16 + (h1 > .7 ? .25 : 0) });
    if (thin && wk >= 1) { // vase : terrasses molles, comme des courbes de niveau, et flaques nettes
      const deep = mud - .5, up = mudK(x, y - 2) <= .5, down = mudK(x, y + 2) <= .5, lv = silt(x, y), hi = silt(x, y - 1) > lv, lo = silt(x, y + 1) < lv && silt(x, y + 1) !== 0, side = silt(x + 1, y) - silt(x - 1, y);
      t = [.33, .34, .37, .48, .5, .52][lv]! + (up ? .12 : hi ? .1 : 0) - (down ? .14 : lo ? .05 : 0); if (joint && deep < .04) t -= .1; nx = clamp(-side * .3, -.5, .5); nz = hi || up ? .8 : .97; m = mat(C.vase, { wet: .35, dither: .22 });
      if (lv === 0 && deep > .03) { const shore = silt(x, y - 1) > 0, near = silt(x, y + 1) > 0; m = mat(C.eau, { wet: .95, dither: .3 }); t = shore ? .16 : near ? .56 : .3 + (noise(x * .05, y * .7, 8) > .8 ? .14 : 0); nx = 0; nz = 1; }
    }
    if (wk < 1) { poolPixel(p, x, y, wk, t, joint); continue; }
    p.dot(x, y, 0, m, t, nx, nz);
    if (wk < 1.025) p.shade(x, y, .62);
  }
  // occlusion au pied des parois
  for (let x = 37; x < G.w - 37; x++) { const f = Math.ceil(wallFoot(x)); for (let d = 0; d < 11; d++) if (((d * 7 + x * 3 + ((x >> 1) & 1) * 5) % 11) >= d) p.shade(x, f + d, .5 + .045 * d); }
}
/** Eau rase : on devine le dallage noyé ; au centre, la bouche du puits, tout là-haut, avec sa poutre et sa poulie. */
function poolPixel(p: Stage, x: number, y: number, wk: number, under: number, joint: boolean) {
  const mx = G.mirror, Y = (y - mx.y) / mx.ry, rip = Math.round(Math.sin(y * 1.25 + 1.4 * Math.sin(y * .31)) * (.7 + 1.5 * smooth(.2, 1.5, Math.abs(Y)))), X = (x + rip - mx.x) / mx.rx, d = Math.hypot(X, Y), shore = smooth(.7, 1, wk);
  let m = mat(C.eau, { wet: 1, dither: .3 }), t = .25 + (under - .47) * .45 * (.3 + .7 * shore) + .12 * shore - (joint ? .05 : 0);
  if (d < 1) { // le ciel figé, vu du fond
    const wx = X - .14, wy = (Y - .2) * .92, wr = Math.hypot(wx, wy), wa = Math.atan2(wy, wx), beam = Math.abs(Y * .95 + X * .16 + .34) < .1, rope = Math.abs(X + .24) < .024 && Y > .2 && Y < .86, bite = d > .9 && noise(Math.atan2(Y, X) * 5, 1, 9) > .52;
    const wheel = Math.abs(wr - .38) < .05 || wr < .08 || (wr < .38 && Math.abs(Math.sin(wa * 3 + .5)) * wr < .045) || (Math.abs(X - .14) < .03 && Y > -.4 && Y < .2);
    if (beam || rope || wheel || bite) m = mat(C.soleil, { wet: 1, emit: .12, dither: 0 }), t = .02; else m = mat(C.soleil, { wet: 1, emit: .62, dither: .5 }), t = .84 - .4 * d * d;
  } else if (d < 2.6) { // les assises du conduit, avalées par le noir
    const q = Math.log2(d) * 3.4, r = Math.floor(q), n = 16 + r * 2, a = (Math.atan2(Y, X) / TAU + .5 + r * .031) * n, jr = (q - r) * (d * .3) * mx.ry < 1.1, ja = Math.abs(a - Math.round(a)) * TAU * d * mx.rx / n < .7, glow = (1 - (d - 1) / 1.6) * (1 + .16 * (noise(r * 3, Math.floor(a), 3) - .5) * 2);
    if (glow > .1) { m = mat(C.conduit, { wet: 1, emit: .14 * glow, dither: .2 }); t = jr || ja ? .1 : .08 + .92 * glow; }
  }
  if (d > 1.2 && noise(x * .06, y * .9, 15) > .87 && noise(x * .5, y, 16) > .35) t += .16; // risées
  if (wk > .96 && noise(x * .13, y * .13, 7) > .42) { m = mat(C.eau, { wet: 1, dither: 0 }); t = .66; }
  p.dot(x, y, 0, m, t, 0, 1);
}
/** Trou : tranche des dalles au nord, puis l'eau noire. */
function holePixel(p: Stage, x: number, y: number) {
  let d = 0; while (d < 12 && inPoly(HOLE, x + .5, y + .5 - d)) d++;
  if (d <= 7) { p.dot(x, y, 0, mat(d <= 5 ? C.dalle : C.vase, { wet: .5 }), d <= 1 ? .3 : d <= 5 ? .24 - d * .025 + (noise(x * .2, d, 3) > .6 ? .08 : 0) : .08, 0, 0); return; }
  const g = noise(x * .06, y * .8, 25) > .8 && noise(x * .4, y, 26) > .4; let e = 9; for (let k = 1; k < 5; k++) if (!inPoly(HOLE, x + .5, y + .5 + k) || !inPoly(HOLE, x + .5 + k * 1.5, y + .5) || !inPoly(HOLE, x + .5 - k * 1.5, y + .5)) { e = k; break; }
  p.dot(x, y, 0, mat(C.noir, { wet: 1, dither: .4 }), g ? .62 : e < 2 ? .55 : e < 4 ? .3 : .12 + .08 * noise(x * .1, y * .3, 2), 0, 1);
}
/** Paroi proche, coupée : maçonnerie presque noire qui referme le cercle. */
function rimPixel(p: Stage, x: number, y: number) {
  const s = southRim(x), d = Number.isFinite(s) ? Math.floor(y - s) : 60, m = mat(C.haut, { dither: 0 }), row = Math.floor((d - 3) / 11), u = x * .031 + row * .37 + noise(row * 5, Math.floor(x * .031), 4) * .1;
  const j = d >= 3 && ((d - 3) % 11 === 0 || u - Math.floor(u) < .032);
  if (d > 34) { p.dot(x, y, 0, mat(C.noir, { dither: 0 }), 0, 0, 1); return; }
  p.dot(x, y, 0, m, d < 1 ? .66 : d < 3 ? .4 : j ? 0 : .24 * smooth(40, 2, d) + (noise(Math.floor(u) * 3, row, 6) - .5) * .1, 0, d < 3 ? .5 : 1);
}

// ───────────────────────── meubles et épaves ─────────────────────────
/** Repère local : lacet (z), roulis (autour de x), tangage (autour de y). */
class Rig {
  constructor(readonly o: V, private yaw = 0, private roll = 0, private pitch = 0) {}
  dir(x: number, y: number, z: number): V { const cr = Math.cos(this.roll), sr = Math.sin(this.roll), y1 = y * cr - z * sr, z1 = y * sr + z * cr, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), x2 = x * cp - z1 * sp, z2 = x * sp + z1 * cp, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [x2 * c - y1 * s, x2 * s + y1 * c, z2]; }
  at(x: number, y: number, z: number): V { const d = this.dir(x, y, z); return [this.o[0] + d[0], this.o[1] + d[1], this.o[2] + d[2]]; }
}
type Tex = (tone: number, seed: number) => Shader;
const rbox = (p: Stage, r: Rig, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, t: Tex, base = .5) => p.box(r.at(x0, y0, z0), r.dir(x1 - x0, 0, 0), r.dir(0, y1 - y0, 0), r.dir(0, 0, z1 - z0), m, t, base);
/** Planche découpée : silhouette f(a, b) dans le plan (e1, e2), épaisse de `th` le long de n. */
function cutout(p: Stage, o: V, e1: V, e2: V, n: V, th: number, m: Mat, f: Shader) {
  const L = Math.hypot(...n); for (let k = 0; k <= th; k += .5) { const q = k / L, last = k + .5 > th; p.para([o[0] + n[0] * q, o[1] + n[1] * q, o[2] + n[2] * q], e1, e2, m, (a, b, la, lb) => { const i = f(a, b, la, lb); return i && (last ? i : { ...i, t: i.t - .2 }); }); }
}
const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const chalk = (a: number, b: number, w: number, seed: number) => (Math.abs(a - b) < w || Math.abs(a + b) < w) && noise(a * .7, b * .7, seed) > .2;

/** Berceau à capote, versé dans la vase, drap charbonneux. Vide. */
function cradle(p: Stage, x: number, y: number, yaw: number) {
  const r = new Rig([x, y, 3], yaw, .13, -.1), b = mat(C.bois), W = wood({ planks: 2, seed: 4, burn: .34 });
  p.begin(.55);
  for (const sx of [-15, 13]) { p.piece(); cutout(p, r.at(sx, -11, -3), r.dir(0, 22, 0), r.dir(0, 0, 9), r.dir(1, 0, 0), 2, b, (a, c) => { const d = Math.hypot(a - 11, c - 15); return d < 15 && d > 11.6 ? { t: .5 } : null; }); }
  const side = (sg: number) => { p.piece(); p.para(r.at(-17, 5.5 * sg, 3), r.dir(34, 0, 0), r.dir(0, 3.5 * sg, 13), b, W(sg > 0 ? .56 : .34, 2 + sg)); };
  side(-1); rbox(p, r, -16, 16, -6, 6, 3, 8, mat(C.brule), flat(.2, 3), .5);
  // literie : creux d'une tête sur l'oreiller, drap brûlé
  p.piece().mound(x - 18, x + 18, y - 12, y + 12, (X, Y) => { const [a, c] = rot(X - x, Y - y, -yaw); return Math.abs(a) < 15.5 && Math.abs(c) < 5.6 ? 11.5 + a * -.1 + 2.2 * fbm(X * .2, Y * .25, 6) - 2.4 * Math.exp(-((a - 8) ** 2 + c * c) / 9) : null; }, (X, Y) => { const [a, c] = rot(X - x, Y - y, -yaw), k = fbm(X * .15, Y * .15, 9), pil = a > 3.5; return { m: k > .56 && !pil ? mat(C.brule) : mat(C.drap), t: (pil ? .74 : .5) + (noise(a * .5, c * .9, 3) - .5) * .3 - (pil ? .3 * Math.exp(-((a - 8) ** 2 + c * c) / 7) : 0) }; }, mat(C.drap));
  side(1);
  for (const [sx, h, w] of [[-17, 15, 8.5], [16, 24, 9]] as const) { p.piece(); cutout(p, r.at(sx, -w, 2), r.dir(0, w * 2, 0), r.dir(0, 0, h), r.dir(1, 0, 0), 2, b, (a, c, la, lb) => { const e = Math.abs(a - la / 2); if (c > lb - 7 && Math.hypot(e, (c - (lb - 7)) * 1.25) > w) return null; return { t: .52 + (noise(a * .9, c * .1, 5) - .5) * .25 + (c > lb - 1.5 ? .15 : 0) }; }); }
  // capote en planches cintrées
  for (let k = 0; k < 5; k++) { const a0 = Math.PI * k / 5, a1 = Math.PI * (k + 1) / 5, y0 = -Math.cos(a0) * 9, z0 = 15 + Math.sin(a0) * 9, y1 = -Math.cos(a1) * 9, z1 = 15 + Math.sin(a1) * 9; p.piece().para(r.at(6, y0, z0), r.dir(11, 0, 0), r.dir(0, y1 - y0, z1 - z0), b, wood({ seed: k + 2, burn: .4 })(.42 + .06 * k, k)); }
  p.end();
}
/** Petit lit d'enfant : chevet à lune découpée, matelas éventré par le feu. */
function bed(p: Stage, x: number, y: number, yaw: number) {
  const r = new Rig([x, y, 0], yaw, -.05, .05), b = mat(C.boisPeint);
  p.begin(.55);
  rbox(p, r, -27, 27, -13, -11, 4, 11, b, wood({ seed: 2, burn: .3 }), .5);
  const board = (sx: number, h: number) => { p.piece(); cutout(p, r.at(sx, -14, 0), r.dir(0, 28, 0), r.dir(0, 0, h), r.dir(1, 0, 0), 2.5, b, (a, c, la, lb) => { const e = Math.abs(a - la / 2); if (c < 6 && e < 11) return null; if (h > 24 && Math.hypot(a - 14, c - 18) < 4 && Math.hypot(a - 16, c - 19.2) > 3.4) return { m: mat(C.brule), t: .02 }; const f = fbm(a * .12, c * .12, 7 + sx); return { m: f > .6 ? mat(C.brule) : b, t: (f > .6 ? .4 : .55) + (Math.floor(a / 5) % 2 ? .05 : 0) + (a % 5 < 1 ? -.16 : 0) + (c > lb - 1.6 ? .16 : 0) }; }); };
  board(-29, 28);
  p.piece().mound(x - 34, x + 34, y - 24, y + 24, (X, Y) => { const [a, c] = rot(X - x, Y - y, -yaw); if (Math.abs(a) > 26 || Math.abs(c) > 11) return null; const ed = Math.min(26 - Math.abs(a), 11 - Math.abs(c)); return 9 + 5 * Math.min(1, ed / 3) + 2.4 * (fbm(X * .12, Y * .12, 4) - .5) - 4 * smooth(.58, .72, fbm(a * .07 + 4, c * .09, 12)); },
    (X, Y) => { const [a, c] = rot(X - x, Y - y, -yaw), h = fbm(a * .07 + 4, c * .09, 12), st = ((a + 60) % 8) < 2; return h > .64 ? { m: mat(C.dalle), t: .5 + (noise(X, Y, 3) - .5) * .5 } : h > .55 ? { m: mat(C.brule), t: .15 + .3 * noise(X * .5, Y * .5, 2) } : { m: mat(C.drap), t: (st ? .42 : .62) - .3 * smooth(.45, .55, h) + (noise(a * .3, c * .3, 6) - .5) * .15 }; }, mat(C.drap));
  rbox(p, r, -27, 27, 11, 13, 4, 11, b, wood({ seed: 3, burn: .36 }), .52);
  board(26, 18); p.end();
}
/** Armoire couchée sur le dos, marquée à la craie comme les maisons malades. Une porte bée. */
function wardrobe(p: Stage, x: number, y: number, yaw: number) {
  const r = new Rig([x, y, -2], yaw, .04, .05), b = mat(C.epave), W = wood({ planks: 3, seed: 6, burn: .18, nails: true });
  p.begin(.6); rbox(p, r, -33, 33, -15, 15, 0, 15, b, W, .47);
  rbox(p, r, -35, -32, -17, 17, -1, 18, b, wood({ seed: 8 }), .55); rbox(p, r, 32, 35, -16, 16, -1, 17, b, wood({ seed: 9 }), .5);
  // porte gauche fermée : croix de craie
  p.piece().para(r.at(-31, -13, 15.6), r.dir(29, 0, 0), r.dir(0, 26, 0), b, (a, c, la, lb) => { const fr = Math.min(a, la - a, c, lb - c), k = chalk(a - 14.5, (c - 13) * 1.12, 1.35, 5) && Math.abs(a - 14.5) < 9; return k ? { m: mat(C.os, { dither: .2 }), t: .74 } : { t: (fr < 1 ? .3 : fr < 4 ? .62 : fr < 5 ? .36 : .5) + (noise(a * .08, c * .8, 4) - .5) * .22 }; });
  // baie ouverte : noir, et une robe d'enfant qui coule dehors
  p.piece().para(r.at(1, -12, 15.4), r.dir(29, 0, 0), r.dir(0, 24, 0), mat(C.brule, { dither: 0 }), (a, c, la, lb) => { const e = Math.min(a, la - a, c, lb - c); return { t: e < 1.5 ? .34 : c < 7 ? .16 : .02, nz: -.6 }; });
  p.piece().para(r.at(1, -13.5, 15), r.dir(29, 1, 1), r.dir(0, -9, 23), b, (a, c, la, lb) => { const fr = Math.min(a, la - a, c, lb - c); return { t: (fr < 1 ? .5 : fr < 4 ? .46 : fr < 5 ? .24 : .36) + (noise(a * .08, c * .8, 14) - .5) * .2 }; });
  const q = r.at(17, 9, 15); p.piece().mound(q[0] - 9, q[0] + 9, q[1] - 7, q[1] + 15, (X, Y) => { const u = (X - q[0]) / (4.5 + (Y - q[1] + 7) * .16), v = (Y - q[1]) / 12; if (Math.abs(u) > 1 || v < -.5 || v > 1) return null; return v < .55 ? 16.5 - Math.abs(u) * 1.5 + 1.2 * Math.sin(u * 5) : 16.5 - (v - .55) * 38; }, (X, Y, z, nx) => ({ t: .5 + .16 * Math.sin((X - q[0]) * 1.4) + (z < 4 ? -.15 : 0) - nx * .1 }), mat(C.laine));
  p.end();
}
/** Roue de la charrette qui versait tout ça, tombée avec son dernier chargement, moyeu brisé. */
function cartwheel(p: Stage, x: number, y: number) {
  const b = mat(C.epave, { wet: .2 }), T = .42, r = new Rig([x, y, 5], .2, -T, .1), Rr = 28;
  p.begin(.6);
  cutout(p, r.at(-Rr, -Rr, 0), r.dir(Rr * 2, 0, 0), r.dir(0, Rr * 2, 0), r.dir(0, 0, 1), 5, b, (a, c) => {
    const u = a - Rr, v = c - Rr, d = Math.hypot(u, v), an = Math.atan2(v, u); if (d > Rr || (an > 1.95 && an < 2.5 && d > 8)) return null;
    if (d > Rr - 6) { const sg = ((an / TAU + 1) * 8) % 1, e = Math.min(d - (Rr - 6), Rr - d); return { t: (e < 1 ? .3 : .56) + (sg < .035 ? -.3 : 0) + (noise(d * .9, an * 2.6, 3) - .5) * .26 + (e > 1 && Math.abs(sg - .5) < .02 ? -.22 : 0) }; }
    if (d < 6) return d < 2.4 ? { m: mat(C.fer), t: .12 } : { m: mat(C.fer), t: d > 5 ? .3 : .52 };
    for (let k = 0; k < 6; k++) { const g = k * TAU / 6 + .35, h = Math.abs(u * Math.sin(g) - v * Math.cos(g)), al = u * Math.cos(g) + v * Math.sin(g); if (al > 0 && h < 2.3) return k === 4 && d > 15 ? null : { t: (h > 1.5 ? .34 : .54) + (noise(al * .1, k, 5) - .5) * .2 }; }
    return null; });
  p.piece(); p.limb(r.at(0, 0, 4), r.at(3, -2, 25), 4, 3.4, b, .52); p.end();
}
/** Madrier équarri, bout éclaté. */
function beam(p: Stage, a: V, b: V, w: number, seed: number, burn = 0) {
  const yaw = Math.atan2(b[1] - a[1], b[0] - a[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r = new Rig(a, yaw, 0, Math.asin((b[2] - a[2]) / L));
  p.begin(.58); rbox(p, r, 0, L, -w / 2, w / 2, 0, w, mat(C.epave, { wet: .2 }), wood({ seed, burn, planks: 1 }), .5);
  for (let k = 0; k < 4; k++) { const j = (k - 1.5) * w * .24; rbox(p, r, L - .5, L + 2 + ((seed * (k + 3)) % 5), j - 1, j + 1, 1 + (k % 2) * 2, w - 1 - (k % 2), mat(C.epave), wood({ seed: seed + k }), .64); } p.end();
}
/** Cheval à bascule : peinture écaillée, encolure fendue. Il a été beaucoup aimé. */
function horse(p: Stage, x: number, y: number, dir: 1 | -1) {
  const w = mat(C.drap, { dither: .25 }), red = mat(C.rouge), P = (a: number, b: number, c: number): V => [x + a * dir, y + b, c], flake = (nx: number, ny: number, nz: number) => fbm(nx * 2.4 + 5, nz * 2.4 + ny, 8) > .6 ? -.42 : 0;
  p.begin(.6);
  for (const s of [-5, 5]) { p.piece(); for (let k = -17; k <= 17; k += .5) { const z = 1.5 + (k * k) / 60; p.ball(x + k * dir, y + s, z, 1.6, 1.4, 1.5, red, .5); } }
  for (const [a, b, c] of [[-9, -4, -13], [9, -4, 12], [-9, 4, -12], [9, 4, 13]] as const) { p.piece().limb(P(a, b, 15), P(c, b * 1.2, 5), 2.5, 1.6, w, b < 0 ? .42 : .6); }
  p.piece().ball(x, y, 17, 13, 6, 6.2, w, .6, flake);
  p.piece().limb(P(9, 0, 20), P(15, 0, 30), 4.4, 3.2, w, .6); p.piece().limb(P(14, 0, 31), P(21, .5, 27), 3.4, 2, w, .62);
  p.piece().limb(P(13, -1.5, 34), P(12.5, -2, 36.5), 1.2, .6, w, .6); p.piece().limb(P(13.5, 2, 34), P(13, 2.4, 36.5), 1.2, .6, w, .66);
  for (let k = 0; k < 6; k++) p.piece().ball(x + (12.5 - k * 1.3) * dir, y + .5, 33 - k * 2.4, 1.6, 2, 2, mat(C.brule), .5);          // crinière
  p.piece().limb(P(-12, 0, 20), P(-17, 1, 12), 1.6, .9, mat(C.brule), .5);
  p.piece().ball(x - dir, y, 20.5, 6, 6.6, 4.4, red, .5); p.piece().ball(x - 4.6 * dir, y, 24, 1.8, 5, 2.2, red, .6);          // selle
  const ex = Math.round(x + 16 * dir), es = Math.round(y - 30); for (const [i, j] of [[0, 0], [dir, 0], [0, 1]] as const) p.dot(ex + i, es + j, 40, mat(C.brule, { dither: 0 }), .02, 0, 0);
  for (let k = 0; k < 5; k++) p.dot(x + (17.5 - k * .1) * dir, y - 33 + k + 1, 40, red, .3, 0, 0);
  p.end();
}
/** Literie jetée en tas : matelas rayés, brûlés, paille qui sort. */
function bedding(p: Stage, x: number, y: number, seed: number) {
  p.begin(.55);
  const lay = (dx: number, dy: number, z: number, yaw: number, l: number, w: number, m: Mat, m2: Mat, s: number) => { p.piece().mound(x + dx - l, x + dx + l, y + dy - l, y + dy + l, (X, Y) => { const [a, c] = rot(X - x - dx, Y - y - dy, -yaw); if (Math.abs(a) > l / 2 || Math.abs(c) > w / 2) return null; const e = Math.min(l / 2 - Math.abs(a), w / 2 - Math.abs(c)); return z + 6.5 * Math.min(1, (e + .6) / 3) - 2.5 * Math.sin(a / l * 3 + s) + 2 * (fbm(X * .1, Y * .1, s) - .5); },
    (X, Y) => { const [a, c] = rot(X - x - dx, Y - y - dy, -yaw), f = fbm(a * .08 + s, c * .1, seed, 3), st = ((a + 90) % 7) < 2; return f > .66 ? { m: mat(C.dalle), t: .55 + (noise(X, Y * 1.3, 3) - .5) * .5 } : f > .55 ? { m: mat(C.brule), t: .12 + .35 * noise(X * .5, Y * .5, s) } : { m: st ? m2 : m, t: .56 + (noise(a * .25, c * .3, s) - .5) * .24 }; }, m); };
  lay(3, -4, 0, .2, 50, 25, mat(C.drap), mat(C.laine), 2); lay(-4, 1, 6, -.25, 44, 22, mat(C.laine), mat(C.drap), 5); lay(4, 0, 12.5, .5, 34, 19, mat(C.drap), mat(C.rouge), 8); p.end();
}
/** Vaisselle : piles, bols, cruche fendue, tessons. La pile est sale, donc sombre : blanche, elle brûle comme un globe dès qu'une lampe approche. */
function crockery(p: Stage, x: number, y: number, R: Rng) {
  const f = mat(C.faience), blue = (z: number, k: number) => Math.abs(z - k) < .6 ? -.34 : 0;
  p.begin(.5);
  for (let k = 0; k < 6; k++) p.piece().lathe(x + [0, 1, 0, -1, 1, 0][k]!, y, k * 2, [[0, 5], [1.9, 8.5]], f, .14, { ...(k === 5 ? { open: mat(C.brule) } : {}), tex: (_a, z) => z < 1 ? -.36 : 0 });
  p.piece().lathe(x + 15, y + 5, 0, [[0, 2.5], [2, 5], [5, 6]], f, .58, { open: mat(C.laine), tex: (_a, z) => blue(z, 3.5) });
  p.begin(.5).piece().lathe(x - 15, y + 2, 0, [[0, 4], [5, 7], [9, 6], [12, 3.4], [15, 4.2]], mat(C.rouille), .6, { open: mat(C.brule), tex: (_a, z) => z > 7.4 && z < 8.6 ? .16 : 0 });
  const S = [['ab', 'bbc'], ['.ab', 'abb', '.c'], ['abb', '.bc'], ['a', 'bb']], key: Record<string, [Mat, number]> = { a: [f, .9], b: [f, .7], c: [f, .4] };
  for (let k = 0; k < 11; k++) p.begin(.25).pix(R.pick(S), key, x + R.int(-30, 32), y + R.int(-6, 15), { flat: true, lift: .6, flip: R.chance(.5) });
  p.end();
}

/** Balluchons de linge noué : ce qu'on n'a pas osé brûler. */
function bundle(p: Stage, x: number, y: number, r: number, h: number, m: Mat, seed: number) {
  p.begin(.55).mound(x - r - 1, x + r + 1, y - r, y + r, (X, Y) => { const dx = (X - x) / r, dy = (Y - y) / (r * .72), d = Math.hypot(dx, dy); if (d > 1) return null; const a = Math.atan2(dy, dx); return h * Math.sqrt(1 - d * d) * (1 + .1 * Math.sin(a * 5 + seed) * d); }, (X, Y, z) => { const a = Math.atan2((Y - y) * 1.3, X - x), f = Math.sin(a * 7 + seed + noise(X * .2, Y * .2, seed) * 3), b = fbm(X * .08, Y * .08, seed + 3); return b > .62 ? { m: mat(C.brule), t: .3 + f * .1 } : { t: .42 + f * .1 + z / h * .16 }; }, m);
  p.piece().ball(x, y, h + .2, 3.4, 3, 1.4, mat(C.brule), .5); p.piece().ball(x + 1.4, y, h + 2.6, 4, 2.8, 2, m, .56, nx => Math.sin(nx * 6 + seed) * .12); p.piece().ball(x - 3.6, y + 1.4, h + 1, 2.4, 1.8, 1.3, m, .5); p.end();
}
/** Commode renversée, tiroirs vomis. */
function drawers(p: Stage, x: number, y: number, z: number, yaw: number, roll: number, pitch: number, b: Mat, pull: readonly [number, number, number]) {
  const r = new Rig([x, y, z], yaw, roll, pitch), W = wood({ seed: 21 + pull[0], planks: 2, burn: .3 });
  p.begin(.58); rbox(p, r, -13, 13, -8, 8, 0, 29, b, W, .44); rbox(p, r, -14.5, 14.5, -9, 9.5, 28, 31, b, wood({ seed: 22 }), .56);
  for (let k = 0; k < 3; k++) { const out = pull[k]!, z0 = 2 + k * 9; if (!out) { p.piece().para(r.at(-11, 8.2, z0), r.dir(22, 0, 0), r.dir(0, 0, 7.5), mat(C.brule, { dither: 0 }), () => ({ t: .03 })); continue; }
    rbox(p, r, -11, 11, 8, 8 + out, z0, z0 + 7.5, b, wood({ seed: 23 + k }), .54); p.piece(); for (const kx of [-5, 5]) p.ball(...r.at(kx, 8.6 + out, z0 + 4), 1.2, 1.2, 1.2, mat(C.bronze), .6); if (out > 4) p.piece().para(r.at(-10, 8.5, z0 + 7.4), r.dir(20, 0, 0), r.dir(0, out - 1.6, .4), mat(C.brule, { dither: 0 }), (a, c) => ({ t: noise(a * .5, c * .5, 4) > .6 ? .5 : .05 })); }
  p.end();
}
/** Table les pieds en l'air. */
function table(p: Stage, x: number, y: number, z: number, yaw: number, roll: number, pitch: number) {
  const r = new Rig([x, y, z], yaw, roll, pitch), b = mat(C.bois); p.begin(.58); rbox(p, r, -21, 21, -12, 12, 0, 3, b, wood({ seed: 31, planks: 4 }), .48); rbox(p, r, -18, 18, -9.5, 9.5, 3, 6, b, wood({ seed: 32 }), .4);
  for (const [a, c, h] of [[-18, -9, 19], [18, -9, 20], [-18, 9, 9], [18, 9, 20]] as const) rbox(p, r, a - 1.6, a + 1.6, c - 1.6, c + 1.6, 3, h, b, wood({ seed: 33 + a }), .54); p.end();
}
/** Horloge de parquet adossée à la paroi : un cadran sans aiguilles. */
function clock(p: Stage, x: number, y: number, yaw: number) {
  const r = new Rig([x, y, -3], yaw, -.12, -.1), b = mat(C.bois), W = (s: number) => wood({ seed: s, burn: .22 });
  p.begin(.6); rbox(p, r, -9, 9, -5, 5, 0, 16, b, W(41), .4); rbox(p, r, -6.5, 6.5, -4, 4, 16, 46, b, W(42), .44); rbox(p, r, -9.5, 9.5, -5.5, 5.5, 46, 64, b, W(43), .5); rbox(p, r, -11, 11, -6.5, 6.5, 63, 66, b, W(44), .6); rbox(p, r, -10, 10, -6, 6, 14.5, 17, b, W(45), .56);
  p.piece().para(r.at(-3.5, 4.3, 20), r.dir(7, 0, 0), r.dir(0, 0, 23), mat(C.brule, { dither: 0 }), (a, c) => Math.hypot(a - 3.5, c - 7) < 2.6 ? { m: mat(C.bronze), t: .6 } : Math.abs(a - 3.5) < .6 && c > 7 ? { m: mat(C.bronze), t: .35 } : { t: a > 5 && c > 12 ? .3 : .04 });
  p.piece().para(r.at(-7.5, 5.8, 47.5), r.dir(15, 0, 0), r.dir(0, 0, 15), mat(C.faience), (a, c) => { const d = Math.hypot(a - 7.5, c - 7.5), an = (Math.atan2(c - 7.5, a - 7.5) / TAU + 1) * 12; return d > 7.4 ? null : { m: d > 6.4 ? mat(C.bronze) : mat(C.os), t: d > 6.4 ? .5 : d > 4.4 && Math.abs(an - Math.round(an)) < .16 ? .1 : d < .9 ? .1 : .66 - (fbm(a * .3, c * .3, 9) > .56 ? .16 : 0) }; });
  p.end();
}
/** Cuve de fer-blanc cabossée où l'on baignait un petit. */
function tub(p: Stage, x: number, y: number) { p.begin(.55).lathe(x, y, 0, [[0, 9], [10, 11.6], [12, 12.4]], mat(C.fer, { wet: .4 }), .56, { open: mat(C.fer), tex: (a, z) => (Math.abs(z - 8.4) < .5 ? -.2 : 0) + (noise(a * 3 + 4, z * .16, 4) > .6 ? -.16 : 0) });
  p.piece(); for (let j = -9; j <= 9; j++) for (let i = -10; i < 10; i++) if (Math.hypot(i + .5, j * 1.05) < 9.6) p.dot(x + i, y + j - 12, 12.1, mat(C.eau, { wet: 1, dither: .2 }), j < -5 ? .3 : (j % 4 === 0 && noise(i * .2, j, 3) > .45) ? .78 : .52, 0, 1); p.end(); }
/** Panier d'osier crevé. */
function basket(p: Stage, x: number, y: number, z: number, seed: number) { p.begin(.5).lathe(x, y, z, [[0, 6], [6, 8.5], [10, 8]], mat(C.bois), .5, { open: mat(C.brule), tex: (a, h) => ((Math.floor(a * 6) + Math.floor(h / 2)) % 2 ? .1 : -.08) + (h > 9 ? .1 : 0) + (noise(a * 3, h * .4, seed) > .8 ? -.25 : 0) }); p.end(); }
/** Traversin ou tapis roulé. */
function roll(p: Stage, a: V, b: V, r: number, m: Mat, m2: Mat) { p.begin(.55); const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.ceil(L); for (let i = 0; i <= n; i++) { const k = i / n; p.ball(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, i === 0 || i === n ? r * .8 : r, r, r, i % 9 < 2 ? m2 : m, .5 + (i === n ? .1 : 0)); } p.end(); }
/** Cube peint, jouet. */
function block(p: Stage, x: number, y: number, z: number, s: number, yaw: number, m: Mat) { p.begin(.5); rbox(p, new Rig([x, y, z], yaw), -s / 2, s / 2, -s / 2, s / 2, 0, s, m, (t, face) => (a, b, la, lb) => ({ t: t + (face === 1 ? .16 : Math.min(a, b, la - a, lb - b) < 1 ? -.1 : Math.abs(a - la / 2) < 1 && Math.abs(b - lb / 2) < 1 ? .3 : -.02) }), .5); p.end(); }
/** Cerceau appuyé. */
function hoop(p: Stage, x: number, y: number, r: number, lean: number) { const R0 = new Rig([x, y, 0], .1, lean); p.begin(.4); cutout(p, R0.at(-r, 0, 0), R0.dir(r * 2, 0, 0), R0.dir(0, 0, r * 2), R0.dir(0, 1, 0), 1, mat(C.bois), (a, c) => { const d = Math.hypot(a - r, c - r); return d < r && d > r - 2 ? { t: .6 + (Math.floor(Math.atan2(c - r, a - r) * 3) % 2 ? .1 : 0) } : null; }); p.end(); }

// ───────────────────────── ce qui tient au mur ─────────────────────────
const insetAt = (z: number) => z >= 184 ? 14 : z >= 158 ? 6 : 0;
const wallAt = (x: number, z: number) => { const y = wallFoot(clamp(x, G.rim.x0 + 22, G.rim.x1 - 22), insetAt(z)); return Number.isFinite(y) ? y : 300; };
/** Racine : descend en cherchant l'eau, s'amincit, se divise. */
function root(p: Stage, R: Rng, x: number, z: number, len: number, r: number, drift: number) {
  const m = mat(C.racine); let a: V = [x, wallAt(x, z) + r * .6, z], v = drift, left = len; p.piece();
  while (left > 0 && r > .45) { const st = R.range(5, 8), nx = clamp(a[0] + v * st * .5, 60, 700), nz = a[2] - st, rr = r * (1 - st / (len * 1.15)), b: V = [nx, wallAt(nx, nz) + rr * .6, nz]; p.limb(a, b, r, rr, m, .46 + R.range(-.05, .05)); v = clamp(v + R.range(-.55, .55), -1.2, 1.2); if (r > 1 && R.chance(.34)) { root(p, R, b[0], b[2], left * R.range(.3, .55), r * .55, v + R.pick([-1.2, 1.2])); p.piece(); } a = b; r = rr; left -= st; }
}
/** Chaîne : maillons de face et de profil alternés. */
function chain(p: Stage, x: number, y: number, z0: number, z1: number, rust = .5) {
  const f = mat(C.fer), o = mat(C.rouille); p.begin(.3); for (let z = z1, k = 0; z > z0; z--, k++) { const c = k % 7, m = noise(k * .13, x, 4) > rust ? f : o, d = (i: number, t: number) => p.dot(x + i, y - z, z, m, t, i * .5, .1); if (c === 0 || c === 4) d(0, c ? .4 : .66); else if (c < 4) { d(-1, .56); d(1, .4); } else d(0, .5); } p.end();
}
const RING = ['.ppp.', '.pHp.', '.aaa.', 'a...b', 'a...b', 'a...b', '.abb.'];
function ring(p: Stage, x: number, z: number, y = G.wallY + 1) { const f = mat(C.fer), o = mat(C.rouille); p.begin(.35).pix(RING, { p: [o, .35], H: [f, .8], a: [f, .62], b: [f, .4] }, x - 2, y, { lift: z - 6 }); p.end(); for (let k = 0; k < 13; k++) if (noise(x, k * .4, 7) > .25) p.tint(x + (k > 6 ? 1 : 0), y - z + 6 + k, C.rouille[2]!, .4 - k * .025); }
/** Trait gravé, main d'enfant : polylignes en (x, z) sur le mur. */
function scratch(p: Stage, lines: [number, number][][], x0: number, z0: number, c: Col, k: number, seed: number) {
  for (const l of lines) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1]!, [bx, bz] = l[i]!, n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)))); for (let j = 0; j <= n; j++) { const t = j / n, x = x0 + ax + (bx - ax) * t, z = z0 + az + (bz - az) * t, g = noise(x * .6, z * .6, seed); if (g < .16) continue; p.tint(x, G.wallY - z, c, k * (.6 + .5 * g)); p.shade(x, G.wallY - z + 1, .9); } }
}
const circle = (cx: number, cz: number, r: number): [number, number][] => Array.from({ length: 9 }, (_, i) => [cx + Math.cos(i * TAU / 8) * r, cz + Math.sin(i * TAU / 8) * r]);
const HAND = ['.x.x..', 'xx.x.x', '.xxx.x', '.xxxx.', '..xxx.', '..xx..'];

/** Galerie de sortie, échelle rompue, et la trace pâle de ce qui manque. */
function exit(p: Stage, R: Rng) {
  const { x: cx, half: hw, z: zf, top } = G.gallery, r = 25, spring = top - r, inside = (x: number, z: number, g = 0) => Math.abs(x - cx) < hw + g && z >= zf && (z < spring || Math.hypot(x - cx, z - spring) < r + g);
  p.begin(0);
  for (let x = cx - hw - 9; x < cx + hw + 9; x++) for (let z = zf - 1; z < top + 9; z++) { const X = x + .5, Z = z + .5, S = G.wallY - 1 - z, i = S * p.w + x;
    if (inside(X, Z)) { p.depth[i] = -9; const y = S + zf; // le sol de la galerie fuit vers le nord
      if (y >= 180) p.dot(x, S, zf, mat(C.mur, { wet: .2, screen: 0 }), .5 - (196 - y) * .024 + ((x * 3 + (y > 188 ? 11 : 0)) % 41 < 3 || y === 188 ? -.16 : 0), 0, 1);
      else p.dot(x, S, zf + 4, mat(C.noir, { dither: .3 }), clamp((y - 150) / 90, 0, .34) + (inside(X, Z, -5) ? -.12 : .06), 0, 0); }
    else if (inside(X, Z, 8)) { const a = z < spring ? Math.floor((z - zf) / 9) + (x < cx ? 20 : 40) : Math.floor(Math.atan2(Z - spring, X - cx) / Math.PI * 9), b = z < spring ? (z - zf) % 9 : 1, key = z >= spring && a === 4, edge = !inside(X, Z, 7) || b === 0 || (z >= spring && Math.floor(Math.atan2(Z + .8 - spring, X + .8 - cx) / Math.PI * 9) !== a), inn = inside(X, Z, 1.2); p.dot(x, S, z + 1.4, mat(C.mur, { screen: 0 }), edge ? .28 : (key ? .68 : .56 + (noise(a * 3.3, 2, 6) - .5) * .2) + (inn ? .14 : 0), 0, inn ? -.3 : .1); }
  }
  p.begin(.45).crate(cx - hw - 7, cx + hw + 7, G.wallY, G.wallY + 6, zf - 6, zf, mat(C.mur), flat(.1, 5), .56);
  for (const g of [-9, -2, 8]) for (let k = 0; k < 6; k++) p.shade(cx + g, G.wallY + k - zf, .6);
  // fantôme de l'échelle arrachée : pierre restée claire, scellements et coulures de rouille
  const L = G.ladder, w = L.half;
  for (const s of [-1, 1]) for (let z = 1; z < L.z0 + 2; z++) for (let i = 0; i < 3; i++) if (noise(z * .24, i + s * 3, 6) > .2) p.tint(L.x + s * (w - 2) - 1 + i, G.wallY - z, C.mur[6]!, .3);
  for (let z = 3; z < L.z0 - 2; z += 13) for (let i = -w + 3; i < w - 2; i++) if (noise(i * .3, z, 8) > .42) p.tint(L.x + i, G.wallY - z, C.mur[6]!, .17);
  p.begin(0); for (const z of [17, 39, 57]) for (const s of [-1, 1]) { const hx = L.x + s * (w - 2) - 1; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.dot(hx + i, G.wallY - z + j, z + 2 - j, mat(C.brule, { dither: 0 }), i === 1 && j === 1 ? 0 : .2, 0, -.4); const n = R.int(7, 15); for (let k = 0; k < n; k++) { p.tint(hx + 1, G.wallY - z + 3 + k, C.rouille[2]!, .55 * (1 - k / n)); if (k < n * .6) p.tint(hx + 2, G.wallY - z + 3 + k, C.rouille[1]!, .35); } }
  // ce qu'il reste d'elle
  const b = mat(C.bois), y = G.wallY + 3; p.begin(.62);
  for (let z = L.z0 + 5; z < L.z1 + 2; z += 13) { const half = z < L.z0 + 6; p.piece(); for (let x = L.x - w + 2; x < L.x + (half ? 2 : w - 2); x++) for (let k = 0; k < 3; k++) p.dot(x, y - z - k - (half ? Math.round((x - L.x + w) * -.22) : 0), z + k, b, [.34, .52, .74][k]! + (noise(x * .3, z, 3) - .5) * .16, 0, k === 2 ? .7 : 0); }
  for (const s of [-1, 1]) { p.piece(); for (let i = 0; i < 5; i++) { const cut = L.z0 + [2, 0, 1, 3, 6][s < 0 ? i : 4 - i]! + (s > 0 ? 2 : 0); for (let z = cut; z < L.z1 + 5; z++) p.dot(L.x + (s < 0 ? -w + i : w - 5 + i), y + 2 - z, z + 1, b, [.64, .58, .52, .44, .32][i]! + (noise(i * 2, z * .12, 5 + s) - .5) * .2 + (z > L.z1 + 3 ? .2 : 0) + (z < cut + 2 ? .24 : 0), [-.6, -.2, 0, .2, .6][i]!, z > L.z1 + 3 ? .7 : 0); }
    for (let i = -1; i < 6; i++) for (const z of [L.z1 - 3, L.z1 - 4]) p.dot(L.x + (s < 0 ? -w + i : w - 5 + i), y + 3 - z, z + 2, mat(C.rouille), z === L.z1 - 3 ? .6 : .36, 0, .2); }
  p.begin(.4).pix(['.pp..', '.pH..', '.aa..', '..a..', '..a.a', '..a.b', '..abb', '...b.'], { p: [mat(C.rouille), .4], H: [mat(C.fer), .8], a: [mat(C.fer), .7], b: [mat(C.fer), .45] }, cx + hw + 10, G.wallY + 2, { lift: 112 });
  // il a dessiné les barreaux qui manquaient, à la pierre blanche, au pas des vrais, jusqu'où montait son bras ; repassés souvent
  for (const [n, z, a, b, d] of [[0, 4, -10, 10, 1], [1, 16, -11, 10, -1], [2, 29, -10, 11, 1], [3, 41, -9, 8, 2]] as const) { scratch(p, [[[a, z], [-1, z + d], [b, z - d * .5]]], L.x, 0, C.os[5]!, .92, n * 7 + 3); scratch(p, [[[a + 2, z + 1], [2, z + d + .6], [b - 1, z + 1]]], L.x, 0, C.os[5]!, .6, n * 7 + 5); if (n < 2) scratch(p, [[[a - 1, z - 1], [3, z - 1]]], L.x, 0, C.os[4]!, .4, n + 40); }
  // au-dessus du dernier, il n'y a plus que des ongles
  for (const [gx, gz, n, k] of [[-7, 57, 10, .62], [3, 54, 8, .5]] as const) for (let f = 0; f < 4; f++) scratch(p, [[[gx + f * 3, gz - [2, 0, 1, 4][f]!], [gx + f * 3 + 1, gz - n + [1, -2, 0, 3][f]!]]], L.x, 0, C.os[4]!, k, f + gx + 30);
  p.end();
}
/** Le mur ouest : ce qu'un enfant y a laissé. */
function childWall(p: Stage) {
  const o = C.os[5]!;
  scratch(p, [ // la maison, porte close ; elle, lui, le chien ; le cerf-volant
    [[0, 0], [0, 11], [13, 12], [13, 0], [0, 0]], [[-2, 11], [6, 19], [15, 11]], [[5, 0], [5, 6], [8, 6], [8, 0]], [[6, 0], [6, 5]], [[7, 0], [7, 5]],
    circle(22, 15, 2), [[22, 13], [18, 1], [26, 1], [22, 13]], [[21, 10], [17, 7]], [[23, 10], [28, 7]],
    circle(31, 9, 1.6), [[31, 7], [31, 3]], [[31, 3], [29, 0]], [[31, 3], [33, 0]], [[28, 7], [31, 6], [35, 9]],
    [[37, 3], [43, 3], [45, 6], [47, 5]], [[38, 3], [38, 0]], [[42, 3], [42, 0]], [[37, 3], [35, 6]],
    [[35, 9], [38, 16], [36, 21], [40, 25]], [[40, 25], [44, 29], [41, 34], [37, 30], [40, 25]], [[40, 25], [41, 34]], [[37, 30], [44, 29]]], 228, 7, o, .54, 5);
  for (let k = 0; k < 11; k++) { const g = Math.floor(k / 5), i = k % 5, x = g * 13 + i * 2; if (i === 4) scratch(p, [[[g * 13 - 1, 3], [g * 13 + 7, 7]]], 164, 33, o, .7, k); else scratch(p, [[[x, 0], [x + (k % 2) * .6, 9 - (k % 3)]]], 164, 33, o, .7, k); }
  // petites mains noires, de l'échelle jusqu'ici, de plus en plus bas
  [[538, 25], [507, 24], [463, 22], [421, 20], [366, 16], [318, 14], [286, 9]].forEach(([x, z], n) => { const f = n % 2; HAND.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'x' && noise(i, j + n * 9, 3) > .12) p.tint(x! + (f ? 5 - i : i), G.wallY - z! + j, C.brule[0]!, .62 - n * .035); })); if (n > 3) for (let k = 0; k < 6; k++) p.tint(x! + 3 - k * (n > 5 ? 1 : .4), G.wallY - z! + 6 + k, C.brule[1]!, .34); });
}
/** Lignes de graduation d'un vieux limnimètre, sur le contrefort est, et comptes de puisatiers sur l'autre. */
function carvings(p: Stage) {
  const y = G.butR.y1, d = (x: number, z: number, k: number) => { p.shade(x, y - z, k); p.shade(x, y - z + 1, 1.16); };
  for (let z = 20; z < 118; z += 4) { const n = z % 20 === 0 ? 11 : z % 8 === 0 ? 7 : 4; for (let i = 0; i < n; i++) d(G.butR.x0 + 8 + i, z, .5); } for (let z = 20; z < 118; z++) p.shade(G.butR.x0 + 7, y - z, .55);
  for (let r = 0; r < 6; r++) for (let k = 0; k < 9 - (r === 5 ? 5 : 0); k++) { if (k % 5 === 4) for (let i = 0; i < 8; i++) d(G.butL.x0 + 4 + (k - 4) * 2 + i, 99 - r * 10 + Math.round(i * .5), .6); else for (let z = 0; z < 6; z++) p.shade(G.butL.x0 + 4 + k * 2.4, y - 99 + r * 10 - z, .5); }
}

// ───────────────────────── petites choses ─────────────────────────
const M = { os: mat(C.os, { dither: 0 }), br: mat(C.brule, { dither: 0 }), bo: mat(C.bois, { dither: 0 }), ro: mat(C.rouge, { dither: 0 }), la: mat(C.laine, { dither: 0 }), dr: mat(C.drap, { dither: 0 }), bz: mat(C.bronze, { dither: 0 }), li: mat(C.lichen, { dither: 0 }), fe: mat(C.fer, { dither: 0 }), so: mat(C.soleil, { dither: 0 }), pe: mat(C.boisPeint, { dither: 0 }), no: mat(C.noir, { dither: 0 }), cu: mat(C.cuir, { dither: 0 }) };
const K: Record<string, [Mat, number]> = { O: [M.os, 1], o: [M.os, .78], d: [M.os, .56], m: [M.os, .36], e: [M.os, .16], k: [M.br, 0], h: [M.br, .3], H: [M.br, .5], b: [M.bo, .5], B: [M.bo, .72], n: [M.bo, .22], r: [M.ro, .5], R: [M.ro, .72], q: [M.ro, .28], l: [M.la, .46], L: [M.la, .7], u: [M.la, .24], w: [M.dr, .85], W: [M.dr, 1], v: [M.dr, .5], y: [M.bz, .8], Y: [M.bz, 1], z: [M.bz, .45], g: [M.li, .5], G: [M.li, .72], x: [M.li, .3], f: [M.fe, .6], F: [M.fe, .85], p: [M.pe, .55], t: [M.no, .5], T: [M.no, .8], c: [M.cu, .5], C: [M.cu, .66], a: [M.cu, .1] };
/** L'enfant. Couché en chien de fusil, comme on dort. Le manteau du jeu se pose dessus. */
const CHILD = [
  '....mdddm........................',
  '..mdoOOOodm.......................',
  '.mdoOOOOOodm.mdm.................',
  '.doOOOOOOOod.dOodmdm.............',
  '.doOOOOOkkod.eoeoodOodm..........',
  '.mdoOOOOkkkd..o.oeoeoOodm........',
  '..doOOOOokod..o.o.o.eoeOod.......',
  '...ddoOdooOd..o.o.o.o.o.dOod.....',
  '.....mdOodkm...d.d.d.o.o..dOOd...',
  '......mdodod.......d.d..mdOOod...',
  '.......dkdkm............mdoOod...',
  '........mdm.......mdoodddooodm...',
  '...............mdoooOOOOoodm.....',
  '..............dooOOoodddmm.......',
  '.............mdOodm..............',
  '..............mdoooooodm.........',
  '................mmddooooob.......',
  '.....................mnbbBb......',
  '......................nbbbbn.....',
];
function smallThings(p: Stage, R: Rng) {
  const A = (rows: string[], x: number, y: number, o: { flat?: boolean; lift?: number; flip?: boolean } = {}, line = .35) => { p.begin(line).pix(rows, K, x, y, o); p.end(); };
  A(CHILD, 174, 203, { flat: true, lift: 2 }, .5);
  p.begin(.3).limb([187, 213, 1.4], [182, 220, 1], .8, .7, M.os, .66); p.piece().limb([182, 220, 1], [175, 224, 1], .7, .6, M.os, .62); p.end();
  A(['...t.', '.ttT.', 'tT.TT', '..tt.', '.t..t'], 170, 224, { flat: true, lift: 1 }, 0);
  A(['.nbb.', 'nbBBb', 'nbbbb', '.nnn.'], 556, 214, { flat: true, lift: 1 });                          // l'autre soulier, sous l'échelle
  // le chien : couverture tassée en rond, collier, os
  const N = G.nest, ring = (X: number, Y: number) => Math.hypot((X - N.x) / 17, (Y - N.y) / 10) * (1 + .05 * Math.sin(Math.atan2(Y - N.y, X - N.x) * 4 + 1));
  p.begin(.5).mound(N.x - 20, N.x + 20, N.y - 12, N.y + 12, (X, Y) => { const d = ring(X, Y); return d > 1 ? null : d > .66 ? 5.4 * Math.sqrt(Math.max(0, 1 - ((d - .8) / .21) ** 2)) + .4 : 1.2 + 3 * smooth(.35, .66, d); }, (X, Y) => { const a = Math.atan2(Y - N.y, X - N.x), d = ring(X, Y), st = Math.abs(((d * 7 + .15 * Math.sin(a * 6)) % 2) - 1) < .3, f = Math.sin(a * 11 + noise(X * .2, Y * .2, 5) * 4); return { m: mat(st ? C.drap : RAMPS.terre), t: (st ? .3 : .42) + f * .09 - (d < .5 ? .14 : 0) }; }, mat(RAMPS.terre)); p.end();
  A(['.qrrq..', 'rq...r.', 'r....qR', 'qR...Rq', '.qRYRq.', '...Yy..', '...z...'], N.x - 4, N.y - 1, { flat: true, lift: 3 }, .3);
  A(['oO.......', 'OOodd..oo', '.dooooooO', '......dod'], N.x + 14, N.y + 5, { flat: true, lift: 1.2 }, .4);
  // cercle de jouets tournés vers la bougie
  A(['.r.', 'rRr', '.o.', 'kok', 'rRr', 'rRr', 'qrq', 'l.l', 'u.u'], 222, 254, {}, .3);
  A(['..ll..', '.loOl.', '.lOol.', '..ww..', '.wWWw.', 'w.vv.w', '.wWWw.', '.vwwv.', '.o..o.'], 247, 258, {}, .3);
  block(p, 256, 268, 0, 6, .3, mat(C.rouge)); block(p, 249, 274, 0, 5, -.2, mat(C.boisPeint)); block(p, 219, 273, 0, 6, .1, mat(C.bois));
  A(['...vvv...', '.vwWwwwv.', 'vwwWWWwwv', '.vvwwwvv.'], 232, 261, { flat: true, lift: .6 }, .2);
  A(['.w.', 'www', 'vwv'], 229, 263, {}, .2); A(['w.', 'ww'], 241, 265, {}, .2);
  // sur l'eau : bateau ; au fond : les voeux de ceux qui y croyaient
  A(['.....b.....', '....wb.....', '...wwb.....', '..wwWb.....', '.wwwWb.....', '.....b..n..', 'nBBBBBBBBBn', '.nbbbbbbbn.', '..nnnnnnn..'], 226, 297, {}, .4);
  for (let k = 0; k < 26; k++) { const a = R() * TAU, r = R.range(.35, .93), x = G.pool.x + Math.cos(a) * G.pool.rx * r, y = G.pool.y + Math.sin(a) * G.pool.ry * r; if (poolK(x, y) > .92 || Math.hypot((x - G.mirror.x) / G.mirror.rx, (y - G.mirror.y) / G.mirror.ry) < 1.15) continue; p.put(x, y, mat(C.bronze, { wet: 1 }), R.chance(.4) ? .95 : .7, 0, 1, 0); if (R.chance(.6)) p.put(x + 1, y, mat(C.bronze, { wet: 1 }), .5, 0, 1, 0); }
  // moulin de papier, tambour, toupie, billes, cuillère
  p.begin(.35).limb([204, 330, 0], [207, 330, 21], .8, .7, mat(C.bois), .6); p.end(); A(['..R...', '.RRw..', '..RwwW', 'WwwR..', '..wRR.', '...R..'], 204, 331, { lift: 18 }, .35);
  p.begin(.5).lathe(G.drum.x, G.drum.y, 0, [[0, 7.5], [10, 7.5]], mat(C.rouge), .48, { tex: (a, z) => (z < 1.6 || z > 8.4) ? .22 : Math.abs(((a * 3 + 9) % 2) - 1 - (z - 5) * .18) < .2 ? .4 : 0 }); p.piece(); for (let j = -6; j <= 6; j++) for (let i = -6; i < 6; i++) if (Math.hypot(i + .5, j) < 6.3) p.dot(G.drum.x + i, G.drum.y + j - 10, 10.1, mat(C.drap), .62 + (i > 0 && Math.abs(j - i * .6) < .8 ? -.5 : 0) - (j < -3 ? .1 : 0), 0, .95); p.end();
  A(['..b..', 'RRRRR', 'wRRRw', '.www.', '..b..'], 482, 372, {}, .35); for (const [x, y] of [[494, 379], [500, 376], [489, 383]] as const) A(['L'], x, y, {}, .3);
  A(['oo....', 'oofff.', '....ff'], 532, 404, { flat: true, lift: .6 }, .3); A(['..ff.', 'ffff.', '...zz'], 344, 408, { flat: true, lift: .6 }, .3);
  // poupées perdues dans la vase
  A(['.nnn...', 'nooon..', 'nkokn..', '.ooo...', 'ollll..', 'ullllo.', '.uuul..', '..o.o..'], 620, 291, { flat: true, lift: 1.5 }, .45); A(['oo', '.o', '.oo', '..k'], 470, 398, { flat: true, lift: 1 }, .3); A(['.oo.', 'ooOo', 'okok', '.oo.'], 238, 372, { flat: true, lift: 1.5 }, .4);
  // l'herbe ne pousse que là où tombe la lumière
  const FERN = [['...G...', 'G..G.G.', '.G.gG..', '..ggG.G', 'G.gg.G.', '.Gxgx..', '..xxx..'], ['..G..', 'G.g.G', '.ggG.', '..xg.', '.xx..'], ['G...G', '.g.G.', '.xgx.']];
  for (let k = 0; k < 40; k++) { const a = R() * TAU, r = Math.sqrt(R()) * 1.12, x = G.sun.x + Math.cos(a) * G.sun.rx * r, y = G.sun.y + Math.sin(a) * G.sun.ry * r; if (poolK(x, y) < 1.12 || y < G.wallY + 6 || Math.hypot(x - 384, (y - 216) * 1.4) < 24 || Math.hypot(x - 352, (y - 238) * 1.6) < 18) continue; A(R.pick(FERN), x - 3, y, { flip: R.chance(.5) }, .15); }
  for (let k = 0; k < 60; k++) { const x = R.int(60, 700), y = wallFoot(x) + R.range(1, 5); if (!Number.isFinite(y) || (x > 540 && x < 612) || (x > 150 && x < 280)) continue; A(R.pick([FERN[2]!, ['g.G', 'xg.'], ['G.', 'gx']]), x, y, {}, .1); }
}
/** Ce que la vase a gardé d'un seul soir. Rien ne le désigne : à peine plus sombre que le sol, ou plus petit que la main. */
function restes(p: Stage) {
  // quelqu'un s'est traîné de l'échelle jusqu'ici
  const T = [[566, 211], [538, 231], [502, 240], [462, 234], [428, 227], [402, 223]] as const;
  for (let i = 1; i < T.length; i++) { const [ax, ay] = T[i - 1]!, [bx, by] = T[i]!, n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let k = 0; k < n; k++) { const u = k / n, x = Math.round(ax + (bx - ax) * u), y0 = ay + (by - ay) * u + Math.sin(x * .09) * 1.6, use = .3 + .7 * noise(x * .05, i, 19);
      // deux sillons, un bourrelet de chaque côté
      for (let d = -4; d <= 4; d++) { const y = Math.round(y0 + d), a = Math.abs(d); if (p.depth[y * G.w + x]! > .6 || noise(x * .7, y * .7, 29) > .5 + use) continue; p.shade(x, y, a === 4 ? 1 + .12 * use : a === 0 ? .96 : a === 2 ? 1 - .32 * use : 1 - .17 * use); } } }
  // sa botte, et ce qui manque à son talon
  p.begin(.45).pix(['..hBBn..', '.nBbbbbn', 'hbbbbnnn', '.nhh.n..'], K, 399, 215, { flat: true, lift: 1.4 }); p.end();
  // un éclat de miroir, planté là où il fallait
  const M = mat(C.eclat, { wet: 1, dither: 0 }); p.begin(.2).pix(['..W', '.WW', '.Ww', 'Ww.', 'wn.'], { W: [M, .95], w: [M, .5], n: [M, .1] }, 407, 248, { flat: true, lift: .8 }); p.end();
}
/** Bourrelet de vase : ce qui tombe ici s'enfonce. */
function silted(p: Stage, x: number, y: number, rx: number, ry: number, h: number, seed: number) {
  p.begin(.12).mound(x - rx - 2, x + rx + 2, y - ry, y + ry, (X, Y) => { const d = Math.hypot((X - x) / rx, (Y - y) / ry) + (fbm(X * .07, Y * .1, seed) - .5) * .5; return d >= 1 ? null : h * (1 - d * d); }, (X, Y, z, nx) => { const q = z * .75 + 3 * fbm(X * .03, Y * .08, seed), lv = Math.floor(q); return { t: .33 + (lv % 2) * .055 + (q - lv > .72 ? .1 : 0) - nx * .12 - (z < .8 ? .06 : 0) }; }, mat(C.vase, { wet: .3, dither: .15 })); p.end();
}
/** Souliers d'enfants, dépareillés. */
function shoes(p: Stage, R: Rng, at: readonly (readonly [number, number])[]) {
  const S = [['.aB...', 'aBBb..', 'aBbbbB', 'nbbbbb', '.nnnn.'], ['.aBa', 'nBn.', 'aBbb', 'abbB', 'nnnn'], ['aBb..B', 'aBbbbb', 'nbnnnn']], T = [C.bois, C.rouge, C.laine, C.brule, C.boisPeint, C.drap];
  at.forEach(([x, y], i) => { const m = mat(T[i % T.length]!, { dither: 0 }); p.begin(.4).pix(S[i % 3]!, { a: [m, .56], b: [m, .46], B: [m, .76], n: [m, .14] }, x, y, { flat: true, lift: 1.2, flip: R.chance(.5) }); }); p.end();
}
/** Volet arraché, encore cloué de ses planches. */
function shutter(p: Stage, x: number, y: number, yaw: number) { p.begin(.5); const r = new Rig([x, y, 0], yaw), b = mat(C.boisPeint); rbox(p, r, -17, 17, -9, 9, 0, 2, b, wood({ seed: 51, planks: 4, burn: .2 }), .44); for (const [a, k] of [[-8, .2], [9, -.14]] as const) { const q = new Rig(r.at(a, 0, 2), yaw + Math.PI / 2 + k); rbox(p, q, -11, 11, -2, 2, 0, 1.6, mat(C.bois), wood({ seed: 52 + a, nails: true }), .52); } p.end(); }
/** Portrait : elle, et un enfant dont on a gratté le visage. */
const PORTRAIT = ['YYYYYYYYYYYYYYYY', 'YzzzzzzzzzzzzzzY', 'yzCCCCCCCCCCCCzy', 'yzCCoooCCCCCCCzy', 'yzCaoOoaCCCCCCzy', 'yzCaoooaCCCCCCzy', 'yzccaoacccWcWczy', 'yzcaaaaaccWWWczy', 'yzcaaaaacccWcWzy', 'yzaaaaaaacWcaczy', 'yzaaaaaaaaaaaazy', 'yzaaaaaaaoaaaazy', 'yzaaaaaaaaaaaazy', 'yzaaaaaaacaaaczy', 'yzzzzzzzzzzzzzzy', 'yyyyyyyyyyyyyyyy'];
/** Béquille à taille d'enfant. */
function crutch(p: Stage, a: V, b: V) { p.begin(.4).limb(a, b, .9, 1, mat(C.bois), .6); p.piece().limb([b[0] - 4, b[1], b[2] + .5], [b[0] + 4, b[1] + 1, b[2] + 1.5], 1.3, 1.3, mat(C.drap), .55); p.end(); }

// ───────────────────────── montage ─────────────────────────
export function paintPuits(): Stage {
  const p = new Stage(G.w, G.h), R = rng(1907), bois = mat(C.bois), peint = mat(C.boisPeint);
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) p.put(x, y, mat(C.noir, { dither: 0 }), 0, 0, 0, 0);
  walls(p, R); floor(p); childWall(p); exit(p, R);
  buttress(p, R, G.butL, 3); buttress(p, R, G.butR, 8); carvings(p);
  // paroi : racines, chaînes, anneaux
  for (const [x, z, l, r, d] of [[246, 214, 96, 4.4, .3], [262, 212, 70, 3, -.5], [686, 252, 150, 5, -.35], [660, 236, 96, 3.4, .2], [76, 250, 120, 4.2, .3], [102, 236, 74, 2.6, .5], [470, 212, 66, 3, .35]] as const) { p.begin(.5); root(p, R, x, z, l, r, d); } p.end();
  chain(p, 318, 203, 104, 158); chain(p, 512, 203, 122, 158); ring(p, 318, 104); ring(p, 512, 118); ring(p, 131, 58, 223); chain(p, 131, 224, 14, 51); ring(p, 157, 86);
  // ouest : le tas des familles, puis le lit
  silted(p, 84, 256, 40, 26, 9, 3); drawers(p, 82, 242, 4, -.35, .1, .2, peint, [7, 0, 3]); table(p, 64, 270, 5, .42, .16, -.22); basket(p, 116, 250, 1, 3); roll(p, [90, 262, 9], [120, 238, 9], 5, mat(C.drap), mat(C.laine));
  cradle(p, G.cradle.x, G.cradle.y, G.cradle.yaw); silted(p, 122, 352, 40, 18, 4, 9); bed(p, G.bed.x, G.bed.y, G.bed.yaw); crutch(p, [163, 366, 0], [154, 350, 25]);
  bundle(p, 206, 386, 14, 14, mat(C.laine), 2); bundle(p, 226, 394, 10, 9, mat(C.drap), 5); bundle(p, 187, 396, 12, 11, mat(C.rouge), 7);
  shoes(p, R, [[240, 398], [247, 392], [252, 400], [244, 405], [259, 396], [258, 405], [236, 390], [265, 402]]);
  // sud : la charrette s'est abîmée avec son chargement, ses restes barrent le passage
  silted(p, G.wardrobe.x, G.wardrobe.y + 8, 44, 20, 5, 5); wardrobe(p, G.wardrobe.x, G.wardrobe.y, G.wardrobe.yaw); silted(p, G.wheel.x, G.wheel.y + 12, 32, 14, 5, 6); cartwheel(p, G.wheel.x, G.wheel.y); beam(p, [...G.beam.a], [...G.beam.b], 8, 3, .2); beam(p, [334, 394, 2], [366, 360, 8], 5, 7); shutter(p, 456, 400, -.2);
  // est
  silted(p, 682, 256, 34, 22, 7, 7); clock(p, 690, 264, -.3); drawers(p, 664, 240, 1, .3, 0, -.12, bois, [4, 9, 0]); horse(p, G.horse.x, G.horse.y, -1); silted(p, 654, 352, 36, 18, 5, 8); bedding(p, 652, 346, 4); p.begin(.5).pix(PORTRAIT, K, 606, 366, { lift: 1 }); tub(p, G.tub.x, G.tub.y); crockery(p, 548, 390, R); hoop(p, 632, 236, 12, -.5);
  smallThings(p, R); restes(p);
  p.finish();
  // là où la paroi est vue par la tranche, tout rentre dans le noir
  for (let y = 0; y < G.h; y++) for (const k of [0, 1]) for (let d = -40; d < 34; d++) p.shade(k ? G.rim.x1 - 1 - d : G.rim.x0 + d, y, .1 + .9 * smooth(0, 34, d));
  return p;
}
/** Soleil direct : un rond tombé de la margelle, barré par la poutre et la roue. Première ombre du jeu, et ce n'est pas la tienne. */
function sunMask(p: Stage): Pixels {
  const out: Pixels = { w: G.w, h: G.h, data: new Uint8ClampedArray(G.w * G.h * 4) }, d = PUITS.ambience.sunDir, S = G.sun;
  for (let s = 0; s < G.h; s++) for (let x = 0; x < G.w; x++) {
    const i = s * G.w + x, z = Math.max(0, p.depth[i]!), wx = x + .5 - (d.x / d.z) * z, wy = s + .5 + z - (d.y / d.z) * z, X = (wx - S.x) / S.rx, Y = (wy - S.y) / S.ry, r = Math.hypot(X, Y) + (noise(Math.atan2(Y, X) * 4 + 9, 2, 5) - .5) * .07;
    const wh = Math.hypot(X + .1, (Y - .14) * .94), an = Math.atan2(Y - .14, X + .1), bar = Math.min(Math.abs(Y * .97 - X * .16 + .42) / .1, Math.abs(wh - .42) / .045, wh < .42 ? Math.abs(Math.sin(an * 3 + .5)) * wh / .045 : 9, wh / .08);
    const v = smooth(1, .86, r) * (.24 + .76 * smooth(.75, 1.35, bar)); out.data.set([v * 255, v * 255, v * 255, 255], i * 4);
  }
  return out;
}
if (process.argv[1]?.endsWith('puits.ts')) { const p = paintPuits(); saveSurface(p.s, 'public/art/rooms/puits'); savePng(sunMask(p), 'public/art/rooms/puits.sun.png'); }
