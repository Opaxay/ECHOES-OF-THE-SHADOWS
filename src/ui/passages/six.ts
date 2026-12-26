/** V -> VI. Du noir de la dernière porte jusque dehors, droit devant. Le corbeau tend un fil par-dessus l'horizon ; en montant, on découvre ce qui se dresse derrière la crête, et son ombre vient jusqu'à nous. */
import type { CharFrame, CharSet } from '../../art/chars';
import { bayer, BAYER, blendOpaque, Buf, clamp, expand, fbm, hash, hex, mix, noise, ramp, rng, smooth } from '../gfx';
import { corps, halo, Heros, image, type Jour } from './corps';
import { brume, fonte, FORMES, noir, SOIR, teinte, tourner, vignette, type Note, type Passage, type Piece, type Pt } from './decor';
import { Nom } from './lettres';

const CIEL = expand(ramp('160b34 34134e 6c1f58 b0383e dc6628 f0982e ffc860 ffe9a4 fffbea'), 3), HERBE = expand(ramp('341a3e 5e3448 8e5850 bc8658 dcae70 f0cf96 fff0c8'), 3), OMBRE = expand(ramp('0b1030 0f2c48 14545c 248672 54b88c a4e2a8'), 3);
/** l'horizon des dalles d'air, ses bottes, la crête, et le milieu du soleil quand on est en haut */
const HOR = 118, SOL = 214, CR = 127, SX = 240, SY = 82, RS = 47, V = 40;
/** où est la porte, d'où il part ; où il s'arrête */
const PORTE = 54, FIN = 11.3, T = { corbeau: 4.1, passe: 7.5, monte: 6.9, haut: 11.1, nom: 11.5 };
/** Du rang de l'écran au sol : à la hauteur de ses bottes le sol recule d'autant que lui, un pas posé ne glisse pas ; plus loin il se tasse vers l'horizon. */
const C1 = (SOL - 16 - HOR) ** 2, C2 = (SOL + 16 - HOR) ** 2, loinDe = (y: number) => y < SOL - 16 ? 16 + C1 / Math.max(.5, y - HOR) - C1 / (SOL - 16 - HOR) : y > SOL + 16 ? C2 / (y - HOR) - 16 - C2 / (SOL + 16 - HOR) : SOL - y;
const rangDe = (z: number) => z > 16 ? HOR + C1 / (z - 16 + C1 / (SOL - 16 - HOR)) : z < -16 ? HOR + C2 / Math.max(2, z + 16 + C2 / (SOL + 16 - HOR)) : SOL - z, grand = (y: number) => (y - HOR) / (SOL - HOR);
const RANG = Float32Array.from({ length: 271 }, (_, y) => loinDe(y)), DZ = Float32Array.from({ length: 271 }, (_, y) => Math.abs(loinDe(y) - loinDe(y + 1)));
/** le mur de la porte (de l'axe au bord, du sol en haut) et ses dalles, en pas de héros */
const MW = 460, MH = 340, DW = 900, DH = 110;
/** la crête : presque droite */
const crete = Int16Array.from({ length: 480 }, (_, x) => Math.round(CR + 1.6 * Math.sin(x * .013 + 1) + 1.1 * Math.sin(x * .031)));
/** ce qui est resté au bord de la route : (de côté, de loin), la forme, sa taille, son angle */
const RESTES = [[-104, 150, 'borne', 1, 0], [-74, 330, 'pieu', 1, -.06], [128, 372, 'pieu', 1, .05], [-150, 420, 'pieu', 1.1, .03], [176, 268, 'charrette', 1.1, .09]] as const;
/** sans rien de vide autour : elle pose vraiment au sol */
const serrer = (p: Piece): Piece => { let x0 = p.w, x1 = 0, y0 = p.h, y1 = 0; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.m[y * p.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = p.m[(y + y0) * p.w + x + x0]!; return { w, h, ax: w >> 1, ay: h, m }; };
interface Reste { u: number; v: number; p: Piece; k: number }
interface Brin { u: number; v: number; h: number; vh: number; a: number }
interface Vol { x: number; y: number; s: number; f: CharFrame | undefined; bec: Pt }

export class Six implements Passage {
  readonly dur = 14; readonly notes: Note[] = []; doux = false; private t = 0; private vie = 0; private av = 0; private readonly h: Heros; private readonly nom: Nom;
  /** le ciel par point : ton, et de quel rayon il est ; l'herbe : six finesses du même carré, qui se raccorde */
  private readonly ciel = new Float32Array(480 * 190); private readonly angle = new Uint8Array(480 * 190); private readonly herbe: Float32Array[] = []; private readonly ombre = new Float32Array(480 * 270); private readonly restes: Reste[]; private readonly fil: Brin[] = [];
  constructor(hero: CharSet, private readonly oiseau: CharSet, mot = 'TRAVERSÉE') { this.h = new Heros(hero, SX, SOL, 'n'); this.nom = new Nom('VI', mot, false, 11); this.lever(); this.pousser(); this.batir(); const pieu = { w: 7, h: 46, plein: [[[1, 0], [5.6, 2], [6, 46], [0, 46]] as Pt[]] }, borne = { w: 20, h: 30, plein: [[[0, 30], [0, 9], [3, 3], [8, 0], [12, 0], [17, 3], [20, 9], [20, 30]] as Pt[]] }; this.restes = RESTES.map(([u, v, f, k, a]) => ({ u, v, k, p: serrer(tourner(f === 'pieu' ? pieu : f === 'borne' ? borne : FORMES[f]!, a)) })); }
  /** Le ciel : la lumière part du soleil en rayons, le bord des nuages les suit. La table monte de 28 lignes plus haut que l'image. */
  private lever() {
    for (let y = 0; y < 190; y++) for (let x = 0; x < 480; x++) {
      const dx = x - SX, dy = (y - 40 - SY) * 1.12, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), r = Math.max(0, d - RS), i = y * 480 + x; let t = .15 + .7 * Math.exp(-r / 74) + .13 * Math.exp(-r / 260) + .24 * Math.exp(-Math.max(0, CR + 40 - y) / 24);
      const n = fbm(a * 5.2 + 9, Math.log(1 + r) * .8, 7, 4), k = smooth(.5, .62, n) * smooth(4, 60, r); t = mix(t, t * .66, k); if (n > .46 && n < .5) t += .09 * Math.exp(-r / 120);
      if (d < RS + 1.5 * Math.sin(a * 9) + .8 * Math.sin(a * 23)) t = 1; else if (d < RS + 5) t = Math.max(t, .93); this.ciel[i] = t; this.angle[i] = Math.floor((a / Math.PI * .5 + .5) * 255.9);
    }
  }
  /** Un carré d'herbe sèche, 256 x 256, brin par brin, couchée loin du soleil ; et le même, de plus en plus flou, pour le lointain. */
  private pousser() {
    const N = 256, a = new Float32Array(N * N), R = rng(61), B = brume(); for (let i = 0; i < a.length; i++) a[i] = .6 + (B[i]! - .5) * .5;
    for (let q = 0; q < 6200; q++) { const x = R() * N, y = R() * N, l = 3 + R() * 6, p = (B[(Math.floor(y) << 8) + Math.floor(x)]! - .5) * 2.6 + (R() - .5) * .5, c = R(), t = c < .3 ? .3 + R() * .14 : c < .8 ? .66 + R() * .14 : .86 + R() * .12; for (let j = 0; j < l; j++) a[((Math.floor(y + j) & 255) << 8) + (Math.floor(x + p * j * .5) & 255)] = mix(t, .6, j / l * .5); }
    this.herbe.push(a); for (let n = N / 2, de = a; n >= 8; n /= 2) { const v = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v[y * n + x] = (de[y * 2 * n * 2 + x * 2]! + de[y * 2 * n * 2 + x * 2 + 1]! + de[(y * 2 + 1) * n * 2 + x * 2]! + de[(y * 2 + 1) * n * 2 + x * 2 + 1]!) / 4; this.herbe.push(v); de = v; }
  }

  /** Le mur de la porte et ses dalles, taillés avant le premier pas : à chaque image on n'a plus qu'à les approcher. Le mur va de l'axe vers le bord, une fois pour chaque côté. */
  private readonly mur = new Float32Array(MW * MH * 2); private readonly bord = new Float32Array(MW * MH); private readonly dalle = new Float32Array(DW * DH);
  private batir() {
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x, d = this.bord[i] = y < 88 ? x - 50 : Math.hypot(x, y - 88) - 50, rg = Math.floor(y / 15), cl = Math.exp(-Math.max(0, d) / 22); for (const c of [0, 1]) { const br = ((c ? -x : x) + 4000 + (rg & 1) * 14) / 28, n = hash(Math.floor(br), rg, 3) - .5, joint = br % 1 < .05 || y % 15 < 1.2, claveau = y < 88 ? Math.abs((y / 14) % 1 - .5) > .44 : Math.abs((Math.atan2(y - 88, c ? -x : x) * 5.1 + 40) % 1 - .5) > .45; this.mur[c * MW * MH + i] = d < 7 ? .2 + .18 * cl - (claveau ? .1 : 0) : .045 + cl * (.2 + n * .2 - (joint ? .12 : 0)) + n * .02; }
    }
    const W = brume(); for (let z = 0; z < DH; z++) for (let x = 0; x < DW; x++) { const Z = z - 50, U = x - DW / 2 + 4000 + (Math.floor((Z + 260) / 26) & 1) * 20, q = ((Z % 26) + 26) % 26; this.dalle[z * DW + x] = (W[((Math.floor(Z * .9) & 255) << 8) + (Math.floor(x * .9) & 255)]! - .5) * .34 + (hash(Math.floor(U / 40), Math.floor((Z + 260) / 26), 5) - .5) * .06 - (U % 40 < 1.2 || q < 1.4 ? .1 : 0); }
  }

  // ───── le jeu ─────
  private note(nom: string, gain = .5, rate = 1, x = 240) { this.notes.push([this.t, nom, { x, gain, rate }]); }
  /** combien la crête s'est abaissée devant ce qu'elle cachait */
  private get haut() { return smooth(T.monte, T.haut, this.t); }
  /** haut des lettres */
  private get yn() { return Math.round(CR - 35 + 52 * (1 - this.haut)); }
  /** où s'arrête l'ombre des lettres : un point du sol, qui vient avec lui */
  private get bout() { return rangDe(-22 + V * FIN - .3 * V - this.av); }
  get coeur(): Pt { return [SX, SOL - 24]; }
  step(dt: number) {
    this.vie += dt; const t0 = this.t, t = this.t = Math.min(this.dur, t0 + dt), h = this.h, marque = (a: number) => t >= a && t0 < a;
    if (t < FIN) { const d = V * smooth(-.2, .25, t) * (1 - .45 * smooth(FIN - .5, FIN, t)) * dt; this.av += d; const dehors = this.av > PORTE; if (h.marche(d, 'walk_l_n')) this.note(dehors ? 'step_dirt' : 'step_stone', dehors ? .3 : .34, .95); }
    else if (t < FIN + .5) h.arrete('idle_l_n', dt); else if (t < FIN + 1.9) h.tient('look_up_l_n', dt); else h.tient('idle_l_n', dt);
    if (marque(T.corbeau - .1)) this.note('crow_wings', .4, 1, 60); if (marque(T.corbeau + 1.5)) this.note('crow', .28, 1.05, 330); if (marque(T.nom - .4)) this.note('beam', .3, .8);
    // le fil : lâché du bec, il tombe, et reste couché où il est tombé
    const o = this.vol(t); if (o && o.y > 0) { const z = o.z, u = (o.x + o.bec[0] - SX) / o.s, n = this.fil[this.fil.length - 1]; if (!n || Math.hypot(n.u - u, n.v - this.av - z) > 5) this.fil.push({ u, v: this.av + z, h: Math.max(1, (rangDe(z) - o.y - o.bec[1]) / o.s), vh: 0, a: hash(this.fil.length, 3, 1) * 6 }); }
    for (const q of this.fil) if (q.h > 0) { q.vh = Math.min(46, q.vh + 60 * dt); q.h = Math.max(0, q.h - q.vh * dt); q.u += Math.sin(this.vie * 2.1 + q.v * .03) * 5 * dt; }
  }
  /** Le corbeau vient de derrière nous : il entre par le bord, vite, puis s'éloigne et franchit la crête. */
  private vol(t: number): (Vol & { z: number }) | null {
    const u = (t - T.corbeau) / (T.passe - T.corbeau); if (u <= 0 || u >= 1) return null; const z = mix(-44, 640, u ** 1.7), y0 = rangDe(z), s = grand(y0), x = SX + mix(-215, 0, smooth(0, .62, u)) - 66 * (1 - Math.min(1, u / .17)) ** 2 + (this.place[0] - SX + 4) * smooth(.3, 1, u), k = clamp(.24 + s * .8, .34, 1.15);
    const f = image(this.oiseau.fly_e, t), y = mix(y0 - 74 * s, CR + 9 - 34 * smooth(1, .55, u), smooth(.12, .6, u)); return { x, y, s, f, z, bec: [this.pointe(f)[0] * k, this.pointe(f)[1] * k] };
  }
  /** le bout du bec : le point le plus en avant de cette image */
  private pointe(f: CharFrame | undefined): Pt { const a = f?.surface?.albedo; if (!f || !a) return [8, -4]; for (let i = a.w - 1; i >= 0; i--) for (let j = 0; j < a.h; j++) if (a.data[(j * a.w + i) * 4 + 3]! > 127) return [i - f.ax, j - f.ay]; return [8, -4]; }

  draw(b: Buf) {
    const t = this.t, vie = this.vie, sy = SY + 26 * (1 - this.haut), S = { x: SX, y: sy }, ebloui = .55 * smooth(3.2, .4, t);
    this.lumiere(b, Math.round(sy - SY), ebloui); const yn = this.yn; if (yn < CR) { this.nom.contre(b, SX, yn, S, x => crete[Math.max(0, Math.min(479, Math.round(x)))]! + 1, CIEL, vie); this.nom.numero(b, SX, yn - 37, smooth(T.nom, T.nom + 1.2, t), hex('5a1a3a'), undefined); }
    this.ombres(); this.sol(b, ebloui); for (const r of this.restes) this.reste(b, r, S);
    this.tendre(b, vie); const o = this.vol(t); if (o) this.petit(b, o.f, o.x, o.y, clamp(.24 + o.s * .8, .34, 1.15), t > (T.corbeau + T.passe) / 2); else if (t > T.passe) this.perche(b, vie);
    const zp = PORTE - this.av; if (zp > 0) this.porte(b, zp); this.lui(b); if (zp <= 0) this.porte(b, zp);
    vignette(b, .55, hex('1c0c2c')); noir(b, 1 - smooth(0, .8, t));
  }
  private lumiere(b: Buf, dy: number, ebloui: number) {
    const n = CIEL.length - 1, R = new Float32Array(256); for (let i = 0; i < 256; i++) R[i] = (noise(i * .16 + (i > 250 ? -40.8 : 0), this.vie * .22, 4) - .5) * .13; const d0 = 40 - dy;
    for (let y = 0; y < CR + 5; y++) { const o = (y + d0) * 480, B = (y & 7) << 3; for (let x = 0; x < 480; x++) { const c = this.ciel[o + x]!, v = Math.round((c < .93 ? c + R[this.angle[o + x]!]! * (.35 + c) + ebloui : 1) * n + (BAYER[B | x & 7]! - .5) * 1.05); b.px[y * 480 + x] = CIEL[v < 0 ? 0 : v > n ? n : v]!; } }
  }
  /** Où la lumière n'arrive pas : l'ombre des lettres, et celle de ce qui est au bord de la route. Tout part du soleil, en éventail. */
  private ombres() {
    const O = this.ombre; O.fill(0); const bas = CR - 1, fin = Math.min(269, Math.ceil(this.bout)), ech = Math.max(6, this.bout - bas), vu = smooth(T.monte - 2.2, T.monte + .6, this.t), F = SY - 46; if (vu > 0) for (let y = CR - 2; y <= fin; y++) { const H = 36 * (1 - (y - bas) / ech), r = (y - F) / (bas - F), flou = .8 + 1.8 * (y - bas) / 140, k = vu * smooth(this.bout + 1, this.bout - 1, y); for (let x = 0; x < 480; x++) { const d = this.nom.sur((x - SX) / r, H); if (d > -flou) O[y * 480 + x] = k * clamp((d + flou * .6) / (flou * 1.2)); } }
    for (const { u, v, p, k } of this.restes) { const z = v - this.av; if (z < -200 || z > 700) continue; const yo = rangDe(z), s = grand(yo) * k, L = p.h * k * 1.9, yb = Math.min(270, rangDe(z - L)), xo = SX + u * grand(yo); for (let y = Math.max(CR, Math.floor(yo - 1)); y < yb; y++) { const H = (z - RANG[y]!) / L * p.h, r = (y - F) / (yo - F), j = Math.round(p.h - 1 - H); if (j < 0 || j >= p.h) continue; const xc = SX + (xo - SX) * r, w = p.w / 2 * s * r; for (let x = Math.max(0, Math.floor(xc - w)); x < Math.min(480, xc + w); x++) { const i = Math.round((x - xc) / (s * r) + p.ax); if (i >= 0 && i < p.w && p.m[j * p.w + i]) O[y * 480 + x] = Math.max(O[y * 480 + x]!, .95); } } }
  }
  private sol(b: Buf, ebloui: number) {
    const px = b.px, n = HERBE.length - 1, m = OMBRE.length - 1, W = brume(), O = this.ombre, vie = this.vie, vent = Math.floor(vie * 26);
    for (let y = CR - 2; y < 270; y++) {
      const Y = y + .5, s = grand(Y), z = RANG[y]!, v = this.av + z, f = Math.min(5, Math.max(0, Math.floor(Math.log2(Math.sqrt(Math.max(1, DZ[y]!) * Math.max(1, 1 / s))) + .4))), G = this.herbe[f]!, g = 256 >> f, gm = g - 1, tv = (Math.floor(-v / (1 << f)) % g + g) % g * g, B = (y & 7) << 3, du = 1 / s, axe = 9 * Math.sin(v * .006), bord = 25 + 5 * Math.sin(v * .031) + 3 * Math.sin(v * .083), loin = smooth(170, CR, y), wv = ((Math.floor(-v * .22) + vent) & 255) << 8, pv = (Math.floor(-v * .5) & 255) << 8;
      for (let x = 0, u = -SX * du; x < 480; x++, u += du) {
        if (y < crete[x]!) continue; const iu = Math.floor(u) + 4096; let c = G[tv + ((iu >> f) & gm)]!; const e = Math.abs(u - axe), route = e < bord ? smooth(bord, bord - 9, e + (W[pv + ((iu * 3) & 255)]! - .5) * 14) : 0;
        if (route > 0) c = mix(c, .47 + (W[pv + ((iu * 2) & 255)]! - .5) * .3 - (Math.abs(e - 12) < 1.8 ? .1 : 0), route * .85);
        // le vent passe sur l'herbe, par nappes
        const w = W[wv + ((iu >> 2) & 255)]!; if (w > .54) c += (w - .54) * 1.1 * (1 - route); c += .1 * loin + ebloui; const o = O[y * 480 + x]!, q = BAYER[B | x & 7]!; let k; if (o > .5 + (c - .58) * 1.3 + (q - .5) * .2) { k = Math.round((c * .62 - ebloui * .4) * m + (q - .5) * .9); px[y * 480 + x] = OMBRE[k < 0 ? 0 : k > m ? m : k]!; } else { k = Math.round(c * n + (q - .5) * .9); px[y * 480 + x] = HERBE[k < 0 ? 0 : k > n ? n : k]!; }
      }
    }
    // les brins de la crête, contre le ciel
    for (let x = 0; x < 480; x++) { const l = Math.floor(hash(x, 7, 2) * 4.4 + .8 * Math.sin(vie * 1.6 - x * .05)); for (let j = 1; j <= l; j++) { const X = x + (j > 2 ? Math.round(.5 + .5 * Math.sin(vie * 1.6 - x * .05)) : 0); b.set(X, crete[x]! - j, HERBE[Math.round((.34 + .5 * Math.exp(-Math.abs(x - SX) / 70) + .06 * j) * n)] ?? HERBE[n]!); } }
  }
  private reste(b: Buf, r: Reste, S: { x: number; y: number }) {
    const z = r.v - this.av; if (z < -190 || z > 700) return; const y = rangDe(z), s = grand(y) * r.k, X = SX + r.u * grand(y), { p } = r, W = Math.ceil(p.w * s), H = Math.ceil(p.h * s), x0 = Math.round(X - p.ax * s), y0 = Math.round(y - p.h * s + s), on = (i: number, j: number) => { const a = Math.floor((i + .5) / s), c = Math.floor((j + .5) / s); return a >= 0 && c >= 0 && a < p.w && c < p.h ? p.m[c * p.w + a]! : 0; }; if (x0 > 480 || x0 + W < 0) return;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = on(i, j), Px = x0 + i, Py = y0 + j; if (!q || Px < 0 || Py < 0 || Px >= 480 || Py >= 270 || Py < crete[Px]! - 60) continue; const bord = !on(i, j - 1) ? .5 : !on(i + (Px < S.x ? 1 : -1), j) ? .42 : 0; b.px[Py * 480 + Px] = teinte(CIEL, .06 + (q === 2 ? -.03 : 0) + .05 * noise(i / s * .3, j / s * .3, 5) + bord, Px, Py); }
  }
  /** un corps plus petit que son image */
  private petit(b: Buf, f: CharFrame | undefined, x: number, y: number, k: number, derriere: boolean) { if (!f) return; const a = f.surface.albedo, X0 = Math.round(x - f.ax * k), Y0 = Math.round(y - f.ay * k); for (let j = 0; j < a.h * k; j++) for (let i = 0; i < a.w * k; i++) if (a.data[(Math.floor((j + .5) / k) * a.w + Math.floor((i + .5) / k)) * 4 + 3]! > 127 && !(derriere && Y0 + j >= crete[clamp(X0 + i, 0, 479)]!)) b.set(X0 + i, Y0 + j, CIEL[2]!); }
  /** là où le fil passe la crête, au pied du mot */
  private get ancre() { return this.place[0] + 15; }
  /** Il est posé sur une lettre ; le fil lui pend du bec. */
  private get place(): Pt { return [SX + Math.round(this.nom.w / 2) - 7, this.yn]; }
  private perche(b: Buf, vie: number) { const [x, y] = this.place; if (y > CR + 14) return; const q = vie % 9, f = q < 6.4 ? image(this.oiseau.idle_e, vie) : image(this.oiseau.look_e, q - 6.4); if (f) for (let j = 0; j < f.surface.albedo.h; j++) for (let i = 0; i < f.surface.albedo.w; i++) { const Y = y - f.ay + j, X = x - f.ax + i; if (f.surface.albedo.data[(j * f.surface.albedo.w + i) * 4 + 3]! > 127 && Y < crete[X]!) b.set(X, Y, CIEL[j && f.surface.albedo.data[((j - 1) * f.surface.albedo.w + i) * 4 + 3]! > 127 ? 2 : 9]!); } }
  /** Le fil : de proche en proche sur le sol, puis jusqu'au bec. */
  private tendre(b: Buf, vie: number) {
    const P = this.fil.map(q => { const z = q.v - this.av, y = rangDe(z), s = grand(y); return [mix(SX + q.u * s, this.ancre, this.t > T.passe - 1 ? smooth(150, 420, z) * smooth(T.passe - 1, T.passe + .4, this.t) : 0), y - q.h * s, q.h, s] as const; }), o = this.vol(this.t), rouge = hex('e8302a'), sombre = hex('9c1c30'); if (o) P.push([o.x + o.bec[0], o.y + o.bec[1], 1, o.s]);
    for (let i = 1; i < P.length; i++) { const a = P[i - 1]!, c = P[i]!; if (a[1] > 290 && c[1] > 290) continue; const n = Math.max(1, Math.ceil(Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1])))); for (let j = 0; j < n; j++) { const x = Math.round(mix(a[0], c[0], j / n)), y = Math.round(mix(a[1], c[1], j / n)); if (x < 0 || x > 479 || y < 0 || y > 269) continue; if (a[2] <= .5) { if (a[3] > .6) b.blend(x, y + 1, 0xff2a1030, .5); } b.set(x, y, a[2] > .5 ? rouge : hash(Math.round(a[0]), i, 2) < .12 && a[3] < .5 ? sombre : rouge); } }
    if (!o && this.t > T.passe && P.length) { const [bx, by] = this.place, q = vie % 9, f = q < 6.4 ? image(this.oiseau.idle_e, vie) : image(this.oiseau.look_e, q - 6.4); if (!f || by > CR + 6) return; const [u, v] = this.pointe(f), X = bx + u, Y = by + v, x1 = this.ancre, y1 = crete[x1]!; for (let j = 0; j <= 60; j++) { const k = j / 60, x = Math.round(mix(X, x1, k) + 2.2 * Math.sin(vie * 1.5 + k * 3) * Math.sin(Math.PI * k)), y = Math.round(mix(Y, y1, k)); if (y <= crete[Math.max(0, Math.min(479, x))]! + 1) b.set(x, y, rouge); } }
  }
  private lui(b: Buf) {
    const h = this.h, i0 = SOL * 480 + SX, ombre = this.ombre[i0]!, dedans = this.av < PORTE ? 1 : 0, vie = this.vie, pris = h.flamme(0), haut = h.y - SOL, fl = pris && { x: pris.x, y: pris.y - haut }, k = mix(.35, .9, Math.max(ombre, dedans)) * (1 + .05 * Math.sin(vie * 9)); for (let j = 0; j < 7; j++) for (let i = -12; i < 13; i++) { const d = Math.hypot(i / 12, (j - 3) / 3.4); if (d < 1) { const o = (SOL - 3 + j) * 480 + SX + i; b.px[o] = blendOpaque(b.px[o]!, 0xff381018, d < .72 ? 120 : 64); } }
    if (fl && k > .4) halo(b, fl.x, fl.y, 26, .34 * k); const j: Jour = { ramp: SOIR, vers: [0, -1], fil: mix(.62, .16, ombre), fond: .36, rouge: 1.2, ...(fl ? { lampe: { ...fl, k: .8 * k, r: 24 } } : {}) }; h.draw(b, 0, j, haut); if (fl) { b.set(fl.x, fl.y, SOIR[SOIR.length - 1]!); b.set(fl.x, fl.y - 1, SOIR[SOIR.length - 1]!); }
  }
  /** La porte, vue de dedans : tout est noir autour, le jour entre par l'arche et se couche sur les dalles. */
  private porte(b: Buf, z: number) {
    const y0 = rangDe(z), s = grand(y0), w = 50 * s, F = SY - 46; if (w > 330) return; const { mur, bord, dalle } = this, h = Math.ceil(y0), k = 1 / s;
    for (let y = 0; y < Math.min(270, h); y++) { const r = Math.min(MH - 1, Math.floor((y0 - y) * k)) * MW; for (let x = 0; x < 480; x++) { const o = r + Math.min(MW - 1, Math.floor(Math.abs(x - SX + .5) * k)), d = bord[o]! * s; if (d >= 0) b.px[y * 480 + x] = teinte(SOIR, d < 1.3 ? .74 : mur[(x < SX ? MW * MH : 0) + o]!, x, y); } }
    for (let y = h; y < 270; y++) { const l = w * (y - F) / (y0 - F), Z = Math.min(DH - 1, Math.max(0, Math.floor(RANG[y]! + this.av) + 50)) * DW, du = 1 / grand(y), r = .3 + .55 * smooth(170, 0, z - RANG[y]!), f = -5 - 3 * (y - y0) / 60; for (let x = 0; x < 480; x++) { const d = Math.abs(x - SX + .5) - l, g = dalle[Z + Math.min(DW - 1, Math.max(0, Math.floor((x - SX) * du) + DW / 2))]!, j = smooth(2, f, d); b.px[y * 480 + x] = teinte(SOIR, .05 + .1 * fonte(Math.max(0, d) / 30) + (r + g) * j + g * .16, x, y); } }
  }
}
