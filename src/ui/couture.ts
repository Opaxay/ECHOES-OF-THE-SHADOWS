/**
 * LA COUTURE. La première page du livre et celle qui manque, l'une sur l'autre devant une lampe (docs/SPOILERS_HISTOIRE.md §7 I).
 * Rien ici n'est une image : seulement ce que chaque feuille laisse passer, à deux pixels par point. La lumière se calcule à l'écran, on peut donc s'approcher.
 */
import { VIEW_H, VIEW_W } from '../core/types';
import { bayer, blendOpaque, Buf, clamp, hex, mix, smooth, type Ouvrage } from './gfx';
import { HALO, NUIT, PASSANT, pate, TRAVERSE } from './contrejour';
import { PAGE_H, PAGE_W, type Pt } from './ink';
import { bec, couler, ENFANT, fairePeindre, YEUX, type Geste } from './page';
import { dechirure, faireCouverture, faireFeuille, faireGarde } from './reliure';
import { RATURES, sketch } from './sketches';

const S = 2, W = PAGE_W * S, H = PAGE_H * S, N = W * H, HAUT = TRAVERSE.length - 1;
/** le cuir dépasse des pages : 9 points de chaque côté, 7 en haut */
const CX = 9, CY = 7, CW = (PAGE_W * 2 + CX * 2) * S, CH = (PAGE_H + 20) * S;

/**
 * Le même homme que dans les autres dessins. Un genou à terre, une main au bout d'un fil, l'autre bras refermé sur rien.
 * Les nombres s'accordent à `ENFANT` (page.ts) : c'est voulu, et cela ne se voit qu'une feuille sur l'autre.
 */
const LUI: Geste[] = ([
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
  { p: [[140, 101.6], [136.4, 94], [136.2, 85], [140.6, 78.4], [147, 78.6], [150.6, 85], [149.4, 94], [144.6, 101.4]], w: [1.2, 1.6, 1.1] }, { p: [[152, 71], [158, 76], [161, 84]], w: 1, sec: .3 },
] as Omit<Geste, 'v'>[]).map(g => ({ v: 60, ...g }));

/** Où l'on est : `x`, `y` le point du livre au milieu de l'écran (couture = 0, haut des pages = 0), `z` l'approche, `bas` ce que le livre a descendu, px. */
export interface Vue { x: number; y: number; z: number; bas: number; lx: number; ly: number; /** la lampe, 0..1 */ feu: number; /** ce que le trait a déjà ouvert, 0..1 */ ouvre: number;
  /** la feuille volante ; null : pas encore là */ feuille: { x: number; y: number; a: number; /** jour qui passe entre les deux lèvres, 0..1 */ fente: number } | null; /** nuit autour du livre, 0..1 */ voile: number }
/** le livre bien à plat au milieu de l'écran, comme le carnet */
export const POSE = { x: 0, y: 110, z: 1 };

export class Couture {
  /** cuir et garde, dans le noir */
  private readonly cuir = new Buf(CW, CH); private dessous!: Uint8Array; private couvert!: Uint8Array; private page!: Uint8Array; private sans!: Uint8Array;
  private readonly lueur = new Uint8Array(N); private readonly ordre = new Uint8Array(N).fill(255); private readonly bord = Float32Array.from({ length: H }, (_, Y) => dechirure(Y / S) * S);
  private paupieres: readonly [number, number] = [0, 0]; private nu!: Uint8Array; private efface = 0; private neuf!: readonly [Uint8Array, Uint8Array];

