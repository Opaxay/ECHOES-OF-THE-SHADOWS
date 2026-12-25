/**
 * LE GÉNÉRIQUE : la planche du livre, posée à plat. La plume dessine la cité à mesure qu'un fil rouge la traverse, et ce fil est le vrai trajet de la partie.
 * Tout vient des traces (src/world/traces.ts) et du chemin de src/ui/cite.ts. Un lieu dont la partie n'a rien gardé est traversé quand même.
 */
import type { Faire } from './ailleurs';
import { bayer, BAYER, blendOpaque, Buf, clamp, dUnCoup, hash, hex, ici, mix, noise, RAMP, smooth, type Color, type Ouvrage, type Tache } from './gfx';
import { CITE_H, CITE_W, dessiner, ETAPES, fibre, PETIT, Planche, TAS, type Etape } from './cite';
import { DISPLAY, drawText, TEXT } from './font';
import { curve } from './lettering';
import type { Pt } from './ink';
import type { Key } from './strings';
import { VIEW_H, VIEW_W } from '../core/types';

export type Traces = Record<string, number[]>;
/** Un fil : un point par pixel, et l'instant (s) où il y passe. */
export interface Brin { x: Float32Array; y: Float32Array; t: Float32Array }
export interface Fils { rouge: Brin; noir: Brin; /** rangs, dans le rouge, où l'on s'arrête un moment */ haltes: number[]; /** rang où il quitte le premier lieu */ aller: number }

// ───── les fils ─────
/** s : instant où le second fil se noue, le même pour toutes les parties (la dernière note du morceau tombe là) ; puis arrêt, retard du second fil, et temps qu'il reste là quand il a rejoint le premier */
const PAS = { noeud: 72.03, halte: 3.1, retard: 1.4, reste: 1 };
const PLI = 5;

/** Allège une ligne brisée jusqu'à n points au plus, en gardant ses vrais coudes. */
function alleger(l: Pt[], n: number): Pt[] {
  let e = .8; for (;;) {
    const garde = new Uint8Array(l.length); garde[0] = garde[l.length - 1] = 1; const pile: [number, number][] = [[0, l.length - 1]];
    while (pile.length) { const [a, b] = pile.pop()!, [ax, ay] = l[a]!, dx = l[b]![0] - ax, dy = l[b]![1] - ay, m = Math.hypot(dx, dy); let loin = e, q = -1; for (let i = a + 1; i < b; i++) { const u = l[i]![0] - ax, v = l[i]![1] - ay, d = m < .01 ? Math.hypot(u, v) : Math.abs(u * dy - v * dx) / m; if (d > loin) { loin = d; q = i; } } if (q > 0) { garde[q] = 1; pile.push([a, q], [q, b]); } }
    const r = l.filter((_, i) => garde[i]); if (r.length <= n) return r; e *= 1.35;
  }
}
/** Le trajet gardé dans ce lieu, ramené sur la planche ; null s'il n'y a rien de lisible. */
function gardes(e: Etape, d: readonly number[] | undefined): Pt[] | null {
  const brut: Pt[] = []; for (let i = 0; d && i + 1 < d.length; i += 2) if (Number.isFinite(d[i]) && Number.isFinite(d[i + 1])) brut.push([d[i]!, d[i + 1]!]); if (brut.length < 3) return null;
  let f = e.carte; if (!f) { const [x0, y0, x1, y1] = e.boite!, xs = brut.map(p => p[0]), ys = brut.map(p => p[1]), a = Math.min(...xs), b = Math.min(...ys), k = Math.min((x1 - x0) / Math.max(1, Math.max(...xs) - a), (y1 - y0) / Math.max(1, Math.max(...ys) - b), .2), cx = (a + Math.max(...xs)) / 2, cy = (b + Math.max(...ys)) / 2; f = (x, y) => [(x0 + x1) / 2 + (x - cx) * k, (y0 + y1) / 2 + (y - cy) * k]; }
  // si la salle a changé depuis, on reste malgré tout dans les parages
  const xs = e.defaut.map(p => p[0]), ys = e.defaut.map(p => p[1]), l: Pt[] = []; for (const [x, y] of brut) { const q = f(x, y), p: Pt = [clamp(q[0], Math.min(...xs) - 12, Math.max(...xs) + 12), clamp(q[1], Math.min(...ys) - 9, Math.max(...ys) + 9)], av = l.at(-1); if (!av || Math.hypot(p[0] - av[0], p[1] - av[1]) > 1.2) l.push(p); }
  return l.length < 3 ? null : alleger(l, 40);
}
function lisser(v: Float32Array, r: number): Float32Array { let a = v; for (let n = 0; n < 3; n++) { const b = new Float32Array(a.length); let s = 0; const g = (i: number) => a[clamp(i, 0, a.length - 1)]!; for (let i = -r; i <= r; i++) s += g(i); for (let i = 0; i < a.length; i++) { b[i] = s / (2 * r + 1); s += g(i + r + 1) - g(i - r); } a = b; } return a; }

