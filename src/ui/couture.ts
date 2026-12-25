/**
 * LA COUTURE. La première page du livre et celle qui manque, l'une sur l'autre devant une lampe (docs/SPOILERS_HISTOIRE.md §7 I).
 * Rien ici n'est une image : seulement ce que chaque feuille laisse passer, à deux pixels par point. La lumière se calcule à l'écran, on peut donc s'approcher.
 */
import { VIEW_H, VIEW_W } from '../core/types';
import { BAYER, blendOpaque, Buf, clamp, hex, mix, noise, RAMP, smooth, type Color, type Ouvrage } from './gfx';
import { HALO, NUIT, PASSANT, pate, TRAVERSE } from './contrejour';
import { inPoly, PAGE_H, PAGE_W } from './ink';
import { bec, couler, ENFANT, fairePeindre, YEUX, type Geste } from './page';
import { dechirure, faireCouverture, faireFeuille, faireGarde, INKS } from './reliure';
import { RATURES, sketch } from './sketches';

const S = 2, W = PAGE_W * S, H = PAGE_H * S, N = W * H, HAUT = TRAVERSE.length - 1;
/** deux papiers l'un sur l'autre : la lampe se rapproche d'autant. Le cuir dépasse des pages : 9 points de chaque côté, 7 en haut */
const DOUBLE = 1.14, CX = 9, CY = 7, CW = (PAGE_W * 2 + CX * 2) * S, CH = (PAGE_H + 20) * S;

/** `creux` : ce qu'il entoure reste dans l'ombre */
type Trait = Omit<Geste, 'v'> & { creux?: boolean };
/**
 * Le même homme que dans les autres dessins. Un genou à terre, une main au bout d'un fil, l'autre bras refermé sur rien.
 * Les nombres s'accordent à `ENFANT` (page.ts) : c'est voulu, et cela ne se voit qu'une feuille sur l'autre.
 */
const LUI: (Geste & Trait)[] = ([
  // le dos, l'ourlet, les genoux
  { p: [[163, 104], [169, 113], [172, 132], [172, 164], [170, 186], [167, 202]], w: [1.3, 2.1, 1.5] }, { p: [[167, 202], [156, 204], [141, 202], [120, 204], [101, 202]], w: [1.4, 1.8, 1.2] }, { p: [[101, 202], [93, 197], [94, 188], [103, 183]], w: [1.2, 1.8, 1] }, { p: [[147, 199], [143, 189], [147, 178], [155, 171]], w: 1.3 },
  { p: [[160, 160], [161, 174], [158, 190]], w: 1.1, sec: .3 }, { p: [[167, 150], [167, 170], [164, 192]], w: 1, sec: .4 },
  // le bras qui entoure : la manche, puis la main ouverte
  { p: [[160, 105], [166, 120], [165, 138], [155, 153], [139, 160], [120, 163]], w: [1.4, 2.2, 1.6] }, { p: [[151, 118], [153, 130], [147, 141], [135, 148], [119, 152]], w: [1.2, 1.8, 1.4] }, { p: [[120, 151], [118.4, 157], [120.6, 164]], w: 1.5 },
  { p: [[119, 153], [112, 152.4], [106, 154]], w: 1.5 }, { p: [[106, 154], [104, 156.4], [111, 156.6]], w: 1.3 }, { p: [[105, 157], [103.6, 159.6], [111, 159.6]], w: 1.3 }, { p: [[106, 160.4], [106.6, 163], [114, 163], [120, 162.4]], w: 1.4 },
  // celui qui aide à tenir le fil
  { p: [[137, 101], [124, 99.6], [111, 95], [99, 86]], w: [1.3, 2, 1.5] }, { p: [[135, 113], [120, 111.4], [106, 106], [94, 95.6]], w: [1.3, 1.8, 1.4] }, { p: [[100.4, 85], [96, 89], [93, 96.4]], w: 1.4 },
  { p: [[97, 86], [93, 81], [88, 81.4], [86.4, 86], [88, 91.6], [92.6, 94.6]], w: 1.5 }, { p: [[88, 84], [92.6, 85.4]], w: 1.1 }, { p: [[87, 87.6], [92, 88.8]], w: 1.1 }, { p: [[88.6, 91], [92.4, 91.8]], w: 1 },
  // l'écharpe
  { p: [[134, 102], [148, 107.6], [162, 101]], w: [1.5, 2.1, 1.5] }, { p: [[136, 108], [149, 114], [164, 106.6]], w: [1.3, 1.8, 1.3] }, { p: [[134, 102], [133.4, 105], [136, 108]], w: 1.3 }, { p: [[162, 101], [165, 103], [164, 106.6]], w: 1.3 },
  // le capuchon, penché sur l'autre tête : une pointe derrière, un visage qu'on ne voit pas
  { p: [[137, 102], [132.6, 94], [132, 83], [137, 72.6], [146, 66.4], [156, 66.6], [164, 72], [170, 80], [168, 91], [162, 101]], w: [1.6, 2.4, 1.7] },
  { p: [[140, 101.6], [136.4, 94], [136.2, 85], [140.6, 78.4], [147, 78.6], [150.6, 85], [149.4, 94], [144.6, 101.4]], w: [1.2, 1.6, 1.1], creux: true }, { p: [[152, 71], [158, 76], [161, 84]], w: 1, sec: .3 },
] as Trait[]).map(g => ({ v: 60, ...g }));

