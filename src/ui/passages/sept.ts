/** VI -> VII. Il rentre, la lumière à la main, le long du mur. Tout ce qu'il a traversé est resté là ; à sa lampe, cela repasse en grand sur les pierres, dans l'autre sens. Et la lampe bat. */
import type { CharFrame, CharSet } from '../../art/chars';
import { bayer, BAYER, blendOpaque, Buf, clamp, expand, hash, mix, noise, ramp, rng, smooth } from '../gfx';
import { corps, halo, Heros, image, partir, type Jour } from './corps';
import { brume, fonte, FORMES, noir, SOIR, tourner, vignette, voltige, type Forme, type Note, type Passage, type Pt } from './decor';
import { Nom } from './lettres';

const MURS = expand(ramp('06050d 110e2c 231d50 40356f 6a5588 a07c8c d8ac88 ffe0a8 fff8e0'), 3), HERBE = expand(ramp('06050d 17112e 3a2646 74484e b47c58 e2b878 ffe9b4 fff8e0'), 3);
/** le pied du mur, ses bottes, le bout du mur, l'horizon de la plaine, et où sont posées les choses */
const MUR = 170, SOL = 216, COIN = 842, PLAINE = 138, RANG = 201, X0 = 1012, LARGE = 1340, V = 53, FIN = 11.4, BATS = 1.12, PREMIER = .7, LUM = 24000;
const R4 = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], rond = (x: number, y: number, r: number): Pt[] => Array.from({ length: 14 }, (_, i) => [x + Math.cos(i / 14 * 6.283) * r, y + Math.sin(i / 14 * 6.283) * r] as Pt);
/** Ce qui est resté : une chose par chapitre, du dernier au premier. */
const RESTES: Record<string, Forme> = {
  patere: { w: 34, h: 54, plein: [R4(8, 5, 18, 2.4), [[12, 5.4], [13, 0], [21, 0], [22, 5.4]], R4(16, 6, 2, 46), [[8, 13], [12, 10], [22, 10], [26, 13], [28.4, 33], [24.6, 34], [23.4, 22], [24.4, 44], [9.6, 44], [10.6, 22], [9.4, 34], [5.6, 33]], [[9, 54], [16, 48], [18, 48], [25, 54], [21, 54], [17, 51], [13, 54]]] },
  papier: { w: 32, h: 50, plein: [rond(15, 7.4, 3.5), rond(18, 3.6, 2), [[12.8, 10], [17.2, 10], [16.8, 19], [13.2, 19]], [[13.4, 10], [7, 7.4], [8.4, 0], [10, .4], [9.4, 6], [14.4, 9.6]], [[16.8, 10], [24, 12.4], [30, 8.4], [31, 9.8], [24.4, 14.8], [16.6, 12.4]], [[13, 18], [17, 18], [22, 27], [28, 32], [21, 33], [15, 31.4], [9, 34], [4.4, 30.6], [9.8, 26]], [[13.8, 31], [16, 31], [15.6, 44], [16, 50], [13.8, 50], [14, 44]], [[16, 31], [18.4, 30], [25.6, 40], [24.2, 41]]] },
  cloche: { w: 32, h: 36, plein: [[[2, 36], [0, 33], [3, 29], [4, 16], [8, 8], [13, 5], [19, 5], [24, 8], [28, 16], [29, 29], [32, 33], [30, 36]], rond(16, 3, 3)], vide: [rond(16, 3, 1.3)], raies: [[4, 29, 28, 29], [6, 15, 26, 15]] },
  meubles: { w: 54, h: 58, plein: [...FORMES.table!.plein.map(p => p.map(([x, y]) => [x, y + 31] as Pt)), ...FORMES.chaise!.plein.map(p => p.map(([x, y]) => [x + 21, 32 - y] as Pt))] },
  charrette: FORMES.charrette!,
};
/** (où, quoi, son) ; et, au bord de la table, le corbeau : (de côté, à quelle hauteur) */
const LA = [[972, 'charrette', 'wheel'], [772, 'patere', 'cape'], [684, 'papier', 'child_laugh'], [584, 'cloche', 'watcher_toll'], [474, 'meubles', 'shutters']] as const;
const POSE = { x: 474 - 20, z: 27 };
/** la trame, déjà à l'échelle des tons (et le demi qui arrondit) */
const G = Float32Array.from(BAYER, v => (v - .5) * 1.05 + .5);
interface Chose { x: number; w: number; h: number; m: Uint8Array; /** la même, trois fois plus fine : son ombre est grande */ fin: Uint8Array; fw: number; fh: number; son: string; dit: boolean; /** ligne du sol */ y: number }