export const tisser = (traces: Traces = {}): Fils => dUnCoup(filer(traces));
/** Les deux fils, par petits bouts. */
export function* filer(traces: Traces = {}): Ouvrage<Fils> {
  // ── le rouge : on enfile les lieux dans l'ordre ──
  const pts: Pt[] = [], bornes: [number, number][] = []; for (const e of ETAPES) { pts.push(...e.rue); const de = pts.length - 1; pts.push(...gardes(e, traces['pas_' + e.id]) ?? e.defaut); bornes.push([de, pts.length - 1]); yield; } pts.push([TAS.x, TAS.y]);
  const l = curve(pts, 6), X: number[] = [], Y: number[] = [], rang: number[] = []; let reste = 0;
  l.forEach((p, i) => { if (i) { const [ax, ay] = l[i - 1]!, d = Math.hypot(p[0] - ax, p[1] - ay); for (; reste < d; reste++) { X.push(ax + (p[0] - ax) * reste / d); Y.push(ay + (p[1] - ay) * reste / d); } reste -= d; } if (i % 6 === 0) rang.push(Math.max(0, X.length - 1)); }); X.push(TAS.x); Y.push(TAS.y); yield;
  const N = X.length, dans = new Uint8Array(N); for (const [a, b] of bornes) dans.fill(1, rang[a], rang[b]);
  const haltes: number[] = []; ETAPES.forEach((e, i) => { if (!e.dos) return; const d = traces['dos_' + e.id], lieu = d && d.length > 1 && e.carte ? e.carte(d[0]!, d[1]!) : e.dos; let m = 1e9, q = 0; for (let k = rang[bornes[i]![0]]! + 12; k < rang[bornes[i]![1]]!; k++) { const u = Math.hypot(X[k]! - lieu[0], Y[k]! - lieu[1]); if (u < m) { m = u; q = k; } } if (q) haltes.push(q); });
  // l'allure : plus vive là où l'on tourne en rond, plus lente autour des arrêts et au retour
  const poids = Float32Array.from({ length: N }, (_, i) => (dans[i] ? .62 : 1) * (1 + 1.6 * Math.exp(-(((N - i) / 26) ** 2)) + .8 * Math.exp(-((i / 20) ** 2)))); for (const h of haltes) for (let i = Math.max(0, h - 16); i < Math.min(N, h + 12); i++) poids[i]! *= 1 + 2 * (1 - Math.abs(i - h) / 17);
  const somme = poids.reduce((a, b) => a + b, 0), T = new Float32Array(N), marcher = (duree: number) => { let t = 0; for (let i = 0; i < N; i++) { T[i] = t; t += poids[i]! * duree / somme; if (haltes.includes(i)) t += PAS.halte; } };

  // ── le noir : le même chemin, arrondi, un peu à côté, toujours en retard ──
  yield;
  const sx = lisser(Float32Array.from(X), 9), sy = lisser(Float32Array.from(Y), 9), cotes: Pt[] = [], bx: number[] = [], by: number[] = [], bt: number[] = [], pose = (x: number, y: number, t: number) => {
    // dans un coude serré il change de côté d'un coup : on relie
    const ax = bx.at(-1) ?? x, ay = by.at(-1) ?? y, at = bt.at(-1) ?? t, n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / 1.4)); t = Math.max(t, at); for (let k = 1; k <= n; k++) { bx.push(ax + (x - ax) * k / n); by.push(ay + (y - ay) * k / n); bt.push(at + (t - at) * k / n); }
  };
  for (let i = 0; i < N; i++) { if (i % 900 === 0) yield; const a = Math.max(0, i - 4), b = Math.min(N - 1, i + 4), dx = sx[b]! - sx[a]!, dy = sy[b]! - sy[a]!, m = Math.hypot(dx, dy) || 1, k = 2.4 + 2.2 * noise(i * .03, 7, 3); cotes.push([sx[i]! - dy / m * k, sy[i]! + dx / m * k]); }
  const cote = (i: number) => cotes[i]!; yield;
  const vers = (p: Pt, t: number) => { const ax = bx.at(-1)!, ay = by.at(-1)!, t0 = bt.at(-1)!, d = Math.max(1, Math.ceil(Math.hypot(p[0] - ax, p[1] - ay))); for (let k = 1; k <= d; k++) pose(ax + (p[0] - ax) * k / d, ay + (p[1] - ay) * k / d, mix(t0, Math.max(t, t0 + .1), smooth(0, 1, k / d))); };
  let part = 0; for (let i = 0; i < rang[bornes[0]![1]]!; i++) if (Math.hypot(X[i]! - PETIT.x, Y[i]! - PETIT.y) < 5) { part = i; break; } if (!part) part = Math.round(rang[bornes[0]![1]]! * .4);
  const suivre = function* (): Ouvrage {
    bx.length = by.length = bt.length = 0; const file: Pt[] = []; pose(PETIT.x, PETIT.y, T[part]! + PAS.retard); let i = part + 24; vers(cote(i), T[i]! + PAS.retard);
    for (const h of [...haltes, N - 34]) {
      const fin = h === N - 34 ? h : h - PLI; for (; i < fin; i++) { if (i % 200 === 0) yield; const [x, y] = cote(i); pose(x, y, T[i]! + PAS.retard); }
      if (h === N - 34) break;
      // tout près, il attend ; puis il recule d'un petit pas, et laisse filer
      const ax = bx.at(-1)!, ay = by.at(-1)!, dx = X[h]! - X[h - 9]!, dy = Y[h]! - Y[h - 9]!, m = Math.hypot(dx, dy) || 1, t = T[h]! + PAS.retard + PAS.reste; pose(ax, ay, t); file.splice(0, file.length, [ax, ay], [ax - dx / m * 4 - dy / m * 5, ay - dy / m * 4 + dx / m * 5], [ax - dx / m * 12 - dy / m * 8, ay - dy / m * 12 + dx / m * 8]); curve(file, 5).forEach(([x, y], k) => { if (k) vers([x, y], t + k * .09); });
      i = Math.min(N - 40, h + 26); pose(bx.at(-1)!, by.at(-1)!, T[h + 8]! + PAS.retard); vers(cote(i), T[i]! + PAS.retard); i++; yield;
    }
    // au bout, il passe derrière, et va s'arrêter à sa place à lui
    { const x = bx.at(-1)!, y = by.at(-1)!, t = bt.at(-1)!, l = curve([[x, y], [TAS.x + 5, TAS.y - 9], [TAS.x - 8, TAS.y - 11], [PETIT.x + 7, PETIT.y - 8], [PETIT.x, PETIT.y]], 5); l.forEach((p, k) => { if (k) vers(p, t + (k / (l.length - 1)) * 3); }); }
  };
  // l'allure se règle sur la fin : on tisse, on lit l'heure du nœud, on corrige
  let duree = PAS.noeud - 6 - haltes.length * PAS.halte; for (let n = 0; n < 4; n++) { marcher(duree); yield* suivre(); yield; const e = PAS.noeud - bt.at(-1)!; if (Math.abs(e) < .005) break; duree += e; }
  return { rouge: { x: Float32Array.from(X), y: Float32Array.from(Y), t: T }, noir: { x: Float32Array.from(bx), y: Float32Array.from(by), t: Float32Array.from(bt) }, haltes, aller: rang[bornes[0]![1]]! };
}