/** Où l'on est : `x`, `y` le point du livre au milieu de l'écran (couture = 0, haut des pages = 0), `z` l'approche, `bas` ce que le livre a descendu, px. */
export interface Vue { x: number; y: number; z: number; bas: number; lx: number; ly: number; /** la lampe, 0..1 */ feu: number; /** ce que le trait a déjà ouvert, 0..1 */ ouvre: number;
  /** la feuille volante ; null : pas encore là */ feuille: { x: number; y: number; a: number; /** jour qui passe entre les deux lèvres, 0..1 */ fente: number } | null; /** nuit autour du livre, 0..1 */ voile: number; /** ce que la pièce éclaire encore de son cuir et de son papier, 0..1 */ jour: number }
/** Le cuir et le papier dans la lumière de la pièce : à 0, presque la nuit ; à 1, le reflet chaud des murs. Rend de quoi teinter une couleur. */
export function eclairer(jour: number): (c: Color) => Color {
  const a = 1 - mix(225, 44, jour) / 256, canal = (s: number, k: number) => Uint8Array.from({ length: 256 }, (_, v) => Math.round(v * a * mix(1, k, Math.min(1, jour * 4)) + (NUIT >>> s & 255) * (1 - a))), R = canal(0, 1), G = canal(8, .86), B = canal(16, .66);
  return c => (0xff000000 | (B[c >>> 16 & 255]! << 16) | (G[c >>> 8 & 255]! << 8) | R[c & 255]!) >>> 0;
}
/** le livre bien à plat au milieu de l'écran, comme le carnet */
export const POSE = { x: 0, y: 110, z: 1 };

/** Ce que laissent passer les deux feuilles, à deux pixels par point. Rien que des nombres : cela peut se préparer ailleurs (ailleurs.ts). */
export interface Tissu {
  /** cuir et garde, tels quels, puis dans le noir */ clair: Uint32Array; cuir: Uint32Array; /** le papier nu ; la première page, seule ou sous l'autre ; la page arrachée, avec et sans ses yeux */ nu: Uint8Array; dessous: Uint8Array; couvert: Uint8Array; page: Uint8Array; sans: Uint8Array;
  /** le trait de lumière, et quand il s'ouvre */ lueur: Uint8Array; ordre: Uint8Array; /** les points du visage qu'on ne voit pas, et leur ombre */ visage: number[]; fonce: number[];
}
const BORD = Float32Array.from({ length: H }, (_, Y) => dechirure(Y / S) * S);
const raturee = (id: string, x: number, y: number) => { const r = RATURES[id]; return !!r && x >= r[0] - 4 && x <= r[2] + 4 && y >= r[1] - 4 && y <= r[3] + 4; };