export class Sept implements Passage {
  readonly dur = 14.9; readonly notes: Note[] = []; doux = false; private t = 0; private vie = 0; private cam = X0 - 262; private readonly h: Heros; private readonly nom: Nom; private envol = -1; private bat = 0; private depuis = 9; private reste = 1; private voix = 0;
  /** la pierre et la terre : leur ton, et de quel côté regarde leur bord (-1 : l'ouest, 1 : l'est) */
  private readonly lum = new Float32Array(LUM); private readonly A = new Float32Array(LARGE * 270); private readonly B = new Int8Array(LARGE * 270); private readonly ombre = new Float32Array(480 * 270); private readonly choses: Chose[];
  constructor(hero: CharSet, private readonly oiseau: CharSet, mot = 'ÉCHOS') { this.h = new Heros(hero, X0, SOL, 'w'); this.nom = new Nom('VII', mot, false, 13); this.mur(); this.terre(); this.choses = LA.map(([x, f, son]) => { const a = f === 'charrette' ? .07 : 0, F = RESTES[f]!, G = (l: readonly (readonly Pt[])[] | undefined) => l?.map(q => q.map(([u, v]) => [u * 3, v * 3] as Pt)), p = tourner(F, a), g = tourner({ w: F.w * 3, h: F.h * 3, plein: G(F.plein)!, vide: G(F.vide) }, a), pied = (q: typeof p) => { let b = 0; for (let i = 0; i < q.m.length; i++) if (q.m[i]) b = Math.floor(i / q.w); return b + 1; }; return { x, w: p.w, h: pied(p), m: p.m, fin: g.m, fw: g.w, fh: pied(g), son, dit: false, y: f === 'charrette' ? 190 : RANG }; }); }
  private pose(x: number, y: number, a: number, bord = 0) { if (x < 0 || y < 0 || x >= LARGE || y >= 270) return; this.A[y * LARGE + x] = clamp(a, .03, 1); this.B[y * LARGE + x] = bord; }
  /** De grandes pierres usées, un cordon en haut, des contreforts ; le bout du mur, en pierres d'angle. */
  private mur() {
    const W = brume(); for (let y = 0; y < MUR; y++) for (let x = 0; x < COIN; x++) {
      const r = Math.floor(y / 15), l = 30 + 10 * hash(r, 1, 4), q = x + hash(r, 2, 4) * 40, c = Math.floor(q / l), jx = q - c * l, jy = y % 15, use = W[((y * 2) & 255) * 256 + ((x * 2) & 255)]! - .5, n = hash(c, r, 6); let a = .6 + (n - .5) * .2 + use * .3 + (noise(x * .5, y * .5, 3) - .5) * .06, e = 0;
      if (jy < 1 || jx < 1) a -= .26; else if (jx < 2) { a += .04; e = -1; } else if (jx > l - 2) e = 1; else if (jy < 2) a += .1; if (n > .8 && Math.abs(jx - l * .5 + use * 12) < .7 && jy > 3) a -= .18;
      if (y < 9) { a = .62 + use * .2 - (y === 8 ? .3 : y === 7 ? .1 : 0) + (y < 2 ? .1 : 0); e = 0; } if (x > COIN - 26) { const g = Math.floor(y / 21), L = g % 2 ? 26 : 17; if (x > COIN - L) { a = .74 + use * .2 + (hash(g, 5, 5) - .5) * .1 - (y % 21 < 1 || x === COIN - L + 1 ? .3 : 0); e = x > COIN - 3 ? 1 : x < COIN - L + 3 ? -1 : 0; } }
      const p = ((x - 130) % 262 + 262) % 262; if (p < 30 && x < COIN - 60 && x > 300) { a = .7 + use * .24 + (hash(Math.floor(y / 21), Math.floor(x / 262), 7) - .5) * .1 - (y % 21 < 1 ? .28 : 0); e = p < 3 ? -1 : p > 26 ? 1 : 0; if (y > MUR - 12) a += .06; } else if (p >= 30 && p < 33 || p > 258) a -= .22;
      if (y > MUR - 5) a -= .05 * (y - MUR + 5); this.pose(x, y, a, e);
    }
  }
  /** Au pied du mur, la rue : des galets. Plus à l'est, l'herbe de la plaine. */
  private terre() {
    const W = brume(), R = rng(77), S: Pt[] = []; for (let y = MUR - 6; y < 282; y += 9) for (let x = -8; x < COIN + 30; x += 13) S.push([x + (Math.floor(y / 9) % 2) * 6 + (R() - .5) * 6, y + (R() - .5) * 4]);
    const par = Math.ceil((COIN + 38) / 13); for (let y = PLAINE; y < 270; y++) for (let x = 0; x < LARGE; x++) {
      if (x < COIN && y < MUR) continue; const use = W[((y * 3) & 255) * 256 + ((x * 2) & 255)]! - .5, bord = COIN + 6 + use * 60; if (x > bord) { this.pose(x, y, .52 + use * .4 + .1 * smooth(PLAINE + 30, PLAINE, y)); continue; }
      let m = 1e9, m2 = 1e9, qui = 0; const ly = Math.floor((y - MUR + 6) / 9); for (let j = Math.max(0, ly - 1); j <= ly + 1; j++) for (let i = Math.max(0, Math.floor(x / 13) - 1); i < Math.min(par, Math.floor(x / 13) + 4); i++) { const k = j * par + i, s = S[k]; if (!s) continue; const d = Math.hypot(x - s[0], (y - s[1]) * 1.5); if (d < m) { m2 = m; m = d; qui = k; } else if (d < m2) m2 = d; }
      const s = S[qui]!, e = m2 - m; this.pose(x, y, e < 1.3 ? .2 : .5 + (hash(qui, 1, 1) - .5) * .22 + (y < s[1] ? .1 : -.06) + use * .2, e < 3 ? (x < s[0] ? -1 : 1) : 0);
    }
    for (let q = 0; q < 5200; q++) { const x = Math.floor(COIN - 8 + R() * (LARGE - COIN)), y = Math.floor(PLAINE + R() ** .8 * 140), l = 1 + (y - PLAINE) / 130 * 5 * R(), t = R() < .4 ? .3 : R() < .6 ? .66 : .9; for (let j = 0; j < l; j++) this.pose(Math.round(x + j * .5), y - j, t); }
  }