// ───── la page ─────
/** la planche dans l'image, et ses temps en s : le papier paraît, la plume commence, le fil part ; puis il est rentré, on s'éloigne, on regarde, on éteint */
const VUE = { x: 14, y: 12, w: 452, h: 208 }, TEMPS = { plume: 1.2, musique: 3.7, fil: 4.4, rentre: 4, recul: 5.2, regard: 9, nuit: 4.2, noir: .9 };
const INKS: Color[] = ['1c1636', '3a2c50', '5c4a62', '9a8270', 'b04438', 'cc8058'].map(h => hex(h)), PAPIER = RAMP.papier, NUIT = hex('05040b');
/** ce qui est posé sur le papier, par point : rien, fil passé, lisière claire, ombre, fil noir, puis les tons du fil rouge */
const FIL = { passe: 1, lisiere: 2, ombre: 3, noir: 4, rouge: 5 }, ROUGE = ['5c1430', 'a02438', 'e04440', 'ff8a58'].map(h => hex(h));
/** du noir de l'encre au blanc du papier, par vert croissant */
const GRIS = Int32Array.from((() => { const t = [INKS[0]!, INKS[1]!, INKS[2]!, ...PAPIER.filter(c => (c >>> 8 & 255) > (INKS[2]! >>> 8 & 255) + 12)], v = t.map(c => c >>> 8 & 255); return Array.from({ length: 64 }, (_, i) => { const w = (i + .5) * 4.048; let k = 0; while (k + 1 < v.length && w >= (v[k]! + v[k + 1]!) / 2) k++; return t[k]!; }); })());
const FLAMME = ['fff2c4', 'ffd08a', 'fff8e0'].map(h => hex(h));
/** morceaux de trait : la plume en travaille plusieurs à la fois */
interface Trait { x: number; y: number; de: number; a: number; n: number; t: number }
const CASE = 8, CW = Math.ceil(CITE_W / CASE), CH = Math.ceil(CITE_H / CASE);