/** Par petits bouts. `encre` : le premier dessin est au carnet, sinon sa page est restée blanche. */
export function* superposer(encre: string | null): Ouvrage<Tissu> {
  const cuir = new Buf(CW, CH), lueur = new Uint8Array(N), ordre = new Uint8Array(N).fill(255), visage: number[] = [], fonce: number[] = [], poser = (x: number, y: number, v: number, o: number) => { if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return; const i = y * W + x; if (v > lueur[i]!) { lueur[i] = v; ordre[i] = o; } };
  const c = yield* faireCouverture(S), g = yield* faireGarde(S), forme = yield* faireFeuille(0, S, true); cuir.blit(c, 0, 0); cuir.blit(g, CX * S, CY * S); yield; for (let i = 0; i < N; i++) if (forme.px[i]! >>> 24) cuir.px[(((i / W) | 0) + CY * S) * CW + (i % W) + (CX + PAGE_W) * S] = NUIT; yield;
  const clair = cuir.px.slice(), nuit0 = eclairer(0); for (let i = 0; i < cuir.px.length; i++) { if (clair[i]! >>> 24 !== 255) clair[i] = 0; cuir.px[i] = clair[i] ? nuit0(clair[i]!) : 0; if (i % 40000 === 0) yield; }
  // le papier des deux feuilles : la seconde a passé si longtemps devant une flamme qu'elle est plus mince
  const nu = yield* pate(0, S), page = yield* pate(8, S); for (let i = 0; i < N; i++) if (!(forme.px[i]! >>> 24)) nu[i] = page[i] = 0; else page[i] = Math.min(255, page[i]! * 1.12 + 12); yield;
  // l'enfant, trait pour trait ; là où il a été gratté, on verra plus clair
  const b = new Buf(W, H), GRIS = hex('b8a888'), sombre = hex('1c1636') & 255, ecart = (GRIS & 255) - sombre; b.clear(GRIS); yield* fairePeindre(b, S, [...ENFANT.trace, ...ENFANT.yeux.slice(0, 6)], 1);
  for (let i = 0; i < N; i++) { const f = ((b.px[i]! & 255) - sombre) / ecart, x = i % W, w = BORD[(i / W) | 0]!; page[i] = clamp(page[i]! * (PASSANT[0]! + (1 - PASSANT[0]!) * clamp(f, 0, 1.4)) * (x >= w && x < w + 2 * S ? 1.22 : 1), 0, 255); if (i % 30000 === 0) yield; }
  const dessous = nu.slice(), couvert = nu.slice(); if (encre) { const d = sketch(encre, 0); yield; for (let i = 0; i < d.n; i++) for (let k = 0; k < S * S; k++) { const j = (d.y[i]! * S + (k >> 1)) * W + d.x[i]! * S + (k & 1), t = d.tone[i]!, p = t === 3 && raturee(encre, d.x[i]!, d.y[i]!) ? .04 : PASSANT[t]!; dessous[j] = nu[j]! * p; couvert[j] = nu[j]! * (.72 + .28 * p); } yield; }
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < BORD[Y]!; X++) { const j = Y * W + X; dessous[j] = couvert[j] = nu[j]! * page[j]! / 215; } yield;
  const l = LUI.map((q, i) => couler(q, 700 + i)), tout = l.reduce((a, q) => a + q.n, 0); let fait = 0; for (const q of l) {
    for (let i = 0; i < q.n; i++) { const o = Math.round(24 + 226 * (fait + i) / tout), x = q.x[i]!, y = q.y[i]!; if (q.g.sec && Math.sin(i * .21 + q.n) < q.g.sec - .4) continue; bec(S, x, y, q.r[i]!, 0, 0, (X, Y) => poser(X, Y, 255, o)); if (i % 4 === 0) for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { const r = Math.hypot(u, v) / S; if (r < 4.4) poser(Math.round(x * S) + u, Math.round(y * S) + v, Math.round(78 * Math.exp(-r / 1.6)), o); } }
    fait += q.n; yield;
  }
  const creux = LUI.find(q => q.creux)!.p; for (let Y = 74 * S; Y < 104 * S; Y++) for (let X = 132 * S; X < 156 * S; X++) if (inPoly(creux, X / S, Y / S)) { visage.push(Y * W + X); fonce.push(.66 + .3 * noise(X * .16 + Y * .3, Y * .1 - X * .22, 5)); }
  return { clair, cuir: cuir.px, nu, dessous, couvert, page, sans: page.slice(), lueur, ordre, visage, fonce };
}

export class Couture {
  private readonly neuf: readonly [Uint8Array, Uint8Array]; private ensemble: Uint8Array | null = null; private paupieres: readonly [number, number] = [0, 0]; private efface = 0; private sombre = 0;
  constructor(private readonly o: Tissu) { this.neuf = [o.dessous.slice(), o.couvert.slice()]; this.regard(0, 0); }
  /** Comme si rien ne s'était encore passé. */
  remettre() { this.efface = this.sombre = 0; this.ensemble = null; this.o.dessous.set(this.neuf[0]); this.o.couvert.set(this.neuf[1]); this.regard(0, 0); }