  // ───── le jeu ─────
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  /** la flamme, dans le lieu : (x, hauteur) */
  private get feu() { const f = this.h.frame.flame; return { x: this.h.x + (f?.x ?? -8), z: -(f ? f.y - f.z : -20) }; }
  get coeur(): Pt { return [Math.round(this.h.x - this.cam), SOL - 24]; }
  private echos: { t: number; id: string; g: number; r: number }[] = [];
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.h, vie = this.vie, marque = (a: number) => t >= a && t0 < a; this.depuis += dt; this.reste = 1 - .72 * smooth(this.dur + 2, this.dur + 9, vie);
    if (t < FIN) { if (h.marche(V * smooth(PREMIER - .1, PREMIER + .6, t) * (1 - .45 * smooth(FIN - .5, FIN, t)) * dt, 'walk_l_w')) this.note(h.x > COIN + 6 ? 'step_dirt' : 'step_stone', .26, .95, h.x - this.cam); } else if (t < FIN + .5) h.arrete('idle_l_w', dt); else if (t < FIN + 2.4) h.tient('look_up_l_w', dt); else h.tient('idle_l_w', dt);
    // la lampe bat ; l'attente venue, elle se calme et on ne l'entend plus
    if (vie >= PREMIER + this.bat * BATS) { this.bat++; this.depuis = 0; const fort = 1 - smooth(this.dur + 1, this.dur + 6, vie); if (fort > .08 && t < this.dur) this.note('heart', .5 * fort); }
    // devant chaque chose, son écho : trois fois, de plus en plus loin
    for (const c of this.choses) if (!c.dit && h.x < c.x + 14) { c.dit = true; const g = ({ wheel: .3, cape: .4, child_laugh: .16, watcher_toll: .26, shutters: .22 } as Record<string, number>)[c.son]!; for (let i = 0; i < 3; i++) this.echos.push({ t: t + .1 + i * .34, id: c.son, g: g * .45 ** i, r: 1 - .03 * i }); }
    this.echos = this.echos.filter(e => { if (e.t > t) return true; this.note(e.id, e.g, e.r, 240 + 60 * (this.voix++ % 2 ? 1 : -1)); return false; });
    if (this.envol >= 0) this.envol += dt; else if (h.x < POSE.x + 16) { this.envol = 0; this.note('crow_wings', .36, 1, 300); } if (marque(FIN + .3)) this.note('lantern_swing', .25);
    const but = h.x - mix(262, 356, smooth(FIN - 3.4, FIN + .6, t)); this.cam += (but - this.cam) * Math.min(1, dt * 4);
  }
  private get perche(): { f: CharFrame | undefined; x: number; z: number } { const e = this.envol, o = e >= 0 ? partir(this.oiseau, -1, e) : null, q = this.vie % 7; return o ? { f: o.f, x: POSE.x + o.x, z: POSE.z + o.z } : { f: q < 5 ? image(this.oiseau.idle_e, this.vie) : image(this.oiseau.look_e, q - 5), x: POSE.x, z: POSE.z }; }

  /** L'ombre d'une chose, telle que la flamme la jette : sur la terre derrière elle, puis debout sur le mur. `ech` : l'écho, un peu plus loin de la flamme. */
  private jeter(x: number, y: number, w: number, haut: number, on: (u: number, z: number) => boolean, L: { x: number; z: number }, cam: number, k: number, ech = 1) {
    const O = this.ombre, d = SOL - 2 - y; for (let Y = 0; Y < y; Y++) {
      const mur = Y < MUR, e = SOL - 2 - (mur ? MUR : Y), z = mur ? MUR - Y : 0, q = e / d * ech, zo = L.z + (z - L.z) / q; if (zo < 0 || zo > haut) continue;
      const a = L.x + (x - w / 2 - L.x) * q - cam, c = L.x + (x + w / 2 - L.x) * q - cam, x1 = Math.min(480, Math.ceil(c)), fin = mur ? COIN - cam : 1e9; for (let X = Math.max(0, Math.floor(a)); X < x1; X++) { const o = Y * 480 + X; if (mur ? X >= fin : Y < PLAINE + 1 || (Y < MUR && X < COIN - cam)) continue; if (O[o]! < k && on(L.x + (X + .5 + cam - L.x) / q - x, zo)) O[o] = k; }
    }
  }
  draw(b: Buf) {
    const { A, B, ombre: O, vie, t } = this, cam = Math.round(this.cam), L = this.feu, doux = this.doux ? .45 : 1, coup = smooth(0, .2, this.depuis) * Math.exp(-this.depuis * 3) * this.reste * doux, onde = this.depuis * 300, fo = smooth(0, .12, this.depuis) * Math.exp(-this.depuis * 1.5) * this.reste * doux, ne = smooth(PREMIER, PREMIER + 1.7, vie), lx = L.x - cam, ly = SOL - L.z, vac = 1 + .03 * Math.sin(vie * 9) + .02 * Math.sin(vie * 23);
    O.fill(0); const oiseau = this.perche;
    for (const [n, c] of this.choses.filter(c => Math.abs(c.x - L.x) < 330).sort((p, q) => Math.abs(p.x - L.x) - Math.abs(q.x - L.x)).entries()) { // au-delà des deux plus proches, l'ombre est hors de l'image, sauf son trait par terre : elle n'a pas d'écho
      const on = (u: number, z: number) => { const a = Math.floor(u * 3 + c.fw / 2), j = c.fh - 1 - Math.floor(z * 3); return a >= 0 && a < c.fw && j >= 0 && j < c.fh && c.fin[j * c.fw + a]! > 0; }; for (const [k, e] of [[.96, 1], [.42 * fo, 1 + .1 + .34 * this.depuis], [.24 * fo, 1 + .2 + .6 * this.depuis]] as const) if (k > .1 && (n < 2 || e === 1)) this.jeter(c.x, c.y, c.w, c.h, on, L, cam, k, e);
    }
    {
      if (oiseau.f) { const f = oiseau.f, a = f.surface.albedo, W = Math.max(f.ax, a.w - f.ax) * 2; this.jeter(oiseau.x, RANG, W, oiseau.z + f.ay, (u, z) => { const U = u + f.ax - .5, Z = f.ay - (z - oiseau.z) - .5, p = Math.floor(U), j = Math.floor(Z), q = U - p, w = Z - j, al = (i: number, k: number) => i >= 0 && k >= 0 && i < a.w && k < a.h && a.data[(k * a.w + i) * 4 + 3]! > 127 ? 1 : 0; return mix(mix(al(p, j), al(p + 1, j), q), mix(al(p, j + 1), al(p + 1, j + 1), q), w) > .5; }, L, cam, .96); }
    }
    const n = MURS.length - 1, m = HERBE.length - 1, P = 1 / (mix(26, 138, ne) + 26 * coup), force = (.35 + 1.15 * ne) * vac * (1 + .22 * coup), F2 = smooth(PREMIER, PREMIER + .3, vie);
    // la clarté selon la distance (au carré, par paquets de 16), avec le cercle que chaque battement envoie
    const lum = this.lum; for (let i = 0; i < lum.length; i++) { const d = Math.sqrt(i * 16 + 8), an = d - onde, q = an < 6 && an > -34 ? 1 - Math.abs(an + 8) / 27 : 0; lum[i] = force * fonte(d * P) * F2 + (q > 0 ? .34 * fo * q : 0); }
    const px = b.px, M = MURS, H = HERBE; for (let y = 0; y < 270; y++) { const r = y * LARGE + cam, by = (y & 7) << 3, mur = y < MUR, ey = y - ly, prof = mur ? SOL - MUR : 0, dy2 = ey * ey * (mur ? 1 : 1.7) + prof * prof, dl2 = ey < 0 ? ey * ey * 5 : dy2; for (let x = 0; x < 480; x++) {
      const X = x + cam, o = y * 480 + x, plaine = X >= COIN && (mur || X > COIN + 6), a = X >= 0 && X < LARGE ? A[r + x]! : 0; if (!a) { px[o] = M[y < PLAINE && bayer(x, y) < .25 * smooth(40, PLAINE, y) ? 1 : 0]!; continue; }
      const dx = x - lx; let l = lum[Math.min(LUM - 1, (dx * dx + (plaine ? dl2 : dy2)) >> 4)]!; const e = B[r + x]!; if (e) l *= e < 0 === dx < 0 ? .72 : 1.28; const s = O[o]!; if (s) l *= 1 - s;
      const v = (.03 + (.045 * ne + l) * a) * (plaine ? m : n) + G[by | X & 7]! | 0; px[o] = plaine ? H[v > m ? m : v]! : M[v > n ? n : v]!;
    } }
    this.nommer(b, lx, ly);
    for (const c of this.choses) this.chose(b, c, cam, lx, ly, P, force * F2); if (oiseau.f) { const X = oiseau.x - cam, d = Math.hypot(X - lx, oiseau.z - L.z); if (X > -30 && X < 510) corps(b, oiseau.f, X, RANG - oiseau.z, { ramp: SOIR, vers: [lx < X ? -1 : 1, .4], fil: .5 * fonte(d * P) + .05, fond: .1 + .4 * fonte(d * P) }); }
    const h = this.h, X = Math.round(h.x) - cam; for (let j = 0; j < 7; j++) for (let i = -12; i < 13; i++) { const d = Math.hypot(i / 12, (j - 3) / 3.4); if (d < 1) { const o = (SOL - 3 + j) * 480 + X + i; if (X + i >= 0 && X + i < 480) b.px[o] = blendOpaque(b.px[o]!, 0xff20100a, d < .72 ? 130 : 70); } }
    const j: Jour = { ramp: SOIR, vers: [-1, 0], fil: .5 * F2 * (.4 + .6 * ne), fond: .1 + .26 * ne, rouge: .5 + .7 * ne, lampe: { x: lx, y: ly, k: .95 * vac * F2 * (.5 + .5 * ne), r: 34 } }; halo(b, lx, ly, 20 + 24 * ne + 14 * coup, (.4 + .3 * coup) * F2); h.draw(b, cam, j); const cl = SOIR[SOIR.length - 1]!; for (const [u, v] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]] as const) b.set(Math.round(lx) + u, Math.round(ly) + v, cl);
    voltige(b, vie, 26, lx, ly - 20, 150, 80, MURS[18]!, .4 * ne, 7); vignette(b, .8); noir(b, 1 - smooth(0, .5, t));
  }
  /** Le nom est taillé dans le mur : chaque battement le fait un peu plus paraître, et il rend l'écho. */
  private nommer(b: Buf, lx: number, ly: number) {
    const N = PREMIER + BATS * Math.ceil((FIN + 1.2 - PREMIER) / BATS), t = this.vie, cx = 240, y = 60; if (t < N - BATS) return; const k = smooth(0, .95, t - N), d = this.depuis, f = smooth(0, .14, d) * (1 - smooth(.15, BATS, d)) * this.reste * (this.doux ? .5 : 1);
    for (const [e, q] of [[1 + .13 * smooth(0, 1, d), .75], [1 + .3 * smooth(0, 1.1, d), .45], [1 + .52 * smooth(0, 1.2, d), .25]] as const) { const v = f * q; if (v < .03) continue; const W = this.nom.w * .5 * e + 6; for (let Y = Math.floor(ly + (y - 14 - ly) * e); Y < ly + (y + 40 - ly) * e; Y++) { if (Y < 0 || Y >= MUR) continue; const j = ly + (Y - ly) / e - y; for (let X = Math.max(0, Math.floor(lx + (cx - lx) * e - W)); X < Math.min(480, lx + (cx - lx) * e + W); X++) { const s = this.nom.sur(lx + (X - lx) / e - cx, j); if (s > 0 && s < 1.7) { const o = Y * 480 + X; b.px[o] = blendOpaque(b.px[o]!, MURS[21]!, Math.round(v * 256 * (s < 1.1 ? 1 : .4))); } } } }
    this.nom.draw(b, cx, y, k, { x: lx, y: ly }, t, true);
  }
  private chose(b: Buf, c: Chose, cam: number, lx: number, ly: number, P: number, force: number) {
    const x0 = c.x - cam - (c.w >> 1), y0 = c.y - c.h; if (x0 > 480 || x0 + c.w < 0) return; const on = (i: number, j: number) => i >= 0 && j >= 0 && i < c.w && j < c.h ? c.m[j * c.w + i]! : 0;
    for (let j = 0; j < c.h; j++) for (let i = 0, a = 0, z = 0; i < c.w; i++) { const q = on(i, j); if (q && !on(i - 1, j)) { a = z = i; while (on(z + 1, j)) z++; } const X = x0 + i, Y = y0 + j; if (!q || X < 0 || X >= 480) continue; const dx = X - lx, l = force * fonte(Math.hypot(dx, Y - ly, 14) * P), rond = z - a > 5 ? -Math.sign(dx) * ((i - a) / (z - a) - .5) * .5 : 0, bord = rond + (!on(i - Math.sign(dx), j) ? .34 : !on(i, j - 1) ? .24 : 0), v = Math.round((.03 * smooth(PREMIER, PREMIER + 1.7, this.vie) + l * (.42 + bord - (q === 2 ? .2 : 0) + .16 * (noise(i * .3, j * .3, c.x) - .5))) * (SOIR.length - 1) + (bayer(X, Y) - .5) * 1.05); b.px[Y * 480 + X] = SOIR[v < 0 ? 0 : v >= SOIR.length ? SOIR.length - 1 : v]!; }
  }
}