/** Tout ce qui se dessine avant la première image : rien que des nombres, cela peut se préparer ailleurs (ailleurs.ts). */
export interface Planches {
  fils: Fils; /** les traits de la planche : leur ton, le lavis, et l'ordre où la plume les pose */ trace: { encre: Uint8Array; lavis: Uint8Array; rang: Int32Array; suite: Int32Array }; traits: Trait[];
  grain: Uint8Array; /** à quel moment chaque point du lavis prend, 0..1 */ seche: Float32Array; /** la planche telle qu'on la voit, et la page autour */ px: Uint32Array; page: Uint32Array;
  voile: Float32Array; /** distance de chaque point de l'image à l'endroit d'où l'on est parti, en 1/64 px : la lumière s'y refermera */ loinDe: Uint16Array;
}
const papier = (v: number, x: number, y: number) => PAPIER[Math.round(clamp(v * 6 + (bayer(x, y) - .5) * .7, 0, 6))]!;
export function* batir(traces: Traces): Ouvrage<Planches> {
  const fils = yield* filer(traces); yield; const p = new Planche(5); yield* dessiner(p);
  const grain = new Uint8Array(CITE_W * CITE_H), seche = new Float32Array(CITE_W * CITE_H), px = new Uint32Array(CITE_W * CITE_H), voile = new Float32Array(VUE.w * VUE.h), loinDe = new Uint16Array(VIEW_W * VIEW_H), traits: Trait[] = [], page = new Buf();
  for (let y = 0; y < CITE_H; y++) { for (let x = 0; x < CITE_W; x++) { const i = y * CITE_W + x; grain[i] = clamp(fibre(x, y)) * 255; seche[i] = clamp(noise(x * .13, y * .13, 8) * .75 + bayer(x, y) * .25, .001, .999); px[i] = papier(clamp(grain[i]! / 255), x, y); } if (y % 3 === 2) yield; }
  // un trait s'arrête quand la main se lève et va ailleurs
  const { encre, lavis, rang } = p, suite = Int32Array.from(p.suite); let g: Trait | null = null; for (let o = 0; o < suite.length; o++) { if (o % 40000 === 39999) yield; const i = suite[o]!; if (rang[i] !== o) continue; const x = i % CITE_W, y = (i - x) / CITE_W; if (!g || o - g.de > 130 || Math.abs(x - g.x) + Math.abs(y - g.y) > 34) { g = { x, y, de: o, a: o, n: o, t: 0 }; traits.push(g); } g.a = o + 1; }
  yield; yield* imprimer(page); for (let j = 0; j < VUE.h; j++) { for (let i = 0; i < VUE.w; i++) voile[j * VUE.w + i] = 70 * noise(i * .06, j * .06, 3) + 24 * bayer(i, j); if (j % 24 === 23) yield; }
  const cx = VUE.x + (TAS.x + PETIT.x) / 2 * VUE.w / CITE_W, cy = VUE.y + TAS.y * VUE.h / CITE_H; for (let y = 0; y < VIEW_H; y++) { for (let x = 0; x < VIEW_W; x++) { const u = x - cx, v = y - cy; loinDe[y * VIEW_W + x] = Math.sqrt(u * u + v * v) * 64; } if (y % 32 === 31) yield; }
  return { fils, trace: { encre, lavis, rang, suite }, traits, grain, seche, px, page: page.px, voile, loinDe };
}
/** La page autour de la planche : marges, double filet. */
function* imprimer(b: Buf): Ouvrage {
  const { x, y, w, h } = VUE; for (let j = 0; j < b.h; j++) { for (let i = 0; i < b.w; i++) { const e = Math.min(i, j, b.w - 1 - i, b.h - 1 - j), v = clamp(fibre(i + 900, j + 40) - .34 * Math.exp(-e / 5) * (.5 + noise(i * .07, j * .07, 4))) * 6 + (bayer(i, j) - .5) * .7; b.px[j * b.w + i] = PAPIER[Math.round(clamp(v, 0, 6))]!; } if (j % 8 === 7) yield; }
  const filet = (d: number, c: Color, trous: number) => { for (let i = x - d; i < x + w + d; i++) for (const j of [y - d, y + h + d - 1]) if (hash(i >> 3, j) > trous) b.set(i, j, c); for (let j = y - d; j < y + h + d; j++) for (const i of [x - d, x + w + d - 1]) if (hash(i, j >> 3) > trous) b.set(i, j, c); };
  filet(1, INKS[0]!, 0); filet(2, INKS[0]!, .06); filet(5, INKS[1]!, .05);
}

export class Generique {
  readonly buf = new Buf();
  /** il n'y a plus rien à voir : l'écran est noir */
  fini = false;
  private l!: Planches; private readonly tache: Tache<Planches>; private pret = false;
  private readonly encre = new Uint8Array(CITE_W * CITE_H); private readonly mouille = new Uint8Array(CITE_W * CITE_H); private readonly fil = new Uint8Array(CITE_W * CITE_H);
  private readonly cases = new Float32Array(CW * CH); private actifs: Trait[] = [];
  private t = 0; private nr = 0; private nn = 0; private cam = { x: TAS.x, y: TAS.y }; private but = { x: TAS.x, y: TAS.y }; private sommes: [Uint32Array, Uint32Array] | null = null; private tirage: Ouvrage | null = null; private readonly registres = [0, 1].map(() => new Uint32Array((CITE_W + 1) * 2 * (CITE_H + 1))); private loinFini = false; private readonly image = new Buf(); private sorti = -1;
  constructor(traces: Traces, private readonly mots: (k: Key) => string, faire: Faire = (_, secours) => ici(secours())) { this.tache = faire({ quoi: 'planche', traces }, () => batir(traces)); }