  /** Le premier dessin perd sa rature, k 0..1 : le trait qui s'ouvre l'emporte. `ombre` 0..1 : sous le capuchon, le visage reste sombre. */
  effacer(encre: string | null, k: number, ombre: number) {
    if (ombre !== this.sombre) { this.sombre = ombre; this.o.visage.forEach((i, n) => { const f = 1 - this.o.fonce[n]! * ombre; this.o.dessous[i] = this.neuf[0][i]! * f; this.o.couvert[i] = this.neuf[1][i]! * f; }); }
    const r = encre && RATURES[encre]; if (!r || k <= this.efface) return; const d = (k - this.efface) / (1 - this.efface); this.efface = k; for (let y = (r[1] - 5) * S; y < (r[3] + 5) * S; y++) for (let x = (r[0] - 5) * S; x < (r[2] + 5) * S; x++) { const i = y * W + x; this.o.dessous[i] = mix(this.o.dessous[i]!, this.o.nu[i]!, d); this.o.couvert[i] = mix(this.o.couvert[i]!, this.o.nu[i]!, d); }
  }

  /** Ses deux yeux : 0 ouverts, 1 fermés. Fermés, ils redeviennent les deux petits traits de toutes les autres pages. */
  regard(a: number, b: number) {
    if (this.paupieres[0] === a && this.paupieres[1] === b && a + b > 0) return; this.paupieres = [a, b];
    YEUX.forEach(([ex, ey], k) => {
      const c = k ? b : a, large = mix(4.75, 3.5, c * c), bas = smooth(.3, 1, c); for (let Y = Math.round((ey - 7) * S); Y < (ey + 7) * S; Y++) for (let X = Math.round((ex - 7.5) * S); X < (ex + 7.5) * S; X++) {
        const i = Y * W + X, u = (X + .5) / S - ex, v = (Y + .5) / S - ey, q = Math.min(1, Math.abs(u) / large), arc = (1 - q * q) ** .72, clos = .9 - 1.25 * q * q, haut = mix(.5 - 5 * arc, clos, c), pied = mix(.5 + 4 * arc, clos, bas);
        // la paupière, plus lourde au milieu ; le bord du bas, à peine ; l'iris, et son point de lumière
        const penche = 1 + 1.1 * q * q * (1 - c), trait = (w: number, d: number) => clamp((w - d) * S + .5), dehors = Math.max(0, Math.abs(u) - large); let e = trait(mix(1.05, .92, c) * (1 - .45 * q), Math.hypot(Math.abs(v - haut) / penche, dehors)); e = Math.max(e, trait(.5 * (1 - bas), Math.hypot(Math.abs(v - pied) / penche, dehors)) * .9);
        if (v > haut && v < pied && !dehors) { const iris = trait(2.9, Math.hypot(u, (v - .2) * .94)), point = trait(.85, Math.hypot(u + 1, v + 1.2)); e = Math.max(e, iris * (1 - point)); }
        this.o.page[i] = Math.round(this.o.sans[i]! * (1 - e * .97));
      }
      if (this.ensemble) this.joindre(Math.round((ex - 7.5) * S), Math.round((ey - 7) * S), Math.round((ex + 7.5) * S), Math.round((ey + 7) * S));
    });
  }

  /** Les deux feuilles une fois posées l'une sur l'autre : elles ne bougeront plus, sauf autour des yeux. La lampe se rapproche, deux papiers laissent passer moins. */
  private joindre(x0 = 0, y0 = 0, x1 = W, y1 = H) { const e = this.ensemble!; for (let y = y0; y < y1; y++) for (let x = x0, i = y * W + x0; x < x1; x++, i++) e[i] = x < BORD[y]! - .5 ? this.o.couvert[i]! : Math.min(255, this.o.couvert[i]! * this.o.page[i]! * DOUBLE / 255); }