  /** Par petits bouts. `encre` : le premier dessin est au carnet, sinon sa page est restée blanche. */
  *preparer(encre: string | null): Ouvrage {
    const { cuir } = this, c = yield* faireCouverture(S), g = yield* faireGarde(S), forme = yield* faireFeuille(0, S, true); cuir.blit(c, 0, 0); cuir.blit(g, CX * S, CY * S); yield; for (let i = 0; i < N; i++) if (forme.px[i]! >>> 24) cuir.px[(((i / W) | 0) + CY * S) * CW + (i % W) + (CX + PAGE_W) * S] = NUIT; yield;
    for (let i = 0; i < cuir.px.length; i++) { cuir.px[i] = cuir.px[i]! >>> 24 === 255 ? blendOpaque(cuir.px[i]!, NUIT, 225) : 0; if (i % 40000 === 0) yield; }
    // le papier des deux feuilles : la seconde a passé si longtemps devant une flamme qu'elle est plus mince
    const nu = this.nu = yield* pate(0, S), page = yield* pate(8, S); for (let i = 0; i < N; i++) if (!(forme.px[i]! >>> 24)) nu[i] = page[i] = 0; else page[i] = Math.min(255, page[i]! * 1.12 + 12); yield;
    // l'enfant, trait pour trait ; là où il a été gratté, on verra plus clair
    const b = new Buf(W, H), GRIS = hex('b8a888'), sombre = hex('1c1636') & 255, clair = (GRIS & 255) - sombre; b.clear(GRIS); yield* fairePeindre(b, S, [...ENFANT.trace, ...ENFANT.yeux.slice(0, 6)], 1);
    for (let i = 0; i < N; i++) { const f = ((b.px[i]! & 255) - sombre) / clair, x = i % W, w = this.bord[(i / W) | 0]!; page[i] = clamp(page[i]! * (PASSANT[0]! + (1 - PASSANT[0]!) * clamp(f, 0, 1.4)) * (x >= w && x < w + 2 * S ? 1.22 : 1), 0, 255); if (i % 30000 === 0) yield; }
    this.page = page; this.sans = page.slice(); yield;
    const dessous = nu.slice(), couvert = nu.slice(); if (encre) { const d = sketch(encre, 0); yield; for (let i = 0; i < d.n; i++) for (let k = 0; k < S * S; k++) { const j = (d.y[i]! * S + (k >> 1)) * W + d.x[i]! * S + (k & 1), t = d.tone[i]!, p = t === 3 && this.rature(encre, d.x[i]!, d.y[i]!) ? .04 : PASSANT[t]!; dessous[j] = nu[j]! * p; couvert[j] = nu[j]! * (.72 + .28 * p); } yield; }
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < this.bord[Y]!; X++) { const j = Y * W + X; dessous[j] = couvert[j] = nu[j]! * page[j]! / 215; } this.dessous = dessous; this.couvert = couvert; this.neuf = [dessous.slice(), couvert.slice()]; yield;
    const l = LUI.map((q, i) => couler(q, 700 + i)), tout = l.reduce((a, q) => a + q.n, 0); let fait = 0; for (const q of l) {
      for (let i = 0; i < q.n; i++) { const o = Math.round(24 + 226 * (fait + i) / tout), x = q.x[i]!, y = q.y[i]!; if (q.g.sec && Math.sin(i * .21 + q.n) < q.g.sec - .4) continue; bec(S, x, y, q.r[i]!, 0, 0, (X, Y) => this.poser(X, Y, 255, o)); if (i % 4 === 0) for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { const r = Math.hypot(u, v) / S; if (r < 4.4) this.poser(Math.round(x * S) + u, Math.round(y * S) + v, Math.round(78 * Math.exp(-r / 1.6)), o); } }
      fait += q.n; yield;
    }
    this.regard(0, 0);
  }
  /** Comme si rien ne s'était encore passé. */
  remettre() { this.efface = 0; this.dessous.set(this.neuf[0]); this.couvert.set(this.neuf[1]); this.regard(0, 0); }
  private rature(id: string, x: number, y: number) { const r = RATURES[id]; return !!r && x >= r[0] - 4 && x <= r[2] + 4 && y >= r[1] - 4 && y <= r[3] + 4; }
  private poser(x: number, y: number, v: number, o: number) { if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return; const i = y * W + x; if (v > this.lueur[i]!) { this.lueur[i] = v; this.ordre[i] = o; } }

  /** Le premier dessin perd sa rature, k 0..1 : le trait qui s'ouvre l'emporte. */
  effacer(encre: string | null, k: number) {
    const r = encre && RATURES[encre]; if (!r || k <= this.efface) return; const d = (k - this.efface) / (1 - this.efface); this.efface = k; for (let y = (r[1] - 5) * S; y < (r[3] + 5) * S; y++) for (let x = (r[0] - 5) * S; x < (r[2] + 5) * S; x++) { const i = y * W + x; this.dessous[i] = mix(this.dessous[i]!, this.nu[i]!, d); this.couvert[i] = mix(this.couvert[i]!, this.nu[i]!, d); }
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
        this.page[i] = Math.round(this.sans[i]! * (1 - e * .97));
      }
    });
  }

  /** `calme` : la flamme ne tremble pas. */
  peindre(b: Buf, o: Vue) {
    const { cuir, dessous, couvert, page, lueur, ordre, bord } = this, { px } = b, F = o.feuille, front = o.ouvre * 275, nuit = ((Math.round(255 * o.voile) << 24) | (NUIT & 0xffffff)) >>> 0, pasU = S / o.z, amp = o.feu / 65025;
    const cos = F ? Math.cos(F.a) : 1, sin = F ? Math.sin(F.a) : 0, tourne = !!F && (F.a !== 0 || F.x !== 0 || F.y !== 0);
    // deux feuilles laissent passer moins : la lampe se rapproche d'autant
    const double = 1.32;
    for (let Y = 0, i = 0; Y < VIEW_H; Y++) {
      const v = ((Y + .5 - VIEW_H / 2 - o.bas) / o.z + o.y) * S - .5, py = (v + .5) / S, dv = (py - o.ly) * (py - o.ly); let u = ((.5 - VIEW_W / 2) / o.z + o.x) * S - .5;
      for (let X = 0; X < VIEW_W; X++, i++, u += pasU) {
        const cx = Math.round(u) + (CX + PAGE_W) * S, cy = Math.round(v) + CY * S; let c = cx >= 0 && cy >= 0 && cx < CW && cy < CH ? cuir.px[cy * CW + cx]! : 0; if (!(c >>> 24)) c = nuit;
        let fu = u, fv = v; if (tourne) { const x = (u + .5) / S - F!.x - PAGE_W / 2, y = py - F!.y - PAGE_H / 2; fu = (x * cos + y * sin + PAGE_W / 2) * S - .5; fv = (y * cos - x * sin + PAGE_H / 2) * S - .5; }
        const dessus = F && fv >= 0 && fv < H - 1 && fu >= bord[fv | 0]! - .5 && fu < W - 1 ? lire(page, fu, fv) : 0, sur = u >= 0 && v >= 0 && u < W - 1 && v < H - 1;
        if (!sur && !dessus) { px[i] = c; continue; }
        const qx = (u + .5) / S - o.lx, q = (qx * qx + dv) >> 4, h = q < 16384 ? HALO[q]! : 0; let t = sur ? lire(dessus ? couvert : dessous, u, v) : 235; if (dessus) t = t * dessus / 255 * double; let l = t * h * amp;
        if (sur && front) { const j = (v + .5 | 0) * W + (u + .5 | 0), m = lire(lueur, u, v); if (m > 1) { const s = clamp((front - ordre[j]!) / 16); if (s) l += m / 255 * s * (.2 + .8 * h / 180) * o.feu * (dessus ? .8 : 1) * (1 - l * .35); } }
        if (F && F.fente && dessus) { const d = fu - bord[fv | 0]!; if (d < 3) l += F.fente * .34 * (1 - Math.abs(d - .6) / 2.6) * o.feu * h / 150; }
        // sous une feuille qui flotte, le cuir et la nuit se voient à peine
        const a = l * 3.4; if (a < .03) { px[i] = c >>> 24 === 255 ? c : dessus ? NUIT : c; continue; } let k = Math.round(l * HAUT * .98 + (bayer(X, Y) - .5) * 1.2); k = k < 0 ? 0 : k > HAUT ? HAUT : k; px[i] = a >= 1 ? TRAVERSE[k]! : blendOpaque(sur || dessus ? NUIT : c, TRAVERSE[k]!, Math.round(a * 256));
      }
    }
  }
}
/** Entre quatre pixels. */
function lire(m: Uint8Array, u: number, v: number): number { const x = u | 0, y = v | 0, f = u - x, i = y * W + x, a = m[i]! + (m[i + 1]! - m[i]!) * f, c = m[i + W]! + (m[i + W + 1]! - m[i + W]!) * f; return a + (c - a) * (v - y); }