  /** Vrai quand tout est prêt ; `ms` : ce qu'on peut y passer maintenant, s'il faut le faire ici. */
  preparer(ms = 7): boolean { if (this.pret) return true; const l = this.tache.avance(ms); if (l) { this.l = l; this.pret = true; } return this.pret; }

  private couleur(i: number): Color {
    const x = i % CITE_W, y = (i - x) / CITE_W, f = this.fil[i]!; if (f === FIL.noir) return INKS[0]!; if (f >= FIL.rouge) return ROUGE[f - FIL.rouge]!;
    const v = clamp((this.l.grain[i]! - (this.mouille[i] ? this.l.trace.lavis[i]! : 0) - (f === FIL.ombre ? 78 : 0) + (f === FIL.lisiere ? 40 : 0)) / 255) * 6 + (bayer(x, y) - .5) * .7, c = PAPIER[Math.round(clamp(v, 0, 6))]!, e = this.encre[i] ? this.l.trace.encre[i]! : 0;
    if (f === FIL.passe) return blendOpaque(c, ROUGE[1]!, 120);
    return e ? blendOpaque(c, INKS[e - 1]!, f === FIL.lisiere ? 60 : 240) : c;
  }
  private poser(x: number, y: number, f: number) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= CITE_W || y >= CITE_H) return; const i = y * CITE_W + x; if (this.l.trace.encre[i] === 1 && (Math.hypot(x - TAS.x, y - TAS.y + 1) < 7 || Math.hypot(x - PETIT.x, y - PETIT.y + 1) < 5)) return; if (this.fil[i]! >= f && !(f === FIL.noir && this.fil[i]! < FIL.noir)) return; this.fil[i] = f; this.l.px[i] = this.couleur(i); }

  /** La plume va partout où le regard va : rayon en px autour d'un point. */
  private travailler(x: number, y: number, r: number, dt: number) {
    const l = this.l.traits; let reste = 0; for (let i = 0; i < l.length; i++) { const g = l[i]!, u = g.x - x, v = (g.y - y) * 1.75, d2 = u * u + v * v; if (d2 > r * r) { l[reste++] = g; continue; } g.t = -.5 * Math.sqrt(d2) / 170 - .35 * hash(g.de, 3); this.actifs.push(g); } l.length = reste;
    const { suite, rang } = this.l.trace; this.actifs = this.actifs.filter(g => { g.t += dt; const jusqu = Math.min(g.a, g.de + Math.max(0, g.t) * 150); for (; g.n < jusqu; g.n++) { const i = suite[g.n]!; if (rang[i] === g.n && !this.encre[i]) { this.encre[i] = 1; this.l.px[i] = this.couleur(i); } } return g.n < g.a; });
    // le lavis sèche derrière la plume
    for (let c = 0; c < this.cases.length; c++) { const k = this.cases[c]!; if (k >= 1) continue; const cx = c % CW, cy = (c - cx) / CW; if (!k) { const u = cx * CASE + 4 - x, v = (cy * CASE + 4 - y) * 1.75; if (u * u + v * v > r * r * .81) continue; } this.laver(cx, cy, k, this.cases[c] = Math.min(1, k + dt / 1.5)); }
  }
  private laver(cx: number, cy: number, k0: number, k1: number) { for (let y = cy * CASE; y < Math.min(CITE_H, cy * CASE + CASE); y++) for (let x = cx * CASE; x < Math.min(CITE_W, cx * CASE + CASE); x++) { const i = y * CITE_W + x, s = this.l.seche[i]!; if (s >= k0 && s < k1 && !this.mouille[i]) { this.mouille[i] = 1; if (this.l.trace.lavis[i]) this.l.px[i] = this.couleur(i); } } }
  /** Pour s'éloigner il faut deux états de la planche : telle qu'on l'a vue, et finie. On les tire pendant qu'on ne bouge plus. */
  private *tirer(): Ouvrage {
    const avant = yield* this.cumuler(); const { suite, rang } = this.l.trace; for (let o = 0; o < suite.length; o++) { if (rang[suite[o]!] === o) this.encre[suite[o]!] = 1; if (o % 30000 === 29999) yield; } this.mouille.fill(1); this.sommes = [avant, yield* this.cumuler(true)];
    // le recul, répété à blanc : sa première image ne coûte alors pas plus que les autres
    for (let k = 0; k < 24; k++) { yield; this.loin(k / 23, k / 23, k % 4 * VUE.h / 4, VUE.h / 4); }
  }
  /** Sommes cumulées, par paires : la clarté, et le nombre de points de fil (rouge + noir × 65536). La moyenne de n'importe quel rectangle en quatre lectures. */
  private *cumuler(finie = false): Ouvrage<Uint32Array> {
    const L = (CITE_W + 1) * 2, s = this.registres[finie ? 1 : 0]!; for (let y = 0; y < CITE_H; y++) { let g = 0, n = 0, o = (y + 1) * L + 2; for (let x = 0; x < CITE_W; x++, o += 2) { const i = y * CITE_W + x, f = this.fil[i]!; g += (finie ? this.couleur(i) : this.l.px[i]!) >>> 8 & 255; n += f >= FIL.rouge ? 1 : f === FIL.noir ? 65536 : 0; s[o] = s[o - L]! + g; s[o + 1] = s[o + 1 - L]! + n; } if (y % 4 === 3) yield; } return s;
  }

  /** la page est là, et personne ne l'a encore refermée */
  get visible() { return this.pret && this.sorti < 0 && this.t > 1.5; }
  /** le morceau peut partir */
  get musique() { return this.pret && this.sorti < 0 && this.t >= TEMPS.musique; }
  /** On n'en veut pas : un court noir, et c'est fini. */
  passer() { if (this.sorti < 0) this.sorti = 0; }
  /** Fin du trajet, puis du recul, puis du dernier regard, s. */
  private get jalons() { const a = TEMPS.fil + this.l.fils.noir.t.at(-1)! + TEMPS.rentre, b = a + TEMPS.recul, c = b + TEMPS.regard; return [a, b, c] as const; }

  /** `son` : où en est le morceau, s ; null s'il ne sonne pas. L'image le rattrape en douceur, jamais l'inverse. */
  update(dt: number, son: number | null = null) {
    if (this.sorti >= 0) { this.sorti += dt; if (this.sorti > .8) this.fini = true; } if (!this.preparer() || this.fini) return;
    if (son !== null && this.t > TEMPS.musique) dt *= 1 + clamp((TEMPS.musique + son - this.t) * .8, -.6, 3); this.t += dt; const [a, , c] = this.jalons; if (this.tirage) this.t = Math.min(this.t, a); const t = this.t, { rouge: R, noir: B } = this.l.fils, u = t - TEMPS.fil; if (t > c + TEMPS.nuit + TEMPS.noir) { this.fini = true; return; }
    for (; this.nr < R.t.length && R.t[this.nr]! <= u; this.nr++) { this.coudre(R, this.nr); this.palir(this.nr - R.t.length + 120); if (this.nr === R.t.length - 1) this.nouer(TAS, FIL.rouge + 2); }
    for (; this.nn < B.t.length && B.t[this.nn]! <= u; this.nn++) { const x = B.x[this.nn]!, y = B.y[this.nn]!; this.poser(x, y, FIL.noir); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) this.poser(x + i, y + j, FIL.lisiere); if (this.nn === B.t.length - 1) this.nouer(PETIT, FIL.noir); }
    const n = clamp(this.nr + 18, 0, R.t.length - 1), h = Math.max(0, this.nr - 1); this.but.x += ((R.x[h]! + R.x[n]!) / 2 - this.but.x) * Math.min(1, dt * 1.9); this.but.y += ((R.y[h]! + R.y[n]!) / 2 - this.but.y) * Math.min(1, dt * 1.9); this.cam.x += (this.but.x - this.cam.x) * Math.min(1, dt * 2.4); this.cam.y += (this.but.y - this.cam.y) * Math.min(1, dt * 2.4);
    if (u > B.t.at(-1)! + .4) {
      // s'il n'est pas prêt, le recul attend ; le morceau, lui, continue, et l'image le rattrape
      if (!this.sommes) this.tirage ??= this.tirer(); const t0 = performance.now(); while (this.tirage && performance.now() - t0 < 4) if (this.tirage.next().done) this.tirage = null; return;
    }
    if (t > TEMPS.plume) this.travailler(this.cam.x, this.cam.y, Math.min(196, 30 + (t - TEMPS.plume) * 46), dt);
  }
  /** De retour au premier lieu, le fil du premier passage a eu le temps de passer : on ne voit bien que le dernier. `k` : 0..60. */
  private palir(k: number) {
    if (k < 0 || k >= 60) return; const { x: X, y: Y } = this.l.fils.rouge, n = this.l.fils.aller; for (let i = Math.floor(n * (59 - k) / 60); i < n * (60 - k) / 60; i++) {
      const x = Math.round(X[i]!), y = Math.round(Y[i]!); for (let j = 0; j < 4; j++) for (let u = 0; u < 4; u++) { const o = (y + j) * CITE_W + x + u, f = this.fil[o]!; if (f >= FIL.rouge || f === FIL.ombre) { this.fil[o] = j || u ? 0 : FIL.passe; this.l.px[o] = this.couleur(o); } } }
  }
  /** Le bout d'un fil : un nœud, au pied de ce qu'il a rejoint. */
  private nouer(p: { x: number; y: number }, f: number) { for (let j = -2; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = Math.hypot(i, j * 1.15), y = p.y + 5 + j; if (d > 2.9) continue; const k = y * CITE_W + p.x + i; this.fil[k] = d > 2 ? FIL.lisiere : f === FIL.noir ? f : d > 1.1 ? f - 1 : f; this.l.px[k] = this.couleur(k); } }
  /** Deux brins tordus, et leur ombre sur le papier. */
  private coudre(b: Brin, i: number) { const x = b.x[i]!, y = b.y[i]!, j = Math.min(b.x.length - 1, i + 2), k = Math.max(0, i - 2), plat = Math.abs(b.x[j]! - b.x[k]!) >= Math.abs(b.y[j]! - b.y[k]!), q = i % 6, [dx, dy] = plat ? [0, 1] : [1, 0]; this.poser(x, y, FIL.rouge + (q === 1 ? 3 : q < 4 ? 2 : 1)); this.poser(x + dx, y + dy, FIL.rouge + (q < 2 ? 1 : q < 4 ? 1 : 0)); this.poser(x + dx * 2, y + dy * 2, FIL.ombre); this.poser(x + dx + 1, y + dy + 1, FIL.ombre); }

  draw() {
    const b = this.buf; if (!this.pret || this.fini) { b.clear(NUIT); return; } b.px.set(this.l.page); const { x: X, y: Y, w, h } = VUE, t = this.t, [a, r, c] = this.jalons;
    if (this.sommes && t >= a) {
      if (this.loinFini) b.px.set(this.image.px); else { this.loin(smooth(0, 1, smooth(a, r, t)), smooth(a + .5, r + .6, t)); if (t > r + .6) { this.image.px.set(b.px); this.loinFini = true; } }
    } else {
      const x0 = Math.round(clamp(this.cam.x - w / 2, 0, CITE_W - w)), y0 = Math.round(clamp(this.cam.y - h / 2, 0, CITE_H - h)); for (let y = 0; y < h; y++) { const o = (y0 + y) * CITE_W + x0; b.px.set(this.l.px.subarray(o, o + w), (Y + y) * b.w + X); }
      const eteint = 1 - smooth(.3, 1.8, t - TEMPS.fil - this.l.fils.rouge.t.at(-1)!); if (this.nr && eteint > 0) this.lueur(X + this.l.fils.rouge.x[this.nr - 1]! - x0, Y + this.l.fils.rouge.y[this.nr - 1]! - y0, eteint);
    }
    for (let i = 0; i < 3; i++) { const k = .3 - i * .09; for (let x = X; x < X + w; x++) b.blend(x, Y + i, INKS[1]!, k); for (let y = Y; y < Y + h; y++) b.blend(X + i, y, INKS[1]!, k); }
    this.legende(); this.nuit(Math.max(1 - smooth(0, 1.5, t), this.sorti >= 0 ? smooth(0, .7, this.sorti) : 0), smooth(c, c + TEMPS.nuit, t));
  }
  /** La flamme qu'on suit : elle éclaire à peine le papier. */
  private lueur(x: number, y: number, force: number) {
    const b = this.buf, k = (.85 + .15 * Math.sin(this.t * 5) * noise(this.t * 3, 1)) * force; x = Math.round(x); y = Math.round(y);
    // le papier s'éclaire, l'encre reste noire
    for (let j = -30; j <= 30; j++) for (let i = -30; i <= 30; i++) { const X = x + i, Y = y + j; if (X < VUE.x || Y < VUE.y || X >= VUE.x + VUE.w || Y >= VUE.y + VUE.h) continue; const q = (1 - Math.hypot(i, j) / 30) * k, o = Y * b.w + X, c = b.px[o]!; if (q > 0 && (c >>> 8 & 255) > 130) b.px[o] = blendOpaque(c, FLAMME[0]!, Math.floor(q * 5 + bayer(X, Y)) * 24); }
    if (force > .4) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, -1]] as const) b.set(x + i, y + j, FLAMME[j < 0 ? 1 : 2]!);
  }
  /** On s'éloigne : la planche entière tient à la fin dans le cadre. `k` 0..1 ; `f` : la plume finit la ville, en cercle, à partir du puits. `de`, `haut` : seulement ces rangées. */
  private loin(k: number, f: number, de = 0, haut = VUE.h) {
    const { x: X, y: Y, w, h } = VUE, px = this.buf.px, z = Math.exp(Math.log(CITE_W / w) * k), q = (z - 1) / (CITE_W / w - 1), x0 = mix(clamp(this.cam.x - w / 2, 0, CITE_W - w), 0, q), y0 = mix(clamp(this.cam.y - h / 2, 0, CITE_H - h), 0, q), [av, ap] = this.sommes!.map(s => new Int32Array(s.buffer)) as [Int32Array, Int32Array], out = new Int32Array(px.buffer), L = (CITE_W + 1) * 2, R = f >= 1 ? 1e6 : f * 1500, force = 1 + .5 * q, fondu = Math.min(1, q * 8) * 4, seuil = .5 - .24 * q;
    const cols = Array.from({ length: w + 1 }, (_, i) => Math.min(CITE_W, Math.round(x0 + i * z))), rows = Array.from({ length: h + 1 }, (_, i) => Math.min(CITE_H, Math.round(y0 + i * z)));
    for (let j = de; j < de + haut; j++) {
      const ya = rows[j]!, yb = Math.max(ya + 1, rows[j + 1]!), dy2 = ((ya - TAS.y) * 1.4) ** 2, ha = ya * L, hb = yb * L; let bord = -1, s = ap, g0 = 0, f0 = 0;
      for (let i = 0; i < w; i++) {
        const xa = cols[i]!, xb = Math.max(xa + 1, cols[i + 1]!), dx = xa - TAS.x, d = R - this.l.voile[j * w + i]!, ici = d > 0 && dx * dx + dy2 < d * d ? ap : av, n = (xb - xa) * (yb - ya), o = (Y + j) * VIEW_W + X + i;
        // le bord droit d'un point est le bord gauche du suivant : on ne le lit qu'une fois
        if (xa !== bord || ici !== s) { s = ici; g0 = (s[hb + xa * 2]! - s[ha + xa * 2]!) | 0; f0 = (s[hb + xa * 2 + 1]! - s[ha + xa * 2 + 1]!) | 0; } const g1 = (s[hb + xb * 2]! - s[ha + xb * 2]!) | 0, f1 = (s[hb + xb * 2 + 1]! - s[ha + xb * 2 + 1]!) | 0, clair = (g1 - g0) | 0, fils = (f1 - f0) | 0; g0 = g1; f0 = f1; bord = xb;
        // rapetissés, les traits pâlissent : on leur rend leur encre ; les deux fils, eux, ne se perdent jamais
        const rouge = (fils & 65535) / n, noir = (fils >>> 16) / n;
        if (rouge > seuil) { const t = this.fil[ya * CITE_W + xa]! - FIL.rouge; out[o] = ROUGE[q < .12 && t >= 0 ? t : t === 3 ? 2 : rouge > .5 ? 2 : 1]!; continue; } if (noir > seuil * .7) { out[o] = INKS[0]!; continue; }
        const v = (214 + (clair / n - 214) * force) / 4.048 + (BAYER[((j & 7) << 3) | (i & 7)]! - .5) * fondu; out[o] = GRIS[v < 0 ? 0 : v > 63 ? 63 : v | 0]!;
      }
    }
  }
  private legende() {
    const b = this.buf, t = this.t, [a, r, c] = this.jalons, dit = (de: number, jusqu: number, f: (k: number) => void) => { const k = Math.min(smooth(de, de + 1.4, t), 1 - smooth(jusqu, jusqu + 1, t)); if (k > 0) f(k); }, T = this.mots, mid = VIEW_W / 2, ligne = (font: typeof TEXT, s: string, y: number, k: number, ton: 0 | 2 = 0) => { drawText(b, font, s, mid, y, INKS[ton]!, { align: 'center', k }); };
    dit(2.6, 10, k => { ligne(TEXT, T('idea'), 229, k, 2); ligne(DISPLAY, T('people'), 243, k); }); dit(12, 19, k => { ligne(TEXT, T('from'), 238, k); });
    dit(27, 37, k => { ligne(TEXT, T('made'), 231, k, 2); ligne(TEXT, T('madeBy'), 244, k); }); dit(a - 15, a - 4, k => { ligne(TEXT, T('thanks'), 238, k); }); dit(r - .6, c + TEMPS.nuit, k => { ligne(DISPLAY, T('game'), 235, k); });
  }
  /** `k` : tout s'assombrit. `f` : la lumière se referme sur l'endroit d'où l'on est parti. */
  private nuit(k: number, f: number) {
    const b = this.buf, px = new Int32Array(b.px.buffer); if (k >= 1) { b.clear(NUIT); return; }
    if (k > 0) { const [q, r, v] = teinter(Math.round(k * 256)); for (let i = 0; i < px.length; i++) { const c = px[i]!; px[i] = -16777216 | (((Math.imul(c & 0xff00ff, q) + r) >>> 8) & 0xff00ff) | ((((c >>> 8) & 255) * q + v) & 0xff00); } }
    if (f <= 0) return; const r = mix(520, -26, f ** .55) * 64, pas = Int32Array.from([0, 1, 2, 3, 4].flatMap(i => teinter(Math.round(i / 5 * 256)))), D = this.l.loinDe, noir = NUIT | 0;
    for (let y = 0, i = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++, i++) {
      const d = (D[i]! - r) / 1664; if (d <= 0) continue; const n = d >= 1 ? 5 : (d * 5 + BAYER[((y & 7) << 3) | (x & 7)]! * .98) | 0; if (!n) continue; if (n >= 5) { px[i] = noir; continue; }
      const q = pas[n * 3]!, c = px[i]!; px[i] = -16777216 | (((Math.imul(c & 0xff00ff, q) + pas[n * 3 + 1]!) >>> 8) & 0xff00ff) | ((((c >>> 8) & 255) * q + pas[n * 3 + 2]!) & 0xff00);
    }
  }
}
/** Tout ramener vers la nuit, k 0..256 : ce qu'on garde du point, et ce qu'on lui ajoute (rouge et bleu, puis vert). */
const teinter = (k: number): [number, number, number] => [256 - k, Math.imul(NUIT & 0xff00ff, k), ((NUIT >>> 8) & 255) * k];