  peindre(b: Buf, o: Vue) {
    const { lueur, ordre } = this.o, jour = o.jour > 0, cuir = jour ? this.o.clair : this.o.cuir, teinte = eclairer(o.jour), peau = (c: Color) => (c && jour ? teinte(c) : c), feuille = Uint32Array.from([INKS[0]!, INKS[1]!, ...RAMP.papier], teinte), clairs = feuille.length - 2, { px } = b, F = o.feuille, vole = !!F && (F.a !== 0 || F.x !== 0 || F.y !== 0), front = o.ouvre * 275, nuit = o.voile > 0 ? ((Math.round(255 * o.voile) << 24) | (NUIT & 0xffffff)) >>> 0 : 0, pas = S / o.z, amp = o.feu / 65025, tout = o.ouvre >= 1;
    if (F && !vole) { if (!this.ensemble) { this.ensemble = new Uint8Array(N); this.joindre(); } } else this.ensemble = null;
    const t0 = this.ensemble ?? this.o.dessous, cos = vole ? Math.cos(F!.a) : 1, sin = vole ? Math.sin(F!.a) : 0, u0 = ((.5 - VIEW_W / 2) / o.z + o.x) * S - .5, xa = clamp(Math.ceil(-u0 / pas), 0, VIEW_W), xb = clamp(Math.ceil((W - 1 - u0) / pas), 0, VIEW_W);
    for (let Y = 0, i = 0; Y < VIEW_H; Y++) {
      const v = ((Y + .5 - VIEW_H / 2 - o.bas) / o.z + o.y) * S - .5, py = (v + .5) / S, dv = (py - o.ly) * (py - o.ly), dans = v >= 0 && v < H - 1, cy = Math.round(v) + CY * S, rang = cy >= 0 && cy < CH ? cy * CW + (CX + PAGE_W) * S : -1, V = v | 0, fv = v - V, R = V * W, trame = (Y & 7) << 3, lim = dans ? BORD[V]! : 0;
      for (let X = 0; X < VIEW_W; X++, i++) {
        const u = u0 + X * pas, page = dans && X >= xa && X < xb;
        if (!page && !vole) { const cx = Math.round(u); px[i] = (rang >= 0 && cx >= -(CX + PAGE_W) * S && cx < (CX + PAGE_W) * S && peau(cuir[rang + cx]!)) || nuit; continue; }
        const qx = (u + .5) / S - o.lx, q = (qx * qx + dv) >> 4, h = q < 16384 ? HALO[q]! : 0, U = u | 0, fu = u - U, j = R + U; let t = 0, dessus = 0;
        if (vole) {
          const x = (u + .5) / S - F!.x - PAGE_W / 2, y = py - F!.y - PAGE_H / 2, pu = (x * cos + y * sin + PAGE_W / 2) * S - .5, pv = (y * cos - x * sin + PAGE_H / 2) * S - .5; if (pv >= 0 && pv < H - 1 && pu < W - 1 && pu >= BORD[pv | 0]! - .5) dessus = lire(this.o.page, pu, pv);
          if (!page && !dessus) { const cx = Math.round(u); px[i] = (rang >= 0 && cx >= -(CX + PAGE_W) * S && cx < (CX + PAGE_W) * S && peau(cuir[rang + cx]!)) || nuit; continue; }
          if (dessus) t = (page ? lire(this.o.couvert, u, v) : 235) * dessus * DOUBLE / 255;
        }
        if (!dessus) { const a = t0[j]! + (t0[j + 1]! - t0[j]!) * fu, c = t0[j + W]! + (t0[j + W + 1]! - t0[j + W]!) * fu; t = a + (c - a) * fv; }
        let l = (t > 255 ? 255 : t) * h * amp;
        if (page && front) { const a = lueur[j]! + (lueur[j + 1]! - lueur[j]!) * fu, c = lueur[j + W]! + (lueur[j + W + 1]! - lueur[j + W]!) * fu, m = a + (c - a) * fv; if (m > 1) { const s = tout ? 1 : clamp((front - ordre[(fv > .5 ? j + W : j) + (fu > .5 ? 1 : 0)]!) / 16); if (s) l += m / 255 * s * (.2 + .8 * h / 180) * o.feu * (F ? .85 : 1) * (1 - l * .35); } }
        // un fil de jour entre les deux lèvres, tant qu'elles n'ont pas repris
        if (!vole && F && F.fente) { const d = u - lim; if (d > -2 && d < 3) l += F.fente * .34 * (1 - Math.abs(d - .6) / 2.6) * o.feu * h / 150; }
        // sans lampe derrière, ce n'est plus que du papier : on ne voit que la feuille du dessus, et son encre
        const a = l * 3.4; let fond = NUIT; if (jour && a < 1) { const p = dessus || (F && !vole && u >= lim ? this.o.page[j]! : t); fond = feuille[(clamp(p / 150 - .42) * clairs + (BAYER[trame | (X & 7)]! - .5) * .7 + 1) | 0]!; } if (a < .03) { px[i] = fond; continue; } let k = Math.round(l * HAUT * .98 + (BAYER[trame | (X & 7)]! - .5) * 1.2); k = k < 0 ? 0 : k > HAUT ? HAUT : k; px[i] = a >= 1 ? TRAVERSE[k]! : blendOpaque(fond, TRAVERSE[k]!, Math.round(a * 256));
      }
    }
  }
}
/** Entre quatre pixels. */
function lire(m: Uint8Array, u: number, v: number): number { const x = u | 0, y = v | 0, f = u - x, i = y * W + x, a = m[i]! + (m[i + 1]! - m[i]!) * f, c = m[i + W]! + (m[i + W + 1]! - m[i + W]!) * f; return a + (c - a) * (v - y); }
